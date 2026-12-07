/* =====================================================================
   THE BORG - MATERIALI VERI (dicembre 2026, B3.Vero)
   Boris: "voglio le case fatte bene e la ruota panoramica, grafica da top tier, tutto iper realistico".
   Qui ci sono i pezzi in comune fra le case vere (case-vere.js) e la ruota panoramica vera (ruota-vera.js):
   - un AMBIENTE a 360 gradi (cielo, orizzonte di palazzi con le finestre accese, sole o luna, neon viola)
     disegnato in una piccola scena a parte e fotografato UNA volta per atmosfera in un cubo da 128 px:
     i materiali fisici (metallo, vetro, legno lucido) ci si riflettono. Costa zero durante il gioco.
   - materiali fisici (MeshStandardMaterial: ruvidita', metallo, rilievo) con texture disegnate da codice,
     fatte una volta e condivise (512 px): cemento a lastre, doghe di legno, mattoni lunghi, travertino,
     lamiera aggraffata, granito, ghiaia, pannelli solari.
   - FINESTRE CON LA STANZA DENTRO (interior mapping, come nei giochi di citta' grandi): un solo shader
     disegna dietro ogni vetro una stanza vera in prospettiva (pavimento di legno, pareti, soffitto con la
     lampada, divano o libreria o cucina, tende e tapparelle) e sopra il riflesso del cielo col vetro che
     specchia di piu' guardato di sbieco. Le luci si accendono la sera, qualche TV sfarfalla.
     Ogni casa mette tutte le sue finestre in UNA mesh (una chiamata di disegno).
   Le UV dei pezzi sono "a misura di metro" (uvMetri): la texture non si stira sui pezzi lunghi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, CFG = B.CFG;
  const PI = Math.PI;

  /* ---------- numeri a caso ripetibili ---------- */
  function semi(s) { s = (s >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  /* =====================================================================
     AMBIENTE A 360 GRADI (per i riflessi)
     ===================================================================== */
  const RT = new T.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  const ENV = RT.texture;                       // sempre lo stesso oggetto: i materiali copiati (trasparenza degli edifici) restano collegati
  const camCubo = new T.CubeCamera(0.5, 200, RT);
  const scenaEnv = new T.Scene();
  const uCielo = { alto: { value: new T.Color('#0b0622') }, basso: { value: new T.Color('#3a1d6e') }, terra: { value: new T.Color('#1a1426') }, sole: { value: new T.Vector3(0.4, 0.7, 0.5) }, soleCol: { value: new T.Color('#ffffff') }, soleK: { value: 1 } };
  scenaEnv.add(new T.Mesh(new T.SphereGeometry(100, 32, 16), new T.ShaderMaterial({
    uniforms: uCielo, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 alto, basso, terra, soleCol, sole; uniform float soleK; varying vec3 vD;',
      'void main(){ vec3 d = normalize(vD); float h = d.y;',
      ' vec3 c = h > 0.0 ? mix(basso, alto, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(basso * 0.55, terra, clamp(-h * 4.0, 0.0, 1.0));',
      ' float s = max(dot(d, normalize(sole)), 0.0);',
      ' c += soleCol * (pow(s, 900.0) * 14.0 + pow(s, 40.0) * 0.6 + pow(s, 6.0) * 0.18) * soleK;',
      ' gl_FragColor = vec4(c, 1.0); }'
    ].join('\n')
  })));
  // orizzonte di palazzi: una fascia (cilindro visto da dentro) con sagome, finestre accese e strisce viola
  const texOrizz = {};
  function texOrizzonte(notte) {
    const k = notte ? 'n' : 'g'; if (texOrizz[k]) return texOrizz[k];
    const [cv, x] = B.tela(1024, 128), rng = semi(notte ? 91 : 92);
    x.clearRect(0, 0, 1024, 128);
    let px = 0;
    while (px < 1024) {
      const w = 30 + rng() * 70, h = 40 + rng() * 80, top = 128 - h, tono = notte ? 14 + rng() * 14 : 120 + rng() * 70;
      x.fillStyle = notte ? 'rgb(' + (tono + 6) + ',' + tono + ',' + (tono + 18) + ')' : 'rgb(' + tono + ',' + (tono - 4) + ',' + (tono - 10) + ')';
      x.fillRect(px, top, w, h);
      for (let yy = top + 6; yy < 122; yy += 9) for (let xx = px + 4; xx < px + w - 6; xx += 8) {
        if (notte) { if (rng() < 0.45) { x.fillStyle = rng() < 0.8 ? 'rgba(255,196,120,0.95)' : 'rgba(170,140,255,0.95)'; x.fillRect(xx, yy, 4, 5); } }
        else { x.fillStyle = 'rgba(70,90,120,0.55)'; x.fillRect(xx, yy, 4, 5); }
      }
      if (notte && rng() < 0.35) { x.fillStyle = 'rgba(160,100,255,1)'; x.fillRect(px, top, w, 2); }
      px += w + rng() * 6;
    }
    const t = new T.CanvasTexture(cv); t.wrapS = T.RepeatWrapping; t.repeat.set(2, 1); texOrizz[k] = t; return t;
  }
  const fascia = new T.Mesh(new T.CylinderGeometry(60, 60, 26, 48, 1, true), new T.MeshBasicMaterial({ side: T.BackSide, transparent: true, depthWrite: false }));
  fascia.position.y = 6; scenaEnv.add(fascia);
  // la piazza sotto (pavimento chiaro che rimanda luce)
  const pavEnv = new T.Mesh(new T.CircleGeometry(60, 32), new T.MeshBasicMaterial({ color: 0x777777 }));
  pavEnv.rotation.x = -PI / 2; pavEnv.position.y = -3; scenaEnv.add(pavEnv);

  let envPronto = false, atmEnv = 'notte', versioneEnv = 0;
  const stato = { notte: 1, sera: 1, giorno: 0, nome: 'notte' };
  function disegnaEnv(renderer) {
    if (!renderer) return false;
    const a = CFG.atmosfere[atmEnv] || CFG.atmosfere.notte;
    uCielo.alto.value.set(a.cieloAlto); uCielo.basso.value.set(a.cieloBasso);
    uCielo.terra.value.setHex(a.hemiTerra).multiplyScalar(0.5);
    const sd = a.soleDir || [-10, 15, -5]; uCielo.sole.value.set(sd[0], sd[1], sd[2]).normalize();
    uCielo.soleCol.value.setHex(a.sole); uCielo.soleK.value = atmEnv === 'notte' ? 0.25 : 1;
    const notte = atmEnv !== 'giorno';
    fascia.material.map = texOrizzonte(notte); fascia.material.needsUpdate = true;
    pavEnv.material.color.setHex(atmEnv === 'giorno' ? 0x9a948a : atmEnv === 'tramonto' ? 0x6a5048 : 0x2c2238);
    const ombre = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    const rtPrima = renderer.getRenderTarget();
    camCubo.update(renderer, scenaEnv);
    renderer.setRenderTarget(rtPrima); renderer.shadowMap.autoUpdate = ombre;
    ENV.needsPMREMUpdate = true;
    envPronto = true; versioneEnv++;
    return true;
  }

  /* materiali fisici registrati: la forza del riflesso segue l'atmosfera */
  const fisici = [];
  // quanta luce danno le finestre accese, le lampade e il riflesso (giorno / tramonto / notte)
  const LIVELLI = { giorno: { env: 1.0, notte: 0, sera: 0 }, tramonto: { env: 0.85, notte: 0.55, sera: 1 }, notte: { env: 0.75, notte: 1, sera: 1 } };
  function atmosfera(nome, renderer) {
    const a = CFG.atmosfere[nome]; if (!a) return;
    atmEnv = nome; stato.nome = nome;
    const L = LIVELLI[nome] || LIVELLI.notte;
    stato.notte = L.notte; stato.sera = L.sera; stato.giorno = nome === 'giorno' ? 1 : 0;
    fisici.forEach(m => { m.envMapIntensity = (m.userData.envK || 1) * L.env; });
    U.uNotte.value = L.notte; U.uGiorno.value = stato.giorno;
    U.uAmb.value.setHex(a.hemiCielo).multiplyScalar(a.hemi).add(new T.Color(a.sole).multiplyScalar(a.soleInt * 0.6));
    if (!disegnaEnv(renderer || (B.app && B.app.renderer))) envPronto = false;
  }
  // se l'atmosfera arriva prima del renderer, l'ambiente si disegna al primo fotogramma di una finestra
  function assicura(renderer) { if (!envPronto) disegnaEnv(renderer); }

  /* =====================================================================
     TEXTURE DISEGNATE DA CODICE (512 px, fatte una volta)
     ogni texture da' colore (map), rilievo (normalMap) e ruvidita' (roughnessMap)
     ===================================================================== */
  const cache = {};
  const una = (k, fn) => cache[k] || (cache[k] = fn());
  function normaleDa(alt, forza) {
    const w = alt.width, h = alt.height, src = alt.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * forza, dy = (H(x, y + 1) - H(x, y - 1)) * forza, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      out[i] = (-dx / l * 0.5 + 0.5) * 255; out[i + 1] = (dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = 255;
    }
    const t = new T.DataTexture(out, w, h, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  function canvasTex(cv, srgb) { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.encoding = T.sRGBEncoding; return t; }
  // rumore morbido (macchie) su un canvas: per sporco, umidita', variazioni di tono
  function macchie(x, S, n, r0, r1, a, rng, chiaro) {
    for (let i = 0; i < n; i++) {
      const cx = rng() * S, cy = rng() * S, r = r0 + rng() * (r1 - r0), g = x.createRadialGradient(cx, cy, 0, cx, cy, r), c = chiaro && rng() < 0.5 ? '255,255,255' : '0,0,0';
      g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
      x.fillStyle = g;
      [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]].forEach(o => { x.save(); x.translate(o[0], o[1]); x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); });
    }
  }
  function grana(x, S, n, a, rng) {
    for (let i = 0; i < n; i++) { x.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')'; x.fillRect(rng() * S, rng() * S, 1 + rng() * 2, 1 + rng() * 2); }
  }
  // set = { map, normalMap, roughnessMap, metri } (metri = quanti metri copre una ripetizione)
  const TEX = {
    // cemento a lastre grandi (1,2 x 0,6 m), fughe sottili, velature e piccoli fori
    cemento: () => una('cemento', () => {
      const S = 512, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(11);
      x.fillStyle = '#d9d6d0'; x.fillRect(0, 0, S, S); hx.fillStyle = '#bbb'; hx.fillRect(0, 0, S, S); rx.fillStyle = 'rgb(0,200,0)'; rx.fillRect(0, 0, S, S);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
        const v = (rng() - 0.5) * 16, X = c * 256, Y = r * 128; x.fillStyle = 'rgb(' + (217 + v) + ',' + (214 + v) + ',' + (208 + v) + ')'; x.fillRect(X + 2, Y + 2, 252, 124);
      }
      macchie(x, S, 40, 20, 90, 0.05, rng, true); grana(x, S, 9000, 0.05, rng);
      for (let i = 0; i < 260; i++) { const px = rng() * S, py = rng() * S; x.fillStyle = 'rgba(60,55,50,0.35)'; x.beginPath(); x.arc(px, py, 0.6 + rng() * 1.2, 0, 7); x.fill(); hx.fillStyle = '#888'; hx.fillRect(px - 1, py - 1, 2, 2); }
      // fughe
      x.fillStyle = 'rgba(70,66,62,0.85)'; hx.fillStyle = '#222';
      for (let r = 0; r <= 4; r++) { x.fillRect(0, r * 128 - 2, S, 3); hx.fillRect(0, r * 128 - 2, S, 4); }
      for (let c = 0; c <= 2; c++) { x.fillRect(c * 256 - 2, 0, 3, S); hx.fillRect(c * 256 - 2, 0, 4, S); }
      // colature sotto le fughe orizzontali (pioggia)
      for (let i = 0; i < 30; i++) { const px = rng() * S, py = ((rng() * 4) | 0) * 128 + 2, g = x.createLinearGradient(0, py, 0, py + 60); g.addColorStop(0, 'rgba(80,74,68,0.18)'); g.addColorStop(1, 'rgba(80,74,68,0)'); x.fillStyle = g; x.fillRect(px, py, 2 + rng() * 6, 60); }
      macchie(rx, S, 50, 20, 80, 0.12, rng, true); rx.fillStyle = 'rgb(0,255,0)'; for (let r = 0; r <= 4; r++) rx.fillRect(0, r * 128 - 2, S, 4);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 2.2), roughnessMap: canvasTex(rc), metri: [2.4, 2.4] };
    }),
    // doghe verticali di legno (larice/rovere), venature, nodi e fughe d'ombra
    legno: () => una('legno', () => {
      const S = 512, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(23), N = 8, dw = S / N;
      rx.fillStyle = 'rgb(0,150,0)'; rx.fillRect(0, 0, S, S);
      for (let i = 0; i < N; i++) {
        const X = i * dw, b = [[164, 112, 72], [176, 122, 80], [150, 100, 64], [184, 132, 88], [158, 108, 70]][(rng() * 5) | 0], v = (rng() - 0.5) * 18;
        x.fillStyle = 'rgb(' + (b[0] + v) + ',' + (b[1] + v) + ',' + (b[2] + v) + ')'; x.fillRect(X, 0, dw, S);
        // venature: linee leggermente ondulate lungo la doga
        for (let k = 0; k < 22; k++) {
          const ox = X + 3 + rng() * (dw - 6), sc = rng() < 0.5; x.strokeStyle = sc ? 'rgba(90,55,30,' + (0.12 + rng() * 0.2) + ')' : 'rgba(230,190,140,' + (0.08 + rng() * 0.12) + ')'; x.lineWidth = 0.6 + rng() * 1.4;
          x.beginPath(); for (let y = 0; y <= S; y += 16) { const xx = ox + Math.sin(y * 0.02 + k) * 1.6 + Math.sin(y * 0.007 + i) * 2.2; if (y === 0) x.moveTo(xx, y); else x.lineTo(xx, y); } x.stroke();
        }
        if (rng() < 0.6) { const ny = rng() * S, nx = X + dw * (0.3 + rng() * 0.4); const g = x.createRadialGradient(nx, ny, 0, nx, ny, 6); g.addColorStop(0, 'rgba(70,40,20,0.7)'); g.addColorStop(1, 'rgba(70,40,20,0)'); x.fillStyle = g; x.fillRect(nx - 8, ny - 10, 16, 20); }
        hx.fillStyle = '#d0d0d0'; hx.fillRect(X + 4, 0, dw - 8, S); hx.fillStyle = '#202020'; hx.fillRect(X, 0, 4, S); hx.fillStyle = '#909090'; hx.fillRect(X + dw - 4, 0, 4, S);
        x.fillStyle = 'rgba(30,18,10,0.85)'; x.fillRect(X, 0, 3, S);
        rx.fillStyle = 'rgb(0,' + (120 + rng() * 60 | 0) + ',0)'; rx.fillRect(X + 3, 0, dw - 3, S);
      }
      macchie(x, S, 14, 30, 120, 0.06, rng, false);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 3.0), roughnessMap: canvasTex(rc), metri: [1.2, 2.4] };
    }),
    // mattoni lunghi (stile nordico), giunti incassati
    mattone: () => una('mattone', () => {
      const S = 512, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(37), R = 16, rh = S / R;
      x.fillStyle = '#9a948c'; x.fillRect(0, 0, S, S); hx.fillStyle = '#202020'; hx.fillRect(0, 0, S, S); rx.fillStyle = 'rgb(0,240,0)'; rx.fillRect(0, 0, S, S);
      for (let r = 0; r < R; r++) {
        let px = (r % 2) * 64 - 128;
        while (px < S) {
          const w = 128, toni = [[112, 98, 90], [128, 110, 98], [98, 88, 84], [140, 120, 104], [118, 104, 96], [150, 130, 112]], b = toni[(rng() * toni.length) | 0], v = (rng() - 0.5) * 10;
          [px, px - S, px + S].forEach(X => {
            if (X + w < 0 || X > S) return;
            x.fillStyle = 'rgb(' + (b[0] + v) + ',' + (b[1] + v) + ',' + (b[2] + v) + ')'; x.fillRect(X + 2, r * rh + 2, w - 4, rh - 4);
            hx.fillStyle = '#c8c8c8'; hx.fillRect(X + 3, r * rh + 3, w - 6, rh - 6);
            rx.fillStyle = 'rgb(0,' + (170 + rng() * 60 | 0) + ',0)'; rx.fillRect(X + 2, r * rh + 2, w - 4, rh - 4);
          });
          px += w;
        }
      }
      grana(x, S, 12000, 0.06, rng); macchie(x, S, 20, 30, 90, 0.07, rng, true);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 2.6), roughnessMap: canvasTex(rc), metri: [2.4, 1.6] };
    }),
    // travertino a corsi orizzontali, pori e venature
    pietra: () => una('pietra', () => {
      const S = 512, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(53), R = 4, rh = S / R;
      x.fillStyle = '#cbbfae'; x.fillRect(0, 0, S, S); hx.fillStyle = '#bbbbbb'; hx.fillRect(0, 0, S, S); rx.fillStyle = 'rgb(0,170,0)'; rx.fillRect(0, 0, S, S);
      for (let r = 0; r < R; r++) {
        let px = (r % 2) * 120 - 200;
        while (px < S) {
          const w = 160 + rng() * 120, v = (rng() - 0.5) * 22;
          [px, px - S, px + S].forEach(X => {
            if (X + w < 0 || X > S) return;
            x.fillStyle = 'rgb(' + (214 + v) + ',' + (202 + v) + ',' + (184 + v) + ')'; x.fillRect(X + 2, r * rh + 2, w - 4, rh - 4);
            for (let k = 0; k < 10; k++) { x.strokeStyle = 'rgba(160,140,110,' + (0.08 + rng() * 0.12) + ')'; x.lineWidth = 1 + rng() * 3; const yy = r * rh + 8 + rng() * (rh - 16); x.beginPath(); x.moveTo(X, yy); for (let q = 0; q <= w; q += 20) x.lineTo(X + q, yy + Math.sin(q * 0.03 + k) * 3); x.stroke(); }
          });
          px += w;
        }
      }
      for (let i = 0; i < 700; i++) { const px = rng() * S, py = rng() * S, l = 1 + rng() * 5; x.fillStyle = 'rgba(120,104,84,0.45)'; x.fillRect(px, py, l, 1 + rng()); hx.fillStyle = '#707070'; hx.fillRect(px, py, l, 2); }
      x.fillStyle = 'rgba(120,108,94,0.9)'; hx.fillStyle = '#303030';
      for (let r = 0; r <= R; r++) { x.fillRect(0, r * rh - 1, S, 3); hx.fillRect(0, r * rh - 1, S, 3); }
      grana(x, S, 8000, 0.05, rng); macchie(rx, S, 30, 20, 70, 0.1, rng, true);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 2.0), roughnessMap: canvasTex(rc), metri: [2.4, 2.0] };
    }),
    // lamiera aggraffata (zinco-titanio grigio antracite): nervature verticali ogni 50 cm
    lamiera: () => una('lamiera', () => {
      const S = 256, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(67);
      x.fillStyle = '#4d4f55'; x.fillRect(0, 0, S, S); hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S); rx.fillStyle = 'rgb(0,110,0)'; rx.fillRect(0, 0, S, S);
      for (let i = 0; i < 4; i++) {
        const X = i * 64, v = (rng() - 0.5) * 8; x.fillStyle = 'rgb(' + (78 + v) + ',' + (80 + v) + ',' + (86 + v) + ')'; x.fillRect(X + 4, 0, 58, S);
        const g = hx.createLinearGradient(X, 0, X + 6, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#808080'); hx.fillStyle = g; hx.fillRect(X, 0, 6, S);
        x.fillStyle = 'rgba(200,205,215,0.35)'; x.fillRect(X + 1, 0, 2, S); x.fillStyle = 'rgba(0,0,0,0.4)'; x.fillRect(X + 3, 0, 2, S);
      }
      macchie(x, S, 12, 10, 50, 0.05, rng, true); macchie(rx, S, 20, 10, 40, 0.1, rng, true);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 3.5), roughnessMap: canvasTex(rc), metri: [2.0, 2.0] };
    }),
    // granito scuro fiammato (zoccolo, gradini)
    granito: () => una('granito', () => {
      const S = 256, [cv, x] = B.tela(S, S), [rc, rx] = B.tela(S, S), rng = semi(71);
      x.fillStyle = '#4a4850'; x.fillRect(0, 0, S, S); rx.fillStyle = 'rgb(0,190,0)'; rx.fillRect(0, 0, S, S);
      for (let i = 0; i < 9000; i++) { const c = rng(); x.fillStyle = c < 0.4 ? 'rgba(30,28,34,0.8)' : c < 0.8 ? 'rgba(110,106,112,0.6)' : 'rgba(200,196,190,0.6)'; x.fillRect(rng() * S, rng() * S, 1 + rng() * 2, 1 + rng() * 2); }
      grana(rx, S, 5000, 0.2, rng);
      return { map: canvasTex(cv, true), normalMap: null, roughnessMap: canvasTex(rc), metri: [1.0, 1.0] };
    }),
    // intonaco liscio a grana fine (bianco: il colore lo da' il materiale), con qualche velatura di pioggia
    intonaco: () => una('intonaco', () => {
      const S = 256, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), rng = semi(83);
      x.fillStyle = '#f4f2ee'; x.fillRect(0, 0, S, S); hx.fillStyle = '#808080'; hx.fillRect(0, 0, S, S);
      grana(x, S, 6000, 0.035, rng); grana(hx, S, 14000, 0.25, rng); macchie(x, S, 16, 20, 70, 0.035, rng, false);
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 0.3), roughnessMap: null, metri: [2.0, 2.0] };
    }),
    // ghiaia del tetto piatto
    ghiaia: () => una('ghiaia', () => {
      const S = 256, [cv, x] = B.tela(S, S), [ha, hx] = B.tela(S, S), rng = semi(79);
      x.fillStyle = '#8a857e'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
      for (let i = 0; i < 2600; i++) { const px = rng() * S, py = rng() * S, r = 1.5 + rng() * 2.5, t = 110 + rng() * 90; x.fillStyle = 'rgb(' + t + ',' + (t - 4) + ',' + (t - 10) + ')'; x.beginPath(); x.ellipse(px, py, r, r * 0.75, rng() * 3, 0, 7); x.fill(); const g = hx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(0,0,0,0)'); hx.fillStyle = g; hx.fillRect(px - r, py - r, r * 2, r * 2); }
      return { map: canvasTex(cv, true), normalMap: normaleDa(ha, 2.5), roughnessMap: null, metri: [1.5, 1.5] };
    }),
    // pannello solare: celle blu scure con la griglia d'argento
    solare: () => una('solare', () => {
      const S = 256, [cv, x] = B.tela(S, S);
      x.fillStyle = '#c8ccd4'; x.fillRect(0, 0, S, S);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
        const X = 6 + c * 61, Y = 4 + r * 41.5, g = x.createLinearGradient(X, Y, X + 58, Y + 39); g.addColorStop(0, '#1c2a4e'); g.addColorStop(1, '#14203e');
        x.fillStyle = g; x.fillRect(X, Y, 58, 39);
        x.fillStyle = 'rgba(180,190,210,0.35)'; for (let k = 1; k < 4; k++) x.fillRect(X + k * 14.5, Y, 1, 39); x.fillRect(X, Y + 19, 58, 1);
      }
      return { map: canvasTex(cv, true), normalMap: null, roughnessMap: null, metri: [1.0, 1.7] };
    })
  };

  /* ---------- UV "a metri" per i parallelepipedi: la texture ha la stessa grandezza su tutti i pezzi ---------- */
  function uvMetri(geo, mu, mv) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let u, v;
      if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
      else if (ax >= az) { u = p.getZ(i) * Math.sign(n.getX(i)) * -1; v = p.getY(i); }
      else { u = p.getX(i) * Math.sign(n.getZ(i)); v = p.getY(i); }
      uv.setXY(i, u / mu, v / mv);
    }
    uv.needsUpdate = true; return geo;
  }

  /* ---------- materiali fisici condivisi ---------- */
  const mats = {};
  // fis(chiave, {colore, rough, metal, tex, env, emis}) -> MeshStandardMaterial in cache
  function fis(k, o) {
    if (mats[k]) return mats[k];
    const p = { color: new T.Color(o.colore || '#ffffff'), roughness: o.rough === undefined ? 0.8 : o.rough, metalness: o.metal || 0, envMap: ENV, envMapIntensity: o.env === undefined ? 1 : o.env };
    if (o.tex) { const t = TEX[o.tex](); p.map = t.map; if (t.normalMap) { p.normalMap = t.normalMap; p.normalScale = new T.Vector2(o.rilievo || 1, o.rilievo || 1); } if (t.roughnessMap) p.roughnessMap = t.roughnessMap; }
    if (o.emis) { p.emissive = new T.Color(o.emis); p.emissiveIntensity = 1; }
    if (o.trasp !== undefined) { p.transparent = true; p.opacity = o.trasp; p.depthWrite = false; }
    if (o.lati) p.side = T.DoubleSide;
    const m = new T.MeshStandardMaterial(p);
    m.userData.envK = p.envMapIntensity; m.userData.vero = true; m.userData.nat = true;
    if (o.emis) B.finestreMat.push(m);      // si accende la sera come le finestre (forza data dall'atmosfera)
    fisici.push(m); mats[k] = m; return m;
  }
  // i materiali pronti (nome -> ricetta)
  const MAT = {
    cemento: c => fis('cemento' + (c || ''), { colore: c || '#f2efe9', rough: 0.85, tex: 'cemento', env: 0.6 }),
    legno: c => fis('legno' + (c || ''), { colore: c || '#ffffff', rough: 0.62, tex: 'legno', rilievo: 1.2, env: 0.7 }),
    mattone: c => fis('mattone' + (c || ''), { colore: c || '#ffffff', rough: 0.9, tex: 'mattone', rilievo: 1.3, env: 0.5 }),
    pietra: c => fis('pietra' + (c || ''), { colore: c || '#ffffff', rough: 0.8, tex: 'pietra', env: 0.6 }),
    lamiera: () => fis('lamiera', { colore: '#d8dde6', rough: 0.45, metal: 0.65, tex: 'lamiera', env: 1.0 }),
    granito: () => fis('granito', { colore: '#ffffff', rough: 0.55, tex: 'granito', env: 0.8 }),
    ghiaia: () => fis('ghiaia', { colore: '#ffffff', rough: 0.95, tex: 'ghiaia', env: 0.3 }),
    solare: () => fis('solare', { colore: '#ffffff', rough: 0.12, metal: 0.3, tex: 'solare', env: 1.4 }),
    alluminio: () => fis('alluminio', { colore: '#2b2c31', rough: 0.38, metal: 0.85, env: 1.1 }),
    alluminioCh: () => fis('alluminioCh', { colore: '#c4c6ca', rough: 0.45, metal: 0.5, env: 0.8 }),
    acciaio: () => fis('acciaio', { colore: '#e6e8ee', rough: 0.22, metal: 1.0, env: 1.2 }),
    acciaioBianco: () => fis('acciaioBianco', { colore: '#eeeef2', rough: 0.35, metal: 0.35, env: 0.9 }),
    cromo: () => fis('cromo', { colore: '#ffffff', rough: 0.08, metal: 1.0, env: 1.4 }),
    intonaco: c => fis('intonaco' + c, { colore: c, rough: 0.9, tex: 'intonaco', env: 0.45 }),
    gomma: () => fis('gomma', { colore: '#1d1d20', rough: 0.9, env: 0.3 }),
    terra: () => fis('terra', { colore: '#3a2d24', rough: 1, env: 0.2 }),
    foglia: c => fis('foglia' + c, { colore: c, rough: 0.7, env: 0.4 }),
    vetroRinghiera: () => fis('vetroRing', { colore: '#9fc3d6', rough: 0.05, metal: 0.1, env: 1.6, trasp: 0.28 }),
    led: (c, forza) => fis('led' + c + (forza || 1), { colore: '#222222', rough: 0.4, emis: c, env: 0.2 })
  };

  /* =====================================================================
     FINESTRE CON LA STANZA DENTRO (interior mapping)
     ===================================================================== */
  const U = {
    env: { value: ENV }, uTempo: { value: 0 }, uNotte: { value: 1 }, uGiorno: { value: 0 }, uAmb: { value: new T.Color(0.5, 0.45, 0.6) }
  };
  const VERT = [
    'attribute vec4 stanza;   // seme, larghezza, altezza, pavimento (m sotto il bordo basso)',
    'attribute vec4 stanza2;  // profondita, tenda, tapparella, tipo vetro (0 casa, 1 cabina)',
    'varying vec2 vUv; varying vec4 vSt; varying vec4 vSt2; varying vec3 vW; varying vec3 vN;',
    'void main(){',
    '  vUv = uv; vSt = stanza; vSt2 = stanza2;',
    '  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;',
    '  vN = normalize(mat3(modelMatrix) * normal);',
    '  gl_Position = projectionMatrix * viewMatrix * w;',
    '}'
  ].join('\n');
  const FRAG = [
    'uniform samplerCube env; uniform float uTempo, uNotte, uGiorno; uniform vec3 uAmb;',
    'varying vec2 vUv; varying vec4 vSt; varying vec4 vSt2; varying vec3 vW; varying vec3 vN;',
    'float h1(float n){ return fract(sin(n * 91.345) * 43758.5453); }',
    'vec3 pal(float s){ // colori delle pareti: bianco caldo, grigio perla, salvia, sabbia, lilla, verde petrolio',
    '  float k = floor(s * 6.0);',
    '  return k < 1.0 ? vec3(0.86,0.83,0.78) : k < 2.0 ? vec3(0.74,0.74,0.76) : k < 3.0 ? vec3(0.62,0.68,0.60) : k < 4.0 ? vec3(0.80,0.70,0.58) : k < 5.0 ? vec3(0.66,0.60,0.74) : vec3(0.30,0.44,0.46); }',
    'void main(){',
    '  float seme = floor(vSt.x + 0.5), W = vSt.y, H = vSt.z, F = vSt.w, D = vSt2.x;',
    '  vec3 N = normalize(vN); vec3 up = vec3(0.0, 1.0, 0.0);',
    '  vec3 Tg = normalize(cross(up, N)); vec3 Bt = up;',
    '  vec3 V = normalize(vW - cameraPosition);',
    '  vec3 d = vec3(dot(V, Tg), dot(V, Bt), dot(V, N)); d.z = min(d.z, -0.02);',
    '  vec3 p = vec3(vUv.x * W, vUv.y * H, 0.0);',
    // la stanza: piu larga della finestra, pavimento F metri sotto il davanzale, soffitto 0,35 sopra
    '  float x0 = -0.9 - h1(seme + 1.0) * 0.8, x1 = W + 0.9 + h1(seme + 2.0) * 0.8, y0 = -F, y1 = H + 0.35;',
    '  float tx = d.x > 0.0 ? (x1 - p.x) / d.x : (x0 - p.x) / d.x;',
    '  float ty = d.y > 0.0 ? (y1 - p.y) / d.y : (y0 - p.y) / d.y;',
    '  float tz = -D / d.z;',
    '  float t = min(min(tx, ty), tz); vec3 q = p + d * t;',
    '  vec3 muro = pal(h1(seme + 3.0)); vec3 col;',
    '  float acc = max(step(0.22, h1(seme + 4.0)), step(1.5, vSt2.w)) * uNotte;   // tipo 2 = sempre accesa la sera      // luce accesa?',
    '  float tv = step(0.82, h1(seme + 5.0)) * (1.0 - acc) * uNotte;',
    '  if (t == ty && d.y < 0.0) {',
    // pavimento: parquet a listoni, piu scuro in fondo
    '    float pl = floor(q.x / 0.18); float v = h1(pl + seme * 7.0) * 0.12;',
    '    col = vec3(0.50, 0.33, 0.20) * (0.88 + v) * (0.85 + 0.15 * sin(q.z * 9.0 + pl));',
    '    col *= 1.0 - smoothstep(0.0, 0.012, abs(fract(q.x / 0.18) - 0.5) - 0.48) * 0.4;',
    '  } else if (t == ty) {',
    // soffitto bianco con la lampada a disco
    '    col = vec3(0.92, 0.91, 0.89);',
    '    float r = length(vec2(q.x - (x0 + x1) * 0.5, q.z + D * 0.45));',
    '    col += vec3(1.0, 0.86, 0.62) * smoothstep(0.32, 0.22, r) * (acc * 3.0 + 0.1);',
    '  } else if (t == tz) {',
    // parete di fondo: quadro, mensola o porta, battiscopa
    '    col = muro;',
    '    float tipo = h1(seme + 6.0); float cx = (x0 + x1) * 0.5 + (h1(seme + 7.0) - 0.5) * 1.2;',
    '    if (tipo < 0.4) { vec2 qd = abs(vec2(q.x - cx, q.y - (y0 + 1.55))) - vec2(0.45, 0.32); if (max(qd.x, qd.y) < 0.0) col = mix(vec3(0.15,0.25,0.4), vec3(0.85,0.55,0.35), smoothstep(-0.3, 0.3, q.x - cx + sin(q.y * 8.0) * 0.1)); else if (max(qd.x, qd.y) < 0.03) col = vec3(0.12); }',
    '    else if (tipo < 0.7) { float xs = q.x - cx; if (abs(xs) < 0.9 && q.y - y0 > 0.3 && q.y - y0 < 2.0) { float rip = fract((q.y - y0 - 0.3) / 0.42); col = rip < 0.08 ? vec3(0.35,0.24,0.16) : mix(vec3(0.55,0.2,0.2), vec3(0.2,0.3,0.5), h1(floor(xs * 9.0) + floor((q.y - y0) / 0.42) * 13.0)) * (0.6 + 0.4 * step(0.25, fract(xs * 9.0))); } }',
    '    else { if (abs(q.x - cx) < 0.45 && q.y - y0 < 2.1) col = vec3(0.10, 0.09, 0.09); }',
    '    if (q.y - y0 < 0.08) col = vec3(0.95);',
    '  } else {',
    '    col = muro * 0.82; if (q.y - y0 < 0.08) col = vec3(0.9);',
    '  }',
    // mobile davanti alla parete di fondo (divano, tavolo con lampada, pianta): una sagoma a meta stanza
    '  { float zc = -D * (0.55 + h1(seme + 8.0) * 0.15); float tc = (zc - p.z) / d.z;',
    '    if (tc > 0.0 && tc < t) { vec3 c = p + d * tc; float cx = (x0 + x1) * 0.5 + (h1(seme + 9.0) - 0.5) * 1.6; float xs = c.x - cx, ys = c.y - y0, mob = h1(seme + 10.0);',
    '      if (mob < 0.45) { float corpo = step(abs(xs), 1.0) * step(ys, 0.82) * step(0.12, ys); float bracci = step(abs(abs(xs) - 0.92), 0.09) * step(ys, 0.62);',
    '        float cus = step(abs(xs), 0.85) * step(ys, 0.82); if (corpo + bracci > 0.0) { vec3 st = mix(vec3(0.35,0.36,0.40), vec3(0.55,0.42,0.30), h1(seme + 11.0)); col = st * (0.7 + 0.3 * step(0.45, ys)) * (0.9 + 0.1 * sin(xs * 6.0)); t = tc; q = c; } }',
    '      else if (mob < 0.75) { if ((step(abs(xs), 0.75) * step(abs(ys - 0.74), 0.03) + step(abs(abs(xs) - 0.68), 0.03) * step(ys, 0.74)) > 0.0) { col = vec3(0.22, 0.16, 0.12); t = tc; q = c; }',
    '        float lx = xs + 0.4; if (step(abs(lx), 0.012) * step(ys, 1.25) * step(0.74, ys) > 0.0) { col = vec3(0.1); t = tc; } if (length(vec2(lx * 1.4, ys - 1.3)) < 0.14) { col = vec3(1.0, 0.85, 0.6) * (0.4 + acc * 2.5); t = tc; } }',
    '      else { float rr = length(vec2(xs, (ys - 1.0) * 0.8)); if (rr < 0.42 + 0.06 * sin(atan(ys - 1.0, xs) * 7.0)) { col = vec3(0.16, 0.30, 0.14) * (0.8 + 0.4 * h1(floor(xs * 20.0) + floor(ys * 20.0))); t = tc; } else if (abs(xs) < 0.16 && ys < 0.5) { col = vec3(0.75, 0.72, 0.68); t = tc; } }',
    '  } }',
    // luce dentro: lampada al soffitto (calda, cala con la distanza) o luce del giorno dalla finestra; angoli piu bui (occlusione)
    '  float prof = clamp(-q.z / D, 0.0, 1.0);',
    '  vec3 lamp = vec3((x0 + x1) * 0.5, y1 - 0.1, -D * 0.45); float dl = length(q - lamp);',
    '  float ao = smoothstep(0.0, 0.35, min(min(q.x - x0, x1 - q.x), min(q.y - y0, y1 - q.y))) * 0.35 + 0.65;',
    '  ao *= smoothstep(0.0, 0.35, q.z + D) * 0.3 + 0.7;',
    '  vec3 giorno = (vec3(0.30, 0.28, 0.26) + uAmb * 0.18) * (1.0 - prof * 0.6);',
    '  vec3 buio = vec3(0.05, 0.05, 0.08) + uAmb * 0.12 * (1.0 - prof);',
    '  vec3 acceso = vec3(1.0, 0.78, 0.52) * (0.35 + 1.6 / (1.0 + dl * dl * 0.45));',
    '  vec3 luceDentro = mix(mix(buio, giorno, uGiorno), acceso, acc) * ao;',
    '  luceDentro += vec3(0.25, 0.45, 1.0) * tv * (0.35 + 0.25 * sin(uTempo * 9.0 + seme * 40.0) * sin(uTempo * 3.1 + seme));',
    '  col *= luceDentro;',
    // tenda ai lati (tessuto chiaro che si illumina da dentro) e tapparella/tenda a rullo in alto
    '  float ten = vSt2.y, tap = vSt2.z;',
    '  float pieghe = 0.85 + 0.15 * sin(vUv.x * W * 38.0);',
    '  vec3 tessuto = vec3(0.93, 0.90, 0.84) * pieghe;',
    '  vec3 tessutoL = tessuto * mix(mix(vec3(0.06, 0.06, 0.09), vec3(0.55, 0.53, 0.5), uGiorno), vec3(1.2, 0.95, 0.68), acc);',
    '  if (vUv.x < ten || vUv.x > 1.0 - ten) col = mix(col, tessutoL, 0.88);',
    '  if (vUv.y > 1.0 - tap) col = tessutoL * vec3(0.95, 0.93, 0.9) * (0.92 + 0.08 * step(0.5, fract(vUv.y * H * 12.0)));',
    // vetro: riflesso del cielo (Fresnel), piu forte di giorno; un filo di sporco
    '  vec3 R = reflect(V, N); vec3 rifl = textureCube(env, R).rgb;',
    '  float cosT = clamp(-dot(V, N), 0.0, 1.0); float fr = 0.06 + 0.94 * pow(1.0 - cosT, 5.0);',
    '  fr = mix(max(fr, 0.1), max(fr, 0.2), uGiorno);',
    '  fr *= 0.85 + 0.15 * sin(vUv.x * 13.0 + vUv.y * 7.0 + seme * 5.0);',
    '  vec3 fin = col * (1.0 - fr) + rifl * fr;',
    '  gl_FragColor = vec4(fin, 1.0);',
    '}'
  ].join('\n');
  let matFin = null;
  function materialeFinestre() {
    if (matFin) return matFin;
    matFin = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG });
    matFin.userData.vero = true;
    return matFin;
  }
  // raccoglitore di finestre: v.aggiungi(x, y, z, larghezza, altezza, ry, opzioni) e poi v.mesh() = UNA mesh
  function Finestre(seme) {
    const rng = semi(seme), pos = [], nor = [], uv = [], st = [], st2 = [], idx = [];
    return {
      aggiungi(x, y, z, w, h, ry, o) {
        o = o || {};
        const c = Math.cos(ry || 0), s = Math.sin(ry || 0), b = pos.length / 3;
        const nx = s, nz = c;   // normale ruotata (la finestra di partenza guarda +z)
        // i numeri della stanza si scelgono UNA volta per finestra (uguali nei 4 vertici)
        const sm = o.seme !== undefined ? Math.round(o.seme) : Math.floor(rng() * 1000);
        const tenda = o.tenda !== undefined ? o.tenda : (rng() < 0.6 ? 0.08 + rng() * 0.1 : 0);
        const tap = o.tapparella !== undefined ? o.tapparella : (rng() < 0.4 ? rng() * 0.35 : 0);
        const a = [sm, w, h, o.pavimento !== undefined ? o.pavimento : 0.9], a2 = [o.profondita || 3.4, tenda, tap, o.accesa ? 2 : (o.tipo || 0)];
        [[-w / 2, -h / 2, 0, 0], [w / 2, -h / 2, 1, 0], [w / 2, h / 2, 1, 1], [-w / 2, h / 2, 0, 1]].forEach(v => {
          pos.push(x + v[0] * c, y + v[1], z - v[0] * s); nor.push(nx, 0, nz); uv.push(v[2], v[3]);
          st.push(a[0], a[1], a[2], a[3]); st2.push(a2[0], a2[1], a2[2], a2[3]);
        });
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      },
      vuoto() { return pos.length === 0; },
      mesh() {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('stanza', new T.Float32BufferAttribute(st, 4)); g.setAttribute('stanza2', new T.Float32BufferAttribute(st2, 4));
        g.setIndex(idx); g.computeBoundingSphere();
        const m = new T.Mesh(g, materialeFinestre()); m.castShadow = false; m.receiveShadow = false;
        m.onBeforeRender = r => { U.uTempo.value = performance.now() / 1000; assicura(r); };
        return m;
      }
    };
  }

  B.Vero = { ENV, TEX, MAT, fis, uvMetri, Finestre, materialeFinestre, atmosfera, assicura, semi, stato, uniformi: U, fisici, versione: () => versioneEnv, scenaEnv };
})();
