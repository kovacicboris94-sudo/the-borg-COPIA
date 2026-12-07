// Prove dell'avatar "chibi" da modello 3D (src/borgo/avatar-chibi.js + modelli/avatar-chibi.glb, dicembre 2026).
// Senza browser: three.js e i file del borgo girano in un contesto finto; il .glb viene letto qui a mano (niente GLTFLoader,
// che ha bisogno delle immagini del browser) e passato a B.AvatarChibi.prepara().
//   node test/avatar-chibi.test.mjs
// Controlla che: il file sia leggero (peso, triangoli, texture, una mesh sola con la pelle, niente mappe in piu');
// l'avatar abbia le parti che il gioco si aspetta (root, corpo, testa, proxy, parti, ginocchia e gomiti); respiro, camminata,
// seduto, bici e saluti girino con numeri veri e muovano gambe e braccia; con l'interruttore spento torni l'avatar di sempre.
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
  ['src/librerie/three.js', 'src/borgo/configurazione.js', 'src/borgo/base.js', 'src/borgo/avatar.js', 'src/borgo/modelli-glb.js', 'src/borgo/avatar-chibi.js'].forEach(carica);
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
prova('una mesh sola, fra 8 e 16 mila triangoli (' + nTri + ', ' + nVert + ' vertici)', js.meshes.length === 1 && js.meshes[0].primitives.length === 1 && nTri >= 8000 && nTri <= 16000);
prova('una texture sola, JPEG, al massimo 1024 (' + lato.join('x') + ')', js.images.length === 1 && js.images[0].mimeType === 'image/jpeg' && lato[0] > 0 && lato[0] <= 1024 && lato[1] <= 1024);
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
  return { geometria: g, ossa: gi.map((j, i) => ({ nome: js.nodes[j].name, genitore: genitore(i), pos: ass(i) })), map: new T.Texture() };
}
console.log('Interruttore');
prova('acceso di serie: B.CFG.avatarModello = \'chibi\'', B.CFG.avatarModello === 'chibi' && B.AvatarChibi.attivo() && B.AvatarChibi.perChi('io'));
prova('lo indossano il giocatore e gli abitanti di prova, non gli altri', B.AvatarChibi.perChi(B.CFG.avatarModelloDemo[0]) && !B.AvatarChibi.perChi('u1') && !B.AvatarChibi.perChi('agente-ada'));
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
prova('si disegna in un colpo solo: una mesh con la pelle (' + nTri + ' triangoli)', mesh.length === 1 && !!pelle && pelle.skeleton.bones.length === 11);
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
  for (let i = 0; i < passi; i++) { t += 1 / 60; a.aggiorna(1 / 60, vel, t); if (fn) fn(a, t); if (!numeriVeri(a)) veri = false;
    const g = punta(a, a.parti.gL.userData.gin).z, b = punta(a, a.parti.bL.userData.go).z, y = a.corpo.position.y;
    minG = Math.min(minG, g); maxG = Math.max(maxG, g); minB = Math.min(minB, b); maxB = Math.max(maxB, b); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  return { gamba: maxG - minG, braccio: maxB - minB, salto: maxY - minY, veri };
}
const fermo = giro(av, 0, 240);
prova('da fermo respira: si muove appena, senza scatti', fermo.veri && fermo.salto > 0.002 && fermo.salto < 0.05 && fermo.gamba < 0.02);
const cammina = giro(av, B.CFG.velocita * 0.5, 240), corre = giro(av, B.CFG.velocita, 240);
prova('cammina: gambe e braccia vanno avanti e indietro (gamba ' + cammina.gamba.toFixed(2) + ', braccio ' + cammina.braccio.toFixed(2) + ')', cammina.veri && cammina.gamba > 0.08 && cammina.braccio > 0.05);
prova('corre: il passo e\' piu\' lungo della camminata e il corpo saltella', corre.veri && corre.gamba > cammina.gamba && corre.salto > 0.03);
prova('gambe e braccia si alternano (sinistra avanti, destra indietro)', (() => { av.fase = Math.PI / 2; av.aggiorna(1e-6, B.CFG.velocita, 1); return av.parti.gL.rotation.x * av.parti.gR.rotation.x < 0 && av.parti.bL.rotation.x * av.parti.bR.rotation.x < 0 && av.parti.gL.rotation.x * av.parti.bL.rotation.x < 0; })());
const fase0 = av.fase; av.aggiorna(1 / 60, 3, 1);
prova('la fase del passo avanza con la velocita\', come nell\'avatar di codice', Math.abs((av.fase - fase0) - 3 * 2.5 / 60) < 1e-9);
av.sedT = 1; const sed = giro(av, 0, 120);
prova('si siede: cosce in avanti, ginocchia piegate, corpo piu\' basso', sed.veri && av.sed > 0.95 && av.parti.gL.rotation.x < -1 && av.parti.gL.userData.gin.rotation.x > 1 && av.corpo.position.y < -0.1);
av.sedT = 0; av.sdrT = 1; const sdr = giro(av, 0, 200); av.sdrT = 0; giro(av, 0, 200);
prova('si sdraia e si rialza', sdr.veri && av.sdr < 0.05 && Math.abs(av.corpo.position.y) < 0.03);
av.bicT = 1; const bici = giro(av, 3, 200);
prova('in bici: pedala (le gambe girano) con le mani in avanti', bici.veri && bici.gamba > 0.05 && av.parti.bL.rotation.x < -0.8 && av.parti.gL.rotation.x < -0.4);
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
