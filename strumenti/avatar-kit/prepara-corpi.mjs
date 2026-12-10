/* THE BORG - KIT AVATAR: prepara i due corpi ufficiali per il gioco, senza toccare gli originali.
   Uso: node strumenti/avatar-kit/prepara-corpi.mjs <originale-F.glb> <originale-M.glb>
   (gli originali di Boris stanno in project files the-borg/avatar-standard/originali/)
   Scrive modelli/avatar/F/CORPO-F.glb (+ CORPO-F-maschere.png) e lo stesso per M.
   Cosa cambia rispetto all'originale: unita' in metri con l'Armature a scala 1 (le ossa nel mondo restano identiche),
   niente animazioni (stanno nella libreria comune), texture 1024/512 WebP, attributo _ZONA (zona del corpo di ogni vertice),
   punti di aggancio come nodi figli delle ossa, dati del sistema in scene.extras.borg.
   Non cambia: forma, ossa, lunghezze, pose, pesi. */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { quantize, prune, dedup } from '@gltf-transform/functions';
import { io, scalaUno, datiCorpo, calcolaZone, ZONE, AGGANCI, M4, V } from './comune.mjs';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const LATO = 1024;

async function immagine(tex) { return sharp(Buffer.from(tex.getImage())); }

/* Rasterizza i triangoli nello spazio UV: per ogni pixel il valore del vertice piu' "pesante" (qui: la zona). */
function rasterUV(c, valori, lato) {
  const out = new Int16Array(lato * lato).fill(-1);
  for (let t = 0; t < c.I.length / 3; t++) {
    const ii = [c.I[t * 3], c.I[t * 3 + 1], c.I[t * 3 + 2]], p = ii.map(i => [c.UV[i * 2] * lato, c.UV[i * 2 + 1] * lato]);
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])) - 1), x1 = Math.min(lato - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])) - 1), y1 = Math.min(lato - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])) + 1);
    const den = (p[1][1] - p[2][1]) * (p[0][0] - p[2][0]) + (p[2][0] - p[1][0]) * (p[0][1] - p[2][1]); if (Math.abs(den) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, a = ((p[1][1] - p[2][1]) * (px - p[2][0]) + (p[2][0] - p[1][0]) * (py - p[2][1])) / den, b = ((p[2][1] - p[0][1]) * (px - p[2][0]) + (p[0][0] - p[2][0]) * (py - p[2][1])) / den, g = 1 - a - b;
      const m = -0.02; if (a < m || b < m || g < m) continue;
      const k = a >= b && a >= g ? 0 : b >= g ? 1 : 2; out[y * lato + x] = valori[ii[k]];
    }
  }
  return out;
}

/* Maschere: R = pelle (si puo' tingere), G = unghie (mani e piedi), B = intimo dipinto. Dal colore della texture + zone. */
async function maschere(c, zone, colore) {
  const { data } = await colore.clone().resize(LATO, LATO).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const zuv = rasterUV(c, zone, LATO);
  const lum = i => 0.299 * data[i * 3] + 0.587 * data[i * 3 + 1] + 0.114 * data[i * 3 + 2];
  // colore pelle di riferimento: mediana dei pixel delle braccia e delle gambe
  const campioni = []; const zr = new Set(['braccio', 'avambraccio', 'coscia', 'polpaccio'].map(n => ZONE.indexOf(n)));
  for (let i = 0; i < LATO * LATO; i++) if (zr.has(zuv[i])) campioni.push(i);
  const med = k => { const a = campioni.map(i => data[i * 3 + k]).sort((x, y) => x - y); return a[a.length >> 1]; };
  const pelle = [med(0), med(1), med(2)], lp = 0.299 * pelle[0] + 0.587 * pelle[1] + 0.114 * pelle[2], caldo = pelle[0] - pelle[2];
  const out = Buffer.alloc(LATO * LATO * 3);
  const ZU = new Set(['mano', 'piede'].map(n => ZONE.indexOf(n))), ZI = new Set(['petto', 'pancia', 'bacino', 'coscia-alta'].map(n => ZONE.indexOf(n)));
  for (let i = 0; i < LATO * LATO; i++) {
    const l = lum(i), rb = data[i * 3] - data[i * 3 + 2], z = zuv[i];
    const unghia = ZU.has(z) && l > lp * 1.02 && rb < caldo * 0.86;
    const scuro = l < lp * 0.55;
    const intimo = scuro && ZI.has(z);
    const pelleOk = !scuro && !unghia;
    out[i * 3] = pelleOk ? 255 : 0; out[i * 3 + 1] = unghia ? 255 : 0; out[i * 3 + 2] = intimo ? 255 : 0;
  }
  // le unghie trovate dal colore sono a chiazze: si allargano di 2 pixel (solo dentro mani e piedi) e li' la pelle si spegne
  for (let giro = 0; giro < 2; giro++) {
    const g = Uint8Array.from({ length: LATO * LATO }, (_, i) => out[i * 3 + 1]);
    for (let y = 1; y < LATO - 1; y++) for (let x = 1; x < LATO - 1; x++) { const i = y * LATO + x; if (g[i] || !ZU.has(zuv[i])) continue;
      if (g[i - 1] || g[i + 1] || g[i - LATO] || g[i + LATO]) { out[i * 3 + 1] = 255; out[i * 3] = 0; } }
  }
  return { png: await sharp(out, { raw: { width: LATO, height: LATO, channels: 3 } }).blur(0.6).png().toBuffer(), pelle };
}

