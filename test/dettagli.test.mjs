// Prove dei dettagli grafici: alberi, panchine, lampioni, vasi, asteroidi, stelle, cometa, pianeti, rocce e cristalli.
// Senza browser: three.js e i file del borgo girano in un contesto finto (niente WebGL, tela 2D che non disegna).
//   node test/dettagli.test.mjs
// Controlla che i modelli si costruiscano, che non ci siano numeri impossibili (NaN, infinito) nelle forme,
// che i triangoli restino sotto un tetto (i telefoni) e che i posti a sedere delle panchine non si siano mossi.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- il contesto finto ---------- */
const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : nulla(), apply: () => nulla(), set: () => true });
const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => nulla(), addEventListener() { }, toDataURL: () => '' });
const mondo = {
  console, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
  document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
  navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }
};
mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
vm.createContext(mondo);
const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
['src/librerie/three.js', 'src/borgo/base.js', 'src/borgo/acqua.js', 'src/borgo/piazza-modelli.js', 'src/borgo/piazza.js', 'src/borgo/mura-cosmo.js'].forEach(carica);
const B = mondo.B3, T = mondo.THREE;

/* ---------- attrezzi ---------- */
// tutte le posizioni di tutte le forme sotto un oggetto sono numeri veri?
function numeriVeri(radice) {
  let buoni = true;
  radice.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z, o.quaternion.x, o.quaternion.w]) if (!Number.isFinite(v)) buoni = false;
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return;
    for (const n of ['position', 'normal', 'color']) { const a = g.attributes[n]; if (a) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { buoni = false; break; } }
  });
  return buoni;
}
function triangoli(radice) {
  let n = 0;
  radice.traverse(o => { const g = o.geometry; if (!o.isMesh || !g || !g.attributes.position) return; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
  return Math.round(n);
}
const scatola = o => { o.updateMatrixWorld(true); return new T.Box3().setFromObject(o); };
const gruppo = () => new T.Group();

/* ---------- alberi ---------- */
console.log('Alberi');
for (const tipo of ['ciliegio', 'verde', 'morto']) {
  let buoni = true, max = 0, alti = true, radicati = true;
  for (let v = 0; v < 7; v++) {
    const a = B.PM.albero(tipo, v), b = scatola(a);
    buoni = buoni && numeriVeri(a); max = Math.max(max, triangoli(a));
    alti = alti && b.max.y > 3 && b.max.y < 7.5; radicati = radicati && b.min.y > -0.3 && b.min.y < 0 && Math.abs((b.min.x + b.max.x) / 2) < 1.2 && Math.abs((b.min.z + b.max.z) / 2) < 1.2;
  }
  prova(tipo + ': numeri veri in tutte le varianti', buoni);
  prova(tipo + ': al massimo ' + (tipo === 'morto' ? 2400 : 5200) + ' triangoli col contorno (ne ha ' + max + ')', max <= (tipo === 'morto' ? 2400 : 5200));
  prova(tipo + ': poggia a terra, e\' alto il giusto e sta sopra il suo punto', alti && radicati);
}
prova('gli alberi dello stesso tipo e variante condividono la chioma', B.PM.albero('ciliegio', 1).children[1].geometry === B.PM.albero('ciliegio', 4).children[1].geometry);
prova('cespuglio e vaso si costruiscono', (() => { const g = gruppo(); B.PM.vaso(g, 1, 2); B.PM.vaso(g, -3, 0.5, '#aa5533'); const c = B.PM.cespuglio(2); return numeriVeri(g) && numeriVeri(c) && triangoli(g) < 6000 && scatola(g).min.y > -0.03 && scatola(g).max.y < 1; })());

/* ---------- panchina ---------- */
console.log('Panchina');
{
  const p = B.modelloPanchina(), b = scatola(p), src = readFileSync('src/borgo/piazza.js', 'utf8');
  prova('numeri veri', numeriVeri(p));
  prova('al massimo 1000 triangoli col contorno (ne ha ' + triangoli(p) + ')', triangoli(p) <= 1000);
  prova('sta nella sua collisione (2,1 x 0,9; lo schienale inclinato sporge al massimo 10 cm) e poggia a terra', b.min.x >= -1.05 && b.max.x <= 1.05 && b.min.z >= -0.55 && b.max.z <= 0.48 && Math.abs(b.min.y) < 0.03);
  // il piano della seduta: le doghe larghe 1,92
  const doghe = []; p.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 1.92 && o.material.isMeshToonMaterial) doghe.push(new T.Box3().setFromObject(o)); });
  const piano = Math.max(...doghe.map(d => d.max.y));
  prova('piano della seduta all\'altezza di prima (0,585)', doghe.length === 4 && Math.abs(piano - 0.585) < 0.02);
  // i due posti (x locale -0,5 e +0,5, z locale 0,12) cadono sulle doghe e davanti allo schienale
  const sch = []; p.traverse(o => { if (o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 1.8 && o.material.isMeshToonMaterial) sch.push(new T.Box3().setFromObject(o)); });
  prova('i posti a sedere cadono sulla seduta, davanti allo schienale', [-0.5, 0.5].every(lx => doghe.some(d => lx > d.min.x && lx < d.max.x && 0.12 > d.min.z - 0.02 && 0.12 < d.max.z + 0.02)) && sch.length === 2 && sch.every(s => s.max.z < -0.2 && s.min.y > piano));
  prova('posti a sedere: stessa formula di prima', src.includes("[-0.5, 0.5].forEach(lx => { const lz = 0.12, sx = x + lx * Math.cos(rot) + lz * Math.sin(rot), sz = z - lx * Math.sin(rot) + lz * Math.cos(rot); const st = { x: sx, z: sz, y: (y0 || 0) + 0.45, yt: y0 || 0, yaw: rot };"));
  prova('collisione e firma di prima', src.includes('function panchina(x, z, rot, y0) {') && src.includes('ostBox(x, z, q ? 0.9 : 2.1, q ? 2.1 : 0.9);'));
  prova('due panchine condividono le forme', B.modelloPanchina().children[0].geometry === p.children[0].geometry);
}

