/* =====================================================================
   THE BORG - MODELLI DELLA PIAZZA (restyling): i pezzi piu' curati della Piazza del Borgo.
   Pavimentazione in pietra con rilievo, fontana a tre vasche con la statua della Starlight,
   alberi con chioma piena, tetti a file di tegole, basamenti in pietra, mensole, lanterne.
   Tutto disegnato da codice: si scarica insieme al gioco, non serve nessun file esterno.
   Lo usa src/borgo/piazza.js (B3.PM). Posizioni, collisioni, porte e sedili restano in piazza.js.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, rnd = B.rnd;
  const PI = Math.PI;
  const COLORE_LINEA = 0x2a1a2e;
  const gm = () => M('#fff').gradientMap;

  // contorno scuro (stesso shader di base.js: ottimizza.js lo riconosce e lo unisce)
  const linee = {};
  function matLinea(sp) {
    const k = sp.toFixed(4); if (linee[k]) return linee[k];
    return (linee[k] = new T.ShaderMaterial({
      uniforms: { t: { value: sp }, c: { value: new T.Color(COLORE_LINEA) } },
      vertexShader: 'uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }',
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }',
      side: T.BackSide, visible: !!B.CFG.contorni   // stile moderno: contorni spenti
    }));
  }
  // forma "girata" (tornio) a facce piatte, con il contorno calcolato sulla versione liscia (niente buchi negli spigoli)
  function tornio(punti, lati, mat, o) {
    o = o || {};
    const pts = punti.map(p => new T.Vector2(p[0], p[1]));
    const liscia = new T.LatheGeometry(pts, lati, o.fase || 0);
    let geo = liscia;
    if (o.piatta) { geo = liscia.toNonIndexed(); geo.computeVertexNormals(); }
    const m = new T.Mesh(geo, mat); m.castShadow = o.ombra !== false; m.receiveShadow = true;
    if (o.l) { const li = new T.Mesh(liscia, matLinea(o.l)); m.add(li); }
    if (o.y !== undefined) m.position.y = o.y;
    return m;
  }

  /* ---------------------------------------------------------------
     TEXTURE: selciato a pietre irregolari (colore + rilievo) e anelli di pietra
     --------------------------------------------------------------- */
  function normaleDaAltezza(hc, forza) {
    const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
    const [cv, x] = B.tela(w, h), out = x.createImageData(w, h), d = out.data;
    const H = (i, j) => src[(((j + h) % h) * w + ((i + w) % w)) * 4] / 255;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = (H(i + 1, j) - H(i - 1, j)) * forza, dy = (H(i, j + 1) - H(i, j - 1)) * forza;
      const l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
      d[k] = (-dx / l * 0.5 + 0.5) * 255; d[k + 1] = (dy / l * 0.5 + 0.5) * 255; d[k + 2] = (1 / l * 0.5 + 0.5) * 255; d[k + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  // un sasso: poligono arrotondato un po' storto
  function sasso(x, cx, cy, w, h, irr) {
    const n = 10, pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const k = 1 / Math.pow(Math.pow(Math.abs(ca), 6) + Math.pow(Math.abs(sa), 6), 1 / 6);   // forma tra cerchio e quadrato
      const j = 1 + rnd(-irr, irr);
      pts.push([cx + ca * k * w / 2 * j, cy + sa * k * h / 2 * j]);
    }
    x.beginPath();
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (i === 0) x.moveTo(mx, my); else x.quadraticCurveTo(p[0], p[1], mx, my);
    }
    const p0 = pts[0], q0 = pts[1]; x.quadraticCurveTo(p0[0], p0[1], (p0[0] + q0[0]) / 2, (p0[1] + q0[1]) / 2);
    x.closePath();
  }
  const cacheTex = {};
  // selciato vero: pietre grigie e brune di misure diverse, fughe scure di malta, qualche lastra grande, bordi consumati, sporco
  function texSelciatoPietra(chiave) {
    chiave = chiave || 'piazza';
    if (cacheTex[chiave]) return { map: cacheTex[chiave].map.clone(), normal: cacheTex[chiave].normal.clone() };
    const S = 1024, HS = 512, N = 12, c = S / N;
    const [cv, x] = B.tela(S, S), [hc, hx] = B.tela(HS, HS);
    x.fillStyle = '#51483f'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 5000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(20,16,14,0.3)' : 'rgba(150,136,118,0.22)'; x.fillRect(rnd(0, S), rnd(0, S), rnd(1, 3), rnd(1, 3)); }
    hx.fillStyle = '#000'; hx.fillRect(0, 0, HS, HS);
    const cols = [[163, 156, 144], [174, 165, 150], [150, 144, 134], [184, 172, 153], [140, 135, 127], [168, 154, 134], [190, 181, 164], [156, 148, 135], [178, 158, 130], [142, 148, 152], [166, 141, 124], [194, 185, 168]];
    // una pietra (o una lastra) disegnata nelle 9 copie attorno al bordo: cosi' la texture si ripete senza cuciture
    function pietra(cx, cy, sw, sh, irr, lastra) {
      const b = cols[(Math.random() * cols.length) | 0], v = rnd(-14, 14);
      const col = 'rgb(' + Math.round(b[0] + v) + ',' + Math.round(b[1] + v) + ',' + Math.round(b[2] + v) + ')';
      const seme = Math.random() * 1e9, mac = [];
      for (let k = 0; k < (lastra ? 16 : 7); k++) mac.push([rnd(-0.5, 0.5), rnd(-0.5, 0.5), rnd(1.5, lastra ? 9 : 4.5), Math.random() < 0.5]);
      const muschio = Math.random() < 0.13 ? [rnd(-0.5, 0.5), rnd(4, 11)] : null, crepa = Math.random() < (lastra ? 0.5 : 0.07) ? [rnd(-0.3, 0.3), rnd(-0.3, 0.3)] : null;
      const forma = (g, X, Y, k) => {
        if (lastra) { B.rr(g, X - sw * k / 2, Y - sh * k / 2, sw * k, sh * k, 5 * k); return; }
        // stessa forma storta in tutte le copie (numeri a caso ripetibili)
        let sm = seme; const rs = Math.random; Math.random = () => { sm = (sm * 16807 + 12345) % 2147483647; return sm / 2147483647; };
        sasso(g, X, Y, sw * k, sh * k, irr); Math.random = rs;
      };
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const X = cx + ox * S, Y = cy + oy * S;
        if (X - sw > S || Y - sh > S || X + sw < 0 || Y + sh < 0) continue;
        if (lastra) { x.fillStyle = '#3f3832'; x.fillRect(X - sw / 2 - 4, Y - sh / 2 - 4, sw + 8, sh + 8); }
        x.save(); forma(x, X, Y, 1); x.clip();
        x.fillStyle = col; x.fillRect(X - sw, Y - sh, sw * 2, sh * 2);
        const g = x.createLinearGradient(X, Y - sh / 2, X, Y + sh / 2);
        g.addColorStop(0, 'rgba(255,248,232,0.2)'); g.addColorStop(0.22, 'rgba(255,248,232,0)'); g.addColorStop(0.74, 'rgba(40,30,26,0)'); g.addColorStop(1, 'rgba(40,30,26,0.38)');
        x.fillStyle = g; x.fillRect(X - sw, Y - sh, sw * 2, sh * 2);
        mac.forEach(q => { x.fillStyle = q[3] ? 'rgba(52,44,38,0.2)' : 'rgba(255,252,240,0.13)'; x.beginPath(); x.arc(X + q[0] * sw, Y + q[1] * sh, q[2], 0, 7); x.fill(); });
        if (crepa) { x.strokeStyle = 'rgba(36,30,26,0.55)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(X + crepa[0] * sw, Y - sh / 2); x.lineTo(X + (crepa[0] + crepa[1]) * sw * 0.5, Y); x.lineTo(X + crepa[1] * sw, Y + sh / 2); x.stroke(); }
        // bordo consumato: piu' scuro verso la fuga
        x.lineWidth = lastra ? 7 : 6; x.strokeStyle = 'rgba(38,30,26,0.3)'; forma(x, X, Y, 1); x.stroke();
        x.restore();
        if (muschio) { x.fillStyle = 'rgba(78,98,54,0.6)'; x.beginPath(); x.ellipse(X + muschio[0] * sw, Y + sh / 2 + 2, muschio[1], 2.6, 0, 0, 7); x.fill(); }
        // altezza: sasso a cupola, lastra piatta con lo smusso
        const hX = X / 2, hY = Y / 2;
        hx.save(); forma(hx, hX, hY, 0.5); hx.clip();
        if (lastra) { hx.fillStyle = '#d8d8d8'; hx.fillRect(hX - sw, hY - sh, sw * 2, sh * 2); hx.lineWidth = 5; hx.strokeStyle = '#777'; forma(hx, hX, hY, 0.5); hx.stroke(); }
        else {
          const hg = hx.createRadialGradient(hX, hY - sh * 0.06, 0, hX, hY, Math.max(sw, sh) / 2.5);
          hg.addColorStop(0, '#fff'); hg.addColorStop(0.55, '#cfcfcf'); hg.addColorStop(1, '#4a4a4a'); hx.fillStyle = hg; hx.fillRect(hX - sw, hY - sh, sw * 2, sh * 2);
        }
        hx.restore();
      }
    }
    for (let r = 0; r < N; r++) {
      let px = rnd(0, c);
      const fine = px + S;
      while (px < fine) {
        const w = Math.min(rnd(c * 0.62, c * 1.7), fine - px + 0.01) , rest = fine - px - w;
        const ww = rest < c * 0.5 ? w + rest : w;
        pietra(px + ww / 2, r * c + c / 2 + rnd(-2.5, 2.5), ww - rnd(6, 10), c - rnd(6, 11), 0.085, false);
        px += ww;
      }
    }
    // qualche lastra grande, allineata alle file (copre due file di pietre)
    for (let k = 0; k < 7; k++) pietra(rnd(0, S), Math.round(rnd(1, N - 1)) * c, c * rnd(1.9, 3.1) - 8, c * 2 - 8, 0, true);
    B.macchie(x, S, 22, S * 0.08, S * 0.26, 0.12);
    const map = B.tex(cv, true), normal = normaleDaAltezza(hc, 3.4);
    map.anisotropy = 8;
    cacheTex[chiave] = { map, normal };
    return { map: map.clone(), normal: normal.clone() };
  }
  // anelli di pietre attorno alla fontana, con la stella della cometa al centro
  function texAnelliPietra() {
    const S = 1024, c = S / 2, [cv, x] = B.tela(S, S), [hc, hx] = B.tela(512, 512);
    x.clearRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, 512, 512);
    x.fillStyle = '#6e6257'; x.beginPath(); x.arc(c, c, 508, 0, 7); x.fill();
    const fasce = [[150, 205, '#cdbfa8'], [205, 262, '#bfae96'], [262, 318, '#d8ccb6'], [318, 370, '#a99880'], [370, 428, '#d2c4ad'], [428, 500, '#c3b39b']];
    fasce.forEach((f, iF) => {
      const r0 = f[0] + 3, r1 = f[1] - 3, n = Math.round(2 * PI * (r0 + r1) / 2 / (iF === 3 ? 34 : 58)), off = rnd(0, 1);
      for (let i = 0; i < n; i++) {
        const a0 = (i + off) / n * PI * 2 + 0.012, a1 = (i + 1 + off) / n * PI * 2 - 0.012, v = rnd(-12, 12);
        const tono = iF === 3 ? (i % 2 ? '#8f7f6a' : '#b8a68a') : f[2];
        [[x, 1, c], [hx, 0.5, 256]].forEach(([g, s, cc]) => {
          g.beginPath(); g.arc(cc, cc, r1 * s, a0, a1); g.arc(cc, cc, r0 * s, a1, a0, true); g.closePath();
        });
        x.fillStyle = tono; x.fill();
        x.fillStyle = v > 0 ? 'rgba(255,250,240,' + (v / 70).toFixed(3) + ')' : 'rgba(60,45,40,' + (-v / 80).toFixed(3) + ')'; x.fill();
        hx.fillStyle = '#d0d0d0'; hx.fill();
      }
    });
    // centro: stella a otto punte in pietra dorata (la cometa della Starlight)
    x.fillStyle = '#b8a68a'; x.beginPath(); x.arc(c, c, 150, 0, 7); x.fill();
    const stella = (g, cc, s, rOut, rIn) => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = (i % 2 ? rIn : rOut) * s, a = i / 16 * PI * 2 - PI / 2; g.lineTo(cc + Math.cos(a) * r, cc + Math.sin(a) * r); } g.closePath(); };
    stella(x, c, 1, 140, 58); x.fillStyle = '#f0d999'; x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(70,55,45,0.6)'; x.stroke();
    stella(x, c, 1, 70, 30); x.fillStyle = '#fff3cf'; x.fill();
    stella(hx, 256, 0.5, 140, 58); hx.fillStyle = '#e8e8e8'; hx.fill();
    // toni di pietra vera (non color crema) e un po' di sporco
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(58,48,42,0.3)'; x.fillRect(0, 0, S, S); B.macchie(x, S, 26, 40, 150, 0.13); x.globalCompositeOperation = 'source-over';
    const map = B.tex(cv), normal = normaleDaAltezza(hc, 2.4);
    normal.wrapS = normal.wrapT = T.ClampToEdgeWrapping;
    return { map, normal };
  }
  /* ---------------------------------------------------------------
     SUOLO: lastra della piazza con pietre in rilievo e macchie di colore (niente ripetizione evidente)
     --------------------------------------------------------------- */
  function suolo(W, D, ripeti) {
    const tx = texSelciatoPietra('piazza');
    tx.map.repeat.set(ripeti[0], ripeti[1]); tx.normal.repeat.set(ripeti[0], ripeti[1]);
    const geo = new T.PlaneGeometry(W, D, Math.round(W / 1.5), Math.round(D / 1.5));
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const f1 = rnd(0, 6), f2 = rnd(0, 6);
    const caso = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7 + f1) * 43758.5453; return h - Math.floor(h); };
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i);
      // chiazze grandi e piccole (sporco, zone piu' consumate e piu' chiare), piu' scuro lungo le mura: niente ripetizione evidente
      const n = Math.sin(X * 0.13 + f1) * Math.cos(Y * 0.11 + f2) * 0.4 + Math.sin(X * 0.37 + Y * 0.29) * 0.22 + Math.sin(X * 0.05 - Y * 0.07 + f1) * 0.26 + Math.sin(X * 0.83 - Y * 0.61 + f2) * 0.12;
      const bordo = Math.min(W / 2 - Math.abs(X), D / 2 - Math.abs(Y)), ao = 0.72 + 0.28 * Math.min(1, Math.max(0, bordo) / 3.2);
      const k = (0.86 + n * 0.13 + (caso(X, Y) - 0.5) * 0.07) * ao, mus = Math.max(0, n - 0.42) * 0.5, caldo = Math.sin(X * 0.09 + Y * 0.17 + f2) * 0.035;
      col[i * 3] = k - mus * 0.2 + caldo; col[i * 3 + 1] = k; col[i * 3 + 2] = k - mus * 0.3 - caldo;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(geo, new T.MeshToonMaterial({ map: tx.map, normalMap: tx.normal, normalScale: new T.Vector2(1.1, 1.1), vertexColors: true, gradientMap: gm() }));
    m.rotation.x = -PI / 2; m.receiveShadow = true;
    return m;
  }
  function discoAnelli(r) {
    const tx = texAnelliPietra();
    const m = new T.Mesh(new T.CircleGeometry(r, 72), new T.MeshToonMaterial({ map: tx.map, normalMap: tx.normal, normalScale: new T.Vector2(0.8, 0.8), transparent: true, gradientMap: gm(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -PI / 2; m.receiveShadow = true; return m;
  }

  /* ---------------------------------------------------------------
     FONTANA: vasca ottagonale con cornici, due vasche sospese, acqua che scende, zampilli,
     e in cima la statua alata che solleva una Starlight (il bastoncino di luce del borgo)
     --------------------------------------------------------------- */
  function fontana(g, anim) {
    const pietra = M('#ddd2c4'), pietraScura = M('#c2b5a5'), pietraChiara = M('#ece4d8');
    const FASE = PI / 8;
    // vasca grande: profilo (raggio, altezza) dal fondo interno verso l'esterno
    g.add(tornio([[0, 0.34], [2.28, 0.34], [2.28, 0.86], [2.36, 0.94], [2.62, 0.94], [2.7, 0.88], [2.64, 0.8], [2.56, 0.76], [2.6, 0.3], [2.74, 0.24], [2.86, 0.16], [2.86, 0.0]].reverse(), 8, pietra, { piatta: true, fase: FASE, l: 0.03 }));
    // gradino attorno
    g.add(tornio([[3.28, 0.0], [3.25, 0.12], [2.86, 0.16]], 8, pietraScura, { piatta: true, fase: FASE, l: 0.02 }));
    // riquadri scolpiti sulle 8 facce
    const ap = 2 * 2.58 * Math.tan(PI / 8);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * PI * 2 + FASE + PI / 8, f = new T.Group(); f.rotation.y = a; g.add(f);
      const d = 2.58 * Math.cos(PI / 8) + 0.02;
      f.add(mesh(new T.BoxGeometry(ap * 0.66, 0.34, 0.05), pietraChiara, { y: 0.52, z: d, lb: 0.012 }));
      f.add(mesh(new T.BoxGeometry(ap * 0.46, 0.16, 0.06), pietraScura, { y: 0.52, z: d + 0.01 }));
      // pilastrino sullo spigolo
      const s = new T.Group(); s.rotation.y = PI / 8; f.add(s);
      s.add(mesh(new T.BoxGeometry(0.22, 0.8, 0.22), pietraChiara, { y: 0.48, z: 2.66 / Math.cos(PI / 8) * Math.cos(PI / 8) + 0.02, lb: 0.014 }));
    }
    // acqua della vasca grande (B3.Acqua: onde, riflessi, schiuma dove cade il velo)
    const A = B.Acqua;
    const matAcqua = A.materiale({ forma: { lati: 8, apotema: 2.3 * Math.cos(PI / 8), rot: PI / 8 }, scala: 0.36, forza: 0.38, impatto: 1.62, basso: '#2fb0b8', profondo: '#0f6a8c', sabbia: '#8f8a7e', alfa: 0.93, riflesso: 0.65, schiuma: 0.25, caust: 1.8 });
    const acqua = new T.Mesh(new T.CircleGeometry(2.3, 8, FASE + PI / 8 - PI / 8), matAcqua); acqua.rotation.x = -PI / 2; acqua.rotation.z = FASE; acqua.position.y = 0.74; g.add(acqua);
    // colonna centrale (balaustro) e vasca di mezzo
    g.add(tornio([[0.0, 0.34], [0.78, 0.34], [0.8, 0.46], [0.6, 0.56], [0.42, 0.7], [0.36, 0.95], [0.46, 1.15], [0.34, 1.32], [0.28, 1.55], [0.4, 1.66], [0.0, 1.66]], 16, pietra, { l: 0.025 }));
    g.add(tornio([[0.0, 1.62], [0.42, 1.62], [0.9, 1.72], [1.22, 1.88], [1.36, 2.04], [1.32, 2.1], [1.18, 2.06], [0.0, 2.0]], 16, pietraChiara, { l: 0.025 }));
    const matAcqua2 = A.materiale({ forma: [1.2, 1.2], scala: 0.5, forza: 0.35, impatto: 0.62, basso: '#36b4bc', profondo: '#137290', sabbia: '#9a9486', alfa: 0.9, riflesso: 0.65, schiuma: 0.2, caust: 2.6 });
    const acq2 = new T.Mesh(new T.CircleGeometry(1.2, 32), matAcqua2); acq2.rotation.x = -PI / 2; acq2.position.y = 2.03; g.add(acq2);
    // colonnina e vasca piccola
    g.add(tornio([[0.0, 2.0], [0.26, 2.0], [0.2, 2.2], [0.14, 2.45], [0.22, 2.62], [0.16, 2.75], [0.0, 2.75]], 12, pietra, { l: 0.02 }));
    g.add(tornio([[0.0, 2.72], [0.22, 2.72], [0.5, 2.8], [0.64, 2.92], [0.6, 2.97], [0.0, 2.92]], 14, pietraChiara, { l: 0.02 }));
    const matAcqua3 = A.materiale({ forma: [0.56, 0.56], scala: 0.7, forza: 0.45, impatto: 0.0, basso: '#36b4bc', profondo: '#137290', sabbia: '#9a9486', alfa: 0.9, riflesso: 0.65, schiuma: 0.3, caust: 3 });
    const acq3 = new T.Mesh(new T.CircleGeometry(0.56, 24), matAcqua3); acq3.rotation.x = -PI / 2; acq3.position.y = 2.94; g.add(acq3);
    // veli d'acqua che scendono dalle vasche
    // il velo si allarga un po' mentre cade (profilo curvo, non un cono dritto)
    const veloGeo = (r0, r1, h, seg) => { const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new T.Vector2(r0 + (r1 - r0) * Math.sqrt(u), h / 2 - u * h)); } return new T.LatheGeometry(pts.reverse(), seg); };
    const matC = A.materialeVelo(7, 1.1), matC2 = A.materialeVelo(4, 1.25);
    const vel1 = new T.Mesh(veloGeo(1.36, 1.62, 1.3, 48), matC); vel1.position.y = 1.39; g.add(vel1);
    const vel2 = new T.Mesh(veloGeo(0.62, 0.86, 0.9, 32), matC2); vel2.position.y = 2.5; g.add(vel2);
    // zampilli: gocce che salgono dalla statua e ricadono nella vasca di mezzo
    const NZ = 70, zp = new Float32Array(NZ * 3), zv = [];
    for (let i = 0; i < NZ; i++) zv.push({ t: rnd(0, 1.2), a: rnd(0, PI * 2), v: rnd(0.55, 0.9) });
    const zg = new T.BufferGeometry(); zg.setAttribute('position', new T.BufferAttribute(zp, 3));
    const gocce = new T.Points(zg, new T.PointsMaterial({ size: 0.11, map: B.texAlone('rgba(235,252,255,1)'), transparent: true, depthWrite: false, color: 0xdff6ff }));
    gocce.frustumCulled = false; g.add(gocce);
    // spruzzi attorno alla base della cascata (vasca grande)
    const NS = 40, sp = new Float32Array(NS * 3), sv = [];
    for (let i = 0; i < NS; i++) sv.push({ t: rnd(0, 0.6), a: rnd(0, PI * 2) });
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    const spruzzi = new T.Points(sg, new T.PointsMaterial({ size: 0.13, map: B.texAlone('rgba(240,252,255,1)'), transparent: true, depthWrite: false, color: 0xe8fbff, opacity: 0.8 }));
    spruzzi.frustumCulled = false; g.add(spruzzi);
    anim.push((t, dt) => {
      dt = dt || 0.016;
      for (let i = 0; i < NZ; i++) {
        const z = zv[i]; z.t += dt; if (z.t > 1.25) { z.t = 0; z.a = rnd(0, PI * 2); z.v = rnd(0.55, 0.9); }
        const r = z.t * z.v * 0.95, y = 4.25 + z.t * 2.2 - z.t * z.t * 3.6;
        zp[i * 3] = Math.cos(z.a) * r; zp[i * 3 + 1] = Math.max(2.95, y); zp[i * 3 + 2] = Math.sin(z.a) * r;
      }
      zg.attributes.position.needsUpdate = true;
      for (let i = 0; i < NS; i++) {
        const s = sv[i]; s.t += dt; if (s.t > 0.6) { s.t = 0; s.a = rnd(0, PI * 2); }
        const r = 1.6 + s.t * 0.5, y = 0.76 + s.t * 1.1 - s.t * s.t * 2.2;
        sp[i * 3] = Math.cos(s.a) * r; sp[i * 3 + 1] = Math.max(0.76, y); sp[i * 3 + 2] = Math.sin(s.a) * r;
      }
      sg.attributes.position.needsUpdate = true;
    });
    // statua alata con la Starlight
    const st = new T.Group(); st.position.y = 2.94; g.add(st);
    const marmo = M('#f3eee8');
    st.add(tornio([[0.0, 0.0], [0.3, 0.0], [0.3, 0.12], [0.24, 0.14], [0.0, 0.14]], 12, pietraScura, { l: 0.015 }));
    // veste lunga
    st.add(tornio([[0.0, 0.14], [0.3, 0.14], [0.26, 0.4], [0.2, 0.75], [0.15, 1.0], [0.17, 1.12], [0.12, 1.2], [0.0, 1.22]], 14, marmo, { l: 0.018 }));
    st.add(mesh(new T.SphereGeometry(0.13, 14, 10), marmo, { y: 1.33, l: 0.016 }));
    // capelli raccolti
    st.add(mesh(new T.SphereGeometry(0.1, 10, 8), marmo, { y: 1.38, z: -0.08, l: 0.012 }));
    // braccia alzate che tengono la Starlight
    [-1, 1].forEach(s => { const b = mesh(new T.CylinderGeometry(0.04, 0.05, 0.55, 8), marmo, { x: s * 0.13, y: 1.38, z: 0.03, l: 0.012 }); b.rotation.z = -s * 0.32; st.add(b); });
    const stick = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.46, 8), B.Mluce('#fff2c4', 1.4)); stick.position.set(0, 1.78, 0.03); stick.rotation.z = 0.25; st.add(stick);
    const aloneS = new T.Sprite(new T.SpriteMaterial({ map: B.texAlone('rgba(255,244,200,0.95)'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
    aloneS.scale.set(1.3, 1.3, 1); aloneS.position.set(0, 1.78, 0.03); st.add(aloneS);
    anim.push(t => { aloneS.material.opacity = 0.6 + Math.sin(t * 2.1) * 0.2; });
    // ali a piume (forma estrusa)
    const ala = new T.Shape(); ala.moveTo(0, 0); ala.bezierCurveTo(0.15, 0.25, 0.42, 0.55, 0.62, 0.66);
    for (let i = 0; i < 5; i++) { const y = 0.66 - i * 0.14, xx = 0.62 - i * 0.07; ala.quadraticCurveTo(xx + 0.06, y - 0.07, xx - 0.05, y - 0.14); }
    ala.quadraticCurveTo(0.12, -0.1, 0, 0);
    const geoAla = new T.ExtrudeGeometry(ala, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    [-1, 1].forEach(s => { const w = mesh(geoAla, marmo, { y: 0.92, z: -0.1, l: 0.012 }); w.scale.set(s, 1, 1); w.rotation.y = s * 0.5; st.add(w); });
    // gruppo vivo: ottimizza.js non deve unire acqua, veli e gocce (si muovono)
    [acqua, acq2, acq3, vel1, vel2, gocce, spruzzi, aloneS].forEach(o => { o.userData.vivo = true; });
    // riflessi: una foto a 360 gradi presa sopra la vasca grande (acqua e veli nascosti mentre si scatta)
    g.updateMatrixWorld(true);
    A.collega([acqua, acq2, acq3], { centro: new T.Vector3(g.position.x + 1.9, 1.1, g.position.z), nascondi: [vel1, vel2, gocce, spruzzi], extra: [matC, matC2], anim });
  }

  /* ---------------------------------------------------------------
     ALBERI: tronco curvo che si allarga alle radici e si divide in rami veri, chioma a tre grandi masse
     fatta di ciuffi con sfumatura (scura sotto, chiara sopra) e ciuffetti di fiori o foglie nuove in cima.
     Vicino al portale della Cripta: alberi morti, storti e spogli.
     Chiome e tronchi si costruiscono una volta sola per tipo e si riusano: stessi triangoli per tutti gli alberi.
     --------------------------------------------------------------- */
  const PALETTE = B.CFG.stile === 'moderno' ? {
    // stile moderno: alberi in fiore lilla e viola (come la piazza di sera della grafica nuova)
    ciliegio: { basso: [0.34, 0.2, 0.58], alto: [0.88, 0.76, 1.0], tinte: [[0.62, 0.44, 0.95], [0.74, 0.58, 1.0], [0.52, 0.36, 0.86]], fiore: [[0.93, 0.86, 1], [0.84, 0.72, 1], [0.97, 0.9, 1]], corteccia: [0.4, 0.32, 0.3] },
    verde: { basso: [0.16, 0.37, 0.22], alto: [0.62, 0.84, 0.42], tinte: [[0.36, 0.62, 0.3], [0.44, 0.7, 0.34], [0.28, 0.53, 0.28]], fiore: [[0.74, 0.9, 0.44], [0.6, 0.84, 0.4], [0.86, 0.92, 0.5]], corteccia: [0.58, 0.42, 0.3] }
  } : {
    ciliegio: { basso: [0.76, 0.34, 0.52], alto: [1.0, 0.86, 0.92], tinte: [[1, 0.6, 0.76], [0.97, 0.72, 0.84], [0.92, 0.52, 0.69]], fiore: [[1, 0.9, 0.94], [1, 0.8, 0.89], [1, 0.9, 0.84]], corteccia: [0.56, 0.36, 0.3] },
    verde: { basso: [0.16, 0.37, 0.22], alto: [0.62, 0.84, 0.42], tinte: [[0.36, 0.62, 0.3], [0.44, 0.7, 0.34], [0.28, 0.53, 0.28]], fiore: [[0.74, 0.9, 0.44], [0.6, 0.84, 0.4], [0.86, 0.92, 0.5]], corteccia: [0.58, 0.42, 0.3] }
  };
  // ogni variante ha una sfumatura sua (ciliegi: rosa, rosa chiaro, rosa carico; verdi: verde, verde giallo, verde bosco)
  const NUANCE = { ciliegio: [[1, 1, 1], [1.02, 1.1, 1.06], [1, 0.9, 0.97]], verde: [[1, 1, 1], [1.12, 1.04, 0.82], [0.86, 0.96, 1.02]] };
  const semeLocale = s0 => () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
  // la linea del tronco: dove passa il centro a ogni altezza (la usano tronco, rami e chioma: cosi' combaciano)
  const lineaTronco = (variante, y) => { const f = variante * 1.7; return [Math.sin(y * 0.9 + f) * 0.17 - Math.sin(f) * 0.17, Math.cos(y * 0.7 + f) * 0.11 - Math.cos(f) * 0.11]; };
  // le tre masse della chioma (e la cima): centro e grandezza. I rami del tronco puntano qui
  function masseChioma(tipo, variante) {
    const r = semeLocale(variante * 131 + (tipo === 'verde' ? 71 : 29)), c = lineaTronco(variante, 3.5), a0 = r() * PI * 2, R = tipo === 'verde' ? 1.12 : 1.02, m = [];
    for (let i = 0; i < 3; i++) { const a = a0 + i * PI * 2 / 3 + (r() - 0.5) * 0.5, d = R * (0.85 + r() * 0.3); m.push({ x: c[0] + Math.cos(a) * d, y: 3.85 + i * 0.28 + r() * 0.25, z: c[1] + Math.sin(a) * d, s: 1.02 + r() * 0.2, a }); }
    m.push({ x: c[0] + (r() - 0.5) * 0.3, y: 5.05 + r() * 0.2, z: c[1] + (r() - 0.5) * 0.3, s: 1.08, a: 0 });   // la cima
    return m;
  }
  const cacheChiome = {};
  function geoChioma(tipo, variante) {
    const k = tipo + variante; if (cacheChiome[k]) return cacheChiome[k];
    const P = PALETTE[tipo], parti = [], cesp = variante >= 10;   // variante >= 10: cespuglio (pochi ciuffi)
    const r = semeLocale(variante * 97 + 13), nu = cesp ? [1, 1, 1] : NUANCE[tipo][variante % 3];
    const ciuffo = (cx, y, cz, rad, i) => {
      const ge = new T.IcosahedronGeometry(rad, 1);
      // rigonfiamenti morbidi: lo spostamento dipende dalla direzione, cosi' i vertici doppi restano attaccati (niente crepe)
      const p = ge.attributes.position, s1 = r() * 6, s2 = r() * 6;
      for (let j = 0; j < p.count; j++) {
        const X = p.getX(j) / rad, Y = p.getY(j) / rad, Z = p.getZ(j) / rad;
        const f = 1 + Math.sin(X * 3.1 + s1) * Math.cos(Z * 2.7 + s2) * 0.09 + Math.sin(Y * 4.0 + s1) * 0.05;
        p.setXYZ(j, X * rad * f, Y * rad * f * 0.86, Z * rad * f);
      }
      ge.translate(cx, y, cz);
      parti.push({ ge, tinta: P.tinte[i % P.tinte.length], c: new T.Vector3(cx, y, cz), rad });
    };
    if (cesp) {
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * PI * 2 + r() * 0.5, u = i ? 0.7 : 0, rr = 1.1 * Math.sqrt(u), y = 3.6 + (1 - u) * 0.6 + (r() - 0.5) * 0.4;
        ciuffo(Math.cos(a) * rr, y, Math.sin(a) * rr, 0.85 + r() * 0.45, i);
      }
    } else {
      // ogni massa: un ciuffo grande e tre piu' piccoli attorno, un po' piu' in basso e in fuori (la chioma "pende" ai bordi)
      masseChioma(tipo, variante).forEach((m, q) => {
        ciuffo(m.x, m.y, m.z, m.s, q);
        for (let i = 0, n = q === 3 ? 2 : 3; i < n; i++) {
          const a = (q === 3 ? r() * PI * 2 : m.a + (i - 1) * 1.05 + (r() - 0.5) * 0.4), d = m.s * (0.62 + r() * 0.22);
          ciuffo(m.x + Math.cos(a) * d, m.y - 0.28 - r() * 0.3 + (q === 3 ? 0.2 : 0), m.z + Math.sin(a) * d, m.s * (0.56 + r() * 0.2), q + i + 1);
        }
      });
    }
    const nCiuffi = parti.length;
    // ciuffetti in cima: fiori chiari sui ciliegi, foglie nuove sugli alberi verdi (pochi triangoli, niente contorno)
    if (!cesp) for (let i = 0; i < 22; i++) {
      const q = parti[Math.floor(r() * nCiuffi)], u = r() * 0.95 - 0.1, a = r() * PI * 2, h = Math.sqrt(1 - u * u), rad = 0.15 + r() * 0.13;
      const ge = new T.IcosahedronGeometry(rad, 0), c = new T.Vector3(q.c.x + Math.cos(a) * h * q.rad * 0.98, q.c.y + u * q.rad * 0.84, q.c.z + Math.sin(a) * h * q.rad * 0.98);
      ge.scale(1, 0.7, 1); ge.rotateY(r() * 3); ge.translate(c.x, c.y, c.z);
      parti.push({ ge, fiore: P.fiore[i % P.fiore.length], c: q.c, rad });
    }
    // unisco i ciuffi in una geometria sola, con il colore per vertice.
    // Normali "a nuvola" (dal centro di ogni ciuffo): luce morbida a bande, come nei disegni animati
    let nv = 0; parti.forEach(q => { nv += q.ge.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3); let o = 0;
    let yMin = 1e9, yMax = -1e9; parti.forEach(q => { const p = q.ge.attributes.position; for (let j = 0; j < p.count; j++) { yMin = Math.min(yMin, p.getY(j)); yMax = Math.max(yMax, p.getY(j)); } });
    const v = new T.Vector3(), w = new T.Vector3(), cc = new T.Vector3((0), (yMin + yMax) / 2, 0);
    let nvCiuffi = 0;
    parti.forEach((q, qi) => {
      const p = q.ge.attributes.position; if (qi < nCiuffi) nvCiuffi += p.count;
      for (let j = 0; j < p.count; j++) {
        pos.set([p.getX(j), p.getY(j), p.getZ(j)], (o + j) * 3);
        // meta' normale del ciuffo, meta' normale della chioma intera: i ciuffi si fondono in una massa unica
        v.set(p.getX(j), p.getY(j), p.getZ(j)).sub(q.c).normalize();
        w.set(p.getX(j), p.getY(j), p.getZ(j)).sub(cc).normalize();
        v.multiplyScalar(0.55).addScaledVector(w, 0.45); if (q.fiore) v.y += 0.7;   // i ciuffetti guardano in su: restano chiari
        v.normalize();
        nor.set([v.x, v.y, v.z], (o + j) * 3);
        const h = (p.getY(j) - yMin) / (yMax - yMin), luce = Math.max(0, v.y) * 0.25;
        for (let c = 0; c < 3; c++) col[(o + j) * 3 + c] = q.fiore ? Math.min(1, q.fiore[c] * nu[c] * (0.86 + h * 0.14)) : Math.min(1, ((P.basso[c] * (1 - h) + P.alto[c] * h) * 0.55 + q.tinta[c] * 0.45 + luce * 0.3) * nu[c]);
      }
      o += p.count;
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    // contorno: solo i ciuffi grandi, con le normali dal centro di ogni ciuffo (cosi' il bordo nero resta pulito)
    const linea = new T.BufferGeometry(); linea.setAttribute('position', new T.BufferAttribute(pos.slice(0, nvCiuffi * 3), 3)); linea.setAttribute('normal', new T.BufferAttribute(new Float32Array(nvCiuffi * 3), 3)); linea.boundingSphere = out.boundingSphere;
    { const pp = linea.attributes.position, nn = linea.attributes.normal; let k = 0; parti.slice(0, nCiuffi).forEach(q => { const n = q.ge.attributes.position.count; for (let j = 0; j < n; j++, k++) { v.set(pp.getX(k), pp.getY(k), pp.getZ(k)).sub(q.c).normalize(); nn.setXYZ(k, v.x, v.y, v.z); } }); }
    parti.forEach(q => q.ge.dispose());
    return (cacheChiome[k] = { geo: out, linea });
  }
  /* Un ramo: tubo che segue una linea di punti [x, y, z] con un raggio per punto (si assottiglia), chiuso in punta.
     Aggiunge i suoi triangoli a "racc" { pos, nor, col, idx }; colore(u, a) -> [r, g, b] (u = 0 alla base, 1 in punta). */
  function ramo(racc, punti, raggi, lati, colore) {
    const n = punti.length, P = punti.map(q => new T.Vector3(q[0], q[1], q[2])), t = new T.Vector3(), nn = new T.Vector3(), bb = new T.Vector3(), base = racc.pos.length / 3;
    t.copy(P[1]).sub(P[0]).normalize(); nn.set(Math.abs(t.y) > 0.9 ? 1 : 0, Math.abs(t.y) > 0.9 ? 0 : 1, 0); nn.addScaledVector(t, -nn.dot(t)).normalize();
    for (let i = 0; i < n; i++) {
      t.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      nn.addScaledVector(t, -nn.dot(t)).normalize(); bb.crossVectors(t, nn);   // la sezione segue la curva senza attorcigliarsi
      for (let k = 0; k < lati; k++) {
        const a = k / lati * PI * 2, cx = Math.cos(a), sx = Math.sin(a), nx = nn.x * cx + bb.x * sx, ny = nn.y * cx + bb.y * sx, nz = nn.z * cx + bb.z * sx;
        racc.pos.push(P[i].x + nx * raggi[i], P[i].y + ny * raggi[i], P[i].z + nz * raggi[i]); racc.nor.push(nx, ny, nz);
        const c = colore(i / (n - 1), a); racc.col.push(c[0], c[1], c[2]);
        if (i < n - 1) { const k2 = (k + 1) % lati, q = base + i * lati; racc.idx.push(q + k, q + k2, q + lati + k, q + k2, q + lati + k2, q + lati + k); }
      }
    }
    // tappo in punta
    const c = colore(1, 0), ult = base + (n - 1) * lati, cima = racc.pos.length / 3;
    racc.pos.push(P[n - 1].x + t.x * raggi[n - 1] * 0.6, P[n - 1].y + t.y * raggi[n - 1] * 0.6, P[n - 1].z + t.z * raggi[n - 1] * 0.6); racc.nor.push(t.x, t.y, t.z); racc.col.push(c[0], c[1], c[2]);
    for (let k = 0; k < lati; k++) racc.idx.push(ult + k, ult + (k + 1) % lati, cima);
  }
  const raccolta = () => ({ pos: [], nor: [], col: [], idx: [] });
  function geoRaccolta(racc) {
    const ge = new T.BufferGeometry();
    ge.setAttribute('position', new T.Float32BufferAttribute(racc.pos, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(racc.nor, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(racc.col, 3));
    ge.setIndex(racc.idx); ge.computeBoundingSphere(); return ge;
  }
  // tronco, radici e rami in una geometria sola (una per tipo e variante)
  const cacheTronchi = {};
  function geoTronco(tipo, variante) {
    const k = tipo + variante; if (cacheTronchi[k]) return cacheTronchi[k];
    const r = semeLocale(variante * 53 + 7), racc = raccolta(), B0 = PALETTE[tipo].corteccia;
    // corteccia: piu' scura al piede e nelle venature, piu' chiara in alto
    const cort = lum => (u, a) => { const v = lum * (0.82 + u * 0.3) * (1 + Math.sin(a * 3 + u * 9) * 0.1); return [B0[0] * v, B0[1] * v, B0[2] * v]; };
    // (il primo tratto e' dritto e parte appena sotto terra: il piede non resta mai sollevato da un lato)
    const ys = [-0.14, 0.02, 0.16, 0.42, 0.95, 1.6, 2.3, 2.9, 3.5, 4.1], rs = [0.6, 0.56, 0.42, 0.32, 0.275, 0.25, 0.23, 0.21, 0.17, 0.09];
    ramo(racc, ys.map(y => { const c = lineaTronco(variante, Math.max(0, y)); return [c[0], y, c[1]]; }), rs, 9, cort(1));
    // radici che escono dal piede e spariscono nel selciato
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + variante + r() * 0.5, d = 0.62 + r() * 0.25, ca = Math.cos(a), sa = Math.sin(a); ramo(racc, [[ca * 0.2, 0.36, sa * 0.2], [ca * d * 0.62, 0.13, sa * d * 0.62], [ca * d, -0.05, sa * d]], [0.17, 0.12, 0.05], 5, cort(0.9)); }
    // un ramo per ogni massa della chioma: parte dal tronco, piega e sale dentro le foglie
    masseChioma(tipo, variante).slice(0, 3).forEach((m, i) => {
      const y0 = 2.45 + i * 0.3, c = lineaTronco(variante, y0), ex = m.x * 0.82, ez = m.z * 0.82, ey = m.y - 0.15;
      ramo(racc, [[c[0], y0, c[1]], [c[0] + (ex - c[0]) * 0.45, y0 + (ey - y0) * 0.3, c[1] + (ez - c[1]) * 0.45], [c[0] + (ex - c[0]) * 0.8, y0 + (ey - y0) * 0.72, c[1] + (ez - c[1]) * 0.8], [ex, ey, ez]], [0.15, 0.115, 0.08, 0.04], 6, cort(1.05));
    });
    // petali caduti attorno ai ciliegi: piccoli rombi piatti sul selciato, dentro la stessa geometria (nessun disegno in piu')
    if (tipo === 'ciliegio') for (let i = 0; i < 26; i++) {
      const a = r() * PI * 2, d = 0.5 + Math.sqrt(r()) * 2.1, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.07 + r() * 0.06, b = r() * 3, c = Math.cos(b) * s, q = Math.sin(b) * s, o = racc.pos.length / 3, t = i % 3 ? [0.98, 0.68, 0.8] : [1, 0.85, 0.9];
      racc.pos.push(x - c * 1.5, 0.03, z - q * 1.5, x - q, 0.03, z + c, x + c * 1.5, 0.03, z + q * 1.5, x + q, 0.03, z - c); racc.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      for (let k = 0; k < 4; k++) { racc.nor.push(0, 1, 0); racc.col.push(t[0], t[1], t[2]); }
    }
    return (cacheTronchi[k] = geoRaccolta(racc));
  }
  // albero morto: tronco storto e spezzato, rami a zig-zag con i loro rametti, tutto in una geometria
  const cacheMorti = {};
  function geoAlberoMorto(variante) {
    if (cacheMorti[variante]) return cacheMorti[variante];
    const r = semeLocale(variante * 211 + 5), racc = raccolta();
    // legno bruciato: quasi nero in basso, grigio-viola dove prende luce
    const legno = (u, a) => { const v = 0.82 + u * 0.5 + Math.sin(a * 2 + u * 7) * 0.14; return [0.2 * v, 0.155 * v, 0.19 * v]; };
    const pieg = r() * 6, tr = y => [Math.sin(y * 1.3 + pieg) * 0.3 - Math.sin(pieg) * 0.3 + y * 0.07, y, Math.cos(y * 1.1 + pieg) * 0.22 - Math.cos(pieg) * 0.22];
    ramo(racc, [[0, -0.14, 0], [0, 0.02, 0]].concat([0.18, 0.5, 1.1, 1.8, 2.5, 3.1, 3.5].map(tr)), [0.64, 0.6, 0.44, 0.34, 0.3, 0.27, 0.22, 0.17, 0.11], 8, legno);   // piede dritto, appena sotto terra
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + r(), d = 0.7 + r() * 0.35, ca = Math.cos(a), sa = Math.sin(a); ramo(racc, [[ca * 0.22, 0.4, sa * 0.22], [ca * d * 0.6, 0.16, sa * d * 0.6], [ca * d, -0.05, sa * d]], [0.2, 0.13, 0.05], 5, legno); }
    const nr = 5;
    for (let i = 0; i < nr; i++) {
      const y0 = 1.7 + i * 0.42 + r() * 0.15, p0 = tr(Math.min(3.45, y0)), a = i * 2.4 + r() * 0.8, L = 1.5 + r() * 0.9 - i * 0.12, ca = Math.cos(a), sa = Math.sin(a), su = 0.5 + r() * 0.5;
      // tre tratti: esce, piega (di lato e in su), finisce a uncino
      const p1 = [p0[0] + ca * L * 0.4, p0[1] + L * 0.22 * su, p0[2] + sa * L * 0.4];
      const a2 = a + (r() - 0.5) * 1.3, p2 = [p1[0] + Math.cos(a2) * L * 0.38, p1[1] + L * 0.3 * su + 0.1, p1[2] + Math.sin(a2) * L * 0.38];
      const a3 = a2 + (r() - 0.5) * 1.5, p3 = [p2[0] + Math.cos(a3) * L * 0.3, p2[1] + L * (r() > 0.4 ? 0.34 : -0.12), p2[2] + Math.sin(a3) * L * 0.3];
      ramo(racc, [p0, p1, p2, p3], [0.14, 0.1, 0.065, 0.02], 5, legno);
      // rametti secchi
      [p1, p2].forEach((q, j) => { const b = a + (j ? -1 : 1) * (0.9 + r() * 0.6), l = 0.45 + r() * 0.4; ramo(racc, [q, [q[0] + Math.cos(b) * l * 0.55, q[1] + l * 0.4, q[2] + Math.sin(b) * l * 0.55], [q[0] + Math.cos(b + 0.5) * l, q[1] + l * 0.95, q[2] + Math.sin(b + 0.5) * l]], [0.05, 0.035, 0.012], 4, legno); });
    }
    return (cacheMorti[variante] = geoRaccolta(racc));
  }
  // cespuglio per le aiuole: 7 ciuffi verdi, stessa tecnica delle chiome (geometria condivisa)
  const cacheCesp = {};
  function cespuglio(variante) {
    const v = ((variante % 3) + 3) % 3;
    if (!cacheCesp[v]) {
      const ch = geoChioma('verde', 10 + v), sc = new T.Matrix4().makeScale(0.34, 0.34, 0.34).multiply(new T.Matrix4().makeTranslation(0, -3.3, 0));
      const g1 = ch.geo.clone().applyMatrix4(sc), g2 = ch.linea.clone().applyMatrix4(sc);
      // le normali restano quelle "a nuvola" (applyMatrix4 le normalizza)
      cacheCesp[v] = { geo: g1, linea: g2 };
    }
    const c = cacheCesp[v], m = new T.Mesh(c.geo, M('#ffffff', { vertexColors: true }));
    m.castShadow = false; m.receiveShadow = true; m.add(new T.Mesh(c.linea, matLinea(0.022)));
    return m;
  }
  // tipo: 'ciliegio', 'verde' oppure 'morto' (gli alberi spogli vicino al portale della Cripta)
  function albero(tipo, variante) {
    const g = new T.Group(), v3 = ((variante % 3) + 3) % 3, mat = M('#ffffff', { vertexColors: true });
    if (tipo === 'morto') {
      const tr = new T.Mesh(geoAlberoMorto(v3), mat); tr.castShadow = true; tr.receiveShadow = true; tr.add(new T.Mesh(tr.geometry, matLinea(0.028))); g.add(tr);
      return g;
    }
    const tr = new T.Mesh(geoTronco(tipo, v3), mat); tr.castShadow = true; tr.receiveShadow = true; tr.add(new T.Mesh(tr.geometry, matLinea(0.03))); g.add(tr);
    const ch = geoChioma(tipo, v3);
    const c = new T.Mesh(ch.geo, mat); c.castShadow = true; c.receiveShadow = true; c.add(new T.Mesh(ch.linea, matLinea(0.035))); g.add(c);
    // ciuffi d'erba alla base
    for (let i = 0; i < 5; i++) { const a = rnd(0, PI * 2), d = rnd(0.5, 0.85), e = mesh(new T.IcosahedronGeometry(rnd(0.12, 0.2), 0), M(i % 2 ? '#5fa045' : '#4f8a3a'), { cast: false }); e.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d); e.scale.y = 0.6; g.add(e); }
    return g;
  }

  /* ---------------------------------------------------------------
     EDIFICI: pezzi di architettura in piu' (li usa edificio() in piazza.js)
     --------------------------------------------------------------- */
  // basamento a blocchi di pietra (al posto della lastra unica)
  function basamento(g, w, d, h) {
    const toni = ['#c4b6a6', '#a99a8c'];   // pochi materiali = poche chiamate di disegno per edificio
    const lato = (L, fz, rot) => {
      let x = -L / 2;
      while (x < L / 2 - 0.05) {
        const bw = Math.min(L / 2 - x, rnd(0.45, 0.85)), f = new T.Group(); f.rotation.y = rot; g.add(f);
        f.add(mesh(new T.BoxGeometry(bw - 0.03, h, 0.14), M(toni[(Math.random() * 2) | 0]), { x: x + bw / 2, y: h / 2, z: fz, cast: false }));
        x += bw;
      }
    };
    lato(w + 0.12, d / 2 + 0.06, 0); lato(w + 0.12, d / 2 + 0.06, PI); lato(d + 0.12, w / 2 + 0.06, PI / 2); lato(d + 0.12, w / 2 + 0.06, -PI / 2);
    g.add(mesh(new T.BoxGeometry(w + 0.1, h, d + 0.1), M('#a99a8c'), { y: h / 2, lb: 0.02 }));   // riempimento dietro i blocchi (fa ombra e contorno per tutti)
  }
  // una sola luce calda condivisa da lanterne e finestrelle laterali (si accende la sera con le altre finestre)
  let luce0 = null;
  const luceCalda = () => luce0 || (luce0 = B.Mluce('#ffc062', 1));
  // pietre d'angolo alternate sul piano terra
  function cantonali(g, w, d, y0, y1) {
    const n = Math.floor((y1 - y0) / 0.32);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(c => {
      for (let i = 0; i < n; i++) {
        const lungo = i % 2 === 0, bw = lungo ? 0.5 : 0.32, y = y0 + 0.16 + i * 0.32;
        g.add(mesh(new T.BoxGeometry(bw, 0.28, 0.06), M('#c4b6a6'), { x: c[0] * (w / 2 - bw / 2 + 0.03), y, z: c[1] * (d / 2 + 0.03), cast: false }));
        g.add(mesh(new T.BoxGeometry(0.06, 0.28, lungo ? 0.32 : 0.5), M('#c4b6a6'), { x: c[0] * (w / 2 + 0.03), y, z: c[1] * (d / 2 - (lungo ? 0.16 : 0.25) + 0.03), cast: false }));
      }
    });
  }
  // mensole di legno sotto lo sbalzo del piano alto
  function mensole(g, w, zf, y, legno) {
    const n = Math.max(3, Math.round(w / 0.85));
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + i * w / n, sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(0.3, 0); sh.quadraticCurveTo(0.12, -0.08, 0, -0.32); sh.lineTo(0, 0);
      const ge = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 4 }); ge.rotateY(-PI / 2); ge.translate(0.05, 0, 0);
      g.add(mesh(ge, M(legno), { x, y, z: zf - 0.02, l: 0.01, cast: false }));
    }
  }
  // travature sui lati del piano alto (si vedono dalla camera isometrica)
  function traviLati(g, w, d, y0, h, legno) {
    [-1, 1].forEach(s => {
      const f = new T.Group(); f.position.x = s * (w / 2 + 0.045); f.rotation.y = s * PI / 2; g.add(f);
      const T1 = (L, H, x, y, rz) => { const b = mesh(new T.BoxGeometry(L, H, 0.08), M(legno), { x, y, lb: 0.01, cast: false }); if (rz) b.rotation.z = rz; f.add(b); };
      T1(d + 0.1, 0.15, 0, y0 + 0.08); T1(d + 0.1, 0.15, 0, y0 + h - 0.08);
      [-0.5, -0.17, 0.17, 0.5].forEach(k => T1(0.13, h, k * d, y0 + h / 2));
      T1(0.1, h * 1.15, -0.33 * d, y0 + h / 2, 0.6); T1(0.1, h * 1.15, 0.33 * d, y0 + h / 2, -0.6);
      // finestrella illuminata
      const v = new T.Mesh(new T.PlaneGeometry(0.5, 0.62), luceCalda()); v.position.set(0, y0 + h * 0.55, 0.05); f.add(v);
      f.add(mesh(new T.BoxGeometry(0.66, 0.78, 0.06), M(legno), { y: y0 + h * 0.55, z: 0.02 }));
    });
  }
  /* ---------------------------------------------------------------
     TETTI: coppi di cotto invecchiati o lastre d'ardesia, a corsi sovrapposti (li usano negozi, case, torri)
     --------------------------------------------------------------- */
  const Col = h => new T.Color(h);
  const mixC = (a, b, t) => '#' + Col(a).lerp(Col(b), t).getHexString();
  const tonoC = (a, k) => (k >= 0 ? mixC(a, '#fff6e6', k) : mixC(a, '#2a1f1c', -k));
  // il colore scelto per il tetto resta riconoscibile ma diventa un materiale vero: i caldi sono coppi di cotto, i freddi ardesia della stessa tinta
  function coloreTetto(colore) {
    colore = colore || '#7a3a4a';
    const h = { h: 0, s: 0, l: 0 }; Col(colore).getHSL(h);
    const caldo = h.h < 0.12 || h.h > 0.9;
    const base = caldo ? mixC(mixC(colore, '#a85c3e', 0.55), '#8a7868', 0.14) : '#' + Col('#000').setHSL(h.h, Math.min(0.3, h.s * 0.45), Math.min(0.4, Math.max(0.27, h.l * 1.1))).getHexString();
    return { base, caldo };
  }
  // 4 file diverse di tegole in una sola texture (512x256): ogni corso del tetto ne pesca una a caso e la sposta di lato
  const cacheTetto = {}, cacheMatTetto = {};
  function texTetto(base, ardesia) {
    const kk = base + (ardesia ? 'a' : 'c'); if (cacheTetto[kk]) return cacheTetto[kk];
    const W = 512, H = 256, RH = 64, [cv, x] = B.tela(W, H), R = Math.random;
    x.fillStyle = tonoC(base, -0.66); x.fillRect(0, 0, W, H);
    for (let r = 0; r < 4; r++) {
      const y0 = r * RH;
      x.save(); x.beginPath(); x.rect(0, y0, W, RH); x.clip();
      if (!ardesia) {
        const n = 16, tw = W / n;
        for (let i = 0; i < n; i++) {
          const px = i * tw, q = R();
          x.fillStyle = tonoC(base, -0.45); x.fillRect(px, y0, tw, RH - 8);          // il canale tra due coppi, in ombra
          let col = q < 0.45 ? mixC(base, '#c58a5a', R() * 0.38) : q < 0.8 ? mixC(base, '#74412f', R() * 0.42) : q < 0.93 ? mixC(base, '#d2ab86', R() * 0.42) : mixC(base, '#8c8d76', 0.45);
          col = tonoC(col, (R() - 0.5) * 0.36);
          const fine = RH - 9 - R() * 5, lw = tw - 6.5 - R() * 2, cx = px + tw / 2 + (R() - 0.5) * 2;
          x.beginPath(); x.moveTo(cx - lw / 2, y0); x.lineTo(cx - lw / 2, y0 + fine - 6); x.quadraticCurveTo(cx - lw / 2, y0 + fine, cx, y0 + fine); x.quadraticCurveTo(cx + lw / 2, y0 + fine, cx + lw / 2, y0 + fine - 6); x.lineTo(cx + lw / 2, y0); x.closePath();
          x.fillStyle = col; x.fill();
          x.save(); x.clip();
          const g = x.createLinearGradient(cx - lw / 2, 0, cx + lw / 2, 0);   // il coppo e' tondo: luce su un fianco, ombra sull'altro
          g.addColorStop(0, 'rgba(24,10,8,0.5)'); g.addColorStop(0.3, 'rgba(24,10,8,0)'); g.addColorStop(0.44, 'rgba(255,232,200,0.3)'); g.addColorStop(0.62, 'rgba(255,232,200,0)'); g.addColorStop(1, 'rgba(24,10,8,0.45)');
          x.fillStyle = g; x.fillRect(px - 2, y0, tw + 4, RH);
          x.fillStyle = 'rgba(255,236,208,0.26)'; x.fillRect(px, y0 + fine - 6, tw, 2.5);
          for (let m = 0; m < 3; m++) { x.fillStyle = R() < 0.5 ? 'rgba(30,14,10,0.17)' : 'rgba(255,230,200,0.12)'; x.beginPath(); x.ellipse(cx + (R() - 0.5) * lw, y0 + R() * fine, 2 + R() * 5, 2 + R() * 7, 0, 0, 7); x.fill(); }
          if (R() < 0.24) for (let m = 0; m < 6; m++) { x.fillStyle = R() < 0.5 ? 'rgba(186,192,150,0.55)' : 'rgba(208,186,112,0.5)'; x.beginPath(); x.arc(cx + (R() - 0.5) * lw * 0.8, y0 + R() * fine, 1 + R() * 2.6, 0, 7); x.fill(); }   // licheni
          x.restore();
          x.fillStyle = tonoC(col, -0.42); x.fillRect(cx - lw / 2 + 1, y0 + RH - 8, lw - 2, 8);     // lo spessore della tegola (bordo del corso)
          if (R() < 0.2) { x.fillStyle = 'rgba(66,88,46,0.6)'; x.beginPath(); x.ellipse(px + (R() < 0.5 ? 1 : tw - 1), y0 + RH * 0.5 + R() * RH * 0.3, 3, 5 + R() * 6, 0, 0, 7); x.fill(); }   // muschio nel canale
        }
      } else {
        let px = 0;
        while (px < W) {
          let w = 30 + R() * 22; if (W - px - w < 18) w = W - px;
          const q = R(); let col = q < 0.5 ? mixC(base, '#7d8791', R() * 0.38) : q < 0.86 ? mixC(base, '#56515c', R() * 0.4) : mixC(base, '#7a6652', 0.4);
          col = tonoC(col, (R() - 0.5) * 0.3);
          const fine = RH - 9 - R() * 3.5;
          x.fillStyle = col; x.fillRect(px + 1.3, y0, w - 2.6, fine);
          for (let m = 0; m < 4; m++) { x.fillStyle = R() < 0.5 ? 'rgba(20,18,24,0.12)' : 'rgba(255,255,255,0.07)'; x.fillRect(px + 2 + R() * (w - 6), y0, 1 + R() * 3, fine); }   // colature
          x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(px + 1.3, y0, 1.6, fine); x.fillStyle = 'rgba(255,255,255,0.17)'; x.fillRect(px + 1.3, y0 + fine - 2.4, w - 2.6, 2.4);
          if (R() < 0.16) { const dx = R() < 0.5; x.fillStyle = tonoC(base, -0.66); x.beginPath(); x.moveTo(dx ? px + w : px, y0 + fine + 1); x.lineTo(dx ? px + w - 9 : px + 9, y0 + fine + 1); x.lineTo(dx ? px + w : px, y0 + fine - 8); x.closePath(); x.fill(); }   // angolo scheggiato
          if (R() < 0.22) for (let m = 0; m < 6; m++) { x.fillStyle = R() < 0.5 ? 'rgba(176,186,150,0.5)' : 'rgba(200,182,120,0.42)'; x.beginPath(); x.arc(px + 4 + R() * (w - 8), y0 + R() * fine, 1 + R() * 2.8, 0, 7); x.fill(); }
          if (R() < 0.14) { x.fillStyle = 'rgba(66,88,46,0.5)'; x.beginPath(); x.ellipse(px + R() * w, y0 + fine - 2, 6 + R() * 5, 3, 0, 0, 7); x.fill(); }
          x.fillStyle = tonoC(col, -0.4); x.fillRect(px + 1.3, y0 + RH - 8, w - 2.6, 8);
          px += w;
        }
      }
      // l'ombra del corso di sopra
      const o = x.createLinearGradient(0, y0, 0, y0 + 22); o.addColorStop(0, 'rgba(14,8,8,0.72)'); o.addColorStop(1, 'rgba(14,8,8,0)'); x.fillStyle = o; x.fillRect(0, y0, W, 22);
      x.restore();
    }
    const t = B.tex(cv, true); t.anisotropy = 8; return (cacheTetto[kk] = t);
  }
  // il materiale del tetto di un certo colore (uno solo per colore, lo condividono tutti gli edifici); i vertici portano lo sporco dei corsi
  function matTetto(colore) {
    const ct = coloreTetto(colore), kk = ct.base + (ct.caldo ? 'c' : 'a');
    if (!cacheMatTetto[kk]) { cacheMatTetto[kk] = new T.MeshToonMaterial({ map: texTetto(ct.base, !ct.caldo), vertexColors: true, gradientMap: gm() }); cacheMatTetto[kk].userData.tile = 1; }
    return cacheMatTetto[kk];
  }
  const coloreColmo = colore => tonoC(coloreTetto(colore).base, -0.16);
  /* una falda a corsi sovrapposti. A,B = linea di gronda; C sopra A, D sopra B (C e D possono coincidere: falda a triangolo).
     Non crea mesh: chiama emetti(a,b,c,d, uvA,uvB,uvC,uvD, verso, tinta) per ogni faccia (cosi' la usano sia le case sia i negozi).
     La falda si insella appena al centro, i corsi non sono perfettamente dritti, verso la gronda le tegole sono piu' scure e muschiate. */
  function corsiFalda(A, B2, C2, D, o, rng, emetti) {
    o = o || {};
    const v = () => new T.Vector3();
    const mA = v().addVectors(A, B2).multiplyScalar(0.5), mC = v().addVectors(C2, D).multiplyScalar(0.5), len = mA.distanceTo(mC);
    const n = Math.max(2, Math.round(len / (o.passo || 0.33)));
    const du = v().subVectors(B2, A), largA = du.length(); if (largA < 1e-4) du.subVectors(D, C2); du.normalize();
    const N = v().crossVectors(du, v().subVectors(mC, mA)).normalize(); if (N.y < 0) N.negate();
    const giu = v().subVectors(mA, mC).normalize(), TU = 3.2;
    const larg = Math.max(largA, C2.distanceTo(D)), m = Math.max(1, Math.min(6, Math.round(larg / 1.3)));
    const sella = o.sella === undefined ? Math.min(0.075, 0.013 * larg) : o.sella;
    const G = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, riga = [], a = v().lerpVectors(A, C2, t), b = v().lerpVectors(B2, D, t);
      for (let j = 0; j <= m; j++) {
        const s = j / m, p = v().lerpVectors(a, b, s);
        p.addScaledVector(N, -(sella * Math.sin(PI * s) * (0.3 + 0.7 * Math.sin(PI * t)) + (j > 0 && j < m && i < n ? (rng() - 0.5) * 0.024 : 0)));
        riga.push(p);
      }
      G.push(riga);
    }
    const su = (p, k) => p.clone().addScaledVector(N, k), uu = (p, ou) => (p.x - A.x) * du.x / TU + (p.y - A.y) * du.y / TU + (p.z - A.z) * du.z / TU + ou;
    for (let i = 0; i < n; i++) {
      const t = i / n, sp = (i === 0 ? 0.095 : 0.055) + rng() * 0.024, ou = rng(), v0 = ((rng() * 4) | 0) / 4, vt = v0 + 0.13 / 4, v1 = v0 + 0.247;
      const k = (0.8 + 0.2 * Math.min(1, t * 3.2) + (rng() - 0.5) * 0.13) * (i === n - 1 ? 0.95 : 1), mus = i === 0 ? 0.11 : i === 1 ? 0.05 : 0;
      const tinta = [k * (1 - mus), k, k * (1 - mus * 1.4)], scura = [tinta[0] * 0.78, tinta[1] * 0.78, tinta[2] * 0.78];
      for (let j = 0; j < m; j++) {
        const P0 = G[i][j], P1 = G[i][j + 1], Q0 = G[i + 1][j], Q1 = G[i + 1][j + 1];
        emetti(su(P0, sp), su(P1, sp), su(Q1, 0.008), su(Q0, 0.008), [uu(P0, ou), vt], [uu(P1, ou), vt], [uu(Q1, ou), v1], [uu(Q0, ou), v1], N, tinta);
        emetti(P0, P1, su(P1, sp), su(P0, sp), [uu(P0, ou), v0 + 0.004], [uu(P1, ou), v0 + 0.004], [uu(P1, ou), vt], [uu(P0, ou), vt], giu, scura);
      }
    }
    return { N, du, giu, len, larg: largA };
  }
  // raccoglie le facce in una sola mesh (posizioni, normali, uv, colore dei vertici)
  function Raccolta() {
    const pos = [], nor = [], uv = [], col = [], n = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
    function tri(a, b, c, ua, ub, uc, verso, t) {
      e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); if (n.lengthSq() < 1e-10) return; n.normalize();
      if (verso && n.dot(verso) < 0) { let q = b; b = c; c = q; q = ub; ub = uc; uc = q; n.negate(); }
      [[a, ua], [b, ub], [c, uc]].forEach(q => { pos.push(q[0].x, q[0].y, q[0].z); nor.push(n.x, n.y, n.z); uv.push(q[1][0], q[1][1]); col.push(t[0], t[1], t[2]); });
    }
    return {
      tri, quad(a, b, c, d, ua, ub, uc, ud, verso, t) { tri(a, b, c, ua, ub, uc, verso, t || [1, 1, 1]); tri(a, c, d, ua, uc, ud, verso, t || [1, 1, 1]); },
      mesh(mat) {
        const ge = new T.BufferGeometry();
        ge.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); ge.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
        ge.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); ge.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
        const m = new T.Mesh(ge, mat); m.castShadow = true; m.receiveShadow = true; return m;
      }
    };
  }
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  // fila di coppi di colmo tra due punti (pezzi un po' diversi, come quelli murati a mano)
  const qC = new T.Quaternion(), asseY = new T.Vector3(0, 1, 0);
  function colmoCoppi(g, a, b, mat, r) {
    const d = new T.Vector3().subVectors(b, a), len = d.length(), n = Math.max(1, Math.round(len / 0.46)); d.normalize(); qC.setFromUnitVectors(asseY, d);
    const geo = [0, 1].map(k => new T.CylinderGeometry((r || 0.15) * (1 + k * 0.1), (r || 0.15) * (1.08 + k * 0.1), len / n + 0.05, 7));
    for (let i = 0; i < n; i++) { const c = mesh(geo[i % 2], mat, { cast: false }); c.position.copy(a).addScaledVector(d, (i + 0.5) * len / n); c.quaternion.copy(qC); g.add(c); }
  }
  // tetto a due falde dei negozi: corsi di tegole, colmo di coppi, tavolato, travetti che sporgono in gronda, grondaia, tavole di bordo
  function tettoTegole(g, o) {
    // o: { WR, s, rh, H, colore }
    const hyp = Math.hypot(o.s, o.rh), beta = Math.atan2(o.rh, o.s), Ls = hyp + 0.12, cb = o.s / hyp, sb = o.rh / hyp, yR = o.H + o.rh + 0.07, X = o.WR / 2;
    const R = Raccolta(), legno = M('#4a3324'), legnoCh = M('#5e4029');
    [1, -1].forEach(sg => {
      const ye = yR - Ls * sb, ze = sg * Ls * cb;
      corsiFalda(V3(-X - 0.02, ye, ze), V3(X + 0.02, ye, ze), V3(-X - 0.02, yR, 0), V3(X + 0.02, yR, 0), { passo: 0.34 }, Math.random, R.quad);
      const falda = new T.Group(); falda.position.set(0, o.H + o.rh + 0.05, 0); falda.rotation.x = sg * beta; g.add(falda);
      falda.add(mesh(new T.BoxGeometry(o.WR, 0.07, Ls), M('#3a271b'), { y: -0.17, z: sg * Ls / 2, cast: true }));       // tavolato sotto le tegole
      const nt = Math.max(4, Math.round(o.WR / 0.62)), gt = new T.BoxGeometry(0.1, 0.13, 0.62);
      for (let i = 0; i <= nt; i++) falda.add(mesh(gt, legnoCh, { x: -X + 0.12 + i * (o.WR - 0.24) / nt, y: -0.27, z: sg * (Ls - 0.27), cast: false }));   // teste dei travetti
      const gr = mesh(new T.CylinderGeometry(0.075, 0.075, o.WR + 0.1, 6), M('#514a44'), { y: -0.1, z: sg * (Ls + 0.06), cast: false }); gr.rotation.z = PI / 2; falda.add(gr);   // grondaia
    });
    g.add(R.mesh(matTetto(o.colore)));
    colmoCoppi(g, V3(-X - 0.07, yR + 0.07, 0), V3(X + 0.07, yR + 0.07, 0), M(coloreColmo(o.colore)), 0.15);
    // tavole di bordo sulle due testate
    [-1, 1].forEach(sx => [1, -1].forEach(sg => {
      const b = mesh(new T.BoxGeometry(0.08, 0.2, Ls + 0.05), legno, { lb: 0.01 });
      b.position.set(sx * (o.WR / 2 + 0.03), o.H + o.rh / 2 + 0.04, sg * o.s / 2); b.rotation.x = sg * beta; g.add(b);
    }));
  }
  // tetto a quattro falde (torri delle mura, abbaini): a = mezzo lato in gronda, h = altezza, y = quota della gronda
  function tettoPadiglione(g, o) {
    const a = o.a, az = o.az === undefined ? a : o.az, y = o.y || 0, R = Raccolta(), ap = V3(o.x || 0, y + o.h, o.z || 0);
    const E = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(c => V3((o.x || 0) + c[0] * a, y, (o.z || 0) + c[1] * az));
    for (let i = 0; i < 4; i++) corsiFalda(E[i], E[(i + 1) % 4], ap, ap, { passo: o.passo || 0.34, sella: 0.02 }, Math.random, R.quad);
    g.add(R.mesh(matTetto(o.colore)));
    const mc = M(coloreColmo(o.colore));
    E.forEach(e => colmoCoppi(g, e.clone().setY(e.y + 0.05), ap.clone().setY(ap.y + 0.03), mc, o.r || 0.1));
    g.add(mesh(new T.BoxGeometry(2 * a - 0.06, 0.07, 2 * az - 0.06), M('#3a271b'), { x: o.x || 0, y: y - 0.03, z: o.z || 0, cast: false }));   // tavolato (da sotto non si vede attraverso)
  }

  /* ---------------------------------------------------------------
     MURI: pietra squadrata a corsi (mura e torri) e superfici con la texture "a metri"
     --------------------------------------------------------------- */
  function texMuro(base) {
    const S = 512, n = 7, rh = S / n, [cv, x] = B.tela(S, S), R = Math.random;
    x.fillStyle = mixC(base, '#2e2622', 0.62); x.fillRect(0, 0, S, S);
    for (let r = 0; r < n; r++) {
      const ws = []; let tot = 0; while (tot < S) { const w = 56 + R() * 90; ws.push(w); tot += w; }
      const k = S / tot; let px = R() * 60;
      ws.forEach(w0 => {
        const w = w0 * k, col = tonoC(mixC(base, R() < 0.5 ? '#b3a48c' : '#8b8d92', R() * 0.26), (R() - 0.5) * 0.26), mac = [];
        for (let i = 0; i < 7; i++) mac.push([R(), R(), 2 + R() * 7, R() < 0.55]);
        const musc = R() < 0.1 ? R() : -1;
        [0, -S].forEach(dx => {
          const X = px + dx + 1.8, Y = r * rh + 1.8, W = w - 3.6, H = rh - 3.6; if (X > S || X + W < 0) return;
          x.save(); B.rr(x, X, Y, W, H, 4); x.clip(); x.fillStyle = col; x.fillRect(X, Y, W, H);
          mac.forEach(q => { x.fillStyle = q[3] ? 'rgba(52,42,36,0.13)' : 'rgba(255,250,238,0.11)'; x.beginPath(); x.ellipse(X + q[0] * W, Y + q[1] * H, q[2] * 1.6, q[2], 0, 0, 7); x.fill(); });
          x.fillStyle = 'rgba(255,248,232,0.2)'; x.fillRect(X, Y, W, 2.5); x.fillStyle = 'rgba(36,26,22,0.3)'; x.fillRect(X, Y + H - 3.5, W, 3.5);
          x.lineWidth = 4; x.strokeStyle = 'rgba(40,30,26,0.16)'; B.rr(x, X, Y, W, H, 4); x.stroke();
          if (musc >= 0) { x.fillStyle = 'rgba(84,100,58,0.4)'; x.beginPath(); x.ellipse(X + musc * W, Y + H, 14, 6, 0, 0, 7); x.fill(); }
          x.restore();
        });
        px += w;
      });
    }
    // colature scure dall'alto (l'acqua che scende negli anni)
    for (let i = 0; i < 9; i++) { const px = R() * S, w = 8 + R() * 22, g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(34,28,26,0.16)'); g.addColorStop(1, 'rgba(34,28,26,0)'); x.fillStyle = g; x.fillRect(px, 0, w, S); x.fillRect(px - S, 0, w, S); }
    B.macchie(x, S, 10, 50, 150, 0.1);
    return B.tex(cv, true);
  }
  const cacheSup = {};
  // materiale con texture, uno per chiave (colore dei vertici acceso: lo usa scatolaUV per scurire il piede dei muri)
  function matSuperficie(chiave, fn) { return cacheSup[chiave] || (cacheSup[chiave] = new T.MeshToonMaterial({ map: fn(), vertexColors: true, gradientMap: gm() })); }
  const matMuro = base => matSuperficie('muro' + base, () => texMuro(base));
  // scatola con le uv in metri (tile = quanti metri copre la texture) e il piede piu' scuro (ao: 0 = niente, 0.3 = ombra finta dove il muro tocca terra)
  function scatolaUV(w, h, d, tile, ao) {
    const ge = new T.BoxGeometry(w, h, d), uv = ge.attributes.uv, p = ge.attributes.position, col = new Float32Array(p.count * 3), ou = Math.random(), ov = Math.random();
    for (let i = 0; i < uv.count; i++) {
      const f = Math.floor(i / 4), su = f < 2 ? d : w, sv = f === 2 || f === 3 ? d : h;
      uv.setXY(i, uv.getX(i) * su / tile + ou, uv.getY(i) * sv / tile + ov);
      const k = p.getY(i) < 0 ? 1 - (ao || 0) : 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
    }
    ge.setAttribute('color', new T.BufferAttribute(col, 3));
    return ge;
  }

  /* ---------------------------------------------------------------
     LUCE E OMBRA FINTE A TERRA (costano pochissimo): l'ombra dove i muri toccano il selciato e la luce calda che esce da porte e vetrine la sera
     --------------------------------------------------------------- */
  let _matOmbra = null, _matLuceTerra = null;
  function matOmbraBase() { return _matOmbra || (_matOmbra = new T.MeshBasicMaterial({ color: 0x140e12, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); }
  function matLuceTerra() {
    if (!_matLuceTerra) { _matLuceTerra = new T.MeshBasicMaterial({ map: B.texAlone('rgba(255,196,120,0.95)'), color: 0xb87a3c, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }); _matLuceTerra.userData.forza = 1; }
    return _matLuceTerra;
  }
  // una sola mesh con l'alone scuro attorno alla base di ogni edificio. lista: [{ x, z, w, d }] (misure lungo x e z del mondo)
  function ombreBase(lista, largo, forza) {
    largo = largo || 1.3; forza = forza === undefined ? 0.5 : forza;
    const pos = [], col = [], idx = []; let nv = 0;
    lista.forEach(e => {
      const xs = [e.x - e.w / 2 - largo, e.x - e.w / 2 + 0.15, e.x + e.w / 2 - 0.15, e.x + e.w / 2 + largo], zs = [e.z - e.d / 2 - largo, e.z - e.d / 2 + 0.15, e.z + e.d / 2 - 0.15, e.z + e.d / 2 + largo];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { pos.push(xs[i], 0.03, zs[j]); const dentro = i > 0 && i < 3 && j > 0 && j < 3; col.push(1, 1, 1, dentro ? forza : 0); }
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if (i === 1 && j === 1) continue; const a = nv + j * 4 + i, b = a + 1, c = a + 4, d = c + 1; idx.push(a, c, b, b, c, d); }
      nv += 16;
    });
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); ge.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 4)); ge.setIndex(idx); ge.computeBoundingSphere();
    const m = new T.Mesh(ge, matOmbraBase()); m.renderOrder = 1; m.userData.vivo = true; return m;
  }
  // la luce che esce da porte e vetrine e si allunga sul selciato. lista: [{ x, z, rot, w, d }] (x,z = centro dell'edificio, rot = dove guarda la facciata)
  function luciFacciata(lista) {
    const n = lista.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
    lista.forEach((e, i) => {
      const sn = Math.sin(e.rot || 0), cs = Math.cos(e.rot || 0), hw = Math.min(e.w * 0.5 + 0.4, 3.6), p0 = e.d / 2 - 0.5, p1 = e.d / 2 + 3.4;
      const P = (lx, lz) => [e.x + lx * cs + lz * sn, 0.04, e.z - lx * sn + lz * cs];
      pos.set([].concat(P(-hw, p0), P(hw, p0), P(hw, p1), P(-hw, p1)), i * 12); uv.set([0, 0.5, 1, 0.5, 1, 1, 0, 1], i * 8);   // mezza macchia: piu' forte contro il muro
      idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
    });
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeBoundingSphere();
    const m = new T.Mesh(ge, matLuceTerra()); m.renderOrder = 2; m.userData.vivo = true; return m;
  }

  // lanterna a muro accanto alla porta
  function lanterna(g, x, y, z) {
    const fer = M('#2c2431');
    g.add(mesh(new T.BoxGeometry(0.06, 0.06, 0.3), fer, { x, y: y + 0.28, z: z + 0.15, cast: false }));
    const lan = new T.Mesh(new T.BoxGeometry(0.2, 0.3, 0.2), luceCalda()); lan.position.set(x, y, z + 0.3); g.add(lan);
    g.add(mesh(new T.ConeGeometry(0.17, 0.14, 4), fer, { x, y: y + 0.22, z: z + 0.3, cast: false }));
    g.add(mesh(new T.BoxGeometry(0.24, 0.04, 0.24), fer, { x, y: y - 0.16, z: z + 0.3, cast: false }));
  }
  // vasi con piante davanti alle porte: coccio tornito con l'orlo e la fascia, un cespuglietto e tre fiori
  let pezziVaso = null;
  function vaso(g, x, z, col) {
    if (!pezziVaso) pezziVaso = {
      coccio: new T.LatheGeometry([[0, 0], [0.15, 0], [0.165, 0.04], [0.19, 0.12], [0.245, 0.27], [0.235, 0.36], [0.2, 0.42], [0.255, 0.44], [0.255, 0.5], [0.2, 0.5], [0.19, 0.46], [0, 0.46]].map(q => new T.Vector2(q[0], q[1])), 10),
      fascia: new T.CylinderGeometry(0.252, 0.246, 0.05, 10, 1, true), fiore: new T.IcosahedronGeometry(0.06, 0)
    };
    const P = pezziVaso, v = Math.abs(Math.round(x * 7 + z * 3));
    g.add(mesh(P.coccio, M(col || '#c8704f'), { x, z, l: 0.015 }));
    g.add(mesh(P.fascia, M('#e9d9b8'), { x, y: 0.3, z, cast: false }));
    const c = cespuglio(v); c.position.set(x, 0.44, z); c.scale.setScalar(0.44); c.rotation.y = v * 1.3; g.add(c);
    const tinte = ['#f4c14e', '#e8647c', '#f6efe6'];
    for (let k = 0; k < 3; k++) { const a = v + k * 2.1; g.add(mesh(P.fiore, M(tinte[(v + k) % 3]), { x: x + Math.cos(a) * 0.17, y: 0.66 + (k % 2) * 0.06, z: z + Math.sin(a) * 0.17, cast: false })); }
  }

  /* ---------------------------------------------------------------
     LUCI A TERRA: le pozze di luce dei lampioni in UNA sola mesh (una sola chiamata di disegno)
     --------------------------------------------------------------- */
  function pozzeDiLuce(punti, r) {
    const n = punti.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
    punti.forEach((p, i) => {
      const y = (p.y0 || 0) + 0.035;
      pos.set([p.x - r, y, p.z - r, p.x + r, y, p.z - r, p.x + r, y, p.z + r, p.x - r, y, p.z + r], i * 12);
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
      idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
    });
    const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeBoundingSphere();
    const m = new T.Mesh(ge, new T.MeshBasicMaterial({ map: B.texAlone('rgba(255,200,120,0.9)'), color: 0xc08040, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    m.renderOrder = 2; m.userData.vivo = true; return m;
  }

  B.PM = { texSelciatoPietra, suolo, discoAnelli, fontana, albero, cespuglio, basamento, cantonali, mensole, traviLati, tettoTegole, tettoPadiglione, corsiFalda, coloreTetto, coloreColmo, matTetto, texTetto, colmoCoppi, ombreBase, luciFacciata, matLuceTerra, texMuro, matMuro, matSuperficie, scatolaUV, lanterna, vaso, pozzeDiLuce, tornio, matLinea };
})();
