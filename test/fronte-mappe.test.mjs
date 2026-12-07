// Prove delle mappe coi piani del Fronte della Cometa (dicembre 2026): Hotel Aurora, Tetti di Neon,
// Porto dei Container, Fabbrica. Fisica (scale, scalette, tetti, solai), griglia dei bot su piu' piani,
// percorsi fatti davvero col corpo fisico (come i bot in partita).
//   node test/fronte-mappe.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = { window: {}, Math, JSON, console, Uint8Array, Float32Array, Int32Array, WeakMap, Infinity };
vm.runInNewContext(readFileSync(new URL('../src/minigiochi/fronte/regole.js', import.meta.url), 'utf8'), ctx);
vm.runInNewContext(readFileSync(new URL('../src/minigiochi/fronte/mappe.js', import.meta.url), 'utf8'), ctx);
const F = ctx.window.B3.FronteRegole;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const NUOVE = ['hotel', 'neon', 'porto', 'fabbrica'];

// --- elenco ---
NUOVE.forEach(id => { ok(F.MAPPE[id] && F.MAPPE[id].piani, id + ': mappa coi piani'); ok(F.ELENCO_MAPPE.includes(id), id + ': nel menu'); ok(F.MAPPE[id].nome, id + ': ha un nome'); });
['borgo', 'cava'].forEach(id => ok(F.ELENCO_MAPPE.includes(id), id + ': la mappa vecchia c\'e\' ancora'));
// niente nomi di altri giochi nelle mappe nuove
const VIETATI = /nuketown|crash|crossfire|firing range|hijacked|standoff|summit|raid|killhouse|shipment|rust|terminal|scrapyard|cod|call of duty|destiny/i;
NUOVE.forEach(id => ok(!VIETATI.test(F.MAPPE[id].nome), id + ': nome originale (' + F.MAPPE[id].nome + ')'));

