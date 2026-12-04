// Prove dell'acqua (src/borgo/acqua.js): laghetto e vasche della fontana.
// Senza browser: three.js e i file del borgo girano in un contesto finto (niente WebGL).
//   node test/acqua.test.mjs
// Controlla che i materiali si costruiscano, che la mappa delle onde sia fatta di normali vere e si ripeta
// senza giunture, che le increspature nascano e si spengano, che il cambio di ora del giorno arrivi a tutta
// l'acqua e che la fontana usi l'acqua nuova (e la segni come "viva", cosi' nessuno la fonde con le pietre).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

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
['src/librerie/three.js', 'src/borgo/base.js', 'src/borgo/acqua.js', 'src/borgo/piazza-modelli.js'].forEach(carica);
const B = mondo.B3, T = mondo.THREE, A = B.Acqua;

console.log('Onde');
const onde = A.normaliOnde(), d = onde.image.data, S = onde.image.width;
let unitarie = true;
for (let i = 0; i < S * S; i += 97) {
  const x = d[i * 4] / 127.5 - 1, y = d[i * 4 + 1] / 127.5 - 1, z = d[i * 4 + 2] / 127.5 - 1;
  if (Math.abs(Math.hypot(x, y, z) - 1) > 0.05 || z <= 0) unitarie = false;
}
prova('la mappa delle onde e\' fatta di normali vere che guardano in su', unitarie);
let salto = 0, tipico = 0;
for (let y = 0; y < S; y++) {
  const a = (y * S + S - 1) * 4, b = (y * S) * 4, c = (y * S + S - 2) * 4;
  salto += Math.abs(d[a] - d[b]); tipico += Math.abs(d[a] - d[c]);
}
prova('la mappa si ripete senza giunture (bordo destro uguale al sinistro)', salto <= tipico * 1.5 + S);
prova('la mappa si ripete in tutte e due le direzioni', onde.wrapS === T.RepeatWrapping && onde.wrapT === T.RepeatWrapping);
prova('la mappa delle onde si fa una volta sola', A.normaliOnde() === onde);

console.log('Materiale');
const m = A.materiale({ forma: [8.65, 6.65] }), U = m.uniforms;
prova('e\' un materiale trasparente che non sporca la profondita\'', m.isShaderMaterial && m.transparent && !m.depthWrite);
for (const n of ['uT', 'uSole', 'uSoleCol', 'uAmb', 'uOnde', 'uRifl', 'uEnv', 'uMatRifl', 'uCerchi', 'uForma', 'uCentro', 'uBasso', 'uProfondo'])
  prova('ha il parametro ' + n, n in U && /uniform/.test(m.fragmentShader + m.vertexShader) && (m.fragmentShader + m.vertexShader).includes(n));
prova('riflesso, Fresnel, sole e schiuma nello shader', ['texture2DProj', 'textureCube', 'pow(1.0 - nv, 5.0)', 'uSoleCol', 'riva'].every(k => m.fragmentShader.includes(k)));
const p = A.materiale({ forma: { lati: 8, apotema: 2.12, rot: Math.PI / 8 } });
prova('la vasca ottagonale sa di avere 8 lati', p.uniforms.uLati.value === 8 && Math.abs(p.uniforms.uForma.value.x - 2.12) < 1e-9);

console.log('Increspature');
const c = A.cerchi(m);
c.tocca(1, 2, 1.2);
const accesi = () => U.uCerchi.value.filter(v => v.w > 0);
prova('un tocco accende un cerchio nel punto giusto', accesi().length === 1 && accesi()[0].x === 1 && accesi()[0].y === 2);
for (let i = 0; i < 9; i++) c.tocca(i, 0, 1);
prova('al massimo 6 cerchi alla volta (i piu\' vecchi si riusano)', U.uCerchi.value.length === 6 && accesi().length === 6);
for (let i = 0; i < 80; i++) c.passa(0.05);
prova('dopo qualche secondo i cerchi si spengono', accesi().length === 0);

console.log('Ora del giorno');
const v = A.materialeVelo(4, 1);
A.atmosfera('notte');
prova('di notte l\'acqua lo sa', U.uNotte.value === 1 && p.uniforms.uNotte.value === 1);
const lunaY = U.uSole.value.y;
A.atmosfera('tramonto');
prova('al tramonto il sole e\' piu\' basso che di notte la luna', U.uSole.value.y < lunaY && U.uNotte.value === 0);
prova('il velo della fontana prende la stessa luce', v.uniforms.uSole.value.equals(U.uSole.value));
const giallo = U.uSoleCol.value.clone(); A.atmosfera('giorno');
prova('la luce cambia colore col momento della giornata', !giallo.equals(U.uSoleCol.value));
prova('un\'atmosfera che non esiste non rompe niente', (() => { try { A.atmosfera('boh'); return true; } catch (e) { return false; } })());

console.log('Fontana');
const g = new T.Group(), anim = [];
B.PM.fontana(g, anim);
const acque = [], veli = [];
g.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.uCerchi) acque.push(o); if (o.material && o.material.uniforms && o.material.uniforms.uRip) veli.push(o); });
prova('tre vasche d\'acqua nuova', acque.length === 3);
prova('due veli d\'acqua che cadono', veli.length === 2);
prova('acqua e veli sono "vivi" (ottimizza.js non li fonde)', acque.concat(veli).every(o => o.userData.vivo));
prova('la prima vasca scatta la foto dei riflessi', typeof acque[0].onBeforeRender === 'function' && acque.every(o => o.material.uniforms.uEnv.value));
prova('la fontana non usa lo specchio vero (costa troppo sul telefono)', acque.every(o => o.material.uniforms.uUsaRifl.value === 0));
anim.forEach(f => f(12.5, 0.05));
prova('il tempo arriva alle onde e ai veli', acque.concat(veli).every(o => o.material.uniforms.uT.value === 12.5));
prova('l\'acqua delle vasche sta dentro le vasche', acque[0].position.y > 0.6 && acque[0].position.y < 0.9 && acque[1].position.y > 1.9 && acque[2].position.y > 2.8);

console.log('\n' + ok + ' ok, ' + ko + ' no');
process.exit(ko ? 1 : 0);
