// Prove della ronda del Gufo in piazza (src/borgo/gufo-ronda.js): scende dal palo, gira come un
// poliziotto, si ferma a guardare, arriva di corsa da chi sbaglia, si ferma se lo tocchi, torna a dormire.
//   node test/gufo-ronda.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const finestra = {};
vm.runInNewContext(readFileSync(new URL('../src/borgo/gufo-ronda.js', import.meta.url), 'utf8'), { window: finestra, Math });
const GR = finestra.GufoRonda;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// una piazza finta: rettangolo -25..25 x 20..56 con un muro (la fontana) attorno a (0, 40)
const libero = (x, z) => x > -25 && x < 25 && z > 20 && z < 56 && Math.hypot(x, z - 40) > 3;
let seme = 7; const rnd = () => ((seme = (seme * 16807) % 2147483647) / 2147483647);
const mondo = (extra = {}) => Object.assign({
  rnd, dorme: false, ascolta: null, giocatori: () => [{ x: -10, z: 30 }],
  libero, puntoLibero: () => { for (;;) { const x = -24 + rnd() * 48, z = 21 + rnd() * 34; if (libero(x, z)) return { x, z }; } },
  muovi: (r, dx, dz) => { if (libero(r.x + dx, r.z + dz)) { r.x += dx; r.z += dz; } }
}, extra);
const gira = (r, sec, m, ogni) => { for (let t = 0; t < sec; t += 1 / 30) { GR.passo(r, 1 / 30, m); if (ogni) ogni(r); } };

// 1) parte sul palo e dopo pochi secondi scende per la ronda
let r = GR.crea({ x: 5.5, z: 35, yaw: -0.35 });
let m = mondo();
ok(r.stato === 'palo' && r.alto === 1, 'parte sul palo');
gira(r, 2, m); ok(r.stato === 'palo', 'resta un attimo sul palo');
gira(r, 3, m); ok(r.stato !== 'palo' && r.alto === 0, 'scende dal palo');

// 2) ronda: cammina, si ferma a guardare, cambia meta, non attraversa i muri, non esce dalla piazza
const visti = new Set(); let fuori = false, maxVel = 0; const posti = [];
gira(r, 120, m, q => { visti.add(q.stato); if (!libero(q.x, q.z)) fuori = true; maxVel = Math.max(maxVel, q.vel); if (q.stato === 'guarda') posti.push(Math.round(q.x) + ',' + Math.round(q.z)); });
ok(visti.has('ronda') && visti.has('guarda'), 'cammina e si ferma a guardare');
ok(new Set(posti).size >= 4, 'gira per tanti punti diversi della piazza');
ok(!fuori, 'mai dentro un muro o fuori dalla piazza');
ok(maxVel <= GR.R.VEL_PASSO + 0.01, 'in ronda cammina, non corre');

// 3) qualcuno scrive una parolaccia: arriva di corsa, si ferma davanti, rimprovera, poi torna alla ronda
const cattivo = { x: -18, z: 50 };
GR.insegui(r, () => cattivo, 'Hoo! Niente parole cattive');
ok(r.stato === 'corre', 'parte di corsa');
let arrivato = 0, tempo = 0, velCorsa = 0;
for (; tempo < 30 && !arrivato; tempo += 1 / 30) { GR.passo(r, 1 / 30, m); velCorsa = Math.max(velCorsa, r.vel); if (r.appena === 'arrivato') arrivato = 1; }
ok(arrivato && r.stato === 'rimprovera', 'arriva da chi ha sbagliato');
ok(velCorsa > GR.R.VEL_PASSO * 2, 'corre davvero (piu\' veloce del passo)');
const d = Math.hypot(r.x - cattivo.x, r.z - cattivo.z);
ok(d <= GR.R.VICINO + 0.01 && d > 0.8, 'si ferma davanti, senza finirci addosso');
ok(r.anim === 'parla', 'gli parla');
const dir = Math.atan2(cattivo.x - r.x, cattivo.z - r.z); gira(r, 1, m);
ok(Math.abs(Math.atan2(Math.sin(r.yaw - dir), Math.cos(r.yaw - dir))) < 0.2, 'lo guarda in faccia');
gira(r, GR.R.RIMPROVERO, m); ok(r.stato === 'guarda' || r.stato === 'ronda', 'finito il rimprovero torna alla ronda');
ok(!r.bersaglio, 'si dimentica del bersaglio');

// 4) il bersaglio si muove (scappa): lo segue
GR.insegui(r, () => cattivo, 'x'); cattivo.x = 15; cattivo.z = 25;
arrivato = 0; for (let t = 0; t < 30 && !arrivato; t += 1 / 30) { GR.passo(r, 1 / 30, m); if (r.appena === 'arrivato') arrivato = 1; }
ok(arrivato && Math.hypot(r.x - 15, r.z - 25) <= GR.R.VICINO + 0.01, 'segue chi si sposta');
gira(r, GR.R.RIMPROVERO + 1, m);

// 5) il bersaglio sparisce (esce dalla piazza o e' bloccato): lascia perdere
GR.insegui(r, () => null, 'x'); gira(r, 0.5, m);
ok(r.stato !== 'corre' && !r.bersaglio, 'se il bersaglio sparisce lascia perdere');

