/* THE BORG - KIT AVATAR: adatta un capo (di solito uscito da Meshy) al corpo del SUO sistema, senza ritocchi a mano.
   Uso: node strumenti/avatar-kit/adatta-capo.mjs <scheda.json>
   La scheda (accanto al file sorgente) dice tutto:
   {
     "codice": "F-TOP-01", "nome": "Maglietta base", "sistema": "F",
     "slot": "busto-1", "strato": "normale",                 // pelle | aderente | normale | spesso | esterno
     "zone": ["petto", "pancia", "braccio-alto"],             // zone del corpo che il capo copre (il gioco le nasconde)
     "sorgente": "sorgente-meshy.glb",                        // il file di Meshy, mai modificato
     "allinea": "zone",                                       // zone (default) | nessuno | { "scala": 1, "sposta": [x,y,z] }
     "pesiMorbidi": 0,                                        // giri di ammorbidimento dei pesi (gonne e cappotti: 20-40)
     "aggancio": null, "larghezza": null                      // solo oggetti rigidi: punto di aggancio e larghezza in metri
   }
   Scrive accanto: oggetto.glb (pronto per B3.AvatarKit.indossa) e adattamento.json (numeri dell'adattamento).
   Passi: 1 allinea alle zone del corpo; 2 riduce i triangoli al budget dello slot; 3 spinge fuori dalla pelle ogni punto
   sotto lo spessore del suo strato (con ammorbidimento, cosi' niente pieghe); 4 copia i pesi dal punto del corpo piu' vicino;
   5 copia la zona; 6 scrive il file con lo stesso scheletro del corpo (stesse ossa, stesse inverse bind matrix). */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { Document } from '@gltf-transform/core';
import { prune, dedup, quantize, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { io, datiCorpo, ZONE, STRATI, BUDGET, CODICE, M4, V, cercaVicino } from './comune.mjs';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

/* tutte le primitive della sorgente, con le trasformazioni dei nodi applicate (Meshy esporta a volte nodi scalati/ruotati) */
function primitiveMondo(doc) {
  const out = [];
  for (const n of doc.getRoot().listNodes()) {
    const mesh = n.getMesh(); if (!mesh) continue; const m = n.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const P = p.getAttribute('POSITION').getArray(), Q = new Float32Array(P.length);
      for (let i = 0; i < P.length; i += 3) { const q = M4.punto(m, [P[i], P[i + 1], P[i + 2]]); Q[i] = q[0]; Q[i + 1] = q[1]; Q[i + 2] = q[2]; }
      out.push({ p, P: Q });
    }
  }
  return out;
}

function vicini(I, n) { const v = Array.from({ length: n }, () => new Set()); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; v[a].add(b); v[b].add(a); } return v.map(s => [...s]); }