/* ---------- lampione ---------- */
console.log('Lampione');
{
  const l = B.modelloLampione(), l2 = B.modelloLampione(), b = scatola(l), src = readFileSync('src/borgo/piazza.js', 'utf8');
  prova('numeri veri', numeriVeri(l));
  prova('al massimo 1400 triangoli col contorno (ne ha ' + triangoli(l) + ')', triangoli(l) <= 1400);
  prova('poggia a terra, alto meno di 3,8 e sottile', Math.abs(b.min.y) < 0.03 && b.max.y < 3.8 && b.max.x - b.min.x < 1 && b.max.z - b.min.z < 0.8);
  const vetri = m => { const v = []; m.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex() && o.material.emissiveIntensity === 1) v.push(o); }); return v; };
  prova('la lanterna accesa e\' a 2,86 (dove puntano alone, luce e ghirlande)', vetri(l).length === 1 && Math.abs(vetri(l)[0].position.y - 2.86) < 1e-9);
  prova('tutti i lampioni condividono il vetro acceso (si accende con le finestre)', vetri(l)[0].material === vetri(l2)[0].material && B.finestreMat.includes(vetri(l)[0].material));
  prova('firma e risultato di prima', src.includes('function lampione(x, z, conLuce, y0) {') && src.includes('return { x, y: y0 + 2.86, z };') && src.includes('lampione, panchina }'));
}

/* ---------- cosmo ---------- */
console.log('Cosmo');
{
  const G = B.Cosmo.geoAsteroide;
  for (const [det, tri, unici] of [[1, 80, 42], [3, 320, 162], [5, 720, 362]]) {
    const q = G(7, det), p = q.geo.attributes.position, visti = new Set(); let rMin = 9, rMax = 0, veri = true;
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)); if (!Number.isFinite(r)) veri = false; rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); visti.add([p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join()); }
    prova('asteroide dettaglio ' + det + ': ' + tri + ' triangoli, niente crepe (vertici doppi attaccati), sasso pieno', veri && p.count / 3 === tri && visti.size === unici && rMin > 0.3 && rMax < 1.9 && q.linea.attributes.position.count === p.count);
  }
  prova('asteroidi diversi con semi diversi, uguali con lo stesso seme', G(1, 1).geo.attributes.position.getX(5) !== G(2, 1).geo.attributes.position.getX(5) && G(4, 1).geo.attributes.position.getX(5) === G(4, 1).geo.attributes.position.getX(5));
  prova('meteorite infuocato: colori di brace', (() => { const c = G(3, 2, true).geo.attributes.color; let caldi = 0; for (let i = 0; i < c.count; i++) if (c.getX(i) > c.getZ(i)) caldi++; return caldi === c.count; })());

  const scene = new T.Scene(), anim = [], ostacoli = [];
  B.costruisciMuraCosmo({ scene, ostacoli, anim, fadeVoci: [], edifici: [] });
  const nomi = B.Cosmo.oggetti.map(q => q.nome), quanti = n => nomi.filter(x => x === n).length;
  prova('si costruisce e gli oggetti del telescopio ci sono tutti', quanti('Un asteroide') === 22 && quanti('Un meteorite infuocato') === 3 && ['La Cometa', 'Il Gigante a strisce', 'Il pianeta con gli anelli', 'La Luna del Borgo', 'Il pianetino rosa', 'La Galassia del Borgo'].every(n => quanti(n) === 1) && quanti('Una roccia sospesa') === 4);
  // le animazioni girano: avanti, poi il tempo riparte da capo (come quando si entra in piazza)
  const cadenti = []; scene.traverse(o => { if (o.userData.cadente) cadenti.push(o); });
  let viste = 0, errore = null, veri = true;
  try {
    for (const t0 of [31.4, 0]) for (let t = t0; t < t0 + 40; t += 0.1) { anim.forEach(f => f(t, 0.1)); if (cadenti.some(c => c.visible)) viste++; if (Math.round(t * 10) % 100 === 0) veri = veri && numeriVeri(scene); }
  } catch (e) { errore = e; }
  prova('le animazioni girano senza errori' + (errore ? ' (' + errore.message + ')' : ''), !errore);
  prova('numeri veri in tutto il cosmo mentre si muove', veri && numeriVeri(scene));
  prova('le stelle cadenti passano (3 pronte, viste in ' + viste + ' istanti su 800)', cadenti.length === 3 && viste > 20 && viste < 700);
  const cosmo = gruppo(); B.Cosmo.oggetti.forEach(q => { if (q.obj.parent === scene) cosmo.add(q.obj); });
  prova('pianeti, cometa, asteroidi e detriti: al massimo 60000 triangoli (ne hanno ' + triangoli(cosmo) + ')', triangoli(cosmo) <= 60000);
  const a0 = B.Cosmo.oggetti.find(q => q.nome === 'Un asteroide').obj, PZ = B.CFG.plaza, d = Math.hypot(a0.position.x - (PZ.x0 + PZ.x1) / 2, (a0.position.z - (PZ.z0 + PZ.z1) / 2) / 0.9);
  prova('gli asteroidi girano fuori dalle mura (fra 78 e 100 metri dal centro)', d >= 77.9 && d <= 100.1);
  prova('le mura bloccano ancora il passo', ostacoli.length > 8);
}

console.log(`\n${ok} ok, ${ko} no`);
if (ko) process.exit(1);
