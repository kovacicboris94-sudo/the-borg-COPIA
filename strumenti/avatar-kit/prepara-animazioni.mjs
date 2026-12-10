/* THE BORG - KIT AVATAR: libreria unica delle animazioni (modelli/avatar/animazioni.glb), usata dai due sistemi.
   Uso: node strumenti/avatar-kit/prepara-animazioni.mjs <originale-F.glb> <originale-M.glb> [altre-animazioni.glb ...]
   Ogni file aggiunto deve avere lo stesso scheletro Mixamo di Meshy; il suo sistema si deduce dal nome (Female/F -> F, altrimenti M)
   oppure si scrive davanti: F:file.glb, M:file.glb.

   Pulizia (provata il 10/12/2026): si tengono SOLO le rotazioni delle ossa + la posizione del bacino (Hips).
   Le altre traslazioni portano le misure del corpo su cui e' nata l'animazione e deformano l'altro corpo (testa +13%).
   La posizione del bacino e' divisa per l'altezza del bacino del corpo di origine: il gioco la moltiplica per quella
   del corpo che la usa (B.AvatarKit.clip). Cosi' lo scheletro di ciascun sistema resta il suo, con le sue misure.
   Nome della clip: <nome originale>@<sistema di origine>, es. Walking@F. */
import fs from 'fs';
import path from 'path';
import { prune, dedup, resample } from '@gltf-transform/functions';
import { io, scalaUno, nomeOsso } from './comune.mjs';

const RADICE = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
/* Clip rotte gia' nell'originale, lasciate fuori (si rifanno in Meshy):
   Breakdance_1990 (file maschile del 09/12/2026): il bacino sta a -18 cm, il corpo finisce un metro sotto il pavimento. */
const ESCLUSE = { 'Breakdance_1990@M': 'bacino sotto il pavimento nell\'originale' };

export async function preparaAnimazioni(sorgenti, out) {
  const IO = await io();
  let base = null; const info = {};
  for (const { sistema, file } of sorgenti) {
    const doc = await IO.read(file), root = doc.getRoot(); scalaUno(doc);
    const hips = root.listNodes().find(n => nomeOsso(n.getName()) === 'Hips'), anca = hips.getTranslation()[1];
    if (!base) { // il primo file fa da scheletro della libreria: via mesh, pelle, materiali
      base = doc;
      root.listNodes().forEach(n => { if (n.getMesh()) { n.getMesh().dispose(); n.dispose(); } });
      root.listSkins().forEach(s => s.dispose()); root.listMaterials().forEach(m => m.dispose()); root.listTextures().forEach(t => t.dispose());
    }
    const bRoot = base.getRoot(), nodi = Object.fromEntries(bRoot.listNodes().map(n => [nomeOsso(n.getName()), n])), buf = bRoot.listBuffers()[0];
    for (const an of root.listAnimations()) {
      const nome = an.getName() + '@' + sistema;
      if (ESCLUSE[nome]) { console.log('  esclusa', nome + ':', ESCLUSE[nome]); continue; }
      const nuova = base.createAnimation(nome); let durata = 0;
      for (const ch of an.listChannels()) {
        const osso = nomeOsso(ch.getTargetNode().getName()), tipo = ch.getTargetPath();
        if (tipo !== 'rotation' && !(tipo === 'translation' && osso === 'Hips')) continue;
        if (!nodi[osso]) throw new Error('osso mancante nella libreria: ' + osso);
        const s = ch.getSampler(), inp = s.getInput().getArray().slice(), outp = s.getOutput().getArray().slice();
        if (tipo === 'translation') for (let i = 0; i < outp.length; i++) outp[i] /= anca;
        durata = Math.max(durata, inp[inp.length - 1]);
        const si = base.createAccessor().setType('SCALAR').setArray(new Float32Array(inp)).setBuffer(buf);
        const so = base.createAccessor().setType(tipo === 'rotation' ? 'VEC4' : 'VEC3').setArray(new Float32Array(outp)).setBuffer(buf);
        const sm = base.createAnimationSampler().setInput(si).setOutput(so).setInterpolation(s.getInterpolation());
        nuova.addSampler(sm).addChannel(base.createAnimationChannel().setTargetNode(nodi[osso]).setTargetPath(tipo).setSampler(sm));
      }
      info[nome] = { sistema, origine: path.basename(file), durata: +durata.toFixed(3), ancaOrigine: +anca.toFixed(4) };
      if (doc === base) { an.listSamplers().forEach(sm => { sm.getInput()?.dispose(); sm.getOutput()?.dispose(); }); an.dispose(); }
    }
  }
  base.getRoot().listScenes()[0].setName('animazioni').setExtras({ borg: { tipo: 'animazioni', versione: 1, bacinoNormalizzato: true, clip: info, escluse: ESCLUSE } });
  await base.transform(resample({ tolerance: 1e-4 }), prune(), dedup());
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await IO.write(out, base);
  return info;
}

if (process.argv[1] && process.argv[1].endsWith('prepara-animazioni.mjs')) {
  const args = process.argv.slice(2);
  if (args.length < 2) { console.error('uso: node strumenti/avatar-kit/prepara-animazioni.mjs <originale-F.glb> <originale-M.glb> [F:altro.glb ...]'); process.exit(1); }
  const sorgenti = args.map((a, i) => { const m = /^([FM]):(.*)$/.exec(a); if (m) return { sistema: m[1], file: m[2] };
    return { sistema: i === 0 ? 'F' : i === 1 ? 'M' : (/female|_f\b/i.test(a) ? 'F' : 'M'), file: a }; });
  const out = path.join(RADICE, 'modelli/avatar/animazioni.glb');
  const info = await preparaAnimazioni(sorgenti, out);
  console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB'); for (const [k, v] of Object.entries(info)) console.log(' ', k, v.durata + ' s');
}
