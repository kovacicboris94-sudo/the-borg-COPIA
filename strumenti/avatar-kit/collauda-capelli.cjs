/* THE BORG - KIT AVATAR: collaudo dei capelli nel browser, con il codice vero del gioco (src/borgo/avatar-kit.js, three r150).
   Uso: node strumenti/avatar-kit/collauda-capelli.cjs <cartella-foto> <oggetto.glb> [--veloce]
        node strumenti/avatar-kit/collauda-capelli.cjs <cartella-foto> --panoramica <a.glb> <b.glb> ...
   Le due regole di Boris diventano numeri (collaudo-capelli.json):
   - MAI DEFORMARSI: pesi = ogni vertice al 100% sull'osso Head (pesiSoloTesta);
   - MAI MISCHIARSI: a riposo la distanza minima dei capelli dalla pelle (riposo.distanzaMinMm, deve essere > 0) e quanto viso
     coprono (visoCopertoPct); poi, per OGNI clip del sistema, 60 istanti al secondo: quanti vertici dei capelli finiscono DENTRO
     il corpo piegato dalle ossa e di quanti millimetri. "Dentro" e' una prova vera: tre raggi dal vertice verso l'alto contano quante volte attraversano
     la pelle (dispari = dentro, a maggioranza).
     Il corpo e' diviso in due: 'corpo' (testa, collo, busto, gambe: qui i capelli devono fare 0) e 'braccia' (dalla spalla alla
     mano: nei balli sono le braccia che vanno contro la testa, anche da pelati, e nessun capello rigido puo' evitarle: si misura e basta).
   Foto (a risoluzione doppia): testa da 8 angoli, confronto con la testa pelata, corpo intero, 10 pose, luci del gioco.
   Richiede Playwright (gia' nel container). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RADICE = path.resolve(__dirname, '../..');
const arg = process.argv.slice(2), veloce = arg.includes('--veloce'), pano = arg.includes('--panoramica'), resto = arg.filter(a => !a.startsWith('--'));
const cartellaFoto = resto[0], oggetti = resto.slice(1);
if (!cartellaFoto || !oggetti.length) { console.error('uso: node strumenti/avatar-kit/collauda-capelli.cjs <cartella-foto> <oggetto.glb> [--veloce] | --panoramica <a.glb> ...'); process.exit(1); }
fs.mkdirSync(cartellaFoto, { recursive: true });
const PAGINA = `<html><body style="margin:0;background:#1c1a26"><canvas id="c"></canvas>
<script src="/src/librerie/three.js"></script><script src="/src/librerie/gltf-loader.js"></script><script src="/src/borgo/avatar-kit.js"></script></body></html>`;

/* ---- codice che gira nella pagina ---- */
function nellaPagina() {
  const T = THREE, K = B3.AvatarKit, W = 3200, H = 1800;
  const ren = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
  ren.setSize(W, H, false); ren.setScissorTest(true);
  const LUCI = {
    prova: s => { s.add(new T.HemisphereLight(0xffffff, 0x3a3550, 1.0)); const d = new T.DirectionalLight(0xffffff, 1.3); d.position.set(1.5, 3, 4); s.add(d); const d2 = new T.DirectionalLight(0xffffff, 0.5); d2.position.set(-2, 1, -3); s.add(d2); },
    giorno: s => { s.add(new T.HemisphereLight(0xfff4e0, 0x6a6a80, 0.75)); const d = new T.DirectionalLight(0xfff0d8, 0.7); d.position.set(2, 4, 2.5); s.add(d); },
    notte: s => { s.add(new T.HemisphereLight(0x8a78d8, 0x191430, 0.5)); const d = new T.DirectionalLight(0xb9a6ff, 0.42); d.position.set(-1.5, 3, 2); s.add(d); const l = new T.PointLight(0xffb060, 0.5, 6); l.position.set(1.5, 1.2, 1.5); s.add(l); },
  };
  const foto = (pannelli, cols, o) => {
    o = o || {}; const w0 = o.W || W, h0 = o.H || H; ren.setSize(w0, h0, false);
    ren.outputEncoding = o.lineare ? T.LinearEncoding : T.sRGBEncoding;
    ren.setScissor(0, 0, w0, h0); ren.setViewport(0, 0, w0, h0); ren.setClearColor(o.sfondo || 0x1c1a26); ren.clear();
    const n = pannelli.length, r = Math.ceil(n / cols), w = w0 / cols, h = h0 / r;
    pannelli.forEach((pn, i) => {
      const s = new T.Scene(); LUCI[pn.luci || o.luci || 'prova'](s); if (pn.sfondo !== undefined) { ren.setClearColor(pn.sfondo); }
      s.add(pn.obj); const cam = new T.PerspectiveCamera(pn.fov || 24, w / h, 0.02, 50), tg = new T.Vector3(...pn.guarda), dir = new T.Vector3(...pn.da).normalize();
      cam.position.copy(tg).addScaledVector(dir, pn.dist); cam.lookAt(tg);
      const x = (i % cols) * w, y = h0 - (Math.floor(i / cols) + 1) * h; ren.setViewport(x, y, w, h); ren.setScissor(x, y, w, h); if (pn.sfondo !== undefined) ren.clear(); ren.render(s, cam); s.remove(pn.obj);
    });
    return ren.domElement.toDataURL('image/png');
  };
  const posa = (av, clip, t) => { av.mixer.stopAllAction(); if (clip) { av.anima(clip, { dissolvenza: 0 }); av.mixer.setTime(t); } av.applicaPosa(); av.root.updateMatrixWorld(true); };
  const crea = async (S, url, colore) => { const a = await K.crea(S); if (url) await a.indossa(url); if (colore) a.tingiCapelli(colore); posa(a, null, 0); return a; };
  const meshCapelli = av => { let m = null; av.capi.capelli.mesh.traverse(o => { if (o.isSkinnedMesh) m = o; }); return m; };
  const VISTE = [[[0, 0.02, 1], 'davanti'], [[0.75, 0.12, 0.75], 'tre quarti'], [[1, 0.02, 0], 'lato'], [[0.6, 0.15, -1], 'tre quarti dietro'], [[0, 0.05, -1], 'dietro'], [[0.02, 1, 0.12], 'sopra'], [[0.25, -0.55, 1], 'dal basso'], [[-0.8, 0.45, 0.7], 'tre quarti alto']];
  const centroTesta = av => { const y = av.meta.agganci.occhi[1]; return [0, y + 0.0, -0.01]; };

  /* ---- misure ---- */
  const v = new T.Vector3();
  function pelleInPosa(mesh, out) { mesh.skeleton.update(); const P = mesh.geometry.attributes.position; out = out || new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); mesh.boneTransform(i, v); v.applyMatrix4(mesh.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; } return out; }
  /* griglia dei triangoli del corpo: per i raggi verticali (celle x,z) e per la distanza (celle x,y,z) */
  function griglie(A, I, ymin) {
    const C = 0.02, xz = new Map(), xyz = new Map(), nt = I.length / 3;
    for (let t = 0; t < nt; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; if (Math.max(A[a + 1], A[b + 1], A[c + 1]) < ymin) continue;
      const x0 = Math.floor(Math.min(A[a], A[b], A[c]) / C), x1 = Math.floor(Math.max(A[a], A[b], A[c]) / C), z0 = Math.floor(Math.min(A[a + 2], A[b + 2], A[c + 2]) / C), z1 = Math.floor(Math.max(A[a + 2], A[b + 2], A[c + 2]) / C), y0 = Math.floor(Math.min(A[a + 1], A[b + 1], A[c + 1]) / C), y1 = Math.floor(Math.max(A[a + 1], A[b + 1], A[c + 1]) / C);
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 4096 + z; let l = xz.get(k); if (!l) xz.set(k, l = []); l.push(t); for (let y = y0; y <= y1; y++) { const k3 = (x * 4096 + z) * 4096 + y; let l3 = xyz.get(k3); if (!l3) xyz.set(k3, l3 = []); l3.push(t); } } }
    return { C, xz, xyz };
  }
  /* dentro? un raggio dal vertice verso l'alto conta quante volte attraversa la pelle: dispari = dentro. Si lanciano tre raggi
     vicini (mezzo millimetro) e vince la maggioranza: cosi' un raggio che sfiora uno spigolo non sbaglia il conto. */
  function raggio(g, A, I, px, py, pz) {
    const l = g.xz.get(Math.floor(px / g.C) * 4096 + Math.floor(pz / g.C)); if (!l) return 0; let su = 0;
    for (const t of l) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ax = A[a] - px, az = A[a + 2] - pz, bx = A[b] - px, bz = A[b + 2] - pz, cx = A[c] - px, cz = A[c + 2] - pz;
      const d0 = ax * bz - az * bx, d1 = bx * cz - bz * cx, d2 = cx * az - cz * ax; if (!((d0 >= 0 && d1 >= 0 && d2 >= 0) || (d0 <= 0 && d1 <= 0 && d2 <= 0))) continue; const s = d0 + d1 + d2; if (Math.abs(s) < 1e-14) continue;
      if ((d1 * A[a + 1] + d2 * A[b + 1] + d0 * A[c + 1]) / s > py) su++; }
    return su & 1;
  }
  function dentro(g, A, I, px, py, pz) {
    const a = raggio(g, A, I, px + 0.00021, py, pz + 0.00013), b = raggio(g, A, I, px - 0.00039, py, pz + 0.00047); if (a === b) return a;
    return raggio(g, A, I, px + 0.00033, py, pz - 0.00051);
  }
  function distanza(g, A, I, px, py, pz, raggio) { // triangolo piu' vicino entro 'raggio' celle: [distanza, triangolo]
    let best = 1e9, bt = -1; const cx = Math.floor(px / g.C), cy = Math.floor(py / g.C), cz = Math.floor(pz / g.C), p = new T.Vector3(px, py, pz), tri = new T.Triangle(), q = new T.Vector3();
    for (let x = cx - raggio; x <= cx + raggio; x++) for (let z = cz - raggio; z <= cz + raggio; z++) for (let y = cy - raggio; y <= cy + raggio; y++) { const l = g.xyz.get((x * 4096 + z) * 4096 + y); if (!l) continue;
      for (const t of l) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; tri.a.set(A[a], A[a + 1], A[a + 2]); tri.b.set(A[b], A[b + 1], A[b + 2]); tri.c.set(A[c], A[c + 1], A[c + 2]); tri.closestPointToPoint(p, q); const d = q.distanceTo(p); if (d < best) { best = d; bt = t; } } }
    return [best, bt];
  }
  async function misura(S, url) {
    const av = await crea(S, url), cap = meshCapelli(av), pelle = av.pelle, out = {};
    const g = cap.geometry, n = g.attributes.position.count, sk = cap.skeleton, iTesta = sk.bones.findIndex(b => b.name.replace('mixamorig', '') === 'Head');
    // regola 1: pesi
    let male = 0; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let i = 0; i < n; i++) { let wT = 0, wA = 0; const ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], js = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]; for (let k = 0; k < 4; k++) { if (js[k] === iTesta) wT += ws[k]; else wA += ws[k]; } if (wT < 0.999 || wA > 0.001) male++; }
    out.pesi = { vertici: n, ossoTesta: iTesta, fuoriDallaTesta: male, pesiSoloTesta: male === 0 };
    out.triangoli = g.index.count / 3;
    // disegni: una foto con i capelli meno una senza
    { const s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 1.5, 2); cam.lookAt(0, 1.4, 0); s.add(av.root); ren.setViewport(0, 0, 64, 64); ren.setScissor(0, 0, 64, 64); ren.info.autoReset = true;
      ren.render(s, cam); const con = ren.info.render.calls; cap.visible = false; ren.render(s, cam); out.disegni = con - ren.info.render.calls; cap.visible = true; s.remove(av.root); }
    /* il corpo in due gusci chiusi: 'corpo' = testa, collo, busto e gambe, con il foro delle braccia tappato (un ventaglio di
       triangoli verso il centro del bordo); tutto = il corpo intero. Un vertice dentro tutto ma non dentro 'corpo' sta in un braccio. */
    const It = pelle.geometry.index.array, zona = pelle.geometry.attributes._zona, Pp = pelle.geometry.attributes.position, np = Pp.count;
    const BR = new Set(['braccio-alto', 'braccio', 'avambraccio', 'mano'].map(z => K.ZONE.indexOf(z))), zv = i => Math.round(zona.getX(i));
    const primo = new Map(), uno = new Int32Array(np); for (let i = 0; i < np; i++) { const k = Math.round(Pp.getX(i) * 2e4) + ',' + Math.round(Pp.getY(i) * 2e4) + ',' + Math.round(Pp.getZ(i) * 2e4); if (!primo.has(k)) primo.set(k, i); uno[i] = primo.get(k); }
    const Icl = []; for (let t = 0; t < It.length; t += 3) { if (BR.has(zv(It[t])) || BR.has(zv(It[t + 1])) || BR.has(zv(It[t + 2]))) continue; const a = uno[It[t]], b = uno[It[t + 1]], c = uno[It[t + 2]]; if (a !== b && b !== c && a !== c) Icl.push(a, b, c); }
    const bordo = new Map(); for (let t = 0; t < Icl.length; t += 3) for (let k = 0; k < 3; k++) bordo.set(Icl[t + k] + '>' + Icl[t + (k + 1) % 3], [Icl[t + k], Icl[t + (k + 1) % 3]]);
    const succ = new Map(); for (const [, [a, b]] of bordo) if (!bordo.has(b + '>' + a)) succ.set(a, b);
    const anelli = [], visti = new Set(); for (const a0 of succ.keys()) { if (visti.has(a0)) continue; const an = []; let a = a0; while (a !== undefined && !visti.has(a)) { visti.add(a); an.push(a); a = succ.get(a); } if (an.length >= 3) anelli.push(an); }
    anelli.forEach((an, k) => { for (let i = 0; i < an.length; i++) Icl.push(an[(i + 1) % an.length], an[i], np + k); });
    const Ic = Uint32Array.from(Icl), A = new Float32Array((np + anelli.length) * 3), Hc = new Float32Array(n * 3);
    out.gusci = { triangoliCorpo: Ic.length / 3, triangoliTutto: It.length / 3, tappi: anelli.length };
    const istante = (clip, t, conDistanza) => {
      posa(av, clip, t); pelleInPosa(pelle, A); pelleInPosa(cap, Hc);
      anelli.forEach((an, k) => { let x = 0, y = 0, z = 0; for (const i of an) { x += A[i * 3]; y += A[i * 3 + 1]; z += A[i * 3 + 2]; } A.set([x / an.length, y / an.length, z / an.length], (np + k) * 3); });
      let ymin = 1e9; for (let i = 1; i < n * 3; i += 3) ymin = Math.min(ymin, Hc[i]);
      const gc = griglie(A, Ic, ymin - 0.05), gt = griglie(A, It, ymin - 0.05), r = { n, corpo: 0, braccia: 0, profCorpo: 0, profBraccia: 0, distMin: 1e9 };
      for (let i = 0; i < n; i++) { const x = Hc[i * 3], y = Hc[i * 3 + 1], z = Hc[i * 3 + 2];
        if (dentro(gc, A, Ic, x, y, z)) { r.corpo++; r.profCorpo = Math.max(r.profCorpo, distanza(gc, A, Ic, x, y, z, 2)[0]); }
        else if (dentro(gt, A, It, x, y, z)) { r.braccia++; r.profBraccia = Math.max(r.profBraccia, distanza(gt, A, It, x, y, z, 2)[0]); }
        else if (conDistanza) { const d = distanza(gc, A, Ic, x, y, z, 1)[0]; if (d < r.distMin) r.distMin = d; } }
      return r;
    };
    // regola 2 a riposo
    { const r = istante(null, 0, true); out.riposo = { distanzaMinMm: +(r.distMin * 1000).toFixed(2), verticiDentro: r.corpo + r.braccia, profonditaMm: +(Math.max(r.profCorpo, r.profBraccia) * 1000).toFixed(2) }; }
    // regola 2 in ogni clip del sistema
    out.clip = {}; let peggio = { corpo: 0, profCorpo: 0, braccia: 0, profBraccia: 0 };
    const clip = av.animazioni().filter(c => c.endsWith('@' + S));
    for (const c of clip) { const dur = av.clip(c).duration, nf = Math.ceil(dur * 60), r = { istanti: nf + 1, corpoPct: 0, corpoMm: 0, corpoQuando: null, bracciaPct: 0, bracciaMm: 0, bracciaQuando: null, distMinMm: 1e9 };
      for (let f = 0; f <= nf; f++) { const t = dur * f / nf, q = istante(c, t, f % 6 === 0);
        if (q.corpo / n * 100 > r.corpoPct) { r.corpoPct = q.corpo / n * 100; r.corpoQuando = +t.toFixed(2); } r.corpoMm = Math.max(r.corpoMm, q.profCorpo * 1000);
        if (q.braccia / n * 100 > r.bracciaPct) { r.bracciaPct = q.braccia / n * 100; r.bracciaQuando = +t.toFixed(2); } r.bracciaMm = Math.max(r.bracciaMm, q.profBraccia * 1000);
        if (f % 6 === 0) r.distMinMm = Math.min(r.distMinMm, q.distMin * 1000); }
      for (const k of ['corpoPct', 'corpoMm', 'bracciaPct', 'bracciaMm', 'distMinMm']) r[k] = +r[k].toFixed(2);
      out.clip[c] = r; peggio.corpo = Math.max(peggio.corpo, r.corpoPct); peggio.profCorpo = Math.max(peggio.profCorpo, r.corpoMm); peggio.braccia = Math.max(peggio.braccia, r.bracciaPct); peggio.profBraccia = Math.max(peggio.profBraccia, r.bracciaMm);
      await new Promise(ok => setTimeout(ok, 0)); }
    out.peggio = { corpoPct: peggio.corpo, corpoMm: peggio.profCorpo, bracciaPct: peggio.braccia, bracciaMm: peggio.profBraccia };
    return out;
  }
  /* quanto viso coprono i capelli visti da davanti: capelli in magenta, e si contano i punti magenta nel rettangolo del viso
     (dalle sopracciglia al mento, largo quanto gli occhi e le sopracciglia) */
  async function viso(S, url) {
    const av = await crea(S, url), cap = meshCapelli(av), w = 400, h = 400, yo = av.meta.agganci.occhi[1], yc = S === 'F' ? 1.528 : 1.578, mento = S === 'F' ? 1.345 : 1.36;
    const vecchio = cap.material; cap.material = new T.MeshBasicMaterial({ color: 0xff00ff, side: T.DoubleSide, map: vecchio.map, alphaTest: 0.5 });
    const s = new T.Scene(); s.add(av.root); const cam = new T.OrthographicCamera(-0.2, 0.2, yo + 0.2, yo - 0.2, 0.1, 5); cam.position.set(0, 0, 2); cam.lookAt(0, 0, 0); cam.position.y = 0; cam.updateProjectionMatrix();
    ren.setSize(w, h, false); ren.outputEncoding = T.LinearEncoding; ren.setViewport(0, 0, w, h); ren.setScissor(0, 0, w, h); ren.setClearColor(0x000000); ren.clear(); ren.render(s, cam);
    const gl = ren.getContext(), px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let tot = 0, cop = 0, sopra = 0; const X = x => Math.round((x + 0.2) / 0.4 * w), Y = y => Math.round((y - (yo - 0.2)) / 0.4 * h);
    for (let y = Y(mento); y < Y(yc + 0.004); y++) for (let x = X(-0.098); x < X(0.098); x++) { const i = (y * w + x) * 4; tot++; if (px[i] > 200 && px[i + 1] < 60 && px[i + 2] > 200) cop++; }
    cap.material = vecchio; s.remove(av.root);
    return { visoCopertoPct: +(100 * cop / tot).toFixed(2) };
  }

  /* ---- foto ---- */
  async function fotoTesta(S, url, colore) { const P = []; for (const [da] of VISTE) { const a = await crea(S, url, colore); P.push({ obj: a.root, guarda: centroTesta(a), da, dist: 1.25, fov: 24 }); } return foto(P, 4); }
  async function fotoConfronto(S, url) { const P = []; for (const u of [url, null]) for (const [da] of VISTE) { const a = await crea(S, u); P.push({ obj: a.root, guarda: centroTesta(a), da, dist: 1.3, fov: 24 }); } return foto(P, 8, { H: 1300 }); }
  async function fotoCorpo(S, url) { const P = [];
    for (const da of [[0, 0.05, 1], [0.8, 0.1, 0.7], [1, 0.05, 0], [0.5, 0.1, -1], [0, 0.05, -1]]) { const a = await crea(S, url); P.push({ obj: a.root, guarda: [0, 0.86, 0], da, dist: 4.4, fov: 24 }); }
    return foto(P, 5); }
  async function fotoPose(S, url) {
    const pose = S === 'F' ? [['Walking@F', 0.3], ['Running@F', 0.2], ['seduta_su_sedia@F', 2.0], ['Bubble_Dance@F', 1.0], ['Bubble_Dance@F', 3.2], ['Bubble_Dance@F', 3.65], ['Bubble_Dance@F', 5.5], ['Not_Your_Mom@F', 3.3], ['Not_Your_Mom@F', 6.4], ['Step_to_Sit_Transition@F', 2.5]]
      : [['Walking@M', 0.3], ['Running@M', 0.2], ['seduto@M', 2.0], ['Boom_Dance@M', 1.6], ['Boom_Dance@M', 2.6], ['Boom_Dance@M', 5.0], ['Chair_Sit_Idle_F@M', 5.2], ['Not_Your_Mom@M', 3.3], ['Not_Your_Mom@M', 6.4], ['Stand_to_Sit_Transition_M@M', 2.5]];
    const P = []; let k = 0;
    for (const [c, t] of pose) { const a = await crea(S, url); posa(a, c, t); const hp = a.ossa.Neck.getWorldPosition(new T.Vector3()); const da = [[0.5, 0.12, 1], [1, 0.1, 0.25], [-0.6, 0.15, -1], [0.9, 0.2, -0.6]][k++ % 4];
      P.push({ obj: a.root, guarda: [hp.x, hp.y - 0.02, hp.z], da, dist: 2.1, fov: 24 }); }
    return foto(P, 5); }
  /* come nel gioco: uscita lineare, corpo con la luce "a scalini" (MeshToonMaterial), texture senza conversione sRGB */
  async function comeNelGioco(S) { const d = await K.carica(S); d.g.scene.traverse(o => { if (!o.isMesh || !o.material || o.material.isMeshToonMaterial) return; const m = o.material, map = m.map; if (map) { map.encoding = T.LinearEncoding; map.needsUpdate = true; }
    const tm = new T.MeshToonMaterial({ color: 0xdedede, map: map || null }); tm.name = m.name; o.material = tm; }); }
  async function fotoGioco(S, url, colori) { await comeNelGioco(S); const P = [];
    for (const luci of ['giorno', 'notte']) { const sf = luci === 'notte' ? 0x0d0a1c : 0x8fb4d8;
      for (const [da, dist] of [[[0.35, 0.05, 1], 1.5], [[1, 0.1, -0.35], 1.5], [[-0.6, 0.15, -1], 1.5]]) { const a = await crea(S, url); P.push({ obj: a.root, guarda: centroTesta(a), da, dist, fov: 24, luci, sfondo: sf }); }
      for (const col of colori) { const a = await crea(S, url, col); P.push({ obj: a.root, guarda: [0, 0.86, 0], da: [0.5, 0.1, 1], dist: 9, fov: 24, luci, sfondo: sf }); } }
    return foto(P, 3 + colori.length, { lineare: true }); }
  async function fotoColori(S, url, colori) { const P = []; for (const c of colori) { const a = await crea(S, url, c); P.push({ obj: a.root, guarda: centroTesta(a), da: [0.7, 0.1, 0.8], dist: 1.25, fov: 24 }); } return foto(P, colori.length, { H: 900 }); }
  async function panoramica(lista) { const P = [];
    for (const da of [[0.15, 0.04, 1], [1, 0.04, 0.05], [-0.25, 0.06, -1]]) for (const [S, url] of lista) { const a = await crea(S, url); P.push({ obj: a.root, guarda: centroTesta(a), da, dist: 1.3, fov: 24 }); }
    return foto(P, lista.length, { H: 2700 }); }
  window.collaudo = { misura, viso, fotoTesta, fotoConfronto, fotoCorpo, fotoPose, fotoGioco, fotoColori, panoramica };
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const nuova = async () => { const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', e => console.log('ERRORE pagina:', e.message));
    p.on('console', m => { const t = m.text(); if (/error|errore|warn/i.test(t) && !/deprecated|GPU stall|ReadPixels/.test(t)) console.log('console:', t.slice(0, 1500)); });
    await p.route('http://borg/**', r => { const u = decodeURIComponent(new URL(r.request().url()).pathname);
      if (u === '/') return r.fulfill({ body: PAGINA, contentType: 'text/html' });
      const f = u.startsWith('/file/') ? u.slice(5) : path.join(RADICE, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f) }); });
    await p.goto('http://borg/'); await p.evaluate('(' + nellaPagina.toString() + ')()'); return p; };
  const salva = (nome, d) => { fs.writeFileSync(path.join(cartellaFoto, nome), Buffer.from(d.split(',')[1], 'base64')); console.log('foto', nome); };
  const leggi = f => { const d = fs.readFileSync(f), jl = d.readUInt32LE(12); return { borg: JSON.parse(d.subarray(20, 20 + jl).toString()).scenes[0].extras.borg, kb: Math.round(d.length / 1024), url: '/file/' + path.resolve(f) }; };
  const COLORI = ['#17120f', '#3a2618', '#6e4426', '#c9a25e', '#96401f', '#a8a8a6'];
  if (pano) {
    const p = await nuova(), lista = oggetti.map(f => { const o = leggi(f); return [o.borg.sistema, o.url]; });
    salva('capelli-panoramica.png', await p.evaluate(l => collaudo.panoramica(l), lista));
  } else {
    const o = leggi(oggetti[0]), S = o.borg.sistema, cod = o.borg.codice; let p = await nuova();
    salva(cod + '-1-testa.png', await p.evaluate(([S, u]) => collaudo.fotoTesta(S, u), [S, o.url]));
    salva(cod + '-2-confronto-pelata.png', await p.evaluate(([S, u]) => collaudo.fotoConfronto(S, u), [S, o.url]));
    if (!veloce) {
      salva(cod + '-3-corpo.png', await p.evaluate(([S, u]) => collaudo.fotoCorpo(S, u), [S, o.url]));
      salva(cod + '-4-pose.png', await p.evaluate(([S, u]) => collaudo.fotoPose(S, u), [S, o.url]));
      salva(cod + '-6-colori.png', await p.evaluate(([S, u, c]) => collaudo.fotoColori(S, u, c), [S, o.url, COLORI]));
      const ris = { codice: cod, nome: o.borg.nome, sistema: S, kb: o.kb, ...(await p.evaluate(([S, u]) => collaudo.viso(S, u), [S, o.url])), ...(await p.evaluate(([S, u]) => collaudo.misura(S, u), [S, o.url])) };
      ris.passa = ris.pesi.pesiSoloTesta && ris.riposo.verticiDentro === 0 && ris.riposo.distanzaMinMm > 0 && ris.peggio.corpoPct === 0;
      fs.writeFileSync(path.join(cartellaFoto, cod + '-collaudo-capelli.json'), JSON.stringify(ris, null, 1)); console.log(JSON.stringify(ris, null, 1));
      const scheda = path.join(__dirname, 'capi', cod); if (fs.existsSync(scheda)) fs.writeFileSync(path.join(scheda, 'collaudo-capelli.json'), JSON.stringify(ris, null, 1));   // lo legge test/avatar-kit.test.mjs
    }
    await p.close(); p = await nuova();   // pagina nuova: qui il corpo diventa quello del gioco (luce a scalini)
    salva(cod + '-5-luce-gioco.png', await p.evaluate(([S, u, c]) => collaudo.fotoGioco(S, u, c), [S, o.url, veloce ? [null] : [null, COLORI[0], COLORI[3]]]));
  }
  await b.close();
})();
