/* =====================================================================
   THE BORG 3D - CORSA IN BARCA: le regole (niente grafica, si provano in Node)
   Un canale del lago lungo 900 m che serpeggia tra le rive. Si corre contro
   3 barche del borgo: l'acceleratore e' automatico, si sterza a destra e a
   sinistra. Le boe rallentano di colpo, le monete d'oro riempiono il turbo
   (ogni 5 monete un turbo, al massimo 3), le onde lunghe fanno saltare la
   barca se ci arrivi veloce: le monete sopra le onde si prendono solo in volo.
   Stesso seme = stesso percorso (cosi' le prove sono ripetibili).
   B.BarcaRegole = { K, percorso(seme), altezza(P, z), centro(P, z), nuovaBarca(P, corsia), passo(b, comando, dt, P), pilota(b, P), urti(barche), classifica(barche) }
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {};

  const K = {
    L: 1300,           // lunghezza del percorso (m)
    MEZZA: 15,         // mezza larghezza del canale (m)
    VMAX: 25,          // velocita' massima normale (m/s)
    VTURBO: 35,        // velocita' col turbo
    TURBO_S: 2.4,      // durata di un turbo (s)
    MONETE_TURBO: 5,   // monete per un turbo
    TURBO_MAX: 3,
    ACC: 0.55,         // quanto in fretta arriva alla velocita' massima
    GIRO: 0.6,         // angolo massimo della prua (rad)
    R_BARCA: 0.95,     // ingombro della barca
    R_BOA: 0.7,
    G: 24,             // gravita' (un po' da cartone: salti corti e belli)
    SOTTO_BOA: 0.38,   // velocita' che resta dopo aver preso una boa
    SOTTO_RIVA: 0.7
  };

  // numeri a caso ripetibili
  function caso(seme) { let s = (seme >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------- il percorso ---------- */
  function percorso(seme) {
    const r = caso(seme), L = K.L, M = K.MEZZA;
    const a1 = 7 + r() * 4, f1 = 1 / (55 + r() * 25), p1 = r() * 6.28, a2 = 3 + r() * 3, f2 = 1 / (22 + r() * 10), p2 = r() * 6.28;
    // all'inizio e alla fine il canale e' dritto (partenza e arrivo larghi e chiari)
    const morbido = z => { const u = Math.min(1, Math.max(0, z / 80), Math.max(0, (L + 40 - z) / 80)); return u * u * (3 - 2 * u); };
    const P = { seme, L, mezza: M, curva: [a1, f1, p1, a2, f2, p2], boe: [], monete: [], onde: [] };
    P.cx = z => morbido(z) * (a1 * (Math.sin(z * f1 + p1) - Math.sin(p1)) + a2 * (Math.sin(z * f2 + p2) - Math.sin(p2)));
    // onde lunghe: una ogni 80-120 m
    for (let z = 130 + r() * 30; z < L - 70; z += 80 + r() * 40) P.onde.push({ z: Math.round(z), a: +(1.15 + r() * 0.45).toFixed(2), w: +(3.2 + r() * 0.9).toFixed(2) });
    const vicinoOnda = z => P.onde.some(o => Math.abs(o.z - z) < o.w * 3 + 4);
    // file di boe: lasciano sempre almeno un varco largo; le monete passano nel varco
    for (let z = 70; z < L - 40; z += 20 + r() * 14) {
      if (vicinoOnda(z)) continue;
      const zf = +(z + (r() - 0.5) * 2).toFixed(2), c = P.cx(zf), largo = 5.5 + r() * 2.5;
      const varco = c + (r() * 2 - 1) * (M - largo / 2 - 1.5);         // centro del varco
      const n = 1 + Math.floor(r() * 3);
      const posti = [];
      for (let k = 0; k < 9 && posti.length < n; k++) {
        const x = c + (r() * 2 - 1) * (M - 1.2);
        if (Math.abs(x - varco) < largo / 2 + K.R_BOA) continue;
        if (posti.some(p => Math.abs(p - x) < 2.6)) continue;
        posti.push(x);
      }
      posti.forEach(x => P.boe.push({ x: +x.toFixed(2), z: zf }));
      if (r() < 0.6) for (let k = 0; k < 4; k++) P.monete.push({ x: +varco.toFixed(2), y: 0.7, z: +(z - 6 + k * 3).toFixed(2), onda: false });
    }
    // monete sopra le onde: messe lungo il volo di una barca che arriva veloce (si prendono solo saltando)
    P.onde.forEach((o, i) => {
      const x = P.cx(o.z) + (i % 3 - 1) * 4;
      // solo dove la barca in volo e' ben sopra l'acqua: chi passa sull'onda senza saltare non ci arriva
      const sup = z => o.a * Math.exp(-Math.pow((z - o.z) / o.w, 2)), alti = () => traiettoria(o).filter(p => p[1] - Math.max(sup(p[0] - 1.8), sup(p[0]), sup(p[0] + 1.8)) > 1.15);
      let alto = alti();
      while (alto.length < 3 && o.w > 2.9) { o.w = +(o.w - 0.25).toFixed(2); alto = alti(); }   // onda troppo dolce: la faccio piu' ripida
      if (alto.length < 3) return;
      [0, Math.floor(alto.length / 2), alto.length - 1].forEach(k => P.monete.push({ x: +x.toFixed(2), y: +(alto[k][1] + 0.55).toFixed(2), z: +alto[k][0].toFixed(2), onda: true }));
    });
    // nessuna moneta dentro una boa
    P.monete = P.monete.filter(m => !P.boe.some(b => Math.hypot(b.x - m.x, b.z - m.z) < K.R_BOA + 1.2));
    P.monete.forEach((m, i) => { m.i = i; });
    P.boe.forEach((b, i) => { b.i = i; });
    return P;
  }
  // il volo di una barca dritta a velocita' quasi piena sopra una sola onda: [[z, y], ...] mentre e' in aria
  function traiettoria(o) {
    const Q = { onde: [o], boe: [], monete: [], cx: () => 0, mezza: 1e3, L: 1e9 }, b = nuovaBarca(Q, 1.5);
    b.z = o.z - 30; b.v = K.VMAX * 0.92; const pts = [];
    for (let i = 0; i < 300 && b.z < o.z + 30; i++) { b.v = K.VMAX * 0.92; passo(b, {}, 1 / 60, Q); if (b.volo) pts.push([b.z, b.y]); }
    return pts.length ? pts : [[o.z, o.a]];
  }
  const centro = (P, z) => P.cx(z);
  // altezza dell'acqua (le onde lunghe) a una certa distanza
  function altezza(P, z) { let h = 0; for (const o of P.onde) { const d = (z - o.z) / o.w; if (d > -4 && d < 4) h += o.a * Math.exp(-d * d); } return h; }

  /* ---------- una barca ---------- */
  function nuovaBarca(P, corsia, nome) {
    const x = P.cx(0) + (corsia - 1.5) * 3.4;
    return { nome: nome || '', x, z: -4, y: 0, vy: 0, h: 0, v: 0, sterzo: 0, volo: false, turbo: 0, cariche: 0, monete: 0, prese: {}, colpi: 0, tBoa: 0, tRiva: 0, arrivo: null, t: 0, ia: null };
  }

  // comando = { sterzo: -1..1 (negativo = sinistra), turbo: true/false }. Ritorna gli eventi del passo.
  function passo(b, cmd, dt, P) {
    const ev = [];
    b.t += dt;
    if (b.arrivo != null) { b.v *= Math.max(0, 1 - dt * 0.9); b.z += b.v * dt; b.y = altezza(P, b.z); return ev; }
    cmd = cmd || {};
    const s = Math.max(-1, Math.min(1, +cmd.sterzo || 0));
    if (cmd.turbo && b.cariche > 0 && b.turbo <= 0) { b.cariche--; b.turbo = K.TURBO_S; ev.push({ tipo: 'turbo' }); }
    if (b.turbo > 0) b.turbo -= dt;
    const vmax = b.turbo > 0 ? K.VTURBO : K.VMAX;
    if (!b.volo) {
      b.v += (vmax - b.v) * Math.min(1, K.ACC * dt * (b.v > vmax ? 3 : 1));
      b.v *= 1 - 0.12 * Math.abs(s) * dt;                                // girando si perde un po'
      b.sterzo += (s - b.sterzo) * Math.min(1, dt * 5);
    }
    b.h += (b.sterzo * K.GIRO - b.h) * Math.min(1, dt * 3.5);
    b.x += Math.sin(b.h) * b.v * dt;
    const z0 = b.z;
    b.z += Math.cos(b.h) * b.v * dt;
    // su e giu' sulle onde: se l'acqua scende piu' in fretta della gravita', la barca vola
    const hs = altezza(P, b.z), vs = (hs - altezza(P, z0)) / Math.max(dt, 1e-4);
    if (b.volo) {
      b.vy -= K.G * dt; b.y += b.vy * dt;
      if (b.y <= hs) { b.y = hs; b.volo = false; ev.push({ tipo: 'atterra', forza: Math.min(1, -b.vy / 12) }); b.vy = 0; }
    } else {
      if (b.vy - vs > K.G * dt * 1.05 && b.vy > 1.2) { b.volo = true; ev.push({ tipo: 'salto' }); b.y += b.vy * dt; }
      else { b.y = hs; b.vy = vs; }
    }
    // rive
    const c = P.cx(b.z), lim = P.mezza - K.R_BARCA;
    if (Math.abs(b.x - c) > lim) {
      b.x = c + Math.sign(b.x - c) * lim; b.h *= -0.3; b.sterzo *= 0.3;
      if (b.tRiva <= 0) { b.v *= K.SOTTO_RIVA; b.tRiva = 0.6; ev.push({ tipo: 'riva', x: b.x, z: b.z }); }
    }
    if (b.tRiva > 0) b.tRiva -= dt;
    if (b.tBoa > 0) b.tBoa -= dt;
    // boe (in volo ci passi sopra)
    if (!b.volo || b.y < 0.6) for (const o of P.boe) {
      const dz = o.z - b.z; if (dz > 3 || dz < -3) continue;
      const dx = b.x - o.x, d = Math.hypot(dx, dz);
      if (d < K.R_BOA + K.R_BARCA) {
        const sp = (dx >= 0 ? 1 : -1) * (K.R_BOA + K.R_BARCA - Math.abs(dx) + 0.05);
        b.x += sp; b.h = 0.3 * Math.sign(sp);
        if (b.tBoa <= 0) { b.v *= K.SOTTO_BOA; b.tBoa = 0.8; b.colpi++; b.turbo = 0; ev.push({ tipo: 'boa', i: o.i, x: o.x, z: o.z }); }
      }
    }
    // monete
    for (const m of P.monete) {
      if (b.prese[m.i]) continue;
      const dz = m.z - b.z; if (dz > 2.5 || dz < -2.5) continue;
      if (Math.hypot(m.x - b.x, dz) < 1.7 && Math.abs(b.y + 0.55 - m.y) < 0.95) {
        b.prese[m.i] = 1; b.monete++;
        if (b.monete % K.MONETE_TURBO === 0 && b.cariche < K.TURBO_MAX) { b.cariche++; ev.push({ tipo: 'carica' }); }
        ev.push({ tipo: 'moneta', i: m.i, x: m.x, y: m.y, z: m.z, onda: m.onda });
      }
    }
    if (b.z >= P.L) { b.arrivo = b.t; ev.push({ tipo: 'arrivo', t: b.t }); }
    return ev;
  }

  /* ---------- le barche guidate dal computer ---------- */
  // guarda avanti, sceglie dove passare tra le boe (e le monete se sono di strada), poi sterza dolce
  function pilota(b, P, bravura) {
    const ia = b.ia || (b.ia = { mira: b.x, tPensa: 0, sbaglio: 0 });
    bravura = bravura == null ? 0.8 : bravura;
    const avanti = 26 + b.v * 0.6;
    const vicine = P.boe.filter(o => o.z > b.z + 2 && o.z < b.z + avanti);
    let mira = P.cx(b.z + 18);
    if (vicine.length) {
      const zz = Math.min(...vicine.map(o => o.z)), fila = vicine.filter(o => o.z < zz + 4).map(o => o.x), c = P.cx(zz);
      // provo tante corsie e tengo la piu' lontana dalle boe (e vicina a dove sono adesso)
      let best = null, bs = -1e9;
      for (let k = -10; k <= 10; k++) {
        const x = c + k / 10 * (P.mezza - 1.5);
        const libero = Math.min(...fila.map(f => Math.abs(f - x)));
        const sc = Math.min(libero, 4.5) * 3 - Math.abs(x - b.x) * 0.25 - Math.abs(x - c) * 0.08;
        if (sc > bs) { bs = sc; best = x; }
      }
      mira = best;
    }
    if (ia.sbaglio > 0) { ia.sbaglio--; mira = ia.mira; }
    else if (Math.random() < (1 - bravura) * 0.02) { ia.sbaglio = 40; mira = b.x + (Math.random() - 0.5) * 6; }   // ogni tanto si distrae
    ia.mira = mira;
    const dx = mira - b.x, dz = Math.max(6, Math.min(avanti, 14));
    const voluto = Math.atan2(dx, dz);
    const sterzo = Math.max(-1, Math.min(1, (voluto - b.h * 0.6) / K.GIRO * 1.6));
    return { sterzo, turbo: b.cariche > 0 && !vicine.some(o => o.z < b.z + 40) && b.turbo <= 0 };
  }

  // barche che si toccano: si spingono di lato, chi sta dietro perde un po' di velocita'
  function urti(barche) {
    const ev = [];
    for (let i = 0; i < barche.length; i++) for (let j = i + 1; j < barche.length; j++) {
      const a = barche[i], b = barche[j];
      if (a.arrivo != null || b.arrivo != null || a.volo || b.volo) continue;
      const dz = b.z - a.z, dx = b.x - a.x;
      if (Math.abs(dz) > 3.8 || Math.abs(dx) > 2.0) continue;
      const sp = (2.0 - Math.abs(dx)) / 2 + 0.02, s = dx >= 0 ? 1 : -1;
      a.x -= s * sp; b.x += s * sp;
      const dietro = dz >= 0 ? a : b;
      if (!dietro.tUrto || dietro.t - dietro.tUrto > 0.7) { dietro.tUrto = dietro.t; dietro.v *= 0.85; ev.push({ tipo: 'urto', a, b }); }
    }
    return ev;
  }

  // chi e' davanti: prima chi e' arrivato (per tempo), poi chi e' piu' avanti
  const classifica = barche => barche.slice().sort((a, b) => (a.arrivo != null && b.arrivo != null ? a.arrivo - b.arrivo : a.arrivo != null ? -1 : b.arrivo != null ? 1 : b.z - a.z));

  B.BarcaRegole = { K, percorso, altezza, centro, nuovaBarca, passo, pilota, urti, classifica, caso };
})();
