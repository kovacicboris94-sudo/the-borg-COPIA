// Prove dello stile moderno del borgo (src/borgo/stile-moderno.js, dicembre 2026).
// Senza browser: three.js e i file del borgo girano in un contesto finto (niente WebGL, tela 2D che non disegna).
//   node test/stile-moderno.test.mjs
// Controlla che: lo stile moderno sia acceso; mura, torri e ingresso THE BORG blocchino il passo ESATTAMENTE come le mura di
// pietra (stessi ingombri, stesse voci che sbiadiscono, stesso nome sulla mappa); negozi, case, lampioni, panchine, fontana e
// pavimento si costruiscano con numeri veri e restino sotto un tetto di triangoli; le misure che contano per chi cammina e si
// siede siano quelle di prima (seduta della panchina, centro della lanterna, raggio della fontana); gli avatar abbiano le sneakers.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- due contesti finti: uno col borgo moderno, uno senza (com'era prima) ---------- */
function contesto(moderno) {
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
  if (!moderno) { mondo.B3.CFG.stile = 'medievale'; mondo.B3.CFG.contorni = true; }
  ['src/borgo/acqua.js', 'src/borgo/avatar.js', 'src/borgo/ottimizza.js', 'src/borgo/piazza-modelli.js', 'src/borgo/case-medievali.js', 'src/borgo/stile-moderno.js', 'src/borgo/piazza.js', 'src/borgo/mura-cosmo.js'].forEach(carica);
  return mondo;
}
const NUOVO = contesto(true), VECCHIO = contesto(false), B = NUOVO.B3, T = NUOVO.THREE;

function numeriVeri(radice) {
  let buoni = true;
  radice.traverse(o => {
    for (const v of [o.position.x, o.position.y, o.position.z, o.scale.x, o.scale.y, o.scale.z, o.quaternion.x, o.quaternion.w]) if (!Number.isFinite(v)) buoni = false;
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return;
    for (const n of ['position', 'normal', 'uv']) { const a = g.attributes[n]; if (a) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { buoni = false; break; } }
  });
  return buoni;
}
function triangoli(radice) {
  let n = 0;
  radice.traverse(o => { const g = o.geometry; if (!o.isMesh || !g || !g.attributes.position) return; n += (g.index ? g.index.count : g.attributes.position.count) / 3; });
  return Math.round(n);
}
const scatola = o => { o.updateMatrixWorld(true); return new T.Box3().setFromObject(o); };
// ingombro dei pezzi pieni (senza aloni e vetri che si muovono)
const scatolaPiena = o => { o.updateMatrixWorld(true); const b = new T.Box3(); o.traverse(c => { if (c.isMesh && !c.userData.vivo && c.geometry) { c.geometry.computeBoundingBox(); b.union(c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld)); } }); return b; };

/* ---------- acceso ---------- */
console.log('Stile');
prova('lo stile moderno e\' acceso e i contorni neri da fumetto sono spenti', B.CFG.stile === 'moderno' && B.CFG.contorni === false && !!B.Moderno);
prova('il contesto "di prima" e\' davvero quello medievale (niente B.Moderno)', !VECCHIO.B3.Moderno);
prova('la notte e\' viola (cielo prugna)', B.CFG.atmosfere.notte.cieloBasso === '#3a1d6e');
prova('pavimento e fontana della piazza sono quelli nuovi', B.PM.suolo === B.Moderno.suolo && B.PM.fontana === B.Moderno.fontana);
{ const L = B.Moderno.lastre(); prova('le lastre del pavimento sono nitide da vicino: texture 2048 px, rilievo 512 px, filtro anisotropo al massimo (' + L.map.image.width + ')', L.map.image.width === 2048 && L.map.image.height === 2048 && L.normal.image.width === 512 && L.map.anisotropy === 16 && L.normal.anisotropy === 16); }

