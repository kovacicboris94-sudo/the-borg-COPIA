/* THE BORG - KIT AVATAR: collaudo automatico di un capo su TUTTE le animazioni della libreria, sul corpo del suo sistema.
   Uso: node strumenti/avatar-kit/collauda.mjs <cartella-del-capo> [fps=12]
   Calcola in Node la posa di corpo e capo (stessa pelle del gioco: somma pesata delle matrici delle ossa) e misura,
   per ogni punto del capo, la distanza dalla pelle sotto di lui (lungo la normale). Sotto -1,5 mm = il capo entra nella pelle.
   - nelle zone che il capo copre il corpo non si disegna: li' entrare non si vede ("nascosta");
   - nelle zone scoperte si vede: deve restare sotto l'1% dei punti in ogni fotogramma ("visibile").
   Scrive collaudo.json nella cartella del capo. Esce con codice 1 se il capo non passa.
   Le foto (e la prova dei buchi) le fa strumenti/avatar-kit/collauda-foto.cjs nel browser, con B3.AvatarKit. */
import fs from 'fs';
import path from 'path';
import { io, datiCorpo, nomeOsso, ZONE, M4, V, cercaVicino } from './comune.mjs';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SOGLIA = -0.0015, MAX_VISIBILE = 0.01;

function qslerp(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const bb = d < 0 ? (d = -d, b.map(x => -x)) : b;
  if (d > 0.9995) { const r = a.map((x, i) => x + t * (bb[i] - x)), l = Math.hypot(...r); return r.map(x => x / l); }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s; return a.map((x, i) => wa * x + wb * bb[i]); }

/* clip della libreria -> funzione(t) che da' { nomeOsso: {r, t} } */
function leggiClip(an, anca) {
  const canali = an.listChannels().map(ch => { const s = ch.getSampler(); return { osso: nomeOsso(ch.getTargetNode().getName()), tipo: ch.getTargetPath(), inp: s.getInput().getArray(), out: s.getOutput().getArray(), step: s.getInterpolation() === 'STEP' }; });
  const durata = Math.max(...canali.map(c => c.inp[c.inp.length - 1]));
  return { nome: an.getName(), durata, posa(t) {
    const r = {};
    for (const c of canali) {
      const n = c.inp.length, k = c.tipo === 'rotation' ? 4 : 3; let i = 0; while (i < n - 2 && c.inp[i + 1] < t) i++;
      const t0 = c.inp[i], t1 = c.inp[Math.min(n - 1, i + 1)], f = c.step || t1 === t0 ? 0 : Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
      const a = Array.from(c.out.slice(i * k, i * k + k)), b = Array.from(c.out.slice(Math.min(n - 1, i + 1) * k, Math.min(n - 1, i + 1) * k + k));
      const v = k === 4 ? qslerp(a, b, f) : a.map((x, j) => (x + f * (b[j] - x)) * anca);
      (r[c.osso] = r[c.osso] || {})[c.tipo] = v;
    }
    return r;
  } };
}

function attr(prim, nome) { const a = prim.getAttribute(nome); if (!a) return null; const arr = a.getArray(); if (!a.getNormalized()) return arr;
  const div = arr instanceof Int8Array ? 127 : arr instanceof Uint8Array ? 255 : arr instanceof Int16Array ? 32767 : 65535; return Float32Array.from(arr, v => Math.max(-1, v / div)); }

