/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: gli effetti (fiammate, scie, colpi sui
   muri, esplosioni, bossoli).
   Tutto sta in UNA sola maglia di rettangolini ("particelle") con una sola
   immagine: il telefono la disegna in un colpo solo, qualunque cosa succeda.
   - i primi posti sono i segni che restano (fori dei colpi, bruciature);
   - poi fumo, polvere, schegge e bossoli (coprono quello che c'e' dietro);
   - poi luci: fiammate, scintille, scie dei colpi (si sommano alla scena).
   I posti si riusano a giro: non si crea e non si butta niente durante la partita.
   B3.FronteEffetti.crea(scena) -> { scia, lampo, impatto, botto, scintille,
     bossolo, aggiorna(dt, camera), lampoArma(), conta(), libera() }
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI;
  const N_SEGNI = 72, N_FUMO = 176, N_LUCE = 200, N = N_SEGNI + N_FUMO + N_LUCE;
  /* caselle dell'immagine (4 x 4) */
  const C_ = { fumo: 0, fumo2: 1, stella: 2, lingua: 3, punto: 4, striscia: 5, fuoco: 6, anello: 7, foro: 8, foroMetallo: 9, bruciato: 10, scheggia: 11, bossolo: 12, alone: 13, foroLegno: 14, zolla: 15 };
  /* come reagisce ogni superficie: [colore della polvere, casella del foro, tinta del foro, scintille] */
  const SUP = {
    calce: [[0.80, 0.74, 0.62], C_.foro, [0.86, 0.82, 0.74], 0], mattone: [[0.62, 0.38, 0.28], C_.foro, [0.66, 0.44, 0.36], 0], cemento: [[0.70, 0.70, 0.67], C_.foro, [0.86, 0.86, 0.84], 1],
    legno: [[0.55, 0.42, 0.28], C_.foroLegno, [1, 1, 1], 0], metallo: [[0.45, 0.45, 0.47], C_.foroMetallo, [1, 1, 1], 5], pietra: [[0.60, 0.58, 0.54], C_.foro, [0.74, 0.73, 0.70], 2],
    sabbia: [[0.78, 0.68, 0.48], C_.foro, [0.80, 0.70, 0.50], 0], terra: [[0.50, 0.41, 0.30], C_.bruciato, [0.6, 0.5, 0.4], 0], erba: [[0.44, 0.40, 0.27], C_.bruciato, [0.5, 0.45, 0.3], 0], soldato: [[0.86, 0.85, 0.80], -1, [1, 1, 1], 0]
  };
  /* che superficie e' ogni tipo di struttura della mappa */
  const DI = { casa: 'calce', torre: 'mattone', muro: 'mattone', muretto: 'cemento', impalcatura: 'cemento', capanno: 'legno', cassa: 'legno', casse: 'legno', albero: 'legno', bancarella: 'metallo', carro: 'metallo', silo: 'metallo', botte: 'metallo', lampione: 'metallo', carrello: 'metallo', roccia: 'pietra', cristallo: 'pietra', frammento: 'pietra', sacchi: 'sabbia' };

  /* ---------- l'immagine: 16 caselle disegnate punto per punto ---------- */
  let tela = null, tex = null;
  function immagine() {
    if (tela) return tela;
    const S = 512, K = 128, [cv, cx] = B.tela(S, S), im = cx.createImageData(S, S), d = im.data;
    const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (h2(xi, yi) * (1 - u) + h2(xi + 1, yi) * u) * (1 - v) + (h2(xi, yi + 1) * (1 - u) + h2(xi + 1, yi + 1) * u) * v; };
    const fb = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vn(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const F = [
      (u, v, r) => { const n = fb(u * 2.2 + 3, v * 2.2 + 5), a = sm(1, 0.25, r + (n - 0.5) * 0.5) * (0.6 + 0.4 * n), l = 0.74 + 0.26 * sm(0.7, -0.7, v) - 0.14 * n; return [l, l, l, a]; },
      (u, v, r) => { const n = fb(u * 3 + 11, v * 3 + 2), a = sm(1, 0.1, r + (n - 0.45) * 0.9) * (0.45 + 0.55 * n), l = 0.7 + 0.3 * n; return [l, l, l, a * 0.9]; },
      (u, v, r, an) => { const raggi = Math.pow(Math.abs(Math.cos(an * 2.5 + 0.4)), 18) * (1 - r) + Math.pow(Math.abs(Math.cos(an * 3.5 + 1.3)), 40) * (1 - r) * 0.8, a = Math.min(1, Math.exp(-r * r * 9) * 1.3 + raggi * 1.2 * sm(1, 0.5, r)); return [1, 0.9 + 0.1 * Math.exp(-r * r * 20), 0.62 + 0.38 * Math.exp(-r * r * 26), a]; },
      (u, v) => { const k = (u + 1) / 2, w = 0.42 * Math.pow(Math.sin(Math.min(1, k * 1.25) * PI), 0.7) * (1 - k * 0.5) + 0.001, n = fb(u * 4 + 2, v * 6), a = sm(1, 0.15, Math.abs(v) / w + (n - 0.5) * 0.6) * sm(0, 0.12, k) * sm(1, 0.6, k); return [1, 0.82 + 0.18 * a, 0.45 + 0.5 * a * a, a]; },
      (u, v, r) => [1, 1, 1, Math.exp(-r * r * 7) * sm(1, 0.7, r)],
      (u, v) => { const k = (u + 1) / 2; return [1, 1, 1, Math.exp(-v * v * 26) * sm(0, 0.75, k) * sm(1, 0.93, k)]; },
      (u, v, r) => { const n = fb(u * 2.6 + 4, v * 2.6 + 8), a = sm(1, 0.3, r + (n - 0.5) * 0.7), c = Math.max(0, 1 - r * 1.2) + (n - 0.5) * 0.7; return [1, 0.45 + 0.55 * sm(0.1, 0.8, c), 0.12 + 0.75 * sm(0.45, 1, c), a]; },
      (u, v, r) => [1, 1, 1, Math.exp(-Math.pow((r - 0.78) * 8, 2)) * 0.9],
      (u, v, r, an) => { const n = vn(an * 2.2 + 3, 1.5), n2 = fb(u * 5, v * 5), rb = 0.2 + 0.07 * n, re = 0.4 + 0.2 * vn(an * 3.1, 7.7); let c = [0.88, 0.85, 0.78, sm(re + 0.06, re - 0.05, r) * (0.75 + 0.25 * n2)];
        const cr = Math.abs(Math.sin(an * 2.5 + 0.7 + r * 0.8)) < 0.035 / (r + 0.15) && r < 0.62 + 0.3 * vn(an * 4, 2); if (cr && c[3] < 0.6) c = [0.12, 0.1, 0.09, 0.7 * sm(0.95, 0.5, r)];
        const b = sm(rb + 0.04, rb - 0.03, r); return [c[0] * (1 - b) + 0.03 * b, c[1] * (1 - b) + 0.03 * b, c[2] * (1 - b) + 0.03 * b, Math.max(c[3], b)]; },
      (u, v, r, an) => { const rb = 0.19 + 0.04 * vn(an * 3, 4), o = sm(0.36, 0.3, r) * sm(rb, rb + 0.05, r), b = sm(rb + 0.03, rb - 0.02, r), al = sm(0.72, 0.3, r) * 0.5, l = 0.72 + 0.28 * Math.cos(an - 2.2); return [0.08 + (0.86 * l - 0.08) * o - 0.06 * b, 0.08 + (0.86 * l - 0.08) * o - 0.06 * b, 0.09 + (0.9 * l - 0.09) * o - 0.07 * b, Math.max(al, o, b)]; },
      (u, v, r, an) => { const n = fb(u * 3 + 9, v * 3 + 1), st = 0.75 + 0.25 * vn(an * 7, 3); return [0.05, 0.045, 0.04, sm(1, 0.15, r / st + (n - 0.5) * 0.5) * 0.88]; },
      (u, v, r, an) => { const re = 0.5 + 0.3 * vn(an * 1.9 + 5, 2.5), a = sm(re + 0.05, re - 0.05, r), l = 0.7 + 0.3 * sm(0.6, -0.6, u + v); return [l, l, l, a]; },
      (u, v) => { const a = Math.abs(u) < 0.3 && Math.abs(v) < 0.86 ? 1 : 0, l = 0.45 + 0.55 * Math.cos(u / 0.3 * 1.25), s = v > 0.62 ? 0.6 : 1; return [0.92 * l * s, 0.70 * l * s, 0.28 * l * s, a]; },
      (u, v, r) => [1, 1, 1, Math.exp(-r * r * 3.2) * sm(1, 0.6, r)],
      (u, v, r, an) => { const b = sm(0.2, 0.12, Math.hypot(u * 1.5, v * 0.8)), sch = Math.abs(u + 0.15 * Math.sin(v * 9)) < 0.16 * (1 - Math.abs(v)) * (0.6 + 0.8 * vn(v * 5, 2)) && Math.abs(v) < 0.82 ? 1 : 0, f = vn(u * 20, v * 2); return sch || b > 0 ? [0.80 * (1 - b) * (0.8 + 0.2 * f) + 0.04 * b, 0.64 * (1 - b) * (0.8 + 0.2 * f) + 0.03 * b, 0.42 * (1 - b) * (0.8 + 0.2 * f) + 0.02 * b, Math.max(b, sch * 0.92)] : [0, 0, 0, 0]; },
      (u, v, r, an) => { const n = fb(u * 4 + 5, v * 4 + 6), su = sm(1, -0.4, v), a = sm(0.5, 0.75, n + 0.5 * su - r * 0.55) * sm(1, 0.8, r); const l = 0.65 + 0.35 * n; return [l, l, l, a]; }
    ];
    for (let c = 0; c < 16; c++) {
      const f = F[c], ox = (c % 4) * K, oy = (c >> 2) * K;
      for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
        // un bordo vuoto di 2 punti per casella: le caselle vicine non sbavano una nell'altra
        const u = (i + 0.5) / K * 2 - 1, v = (j + 0.5) / K * 2 - 1, k = (oy + j) * S * 4 + (ox + i) * 4;
        if (i < 2 || j < 2 || i > K - 3 || j > K - 3) { d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = 0; continue; }
        const o = f(u * 1.04, v * 1.04, Math.hypot(u, v) * 1.04, Math.atan2(v, u));
        d[k] = Math.max(0, Math.min(255, o[0] * 255)); d[k + 1] = Math.max(0, Math.min(255, o[1] * 255)); d[k + 2] = Math.max(0, Math.min(255, o[2] * 255)); d[k + 3] = Math.max(0, Math.min(255, o[3] * 255));
      }
    }
    cx.putImageData(im, 0, 0); return (tela = cv);
  }
  function texture() { if (!tex) { tex = new T.CanvasTexture(immagine()); tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter; tex.name = 'fronte:effetti'; } return tex; }
  const uvDi = c => { const u0 = (c % 4) / 4, v1 = 1 - (c >> 2) / 4; return [u0, v1 - 0.25, u0 + 0.25, v1]; };

  /* ---------- il materiale: un solo passaggio per fumo (copre) e luci (sommano) ---------- */
  function materiale() {
    return new T.ShaderMaterial({
      name: 'fronte:effetti', transparent: true, depthWrite: false, fog: true, side: T.DoubleSide,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { map: { value: null } }]),
      vertexShader: 'attribute vec4 colore;attribute float somma;varying vec2 vUv;varying vec4 vC;varying float vS;varying float vD;void main(){vUv=uv;vC=colore;vS=somma;vec4 mv=modelViewMatrix*vec4(position,1.0);vD=-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 fogColor;uniform float fogNear;uniform float fogFar;varying vec2 vUv;varying vec4 vC;varying float vS;varying float vD;void main(){vec4 t=texture2D(map,vUv);float a=t.a*vC.a;if(a<0.004)discard;vec3 c=t.rgb*vC.rgb;float f=smoothstep(fogNear,fogFar,vD);c=mix(c,fogColor,f*(1.0-vS));a*=1.0-f*vS*0.85;gl_FragColor=vec4(c*a,a*(1.0-vS));}'
    });
  }

  function crea(scena) {
    const pos = new Float32Array(N * 12), uv = new Float32Array(N * 8), col = new Float32Array(N * 16), som = new Float32Array(N * 4), idx = new Uint16Array(N * 6);
    for (let i = 0; i < N; i++) { const a = i * 4; idx.set([a, a + 1, a + 2, a, a + 2, a + 3], i * 6); if (i >= N_SEGNI + N_FUMO) som.fill(1, a, a + 4); }
    const geo = new T.BufferGeometry(), aP = new T.BufferAttribute(pos, 3), aU = new T.BufferAttribute(uv, 2), aC = new T.BufferAttribute(col, 4);
    aP.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', aP); geo.setAttribute('uv', aU); geo.setAttribute('colore', aC); geo.setAttribute('somma', new T.BufferAttribute(som, 1)); geo.setIndex(new T.BufferAttribute(idx, 1));
    const mat = materiale(); mat.uniforms.map.value = texture();
    const mesh = new T.Mesh(geo, mat); mesh.name = 'fronte:effetti'; mesh.frustumCulled = false; mesh.renderOrder = 20; scena.add(mesh);
    const P = []; for (let i = 0; i < N; i++) P.push({ i, on: false, t: 0, vita: 1 });
    const giro = [0, 0, 0], BASE = [0, N_SEGNI, N_SEGNI + N_FUMO], QTA = [N_SEGNI, N_FUMO, N_LUCE];
    const occhio = new T.Vector3(0, 1.6, 0); let uvSporco = false;

    // prende un posto nel gruppo g (0 segni, 1 fumo, 2 luce): uno libero, se no il piu' vecchio del giro
    function posto(g, cas, x, y, z, vita) {
      let p = null; for (let k = 0; k < QTA[g]; k++) { const q = P[BASE[g] + (giro[g] + k) % QTA[g]]; if (!q.on) { p = q; giro[g] = (giro[g] + k + 1) % QTA[g]; break; } }
      if (!p) { p = P[BASE[g] + giro[g]]; giro[g] = (giro[g] + 1) % QTA[g]; }
      p.on = true; p.t = 0; p.vita = vita; p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0; p.grav = 0; p.freno = 0; p.s0 = 0.1; p.s1 = 0.1; p.rot = 0; p.vrot = 0; p.r = p.g = p.b = 1; p.r1 = -1; p.a = 1; p.entra = 0; p.esp = 1; p.tipo = 0; p.rimb = false; p.w = 0;
      const q = uvDi(cas), o = p.i * 8; uv[o] = q[0]; uv[o + 1] = q[1]; uv[o + 2] = q[2]; uv[o + 3] = q[1]; uv[o + 4] = q[2]; uv[o + 5] = q[3]; uv[o + 6] = q[0]; uv[o + 7] = q[3]; uvSporco = true;
      return p;
    }
    const rn = (a, b) => a + Math.random() * (b - a);
    const lontano = (x, z, d) => Math.hypot(x - occhio.x, z - occhio.z) > d;

    /* la scia di un colpo: un tratto luminoso che corre dalla bocca dell'arma al punto colpito */
    // col = [r, g, b]: il colore dei colpi a energia (Zona Nova): piu' lenti, piu' larghi, ben visibili
    function scia(x0, y0, z0, x1, y1, z1, forte, col) {
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz); if (L < 1.2) return;
      const vel = col ? 150 : 240, p = posto(2, C_.striscia, x0, y0, z0, L / vel + 0.02);
      p.tipo = 3; p.dx = dx / L; p.dy = dy / L; p.dz = dz / L; p.L = L; p.vel = vel; p.lung = Math.min(forte ? 12 : 8, L * 0.6); p.w = forte ? 0.045 : 0.03; p.r = 1; p.g = 0.88; p.b = 0.6; p.a = forte ? 1 : 0.85;
      if (col) { p.r = col[0]; p.g = col[1]; p.b = col[2]; p.w *= 1.6; p.a = 1; }
    }
    /* la fiammata dell'arma di un altro soldato (la mia sta attaccata all'arma: lampoArma) */
    function lampo(x, y, z, dx, dy, dz, col) {
      let p = posto(2, C_.stella, x, y, z, 0.055); p.s0 = 0.34; p.s1 = 0.22; p.rot = rn(0, PI); p.g = 0.92; p.b = 0.72; if (col) { p.r = col[0]; p.g = col[1]; p.b = col[2]; }
      p = posto(2, C_.alone, x, y, z, 0.07); p.s0 = 0.7; p.s1 = 0.5; p.g = 0.72; p.b = 0.36; p.a = 0.55; if (col) { p.r = col[0]; p.g = col[1]; p.b = col[2]; }
      if (dx !== undefined && !lontano(x, z, 40)) { p = posto(2, C_.lingua, x + dx * 0.2, y + dy * 0.2, z + dz * 0.2, 0.055); p.tipo = 1; p.dx = dx; p.dy = dy; p.dz = dz; p.s0 = p.s1 = 0.26; p.w = 0.09; }
    }
    /* un colpo che arriva su una superficie: polvere, schegge, scintille e il foro che resta */
    function impatto(x, y, z, nx, ny, nz, sup) {
      const S_ = SUP[sup] || SUP.calce, c = S_[0], vicino = !lontano(x, z, 38), suolo = sup === 'terra' || sup === 'erba';
      if (sup !== 'metallo') {
        for (let i = 0; i < (vicino ? 2 : 1); i++) {
          const p = posto(1, i ? C_.fumo2 : C_.fumo, x + nx * 0.06, y + ny * 0.06, z + nz * 0.06, rn(0.45, 0.75)), v = suolo ? rn(0.9, 1.6) : rn(0.5, 1.1);
          p.vx = nx * v + rn(-0.25, 0.25); p.vy = ny * v + rn(0, 0.35); p.vz = nz * v + rn(-0.25, 0.25); p.freno = 2.4; p.s0 = sup === 'soldato' ? 0.07 : 0.1; p.s1 = sup === 'soldato' ? 0.28 : rn(0.4, 0.62); p.rot = rn(0, 6); p.vrot = rn(-1, 1); p.r = c[0]; p.g = c[1]; p.b = c[2]; p.a = sup === 'soldato' ? 0.5 : 0.72; p.esp = 1.3;
        }
        if (suolo && vicino) { const p = posto(1, C_.zolla, x, y + 0.18, z, 0.32); p.vy = 1.5; p.s0 = 0.16; p.s1 = 0.42; p.r = c[0] * 0.8; p.g = c[1] * 0.8; p.b = c[2] * 0.8; p.a = 0.95; p.rot = rn(-0.3, 0.3); }
      }
      if (vicino && sup !== 'soldato') for (let i = 0; i < 3; i++) {
        const p = posto(1, C_.scheggia, x, y, z, rn(0.35, 0.6)), v = rn(1.5, 3.2); p.vx = nx * v + rn(-1.2, 1.2); p.vy = ny * v + rn(0.2, 1.8); p.vz = nz * v + rn(-1.2, 1.2); p.grav = 9; p.s0 = p.s1 = rn(0.012, 0.028); p.rot = rn(0, 6); p.vrot = rn(-14, 14); p.r = c[0] * 0.8; p.g = c[1] * 0.8; p.b = c[2] * 0.8; p.esp = 0.3; p.rimb = true;
      }
      for (let i = 0; i < (vicino ? S_[3] : Math.min(1, S_[3])); i++) {
        const p = posto(2, C_.striscia, x, y, z, rn(0.12, 0.3)), v = rn(3, 8); p.tipo = 2; p.vx = nx * v + rn(-3, 3); p.vy = ny * v + rn(-1.5, 3.5); p.vz = nz * v + rn(-3, 3); p.grav = 9; p.w = 0.01; p.lung = 0.035; p.g = 0.8; p.b = 0.4; p.esp = 0.6;
      }
      if (S_[3]) { const p = posto(2, C_.alone, x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, 0.06); p.s0 = 0.16; p.s1 = 0.05; p.g = 0.85; p.b = 0.5; }
      if (S_[1] >= 0 && !lontano(x, z, 70)) {
        const p = posto(0, S_[1], x + nx * 0.012, y + ny * 0.012, z + nz * 0.012, suolo ? 12 : 22), t = S_[2];
        p.tipo = 4; p.nx = nx; p.ny = ny; p.nz = nz; p.rot = rn(0, 6); p.s0 = p.s1 = suolo ? rn(0.09, 0.13) : sup === 'metallo' ? rn(0.035, 0.048) : sup === 'legno' ? rn(0.045, 0.06) : rn(0.05, 0.075); p.r = t[0]; p.g = t[1]; p.b = t[2]; p.a = suolo ? 0.55 : 1;
      }
    }
    /* esplosione: lampo, palla di fuoco, fumo che sale, anello di polvere, schegge e la bruciatura a terra */
    function botto(x, y, z, r) {
      const k = Math.max(0.5, r / 3.3), vicino = !lontano(x, z, 60); let p;
      p = posto(2, C_.alone, x, y, z, 0.16); p.s0 = 3.2 * k; p.s1 = 4.6 * k; p.g = 0.86; p.b = 0.6; p.a = 0.9; p.esp = 2;
      for (let i = 0; i < (vicino ? 6 : 3); i++) {
        p = posto(2, C_.fuoco, x + rn(-0.5, 0.5) * k, y + rn(-0.1, 0.6) * k, z + rn(-0.5, 0.5) * k, rn(0.3, 0.5)); p.vx = rn(-1.4, 1.4) * k; p.vy = rn(0.6, 2.6) * k; p.vz = rn(-1.4, 1.4) * k; p.freno = 2;
        p.s0 = rn(0.5, 0.8) * k; p.s1 = rn(1.3, 1.9) * k; p.rot = rn(0, 6); p.vrot = rn(-1.5, 1.5); p.r = 1; p.g = 0.95; p.b = 0.8; p.r1 = 0.9; p.g1 = 0.3; p.b1 = 0.08; p.a = 0.95; p.esp = 1.6;
      }
      for (let i = 0; i < (vicino ? 7 : 3); i++) {
        p = posto(1, i % 2 ? C_.fumo2 : C_.fumo, x + rn(-0.6, 0.6) * k, y + rn(0, 0.8) * k, z + rn(-0.6, 0.6) * k, rn(1.4, 2.4)); p.vx = rn(-0.9, 0.9) * k; p.vy = rn(0.9, 2.2) * k; p.vz = rn(-0.9, 0.9) * k; p.freno = 0.9;
        p.s0 = rn(0.5, 0.8) * k; p.s1 = rn(1.8, 2.7) * k; p.rot = rn(0, 6); p.vrot = rn(-0.5, 0.5); const g = rn(0.12, 0.26); p.r = g * 1.1; p.g = g; p.b = g * 0.92; p.a = 0.8; p.entra = 0.12; p.esp = 1.2;
      }
      for (let i = 0; i < (vicino ? 5 : 0); i++) {
        const a = i / 5 * PI * 2 + rn(0, 1); p = posto(1, C_.fumo, x + Math.cos(a) * 0.6 * k, 0.25, z + Math.sin(a) * 0.6 * k, rn(0.7, 1.1)); p.vx = Math.cos(a) * 3.6 * k; p.vz = Math.sin(a) * 3.6 * k; p.vy = 0.3; p.freno = 2.8;
        p.s0 = 0.35 * k; p.s1 = 1.3 * k; p.rot = rn(0, 6); p.r = 0.58; p.g = 0.5; p.b = 0.4; p.a = 0.6; p.esp = 1.4;
      }
      p = posto(2, C_.anello, x, 0.06, z, 0.3); p.tipo = 4; p.nx = 0; p.ny = 1; p.nz = 0; p.s0 = 0.5 * k; p.s1 = 4.2 * k; p.g = 0.9; p.b = 0.75; p.a = 0.5; p.esp = 1.5;
      for (let i = 0; i < (vicino ? 12 : 4); i++) {
        p = posto(2, C_.striscia, x, y, z, rn(0.3, 0.75)); const a = rn(0, PI * 2), v = rn(4, 11) * Math.sqrt(k); p.tipo = 2; p.vx = Math.cos(a) * v; p.vy = rn(2, 9); p.vz = Math.sin(a) * v; p.grav = 12; p.w = 0.016; p.lung = 0.03; p.g = 0.75; p.b = 0.35; p.esp = 0.7;
      }
      for (let i = 0; i < (vicino ? 6 : 0); i++) {
        p = posto(1, C_.scheggia, x, y + 0.2, z, rn(0.6, 1.1)); const a = rn(0, PI * 2), v = rn(2, 6); p.vx = Math.cos(a) * v; p.vy = rn(3, 7); p.vz = Math.sin(a) * v; p.grav = 12; p.s0 = p.s1 = rn(0.025, 0.06); p.rot = rn(0, 6); p.vrot = rn(-12, 12); p.r = 0.2; p.g = 0.18; p.b = 0.15; p.esp = 0.3; p.rimb = true;
      }
      if (y < 2.5) { p = posto(0, C_.bruciato, x, 0.025, z, 28); p.tipo = 4; p.nx = 0; p.ny = 1; p.nz = 0; p.rot = rn(0, 6); p.s0 = p.s1 = 1.5 * k; p.a = 0.9; }
    }
    /* scintille che salgono (un soldato eliminato si spegne cosi': niente sangue) */
    const tinta = new T.Color();
    function scintille(x, y, z, n, colore) {
      tinta.set(colore || '#fff1b0');
      for (let i = 0; i < n; i++) { const p = posto(2, C_.punto, x + rn(-0.3, 0.3), y + rn(0.1, 1.5), z + rn(-0.3, 0.3), rn(0.7, 1.3)); p.vx = rn(-0.9, 0.9); p.vy = rn(1.2, 3.2); p.vz = rn(-0.9, 0.9); p.grav = 1.2; p.s0 = rn(0.05, 0.09); p.s1 = 0.02; p.r = 0.4 + tinta.r * 0.6; p.g = 0.4 + tinta.g * 0.6; p.b = 0.4 + tinta.b * 0.6; p.esp = 0.8; }
    }
    /* il bossolo che salta fuori dall'arma e rimbalza a terra */
    function bossolo(x, y, z, vx, vy, vz) {
      const p = posto(1, C_.bossolo, x, y, z, 1.1); p.vx = vx; p.vy = vy; p.vz = vz; p.grav = 11; p.s0 = p.s1 = 0.014; p.rot = rn(0, 6); p.vrot = rn(-22, 22); p.esp = 0.15; p.rimb = true;
    }

    const R_ = new T.Vector3(), U_ = new T.Vector3(), A_ = new T.Vector3(), B_ = new T.Vector3(), D_ = new T.Vector3();
    function quad(i, cx, cy, cz, ax, ay, az, bx, by, bz) {   // centro, mezzo lato a, mezzo lato b
      const o = i * 12;
      pos[o] = cx - ax - bx; pos[o + 1] = cy - ay - by; pos[o + 2] = cz - az - bz; pos[o + 3] = cx + ax - bx; pos[o + 4] = cy + ay - by; pos[o + 5] = cz + az - bz;
      pos[o + 6] = cx + ax + bx; pos[o + 7] = cy + ay + by; pos[o + 8] = cz + az + bz; pos[o + 9] = cx - ax + bx; pos[o + 10] = cy - ay + by; pos[o + 11] = cz - az + bz;
    }
    function colora(i, r, g, b, a) { const o = i * 16; for (let k = 0; k < 16; k += 4) { col[o + k] = r; col[o + k + 1] = g; col[o + k + 2] = b; col[o + k + 3] = a; } }
    function aggiorna(dt, cam) {
      if (cam) { cam.updateMatrixWorld(); occhio.setFromMatrixPosition(cam.matrixWorld); R_.setFromMatrixColumn(cam.matrixWorld, 0); U_.setFromMatrixColumn(cam.matrixWorld, 1); }
      let vivi = 0;
      for (let i = 0; i < N; i++) {
        const p = P[i]; if (!p.on) continue;
        p.t += dt; if (p.t >= p.vita) { p.on = false; pos.fill(0, i * 12, i * 12 + 12); continue; }
        vivi++;
        const k = p.t / p.vita;
        if (p.tipo !== 4 && p.tipo !== 3) {
          if (p.freno) { const f = Math.max(0, 1 - p.freno * dt); p.vx *= f; p.vy *= f; p.vz *= f; }
          p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vrot * dt;
          if (p.rimb && p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.5; p.vz *= 0.5; p.vrot *= 0.4; if (p.vy < 0.4) { p.vy = 0; p.grav = 0; p.vx = p.vz = 0; p.vrot = 0; } }
        }
        const s = p.s0 + (p.s1 - p.s0) * (1 - Math.pow(1 - k, 2));
        let a = p.a * Math.pow(1 - k, p.esp); if (p.entra && p.t < p.entra) a *= p.t / p.entra;
        let r = p.r, g = p.g, b = p.b; if (p.r1 >= 0) { r += (p.r1 - r) * k; g += (p.g1 - g) * k; b += (p.b1 - b) * k; }
        if (p.tipo === 0) { const c = Math.cos(p.rot) * s, sn = Math.sin(p.rot) * s; quad(i, p.x, p.y, p.z, R_.x * c + U_.x * sn, R_.y * c + U_.y * sn, R_.z * c + U_.z * sn, U_.x * c - R_.x * sn, U_.y * c - R_.y * sn, U_.z * c - R_.z * sn); }
        else if (p.tipo === 4) {   // steso su una superficie
          a = p.a * Math.min(1, (p.vita - p.t) / Math.min(3, p.vita));
          A_.set(p.nx, p.ny, p.nz); B_.set(Math.abs(p.ny) > 0.9 ? 1 : 0, Math.abs(p.ny) > 0.9 ? 0 : 1, 0).cross(A_).normalize(); D_.crossVectors(A_, B_);
          const c = Math.cos(p.rot) * s, sn = Math.sin(p.rot) * s; quad(i, p.x, p.y, p.z, B_.x * c + D_.x * sn, B_.y * c + D_.y * sn, B_.z * c + D_.z * sn, D_.x * c - B_.x * sn, D_.y * c - B_.y * sn, D_.z * c - B_.z * sn);
        } else {   // allungato lungo una direzione, girato verso chi guarda
          let hx, hy, hz, lu;
          if (p.tipo === 3) { const testa = Math.min(p.L, p.t * p.vel), coda = Math.max(0, testa - p.lung); lu = (testa - coda) / 2; hx = p.x + p.dx * (testa + coda) / 2; hy = p.y + p.dy * (testa + coda) / 2; hz = p.z + p.dz * (testa + coda) / 2; A_.set(p.dx, p.dy, p.dz); a = p.a * Math.min(1, lu * 2); }
          else if (p.tipo === 2) { const v = Math.hypot(p.vx, p.vy, p.vz) || 1; A_.set(p.vx / v, p.vy / v, p.vz / v); lu = Math.max(p.w, v * p.lung * 0.5); hx = p.x; hy = p.y; hz = p.z; }
          else { A_.set(p.dx, p.dy, p.dz); lu = s; hx = p.x; hy = p.y; hz = p.z; }
          B_.set(occhio.x - hx, occhio.y - hy, occhio.z - hz); D_.crossVectors(A_, B_); const dl = D_.length() || 1; D_.multiplyScalar(p.w / dl);
          quad(i, hx, hy, hz, A_.x * lu, A_.y * lu, A_.z * lu, D_.x, D_.y, D_.z);
        }
        colora(i, r, g, b, a);
      }
      aP.needsUpdate = true; aC.needsUpdate = true; if (uvSporco) { aU.needsUpdate = true; uvSporco = false; }
      return vivi;
    }

    /* la fiammata della mia arma: tre strati (stella di fronte, due lingue incrociate lungo la canna, alone) in una maglia sola */
    function lampoArma() {
      const g = new T.BufferGeometry(), p = [], u = [], q = (c, a, b, cc, dd) => { const r = uvDi(c); p.push(...a, ...b, ...cc, ...a, ...cc, ...dd); u.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[1], r[2], r[3], r[0], r[3]); };
      q(C_.stella, [-0.085, -0.085, 0], [0.085, -0.085, 0], [0.085, 0.085, 0], [-0.085, 0.085, 0]);
      q(C_.alone, [-0.16, -0.16, 0.01], [0.16, -0.16, 0.01], [0.16, 0.16, 0.01], [-0.16, 0.16, 0.01]);
      q(C_.lingua, [0, -0.045, 0.02], [0, -0.045, -0.24], [0, 0.045, -0.24], [0, 0.045, 0.02]);
      q(C_.lingua, [-0.045, 0, 0.02], [-0.045, 0, -0.24], [0.045, 0, -0.24], [0.045, 0, 0.02]);
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: texture(), color: 0xffe2b0, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); m.name = 'fronte:fiammata'; m.visible = false; m.renderOrder = 21; return m;
    }
    function libera() { scena.remove(mesh); geo.dispose(); mat.dispose(); if (tex) { tex.dispose(); tex = null; } }
    return { mesh, scia, lampo, impatto, botto, scintille, bossolo, aggiorna, lampoArma, libera, conta: () => P.reduce((n, p) => n + (p.on ? 1 : 0), 0), posti: N };
  }
  /* di che superficie e' fatto il punto colpito, e da che parte guarda (serve per polvere e fori) */
  function superficie(lista, mp, x, y, z, dx, dy, dz) {
    if (y < 0.07) return { nx: 0, ny: 1, nz: 0, sup: mp && mp.id === 'ultima' ? 'erba' : 'terra' };
    let best = null, bd = 0.25;
    for (let i = 0; i < lista.length; i++) {
      const s = lista[i]; if (x < s.x0 - 0.2 || x > s.x1 + 0.2 || z < s.z0 - 0.2 || z > s.z1 + 0.2 || y > s.h + 0.2) continue;
      let nx = 0, ny = 0, nz = 0, d;
      if (Math.abs(y - s.h) < 0.06 && dy < 0) { ny = 1; d = Math.abs(y - s.h); }
      else if (s.t === 'b') { const c = [[Math.abs(x - s.x0), -1, 0], [Math.abs(x - s.x1), 1, 0], [Math.abs(z - s.z0), 0, -1], [Math.abs(z - s.z1), 0, 1]]; let m = c[0]; for (let k = 1; k < 4; k++) if (c[k][0] < m[0]) m = c[k]; d = m[0]; nx = m[1]; nz = m[2]; }
      else { const rx = x - s.x, rz = z - s.z, r = Math.hypot(rx, rz) || 1; d = Math.abs(r - s.r); nx = rx / r; nz = rz / r; }
      if (d < bd) { bd = d; best = { nx, ny, nz, sup: DI[s.tipo] || 'cemento' }; }
    }
    return best || { nx: -dx, ny: -dy, nz: -dz, sup: 'cemento' };
  }
  B.FronteEffetti = { crea, superficie, SUP, DI, CASELLE: C_, immagine, liberaTexture() { if (tex) { tex.dispose(); tex = null; } } };
})();
