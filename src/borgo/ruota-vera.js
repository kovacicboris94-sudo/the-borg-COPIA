/* =====================================================================
   THE BORG - RUOTA PANORAMICA VERA (dicembre 2026, B3.RuotaVera)
   Boris: "voglio ... la ruota panoramica, grafica da top tier, tutto iper realistico".
   La ruota rifatta come quelle vere delle citta' (acciaio bianco, cavi, cabine di vetro, LED):
   - due anelli a traliccio (tubo esterno, tubo interno e la reticolare a zig-zag fra i due), uniti da
     traversi dove sono appese le cabine; 32 cavi tesi per lato dal mozzo agli anelli, come le ruote moderne;
   - mozzo d'acciaio con le flange, i bulloni e l'anello di luce; asse e cuscinetti sui due cavalletti
     a "A" di tubo d'acciaio verniciato, con i controventi, le piastre e i bulloni sul plinto di cemento;
   - 8 cabine moderne: scafo bianco, vetri tutt'intorno (riflettono il cielo), montanti cromati,
     tetto bombato con l'anello LED del suo colore, panca dentro (si sale sempre seduti sulla panca dietro);
   - LUCI: anelli e cavi pieni di LED che di sera fanno giochi di colore (viola, blu, rosa, onde che
     partono dal mozzo, scintille che corrono sul bordo), con un alone finto attorno (niente luci vere:
     costa pochissimo); di giorno sono tubetti spenti;
   - pedana d'imbarco d'acciaio con i parapetti di vetro, tornello, biglietteria moderna col vetro e la
     stanza dentro (B.Vero), totem luminoso col nome.
   Tutti i pezzi ripetuti sono InstancedMesh (una chiamata di disegno per tipo), le cabine condividono
   la geometria. Gli ingombri, la pedana, il posto a sedere e la porta restano quelli di attivita-piazza.js.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, CFG = B.CFG;
  const PI = Math.PI;
  if (!B.Vero) return;
  const V = B.Vero, MAT = V.MAT;

  /* ---------- tubi orientati (anche in serie con InstancedMesh) ---------- */
  const Y = new T.Vector3(0, 1, 0), _d = new T.Vector3(), _m = new T.Vector3(), _q = new T.Quaternion(), _s = new T.Vector3(), _M = new T.Matrix4();
  function matTubo(a, b, r) {
    _d.subVectors(b, a); const l = _d.length(); _d.normalize();
    _q.setFromUnitVectors(Y, _d); _m.addVectors(a, b).multiplyScalar(0.5); _s.set(r, l, r);
    return _M.compose(_m, _q, _s);
  }
  function tubo(g, mat, a, b, r, seg, o) {
    const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, seg || 12, 1), mat); matTubo(a, b, r).decompose(m.position, m.quaternion, m.scale);
    m.castShadow = !(o && o.cast === false); m.receiveShadow = true; g.add(m); return m;
  }
  // serie di tubi in UNA InstancedMesh: lista di [a, b, r]
  function tubi(g, mat, lista, seg, cast) {
    const im = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, seg || 8, 1), mat, lista.length);
    lista.forEach((t, i) => im.setMatrixAt(i, matTubo(t[0], t[1], t[2])));
    im.instanceMatrix.needsUpdate = true; im.castShadow = cast !== false; im.receiveShadow = true; im.computeBoundingSphere && im.computeBoundingSphere(); g.add(im); return im;
  }
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  function box(g, mat, w, h, d, x, y, z, o) {
    const geo = new T.BoxGeometry(w, h, d); if (mat.map) { const t = (o && o.metri) || [2, 2]; V.uvMetri(geo, t[0], t[1]); }
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !(o && o.cast === false); m.receiveShadow = true;
    if (o && o.ry) m.rotation.y = o.ry; g.add(m); return m;
  }

  /* =====================================================================
     LED CON I GIOCHI DI LUCE (shader): colore secondo l'angolo e la distanza dal mozzo
     ===================================================================== */
  const UL = { uT: { value: 0 }, uSera: { value: 1 }, uProg: { value: 0 }, uMix: { value: 0 }, uAlone: { value: 0 } };
  const LED_V = [
    'varying vec3 vL; varying vec3 vN; varying vec3 vW;',
    'void main(){',
    '  vec4 p = vec4(position, 1.0);',
    '  #ifdef USE_INSTANCING',
    '  p = instanceMatrix * p; vec3 n = mat3(instanceMatrix) * normal;',
    '  #else',
    '  vec3 n = normal;',
    '  #endif',
    '  vL = p.xyz; vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);',
    '  gl_Position = projectionMatrix * viewMatrix * w;',
    '}'
  ].join('\n');
  const LED_F = [
    'uniform float uT, uSera, uProg, uMix, uAlone; varying vec3 vL; varying vec3 vN; varying vec3 vW;',
    'vec3 viola = vec3(0.62, 0.32, 1.0), blu = vec3(0.25, 0.62, 1.0), rosa = vec3(1.0, 0.36, 0.78), bianco = vec3(1.0, 0.95, 1.0);',
    'vec3 programma(float k, float a, float r){',
    '  if (k < 0.5) { float o = 0.5 + 0.5 * sin(a * 3.0 - uT * 1.4); vec3 c = mix(viola, blu, o); c = mix(c, bianco, pow(0.5 + 0.5 * sin(a * 16.0 - uT * 7.0), 18.0)); return c; }',
    '  if (k < 1.5) { float o = 0.5 + 0.5 * sin(r * 1.6 - uT * 4.0); vec3 c = mix(rosa, viola, o); return c * (0.45 + 0.75 * pow(o, 2.0)); }',
    '  float s = floor(mod(a / 6.2832 * 8.0 + uT * 0.8, 3.0)); return s < 1.0 ? viola : s < 2.0 ? blu : rosa;',
    '}',
    'void main(){',
    '  float a = atan(vL.y, vL.x), r = length(vL.xy);',
    '  vec3 c = mix(programma(uProg, a, r), programma(mod(uProg + 1.0, 3.0), a, r), uMix);',
    '  vec3 V = normalize(cameraPosition - vW); float nv = abs(dot(normalize(vN), V));',
    '  if (uAlone > 0.5) { gl_FragColor = vec4(c * pow(nv, 2.5) * 0.55 * uSera, 1.0); return; }',
    '  vec3 spento = vec3(0.62, 0.62, 0.66) * (0.55 + 0.45 * nv);',
    '  gl_FragColor = vec4(mix(spento, c * 1.6, uSera), 1.0);',
    '}'
  ].join('\n');
  function matLed(alone) {
    const u = Object.assign({}, UL, { uAlone: { value: alone ? 1 : 0 } });
    const m = new T.ShaderMaterial({ uniforms: u, vertexShader: LED_V, fragmentShader: LED_F });
    if (alone) { m.transparent = true; m.blending = T.AdditiveBlending; m.depthWrite = false; }
    return m;
  }

  /* ---------- totem e insegna della biglietteria (testo che si illumina) ---------- */
  function texScritta(testo, w, h, verticale) {
    const [cv, x] = B.tela(w, h);
    x.fillStyle = '#121019'; x.fillRect(0, 0, w, h);
    x.save(); if (verticale) { x.translate(w / 2, h / 2); x.rotate(-PI / 2); x.translate(-h / 2, -w / 2); }
    const W2 = verticale ? h : w, H2 = verticale ? w : h;
    x.font = '600 ' + Math.round(H2 * 0.42) + 'px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = 'rgba(170,120,255,1)'; x.shadowBlur = H2 * 0.18; x.fillStyle = '#f3ecff'; x.fillText(testo, W2 / 2, H2 / 2, W2 * 0.9);
    x.shadowBlur = 0; x.fillText(testo, W2 / 2, H2 / 2, W2 * 0.9);
    x.restore();
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function matScritta(testo, w, h, vert) {
    const t = texScritta(testo, w, h, vert);
    const m = new T.MeshStandardMaterial({ color: 0x222222, map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1, roughness: 0.3, metalness: 0.2, envMap: V.ENV });
    B.finestreMat.push(m); V.fisici.push(m); return m;
  }

  /* =====================================================================
     CABINA (geometria condivisa fra le 8 cabine)
     ===================================================================== */
  let PEZZI_CABINA = null;
  function pezziCabina(appeso) {
    if (PEZZI_CABINA) return PEZZI_CABINA;
    const dy = -appeso, W = 2.0, D = 1.7, h0 = dy, hScafo = 0.78, hVetro = 1.3, hTot = hScafo + hVetro;
    const parti = { scafo: [], cromo: [], vetro: [], panca: [], pavimento: [], led: [], luce: [] };
    const bx = (lista, w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); lista.push(g); };
    const cl = (lista, r0, r1, h, x, y, z, seg, rx, rz) => { const g = new T.CylinderGeometry(r0, r1, h, seg || 12); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); lista.push(g); };
    // scafo: pavimento e fasce basse bianche, bordo arrotondato (cilindri agli angoli)
    bx(parti.scafo, W, 0.1, D, 0, h0 + 0.05, 0);
    bx(parti.scafo, W - 0.12, hScafo - 0.1, 0.06, 0, h0 + 0.1 + (hScafo - 0.1) / 2, D / 2 - 0.03);
    bx(parti.scafo, W - 0.12, hScafo - 0.1, 0.06, 0, h0 + 0.1 + (hScafo - 0.1) / 2, -D / 2 + 0.03);
    bx(parti.scafo, 0.06, hScafo - 0.1, D - 0.12, W / 2 - 0.03, h0 + 0.1 + (hScafo - 0.1) / 2, 0);
    bx(parti.scafo, 0.06, hScafo - 0.1, D - 0.12, -W / 2 + 0.03, h0 + 0.1 + (hScafo - 0.1) / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => cl(parti.scafo, 0.07, 0.07, hScafo, p[0] * (W / 2 - 0.06), h0 + hScafo / 2, p[1] * (D / 2 - 0.06), 10));
    // fondo bombato sotto la cabina
    { const g = new T.SphereGeometry(1, 20, 8, 0, PI * 2, PI / 2, PI / 2); g.scale(W / 2 * 0.98, 0.28, D / 2 * 0.98); g.translate(0, h0 + 0.02, 0); parti.scafo.push(g); }
    // pavimento antiscivolo dentro
    bx(parti.pavimento, W - 0.14, 0.02, D - 0.14, 0, h0 + 0.11, 0);
    // tetto bombato e cappello del perno
    { const g = new T.SphereGeometry(1, 24, 8, 0, PI * 2, 0, PI / 2); g.scale(W / 2 + 0.04, 0.42, D / 2 + 0.04); g.translate(0, h0 + hTot, 0); parti.scafo.push(g); }
    bx(parti.cromo, W + 0.08, 0.06, D + 0.08, 0, h0 + hTot, 0);
    // plafoniera dentro (si accende la sera)
    bx(parti.luce, W - 0.5, 0.02, D - 0.5, 0, h0 + hTot - 0.02, 0);
    // anello LED sotto il bordo del tetto
    bx(parti.led, W + 0.1, 0.035, D + 0.1, 0, h0 + hTot - 0.05, 0);
    // montanti cromati agli angoli e a meta' dei lati lunghi
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => cl(parti.cromo, 0.04, 0.04, hVetro, p[0] * (W / 2 - 0.06), h0 + hScafo + hVetro / 2, p[1] * (D / 2 - 0.06), 8));
    [-1, 1].forEach(s => cl(parti.cromo, 0.03, 0.03, hVetro, 0, h0 + hScafo + hVetro / 2, s * (D / 2 - 0.04), 8));
    bx(parti.cromo, W, 0.04, 0.05, 0, h0 + hScafo, D / 2 - 0.04); bx(parti.cromo, W, 0.04, 0.05, 0, h0 + hScafo, -D / 2 + 0.04);
    bx(parti.cromo, 0.05, 0.04, D, W / 2 - 0.04, h0 + hScafo, 0); bx(parti.cromo, 0.05, 0.04, D, -W / 2 + 0.04, h0 + hScafo, 0);
    // corrimano dentro
    bx(parti.cromo, W - 0.3, 0.03, 0.03, 0, h0 + hScafo + 0.12, D / 2 - 0.14);
    // braccio di sospensione: dal perno al tetto (forcella) + il perno
    cl(parti.cromo, 0.07, 0.07, 0.36, 0, -0.2, 0, 10);
    cl(parti.cromo, 0.1, 0.1, 0.22, 0, 0, 0, 12, PI / 2);
    [-1, 1].forEach(s => { const a = v3(0, -0.1, 0), b = v3(s * 0.78, h0 + hTot + 0.27, 0); const g = new T.CylinderGeometry(0.045, 0.045, 1, 8); g.applyMatrix4(matTubo(a, b, 1).clone()); parti.cromo.push(g); });
    // vetri (4 lati, un po' rientrati)
    const pv = (w, h, x, y, z, ry) => { const g = new T.PlaneGeometry(w, h); if (ry) g.rotateY(ry); g.translate(x, y, z); parti.vetro.push(g); };
    const yv = h0 + hScafo + hVetro / 2;
    pv(W - 0.14, hVetro - 0.04, 0, yv, D / 2 - 0.05, 0); pv(W - 0.14, hVetro - 0.04, 0, yv, -D / 2 + 0.05, PI);
    pv(D - 0.14, hVetro - 0.04, W / 2 - 0.05, yv, 0, PI / 2); pv(D - 0.14, hVetro - 0.04, -W / 2 + 0.05, yv, 0, -PI / 2);
    // panche imbottite (dietro: il giocatore si siede qui) e davanti, piu' basse dello schienale
    bx(parti.panca, 1.6, 0.1, 0.46, 0, h0 + 0.37, -0.52); bx(parti.panca, 1.6, 0.48, 0.1, 0, h0 + 0.62, -0.74);
    bx(parti.panca, 1.6, 0.1, 0.4, 0, h0 + 0.37, 0.6);
    bx(parti.scafo, 1.6, 0.26, 0.44, 0, h0 + 0.23, -0.52); bx(parti.scafo, 1.6, 0.26, 0.38, 0, h0 + 0.23, 0.6);
    PEZZI_CABINA = {};
    Object.keys(parti).forEach(k => { PEZZI_CABINA[k] = unisciGeo(parti[k]); });
    return PEZZI_CABINA;
  }
  function unisciGeo(geos) {
    let nv = 0; geos.forEach(q => { nv += q.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = []; let o = 0;
    geos.forEach(q => {
      pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); if (q.attributes.uv) uv.set(q.attributes.uv.array, o * 2);
      if (q.index) for (let i = 0; i < q.index.count; i++) idx.push(q.index.array[i] + o); else for (let i = 0; i < q.attributes.position.count; i++) idx.push(i + o);
      o += q.attributes.position.count;
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(nv > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1)); g.computeBoundingSphere(); return g;
  }
  const COLORI_CABINE = ['#a070ff', '#4fb4ff', '#ff5cc8', '#5ff0d8', '#ffb347', '#7c6bff', '#ff6f7d', '#8dff7a'];
  const vetroCabina = () => V.fis('vetroCabina', { colore: '#b8d4e6', rough: 0.04, metal: 0.2, env: 1.8, trasp: 0.22, lati: true });
  const pancaMat = () => V.fis('pancaPelle', { colore: '#3a3346', rough: 0.55, env: 0.5 });
  const pavMat = () => V.fis('pavCabina', { colore: '#55525a', rough: 0.85, tex: 'granito', env: 0.3 });

  /* =====================================================================
     COSTRUZIONE (g = gruppo della ruota gia' al suo posto; R = CF.ruota)
     ritorna { ruota, cabine:[{g,i}], luci(t, sera) }
     ===================================================================== */
  function costruisci(g, R) {
    const ZA = 1.15;                 // mezza distanza fra i due anelli (le cabine passano in mezzo)
    const ZL = 1.75, ZP = 1.7;       // cavalletti: in alto (al cuscinetto) e ai piedi (dentro l'ingombro del plinto)
    const bianco = MAT.acciaioBianco(), acc = MAT.acciaio(), crom = MAT.cromo();

    /* --- plinto di cemento, piastre, bulloni --- */
    box(g, MAT.cemento('#cfcac2'), 12.4, 0.3, 3.8, 0, 0.15, 0, { metri: [2.4, 2.4] });
    box(g, MAT.granito(), 12.6, 0.05, 4.0, 0, 0.325, 0, { metri: [1, 1] });
    const bulloni = [];
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
      const px = sx * 5.4, pz = sz * ZP;
      box(g, acc, 0.8, 0.06, 0.5, px, 0.38, pz);
      for (let i = 0; i < 4; i++) { const bx2 = px + (i % 2 ? 0.3 : -0.3), bz = pz + (i < 2 ? 0.17 : -0.17); bulloni.push([v3(bx2, 0.35, bz), v3(bx2, 0.48, bz), 0.035]); }
    }));
    tubi(g, crom, bulloni, 6, false);

    /* --- cavalletti a "A": tubi d'acciaio bianco rastremati, controventi, cuscinetti --- */
    const gambe = [], contro = [];
    [-1, 1].forEach(s => {
      const z0 = s * ZP, z1 = s * ZL, top = v3(0, R.hub, z1);
      [-1, 1].forEach(sx => {
        const pie = v3(sx * 5.4, 0.4, z0);
        const m = new T.Mesh(new T.CylinderGeometry(0.19, 0.24, 1, 16, 1), bianco); matTubo(pie, top, 1).decompose(m.position, m.quaternion, m.scale); m.castShadow = true; m.receiveShadow = true; g.add(m);
        gambe.push(m);
      });
      // traversi orizzontali e diagonali fra le due gambe
      const P = (f, sx) => v3(sx * 5.4 * (1 - f), 0.4 + (R.hub - 0.4) * f, z0 + (z1 - z0) * f);
      contro.push([P(0.32, -1), P(0.32, 1), 0.11], [P(0.64, -1), P(0.64, 1), 0.09]);
      contro.push([P(0.32, -1), P(0.64, 1), 0.07], [P(0.32, 1), P(0.64, -1), 0.07]);
      contro.push([P(0.05, -1), P(0.32, 1), 0.07], [P(0.05, 1), P(0.32, -1), 0.07]);
      // cuscinetto in cima
      box(g, acc, 0.9, 0.9, 0.5, 0, R.hub, z1 + s * 0.05);
      box(g, bianco, 1.1, 0.12, 0.62, 0, R.hub - 0.5, z1 + s * 0.05);
    });
    // controventi fra i due cavalletti (in profondita')
    [-1, 1].forEach(sx => { const f = 0.3; const a = v3(sx * 5.4 * (1 - f), 0.4 + (R.hub - 0.4) * f, -ZP + (ZP - ZL) * f), b = v3(sx * 5.4 * (1 - f), 0.4 + (R.hub - 0.4) * f, ZP - (ZP - ZL) * f); contro.push([a, b, 0.07]); });
    tubi(g, bianco, contro, 10);
    // asse
    tubo(g, acc, v3(0, R.hub, -ZL - 0.35), v3(0, R.hub, ZL + 0.35), 0.26, 20);
    [-1, 1].forEach(s => tubo(g, crom, v3(0, R.hub, s * (ZL + 0.3)), v3(0, R.hub, s * (ZL + 0.42)), 0.34, 20));

    /* --- LA RUOTA CHE GIRA --- */
    const ruota = new T.Group(); ruota.position.y = R.hub; g.add(ruota);
    const NA = 32, RE = R.R + 0.32, RI = R.R - 0.42;      // nodi, raggio del tubo esterno e interno
    // tubi degli anelli: toro esterno e interno per lato
    [-1, 1].forEach(s => {
      const z = s * ZA;
      const te = new T.Mesh(new T.TorusGeometry(RE, 0.085, 8, 96), bianco); te.position.z = z; te.castShadow = true; ruota.add(te);
      const ti = new T.Mesh(new T.TorusGeometry(RI, 0.07, 8, 96), bianco); ti.position.z = z; ti.castShadow = true; ruota.add(ti);
    });
    // reticolare a zig-zag fra tubo esterno e interno, montanti radiali ai nodi, traversi fra i due anelli
    const zig = [], rad = [], trav = [], cavi = [];
    for (let s = -1; s <= 1; s += 2) for (let i = 0; i < NA; i++) {
      const a0 = i / NA * PI * 2, a1 = (i + 0.5) / NA * PI * 2, a2 = (i + 1) / NA * PI * 2, z = s * ZA;
      const pe0 = v3(Math.cos(a0) * RE, Math.sin(a0) * RE, z), pi1 = v3(Math.cos(a1) * RI, Math.sin(a1) * RI, z), pe2 = v3(Math.cos(a2) * RE, Math.sin(a2) * RE, z);
      zig.push([pe0, pi1, 0.035], [pi1, pe2, 0.035]);
      rad.push([pe0, v3(Math.cos(a0) * RI, Math.sin(a0) * RI, z), 0.045]);
      // cavi tesi dal mozzo (flangia a z = s*1.3) all'anello interno
      const hubR = 1.05;
      cavi.push([v3(Math.cos(a0) * hubR, Math.sin(a0) * hubR, s * 1.3), v3(Math.cos(a0) * RI, Math.sin(a0) * RI, z), 0.022]);
    }
    for (let i = 0; i < NA; i++) {
      const a0 = i / NA * PI * 2, pe = v3(Math.cos(a0) * RE, Math.sin(a0) * RE, 0), pi = v3(Math.cos(a0) * RI, Math.sin(a0) * RI, 0);
      trav.push([v3(pe.x, pe.y, -ZA), v3(pe.x, pe.y, ZA), 0.05]);
      if (i % 2) trav.push([v3(pi.x, pi.y, -ZA), v3(pi.x, pi.y, ZA), 0.04]);
    }
    tubi(ruota, bianco, zig, 6); tubi(ruota, bianco, rad, 6); tubi(ruota, bianco, trav, 8);
    const imCavi = tubi(ruota, acc, cavi, 5);
    // traversi delle cabine (sul cerchio R, dove sono appese): perno piu' grosso
    const per = [];
    for (let i = 0; i < R.cabine; i++) { const a = i / R.cabine * PI * 2; per.push([v3(Math.cos(a) * R.R, Math.sin(a) * R.R, -ZA), v3(Math.cos(a) * R.R, Math.sin(a) * R.R, ZA), 0.09]); }
    tubi(ruota, acc, per, 12);
    // mozzo: tamburo, flange coi bulloni, coperchi
    { const m = new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 2.4, 32), acc); m.rotation.x = PI / 2; m.castShadow = true; ruota.add(m); }
    const fl = [];
    [-1, 1].forEach(s => {
      const m = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, 0.1, 40), bianco); m.rotation.x = PI / 2; m.position.z = s * 1.3; m.castShadow = true; ruota.add(m);
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; fl.push([v3(Math.cos(a) * 1.08, Math.sin(a) * 1.08, s * 1.3), v3(Math.cos(a) * 1.08, Math.sin(a) * 1.08, s * 1.42), 0.04]); }
      const c = new T.Mesh(new T.CylinderGeometry(0.55, 0.7, 0.25, 32), crom); c.rotation.x = PI / 2; c.position.z = s * 1.32; ruota.add(c);
    });
    tubi(ruota, crom, fl, 6, false);

    /* --- LED: sul bordo esterno dei due anelli, sui cavi e attorno al mozzo, con l'alone --- */
    const ledMat = matLed(false), aloneMat = matLed(true);
    const ledCavi = [], aloneCavi = [];
    cavi.forEach(c => { ledCavi.push([c[0], c[1], 0.03]); aloneCavi.push([c[0], c[1], 0.16]); });
    [-1, 1].forEach(s => {
      const z = s * (ZA + 0.06);
      const l = new T.Mesh(new T.TorusGeometry(RE + 0.04, 0.04, 5, 128), ledMat); l.position.z = z; ruota.add(l); l.castShadow = false;
      const h = new T.Mesh(new T.TorusGeometry(RE + 0.04, 0.32, 6, 96), aloneMat); h.position.z = z; h.renderOrder = 5; ruota.add(h);
      const lh = new T.Mesh(new T.TorusGeometry(1.32, 0.04, 6, 64), ledMat); lh.position.z = s * 1.36; ruota.add(lh);
    });
    { const im = tubi(ruota, ledMat, ledCavi, 5, false); im.castShadow = false; }
    { const im = tubi(ruota, aloneMat, aloneCavi, 6, false); im.renderOrder = 5; }

    /* --- CABINE --- */
    const P = pezziCabina(R.appeso), cabine = [], matLedCab = COLORI_CABINE.map(c => MAT.led(c, 1.6));
    for (let i = 0; i < R.cabine; i++) {
      const c = new T.Group(); g.add(c);
      const add = (geo, mat, cast) => { const m = new T.Mesh(geo, mat); m.castShadow = cast !== false; m.receiveShadow = true; c.add(m); return m; };
      add(P.scafo, bianco); add(P.cromo, crom); add(P.panca, pancaMat()); add(P.pavimento, pavMat(), false);
      add(P.led, matLedCab[i % matLedCab.length], false); add(P.luce, MAT.led('#ffe6c4', 1.2), false);
      const v = add(P.vetro, vetroCabina(), false); v.renderOrder = 3;
      cabine.push({ g: c, i });
    }

    /* --- pedana d'imbarco (stesso posto e ingombro di prima): acciaio mandorlato, parapetti di vetro, tornello --- */
    const pz = 1.35;
    box(g, MAT.granito(), 3.4, 0.2, 1.1, 0, 0.45, pz, { metri: [1, 1] });
    box(g, MAT.alluminioCh(), 3.44, 0.03, 1.14, 0, 0.565, pz, { cast: false });
    [-1, 1].forEach(s => {
      box(g, MAT.vetroRinghiera(), 0.03, 0.9, 1.0, s * 1.68, 1.03, pz, { cast: false });
      tubo(g, crom, v3(s * 1.68, 1.5, pz - 0.5), v3(s * 1.68, 1.5, pz + 0.5), 0.03, 10);
      [-0.5, 0.5].forEach(dz => tubo(g, crom, v3(s * 1.68, 0.58, pz + dz), v3(s * 1.68, 1.5, pz + dz), 0.03, 8));
    });
    // tornello
    box(g, MAT.alluminio(), 0.22, 0.9, 0.4, 1.3, 1.03, pz + 0.3);
    box(g, MAT.led('#7cff9a', 1.2), 0.18, 0.04, 0.04, 1.3, 1.45, pz + 0.51, { cast: false });
    tubo(g, crom, v3(1.19, 1.2, pz + 0.3), v3(0.7, 1.2, pz + 0.3), 0.025, 8);

    /* --- biglietteria moderna (stesso ingombro di prima: 1,7 x 1,4 a x 4,6 z 3,6) --- */
    const big = new T.Group(); big.position.set(4.6, 0, 3.6); g.add(big);
    box(big, MAT.cemento('#e6e2dc'), 1.6, 2.4, 1.3, 0, 1.2, 0, { metri: [2.4, 2.4] });
    box(big, MAT.alluminio(), 1.8, 0.14, 1.5, 0, 2.47, 0);
    box(big, MAT.led('#b48cff', 1.6), 1.82, 0.03, 0.03, 0, 2.39, 0.76, { cast: false });
    const F = V.Finestre(4242); F.aggiungi(0, 1.32, 0.655, 1.2, 1.0, 0, { pavimento: 1.0, profondita: 1.1, tenda: 0, tapparella: 0, seme: 7 });
    box(big, MAT.alluminio(), 1.32, 0.06, 0.08, 0, 1.85, 0.66, { cast: false }); box(big, MAT.alluminio(), 1.32, 0.06, 0.08, 0, 0.79, 0.66, { cast: false });
    box(big, MAT.alluminio(), 0.06, 1.1, 0.08, -0.63, 1.32, 0.66, { cast: false }); box(big, MAT.alluminio(), 0.06, 1.1, 0.08, 0.63, 1.32, 0.66, { cast: false });
    box(big, MAT.granito(), 1.3, 0.05, 0.05, 0, 0.8, 0.675, { metri: [1, 1] });
    big.add(F.mesh());
    { const s = new T.Mesh(new T.PlaneGeometry(1.5, 0.34), matScritta('BIGLIETTI', 512, 116)); s.position.set(0, 2.15, 0.656); big.add(s); }

    /* --- totem col nome (al posto del cartello di legno, stesso posto) --- */
    box(g, MAT.alluminio(), 0.5, 2.6, 0.16, -3.8, 1.3 + 0.38, 1.95);
    { const s = new T.Mesh(new T.PlaneGeometry(0.38, 2.3), matScritta('RUOTA PANORAMICA', 116, 700, true)); s.position.set(-3.8, 1.38 + 0.4, 2.035); g.add(s); }
    box(g, MAT.led('#b48cff', 1.6), 0.52, 0.03, 0.18, -3.8, 3.0, 1.95, { cast: false });

    /* --- le luci di sera: programma che cambia ogni 14 s con dissolvenza --- */
    function luci(t, sera) {
      UL.uT.value = t; UL.uSera.value = sera;
      const ciclo = t / 14, k = Math.floor(ciclo) % 3, f = ciclo - Math.floor(ciclo);
      UL.uProg.value = k; UL.uMix.value = f > 0.85 ? (f - 0.85) / 0.15 : 0;
    }
    void imCavi; void gambe;
    return { ruota, cabine, luci };
  }

  B.RuotaVera = { costruisci, pezziCabina, uniformi: UL };
})();