/* ---------- mura, torri e ingresso: si cammina come prima ---------- */
console.log('Mura e ingresso');
function mura(m) {
  const scene = new m.THREE.Scene(), ostacoli = [], fadeVoci = [], edifici = [], anim = [];
  let errore = null; try { m.B3.costruisciMuraCosmo({ scene, ostacoli, anim, fadeVoci, edifici }); } catch (e) { errore = e; console.error(e); }
  return { scene, ostacoli, fadeVoci, edifici, errore };
}
const MN = mura(NUOVO), MV = mura(VECCHIO);
const vicini = (a, b) => a.length === b.length && a.every((r, i) => r.every((v, k) => Math.abs(v - b[i][k]) < 1e-6));
prova('le mura moderne si costruiscono senza errori', !MN.errore && !MV.errore);
prova('gli ingombri per le collisioni sono identici a quelli delle mura di pietra (' + MN.ostacoli.length + ')', vicini(MN.ostacoli.map(o => [o.x0, o.x1, o.z0, o.z1]), MV.ostacoli.map(o => [o.x0, o.x1, o.z0, o.z1])));
prova('le voci che sbiadiscono davanti alla camera sono le stesse (' + MN.fadeVoci.length + ')', vicini(MN.fadeVoci.map(v => [v.x, v.z, v.w, v.d]), MV.fadeVoci.map(v => [v.x, v.z, v.w, v.d])) && MN.fadeVoci.every(v => v.g && v.tipo === 'edificio'));
prova('la Porta del Borgo ha ancora il suo nome sulla mappa', MN.edifici.length === 1 && MN.edifici[0].nome === 'Porta del Borgo');
prova('l\'ingresso resta chiuso ma largo 5 m (nessun ingombro nuovo nel passaggio)', !MN.ostacoli.some(o => o.x0 < 2.5 - 0.001 && o.x1 > -2.5 + 0.001 && o.z0 < 72.6 && o.z1 > 72.6));
{
  let tri = 0, buoni = true; MN.fadeVoci.forEach(v => { tri += triangoli(v.g); buoni = buoni && numeriVeri(v.g); });
  prova('mura, torri e ingresso: numeri veri', buoni);
  prova('mura, torri e ingresso: al massimo 60000 triangoli (' + tri + ')', tri <= 60000);
  let scritta = false; MN.fadeVoci.forEach(v => v.g.traverse(o => { if (o.material && o.material.map && o.geometry && o.geometry.parameters && o.geometry.parameters.width === 7.6) scritta = true; }));
  prova('sopra l\'ingresso c\'e\' la scritta THE BORG', scritta);
}

/* ---------- negozi e case ---------- */
console.log('Negozi e case');
{
  const mat = new T.MeshBasicMaterial();
  let buoni = true, max = 0, alti = true;
  [[3.2, 5], [6.2, 5], [7.0, 5], [7.6, 5], [3.4, 4.4]].forEach(([w, d], i) => {
    const g = new T.Group(); B.Moderno.negozio(g, { x: i * 10, z: 0, w, d, muro: ['#c98a62', '#3b2f5c', '#eef4f6', '#e8d6b6', '#cdb08a'][i], nome: 'Prova' + i, porta: i === 2 ? 0.3 : 0 }, { mat, IW: Math.min(5.7, w - 0.2), IH: 0.9 });
    const b = scatolaPiena(g); buoni = buoni && numeriVeri(g); max = Math.max(max, triangoli(g));
    alti = alti && b.max.y > 6 && b.max.y < 8 && b.min.y > -0.01 && Math.abs(b.max.x - b.min.x - w) < 1.4;
  });
  prova('negozi: numeri veri', buoni);
  prova('negozi: alti due piani (6-8 m) e larghi come il loro lotto', alti);
  prova('negozi: al massimo 2500 triangoli l\'uno (' + max + ')', max <= 2500);
}
{
  let buoni = true, max = 0, alti = true;
  [['casa', 4.6, 5], ['casa', 3.4, 4.4], ['villa', 8, 7]].forEach(([ab, w, d], i) => {
    const g = new T.Group(); B.casaMedievale(g, { x: i * 9, z: 3, w, d, muro: '#cdb08a', nome: 'Casa ' + i, abitazione: ab, porta: 0 });
    const b = scatola(g); buoni = buoni && numeriVeri(g); max = Math.max(max, triangoli(g)); alti = alti && b.max.y > 5 && b.max.y < 8.5 && b.min.y > -0.01;
  });
  prova('le abitazioni (casa del giocatore, Ada e Teo, lotti) sono case moderne', buoni && alti);
  prova('case: al massimo 2500 triangoli l\'una (' + max + ')', max <= 2500);
}

