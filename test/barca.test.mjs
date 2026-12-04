// Prove della Corsa in barca: regole del gioco (src/minigiochi/barca/regole.js), collegamenti nel gioco
// (Sala Giochi, pagina, avvio). Per ora e' solo per i giocatori: Ada e Teo non la usano.
//   node test/barca.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const leggi = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
// le distrazioni dei piloti del computer usano Math.random: qui un caso ripetibile, cosi' la prova da' sempre lo stesso risultato
let semeCaso = 20261204; const MathFisso = Object.create(Math);
MathFisso.random = () => { semeCaso = (semeCaso * 16807) % 2147483647; return semeCaso / 2147483647; };
const ctx = { window: {}, Math: MathFisso, JSON, console };
vm.runInNewContext(leggi('src/minigiochi/barca/regole.js'), ctx);
const R = ctx.window.B3.BarcaRegole, K = R.K;
const DT = 1 / 60;

// 1) stesso seme = stesso percorso; semi diversi = percorsi diversi
{
  const a = R.percorso(1234), b = R.percorso(1234), c = R.percorso(99);
  const firma = P => JSON.stringify([P.boe, P.monete, P.onde]);
  ok(firma(a) === firma(b), 'stesso seme, stesso percorso');
  ok(firma(a) !== firma(c), 'seme diverso, percorso diverso');
}

// 2) il percorso e' giusto per tanti semi: boe e monete nel canale, varco sempre libero, niente monete dentro le boe
for (let seme = 1; seme <= 60; seme++) {
  const P = R.percorso(seme * 7919);
  ok(P.boe.length >= 25 && P.monete.length >= 30 && P.onde.length >= 6, `seme ${seme}: abbastanza boe (${P.boe.length}), monete (${P.monete.length}) e onde (${P.onde.length})`);
  P.boe.forEach(o => ok(Math.abs(o.x - P.cx(o.z)) <= P.mezza - 1 && o.z > 40 && o.z < P.L, `seme ${seme}: boa ${o.i} dentro il canale`));
  P.monete.forEach(m => ok(Math.abs(m.x - P.cx(m.z)) <= P.mezza - 1, `seme ${seme}: moneta ${m.i} dentro il canale`));
  P.monete.forEach(m => ok(!P.boe.some(o => Math.hypot(o.x - m.x, o.z - m.z) < K.R_BOA + 1.2), `seme ${seme}: moneta ${m.i} lontana dalle boe`));
  // ogni fila di boe lascia un varco dove passa la barca (larghezza della barca + margine)
  const file = {}; P.boe.forEach(o => { const k = Math.round(o.z / 4); (file[k] = file[k] || []).push(o); });
  Object.values(file).forEach(f => {
    const c = P.cx(f[0].z), xs = [c - P.mezza, ...f.map(o => o.x).sort((x, y) => x - y), c + P.mezza];
    let largo = 0; for (let i = 1; i < xs.length; i++) largo = Math.max(largo, xs[i] - xs[i - 1] - 2 * K.R_BOA);
    ok(largo >= 2 * K.R_BARCA + 1.5, `seme ${seme}: varco largo ${largo.toFixed(1)} m tra le boe a z=${f[0].z}`);
  });
  // le onde non sono sopra le boe e il canale all'inizio e' dritto
  P.onde.forEach(o => ok(!P.boe.some(b => Math.abs(b.z - o.z) < o.w * 2), `seme ${seme}: nessuna boa sull'onda a z=${o.z}`));
  ok(Math.abs(P.cx(0)) < 1e-9 && Math.abs(P.cx(20)) < 1, `seme ${seme}: partenza dritta`);
}

// 3) la barca: accelera da sola, sterza dalla parte giusta, non esce dalle rive
{
  const P = R.percorso(5), b = R.nuovaBarca(P, 1.5);
  for (let i = 0; i < 60 * 3; i++) R.passo(b, { sterzo: 0 }, DT, P);
  ok(b.v > K.VMAX * 0.75 && b.v <= K.VMAX + 0.01, 'in 3 secondi arriva quasi alla velocita\' massima (' + b.v.toFixed(1) + ')');
  const x0 = b.x; for (let i = 0; i < 20; i++) R.passo(b, { sterzo: 1 }, DT, P);
  ok(b.x > x0, 'sterzo positivo = verso +x');
  for (let i = 0; i < 60 * 8; i++) R.passo(b, { sterzo: 1 }, DT, P);
  ok(Math.abs(b.x - P.cx(b.z)) <= P.mezza - K.R_BARCA + 1e-6, 'la riva la tiene dentro il canale');
}

