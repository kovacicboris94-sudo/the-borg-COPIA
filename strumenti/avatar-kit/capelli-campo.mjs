/* THE BORG - KIT AVATAR, CAPELLI: il "campo spazzato" del corpo attorno alla testa.
   I capelli sono rigidi con la testa (100% osso Head, regola di Boris: mai deformarsi). Quindi, visti dalla testa, i capelli
   stanno fermi e il resto del corpo si muove: collo, spalle, schiena, braccia. Qui si suonano TUTTE le clip del sistema
   (60 istanti al secondo), si porta il corpo nello spazio della testa a riposo e si segna in una griglia di cubetti da 2,5 mm
   ogni punto dove la pelle passa almeno una volta. I capelli si costruiscono solo dove non passa mai niente:
   cosi' non entrano nel corpo in nessuna animazione (regola di Boris: mai mischiarsi).

   esporta: scheletro(c, lib) -> posa(clip, t) (matrici di pelle delle 24 ossa); campoSpazzato(c, lib, sistema) -> campo */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { M4, V, nomeOsso, ZONE } from './comune.mjs';

const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; }
  let ka = 1 - t, kb = t; if (d < 0.9995) { const th = Math.acos(d), sn = Math.sin(th); ka = Math.sin((1 - t) * th) / sn; kb = Math.sin(t * th) / sn; }
  const q = [a[0] * ka + b[0] * kb * s, a[1] * ka + b[1] * kb * s, a[2] * ka + b[2] * kb * s, a[3] * ka + b[3] * kb * s], l = Math.hypot(...q); return q.map(v => v / l); };

/* Scheletro del corpo + clip della libreria: come fa il gioco (B3.AvatarKit): rotazioni di ogni osso, posizione del bacino
   moltiplicata per l'altezza del bacino di chi la usa (extras.borg.anca). */
export function scheletro(c, lib) {
  const anca = c.doc.getRoot().listScenes()[0].getExtras().borg.anca;
  const nodi = c.ossa.map(o => o.nodo), idx = new Map(nodi.map((n, i) => [n, i]));
  const padre = nodi.map(n => { const p = n.getParentNode(); return p && idx.has(p) ? idx.get(p) : -1; });
  const radice = nodi.map((n, i) => padre[i] < 0 && n.getParentNode() ? n.getParentNode().getWorldMatrix() : null);
  const riposo = nodi.map(n => ({ t: n.getTranslation(), q: n.getRotation(), s: n.getScale() }));
  const ibm = c.skin.getInverseBindMatrices().getArray(), IBM = nodi.map((_, i) => Array.from(ibm.subarray(i * 16, i * 16 + 16)));
  const ordine = nodi.map((_, i) => i).sort((a, b) => { const prof = i => { let d = 0; while (padre[i] >= 0) { i = padre[i]; d++; } return d; }; return prof(a) - prof(b); });
  const clip = {};
  for (const a of lib.getRoot().listAnimations()) {
    const tr = []; let dur = 0;
    for (const ch of a.listChannels()) { const i = c.indice[nomeOsso(ch.getTargetNode().getName())]; if (i === undefined) continue;
      const s = ch.getSampler(), T = s.getInput().getArray(), O = s.getOutput().getArray(); dur = Math.max(dur, T[T.length - 1]);
      tr.push({ i, rot: ch.getTargetPath() === 'rotation', T, O }); }
    clip[a.getName()] = { tr, dur };
  }
  /* matrici di pelle (mondo * inversa di riposo) delle ossa all'istante t della clip (null = riposo) */
  function posa(nome, t) {
    const loc = riposo.map(r => ({ t: r.t, q: r.q, s: r.s }));
    if (nome) for (const k of clip[nome].tr) {
      const n = k.T.length; let j = 0; while (j < n - 2 && k.T[j + 1] <= t) j++;
      const f = n < 2 ? 0 : Math.max(0, Math.min(1, (t - k.T[j]) / ((k.T[j + 1] - k.T[j]) || 1))), j2 = Math.min(n - 1, j + 1);
      if (k.rot) loc[k.i].q = slerp(Array.from(k.O.subarray(j * 4, j * 4 + 4)), Array.from(k.O.subarray(j2 * 4, j2 * 4 + 4)), f);
      else { const a = k.O.subarray(j * 3, j * 3 + 3), b = k.O.subarray(j2 * 3, j2 * 3 + 3); loc[k.i].t = [0, 1, 2].map(x => (a[x] + (b[x] - a[x]) * f) * anca); }
    }
    const mondo = new Array(nodi.length);
    for (const i of ordine) { const m = M4.daTRS(loc[i].t, loc[i].q, loc[i].s); mondo[i] = padre[i] >= 0 ? M4.mul(mondo[padre[i]], m) : radice[i] ? M4.mul(radice[i], m) : m; }
    return mondo.map((m, i) => M4.mul(m, IBM[i]));
  }
  return { posa, clip, anca };
}

