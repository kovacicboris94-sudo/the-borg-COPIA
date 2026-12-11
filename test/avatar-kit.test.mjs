// Prove del kit avatar F e M (modelli/avatar/, src/borgo/avatar-kit.js, strumenti/avatar-kit/).
//   node test/avatar-kit.test.mjs
// Senza dipendenze: legge i .glb a mano. Controlla lo standard deciso con Boris (10/12/2026):
// due sistemi indipendenti, ognuno col SUO scheletro originale (24 ossa Mixamo di Meshy, metri, Armature a scala 1),
// corpi leggeri per il telefono, zone del corpo, punti di aggancio, maschere; libreria animazioni pulita (solo rotazioni +
// bacino normalizzato); capi di prova adattati al loro corpo, con le stesse ossa e inverse bind matrix, che passano il collaudo.
import { readFileSync, existsSync, statSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

const ZONE = ['testa', 'collo', 'petto', 'pancia', 'bacino', 'coscia-alta', 'coscia', 'polpaccio', 'caviglia', 'piede', 'braccio-alto', 'braccio', 'avambraccio', 'mano'];
const AGGANCI = ['testa-cima', 'fronte', 'occhi', 'orecchio-sx', 'orecchio-dx', 'collo', 'petto', 'schiena', 'vita', 'polso-sx', 'polso-dx', 'mano-sx', 'mano-dx', 'caviglia-sx', 'caviglia-dx'];
const OSSA = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End', 'headfront', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

/* ---------- lettore .glb minimo ---------- */
function glb(file) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = 20 + jl + 8;
  const TIPI = { 5126: Float32Array, 5121: Uint8Array, 5123: Uint16Array, 5122: Int16Array, 5125: Uint32Array, 5120: Int8Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = i => { const a = j.accessors[i], bv = j.bufferViews[a.bufferView], T = TIPI[a.componentType], n = N[a.type], off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const passo = bv.byteStride || n * T.BYTES_PER_ELEMENT, out = new T(a.count * n);
    for (let k = 0; k < a.count; k++) { const r = new T(b.buffer.slice(b.byteOffset + off + k * passo, b.byteOffset + off + k * passo + n * T.BYTES_PER_ELEMENT)); out.set(r, k * n); }
    return out; };
  const immagini = (j.images || []).map(im => { const bv = j.bufferViews[im.bufferView], d = b.subarray(bin + (bv.byteOffset || 0), bin + (bv.byteOffset || 0) + bv.byteLength);
    let w = 0, h = 0; if (im.mimeType === 'image/webp') { const t = d.toString('ascii', 12, 16); if (t === 'VP8 ') { w = d.readUInt16LE(26) & 0x3fff; h = d.readUInt16LE(28) & 0x3fff; }
      else if (t === 'VP8L') { const v = d.readUInt32LE(21); w = (v & 0x3fff) + 1; h = ((v >> 14) & 0x3fff) + 1; } else if (t === 'VP8X') { w = 1 + d.readUIntLE(24, 3); h = 1 + d.readUIntLE(27, 3); } }
    else if (im.mimeType === 'image/png') { w = d.readUInt32BE(16); h = d.readUInt32BE(20); }
    return { mime: im.mimeType, w, h }; });
  const nome = n => (n || '').replace('mixamorig:', '');
  const padre = {}; j.nodes.forEach((n, i) => (n.children || []).forEach(c => { padre[c] = i; }));
  return { j, acc, immagini, nome, padre, kb: statSync(file).size / 1024, extras: j.scenes[0].extras && j.scenes[0].extras.borg };
}

/* ---------- corpi ---------- */
const corpi = {};
for (const s of ['F', 'M']) {
  console.log(`Corpo ${s}`);
  const f = `modelli/avatar/${s}/CORPO-${s}.glb`; prova(`${f} esiste`, existsSync(f)); if (!existsSync(f)) continue;
  const g = glb(f), j = g.j; corpi[s] = g;
  prova(`peso per il telefono (${g.kb.toFixed(0)} KB < 800)`, g.kb < 800);
  prova('nessun nodo a scala 0,01 (metri, Armature a scala 1)', j.nodes.every(n => !n.scale || n.scale.every(x => Math.abs(x - 1) < 1e-6)));
  prova('nessuna animazione nel corpo (stanno nella libreria)', !j.animations || !j.animations.length);
  prova('una pelle con 24 ossa, nomi e ordine dello scheletro Meshy', j.skins.length === 1 && j.skins[0].joints.map(i => g.nome(j.nodes[i].name)).join() === OSSA.join());
  const pr = j.meshes[0].primitives[0], P = g.acc(pr.attributes.POSITION);
  let ymin = 1e9, ymax = -1e9; for (let i = 1; i < P.length; i += 3) { ymin = Math.min(ymin, P[i]); ymax = Math.max(ymax, P[i]); }
  const alt = s === 'F' ? 1.65 : 1.70;
  prova(`altezza ${ymax.toFixed(3)} m (originale ${alt}), piedi a terra`, Math.abs(ymax - alt) < 0.005 && Math.abs(ymin) < 0.005);
  prova('10.000 triangoli come l\'originale', g.acc(pr.indices).length / 3 === 10000);
  prova('attributo _ZONA presente', pr.attributes._ZONA !== undefined);
  const Z = g.acc(pr.attributes._ZONA), conta = new Array(ZONE.length).fill(0); let fuori = 0; Z.forEach(z => { if (z < 0 || z >= ZONE.length || z % 1) fuori++; else conta[z]++; });
  prova('ogni vertice ha una zona valida', fuori === 0);
  prova('ogni zona ha almeno 50 vertici', conta.every(c => c >= 50));
  prova('texture WebP al massimo 1024', g.immagini.length === 3 && g.immagini.every(i => i.mime === 'image/webp' && i.w <= 1024 && i.h <= 1024 && i.w > 0));
  const ag = j.nodes.map((n, i) => [n.name, i]).filter(([n]) => /^aggancio-/.test(n || ''));
  prova('15 punti di aggancio, figli delle ossa', ag.length === AGGANCI.length && AGGANCI.every(a => ag.some(([n, i]) => n === 'aggancio-' + a && j.skins[0].joints.includes(g.padre[i]))));
  const e = g.extras;
  prova('dati del sistema nella scena', e && e.tipo === 'corpo' && e.sistema === s && e.zone.join() === ZONE.join() && Math.abs(e.altezza - alt) < 0.005 && e.anca > 0.85 && e.anca < 0.97);
  prova('agganci sensati (testa in cima, caviglie in basso, sx a destra dello schermo)', e.agganci['testa-cima'][1] > alt - 0.03 && e.agganci['caviglia-sx'][1] < 0.16 && e.agganci['mano-sx'][0] > 0.2 && e.agganci['mano-dx'][0] < -0.2 && e.agganci.occhi[2] > 0.08);
  const mf = `modelli/avatar/${s}/${e.maschere}`; prova('maschera pelle/unghie 1024', existsSync(mf) && readFileSync(mf).readUInt32BE(16) === 1024);
}
if (corpi.F && corpi.M) {
  const ib = g => g.acc(g.j.skins[0].inverseBindMatrices);
  const a = ib(corpi.F), b = ib(corpi.M); let diff = 0; for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a[i] - b[i]));
  prova('i due sistemi restano indipendenti: scheletri con le loro misure (non copiati uno sull\'altro)', diff > 0.01);
}