/* normali lisce, saldando i punti nella stessa posizione (le cuciture UV di Meshy duplicano i vertici) */
function normali(P, I) {
  const n = P.length / 3, chiave = i => `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
  const gruppo = new Map(), g = new Int32Array(n); for (let i = 0; i < n; i++) { const k = chiave(i); if (!gruppo.has(k)) gruppo.set(k, gruppo.size); g[i] = gruppo.get(k); }
  const acc = new Float32Array(gruppo.size * 3);
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], f = V.cross(V.sub([P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], pa), V.sub([P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], pa));
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) acc[g[i] * 3 + k] += f[k]; }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = V.norm([acc[g[i] * 3], acc[g[i] * 3 + 1], acc[g[i] * 3 + 2]]); N[i * 3] = v[0]; N[i * 3 + 1] = v[1]; N[i * 3 + 2] = v[2]; }
  return N;
}

export async function adatta(fileScheda) {
  const cartella = path.dirname(path.resolve(fileScheda)), s = JSON.parse(fs.readFileSync(fileScheda, 'utf8'));
  if (!CODICE.test(s.codice)) throw new Error('codice non valido: ' + s.codice + ' (es. F-TOP-01)');
  if (s.codice[0] !== s.sistema) throw new Error('il codice ' + s.codice + ' non e\' del sistema ' + s.sistema);
  if (!(s.strato in STRATI)) throw new Error('strato sconosciuto: ' + s.strato);
  (s.zone || []).forEach(z => { if (!ZONE.includes(z)) throw new Error('zona sconosciuta: ' + z); });
  const IO = await io(), fileCorpo = path.join(RADICE, 'modelli/avatar', s.sistema, `CORPO-${s.sistema}.glb`);
  const docC = await IO.read(fileCorpo), c = datiCorpo(docC), metaC = docC.getRoot().listScenes()[0].getExtras().borg;
  const zonaC = c.prim.getAttribute('_ZONA').getArray();
  const docS = await IO.read(path.join(cartella, s.sorgente));
  await docS.transform(weld({ tolerance: 0.0001 }));
  const prims = primitiveMondo(docS);
  if (!prims.length) throw new Error('la sorgente non ha maglie');
  const rapporto = { codice: s.codice, sistema: s.sistema, primitive: [] };

  // ---- 1. allinea: scatola del capo -> scatola delle zone coperte (+ spessore)
  const sp = STRATI[s.strato];
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  prims.forEach(({ P }) => { for (let i = 0; i < P.length; i += 3) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[i + a]); mx[a] = Math.max(mx[a], P[i + a]); } });
  let scala = 1, sposta = [0, 0, 0];
  if (s.aggancio) { // oggetto rigido: larghezza richiesta, centrato sul punto di aggancio
    const ag = metaC.agganci[s.aggancio]; if (!ag) throw new Error('aggancio sconosciuto: ' + s.aggancio);
    scala = s.larghezza ? s.larghezza / (mx[0] - mn[0]) : 1;
    const cen = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2];
    sposta = V.sub(V.add(ag, s.spostaAggancio || [0, 0, 0]), V.mul(cen, scala));
  } else if (s.allinea && typeof s.allinea === 'object') { scala = s.allinea.scala || 1; sposta = s.allinea.sposta || [0, 0, 0]; }
  else if (s.allinea !== 'nessuno') {
    const bit = new Set(s.zone.map(z => ZONE.indexOf(z))); let zm = [1e9, 1e9, 1e9], zx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < c.n; i++) if (bit.has(zonaC[i])) for (let a = 0; a < 3; a++) { zm[a] = Math.min(zm[a], c.P[i * 3 + a]); zx[a] = Math.max(zx[a], c.P[i * 3 + a]); }
    zm = zm.map(v => v - sp); zx = zx.map(v => v + sp);
    const altC = mx[1] - mn[1], altZ = zx[1] - zm[1];
    scala = Math.abs(altZ / altC - 1) < 0.02 ? 1 : altZ / altC;
    const cC = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2].map(v => v * scala), cZ = [(zm[0] + zx[0]) / 2, (zm[1] + zx[1]) / 2, (zm[2] + zx[2]) / 2];
    sposta = V.sub(cZ, cC);
    // rifinitura (ICP con scala): ogni punto cerca il suo punto "giusto" (pelle + spessore dello strato) e si risolve
    // scala + spostamento ai minimi quadrati; 40 giri. La scatola da sola sbaglia (il capo deborda dalle zone).
    const campione = []; prims.forEach(({ P }) => { const passo = Math.max(1, Math.floor(P.length / 3 / 800)); for (let i = 0; i < P.length / 3; i += passo) campione.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); });
    const vic0 = cercaVicino(c.P, c.I, c.N); let best = 0;
    for (let giro = 0; giro < 40; giro++) {
      const coppie = []; let e = 0;
      for (const p of campione) { const v = V.add(V.mul(p, scala), sposta), q = vic0(v); if (!q || q.d > 0.12) continue;
        const d = V.dot(V.sub(v, q.q), q.n); e += Math.abs(d - sp); coppie.push([p, V.add(q.q, V.mul(q.n, sp + 0.002))]); }
      best = e / Math.max(1, coppie.length);
      const pm = [0, 0, 0], qm = [0, 0, 0]; coppie.forEach(([p, q]) => { for (let a = 0; a < 3; a++) { pm[a] += p[a] / coppie.length; qm[a] += q[a] / coppie.length; } });
      let num = 0, den = 0; coppie.forEach(([p, q]) => { const dp = V.sub(p, pm), dq = V.sub(q, qm); num += V.dot(dp, dq); den += V.dot(dp, dp); });
      const k = num / den, t = V.sub(qm, V.mul(pm, k));
      const fermo = Math.abs(k - scala) < 1e-5 && V.len(V.sub(t, sposta)) < 1e-5; scala = k; sposta = t; if (fermo) break;
    }
    rapporto.distanzaMedia = +(best * 1000).toFixed(1) + ' mm';
  }
  rapporto.allineamento = { scala: +scala.toFixed(4), sposta: sposta.map(v => +v.toFixed(4)) };

  // ---- documento d'uscita: copia del corpo (scheletro, pelle, inverse bind matrix identiche), mesh sostituita
  const out = await IO.read(fileCorpo), oR = out.getRoot();
  const oNodo = oR.listNodes().find(n => n.getMesh() && n.getSkin()), oSkin = oNodo.getSkin();
  oNodo.getMesh().listPrimitives().forEach(p => p.dispose());
  oR.listMaterials().forEach(m => m.dispose()); oR.listTextures().forEach(t => t.dispose());
  oR.listNodes().filter(n => /^aggancio-/.test(n.getName())).forEach(n => n.dispose());
  const buf = oR.listBuffers()[0], vicinoC = cercaVicino(c.P, c.I, c.N), lato = (BUDGET[s.slot] || [3000, 512])[1];
  const nodoRigido = s.aggancio ? out.createNode(s.codice) : null;

  // budget di triangoli dello slot: si riduce prima di spingere
  const budget = (BUDGET[s.slot] || [3000])[0];
  let triTot = prims.reduce((a, { p }) => a + p.getIndices().getCount() / 3, 0);
  if (triTot > budget) {
    await MeshoptSimplifier.ready;
    await docS.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / triTot * 0.97, error: 0.01, lockBorder: true }));
    prims.splice(0, prims.length, ...primitiveMondo(docS));
    rapporto.ridotto = { da: triTot, a: prims.reduce((a, { p }) => a + p.getIndices().getCount() / 3, 0) };
  }

  for (const { p, P: Pm } of prims) {
    const n = Pm.length / 3, I = p.getIndices().getArray(), P = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) P[i * 3 + a] = Pm[i * 3 + a] * scala + sposta[a];
    const stat = { vertici: n, triangoli: I.length / 3, spinti: 0, spintaMax: 0 };
    let J = new Uint8Array(n * 4), W = new Float32Array(n * 4), Z = new Float32Array(n);
    if (!s.aggancio) {
      // ---- 3. spinta fuori dalla pelle, con ammorbidimento (3 giri: liscia lo spostamento, poi rispetta di nuovo lo spessore)
      const vic = vicini(I, n), base = P.slice(), D = new Float32Array(n * 3);
      const vincola = () => { let k = 0; for (let i = 0; i < n; i++) { const v = [base[i * 3] + D[i * 3], base[i * 3 + 1] + D[i * 3 + 1], base[i * 3 + 2] + D[i * 3 + 2]], q = vicinoC(v);
        if (!q || q.d > 0.1) continue; const d = V.dot(V.sub(v, q.q), q.n);
        if (d < sp) { const g = sp - d; for (let a = 0; a < 3; a++) D[i * 3 + a] += q.n[a] * g; k++; } } return k; };
      stat.spinti = vincola();
      for (let giro = 0; giro < 3; giro++) {
        const L = D.slice(); for (let i = 0; i < n; i++) { if (!vic[i].length) continue; const m = [0, 0, 0]; vic[i].forEach(j => { for (let a = 0; a < 3; a++) m[a] += D[j * 3 + a]; });
          for (let a = 0; a < 3; a++) L[i * 3 + a] = 0.5 * D[i * 3 + a] + 0.5 * m[a] / vic[i].length; }
        D.set(L); vincola();
      }
      for (let i = 0; i < n; i++) { const l = V.len([D[i * 3], D[i * 3 + 1], D[i * 3 + 2]]); stat.spintaMax = Math.max(stat.spintaMax, l); for (let a = 0; a < 3; a++) P[i * 3 + a] = base[i * 3 + a] + D[i * 3 + a]; }
      // ---- 4. pesi e 5. zone dal punto del corpo piu' vicino
      const PW = Array.from({ length: n }, () => new Map());
      for (let i = 0; i < n; i++) {
        const q = vicinoC([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), m = PW[i];
        for (let k = 0; k < 3; k++) for (let h = 0; h < 4; h++) { const w = c.W[q.i[k] * 4 + h] * q.bc[k]; if (w > 0) { const j = c.J[q.i[k] * 4 + h]; m.set(j, (m.get(j) || 0) + w); } }
        const kz = q.bc[0] >= q.bc[1] && q.bc[0] >= q.bc[2] ? 0 : q.bc[1] >= q.bc[2] ? 1 : 2; Z[i] = zonaC[q.i[kz]];
      }
      for (let giro = 0; giro < (s.pesiMorbidi || 0); giro++) { // gonne, cappotti: pesi sfumati tra le gambe
        const nuovi = PW.map((m, i) => { const r = new Map(); const add = (mm, f) => mm.forEach((w, j) => r.set(j, (r.get(j) || 0) + w * f)); add(m, 0.5); vic[i].forEach(j => add(PW[j], 0.5 / vic[i].length)); return r; });
        PW.splice(0, n, ...nuovi);
      }
      for (let i = 0; i < n; i++) { const top = [...PW[i].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, b) => a + b[1], 0) || 1;
        top.forEach(([j, w], h) => { J[i * 4 + h] = j; W[i * 4 + h] = w / sum; }); }
    } else {
      for (let i = 0; i < n; i++) Z[i] = ZONE.indexOf('testa');
    }
    const N = normali(P, I);
    // ---- materiale: copia della sorgente con texture al lato massimo dello slot
    const mS = p.getMaterial(), mO = out.createMaterial((mS && mS.getName()) || s.codice);
    if (mS) {
      mO.setBaseColorFactor(mS.getBaseColorFactor()).setRoughnessFactor(mS.getRoughnessFactor()).setMetallicFactor(mS.getMetallicFactor()).setDoubleSided(true).setAlphaMode(mS.getAlphaMode());
      for (const [get, set, q] of [['getBaseColorTexture', 'setBaseColorTexture', 88], ['getNormalTexture', 'setNormalTexture', 90], ['getMetallicRoughnessTexture', 'setMetallicRoughnessTexture', 88]]) {
        const t = mS[get](); if (!t) continue;
        const img = await sharp(Buffer.from(t.getImage())).resize(lato, lato, { fit: 'fill' }).webp({ quality: q }).toBuffer();
        mO[set](out.createTexture(get.slice(3)).setImage(img).setMimeType('image/webp'));
      }
    }
    const pr = out.createPrimitive().setMaterial(mO)
      .setIndices(out.createAccessor().setType('SCALAR').setArray(n > 65535 ? new Uint32Array(I) : new Uint16Array(I)).setBuffer(buf))
      .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(P).setBuffer(buf))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(N).setBuffer(buf))
      .setAttribute('_ZONA', out.createAccessor().setType('SCALAR').setArray(Z).setBuffer(buf));
    const uv = p.getAttribute('TEXCOORD_0'); if (uv) pr.setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(uv.getArray().slice()).setBuffer(buf));
    if (!s.aggancio) {
      pr.setAttribute('JOINTS_0', out.createAccessor().setType('VEC4').setArray(J).setBuffer(buf)).setAttribute('WEIGHTS_0', out.createAccessor().setType('VEC4').setArray(W).setBuffer(buf));
      oNodo.getMesh().addPrimitive(pr);
    } else { // rigido: coordinate relative al punto di aggancio
      const ag = metaC.agganci[s.aggancio]; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) P[i * 3 + a] -= ag[a];
      pr.getAttribute('POSITION').setArray(P);
      nodoRigido.setMesh((nodoRigido.getMesh() || out.createMesh(s.codice)).addPrimitive(pr));
    }
    stat.spintaMax = +(stat.spintaMax * 1000).toFixed(1) + ' mm';
    rapporto.primitive.push(stat);
  }
  const extras = { borg: { tipo: 'oggetto', versione: 1, codice: s.codice, nome: s.nome || s.codice, sistema: s.sistema, slot: s.slot, strato: s.strato,
    zone: s.zone || [], spegne: s.spegne || [], incompatibili: s.incompatibili || [], gemello: s.gemello || null, aggancio: s.aggancio || null, colori: s.colori || [],
    stato: s.stato || 'bozza' } };
  const scena = oR.listScenes()[0].setName(s.codice).setExtras(extras);
  if (s.aggancio) { // niente scheletro: solo il nodo rigido
    oNodo.getMesh().dispose(); oSkin.dispose(); scena.listChildren().forEach(c2 => scena.removeChild(c2)); scena.addChild(nodoRigido);
  } else { oNodo.setName(s.codice); oNodo.getMesh().setName(s.codice); }
  await out.transform(prune(), dedup(), quantize({ pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0)$/ }));
  const fileOut = path.join(cartella, 'oggetto.glb'); await IO.write(fileOut, out);
  rapporto.kb = Math.round(fs.statSync(fileOut).size / 1024); rapporto.triangoli = rapporto.primitive.reduce((a, b) => a + b.triangoli, 0);
  rapporto.budget = budget; rapporto.dentroBudget = rapporto.triangoli <= budget;
  fs.writeFileSync(path.join(cartella, 'adattamento.json'), JSON.stringify(rapporto, null, 1));
  return rapporto;
}

if (process.argv[1] && process.argv[1].endsWith('adatta-capo.mjs')) {
  const f = process.argv[2]; if (!f) { console.error('uso: node strumenti/avatar-kit/adatta-capo.mjs <scheda.json>'); process.exit(1); }
  console.log(JSON.stringify(await adatta(f), null, 1));
}
