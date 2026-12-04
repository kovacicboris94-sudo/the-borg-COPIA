// Prove dei dettagli grafici: alberi, panchine, lampioni, vasi, asteroidi, stelle, cometa, pianeti (sfere, anelli, lune), rocce e cristalli, volta dello spazio e galassia.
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
  const PIANETI = B.Cosmo.pianeti, atmosferaPianeti = B.Cosmo.atmosfera;   // (le prove piu' sotto ricostruiscono il cosmo: questi sono i pianeti di questa scena)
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
  /* ----- la volta dello spazio e la galassia: calcolate pixel per pixel (niente disegni da ingrandire) ----- */
  {
    const PZ = B.CFG.plaza, CX = (PZ.x0 + PZ.x1) / 2, CZ = (PZ.z0 + PZ.z1) / 2;
    const volte = []; scene.traverse(o => { if (o.isMesh && o.geometry.type === 'SphereGeometry' && o.geometry.parameters.radius > 150) volte.push(o); });
    const v = B.Cosmo.volta, m = v && v.material, fs = (m && m.fragmentShader) || '', u = (m && m.uniforms) || {};
    prova('il cielo e\' una sola sfera (una chiamata di disegno), al suo posto', volte.length === 1 && volte[0] === v && v.parent === scene && v.position.x === CX && v.position.y === -10 && v.position.z === CZ && v.userData.vivo === true);
    // in fondo a tutto (profondita' massima) e disegnata dopo le altre cose piene: si calcola solo nei pixel dove si vede
    let ordineMax = 0; scene.traverse(o => { if (o !== v && (o.isMesh || o.isLine) && o.material && !o.material.transparent) ordineMax = Math.max(ordineMax, o.renderOrder); });
    prova('la volta sta in fondo a tutto e si disegna per ultima fra le cose piene (costa solo dove si vede)', m.vertexShader.includes('.xyww') && v.renderOrder > ordineMax && m.depthTest === true && m.depthWrite === false);
    prova('la volta: al massimo 1100 triangoli (ne ha ' + triangoli(v) + ')', triangoli(v) <= 1100 && numeriVeri(v));
    prova('la volta: materiale calcolato (niente disegno), dentro la sfera, non scrive la profondita\', niente nebbia', m.isShaderMaterial && !m.map && m.side === T.BackSide && m.depthWrite === false && m.fog === false && m.transparent === false);
    prova('la volta: le uniformi ci sono (rumore, tempo, pixel)', ['rum', 't', 'pr', 'px'].every(k => u[k] && u[k].value !== undefined) && Number.isFinite(u.px.value) && u.px.value > 0);
    // il rumore: 256x256, si ripete, letto morbido; nel verde c'e' il rosso spostato di (37,17), nell'alfa il blu
    const r = u.rum.value, d = r.image.data; let spostato = true, diversi = new Set();
    for (const [x, y] of [[0, 0], [5, 9], [250, 250], [219, 239], [100, 7]]) { const i = (y * 256 + x) * 4, j = (((y + 17) & 255) * 256 + ((x + 37) & 255)) * 4; spostato = spostato && d[i + 1] === d[j] && d[i + 3] === d[j + 2]; }
    for (let i = 0; i < 4000; i += 4) diversi.add(d[i]);
    prova('il rumore: 256x256 a 4 canali, ripetuto, senza mipmap, con le fette spostate', r.isDataTexture && r.image.width === 256 && r.image.height === 256 && d.length === 256 * 256 * 4 && r.wrapS === T.RepeatWrapping && r.wrapT === T.RepeatWrapping && r.magFilter === T.LinearFilter && r.minFilter === T.LinearFilter && r.generateMipmaps === false && spostato && diversi.size > 200);
    const pari = (t, a, b) => t.split(a).length === t.split(b).length;
    const pezzi = ['uniform sampler2D rum', 'varying vec3 vP', 'vec2 rumore(vec3 p)', 'vec2 nubi5(', 'vec2 nubi4(', 'const vec3 VIA_N = vec3(', 'const vec3 VIA_C = vec3(', '#ifdef DERIVATE', '#else', '#endif', 'dFdx(vP)', 'dFdy(vP)', 'for (int k = 0; k < 7; k++)', 'gl_FragCoord.xy / 256.0', 'gl_FragColor = vec4(col, 1.0);'];
    prova('la volta: lo shader ha tutti i pezzi (nebulose, Via Lattea, stelle a caselle, grana) e parentesi in pari', pezzi.every(q => fs.includes(q)) && pari(fs, '{', '}') && pari(fs, '(', ')') && !/NaN|undefined|Infinity/.test(fs) && m.vertexShader.includes('vP = position') && pari(m.vertexShader, '{', '}'));
    prova('la volta: lo shader va anche sui telefoni vecchi (WebGL1: texture2D, cicli a numero fisso, niente "texture(")', !/[^a-zA-Z0-9_]texture\(/.test(fs) && !/\b(in|out) (vec|float)/.test(fs) && !/for \(int k = 0; k < [a-zA-Z]/.test(fs) && m.defines.DERIVATE !== undefined && m.extensions.derivatives === true);
    anim.forEach(f => f(12.5, 0.1));
    prova('la volta: il tempo arriva allo shader (le stelle brillano)', u.t.value === 12.5);
    // prima di ogni disegno: pixel del telefono e grandezza di un pixel; senza le "derivate" passa al calcolo semplice
    const finto = (gl2, der) => ({ capabilities: { isWebGL2: gl2 }, extensions: { has: () => der }, getDrawingBufferSize: q => q.set(780, 1688), getPixelRatio: () => 2 });
    const tel = new T.PerspectiveCamera(50, 780 / 1688, 0.1, 700), orto = new T.OrthographicCamera(-10, 10, 20, -20, 0.1, 300);
    v.onBeforeRender(finto(true, false), scene, tel);
    const pxTel = u.px.value, conDer = m.defines.DERIVATE !== undefined;
    v.onBeforeRender(finto(true, false), scene, orto);
    prova('la volta: sa quanto e\' grande un pixel col telescopio e con la camera del gioco', conDer && u.pr.value === 2 && Math.abs(pxTel - 2 * Math.tan(25 * Math.PI / 180) / 1688) < 1e-9 && Math.abs(u.px.value - 40 / 165 / 1688) < 1e-9);
    const ga = B.Cosmo.oggetti.find(q => q.nome === 'La Galassia del Borgo').obj, gm = ga.material, gf = gm.fragmentShader || '';
    prova('la galassia: un piano calcolato (niente disegno a quadretti), nello stesso posto e grande uguale', ga.isMesh && gm.isShaderMaterial && !gm.map && ga.geometry.parameters.width === 70 && ga.position.x === CX + 30 && ga.position.y === 110 && ga.position.z === CZ - 70 && gm.blending === T.AdditiveBlending && gm.depthWrite === false && gm.uniforms.rum.value === r && numeriVeri(ga));
    prova('la galassia: lo shader ha i suoi pezzi e parentesi in pari', ['vec2 rumore(vec3 p)', 'float bracci(', '#ifdef DERIVATE', 'dFdx(e)', 'for (int k = 0; k < 4; k++)', 'gl_FragColor'].every(q => gf.includes(q)) && pari(gf, '{', '}') && pari(gf, '(', ')') && !/[^a-zA-Z0-9_]texture\(/.test(gf) && !/NaN|undefined/.test(gf));
    ga.onBeforeRender(finto(false, false), scene, tel);
    prova('telefoni senza "derivate": la galassia passa al calcolo semplice e sa la grandezza di un pixel', gm.defines.DERIVATE === undefined && gm.extensions.derivatives === false && Number.isFinite(gm.uniforms.px.value) && gm.uniforms.px.value > 0 && gm.uniforms.pr.value === 2);
    // una volta nuova su un telefono senza derivate
    const sc2 = new T.Scene(); B.costruisciMuraCosmo({ scene: sc2, ostacoli: [], anim: [], fadeVoci: [], edifici: [] });
    const v2 = B.Cosmo.volta; v2.onBeforeRender(finto(false, false), sc2, tel);
    const semplice = v2.material.defines.DERIVATE === undefined && v2.material.extensions.derivatives === false;
    const v3 = (() => { const s3 = new T.Scene(); B.costruisciMuraCosmo({ scene: s3, ostacoli: [], anim: [], fadeVoci: [], edifici: [] }); const q = B.Cosmo.volta; q.onBeforeRender(finto(false, true), s3, tel); return q; })();
    prova('telefoni senza "derivate": la volta passa al calcolo semplice; con l\'estensione WebGL1 le tiene', semplice && v3.material.defines.DERIVATE !== undefined);
  }
  /* ----- i pianeti: lontani e piccoli, sfere lisce calcolate pixel per pixel, anelli veri, lune di roccia ----- */
  {
    const PZ = B.CFG.plaza, CX = (PZ.x0 + PZ.x1) / 2, CZ = (PZ.z0 + PZ.z1) / 2;
    const NOMI = ['Il Gigante a strisce', 'Il pianeta con gli anelli', 'La Luna del Borgo', 'Il pianetino rosa'];
    const pari = (t, a, b) => t.split(a).length === t.split(b).length;
    const perNome = n => PIANETI.find(q => q.gruppo.userData.nome === n);
    prova('i quattro pianeti ci sono, ognuno e\' il gruppo col suo nome per il telescopio, nella scena', PIANETI.length === 4 && NOMI.every(n => { const q = perNome(n); return q && q.gruppo.parent === scene && q.gruppo.userData.vivo === true && B.Cosmo.oggetti.some(o => o.obj === q.gruppo && o.nome === n) && q.sfera.parent === q.gruppo; }));
    // la direzione e' rimasta quella di prima: Gigante a nord-ovest, anelli a est, Luna a sud-ovest, rosa a sud-est
    const verso = n => { const p = perNome(n).gruppo.position; return [Math.sign(p.x - CX), Math.sign(p.z - CZ)]; };
    prova('stanno dalla stessa parte di prima (Gigante nord-ovest, anelli est, Luna sud-ovest, rosa sud-est)', verso(NOMI[0]).join() === '-1,-1' && verso(NOMI[1])[0] === 1 && verso(NOMI[2]).join() === '-1,1' && verso(NOMI[3]).join() === '1,1');
    // grandezza: raggio, distanza dal centro dell'isola, larghezza in gradi vista dalla piazza e dal tetto della Torre
    const dati = PIANETI.map(q => { const p = q.gruppo.position, d = Math.hypot(p.x - CX, p.z - CZ), d3 = Math.hypot(d, p.y - 1), dT = Math.hypot(p.x + 47.6, p.y - 60, p.z - 26); return { q, d, gradi: 2 * Math.asin(q.r / d3) * 180 / Math.PI, gradiTorre: 2 * Math.asin(q.r / dT) * 180 / Math.PI }; });
    const gMax = Math.max(...dati.map(x => Math.max(x.gradi, x.gradiTorre))), gMin = Math.min(...dati.map(x => Math.min(x.gradi, x.gradiTorre)));
    prova('nessun pianeta e\' enorme: raggio al massimo 10 (prima il Gigante ne aveva 24) e largo al massimo 9 gradi dalla piazza e dalla Torre (il piu\' largo: ' + gMax.toFixed(1) + ')', PIANETI.every(q => q.r <= 10 && q.sfera.geometry.parameters.radius === q.r) && gMax <= 9);
    prova('ma si vedono ancora bene: larghi almeno 2,5 gradi (il piu\' stretto: ' + gMin.toFixed(1) + ')', gMin >= 2.5);
    prova('sono lontani: oltre gli asteroidi (piu\' di 115 metri dal centro), entro quello che la camera del gioco arriva a vedere, e mai sotto l\'isola', dati.every(x => x.d - x.q.r * 2.4 > 115 * 0.9 && x.d > 115 && x.d + x.q.r + 60 + B.CFG.camera.dist < 300 && x.q.gruppo.position.y > -12 && x.q.gruppo.position.y < 25));
    // con la camera del gioco (senza prospettiva) si rimpiccioliscono: mai piu' di meta' della larghezza dello schermo
    const R = B.Cosmo.riduci, frazione = z => { const m = 4.6 / z; return 10 * R(m) / m; };
    prova('camera del gioco: il Gigante occupa un terzo dello schermo a zoom minimo e resta sotto il 60% anche al massimo (' + [0.3, 1, 4].map(z => Math.round(frazione(z) * 100) + '%').join(', ') + ')', frazione(0.3) < 0.36 && frazione(0.3) > 0.2 && frazione(1) < 0.48 && frazione(4) < 0.6 && R(1000) === 1 && R(2) < R(4) && R(4) < R(15));
    const vista = PIANETI[0].sfera.material.vertexShader;
    prova('camera del gioco: lo stesso conto e\' nel vertex shader di sfere, gusci, anelli e lune', vista.includes('vec4 inVista(vec4 pw)') && vista.includes('projectionMatrix[3][3] > 0.5') && vista.includes('min(1.0, 0.0565 * pow(m, 0.78))') && Math.abs(R(10) - 0.0565 * Math.pow(10, 0.78)) < 1e-12);
    // sfere lisce: abbastanza spicchi per un contorno tondo anche al massimo zoom, e niente piu' materiale a gradini ne' sprite
    prova('sfere lisce: almeno 64 spicchi in tondo e 32 in altezza (prima 32 e 24), il Gigante 96', PIANETI.every(q => q.sfera.geometry.type === 'SphereGeometry' && q.sfera.geometry.parameters.widthSegments >= 64 && q.sfera.geometry.parameters.heightSegments >= 32) && perNome(NOMI[0]).sfera.geometry.parameters.widthSegments >= 96);
    let sprite = 0, gradini = 0; PIANETI.forEach(q => q.gruppo.traverse(o => { if (o.isSprite) sprite++; if (o.material && o.material.isMeshToonMaterial) gradini++; }));
    prova('niente sprite d\'atmosfera e niente materiale a gradini sui pianeti', sprite === 0 && gradini === 0);
    const UNI = ['rum', 't', 'sole', 'tinta', 'centro', 'c0', 'c1', 'c2', 'c3', 'cT', 'cA', 'fa', 'tp', 'an'];
    const finiti = u => Object.values(u).every(x => { const v = x.value; if (typeof v === 'number') return Number.isFinite(v); if (v && v.isTexture) return true; return v && ['x', 'y', 'z', 'w', 'r', 'g', 'b'].every(k => v[k] === undefined || Number.isFinite(v[k])); });
    prova('materiale calcolato su ogni sfera, con tutte le uniformi e numeri veri', PIANETI.every(q => { const m = q.sfera.material; return m.isShaderMaterial && !m.map && m.transparent === false && m.fog === false && UNI.every(k => m.uniforms[k] && m.uniforms[k].value !== undefined) && finiti(m.uniforms) && m.uniforms.rum.value.isDataTexture && m.uniforms.centro.value === q.gruppo.position; }));
    const fsOk = (fs, pezzi) => pezzi.every(p => fs.includes(p)) && pari(fs, '{', '}') && pari(fs, '(', ')') && !/[^a-zA-Z0-9_]texture\(/.test(fs) && !/NaN|undefined|Infinity|OMBRA_ANELLI/.test(fs) && !/\b(in|out) (vec|float)/.test(fs);
    const gas = perNome(NOMI[0]).sfera.material.fragmentShader, roccia = perNome(NOMI[2]).sfera.material.fragmentShader;
    prova('gassosi: lo shader ha fasce, tempesta, luce, bordo scuro e atmosfera; parentesi in pari; va anche in WebGL1', fsOk(gas, ['vec2 rumore(vec3 p)', 'float anelli(float u)', 'sin(s * 3.14159)', 'tp.w > 0.0', 'float nl = dot(n, L)', 'float lembo', 'pow(1.0 - nv, 3.0)', 'gl_FragColor = vec4(c, 1.0);']) && [NOMI[0], NOMI[1], NOMI[3]].every(n => perNome(n).sfera.material.fragmentShader.includes('sin(s * 3.14159)')));
    prova('la Luna del Borgo: lo shader ha mari, quattro strati di crateri in rilievo e il lato in ombra che si intravede', fsOk(roccia, ['float mari', 'for (int k = 0; k < 4; k++)', 'nn -= fuori * pend * fa.y', 'dot(nn, L)', 'gl_FragColor = vec4(c, 1.0);']));
    prova('il vertex shader porta sole e occhio nel verso del pianeta (camera del gioco e telescopio)', pari(vista, '{', '}') && pari(vista, '(', ')') && ['vO = normalize(position)', 'mat3(modelMatrix)', 'cameraPosition - pw.xyz', 'vL = normalize(sole * giro)', 'gl_Position = inVista(pw)'].every(p => vista.includes(p)));
    // l'atmosfera: un guscio appena piu' grande che si somma al cielo, solo sui gassosi
    const gusci = PIANETI.filter(q => q.guscio);
    prova('atmosfera: un guscio che sfuma (si somma, non scrive la profondita\') sui tre gassosi, grande ks volte il pianeta', gusci.length === 3 && !perNome(NOMI[2]).guscio && gusci.every(q => { const m = q.guscio.material; return m.isShaderMaterial && m.blending === T.AdditiveBlending && m.depthWrite === false && m.transparent === true && m.uniforms.ks.value > 1.05 && m.uniforms.ks.value < 1.3 && Math.abs(q.guscio.geometry.parameters.radius - q.r * m.uniforms.ks.value) < 1e-9 && m.uniforms.sole === q.sfera.material.uniforms.sole && fsOk(m.fragmentShader, ['if (b < 0.985) discard;', 'gl_FragColor']); }));
    // gli anelli
    const conAnelli = PIANETI.filter(q => q.anelli), an = conAnelli[0] && conAnelli[0].anelli, pa = conAnelli[0];
    const piatti = an && (() => { const p = an.geometry.attributes.position; let ok = true, rMin = 1e9, rMax = 0; for (let i = 0; i < p.count; i++) { ok = ok && Math.abs(p.getY(i)) < 1e-6; const r = Math.hypot(p.getX(i), p.getZ(i)); rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); } return ok && rMin > pa.r * 1.15 && rMax < pa.r * 2.6 && rMax > pa.r * 1.9; })();
    prova('anelli: solo sul pianeta con gli anelli, un disco nel piano dell\'equatore, staccato dal pianeta, che non gira con lui', conAnelli.length === 1 && pa === perNome(NOMI[1]) && an.parent === pa.gruppo && an.geometry.type === 'RingGeometry' && piatti && an.geometry.parameters.thetaSegments >= 96 && (pa.gruppo.rotation.x !== 0 || pa.gruppo.rotation.z !== 0));
    prova('anelli: calcolati (fasce e vuoti), trasparenti, visibili dai due lati, con l\'ombra del pianeta; e la loro ombra sul pianeta', an.material.isShaderMaterial && !an.material.map && an.material.transparent === true && an.material.depthWrite === false && an.material.side === T.DoubleSide && fsOk(an.material.fragmentShader, ['float anelli(float u)', 'float ombra = s < 0.0', 'if (a < 0.004) discard;']) && an.material.uniforms.an.value.z === pa.r && pa.sfera.material.fragmentShader.includes('luce *= 1.0 - 0.82 * anelli(') && !gas.includes('luce *= 1.0 - 0.82 * anelli(') && pa.sfera.material.uniforms.an.value.x > 1.15 && an.material.uniforms.sole === pa.sfera.material.uniforms.sole);
    // le lune
    const lune = B.Cosmo.oggetti.filter(q => /luna del Gigante|lunetta/.test(q.nome) && q.obj.parent === scene).map(q => q.obj);
    const diChi = l => PIANETI.find(q => q.lune.includes(l));
    prova('lune: due del Gigante e la lunetta del rosa, sfere lisce di roccia con lo shader dei crateri e il sole del loro pianeta', lune.length === 3 && perNome(NOMI[0]).lune.length === 2 && perNome(NOMI[3]).lune.length === 1 && lune.every(l => { const q = diChi(l), m = l.material; return q && l.geometry.type === 'SphereGeometry' && l.geometry.parameters.widthSegments >= 24 && m.isShaderMaterial && m.fragmentShader === roccia && m.uniforms.sole === q.sfera.material.uniforms.sole && m.uniforms.centro.value === q.gruppo.position && finiti(m.uniforms) && l.geometry.parameters.radius < q.r * 0.2 && l.frustumCulled === false; }));
    let attaccate = true, girano = true; const prima = PIANETI.map(q => q.sfera.rotation.y), dove = lune.map(l => l.position.clone());
    for (const t of [3, 40, 111.5]) { anim.forEach(f => f(t, 0.1)); lune.forEach(l => { const q = diChi(l), d = l.position.distanceTo(q.gruppo.position); attaccate = attaccate && d > q.r * 1.4 && d < q.r * 2.2; }); }
    girano = PIANETI.every((q, i) => q.sfera.rotation.y !== prima[i]) && lune.every((l, i) => l.position.distanceTo(dove[i]) > 0.01) && PIANETI[0].sfera.material.uniforms.t.value === 111.5;
    prova('le lune restano attaccate al loro pianeta (fra 1,4 e 2,2 raggi) e tutto gira col tempo', attaccate && girano);
    // il sole dei pianeti: quello del borgo, cambia con l'atmosfera; dalla piazza si vede sempre piu' di mezzo disco in luce
    let soleOk = true, cambia = new Set(); const versoBorgo = new T.Vector3();
    for (const nome of ['giorno', 'tramonto', 'notte']) {
      atmosferaPianeti(nome);
      const sd = B.CFG.atmosfere[nome].soleDir;
      PIANETI.forEach(q => { const s = q.sfera.material.uniforms.sole.value; versoBorgo.set(CX - q.gruppo.position.x, 0, CZ - q.gruppo.position.z).normalize(); soleOk = soleOk && Math.abs(s.length() - 1) < 1e-6 && s.y > 0 && s.dot(versoBorgo) > 0.2 && Number.isFinite(s.x + s.y + s.z); });
      // dove il sole del borgo illumina gia' il pianeta di fronte, la direzione e' proprio quella (solo un po' piu' bassa)
      const g = perNome(NOMI[1]).sfera.material.uniforms.sole.value; cambia.add(g.x.toFixed(3) + ',' + g.z.toFixed(3));
      if (nome === 'giorno') soleOk = soleOk && Math.abs(Math.atan2(g.x, g.z) - Math.atan2(sd[0], sd[2])) < 1e-6;
    }
    let regge = true; try { atmosferaPianeti('che non esiste'); } catch (e) { regge = false; }
    prova('il sole dei pianeti segue giorno, tramonto e notte; dalla piazza sempre piu\' di mezzo disco in luce', soleOk && cambia.size === 3 && regge);
    prova('il gioco avvisa i pianeti quando cambia l\'atmosfera', readFileSync('src/borgo/programma-principale.js', 'utf8').includes('if (B.Cosmo && B.Cosmo.atmosfera) B.Cosmo.atmosfera(nome);'));
    // il telescopio: un raggio dal tetto della Torre trova ogni pianeta e ne legge il nome (come fa torre.js)
    scene.updateMatrixWorld(true);
    const ray = new T.Raycaster(), camTel = new T.PerspectiveCamera(50, 0.46, 0.1, 700), occhio = new T.Vector3(-47.6, 59.6, 26), bersagli = B.Cosmo.oggetti.filter(q => q.obj.parent === scene).map(q => q.obj);
    const letto = n => { const p = perNome(n).gruppo.position; camTel.position.copy(occhio); camTel.lookAt(p); camTel.updateMatrixWorld(); ray.setFromCamera(new T.Vector2(0, 0), camTel); ray.far = 700; const h = ray.intersectObjects(bersagli, true)[0]; let o = h && h.object; while (o && !o.userData.nome) o = o.parent; return o && o.userData.nome; };
    prova('il telescopio legge ancora il nome di ogni pianeta puntandolo', NOMI.every(n => letto(n) === n));
    prova('telescopio: l\'occhio esce dal tetto quadrato anche guardando in diagonale', (() => {
      const src = readFileSync('src/borgo/torre.js', 'utf8'); if (!src.includes('const oltre = Math.min(bordo(0.9, fx), bordo(-0.6, fz)) + 0.8;')) return false;
      const L2 = 5.95, bordo = (p, f) => Math.abs(f) < 1e-6 ? 1e9 : ((f > 0 ? L2 : -L2) - p) / f; let fuori = true;
      for (let a = 0; a < 6.3; a += 0.05) { const fx = -Math.sin(a), fz = -Math.cos(a), o = Math.min(bordo(0.9, fx), bordo(-0.6, fz)) + 0.8, x = 0.9 + fx * o, z = -0.6 + fz * o; fuori = fuori && Math.max(Math.abs(x), Math.abs(z)) > L2 + 0.5 && o < 12; }
      return fuori;
    })());
    prova('numeri veri in tutti i pianeti', PIANETI.every(q => numeriVeri(q.gruppo)) && lune.every(numeriVeri));
  }
  const cosmo = gruppo(); B.Cosmo.oggetti.forEach(q => { if (q.obj.parent === scene) cosmo.add(q.obj); });
  prova('pianeti, cometa, asteroidi e detriti: al massimo 60000 triangoli (ne hanno ' + triangoli(cosmo) + ')', triangoli(cosmo) <= 60000);
  const a0 = B.Cosmo.oggetti.find(q => q.nome === 'Un asteroide').obj, PZ = B.CFG.plaza, d = Math.hypot(a0.position.x - (PZ.x0 + PZ.x1) / 2, (a0.position.z - (PZ.z0 + PZ.z1) / 2) / 0.9);
  prova('gli asteroidi girano fuori dalle mura (fra 78 e 100 metri dal centro)', d >= 77.9 && d <= 100.1);
  prova('le mura bloccano ancora il passo', ostacoli.length > 8);
}

console.log(`\n${ok} ok, ${ko} no`);
if (ko) process.exit(1);
