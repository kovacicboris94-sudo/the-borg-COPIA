/* THE BORG - KIT AVATAR: crea il capo di prova F-TOP-00 / M-TOP-00 (maglietta), per collaudare la catena SENZA Meshy.
   Uso: node strumenti/avatar-kit/crea-maglietta-prova.mjs
   La forma nasce dal corpo (zone petto, pancia, braccio-alto, gonfiata di 8 mm) e poi viene "sporcata" apposta
   come un file vero di Meshy: rimpicciolita del 3%, spostata di 3 cm, con pieghe di +-6 mm e senza pelle ne' ossa.
   Cosi' lo strumento di adattamento deve davvero rimetterla a posto (molti punti partono dentro il corpo).
   Scrive strumenti/avatar-kit/prove/<S>-TOP-00/sorgente-meshy.glb + scheda.json. */
import fs from 'fs';
import path from 'path';
import { Document } from '@gltf-transform/core';
import { io, datiCorpo, ZONE } from './comune.mjs';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const ZONE_MAGLIA = ['petto', 'pancia', 'braccio-alto'];

function casuale(seme) { let s = seme >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export async function creaProva(sistema) {
  const IO = await io(), doc = await IO.read(path.join(RADICE, 'modelli/avatar', sistema, `CORPO-${sistema}.glb`)), c = datiCorpo(doc);
  const zona = c.prim.getAttribute('_ZONA').getArray(), dentro = new Set(ZONE_MAGLIA.map(z => ZONE.indexOf(z)));
  const ok = i => dentro.has(zona[i]);
  const tri = []; for (let t = 0; t < c.I.length; t += 3) if (ok(c.I[t]) || ok(c.I[t + 1]) || ok(c.I[t + 2])) tri.push(c.I[t], c.I[t + 1], c.I[t + 2]);
  const mappa = new Map(), P = [], UV = []; const rnd = casuale(sistema === 'F' ? 7 : 11), fase = [rnd() * 6, rnd() * 6, rnd() * 6];
  const I = tri.map(i => { if (!mappa.has(i)) { mappa.set(i, mappa.size);
    // onde morbide come le pieghe di un modello di Meshy (+-6 mm), non rumore punto per punto
    const gonfia = 0.008, k = 0.97, x = c.P[i * 3], y = c.P[i * 3 + 1], z = c.P[i * 3 + 2];
    const onda = 0.006 * Math.sin(x * 37 + fase[0]) * Math.cos(y * 23 + fase[1]) + 0.003 * Math.sin(z * 51 + y * 17 + fase[2]);
    for (let a = 0; a < 3; a++) P.push((c.P[i * 3 + a] + c.N[i * 3 + a] * (gonfia + onda)) * k + (a === 1 ? 0.03 : a === 2 ? -0.01 : 0));
    UV.push(c.UV[i * 2], c.UV[i * 2 + 1]); }
    return mappa.get(i); });
  const out = new Document(), buf = out.createBuffer();
  const mat = out.createMaterial('stoffa-prova').setBaseColorFactor(sistema === 'F' ? [0.42, 0.25, 0.85, 1] : [0.15, 0.55, 0.75, 1]).setRoughnessFactor(0.85).setMetallicFactor(0).setDoubleSided(true);
  const prim = out.createPrimitive().setMaterial(mat)
    .setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint16Array(I)).setBuffer(buf))
    .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(P)).setBuffer(buf))
    .setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(new Float32Array(UV)).setBuffer(buf));
  out.createScene('prova').addChild(out.createNode('maglietta').setMesh(out.createMesh('maglietta').addPrimitive(prim)));
  const cartella = path.join(RADICE, 'strumenti/avatar-kit/prove', `${sistema}-TOP-00`); fs.mkdirSync(cartella, { recursive: true });
  await IO.write(path.join(cartella, 'sorgente-meshy.glb'), out);
  const scheda = { codice: `${sistema}-TOP-00`, nome: 'Maglietta di prova', sistema, slot: 'busto-1', strato: 'normale', zone: ZONE_MAGLIA,
    sorgente: 'sorgente-meshy.glb', allinea: 'zone', pesiMorbidi: 0, stato: 'prova' };
  fs.writeFileSync(path.join(cartella, 'scheda.json'), JSON.stringify(scheda, null, 2) + '\n');
  return { cartella, triangoli: I.length / 3 };
}

if (process.argv[1] && process.argv[1].endsWith('crea-maglietta-prova.mjs')) for (const s of ['F', 'M']) console.log(await creaProva(s));
