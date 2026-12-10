// Prove dell'avatar "chibi" da modello 3D (src/borgo/avatar-chibi.js + modelli/avatar-chibi.glb, dicembre 2026).
// Senza browser: three.js e i file del borgo girano in un contesto finto; il .glb viene letto qui a mano (niente GLTFLoader,
// che ha bisogno delle immagini del browser) e passato a B.AvatarChibi.prepara().
//   node test/avatar-chibi.test.mjs
// Controlla che: il file sia leggero (peso, triangoli, texture, una mesh sola con la pelle, niente mappe in piu');
// l'avatar abbia le parti che il gioco si aspetta (root, corpo, testa, proxy, parti, ginocchia e gomiti); respiro, camminata,
// seduto, bici e saluti girino con numeri veri e muovano gambe e braccia; con l'interruttore spento torni l'avatar di sempre.
// Camminata e corsa: il piede d'appoggio non deve strisciare (meno di 2 cm per appoggio a ogni velocita'), niente scatti
// quando si parte e ci si ferma, da fermo tutto come prima.
import { readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- contesto finto ---------- */
function contesto() {
  const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : nulla(), apply: () => nulla(), set: () => true });
  const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => nulla(), addEventListener() { }, toDataURL: () => '' });
  const mondo = {
    console: { log() { }, warn() { }, error: console.error }, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
    document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
    navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }
  };
  mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
  vm.createContext(mondo);
  const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
  ['src/librerie/three.js', 'src/borgo/configurazione.js', 'src/borgo/base.js', 'src/borgo/avatar.js', 'src/borgo/modelli-glb.js', 'src/borgo/avatar-chibi.js', 'src/borgo/bici.js'].forEach(carica);
  return mondo;
}
const M = contesto(), B = M.B3, T = M.THREE;

/* ---------- il file ---------- */
const FILE = 'modelli/avatar-chibi.glb';
const dati = readFileSync(FILE), peso = statSync(FILE).size;
const lj = dati.readUInt32LE(12), js = JSON.parse(dati.subarray(20, 20 + lj).toString('utf8')), bin = dati.subarray(20 + lj + 8);
const TIPI = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) {
  const a = js.accessors[i], v = js.bufferViews[a.bufferView], C = TIPI[a.componentType], n = a.count * NUM[a.type];
  const copia = bin.buffer.slice(bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0) + n * C.BYTES_PER_ELEMENT);
  return { a: new C(copia), n: NUM[a.type], norm: !!a.normalized };
}
const prim = js.meshes[0].primitives[0], att = prim.attributes;
const ind = acc(prim.indices), nTri = ind.a.length / 3, nVert = js.accessors[att.POSITION].count;
// lato della texture: si legge dall'intestazione del JPEG (segmento SOF)
function latoJpeg(b) { let i = 2; while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; } return [0, 0]; }
const vImg = js.bufferViews[js.images[0].bufferView], img = bin.subarray(vImg.byteOffset || 0, (vImg.byteOffset || 0) + vImg.byteLength), lato = latoJpeg(img);
const mat = js.materials[0];

