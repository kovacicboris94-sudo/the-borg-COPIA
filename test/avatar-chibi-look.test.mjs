// Prove dell'aspetto a scelta dell'avatar "chibi" (dicembre 2026): src/borgo/avatar-chibi-look.js, -capelli.js, -abiti.js
// e il modello modelli/avatar-chibi.glb fatto da strumenti/personalizza-avatar-chibi.py.
//   node test/avatar-chibi-look.test.mjs
// Senza browser (three.js in un contesto finto): costruisce l'avatar con ogni pettinatura, vestito, accessorio e barba e controlla
// che non ci siano errori, numeri strani o troppi triangoli; che i capelli non coprano gli occhi; che i cappelli taglino i capelli;
// che le geometrie in comune restino in comune e quelle proprie si buttino; che camminata, bici e seduto girino vestiti.
// I disegni (shader) li prova il browser: strumenti/foto-avatar-look.cjs.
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
  ['src/librerie/three.js', 'src/borgo/configurazione.js', 'src/borgo/base.js', 'src/borgo/avatar.js', 'src/borgo/modelli-glb.js', 'src/borgo/avatar-chibi.js',
    'src/borgo/avatar-chibi-look.js', 'src/borgo/avatar-chibi-capelli.js', 'src/borgo/avatar-chibi-abiti.js', 'src/borgo/bici.js']
    .forEach(f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f }));
  return mondo;
}
const M = contesto(), B = M.B3, T = M.THREE, K = B.ChibiLook, A = M.CONFIG.avatar;

/* ---------- il file ---------- */
const dati = readFileSync('modelli/avatar-chibi.glb');
const lj = dati.readUInt32LE(12), js = JSON.parse(dati.subarray(20, 20 + lj).toString('utf8')), bin = dati.subarray(20 + lj + 8);
const TIPI = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = js.accessors[i], v = js.bufferViews[a.bufferView], C = TIPI[a.componentType], n = a.count * NUM[a.type], o = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0); return new C(bin.buffer.slice(o, o + n * C.BYTES_PER_ELEMENT)); }
const prim = js.meshes[0].primitives[0], att = prim.attributes;
console.log('Modello');
prova('ha la coordinata lungo gli arti (_ARTO), la variante senza cappuccio e la maschera delle zone', att._ARTO !== undefined && prim.targets && prim.targets.length === 1 && js.materials[0].emissiveTexture && js.images.length === 2);
const pos = acc(att.POSITION), capP = acc(js.meshes[1].primitives[0].attributes.POSITION);
let yTesta = 0; for (let i = 1; i < pos.length; i += 3) yTesta = Math.max(yTesta, pos[i]);
let yCap = 0; for (let i = 1; i < capP.length; i += 3) yCap = Math.max(yCap, capP[i]);
prova('la testa e\' senza capelli (cima a ' + yTesta.toFixed(2) + ', i capelli originali arrivano a ' + yCap.toFixed(2) + ')', yTesta < 1.8 && yCap > 1.85);
const tg = acc(prim.targets[0].POSITION); let mossi = 0, maxD = 0; for (let i = 0; i < tg.length; i += 3) { const d = Math.hypot(tg[i], tg[i + 1], tg[i + 2]); if (d > 1e-4) mossi++; maxD = Math.max(maxD, d); }
prova('senza cappuccio: si muovono solo i vertici del cappuccio (' + mossi + ', al massimo ' + (maxD * 100).toFixed(1) + ' cm)', mossi > 100 && mossi < 1500 && maxD < 0.2);

