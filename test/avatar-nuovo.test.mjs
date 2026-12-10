// Prove degli avatar nuovi nel gioco (src/borgo/avatar-nuovo.js, dicembre 2026).
//   node test/avatar-nuovo.test.mjs
// Senza browser: three.js, il GLTFLoader e i file del borgo girano in un contesto finto. I .glb del kit si leggono dal
// disco togliendo le immagini (il loader del browser non c'e'): ossa, pelle e animazioni restano quelle vere.
// Controlla che: siano accesi di serie e passino da B.AvatarChibi (il resto del gioco non cambia); F e M col loro
// scheletro; piedi per terra e NON rialzati (niente posa da tacco, niente scarpe); camminata e corsa senza piedi che
// strisciano; seduto sulla panchina; bici con piedi ai pedali e mani alle manopole; gesti senza numeri rotti; libera().
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- contesto finto ---------- */
const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : nulla(), apply: () => nulla(), set: () => true });
const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => nulla(), addEventListener() { }, toDataURL: () => '' });
const mondo = {
  console: { log() { }, warn: console.warn, error: console.error }, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
  document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
  navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }, TextDecoder, URL, Blob, self: null
};
mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
vm.createContext(mondo);
const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
['src/librerie/three.js', 'src/librerie/gltf-loader.js', 'src/borgo/configurazione.js', 'src/borgo/base.js', 'src/borgo/avatar.js', 'src/borgo/modelli-glb.js',
  'src/borgo/avatar-chibi.js', 'src/borgo/bici.js', 'src/borgo/avatar-kit.js', 'src/borgo/avatar-nuovo.js'].forEach(carica);
const B = mondo.B3, T = mondo.THREE;

/* .glb senza immagini (in Node non si decodificano): stesso file, materiali senza texture */
function senzaImmagini(file) {
  const b = readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8);
  (j.materials || []).forEach(m => { delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture;
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; } });
  delete j.textures; delete j.images; delete j.samplers;
  if (j.extensionsUsed) j.extensionsUsed = j.extensionsUsed.filter(e => e !== 'EXT_texture_webp');
  if (j.extensionsRequired) j.extensionsRequired = j.extensionsRequired.filter(e => e !== 'EXT_texture_webp');
  let js = Buffer.from(JSON.stringify(j)); const pad = (4 - js.length % 4) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const tot = 12 + 8 + js.length + 8 + bin.length, out = Buffer.alloc(tot);
  out.writeUInt32LE(0x46546C67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(tot, 8);
  out.writeUInt32LE(js.length, 12); out.writeUInt32LE(0x4E4F534A, 16); js.copy(out, 20);
  out.writeUInt32LE(bin.length, 20 + js.length); out.writeUInt32LE(0x004E4942, 24 + js.length); bin.copy(out, 28 + js.length);
  // ArrayBuffer del contesto finto (il loader controlla instanceof ArrayBuffer)
  const ab = vm.runInContext('new ArrayBuffer(' + out.length + ')', mondo); new Uint8Array(ab).set(out); return ab;
}
T.GLTFLoader.prototype.load = function (url, ok, p, ko) { try { this.parse(senzaImmagini(url), '', ok, ko); } catch (e) { ko(e); } };
T.TextureLoader.prototype.load = function (url, ok, p, ko) { setTimeout(() => ko && ko(new Error('niente immagini in Node'))); return new T.Texture(); };

console.log('Interruttore');
prova('di serie B.CFG.avatarModello = \'kit\' (avatar nuovi)', B.CFG.avatarModello === 'kit');
prova('B.AvatarNuovo e B.AvatarKit ci sono, acceso', !!B.AvatarNuovo && !!B.AvatarKit && B.AvatarNuovo.attivo());
prova('B.AvatarChibi lo considera acceso (il resto del gioco passa da li\')', B.AvatarChibi.attivo() && B.AvatarChibi.perChi('io'));
prova('crea() prima che i file arrivino da\' null (il gioco intanto usa l\'avatar di sempre)', B.AvatarNuovo.crea({ corpo: 0 }) === null);

