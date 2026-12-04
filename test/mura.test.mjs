// Prove delle mura del Borgo (src/borgo/mura-cosmo.js): pietra vera, torri, Porta del Borgo, bordo di roccia dell'isola.
// Senza browser: three.js e i file del borgo girano in un contesto finto (niente WebGL, tela 2D che non disegna).
//   node test/mura.test.mjs
// Controlla che le mura si costruiscano, che gli ingombri per le collisioni e le misure per la minimappa siano
// ESATTAMENTE quelli di prima del rifacimento (si cammina come sempre), che le chiamate di disegno e i triangoli
// restino sotto un tetto (i telefoni), che le texture siano piccole e condivise, e che il cosmo non si sia spostato.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- il contesto finto ---------- */
const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : nulla(), apply: () => nulla(), set: () => true });
const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => nulla(), addEventListener() { }, toDataURL: () => '' });
const mondo = {
  console: { log() { }, warn() { }, error: console.error }, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
  document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
  navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }
};
mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
vm.createContext(mondo);
const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
['src/librerie/three.js', 'src/borgo/base.js', 'src/borgo/acqua.js', 'src/borgo/ottimizza.js', 'src/borgo/piazza-modelli.js', 'src/borgo/piazza.js', 'src/borgo/mura-cosmo.js'].forEach(carica);
const B = mondo.B3, T = mondo.THREE;

/* ---------- com'erano prima del rifacimento (presi dal gioco vecchio) ---------- */
// ingombri per le collisioni: [x0, x1, z0, z1]
const OSTACOLI = [[-57.05,-52.15,-15.05,-10.15],[52.15,57.05,-15.05,-10.15],[-57.05,-52.15,70.15,75.05],[52.15,57.05,70.15,75.05],[-29.05,-24.95,-14.65,-10.55],[24.95,29.05,-14.65,-10.55],[-30.05,-25.95,70.55,74.65],[25.95,30.05,70.55,74.65],[52.55,56.65,27.95,32.05],[-56.65,-52.55,49.95,54.05],[-52.85,-43.733,-13.3,-11.9],[-45.133,-36.017,-13.3,-11.9],[-37.417,-28.3,-13.3,-11.9],[-25.7,-15.967,-13.3,-11.9],[-17.367,-7.633,-13.3,-11.9],[-9.033,0.7,-13.3,-11.9],[-0.7,9.033,-13.3,-11.9],[7.633,17.367,-13.3,-11.9],[15.967,25.7,-13.3,-11.9],[28.3,37.417,-13.3,-11.9],[36.017,45.133,-13.3,-11.9],[43.733,52.85,-13.3,-11.9],[53.9,55.3,-10.85,0.088],[53.9,55.3,-1.312,9.625],[53.9,55.3,8.225,19.162],[53.9,55.3,17.763,28.7],[53.9,55.3,31.3,42.238],[53.9,55.3,40.837,51.775],[53.9,55.3,50.375,61.313],[53.9,55.3,59.912,70.85],[-55.3,-53.9,-10.85,-0.857],[-55.3,-53.9,-2.257,7.736],[-55.3,-53.9,6.336,16.329],[-55.3,-53.9,14.929,24.921],[-55.3,-53.9,23.521,33.514],[-55.3,-53.9,32.114,42.107],[-55.3,-53.9,40.707,50.7],[-55.3,-53.9,53.3,62.775],[-55.3,-53.9,61.375,70.85],[-52.85,-40.375,71.9,73.3],[-41.775,-29.3,71.9,73.3],[-26.7,-16.7,71.9,73.3],[-18.1,-8.1,71.9,73.3],[8.1,18.1,71.9,73.3],[16.7,26.7,71.9,73.3],[29.3,41.775,71.9,73.3],[40.375,52.85,71.9,73.3],[-9.05,-4.15,70.15,75.05],[4.15,9.05,70.15,75.05],[-4.4,-2.5,71.5,73.7],[2.5,4.4,71.5,73.7]];
// voci che sbiadiscono davanti alla camera: [x, z, w, d]
const SBIADISCE = [[-54.6,-12.6,4.9,4.9],[54.6,-12.6,4.9,4.9],[-54.6,72.6,4.9,4.9],[54.6,72.6,4.9,4.9],[-27,-12.6,4.1,4.1],[27,-12.6,4.1,4.1],[-28,72.6,4.1,4.1],[28,72.6,4.1,4.1],[54.6,30,4.1,4.1],[-54.6,52,4.1,4.1],[-48.292,-12.6,9.117,1.4],[-40.575,-12.6,9.117,1.4],[-32.858,-12.6,9.117,1.4],[-20.833,-12.6,9.733,1.4],[-12.5,-12.6,9.733,1.4],[-4.167,-12.6,9.733,1.4],[4.167,-12.6,9.733,1.4],[12.5,-12.6,9.733,1.4],[20.833,-12.6,9.733,1.4],[32.858,-12.6,9.117,1.4],[40.575,-12.6,9.117,1.4],[48.292,-12.6,9.117,1.4],[54.6,-5.381,1.4,10.938],[54.6,4.156,1.4,10.938],[54.6,13.694,1.4,10.937],[54.6,23.231,1.4,10.938],[54.6,36.769,1.4,10.937],[54.6,46.306,1.4,10.938],[54.6,55.844,1.4,10.938],[54.6,65.381,1.4,10.937],[-54.6,-5.854,1.4,9.993],[-54.6,2.739,1.4,9.993],[-54.6,11.332,1.4,9.993],[-54.6,19.925,1.4,9.993],[-54.6,28.518,1.4,9.993],[-54.6,37.111,1.4,9.993],[-54.6,45.704,1.4,9.993],[-54.6,58.037,1.4,9.475],[-54.6,66.113,1.4,9.475],[-46.612,72.6,12.475,1.4],[-35.537,72.6,12.475,1.4],[-21.7,72.6,10,1.4],[-13.1,72.6,10,1.4],[13.1,72.6,10,1.4],[21.7,72.6,10,1.4],[35.538,72.6,12.475,1.4],[46.613,72.6,12.475,1.4],[-6.6,72.6,4.9,4.9],[6.6,72.6,4.9,4.9],[0,72.6,8.8,2.2]];
const uguali = (a, b) => a.length === b.length && a.every((r, i) => r.every((v, k) => Math.abs(v - b[i][k]) < 0.0015));