/* Punti di aggancio a riposo (metri, mondo) misurati sulla superficie del corpo. */
function puntiAggancio(c, zone, colore) {
  const O = n => c.ossa[c.indice[n]].pos, P = i => [c.P[i * 3], c.P[i * 3 + 1], c.P[i * 3 + 2]], Z = n => ZONE.indexOf(n);
  const vz = nz => { const a = []; for (let i = 0; i < c.n; i++) if (zone[i] === Z(nz)) a.push(i); return a; };
  const testa = vz('testa'), media = l => V.mul(l.reduce((s, i) => V.add(s, P(i)), [0, 0, 0]), 1 / l.length);
  const top = testa.slice().sort((a, b) => P(b)[1] - P(a)[1]).slice(0, 12);
  const cima = media(top); cima[0] = O('Head')[0];
  // occhi: i vertici scuri sul davanti della testa (occhi + sopracciglia); gli occhi sono il gruppo piu' in basso che ha due lati
  const davanti = testa.filter(i => c.N[i * 3 + 2] > 0.55);
  const scuri = davanti.filter(i => { const u = c.UV[i * 2], v = c.UV[i * 2 + 1]; return colore(u, v) < 0.45; });
  const ys = scuri.map(i => P(i)[1]).sort((a, b) => a - b);
  const yTesta = O('Head')[1], hTesta = O('HeadTop_End')[1] - yTesta;
  // fascia degli occhi: tra il 30% e il 60% dell'altezza della testa sopra il giunto
  const occhiV = scuri.filter(i => { const y = P(i)[1]; return y > yTesta + 0.28 * hTesta && y < yTesta + 0.6 * hTesta && Math.abs(P(i)[0] - O('Head')[0]) > 0.012; });
  const yOcchi = occhiV.length ? occhiV.reduce((s, i) => s + P(i)[1], 0) / occhiV.length : yTesta + 0.42 * hTesta;
  const fronteZ = y => { let z = -1; for (const i of davanti) if (Math.abs(P(i)[1] - y) < 0.012 && Math.abs(P(i)[0] - O('Head')[0]) < 0.03) z = Math.max(z, P(i)[2]); return z; };
  const occhi = [O('Head')[0], yOcchi, fronteZ(yOcchi)];
  const yFronte = yOcchi + 0.3 * hTesta, fronte = [O('Head')[0], yFronte, fronteZ(yFronte)];
  const orecchio = s => { const l = testa.filter(i => s * P(i)[0] > 0).sort((a, b) => s * P(b)[0] - s * P(a)[0]).slice(0, 10); return media(l); };
  const busto = []; for (let i = 0; i < c.n; i++) if (zone[i] === Z('petto') && Math.abs(P(i)[0]) < 0.03) busto.push(i);
  const yP = O('Spine2')[1];
  const fascia = busto.filter(i => Math.abs(P(i)[1] - yP) < 0.025);
  const petto = [0, yP, Math.max(...fascia.map(i => P(i)[2]))], schiena = [0, yP, Math.min(...fascia.map(i => P(i)[2]))];
  const palmo = s => { const l = vz('mano').filter(i => s * P(i)[0] > 0); return media(l); };
  return {
    'testa-cima': cima, fronte, occhi, 'orecchio-sx': orecchio(1), 'orecchio-dx': orecchio(-1), collo: O('Neck'), petto, schiena, vita: O('Spine'),
    'polso-sx': O('LeftHand'), 'polso-dx': O('RightHand'), 'mano-sx': palmo(1), 'mano-dx': palmo(-1), 'caviglia-sx': O('LeftFoot'), 'caviglia-dx': O('RightFoot'),
  };
}
const OSSO_AGGANCIO = { 'testa-cima': 'Head', fronte: 'Head', occhi: 'Head', 'orecchio-sx': 'Head', 'orecchio-dx': 'Head', collo: 'Neck', petto: 'Spine2', schiena: 'Spine2', vita: 'Spine',
  'polso-sx': 'LeftHand', 'polso-dx': 'RightHand', 'mano-sx': 'LeftHand', 'mano-dx': 'RightHand', 'caviglia-sx': 'LeftFoot', 'caviglia-dx': 'RightFoot' };

