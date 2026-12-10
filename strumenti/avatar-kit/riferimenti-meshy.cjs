/* THE BORG - KIT AVATAR: foto di riferimento dei due corpi, da usare con Meshy (Image to 3D) per generare capi gia' nella posa giusta.
   Uso: node strumenti/avatar-kit/riferimenti-meshy.cjs <cartella-uscita>
   Per ogni sistema: davanti, fianco, dietro, 3/4; vista ortogonale (niente prospettiva: le misure restano vere), sfondo bianco,
   2048 px; due versioni: "pelle" (com'e') e "manichino" (grigio uniforme, per disegnarci sopra il capo). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RADICE = path.resolve(__dirname, '../..');
const out = process.argv[2]; if (!out) { console.error('uso: node strumenti/avatar-kit/riferimenti-meshy.cjs <cartella>'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  p.on('pageerror', e => console.log('ERRORE pagina:', e.message));
  await p.route('http://borg/**', r => { const u = new URL(r.request().url()).pathname;
    if (u === '/') return r.fulfill({ contentType: 'text/html', body: '<canvas id=c></canvas><script src="/src/librerie/three.js"></script><script src="/src/librerie/gltf-loader.js"></script><script src="/src/borgo/avatar-kit.js"></script>' });
    r.fulfill({ body: fs.readFileSync(path.join(RADICE, u)) }); });
  await p.goto('http://borg/');
  const foto = await p.evaluate(async () => {
    const T = THREE, L = 2048, ren = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
    ren.setPixelRatio(1); ren.setSize(L, L); ren.outputEncoding = T.sRGBEncoding; const r = {};
    for (const s of B3.AvatarKit.SISTEMI) for (const tipo of ['pelle', 'manichino']) {
      const a = await B3.AvatarKit.crea(s);
      if (tipo === 'manichino') a.pelle.material = new T.MeshStandardMaterial({ color: 0x7c7c88, roughness: 0.75 });
      const sc = new T.Scene(); sc.background = new T.Color(0xffffff); sc.add(new T.HemisphereLight(0xffffff, 0x8888a0, 1.1));
      const d = new T.DirectionalLight(0xffffff, 1.0); d.position.set(1, 2, 3); sc.add(d); sc.add(a.root);
      const h = a.meta.altezza, m = 0.06, cam = new T.OrthographicCamera(-h / 2 - m, h / 2 + m, h + m, -m, 0.1, 20);
      for (const [nome, dir] of [['davanti', [0, 0, 1]], ['fianco', [1, 0, 0]], ['dietro', [0, 0, -1]], ['tre-quarti', [0.7, 0, 0.7]]]) {
        cam.position.set(dir[0] * 5, 0, dir[2] * 5); cam.lookAt(0, 0, 0); cam.position.y = 0; cam.updateMatrixWorld();
        ren.render(sc, cam); r[`${s}-${tipo}-${nome}`] = ren.domElement.toDataURL('image/png');
      }
    }
    return r;
  });
  for (const [k, v] of Object.entries(foto)) fs.writeFileSync(path.join(out, `riferimento-${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
  console.log(Object.keys(foto).length + ' foto in ' + out);
  await b.close();
})();
