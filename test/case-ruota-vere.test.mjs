// Prove delle case vere e della ruota panoramica vera (dicembre 2026):
//   src/borgo/materiali-veri.js (B.Vero), src/borgo/case-vere.js, src/borgo/ruota-vera.js (B.RuotaVera)
// Senza browser: three.js e i file del borgo girano in un contesto finto (niente WebGL, tela 2D che non disegna).
//   node test/case-ruota-vere.test.mjs
// Controlla che: i materiali siano fisici e si riflettano nell'ambiente; ogni finestra abbia UNA stanza (stessi numeri
// nei suoi 4 vertici: se no la stanza diventa rumore); le case di tutte le misure (casa del giocatore, Ada e Teo,
// casa e villa dei lotti) si costruiscano con numeri veri, restino dentro il loro ingombro, la porta resti libera
// (niente vetro sopra), le finestre siano in una sola mesh e i pezzi fermi uniti (poche chiamate di disegno);
// la ruota abbia 8 cabine, la panca dove ci si siede alla stessa altezza di prima, le cabine passino fra i due anelli
// senza toccarli, i cavalletti non tocchino la parte che gira, i pezzi ripetuti siano InstancedMesh, la pedana e la
// biglietteria restino nei loro ingombri e le luci cambino con l'atmosfera; tetti di triangoli per il telefono.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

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
  carica('src/librerie/three.js'); carica('src/borgo/configurazione.js'); carica('src/borgo/base.js');
  ['src/borgo/acqua.js', 'src/borgo/avatar.js', 'src/borgo/ottimizza.js', 'src/borgo/piazza-modelli.js', 'src/borgo/case-medievali.js', 'src/borgo/stile-moderno.js',
    'src/borgo/materiali-veri.js', 'src/borgo/case-vere.js', 'src/borgo/ruota-vera.js'].forEach(carica);
  return mondo;
}
const W = contesto(), B = W.B3, T = W.THREE;

function numeriVeri(radice) {
  let buoni = true;
  radice.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z, o.quaternion.x, o.quaternion.w]) if (!Number.isFinite(v)) buoni = false;
    if (o.isInstancedMesh) { const a = o.instanceMatrix.array; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { buoni = false; break; } }
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return;
    for (const n of Object.keys(g.attributes)) { const a = g.attributes[n]; if (a && a.array) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { buoni = false; break; } }
  });
  return buoni;
}
function triangoli(radice) {
  let n = 0;
  radice.traverse(o => { const g = o.geometry; if (!o.isMesh || !g || !g.attributes.position) return; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  return Math.round(n);
}
// ingombro dei pezzi pieni (senza aloni, luci finte e vetri), vertice per vertice; ymax = solo i vertici piu' bassi (le persone)
function scatolaPiena(o, filtro, ymax, ymin) {
  o.updateMatrixWorld(true); const b = new T.Box3(), v = new T.Vector3(), m = new T.Matrix4(), mi = new T.Matrix4();
  const metti = (geo, mat) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat); if ((ymax === undefined || v.y < ymax) && (ymin === undefined || v.y > ymin)) b.expandByPoint(v); } };
  o.traverse(c => {
    if (!c.isMesh || c.userData.vivo || !c.geometry || (c.material && (c.material.transparent || c.material.isShaderMaterial))) return;
    if (filtro && !filtro(c)) return;
    if (c.isInstancedMesh) { for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, mi); metti(c.geometry, m.multiplyMatrices(c.matrixWorld, mi)); } return; }
    metti(c.geometry, c.matrixWorld);
  });
  return b;
}