export async function preparaCorpo(origine, sistema, cartellaOut) {
  const IO = await io(), doc = await IO.read(origine), root = doc.getRoot();
  scalaUno(doc);
  root.listAnimations().forEach(a => { a.listSamplers().forEach(sm => { sm.getInput()?.dispose(); sm.getOutput()?.dispose(); }); a.dispose(); });
  const c = datiCorpo(doc), zone = calcolaZone(c);
  // texture
  const mat = c.materiale, tCol = mat.getBaseColorTexture(), tNor = mat.getNormalTexture(), tMR = mat.getMetallicRoughnessTexture();
  const imgCol = await immagine(tCol);
  const raw = await imgCol.clone().resize(LATO, LATO).removeAlpha().raw().toBuffer();
  const coloreUV = (u, v) => { const x = Math.min(LATO - 1, Math.floor(u * LATO)), y = Math.min(LATO - 1, Math.floor(v * LATO)), i = (y * LATO + x) * 3; return (0.299 * raw[i] + 0.587 * raw[i + 1] + 0.114 * raw[i + 2]) / 255; };
  const msk = await maschere(c, zone, imgCol);
  tCol.setImage(await imgCol.resize(LATO, LATO).webp({ quality: 90 }).toBuffer()).setMimeType('image/webp');
  tNor.setImage(await (await immagine(tNor)).resize(LATO, LATO).webp({ quality: 92 }).toBuffer()).setMimeType('image/webp');
  tMR.setImage(await (await immagine(tMR)).resize(512, 512).webp({ quality: 90 }).toBuffer()).setMimeType('image/webp');
  [tCol, tNor, tMR].forEach((t, i) => t.setName(['colore', 'normali', 'rugosita'][i]).setURI(''));
  // zone come attributo
  const zf = new Float32Array(c.n); zone.forEach((z, i) => { zf[i] = z; });
  c.prim.setAttribute('_ZONA', doc.createAccessor('zona').setType('SCALAR').setArray(zf).setBuffer(root.listBuffers()[0]));
  // agganci: nodi figli delle ossa, orientati come il mondo a riposo (Y su, Z avanti)
  const punti = puntiAggancio(c, zone, coloreUV);
  for (const nome of AGGANCI) {
    const o = c.ossa[c.indice[OSSO_AGGANCIO[nome]]], inv = M4.inv(o.mondo), loc = M4.punto(inv, punti[nome]), q = M4.rotazione(inv);
    o.nodo.addChild(doc.createNode('aggancio-' + nome).setTranslation(loc).setRotation(q));
  }
  // nomi in italiano per chi apre il file
  c.nodoMesh.setName('corpo-' + sistema); c.nodoMesh.getMesh().setName('corpo-' + sistema); mat.setName('pelle-' + sistema);
  let ymax = -1; for (let i = 0; i < c.n; i++) ymax = Math.max(ymax, c.P[i * 3 + 1]);
  const anca = c.ossa[c.indice.Hips].pos[1];
  const fileMaschere = `CORPO-${sistema}-maschere.png`;
  root.listScenes()[0].setName('corpo-' + sistema).setExtras({ borg: {
    tipo: 'corpo', sistema, versione: 1, altezza: +ymax.toFixed(4), anca: +anca.toFixed(4), ossa: c.ossa.map(o => o.nome), zone: ZONE,
    agganci: Object.fromEntries(Object.entries(punti).map(([k, v]) => [k, v.map(x => +x.toFixed(4))])), pelleBase: msk.pelle, maschere: fileMaschere,
    origine: path.basename(origine) } });
  root.getAsset().generator = 'The Borg avatar-kit (da ' + root.getAsset().generator + ')';
  await doc.transform(prune({ keepLeaves: true }), dedup(), quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD_0|WEIGHTS_0)$/ }));
  fs.mkdirSync(cartellaOut, { recursive: true });
  const out = path.join(cartellaOut, `CORPO-${sistema}.glb`);
  await IO.write(out, doc);
  fs.writeFileSync(path.join(cartellaOut, fileMaschere), msk.png);
  return { out, zone: ZONE.map((n, i) => [n, zone.filter(z => z === i).length]), punti, kb: Math.round(fs.statSync(out).size / 1024) };
}

if (process.argv[1] && process.argv[1].endsWith('prepara-corpi.mjs')) {
  const [F, M] = process.argv.slice(2);
  if (!F || !M) { console.error('uso: node strumenti/avatar-kit/prepara-corpi.mjs <originale-F.glb> <originale-M.glb>'); process.exit(1); }
  for (const [s, f] of [['F', F], ['M', M]]) {
    const r = await preparaCorpo(f, s, path.join(RADICE, 'modelli/avatar', s));
    console.log(s, r.out, r.kb + ' KB'); console.log('  zone', r.zone.map(z => z.join(':')).join(' '));
  }
}
