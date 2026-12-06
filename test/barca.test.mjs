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

// 2) il percorso e' giusto per tanti semi e per tutte le mappe: boe e monete nel canale, varco sempre libero, niente monete dentro le boe
const MAPPE = Object.keys(R.MAPPE);
ok(MAPPE.length >= 4 && MAPPE.every(m => R.MAPPE[m].nome && R.MAPPE[m].tema), 'ci sono almeno 4 mappe, ognuna col suo nome e paesaggio');
for (let seme = 1; seme <= 80; seme++) {
  const mappa = MAPPE[seme % MAPPE.length], P = R.percorso(seme * 7919, mappa);
  ok(P.mappa === mappa && P.L === R.MAPPE[mappa].L && P.mezza === R.MAPPE[mappa].mezza, `seme ${seme}: la mappa ${mappa} ha la sua lunghezza e larghezza`);
  ok(P.boe.length >= 25 && P.monete.length >= 30 && P.onde.length >= 4, `seme ${seme} ${mappa}: abbastanza boe (${P.boe.length}), monete (${P.monete.length}) e onde (${P.onde.length})`);
  // la curva non e' mai piu' storta di quanto la barca riesca a seguire
  let pend = 0; for (let z = 0; z < P.L; z += 2) pend = Math.max(pend, Math.abs(P.cx(z + 1) - P.cx(z - 1)) / 2);
  ok(pend <= 0.585, `seme ${seme} ${mappa}: pendenza massima del canale ${pend.toFixed(2)}`);
  ok(P.casse.length >= 9 && P.spinte.length >= 4, `seme ${seme} ${mappa}: casse (${P.casse.length}) e frecce turbo (${P.spinte.length})`);
  P.casse.forEach(c => ok(Math.abs(c.x - P.cx(c.z)) <= P.mezza - 2 && !P.boe.some(o => Math.abs(o.z - c.z) < 6) && !P.onde.some(o => Math.abs(o.z - c.z) < o.w * 2), `seme ${seme} ${mappa}: cassa ${c.i} nel canale, lontana da boe e onde`));
  P.spinte.forEach(sp => ok(Math.abs(sp.x - P.cx(sp.z)) <= P.mezza - 3 && !P.boe.some(o => Math.abs(o.z - sp.z) < 8) && !P.onde.some(o => Math.abs(o.z - sp.z) < o.w * 2), `seme ${seme} ${mappa}: freccia ${sp.i} nel canale, lontana da boe e onde`));
  P.monete.forEach(m => ok(!P.casse.some(c => Math.hypot(c.x - m.x, c.z - m.z) < K.R_CASSA + 1.4), `seme ${seme}: moneta ${m.i} non dentro una cassa`));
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
  ok(Math.abs(P.cx(0)) < 1e-9 && Math.abs(P.cx(20)) < 1.5, `seme ${seme}: partenza dritta`);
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

// 7) le barche del computer arrivano sempre, in un tempo giusto, su tutte le mappe (con casse e trappole);
//    con le trappole vince anche chi e' meno bravo, ma in media il piu' bravo arriva prima del meno bravo
{
  const posti = { 0.95: 0, 0.55: 0 }, conta = { mine: 0, alghe: 0, lascia: 0, spinta: 0, cassa: 0 };
  for (const mappa of MAPPE) for (let seme = 1; seme <= 8; seme++) {
    const P = R.percorso(seme * 31, mappa), bs = [0.95, 0.75, 0.55].map((br, i) => Object.assign(R.nuovaBarca(P, i, 'b' + i), { br }));
    for (let i = 0; i < 60 * 150 && bs.some(b => b.arrivo == null); i++) { bs.forEach(b => R.passo(b, R.pilota(b, P, b.br, bs), DT, P).forEach(e => { if (e.tipo in conta) conta[e.tipo]++; if (e.tipo === 'mina') conta.mine++; })); R.urti(bs); }
    bs.forEach(b => ok(b.arrivo != null && b.arrivo > 40 && b.arrivo < 120, `${mappa} seme ${seme}: ${b.nome} arriva in ${b.arrivo && b.arrivo.toFixed(1)} s`));
    R.classifica(bs).forEach((b, k) => { if (b.br in posti) posti[b.br] += k + 1; });
  }
  ok(posti[0.95] < posti[0.55], `in media il piu' bravo arriva prima del meno bravo (${posti[0.95]} contro ${posti[0.55]})`);
  ok(conta.spinta > 50 && conta.cassa > 50 && conta.lascia > 20 && conta.mine + conta.alghe > 5, 'le barche del computer prendono frecce e casse e lasciano trappole che colpiscono: ' + JSON.stringify(conta));
}

// 8) due barche che si toccano si separano e chi e' dietro rallenta
{
  const P = R.percorso(2), a = R.nuovaBarca(P, 1, 'a'), b = R.nuovaBarca(P, 2, 'b');
  a.x = 0; a.z = 100; a.v = 20; b.x = 0.5; b.z = 101; b.v = 20; a.t = b.t = 5;
  const ev = R.urti([a, b]);
  ok(ev.length === 1 && Math.abs(b.x - a.x) >= 2.0 && a.v < 20 && b.v === 20, 'urto: si allontanano, rallenta chi sta dietro');
}

// 11) freccia turbo: ci passi sopra e parti col turbo, una volta sola; in volo no
{
  const P = R.percorso(8); P.boe = []; P.monete = []; P.onde = []; P.casse = []; P.spinte = [{ x: P.cx(200), z: 200, i: 0 }];
  const b = R.nuovaBarca(P, 1.5); b.x = P.cx(200); b.z = 190; b.v = 15;
  let ev = []; for (let i = 0; i < 60 && !ev.some(e => e.tipo === 'spinta'); i++) ev = R.passo(b, { sterzo: 0 }, DT, P);
  ok(ev.some(e => e.tipo === 'spinta') && b.turbo > 1 && b.v >= K.VMAX, 'la freccia da\' subito il turbo');
  let ancora = 0; b.z = 195; for (let i = 0; i < 60; i++) ancora += R.passo(b, { sterzo: 0 }, DT, P).filter(e => e.tipo === 'spinta').length;
  ok(ancora === 0, 'la stessa freccia non vale due volte');
  const c = R.nuovaBarca(P, 1.5); c.x = P.cx(200); c.z = 199; c.volo = true; c.y = 3; c.vy = 2; c.v = 20;
  ok(!R.passo(c, { sterzo: 0 }, DT, P).some(e => e.tipo === 'spinta'), 'in volo sopra la freccia non si prende');
}

// 12) casse: danno un oggetto (turbo, mina o alghe), poi ricompaiono; con un oggetto in mano danno una moneta
{
  const usciti = {};
  for (let seme = 1; seme <= 40; seme++) {
    const P = R.percorso(seme * 7919); P.boe = []; P.monete = []; P.onde = []; P.spinte = []; P.casse = [{ x: P.cx(150), z: 150, i: 0, via: null }];
    const b = R.nuovaBarca(P, 1.5); b.x = P.cx(150); b.z = 140; b.v = 20;
    let ev = []; for (let i = 0; i < 60 && !ev.some(e => e.tipo === 'cassa'); i++) ev = R.passo(b, { sterzo: 0 }, DT, P);
    const e = ev.find(q => q.tipo === 'cassa'); ok(!!e, `seme ${seme}: la cassa si prende`);
    usciti[e.oggetto] = (usciti[e.oggetto] || 0) + 1;
    ok(e.oggetto === 'turbo' ? b.cariche === 1 && !b.oggetto : b.oggetto === e.oggetto, `seme ${seme}: l'oggetto ${e.oggetto} finisce alla barca`);
    ok(P.casse[0].via != null, `seme ${seme}: la cassa presa sparisce`);
    // un'altra barca subito dopo non la trova; dopo qualche secondo si'
    const c = R.nuovaBarca(P, 1.5); c.x = b.x; c.z = 148; c.v = 20; c.t = b.t + 0.5;
    ok(!R.passo(c, { sterzo: 0 }, DT, P).some(q => q.tipo === 'cassa'), `seme ${seme}: cassa appena presa, non c'e'`);
    const d = R.nuovaBarca(P, 1.5); d.x = b.x; d.z = 148; d.v = 20; d.t = b.t + K.CASSA_TORNA + 0.1; d.oggetto = 'mina';
    const ed = R.passo(d, { sterzo: 0 }, DT, P).find(q => q.tipo === 'cassa');
    ok(ed && (ed.oggetto === 'moneta' ? d.monete === 1 : ed.oggetto === 'turbo') && d.oggetto === 'mina', `seme ${seme}: la cassa ricompare; con la mina in mano da' una moneta o un turbo`);
  }
  ok(usciti.turbo > 5 && usciti.mina > 5 && usciti.alghe > 3, 'dalle casse escono turbo, mine e alghe: ' + JSON.stringify(usciti));
}

// 13) le trappole: la mina fa saltare e frena, le alghe rallentano; chi la lascia per un attimo non la prende
{
  const pulito = () => { const P = R.percorso(9); P.boe = []; P.monete = []; P.onde = []; P.spinte = []; P.casse = []; return P; };
  let P = pulito();
  const a = R.nuovaBarca(P, 1.5, 'a'); a.x = P.cx(100); a.z = 100; a.v = K.VMAX; a.oggetto = 'mina'; a.t = 10;
  const ev = R.passo(a, { sterzo: 0, lascia: true }, DT, P);
  ok(ev.some(e => e.tipo === 'lascia') && a.oggetto === null && P.trappole.length === 1 && P.trappole[0].z < a.z - 2, 'la mina si lascia dietro la poppa');
  ok(!R.passo(a, { sterzo: 0, lascia: true }, DT, P).some(e => e.tipo === 'lascia'), 'senza oggetto non si lascia niente');
  const mia = R.nuovaBarca(P, 1.5, 'a2'); Object.assign(mia, { x: P.trappole[0].x, z: P.trappole[0].z - 1, v: 10, t: 10.1 }); P.trappole[0].da = mia;
  ok(!R.passo(mia, { sterzo: 0 }, DT, P).some(e => e.tipo === 'mina'), 'chi l\'ha appena lasciata ci passa sopra senza saltare');
  P.trappole[0].da = a;
  const b = R.nuovaBarca(P, 1.5, 'b'); Object.assign(b, { x: P.trappole[0].x, z: P.trappole[0].z - 3, v: K.VMAX, turbo: 1, t: 10.2 });
  let eb = []; for (let i = 0; i < 30 && !eb.some(e => e.tipo === 'mina'); i++) eb = R.passo(b, { sterzo: 0 }, DT, P);
  ok(eb.some(e => e.tipo === 'mina' && e.da === a) && b.volo && b.v < K.VMAX * 0.4 && b.turbo === 0, 'la mina fa saltare per aria chi la prende, lo frena e gli toglie il turbo');
  ok(!P.trappole[0].vivo, 'la mina esplode una volta sola');
  // alghe
  P = pulito();
  const c = R.nuovaBarca(P, 1.5, 'c'); Object.assign(c, { x: P.cx(197), z: 200, v: K.VMAX, oggetto: 'alghe', t: 5 }); R.passo(c, { lascia: true }, DT, P);
  const d = R.nuovaBarca(P, 1.5, 'd'); Object.assign(d, { x: P.trappole[0].x, z: P.trappole[0].z - 4, v: K.VMAX, t: 6 });
  let alg = 0; for (let i = 0; i < 40; i++) alg += R.passo(d, { sterzo: 0 }, DT, P).filter(e => e.tipo === 'alghe').length;
  ok(alg === 1 && d.v < K.VMAX * 0.8, 'nelle alghe la barca rallenta (' + d.v.toFixed(1) + ' m/s)');
  ok(P.trappole[0].vivo, 'le alghe restano per chi arriva dopo');
  const e2 = R.nuovaBarca(P, 1.5, 'e'); Object.assign(e2, { x: P.trappole[0].x, z: P.trappole[0].z - 4, v: K.VMAX, t: 5 + K.ALGHE_DURA + 1 });
  for (let i = 0; i < 40; i++) R.passo(e2, { sterzo: 0 }, DT, P);
  ok(!P.trappole[0].vivo && e2.v > K.VMAX * 0.95, 'dopo un po\' le alghe spariscono');
  // in volo si passa sopra la mina
  P = pulito(); P.trappole.push({ tipo: 'mina', x: P.cx(300), z: 300, da: null, t0: 0, vivo: true, i: 0 });
  const f = R.nuovaBarca(P, 1.5); Object.assign(f, { x: P.cx(300), z: 299, v: 20, volo: true, y: 3, vy: 3, t: 20 });
  ok(!R.passo(f, { sterzo: 0 }, DT, P).some(e => e.tipo === 'mina') && P.trappole[0].vivo, 'saltando si passa sopra la mina');
}

// 14) il computer lascia la trappola quando qualcuno gli sta dietro, e schiva le trappole davanti
{
  const P = R.percorso(12); P.boe = []; P.casse = []; P.spinte = [];
  const a = R.nuovaBarca(P, 1.5, 'a'), b = R.nuovaBarca(P, 1.5, 'b');
  Object.assign(a, { x: P.cx(300), z: 300, v: 20, oggetto: 'mina' }); Object.assign(b, { x: P.cx(290), z: 290, v: 20 });
  ok(R.pilota(a, P, 0.8, [a, b]).lascia === true, 'con una barca dietro vicina, lascia la mina');
  const solo = R.nuovaBarca(P, 1.5, 'c'); Object.assign(solo, { x: P.cx(300), z: 300, v: 20, oggetto: 'mina' });
  ok(R.pilota(solo, P, 0.8, [solo]).lascia === false, 'senza nessuno dietro, la tiene');
  P.trappole.push({ tipo: 'mina', x: P.cx(330), z: 330, da: a, t0: 0, vivo: true, i: 0 });
  const g = R.nuovaBarca(P, 1.5, 'g'); Object.assign(g, { x: P.cx(310), z: 310, v: K.VMAX, t: 30 });
  let botti = 0; for (let i = 0; i < 120; i++) botti += R.passo(g, R.pilota(g, P, 0.95, [g]), DT, P).filter(e => e.tipo === 'mina').length;
  ok(botti === 0, 'il computer bravo schiva la mina che ha davanti');
}

// 15) il motore della barca ha un suono suo, basso e morbido (quello del kart era fastidioso)
{
  const su = leggi('src/borgo/suoni.js'), g = leggi('src/minigiochi/barca/gioco.js');
  ok(/A\.motoreBarca = /.test(su) && /B\.Audio\.motoreBarca\(/.test(g) && !/B\.Audio\.motore\(/.test(g), 'la corsa usa il motore della barca, non quello del kart');
  const corpo = su.slice(su.indexOf('A.motoreBarca = '), su.indexOf('/* ---------- effetti del paintball'));
  const vol = [...corpo.matchAll(/bar\.g\.gain\.setTargetAtTime\(([^,]+),/g)].map(m => m[1]);
  ok(vol.length === 1 && /0\.035 \+ v \* 0\.04 \+ \(turbo \? 0\.015 : 0\)/.test(vol[0]), 'volume del motore della barca basso (al massimo 0.09, il kart arriva a 0.14)');
  ok(!/sawtooth|square/.test(corpo), 'niente onde ruvide (dente di sega, quadra): solo suoni morbidi');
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

// 11) il paesaggio: e' nella pagina (dopo le regole, prima del gioco), ogni mappa ha il suo tema, niente ombre e tutto a mucchi
{
  const pag = leggi('src/pagina.html'), pa = leggi('src/minigiochi/barca/paesaggio.js'), ip = pag.indexOf('src/minigiochi/barca/paesaggio.js');
  ok(ip > pag.indexOf('src/minigiochi/barca/regole.js') && ip < pag.indexOf('src/minigiochi/barca/gioco.js'), 'paesaggio.js e\' nella pagina, tra regole.js e gioco.js');
  const temi = pa.slice(pa.indexOf('const TEMI = {'), pa.indexOf('COSTRUISCI'));
  MAPPE.forEach(m => ok(new RegExp('\\n    ' + R.MAPPE[m].tema + ': \\{').test(temi), `la mappa ${m} ha il suo tema "${R.MAPPE[m].tema}" nel paesaggio`));
  ok(/B\.BarcaPaesaggio = API/.test(pa) && /B\.BarcaPaesaggio\.costruisci\(gPerc, P, \{ Z0, Z1, seme, anim, cam \}\)/.test(leggi('src/minigiochi/barca/gioco.js')), 'il gioco chiama il paesaggio e gli passa la camera');
  ok(/InstancedMesh/.test(pa) && !/castShadow|receiveShadow|MeshStandardMaterial|MeshPhysicalMaterial/.test(pa), 'piante a mucchi (InstancedMesh), niente ombre ne\' materiali pesanti');
}

console.log(`ok  corsa in barca: ${n} controlli`);
