/* =====================================================================
   THE BORG - ZONA NOVA: la grafica della Colonia Nova (dicembre 2026).
   Come scenario-piani.js: ogni pezzo delle regole (nova.js) diventa forme nel
   cantiere del Fronte (una maglia per materiale), dentro il suo ingombro.
   Stile: pianeta di frontiera al tramonto, cielo viola e arancio, metallo
   bianco e grafite, strisce di luce azzurra; pedane e teleferiche disegnate qui.
   Luci vere niente: tutto quello che brilla e' il materiale "luce".
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B && B.T, SC = B && B.FronteScenario, PI = Math.PI;
  if (!SC || !SC.CONTORNI) return;
  const RIC = SC.RICETTE, h = SC.h, mtx = SC.mtx, G = () => SC.geo();
  const per = (c, m) => [c[0] * m, c[1] * m, c[2] * m], pick = (l, i, k) => l[Math.floor(h(i, k || 0) * l.length)];
  const BIANCO = [0.9, 0.92, 0.95], GRAFITE = [0.2, 0.21, 0.24], SCURO = [0.12, 0.12, 0.15], ARANCIO = [1, 0.55, 0.18];
  const AZZURRO = [0.3, 0.92, 1.0], MAGENTA = [1.0, 0.3, 0.85], ORO = [1.0, 0.75, 0.25], VERDE = [0.4, 1.0, 0.5];
  const ACCENTI = [AZZURRO, MAGENTA, ORO, AZZURRO, VERDE];

  /* ---------- luce e aria: tramonto su un pianeta lontano ---------- */
  SC.ARIA.nova = { sole: [0.55, 0.3, -0.62], cSole: [1.0, 0.76, 0.6], kSole: 0.95, cCielo: [0.56, 0.54, 0.76], cSuolo: [0.42, 0.3, 0.34], kEmi: 0.72, nebbia: [0.6, 0.42, 0.56], vicino: 40, lontano: 320,
    zenit: [0.12, 0.07, 0.28], nuvole: 0.35, base: ['ghiaia', 'roccia', 'cemento'], passo: [3.4, 5, 3] };

  /* ---------- attrezzi ---------- */
  const FACCE = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const faccia = (s, k) => { const nx = FACCE[k][0], nz = FACCE[k][1]; return { cx: s.x + nx * s.w / 2, cz: s.z + nz * s.d / 2, nx, nz, L: nx ? s.d : s.w }; };
  function pannello(C, m, f, u, y0, w, hh, col, sp, colAlto, uv) {
    const o = sp === undefined ? 0.03 : sp, rx = f.nz, rz = -f.nx, ox = f.cx + f.nx * o, oz = f.cz + f.nz * o;
    C.quad(m, [ox + rx * (u - w / 2), y0, oz + rz * (u - w / 2)], [ox + rx * (u + w / 2), y0, oz + rz * (u + w / 2)], [ox + rx * (u + w / 2), y0 + hh, oz + rz * (u + w / 2)], [ox + rx * (u - w / 2), y0 + hh, oz + rz * (u - w / 2)], uv || [0, 0, 1, 1], col, colAlto);
  }
  function piatto(C, m, x0, x1, z0, z1, y, col, giu) {
    const u = [x0 / 2, z0 / 2, x1 / 2, z1 / 2];
    if (giu) C.quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], u, col);
    else C.quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], u, col);
  }
  function asta(C, m, a, b, r, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); if (l < 1e-3) return;
    const v = new T.Vector3(dx / l, dy / l, dz / l), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v);
    C.forma(m, G().cil8, new T.Matrix4().compose(new T.Vector3(a[0], a[1], a[2]), q, new T.Vector3(r * 2, l, r * 2)), col, { su: 1, sv: 1 });
  }
  const cil = (C, m, x, y, z, r, hh, col, o) => C.forma(m, G().cil, mtx(x, y, z, r * 2, hh, r * 2, 0), col, o || { su: 2 });
  // anello luminoso intorno a un cilindro (una fascia sottile poco piu' larga)
  const fascia = (C, x, y, z, r, hh, col) => cil(C, 'luce', x, y, z, r + 0.03, hh, col, { su: 1 });
  // strisce di luce sulle quattro facce di una scatola, a una certa altezza
  const strisce = (C, s, y, col, alta) => { for (let k = 0; k < 4; k++) { const f = faccia(s, k); pannello(C, 'luce', f, 0, y, f.L - 0.3, alta || 0.08, col, 0.02); } };
  const accento = s => pick(ACCENTI, s.i, 3);

  /* ---------- reattore: cilindro bianco, fasce di luce, alette, piano in cima ---------- */
  RIC.reattore = (C, s) => {
    const x = s.x, z = s.z, r = s.r, col = accento(s);
    cil(C, 'cemento', x, 0, z, r, 0.9, [0.7, 0.68, 0.72], { su: 6, ao: 0.3 });
    cil(C, 'n_pannelli', x, 0.9, z, r - 0.7, s.h - 1.4, BIANCO, { su: 6, sv: 2, ao: 0.25 });
    [2.4, 4.6, 6.6].forEach(y => fascia(C, x, y, z, r - 0.7, 0.22, col));
    for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; C.box('n_metallo', x + Math.cos(a) * (r - 0.45), 0.9, z + Math.sin(a) * (r - 0.45), 0.5, s.h - 1.9, 0.18, { c: GRAFITE, ry: -a + PI / 2, ao: 0.2, t: 1 }); }
    cil(C, 'n_metallo', x, s.h - 0.5, z, r, 0.5, GRAFITE, { su: 6 });
    cil(C, 'luce', x, s.h - 0.02, z, r * 0.45, 0.04, per(col, 0.9), { su: 1 });
    for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; asta(C, 'n_metallo', [x + Math.cos(a) * (r - 0.1), s.h, z + Math.sin(a) * (r - 0.1)], [x + Math.cos(a) * (r - 0.1), s.h + 1.0, z + Math.sin(a) * (r - 0.1)], 0.03, ACCIAIO); }
    for (let k = 0; k < 24; k++) { const a0 = k / 24 * PI * 2, a1 = (k + 1) / 24 * PI * 2; asta(C, 'n_metallo', [x + Math.cos(a0) * (r - 0.1), s.h + 1.0, z + Math.sin(a0) * (r - 0.1)], [x + Math.cos(a1) * (r - 0.1), s.h + 1.0, z + Math.sin(a1) * (r - 0.1)], 0.035, ACCIAIO); }
  };
  const ACCIAIO = [0.62, 0.64, 0.68];

  /* ---------- hangar: lamiera bianca, portellone a strisce, luci in alto ---------- */
  RIC.hangar = (C, s) => {
    C.box('n_pannelli', s.x, 0, s.z, s.w, s.h, s.d, { c: [0.9, 0.91, 0.94], t: 4, ao: 0.3, mCima: 'n_metallo', cima: [0.36, 0.37, 0.4] });
    C.box('n_metallo', s.x, 0, s.z, s.w + 0.1, 0.6, s.d + 0.1, { c: GRAFITE, ao: 0.2, no: 'T' });
    C.box('n_metallo', s.x, s.h - 0.35, s.z, s.w + 0.16, 0.35, s.d + 0.16, { c: GRAFITE, ao: 0, sotto: true, no: 'T' });
    strisce(C, s, s.h - 0.6, AZZURRO, 0.1);
    const lungo = s.w >= s.d, k = lungo ? 0 : 2, f = faccia(s, k + (h(s.i, 4) < 0.5 ? 0 : 1)), W = f.L * 0.62;
    pannello(C, 'n_metallo', f, 0, 0.6, W, s.h - 1.8, [0.28, 0.29, 0.32], 0.04);
    for (let q = 0; q < 8; q++) pannello(C, 'luce', f, -W / 2 + (q + 0.5) * W / 8, 0.62, W / 16, 0.18, q % 2 ? [0.1, 0.1, 0.1] : ORO, 0.05);
    for (let y = 1.2; y < s.h - 1.4; y += 0.55) pannello(C, 'n_metallo', f, 0, y, W, 0.04, SCURO, 0.05);
    pannello(C, 'luce', f, 0, s.h - 1.45, W * 0.5, 0.35, per(AZZURRO, 0.8), 0.05);
    // tetto: lucernari e prese d'aria
    for (let q = 0; q < 3; q++) C.box('n_metallo', s.x + (lungo ? (q - 1) * s.w / 3.4 : 0), s.h, s.z + (lungo ? 0 : (q - 1) * s.d / 3.4), lungo ? 1.4 : 2.2, 0.35, lungo ? 2.2 : 1.4, { c: [0.5, 0.52, 0.56], ao: 0 });
  };

  /* ---------- torre di controllo: fusto bianco, cabina a vetri accesa, antenna ---------- */
  RIC.torre_controllo = (C, s) => {
    const hc = s.h - 3;
    C.box('n_pannelli', s.x, 0, s.z, s.w - 0.6, hc, s.d - 0.6, { c: [0.92, 0.92, 0.95], t: 3.2, ao: 0.3 });
    for (let y = 2; y < hc - 1; y += 2.6) strisce(C, { x: s.x, z: s.z, w: s.w - 0.6, d: s.d - 0.6, i: s.i }, y, per(AZZURRO, 0.6), 0.06);
    C.box('n_metallo', s.x, hc, s.z, s.w, 0.4, s.d, { c: GRAFITE, ao: 0, sotto: true });
    C.box('n_metallo', s.x, hc + 0.4, s.z, s.w - 0.1, 2.1, s.d - 0.1, { c: [0.25, 0.4, 0.46], ao: 0, no: 'T' });
    strisce(C, s, hc + 0.55, per([0.6, 0.95, 1], 0.7), 1.7);
    C.box('n_metallo', s.x, s.h - 0.5, s.z, s.w, 0.5, s.d, { c: GRAFITE, ao: 0, mCima: 'n_metallo', cima: [0.4, 0.42, 0.46] });
    asta(C, 'n_metallo', [s.x + s.w / 2 - 0.3, s.h, s.z - s.d / 2 + 0.3], [s.x + s.w / 2 - 0.3, s.h + 3.2, s.z - s.d / 2 + 0.3], 0.05, ACCIAIO);
    cil(C, 'luce', s.x + s.w / 2 - 0.3, s.h + 3.2, s.z - s.d / 2 + 0.3, 0.12, 0.2, [1, 0.25, 0.25], { su: 1 });
  };

  /* ---------- torre radar: fusto a sezioni che si stringe, anelli di luce, parabola in cima ---------- */
  RIC.torre_radar = (C, s) => {
    const n = 4, hs = (s.h - 1) / n;
    for (let k = 0; k < n; k++) { const w = s.w - 0.2 - k * 0.35, d = s.d - 0.2 - k * 0.35; C.box(k % 2 ? 'n_metallo' : 'n_pannelli', s.x, k * hs, s.z, w, hs, d, { c: k % 2 ? [0.78, 0.8, 0.84] : [0.88, 0.88, 0.92], t: 2, ao: 0.25 }); strisce(C, { x: s.x, z: s.z, w, d, i: s.i }, k * hs + hs - 0.3, k % 2 ? MAGENTA : AZZURRO, 0.1); }
    C.box('n_metallo', s.x, s.h - 1, s.z, s.w, 1, s.d, { c: GRAFITE, ao: 0, mCima: 'n_metallo', cima: [0.38, 0.4, 0.44] });
    // parabola sopra (solo grafica, sta in un angolo per lasciare posto a chi arriva con la teleferica)
    const px = s.x - s.w / 2 + 0.7, pz = s.z - s.d / 2 + 0.7;
    asta(C, 'n_metallo', [px, s.h, pz], [px, s.h + 2.2, pz], 0.08, ACCIAIO);
    C.forma('n_metallo', G().sfera, mtx(px, s.h + 1.6, pz, 2.4, 0.5, 2.4, 0.6, 0.9), [0.86, 0.88, 0.92], { su: 1 });
    cil(C, 'luce', px, s.h + 2.2, pz, 0.1, 0.16, [1, 0.3, 0.3], { su: 1 });
  };

  /* ---------- cupola idroponica: base di metallo, guscio chiaro, nervature di luce ---------- */
  RIC.cupola = (C, s) => {
    const x = s.x, z = s.z, r = s.r, hh = s.h, col = accento(s);
    cil(C, 'n_metallo', x, 0, z, r, 0.7, GRAFITE, { su: 6, ao: 0.3 });
    C.forma('liscio', G().sfera, mtx(x, 0.7 - hh, z, r * 1.96, (hh - 0.7) * 2 + 0.02, r * 1.96, h(s.i, 2) * 3), [0.68, 0.76, 0.74], { su: 3, sv: 2, ao: 0.15 });
    const nm = 8;
    for (let k = 0; k < nm; k++) {
      const a = k / nm * PI * 2 + h(s.i, 3); let p0 = null;
      for (let j = 0; j <= 6; j++) { const e = j / 6 * PI / 2, q = [x + Math.cos(a) * Math.cos(e) * r * 0.985, 0.7 + Math.sin(e) * (hh - 0.7), z + Math.sin(a) * Math.cos(e) * r * 0.985]; if (p0) asta(C, 'luce', p0, q, 0.035, per(col, 0.75)); p0 = q; }
    }
    // porta e finestre accese sul fianco
    const a = h(s.i, 5) * PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    C.box('n_metallo', x + dx * (r - 0.1), 0, z + dz * (r - 0.1), 1.6, 2.3, 0.6, { c: [0.3, 0.31, 0.34], ry: -a + PI / 2, ao: 0.2 });
    C.box('luce', x + dx * (r + 0.12), 0.1, z + dz * (r + 0.12), 1.1, 1.9, 0.05, { c: [0.75, 1, 0.8], ry: -a + PI / 2, ao: 0 });
  };


  /* ---------- grattacielo del Quartiere Neon: base vetrata accesa, fusto chiaro a fasce di vetro scuro, finestre accese a caso, spigoli di luce, insegna ---------- */
  RIC.grattacielo = (C, s) => {
    const col = [AZZURRO, MAGENTA, ORO, VERDE, [0.6, 0.45, 1], AZZURRO, MAGENTA, [1, 0.35, 0.4], ORO][(s.insegna || 0) % 9], base = 3.2;
    C.box('n_metallo', s.x, 0, s.z, s.w - 0.3, base, s.d - 0.3, { c: [0.1, 0.11, 0.14], ao: 0.2, no: 'T' });
    C.box('n_pannelli', s.x, base, s.z, s.w, s.h - base, s.d, { c: [0.86, 0.88, 0.92], t: 3.4, ao: 0.3, mCima: 'n_metallo', cima: [0.3, 0.31, 0.35] });
    C.box('n_metallo', s.x, base - 0.25, s.z, s.w + 0.3, 0.25, s.d + 0.3, { c: GRAFITE, ao: 0, sotto: true });
    const piani = Math.max(1, Math.floor((s.h - base - 0.6) / 2.8));
    for (let k = 0; k < 4; k++) {
      const f = faccia(s, k);
      // vetrine al piano terra (negozi accesi, disegnati nella texture) e la fascia di luce sopra
      const u0 = Math.floor(h(s.i, k + 50) * 4) / 4;
      pannello(C, 'n_vetrine', f, 0, 0.35, f.L - 1.0, 2.2, [1, 1, 1], -0.12, null, [u0, 0, u0 + (f.L - 1.0) / 16, 1]);
      pannello(C, 'luce', f, 0, 2.75, f.L - 0.9, 0.12, col, 0.02);
      for (let p = 0; p < piani; p++) {
        // una fascia di finestre per piano: cornici, vetri scuri e stanze accese (texture), davanzale sporgente
        const y = base + 0.55 + p * 2.8, v0 = Math.floor(h(s.i, k * 97 + p * 13) * 8) / 8, L = f.L - 0.6, nf = Math.max(1, Math.round(L / 1.5));
        pannello(C, 'n_finestre', f, 0, y, L, 1.75, [1, 1, 1], 0.025, null, [v0, 0, v0 + nf / 8, 1]);
        pannello(C, 'n_metallo', f, 0, y - 0.08, L + 0.1, 0.08, GRAFITE, 0.09);
      }
    }
    // spigoli di luce e coronamento
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => C.box('luce', s.x + a * (s.w / 2 - 0.02), base, s.z + b * (s.d / 2 - 0.02), 0.1, s.h - base, 0.1, { c: per(col, 0.9), ao: 0 }));
    strisce(C, s, s.h - 0.25, col, 0.1);
    // sul tetto: due macchine e un'antenna con la luce rossa
    C.box('n_metallo', s.x - s.w * 0.22, s.h, s.z + s.d * 0.22, 1.4, 0.7, 1.0, { c: [0.46, 0.48, 0.52], ao: 0 });
    C.box('n_metallo', s.x + s.w * 0.25, s.h, s.z - s.d * 0.25, 0.9, 0.5, 0.9, { c: [0.4, 0.42, 0.46], ao: 0 });
    asta(C, 'n_metallo', [s.x + s.w / 2 - 0.4, s.h, s.z + s.d / 2 - 0.4], [s.x + s.w / 2 - 0.4, s.h + 2.6, s.z + s.d / 2 - 0.4], 0.04, GRAFITE);
    cil(C, 'luce', s.x + s.w / 2 - 0.4, s.h + 2.6, s.z + s.d / 2 - 0.4, 0.1, 0.16, [1, 0.25, 0.3], { su: 1 });
  };
  /* ---------- modulo abitativo: guscio bianco con fascia arancio, oblo' accesi ---------- */
  RIC.modulo = (C, s) => {
    const col = pick([ARANCIO, AZZURRO, [0.9, 0.2, 0.3], ORO], s.i, 1);
    C.box('n_pannelli', s.x, 0.25, s.z, s.w, s.h - 0.25, s.d, { c: [0.92, 0.93, 0.95], t: 3, ao: 0.25, mCima: 'n_metallo', cima: [0.4, 0.42, 0.46] });
    C.box('n_metallo', s.x, 0, s.z, s.w - 0.4, 0.25, s.d - 0.4, { c: SCURO, ao: 0 });
    C.box('n_metallo', s.x, 1.1, s.z, s.w + 0.04, 0.35, s.d + 0.04, { c: col, ao: 0, no: 'T' });
    for (let k = 0; k < 4; k++) { const f = faccia(s, k), n = Math.max(1, Math.floor(f.L / 1.6)); for (let j = 0; j < n; j++) { const u = ((j + 0.5) / n - 0.5) * (f.L - 0.8); pannello(C, 'luce', f, u, 1.7, 0.6, 0.6, h(s.i, k * 7 + j) < 0.6 ? [1, 0.86, 0.6] : [0.6, 0.9, 1], 0.03); } }
    const f = faccia(s, Math.floor(h(s.i, 9) * 4)); pannello(C, 'n_metallo', f, 0, 0.25, 1.0, 1.95, [0.28, 0.29, 0.32], 0.04); pannello(C, 'luce', f, 0, 2.25, 0.9, 0.06, AZZURRO, 0.05);
    C.box('n_metallo', s.x + s.w * 0.2, s.h, s.z, 0.8, 0.3, 0.8, { c: [0.5, 0.52, 0.56], ao: 0 });
  };

  /* ---------- antenna parabolica a terra ---------- */
  RIC.antenna = (C, s) => {
    cil(C, 'cemento', s.x, 0, s.z, s.r * 0.6, 0.5, [0.7, 0.7, 0.74], { su: 3, ao: 0.3 });
    asta(C, 'n_metallo', [s.x, 0.5, s.z], [s.x, s.h * 0.55, s.z], 0.18, GRAFITE);
    const a = h(s.i, 1) * PI * 2;
    C.forma('n_metallo', G().sfera, mtx(s.x, s.h * 0.45, s.z, s.r * 1.9, s.r * 0.5, s.r * 1.9, a, 0.8), [0.88, 0.9, 0.94], { su: 1 });
    asta(C, 'n_metallo', [s.x, s.h * 0.6, s.z], [s.x + Math.sin(a) * 0.9, s.h * 0.92, s.z + Math.cos(a) * 0.9], 0.04, ACCIAIO);
    cil(C, 'luce', s.x + Math.sin(a) * 0.9, s.h * 0.92, s.z + Math.cos(a) * 0.9, 0.09, 0.14, [1, 0.3, 0.3], { su: 1 });
  };

  /* ---------- serre sospese: piattaforma sui piloni, serra di vetro, ringhiere ---------- */
  RIC.piattaforma = (C, s) => {
    C.box('n_metallo', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.5, 0.52, 0.56], t: 1, ao: 0, mCima: 'griglia', cima: [0.9, 0.9, 0.92], sotto: true });
    strisce(C, s, s.y0 + 0.12, AZZURRO, 0.1);
  };
  RIC.pilone = (C, s) => { cil(C, 'n_metallo', s.x, 0, s.z, s.r, s.h, GRAFITE, { su: 1, sv: 2, ao: 0.3 }); fascia(C, s.x, 0.8, s.z, s.r, 0.12, AZZURRO); };
  RIC.serra = (C, s) => {
    C.box('vetro', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.55, 0.85, 0.75], ao: 0 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => asta(C, 'n_metallo', [s.x + q[0] * s.w / 2, s.y0, s.z + q[1] * s.d / 2], [s.x + q[0] * s.w / 2, s.y1, s.z + q[1] * s.d / 2], 0.05, BIANCO));
    C.box('n_metallo', s.x, s.y1 - 0.12, s.z, s.w + 0.06, 0.12, s.d + 0.06, { c: BIANCO, ao: 0, no: 'T' });
    for (let k = 0; k < 6; k++) { const x = s.x + ((k % 3) - 1) * s.w * 0.28, z = s.z + (k < 3 ? -1 : 1) * s.d * 0.22; C.box('n_metallo', x, s.y0, z, 1.1, 0.5, 0.6, { c: [0.4, 0.3, 0.24], ao: 0.2 }); C.forma('liscio', G().sasso1, mtx(x, s.y0 + 0.45, z, 0.9, 0.7, 0.6, k), k % 2 ? [0.3, 0.7, 0.3] : [0.45, 0.8, 0.35], { ao: 0.4 }); }
    piatto(C, 'luce', s.x - s.w * 0.4, s.x + s.w * 0.4, s.z - 0.15, s.z + 0.15, s.y1 - 0.14, [1, 0.4, 0.9], true);
  };
  RIC.ringhiera_n = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k <= n; k++) { const u = -L / 2 + k * L / n, x = lx ? s.x + u : s.x, z = lx ? s.z : s.z + u; asta(C, 'n_metallo', [x, s.y0, z], [x, s.y1, z], 0.03, BIANCO); }
    C.box('vetro', s.x, s.y0 + 0.08, s.z, lx ? L : 0.03, s.h - 0.18, lx ? 0.03 : L, { c: [0.6, 0.85, 0.95], ao: 0 });
    C.box('luce', s.x, s.y1 - 0.05, s.z, lx ? L : 0.06, 0.05, lx ? 0.06 : L, { c: AZZURRO, ao: 0 });
  };

  /* ---------- trivella: traliccio, asta che scende nel terreno, nucleo acceso, piano in cima ---------- */
  RIC.trivella = (C, s) => {
    const r = s.r, x = s.x, z = s.z;
    cil(C, 'cemento', x, 0, z, r, 0.6, [0.6, 0.58, 0.6], { su: 4, ao: 0.3 });
    const gambe = [0, 1, 2, 3].map(k => { const a = PI / 4 + k * PI / 2; return [Math.cos(a), Math.sin(a)]; });
    gambe.forEach(([cx, cz]) => asta(C, 'n_metallo', [x + cx * r * 0.95, 0.6, z + cz * r * 0.95], [x + cx * r * 0.55, s.h - 0.4, z + cz * r * 0.55], 0.12, ORO));
    for (let y = 2; y < s.h - 1; y += 2.4) { const k0 = 0.95 - (y / s.h) * 0.4; gambe.forEach(([cx, cz], i) => { const [dx, dz] = gambe[(i + 1) % 4]; asta(C, 'n_metallo', [x + cx * r * k0, y, z + cz * r * k0], [x + dx * r * k0, y, z + dz * r * k0], 0.05, per(ORO, 0.8)); }); }
    cil(C, 'n_metallo', x, 0.6, z, 0.45, s.h - 1, ACCIAIO, { su: 1, sv: 4 });
    [2.5, 6, 9.5].forEach(y => fascia(C, x, y, z, 0.45, 0.3, MAGENTA));
    cil(C, 'n_metallo', x, s.h - 0.4, z, r * 0.8, 0.4, GRAFITE, { su: 4 });
    cil(C, 'luce', x, s.h - 0.42, z, r * 0.81, 0.08, AZZURRO, { su: 1 });
  };

  /* ---------- coperture: barriere e casse della Colonia ---------- */
  RIC.barriera = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    C.box('cemento', 0, 0, 0, L, 0.3, W, { c: [0.55, 0.55, 0.6], ao: 0.4, t: 2 });
    C.box('n_metallo', 0, 0.3, 0, L - 0.1, s.h - 0.45, W * 0.6, { c: [0.32, 0.33, 0.38], ao: 0.3, t: 1.4 });
    C.box('n_metallo', 0, s.h - 0.15, 0, L, 0.15, W * 0.75, { c: GRAFITE, ao: 0 });
    [1, -1].forEach(sg => C.box('luce', 0, s.h - 0.1, sg * W * 0.38, L - 0.2, 0.04, 0.02, { c: accento(s), ao: 0 }));
    C.porta();
  };
  RIC.cassa_n = (C, s) => {
    const ry = (h(s.i) - 0.5) * 0.5;
    C.box('n_pannelli', s.x, 0, s.z, s.w, s.h, s.d, { c: [0.9, 0.91, 0.94], ry, t: 1.6, ao: 0.35, mCima: 'n_metallo', cima: [0.3, 0.31, 0.34] });
    C.box('n_metallo', s.x, s.h * 0.45, s.z, s.w + 0.04, 0.12, s.d + 0.04, { c: GRAFITE, ry, ao: 0, no: 'T' });
    C.box('luce', s.x, s.h * 0.48, s.z, s.w + 0.06, 0.04, s.d + 0.06, { c: accento(s), ry, ao: 0, no: 'T' });
  };

  /* ---------- pedane, teleferiche e il paesaggio lontano ---------- */
  function pedane(C, mp) {
    (mp.pads || []).forEach((p, i) => {
      C.zona(p.x, p.z);
      cil(C, 'n_metallo', p.x, 0, p.z, 1.25, 0.12, GRAFITE, { su: 2 });
      cil(C, 'luce', p.x, 0.12, p.z, 1.0, 0.02, per(AZZURRO, 0.55), { su: 1 });
      cil(C, 'n_metallo', p.x, 0.12, p.z, 0.78, 0.03, [0.2, 0.22, 0.26], { su: 1 });
      // tre frecce che indicano il verso del lancio
      for (let k = 0; k < 3; k++) {
        const d = -0.35 + k * 0.32, ca = Math.cos(p.verso), sa = Math.sin(p.verso), P = (u, v) => [p.x + ca * v - sa * u, 0.16, p.z + sa * v + ca * u];
        C.tri('luce', P(-0.3, d), P(0, d + 0.22), P(0, d + 0.1), [0, 0], [1, 0], [1, 1], ORO); C.tri('luce', P(0.3, d), P(0, d + 0.1), P(0, d + 0.22), [0, 0], [1, 0], [1, 1], ORO);
      }
    });
  }
  function teleferiche(C, mp) {
    const H = (B.FronteNova && B.FronteNova.NOVA.teleferica.cavo) || 2.4;
    (mp.zip || []).forEach(f => {
      [f.a, f.b].forEach(p => { C.zona(p.x, p.z); asta(C, 'n_metallo', [p.x, p.y, p.z], [p.x, p.y + H + 0.35, p.z], 0.07, GRAFITE); cil(C, 'luce', p.x, p.y + H + 0.35, p.z, 0.13, 0.12, ORO, { su: 1 }); cil(C, 'luce', p.x, p.y + 0.02, p.z, 0.55, 0.02, per(ORO, 0.45), { su: 1 }); });
      C.zona(f.a.x, f.a.z);
      asta(C, 'n_metallo', [f.a.x, f.a.y + H, f.a.z], [f.b.x, f.b.y + H, f.b.z], 0.025, [0.16, 0.16, 0.18]);
      const L = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y, f.b.z - f.a.z), n = Math.floor(L / 3);
      for (let k = 1; k < n; k++) { const t = k / n; cil(C, 'luce', f.a.x + (f.b.x - f.a.x) * t, f.a.y + H + (f.b.y - f.a.y) * t - 0.06, f.a.z + (f.b.z - f.a.z) * t, 0.05, 0.1, ORO, { su: 1 }); }
    });
  }
  SC.CONTORNI.nova = (C, mp, ar, R) => {
    pedane(C, mp); teleferiche(C, mp); C.zona();
    const A = mp.AX;
    // il bordo della colonia: piloni con luce rossa ogni 15 m
    for (let u = -A; u <= A; u += 15) [[u, -A], [u, A], [-A, u], [A, u]].forEach(([x, z]) => { asta(C, 'n_metallo', [x, 0, z], [x, 3.2, z], 0.12, GRAFITE); cil(C, 'luce', x, 3.2, z, 0.16, 0.2, [1, 0.25, 0.3], { su: 1 }); });
    // mesa di roccia lontane (strati che si stringono verso l'alto) e torri della colonia con la luce in cima, nella foschia
    for (let i = 0; i < 30; i++) {
      const a = (i + R() * 0.7) / 30 * PI * 2, d = A + 60 + R() * 110, x = Math.cos(a) * d, z = Math.sin(a) * d, r = 7 + R() * 14, hh = 8 + R() * 22, c = per([0.36, 0.25, 0.36], 0.85 + R() * 0.25);
      C.forma('lontano', G().tronco, mtx(x, -1, z, r * 2.4, hh, r * 2 * (0.8 + R() * 0.4), R() * 3), c);
      if (R() < 0.6) { const b = R() * PI * 2; C.forma('lontano', G().tronco, mtx(x + Math.cos(b) * r * 0.9, -1, z + Math.sin(b) * r * 0.9, r * 1.5, hh * (0.45 + R() * 0.3), r * 1.4, R() * 3), per(c, 0.92)); }
    }
    for (let i = 0; i < 7; i++) {
      const a = (i + 0.5) / 7 * PI * 2 + R() * 0.4, d = A + 85 + R() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d, hh = 34 + R() * 30;
      C.forma('lontano', G().cil, mtx(x, 0, z, 3.4, hh, 3.4, 0), [0.24, 0.22, 0.3]);
      C.forma('lontano', G().cil, mtx(x, hh * 0.72, z, 7, 1.2, 7, 0), [0.28, 0.26, 0.34]);
      C.forma('luce', G().cil, mtx(x, hh * 0.72 + 1.2, z, 7.1, 0.25, 7.1, 0), [0.3, 0.9, 1]);
      C.forma('luce', G().cil, mtx(x, hh, z, 1.0, 0.8, 1.0, 0), [1, 0.35, 0.4]);
    }
  };
})();