/* ---------- si costruiscono ---------- */
console.log('Mura');
const scene = new T.Scene(), ostacoli = [], fadeVoci = [], edifici = [], anim = [];
let errore = null;
try { B.costruisciMuraCosmo({ scene, ostacoli, anim, fadeVoci, edifici }); } catch (e) { errore = e; console.error(e); }
prova('le mura si costruiscono senza errori', !errore);
prova('gli ingombri per le collisioni sono identici a prima (51 scatole, stessi numeri)', uguali(ostacoli.map(o => [o.x0, o.x1, o.z0, o.z1]), OSTACOLI) && ostacoli.every(o => o.t === 'b'));
prova('l\'apertura della Porta e\' sempre larga 5 m (fra x -2,5 e 2,5 resta chiusa solo dai battenti, come prima)', !ostacoli.some(o => o.x0 < 2.5 - 0.001 && o.x1 > -2.5 + 0.001 && o.z0 < 72.6 && o.z1 > 72.6));
prova('i pezzi che sbiadiscono davanti alla camera sono gli stessi di prima (50, stessi posti e misure)', uguali(fadeVoci.map(v => [v.x, v.z, v.w, v.d]), SBIADISCE) && fadeVoci.every(v => v.tipo === 'edificio' && v.g && v.g.isGroup));
const M0 = B.Mura.MURA;
prova('le misure per la minimappa (B.Mura.MURA) non sono cambiate', M0.s === 72.6 && M0.n === -12.6 && M0.e === 54.6 && M0.o === -54.6 && M0.sp === 1.4 && M0.h === 3.4 && typeof B.Mura.mappa === 'function');
prova('la Porta del Borgo ha ancora il suo nome sulla mappa', edifici.length === 1 && edifici[0].nome === 'Porta del Borgo' && edifici[0].x === 0 && Math.abs(edifici[0].z - 69.6) < 1e-9 && edifici[0].soloNome === true);