let errore = null;
try { await B.AvatarChibi.carica(); } catch (e) { errore = e; }
prova('carica i due corpi e le animazioni' + (errore ? ' (' + errore.message + ')' : ''), !errore && B.AvatarNuovo.pronto() && B.AvatarChibi.pronto);
if (errore) { console.log(`\n${ok} prove riuscite, ${ko + 1} fallite`); process.exit(1); }

const look = { corpo: 0, pelle: 2 };
const scena = new T.Scene();
const sistemi = {};
for (const [S, corpo] of [['M', 0], ['F', 1]]) {
  console.log(`Avatar ${S}`);
  const av = B.AvatarChibi.per('io', { corpo, pelle: 2 }); sistemi[S] = av;
  prova('B.AvatarChibi.per(\'io\') da\' l\'avatar nuovo del sistema giusto', av && av.kit && av.chibi && av.sistema === S);
  prova('ha le parti che il gioco si aspetta (root, corpo, testa, proxy, parti, misure, aggiorna, faiEmote, libera)',
    av.root && av.corpo && av.testa && av.proxy && av.proxy.userData.avatar && av.parti.busto && av.parti.gL && av.parti.gR && av.misure && typeof av.aggiorna === 'function' && typeof av.faiEmote === 'function' && typeof av.libera === 'function');
  prova('24 ossa del SUO scheletro (Meshy originale)', Object.values(av.ossa).filter(o => o.isBone).length === 24);
  prova('nessun capo addosso (niente scarpe, niente tacchi)', !(av.avatarKit.indossati && av.avatarKit.indossati().length) && !(av.avatarKit.bacinoCapi && av.avatarKit.bacinoCapi()));
  scena.add(av.root);
  const tempo = { t: 0 };
  const passi = (n, dt, fn) => { for (let i = 0; i < n; i++) { tempo.t += dt; if (fn) fn(i); av.aggiorna(dt, fn ? (fn.vel || 0) : 0, tempo.t); } };
  // da fermi: piedi per terra (il punto piu' basso della pianta a quota 0, niente bacino alzato)
  passi(30, 1 / 30);
  av.root.updateMatrixWorld(true);
  const pelle = av.pelle, pos = pelle.geometry.attributes.position, v = new T.Vector3();
  const minY = () => { av.root.updateMatrixWorld(true); let m = 1e9; for (let i = 0; i < pos.count; i += 3) { pelle.getVertexPosition ? pelle.getVertexPosition(i, v) : v.fromBufferAttribute(pos, i); if (!pelle.getVertexPosition) pelle.boneTransform(i, v); v.applyMatrix4(pelle.matrixWorld); m = Math.min(m, v.y); } return m; };
  const y0 = minY();
  prova(`da fermi i piedi toccano terra e non sono rialzati (pianta a ${(y0 * 100).toFixed(1)} cm)`, Math.abs(y0) < 0.03);
  const alt = (() => { av.testa.updateMatrixWorld(true); return av.ossa.HeadTop_End.getWorldPosition(new T.Vector3()).y; })();
  prova(`altezza giusta (${alt.toFixed(2)}; lui ~2,1, lei un po' piu' bassa)`, S === 'M' ? Math.abs(alt - 2.1) < 0.08 : alt > 1.9 && alt < 2.08);
  prova('posa da fermi coi piedi piatti (tallone e punta alla stessa altezza)', (() => { const f = av.ossa.LeftFoot.getWorldPosition(new T.Vector3()), p = av.ossa.LeftToeBase.getWorldPosition(new T.Vector3()); return f.y - p.y < 0.12; })());
  // camminata e corsa: il piede d'appoggio non striscia
  for (const vel of [1.6, 4.6]) {
    av.root.position.set(0, 0, 0); tempo.t = 0;
    const dt = 1 / 60; let slipMax = [], prima = null, minPiede = 1e9;
    for (let i = 0; i < 240; i++) {
      av.root.position.z += vel * dt; tempo.t += dt; av.aggiorna(dt, vel, tempo.t); av.root.updateMatrixWorld(true);
      if (i < 60) continue;
      const L = av.ossa.LeftToeBase.getWorldPosition(new T.Vector3()), R = av.ossa.RightToeBase.getWorldPosition(new T.Vector3());
      const basso = L.y < R.y ? L : R; minPiede = Math.min(minPiede, basso.y);
      if (prima && prima.lato === (basso === L)) slipMax.push(Math.abs(basso.z - prima.z) / dt);
      prima = { lato: basso === L, z: basso.z };
    }
    slipMax.sort((a, b) => a - b); const med = slipMax[slipMax.length >> 1];
    prova(`${vel < 3 ? 'camminata' : 'corsa'} ${vel} m/s: il piede d'appoggio quasi fermo (${med.toFixed(2)} m/s a meta' dei passi)`, med < 0.25 * vel);
    prova(`${vel < 3 ? 'camminata' : 'corsa'}: il piede tocca terra, non galleggia (${(minPiede * 100).toFixed(1)} cm)`, minPiede > -0.03 && minPiede < 0.12);
  }
  // seduto
  av.sedT = 1; passi(60, 1 / 30); av.root.updateMatrixWorld(true);
  const hy = av.ossa.Hips.getWorldPosition(new T.Vector3()).y;
  prova(`seduto: bacino all'altezza della panchina (${hy.toFixed(2)}, gli altri avatar 0,25)`, hy > 0.18 && hy < 0.4);
  av.sedT = 0; passi(60, 1 / 30);
  // sdraiato
  av.sdrT = 1; passi(60, 1 / 30); prova('sdraiato: nessun numero rotto', Object.values(av.ossa).every(o => Number.isFinite(o.quaternion.x)));
  av.sdrT = 0; passi(60, 1 / 30);
  // bici
  if (B.Bici) {
    av.bicT = 1; let bs = null; const vb = 3; av.root.position.set(0, 0, 0);
    for (let i = 0; i < 120; i++) { av.root.position.z += vb / 60; tempo.t += 1 / 60; av.aggiorna(1 / 60, vb, tempo.t); }
    av.root.updateMatrixWorld(true);
    bs = B.Bici.aggiorna(av, 0, vb);
    const piede = av.ossa.LeftFoot.getWorldPosition(new T.Vector3()), voluto = new T.Vector3(bs.L.x, bs.L.y, bs.L.z).applyMatrix4(av.root.matrixWorld);
    prova(`bici: piede sul pedale (${(piede.distanceTo(voluto) * 100).toFixed(1)} cm)`, piede.distanceTo(voluto) < 0.05);
    const mano = av.ossa.LeftHand.getWorldPosition(new T.Vector3()), man = new T.Vector3(bs.mL.x, bs.mL.y, bs.mL.z).applyMatrix4(av.root.matrixWorld);
    prova(`bici: mano sulla manopola (${(mano.distanceTo(man) * 100).toFixed(1)} cm)`, mano.distanceTo(man) < 0.16);
    av.bicT = 0; passi(90, 1 / 30);
  }
  // gesti
  for (const g of ['saluta', 'applaudi', 'ridi', 'evviva', 'balla']) {
    av.faiEmote(g, 2); let rotto = false; passi(40, 1 / 30, () => { if (!Object.values(av.ossa).every(o => Number.isFinite(o.quaternion.x) && Number.isFinite(o.position.y))) rotto = true; });
    prova(`gesto ${g}: si muove senza numeri rotti`, !rotto);
  }
  passi(90, 1 / 30);
  const y1 = minY();
  prova(`dopo tutto torna coi piedi per terra (${(y1 * 100).toFixed(1)} cm)`, Math.abs(y1) < 0.03);
}

console.log('Gioco');
prova('qualsiasi(look) da\' gli avatar nuovi anche agli abitanti e a Ada e Teo', (() => { const a = B.AvatarChibi.qualsiasi({ corpo: 1 }); const r = a && a.kit && a.sistema === 'F'; if (a) a.libera(); return r; })());
prova('libera() non da\' errori', (() => { try { sistemi.M.libera(); sistemi.F.libera(); return true; } catch (e) { console.error(e); return false; } })());
B.CFG.avatarModello = '';
prova('con B.CFG.avatarModello = \'\' torna l\'avatar di sempre', !B.AvatarChibi.attivo() && B.AvatarChibi.per('io', look) === null);

console.log(`\n${ok} prove riuscite, ${ko} fallite`);
process.exit(ko ? 1 : 0);