/* vertici del corpo in una posa, visti dalla testa a riposo (lo spazio in cui i capelli stanno fermi) */
export function corpoVistoDallaTesta(c, pelle, out) {
  const inv = M4.inv(pelle[c.indice.Head]), m = pelle.map(p => M4.mul(inv, p)), P = c.P, J = c.J, W = c.W;
  for (let v = 0; v < c.n; v++) {
    let x = 0, y = 0, z = 0, ws = 0; const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2];
    for (let k = 0; k < 4; k++) { const w = W[v * 4 + k]; if (w <= 0) continue; const a = m[J[v * 4 + k]]; ws += w;
      x += w * (a[0] * px + a[4] * py + a[8] * pz + a[12]); y += w * (a[1] * px + a[5] * py + a[9] * pz + a[13]); z += w * (a[2] * px + a[6] * py + a[10] * pz + a[14]); }
    out[v * 3] = x / ws; out[v * 3 + 1] = y / ws; out[v * 3 + 2] = z / ws;
  }
  return out;
}

const PASSO = 0.0025, FPS = 60;
/* Le zone del corpo contro cui i capelli sono costruiti (testa, collo, busto, spalle, gambe). Le braccia dal gomito in giu' e le
   mani no: nei balli sono loro che vanno contro la testa (si toccano la testa anche da pelati) e nessun capello rigido puo'
   evitarle; il collaudo le misura a parte. */
export const ZONE_CORPO = ['testa', 'collo', 'petto', 'pancia', 'bacino', 'coscia-alta', 'coscia', 'polpaccio', 'caviglia', 'piede'];

/* Triangoli del corpo nelle zone scelte, con i buchi chiusi (dove si taglia il braccio resta un foro: si chiude con un
   ventaglio di triangoli verso il centro del bordo, un vertice in piu' per foro). */
export function gusci(c, zone, nomi) {
  const Z = zone, ok = new Set(nomi.map(n => ZONE.indexOf(n))), I = [];
  // i vertici doppi lungo le cuciture della texture contano come uno solo (stessa posizione)
  const primo = new Map(), uno = new Int32Array(c.n); for (let v = 0; v < c.n; v++) { const k = Math.round(c.P[v * 3] * 2e4) + ',' + Math.round(c.P[v * 3 + 1] * 2e4) + ',' + Math.round(c.P[v * 3 + 2] * 2e4); if (!primo.has(k)) primo.set(k, v); uno[v] = primo.get(k); }
  for (let t = 0; t < c.I.length; t += 3) if (ok.has(Z[c.I[t]]) && ok.has(Z[c.I[t + 1]]) && ok.has(Z[c.I[t + 2]])) { const a = uno[c.I[t]], b = uno[c.I[t + 1]], d = uno[c.I[t + 2]]; if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  const bordo = new Map(); // spigolo orientato senza il suo opposto = bordo
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; bordo.set(a + '>' + b, [a, b]); }
  const succ = new Map(); for (const [k, [a, b]] of bordo) if (!bordo.has(b + '>' + a)) succ.set(a, b);
  const anelli = [], visti = new Set();
  for (const a0 of succ.keys()) { if (visti.has(a0)) continue; const an = []; let a = a0; while (a !== undefined && !visti.has(a)) { visti.add(a); an.push(a); a = succ.get(a); } if (an.length >= 3) anelli.push(an); }
  const tappi = []; anelli.forEach((an, k) => { for (let i = 0; i < an.length; i++) tappi.push(an[(i + 1) % an.length], an[i], c.n + k); });
  return { I: Uint32Array.from(I.concat(tappi)), anelli };
}
const conTappi = (A, n, anelli) => { anelli.forEach((an, k) => { let x = 0, y = 0, z = 0; for (const v of an) { x += A[v * 3]; y += A[v * 3 + 1]; z += A[v * 3 + 2]; } A[(n + k) * 3] = x / an.length; A[(n + k) * 3 + 1] = y / an.length; A[(n + k) * 3 + 2] = z / an.length; }); return A; };

/* Campo spazzato. Restituisce:
   - libero(p): vero se il punto non e' MAI dentro il corpo (in nessun istante di nessuna clip del sistema);
   - mosso(p): distanza (m) dalla pelle che si muove rispetto alla testa (collo, nuca, spalle...), in tutti gli istanti;
   - spostamento[v]: di quanto si sposta al massimo ogni vertice del corpo rispetto alla testa (m).
   Si tiene in una cartella temporanea (chiave = contenuto dei file): rifarlo da zero da' lo stesso risultato. */
