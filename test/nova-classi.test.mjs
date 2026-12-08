// Prove dei personaggi di Zona Nova (src/minigiochi/fronte/nova-classi.js): nomi originali, passive,
// ricariche, muri e cupole che fermano i colpi, nube che toglie la vista, cono dell'Impulso, bot in squadra.
//   node test/nova-classi.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = { window: {}, Math, JSON, console };
vm.runInNewContext(readFileSync(new URL('../src/minigiochi/fronte/nova-classi.js', import.meta.url), 'utf8'), ctx);
const NK = ctx.window.B3.NovaClassi, N = NK.N;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.equal(JSON.stringify(a), JSON.stringify(b), m); n++; };

// --- sei personaggi nostri, tutti completi, niente nomi di altri giochi ---
const VIETATI = /bloodhound|gibraltar|lifeline|pathfinder|wraith|bangalore|caustic|mirage|octane|wattson|crypto|revenant|loba|rampart|horizon|fuse|valkyrie|seer|ash|mad maggie|newcastle|vantage|catalyst|ballistic|conduit|alter|jett|sage|phoenix|reyna|tracer|reaper|mercy/i;
eq(NK.CLASSI.length, 6, 'sei personaggi'); eq(new Set(NK.CLASSI.map(c => c.id)).size, 6); eq(new Set(NK.CLASSI.map(c => c.colore)).size, 6, 'colori diversi');
NK.CLASSI.forEach(c => {
  ok(c.nome && c.ruolo && c.motto && c.passiva.testo && c.tattica.testo && c.finale.testo, c.id + ': schede complete');
  ok(![c.nome, c.passiva.nome, c.tattica.nome, c.finale.nome].some(t => VIETATI.test(t)), c.id + ': nomi originali');
  ok(c.tattica.cd >= 5 && c.tattica.cd <= 40 && c.finale.carica >= 90 && c.finale.carica <= 200, c.id + ': tempi sensati');
  [c.id, c.passiva.id, c.tattica.id, c.finale.id].forEach(k => ok(NK.ICONE[k] && /<svg/.test(NK.svg(k)), c.id + ': icona ' + k));
});
eq(NK.classe('nessuno').id, 'lince', 'una classe sconosciuta diventa la prima');

// --- ricarica della tattica e carica della finale ---
{
  const s = {}; NK.prepara(s, 'saetta'); ok(NK.pronta(s, 'tattica') && !NK.pronta(s, 'finale'), 'si parte con la tattica pronta e la finale scarica');
  NK.usata(s, 'tattica'); ok(!NK.pronta(s, 'tattica') && s.cdT === 9, 'dopo lo scatto aspetta 9 s');
  for (let i = 0; i < 91; i++) NK.avanza(s, 0.1); ok(NK.pronta(s, 'tattica'), 'dopo 9 s di nuovo pronta');
  s.nave = true; const k0 = s.carica; NK.avanza(s, 10); eq(s.carica, k0, 'sulla nave la finale non si carica'); s.nave = false;
  for (let i = 0; i < 110 * 10; i++) NK.avanza(s, 0.1); ok(NK.pronta(s, 'finale'), 'la finale si carica col tempo');
  NK.usata(s, 'finale'); eq(s.carica, 0); NK.eliminazione(s); ok(Math.abs(s.carica - N.perEliminazione) < 1e-9, 'ogni eliminazione la carica un po\'');
}

// --- passive ---
{
  const b = { classe_n: 'bastione' }, l = { classe_n: 'lince' };
  eq(NK.dannoPreso(b, 100, false), 85, 'Bastione: 15% in meno al corpo'); eq(NK.dannoPreso(b, 100, true), 100, 'ma non alla testa'); eq(NK.dannoPreso(l, 100, false), 100);
  ok(NK.velocita({ classe_n: 'saetta' }) > 1 && NK.velocita(l) === 1, 'Saetta corre di piu\'');
  ok(NK.velocita({ classe_n: 'ombra', velo: 2 }) === N.velo.vel, 'col Velo si corre di piu\'');
  ok(NK.tempoCura({ classe_n: 'linfa' }, 5) < 5 && NK.tempoCura(l, 5) === 5, 'Linfa si cura prima');
  ok(NK.ricarica({ classe_n: 'brace' }) < 1 && NK.ricarica(l) === 1, 'Brace ricarica prima');
  ok(NK.notato({ classe_n: 'ombra' }, 60) < 60 && NK.notato(l, 60) === 60 && NK.notato({ velo: 1 }, 60) === N.velo.vicino, 'Ombra si nota da piu\' vicino, col Velo solo entro 8 m');
}