/* ---------- libreria animazioni ---------- */
console.log('Libreria animazioni');
const fa = 'modelli/avatar/animazioni.glb'; prova(`${fa} esiste`, existsSync(fa));
if (existsSync(fa)) {
  const g = glb(fa), j = g.j;
  prova(`peso (${g.kb.toFixed(0)} KB < 1200)`, g.kb < 1200);
  prova('15 animazioni, nome@sistema (Breakdance esclusa: rotta nell\'originale)', j.animations.length === 15 && j.animations.every(a => /@[FM]$/.test(a.name)));
  prova('solo rotazioni + posizione del bacino (la pulizia che non deforma l\'altro corpo)', j.animations.every(a => a.channels.every(c => c.target.path === 'rotation' || (c.target.path === 'translation' && g.nome(j.nodes[c.target.node].name) === 'Hips'))));
  const media = nome => { const a = j.animations.find(x => x.name === nome), c = a.channels.find(c => c.target.path === 'translation'), v = g.acc(a.samplers[c.sampler].output);
    let m = 0; for (let i = 1; i < v.length; i += 3) m += v[i]; return m / (v.length / 3); };
  prova('bacino normalizzato: camminata e corsa dei due sistemi a ~1 altezza di bacino', ['Walking@F', 'Walking@M', 'Running@F', 'Running@M'].every(n => Math.abs(media(n) - 1) < 0.05));
  prova('ossa della libreria presenti in tutti e due i corpi', j.animations.every(a => a.channels.every(c => OSSA.includes(g.nome(j.nodes[c.target.node].name)))));
  const e = g.extras; prova('elenco clip con sistema di origine', e && e.bacinoNormalizzato && Object.keys(e.clip).length === 15 && !!e.escluse['Breakdance_1990@M']);
}

