/* THE BORG - KIT AVATAR: adatta un paio di scarpe di Meshy a un corpo (F o M), SENZA deformarle.
   Uso: node strumenti/avatar-kit/adatta-scarpe.mjs <cartella>/scheda.json   ->  <cartella>/oggetto.glb + adattamento.json

   Regole di Boris (tacchi F05, 10/12/2026): corpo, scheletro e proporzioni non si toccano; la scarpa si sposta, si ruota
   e si scala in modo uniforme e basta (niente deformazioni, stesso design e colori); destra e sinistra simmetriche.
   Le scarpe col tacco (scelta di Boris: "piede in posa da tacco"): il piede si mette in punta come una persona vera.
   Lo scheletro resta quello originale: cambia solo la POSA del piede, che il gioco aggiunge a ogni animazione:
   - osso Foot ruotato di "piede" radianti (tallone su), osso ToeBase ruotato all'indietro dello stesso angolo (dita piatte);
   - bacino alzato di "bacino" metri, cosi' la suola appoggia a terra.
   Questi numeri viaggiano nel file (extras.borg.posa) e B3.AvatarKit li applica quando la scarpa si indossa.

   Scheda (esempio F-SCA-01):
   { "codice": "F-SCA-01", "nome": "Tacchi F05", "sistema": "F", "slot": "piedi", "strato": "esterno", "zone": [],
     "sorgente": "sorgente-meshy.glb", "lato": "destra", "avanti": "-X",
     "uscita": "modelli/avatar/F/F-SCA-01.glb", "scala": 0.17, "piede": 0.8, "imbardata": 0.05, "appoggio": [0.02, 0.15], "triangoli": 4000, "texture": 1024 }
   - lato: quale scarpa c'e' nel file di Meshy (l'altra e' la sua copia allo specchio, identica);
   - avanti: verso cui punta la punta nel file di Meshy (-X, +X, -Z, +Z);
   - scala: scala uniforme (unita' Meshy -> metri); piede: angolo del piede in radianti; imbardata: punta un po' in fuori
     (come il piede del corpo);
   - appoggio: [z, y] del punto della soletta sotto la pianta del piede, in unita' Meshy dopo l'orientamento (punta verso +Z,
     suola a y = 0, centrata): li' va la pianta (sotto l'osso ToeBase);
   - triangoli: per scarpa, nella copia leggera; texture: lato massimo.
   Le misure le trova strumenti/avatar-kit/misura-scarpe.cjs (prova nel browser con le foto). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { weld, simplify, prune, dedup, quantize } from '@gltf-transform/functions';
import { io, datiCorpo, ZONE, STRATI, CODICE, M4, V, nomeOsso } from './comune.mjs';

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LATI = { Left: 1, Right: -1 };                     // +X = sinistra del corpo (guarda verso +Z)

/* quaternioni [x,y,z,w] */
const Q = {
  mul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; },
  inv: a => [-a[0], -a[1], -a[2], a[3]],
  asse: (ax, ang) => { const s = Math.sin(ang / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(ang / 2)]; },
  ruota(q, v) { const p = Q.mul(Q.mul(q, [v[0], v[1], v[2], 0]), Q.inv(q)); return [p[0], p[1], p[2]]; },
};

/* il paio: geometria della scarpa orientata (punta +Z, suola a y=0, centrata in x e z), in unita' Meshy */
function orienta(P, N, avanti) {
  const giro = { '-X': p => [p[2], p[1], -p[0]], '+X': p => [-p[2], p[1], p[0]], '+Z': p => p, '-Z': p => [-p[0], p[1], -p[2]] }[avanti];
  if (!giro) throw new Error('avanti sconosciuto: ' + avanti);
  const n = P.length / 3, Po = new Float32Array(n * 3), No = new Float32Array(n * 3), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) {
    const p = giro([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), q = giro([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]);
    for (let a = 0; a < 3; a++) { Po[i * 3 + a] = p[a]; No[i * 3 + a] = q[a]; mn[a] = Math.min(mn[a], p[a]); mx[a] = Math.max(mx[a], p[a]); }
  }
  const c = [(mn[0] + mx[0]) / 2, mn[1], (mn[2] + mx[2]) / 2];
  for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) Po[i * 3 + a] -= c[a];
  return { P: Po, N: No, dim: V.sub(mx, mn) };
}