/* ---------- materiali ---------- */
console.log('Materiali veri');
const V = B.Vero;
prova('B.Vero c\'e\' e l\'ambiente per i riflessi e\' un cubo', !!V && V.ENV && V.ENV.isTexture && !!V.ENV.isRenderTargetTexture);
const nomi = ['cemento', 'legno', 'mattone', 'pietra', 'lamiera', 'granito', 'ghiaia', 'solare', 'intonaco'];
prova('tutte le texture si fanno, una volta sola, e dicono quanti metri coprono', nomi.every(k => { const a = V.TEX[k](), b = V.TEX[k](); return a === b && a.map && a.metri && a.metri[0] > 0; }));
prova('le texture stanno sotto i 512 px (telefono)', nomi.every(k => { const t = V.TEX[k](); return [t.map, t.normalMap, t.roughnessMap].every(x => !x || !x.image || (x.image.width || 0) <= 512); }));
const mc = V.MAT.cemento(), ml = V.MAT.legno();
prova('i materiali sono fisici (ruvidita\', metallo) e si riflettono nell\'ambiente', mc.isMeshStandardMaterial && ml.isMeshStandardMaterial && mc.envMap === V.ENV && V.MAT.acciaio().metalness === 1);
prova('i materiali sono in comune (stessa ricetta = stesso materiale)', V.MAT.cemento() === mc && V.MAT.alluminio() === V.MAT.alluminio());
prova('le luci LED si accendono con le finestre della sera', B.finestreMat.includes(V.MAT.led('#ffd9a0', 1.4)));
V.atmosfera('giorno'); const envG = mc.envMapIntensity, notteG = V.uniformi.uNotte.value;
V.atmosfera('notte'); const envN = mc.envMapIntensity, notteN = V.uniformi.uNotte.value;
prova('l\'atmosfera cambia riflessi e stanze accese (giorno: luci spente, notte: accese)', notteG === 0 && notteN === 1 && envG > envN && V.stato.sera === 1);
{ const geo = V.uvMetri(new T.BoxGeometry(4, 2, 1), 2, 2); const u = geo.attributes.uv; let maxU = 0; for (let i = 0; i < u.count; i++) maxU = Math.max(maxU, Math.abs(u.getX(i))); prova('UV a metri: un muro di 4 m ripete la texture 2 volte (non si stira)', Math.abs(maxU - 1) < 1e-6); }

/* ---------- finestre con la stanza ---------- */
console.log('Finestre con la stanza');
{
  const F = V.Finestre(5); F.aggiungi(0, 1, 0, 1.2, 1.4, 0); F.aggiungi(2, 1, 0, 0.8, 1.0, Math.PI / 2); F.aggiungi(-2, 1, 0, 2, 1.6, Math.PI, { seme: 12.7 });
  const m = F.mesh(), g = m.geometry, st = g.attributes.stanza, st2 = g.attributes.stanza2;
  let uguali = true, interi = true;
  for (let w = 0; w < 3; w++) for (let k = 1; k < 4; k++) for (let c = 0; c < 4; c++) { if (st.getComponent ? false : false) { } const i0 = w * 4, i = w * 4 + k; if (st.array[i0 * 4 + c] !== st.array[i * 4 + c] || st2.array[i0 * 4 + c] !== st2.array[i * 4 + c]) uguali = false; }
  for (let w = 0; w < 3; w++) if (!Number.isInteger(st.array[w * 16])) interi = false;
  prova('ogni finestra ha gli stessi numeri della stanza nei suoi 4 vertici', uguali);
  prova('il seme della stanza e\' un numero intero (niente rumore nel disegno)', interi);
  prova('tutte le finestre in UNA mesh, con lo shader della stanza e senza ombre', m.material.isShaderMaterial && !m.castShadow && g.index.count === 18);
  const n = g.attributes.normal;
  prova('la finestra girata guarda dalla parte giusta (+x e -z)', Math.abs(n.getX(4) - 1) < 1e-6 && Math.abs(n.getZ(8) + 1) < 1e-6);
  prova('lo shader ha la stanza (pavimento, soffitto, mobili), le tende e il riflesso', ['float tx', 'float tz', 'float zc', 'pieghe', 'textureCube', 'reflect', 'acc', 'tv'].every(k => m.material.fragmentShader.includes(k)));
}