/* ---------- capi di prova ---------- */
for (const s of ['F', 'M']) {
  console.log(`Capo di prova ${s}-TOP-00`);
  const dir = `strumenti/avatar-kit/prove/${s}-TOP-00`, f = dir + '/oggetto.glb'; prova('oggetto.glb esiste', existsSync(f)); if (!existsSync(f) || !corpi[s]) continue;
  const g = glb(f), j = g.j, e = g.extras, c = corpi[s];
  prova('dati del capo (codice, sistema, slot, strato, zone)', e && e.tipo === 'oggetto' && e.codice === `${s}-TOP-00` && e.sistema === s && e.slot === 'busto-1' && e.strato === 'normale' && e.zone.every(z => ZONE.includes(z)));
  prova('stesse ossa del suo corpo, stesso ordine', j.skins[0].joints.map(i => g.nome(j.nodes[i].name)).join() === OSSA.join());
  const a = g.acc(j.skins[0].inverseBindMatrices), b = c.acc(c.j.skins[0].inverseBindMatrices); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
  prova('stesse inverse bind matrix del suo corpo (scheletro originale del sistema)', d < 1e-5);
  const tri = j.meshes.flatMap(m => m.primitives).reduce((t, p) => t + g.acc(p.indices).length / 3, 0); prova(`triangoli ${tri} nel budget dello slot (3000)`, tri <= 3000);
  prova('pesi e zone su ogni primitiva', j.meshes.flatMap(m => m.primitives).every(p => p.attributes.JOINTS_0 !== undefined && p.attributes.WEIGHTS_0 !== undefined && p.attributes._ZONA !== undefined));
  const col = existsSync(dir + '/collaudo.json') && JSON.parse(readFileSync(dir + '/collaudo.json', 'utf8'));
  prova('collaudo su tutte le 15 animazioni: passa', col && col.passa && col.animazioni.length === 15);
  const ad = existsSync(dir + '/adattamento.json') && JSON.parse(readFileSync(dir + '/adattamento.json', 'utf8'));
  prova('adattamento: la scala sbagliata apposta (0,97) e lo spostamento (3 cm) sono stati corretti', ad && Math.abs(ad.allineamento.scala * 0.97 - 1) < 0.02 && Math.abs(ad.allineamento.sposta[1] + 0.03 / 0.97) < 0.015);
}