// 6) bersaglio irraggiungibile (dietro un muro chiuso): non corre per sempre
const prigione = { x: 0, z: 40 };   // in mezzo alla fontana
GR.insegui(r, () => prigione, 'x'); gira(r, GR.R.INSEGUI_MAX + 2, m);
ok(r.stato !== 'corre', 'dopo un po\' smette di correre');

// 7) dal palo: se qualcuno sbaglia scende subito e corre
r = GR.crea({ x: 5.5, z: 35, yaw: 0 });
GR.insegui(r, () => ({ x: 10, z: 25 }), 'x');
ok(r.stato === 'salta', 'scende subito dal palo');
arrivato = 0; for (let t = 0; t < 20 && !arrivato; t += 1 / 30) { GR.passo(r, 1 / 30, m); if (r.appena === 'arrivato') arrivato = 1; }
ok(arrivato && r.alto === 0, 'e arriva');

// 8) toccato (pannello aperto): si ferma e guarda chi gli parla; chiuso il pannello riprende
r = GR.crea({ x: 5.5, z: 35, yaw: 0 }); gira(r, 10, m);
const io = { x: r.x + 3, z: r.z }; const mA = mondo({ ascolta: io });
const prima = { x: r.x, z: r.z }; gira(r, 2, mA);
ok(r.stato === 'ascolta' && Math.hypot(r.x - prima.x, r.z - prima.z) < 0.01, 'si ferma quando gli parli');
ok(Math.abs(Math.atan2(Math.sin(r.yaw - Math.PI / 2), Math.cos(r.yaw - Math.PI / 2))) < 0.2, 'e ti guarda');
gira(r, 6, m); ok(r.stato === 'ronda' || r.stato === 'guarda', 'chiuso il pannello riprende la ronda');

// 9) energia finita: torna al palo e dorme; il giorno dopo riscende
const mD = mondo({ dorme: true }); visti.clear();
gira(r, 90, mD, q => visti.add(q.stato));
ok(visti.has('torna') && r.stato === 'palo' && r.alto === 1 && r.anim === 'dorme', 'torna sul palo a dormire');
ok(r.x === 5.5 && r.z === 35, 'proprio sul suo palo');
gira(r, 10, mD); ok(r.stato === 'palo', 'mentre dorme non scende');
gira(r, 6, m); ok(r.stato !== 'palo', 'sveglio, riscende');

// 10) anche mentre dorme, se qualcuno sbaglia arriva (poi torna a dormire)
r = GR.crea({ x: 5.5, z: 35, yaw: 0 }); gira(r, 5, mD);
GR.insegui(r, () => ({ x: -5, z: 25 }), 'x');
arrivato = 0; for (let t = 0; t < 20 && !arrivato; t += 1 / 30) { GR.passo(r, 1 / 30, mD); if (r.appena === 'arrivato') arrivato = 1; }
ok(arrivato, 'il guardiano si sveglia per chi sbaglia');
gira(r, 60, mD); ok(r.stato === 'palo' && r.anim === 'dorme', 'poi torna a dormire');

// 11) una parolaccia mentre risale sul palo: riscende, arriva, poi torna a dormire
r = GR.crea({ x: 5.5, z: 35, yaw: 0 }); gira(r, 5, m);
let provato = 0; arrivato = 0;
gira(r, 90, mD, q => { if (q.stato === 'salta' && q.su && !provato) { provato = 1; GR.insegui(q, () => ({ x: 0, z: 25 }), 'x'); } if (q.appena === 'arrivato') arrivato = 1; });
ok(provato && arrivato, 'durante il salto sul palo riscende e arriva');
ok(r.stato === 'palo' && r.anim === 'dorme', 'e poi torna a dormire');

// 12) la chat avvisa il Gufo: parolaccia coperta con *** (il messaggio parte) e messaggio bloccato
{
  const w = { CONFIG: { utentiDemo: [] }, B3: {} }, mem = {};
  let adesso = Date.UTC(2026, 11, 4, 15);   // ogni messaggio un minuto dopo: la modalita' lenta non c'entra
  class Orologio extends Date { constructor(...a) { super(...(a.length ? a : [adesso])); } static now() { return (adesso += 60000); } }
  const localStorage = { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; } };
  vm.runInNewContext(readFileSync(new URL('../src/chat/filtro.js', import.meta.url), 'utf8'), { window: w });
  vm.runInNewContext(readFileSync(new URL('../src/borgo/logica.js', import.meta.url), 'utf8'), { window: w, localStorage, Date: Orologio, Math, JSON, Set });
  const Gi = w.Gioco, visti = [];
  Gi.su('coperto', c => visti.push('coperto:' + c.tipo)); Gi.su('bloccato', () => visti.push('bloccato'));
  const t = Gi.controllaMessaggio('vaffanculo', 'chat', 300);
  ok(t && t.includes('*') && visti.includes('coperto:chat'), 'la parolaccia coperta con *** avvisa il Gufo');
  visti.length = 0; ok(Gi.controllaMessaggio('ciao a tutti!', 'chat', 300) && !visti.length, 'un messaggio normale non lo chiama');
  visti.length = 0; Gi.controllaMessaggio('che cazzo dici', 'dm', 300);
  ok(visti.includes('coperto:dm'), 'nei privati l\'evento dice che e\' un privato (il Gufo in piazza non corre)');
}

console.log(`gufo-ronda: ${n} prove superate`);
