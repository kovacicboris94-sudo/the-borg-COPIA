/* THE BORG - KIT AVATAR: collaudo delle scarpe nel browser, con il codice vero del gioco (src/borgo/avatar-kit.js, three r150).
   Uso: node strumenti/avatar-kit/collauda-scarpe.cjs <cartella-foto> <oggetto.glb> [<sorgente-leggera.glb>]
   Fa:
   - foto ravvicinate dei piedi (lato, davanti, dietro, sopra) da ferma, e il corpo intero;
   - foto delle scarpe in 10 pose delle animazioni (camminata, corsa, seduta, balli): seguono il piede?
   - misura in ogni posa quanto la suola sta sopra o sotto il pavimento (punto piu' basso della scarpa, in mm) e quanta pianta
     del piede non ha la scarpa sotto (piantaSulVuoto, %: nei sandali col tacco e' l'arco del piede sopra il vuoto, ~8% e' normale;
     molto di piu' da ferma = il piede esce dalla suola);
   - con la sorgente leggera: la scarpa di Meshy accanto alla copia del gioco (stesso design, stessi colori).
   Scrive <cartella-foto>/collaudo-scarpe.json. Richiede Playwright (gia' nel container). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RADICE = path.resolve(__dirname, '../..');
const [cartellaFoto, oggetto, sorgente] = process.argv.slice(2);
if (!cartellaFoto || !oggetto) { console.error('uso: node strumenti/avatar-kit/collauda-scarpe.cjs <cartella-foto> <oggetto.glb> [sorgente-leggera.glb]'); process.exit(1); }
fs.mkdirSync(cartellaFoto, { recursive: true });
const PAGINA = `<html><body style="margin:0;background:#1c1a26"><canvas id="c"></canvas>
<script src="/src/librerie/three.js"></script><script src="/src/librerie/gltf-loader.js"></script><script src="/src/borgo/avatar-kit.js"></script></body></html>`;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', e => console.log('ERRORE pagina:', e.message));
  p.on('console', m => { const t = m.text(); if (/error|errore/i.test(t) && !/deprecated/.test(t)) console.log('console:', t.slice(0, 300)); });
  await p.route('http://borg/**', r => {
    const u = decodeURIComponent(new URL(r.request().url()).pathname);
    if (u === '/') return r.fulfill({ body: PAGINA, contentType: 'text/html' });
    const f = u.startsWith('/file/') ? u.slice(5) : path.join(RADICE, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f) });
  });
  await p.goto('http://borg/');
  const ris = await p.evaluate(async ([url, urlS]) => {
    const T = THREE, W = 1600, H = 900, K = B3.AvatarKit;
    const ren = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
    ren.setSize(W, H); ren.outputEncoding = T.sRGBEncoding; ren.setScissorTest(true);
    const scena = obj => { const s = new T.Scene(); s.add(new T.HemisphereLight(0xffffff, 0x3a3550, 1.0)); const d = new T.DirectionalLight(0xffffff, 1.3); d.position.set(1.5, 3, 4); s.add(d);
      const d2 = new T.DirectionalLight(0xffffff, 0.5); d2.position.set(-2, 1, -3); s.add(d2); s.add(new T.GridHelper(3, 60, 0x6a5a9a, 0x3a3456)); s.add(obj); return s; };
    const foto = (pannelli, cols) => {
      ren.setScissor(0, 0, W, H); ren.setViewport(0, 0, W, H); ren.setClearColor(0x1c1a26); ren.clear();
      const n = pannelli.length, c = cols, r = Math.ceil(n / c), w = W / c, h = H / r;
      pannelli.forEach((pn, i) => {
        const s = scena(pn.obj), cam = new T.PerspectiveCamera(pn.fov || 24, w / h, 0.02, 50), tg = new T.Vector3(...pn.guarda), dir = new T.Vector3(...pn.da).normalize();
        cam.position.copy(tg).addScaledVector(dir, pn.dist); cam.lookAt(tg);
        const x = (i % c) * w, y = H - (Math.floor(i / c) + 1) * h; ren.setViewport(x, y, w, h); ren.setScissor(x, y, w, h); ren.render(s, cam); s.remove(pn.obj);
      });
      return ren.domElement.toDataURL('image/png');
    };
    const posa = (av, clip, t) => { av.mixer.stopAllAction(); if (clip) { av.anima(clip, { dissolvenza: 0 }); av.mixer.setTime(t); } av.applicaPosa(); av.root.updateMatrixWorld(true); };
    const v = new T.Vector3();
    /* punto piu' basso della scarpa; punti della pianta del piede sotto la soletta (raggio verso il basso: il primo che tocca
       e' la scarpa? se no, il piede esce dalla suola) */
    const misura = av => {
      av.root.updateMatrixWorld(true); let min = 1e9; const sc = []; av.root.traverse(o => { if (o.isSkinnedMesh && o !== av.pelle) sc.push(o); });
      sc.forEach(o => { o.skeleton.update(); const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); if (v.y < min) min = v.y; } });
      const pl = av.pelle, P = pl.geometry.attributes.position, Z = pl.geometry.attributes._zona, zp = K.ZONE.indexOf('piede'); pl.skeleton.update();
      let fuori = 0, tot = 0, minPiede = 1e9; const rc = new T.Raycaster(), giu = new T.Vector3(0, -1, 0);
      // per il raggio la scarpa serve "ferma" nella posa: copia con i vertici gia' piegati
      const fisse = sc.map(o => { const g = new T.BufferGeometry(), Q = o.geometry.attributes.position, A = new Float32Array(Q.count * 3);
        for (let i = 0; i < Q.count; i++) { v.fromBufferAttribute(Q, i); o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); A.set([v.x, v.y, v.z], i * 3); }
        g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setIndex(o.geometry.index); return new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })); });
      for (let i = 0; i < P.count; i += 2) {
        if (Math.round(Z.getX(i)) !== zp) continue; v.fromBufferAttribute(P, i); if (v.y > 0.03) continue;   // solo la pianta (a riposo sta a terra)
        pl.boneTransform(i, v); v.applyMatrix4(pl.matrixWorld); tot++; if (v.y < minPiede) minPiede = v.y;
        rc.set(v.clone().add(new T.Vector3(0, 0.002, 0)), giu); if (!rc.intersectObjects(fisse).length) fuori++;
      }
      fisse.forEach(m => m.geometry.dispose());
      return { suola: +(min * 1000).toFixed(1), piantaSulVuoto: tot ? +(100 * fuori / tot).toFixed(1) : 0, piantaMin: +(minPiede * 1000).toFixed(1) };
    };
    const out = { pose: {} };
    // 1. ferma: piedi da vicino + corpo intero
    const P1 = [];
    for (const [da, dist] of [[[1, 0.1, 0], 0.9], [[0, 0.15, 1], 0.9], [[-0.4, 0.3, -1], 0.9], [[0.2, 1, 0.25], 0.8]]) {
      const a = await K.crea('F'); await a.indossa(url); posa(a, null, 0); P1.push({ obj: a.root, guarda: [0, 0.1, 0.02], da, dist, fov: 30 });
    }
    { const a = await K.crea('F'); await a.indossa(url); posa(a, null, 0); out.pose['ferma'] = misura(a); P1.push({ obj: a.root, guarda: [0, 0.9, 0], da: [0.3, 0.1, 1], dist: 4.2 }); }
    { const a = await K.crea('F'); posa(a, null, 0); P1.push({ obj: a.root, guarda: [0, 0.9, 0], da: [0.3, 0.1, 1], dist: 4.2 }); }
    out.ferma = foto(P1, 3);
    // 2. animazioni
    const pose = [['Walking@F', 0.1], ['Walking@F', 0.3], ['Walking@F', 0.55], ['Walking@F', 0.8], ['Running@F', 0.1], ['Running@F', 0.35],
      ['seduta_su_sedia@F', 2.0], ['Bubble_Dance@F', 2.2], ['Not_Your_Mom@F', 3.3], ['Step_to_Sit_Transition@F', 1.5]];
    const P2 = [];
    for (const [c, t] of pose) { const a = await K.crea('F'); await a.indossa(url); posa(a, c, t); out.pose[c + ' @ ' + t + 's'] = misura(a);
      const hp = a.ossa.Hips.getWorldPosition(new T.Vector3()); P2.push({ obj: a.root, guarda: [hp.x, 0.3, hp.z], da: [1, 0.25, 0.6], dist: 1.7, fov: 30 }); }
    out.animazioni = foto(P2, 5);
    // 3. Meshy accanto al gioco
    if (urlS) {
      const g = await new Promise(ok => new T.GLTFLoader().load(urlS, ok)); const sm = g.scene; sm.updateMatrixWorld(true);
      const bb = new T.Box3().setFromObject(sm), k = 0.17; sm.scale.setScalar(k); sm.rotation.y = Math.PI / 2; sm.position.set(0, -bb.min.y * k, 0);
      const a = await K.crea('F'); await a.indossa(url); posa(a, null, 0);
      const gru = new T.Group(), copia = a.root; copia.position.x = 0.25; gru.add(copia); const tg = new T.Group(); tg.add(sm); tg.position.x = -0.25; gru.add(tg);
      out.confronto = foto([{ obj: gru, guarda: [0, 0.12, 0], da: [1, 0.3, 0.3], dist: 1.4, fov: 30 }], 1);
    }
    return out;
  }, ['/file/' + path.resolve(oggetto), sorgente ? '/file/' + path.resolve(sorgente) : null]);
  const salva = (nome, d) => { if (!d) return; fs.writeFileSync(path.join(cartellaFoto, nome), Buffer.from(d.split(',')[1], 'base64')); console.log('foto', nome); };
  salva('1-ferma.png', ris.ferma); salva('2-animazioni.png', ris.animazioni); salva('3-meshy-e-gioco.png', ris.confronto);
  fs.writeFileSync(path.join(cartellaFoto, 'collaudo-scarpe.json'), JSON.stringify(ris.pose, null, 1));
  console.log(JSON.stringify(ris.pose, null, 1));
  await b.close();
})();