/* ---------- case ---------- */
console.log('Case');
const MISURE = [
  { nome: 'Casa', w: 3.4, d: 4.4, abitazione: 'casa', muro: '#cdb08a' },
  { nome: 'Casa di Ada', w: 4.6, d: 5, abitazione: 'casa', casetta: 'casa_ada', muro: '#e6c9a8' },
  { nome: 'Casa di Teo', w: 4.6, d: 5, abitazione: 'casa', casetta: 'casa_teo', muro: '#c9d6c0' },
  { nome: 'Casa lotto', w: 5.6, d: 5, abitazione: 'casa', muro: '#d8b4a0' },
  { nome: 'Villa', w: 7.2, d: 6, abitazione: 'villa', muro: '#f4efe6' }
];
prova('le abitazioni usano le case vere', B.Moderno.casa === B.CaseVere.casa);
MISURE.forEach((o, i) => {
  const g = new T.Group(); g.position.set(i * 20, 0, 0);
  B.casaMedievale(g, Object.assign({ x: i * 20, z: 0, porta: 0 }, o));
  g.position.set(0, 0, 0); g.updateMatrixWorld(true);
  const tri = triangoli(g), b = scatolaPiena(g), basso = scatolaPiena(g, null, 2.0);
  let mesh = 0, fin = null; g.traverse(c => { if (c.isMesh) { mesh++; if (c.material.isShaderMaterial && c.geometry.attributes.stanza) fin = c; } });
  prova(o.nome + ': numeri veri', numeriVeri(g));
  prova(o.nome + ': sotto i 14 mila triangoli (' + tri + ')', tri < 14000);
  prova(o.nome + ': alta come una casa a due piani (6-7 m)', b.max.y > 5.9 && b.max.y < 7.2);
  if (process.env.VEDI) console.log(o.nome, JSON.stringify(basso));
  prova(o.nome + ': all\'altezza delle persone resta nel suo ingombro (fianchi e retro), davanti solo gradino e aiuole', basso.min.x > -o.w / 2 - 0.45 && basso.max.x < o.w / 2 + 0.45 && basso.min.z > -o.d / 2 - 0.12 && basso.max.z < o.d / 2 + 0.8);
  prova(o.nome + ': finestre con la stanza in una sola mesh (' + (fin ? fin.geometry.attributes.position.count / 4 : 0) + ')', !!fin && fin.geometry.attributes.position.count / 4 >= 6);
  // la porta (x = 0, facciata davanti) non e' coperta da vetri
  let libera = true;
  if (fin) { const p = fin.geometry.attributes.position, nn = fin.geometry.attributes.normal; for (let k = 0; k < p.count; k += 4) { if (nn.getZ(k) < 0.9) continue; const xs = [0, 1, 2, 3].map(j => p.getX(k + j)), ys = [0, 1, 2, 3].map(j => p.getY(k + j)); if (Math.min(...ys) < 2.4 && Math.max(...xs) > -0.5 && Math.min(...xs) < 0.5) libera = false; } }
  prova(o.nome + ': la porta d\'ingresso resta libera (niente vetro sopra)', libera);
  prova(o.nome + ': pezzi fermi uniti, poche mesh (' + mesh + ')', mesh <= 60);
});