// --- fisica: un corpo che cammina, sale, cade ---
const mondo = (meta) => { const mp = { id: 'prova', AX: 20, AZ: 20, piani: true, meta }; return { mp, m: { lista: F.strutture(mp), scal: F.scalette(mp), AX: 20, AZ: 20 } }; };
const corpo = (x, z, y) => ({ x, z, y: y || 0, vy: 0, alt: 1.8 });
const passi = (m, s, c, sec) => { let r; for (let t = 0; t < sec; t += 1 / 30) r = F.passoFisico(m, s, c, 1 / 30); return r; };
{
  // una scatola alta 2 m: non si scavalca camminando
  const { m } = mondo([{ t: 'b', tipo: 'cassa', x: 3, z: 0, w: 2, d: 2, h: 2, sim: false }]);
  const s = corpo(0, 0); passi(m, s, { vx: 4, vz: 0 }, 2);
  ok(s.x < 2 - 0.3 && s.y < 0.01, 'contro un muro ci si ferma');
  // con il salto si sale su una cassa da 0,9
  const w2 = mondo([{ t: 'b', tipo: 'cassa', x: 3, z: 0, w: 2, d: 2, h: 0.9, sim: false }]); const s2 = corpo(0, 0);
  passi(w2.m, s2, { vx: 4, vz: 0 }, 0.2); F.passoFisico(w2.m, s2, { vx: 4, vz: 0, salta: true }, 1 / 30); passi(w2.m, s2, { vx: 4, vz: 0 }, 0.6); ok(Math.abs(s2.y - 0.9) < 0.05, 'saltando si sale sulla cassa (' + s2.y.toFixed(2) + ')');
  // un gradino basso si sale camminando
  const w3 = mondo([{ t: 'b', tipo: 'cassa', x: 3, z: 0, w: 2, d: 2, h: 0.3, sim: false }]); const s3 = corpo(0, 0);
  passi(w3.m, s3, { vx: 4, vz: 0 }, 0.7); ok(Math.abs(s3.y - 0.3) < 0.02, 'un gradino si sale camminando');
}
{
  // rampa di gradini: si arriva al piano di sopra camminando
  const sc = F.gradini(0, 0, 'E', 1.6, 0, 3.6, { sim: false });
  ok(sc.every(g => g.h - (g.k > 1 ? sc[g.k - 2].h : 0) <= 0.3 + 1e-6), 'ogni gradino alto 30 cm al massimo');
  const arrivo = { t: 'b', tipo: 'solaio', x: sc.length * 0.4 + 3, z: 0, w: 6, d: 4, y: 3.4, h: 0.2, sim: false };
  const { m } = mondo([...sc, arrivo]); const s = corpo(-1, 0); passi(m, s, { vx: 2.5, vz: 0 }, 2.8);
  ok(Math.abs(s.y - 3.6) < 0.05 && s.x > sc.length * 0.4, 'su per le scale fino al primo piano (y ' + s.y.toFixed(2) + ')');
  // e sotto al solaio si passa senza sbattere la testa? no: il solaio e' a 3,4, il corpo e' alto 1,8
  const s2 = corpo(arrivo.x, 0); passi(m, s2, { vx: 0, vz: 0 }, 1); ok(s2.y < 0.01, 'sotto al solaio si sta a terra');
  ok(F.suolo(m.lista, arrivo.x, 0, 4, 0.38) >= 3.59, 'sopra al solaio il pavimento e\' il solaio');
  ok(F.soffitto(m.lista, arrivo.x, 0, 0, 0.38) <= 3.41, 'da sotto il solaio e\' un soffitto');
}
{
  // le scale si salgono e si scendono lisce (dicembre 2026, Boris: "fa tutto a scatti"): niente salti di 30 cm,
  // velocita' costante, in tutte e quattro le direzioni e anche sulle scale specchiate
  for (const dir of ['E', 'O', 'S', 'N']) {
    const dx = dir === 'E' ? 1 : dir === 'O' ? -1 : 0, dz = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
    const ox = dx ? 0 : 8, oz = dx ? 8 : 0, sc = F.gradini(ox, oz, dir, 1.6, 0, 3.6), lungo = sc.length * 0.4;   // la copia specchiata sta dall'altra parte
    const arrivo = { t: 'b', tipo: 'solaio', x: ox + dx * (lungo + 3), z: oz + dz * (lungo + 3), w: dx ? 6 : 4, d: dx ? 4 : 6, y: 3.4, h: 0.2 };
    const mp = { id: 'scale' + dir, AX: 20, AZ: 20, piani: true, meta: [...sc, arrivo] }, m = { lista: F.strutture(mp), scal: [], AX: 20, AZ: 20 };
    for (const lato of [1, -1]) for (const [verso, da, y0] of [['su', -1, 0], ['giu', lungo + 1.5, 3.6]]) {
      const v = verso === 'su' ? 5 : -5, s = corpo((ox + da * dx) * lato, (oz + da * dz) * lato, y0), dt = 1 / 60; let px = s.x, pz = s.z, py = s.y, maxDy = 0, minV = 9;
      for (let i = 0; i < 82; i++) { F.passoFisico(m, s, { vx: v * dx * lato, vz: v * dz * lato }, dt); maxDy = Math.max(maxDy, Math.abs(s.y - py)); minV = Math.min(minV, Math.hypot(s.x - px, s.z - pz) / dt); px = s.x; pz = s.z; py = s.y; }
      ok(maxDy < 0.09, 'scala ' + dir + (lato < 0 ? ' specchiata' : '') + ' in ' + verso + ': niente scatti (' + maxDy.toFixed(3) + ' m per fotogramma)');
      ok(minV > 4.9, 'scala ' + dir + (lato < 0 ? ' specchiata' : '') + ' in ' + verso + ': non si rallenta (' + minV.toFixed(2) + ' m/s)');
      ok(Math.abs(s.y - (verso === 'su' ? 3.6 : 0)) < 0.02, 'scala ' + dir + (lato < 0 ? ' specchiata' : '') + ' in ' + verso + ': si arriva (y ' + s.y.toFixed(2) + ')');
    }
  }
}
{
  // scaletta a pioli su un muro alto 6 m: si sale, si esce sul tetto, si riscende
  const muro = { t: 'b', tipo: 'palazzo', x: 5, z: 0, w: 6, d: 6, h: 6, sim: false };
  const { m } = mondo([muro, { t: 'l', x: 2, z: 0, nx: -1, nz: 0, y0: 0, y1: 6, sim: false }]);
  ok(m.scal.length === 1 && m.lista.length === 1, 'la scaletta non e\' un muro');
  const s = corpo(1, 0); let max = 0, preso = false; for (let t = 0; t < 6 && !(preso && !s.scala); t += 1 / 30) { F.passoFisico(m, s, { vx: 3, vz: 0 }, 1 / 30); max = Math.max(max, s.y); preso = preso || !!s.scala; }
  passi(m, s, { vx: 3, vz: 0 }, 0.3);
  ok(max >= 5.99, 'su per la scaletta fino al tetto'); ok(Math.abs(s.y - 6) < 0.05 && s.x > 2.3 && !s.scala, 'si esce sul tetto (x ' + s.x.toFixed(2) + ' y ' + s.y.toFixed(2) + ')');
  // dal tetto si torna giu': si va verso il bordo della scaletta e si scende
  passi(m, s, { vx: -3, vz: 0 }, 0.4); let minY = s.y; for (let t = 0; t < 6; t += 1 / 30) { F.passoFisico(m, s, { vx: -1, vz: 0 }, 1 / 30); minY = Math.min(minY, s.y); }
  ok(minY < 0.05, 'si riscende (y min ' + minY.toFixed(2) + ')');
  // saltando ci si stacca dalla scaletta
  const s2 = corpo(1.8, 0); passi(m, s2, { vx: 3, vz: 0 }, 1); ok(s2.scala && s2.y > 1, 'aggrappato a meta\'');
  passi(m, s2, { vx: -3, vz: 0, salta: true }, 0.1); passi(m, s2, { vx: -3, vz: 0 }, 2); ok(!s2.scala && s2.y < 0.01, 'col salto si lascia la scaletta e si cade');
}
{
  // dal tetto si cade e si atterra; i colpi e la vista tengono conto dell'altezza
  const tetto = { t: 'b', tipo: 'palazzo', x: 0, z: 0, w: 6, d: 6, h: 4, sim: false };
  const { m } = mondo([tetto]); const s = corpo(2.5, 0, 4); passi(m, s, { vx: 4, vz: 0 }, 1.5);
  ok(s.y < 0.01 && s.x > 3.3, 'giu\' dal bordo si cade a terra');
  ok(!F.liberoIn(m.lista, 20, 20, 0, 0, 0.3, 0) && F.liberoIn(m.lista, 20, 20, 0, 0, 0.3, 4), 'sopra il tetto c\'e\' posto, dentro no');
  ok(F.dentro(m.lista, 0, 2, 0) && !F.dentro(m.lista, 0, 4.5, 0), 'una granata dentro il palazzo si ferma, sopra no');
}