const g = new T.BufferGeometry();
g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(acc(att.NORMAL), 3)); g.setAttribute('uv', new T.BufferAttribute(acc(att.TEXCOORD_0), 2));
g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(acc(att.JOINTS_0)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(acc(att.WEIGHTS_0), 4, true)); g.setIndex(new T.BufferAttribute(acc(prim.indices), 1));
g.setAttribute('_arto', new T.BufferAttribute(acc(att._ARTO), 2)); g.morphAttributes.position = [new T.BufferAttribute(tg, 3)]; g.morphTargetsRelative = true;
const pc = js.meshes[1].primitives[0], cap = new T.BufferGeometry(); cap.setAttribute('position', new T.BufferAttribute(capP, 3)); cap.setAttribute('normal', new T.BufferAttribute(acc(pc.attributes.NORMAL), 3)); cap.setIndex(new T.BufferAttribute(acc(pc.indices), 1));
const gi = js.skins[0].joints, genitore = i => gi.findIndex(j => (js.nodes[j].children || []).includes(gi[i]));
const ass = i => { const p = genitore(i), t = js.nodes[gi[i]].translation || [0, 0, 0], q = p < 0 ? [0, 0, 0] : ass(p); return [t[0] + q[0], t[1] + q[1], t[2] + q[2]]; };
B.AvatarChibi.prepara({ geometria: g, ossa: gi.map((j, i) => ({ nome: js.nodes[j].name, genitore: genitore(i), pos: ass(i) })), map: new T.Texture(), masc: new T.Texture(), capelli: cap });
prova('la scala e\' quella di sempre (alto 2,1 col ciuffo originale: ' + (B.AvatarChibi.base.scala * yCap).toFixed(3) + ')', Math.abs(B.AvatarChibi.base.scala * (yCap) - 2.1) < 0.05);