console.log('File');
prova('modelli/avatar-chibi.glb esiste e pesa al massimo 2,5 MB (' + (peso / 1024 | 0) + ' KB)', peso > 100000 && peso <= 2.5 * 1024 * 1024);
prova('il corpo e\' una mesh sola, fra 8 e 16 mila triangoli (' + nTri + ', ' + nVert + ' vertici), piu\' i capelli originali a parte', js.meshes[0].primitives.length === 1 && nTri >= 8000 && nTri <= 16000 && js.meshes.length === 2 && js.meshes[1].name === 'capelli-ribelle');
prova('una texture JPEG al massimo 1024 (' + lato.join('x') + ') e la maschera delle zone in PNG', js.images.length === 2 && js.images[0].mimeType === 'image/jpeg' && lato[0] > 0 && lato[0] <= 1024 && lato[1] <= 1024 && js.images[1].mimeType === 'image/png');
prova('niente mappa del metallo e niente mappa di rilievo', !mat.normalTexture && !mat.pbrMetallicRoughness.metallicRoughnessTexture && !mat.occlusionTexture);
prova('ha la pelle: 11 ossa coi nomi che il gioco conosce', js.skins.length === 1 && js.skins[0].joints.length === 11 && B.AvatarChibi.ORDINE.every(n => js.nodes.some(q => q.name === n)));
const pesi = acc(att.WEIGHTS_0), giunti = acc(att.JOINTS_0);
let sommeOk = true, giuntiOk = true; for (let i = 0; i < nVert; i++) { const s = pesi.a[i * 4] + pesi.a[i * 4 + 1] + pesi.a[i * 4 + 2] + pesi.a[i * 4 + 3]; if (s !== 255) sommeOk = false; for (let k = 0; k < 4; k++) if (giunti.a[i * 4 + k] > 10) giuntiOk = false; }
prova('i pesi della pelle di ogni vertice sommano a 1 e puntano a ossa vere', sommeOk && giuntiOk && pesi.norm);
const pos = acc(att.POSITION); let yMin = 1e9, yMax = -1e9, zPiedi = 0, nPiedi = 0;
for (let i = 0; i < nVert; i++) { const y = pos.a[i * 3 + 1]; yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); if (y < 0.12) { zPiedi += pos.a[i * 3 + 2]; nPiedi++; } }
prova('piedi a terra (y = 0) e punte verso +z, come gli avatar di codice', Math.abs(yMin) < 0.002 && yMax > 1.5 && zPiedi / nPiedi > 0.02);

/* ---------- dal file al gioco ---------- */
function datiGrezzi() {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(acc(att.POSITION).a, 3)); g.setAttribute('normal', new T.BufferAttribute(acc(att.NORMAL).a, 3)); g.setAttribute('uv', new T.BufferAttribute(acc(att.TEXCOORD_0).a, 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(giunti.a), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(pesi.a, 4, true)); g.setIndex(new T.BufferAttribute(ind.a, 1));
  const gi = js.skins[0].joints, genitore = i => gi.findIndex(j => (js.nodes[j].children || []).includes(gi[i]));
  const ass = i => { const p = genitore(i), t = js.nodes[gi[i]].translation || [0, 0, 0], q = p < 0 ? [0, 0, 0] : ass(p); return [t[0] + q[0], t[1] + q[1], t[2] + q[2]]; };
  if (att._ARTO !== undefined) g.setAttribute('_arto', new T.BufferAttribute(acc(att._ARTO).a, 2));
  if (prim.targets) { g.morphAttributes.position = [new T.BufferAttribute(acc(prim.targets[0].POSITION).a, 3)]; g.morphTargetsRelative = true; }
  // capelli originali (seconda mesh)
  const pc = js.meshes[1] && js.meshes[1].primitives[0], cap = pc ? new T.BufferGeometry() : null;
  if (cap) { cap.setAttribute('position', new T.BufferAttribute(acc(pc.attributes.POSITION).a, 3)); cap.setAttribute('normal', new T.BufferAttribute(acc(pc.attributes.NORMAL).a, 3)); cap.setIndex(new T.BufferAttribute(acc(pc.indices).a, 1)); }
  return { geometria: g, ossa: gi.map((j, i) => ({ nome: js.nodes[j].name, genitore: genitore(i), pos: ass(i) })), map: new T.Texture(), masc: new T.Texture(), capelli: cap };
}
console.log('Interruttore');
// Dal 10/12/2026 di serie ci sono gli avatar nuovi F/M ('kit', src/borgo/avatar-nuovo.js): qui si prova il chibi accendendolo a mano.
prova('di serie: B.CFG.avatarModello = \'kit\' (avatar nuovi); il chibi resta pronto con \'chibi\'', B.CFG.avatarModello === 'kit');
B.CFG.avatarModello = 'chibi';
prova('acceso con B.CFG.avatarModello = \'chibi\'', B.AvatarChibi.attivo() && B.AvatarChibi.perChi('io'));
prova('lo indossano il giocatore e tutti gli abitanti (\'*\'); con un elenco solo quelli', B.CFG.avatarModelloDemo === '*' && B.AvatarChibi.perChi('u1') && (() => { const v = B.CFG.avatarModelloDemo; B.CFG.avatarModelloDemo = ['u2']; const r = B.AvatarChibi.perChi('u2') && !B.AvatarChibi.perChi('u1'); B.CFG.avatarModelloDemo = v; return r; })());
prova('finche\' il file non e\' arrivato non c\'e\' (si vede l\'avatar di sempre)', !B.AvatarChibi.pronto && B.AvatarChibi.crea({}) === null);
B.AvatarChibi.prepara(datiGrezzi());
prova('col file arrivato e\' pronto', B.AvatarChibi.pronto && !!B.AvatarChibi.base);

