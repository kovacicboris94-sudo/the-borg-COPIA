/* THE BORG - KIT AVATAR: foto di collaudo nel browser, con il codice vero del gioco (src/borgo/avatar-kit.js, three r150).
   Uso: node strumenti/avatar-kit/collauda-foto.cjs <cartella-foto> [cartella-capo ...]
   Senza capi: foglio del kit (zone del corpo colorate, punti di aggancio, pelle e unghie colorate, le animazioni).
   Con i capi: per ognuno un foglio con il capo addosso in 10 pose di animazioni diverse, e la prova dei buchi:
   l'interno del corpo e' disegnato in magenta; se si vede magenta, il capo lascia scoperta una zona nascosta.
   Scrive anche <cartella-foto>/buchi.json (pixel magenta per posa). Richiede Playwright (gia' nel container). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RADICE = path.resolve(__dirname, '../..');
const [cartellaFoto, ...capi] = process.argv.slice(2);
if (!cartellaFoto) { console.error('uso: node strumenti/avatar-kit/collauda-foto.cjs <cartella-foto> [cartella-capo ...]'); process.exit(1); }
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
    const f = u.startsWith('/capi/') ? u.slice(6) : path.join(RADICE, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(f) });
  });
  await p.goto('http://borg/');
  await p.evaluate(() => {
    const T = THREE, W = 1600, H = 900;
    B3.AvatarKit.BASE; // stessa base del gioco: modelli/avatar/
    const ren = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
    ren.setSize(W, H); ren.outputEncoding = T.sRGBEncoding; ren.setScissorTest(true);
    window.foto = async (pannelli, cols, titoli) => {
      ren.setScissor(0, 0, W, H); ren.setViewport(0, 0, W, H); ren.setClearColor(0x1c1a26); ren.clear();
      const n = pannelli.length, c = cols || n, r = Math.ceil(n / c), w = W / c, h = H / r, magenta = [];
      for (let i = 0; i < n; i++) {
        const pn = pannelli[i], s = new T.Scene(); s.add(new T.HemisphereLight(0xffffff, 0x3a3550, 1.0));
        const d = new T.DirectionalLight(0xffffff, 1.3); d.position.set(1.5, 3, 4); s.add(d); const g = new T.GridHelper(3, 30, 0x6a5a9a, 0x3a3456); s.add(g);
        s.add(pn.obj);
        const cam = new T.PerspectiveCamera(pn.fov || 24, w / h, 0.05, 50), tg = new T.Vector3(...(pn.guarda || [0, 0.85, 0])), dir = new T.Vector3(...(pn.da || [0, 0, 1])).normalize();
        cam.position.copy(tg).addScaledVector(dir, pn.dist || 4.4); cam.lookAt(tg);
        const x = (i % c) * w, y = H - (Math.floor(i / c) + 1) * h; ren.setViewport(x, y, w, h); ren.setScissor(x, y, w, h); ren.setClearColor(0x1c1a26); ren.clear(); ren.render(s, cam);
        if (pn.contaMagenta) { const px = new Uint8Array(Math.floor(w) * Math.floor(h) * 4); const gl = ren.getContext(); gl.readPixels(x, y, Math.floor(w), Math.floor(h), gl.RGBA, gl.UNSIGNED_BYTE, px);
          let m = 0; for (let k = 0; k < px.length; k += 4) if (px[k] > 200 && px[k + 1] < 60 && px[k + 2] > 200) m++; magenta.push(m); }
        s.remove(pn.obj);
      }
      return { png: ren.domElement.toDataURL('image/png'), magenta };
    };
    window.posa = (av, clip, t) => { av.mixer.stopAllAction(); const a = av.anima(clip, { dissolvenza: 0 }); av.mixer.setTime(t); av.root.updateMatrixWorld(true); return a; };
  });
  const salva = (nome, dati) => { fs.writeFileSync(path.join(cartellaFoto, nome), Buffer.from(dati.png.split(',')[1], 'base64')); console.log('foto', nome); };

  // ---- foglio del kit
  const kit = await p.evaluate(async () => {
    const T = THREE, K = B3.AvatarKit, P = [], info = {};
    const COL = [0xf5e6d0, 0xff6f91, 0x7b2ff7, 0x2f80ff, 0x1b1b6b, 0x00c27a, 0x0a6e3c, 0xffd000, 0xff7a00, 0xe0001b, 0xff4fd8, 0xa100ff, 0x00d5ff, 0x8a8a8a];
    for (const s of K.SISTEMI) {
      // 1. zone colorate
      const a = await K.crea(s); const geo = a.pelle.geometry, z = geo.getAttribute('_zona'), col = new Float32Array(z.count * 3), cc = new T.Color();
      for (let i = 0; i < z.count; i++) { cc.setHex(COL[Math.round(z.getX(i))]); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; }
      const g2 = geo.clone(); g2.setAttribute('color', new T.BufferAttribute(col, 3)); a.pelle.geometry = g2; a.pelle.material = new T.MeshBasicMaterial({ vertexColors: true });
      P.push({ obj: a.root, da: [0, 0, 1] });
      // 2. punti di aggancio
      const b2 = await K.crea(s); b2.root.traverse(o => { if (/^aggancio-/.test(o.name)) { const m = new T.Mesh(new T.SphereGeometry(0.018, 12, 8), new T.MeshBasicMaterial({ color: 0x00ff88, depthTest: false })); m.renderOrder = 9; o.add(m);
        const ax = new T.AxesHelper(0.06); ax.material.depthTest = false; ax.renderOrder = 9; o.add(ax); } });
      P.push({ obj: b2.root, da: [0.55, 0.15, 1] });
      // 3. pelle e unghie colorate (stesso shader del gioco)
      const c3 = await K.crea(s); c3.tingiPelle(s === 'F' ? '#8d5a3b' : '#5a3825'); c3.unghie(s === 'F' ? '#e0306a' : '#3050e0', true);
      P.push({ obj: c3.root, da: [0, 0, 1] });
      const c4 = await K.crea(s); c4.unghie(s === 'F' ? '#e0306a' : '#3050e0', true); c4.root.updateMatrixWorld(true);
      const pos = c4.pelle.geometry.getAttribute('position'), w = new T.Vector3().setFromMatrixPosition(c4.root.getObjectByName('mixamorigLeftHand').matrixWorld); let far = null, fd = 0;
      for (let k = 0; k < pos.count; k++) { const v = new T.Vector3().fromBufferAttribute(pos, k); if (v.x < 0.2 || v.y > w.y - 0.02) continue; const d = v.distanceTo(w); if (d > fd) { fd = d; far = v; } }
      const tip = far.clone().lerp(w, 0.2);
      P.push({ obj: c4.root, guarda: tip.toArray(), da: [0.35, 0.05, 1], dist: 0.42, fov: 30 });
      info[s] = { animazioni: c3.animazioni().length, ossa: Object.keys(a.ossa).length, agganci: [] };
      b2.root.traverse(o => { if (/^aggancio-/.test(o.name)) info[s].agganci.push(o.name); });
    }
    const r = await foto(P, 4); r.info = info; return r;
  });
  salva('kit-1-zone-agganci-pelle.png', kit); console.log(JSON.stringify(kit.info));

  // ---- animazioni della libreria sui due corpi
  const anim = await p.evaluate(async () => {
    const K = B3.AvatarKit, P = [];
    for (const s of K.SISTEMI) for (const [c, t] of [['Walking@F', 0.3], ['Running@M', 0.2], ['Bubble_Dance@F', 3.1], ['Boom_Dance@M', 2.5], ['seduto@M', 2.9]]) {
      const a = await K.crea(s); posa(a, c, t); P.push({ obj: a.root, da: [0.7, 0.2, 1] }); }
    return foto(P, 5);
  });
  salva('kit-2-animazioni.png', anim);

  // ---- capi
  const buchi = {};
  for (const dir of capi) {
    const url = '/capi/' + path.resolve(dir, 'oggetto.glb');
    const r = await p.evaluate(async url => {
      const K = B3.AvatarKit, P = [], g = await new Promise(ok => new THREE.GLTFLoader().load(url, ok)), m = g.scene.userData.borg;
      const pose = [['Walking@F', 0.3], ['Walking@M', 0.8], ['Running@F', 0.15], ['Bubble_Dance@F', 2.2], ['Bubble_Dance@F', 5.4], ['Boom_Dance@M', 1.6], ['Boom_Dance@M', 4.4],
        ['Not_Your_Mom@M', 3.3], ['seduta_su_sedia@F', 2.9], ['Chair_Sit_Idle_F@M', 6]];
      for (let i = 0; i < pose.length; i++) { const a = await K.crea(m.sistema); await a.indossa(url); a.rovescio(true); posa(a, pose[i][0], pose[i][1]);
        P.push({ obj: a.root, da: [[0, 0, 1], [0.8, 0.2, 1], [-1, 0.1, 0.4], [0, 0.3, -1]][i % 4], contaMagenta: true }); }
      const f = await foto(P, 5); f.pose = pose.map(x => x.join(' @ ') + 's'); f.codice = m.codice; return f;
    }, url);
    salva(r.codice + '-collaudo.png', r);
    buchi[r.codice] = Object.fromEntries(r.pose.map((x, i) => [x, r.magenta[i]]));
  }
  if (capi.length) fs.writeFileSync(path.join(cartellaFoto, 'buchi.json'), JSON.stringify(buchi, null, 1));
  console.log(JSON.stringify(buchi));
  await b.close();
})();
