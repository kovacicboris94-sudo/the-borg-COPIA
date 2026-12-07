/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: la grafica delle mappe coi piani (dicembre 2026).
   Hotel Aurora, Tetti di Neon, Porto dei Container, Fabbrica (le regole stanno in mappe.js).
   Come scenario.js: ogni pezzo delle regole diventa forme raccolte nel cantiere (una maglia per
   materiale), sta dentro il suo ingombro e comincia alla sua y (pavimenti, passerelle, architravi).
   Luci vere niente: lampade, finestre accese e insegne al neon sono colori pieni (materiale "luce").
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B && B.T, SC = B && B.FronteScenario, RG = B && B.FronteRegole, PI = Math.PI;
  if (!SC || !SC.CONTORNI) return;
  const RIC = SC.RICETTE, h = SC.h, mtx = SC.mtx, G = () => SC.geo();
  const per = (c, m) => [c[0] * m, c[1] * m, c[2] * m], pick = (l, i, k) => l[Math.floor(h(i, k || 0) * l.length)];
  const stile = mp => (mp && mp.stile) || 'hotel';

  /* ---------- scalette a pioli: due montanti, i pioli ogni 30 cm, staffe al muro, maniglie sopra il bordo ---------- */
  SC.scalette = (C, mp) => {
    const col = { hotel: [0.32, 0.33, 0.35], neon: [0.9, 0.72, 0.16], porto: [0.86, 0.62, 0.12], fabbrica: [0.92, 0.76, 0.12] }[stile(mp)] || [0.5, 0.5, 0.5];
    RG.scalette(mp).forEach(L => {
      const o = 0.14, rx = L.nz, rz = -L.nx, at = (u, y) => [L.x + L.nx * o + rx * u, y, L.z + L.nz * o + rz * u], w = L.w / 2 - 0.04;
      [-w, w].forEach(u => {
        asta(C, 'liscio', at(u, L.y0), at(u, L.y1 + 0.9), 0.028, col);
        for (let y = L.y0 + 0.6; y < L.y1; y += 1.5) asta(C, 'liscio', [L.x + rx * u, y, L.z + rz * u], at(u, y), 0.02, per(col, 0.7));
      });
      for (let y = L.y0 + 0.3; y < L.y1 + 0.05; y += 0.3) asta(C, 'liscio', at(-w, y), at(w, y), 0.018, per(col, 0.85));
    });
  };

  /* ---------- luce e aria ---------- */
  Object.assign(SC.ARIA, {
    hotel: { sole: [-0.5, 0.62, 0.4], cSole: [1.0, 0.9, 0.76], kSole: 0.92, cCielo: [0.8, 0.76, 0.72], cSuolo: [0.56, 0.46, 0.38], kEmi: 0.78, nebbia: [0.8, 0.78, 0.74], vicino: 26, lontano: 240, zenit: [0.3, 0.46, 0.68], nuvole: 0.45, base: ['marmo', 'moquette', 'selciato'], passo: [2, 2, 2.6] },
    neon: { sole: [0.4, 0.55, -0.5], cSole: [0.56, 0.6, 0.92], kSole: 0.55, cCielo: [0.44, 0.36, 0.66], cSuolo: [0.2, 0.16, 0.26], kEmi: 0.8, nebbia: [0.15, 0.1, 0.24], vicino: 20, lontano: 160, zenit: [0.04, 0.03, 0.11], nuvole: 0.22, base: ['asfalto', 'cemento', 'selciato'], passo: [4.2, 3, 2.5] },
    porto: { sole: [0.6, 0.38, 0.5], cSole: [1.0, 0.78, 0.56], kSole: 1.1, cCielo: [0.72, 0.64, 0.66], cSuolo: [0.5, 0.42, 0.36], kEmi: 0.62, nebbia: [0.86, 0.71, 0.6], vicino: 18, lontano: 230, zenit: [0.32, 0.4, 0.6], nuvole: 0.55, base: ['asfalto', 'cemento', 'ghiaia'], passo: [4.2, 3, 3] },
    fabbrica: { sole: [-0.4, 0.7, -0.45], cSole: [0.96, 0.95, 0.92], kSole: 0.86, cCielo: [0.72, 0.74, 0.77], cSuolo: [0.46, 0.44, 0.4], kEmi: 0.8, nebbia: [0.66, 0.67, 0.69], vicino: 22, lontano: 210, zenit: [0.36, 0.44, 0.55], nuvole: 0.7, base: ['cemento', 'asfalto', 'ghiaia'], passo: [3, 4.2, 3] }
  });

  /* ---------- attrezzi ---------- */
  // le facce di una scatola: S(+z) N(-z) E(+x) O(-x)
  const FACCE = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const faccia = (s, k) => { const nx = FACCE[k][0], nz = FACCE[k][1]; return { cx: s.x + nx * s.w / 2, cz: s.z + nz * s.d / 2, nx, nz, L: nx ? s.d : s.w }; };
  // muro sottile: la faccia verso fuori (lontano dal centro della mappa) e quella verso dentro
  const esterno = s => (s.w >= s.d ? { nx: 0, nz: s.z >= 0 ? 1 : -1 } : { nx: s.x >= 0 ? 1 : -1, nz: 0 });
  // un pannello piatto su una faccia verticale (finestra accesa, insegna): u = spostamento lungo la faccia
  function pannello(C, m, f, u, y0, w, hh, col, sp, colAlto) {
    const o = sp === undefined ? 0.03 : sp, rx = f.nz, rz = -f.nx, ox = f.cx + f.nx * o, oz = f.cz + f.nz * o;
    C.quad(m, [ox + rx * (u - w / 2), y0, oz + rz * (u - w / 2)], [ox + rx * (u + w / 2), y0, oz + rz * (u + w / 2)], [ox + rx * (u + w / 2), y0 + hh, oz + rz * (u + w / 2)], [ox + rx * (u - w / 2), y0 + hh, oz + rz * (u - w / 2)], [0, 0, 1, 1], col, colAlto);
  }
  // rettangolo orizzontale: verso il basso (lampade sui soffitti) o verso l'alto (tappeti)
  function piatto(C, m, x0, x1, z0, z1, y, col, giu, uv) {
    const u = uv || [x0 / 2, z0 / 2, x1 / 2, z1 / 2];
    if (giu) C.quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], u, col);
    else C.quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], u, col);
  }
  // asta dritta da a a b (cilindro sottile, per tralicci e corrimano)
  function asta(C, m, a, b, r, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); if (l < 1e-3) return;
    const v = new T.Vector3(dx / l, dy / l, dz / l), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v);
    C.forma(m, G().cil8, new T.Matrix4().compose(new T.Vector3(a[0], a[1], a[2]), q, new T.Vector3(r * 2, l, r * 2)), col, { su: 1, sv: 1 });
  }
  // lampade quadrate sotto un soffitto, a griglia
  function lampade(C, s, passo, lato, col) {
    const nx = Math.max(1, Math.floor(s.w / passo)), nz = Math.max(1, Math.floor(s.d / passo));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = s.x0 + (i + 0.5) * s.w / nx, z = s.z0 + (j + 0.5) * s.d / nz; piatto(C, 'luce', x - lato / 2, x + lato / 2, z - lato / 2, z + lato / 2, s.y0 - 0.012, col, true); }
  }
  const CREMA = [1.0, 0.95, 0.86], LEGNO_SC = [0.5, 0.34, 0.24], BIANCO = [1, 1, 1], ACCIAIO = [0.62, 0.64, 0.66], GIALLO = [0.92, 0.72, 0.16], SCURO = [0.18, 0.18, 0.2];
  const CALDA = [1.0, 0.88, 0.62], FREDDA = [0.72, 0.86, 1.0];

  /* ==================== HOTEL ==================== */
  RIC.facciata = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, sp = lx ? s.d : s.w, e = esterno(s), y0 = s.y0, y1 = s.y1;
    C.box('stucco', s.x, y0, s.z, s.w, s.h, s.d, { c: CREMA, t: 3, ao: 0.1 });
    // zoccolo di pietra e fascia marcapiano (escono di 3 cm)
    if (y0 < 0.1) C.box('marmo', s.x, 0, s.z, lx ? s.w : s.w + 0.06, 0.7, lx ? s.d + 0.06 : s.d, { c: [0.7, 0.67, 0.63], t: 1.6, ao: 0.3 });
    if (y0 < 3.4 && y1 > 3.6) C.box('cemento', s.x, 3.4, s.z, lx ? s.w : s.w + 0.08, 0.22, lx ? s.d + 0.08 : s.d, { c: [0.95, 0.92, 0.86], ao: 0, sotto: true });
    if (y1 > 6.9 && y1 < 7.3) C.box('cemento', s.x, y1 - 0.25, s.z, lx ? s.w : s.w + 0.1, 0.25, lx ? s.d + 0.1 : s.d, { c: [0.92, 0.9, 0.85], ao: 0, sotto: true, no: 'T' });
    // finestre verso fuori, una ogni 2,6 m per piano
    const f = { cx: s.x + e.nx * sp / 2, cz: s.z + e.nz * sp / 2, nx: e.nx, nz: e.nz }, n = Math.floor((L - 1.2) / 2.6);
    [0.95, 4.5].forEach(yb => {
      if (yb < y0 - 0.01 || yb + 1.6 > y1) return;
      for (let j = 0; j < n; j++) { const u = ((j + 0.5) / n - 0.5) * (L - 1.2); C.decal(h(s.i, j) < 0.8 ? 'finestra0' : 'finestra3', f.cx, f.cz, f.nx, f.nz, u, yb, 1.15, 1.55, 0.03); }
    });
    // dentro: boiserie di legno fino a un metro
    const fi = { cx: s.x - e.nx * sp / 2, cz: s.z - e.nz * sp / 2, nx: -e.nx, nz: -e.nz };
    [0, 3.6].forEach(yb => { if (yb >= y0 - 0.01 && yb + 1 <= y1) { pannello(C, 'legno', fi, 0, yb, L, 1.0, LEGNO_SC, 0.015); pannello(C, 'luce', fi, 0, yb + 2.85, L, 0.05, CALDA, 0.02); } });
  };
  RIC.architrave = (C, s, mp) => {
    if (stile(mp) === 'fabbrica') { C.box('lamiera', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.62, 0.66, 0.72], t: 2, ao: 0 }); C.box('metallo', s.x, s.y0, s.z, s.w + (s.w < s.d ? 0.08 : 0), 0.3, s.d + (s.w < s.d ? 0 : 0.08), { c: GIALLO, ao: 0, sotto: true }); return; }
    C.box('stucco', s.x, s.y0, s.z, s.w, s.h, s.d, { c: CREMA, t: 3, ao: 0, sotto: true });
  };
  RIC.davanzale = (C, s) => { C.box('stucco', s.x, s.y0, s.z, s.w, s.h - 0.06, s.d, { c: CREMA, t: 3, ao: 0 }); C.box('marmo', s.x, s.y1 - 0.06, s.z, s.w + 0.06, 0.06, s.d + 0.06, { c: [0.88, 0.86, 0.82], t: 1, ao: 0 }); };
  RIC.solaio = (C, s) => {
    C.box('stucco', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.96, 0.95, 0.92], mCima: 'moquette', cima: [1, 1, 1], t: 2, ao: 0 });
    piatto(C, 'stucco', s.x0, s.x1, s.z0, s.z1, s.y0, [0.9, 0.89, 0.86], true);
    lampade(C, s, 3.4, 0.55, CALDA);
  };
  RIC.tetto = (C, s) => {
    C.box('stucco', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.96, 0.95, 0.92], mCima: 'ghiaia', cima: [0.8, 0.8, 0.82], t: 2.4, ao: 0 });
    piatto(C, 'stucco', s.x0, s.x1, s.z0, s.z1, s.y0, [0.92, 0.91, 0.88], true);
    lampade(C, s, 3.4, 0.5, CALDA);
  };
  RIC.lucernario = (C, s) => {
    const y0 = s.y0, y1 = s.y1, fr = [0.22, 0.22, 0.24];
    // telaio sul bordo e costoloni ogni 2 m, vetro sopra e sui lati
    [[s.x, s.z0 + 0.06, s.w, 0.12], [s.x, s.z1 - 0.06, s.w, 0.12], [s.x0 + 0.06, s.z, 0.12, s.d], [s.x1 - 0.06, s.z, 0.12, s.d]].forEach(q => C.box('metallo', q[0], y0, q[1], q[2], s.h, q[3], { c: fr, ao: 0, sotto: true }));
    for (let x = s.x0 + 2; x < s.x1 - 0.5; x += 2) C.box('metallo', x, y1 - 0.08, s.z, 0.08, 0.08, s.d, { c: fr, ao: 0, sotto: true });
    for (let z = s.z0 + 2; z < s.z1 - 0.5; z += 2) C.box('metallo', s.x, y1 - 0.08, z, s.w, 0.08, 0.08, { c: fr, ao: 0, sotto: true });
    piatto(C, 'vetro', s.x0, s.x1, s.z0, s.z1, y1 - 0.04, [0.7, 0.86, 0.95]);
    for (let k = 0; k < 4; k++) { const f = faccia(s, k); pannello(C, 'vetro', f, 0, y0, f.L, s.h, [0.7, 0.86, 0.95], -0.02); }
  };
  RIC.parapetto = (C, s, mp) => {
    const c = stile(mp) === 'neon' ? [0.4, 0.38, 0.42] : [0.84, 0.82, 0.78];
    C.box('cemento', s.x, s.y0, s.z, s.w, s.h - 0.06, s.d, { c, t: 2, ao: 0.25 });
    C.box('metallo', s.x, s.y1 - 0.06, s.z, s.w + 0.04, 0.06, s.d + 0.04, { c: [0.5, 0.5, 0.52], ao: 0 });
  };
  RIC.pilastro = (C, s, mp) => {
    if (stile(mp) === 'fabbrica' || stile(mp) === 'porto') {
      C.box('cemento', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.8, 0.8, 0.78], t: 2, ao: 0.3 });
      for (let k = 0; k < 4; k++) C.box('metallo', s.x, s.y0 + k * 0.3, s.z, s.w + 0.03, 0.15, s.d + 0.03, { c: k % 2 ? SCURO : GIALLO, ao: 0, no: 'T' });
      return;
    }
    C.box('marmo', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.98, 0.96, 0.93], t: 1.6, ao: 0.15 });
    C.box('marmo', s.x, s.y0, s.z, s.w + 0.1, 0.25, s.d + 0.1, { c: [0.7, 0.66, 0.62], t: 1, ao: 0 });
    [3.2, s.h - 0.3].forEach(y => { if (y > 0.4 && y < s.h - 0.2) C.box('cemento', s.x, s.y0 + y, s.z, s.w + 0.1, 0.2, s.d + 0.1, { c: [0.95, 0.92, 0.86], ao: 0, sotto: true }); });
  };
  RIC.scalone = (C, s) => {
    C.box('marmo', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.97, 0.95, 0.91], t: 1.2, ao: 0.12 });
    // passatoia rossa al centro della pedata e alzata scura
    const lx = s.dir === 'E' || s.dir === 'O', y = s.y1 + 0.006, lw = (lx ? s.d : s.w) * 0.32;
    if (lx) piatto(C, 'moquette', s.x0, s.x1, s.z - lw, s.z + lw, y, [1, 1, 1]); else piatto(C, 'moquette', s.x - lw, s.x + lw, s.z0, s.z1, y, [1, 1, 1]);
  };
  RIC.gradino = (C, s) => C.box('cemento', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.86, 0.85, 0.82], t: 1.2, ao: 0.2 });
  RIC.scala_ferro = (C, s, mp) => {
    const ruggine = stile(mp) === 'neon' ? [0.42, 0.24, 0.3] : [0.86, 0.66, 0.2];
    C.box('lamiera', s.x, s.y0, s.z, s.w, s.h - 0.05, s.d, { c: ruggine, t: 1, ao: 0.35, no: 'T' });
    C.box('griglia', s.x, s.y1 - 0.05, s.z, s.w, 0.05, s.d, { c: [0.9, 0.9, 0.9], t: 1, ao: 0 });
    // corrimano sui due lati, un montante ogni tre gradini
    if (s.k % 3 === 0 || s.k === s.n) {
      const lx = s.dir === 'E' || s.dir === 'O';
      [-1, 1].forEach(sg => { const px = lx ? s.x : s.x + sg * (s.w / 2 - 0.04), pz = lx ? s.z + sg * (s.d / 2 - 0.04) : s.z; asta(C, 'metallo', [px, s.y1, pz], [px, s.y1 + 0.95, pz], 0.025, SCURO); });
    }
  };
  RIC.ringhiera = (C, s, mp) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, fab = stile(mp) === 'fabbrica', col = fab ? GIALLO : [0.75, 0.66, 0.42], y0 = s.y0, y1 = s.y1;
    C.box('metallo', s.x, y1 - 0.06, s.z, s.w, 0.06, s.d, { c: col, ao: 0, sotto: true });
    C.box('metallo', s.x, y0, s.z, s.w, 0.08, s.d, { c: fab ? SCURO : col, ao: 0 });
    if (fab) C.box('metallo', s.x, y0 + 0.5, s.z, lx ? s.w : 0.05, 0.05, lx ? 0.05 : s.d, { c: col, ao: 0, sotto: true });
    const n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k <= n; k++) { const u = -L / 2 + 0.03 + (L - 0.06) * k / n; C.box('metallo', s.x + (lx ? u : 0), y0, s.z + (lx ? 0 : u), 0.05, s.h - 0.06, 0.05, { c: col, ao: 0 }); }
    if (!fab) { const f = lx ? { cx: s.x, cz: s.z, nx: 0, nz: 1 } : { cx: s.x, cz: s.z, nx: 1, nz: 0 }; pannello(C, 'vetro', f, 0, y0 + 0.08, L, s.h - 0.14, [0.75, 0.9, 0.95], 0); }
  };
  RIC.banco = (C, s) => {
    C.box('legno', s.x, s.y0, s.z, s.w - 0.04, s.h - 0.06, s.d - 0.04, { c: [0.42, 0.28, 0.2], t: 1.2, ao: 0.3 });
    C.box('marmo', s.x, s.y1 - 0.06, s.z, s.w + 0.04, 0.06, s.d + 0.04, { c: [0.3, 0.29, 0.3], t: 1, ao: 0 });
    for (let k = 0; k < 4; k++) { const f = faccia(s, k); if (f.L > 1.5) pannello(C, 'luce', f, 0, s.y1 - 0.2, f.L - 0.2, 0.03, CALDA, -0.01); }
  };
  RIC.parete = (C, s, mp) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, sp = lx ? s.d : s.w;
    C.box('stucco', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.95, 0.9, 0.82], t: 3, ao: 0.12 });
    if (stile(mp) !== 'hotel') return;
    [1, -1].forEach(sg => { const f = lx ? { cx: s.x, cz: s.z + sg * sp / 2, nx: 0, nz: sg } : { cx: s.x + sg * sp / 2, cz: s.z, nx: sg, nz: 0 }; pannello(C, 'legno', f, 0, s.y0, L, 1.0, LEGNO_SC, 0.015); pannello(C, 'metallo', f, 0, s.y0 + 1.0, L, 0.05, [0.78, 0.66, 0.38], 0.02); });
  };
  RIC.tavolo = (C, s) => {
    const g = G(), y0 = s.y0 || 0, d = s.r * 2;
    C.forma('legno', g.cil, mtx(s.x, y0 + s.h - 0.05, s.z, d, 0.05, d, 0), [0.62, 0.42, 0.28], { su: 2 });
    C.forma('metallo', g.cil8, mtx(s.x, y0 + 0.02, s.z, 0.1, s.h - 0.07, 0.1, 0), [0.72, 0.62, 0.36], { su: 1 });
    C.forma('metallo', g.cil8, mtx(s.x, y0, s.z, d * 0.6, 0.03, d * 0.6, 0), [0.72, 0.62, 0.36], { su: 1 });
    C.forma('luce', g.cil8, mtx(s.x, y0 + s.h, s.z, 0.08, 0.1, 0.08, 0), [1, 0.85, 0.55]);
  };
  RIC.divano = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, col = pick([[0.42, 0.2, 0.34], [0.2, 0.32, 0.42], [0.55, 0.44, 0.3], [0.24, 0.38, 0.3]], s.i, 1), y0 = s.y0 || 0;
    const sg = (lx ? s.z : s.x) >= 0 ? 1 : -1;   // lo schienale dalla parte lontana dal centro
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    C.box('liscio', 0, y0 + 0.08, 0, L, 0.36, W, { c: col, ao: 0.3 });
    C.box('liscio', 0, y0 + 0.44, -sg * (W / 2 - 0.14) * (lx ? 1 : -1), L, s.h - 0.44, 0.28, { c: per(col, 0.92), ao: 0.2 });
    [-1, 1].forEach(q => C.box('liscio', q * (L / 2 - 0.1), y0 + 0.08, 0, 0.2, 0.55, W, { c: per(col, 0.86), ao: 0.2 }));
    for (let k = 0; k < 2; k++) C.box('liscio', (k - 0.5) * (L - 0.5) / 2, y0 + 0.44, 0, (L - 0.5) / 2 - 0.04, 0.1, W - 0.35, { c: per(col, 1.1), ao: 0 });
    C.box('legno', 0, y0, 0, L - 0.1, 0.08, W - 0.1, { c: SCURO, ao: 0 });
    C.porta();
  };
  RIC.vaso = (C, s) => {
    const g = G(), y0 = s.y0 || 0, d = s.r * 2;
    C.forma('cemento', g.cil, mtx(s.x, y0, s.z, d * 0.85, 0.6, d * 0.85, 0), [0.32, 0.3, 0.3], { su: 2, ao: 0.3 });
    C.forma('foglie', g.sfera, mtx(s.x, y0 + 0.5, s.z, d * 1.15, s.h - 0.5, d * 1.15, h(s.i) * 6), [0.7, 0.9, 0.62], { su: 2, ao: 0.4 });
  };
  RIC.letto = (C, s) => {
    const y0 = s.y0, col = pick([[0.36, 0.42, 0.6], [0.6, 0.38, 0.36], [0.44, 0.52, 0.42]], s.i, 1), sg = s.x >= 0 ? 1 : -1;
    C.box('legno', s.x, y0, s.z, s.w, 0.32, s.d, { c: [0.45, 0.3, 0.2], ao: 0.3 });
    C.box('liscio', s.x, y0 + 0.32, s.z, s.w - 0.08, 0.2, s.d - 0.08, { c: [0.95, 0.93, 0.9], ao: 0 });
    C.box('liscio', s.x + sg * 0.25, y0 + 0.52, s.z, s.w - 0.6, 0.05, s.d - 0.04, { c: col, ao: 0 });
    C.box('liscio', s.x - sg * (s.w / 2 - 0.32), y0 + 0.52, s.z, 0.38, 0.12, s.d - 0.5, { c: BIANCO, ao: 0 });
    C.box('legno', s.x - sg * (s.w / 2 - 0.04), y0, s.z, 0.08, 1.1, s.d, { c: [0.4, 0.26, 0.18], ao: 0.2 });
  };
  RIC.armadio = (C, s) => {
    C.box('legno', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.55, 0.38, 0.26], t: 1.4, ao: 0.25 });
    for (let k = 0; k < 2; k++) { const f = faccia(s, k); pannello(C, 'metallo', f, 0, s.y0 + 0.1, 0.03, s.h - 0.2, SCURO, 0.012); [-0.12, 0.12].forEach(u => pannello(C, 'metallo', f, u, s.y0 + 1.0, 0.04, 0.2, [0.8, 0.7, 0.4], 0.02)); }
  };
  RIC.scrivania = (C, s) => {
    C.box('legno', s.x, s.y1 - 0.05, s.z, s.w, 0.05, s.d, { c: [0.5, 0.34, 0.22], ao: 0 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', s.x + q[0] * (s.w / 2 - 0.05), s.y0, s.z + q[1] * (s.d / 2 - 0.05), 0.05, s.h - 0.05, 0.05, { c: SCURO, ao: 0 }));
    C.box('luce', s.x, s.y1, s.z + s.d * 0.3, 0.14, 0.04, 0.14, { c: CALDA, ao: 0 });
  };
  RIC.condizionatore = (C, s) => {
    const g = G();
    C.box('metallo', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.78, 0.79, 0.8], t: 1, ao: 0.35 });
    const r = Math.min(s.w, s.d) * 0.36;
    C.forma('metallo', g.cil, mtx(s.x, s.y1, s.z, r * 2, 0.04, r * 2, 0), SCURO, { su: 1 });
    for (let k = 0; k < 2; k++) { const f = faccia(s, s.w > s.d ? k : k + 2); for (let q = 0; q < 5; q++) pannello(C, 'metallo', f, 0, s.y0 + 0.2 + q * 0.14, f.L - 0.2, 0.04, [0.45, 0.46, 0.48], 0.01); }
  };
  RIC.aiuola = (C, s) => {
    const g = G();
    C.box('cemento', s.x, 0, s.z, s.w, s.h, s.d, { c: [0.8, 0.78, 0.74], t: 1.5, ao: 0.3 });
    const n = Math.max(2, Math.round(Math.max(s.w, s.d) / 0.8));
    for (let k = 0; k < n; k++) { const f = (k + 0.5) / n - 0.5, x = s.x + (s.w > s.d ? f * s.w * 0.9 : 0), z = s.z + (s.w > s.d ? 0 : f * s.d * 0.9), d = Math.min(s.w, s.d) * 0.95; C.forma('foglie', g.sfera, mtx(x, s.h - 0.15, z, d, 0.5 + h(s.i, k) * 0.3, d, h(s.i, k + 9) * 6), [0.75, 0.95, 0.6], { su: 2, ao: 0.4 }); }
  };
  RIC.siepe = (C, s) => {
    const g = G(), lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, n = Math.max(2, Math.round(L / 0.9));
    C.box('foglie', s.x, 0, s.z, s.w * 0.96, s.h - 0.12, s.d * 0.96, { c: [0.62, 0.82, 0.5], t: 1.2, ao: 0.45 });
    for (let k = 0; k < n; k++) { const u = ((k + 0.5) / n - 0.5) * L * 0.95; C.forma('foglie', g.sfera, mtx(s.x + (lx ? u : 0), s.h - 0.4, s.z + (lx ? 0 : u), lx ? L / n * 1.2 : W, 0.5, lx ? W : L / n * 1.2, h(s.i, k) * 6), [0.66, 0.86, 0.52], { su: 2, ao: 0.3 }); }
  };

  /* ==================== TETTI DI NEON ==================== */
  const NEON = [[1.0, 0.2, 0.8], [0.2, 0.95, 1.0], [0.62, 0.35, 1.0], [1.0, 0.7, 0.2], [0.3, 1.0, 0.55]];
  const MURI = [[0.38, 0.34, 0.4], [0.46, 0.36, 0.32], [0.3, 0.33, 0.4], [0.5, 0.46, 0.44], [0.36, 0.3, 0.34]];
  RIC.palazzo = (C, s) => {
    const base = pick(MURI, s.i, 1), mat = h(s.i, 2) < 0.5 ? 'mattoni' : 'intonaco', piani = Math.max(1, Math.floor((s.h - 0.4) / 3));
    C.box(mat, s.x, 0, s.z, s.w, s.h, s.d, { c: base, t: 2.6, ao: 0.3, mCima: 'cemento', cima: [0.42, 0.42, 0.45] });
    C.box('cemento', s.x, s.h - 0.3, s.z, s.w + 0.12, 0.3, s.d + 0.12, { c: [0.5, 0.48, 0.52], ao: 0, sotto: true, no: 'T' });
    C.box('cemento', s.x, 0, s.z, s.w + 0.06, 0.5, s.d + 0.06, { c: [0.32, 0.31, 0.33], ao: 0.2, no: 'T' });
    const neon = NEON[(s.insegna || 0) % NEON.length], dentro = (f) => -(f.cx * f.nx + f.cz * f.nz) < 0;   // facce che guardano verso il centro
    for (let k = 0; k < 4; k++) {
      const f = faccia(s, k), n = Math.max(1, Math.floor((f.L - 1) / 2.3));
      // piano terra: vetrina accesa e insegna al neon sulle facce verso le strade
      if (f.L > 3) {
        const cv = h(s.i, k + 30) < 0.5 ? CALDA : FREDDA, lv = f.L - 1.6, nm = Math.max(2, Math.round(lv / 1.3));
        pannello(C, 'luce', f, 0, 0.6, lv, 1.9, per(cv, 0.42), 0.03, per(cv, 0.2));
        // telaio della vetrina: montanti scuri e una fascia bassa, cosi' non sembra un muro di luce
        for (let q = 0; q <= nm; q++) pannello(C, 'metallo', f, -lv / 2 + q * lv / nm, 0.6, 0.08, 1.9, SCURO, 0.045);
        pannello(C, 'metallo', f, 0, 0.6, lv, 0.1, SCURO, 0.045); pannello(C, 'metallo', f, 0, 1.75, lv, 0.05, SCURO, 0.045);
        pannello(C, 'metallo', f, 0, 2.5, f.L - 1.4, 0.12, SCURO, 0.04);
        if (!dentro(f) || k === s.i % 4) {
          const w = Math.min(f.L - 1.4, 4.2), y = 2.75;
          [[0, y, w, 0.07], [0, y + 0.62, w, 0.07]].forEach(q => pannello(C, 'luce', f, q[0], q[1], q[2], q[3], neon, 0.07));
          [-w / 2 + 0.035, w / 2 - 0.035].forEach(u => pannello(C, 'luce', f, u, y, 0.07, 0.69, neon, 0.07));
          for (let q = 0; q < 4; q++) pannello(C, 'luce', f, -w / 2 + 0.5 + q * (w - 1) / 3, y + 0.2, 0.42, 0.3, NEON[(s.i + q + k) % NEON.length], 0.06);
        }
      }
      // finestre dei piani: accese (calde o fredde) o spente
      for (let p = 1; p < piani; p++) for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) / n - 0.5) * (f.L - 1), y = p * 3 + 0.6, r = h(s.i * 17 + k * 5 + j, p);
        if (y + 1.4 > s.h - 0.3) continue;
        const col = r < 0.35 ? CALDA : r < 0.55 ? FREDDA : r < 0.65 ? NEON[(j + p) % NEON.length] : [0.08, 0.08, 0.12];
        pannello(C, r < 0.65 ? 'luce' : 'liscio', f, u, y, 1.0, 1.35, r < 0.65 ? per(col, 0.85) : col, 0.03);
        pannello(C, 'cemento', f, u, y - 0.08, 1.2, 0.08, [0.55, 0.54, 0.56], 0.05);
      }
    }
  };
  RIC.cartellone = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, col = NEON[s.i % NEON.length], col2 = NEON[(s.i + 2) % NEON.length];
    [-1, 1].forEach(q => C.box('metallo', s.x + (lx ? q * (L / 2 - 0.1) : 0), s.y0, s.z + (lx ? 0 : q * (L / 2 - 0.1)), 0.12, s.h, 0.12, { c: SCURO, ao: 0 }));
    C.box('metallo', s.x, s.y0 + 0.6, s.z, s.w, s.h - 0.6, s.d, { c: [0.14, 0.14, 0.18], ao: 0 });
    [1, -1].forEach(sg => { const f = lx ? { cx: s.x, cz: s.z + sg * s.d / 2, nx: 0, nz: sg } : { cx: s.x + sg * s.w / 2, cz: s.z, nx: sg, nz: 0 }; pannello(C, 'luce', f, 0, s.y0 + 0.7, L - 0.2, s.h - 0.8, per(col, 0.6), 0.01, per(col2, 0.8)); pannello(C, 'luce', f, 0, s.y0 + 1.1, L * 0.6, 0.14, BIANCO, 0.02); });
  };
  RIC.cassone = (C, s) => {
    const col = pick([[0.24, 0.42, 0.3], [0.3, 0.36, 0.5], [0.5, 0.3, 0.2]], s.i, 1);
    C.box('metallo', s.x, 0.12, s.z, s.w - 0.06, s.h - 0.22, s.d - 0.06, { c: col, t: 1, ao: 0.4 });
    C.box('metallo', s.x, s.h - 0.1, s.z, s.w, 0.1, s.d, { c: SCURO, ao: 0 });
    C.box('metallo', s.x, 0, s.z, s.w - 0.3, 0.12, s.d - 0.3, { c: SCURO, ao: 0 });
  };

  /* ==================== PORTO ==================== */
  const TINTE = [[0.72, 0.24, 0.18], [0.2, 0.42, 0.62], [0.26, 0.52, 0.34], [0.86, 0.62, 0.2], [0.5, 0.5, 0.52], [0.62, 0.3, 0.5]];
  RIC.container = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, y0 = s.y0, hh = s.h, tinta = pick(TINTE, s.i, 1), tel = per(tinta, 0.62), o = { c: tel, t: 1, ao: 0.15 };
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    C.box('lamiera', 0, y0 + 0.14, 0, L - 0.08, hh - 0.27, W - 0.08, { c: tinta, t: 1.1, ao: 0.3, no: 'T' });
    C.box('metallo', 0, y0, 0, L, 0.15, W, o); C.box('metallo', 0, y0 + hh - 0.13, 0, L, 0.13, W, { c: tel, t: 1, ao: 0, cima: per(tinta, 0.82) });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', q[0] * (L / 2 - 0.07), y0 + 0.15, q[1] * (W / 2 - 0.07), 0.14, hh - 0.28, 0.14, o));
    // porte in fondo: aste di chiusura
    [-0.38, -0.12, 0.12, 0.38].forEach(v => C.box('metallo', L / 2 - 0.02, y0 + 0.22, v * W, 0.04, hh - 0.44, 0.035, { c: per(tinta, 0.4), ao: 0 }));
    C.decal('st5', 0, W / 2 - 0.02, 0, 1, L * 0.2, y0 + hh * 0.66, 1.2, 0.37, 0.02); C.decal('st0', 0, -W / 2 + 0.02, 0, -1, -L * 0.2, y0 + hh * 0.66, 1.2, 0.37, 0.02);
    C.porta();
  };
  RIC.gru = (C, s) => {
    const x0 = s.x0 + 0.08, x1 = s.x1 - 0.08, z0 = s.z0 + 0.08, z1 = s.z1 - 0.08, H = s.h;
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(p => C.box('metallo', p[0], 0, p[1], 0.16, H, 0.16, { c: GIALLO, ao: 0.2 }));
    for (let y = 0.8; y < H - 0.3; y += 2.2) {
      [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].forEach(q => { asta(C, 'metallo', [q[0], y, q[1]], [q[2], y, q[3]], 0.04, GIALLO); if (y + 2.2 < H) asta(C, 'metallo', [q[0], y, q[1]], [q[2], y + 2.2, q[3]], 0.035, per(GIALLO, 0.9)); });
    }
    C.box('cemento', s.x, 0, s.z, s.w, 0.3, s.d, { c: [0.6, 0.6, 0.6], ao: 0.3 });
  };
  RIC.gru_trave = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, y0 = s.y0, y1 = s.y1;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    [-1, 1].forEach(q => { C.box('metallo', 0, y0, q * (W / 2 - 0.08), L, 0.16, 0.16, { c: GIALLO, ao: 0, sotto: true }); C.box('metallo', 0, y1 - 0.16, q * (W / 2 - 0.08), L, 0.16, 0.16, { c: GIALLO, ao: 0 }); });
    for (let u = -L / 2 + 0.1; u <= L / 2 - 0.1 + 1e-6; u += (L - 0.2) / 8) [-1, 1].forEach(q => { C.box('metallo', u, y0 + 0.16, q * (W / 2 - 0.08), 0.1, y1 - y0 - 0.32, 0.1, { c: GIALLO, ao: 0 }); });
    for (let k = 0; k < 8; k++) { const u0 = -L / 2 + 0.1 + k * (L - 0.2) / 8, u1 = u0 + (L - 0.2) / 8; [-1, 1].forEach(q => asta(C, 'metallo', [u0, y0 + 0.16, q * (W / 2 - 0.08)], [u1, y1 - 0.16, q * (W / 2 - 0.08)], 0.035, per(GIALLO, 0.9))); }
    C.box('metallo', 0, y0, 0, 1.4, y1 - y0, W - 0.3, { c: [0.3, 0.32, 0.36], ao: 0 });   // carrello
    C.porta();
  };
  RIC.muletto = (C, s) => {
    const g = G(), lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w;
    C.porta(s.x, s.z, lx ? PI / 2 : 0);
    C.box('metallo', 0, 0.25, -0.15, W - 0.1, 0.85, L - 0.7, { c: GIALLO, ao: 0.35 });
    C.box('metallo', 0, 0.25, -L / 2 + 0.25, W - 0.1, 0.7, 0.5, { c: SCURO, ao: 0.2 });   // contrappeso
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', q[0] * (W / 2 - 0.1), 1.1, q[1] * 0.55 - 0.15, 0.06, s.h - 1.16, 0.06, { c: SCURO, ao: 0 }));
    C.box('metallo', 0, s.h - 0.06, -0.15, W - 0.1, 0.06, 1.2, { c: SCURO, ao: 0 });
    [-0.3, 0.3].forEach(u => C.box('metallo', u, 0.1, L / 2 - 0.45, 0.08, s.h - 0.2, 0.1, { c: [0.3, 0.3, 0.32], ao: 0 }));
    [-0.25, 0.25].forEach(u => C.box('metallo', u, 0.08, L / 2 - 0.3, 0.1, 0.05, 0.6, { c: [0.3, 0.3, 0.32], ao: 0 }));
    [[-1, 0.5], [1, 0.5], [-1, -0.7], [1, -0.7]].forEach(q => C.forma('metallo', g.ruota, mtx(q[0] * (W / 2 - 0.12), 0.25, q[1], 0.2, 0.5, 0.5, PI / 2), [0.14, 0.14, 0.15], { su: 1 }));
    C.porta();
  };
  RIC.bitta = (C, s) => { const g = G(), d = s.r * 2; C.forma('metallo', g.cil, mtx(s.x, 0, s.z, d * 0.8, s.h - 0.1, d * 0.8, 0), [0.25, 0.26, 0.28], { su: 1, ao: 0.4 }); C.forma('metallo', g.cil, mtx(s.x, s.h - 0.12, s.z, d, 0.12, d, 0), [0.22, 0.22, 0.24], { su: 1 }); };

  /* ==================== FABBRICA ==================== */
  RIC.muro_fab = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, sp = lx ? s.d : s.w, e = esterno(s);
    C.box('mattoni', s.x, 0, s.z, s.w, 2.2, s.d, { c: [0.86, 0.6, 0.5], t: 2.4, ao: 0.3 });
    C.box('lamiera', s.x, 2.2, s.z, s.w, s.h - 2.2, s.d, { c: [0.66, 0.7, 0.76], t: 1.6, ao: 0 });
    C.box('cemento', s.x, 2.1, s.z, lx ? s.w : s.w + 0.06, 0.16, lx ? s.d + 0.06 : s.d, { c: [0.7, 0.7, 0.68], ao: 0, sotto: true });
    // finestroni a nastro: chiari dentro (luce del giorno), scuri fuori
    const n = Math.max(1, Math.floor(L / 2.4));
    [-1, 1].forEach(sg => {
      const f = { cx: s.x + e.nx * sg * sp / 2, cz: s.z + e.nz * sg * sp / 2, nx: e.nx * sg, nz: e.nz * sg }, dentro = sg < 0;
      for (let j = 0; j < n; j++) { const u = ((j + 0.5) / n - 0.5) * L; pannello(C, dentro ? 'luce' : 'liscio', f, u, 5.6, L / n - 0.25, 1.6, dentro ? [0.78, 0.82, 0.86] : [0.2, 0.24, 0.28], 0.02, dentro ? [0.9, 0.93, 0.96] : [0.32, 0.36, 0.4]); }
    });
  };
  RIC.tetto_fab = (C, s) => {
    C.box('lamiera', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.62, 0.64, 0.68], t: 1.6, ao: 0 });
    piatto(C, 'lamiera', s.x0, s.x1, s.z0, s.z1, s.y0, [0.5, 0.52, 0.55], true, [s.x0 / 1.6, s.z0 / 1.6, s.x1 / 1.6, s.z1 / 1.6]);
    // lucernari a nastro e travi reticolari sotto il tetto
    for (let x = s.x0 + 3; x < s.x1 - 1; x += 6) { piatto(C, 'luce', x - 0.7, x + 0.7, s.z0 + 1, s.z1 - 1, s.y0 - 0.01, [0.86, 0.9, 0.94], true); }
    for (let x = s.x0 + 6; x < s.x1 - 0.5; x += 6) { C.box('metallo', x, s.y0 - 0.12, s.z, 0.14, 0.12, s.d, { c: [0.4, 0.42, 0.45], ao: 0, sotto: true }); C.box('metallo', x, s.y0 - 0.7, s.z, 0.12, 0.1, s.d, { c: [0.4, 0.42, 0.45], ao: 0, sotto: true }); for (let z = s.z0 + 1; z < s.z1 - 1; z += 2.4) asta(C, 'metallo', [x, s.y0 - 0.6, z], [x, s.y0 - 0.12, z + 1.2], 0.03, [0.4, 0.42, 0.45]); }
    for (let x = s.x0 + 3; x < s.x1 - 1; x += 6) for (let z = s.z0 + 4; z < s.z1 - 2; z += 8) { C.box('metallo', x, s.y0 - 0.9, z, 0.5, 0.18, 0.5, { c: SCURO, ao: 0 }); piatto(C, 'luce', x - 0.22, x + 0.22, z - 0.22, z + 0.22, s.y0 - 0.91, [1, 0.96, 0.84], true); }
  };
  RIC.passerella = (C, s) => {
    C.box('metallo', s.x, s.y0, s.z, s.w, s.h, s.d, { c: [0.5, 0.5, 0.5], mCima: 'griglia', cima: [1, 1, 1], t: 1, ao: 0 });
    piatto(C, 'griglia', s.x0, s.x1, s.z0, s.z1, s.y0, [0.5, 0.5, 0.5], true, [s.x0, s.z0, s.x1, s.z1]);
    const lx = s.w >= s.d;
    [-1, 1].forEach(sg => C.box('metallo', lx ? s.x : s.x + sg * (s.w / 2 - 0.06), s.y0 - 0.22, lx ? s.z + sg * (s.d / 2 - 0.06) : s.z, lx ? s.w : 0.12, 0.22, lx ? 0.12 : s.d, { c: GIALLO, ao: 0, sotto: true }));
  };
  RIC.macchinario = (C, s) => {
    const g = G(), col = pick([[0.34, 0.5, 0.44], [0.4, 0.44, 0.52], [0.56, 0.5, 0.3]], s.i, 1);
    C.box('metallo', s.x, 0, s.z, s.w, 0.25, s.d, { c: SCURO, ao: 0 });
    C.box('metallo', s.x, 0.25, s.z, s.w - 0.1, s.h - 0.55, s.d - 0.1, { c: col, t: 1.2, ao: 0.35 });
    C.box('metallo', s.x - s.w * 0.15, s.h - 0.3, s.z, s.w * 0.6, 0.3, s.d * 0.7, { c: per(col, 0.8), ao: 0 });
    C.forma('metallo', g.cil8, mtx(s.x + s.w / 2 - 0.25, 0.25, s.z + s.d / 2 - 0.25, 0.22, s.h - 0.25, 0.22, 0), ACCIAIO, { su: 1 });
    const f = faccia(s, 0); pannello(C, 'metallo', f, -s.w * 0.2, 0.9, 0.7, 0.5, [0.2, 0.22, 0.24], 0.02);
    [[0.2, 1.0, 0.3], [1, 0.3, 0.2], [1, 0.8, 0.2]].forEach((c, k) => pannello(C, 'luce', f, -s.w * 0.2 - 0.2 + k * 0.2, 1.2, 0.08, 0.08, c, 0.03));
    for (let k = 0; k < 6; k++) pannello(C, 'metallo', faccia(s, 1), -s.w / 2 + 0.3 + k * (s.w - 0.6) / 5, 0.28, 0.14, 0.12, k % 2 ? SCURO : GIALLO, 0.01);
  };
  RIC.serbatoio = (C, s) => {
    const g = G(), d = s.r * 2;
    C.forma('metallo', g.cil, mtx(s.x, 0, s.z, d, s.h - s.r * 0.35, d, 0), [0.86, 0.87, 0.85], { su: 3, ao: 0.3 });
    C.forma('metallo', g.sfera, mtx(s.x, s.h - s.r * 0.7, s.z, d, s.r * 0.7, d, 0), [0.82, 0.83, 0.81], { su: 2 });
    for (let k = 1; k < 4; k++) C.forma('metallo', g.cil, mtx(s.x, (s.h - 0.6) * k / 4, s.z, d * 1.02, 0.08, d * 1.02, 0), [0.55, 0.56, 0.58], { su: 3, sv: 0.05 });
    C.forma('metallo', g.cil, mtx(s.x, 0, s.z, d * 1.02, 0.3, d * 1.02, 0), [0.35, 0.36, 0.38], { su: 3 });
  };
  RIC.scaffale = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, campate = Math.max(1, Math.round(L / 2.5)), livelli = [0.12, 1.12, 2.12, s.h - 0.08];
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    for (let k = 0; k <= campate; k++) { const u = -L / 2 + 0.05 + (L - 0.1) * k / campate; [-1, 1].forEach(q => C.box('metallo', u, 0, q * (W / 2 - 0.05), 0.08, s.h, 0.08, { c: [0.9, 0.42, 0.12], ao: 0 })); }
    livelli.forEach(y => [-1, 1].forEach(q => C.box('metallo', 0, y - 0.08, q * (W / 2 - 0.05), L, 0.08, 0.06, { c: [0.2, 0.36, 0.62], ao: 0 })));
    livelli.slice(0, 3).forEach((y, li) => { for (let k = 0; k < campate * 2; k++) { const id = s.i * 37 + li * 7 + k, u = -L / 2 + (k + 0.5) * L / (campate * 2), hb = 0.55 + h(id) * 0.35; C.box(h(id, 2) < 0.6 ? 'legno' : 'sacco', u, y, 0, L / (campate * 2) - 0.12, hb, W - 0.15, { c: h(id, 2) < 0.6 ? [0.8, 0.62, 0.42] : [0.9, 0.86, 0.78], t: 1, ao: 0.3 }); } });
    C.porta();
  };
  RIC.nastro = (C, s) => {
    const g = G(), lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    for (let u = -L / 2 + 0.3; u <= L / 2 - 0.3 + 1e-6; u += (L - 0.6) / 4) [-1, 1].forEach(q => C.box('metallo', u, 0, q * (W / 2 - 0.1), 0.08, s.h - 0.25, 0.08, { c: SCURO, ao: 0 }));
    C.box('metallo', 0, s.h - 0.3, 0, L, 0.2, W - 0.1, { c: [0.6, 0.62, 0.64], ao: 0, sotto: true });
    C.box('metallo', 0, s.h - 0.1, 0, L - 0.1, 0.06, W - 0.3, { c: [0.12, 0.12, 0.13], ao: 0 });
    [-1, 1].forEach(q => C.box('metallo', 0, s.h - 0.12, q * (W / 2 - 0.05), L, 0.12, 0.1, { c: GIALLO, ao: 0 }));
    C.porta();
  };

  /* ==================== quello che c'e' intorno ==================== */
  // palazzi semplici fuori dal campo, con le finestre (accese di sera)
  function quartiere(C, mp, R, o) {
    const A = mp.AX, Z = mp.AZ, notte = o.notte;
    const blocco = (x, z, w, d, hh, i) => {
      const s = { i, x, z, w, d, h: hh, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
      C.box(i % 3 ? 'intonaco' : 'mattoni', x, 0, z, w, hh, d, { c: notte ? per(pick(MURI, i, 1), 0.8) : pick([[0.95, 0.9, 0.82], [0.86, 0.84, 0.8], [0.92, 0.82, 0.72], [0.8, 0.82, 0.86]], i, 1), t: 3, ao: 0.25, mCima: 'cemento', cima: [0.5, 0.5, 0.52] });
      for (let k = 0; k < 4; k++) {
        const f = faccia(s, k); if (-(f.cx * f.nx + f.cz * f.nz) < -(Math.abs(f.cx) + Math.abs(f.cz)) * 0.2) continue;   // solo le facce verso il campo
        const n = Math.max(1, Math.floor(f.L / 3)), pi = Math.floor(hh / 3.2);
        for (let p = 0; p < pi; p++) for (let j = 0; j < n; j++) {
          const r = h(i * 13 + k * 7 + j, p), u = ((j + 0.5) / n - 0.5) * (f.L - 1.5);
          if (notte) pannello(C, r < 0.5 ? 'luce' : 'liscio', f, u, p * 3.2 + 1.2, 1.2, 1.4, r < 0.3 ? CALDA : r < 0.5 ? per(FREDDA, 0.8) : [0.08, 0.08, 0.12], 0.03);
          else C.decal(r < 0.7 ? 'finestra0' : 'finestra3', f.cx, f.cz, f.nx, f.nz, u, p * 3.2 + 1.0, 1.15, 1.55, 0.03);
        }
        if (notte && h(i, k + 40) < 0.5) pannello(C, 'luce', f, 0, Math.min(hh - 2, 6 + h(i, k) * 8), Math.min(f.L - 2, 5), 0.8, NEON[(i + k) % NEON.length], 0.05);
      }
    };
    let id = 900;
    const fila = (lungoX, sg) => {
      const L = lungoX ? A + 14 : Z + 2, bordo = (lungoX ? Z : A) + (o.stacco || 4);
      for (let u = -L; u < L;) { const w = 7 + R() * 6, d = 8 + R() * 5, hh = o.hMin + R() * (o.hMax - o.hMin), c = sg * (bordo + d / 2); if (lungoX) blocco(u + w / 2, c, w, d, hh, id++); else blocco(c, u + w / 2, d, w, hh, id++); u += w + 0.4 + R() * 2; }
    };
    (o.lati || [[true, -1], [true, 1], [false, -1], [false, 1]]).forEach(q => fila(q[0], q[1]));
  }
  // recinto basso tutto intorno al campo
  function recinto(C, mp, col) {
    const A = mp.AX, Z = mp.AZ;
    [[0, -Z - 0.15, 2 * A + 0.6, 0.3], [0, Z + 0.15, 2 * A + 0.6, 0.3], [-A - 0.15, 0, 0.3, 2 * Z], [A + 0.15, 0, 0.3, 2 * Z]].forEach(q => C.box('cemento', q[0], 0, q[1], q[2], 0.6, q[3], { c: col, t: 2, ao: 0.3 }));
  }
  SC.CONTORNI.hotel = (C, mp, ar, R) => {
    recinto(C, mp, [0.8, 0.78, 0.74]);
    quartiere(C, mp, R, { hMin: 9, hMax: 22, stacco: 6 });
    // viale alberato davanti alle due terrazze
    for (let z = -26; z <= 26; z += 6.5) [-1, 1].forEach(sg => RIC.albero(C, { i: 700 + z * 3 + sg, t: 'c', x: sg * (mp.AX + 3), z, r: 0.45, h: 6.5 }, mp));
  };
  SC.CONTORNI.neon = (C, mp, ar, R) => {
    recinto(C, mp, [0.3, 0.3, 0.34]);
    quartiere(C, mp, R, { hMin: 14, hMax: 42, stacco: 5, notte: true });
  };
  SC.CONTORNI.porto = (C, mp, ar, R) => {
    const A = mp.AX, Z = mp.AZ;
    // il mare a nord, oltre la banchina
    C.box('cemento', 0, -1.4, -Z - 0.6, 2 * A + 40, 1.4, 1.2, { c: [0.66, 0.64, 0.6], t: 2, ao: 0.4 });
    piatto(C, 'liscio', -400, 400, -420, -Z - 1.2, 0.03, [0.16, 0.3, 0.36]);   // sopra al terreno, se no il piano grande lo copre
    for (let x = -A; x <= A; x += 4) C.forma('metallo', G().cil, mtx(x, -0.7, -Z - 1.25, 0.5, 0.7, 0.5, 0), [0.18, 0.18, 0.2], { su: 1 });   // parabordi
    // navi alla fonda e gru lontane
    [[-60, -90, 70, 14, 10], [80, -140, 110, 18, 14], [-170, -200, 90, 16, 12]].forEach((n, i) => {
      C.box('metallo', n[0], -0.9, n[1], n[2], n[4], n[3], { c: pick(TINTE, i + 2), t: 4, ao: 0.4 });
      for (let k = 0; k < 6; k++) C.box('lamiera', n[0] - n[2] * 0.35 + k * n[2] * 0.12, n[4] - 0.9, n[1], n[2] * 0.1, 2.6 * (1 + (k % 2)), n[3] * 0.8, { c: pick(TINTE, i * 7 + k), t: 1.5, ao: 0.2 });
      C.box('intonaco', n[0] + n[2] * 0.38, n[4] - 0.9, n[1], n[2] * 0.12, 9, n[3] * 0.7, { c: [0.92, 0.92, 0.9], t: 3, ao: 0.2 });
    });
    for (let k = 0; k < 4; k++) { const x = -90 + k * 60, z = -Z - 6; C.box('metallo', x, 0, z, 1.2, 30, 1.2, { c: GIALLO, ao: 0.2 }); C.box('metallo', x, 30, z - 12, 1.4, 1.4, 30, { c: GIALLO, ao: 0 }); }
    quartiere(C, mp, R, { hMin: 6, hMax: 12, stacco: 5, lati: [[true, 1], [false, -1], [false, 1]] });
  };
  SC.CONTORNI.fabbrica = (C, mp, ar, R) => {
    recinto(C, mp, [0.7, 0.7, 0.68]);
    quartiere(C, mp, R, { hMin: 6, hMax: 14, stacco: 5 });
    // ciminiere
    [[-50, -40], [62, 35]].forEach((p, i) => { C.forma('mattoni', G().cil, mtx(p[0], 0, p[1], 3, 38, 3, 0), [0.8, 0.5, 0.4], { su: 3, sv: 8 }); C.forma('metallo', G().cil, mtx(p[0], 36, p[1], 3.2, 1.2, 3.2, 0), [0.3, 0.3, 0.32], { su: 2 }); });
  };
})();