/* ---------- l'avatar ---------- */
console.log('Avatar');
const look = B.CFG && M.CONFIG && M.CONFIG.utentiDemo ? M.CONFIG.utentiDemo[1].look : {};
const av = B.AvatarChibi.per('io', look), vecchio = B.unisciAvatar(B.creaAvatar(look));
prova('B.AvatarChibi.per(\'io\') da\' l\'avatar chibi', !!av && av.chibi === true);
const haParti = a => !!(a.root && a.root.isObject3D && a.corpo && a.corpo.parent === a.root && a.testa && a.testa.isObject3D && a.proxy && a.proxy.userData.avatar === true && a.proxy.visible === false
  && a.parti && ['busto', 'bL', 'bR', 'gL', 'gR'].every(k => a.parti[k] && a.parti[k].isObject3D) && a.parti.gL.userData.gin && a.parti.gR.userData.gin && a.parti.bL.userData.go && a.parti.bR.userData.go
  && typeof a.aggiorna === 'function' && typeof a.faiEmote === 'function' && a.look && 'sedT' in a && 'sdrT' in a && 'bicT' in a && 'fase' in a);
prova('ha le stesse parti dell\'avatar di codice (root, corpo, testa, proxy, parti, ginocchia, gomiti, aggiorna, faiEmote)', haParti(av) && haParti(vecchio));
let mesh = [], pelle = null; av.root.traverse(o => { if (o.isMesh && o.visible) { mesh.push(o); if (o.isSkinnedMesh) pelle = o; } });
prova('si disegna in un colpo solo: una mesh con la pelle (' + nTri + ' triangoli), 11 ossa del file + 2 dei piedi', mesh.length === 1 && !!pelle && pelle.skeleton.bones.length === 13);
prova('materiale a toni del gioco (stessa sfumatura di B.M), con la texture, senza contorno nero', pelle.material.isMeshToonMaterial && pelle.material.gradientMap === B.M('#fff').gradientMap && !!pelle.material.map && pelle.children.length === 0);
const alto = a => { a.root.updateMatrixWorld(true); const b = new T.Box3(); a.root.traverse(o => { if (o.isMesh && o.visible && o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } }); return b.max.y - b.min.y; };
const hC = alto(av), hV = alto(vecchio);
prova('alto come gli avatar di codice (chibi ' + hC.toFixed(2) + ', di codice ' + hV.toFixed(2) + '), sotto il nome a 2,5', hC > 1.7 && hC < 2.4 && Math.abs(hC - hV) < 0.45);
prova('unisciAvatar lo lascia stare', B.unisciAvatar(av) === av && av.root.getObjectByName('avatar-chibi') === pelle);