// 4) una boa ferma di colpo (e fa perdere il turbo), la seconda volta subito dopo no
{
  const P = R.percorso(8); P.boe = [{ x: P.cx(120), z: 120, i: 0 }]; P.monete = []; P.onde = [];
  const b = R.nuovaBarca(P, 1.5); b.x = P.cx(100); b.z = 100; b.v = K.VMAX; b.turbo = 1;
  let ev = []; for (let i = 0; i < 60 && !ev.some(e => e.tipo === 'boa'); i++) ev = R.passo(b, { sterzo: 0 }, DT, P);
  ok(ev.some(e => e.tipo === 'boa'), 'la boa viene presa');
  ok(b.v < K.VMAX * 0.45 && b.turbo === 0 && b.colpi === 1, 'dopo la boa la barca e\' lenta e senza turbo');
}

// 5) monete: ogni 5 un turbo, al massimo 3; il turbo fa andare piu' veloce
{
  const P = R.percorso(9); P.boe = []; P.onde = [];
  P.monete = Array.from({ length: 22 }, (_, i) => ({ i, x: P.cx(60 + i * 6), y: 0.7, z: 60 + i * 6, onda: false }));
  const b = R.nuovaBarca(P, 1.5); b.x = P.cx(40); b.z = 40;
  const cmd = () => ({ sterzo: Math.max(-1, Math.min(1, (P.cx(b.z + 8) - b.x) * 0.4)) });
  for (let i = 0; i < 60 * 12; i++) R.passo(b, cmd(), DT, P);
  ok(b.monete >= 20, 'prende le monete in fila (' + b.monete + ')');
  ok(b.cariche === K.TURBO_MAX, 'ha 3 turbo (non di piu\')');
  const ev = R.passo(b, { sterzo: 0, turbo: true }, DT, P);
  ok(ev.some(e => e.tipo === 'turbo') && b.cariche === K.TURBO_MAX - 1, 'il turbo si usa');
  for (let i = 0; i < 60; i++) R.passo(b, { sterzo: 0 }, DT, P);
  ok(b.v > K.VMAX + 3, 'col turbo si va piu\' veloci (' + b.v.toFixed(1) + ')');
}

// 6) onde lunghe: veloce si salta e si prendono le monete in volo; piano no
for (const seme of [3, 17, 44, 91]) {
  const P = R.percorso(seme); P.boe = [];
  P.onde.forEach(o => {
    const sopra = P.monete.filter(m => m.onda && m.z > o.z - 5 && m.z < o.z + 25);
    ok(sopra.length === 3 && sopra.every(m => m.y - R.altezza(P, m.z) > 1.6), `seme ${seme}: 3 monete sospese sopra l'onda a z=${o.z}`);
    const prova = (v0, lento) => {
      const b = R.nuovaBarca(P, 1.5); b.x = sopra[0].x; b.z = o.z - 45; b.v = v0; let salti = 0, maxH = 0;
      const prima = b.monete;
      for (let i = 0; i < 60 * 6 && b.z < o.z + 30; i++) {
        if (lento) b.v = Math.min(b.v, v0);
        const ev = R.passo(b, { sterzo: Math.max(-1, Math.min(1, (sopra[0].x - b.x) * 0.5)) }, DT, P); if (ev.some(e => e.tipo === 'salto')) salti++;
        maxH = Math.max(maxH, b.y - R.altezza(P, b.z));
      }
      return { salti, maxH, monete: sopra.filter(m => b.prese[m.i]).length };
    };
    const veloce = prova(K.VMAX), piano = prova(9, true);
    ok(veloce.salti === 1 && veloce.maxH > 0.5, `seme ${seme}: veloce la barca salta l'onda a z=${o.z} (alta ${veloce.maxH.toFixed(2)} m sull'acqua)`);
    ok(veloce.monete >= 2, `seme ${seme}: veloce prende le monete sopra l'onda a z=${o.z} (${veloce.monete})`);
    ok(piano.salti === 0 && piano.monete === 0, `seme ${seme}: piano niente salto e niente monete in volo a z=${o.z}`);
  });
}

