/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le superfici (texture disegnate da codice).
   Terra, asfalto, selciato, ghiaia, erba, intonaco, mattoni, cemento, legno,
   lamiera, metallo, tegole, sacchi, roccia, foglie e un foglio di "decalcomanie"
   (finestre, porte, scritte a stampino, crepe, buchi). Niente immagini da scaricare.
   Ogni texture si ripete senza giunte e ha il rilievo dipinto dentro (luce dall'alto
   a sinistra): cosi' basta un materiale leggero, senza mappe delle normali.
   B3.FronteTex.prendi(nome) -> texture (si creano una volta e si riusano)
   B3.FronteTex.RITAGLI      -> dove sta ogni decalcomania nel foglio (u0, v0, u1, v1)
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, RG = B.FronteRegole, PI = Math.PI;
  if (!RG) return;
  const S = 512, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const rgba = (r, g, b, a) => 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + (a === undefined ? 1 : a) + ')';

  /* ---------- tre campi di rumore che si ripetono, usati da tutte le texture ---------- */
  let NZ = null;
  function campi() {
    if (NZ) return NZ;
    const R = RG.caso(4711);
    const fbm = (f0, ott) => {
      const out = new Float32Array(S * S); let amp = 1, tot = 0;
      for (let o = 0; o < ott; o++) {
        const n = f0 << o, g = new Float32Array(n * n), k = n / S; for (let i = 0; i < g.length; i++) g[i] = R();
        for (let y = 0; y < S; y++) {
          const fy = y * k, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = (y0 % n) * n, r1 = ((y0 + 1) % n) * n;
          for (let x = 0; x < S; x++) {
            const fx = x * k, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % n;
            const a = g[r0 + x0], b = g[r0 + x1], c = g[r1 + x0], d = g[r1 + x1];
            out[y * S + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
          }
        }
        tot += amp; amp *= 0.55;
      }
      for (let i = 0; i < out.length; i++) out[i] = clamp((out[i] / tot - 0.5) * 2.1 + 0.5, 0, 1);
      return out;
    };
    const g = new Float32Array(S * S); for (let i = 0; i < g.length; i++) g[i] = R();
    return (NZ = { a: fbm(4, 5), b: fbm(16, 4), g });
  }

  /* ---------- una texture: fondo a macchie + disegno + rilievo ----------
     o = { seme, s (lato), c0, c1 (colori tra cui sfuma il fondo), ka, kb, kg (peso di macchie grandi, medie e grana),
           disegna(x, R, s) colore sopra il fondo, rilievo(x, R, s) altezze in grigio (128 = piano), forza, cavo } */
  function crea(o) {
    const s = o.s || S, [cv, x] = B.tela(s, s), n = campi(), R = RG.caso(o.seme || 1), k = S / s;
    const im = x.createImageData(s, s), d = im.data, c0 = o.c0, c1 = o.c1, ka = o.ka === undefined ? 1 : o.ka, kb = o.kb === undefined ? 0.6 : o.kb, kg = o.kg === undefined ? 0.2 : o.kg;
    for (let y = 0, i = 0; y < s; y++) for (let xx = 0; xx < s; xx++, i += 4) {
      const j = ((y * k) | 0) * S + ((xx * k) | 0), t = clamp((n.a[j] - 0.5) * ka + (n.b[j] - 0.5) * kb + 0.5, 0, 1), gr = 1 + (n.g[j] - 0.5) * kg;
      d[i] = (c0[0] + (c1[0] - c0[0]) * t) * gr; d[i + 1] = (c0[1] + (c1[1] - c0[1]) * t) * gr; d[i + 2] = (c0[2] + (c1[2] - c0[2]) * t) * gr; d[i + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    if (o.disegna) o.disegna(x, R, s);
    if (o.rilievo) {
      const [, hx] = B.tela(s, s); hx.fillStyle = '#808080'; hx.fillRect(0, 0, s, s); o.rilievo(hx, R, s);
      const H = hx.getImageData(0, 0, s, s).data, im2 = x.getImageData(0, 0, s, s), e = im2.data, f = (o.forza || 1) / 255, cavo = o.cavo || 0;
      for (let y = 0, i = 0; y < s; y++) {
        const ya = ((y + s - 1) % s) * s, yb = ((y + 1) % s) * s;
        for (let xx = 0; xx < s; xx++, i += 4) {
          const a = H[(ya + (xx + s - 1) % s) * 4], b = H[(yb + (xx + 1) % s) * 4], h = H[i];
          const m = (1 + (a - b) * f) * (1 - cavo + cavo * h / 128);
          e[i] = clamp(e[i] * m, 0, 255); e[i + 1] = clamp(e[i + 1] * m, 0, 255); e[i + 2] = clamp(e[i + 2] * m, 0, 255);
        }
      }
      x.putImageData(im2, 0, 0);
    }
    const t = B.tex(cv, true); t.anisotropy = 4; return t;
  }
  // disegna la stessa cosa anche oltre i bordi, cosi' la texture si ripete senza giunte
  function giro(s, px, py, r, f) { for (let dx = -s; dx <= s; dx += s) for (let dy = -s; dy <= s; dy += s) { const X = px + dx, Y = py + dy; if (X > -r && X < s + r && Y > -r && Y < s + r) f(X, Y); } }
  function macchia(x, s, px, py, r, col) { giro(s, px, py, r, (X, Y) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); }); }
  function crepa(x, R, s, px, py, lung, col, largo) {
    x.strokeStyle = col; x.lineWidth = largo || 1; x.lineCap = 'round'; let a = R() * PI * 2;
    giro(s, px, py, lung, (X, Y) => { const R2 = RG.caso((px * 31 + py * 17) | 0); let ax = a, cx = X, cy = Y; x.beginPath(); x.moveTo(cx, cy); for (let i = 0; i < lung / 5; i++) { ax += (R2() - 0.5) * 1.3; cx += Math.cos(ax) * 5; cy += Math.sin(ax) * 5; x.lineTo(cx, cy); if (R2() < 0.12) { x.moveTo(cx, cy); const bx = cx + Math.cos(ax + 1) * 9, by = cy + Math.sin(ax + 1) * 9; x.lineTo(bx, by); x.moveTo(cx, cy); } } x.stroke(); });
  }
  function sassi(x, R, s, n, r0, r1, col) { for (let i = 0; i < n; i++) { const px = R() * s, py = R() * s, r = r0 + R() * (r1 - r0), c = col(R); giro(s, px, py, r, (X, Y) => { x.fillStyle = c; x.beginPath(); x.ellipse(X, Y, r, r * (0.6 + R() * 0.4), R() * PI, 0, 7); x.fill(); }); } }
  function colature(x, R, s, n, col) { for (let i = 0; i < n; i++) { const px = R() * s, w = 3 + R() * 10, h = s * (0.15 + R() * 0.5), y0 = R() * s; giro(s, px, y0, h, (X, Y) => { const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(X - w / 2, Y, w, h); }); } }

  /* file di mattoni o pietre: chiama f(x0, y0, w, h, riga, colonna) */
  function corsi(s, righe, perRiga, f) { const h = s / righe, w = s / perRiga; for (let r = 0; r < righe; r++) for (let c = -1; c < perRiga; c++) f(c * w + (r % 2) * w / 2, r * h, w, h, r, c); }

  const RICETTE = {
    terra: () => crea({ seme: 11, c0: [86, 71, 54], c1: [139, 118, 90], ka: 1.2, kb: 0.8, kg: 0.28,
      disegna(x, R, s) { sassi(x, R, s, 260, 1.2, 3.6, r => { const v = 95 + r() * 70; return rgba(v, v * 0.93, v * 0.82, 0.85); }); for (let i = 0; i < 14; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 50, rgba(60, 46, 34, 0.22)); },
      rilievo(x, R, s) { sassi(x, R, s, 260, 1.5, 4, () => '#c8c8c8'); for (let i = 0; i < 500; i++) { x.fillStyle = R() < 0.5 ? '#6a6a6a' : '#969696'; x.fillRect(R() * s, R() * s, 2 + R() * 3, 2 + R() * 2); } }, forza: 0.9 }),
    asfalto: () => crea({ seme: 12, c0: [58, 58, 60], c1: [84, 83, 82], ka: 0.9, kb: 0.5, kg: 0.5,
      disegna(x, R, s) {
        for (let i = 0; i < 5; i++) { x.fillStyle = rgba(40, 40, 42, 0.35); const w = 60 + R() * 120, h = 40 + R() * 90, px = R() * s, py = R() * s; giro(s, px, py, 200, (X, Y) => x.fillRect(X, Y, w, h)); }
        for (let i = 0; i < 9; i++) crepa(x, R, s, R() * s, R() * s, 90 + R() * 160, rgba(20, 20, 22, 0.8), 1.6);
        sassi(x, R, s, 700, 0.5, 1.4, r => { const v = 110 + r() * 60; return rgba(v, v, v, 0.5); });
        for (let i = 0; i < 6; i++) macchia(x, s, R() * s, R() * s, 25 + R() * 45, rgba(25, 24, 26, 0.3));
      },
      rilievo(x, R, s) { for (let i = 0; i < 9; i++) crepa(x, RG.caso(12), s, R() * s, R() * s, 90 + R() * 160, '#404040', 2.5); }, forza: 0.6 }),
    selciato: () => crea({ seme: 13, c0: [92, 86, 76], c1: [128, 120, 106], ka: 0.7, kb: 0.5, kg: 0.22,
      disegna(x, R, s) {
        x.fillStyle = rgba(48, 43, 36, 1); x.fillRect(0, 0, s, s);
        corsi(s, 10, 6, (px, py, w, h) => { const v = 98 + R() * 46, k = R(); x.fillStyle = rgba(v * (1 + k * 0.06), v * 0.95, v * (0.86 - k * 0.06), 1); B.rr(x, px + 2 + R() * 2, py + 2 + R() * 2, w - 4 - R() * 3, h - 4 - R() * 3, 5 + R() * 5); x.fill(); });
        for (let i = 0; i < 2600; i++) { const v = R() < 0.5 ? 30 : 200; x.fillStyle = rgba(v, v, v, 0.07); x.fillRect(R() * s, R() * s, 2 + R() * 3, 2 + R() * 3); }
        for (let i = 0; i < 12; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 60, rgba(40, 34, 26, 0.3));
        x.fillStyle = rgba(86, 98, 52, 0.5); for (let i = 0; i < 200; i++) { const r = (R() * 10 | 0) * s / 10; x.fillRect(R() * s, r + R() * 3 - 1, 3 + R() * 9, 2 + R() * 2); }
      },
      rilievo(x, R, s) { x.fillStyle = '#383838'; x.fillRect(0, 0, s, s); const R2 = RG.caso(13); corsi(s, 10, 6, (px, py, w, h) => { R2(); R2(); const g = x.createLinearGradient(px, py, px + w, py + h); g.addColorStop(0, '#9a9a9a'); g.addColorStop(0.5, '#b4b4b4'); g.addColorStop(1, '#9a9a9a'); x.fillStyle = g; B.rr(x, px + 3, py + 3, w - 6, h - 6, 7); x.fill(); }); }, forza: 1.1, cavo: 0.25 }),
    ghiaia: () => crea({ seme: 14, c0: [104, 92, 76], c1: [150, 134, 110], ka: 1.0, kb: 0.7, kg: 0.3,
      disegna(x, R, s) { sassi(x, R, s, 1500, 1.5, 4.5, r => { const v = 100 + r() * 85, k = r(); return rgba(v, v * (0.9 + k * 0.06), v * (0.76 + k * 0.12), 0.95); }); },
      rilievo(x, R, s) { sassi(x, R, s, 1500, 1.5, 4.5, r => { const v = 150 + r() * 70; return rgba(v, v, v, 1); }); }, forza: 0.8, cavo: 0.3 }),
    erba: () => crea({ seme: 15, c0: [60, 68, 38], c1: [104, 106, 60], ka: 1.2, kb: 0.9, kg: 0.3,
      disegna(x, R, s) {
        for (let i = 0; i < 5200; i++) { const px = R() * s, py = R() * s, l = 4 + R() * 9, a = -PI / 2 + (R() - 0.5) * 1.6, v = R(); x.strokeStyle = rgba(58 + v * 78, 68 + v * 62, 32 + v * 36, 0.6); x.lineWidth = 1 + R(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
        for (let i = 0; i < 16; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 46, rgba(120, 104, 62, 0.22));
        for (let i = 0; i < 10; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 40, rgba(34, 48, 22, 0.28));
      } }),
    intonaco: () => crea({ seme: 16, c0: [176, 168, 152], c1: [216, 208, 190], ka: 1.0, kb: 0.4, kg: 0.1,
      disegna(x, R, s) {
        // toppe dove l'intonaco e' caduto e si vedono i mattoni
        for (let t = 0; t < 3; t++) {
          const px = R() * s, py = R() * s, r = 22 + R() * 34, lati = 9, pt = []; for (let i = 0; i < lati; i++) { const a = i / lati * PI * 2, rr = r * (0.55 + R() * 0.6); pt.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.75]); }
          giro(s, px, py, r * 1.3, (X, Y) => {
            x.save(); x.beginPath(); pt.forEach((p, i) => i ? x.lineTo(X + p[0], Y + p[1]) : x.moveTo(X + p[0], Y + p[1])); x.closePath(); x.clip();
            x.fillStyle = '#4a3a30'; x.fillRect(X - r * 1.3, Y - r * 1.3, r * 2.6, r * 2.6);
            const R2 = RG.caso(t * 7 + 3); for (let ry = -6; ry < 6; ry++) for (let cx = -5; cx < 5; cx++) { const v = R2(); x.fillStyle = rgba(112 + v * 32, 74 + v * 20, 58 + v * 16, 1); x.fillRect(X + cx * 22 + (ry & 1) * 11 + 1, Y + ry * 9 + 1, 20, 7); }
            x.restore();
            x.strokeStyle = rgba(250, 246, 235, 0.5); x.lineWidth = 2; x.beginPath(); pt.forEach((p, i) => i ? x.lineTo(X + p[0] + 1, Y + p[1] + 1.5) : x.moveTo(X + p[0] + 1, Y + p[1] + 1.5)); x.closePath(); x.stroke();
            x.strokeStyle = rgba(40, 32, 26, 0.55); x.lineWidth = 1.5; x.beginPath(); pt.forEach((p, i) => i ? x.lineTo(X + p[0], Y + p[1]) : x.moveTo(X + p[0], Y + p[1])); x.closePath(); x.stroke();
          });
        }
        for (let i = 0; i < 10; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 70, rgba(96, 84, 66, 0.2));
        colature(x, R, s, 22, rgba(70, 62, 50, 0.22));
        for (let i = 0; i < 7; i++) crepa(x, R, s, R() * s, R() * s, 60 + R() * 120, rgba(50, 44, 38, 0.6), 1.1);
        for (let i = 0; i < 26; i++) { const px = R() * s, py = R() * s, r = 1.5 + R() * 2.5; x.fillStyle = rgba(30, 26, 24, 0.85); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
      } }),
    mattoni: () => crea({ seme: 17, c0: [104, 78, 66], c1: [128, 96, 80], ka: 0.8, kb: 0.4, kg: 0.15,
      disegna(x, R, s) {
        x.fillStyle = rgba(120, 112, 100, 1); x.fillRect(0, 0, s, s);
        corsi(s, 16, 4, (px, py, w, h) => { const v = R(), k = R(); if (k < 0.04) { x.fillStyle = rgba(46, 36, 30, 1); x.fillRect(px + 2, py + 2, w - 4, h - 4); return; } x.fillStyle = k < 0.2 ? rgba(84 + v * 24, 66 + v * 16, 58 + v * 12, 1) : k > 0.9 ? rgba(132 + v * 20, 112 + v * 16, 96 + v * 14, 1) : rgba(108 + v * 34, 78 + v * 22, 64 + v * 18, 1); x.fillRect(px + 2, py + 2, w - 3.5, h - 3.5); });
        for (let i = 0; i < 3000; i++) { const v = R() < 0.5 ? 20 : 230; x.fillStyle = rgba(v, v, v, 0.06); x.fillRect(R() * s, R() * s, 2 + R() * 4, 2 + R() * 2); }
        for (let i = 0; i < 10; i++) macchia(x, s, R() * s, R() * s, 40 + R() * 60, rgba(36, 28, 24, 0.25));
        for (let i = 0; i < 6; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 50, rgba(200, 196, 186, 0.16));
        colature(x, R, s, 10, rgba(40, 32, 28, 0.2));
      },
      rilievo(x, R, s) { x.fillStyle = '#505050'; x.fillRect(0, 0, s, s); x.fillStyle = '#a8a8a8'; corsi(s, 16, 4, (px, py, w, h) => x.fillRect(px + 2, py + 2, w - 3.5, h - 3.5)); }, forza: 0.9, cavo: 0.15 }),
    cemento: () => crea({ seme: 18, c0: [118, 116, 110], c1: [158, 155, 147], ka: 1.0, kb: 0.5, kg: 0.16,
      disegna(x, R, s) {
        for (let i = 0; i < 12; i++) macchia(x, s, R() * s, R() * s, 40 + R() * 70, rgba(70, 66, 58, 0.2));
        colature(x, R, s, 18, rgba(56, 52, 46, 0.22)); colature(x, R, s, 5, rgba(120, 76, 44, 0.2));
        x.strokeStyle = rgba(60, 58, 54, 0.6); x.lineWidth = 2; [0, s / 2].forEach(v => { x.beginPath(); x.moveTo(0, v + 1); x.lineTo(s, v + 1); x.stroke(); }); x.beginPath(); x.moveTo(1, 0); x.lineTo(1, s); x.stroke();
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const px = (c + 0.5) * s / 4, py = (r + 0.5) * s / 2; x.fillStyle = rgba(50, 48, 46, 0.7); x.beginPath(); x.arc(px, py, 4, 0, 7); x.fill(); }
        for (let i = 0; i < 5; i++) crepa(x, R, s, R() * s, R() * s, 60 + R() * 120, rgba(40, 38, 36, 0.6), 1.2);
        for (let i = 0; i < 30; i++) { const px = R() * s, py = R() * s, r = 2 + R() * 5; x.fillStyle = rgba(70, 68, 64, 0.6); x.beginPath(); x.ellipse(px, py, r, r * 0.7, R() * 3, 0, 7); x.fill(); }
      },
      rilievo(x, R, s) { x.strokeStyle = '#404040'; x.lineWidth = 3; [0, s / 2].forEach(v => { x.beginPath(); x.moveTo(0, v + 1); x.lineTo(s, v + 1); x.stroke(); }); for (let i = 0; i < 400; i++) { x.fillStyle = R() < 0.5 ? '#707070' : '#909090'; x.fillRect(R() * s, R() * s, 2 + R() * 4, 2 + R() * 3); } }, forza: 0.7 }),
    legno: () => crea({ seme: 19, c0: [108, 84, 56], c1: [150, 122, 84], ka: 0.5, kb: 0.4, kg: 0.14,
      disegna(x, R, s) {
        const n = 4, h = s / n;
        for (let r = 0; r < n; r++) {
          const v = R(); x.fillStyle = rgba(60 + v * 50, 44 + v * 40, 26 + v * 26, 0.28); x.fillRect(0, r * h, s, h);
          for (let i = 0; i < 70; i++) { const py = r * h + 3 + R() * (h - 6), px = R() * s, l = 40 + R() * 200; x.strokeStyle = rgba(R() < 0.6 ? 58 : 190, R() < 0.5 ? 42 : 150, 24, 0.22); x.lineWidth = 0.8 + R(); giro(s, px, py, l, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.bezierCurveTo(X + l * 0.3, Y + R() * 4 - 2, X + l * 0.6, Y + R() * 4 - 2, X + l, Y); x.stroke(); }); }
          if (R() < 0.7) { const px = R() * s, py = r * h + h / 2; x.fillStyle = rgba(60, 40, 24, 0.6); x.beginPath(); x.ellipse(px, py, 9, 5, 0, 0, 7); x.fill(); x.strokeStyle = rgba(40, 28, 18, 0.5); x.beginPath(); x.ellipse(px, py, 14, 8, 0, 0, 7); x.stroke(); }
          x.fillStyle = rgba(26, 20, 14, 0.9); x.fillRect(0, r * h, s, 3);
          [s * 0.02, s * 0.5].forEach(px => { [0.25, 0.75].forEach(f => { x.fillStyle = rgba(40, 38, 40, 0.9); x.beginPath(); x.arc(px + 6, r * h + h * f, 2.6, 0, 7); x.fill(); }); });
        }
        for (let i = 0; i < 8; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 50, rgba(40, 30, 20, 0.22));
      },
      rilievo(x, R, s) { const n = 4, h = s / n; for (let r = 0; r < n; r++) { x.fillStyle = '#404040'; x.fillRect(0, r * h, s, 4); } }, forza: 0.9 }),
    lamiera: () => crea({ seme: 20, c0: [142, 144, 146], c1: [176, 178, 178], ka: 0.8, kb: 0.4, kg: 0.1,
      disegna(x, R, s) {
        for (let i = 0; i < 14; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 60, rgba(120, 66, 34, 0.42));
        colature(x, R, s, 26, rgba(110, 60, 30, 0.3)); colature(x, R, s, 12, rgba(40, 36, 34, 0.25));
        for (let i = 0; i < 300; i++) { x.fillStyle = rgba(96, 50, 28, 0.5); x.fillRect(R() * s, R() * s, 1 + R() * 4, 1 + R() * 5); }
        x.fillStyle = rgba(30, 28, 28, 0.55); x.fillRect(0, 0, s, 3); for (let c = 0; c < 8; c++) { x.beginPath(); x.arc((c + 0.5) * s / 8, 10, 2.5, 0, 7); x.fill(); }
      },
      rilievo(x, R, s) { const n = 16, w = s / n; for (let c = 0; c < n; c++) { const g = x.createLinearGradient(c * w, 0, c * w + w, 0); g.addColorStop(0, '#585858'); g.addColorStop(0.5, '#b0b0b0'); g.addColorStop(1, '#585858'); x.fillStyle = g; x.fillRect(c * w, 0, w + 1, s); } }, forza: 0.55, cavo: 0.3 }),
    metallo: () => crea({ seme: 21, c0: [150, 150, 148], c1: [186, 186, 182], ka: 0.9, kb: 0.5, kg: 0.12,
      disegna(x, R, s) {
        for (let i = 0; i < 18; i++) macchia(x, s, R() * s, R() * s, 14 + R() * 46, rgba(112, 60, 30, 0.5));
        for (let i = 0; i < 500; i++) { x.fillStyle = rgba(90, 46, 24, 0.5); x.fillRect(R() * s, R() * s, 1 + R() * 4, 1 + R() * 3); }
        for (let i = 0; i < 90; i++) { const px = R() * s, py = R() * s, l = 10 + R() * 50, a = R() * PI; x.strokeStyle = rgba(225, 225, 220, 0.3); x.lineWidth = 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
        colature(x, R, s, 14, rgba(60, 40, 28, 0.25));
        for (let i = 0; i < 8; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 60, rgba(30, 28, 28, 0.2));
      } }),
    tegole: () => crea({ seme: 22, c0: [112, 62, 46], c1: [150, 88, 62], ka: 1.0, kb: 0.5, kg: 0.16,
      disegna(x, R, s) {
        const righe = 10, per = 12, h = s / righe, w = s / per;
        for (let r = 0; r < righe; r++) for (let c = 0; c < per; c++) { const v = R(), k = R(); x.fillStyle = k < 0.07 ? rgba(60, 46, 40, 0.75) : rgba(110 + v * 60, 60 + v * 36, 44 + v * 24, 0.75); x.fillRect(c * w + 1, r * h, w - 2, h); const g = x.createLinearGradient(c * w, 0, c * w + w, 0); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(0.35, 'rgba(255,240,220,.16)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = g; x.fillRect(c * w, r * h, w, h); }
        for (let r = 0; r < righe; r++) { const g = x.createLinearGradient(0, r * h, 0, r * h + h); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,235,210,.1)'); x.fillStyle = g; x.fillRect(0, r * h, s, h); }
        for (let i = 0; i < 16; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 50, rgba(54, 60, 40, 0.25));
        for (let i = 0; i < 10; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 40, rgba(30, 24, 22, 0.25));
      } }),
    sacco: () => crea({ seme: 23, s: 256, c0: [128, 112, 82], c1: [168, 150, 112], ka: 0.9, kb: 0.6, kg: 0.2,
      disegna(x, R, s) {
        x.strokeStyle = rgba(70, 58, 40, 0.3); x.lineWidth = 1; for (let i = 0; i < s; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(s, i); x.stroke(); }
        x.strokeStyle = rgba(230, 215, 180, 0.16); for (let i = 2; i < s; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, s); x.stroke(); }
        for (let i = 0; i < 8; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 40, rgba(60, 48, 32, 0.3));
        x.fillStyle = rgba(50, 40, 28, 0.5); x.fillRect(0, s / 2 - 1, s, 2); x.fillStyle = rgba(40, 32, 24, 0.5); for (let i = 0; i < s; i += 9) x.fillRect(i, s / 2 - 4, 2, 8);
      } }),
    roccia: () => crea({ seme: 24, c0: [92, 84, 74], c1: [146, 134, 116], ka: 1.3, kb: 0.9, kg: 0.22,
      disegna(x, R, s) {
        for (let i = 0; i < 26; i++) { const py = R() * s, a = (R() - 0.5) * 0.3; x.strokeStyle = rgba(50, 44, 38, 0.3); x.lineWidth = 1 + R() * 3; giro(s, 0, py, s, (X, Y) => { x.beginPath(); x.moveTo(X, Y); x.bezierCurveTo(X + s * 0.3, Y + a * s * 0.5 + 6, X + s * 0.7, Y - a * s * 0.3 - 6, X + s, Y); x.stroke(); }); }
        for (let i = 0; i < 12; i++) crepa(x, R, s, R() * s, R() * s, 80 + R() * 160, rgba(34, 30, 26, 0.7), 1.6);
        for (let i = 0; i < 12; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 60, rgba(60, 66, 40, 0.16));
        sassi(x, R, s, 300, 1, 3, r => { const v = r() < 0.5 ? 60 : 190; return rgba(v, v * 0.95, v * 0.88, 0.25); });
      },
      rilievo(x, R, s) { const R2 = RG.caso(24); for (let i = 0; i < 26; i++) { R2(); R2(); R2(); } for (let i = 0; i < 12; i++) crepa(x, R, s, R() * s, R() * s, 80 + R() * 160, '#383838', 3); for (let i = 0; i < 500; i++) { x.fillStyle = R() < 0.5 ? '#686868' : '#989898'; x.fillRect(R() * s, R() * s, 3 + R() * 7, 2 + R() * 5); } }, forza: 1.0 }),
    foglie: () => crea({ seme: 25, s: 256, c0: [34, 46, 24], c1: [72, 88, 42], ka: 1.2, kb: 0.9, kg: 0.3,
      disegna(x, R, s) { for (let i = 0; i < 1500; i++) { const px = R() * s, py = R() * s, r = 2.5 + R() * 4.5, v = R(), a = R() * PI; giro(s, px, py, r, (X, Y) => { x.fillStyle = rgba(30 + v * 92, 44 + v * 88, 18 + v * 40, 0.9); x.beginPath(); x.ellipse(X, Y, r, r * 0.5, a, 0, 7); x.fill(); x.fillStyle = 'rgba(12,20,8,.3)'; x.beginPath(); x.ellipse(X + 1, Y + 1.6, r, r * 0.4, a, 0, 3.2); x.fill(); }); } } })
  };

  /* ---------- il foglio delle decalcomanie (trasparente) ---------- */
  const RITAGLI = {}, FOGLIO = 1024;
  function ritaglio(nome, px, py, w, h) { RITAGLI[nome] = [(px + 0.5) / FOGLIO, 1 - (py + h - 0.5) / FOGLIO, (px + w - 0.5) / FOGLIO, 1 - (py + 0.5) / FOGLIO, w / h]; }
  function foglio() {
    const s = FOGLIO, [cv, x] = B.tela(s, s), R = RG.caso(77);
    const sporco = (px, py, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = R() < 0.6 ? 20 : 220; x.fillStyle = rgba(v, v, v, a * R()); x.fillRect(px + R() * w, py + R() * h, 2 + R() * 10, 2 + R() * 14); } };
    // --- finestre (160 x 224): cornice di pietra, telaio, vetri; 4 varianti
    const finestra = (nome, px, py, tipo) => {
      const w = 160, h = 224; ritaglio(nome, px, py, w, h);
      x.fillStyle = '#8f887a'; x.fillRect(px, py, w, h); x.fillStyle = '#a9a294'; x.fillRect(px, py, w, 10); x.fillStyle = '#6f695e'; x.fillRect(px, py + h - 14, w, 14); x.fillStyle = '#b8b1a2'; x.fillRect(px, py + h - 16, w, 4);
      const ix = px + 16, iy = py + 16, iw = w - 32, ih = h - 36;
      const g = x.createLinearGradient(ix, iy, ix + iw, iy + ih); g.addColorStop(0, '#0b0d10'); g.addColorStop(1, '#1d2126'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih);
      x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(ix, iy, iw, 12); x.fillRect(ix, iy, 8, ih);   // ombra dello spessore del muro
      if (tipo === 0 || tipo === 1) {   // vetri: interi oppure rotti
        const vg = x.createLinearGradient(ix, iy, ix + iw, iy + ih); vg.addColorStop(0, 'rgba(110,130,150,.75)'); vg.addColorStop(0.5, 'rgba(50,62,76,.8)'); vg.addColorStop(1, 'rgba(84,100,116,.75)');
        for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
          const qx = ix + c * iw / 2, qy = iy + r * ih / 2, qw = iw / 2, qh = ih / 2;
          if (tipo === 1 && R() < 0.75) { x.fillStyle = vg; x.beginPath(); const n = 7; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, rr = (i % 2 ? 0.2 + R() * 0.2 : 0.75) * qw; const X = clamp(qx + qw / 2 + Math.cos(a) * rr * 1.2, qx, qx + qw), Y = clamp(qy + qh / 2 + Math.sin(a) * rr * 1.6, qy, qy + qh); i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); x.rect(qx, qy, qw, qh); x.fill('evenodd'); }
          else if (tipo === 0 || R() < 0.5) { x.fillStyle = vg; x.fillRect(qx, qy, qw, qh); x.fillStyle = 'rgba(210,225,235,.14)'; x.beginPath(); x.moveTo(qx + qw * 0.1, qy + qh); x.lineTo(qx + qw * 0.5, qy); x.lineTo(qx + qw * 0.8, qy); x.lineTo(qx + qw * 0.4, qy + qh); x.fill(); }
        }
        x.fillStyle = '#4b4034'; x.fillRect(ix + iw / 2 - 4, iy, 8, ih); x.fillRect(ix, iy + ih / 2 - 3, iw, 6); x.strokeStyle = '#4b4034'; x.lineWidth = 7; x.strokeRect(ix + 3, iy + 3, iw - 6, ih - 6);
      } else if (tipo === 2) {   // sbarrata con le assi
        for (let i = 0; i < 5; i++) { x.save(); x.translate(ix + iw / 2, iy + 18 + i * (ih - 30) / 4); x.rotate((R() - 0.5) * 0.3); const v = R(); x.fillStyle = rgba(104 + v * 40, 82 + v * 30, 54 + v * 20, 1); x.fillRect(-iw / 2 - 12, -13, iw + 24, 26); x.fillStyle = 'rgba(30,22,14,.5)'; x.fillRect(-iw / 2 - 12, 9, iw + 24, 4); x.fillStyle = 'rgba(255,240,210,.14)'; x.fillRect(-iw / 2 - 12, -13, iw + 24, 3); x.fillStyle = '#2a2622'; [-iw / 2 + 2, iw / 2 - 2].forEach(u => { x.beginPath(); x.arc(u, 0, 2.6, 0, 7); x.fill(); }); x.restore(); }
      } else {   // persiane chiuse, scrostate
        const col = ['#4c5a48', '#5a5648', '#3f4c56'][(R() * 3) | 0];
        [0, 1].forEach(c => { const qx = ix + c * iw / 2 + 1, qw = iw / 2 - 2; x.fillStyle = col; x.fillRect(qx, iy, qw, ih); for (let yy = iy + 6; yy < iy + ih - 4; yy += 9) { x.fillStyle = 'rgba(0,0,0,.42)'; x.fillRect(qx + 5, yy, qw - 10, 3); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(qx + 5, yy + 3, qw - 10, 1.5); } x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 2; x.strokeRect(qx + 1, iy + 1, qw - 2, ih - 2); });
        sporco(ix, iy, iw, ih, 30, 0.25);
      }
      sporco(px, py, w, h, 40, 0.14);
      const cg = x.createLinearGradient(0, py + h - 14, 0, py + h); cg.addColorStop(0, 'rgba(40,34,28,.0)'); cg.addColorStop(1, 'rgba(40,34,28,.5)'); x.fillStyle = cg; x.fillRect(px, py + h - 14, w, 14);
    };
    finestra('finestra0', 0, 0, 0); finestra('finestra1', 162, 0, 1); finestra('finestra2', 324, 0, 2); finestra('finestra3', 486, 0, 3);
    // --- porte (176 x 336)
    const porta = (nome, px, py, tipo) => {
      const w = 176, h = 336; ritaglio(nome, px, py, w, h);
      x.fillStyle = '#857e70'; x.fillRect(px, py, w, h); x.fillStyle = '#a39c8d'; x.fillRect(px, py, w, 12);
      const ix = px + 16, iy = py + 18, iw = w - 32, ih = h - 18;
      if (tipo === 0) {   // legno a doghe
        const v0 = 70 + R() * 20; for (let c = 0; c < 5; c++) { const v = v0 + R() * 16; x.fillStyle = rgba(v * 1.2, v * 0.95, v * 0.62, 1); x.fillRect(ix + c * iw / 5, iy, iw / 5, ih); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(ix + c * iw / 5, iy, 2, ih); }
        x.fillStyle = '#2c2a2a'; [0.16, 0.84].forEach(f => x.fillRect(ix, iy + ih * f - 5, iw, 10)); x.fillStyle = '#b5a16a'; x.beginPath(); x.arc(ix + iw - 16, iy + ih * 0.52, 6, 0, 7); x.fill();
      } else if (tipo === 1) {   // ferro verniciato
        x.fillStyle = '#4f5a50'; x.fillRect(ix, iy, iw, ih); x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 3; x.strokeRect(ix + 10, iy + 12, iw - 20, ih * 0.42); x.strokeRect(ix + 10, iy + ih * 0.52, iw - 20, ih * 0.42);
        for (let i = 0; i < 26; i++) { x.fillStyle = rgba(120, 66, 34, 0.5 * R()); x.fillRect(ix + R() * iw, iy + R() * ih, 3 + R() * 16, 3 + R() * 22); } x.fillStyle = '#1e1e1e'; x.fillRect(ix + iw - 22, iy + ih * 0.48, 12, 22);
      } else {   // vano aperto e buio
        const g = x.createLinearGradient(ix, iy, ix, iy + ih); g.addColorStop(0, '#050506'); g.addColorStop(1, '#1a1814'); x.fillStyle = g; x.fillRect(ix, iy, iw, ih);
        x.fillStyle = '#5d4a34'; x.save(); x.translate(ix + 4, iy + ih); x.transform(1, 0, -0.16, 1, 0, 0); x.fillRect(0, -ih * 0.9, iw * 0.32, ih * 0.9); x.restore();
      }
      x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(ix, iy, iw, 10); x.fillRect(ix, iy, 6, ih); sporco(px, py, w, h, 50, 0.16);
      const cg = x.createLinearGradient(0, py + h - 40, 0, py + h); cg.addColorStop(0, 'rgba(40,34,28,0)'); cg.addColorStop(1, 'rgba(40,34,28,.55)'); x.fillStyle = cg; x.fillRect(px, py + h - 40, w, 40);
    };
    porta('porta0', 648, 0, 0); porta('porta1', 826, 0, 1); porta('porta2', 648, 338, 2);
    // --- buco di granata nel muro (256 x 256), crepe e fori di proiettile
    {
      const px = 0, py = 228, w = 256, h = 256, cx = px + w / 2, cy = py + h / 2; ritaglio('buco', px, py, w, h);
      const pt = []; for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, r = 62 + R() * 40; pt.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85]); }
      const pt2 = pt.map(p => [cx + (p[0] - cx) * 1.22 + (R() - 0.5) * 8, cy + (p[1] - cy) * 1.22 + (R() - 0.5) * 8]);
      x.save(); x.beginPath(); pt2.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.clip();
      x.fillStyle = '#5a4a40'; x.fillRect(px, py, w, h); for (let r = 0; r < 26; r++) for (let c = 0; c < 9; c++) { const v = R(); x.fillStyle = rgba(108 + v * 34, 72 + v * 22, 56 + v * 16, 1); x.fillRect(px + c * 30 + (r & 1) * 15 + 1, py + r * 10 + 1, 28, 8); }
      x.restore();
      const g = x.createRadialGradient(cx, cy, 10, cx, cy, 90); g.addColorStop(0, '#030304'); g.addColorStop(1, '#16130f'); x.fillStyle = g; x.beginPath(); pt.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 5; x.stroke(); x.strokeStyle = 'rgba(30,24,20,.7)'; x.lineWidth = 2; x.beginPath(); pt2.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke();
      x.strokeStyle = '#3a2c22'; x.lineWidth = 3; for (let i = 0; i < 5; i++) { const a = PI * (0.1 + i * 0.2), p = pt[(i * 3 + 9) % 18]; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[0] - 6, p[1] + 16, cx + Math.cos(a) * 26, p[1] + 26 + R() * 14); x.stroke(); }   // ferri piegati
    }
    {
      const px = 258, py = 228, w = 192, h = 256; ritaglio('crepe', px, py, w, h);
      for (let i = 0; i < 3; i++) { let cx = px + 40 + i * 50 + R() * 20, cy = py + 6; x.strokeStyle = 'rgba(22,18,16,.85)'; x.lineWidth = 2.0 - i * 0.4; x.beginPath(); x.moveTo(cx, cy); while (cy < py + h - 10) { cy += 8 + R() * 10; cx += (R() - 0.5) * 22; cx = clamp(cx, px + 8, px + w - 8); x.lineTo(cx, cy); if (R() < 0.2) { x.lineTo(cx + (R() - 0.5) * 40, cy + 12); x.moveTo(cx, cy); } } x.stroke(); }
    }
    {
      const px = 452, py = 228, w = 192, h = 192; ritaglio('fori', px, py, w, h);
      for (let i = 0; i < 13; i++) { const cx = px + 18 + R() * (w - 36), cy = py + 18 + R() * (h - 36), r = 2 + R() * 3.4; x.fillStyle = 'rgba(150,142,130,.5)'; x.beginPath(); x.arc(cx, cy, r * 1.7, 0, 7); x.fill(); x.fillStyle = 'rgba(84,76,66,.8)'; x.beginPath(); x.arc(cx + 0.6, cy + 0.6, r * 1.4, 0, 7); x.fill(); x.fillStyle = '#0c0a09'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
    }
    // --- scritte a stampino e segnali (per casse, container, barriere)
    const scritta = (nome, px, py, w, h, testo, col, extra) => {
      ritaglio(nome, px, py, w, h); x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '900 ' + Math.round(h * 0.6) + 'px "Arial Narrow", Impact, system-ui, sans-serif'; x.fillText(testo, px + w / 2, py + h / 2 + 2, w - 16);
      if (extra) extra(); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { x.fillStyle = rgba(0, 0, 0, R() * 0.9); x.fillRect(px + R() * w, py + R() * h, 1 + R() * 7, 1 + R() * 3); } x.restore();
    };
    scritta('st0', 0, 490, 256, 80, 'FC-07', 'rgba(232,226,206,.9)'); scritta('st1', 258, 490, 256, 80, 'ZONA 3', 'rgba(232,226,206,.9)');
    scritta('st2', 0, 572, 256, 80, 'FRAGILE', 'rgba(26,24,22,.85)'); scritta('st3', 258, 572, 256, 80, 'B-12 ▲', 'rgba(26,24,22,.85)');
    scritta('st4', 0, 654, 256, 80, 'COMETA', 'rgba(236,206,96,.9)'); scritta('st5', 258, 654, 256, 80, '4 4 1 7', 'rgba(232,226,206,.9)');
    {   // strisce di pericolo gialle e nere
      const px = 516, py = 792, w = 256, h = 48; ritaglio('strisce', px, py, w, h); x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.fillStyle = '#c9a227'; x.fillRect(px, py, w, h); x.fillStyle = '#1c1b1a'; for (let i = -2; i < 12; i++) { x.beginPath(); x.moveTo(px + i * 32, py + h); x.lineTo(px + i * 32 + 16, py + h); x.lineTo(px + i * 32 + 16 + h, py); x.lineTo(px + i * 32 + h, py); x.fill(); } sporco(px, py, w, h, 60, 0.3); x.restore();
    }
    {   // cartello di lamiera arrugginito
      const px = 516, py = 844, w = 160, h = 112; ritaglio('cartello', px, py, w, h); x.fillStyle = '#b9b29c'; B.rr(x, px + 2, py + 2, w - 4, h - 4, 8); x.fill(); x.strokeStyle = '#8c2f24'; x.lineWidth = 7; B.rr(x, px + 9, py + 9, w - 18, h - 18, 5); x.stroke();
      x.fillStyle = '#8c2f24'; x.font = '900 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ALT', px + w / 2, py + 40); x.fillStyle = '#2a2826'; x.font = '800 17px system-ui, sans-serif'; x.fillText('ZONA CHIUSA', px + w / 2, py + 76, w - 30);
      for (let i = 0; i < 26; i++) { x.fillStyle = rgba(120, 66, 34, 0.55 * R()); x.fillRect(px + 4 + R() * (w - 12), py + 4 + R() * (h - 12), 3 + R() * 14, 3 + R() * 12); }
    }
    {   // ciuffo d'erba secca (per i bordi dei muri)
      const px = 678, py = 676, w = 160, h = 112; ritaglio('ciuffo', px, py, w, h);
      for (let i = 0; i < 70; i++) { const bx = px + 14 + R() * (w - 28), a = -PI / 2 + (R() - 0.5) * 1.2, l = 30 + R() * 76, v = R(); x.strokeStyle = rgba(86 + v * 80, 96 + v * 56, 44 + v * 30, 1); x.lineWidth = 2 + R() * 1.6; x.beginPath(); x.moveTo(bx, py + h); x.quadraticCurveTo(bx + Math.cos(a) * l * 0.5, py + h - l * 0.6, clamp(bx + Math.cos(a) * l, px + 2, px + w - 2), Math.max(py + 2, py + h + Math.sin(a) * l)); x.stroke(); }
    }
    {   // macerie viste di lato (mucchio ai piedi dei muri)
      const px = 840, py = 676, w = 180, h = 90; ritaglio('macerie', px, py, w, h);
      for (let i = 0; i < 46; i++) { const u = R(), cx = px + 10 + u * (w - 20), top = h * (0.25 + 0.75 * Math.abs(u - 0.5) * 2) * (0.6 + R() * 0.4), cy = py + top + R() * (h - top), r = 6 + R() * 12, v = R(); x.fillStyle = R() < 0.3 ? rgba(124 + v * 30, 70 + v * 20, 52, 1) : rgba(96 + v * 60, 92 + v * 56, 84 + v * 50, 1); x.save(); x.translate(cx, Math.min(cy, py + h - 4)); x.rotate(R() * 3); x.fillRect(-r, -r * 0.6, r * 2, r * 1.2); x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(-r, r * 0.3, r * 2, r * 0.3); x.restore(); }
    }
    {   // finestrino di veicolo, rotto
      const px = 680, py = 844, w = 160, h = 96; ritaglio('vetroAuto', px, py, w, h); x.fillStyle = '#0c0e10'; x.fillRect(px, py, w, h); x.strokeStyle = 'rgba(150,170,180,.5)'; x.lineWidth = 1.2; for (let i = 0; i < 14; i++) { const a = R() * PI * 2; x.beginPath(); x.moveTo(px + 60, py + 40); x.lineTo(px + 60 + Math.cos(a) * 130, py + 40 + Math.sin(a) * 130); x.stroke(); } x.fillStyle = 'rgba(120,140,150,.22)'; x.fillRect(px, py, w, h * 0.35);
    }
    {   // arco buio della cella campanaria
      const px = 826, py = 338, w = 128, h = 208; ritaglio('arco', px, py, w, h); x.fillStyle = '#7d766a'; x.beginPath(); x.moveTo(px, py + h); x.lineTo(px, py + w / 2); x.arc(px + w / 2, py + w / 2, w / 2, PI, 0); x.lineTo(px + w, py + h); x.fill();
      const g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, '#040405'); g.addColorStop(1, '#1b1814'); x.fillStyle = g; x.beginPath(); x.moveTo(px + 12, py + h); x.lineTo(px + 12, py + w / 2); x.arc(px + w / 2, py + w / 2, w / 2 - 12, PI, 0); x.lineTo(px + w - 12, py + h); x.fill();
    }
    {   // rete metallica (per le recinzioni), si ripete in orizzontale
      const px = 0, py = 740, w = 256, h = 256; ritaglio('rete', px, py, w, h); x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.strokeStyle = 'rgba(150,152,150,.9)'; x.lineWidth = 2;
      for (let i = -8; i < 16; i++) { x.beginPath(); x.moveTo(px + i * 32, py); x.lineTo(px + i * 32 + h, py + h); x.stroke(); x.beginPath(); x.moveTo(px + i * 32 + h, py); x.lineTo(px + i * 32, py + h); x.stroke(); }
      x.fillStyle = '#6c6e6c'; x.fillRect(px, py, w, 7); x.fillRect(px, py + h - 6, w, 6); x.restore();
    }
    {   // filo spinato a spirale (sopra muri e recinzioni)
      const px = 258, py = 740, w = 256, h = 64; ritaglio('filo', px, py, w, h); x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.strokeStyle = 'rgba(96,96,98,.95)'; x.lineWidth = 2.4;
      for (let i = -1; i < 9; i++) { x.beginPath(); x.ellipse(px + i * 32 + 16, py + h / 2, 22, h / 2 - 5, 0.35, 0, 7); x.stroke(); } x.fillStyle = '#5c5c5e'; for (let i = 0; i < 40; i++) x.fillRect(px + R() * w, py + R() * h, 4, 2); x.restore();
    }
    const t = B.tex(cv); t.anisotropy = 4; return t;
  }
  /* superfici delle mappe coi piani (dicembre 2026): marmo dell'hotel, moquette, grigliato delle passerelle */
  RICETTE.marmo = () => crea({ seme: 31, c0: [214, 208, 198], c1: [238, 234, 226], ka: 0.6, kb: 0.4, kg: 0.05,
    disegna(x, R, s) {
      for (let i = 0; i < 22; i++) { const px = R() * s, py = R() * s, l = 80 + R() * 260, a = R() * PI; x.strokeStyle = rgba(120 + R() * 40, 116 + R() * 36, 112 + R() * 30, 0.16 + R() * 0.2); x.lineWidth = 0.6 + R() * 1.6; giro(s, px, py, l, (X, Y) => { x.beginPath(); x.moveTo(X, Y); let cx = X, cy = Y; for (let k = 0; k < 6; k++) { cx += Math.cos(a + (R() - 0.5) * 1.2) * l / 6; cy += Math.sin(a + (R() - 0.5) * 1.2) * l / 6; x.lineTo(cx, cy); } x.stroke(); }); }
      x.strokeStyle = rgba(150, 144, 136, 0.55); x.lineWidth = 2; [0, s / 2].forEach(v => { x.beginPath(); x.moveTo(0, v + 1); x.lineTo(s, v + 1); x.stroke(); x.beginPath(); x.moveTo(v + 1, 0); x.lineTo(v + 1, s); x.stroke(); });
    }, rilievo(x, R, s) { x.fillStyle = '#5a5a5a'; [0, s / 2].forEach(v => { x.fillRect(0, v, s, 2); x.fillRect(v, 0, 2, s); }); }, forza: 0.5 });
  RICETTE.moquette = () => crea({ seme: 32, c0: [110, 34, 44], c1: [142, 52, 60], ka: 0.4, kb: 0.3, kg: 0.32,
    disegna(x, R, s) {
      const n = 4, w = s / n; x.strokeStyle = rgba(214, 170, 90, 0.5); x.lineWidth = 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const cx = i * w, cy = j * w; x.beginPath(); x.moveTo(cx, cy - w * 0.3); x.lineTo(cx + w * 0.3, cy); x.lineTo(cx, cy + w * 0.3); x.lineTo(cx - w * 0.3, cy); x.closePath(); x.stroke(); x.fillStyle = rgba(60, 14, 22, 0.35); x.fillRect(cx + w * 0.45, cy + w * 0.45, w * 0.1, w * 0.1); }
      for (let i = 0; i < 4000; i++) { const v = R() < 0.5 ? 40 : 190; x.fillStyle = rgba(v, v * 0.5, v * 0.5, 0.06); x.fillRect(R() * s, R() * s, 1 + R() * 2, 1 + R() * 2); }
    } });
  RICETTE.griglia = () => crea({ seme: 33, c0: [96, 98, 100], c1: [128, 130, 130], ka: 0.7, kb: 0.4, kg: 0.12,
    disegna(x, R, s) {
      const n = 16, w = s / n; x.fillStyle = rgba(22, 22, 24, 0.92);
      for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) x.fillRect(i * w + 3, j * w / 2 + 2, w - 6, w / 2 - 4);
      for (let i = 0; i < 10; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 50, rgba(110, 66, 36, 0.3));
    }, rilievo(x, R, s) { const n = 16, w = s / n; x.fillStyle = '#404040'; for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) x.fillRect(i * w + 3, j * w / 2 + 2, w - 6, w / 2 - 4); }, forza: 0.8 });
  RICETTE.stucco = () => crea({ seme: 34, c0: [214, 208, 196], c1: [234, 230, 220], ka: 0.5, kb: 0.35, kg: 0.06,
    disegna(x, R, s) { for (let i = 0; i < 6; i++) macchia(x, s, R() * s, R() * s, 40 + R() * 80, rgba(180, 170, 150, 0.08)); } });
  RICETTE.foglio = foglio;

  const fatte = {};
  function prendi(nome) { return fatte[nome] || (fatte[nome] = RICETTE[nome]()); }
  // libera la memoria grafica (le tele restano: alla prossima partita si ricaricano da sole)
  function libera() { Object.keys(fatte).forEach(k => fatte[k].dispose()); }

  B.FronteTex = { prendi, libera, RITAGLI, NOMI: Object.keys(RICETTE), campi, crea, rgba, RICETTE, giro, macchia, sassi, crepa };
})();