/* ---------- le forme ---------- */
let veri = true, tri = 0, pietre = 0, alte = 0; const matPietra = new Map(), texture = new Set(), luci = [];
const triDi = o => { const g = o.geometry; return (g.index ? g.index.count : g.attributes.position.count) / 3; };
fadeVoci.forEach(v => {
  let diPietra = 0;
  v.g.traverse(o => {
    if (o.isLight) luci.push(o);
    if (!o.isMesh) return;
    tri += triDi(o);
    for (const n of ['position', 'normal', 'uv', 'color']) { const a = o.geometry.attributes[n]; if (a) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { veri = false; break; } }
    const m = o.material; ['map', 'normalMap'].forEach(k => { if (m[k]) texture.add(m[k]); });
    if (m.normalMap && m.vertexColors && o.geometry.attributes.color && triDi(o) > 500) { diPietra++; matPietra.set(m, (matPietra.get(m) || 0) + 1); }
  });
  if (diPietra >= 1) pietre++;
  v.g.updateMatrixWorld(true); const box = new T.Box3().setFromObject(v.g); if (box.max.y > 12 || box.min.y < -0.6) alte++;
});
prova('numeri veri in tutte le forme (niente NaN o infiniti)', veri);
prova('ogni tratto, ogni torre e la Porta hanno la loro pietra con il rilievo e il colore dei vertici', pietre === fadeVoci.length);
const pietra = [...matPietra].sort((a, b) => b[1] - a[1])[0][0];
prova('tutti i pezzi usano la stessa pietra: un materiale solo, condiviso (piu\' il legno dei battenti)', matPietra.get(pietra) === fadeVoci.length && matPietra.size === 2);
prova('niente pezzi fuori misura (nessuno piu\' alto di 12 m o sotto terra)', alte === 0);
prova('al massimo 100000 triangoli in tutte le mura (ne hanno ' + Math.round(tri) + ')', tri <= 100000);
prova('nessuna luce vera nelle mura: lanterne e torce sono materiali che si accendono e aloni finti', luci.length === 0 && (() => { let n = 0; scene.traverse(o => { if (o.isLight) n++; }); return n === 0; })());
const aloni = scene.children.filter(o => o.isMesh && o.material === B.PM.matLuceTerra());
prova('gli aloni di lanterne e torce sono UNA mesh "viva" con il materiale che si accende la sera', aloni.length === 1 && aloni[0].userData.vivo === true && aloni[0].geometry.attributes.position.count >= 8 * 16);
prova('le texture delle mura sono al massimo 1024 punti di lato', texture.size >= 4 && [...texture].every(t => t.image && t.image.width <= 1024 && t.image.height <= 1024));
prova('la pietra e\' a ripetizione e ha il suo rilievo della stessa misura', (() => { const m = pietra; return m.map.wrapS === T.RepeatWrapping && m.normalMap.wrapS === T.RepeatWrapping && m.map.image.width === m.normalMap.image.width && m.map.image.height === m.normalMap.image.height; })());
// il bordo di roccia dell'isola
const roccia = scene.children.filter(o => o.isMesh && o.material.normalMap && !matPietra.has(o.material) && o.geometry.boundingBox && o.geometry.boundingBox.max.x - o.geometry.boundingBox.min.x > 100);
prova('il bordo dell\'isola e\' una mesh sola di roccia, larga abbastanza da reggere mura e torri', roccia.length === 1 && (() => { const b = roccia[0].geometry.boundingBox; return b.min.x < -57.1 && b.max.x > 57.1 && b.min.z < -15.1 && b.max.z > 75.1 && b.max.y < 0.2 && b.min.y > -4 && triDi(roccia[0]) < 4500; })());

/* ---------- le chiamate di disegno, dopo l'unione dei pezzi fermi (come fa piazza.js) ---------- */
{
  const mats = new Set();
  fadeVoci.forEach(it => {
    it.lines = []; const copie = new Map();
    it.g.traverse(c => { if (!c.isMesh) return; const m = c.material; if (m.isShaderMaterial || (m.isMeshBasicMaterial && m.side === T.BackSide)) { it.lines.push(c); return; } let n = copie.get(m); if (!n) { n = m.clone(); copie.set(m, n); mats.add(n); } c.material = n; });
  });
  B.naturalizza(scene, 0.7); B.unisciStatici(scene, { anim, fade: fadeVoci });
  const dentro = new Set(); fadeVoci.forEach(it => it.g.traverse(o => dentro.add(o)));
  let n = 0; scene.traverse(o => { if (o.isMesh && (dentro.has(o) || mats.has(o.material) || fadeVoci.some(it => it.lines.includes(o)))) n++; });
  prova('al massimo 110 chiamate di disegno per tutte le mura (prima del rifacimento erano 520; ora ' + n + ')', n <= 110);
  prova('la pietra clonata per sbiadire condivide le stesse texture (niente copie in memoria)', [...mats].filter(m => m.normalMap).every(m => texture.has(m.map) && texture.has(m.normalMap)));
}

/* ---------- il resto non si e' mosso ---------- */
{
  // i cristalli sotto l'isola nascono dalla serie di numeri comune: se le mura la consumassero in modo diverso si sposterebbero
  let c = null; scene.traverse(o => { if (!c && o.isMesh && o.userData.vivo && o.material.isMeshBasicMaterial && o.material.vertexColors && !o.material.transparent) c = o; });
  const p = c && c.geometry.attributes.position;
  prova('il cosmo e\' rimasto dov\'era (cristalli sotto l\'isola nello stesso punto di prima)', !!p && p.count === 8424 && Math.abs(p.getX(0) + 21.0667) < 0.001 && Math.abs(p.getY(0) + 8.3093) < 0.001 && Math.abs(p.getZ(7) + 0.3423) < 0.001);
  // rifare la piazza non rifa' le texture
  const s2 = new T.Scene(), f2 = []; B.costruisciMuraCosmo({ scene: s2, ostacoli: [], anim: [], fadeVoci: f2, edifici: [] });
  let stesse = true; f2.forEach(v => v.g.traverse(o => { if (o.isMesh && o.material.normalMap && !texture.has(o.material.normalMap)) stesse = false; }));
  prova('le texture si disegnano una volta sola: una seconda costruzione riusa le stesse', stesse);
}

console.log(`\n${ok} ok, ${ko} no`);
if (ko) process.exit(1);