// 7) le barche del computer arrivano sempre, in un tempo giusto, e chi e' piu' bravo di solito vince
{
  let vinteBravo = 0;
  for (let seme = 1; seme <= 12; seme++) {
    const P = R.percorso(seme * 31), bs = [0.95, 0.75, 0.55].map((br, i) => Object.assign(R.nuovaBarca(P, i, 'b' + i), { br }));
    for (let i = 0; i < 60 * 150 && bs.some(b => b.arrivo == null); i++) { bs.forEach(b => R.passo(b, R.pilota(b, P, b.br), DT, P)); R.urti(bs); }
    bs.forEach(b => ok(b.arrivo != null && b.arrivo > 40 && b.arrivo < 120, `seme ${seme}: ${b.nome} arriva in ${b.arrivo && b.arrivo.toFixed(1)} s`));
    if (R.classifica(bs)[0].br === 0.95) vinteBravo++;
  }
  ok(vinteBravo >= 5, 'il pilota piu\' bravo vince spesso (' + vinteBravo + ' su 12)');
}

// 8) due barche che si toccano si separano e chi e' dietro rallenta
{
  const P = R.percorso(2), a = R.nuovaBarca(P, 1, 'a'), b = R.nuovaBarca(P, 2, 'b');
  a.x = 0; a.z = 100; a.v = 20; b.x = 0.5; b.z = 101; b.v = 20; a.t = b.t = 5;
  const ev = R.urti([a, b]);
  ok(ev.length === 1 && Math.abs(b.x - a.x) >= 2.0 && a.v < 20 && b.v === 20, 'urto: si allontanano, rallenta chi sta dietro');
}

// 9) collegamenti nel gioco: pagina, avvio dalla porta, Sala Giochi, premi e missione
{
  const pag = leggi('src/pagina.html');
  ok(pag.indexOf('src/minigiochi/barca/regole.js') > 0 && pag.indexOf('src/minigiochi/barca/regole.js') < pag.indexOf('src/minigiochi/barca/gioco.js'), 'regole.js e gioco.js sono nella pagina, in ordine');
  const pp = leggi('src/borgo/programma-principale.js');
  ok(/p\.gioco === 'barca' \? B\.Barca/.test(pp) && /B\.Barca && B\.Barca\.attivo\) \{ B\.Barca\.frame/.test(pp), 'la porta avvia la Corsa in barca e il suo fotogramma gira');
  const sala = leggi('src/borgo/sala-giochi.js');
  ok(/gioco: 'barca'/.test(sala) && /CORSA IN BARCA/.test(sala) && /B\.Acqua\.materiale/.test(sala), 'nella Sala Giochi c\'e\' la vasca con l\'acqua vera, l\'insegna e la porta');
  ok(/barca: 1/.test(leggi('src/borgo/coins-arredi.js')), 'la corsa da\' Starlight come gli altri minigiochi');
  ok(/ev: 'barca'/.test(leggi('src/borgo/missioni.js')), 'c\'e\' la missione della corsa in barca');
  const g = leggi('src/minigiochi/barca/gioco.js');
  ok(/B\.Acqua\.materiale/.test(g) && /B\.Acqua\.collega\(acqua, \{ specchio: true/.test(g), 'il lago della corsa usa l\'acqua vera con lo specchio');
  ok(/premioGioco\('barca'/.test(g) && /B\.Miss\.ev\('barca'\)/.test(g), 'a fine corsa premio e missione');
}

// 10) per ora la corsa e' solo per i giocatori (scelta di Boris, 4/12/2026): Ada e Teo non la vedono
{
  ok(!/barca/i.test(leggi('agenti/borgo-cose.mjs')) && !/barca/.test(leggi('agenti/giochi/index.mjs')), 'la Corsa in barca non e\' tra le cose di Ada e Teo');
}

console.log(`ok  corsa in barca: ${n} controlli`);