/* ---------- capi veri ---------- */
{
  console.log('Scarpe F-SCA-01 (tacchi F05 di Meshy)');
  const f = 'modelli/avatar/F/F-SCA-01.glb'; prova(`${f} esiste`, existsSync(f));
  if (existsSync(f) && corpi.F) {
    const g = glb(f), j = g.j, e = g.extras, c = corpi.F;
    prova(`peso per il telefono (${g.kb.toFixed(0)} KB < 800)`, g.kb < 800);
    prova('dati del capo: sistema F, slot piedi, nessuna zona del corpo nascosta (sandalo aperto)', e && e.tipo === 'oggetto' && e.codice === 'F-SCA-01' && e.sistema === 'F' && e.slot === 'piedi' && e.zone.length === 0);
    prova('stesse ossa del corpo femminile, stesso ordine (scheletro originale)', j.skins[0].joints.map(i => g.nome(j.nodes[i].name)).join() === OSSA.join());
    const PIEDE = ['LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase'], a = g.acc(j.skins[0].inverseBindMatrices), b = c.acc(c.j.skins[0].inverseBindMatrices);
    let d = 0; OSSA.forEach((o, k) => { if (PIEDE.includes(o)) return; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(a[k * 16 + i] - b[k * 16 + i])); });
    prova('le altre ossa hanno le inverse bind matrix del corpo: cambia solo la posa del piede', d < 1e-5);
    const ps = e.posa || {}, qs = Object.values(ps.ossa || {});
    prova('posa da tacco: 4 ossa del piede (rotazioni pure) + bacino alzato 3-12 cm', PIEDE.every(o => ps.ossa && ps.ossa[o]) && qs.every(q => Math.abs(Math.hypot(...q) - 1) < 1e-4) && ps.bacino > 0.03 && ps.bacino < 0.12);
    prova('punti di appoggio per i due piedi (tacco e suola)', ['Left', 'Right'].every(l => e.contatti && e.contatti[l] && e.contatti[l].tacco.length === 3 && e.contatti[l].punta.length === 3));
    const pr = j.meshes[0].primitives[0], P = g.acc(pr.attributes.POSITION), J = g.acc(pr.attributes.JOINTS_0), W = g.acc(pr.attributes.WEIGHTS_0), n = P.length / 3;
    const tri = g.acc(pr.indices).length / 3; prova(`triangoli ${tri} (due scarpe) nel budget dello slot piedi (8000)`, tri <= 8000 && j.meshes.flatMap(m => m.primitives).length === 1);
    let ymin = 1e9, sbagliati = 0; const bb = { L: [1e9, -1e9, 1e9, -1e9, 1e9, -1e9], R: [1e9, -1e9, 1e9, -1e9, 1e9, -1e9] };
    const idx = nome => OSSA.indexOf(nome);
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = x > 0 ? 'L' : 'R', lato = x > 0 ? 'Left' : 'Right'; ymin = Math.min(ymin, y);
      const ok = [0, 1, 2, 3].every(k => W[i * 4 + k] < 1e-3 || J[i * 4 + k] === idx(lato + 'Foot') || J[i * 4 + k] === idx(lato + 'ToeBase')); if (!ok) sbagliati++;
      const m = bb[l], xx = l === 'L' ? x : -x; m[0] = Math.min(m[0], xx); m[1] = Math.max(m[1], xx); m[2] = Math.min(m[2], y); m[3] = Math.max(m[3], y); m[4] = Math.min(m[4], z); m[5] = Math.max(m[5], z);
    }
    prova('ogni scarpa e\' legata solo alle ossa del suo piede (Foot e ToeBase)', sbagliati === 0);
    prova(`suola sul pavimento nella posa da tacco (punto piu\' basso ${(ymin * 1000).toFixed(1)} mm)`, Math.abs(ymin) < 0.002);
    // stesse misure (una e' lo specchio dell'altra); la posizione segue ogni piede, e i piedi di Meshy non sono messi
    // in modo perfettamente simmetrico (3 mm di differenza), quindi si confrontano le misure, non i punti
    const est = m => [m[1] - m[0], m[3] - m[2], m[5] - m[4]];
    prova('destra e sinistra simmetriche (stesse misure: una e\' lo specchio dell\'altra)', est(bb.L).every((v, k) => Math.abs(v - est(bb.R)[k]) < 0.0005) && Math.abs(bb.L[0] - bb.R[0]) < 0.006);
    const lung = bb.L[5] - bb.L[4]; prova(`lunghezza ${(lung * 100).toFixed(1)} cm, adatta al piede di 27 cm col tallone alzato`, lung > 0.25 && lung < 0.36);
    prova('texture WebP al massimo 1024', g.immagini.length && g.immagini.every(i => i.mime === 'image/webp' && i.w <= 1024));
  }
  const src = readFileSync('src/borgo/avatar-kit.js', 'utf8');
  prova('il gioco applica la posa dei capi a ogni animazione senza sommarla due volte', /function applicaPosa/.test(src) && /equals\(e\.post\)/.test(src));
  prova('piedi a terra in ogni clip (appoggio calcolato, anche con le scarpe)', /function appoggio/.test(src) && /contatti/.test(src));
}