export async function collauda(cartella, fps = 12) {
  const IO = await io(), docO = await IO.read(path.join(cartella, 'oggetto.glb')), meta = docO.getRoot().listScenes()[0].getExtras().borg;
  if (meta.aggancio) return { codice: meta.codice, rigido: true, passa: true, nota: 'oggetto rigido su ' + meta.aggancio + ': segue l\'osso, niente pelle da misurare' };
  const docC = await IO.read(path.join(RADICE, 'modelli/avatar', meta.sistema, `CORPO-${meta.sistema}.glb`)), c = datiCorpo(docC), metaC = docC.getRoot().listScenes()[0].getExtras().borg;
  const lib = await IO.read(path.join(RADICE, 'modelli/avatar/animazioni.glb'));
  // scheletro del corpo: per ogni osso il genitore e la trasformazione a riposo
  const ossa = c.skin.listJoints(), idx = new Map(ossa.map((o, i) => [o, i]));
  const riposo = ossa.map(o => ({ t: o.getTranslation(), r: o.getRotation(), s: o.getScale(), padre: o.getParentNode() }));
  const fuori = ossa.map(o => { let m = null, p = o.getParentNode(); while (p && !idx.has(p)) { m = m ? M4.mul(p.getMatrix(), m) : p.getMatrix(); p = p.getParentNode(); } return m; });
  const IBM = c.skin.getInverseBindMatrices().getArray();
  const matrici = posa => { const mondo = new Array(ossa.length);
    const calc = i => { if (mondo[i]) return mondo[i]; const o = ossa[i], rp = riposo[i], q = posa[nomeOsso(o.getName())] || {};
      const loc = M4.daTRS(q.translation || rp.t, q.rotation || rp.r, rp.s), p = rp.padre;
      mondo[i] = idx.has(p) ? M4.mul(calc(idx.get(p)), loc) : fuori[i] ? M4.mul(fuori[i], loc) : loc; return mondo[i]; };
    return ossa.map((o, i) => M4.mul(calc(i), Array.from(IBM.slice(i * 16, i * 16 + 16)))); };
  const pelle = (S, P, J, W, i, dir) => { const r = [0, 0, 0]; for (let h = 0; h < 4; h++) { const w = W[i * 4 + h]; if (!w) continue; const m = S[J[i * 4 + h]], v = dir ? M4.dir(m, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]) : M4.punto(m, [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); r[0] += w * v[0]; r[1] += w * v[1]; r[2] += w * v[2]; } return r; };
  // capo
  const prims = docO.getRoot().listMeshes().flatMap(m => m.listPrimitives());
  const G = prims.map(p => ({ P: attr(p, 'POSITION'), J: p.getAttribute('JOINTS_0').getArray(), W: attr(p, 'WEIGHTS_0'), Z: attr(p, '_ZONA') }));
  const coperte = new Set((meta.zone || []).map(z => ZONE.indexOf(z)));
  // ancore: triangolo del corpo sotto ogni punto del capo, a riposo
  const vic = cercaVicino(c.P, c.I, c.N), zonaC = c.prim.getAttribute('_ZONA').getArray();
  const ancore = G.map(g => Array.from({ length: g.P.length / 3 }, (_, i) => { const q = vic([g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]]);
    const kz = q.bc[0] >= q.bc[1] && q.bc[0] >= q.bc[2] ? 0 : q.bc[1] >= q.bc[2] ? 1 : 2; return { i: q.i, bc: q.bc, visibile: !coperte.has(zonaC[q.i[kz]]), lontano: q.d > 0.06 }; }));
  const totVis = ancore.flat().filter(a => a.visibile && !a.lontano).length, tot = ancore.flat().filter(a => !a.lontano).length;
  const risultati = [];
  for (const an of lib.getRoot().listAnimations()) {
    const cl = leggiClip(an, metaC.anca), passi = Math.max(2, Math.ceil(cl.durata * fps));
    let peggioVis = 0, peggioNas = 0, tPeggio = 0, minD = 1;
    for (let f = 0; f <= passi; f++) {
      const t = cl.durata * f / passi, S = matrici(cl.posa(t)); let vis = 0, nas = 0; const cache = new Map();
      const corpoV = i => { if (!cache.has(i)) cache.set(i, [pelle(S, c.P, c.J, c.W, i), V.norm(pelle(S, c.N, c.J, c.W, i, true))]); return cache.get(i); };
      G.forEach((g, gi) => ancore[gi].forEach((a, i) => { if (a.lontano) return;
        const v = pelle(S, g.P, g.J, g.W, i); let q = [0, 0, 0], n = [0, 0, 0];
        a.i.forEach((vi, k) => { const [p, nn] = corpoV(vi); q = V.add(q, V.mul(p, a.bc[k])); n = V.add(n, V.mul(nn, a.bc[k])); });
        const d = V.dot(V.sub(v, q), V.norm(n)); minD = Math.min(minD, d);
        if (d < SOGLIA) { if (a.visibile) vis++; else nas++; } }));
      const pv = totVis ? vis / totVis : 0, pn = nas / tot; if (pv > peggioVis) { peggioVis = pv; tPeggio = t; } peggioNas = Math.max(peggioNas, pn);
    }
    risultati.push({ clip: cl.nome, fotogrammi: passi + 1, visibilePeggiore: +(peggioVis * 100).toFixed(2), alSecondo: +tPeggio.toFixed(2), nascostaPeggiore: +(peggioNas * 100).toFixed(1), passa: peggioVis <= MAX_VISIBILE });
  }
  const r = { codice: meta.codice, sistema: meta.sistema, punti: tot, puntiZoneScoperte: totVis, soglia: '1,5 mm dentro la pelle', limite: '1% dei punti nelle zone scoperte',
    passa: risultati.every(x => x.passa), animazioni: risultati };
  fs.writeFileSync(path.join(cartella, 'collaudo.json'), JSON.stringify(r, null, 1));
  return r;
}

if (process.argv[1] && process.argv[1].endsWith('collauda.mjs')) {
  const dir = process.argv[2]; if (!dir) { console.error('uso: node strumenti/avatar-kit/collauda.mjs <cartella-del-capo> [fps]'); process.exit(1); }
  const r = await collauda(path.resolve(dir), +(process.argv[3] || 12));
  console.log(r.codice, r.passa ? 'PASSA' : 'NON PASSA');
  (r.animazioni || []).forEach(a => console.log(`  ${a.passa ? 'ok ' : 'NO '} ${a.clip.padEnd(30)} zone scoperte ${a.visibilePeggiore}%  (zone coperte ${a.nascostaPeggiore}%)`));
  process.exit(r.passa ? 0 : 1);
}