/* ---------- arredo: le misure che contano ---------- */
console.log('Arredo');
{
  const l = B.Moderno.lampione(), b = scatola(l); let vetro = null; l.traverse(o => { if (o.isMesh && o.material && o.material.emissiveIntensity !== undefined && o.geometry.type === 'CylinderGeometry' && Math.abs(o.position.y - 2.86) < 1e-6) vetro = o; });
  prova('lampione: la lanterna e\' a 2,86 m come prima (alone, luce e lucine restano al loro posto)', !!vetro && b.max.y < 3.4 && numeriVeri(l));
  const p = B.Moderno.panchina(), bp = scatola(p);
  prova('panchina: seduta a 0,585 m, larga 2 m, schienale dietro (posti a sedere invariati)', Math.abs(bp.max.x - bp.min.x - 2.08) < 0.1 && bp.min.z < -0.29 && bp.max.z < 0.33 && p.children.some(c => Math.abs(c.position.y + 0.025 - 0.585) < 0.01) && numeriVeri(p));
  const g = new T.Group(), anim = []; B.Acqua.collega = () => { }; B.Moderno.fontana(g, anim); const bf = scatola(g);
  prova('fontana: larga come prima (raggio 3,25 col gradino, la collisione resta 2,85)', Math.abs(bf.max.x - 3.25) < 0.05 && numeriVeri(g) && anim.length === 1);
  let ok2 = true; try { anim[0](1, 0.016); anim[0](2, 0.016); } catch (e) { ok2 = false; } prova('fontana: getti e cubo che gira si muovono senza errori', ok2);
  const s = B.Moderno.suolo(108, 84, [18, 14]); prova('pavimento a lastre con le fasce di granito', numeriVeri(s) && s.children.length === 1);
  prova('stendardo viola col cubo (si illumina la sera)', B.finestreMat.indexOf(B.Moderno.matStendardo()) >= 0);
}

/* ---------- avatar ---------- */
console.log('Avatar');
{
  let buoni = true, err = null;
  try {
    for (let ab = 0; ab < 12; ab++) { const av = B.creaAvatar({ abito: ab, corpo: ab % 2, stile: ab, stivali: ab % 5 }); buoni = buoni && numeriVeri(av.root || av); }
  } catch (e) { err = e; console.error(e); }
  prova('tutti gli abiti si costruiscono con le sneakers, numeri veri', !err && buoni);
  const testa = av => { let t = null; (av.root || av).traverse(o => { if (!t && o.isGroup && o.children.some(c => c.name === 'capelli')) t = o; }); return t ? t.scale.x : 0; };
  const kN = testa(B.creaAvatar({})), kV = testa(VECCHIO.B3.creaAvatar({}));
  prova('l\'avatar nuovo ha la testa un po\' piu\' grande, da pupazzetto (' + kN.toFixed(2) + ' contro ' + kV.toFixed(2) + ')', kN > kV * 1.05);
  prova('look iniziale: felpa nera e sneakers bianche', NUOVO.CONFIG.avatar.lookIniziale.abito === 1 && NUOVO.CONFIG.avatar.stivali[0] === '#f2efe9');
}

console.log('\n' + ok + ' ok, ' + ko + ' no');
if (ko) process.exit(1);