/* ---------- costruire ogni scelta ---------- */
const conta = av => { let tri = 0, dc = 0, veri = true; av.root.updateMatrixWorld(true); av.root.traverse(o => { if (!o.isMesh || !o.visible) return; dc++; const gg = o.geometry; tri += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; const p = gg.attributes.position.array; for (let i = 0; i < p.length; i++) if (!Number.isFinite(p[i])) veri = false; }); return { tri, dc, veri }; };
function prove(nome, n, chiave, extra) {
  const ris = []; let errore = null;
  for (let i = 0; i < n; i++) { try { const av = B.AvatarChibi.crea(Object.assign({ stile: 1, abito: 1, accessorio: 1 }, extra || {}, { [chiave]: i })); ris.push(Object.assign(conta(av), { av, i })); } catch (e) { errore = e; ris.push(null); } }
  const buoni = ris.filter(Boolean), maxT = Math.max(...buoni.map(r => r.tri)), maxD = Math.max(...buoni.map(r => r.dc));
  prova(nome + ': tutti e ' + n + ' si costruiscono senza errori e con numeri veri' + (errore ? ' (' + errore.message + ')' : ''), !errore && buoni.length === n && buoni.every(r => r.veri));
  prova(nome + ': al massimo ' + maxT + ' triangoli e ' + maxD + ' chiamate di disegno per avatar (tetto 32 mila e 8)', maxT <= 32000 && maxD <= 8);
  return buoni;
}
console.log('Pettinature');
const st = prove('pettinature', A.stili.length, 'stile');
prova('ogni pettinatura ha i capelli (tranne nessuna) e dice quanto sporge (per i cappelli)', st.every(r => r.av.capelli && K.VOLUME[r.i] > 0));
// gli occhi restano liberi: nessun vertice dei capelli davanti agli occhi
const occhiLiberi = st.filter(r => { const p = r.av.capelli.geometry.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const x = Math.abs(p[i]), y = p[i + 1], z = p[i + 2]; if (x > 0.03 && x < 0.15 && y > 1.35 && y < 1.46 && z > 0.24) return false; } return true; });
prova('nessuna pettinatura copre gli occhi (' + occhiLiberi.length + ' su ' + st.length + (occhiLiberi.length < st.length ? ': copre ' + st.filter(r => occhiLiberi.indexOf(r) < 0).map(r => A.stili[r.i]).join(', ') : '') + ')', occhiLiberi.length === st.length);
const s2 = B.AvatarChibi.crea({ stile: 3 }), s3 = B.AvatarChibi.crea({ stile: 3, capelli: 5 });
prova('la geometria dei capelli e\' in comune fra avatar con la stessa pettinatura, il colore no', s2.capelli.geometry === s3.capelli.geometry && s2.capelli.material !== s3.capelli.material);
console.log('Vestiti');
const ab = prove('vestiti', A.abiti.length, 'abito');
prova('solo la felpa tiene il cappuccio (gli altri lo stringono in un colletto)', ab.every(r => r.av.pelle.morphTargetInfluences[0] === (r.i === 1 ? 0 : 1)));
prova('ogni vestito ha il suo disegno del tessuto e la maglietta ha le maniche corte', ab.every(r => r.av.matCorpo.userData.u.uMotivo.value === (K.ABITI[r.i].motivo || 0)) && ab[8].av.matCorpo.userData.u.uManica.value < 1 && ab[1].av.matCorpo.userData.u.uManica.value > 5);
console.log('Accessori');
const ac = prove('accessori', A.accessori.length, 'accessorio');
const cappelli = [3, 8, 12, 13];
prova('i cappelli (berretto, strega, cappellino, cowboy) tagliano i capelli sotto di loro, gli altri no', ac.every(r => (cappelli.indexOf(r.i) >= 0) === !!(K.ACCESSORI[r.i].taglio)));
const afro = B.AvatarChibi.crea({ stile: 16, accessorio: 3 }), corto = B.AvatarChibi.crea({ stile: 12, accessorio: 3 }), larg = a => { const b = new T.Box3(); a.sulCapo.children.forEach(o => { if (o.name !== 'capelli') { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } }); return b.max.x - b.min.x; };
prova('il berretto si allarga sui capelli grossi (afro ' + larg(afro).toFixed(2) + ' contro rasato ' + larg(corto).toFixed(2) + ')', larg(afro) > larg(corto) + 0.15);
console.log('Barbe');
prove('barbe', A.barbe.length, 'barba');
console.log('Insieme');
const tutti = [];
for (let i = 0; i < 60; i++) tutti.push(B.AvatarChibi.crea({ stile: i % 18, abito: (i * 5) % 12, accessorio: (i * 7) % 14, barba: i % 4, capelli: i % 12, giacca: (i * 3) % 12, pelle: i % 6, pantaloni: i % 6, stivali: i % 5, dettagli: i % 6 }));
const media = tutti.reduce((s, a) => s + conta(a).tri, 0) / tutti.length;
prova('60 combinazioni a caso: in media ' + Math.round(media) + ' triangoli per avatar (tetto 26 mila)', media < 26000 && tutti.every(a => conta(a).veri));
// si muove vestito: camminata, bici, seduto
const v = tutti[7]; let veri = true;
for (let i = 0; i < 120; i++) { v.root.position.z += 4.6 / 60; v.aggiorna(1 / 60, 4.6, i / 60); }
v.sedT = 1; for (let i = 0; i < 60; i++) v.aggiorna(1 / 60, 0, 2 + i / 60);
v.root.updateMatrixWorld(true); v.root.traverse(o => { for (const n of [o.position.x, o.position.y, o.quaternion.w]) if (!Number.isFinite(n)) veri = false; });
prova('vestito cammina, corre e si siede con numeri veri', veri);
// liberare: le geometrie proprie (vestiti, accessori) si buttano, quelle in comune no
const lib = B.AvatarChibi.crea({ stile: 3, abito: 5, accessorio: 13, barba: 3 }); let buttate = 0, comuni = 0;
lib.root.traverse(o => { if (o.isMesh && o.geometry) { const d = o.geometry.dispose.bind(o.geometry); o.geometry.dispose = () => { if (o.name === 'capelli' || o.name === 'barba' || o.isSkinnedMesh) comuni++; else buttate++; d(); }; } });
B.liberaAvatar(lib);
prova('liberando l\'avatar si buttano solo i suoi pezzi (' + buttate + ') e non capelli, barba e corpo in comune (' + comuni + ')', buttate >= 3 && comuni === 0 && !lib.sulCapo.parent.parent);
// con l'interruttore spento resta l'avatar di sempre
B.CFG.avatarModello = ''; const vecchio = B.AvatarChibi.qualsiasi({ stile: 3 }, true); B.CFG.avatarModello = 'chibi';
prova('interruttore spento: qualsiasi() da\' l\'avatar di codice', !vecchio.chibi && !!vecchio.root);
prova('qualsiasi() da\' il pupazzetto vestito quando c\'e\'', B.AvatarChibi.qualsiasi({ stile: 5, abito: 8 }, true).chibi === true);