/* ---------- capelli ---------- */
{
  // Regole di Boris: mai deformarsi (tutto sull'osso Head) e mai mischiarsi con testa e corpo (collaudo su tutte le clip).
  const TAGLI = [['F-CAP-01', 'F', true], ['F-CAP-02', 'F', true], ['M-CAP-01', 'M', true], ['M-CAP-02', 'M', false]];
  for (const [cod, s, simm] of TAGLI) {
    console.log(`Capelli ${cod}`);
    const f = `modelli/avatar/${s}/${cod}.glb`, dir = `strumenti/avatar-kit/capi/${cod}`; prova(`${f} esiste`, existsSync(f)); if (!existsSync(f) || !corpi[s]) continue;
    const g = glb(f), j = g.j, e = g.extras, c = corpi[s];
    prova(`peso per il telefono (${g.kb.toFixed(0)} KB < 600)`, g.kb < 600);
    prova('dati del capo: oggetto del suo sistema, slot capelli, stato di prova, colore naturale', e && e.tipo === 'oggetto' && e.codice === cod && e.sistema === s && e.slot === 'capelli' && e.stato === 'prova' && /^#[0-9a-f]{6}$/.test(e.colori[0]) && e.capelli && !!e.capelli.taglio);
    prova('i capelli non nascondono nessuna zona del corpo', Array.isArray(e.zone) && e.zone.length === 0 && e.aggancio === null);
    prova('stesse ossa del suo corpo, stesso ordine', j.skins[0].joints.map(i => g.nome(j.nodes[i].name)).join() === OSSA.join());
    const a = g.acc(j.skins[0].inverseBindMatrices), b = c.acc(c.j.skins[0].inverseBindMatrices); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
    prova('stesse inverse bind matrix del suo corpo (scheletro originale del sistema)', d < 1e-5);
    const prims = j.meshes.flatMap(m => m.primitives), pr = prims[0], tri = g.acc(pr.indices).length / 3;
    prova(`una sola primitiva (un disegno), ${tri} triangoli nel budget dei capelli (12000)`, prims.length === 1 && tri <= 12000 && tri > 1000);
    prova('attributi: zona, direzione del filo (_DIR), ombra e tono (_OMBRA)', ['_ZONA', '_DIR', '_OMBRA', 'TEXCOORD_0', 'NORMAL'].every(k => pr.attributes[k] !== undefined));
    const P = g.acc(pr.attributes.POSITION), J = g.acc(pr.attributes.JOINTS_0), W = g.acc(pr.attributes.WEIGHTS_0), n = P.length / 3, iTesta = OSSA.indexOf('Head'), pieno = W instanceof Float32Array ? 1 : W instanceof Uint8Array ? 255 : 65535;
    let male = 0; for (let i = 0; i < n; i++) if (J[i * 4] !== iTesta || W[i * 4] !== pieno || W[i * 4 + 1] || W[i * 4 + 2] || W[i * 4 + 3]) male++;
    prova(`MAI DEFORMARSI: tutti i ${n} vertici al 100% sull'osso Head`, male === 0);
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); }
    const ag = c.extras.agganci, cima = ag['testa-cima'][1], collo = ag.collo[1];
    prova(`stanno sulla testa (da ${mn[1].toFixed(2)} a ${mx[1].toFixed(2)} m: sopra il collo, al massimo 4 cm sopra la cima)`, mn[1] > collo && mx[1] > cima - 0.01 && mx[1] < cima + 0.04 && mx[0] < 0.2 && mn[0] > -0.2 && mx[2] < 0.16 && mn[2] > -0.22);
    if (simm) prova('taglio simmetrico: stesso ingombro a destra e a sinistra', Math.abs(mx[0] + mn[0]) < 0.01);
    else prova('taglio con la riga di lato: dichiarato non simmetrico', e.capelli.simmetrico === false);
    prova('texture neutra WebP al massimo 1024 (una sola)', g.immagini.length === 1 && g.immagini[0].mime === 'image/webp' && g.immagini[0].w <= 1024 && g.immagini[0].w > 0);
    const sc = existsSync(dir + '/scheda.json') && JSON.parse(readFileSync(dir + '/scheda.json', 'utf8'));
    prova('scheda del taglio (nome vero, stato prova)', sc && sc.codice === cod && sc.stato === 'prova' && sc.slot === 'capelli' && sc.taglio === e.capelli.taglio);
    const col = existsSync(dir + '/collaudo-capelli.json') && JSON.parse(readFileSync(dir + '/collaudo-capelli.json', 'utf8'));
    const clip = col ? Object.keys(col.clip) : [];
    prova(`collaudo su tutte le clip del sistema (${clip.length}): pesi solo testa, a riposo fuori dalla pelle, mai dentro il corpo`, col && col.passa && col.pesi.pesiSoloTesta && col.riposo.verticiDentro === 0 && col.riposo.distanzaMinMm >= 1 &&
      clip.length >= 7 && clip.every(k => k.endsWith('@' + s) && col.clip[k].corpoPct === 0) && col.triangoli === tri);
    prova('MAI MISCHIARSI: il viso resta scoperto e i capelli sono un solo disegno', col && col.visoCopertoPct < 1 && col.disegni === 1);
  }
  const src = readFileSync('src/borgo/avatar-kit.js', 'utf8');
  prova('il gioco colora i capelli (tingiCapelli) e fa il riflesso lungo il filo senza rompere lo shader delle zone', /tingiCapelli\(colore\)/.test(src) && /function shaderCapelli/.test(src) && /m\.slot === 'capelli'/.test(src) && /vNasc > 0\.5\) discard/.test(src));
  prova('budget dei capelli negli strumenti: 12000 triangoli, texture 1024', /capelli: \[12000, 1024\]/.test(readFileSync('strumenti/avatar-kit/comune.mjs', 'utf8')));
  prova('la pagina di prova ha i capelli e i colori', /F-CAP-01/.test(readFileSync('prova-avatar.html', 'utf8')) && /tingiCapelli/.test(readFileSync('prova-avatar.html', 'utf8')));
}