// --- le quattro mappe ---
let seme = 7; const R = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
function viaggio(g, m, da, a, vel) {
  const s = { x: da.x, z: da.z, y: da.y || 0, vy: 0, alt: 1.8 };
  let via = F.percorso(g, s, a, 60000); if (!via) return { ok: false, perche: 'nessuna via' };
  let vi = 0, t = 0, bloc = 0, ripiani = 0, last = { x: s.x, z: s.z, y: s.y }; const dt = 1 / 30;
  while (t < 90) {
    const q = F.guida(s, via[vi]);
    if (q.arrivato) { vi++; if (vi >= via.length) { for (let k = 0; k < 45; k++) F.passoFisico(m, s, { vx: 0, vz: 0 }, dt); return { ok: true, s }; } continue; }
    F.passoFisico(m, s, { vx: q.mx * vel, vz: q.mz * vel, salta: q.salta }, dt); t += dt;
    if (!(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z))) return { ok: false, perche: 'numeri rotti', s };
    if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) {
      if (Math.hypot(s.x - last.x, s.z - last.z, s.y - last.y) < 0.05) { if (++bloc > 3) { if (++ripiani > 4) return { ok: false, perche: 'bloccato', s }; via = F.percorso(g, s, a, 60000) || via; vi = 0; bloc = 0; } } else bloc = 0;
      last = { x: s.x, z: s.z, y: s.y };
    }
  }
  return { ok: false, perche: 'tempo', s };
}
for (const id of NUOVE) {
  const mp = F.MAPPE[id], L = F.strutture(mp), scal = F.scalette(mp);
  ok(mp.AX > 0 && mp.AZ > 0 && L.length > 30, id + ': ha strutture');
  ok(scal.length >= 2, id + ': ha scalette a pioli (' + scal.length + ')');
  ok(L.some(s => s.y1 > 3.5 && Math.min(s.w, s.d) >= 2), id + ': ha tetti o piani alti dove salire');
  L.forEach(s => ok(Number.isFinite(s.y0) && Number.isFinite(s.y1) && s.y1 > s.y0, id + ': struttura ' + s.tipo + ' con altezze valide'));
  L.forEach(s => ok(Math.abs(s.x) <= mp.AX + 6 && Math.abs(s.z) <= mp.AZ + 6, id + ': ' + s.tipo + ' dentro la mappa'));
  // rinascite e obiettivi liberi (a terra, dove ci si sta in piedi)
  [0, 1].forEach(sq => { const r = F.rinascite(mp, sq); ok(r.length >= 6, id + ': squadra ' + sq + ' ha ' + r.length + ' rinascite'); r.forEach(p => ok(F.liberoIn(L, mp.AX, mp.AZ, p.x, p.z, 0.5, p.y || 0), id + ': rinascita libera')); });
  [...mp.lampioni, ...mp.siti].forEach(p => ok(F.liberoIn(L, mp.AX, mp.AZ, p.x, p.z, 0.6, F.suolo(L, p.x, p.z, 0.5, 0.3)), id + ': obiettivo libero in ' + p.x + ',' + p.z));
  ok(mp.lampioni.length === 3 && mp.siti.length === 2, id + ': 3 punti per Dominio e 2 siti per il Sigillo');
  // griglia dei bot su piu' piani
  const t0 = Date.now(), g = F.griglia(mp, 0.5, 0.45), ms = Date.now() - t0;
  ok(ms < 4000, id + ': griglia pronta in ' + ms + ' ms');
  const p0 = F.rinascite(mp, 0).map(p => F.postoVicino(g, p)), p1 = F.rinascite(mp, 1).map(p => F.postoVicino(g, p));
  ok(p0.every(k => k >= 0) && p1.every(k => k >= 0), id + ': ogni rinascita ha un posto nella griglia');
  const fw = F.raggiungibili(g, p0), bw = F.raggiungibili(g, p0, true);
  let raggiunti = 0, trappole = 0; const alti = [];
  for (let k = 0; k < g.N; k++) if (fw[k]) { raggiunti++; if (!bw[k]) trappole++; if (g.ny[k] > 2.5) alti.push(k); }
  ok(p1.every(k => fw[k]), id + ': dalle rinascite rosse si arriva a quelle blu');
  ok(trappole === 0, id + ': nessun posto da cui non si torna (' + trappole + ')');
  ok(alti.length > 100, id + ': i bot possono salire in alto (' + alti.length + ' posti sopra 2,5 m)');
  [...mp.lampioni, ...mp.siti].forEach(p => { const k = F.postoVicino(g, p); ok(k >= 0 && fw[k], id + ': obiettivo raggiungibile dai bot'); });
  // percorsi fatti col corpo fisico: tetti, scalette, obiettivi, rinascite nemiche
  const m = { lista: L, scal, AX: mp.AX, AZ: mp.AZ }, r0 = F.rinascite(mp, 0);
  const mete = [...mp.lampioni, ...mp.siti, ...F.rinascite(mp, 1).slice(0, 2)];
  for (let i = 0; i < 12; i++) { const k = alti[Math.floor(R() * alti.length)]; mete.push({ x: g.nx[k], z: g.nz[k], y: g.ny[k] }); }
  // le scale: i bot ci salgono camminando (niente salti) e arrivano in cima
  const cime = L.filter(q => q.dir && q.k === q.n);
  cime.forEach(q => {
    const dx = q.dir === 'E' ? 1 : q.dir === 'O' ? -1 : 0, dz = q.dir === 'S' ? 1 : q.dir === 'N' ? -1 : 0, cima = { x: q.x + dx * 0.7, z: q.z + dz * 0.7, y: q.y1 }, piede = { x: q.x - dx * (q.n * 0.4 + 0.3), z: q.z - dz * (q.n * 0.4 + 0.3), y: q.y0 };
    const kc = F.postoVicino(g, cima); ok(kc >= 0 && Math.abs(g.ny[kc] - q.y1) < 0.05 && fw[kc], id + ': la cima della scala in ' + cima.x.toFixed(1) + ',' + cima.z.toFixed(1) + ' e\' raggiungibile dai bot');
    const via = F.percorso(g, piede, cima, 60000); ok(via && via.every(p => p.t === 'cammina'), id + ': la scala in ' + cima.x.toFixed(1) + ',' + cima.z.toFixed(1) + ' si sale camminando (' + (via ? via.map(p => p.t).join(',') : 'nessuna via') + ')');
    mete.push(cima);
  });
  ok(cime.length > 0 || id === 'porto', id + ': ha scale (' + cime.length + ')');
  let fatti = 0, maxY = 0; const errori = [];
  for (const a of mete) {
    const r = viaggio(g, m, r0[Math.floor(R() * r0.length)], a, 4.1);
    if (r.ok && Math.abs(r.s.y - (a.y || F.suolo(L, a.x, a.z, 0.5, 0.3))) < 0.6) { fatti++; maxY = Math.max(maxY, r.s.y); } else errori.push(JSON.stringify({ a, perche: r.perche, s: r.s && [r.s.x, r.s.y, r.s.z].map(v => +v.toFixed(2)) }));
  }
  ok(fatti === mete.length, id + ': un bot arriva davvero a ogni meta (' + fatti + '/' + mete.length + ') ' + errori.slice(0, 2).join(' '));
  ok(maxY > 3.5, id + ': i bot arrivano sui tetti/passerelle (y ' + maxY.toFixed(1) + ')');
}

// --- le mappe vecchie restano come prima: griglia solo a terra ---
{
  const mp = F.MAPPE.borgo, g = F.griglia(mp, 1, 0.45);
  let su = 0; for (let k = 0; k < g.N; k++) if (g.ny[k] > 0.01) su++;
  ok(su === 0, 'borgo: i bot restano a terra come prima');
}

console.log('fronte-mappe: ' + n + ' prove ok');