export function campoSpazzato(c, lib, sistema, fileCorpo, fileLib, opz) {
  opz = opz || {};
  const zoneNomi = opz.zone || ZONE_CORPO, soloClip = opz.clip;
  const O = [-0.42, 0.90, -0.42], D = [336, 352, 320];                 // 84 x 88 x 80 cm attorno a testa e spalle
  const N = D[0] * D[1] * D[2], h = crypto.createHash('sha1').update(fs.readFileSync(fileCorpo)).update(fs.readFileSync(fileLib)).update('v6|' + PASSO + '|' + FPS + '|' + D + '|' + (soloClip || '') + '|' + zoneNomi).digest('hex').slice(0, 16);
  const cache = path.join(os.tmpdir(), `borg-campo-${sistema}-${h}.bin`);
  let occ, spost;
  const sk = scheletro(c, lib), nomi = Object.keys(sk.clip).filter(n => soloClip ? soloClip.includes(n) : n.endsWith('@' + sistema));
  const g = gusci(c, c.prim.getAttribute('_ZONA').getArray(), zoneNomi), nv = c.n + g.anelli.length;
  if (fs.existsSync(cache)) { const b = fs.readFileSync(cache); occ = new Uint8Array(b.buffer, b.byteOffset, N); spost = new Float32Array(b.buffer.slice(b.byteOffset + N, b.byteOffset + N + c.n * 4)); }
  else {
    occ = new Uint8Array(N); spost = new Float32Array(c.n);              // bit 1 = pelle a riposo, bit 2 = pelle che si muove
    const Q = new Float32Array(nv * 3), R = conTappi(corpoVistoDallaTesta(c, sk.posa(null, 0), new Float32Array(nv * 3)), c.n, g.anelli), I = g.I;
    const segna = (x, y, z, b) => { const i = Math.floor((x - O[0]) / PASSO), j = Math.floor((y - O[1]) / PASSO), k = Math.floor((z - O[2]) / PASSO);
      if (i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2]) return; occ[(k * D[1] + j) * D[0] + i] |= b; };
    const triangoli = (A, soloMossi) => {
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 3, b = I[t + 1] * 3, d = I[t + 2] * 3;
        if (Math.max(A[a + 1], A[b + 1], A[d + 1]) < O[1]) continue;
        let bit = 1;
        if (soloMossi) { const mv = i => Math.hypot(A[i] - R[i], A[i + 1] - R[i + 1], A[i + 2] - R[i + 2]); if (Math.max(mv(a), mv(b), mv(d)) < 0.0008) continue; bit = 2; }
        const l = Math.max(Math.hypot(A[a] - A[b], A[a + 1] - A[b + 1], A[a + 2] - A[b + 2]), Math.hypot(A[a] - A[d], A[a + 1] - A[d + 1], A[a + 2] - A[d + 2]), Math.hypot(A[d] - A[b], A[d + 1] - A[b + 1], A[d + 2] - A[b + 2]));
        const n = Math.max(1, Math.ceil(l / (PASSO * 0.6)));
        for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) { const fu = u / n, fw = w / n, fv = 1 - fu - fw;
          segna(A[a] * fv + A[b] * fu + A[d] * fw, A[a + 1] * fv + A[b + 1] * fu + A[d + 1] * fw, A[a + 2] * fv + A[b + 2] * fu + A[d + 2] * fw, bit); }
      }
    };
    triangoli(R, false);
    for (const nome of nomi) { const dur = sk.clip[nome].dur, n = Math.ceil(dur * FPS);
      for (let f = 0; f <= n; f++) { conTappi(corpoVistoDallaTesta(c, sk.posa(nome, dur * f / n), Q), c.n, g.anelli);
        for (let v = 0; v < c.n; v++) { const d = Math.hypot(Q[v * 3] - R[v * 3], Q[v * 3 + 1] - R[v * 3 + 1], Q[v * 3 + 2] - R[v * 3 + 2]); if (d > spost[v]) spost[v] = d; }
        triangoli(Q, true); } }
    fs.writeFileSync(cache, Buffer.concat([Buffer.from(occ.buffer), Buffer.from(spost.buffer)]));
  }
  const id = (i, j, k) => (k * D[1] + j) * D[0] + i, sx = 1, sy = D[0], sz = D[0] * D[1];
  // muro = pelle allargata di un cubetto (cosi' il guscio non ha forellini), poi si riempie da fuori: quello che non si raggiunge e' "dentro"
  const muro = new Uint8Array(N);
  for (let k = 1; k < D[2] - 1; k++) for (let j = 1; j < D[1] - 1; j++) for (let i = 1, p = id(1, j, k); i < D[0] - 1; i++, p++) if (occ[p]) { muro[p] = muro[p - sx] = muro[p + sx] = muro[p - sy] = muro[p + sy] = muro[p - sz] = muro[p + sz] = 1; }
  const fuori = new Uint8Array(N), coda = new Int32Array(N); let qa = 0, qb = 0;
  const seme = id(1, D[1] - 2, D[2] - 2); fuori[seme] = 1; coda[qb++] = seme;
  while (qa < qb) { const p = coda[qa++], i = p % D[0], j = Math.floor(p / D[0]) % D[1], k = Math.floor(p / sz);
    const prova = q => { if (!fuori[q] && !muro[q]) { fuori[q] = 1; coda[qb++] = q; } };
    if (i > 0) prova(p - sx); if (i < D[0] - 1) prova(p + sx); if (j > 0) prova(p - sy); if (j < D[1] - 1) prova(p + sy); if (k > 0) prova(p - sz); if (k < D[2] - 1) prova(p + sz); }
  // si ridanno i 2 cubetti tolti dal muro (vicino alla pelle decide la distanza esatta, non la griglia)
  for (let giro = 0; giro < 2; giro++) { const prima = fuori.slice();
    for (let k = 1; k < D[2] - 1; k++) for (let j = 1; j < D[1] - 1; j++) for (let i = 1, p = id(1, j, k); i < D[0] - 1; i++, p++) if (!prima[p] && (prima[p - sx] || prima[p + sx] || prima[p - sy] || prima[p + sy] || prima[p - sz] || prima[p + sz])) fuori[p] = 1; }
  // distanza dalla pelle che si muove (trasformata di distanza esatta, Felzenszwalb, un asse alla volta), in cubetti al quadrato
  const dist = new Float32Array(N), INF = 1e12; for (let p = 0; p < N; p++) dist[p] = (occ[p] & 2) ? 0 : INF;
  const max = Math.max(...D), f = new Float64Array(max), vv = new Int32Array(max), zz = new Float64Array(max + 1), dd = new Float64Array(max);
  const riga = (base, passo, n) => { for (let q = 0; q < n; q++) f[q] = dist[base + q * passo]; let k = 0; vv[0] = 0; zz[0] = -INF; zz[1] = INF;
    for (let q = 1; q < n; q++) { let s; do { const p = vv[k]; s = ((f[q] + q * q) - (f[p] + p * p)) / (2 * q - 2 * p); } while (s <= zz[k] && --k >= 0); k++; vv[k] = q; zz[k] = s; zz[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (zz[k + 1] < q) k++; const p = vv[k]; dd[q] = (q - p) * (q - p) + f[p]; } for (let q = 0; q < n; q++) dist[base + q * passo] = dd[q]; };
  for (let k = 0; k < D[2]; k++) for (let j = 0; j < D[1]; j++) riga(id(0, j, k), sx, D[0]);
  for (let k = 0; k < D[2]; k++) for (let i = 0; i < D[0]; i++) riga(id(i, 0, k), sy, D[1]);
  for (let j = 0; j < D[1]; j++) for (let i = 0; i < D[0]; i++) riga(id(i, j, 0), sz, D[2]);
  for (let p = 0; p < N; p++) dist[p] = Math.sqrt(Math.min(dist[p], 1e6)) * PASSO;
  const cella = p => { const i = Math.floor((p[0] - O[0]) / PASSO), j = Math.floor((p[1] - O[1]) / PASSO), k = Math.floor((p[2] - O[2]) / PASSO);
    return (i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2]) ? -1 : id(i, j, k); };
  return { O, D, passo: PASSO, clip: nomi, spostamento: spost, scheletro: sk, riposo: p => { const q = cella(p); return q >= 0 && (occ[q] & 1) === 1; },
    libero(p) { const q = cella(p); return q < 0 ? p[1] > O[1] : fuori[q] === 1; },
    mosso(p) { // interpolata fra i cubetti
      const x = (p[0] - O[0]) / PASSO - 0.5, y = (p[1] - O[1]) / PASSO - 0.5, z = (p[2] - O[2]) / PASSO - 0.5, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
      if (i < 0 || j < 0 || k < 0 || i >= D[0] - 1 || j >= D[1] - 1 || k >= D[2] - 1) return p[1] < O[1] + PASSO ? 0 : 1;
      const a = x - i, b = y - j, d = z - k, q = id(i, j, k), L = (u, v, t) => u + (v - u) * t;
      return L(L(L(dist[q], dist[q + sx], a), L(dist[q + sy], dist[q + sy + sx], a), b), L(L(dist[q + sz], dist[q + sz + sx], a), L(dist[q + sz + sy], dist[q + sz + sy + sx], a), b), d); },
  };
}