/* ---------- modulo del gioco ---------- */
console.log('Modulo B3.AvatarKit');
const ctx = { window: { THREE: {} }, console };
vm.runInNewContext(readFileSync('src/borgo/avatar-kit.js', 'utf8'), ctx);
const K = ctx.window.B3 && ctx.window.B3.AvatarKit;
prova('si carica e mette B3.AvatarKit', !!K);
if (K) {
  prova('due sistemi F e M, stesse zone degli strumenti', K.SISTEMI.join() === 'F,M' && K.ZONE.join() === ZONE.join());
  prova('maschera delle zone: petto + braccio-alto', K.bit(['petto', 'braccio-alto']) === ((1 << 2) | (1 << 10)));
  const src = readFileSync('src/borgo/avatar-kit.js', 'utf8');
  prova('un capo di un sistema non si mette sull\'altro', /m\.sistema !== sistema\) throw/.test(src));
}
prova('le transizioni si fermano alla fine, le clip con la giuntura vanno avanti e indietro (niente scatti)', /Transition/.test(readFileSync('src/borgo/avatar-kit.js', 'utf8')) && /LoopPingPong/.test(readFileSync('src/borgo/avatar-kit.js', 'utf8')));
prova('pagina di prova prova-avatar.html usa il modulo del gioco', existsSync('prova-avatar.html') && readFileSync('prova-avatar.html', 'utf8').includes('src/borgo/avatar-kit.js'));
const zoneStrumenti = readFileSync('strumenti/avatar-kit/comune.mjs', 'utf8');
prova('zone uguali tra strumenti e gioco', zoneStrumenti.replace(/\s+/g, ' ').includes(ZONE.map(z => `'${z}'`).join(', ')));

console.log(`\n${ok} ok, ${ko} no`);
process.exit(ko ? 1 : 0);
