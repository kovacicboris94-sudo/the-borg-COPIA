/* THE BORG - KIT AVATAR: pezzi in comune agli strumenti che preparano corpi, animazioni e capi.
   Due sistemi indipendenti (decisione di Boris, 10/12/2026): F = corpo femminile, M = corpo maschile.
   Ogni sistema tiene il SUO scheletro originale (24 ossa Mixamo di Meshy): qui si cambia solo l'unita' (cm -> m),
   non le lunghezze ne' le pose. Gli originali non si toccano mai: gli strumenti leggono un file e ne scrivono un altro. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

export const SISTEMI = ['F', 'M'];

/* Zone del corpo: ogni vertice del corpo (e di ogni capo) ha il numero della sua zona nell'attributo _ZONA.
   Un capo dichiara le zone che copre: il gioco non disegna quelle zone del corpo (ne' dei capi sotto). */
export const ZONE = ['testa', 'collo', 'petto', 'pancia', 'bacino', 'coscia-alta', 'coscia', 'polpaccio', 'caviglia', 'piede',
  'braccio-alto', 'braccio', 'avambraccio', 'mano'];

/* Slot e strati. Lo spessore (metri) e' la distanza minima dalla pelle a cui lo strumento porta il capo. */
export const STRATI = { pelle: 0, aderente: 0.002, normale: 0.006, spesso: 0.012, esterno: 0.02 };
export const SLOT = ['capelli', 'testa', 'viso', 'collo', 'busto-1', 'busto-2', 'busto-3', 'gambe', 'piedi', 'mani', 'schiena', 'polsi', 'unghie', 'cosplay'];
export const CATEGORIE = { CAP: 'capelli', TOP: 'busto-1', FEL: 'busto-2', MAG: 'busto-2', GIA: 'busto-3', PAN: 'gambe', JEA: 'gambe', GON: 'gambe', LEG: 'gambe',
  SCA: 'piedi', ACC: null, UNG: 'unghie', COS: 'cosplay' };
export const CODICE = /^[FM]-(CAP|TOP|FEL|MAG|GIA|PAN|JEA|GON|LEG|SCA|ACC|UNG|COS)-\d{2,3}$/;

/* Budget per il telefono (triangoli; texture lato massimo). Piedi: per il paio (i tacchi F05 hanno fibbia e cinturini sottili:
   sotto 4000 triangoli per scarpa si rovinano). Capelli: tagli veri a strati (cuffia + fogli + ciocche coi bordi sfrangiati):
   con 4000 triangoli e 512 px venivano un casco; 12000 e una texture 1024 restano leggeri (un solo disegno per acconciatura). */
export const BUDGET = { corpo: [10000, 1024], capelli: [12000, 1024], 'busto-1': [3000, 512], 'busto-2': [3000, 512], 'busto-3': [3000, 512], gambe: [2500, 512],
  piedi: [8000, 1024], testa: [1500, 512], viso: [1500, 256], collo: [1500, 256], mani: [1500, 256], schiena: [1500, 512], polsi: [1500, 256], cosplay: [12000, 1024] };

export const AGGANCI = ['testa-cima', 'fronte', 'occhi', 'orecchio-sx', 'orecchio-dx', 'collo', 'petto', 'schiena', 'vita',
  'polso-sx', 'polso-dx', 'mano-sx', 'mano-dx', 'caviglia-sx', 'caviglia-dx'];

export async function io() {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

export const nomeOsso = n => n.replace('mixamorig:', '').replace('mixamorig', '');

/* Porta l'Armature da scala 0,01 (ossa in centimetri) a scala 1 (metri). Le ossa restano identiche nel mondo:
   cambiano solo i numeri. Inverse bind matrix: IBM' = S(k) * IBM. Traslazioni delle animazioni: * k. */
export function scalaUno(doc) {
  const root = doc.getRoot();
  const arm = root.listNodes().find(n => { const s = n.getScale(); return Math.abs(s[0] - 0.01) < 1e-6 && n.listChildren().length; });
  if (!arm) return 1;
  const k = arm.getScale()[0];
  arm.setScale([1, 1, 1]);
  const giunti = new Set(); root.listSkins().forEach(s => s.listJoints().forEach(j => giunti.add(j)));
  const sotto = []; (function giu(n) { n.listChildren().forEach(c => { sotto.push(c); giu(c); }); })(arm);
  for (const n of sotto) { const t = n.getTranslation(); n.setTranslation([t[0] * k, t[1] * k, t[2] * k]); }
  // la mesh (figlia dell'Armature, senza trasformazioni) prima stava a scala 0,01: i suoi vertici sono gia' in metri
  for (const s of root.listSkins()) {
    const acc = s.getInverseBindMatrices(), a = acc.getArray().slice();
    for (let i = 0; i < acc.getCount(); i++) for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) a[i * 16 + col * 4 + row] *= k;
    acc.setArray(a);
  }
  for (const an of root.listAnimations()) for (const ch of an.listChannels()) if (ch.getTargetPath() === 'translation') {
    const out = ch.getSampler().getOutput(), a = out.getArray().slice(); for (let i = 0; i < a.length; i++) a[i] *= k; out.setArray(a);
  }
  return k;
}