/* ---------- ruota ---------- */
console.log('Ruota panoramica');
const R = { x: 34, z: 3, R: 8, hub: 11.0, cabine: 8, giro: 40, appeso: 2.75 };
const g = new T.Group(); const rv = B.RuotaVera.costruisci(g, R);
g.updateMatrixWorld(true);
prova('la ruota si costruisce con numeri veri', numeriVeri(g));
prova('8 cabine, ognuna un gruppo che si puo\' spostare', rv.cabine.length === 8 && rv.cabine.every((c, i) => c.g.isGroup && c.i === i));
prova('la parte che gira e\' un gruppo all\'altezza del mozzo', rv.ruota.isGroup && rv.ruota.position.y === R.hub);
const tri = triangoli(g);
prova('sotto i 60 mila triangoli (' + tri + ')', tri < 60000);
let inst = 0; g.traverse(o => { if (o.isInstancedMesh) inst++; });
prova('i pezzi ripetuti (reticolare, cavi, bulloni, LED) sono InstancedMesh (' + inst + ')', inst >= 8);
let meshFerme = 0; g.traverse(o => { if (o.isMesh) meshFerme++; });
prova('poche mesh in tutto (' + meshFerme + ')', meshFerme < 140);
// panca della cabina: dove si siede il giocatore (postoCabina: y = -appeso + 0.48, z = -0.3)
{
  const P = B.RuotaVera.pezziCabina(R.appeso), pa = P.panca; pa.computeBoundingBox();
  const p = pa.attributes.position; let top = -99;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < -0.28 && p.getZ(i) > -0.75 && p.getY(i) < -R.appeso + 0.5) top = Math.max(top, p.getY(i));
  prova('la panca dietro e\' alla stessa altezza di prima (seduti a 0,42 sopra il pavimento)', Math.abs(top - (-R.appeso + 0.42)) < 0.03);
  const tutte = new T.Box3(); ['scafo', 'cromo', 'vetro', 'panca', 'led'].forEach(k => { P[k].computeBoundingBox(); tutte.union(P[k].boundingBox); });
  prova('la cabina passa fra i due anelli senza toccarli (larga in profondita\' meno di 2,1 m)', tutte.max.z < 1.15 - 0.1 && tutte.min.z > -1.15 + 0.1);
  prova('la cabina e\' appesa sotto il perno (tetto sotto lo zero, pavimento a -appeso)', tutte.max.y <= 0.15 && Math.abs(tutte.min.y - (-R.appeso - 0.28)) < 0.05);
}
// la parte che gira non tocca i cavalletti: tutto cio' che gira sta entro |z| < 1.45 (le gambe sono a 1,75 in cima)
{
  const bb = scatolaPiena(rv.ruota); rv.ruota.updateMatrixWorld(true);
  prova('la parte che gira non tocca i cavalletti (|z| ' + Math.max(-bb.min.z, bb.max.z).toFixed(2) + ' < 1,5)', bb.max.z < 1.5 && bb.min.z > -1.5);
  prova('il cerchio delle cabine e\' quello di prima (raggio ' + R.R + ')', bb.max.x > R.R && bb.max.x < R.R + 0.6);
}
// pezzi fermi a terra: dentro gli ingombri di attivita-piazza (plinto 12,6 x 3,9, biglietteria, totem)
{
  const totem = c => { c.geometry.computeBoundingBox(); const bb = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld); return Math.abs((bb.min.x + bb.max.x) / 2 + 3.8) < 0.3; };
  const terra = scatolaPiena(g, c => c.parent === g && !totem(c), 2.0, 0.36);   // sopra il plinto (la lastra di 5 cm si calpesta)
  if (process.env.VEDI) console.log('terra', JSON.stringify(terra));
  prova('pedana, plinto e piedi restano nel rettangolo che blocca il passo (x +-6,3, z -2,0..1,95)', terra.min.x > -6.35 && terra.max.x < 6.35 && terra.min.z > -2.05 && terra.max.z < 1.96);
}
{ let big = null; g.traverse(o => { if (o.isGroup && Math.abs(o.position.x - 4.6) < 1e-6 && Math.abs(o.position.z - 3.6) < 1e-6) big = o; });
  const bb = scatolaPiena(big, null, 2.0);
  if (process.env.VEDI) console.log('big', JSON.stringify(bb));
  prova('la biglietteria resta nel suo ingombro (1,7 x 1,4)', !!big && bb.min.x > 4.6 - 0.86 && bb.max.x < 4.6 + 0.86 && bb.min.z > 3.6 - 0.71 && bb.max.z < 3.6 + 0.71); }
// luci
rv.luci(10, 1); const u = B.RuotaVera.uniformi;
prova('di sera i LED sono accesi e il programma di luci gira', u.uSera.value === 1 && u.uT.value === 10 && u.uProg.value >= 0 && u.uProg.value < 3);
rv.luci(41.5, 0);
prova('di giorno i LED sono spenti e il programma cambia col tempo (dissolvenza fra 0 e 1)', u.uSera.value === 0 && u.uMix.value >= 0 && u.uMix.value <= 1 && u.uProg.value === 2);

console.log(ok + ' ok, ' + ko + ' no');
if (ko) process.exit(1);