/* ---------- animazione ---------- */
console.log('Animazione');
function numeriVeri(a) { let b = true; a.root.traverse(o => { for (const v of [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w]) if (!Number.isFinite(v)) b = false; }); return b; }
// punta di un osso nel mondo dopo la posa (un punto 0,3 sotto l'osso)
const punta = (a, o) => { a.root.updateMatrixWorld(true); return new T.Vector3(0, -0.3, 0).applyMatrix4(o.matrixWorld); };
function giro(a, vel, passi, fn) {
  let minG = 1e9, maxG = -1e9, minB = 1e9, maxB = -1e9, minY = 1e9, maxY = -1e9, veri = true, t = 0;
  for (let i = 0; i < passi; i++) { t += 1 / 60; a.root.position.z += vel / 60; a.aggiorna(1 / 60, vel, t); if (fn) fn(a, t); if (!numeriVeri(a)) veri = false;
    const z0 = a.root.position.z, g = punta(a, a.parti.gL.userData.gin).z - z0, b = punta(a, a.parti.bL.userData.go).z - z0, y = a.corpo.position.y;
    minG = Math.min(minG, g); maxG = Math.max(maxG, g); minB = Math.min(minB, b); maxB = Math.max(maxB, b); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { gamba: maxG - minG, braccio: maxB - minB, salto: maxY - minY, veri };
}
const fermo = giro(av, 0, 240);
prova('da fermo respira: si muove appena, senza scatti', fermo.veri && fermo.salto > 0.002 && fermo.salto < 0.05 && fermo.gamba < 0.02);
// da fermo tutto come prima della camminata nuova: il respiro alza il corpo di 8 mm, gambe dritte, piedi dritti, braccia lungo i fianchi
prova('da fermo e\' come prima: gambe dritte, piedi piatti, braccia e respiro di sempre', (() => { let b = true; const O = av.ossa;
  for (let i = 0; i < 200; i++) { const t = 10 + i / 60, r = Math.sin(t * 2.1); av.aggiorna(1 / 60, 0, t);
    if (Math.abs(av.corpo.position.y - r * 0.008) > 1e-6 || Math.abs(O.gL.rotation.x) > 0.03 || Math.abs(O.gR.rotation.x) > 0.03 || Math.abs(O.ginL.rotation.x) > 0.05 || Math.abs(O.ginR.rotation.x) > 0.05) b = false;
    if (Math.abs(O.bL.rotation.x) > 1e-6 || Math.abs(O.bL.rotation.z - (0.24 + r * 0.012 - 0.83)) > 1e-6 || Math.abs(O.goL.rotation.x + 0.12) > 1e-6 || Math.abs(O.busto.rotation.x - r * 0.012) > 1e-6 || Math.abs(O.testa.rotation.x - r * 0.014) > 1e-6) b = false;
    if (2 * Math.acos(Math.min(1, Math.abs(O.pieL.quaternion.w))) > 0.03 || Math.abs(O.bacino.rotation.y) > 1e-6 || Math.abs(O.bacino.position.x) > 1e-6) b = false; }
  return b; })());
const cammina = giro(av, B.CFG.velocita * 0.5, 240), corre = giro(av, B.CFG.velocita * 1.7, 240);
prova('cammina: gambe e braccia vanno avanti e indietro (gamba ' + cammina.gamba.toFixed(2) + ', braccio ' + cammina.braccio.toFixed(2) + ')', cammina.veri && cammina.gamba > 0.08 && cammina.braccio > 0.05);
prova('corre: braccia piu\' ampie della camminata e il corpo saltella (' + (corre.salto * 100).toFixed(1) + ' cm)', corre.veri && corre.braccio > cammina.braccio && corre.salto > 0.03 && corre.salto < 0.12);
giro(av, 0, 90);

/* ---------- i piedi non strisciano ---------- */
console.log('Passi');
// Un percorso: fn(t, dt) -> { v, dir, yaw }. Per ogni appoggio (piede piantato) somma di quanto si sposta sul terreno il punto della
// scarpa che tocca (punta o tallone: la scarpa rotola); intanto controlla che il piede piantato tocchi terra e che niente scatti.
const PD = B.AvatarChibi.base.piede, VP = new T.Vector3(), VT = new T.Vector3();
function percorso(fn, durata, dt = 1 / 60) {
  const a = B.AvatarChibi.crea({}), P = a.passo, ossa = Object.values(a.ossa), qp = ossa.map(o => o.quaternion.clone()), pr = [{}, {}], era = [false, false], sc = [0, 0];
  let t = 0, x = 0, z = 0, striscio = 0, staccato = 0, sotto = 0, scatto = 0, scattoY = 0, veri = true, yP = 0, passi = 0, strada = 0, fP = 0, volo = 0, n = 0, ginMax = 0;
  for (let i = 0; i < durata / dt; i++) {
    t += dt; const c = fn(t, dt); x += Math.sin(c.dir) * c.v * dt; z += Math.cos(c.dir) * c.v * dt;
    a.root.position.set(x, 0, z); a.root.rotation.y = c.yaw == null ? c.dir : c.yaw; a.aggiorna(dt, c.v, t); a.root.updateMatrixWorld(true); if (!numeriVeri(a)) veri = false;
    ['L', 'R'].forEach((l, j) => { const f = P[l], o = a.ossa['pie' + l]; VP.set(0, -PD.y, PD.zt).applyMatrix4(o.matrixWorld); VT.set(0, -PD.y, -PD.zh).applyMatrix4(o.matrixWorld);
      sotto = Math.min(sotto, VP.y, VT.y);
      if (f.pl && era[j]) { sc[j] += Math.min(Math.hypot(VP.x - pr[j].px, VP.z - pr[j].pz), Math.hypot(VT.x - pr[j].tx, VT.z - pr[j].tz)); staccato = Math.max(staccato, Math.min(VP.y, VT.y)); striscio = Math.max(striscio, sc[j]); } else sc[j] = 0;
      pr[j].px = VP.x; pr[j].pz = VP.z; pr[j].tx = VT.x; pr[j].tz = VT.z; era[j] = f.pl; });
    if (i > 2) { ossa.forEach((o, j) => { scatto = Math.max(scatto, 2 * Math.acos(Math.min(1, Math.abs(o.quaternion.dot(qp[j]))))); }); scattoY = Math.max(scattoY, Math.abs(a.corpo.position.y - yP)); }
    ossa.forEach((o, j) => qp[j].copy(o.quaternion)); yP = a.corpo.position.y; ginMax = Math.max(ginMax, a.ossa.ginL.rotation.x, a.ossa.ginR.rotation.x);
    if (t > 1) { const d = P.G.phi - fP; passi += 2 * (d < -0.5 ? d + 1 : d); strada += c.v * dt; n++; if (!P.L.pl && !P.R.pl) volo++; } fP = P.G.phi;
  }
  return { a, striscio, staccato, sotto, scatto, scattoY, veri, passo: strada / passi, volo: volo / n, ginMax };
}
const dritto = v => percorso(() => ({ v, dir: 0 }), 6), R = {};
for (const v of [1, 2.3, 4.6, 7.82]) R[v] = dritto(v);
const cm = x => (x * 100).toFixed(2);
for (const v of [1, 2.3, 4.6, 7.82]) prova('a ' + v + ' unita\'/s il piede d\'appoggio non striscia (' + cm(R[v].striscio) + ' cm per appoggio, deve stare sotto 2) e tocca terra', R[v].veri && R[v].striscio < 0.02 && R[v].staccato < 0.01 && R[v].sotto > -0.01);
prova('il passo si allunga con la velocita\' (' + [1, 2.3, 4.6, 7.82].map(v => R[v].passo.toFixed(2)).join(' < ') + ' a passo) e resta alla portata delle gambe', R[1].passo < R[2.3].passo && R[2.3].passo < R[4.6].passo && R[4.6].passo < R[7.82].passo && R[1].passo < 0.45);
prova('piano cammina (sempre un piede a terra), veloce corre (un momento in volo fra un appoggio e l\'altro)', R[1].volo === 0 && R[4.6].volo > 0.2 && R[7.82].volo > R[4.6].volo);
prova('le ginocchia si piegano ma non si chiudono (al massimo ' + R[4.6].ginMax.toFixed(2) + ' rad)', [1, 2.3, 4.6, 7.82].every(v => R[v].ginMax > 0.5 && R[v].ginMax < 2));
prova('anche a 30 e a 20 fotogrammi al secondo', (() => { const a = percorso(() => ({ v: 4.6, dir: 0 }), 6, 1 / 30), b = percorso(() => ({ v: 4.6, dir: 0 }), 6, 1 / 20); return a.veri && b.veri && a.striscio < 0.02 && b.striscio < 0.02; })());
const curva = percorso(t => ({ v: 4.6, dir: t * 1.5 }), 8);
prova('in curva i piedi restano piantati (' + cm(curva.striscio) + ' cm)', curva.veri && curva.striscio < 0.02 && curva.staccato < 0.01);
// partire e fermarsi come nel gioco (la velocita' sale e scende morbida): niente scatti piu' forti di quelli della corsa a regime
const vaEVieni = vmax => { let v = 0; return (t, dt) => { const on = (t % 3) < 1.6; v += ((on ? vmax : 0) - v) * (1 - Math.exp(-dt * (on ? 11 : 15))); return { v: v < 0.01 ? 0 : v, dir: 0 }; }; };
for (const v of [2.3, 4.6, 7.82]) { const r = percorso(vaEVieni(v), 9);
  prova('parte e si ferma a ' + v + ': nessuno scatto (giunture ' + r.scatto.toFixed(2) + ' rad per fotogramma, a regime ' + R[v].scatto.toFixed(2) + '; corpo ' + cm(r.scattoY) + ' cm) e piedi fermi (' + cm(r.striscio) + ' cm)',
    r.veri && r.scatto < Math.max(1.0, R[v].scatto * 1.35) && r.scattoY < 0.03 && r.striscio < 0.02); }
prova('dopo essersi fermato i piedi tornano sotto il corpo, piantati, e le gambe dritte', (() => { const r = percorso((t, dt) => vaEVieni(4.6)(t < 1.6 ? t : 2, dt), 4), P = r.a.passo, O = r.a.ossa, z = r.a.root.position.z;
  return P.L.pl && P.R.pl && Math.abs(P.L.z - z) < 0.02 && Math.abs(P.R.z - z) < 0.02 && Math.abs(O.ginL.rotation.x) < 0.06 && Math.abs(O.ginR.rotation.x) < 0.06 && Math.abs(r.a.corpo.position.y) < 0.012; })());
prova('girandosi sul posto fa dei passetti (i piedi non ruotano strisciando)', (() => { let alzati = 0; const r = percorso(t => ({ v: 0, dir: 0, yaw: Math.min(t, 2) * 1.2 }), 3.5, 1 / 60), P = r.a.passo;
  const q = percorso(t => { return { v: 0, dir: 0, yaw: Math.min(t, 2) * 1.2 }; }, 1.5); if (!q.a.passo.L.pl || !q.a.passo.R.pl || q.a.passo.G.posa) alzati = 1;
  return r.veri && r.striscio < 0.02 && alzati === 1 && P.L.pl && P.R.pl && Math.abs(P.L.yaw - 2.4) < 0.06 && Math.abs(P.R.yaw - 2.4) < 0.06; })());
prova('gambe e braccia si alternano (piede sinistro avanti, braccio sinistro indietro)', (() => { const a = R[2.3].a; let ok2 = 0, tot = 0, t = 20;
  for (let i = 0; i < 240; i++) { t += 1 / 60; a.root.position.z += 2.3 / 60; a.aggiorna(1 / 60, 2.3, t); const P = a.passo, d = P.L.az - P.R.az; if (Math.abs(d) > 0.12) { tot++; if (d * a.ossa.bL.rotation.x > 0 && d * a.ossa.bR.rotation.x < 0) ok2++; } }
  return tot > 20 && ok2 / tot > 0.8; })());
prova('la strada fatta comanda il passo: contro un muro (velocita\' chiesta ma nessuno spostamento) non cammina sul posto', (() => { const a = B.AvatarChibi.crea({}); let t = 0; a.aggiorna(1 / 60, 0, 0); const f0 = a.passo.G.phi; for (let i = 0; i < 60; i++) { t += 1 / 60; a.aggiorna(1 / 60, 3, t); } return Math.abs(a.passo.L.ay - a.passo.R.ay) < 1e-3 && Math.abs(a.passo.L.az) < 1e-6 && Math.abs(a.passo.R.az) < 1e-6 && a.ossa.ginL.rotation.x < 0.06 && a.ossa.ginR.rotation.x < 0.06 && f0 >= 0; })());
prova('con av.tappeto = true cammina sul posto (anteprime)', (() => { const a = B.AvatarChibi.crea({}); a.tappeto = true; let t = 0, su = 0; for (let i = 0; i < 120; i++) { t += 1 / 60; a.aggiorna(1 / 60, 3, t); if (!a.passo.L.pl) su++; } return su > 10 && a.root.position.z === 0; })());
prova('un salto di posto (cambio stanza) rimette i piedi sotto il corpo', (() => { const a = R[4.6].a; a.root.position.x += 30; a.aggiorna(1 / 60, 4.6, 99); const P = a.passo; return Math.abs(P.L.cx - a.root.position.x) < 0.3 && Math.abs(P.R.cx - a.root.position.x) < 0.3 && Math.abs(P.L.cz - a.root.position.z) < 0.3 && numeriVeri(a); })());
console.log('Pose');
av.sedT = 1; const sed = giro(av, 0, 120);
prova('si siede: cosce in avanti, ginocchia piegate, corpo piu\' basso', sed.veri && av.sed > 0.95 && av.parti.gL.rotation.x < -1 && av.parti.gL.userData.gin.rotation.x > 1 && av.corpo.position.y < -0.1);
av.sedT = 0; av.sdrT = 1; const sdr = giro(av, 0, 200); av.sdrT = 0; giro(av, 0, 200);
prova('si sdraia e si rialza', sdr.veri && av.sdr < 0.05 && Math.abs(av.corpo.position.y) < 0.03);
av.bicT = 1; const bici = giro(av, 3, 200);
prova('in bici (i particolari in test/bici.test.mjs): pedala (le gambe girano), bacino sulla sella, mani in avanti alle manopole', bici.veri && bici.gamba > 0.05 && !!av.bs && av.bs.ped > 0.9 && av.corpo.position.y > 0.03
  && punta(av, av.parti.bL.userData.go).z - av.root.position.z > 0.15 && punta(av, av.parti.bR.userData.go).z - av.root.position.z > 0.15);
av.bicT = 0; giro(av, 0, 120);
let emoteOk = true; for (const tipo of ['saluta', 'balla', 'ridi', 'applaudi', 'evviva']) { av.faiEmote(tipo, 1.2); const r = giro(av, 0, 40); if (!r.veri || !av.emote) emoteOk = false; if (tipo === 'saluta' && !(punta(av, av.parti.bR.userData.go).y > punta(av, av.parti.bL.userData.go).y + 0.3)) emoteOk = false; giro(av, 0, 60); if (av.emote) emoteOk = false; }
prova('saluta (alza il braccio destro), balla, ride, applaude, esulta: e poi smette', emoteOk);
let liberato = true; try { B.liberaAvatar(av); } catch (e) { liberato = false; }
prova('liberaAvatar non butta via mesh e texture in comune', liberato && !!B.AvatarChibi.base.geo.attributes.position && B.AvatarChibi.crea({}) !== null);

/* ---------- spento ---------- */
console.log('Spento');
B.CFG.avatarModello = '';
prova('con B.CFG.avatarModello = \'\' torna l\'avatar di sempre', !B.AvatarChibi.attivo() && B.AvatarChibi.per('io', look) === null && !B.creaAvatar(look).chibi);
let chiamata = false; B.AvatarChibi.quandoPronto(() => { chiamata = true; });
prova('e nessuno scambio viene fatto', !chiamata);
const src = readFileSync('src/borgo/programma-principale.js', 'utf8');
prova('il gioco chiede l\'avatar chibi per "io" e ripiega su B.creaAvatar', /AvatarChibi\.per\('io', look\)/.test(src) && /B\.creaAvatar\(look\)/.test(src) && /AvatarChibi\.quandoPronto/.test(src));
prova('la pagina carica avatar-chibi.js dopo modelli-glb.js', (() => { const p = readFileSync('src/pagina.html', 'utf8'); const a = p.indexOf('modelli-glb.js'), b = p.indexOf('avatar-chibi.js'), c = p.indexOf('programma-principale.js'); return a > 0 && b > a && c > b; })());

console.log('\n' + ok + ' prove riuscite, ' + ko + ' fallite');
if (ko) process.exit(1);