/* ---------- piccola matematica (matrici colonna per colonna come glTF) ---------- */
export const M4 = {
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  punto(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; },
  dir(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]; },
  inv(m) { // inversa generale 4x4
    const a = m, o = new Array(16);
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  },
  daTRS(t, q, s) { const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]; },
  rotazione(m) { // quaternione della parte di rotazione (matrice senza scala)
    const m11 = m[0], m12 = m[4], m13 = m[8], m21 = m[1], m22 = m[5], m23 = m[9], m31 = m[2], m32 = m[6], m33 = m[10], tr = m11 + m22 + m33; let x, y, z, w, s;
    if (tr > 0) { s = 0.5 / Math.sqrt(tr + 1); w = 0.25 / s; x = (m32 - m23) * s; y = (m13 - m31) * s; z = (m21 - m12) * s; }
    else if (m11 > m22 && m11 > m33) { s = 2 * Math.sqrt(1 + m11 - m22 - m33); w = (m32 - m23) / s; x = 0.25 * s; y = (m12 + m21) / s; z = (m13 + m31) / s; }
    else if (m22 > m33) { s = 2 * Math.sqrt(1 + m22 - m11 - m33); w = (m13 - m31) / s; x = (m12 + m21) / s; y = 0.25 * s; z = (m23 + m32) / s; }
    else { s = 2 * Math.sqrt(1 + m33 - m11 - m22); w = (m21 - m12) / s; x = (m13 + m31) / s; y = (m23 + m32) / s; z = 0.25 * s; }
    return [x, y, z, w];
  },
};
export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

/* Dati del corpo a riposo, gia' in metri (dopo scalaUno): vertici, normali, uv, pesi, triangoli, ossa (nome, posizione nel mondo). */
export function datiCorpo(doc) {
  const root = doc.getRoot(), skin = root.listSkins()[0];
  const nodoMesh = root.listNodes().find(n => n.getMesh() && n.getSkin());
  const prim = nodoMesh.getMesh().listPrimitives()[0];
  const giunti = skin.listJoints();
  const ossa = giunti.map(j => ({ nome: nomeOsso(j.getName()), nodo: j, mondo: j.getWorldMatrix() }));
  ossa.forEach(o => { o.pos = [o.mondo[12], o.mondo[13], o.mondo[14]]; });
  const at = n => prim.getAttribute(n);
  const flt = a => { // attributi quantizzati (normalizzati) -> float
    const arr = a.getArray(); if (!a.getNormalized() || arr instanceof Float32Array) return arr;
    const div = arr instanceof Int8Array ? 127 : arr instanceof Uint8Array ? 255 : arr instanceof Int16Array ? 32767 : 65535;
    return Float32Array.from(arr, v => Math.max(-1, v / div));
  };
  return { doc, prim, skin, nodoMesh, ossa, indice: Object.fromEntries(ossa.map((o, i) => [o.nome, i])),
    P: flt(at('POSITION')), N: flt(at('NORMAL')), UV: flt(at('TEXCOORD_0')), J: at('JOINTS_0').getArray(), W: flt(at('WEIGHTS_0')),
    I: prim.getIndices().getArray(), n: at('POSITION').getCount(), materiale: prim.getMaterial() };
}

