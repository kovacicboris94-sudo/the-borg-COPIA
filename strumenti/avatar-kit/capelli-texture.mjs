/* THE BORG - KIT AVATAR, CAPELLI: la texture dei capelli, disegnata da zero (nessun file esterno).
   E' NEUTRA: solo chiaro/scuro dei fili (uguale in R, G, B) + trasparenza. Il colore lo mette il gioco (tingiCapelli).
   Un foglio 1024 x 1024 diviso in fasce (v dall'alto):
   - MANTO   v 0,00-0,50  fili lunghi fitti, si ripete in orizzontale; in fondo le punte (i fili finiscono a lunghezze diverse);
   - CIOCCHE v 0,50-0,80  8 ciocche staccate, larghe alla radice e a punta in fondo, coi bordi sfrangiati;
   - RADICI  v 0,80-0,88  attaccatura: in alto pochi peli sottili, in basso fitto;
   - RASATO  v 0,88-1,00  capelli cortissimi: fitti in alto, poi sempre piu' radi fino alla pelle (la sfumatura).
   Stesso seme = stessa texture, byte per byte. */
import sharp from 'sharp';

export const casuale = seme => { let a = seme >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* fasce in coordinate uv (con un bordo di sicurezza: le versioni rimpicciolite della texture non devono pescare dalla fascia accanto) */
export const FASCE = {
  manto: { v0: 0.006, v1: 0.494, punte: 0.375 },           // da 'punte' in giu' i fili finiscono
  ciocche: { v0: 0.508, v1: 0.792, n: 8 },
  radici: { v0: 0.808, v1: 0.872 },
  rasato: { v0: 0.888, v1: 0.994, pieno: 0.925 },          // fino a 'pieno' e' tutto coperto
};

export async function creaTexture(seme, lato = 1024, qualita = 80) {
  const W = lato, H = lato, L = new Float32Array(W * H).fill(0.62), A = new Float32Array(W * H), r = casuale(seme);
  const rumore = (n, per) => { const g = Array.from({ length: n + 1 }, () => r()); if (per) g[n] = g[0]; return x => { const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f), a = g[((i % n) + n) % n], b = g[(((i + 1) % n) + n) % n]; return a + (b - a) * s; }; };
  /* un filo: da y0 a y1 (pixel), posizione x(t), larghezza, chiaro; alfa(t) = quanto copre lungo il filo */
  const filo = (xf, y0, y1, larg, chiaro, alfa, avvolgi) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) { const t = (y - y0) / Math.max(1, y1 - y0), xc = xf(t), a = alfa ? alfa(t) : 1; if (a <= 0) continue;
      const b = chiaro * (0.9 + 0.1 * Math.sin(t * 9 + xc * 0.37));
      for (let x = Math.floor(xc - larg / 2 - 1); x <= Math.ceil(xc + larg / 2 + 1); x++) { const cov = Math.max(0, Math.min(1, larg / 2 + 0.5 - Math.abs(x + 0.5 - xc))); if (cov <= 0) continue;
        let xx = x; if (avvolgi) xx = ((x % W) + W) % W; else if (x < 0 || x >= W) continue; const i = y * W + xx, lato2 = 1 - 0.35 * Math.pow(Math.abs(x + 0.5 - xc) / (larg / 2 + 0.5), 2);
        L[i] = L[i] * (1 - cov) + b * lato2 * cov; A[i] = Math.max(A[i], cov * a); } } };
  const px = v => Math.round(v * H);

  // ---- MANTO
  { const f = FASCE.manto, y0 = px(f.v0) - 6, y1 = px(f.v1) + 2, yp = px(f.punte), ciuffo = rumore(40, true), ciuffo2 = rumore(13, true), fine = rumore(170, true);
    for (let y = y0; y < yp; y++) for (let x = 0; x < W; x++) A[y * W + x] = 1;
    for (let k = 0; k < 1500; k++) { const x0 = r() * W, larg = 1.1 + r() * r() * 2.6, onda = (r() - 0.5) * 5, fase = r() * 6.28, lenta = 0.6 + r() * 1.2;
      const c = 0.3 + 0.7 * Math.pow(0.25 * r() + 0.45 * ciuffo(x0 / W * 40) + 0.3 * ciuffo2(x0 / W * 13), 0.9);
      const fineY = yp + (y1 - yp) * Math.min(1, Math.max(0.03, 0.15 + 0.75 * fine(x0 / W * 170) * 0.5 + 0.5 * ciuffo(x0 / W * 40 + 7) + (r() - 0.5) * 0.35));
      filo(t => x0 + onda * Math.sin(fase + t * 3.1 * lenta), y0, fineY, larg, c, t => { const y = y0 + t * (fineY - y0); return y < yp ? 1 : Math.min(1, (fineY - y) / 14 + 0.25); }, true); }
    // radice piu' scura (ombra del cuoio capelluto)
    for (let y = Math.max(0, y0); y < y0 + 70; y++) { const k = 0.72 + 0.28 * Math.min(1, (y - y0) / 64); for (let x = 0; x < W; x++) L[y * W + x] *= k; } }

  // ---- CIOCCHE
  { const f = FASCE.ciocche, y0 = px(f.v0), y1 = px(f.v1), passo = W / f.n;
    for (let n = 0; n < f.n; n++) { const xc = (n + 0.5) * passo, mezza = passo * 0.5 - 7, piega = (r() - 0.5) * 10, punta = 0.5 + r() * 0.35;
      for (let k = 0; k < 64; k++) { const g = (r() + r() + r() + r() - 2) / 2, off = g * mezza, larg = 1.0 + r() * r() * 2.0, tf = Math.min(1, (0.5 + 0.5 * r()) * (1.05 - 0.4 * Math.abs(g))), c = 0.35 + 0.65 * Math.pow(r(), 0.7), t0 = r() * 0.22;
        const yi = y0 + (y1 - y0) * t0, yf = y0 + (y1 - y0) * tf; if (yf - yi < 30) continue;
        filo(t => { const tt = t0 + t * (tf - t0); return xc + off * (1 - punta * Math.pow(tt, 1.6)) + piega * tt * tt; }, yi, yf, larg, c, t => Math.min(1, t * (yf - yi) / 40 + 0.05) * Math.min(1, (1 - t) * (yf - yi) / 18 + 0.2), false); } } }

  // ---- RADICI
  { const f = FASCE.radici, y0 = px(f.v0), y1 = px(f.v1) + 4, h = y1 - y0, ciuffo = rumore(60, true);
    for (let y = y0; y < y1; y++) { const t = (y - y0) / h; if (t > 0.72) for (let x = 0; x < W; x++) A[y * W + x] = Math.max(A[y * W + x], Math.min(1, (t - 0.72) / 0.14)); }
    for (let k = 0; k < 2100; k++) { const x0 = r() * W, s = Math.pow(r(), 0.75) * 0.8 * (0.55 + 0.9 * ciuffo(x0 / W * 60)), larg = 1.0 + r() * 1.3, inc = (r() - 0.5) * 9, c = 0.32 + 0.68 * r();
      const ys = y0 + 3 + h * Math.min(0.85, s); filo(t => x0 + inc * (1 - t), ys, y1, larg, c, t => Math.min(1, t * (y1 - ys) / 5 + 0.35), true); } }

  // ---- RASATO
  { const f = FASCE.rasato, y0 = px(f.v0) - 3, y1 = px(f.v1), yp = px(f.pieno), macchia = rumore(90, true);
    for (let y = y0; y < yp; y++) for (let x = 0; x < W; x++) A[y * W + x] = 1;
    for (let k = 0; k < 9000; k++) { const x0 = r() * W, tt = r(), y = y0 + (y1 - y0) * tt, sotto = Math.max(0, (y - yp) / (y1 - yp));
      if (sotto > 0 && r() > Math.pow(1 - sotto, 1.5) * (0.65 + 0.7 * macchia(x0 / W * 90))) continue;
      const lung = 9 + r() * 16, larg = 1.2 + r() * 1.5, inc = (r() - 0.5) * 5, c = 0.3 + 0.7 * r();
      filo(t => x0 + inc * t, y - lung / 2, Math.min(y1, y + lung / 2), larg, c, t => Math.min(1, 4 * t * (1 - t) + 0.45), true); } }

  // la trasparenza non arriva mai a zero: cosi' il WebP tiene il chiaro/scuro anche sotto i punti trasparenti (niente aloni scuri)
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) { const l = Math.round(255 * Math.max(0, Math.min(1, L[i]))); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = l; out[i * 4 + 3] = Math.max(3, Math.round(255 * Math.max(0, Math.min(1, A[i])))); }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: qualita, alphaQuality: 90, effort: 6, smartSubsample: false }).toBuffer();
}