// --- la barriera ferma i colpi che la attraversano, non quelli che passano a lato o sopra ---
{
  const m = NK.muro(0, 0, 0, 0);   // davanti a chi la mette, verso +z
  const o = { x: 0, y: 1.2, z: 10 }, d = { x: 0, y: 0, z: -1 };
  const t = NK.rayMuro(o, d, 50, m); ok(t !== null && Math.abs(t - (10 - N.barriera.avanti)) < 1e-6, 'colpo frontale fermato dal muro');
  eq(NK.rayMuro({ x: 3, y: 1.2, z: 10 }, d, 50, m), null, 'a lato passa'); eq(NK.rayMuro({ x: 0, y: 3, z: 10 }, d, 50, m), null, 'sopra passa');
  eq(NK.rayMuro(o, d, 5, m), null, 'se il bersaglio e\' prima del muro, il muro non conta');
  eq(NK.rayMuro(o, { x: 1, y: 0, z: 0 }, 50, m), null, 'parallelo non lo tocca');
}
// --- la cupola ferma i colpi da fuori e da dentro ---
{
  const c = { x: 0, y: 0, z: 0, r: 5 };
  ok(Math.abs(NK.rayCupola({ x: 0, y: 1, z: 20 }, { x: 0, y: 0, z: -1 }, 50, c) - (20 - Math.sqrt(24))) < 1e-6, 'da fuori: fermato sul bordo');
  ok(NK.rayCupola({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, 50, c) !== null, 'da dentro: fermato sul bordo');
  eq(NK.rayCupola({ x: 0, y: 1, z: 20 }, { x: 0, y: 0, z: -1 }, 10, c), null, 'bersaglio prima della cupola');
  eq(NK.rayCupola({ x: 0, y: 1, z: 20 }, { x: 1, y: 0, z: 0 }, 50, c), null, 'lontano dalla cupola');
}
// --- la nube toglie la vista a chi ci guarda attraverso ---
{
  const c = { x: 0, y: 1, z: 0, r: 4 };
  ok(NK.dentroNube({ x: -20, y: 1.5, z: 0 }, { x: 20, y: 1, z: 0 }, c), 'attraverso la nube non si vede');
  ok(NK.dentroNube({ x: 0, y: 1.5, z: 0 }, { x: 30, y: 1, z: 0 }, c), 'da dentro non si vede fuori');
  ok(!NK.dentroNube({ x: -20, y: 1.5, z: 10 }, { x: 20, y: 1, z: 10 }, c), 'a lato si vede');
}
// --- il cono dell'Impulso ---
{
  const s = { x: 0, z: 0, yaw: 0 };
  ok(NK.nelCono(s, { x: 0, z: 30 }, 55, 0.62), 'davanti'); ok(!NK.nelCono(s, { x: 0, z: -30 }, 55, 0.62), 'dietro no');
  ok(!NK.nelCono(s, { x: 0, z: 60 }, 55, 0.62), 'troppo lontano no'); ok(NK.nelCono(s, { x: 0, z: -1 }, 55, 0.62), 'appiccicato si\'');
  ok(NK.nelCono({ x: 0, z: 0, yaw: Math.PI * 2 - 0.1 }, { x: 1, z: 20 }, 55, 0.62), 'anche girando oltre un giro');
}
// --- la Pioggia: punti nel raggio, sempre uguali con lo stesso seme ---
{
  const a = NK.puntiPioggia(10, 20, 42), b = NK.puntiPioggia(10, 20, 42);
  eq(a, b, 'stesso seme, stessi punti'); eq(a.length, N.pioggia.n);
  ok(a.every(p => Math.hypot(p.x - 10, p.z - 20) <= N.pioggia.r + 1e-9 && p.t >= 0 && p.t <= N.pioggia.dura + 0.2), 'dentro il disco e nel tempo');
}
// --- i bot: in squadra tutti diversi ---
{
  let r = 1; const R = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < 50; k++) { const u = []; for (let i = 0; i < 4; i++) u.push(NK.scegliBot(u, R)); eq(new Set(u).size, 4, 'squadra da 4 senza doppioni'); }
  const tutte = []; for (let i = 0; i < 8; i++) tutte.push(NK.scegliBot(tutte, R)); ok(tutte.every(id => NK.classe(id).id === id), 'con piu\' di 6 si ripete, ma sempre classi vere');
}
console.log('nova-classi: ' + n + ' prove superate');