/* Zona di ogni vertice del corpo: gruppo dall'osso col peso maggiore, poi la posizione lungo la catena dell'arto. */
export function calcolaZone(c) {
  const z = new Uint8Array(c.n), O = n => c.ossa[c.indice[n]].pos;
  const proietta = (p, catena) => { // parametro continuo lungo la spezzata delle ossa (0 = primo giunto, 1 = secondo...)
    let best = 1e9, s = 0;
    for (let i = 0; i < catena.length - 1; i++) { const a = catena[i], b = catena[i + 1], ab = V.sub(b, a), t0 = V.dot(V.sub(p, a), ab) / V.dot(ab, ab), t = Math.max(i === 0 ? -1 : 0, Math.min(i === catena.length - 2 ? 2 : 1, t0));
      const d = V.len(V.sub(p, V.add(a, V.mul(ab, t)))); if (d < best) { best = d; s = i + t; } }
    return s;
  };
  const Z = n => ZONE.indexOf(n);
  for (let v = 0; v < c.n; v++) {
    let bi = 0, bw = -1; for (let k = 0; k < 4; k++) if (c.W[v * 4 + k] > bw) { bw = c.W[v * 4 + k]; bi = c.J[v * 4 + k]; }
    const nome = c.ossa[bi].nome, p = [c.P[v * 3], c.P[v * 3 + 1], c.P[v * 3 + 2]], lato = /^Left/.test(nome) ? 'Left' : 'Right';
    if (/Head|headfront/.test(nome)) z[v] = Z('testa');
    else if (nome === 'Neck') z[v] = p[1] > O('Head')[1] - 0.01 ? Z('testa') : Z('collo');
    else if (/Shoulder|Arm|Hand/.test(nome)) {
      const s = proietta(p, [O(lato + 'Arm'), O(lato + 'ForeArm'), O(lato + 'Hand')]);
      z[v] = /Shoulder/.test(nome) && s < 0.15 ? Z('petto') : s < 0.5 ? Z('braccio-alto') : s < 1 ? Z('braccio') : s < 2 ? Z('avambraccio') : Z('mano');
    } else if (/UpLeg|Leg|Foot|Toe/.test(nome)) {
      const s = proietta(p, [O(lato + 'UpLeg'), O(lato + 'Leg'), O(lato + 'Foot')]);
      z[v] = /Foot|Toe/.test(nome) || s >= 2 ? Z('piede') : s < 0.4 ? Z('coscia-alta') : s < 1 ? Z('coscia') : s < 1.72 ? Z('polpaccio') : Z('caviglia');
      if (z[v] === Z('coscia-alta') && p[1] > O('Hips')[1] - 0.05) z[v] = Z('bacino');
    } else { // busto
      const y = p[1];
      z[v] = y >= O('Neck')[1] ? Z('collo') : y >= O('Spine1')[1] + 0.35 * (O('Spine2')[1] - O('Spine1')[1]) ? Z('petto') : y >= O('Spine')[1] ? Z('pancia') : Z('bacino');
    }
  }
  return z;
}

/* Triangolo piu' vicino a un punto (forza bruta su una griglia): restituisce punto, normale, baricentriche, triangolo. */
export function cercaVicino(P, I, N) {
  const nt = I.length / 3, C = 0.05, griglia = new Map(), chiave = (x, y, z) => x + ',' + y + ',' + z;
  for (let t = 0; t < nt; t++) {
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let k = 0; k < 3; k++) { const i = I[t * 3 + k]; for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i * 3 + a]); mx[a] = Math.max(mx[a], P[i * 3 + a]); } }
    for (let x = Math.floor(mn[0] / C); x <= Math.floor(mx[0] / C); x++) for (let y = Math.floor(mn[1] / C); y <= Math.floor(mx[1] / C); y++) for (let z = Math.floor(mn[2] / C); z <= Math.floor(mx[2] / C); z++) {
      const k = chiave(x, y, z); if (!griglia.has(k)) griglia.set(k, []); griglia.get(k).push(t); }
  }
  const vp = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  function vicinoTri(p, a, b, c) { // Ericson, Real-Time Collision Detection 5.1.5
    const ab = V.sub(b, a), ac = V.sub(c, a), ap = V.sub(p, a), d1 = V.dot(ab, ap), d2 = V.dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
    const bp = V.sub(p, b), d3 = V.dot(ab, bp), d4 = V.dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
    const cp = V.sub(p, c), d5 = V.dot(ab, cp), d6 = V.dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0, 1 - w, w]; }
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [1 - v - w, v, w];
  }
  return function (p) {
    let best = null, bd = 1e9;
    for (let r = 0; r < 8 && (!best || bd > (r - 1) * C); r++) {
      const cx = Math.floor(p[0] / C), cy = Math.floor(p[1] / C), cz = Math.floor(p[2] / C);
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (let z = cz - r; z <= cz + r; z++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy), Math.abs(z - cz)) !== r) continue;
        const l = griglia.get(chiave(x, y, z)); if (!l) continue;
        for (const t of l) { const i0 = I[t * 3], i1 = I[t * 3 + 1], i2 = I[t * 3 + 2], a = vp(i0), b = vp(i1), c = vp(i2), bc = vicinoTri(p, a, b, c);
          const q = [a[0] * bc[0] + b[0] * bc[1] + c[0] * bc[2], a[1] * bc[0] + b[1] * bc[1] + c[1] * bc[2], a[2] * bc[0] + b[2] * bc[1] + c[2] * bc[2]];
          const d = V.len(V.sub(p, q)); if (d < bd) { bd = d; best = { t, bc, q, i: [i0, i1, i2] }; } }
      }
    }
    if (!best) return null;
    const n = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) n[a] += N[best.i[k] * 3 + a] * best.bc[k];
    best.n = V.norm(n); best.d = bd; return best;
  };
}