export async function adatta(fileScheda) {
  const cartella = path.dirname(path.resolve(fileScheda)), s = JSON.parse(fs.readFileSync(fileScheda, 'utf8'));
  if (!CODICE.test(s.codice) || !/-SCA-/.test(s.codice)) throw new Error('codice non valido per scarpe: ' + s.codice + ' (es. F-SCA-01)');
  if (s.codice[0] !== s.sistema) throw new Error('il codice ' + s.codice + ' non e\' del sistema ' + s.sistema);
  if (!(s.strato in STRATI)) throw new Error('strato sconosciuto: ' + s.strato);
  (s.zone || []).forEach(z => { if (!ZONE.includes(z)) throw new Error('zona sconosciuta: ' + z); });
  for (const k of ['scala', 'piede', 'imbardata', 'appoggio', 'lato', 'avanti']) if (s[k] === undefined) throw new Error('manca "' + k + '" nella scheda');
  const IO = await io(), fileCorpo = path.join(RADICE, 'modelli/avatar', s.sistema, `CORPO-${s.sistema}.glb`);
  const rapporto = { codice: s.codice, sistema: s.sistema };

  // ---- 1. copia leggera della scarpa (la sorgente resta intatta)
  const docS = await IO.read(path.resolve(cartella, s.sorgente));
  const primS = docS.getRoot().listMeshes().flatMap(m => m.listPrimitives());
  if (primS.length !== 1) throw new Error('mi aspetto una scarpa sola (una maglia), trovate ' + primS.length);
  const triPrima = primS[0].getIndices().getCount() / 3;
  await MeshoptSimplifier.ready;
  await docS.transform(weld({ tolerance: 0.0005 }), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, (s.triangoli || 4000) / triPrima), error: 0.02 }));
  const ps = docS.getRoot().listMeshes()[0].listPrimitives()[0];
  const nodoS = docS.getRoot().listNodes().find(n => n.getMesh());
  const mS = nodoS.getWorldMatrix();
  const P0 = ps.getAttribute('POSITION').getArray(), N0 = ps.getAttribute('NORMAL').getArray(), UV = ps.getAttribute('TEXCOORD_0').getArray().slice(), I0 = ps.getIndices().getArray();
  const Pm = new Float32Array(P0.length), Nm = new Float32Array(N0.length);
  for (let i = 0; i < P0.length / 3; i++) { const p = M4.punto(mS, [P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]]), q = V.norm(M4.dir(mS, [N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2]])); Pm.set(p, i * 3); Nm.set(q, i * 3); }
  const sc = orienta(Pm, Nm, s.avanti), n1 = sc.P.length / 3;
  rapporto.sorgente = { triangoli: triPrima, misure: sc.dim.map(v => +v.toFixed(3)) };
  rapporto.copiaLeggera = { triangoliPerScarpa: I0.length / 3 };

  // ---- 2. il corpo a riposo e la posa da tacco (solo rotazioni del piede + bacino alzato)
  const docC = await IO.read(fileCorpo), c = datiCorpo(docC);
  const osso = nome => c.ossa[c.indice[nome]];
  const rot = m => M4.rotazione([m[0] / V.len([m[0], m[1], m[2]]), m[1] / V.len([m[0], m[1], m[2]]), m[2] / V.len([m[0], m[1], m[2]]), 0, m[4], m[5], m[6], 0, m[8], m[9], m[10], 0, 0, 0, 0, 1]);
  const a = s.piede, Ra = Q.asse([1, 0, 0], a), sc0 = s.scala, [zb, yb] = s.appoggio;
  const piedi = {};
  for (const lato of Object.keys(LATI)) {
    const F = osso(lato + 'Foot'), Tb = osso(lato + 'ToeBase'), qF = rot(F.mondo), qT = rot(Tb.mondo);
    const toe = V.add(F.pos, Q.ruota(Ra, V.sub(Tb.pos, F.pos)));            // dove va l'osso delle dita col piede ruotato
    piedi[lato] = { F, Tb, qF, qT, qF2: Q.mul(Ra, qF), toe, pianta: [toe[0], toe[1] - Tb.pos[1], toe[2]] };
  }
  const h = sc0 * yb - (piedi.Left.pianta[1] + piedi.Right.pianta[1]) / 2;   // di quanto sale il corpo
  rapporto.posa = { piede: +(a * 180 / Math.PI).toFixed(1) + ' gradi', bacino: +(h * 100).toFixed(1) + ' cm', scala: sc0,
    lunghezzaScarpa: +(sc.dim[2] * sc0 * 100).toFixed(1) + ' cm', altezzaScarpa: +(sc.dim[1] * sc0 * 100).toFixed(1) + ' cm' };

  // ---- 3. il paio nel mondo (corpo in posa da tacco), pesi su Foot (dietro) e ToeBase (davanti)
  const P = new Float32Array(n1 * 6), N = new Float32Array(n1 * 6), J = new Uint8Array(n1 * 8), W = new Float32Array(n1 * 8), UV2 = new Float32Array(n1 * 4), I = [];
  const destra = s.lato === 'destra';
  const ibmPosa = {}, contatti = {};
  Object.keys(LATI).forEach((lato, k) => {
    const sg = LATI[lato], pd = piedi[lato], specchio = (lato === 'Right') !== destra, yaw = s.imbardata * sg, qy = Q.asse([0, 1, 0], yaw);
    const off = V.mul(Q.ruota(qy, [0, yb, zb]), sc0), B = [pd.pianta[0] + 0, pd.pianta[1] + h, pd.pianta[2]];
    const base = [B[0] - off[0], 0, B[2] - off[2]], avanti = Q.ruota(qy, [0, 0, 1]);
    const jF = c.ossa.indexOf(pd.F), jT = c.ossa.indexOf(pd.Tb);
    let tacco = null, punta = null;
    for (let i = 0; i < n1; i++) {
      const lp = [sc.P[i * 3] * (specchio ? -1 : 1), sc.P[i * 3 + 1], sc.P[i * 3 + 2]], ln = [sc.N[i * 3] * (specchio ? -1 : 1), sc.N[i * 3 + 1], sc.N[i * 3 + 2]];
      const p = V.add(base, Q.ruota(qy, V.mul(lp, sc0))), nn = Q.ruota(qy, ln), o = (k * n1 + i);
      P.set(p, o * 3); N.set(nn, o * 3); UV2.set([UV[i * 2], UV[i * 2 + 1]], o * 2);
      const t = V.dot(V.sub(p, B), avanti), wT = Math.max(0, Math.min(1, (t + 0.02) / 0.035));      // dalla pianta in avanti: dita
      J.set([jF, jT, 0, 0], o * 4); W.set([1 - wT, wT, 0, 0], o * 4);
      if (t < -0.06 && (!tacco || p[1] < tacco[1])) tacco = p;                                       // punta del tacco (sotto, dietro)
      if (t > 0.02 && (!punta || p[1] < punta[1] - 1e-4 || (Math.abs(p[1] - punta[1]) < 1e-4 && t > V.dot(V.sub(punta, B), avanti)))) punta = p;
    }
    for (let t = 0; t < I0.length; t += 3) { const b = k * n1; if (specchio) I.push(b + I0[t], b + I0[t + 2], b + I0[t + 1]); else I.push(b + I0[t], b + I0[t + 1], b + I0[t + 2]); }
    // matrici delle ossa del piede NELLA POSA DA TACCO (il resto dello scheletro resta a riposo, con il bacino alzato)
    const mF = M4.daTRS(V.add(pd.F.pos, [0, h, 0]), pd.qF2, [1, 1, 1]), mT = M4.daTRS(V.add(pd.toe, [0, h, 0]), pd.qT, [1, 1, 1]);
    ibmPosa[jF] = M4.inv(mF); ibmPosa[jT] = M4.inv(mT);
    contatti[lato] = { tacco: M4.punto(ibmPosa[jF], tacco).map(v => +v.toFixed(4)), punta: M4.punto(ibmPosa[jT], punta).map(v => +v.toFixed(4)) };
    if (lato === 'Left') rapporto.posa.pianta = B.map(v => +v.toFixed(3));
  });
  // la posa che il gioco aggiunge a ogni animazione: rotazione in piu' nello spazio dell'osso (E = Qmondo^-1 * R * Qmondo)
  const posa = { ossa: {}, bacino: +h.toFixed(4) };
  for (const lato of Object.keys(LATI)) {
    const pd = piedi[lato];
    posa.ossa[lato + 'Foot'] = Q.mul(Q.mul(Q.inv(pd.qF), Ra), pd.qF).map(v => +v.toFixed(6));
    posa.ossa[lato + 'ToeBase'] = Q.mul(Q.mul(Q.inv(pd.qT), Q.inv(Ra)), pd.qT).map(v => +v.toFixed(6));
  }

  // ---- 4. documento d'uscita: copia del corpo (stesso scheletro), mesh sostituita, IBM del piede = posa da tacco
  const out = await IO.read(fileCorpo), oR = out.getRoot();
  const oNodo = oR.listNodes().find(nn => nn.getMesh() && nn.getSkin()), oSkin = oNodo.getSkin();
  oNodo.getMesh().listPrimitives().forEach(p => p.dispose());
  oR.listMaterials().forEach(m => m.dispose()); oR.listTextures().forEach(t => t.dispose());
  oR.listNodes().filter(nn => /^aggancio-/.test(nn.getName())).forEach(nn => nn.dispose());
  const giunti = oSkin.listJoints().map(j => nomeOsso(j.getName()));
  if (giunti.join() !== c.ossa.map(o => o.nome).join()) throw new Error('ordine delle ossa diverso fra corpo e copia');
  const ibmAcc = oSkin.getInverseBindMatrices(), ibm = ibmAcc.getArray().slice();
  Object.entries(ibmPosa).forEach(([j, m]) => ibm.set(m, +j * 16)); ibmAcc.setArray(ibm);
  const buf = oR.listBuffers()[0], lato = s.texture || 1024;
  const mO = out.createMaterial(s.codice);
  const mat = ps.getMaterial();
  if (mat) {
    mO.setBaseColorFactor(mat.getBaseColorFactor()).setRoughnessFactor(mat.getRoughnessFactor()).setMetallicFactor(mat.getMetallicFactor()).setDoubleSided(false).setAlphaMode(mat.getAlphaMode());
    for (const [get, set, q] of [['getBaseColorTexture', 'setBaseColorTexture', 90], ['getNormalTexture', 'setNormalTexture', 90], ['getMetallicRoughnessTexture', 'setMetallicRoughnessTexture', 88]]) {
      const t = mat[get](); if (!t) continue;
      const img = await sharp(Buffer.from(t.getImage())).resize(lato, lato, { fit: 'fill' }).webp({ quality: q }).toBuffer();
      mO[set](out.createTexture(get.slice(3)).setImage(img).setMimeType('image/webp'));
    }
  }
  const Z = new Float32Array(n1 * 2).fill(ZONE.indexOf('piede'));
  const pr = out.createPrimitive().setMaterial(mO)
    .setIndices(out.createAccessor().setType('SCALAR').setArray(n1 * 2 > 65535 ? new Uint32Array(I) : new Uint16Array(I)).setBuffer(buf))
    .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(P).setBuffer(buf))
    .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(N).setBuffer(buf))
    .setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(UV2).setBuffer(buf))
    .setAttribute('JOINTS_0', out.createAccessor().setType('VEC4').setArray(J).setBuffer(buf))
    .setAttribute('WEIGHTS_0', out.createAccessor().setType('VEC4').setArray(W).setBuffer(buf))
    .setAttribute('_ZONA', out.createAccessor().setType('SCALAR').setArray(Z).setBuffer(buf));
  oNodo.getMesh().addPrimitive(pr);
  // la mappa delle normali di Meshy serve le tangenti: three le calcola da solo dalle uv (MeshStandardMaterial senza TANGENT)
  oNodo.setName(s.codice); oNodo.getMesh().setName(s.codice);
  const extras = { borg: { tipo: 'oggetto', versione: 1, codice: s.codice, nome: s.nome || s.codice, sistema: s.sistema, slot: s.slot, strato: s.strato,
    zone: s.zone || [], spegne: [], incompatibili: s.incompatibili || [], gemello: s.gemello || null, aggancio: null, colori: s.colori || [],
    stato: s.stato || 'prova', posa, contatti } };
  oR.listScenes()[0].setName(s.codice).setExtras(extras);
  await out.transform(prune({ keepLeaves: true }), dedup(), quantize({ pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0)$/ }));
  const fileOut = path.join(cartella, 'oggetto.glb'); await IO.write(fileOut, out);
  if (s.uscita) { const dest = path.resolve(RADICE, s.uscita); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(fileOut, dest); rapporto.uscita = s.uscita; }
  rapporto.kb = Math.round(fs.statSync(fileOut).size / 1024); rapporto.triangoli = I.length / 3;
  rapporto.contatti = contatti; rapporto.posaOssa = posa;
  fs.writeFileSync(path.join(cartella, 'adattamento.json'), JSON.stringify(rapporto, null, 1));
  return rapporto;
}

if (process.argv[1] && process.argv[1].endsWith('adatta-scarpe.mjs')) {
  const f = process.argv[2]; if (!f) { console.error('uso: node strumenti/avatar-kit/adatta-scarpe.mjs <scheda.json>'); process.exit(1); }
  console.log(JSON.stringify(await adatta(f), null, 1));
}
