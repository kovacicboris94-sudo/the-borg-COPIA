/* THE BORG - KIT AVATAR, CAPELLI: la forma della testa su cui crescono i capelli.
   Dal corpo vero (zona 'testa') si ricava il "cranio": per ogni direzione dal centro della testa, quanto e' lontana la pelle.
   Due mappe: quella vera (con le orecchie) e quella liscia (senza orecchie: i capelli non devono fare la gobba sulle orecchie
   quando ci girano attorno; quando invece le coprono si usa la mappa "larga", che le scavalca con margine).
   Direzioni: az = angolo attorno alla verticale (0 = davanti, +90 gradi = sinistra del personaggio, 180 = dietro);
              pol = angolo dalla verticale (0 = cima della testa, 90 = orizzontale). */
import { V, ZONE, cercaVicino } from './comune.mjs';

const GRADI = Math.PI / 180, NA = 240, NP = 121;           // griglia: 1,5 gradi
export const dirDa = (az, pol) => [Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)];
export const azPol = d => [Math.atan2(d[0], d[2]), Math.acos(Math.max(-1, Math.min(1, d[1])))];

export function leggiTesta(c) {
  const Z = c.prim.getAttribute('_ZONA').getArray(), zt = ZONE.indexOf('testa'), P = c.P, I = c.I;
  const tri = []; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let t = 0; t < I.length; t += 3) if (Z[I[t]] === zt && Z[I[t + 1]] === zt && Z[I[t + 2]] === zt) tri.push(I[t], I[t + 1], I[t + 2]);
  for (let v = 0; v < c.n; v++) if (Z[v] === zt) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[v * 3 + a]); mx[a] = Math.max(mx[a], P[v * 3 + a]); }
  const C = [0, mn[1] + 0.56 * (mx[1] - mn[1]), (mn[2] + mx[2]) / 2];
  const ag = c.doc.getRoot().listScenes()[0].getExtras().borg.agganci;
  // raggio vero: il punto piu' lontano dove la semiretta dal centro esce dalla testa (Moller-Trumbore)
  const vero = new Float32Array(NA * NP);
  const T = tri.length / 3, A = new Float64Array(T * 9); for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) A[t * 9 + k * 3 + a] = P[tri[t * 3 + k] * 3 + a] - C[a];
  const lancia = d => { let best = 0;
    for (let t = 0; t < T; t++) { const o = t * 9, e1 = [A[o + 3] - A[o], A[o + 4] - A[o + 1], A[o + 5] - A[o + 2]], e2 = [A[o + 6] - A[o], A[o + 7] - A[o + 1], A[o + 8] - A[o + 2]];
      const h = V.cross(d, e2), det = V.dot(e1, h); if (Math.abs(det) < 1e-12) continue; const s = [-A[o], -A[o + 1], -A[o + 2]], u = V.dot(s, h) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
      const q = V.cross(s, e1), w = V.dot(d, q) / det; if (w < -1e-6 || u + w > 1 + 1e-6) continue; const tt = V.dot(e2, q) / det; if (tt > best) best = tt; }
    return best; };
  for (let j = 0; j < NP; j++) for (let i = 0; i < NA; i++) vero[j * NA + i] = lancia(dirDa(-Math.PI + i * 2 * Math.PI / NA, j * Math.PI / (NP - 1)));
  // simmetrico: il piu' grande fra i due lati (i capelli sono uguali a destra e a sinistra, le orecchie di Meshy no)
  const sim = new Float32Array(NA * NP); for (let j = 0; j < NP; j++) for (let i = 0; i < NA; i++) sim[j * NA + i] = Math.max(vero[j * NA + i], vero[j * NA + ((NA - i) % NA)]);
  // orecchie: attorno al punto d'aggancio dell'orecchio si rifa' la superficie con una conca liscia (parabola ai minimi quadrati
  // sull'anello attorno), e dove la pelle vera sporge di piu' quello e' orecchio
  const liscio = sim.slice(), orecchio = new Float32Array(NA * NP);
  for (const lato of ['orecchio-sx', 'orecchio-dx']) {
    const e = V.norm(V.sub(ag[lato], C)), [az0, pol0] = azPol(e), R1 = 34 * GRADI, R2 = 50 * GRADI, righe = [], dentro = [];
    for (let j = 0; j < NP; j++) for (let i = 0; i < NA; i++) { const az = -Math.PI + i * 2 * Math.PI / NA, pol = j * Math.PI / (NP - 1), d = dirDa(az, pol), ang = Math.acos(Math.min(1, V.dot(d, e)));
      if (ang > R2) continue; let da = az - az0; da = Math.atan2(Math.sin(da), Math.cos(da)); const a = da * Math.sin(pol0), b = pol - pol0;
      if (ang > R1) { if (sim[j * NA + i] > 0.05) righe.push([1, a, b, a * a, a * b, b * b, sim[j * NA + i]]); } else dentro.push([j * NA + i, a, b, ang]); }
    // minimi quadrati 6x6
    const M = Array.from({ length: 6 }, () => new Array(7).fill(0)); for (const r of righe) for (let p = 0; p < 6; p++) { for (let q = 0; q < 6; q++) M[p][q] += r[p] * r[q]; M[p][6] += r[p] * r[6]; }
    for (let p = 0; p < 6; p++) { let mxr = p; for (let q = p + 1; q < 6; q++) if (Math.abs(M[q][p]) > Math.abs(M[mxr][p])) mxr = q; [M[p], M[mxr]] = [M[mxr], M[p]];
      for (let q = 0; q < 6; q++) { if (q === p) continue; const f = M[q][p] / M[p][p]; for (let k = p; k < 7; k++) M[q][k] -= f * M[p][k]; } }
    const k = M.map((r, p) => r[6] / r[p]);
    for (const [id, a, b, ang] of dentro) { const fit = k[0] + k[1] * a + k[2] * b + k[3] * a * a + k[4] * a * b + k[5] * b * b, sf = Math.min(1, Math.max(0, (R1 - ang) / (8 * GRADI)));
      const sporge = sim[id] - fit; if (sporge > 0.002) { orecchio[id] = sporge; liscio[id] = sim[id] - sporge * sf; } }
  }
  // mappa larga: scavalca le orecchie (massimo nei dintorni, poi ammorbidita)
  const sfoca = (src, giri, massimo) => { let a = src.slice(); for (let g = 0; g < giri; g++) { const b = a.slice();
    for (let j = 1; j < NP - 1; j++) for (let i = 0; i < NA; i++) { const v = [a[j * NA + i], a[j * NA + (i + 1) % NA], a[j * NA + (i + NA - 1) % NA], a[(j + 1) * NA + i], a[(j - 1) * NA + i]];
      b[j * NA + i] = massimo ? Math.max(...v) : (v[0] * 2 + v[1] + v[2] + v[3] + v[4]) / 6; } a = b; } return a; };
  // come un telo teso dalla cima: per ogni direzione attorno alla testa, il profilo (altezza, larghezza) diventa quello di un
  // filo tirato che tocca solo i punti piu' sporgenti (la tempia, la punta dell'orecchio): i capelli che cadono non fanno gobbe
  let largo = sfoca(sim, 2, true);
  { const jMax = Math.round(132 / 180 * (NP - 1));
    for (let i = 0; i < NA; i++) { const pt = []; for (let j = 0; j <= jMax; j++) { const pol = j * Math.PI / (NP - 1), r = largo[j * NA + i]; pt.push([-r * Math.cos(pol), r * Math.sin(pol)]); }  // x = quanto si scende, y = larghezza
      const hull = []; for (let j = 0; j <= jMax; j++) { while (hull.length >= 2) { const a = pt[hull[hull.length - 2]], b = pt[hull[hull.length - 1]], c = pt[j]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0) hull.pop(); else break; } hull.push(j); }
      for (let k = 0; k < hull.length - 1; k++) { const a = pt[hull[k]], b = pt[hull[k + 1]]; for (let j = hull[k] + 1; j < hull[k + 1]; j++) { const pol = j * Math.PI / (NP - 1), cs = Math.cos(pol), sn = Math.sin(pol);
        // semiretta dal centro che incontra il segmento a-b: r tale che (-r cos, r sin) sta sulla retta
        const dx = b[0] - a[0], dy = b[1] - a[1], den = -cs * dy - sn * dx; if (Math.abs(den) < 1e-9) continue; const r = (a[0] * dy - a[1] * dx) / den; if (r > largo[j * NA + i]) largo[j * NA + i] = r; } } } }
  largo = sfoca(largo, 5, false); for (let i = 0; i < largo.length; i++) largo[i] = Math.max(largo[i], sim[i] + 0.0005);
  // tenda: come 'largo', ma la sporgenza dell'orecchio vale anche davanti e dietro all'orecchio (34 gradi): i capelli che
  // coprono le orecchie scendono larghi gia' davanti all'orecchio, e da davanti l'orecchio non spunta di fianco
  let tenda = largo.slice();
  { const k = Math.round(34 / 360 * NA); for (let j = Math.round(55 / 180 * (NP - 1)); j < NP; j++) for (let i = 0; i < NA; i++) { let mx = 0; for (let d = -k; d <= k; d++) mx = Math.max(mx, largo[j * NA + ((i + d + NA) % NA)]); tenda[j * NA + i] = mx; }
    tenda = sfoca(tenda, 5, false); for (let i = 0; i < tenda.length; i++) tenda[i] = Math.max(tenda[i], largo[i]); }
  const lisc2 = sfoca(liscio, 2, false);
  const leggi = (m, d) => { const [az, pol] = azPol(d), x = (az + Math.PI) / (2 * Math.PI) * NA, y = pol / Math.PI * (NP - 1), i = Math.floor(x), j = Math.min(NP - 2, Math.floor(y)), a = x - i, b = y - j;
    const g = (ii, jj) => m[jj * NA + ((ii % NA) + NA) % NA]; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  const vicino = cercaVicino(P, c.I, c.N);
  return { C, mn, mx, agganci: ag, tri,
    raggio: d => leggi(lisc2, d), raggioVero: d => leggi(sim, d), raggioLargo: d => leggi(largo, d), raggioTenda: d => leggi(tenda, d), orecchio: d => leggi(orecchio, d),
    punto(d, alza, mappa) { const r = (typeof mappa === 'number' ? leggi(lisc2, d) * (1 - mappa) + leggi(tenda, d) * mappa : leggi(mappa === 'tenda' ? tenda : mappa === 'largo' ? largo : mappa === 'vero' ? sim : lisc2, d)) + (alza || 0); return [C[0] + d[0] * r, C[1] + d[1] * r, C[2] + d[2] * r]; },
    /* distanza con segno dalla pelle a riposo (tutto il corpo): positiva fuori */
    distanza(p) { const r = vicino(p); if (!r) return 1; const s = V.dot(V.sub(p, r.q), r.n); return s >= 0 ? r.d : -r.d; },
  };
}