console.log('Imperfezioni sistemate (dicembre 2026)');
// la molletta a luna e il fiocco stanno appoggiati sui capelli (prima la molletta restava per aria davanti alla faccia)
const vicino = (a, b) => { let m = 1e9; const P = a.attributes.position, Q = b.attributes.position; for (let i = 0; i < P.count; i++) for (let j = 0; j < Q.count; j++) { const d = Math.hypot(P.getX(i) - Q.getX(j), P.getY(i) - Q.getY(j), P.getZ(i) - Q.getZ(j)); if (d < m) m = d; } return m; };
for (const [acc, nome] of [[0, 'molletta a luna'], [6, 'fiocco']]) {
  const lontani = [];
  for (let s = 0; s < A.stili.length; s++) {
    const av = B.AvatarChibi.crea({ stile: s, accessorio: acc }), cap = av.sulCapo.children.find(o => o.name === 'capelli'), pezzo = av.sulCapo.children.find(o => o.isMesh && o.name !== 'capelli' && o.name !== 'barba');
    const d = vicino(pezzo.geometry, cap.geometry); if (d > 0.02) lontani.push(A.stili[s] + ' ' + (d * 100).toFixed(1) + ' cm');
  }
  prova(nome + ': appoggiata ai capelli con tutte le ' + A.stili.length + ' pettinature (staccate: ' + (lontani.join(', ') || 'nessuna') + ')', lontani.length === 0);
}
prova('senza capelli la molletta usa la misura di sempre (nessun errore)', !!B.AvatarChibi.crea({ stile: 12, accessorio: 0 }).root && K.sopraCapelli(null, 58, 42) === null);
{ const av = B.AvatarChibi.crea({ stile: 0, abito: 0 }), m = av.matCorpo, sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <morphtarget_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>' };
  m.onBeforeCompile(sh);
  prova('corpo a due facce: nel colletto si vede l\'interno della giacca, non un buco', m.side === T.DoubleSide);
  prova('il cappuccio stretto in colletto diventa tutto maglia (misura dello spostamento del morph)', /vMorf = length\(transformed - position\)/.test(sh.vertexShader) && /cap = smoothstep\(0\.002, 0\.012, vMorf\)/.test(sh.fragmentShader));
  prova('sul busto i punti senza zona diventano maglia (niente macchie bianche) e la pelle ha la luce uniforme (niente graffi grigi)', /busto0/.test(sh.fragmentShader) && /lumP/.test(sh.fragmentShader) && /lacci/.test(sh.fragmentShader));
}
{ const n = B.AvatarChibi.base.geo.userData.normaliLisciate | 0, N = B.AvatarChibi.base.geo.attributes.normal; let buone = true; for (let i = 0; i < N.count; i++) { const l = Math.hypot(N.getX(i), N.getY(i), N.getZ(i)); if (!(Math.abs(l - 1) < 1e-3)) { buone = false; break; } }
  prova('testa: normali lisciate sul cranio (' + n + ' punti), tutte lunghe 1', n > 300 && buone);
  const r = K.capelli(0, B.AvatarChibi.base), Nr = r.attributes.normal; let ok2 = true; for (let i = 0; i < Nr.count; i++) if (!Number.isFinite(Nr.getX(i)) || Math.abs(Math.hypot(Nr.getX(i), Nr.getY(i), Nr.getZ(i)) - 1) > 1e-3) { ok2 = false; break; }
  prova('capelli originali con normali morbide e valide', ok2);
}

console.log('\n' + ok + ' prove riuscite, ' + ko + ' fallite');
if (ko) process.exit(1);
