/* =====================================================================
   THE BORG - STILE MODERNO (dicembre 2026)
   Boris: "abbandona lo stile medievale, cambia proprio lo stile".
   Il borgo diventa una piazza moderna di sera: lastre di pietra chiara, palazzi con vetrine
   grandi e strisce di luce viola, insegne scure che si accendono, lampioni sottili, panchine
   di legno e metallo, stendardi viola col cubo di THE BORG, fontana con le luci blu, alberi lilla.
   Qui ci sono solo i MODELLI (B3.Moderno): li usano piazza.js (negozi, lampioni, panchine,
   stendardi), piazza-modelli.js (pavimento, fontana) e le abitazioni (casa del giocatore, case
   di Ada e Teo, case e ville dei lotti). Collisioni, porte e posti a sedere non cambiano.
   Le luci che si accendono la sera usano B.Mluce (finestreMat): l'atmosfera ne regola la forza.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, CFG = B.CFG;
  const PI = Math.PI;
  if (CFG.stile !== 'moderno') return;

  /* ---------- numeri a caso ripetibili ---------- */
  function semi(s) { s = (s >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  const seme = o => Math.round(Math.abs(o.x * 73.13 + o.z * 191.7) * 10 + o.w * 1000 + (o.nome ? o.nome.length * 17 : 0)) + 7;

  /* ---------- palette ---------- */
  const COL = {
    pietra: '#d8d1c6', pietraCalda: '#cdbfae', pietraScura: '#8d8478', grafite: '#2b2733', grafite2: '#3a3443', metallo: '#4a4553',
    legno: '#a8774f', legnoScuro: '#6e4a33', viola: '#8a5cff', violaCh: '#c3a6ff', lilla: '#b48cff', blu: '#55c8ff', caldo: '#ffcf8a'
  };
  // il colore scelto per l'edificio (definizioni dei negozi, case dei lotti) portato verso la pietra chiara: resta un'idea di tinta
  function tintaChiara(c, k) { const a = new T.Color(c), b = new T.Color(COL.pietra); a.lerp(b, k === undefined ? 0.7 : k); return '#' + a.getHexString(); }
  function scuro(c) { const h = { h: 0, s: 0, l: 0 }; new T.Color(c).getHSL(h); return h.l < 0.36; }

  /* ---------- texture disegnate da codice (fatte una volta, condivise) ---------- */
  const cache = {};
  const una = (k, fn) => cache[k] || (cache[k] = fn());
  // normal map da una mappa di altezza (canvas in scala di grigi)
  function normale(cv, forza) {
    const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * forza, dy = (H(x, y + 1) - H(x, y - 1)) * forza, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      out[i] = (-dx / l * 0.5 + 0.5) * 255; out[i + 1] = (dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255; out[i + 3] = 255;
    }
    const t = new T.DataTexture(out, w, h, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  // pavimento della piazza: lastre rettangolari di pietra chiara posate a correre, fughe sottili, qualche lastra piu' scura
  function texLastre() {
    return una('lastre', () => {
      // 2048 px (prima 1024: da vicino, col telefono, le lastre erano sfocate); 1024 con la grafica leggera
      const G0 = window.Gioco, leggera = !!(G0 && G0.stato && G0.stato.grafica === 'leggera');
      const S = leggera ? 1024 : 2048, k = S / 1024, [cv, x] = B.tela(S, S), [hc, hx] = B.tela(S / 4, S / 4), rng = semi(4242);
      x.fillStyle = '#5d5650'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S / 4, S / 4);
      const file = 8, hf = S / file, g3 = 3 * k, toni = [[196, 189, 178], [186, 178, 167], [204, 197, 186], [176, 170, 162], [192, 182, 168], [168, 162, 156], [210, 203, 192]];
      for (let r = 0; r < file; r++) {
        let px = (r % 2) * hf * 0.9 - hf * 1.8;
        while (px < S) {
          const w = hf * (r % 3 === 1 ? 1.4 : 2) * (0.85 + rng() * 0.3), b = toni[(rng() * toni.length) | 0], v = (rng() - 0.5) * 16;
          { const X = px, Y = r * hf;
            [X, X - S, X + S].forEach(XX => {
              if (XX + w < 0 || XX > S) return;
              x.fillStyle = 'rgb(' + Math.round(b[0] + v) + ',' + Math.round(b[1] + v) + ',' + Math.round(b[2] + v) + ')';
              x.fillRect(XX + g3, Y + g3, w - 2 * g3, hf - 2 * g3);
              // venature leggere e grana fine (piu' fitta: da vicino la pietra ha dettaglio)
              for (let q = 0; q < 26 * k; q++) { x.fillStyle = rng() < 0.5 ? 'rgba(255,252,244,0.07)' : 'rgba(70,60,52,0.07)'; x.fillRect(XX + g3 + rng() * (w - 10 * k), Y + g3 + rng() * (hf - 10 * k), (2 + rng() * 14) * k, (1 + rng() * 2) * k); }
              for (let q = 0; q < 90 * k * k; q++) { x.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(40,34,30,0.10)'; x.fillRect(XX + g3 + rng() * (w - 2 * g3 - 2), Y + g3 + rng() * (hf - 2 * g3 - 2), 1 + rng() * k, 1 + rng() * k); }
              const g = x.createLinearGradient(0, Y, 0, Y + hf); g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.08)'); x.fillStyle = g; x.fillRect(XX + g3, Y + g3, w - 2 * g3, hf - 2 * g3);
              // spigolo smussato: filo chiaro sopra e a sinistra, filo scuro sotto e a destra (la fuga resta netta)
              x.fillStyle = 'rgba(255,250,240,0.18)'; x.fillRect(XX + g3, Y + g3, w - 2 * g3, k); x.fillRect(XX + g3, Y + g3, k, hf - 2 * g3);
              x.fillStyle = 'rgba(30,24,20,0.16)'; x.fillRect(XX + g3, Y + hf - g3 - k, w - 2 * g3, k); x.fillRect(XX + w - g3 - k, Y + g3, k, hf - 2 * g3);
              hx.fillStyle = '#c8c8c8'; hx.fillRect((XX + g3) / 4, (Y + g3) / 4, (w - 2 * g3) / 4, (hf - 2 * g3) / 4);
            });
          }
          px += w;
        }
      }
      B.macchie(x, S, 12, S * 0.1, S * 0.3, 0.06);
      const map = B.tex(cv, true); map.anisotropy = 16; map.encoding = T.sRGBEncoding;   // three la porta al massimo della scheda
      const normal = normale(hc, 1.6); normal.anisotropy = 16;
      return { map, normal };
    });
  }
  // rivestimento dei palazzi: lastre grandi di pietra chiara con giunti sottili (bianca: il colore lo da' il materiale)
  function texRivestimento() {
    return una('rivest', () => {
      const S = 512, [cv, x] = B.tela(S, S), rng = semi(77);
      x.fillStyle = '#e9e6e1'; x.fillRect(0, 0, S, S);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        const v = (rng() - 0.5) * 18, c = Math.round(244 + v); x.fillStyle = 'rgb(' + c + ',' + (c - 2) + ',' + (c - 6) + ')'; x.fillRect(j * 256 + 2, i * 128 + 2, 252, 124);
        for (let k = 0; k < 40; k++) { x.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(90,80,70,0.06)'; x.fillRect(j * 256 + rng() * 250, i * 128 + rng() * 122, 2 + rng() * 10, 1 + rng() * 2); }
      }
      const t = B.tex(cv, true); t.encoding = T.sRGBEncoding; return t;
    });
  }
  // vetrina vista da fuori: interno caldo con mensole, lampade a sospensione e qualche sagoma (la luce la regola l'atmosfera)
  function texVetrina(v) {
    return una('vetrina' + v, () => {
      const W = 256, H = 192, [cv, x] = B.tela(W, H), rng = semi(31 + v * 7);
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe2b0'); g.addColorStop(0.55, '#f3b874'); g.addColorStop(1, '#a86a3e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      // mensole con oggetti colorati
      for (let r = 0; r < 3; r++) {
        const y = 40 + r * 34; x.fillStyle = 'rgba(90,56,34,0.75)'; x.fillRect(10, y, W - 20, 4);
        for (let k = 0; k < 14; k++) { const w = 6 + rng() * 10, h = 8 + rng() * 16; x.fillStyle = ['#7a5cff', '#e76f6f', '#57c3c2', '#f2d16b', '#ffffff', '#5a4a7a'][(rng() * 6) | 0]; x.globalAlpha = 0.7; x.fillRect(14 + k * 17 + rng() * 4, y - h, w, h); x.globalAlpha = 1; }
      }
      // lampade a sospensione
      for (let k = 0; k < 3; k++) { const lx = 50 + k * 78; x.strokeStyle = 'rgba(60,40,30,0.6)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, 16); x.stroke(); const rg = x.createRadialGradient(lx, 20, 1, lx, 20, 26); rg.addColorStop(0, 'rgba(255,250,225,1)'); rg.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = rg; x.fillRect(lx - 26, 0, 52, 46); }
      // bancone e due sagome di persone
      x.fillStyle = 'rgba(70,42,28,0.8)'; x.fillRect(0, H - 40, W, 40);
      for (let k = 0; k < 2; k++) { const px = 70 + k * 110 + rng() * 20; x.fillStyle = 'rgba(60,36,40,0.55)'; x.beginPath(); x.arc(px, H - 78, 11, 0, 7); x.fill(); B.rr(x, px - 15, H - 66, 30, 40, 10); x.fill(); }
      const t = B.tex(cv); t.encoding = T.sRGBEncoding; return t;
    });
  }
  // finestra di casa/ufficio la sera: 4 stanze diverse (luce calda con le tende, lampada bassa, luce fredda della tv, stanza lilla)
  function texFinestra(v) {
    return una('fin' + v, () => {
      const W = 128, H = 192, [cv, x] = B.tela(W, H), rng = semi(91 + v * 13), tipo = v % 4;
      const fondi = [['#ffe9c4', '#f0b071'], ['#f6c88a', '#a8683e'], ['#a9c8ff', '#4a5aa8'], ['#e6cfff', '#8a62c8']][tipo];
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, fondi[0]); g.addColorStop(1, fondi[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
      // soffitto piu' scuro e luce che cade da una lampada
      const rg = x.createRadialGradient(W * (0.3 + rng() * 0.4), 10, 2, W / 2, 30, 110); rg.addColorStop(0, 'rgba(255,255,240,0.55)'); rg.addColorStop(1, 'rgba(255,255,240,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
      x.fillStyle = 'rgba(40,24,30,0.18)'; x.fillRect(0, 0, W, 14);
      // mobili in ombra in fondo (bassi e sfocati)
      x.fillStyle = 'rgba(50,30,34,0.32)'; x.fillRect(8 + rng() * 20, H - 46, 50 + rng() * 30, 46);
      if (tipo === 2) { x.fillStyle = 'rgba(220,240,255,0.7)'; x.fillRect(70, H - 90, 40, 26); }
      // tende ai lati, una piu' tirata dell'altra
      const tl = 14 + rng() * 22, tr = 10 + rng() * 26;
      x.fillStyle = tipo === 2 ? 'rgba(30,40,90,0.5)' : 'rgba(255,250,240,0.42)'; x.fillRect(0, 0, tl, H); x.fillStyle = 'rgba(120,80,60,0.25)'; x.fillRect(W - tr, 0, tr, H);
      for (let i = 0; i < tl; i += 5) { x.fillStyle = 'rgba(0,0,0,0.05)'; x.fillRect(i, 0, 2, H); }
      // riflesso del vetro in diagonale
      x.fillStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.moveTo(W * 0.55, 0); x.lineTo(W * 0.8, 0); x.lineTo(W * 0.3, H); x.lineTo(W * 0.05, H); x.fill();
      const t = B.tex(cv); t.encoding = T.sRGBEncoding; return t;
    });
  }
  // il cubo di THE BORG (esagono con la Y dentro: un cubo visto di tre quarti) disegnato su un canvas
  function cubo(x, cx, cy, r, col, lw, alone) {
    x.save(); x.strokeStyle = col; x.lineWidth = lw; x.lineJoin = 'round'; x.lineCap = 'round';
    if (alone) { x.shadowColor = alone; x.shadowBlur = lw * 3; }
    const p = i => [cx + Math.cos(PI / 6 + i * PI / 3) * r, cy + Math.sin(PI / 6 + i * PI / 3) * r];
    x.beginPath(); for (let i = 0; i < 6; i++) { const q = p(i); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); } x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(cx, cy); x.lineTo(...p(1)); x.moveTo(cx, cy); x.lineTo(...p(3)); x.moveTo(cx, cy); x.lineTo(...p(5)); x.stroke();
    x.restore();
  }
  // stendardo viola col cubo e la scritta (stesso formato del vecchio: 128x256)
  function texStendardo() {
    return una('stendardo', () => {
      const [cv, x] = B.tela(256, 512);
      const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, '#6d3df0'); g.addColorStop(0.6, '#4a1fb0'); g.addColorStop(1, '#2f1478'); x.fillStyle = g; x.fillRect(0, 0, 256, 512);
      x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(0, 0, 18, 512); x.fillRect(238, 0, 18, 512);
      x.strokeStyle = '#d9c6ff'; x.lineWidth = 5; x.strokeRect(14, 14, 228, 484);
      cubo(x, 128, 190, 66, '#ffffff', 12, '#c9a8ff');
      x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = '900 40px "Montserrat","Segoe UI",Arial,sans-serif'; x.shadowColor = '#c9a8ff'; x.shadowBlur = 14;
      x.fillText('THE', 128, 320); x.fillText('BORG', 128, 366); x.shadowBlur = 0;
      // punta a coda di rondine in fondo
      x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(0, 512); x.lineTo(128, 452); x.lineTo(256, 512); x.fill(); x.globalCompositeOperation = 'source-over';
      const t = B.tex(cv); t.encoding = T.sRGBEncoding; return t;
    });
  }
  // insegna grande "THE BORG" col cubo (per l'ingresso)
  function texScrittaBorg() {
    return una('scritta', () => {
      const W = 1024, H = 512, [cv, x] = B.tela(W, H);
      x.clearRect(0, 0, W, H);
      cubo(x, W / 2, 150, 118, '#ffffff', 22, '#b07bff'); cubo(x, W / 2, 150, 118, '#ffffff', 12, null);
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 150px "Montserrat","Segoe UI",Arial,sans-serif';
      x.shadowColor = '#a46bff'; x.shadowBlur = 40; x.fillStyle = '#f4ecff'; x.fillText('THE BORG', W / 2, 400); x.shadowBlur = 12; x.fillText('THE BORG', W / 2, 400);
      const t = B.tex(cv); t.encoding = T.sRGBEncoding; return t;
    });
  }

  /* ---------- materiali condivisi ---------- */
  const mats = {};
  const matTex = (k, fn) => mats[k] || (mats[k] = fn());
  function matPietra(col) { return matTex('pietra' + col, () => new T.MeshToonMaterial({ color: new T.Color(col), map: texRivestimento(), gradientMap: M('#fff').gradientMap })); }
  // luce che si accende la sera (insegne, strisce LED, vetrine): base colorata, forza dall'atmosfera
  function matLed(col, forza) { return matTex('led' + col + (forza || 1), () => B.Mluce(col, forza || 1)); }
  function matVetrina(v) { return matTex('vetrina' + v, () => { const m = B.Mluce('#ffffff', 1); const t = texVetrina(v); m.map = t; m.emissiveMap = t; m.color.set('#cfc7bf'); m.emissive.set('#ffffff'); return m; }); }
  function matFinestra(v) { v = v % 4; return matTex('fin' + v, () => { const m = B.Mluce('#ffffff', 1); const t = texFinestra(v); m.map = t; m.emissiveMap = t; m.color.set('#9fa3ad'); m.emissive.set('#ffffff'); return m; }); }
  // vetro scuro (di giorno riflette il cielo): un azzurro grigio con un filo di lucido
  function matVetroScuro() { return matTex('vetroScuro', () => M('#55607a', { emissive: new T.Color('#1a1630'), emissiveIntensity: 0.4 })); }
  // alone additivo (bagliore finto delle luci al neon: costa pochissimo)
  function matAlone(col) { return matTex('alone' + col, () => { const m = new T.MeshBasicMaterial({ map: B.texAlone(col), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }); B.Moderno.aloni.push(m); return m; }); }

  /* ---------- pezzi ---------- */
  function box(g, mat, w, h, d, x, y, z, o) { const m = mesh(new T.BoxGeometry(w, h, d), mat, Object.assign({ x, y, z }, o || {})); g.add(m); return m; }
  function piano(g, mat, w, h, x, y, z, ry) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; g.add(m); return m; }
  // alone rettangolare attaccato a una striscia di luce (si vede solo la sera)
  function bagliore(g, col, w, h, x, y, z) { const m = piano(g, matAlone(col), w, h, x, y, z); m.renderOrder = 4; m.userData.vivo = true; m.castShadow = false; return m; }
  // fioriera moderna: vasca di cemento con cespugli
  function fioriera(g, x, z, w, d) {
    box(g, M('#6f6a66'), w, 0.5, d, x, 0.25, z);
    box(g, M('#3d2f2a'), w - 0.1, 0.04, d - 0.1, x, 0.5, z, { cast: false });
    const n = Math.max(1, Math.round(w * d * 2.5));
    for (let i = 0; i < n; i++) { const c = B.PM.cespuglio(i + Math.round(x * 5)); c.position.set(x - w / 2 + (i + 0.5) / n * w, 0.5, z + ((i % 2) - 0.5) * d * 0.3); c.scale.setScalar(0.55); c.rotation.y = i * 1.7; g.add(c); }
  }
  // applique da muro: piastra scura e luce calda che illumina su e giu'
  function applique(g, x, y, z) {
    box(g, M(COL.grafite), 0.14, 0.42, 0.1, x, y, z + 0.05, { cast: false });
    box(g, matLed('#ffd9a0', 1.2), 0.08, 0.34, 0.03, x, y, z + 0.11, { cast: false });
    bagliore(g, 'rgba(255,214,150,0.9)', 0.7, 1.4, x, y, z + 0.13);
  }

  /* ---------------------------------------------------------------
     NEGOZIO / PALAZZO DELLA PIAZZA (sostituisce la casa a graticcio con la tenda a righe)
     g e' gia' al suo posto; la facciata guarda +z (d/2). Misure: w, d, porta (x della porta).
     insegna: { mat, IW, IH, alone } dall'edificio di piazza.js (le stesse texture di prima).
     --------------------------------------------------------------- */
  function negozio(g, o, insegna) {
    const rng = semi(seme(o)), w = o.w, d = o.d, zf = d / 2, px = o.porta || 0;
    const H1 = 3.4, H2 = 3.0, H = H1 + H2;
    const varia = (rng() * 3) | 0, scuroSopra = scuro(o.muro) || varia === 2;
    const cTerra = scuro(o.muro) ? COL.grafite2 : tintaChiara(o.muro, 0.72), cSopra = scuroSopra ? (scuro(o.muro) ? o.muro : '#3b3546') : tintaChiara(o.muroSopra || o.muro, 0.62);
    // zoccolo di granito, piano terra e piano alto
    box(g, M('#57525a'), w + 0.16, 0.22, d + 0.16, 0, 0.11, 0);
    box(g, matPietra(cTerra), w, H1 - 0.22, d, 0, 0.22 + (H1 - 0.22) / 2, 0);
    box(g, scuroSopra ? M(cSopra) : matPietra(cSopra), w + 0.12, H2, d + 0.12, 0, H1 + H2 / 2, 0);
    // cornicione in cima con la striscia di luce viola, tetto piatto con macchine e parapetto
    box(g, M(COL.grafite), w + 0.34, 0.22, d + 0.34, 0, H + 0.11, 0);
    box(g, matLed(COL.viola, 1.6), w + 0.36, 0.05, 0.05, 0, H + 0.02, zf + 0.19, { cast: false });
    bagliore(g, 'rgba(160,110,255,0.85)', w + 1.2, 0.9, 0, H + 0.02, zf + 0.23);
    box(g, M('#6c6772'), 1.0, 0.55, 0.8, -w * 0.22, H + 0.5, -d * 0.15);
    if (w > 4) box(g, M('#7a7580'), 0.7, 0.4, 0.7, w * 0.25, H + 0.42, -d * 0.2);
    // vetrina grande del piano terra (interno illuminato) con i montanti scuri
    const VW = w - 0.6, VH = 2.45, VY = 0.3 + VH / 2;
    box(g, M(COL.grafite), VW + 0.16, VH + 0.16, 0.08, 0, VY, zf + 0.02, { cast: false });
    piano(g, matVetrina((varia + (o.nome || '').length) % 3), VW, VH, 0, VY, zf + 0.065);
    const nm = Math.max(2, Math.round(VW / 1.3));
    for (let i = 1; i < nm; i++) { const mx = -VW / 2 + i * VW / nm; if (Math.abs(mx - px) > 0.75) box(g, M(COL.grafite), 0.06, VH, 0.06, mx, VY, zf + 0.09, { cast: false }); }
    box(g, M(COL.grafite), VW, 0.06, 0.06, 0, 0.3 + VH * 0.82, zf + 0.09, { cast: false });
    // porta a vetri con maniglione
    box(g, M(COL.grafite), 1.24, 2.36, 0.1, px, 1.38, zf + 0.1);
    piano(g, matVetroScuro(), 1.04, 2.2, px, 1.36, zf + 0.156);
    box(g, M('#c9c3cc'), 0.04, 0.9, 0.05, px + 0.36, 1.25, zf + 0.19, { cast: false });
    // pensilina sottile sopra la vetrina con la luce sotto
    const PW = Math.min(w - 0.2, Math.max(2.4, VW * 0.9)), PZ = zf + 0.55;
    box(g, M(COL.grafite), PW, 0.1, 1.1, 0, H1 - 0.62, PZ);
    box(g, matLed('#ffe2b0', 1.3), PW - 0.2, 0.02, 0.06, 0, H1 - 0.68, PZ + 0.45, { cast: false });
    bagliore(g, 'rgba(255,214,150,0.9)', PW + 0.6, 1.0, 0, H1 - 0.95, PZ + 0.55);
    // striscia viola tra i due piani
    box(g, matLed(COL.viola, 1.5), w + 0.14, 0.05, 0.05, 0, H1 + 0.02, zf + 0.09, { cast: false });
    // insegna sul piano alto, su un pannello scuro col bordo che si illumina
    const IW = insegna.IW, IH = insegna.IH, IY = H1 + 0.22 + IH / 2;
    box(g, M('#16121d'), IW + 0.2, IH + 0.16, 0.06, px, IY, zf + 0.09, { cast: false });
    box(g, matLed(COL.violaCh, 1.4), IW + 0.24, 0.03, 0.03, px, IY + IH / 2 + 0.09, zf + 0.12, { cast: false });
    box(g, matLed(COL.violaCh, 1.4), IW + 0.24, 0.03, 0.03, px, IY - IH / 2 - 0.09, zf + 0.12, { cast: false });
    const ins = piano(g, insegna.mat, IW, IH, px, IY, zf + 0.13); ins.renderOrder = 3;
    bagliore(g, 'rgba(170,120,255,0.8)', IW * 1.4, IH * 2.2, px, IY, zf + 0.06);
    // finestre a nastro sopra l'insegna (uffici e case con la luce accesa)
    const fy0 = IY + IH / 2 + 0.3, fy1 = H - 0.25, FH = fy1 - fy0;
    if (FH > 0.55) {
      const FW = w - 0.7, nf = Math.max(1, Math.round(FW / 1.25)), fw = FW / nf, fy = (fy0 + fy1) / 2;
      box(g, M(COL.grafite), FW + 0.1, FH + 0.1, 0.06, 0, fy, zf + 0.07, { cast: false });
      for (let i = 0; i < nf; i++) piano(g, rng() < 0.75 ? matFinestra(rng() < 0.75 ? (i + varia) % 2 : 2 + (i % 2)) : matVetroScuro(), fw - 0.08, FH - 0.04, -FW / 2 + (i + 0.5) * fw, fy, zf + 0.105);
      for (let i = 1; i < nf; i++) box(g, M(COL.grafite), 0.05, FH, 0.05, -FW / 2 + i * fw, fy, zf + 0.12, { cast: false });
    } else if (w - IW > 1.6) {
      // insegna larga: due finestre ai lati
      [-1, 1].forEach(s => { const fx = s * (IW / 2 + (w - IW) / 4); const fw = (w - IW) / 2 - 0.4; if (fw < 0.4) return; box(g, M(COL.grafite), fw + 0.1, 1.9, 0.06, fx, H1 + 1.5, zf + 0.07, { cast: false }); piano(g, matFinestra(s > 0 ? 1 : 0), fw, 1.8, fx, H1 + 1.5, zf + 0.105); });
    }
    // fianchi: due finestre alte per lato, cosi' l'edificio non e' una scatola cieca
    [-1, 1].forEach(s => {
      for (let k = 0; k < Math.max(1, Math.floor(d / 2.6)); k++) {
        const fz = -d / 2 + (k + 0.5) * d / Math.max(1, Math.floor(d / 2.6)), fx = s * (w / 2 + 0.065);
        box(g, M(COL.grafite), 0.04, 1.6, 0.9, fx, H1 + 1.45, fz, { cast: false });
        piano(g, rng() < 0.6 ? matFinestra(k % 2) : matVetroScuro(), 0.82, 1.5, fx + s * 0.025, H1 + 1.45, fz, s * PI / 2);
      }
    });
    // luci da muro ai lati della porta, fioriere moderne (solo se c'e' posto)
    [-1, 1].forEach(sl => applique(g, px + sl * 0.82, 2.25, zf + 0.06));
    if (w >= 5) [-1, 1].forEach(sl => { const fx = px + sl * Math.min(2.6, w / 2 - 0.6); fioriera(g, fx, zf + 0.42, 0.9, 0.4); });
    return { alto: H };
  }

  /* ---------------------------------------------------------------
     CASA MODERNA (casa del giocatore, case di Ada e Teo, case e ville dei lotti)
     due volumi sfalsati: piano terra in pietra chiara con la vetrata, sopra un volume rivestito
     di legno o scuro che sporge; tetto piatto con la gronda sottile e le luci LED.
     --------------------------------------------------------------- */
  function casa(g, o) {
    const rng = semi(seme(o)), w = o.w, d = o.d, zf = d / 2, px = o.porta || 0, villa = o.abitazione === 'villa';
    const H1 = 3.0, H2 = villa ? 3.0 : 2.8, H = H1 + H2;
    const legnoSopra = rng() < 0.55, cTerra = tintaChiara(o.muro, 0.78), cSopra = legnoSopra ? COL.legno : (scuro(o.muro) ? o.muro : '#3c3644');
    box(g, M('#5e5960'), w + 0.2, 0.2, d + 0.2, 0, 0.1, 0);
    box(g, matPietra(cTerra), w, H1 - 0.2, d, 0, 0.2 + (H1 - 0.2) / 2, 0);
    // volume di sopra: sporge in avanti di 0,5 m
    const sp = 0.5, legno = legnoSopra ? matTex('doghe', () => { const [cv, x] = B.tela(256, 256); for (let i = 0; i < 16; i++) { const v = (Math.sin(i * 12.9) * 0.5 + 0.5) * 30; x.fillStyle = 'rgb(' + (178 + v) + ',' + (122 + v * 0.7) + ',' + (80 + v * 0.4) + ')'; x.fillRect(0, i * 16, 256, 15); x.fillStyle = 'rgba(60,35,20,0.5)'; x.fillRect(0, i * 16 + 15, 256, 1); } const t = B.tex(cv, true); t.encoding = T.sRGBEncoding; t.repeat.set(1, 1.6); return new T.MeshToonMaterial({ color: 0xffffff, map: t, gradientMap: M('#fff').gradientMap }); }) : M(cSopra);
    box(g, legno, w + 0.1, H2, d + sp, 0, H1 + H2 / 2, sp / 2);
    // tetto piatto con la gronda sottile e la striscia LED
    box(g, M('#efece8'), w + 0.5, 0.16, d + sp + 0.5, 0, H + 0.08, sp / 2);
    box(g, matLed(COL.lilla, 1.4), w + 0.52, 0.04, 0.04, 0, H, zf + sp + 0.26, { cast: false });
    bagliore(g, 'rgba(170,120,255,0.8)', w + 1.4, 0.8, 0, H - 0.05, zf + sp + 0.3);
    // vetrata grande al piano terra (soggiorno acceso) e porta di legno scuro
    const VW = Math.max(1.2, w - 2.2), vx = px > 0 ? -(w / 2 - VW / 2 - 0.35) : (w / 2 - VW / 2 - 0.35);
    box(g, M(COL.grafite), VW + 0.12, 2.0, 0.06, vx, 1.35, zf + 0.02, { cast: false });
    piano(g, matFinestra(rng() * 4 | 0), VW, 1.88, vx, 1.35, zf + 0.06);
    for (let i = 1; i < Math.round(VW / 1.1); i++) box(g, M(COL.grafite), 0.05, 1.88, 0.05, vx - VW / 2 + i * VW / Math.round(VW / 1.1), 1.35, zf + 0.08, { cast: false });
    const dx = vx > 0 ? -(w / 2 - 0.85) : (w / 2 - 0.85), pX = Math.abs(px) > 0.01 ? px : (w > 3.6 ? dx : 0);
    box(g, M(COL.grafite), 1.12, 2.32, 0.08, pX, 1.36, zf + 0.03);
    box(g, M(COL.legnoScuro), 0.96, 2.2, 0.06, pX, 1.3, zf + 0.07);
    box(g, M('#d6d0d8'), 0.04, 0.7, 0.05, pX + 0.32, 1.25, zf + 0.12, { cast: false });
    applique(g, pX + 0.72, 2.2, zf + 0.04);
    // finestre del piano di sopra (sulla facciata che sporge)
    const nf = Math.max(1, Math.round((w - 0.6) / 1.5)), FW = w - 0.8, fw = FW / nf;
    for (let i = 0; i < nf; i++) { const fx = -FW / 2 + (i + 0.5) * fw; box(g, M(COL.grafite), fw - 0.25, 1.6, 0.06, fx, H1 + H2 / 2 + 0.05, zf + sp + 0.02, { cast: false }); piano(g, rng() < 0.7 ? matFinestra((i + 1) % 2) : matVetroScuro(), fw - 0.35, 1.5, fx, H1 + H2 / 2 + 0.05, zf + sp + 0.06); }
    // finestre sui fianchi
    [-1, 1].forEach(s => { const fx = s * (w / 2 + 0.055); piano(g, matFinestra(1), 0.9, 1.3, fx + s * 0.01, H1 + H2 / 2, 0, s * PI / 2); });
    // villa: terrazza sul lato con la ringhiera di vetro e una piscinetta di luce
    if (villa) {
      box(g, M('#e8e3dc'), 0.12, 1.0, d, -w / 2 - 0.06, H + 0.6, sp / 2);
      box(g, M('#8fb7d8', { transparent: true, opacity: 0.35 }), w * 0.6, 0.9, 0.03, w * 0.2, H + 0.6, zf + sp + 0.2, { cast: false });
    }
    // piantine moderne davanti
    fioriera(g, vx, zf + 0.45, Math.min(VW, 1.6), 0.36);
    return { alto: H };
  }

  /* ---------------------------------------------------------------
     LAMPIONE: palo sottile di metallo scuro, testa a lanterna moderna di vetro (centro a 2,86 come prima)
     --------------------------------------------------------------- */
  let pezziLamp = null;
  function lampione() {
    if (!pezziLamp) pezziLamp = {
      base: new T.CylinderGeometry(0.17, 0.2, 0.32, 12), palo: new T.CylinderGeometry(0.05, 0.065, 2.4, 10), collare: new T.CylinderGeometry(0.09, 0.09, 0.08, 12),
      vetro: new T.CylinderGeometry(0.15, 0.15, 0.42, 16), tetto: new T.CylinderGeometry(0.12, 0.22, 0.12, 16), cappello: new T.CylinderGeometry(0.22, 0.22, 0.04, 16), fondo: new T.CylinderGeometry(0.18, 0.12, 0.06, 16),
      montante: new T.BoxGeometry(0.03, 0.42, 0.03), matVetro: B.Mluce('#ffc77a', 0.62)
    };
    const P = pezziLamp, g = new T.Group(), fer = M('#232029');
    g.add(mesh(P.base, fer, { y: 0.16 })); g.add(mesh(P.palo, fer, { y: 1.52 })); g.add(mesh(P.collare, fer, { y: 2.62 }));
    g.add(mesh(P.fondo, fer, { y: 2.64 }));
    const v = new T.Mesh(P.vetro, P.matVetro); v.position.y = 2.86; g.add(v);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; g.add(mesh(P.montante, fer, { x: Math.cos(a) * 0.15, y: 2.86, z: Math.sin(a) * 0.15, cast: false })); }
    g.add(mesh(P.cappello, fer, { y: 3.09 })); g.add(mesh(P.tetto, fer, { y: 3.17 }));
    return g;
  }

  /* ---------------------------------------------------------------
     PANCHINA: seduta di doghe di legno chiaro su due fianchi di metallo scuro (seduta a 0,585, schienale dietro -0,3)
     --------------------------------------------------------------- */
  let pezziPan = null;
  function panchina() {
    if (!pezziPan) pezziPan = { doga: new T.BoxGeometry(2.0, 0.05, 0.13), schien: new T.BoxGeometry(2.0, 0.11, 0.05), fianco: new T.BoxGeometry(0.08, 0.56, 0.62), gamba: new T.BoxGeometry(0.08, 0.78, 0.08) };
    const P = pezziPan, g = new T.Group(), leg = M('#b88a5c'), fer = M('#2a2630');
    [-0.21, -0.07, 0.07, 0.21].forEach(z => g.add(mesh(P.doga, leg, { y: 0.56, z })));
    [0.78, 0.94, 1.1].forEach(y => { const s = mesh(P.schien, leg, { y, z: -0.3 + (y - 0.6) * -0.1 }); s.rotation.x = -0.1; g.add(s); });
    [-0.9, 0.9].forEach(x => { g.add(mesh(P.fianco, fer, { x, y: 0.28, z: 0 })); const m = mesh(P.gamba, fer, { x, y: 0.86, z: -0.33 }); m.rotation.x = -0.1; g.add(m); });
    return g;
  }

  /* ---------------------------------------------------------------
     STENDARDO: palo scuro con lo stendardo viola del cubo che si illumina la sera
     --------------------------------------------------------------- */
  function matStendardo() {
    return matTex('stendardo', () => { const t = texStendardo(), m = new T.MeshToonMaterial({ map: t, emissiveMap: t, emissive: new T.Color('#ffffff'), emissiveIntensity: 0.4, side: T.DoubleSide, transparent: true, alphaTest: 0.5, gradientMap: M('#fff').gradientMap }); B.finestreMat.push(m); return m; });
  }

  /* ---------------------------------------------------------------
     PAVIMENTO e DISCO attorno alla fontana
     --------------------------------------------------------------- */
  function suolo(W, D, ripeti) {
    const tx = texLastre(), map = tx.map.clone(), nor = tx.normal.clone(); map.needsUpdate = nor.needsUpdate = true;
    map.repeat.set(ripeti[0] * 0.8, ripeti[1] * 0.8); nor.repeat.copy(map.repeat);
    const geo = new T.PlaneGeometry(W, D, Math.round(W / 2), Math.round(D / 2));
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), n = Math.sin(X * 0.11) * Math.cos(Y * 0.09) * 0.05 + Math.sin(X * 0.031 - Y * 0.043) * 0.05;
      const bordo = Math.min(W / 2 - Math.abs(X), D / 2 - Math.abs(Y)), ao = 0.8 + 0.2 * Math.min(1, Math.max(0, bordo) / 3);
      const k = (0.93 + n) * ao; col[i * 3] = k; col[i * 3 + 1] = k * 0.985; col[i * 3 + 2] = k * 0.99;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const m = new T.Mesh(geo, new T.MeshToonMaterial({ map, normalMap: nor, normalScale: new T.Vector2(0.8, 0.8), vertexColors: true, gradientMap: M('#fff').gradientMap }));
    m.rotation.x = -PI / 2; m.receiveShadow = true;
    const pos = [], idx = [], fascia = (x0, y0, x1, y1) => { const b = pos.length / 3; pos.push(x0, y0, 0.012, x1, y0, 0.012, x1, y1, 0.012, x0, y1, 0.012); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    for (let x = -W / 2 + 8; x < W / 2 - 1; x += 8) fascia(x - 0.18, -D / 2, x + 0.18, D / 2);
    for (let y = -D / 2 + 8; y < D / 2 - 1; y += 8) fascia(-W / 2, y - 0.18, W / 2, y + 0.18);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); fg.setIndex(idx); fg.computeVertexNormals();
    const nor2 = new Float32Array(pos.length); for (let i = 2; i < nor2.length; i += 3) nor2[i] = 1; fg.setAttribute('normal', new T.BufferAttribute(nor2, 3));
    const fm = new T.Mesh(fg, M('#5d5862', { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); fm.receiveShadow = true; fm.castShadow = false; m.add(fm);
    return m;
  }
  function discoAnelli(r) {
    const S = 1024, c = S / 2, [cv, x] = B.tela(S, S);
    x.clearRect(0, 0, S, S);
    // cerchi concentrici di pietra chiara e grigia, con lastre a raggiera
    [[508, '#bdb5ab'], [470, '#d9d2c8'], [330, '#a9a198'], [306, '#ddd6cc']].forEach(a => { x.fillStyle = a[1]; x.beginPath(); x.arc(c, c, a[0], 0, 7); x.fill(); });
    x.strokeStyle = 'rgba(80,70,64,0.35)'; x.lineWidth = 3;
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; x.beginPath(); x.moveTo(c + Math.cos(a) * 330, c + Math.sin(a) * 330); x.lineTo(c + Math.cos(a) * 470, c + Math.sin(a) * 470); x.stroke(); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; x.beginPath(); x.moveTo(c + Math.cos(a) * 120, c + Math.sin(a) * 120); x.lineTo(c + Math.cos(a) * 306, c + Math.sin(a) * 306); x.stroke(); }
    [470, 330, 306, 200].forEach(rr => { x.beginPath(); x.arc(c, c, rr, 0, 7); x.stroke(); });
    const t = B.tex(cv); t.encoding = T.sRGBEncoding;
    const m = new T.Mesh(new T.CircleGeometry(r, 72), new T.MeshToonMaterial({ map: t, transparent: true, gradientMap: M('#fff').gradientMap, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -PI / 2; m.receiveShadow = true;
    // anello di luce a terra (LED viola) a 4,3 m dal centro
    const anello = new T.Mesh(new T.RingGeometry(r * 0.66, r * 0.672, 96), matLed(COL.viola, 1.6)); anello.position.z = 0.004; m.add(anello);
    return m;
  }

  /* ---------------------------------------------------------------
     FONTANA MODERNA: vasca tonda bassa di pietra chiara col bordo di luce blu, due coppe sottili
     sovrapposte, getti d'acqua, e in cima il cubo di THE BORG che gira piano e si illumina.
     Raggio esterno 2,86 come prima (stessa collisione).
     --------------------------------------------------------------- */
  function fontana(g, anim) {
    const A = B.Acqua, pietra = M('#e4ded6'), pietraS = M('#b9b2aa'), tornio = B.PM.tornio;
    g.add(tornio([[0, 0.3], [2.5, 0.3], [2.5, 0.72], [2.86, 0.72], [2.86, 0.0]].reverse(), 48, pietra, { piatta: true }));
    g.add(tornio([[3.25, 0.0], [3.25, 0.08], [2.86, 0.1]], 48, pietraS, { piatta: true }));
    // striscia di luce blu sotto il bordo e dentro la vasca
    const led = new T.Mesh(new T.TorusGeometry(2.87, 0.025, 6, 96), matLed(COL.blu, 1.8)); led.rotation.x = PI / 2; led.position.y = 0.66; g.add(led);
    const ledIn = new T.Mesh(new T.TorusGeometry(2.48, 0.02, 6, 96), matLed('#7fd8ff', 2)); ledIn.rotation.x = PI / 2; ledIn.position.y = 0.5; g.add(ledIn);
    const matA = A.materiale({ forma: [2.48, 2.48], scala: 0.36, forza: 0.38, impatto: 1.62, basso: '#3fc8ff', profondo: '#1a52c8', sabbia: '#6f8ab0', alfa: 0.92, riflesso: 0.6, schiuma: 0.25, caust: 2.2 });
    const acqua = new T.Mesh(new T.CircleGeometry(2.48, 64), matA); acqua.rotation.x = -PI / 2; acqua.position.y = 0.62; g.add(acqua);
    // fondo che si illumina di blu (bagliore sotto l'acqua)
    const fondo = new T.Mesh(new T.CircleGeometry(2.4, 48), matLed('#2a6cff', 0.6)); fondo.rotation.x = -PI / 2; fondo.position.y = 0.32; g.add(fondo);
    // stelo e coppe sottili
    g.add(tornio([[0, 0.3], [0.5, 0.3], [0.32, 0.5], [0.2, 1.6], [0.24, 1.66], [0, 1.66]], 24, pietra));
    g.add(tornio([[0, 1.6], [0.3, 1.6], [1.25, 1.84], [1.4, 1.98], [1.36, 2.02], [1.2, 1.94], [0, 1.9]], 48, pietra));
    const matA2 = A.materiale({ forma: [1.2, 1.2], scala: 0.5, forza: 0.35, impatto: 0.62, basso: '#4fd0ff', profondo: '#1e5ad0', sabbia: '#7f96b8', alfa: 0.9, riflesso: 0.6, schiuma: 0.2, caust: 2.6 });
    const acq2 = new T.Mesh(new T.CircleGeometry(1.22, 40), matA2); acq2.rotation.x = -PI / 2; acq2.position.y = 1.93; g.add(acq2);
    const led2 = new T.Mesh(new T.TorusGeometry(1.4, 0.018, 6, 64), matLed('#7fd8ff', 1.8)); led2.rotation.x = PI / 2; led2.position.y = 1.97; g.add(led2);
    g.add(tornio([[0, 1.9], [0.16, 1.9], [0.12, 2.6], [0.16, 2.64], [0, 2.64]], 16, pietra));
    g.add(tornio([[0, 2.6], [0.2, 2.6], [0.62, 2.74], [0.68, 2.82], [0.64, 2.85], [0, 2.8]], 32, pietra));
    const acq3 = new T.Mesh(new T.CircleGeometry(0.6, 32), A.materiale({ forma: [0.6, 0.6], scala: 0.7, forza: 0.45, impatto: 0, basso: '#4fd0ff', profondo: '#1e5ad0', sabbia: '#7f96b8', alfa: 0.9, riflesso: 0.6, schiuma: 0.3, caust: 3 }));
    acq3.rotation.x = -PI / 2; acq3.position.y = 2.82; g.add(acq3);
    // veli d'acqua che cadono dalle coppe
    const veloGeo = (r0, r1, h, seg) => { const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new T.Vector2(r0 + (r1 - r0) * Math.sqrt(u), h / 2 - u * h)); } return new T.LatheGeometry(pts.reverse(), seg); };
    const matC = A.materialeVelo(7, 1.1), matC2 = A.materialeVelo(4, 1.25);
    const vel1 = new T.Mesh(veloGeo(1.4, 1.7, 1.3, 48), matC); vel1.position.y = 1.32; g.add(vel1);
    const vel2 = new T.Mesh(veloGeo(0.68, 0.9, 0.9, 32), matC2); vel2.position.y = 2.38; g.add(vel2);
    // getti: gocce che salgono dal cubo e ricadono
    const NZ = 70, zp = new Float32Array(NZ * 3), zv = [];
    for (let i = 0; i < NZ; i++) zv.push({ t: Math.random() * 1.2, a: Math.random() * PI * 2, v: 0.55 + Math.random() * 0.35 });
    const zg = new T.BufferGeometry(); zg.setAttribute('position', new T.BufferAttribute(zp, 3));
    const gocce = new T.Points(zg, new T.PointsMaterial({ size: 0.1, map: B.texAlone('rgba(220,240,255,1)'), transparent: true, depthWrite: false, color: 0xcfe8ff }));
    gocce.frustumCulled = false; g.add(gocce);
    // il cubo di THE BORG in cima: spigoli di luce viola, facce di vetro scuro
    const cuboG = new T.Group(); cuboG.position.y = 3.55; g.add(cuboG);
    const lato = 0.8, facce = new T.Mesh(new T.BoxGeometry(lato, lato, lato), M('#2a1f4a', { transparent: true, opacity: 0.7, emissive: new T.Color('#3a1f8a'), emissiveIntensity: 0.5 }));
    cuboG.add(facce);
    const spigoli = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(lato, lato, lato)), new T.LineBasicMaterial({ color: 0xd2b8ff }));
    cuboG.add(spigoli);
    // tubi luminosi sugli spigoli (le linee da sole sono sottili a 1 pixel)
    const tubo = new T.CylinderGeometry(0.022, 0.022, lato + 0.04, 6), matT = matLed('#c9a8ff', 2.2);
    for (let i = 0; i < 12; i++) {
      const ax = i < 4 ? 0 : i < 8 ? 1 : 2, a = (i % 4 & 1 ? 1 : -1) * lato / 2, b = (i % 4 & 2 ? 1 : -1) * lato / 2, t = new T.Mesh(tubo, matT);
      if (ax === 0) { t.rotation.z = PI / 2; t.position.set(0, a, b); } else if (ax === 1) { t.position.set(a, 0, b); } else { t.rotation.x = PI / 2; t.position.set(a, b, 0); }
      cuboG.add(t);
    }
    cuboG.rotation.set(0.12, 0, 0.12);   // appena inclinato: si vedono tre facce come nel logo
    const perno = new T.Group(); perno.position.y = 3.55; g.add(perno); g.remove(cuboG); cuboG.position.set(0, 0, 0); perno.add(cuboG);
    const aloneC = new T.Sprite(new T.SpriteMaterial({ map: B.texAlone('rgba(180,130,255,0.95)'), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    aloneC.scale.set(2.4, 2.4, 1); aloneC.position.y = 3.55; g.add(aloneC);
    anim.push((t, dt) => {
      dt = dt || 0.016; perno.rotation.y = t * 0.35; aloneC.material.opacity = 0.55 + Math.sin(t * 1.7) * 0.15;
      for (let i = 0; i < NZ; i++) {
        const z = zv[i]; z.t += dt; if (z.t > 1.25) { z.t = 0; z.a = Math.random() * PI * 2; z.v = 0.55 + Math.random() * 0.35; }
        const r = z.t * z.v * 0.95, y = 4.0 + z.t * 2.0 - z.t * z.t * 3.6;
        zp[i * 3] = Math.cos(z.a) * r; zp[i * 3 + 1] = Math.max(2.84, y); zp[i * 3 + 2] = Math.sin(z.a) * r;
      }
      zg.attributes.position.needsUpdate = true;
    });
    [acqua, acq2, acq3, vel1, vel2, gocce, perno, cuboG, facce, spigoli, aloneC].forEach(o => { o.userData.vivo = true; });
    cuboG.traverse(o => { o.userData.vivo = true; });
    g.updateMatrixWorld(true);
    A.collega([acqua, acq2, acq3], { centro: new T.Vector3(g.position.x + 1.9, 1.1, g.position.z), nascondi: [vel1, vel2, gocce], extra: [matC, matC2], anim });
  }

  /* ---------------------------------------------------------------
     INGRESSO "THE BORG" (al posto della Porta del Borgo, a sud): due piloni di pietra chiara, arco con il bordo
     di luce, la scritta THE BORG col cubo che si illumina sopra, una vetrata chiusa nel passaggio (fuori c'e' il vuoto).
     g e' al centro della porta; la piazza e' verso -z. largo = luce del passaggio (5 m), LA = mezza larghezza (4,4 m).
     --------------------------------------------------------------- */
  function ingresso(g, largo, LA) {
    const L = 2 * LA, Hh = 7.2, sp = 2.0, pil = LA - largo / 2, matP = matPietra('#ddd6cc');
    [-1, 1].forEach(s => {
      const px = s * (largo / 2 + pil / 2);
      box(g, matP, pil, Hh, sp, px, Hh / 2, 0);
      box(g, M(COL.grafite), pil + 0.06, 0.3, sp + 0.06, px, 0.15, 0);
      // strisce di luce viola sugli spigoli del passaggio, dai due lati
      [-1, 1].forEach(f => box(g, matLed(COL.viola, 1.8), 0.07, Hh - 0.6, 0.07, s * (largo / 2 + 0.03), (Hh - 0.6) / 2 + 0.3, f * (sp / 2 + 0.03), { cast: false }));
      // stendardo viola col cubo appeso al pilone, verso la piazza
      const st = piano(g, matStendardo(), 1.2, 2.8, px, Hh - 2.4, -sp / 2 - 0.06, PI); st.userData.vivo = true;
      bagliore(g, 'rgba(140,90,255,0.75)', 2.4, 4.2, px, Hh - 2.4, -sp / 2 - 0.1).rotation.y = PI;
    });
    // arco: parete con il foro a tutto sesto, bordo di luce davanti e dietro
    const yA = 3.6, sh = new T.Shape(); sh.moveTo(-largo / 2, 0); sh.lineTo(-largo / 2, Hh - yA); sh.lineTo(largo / 2, Hh - yA); sh.lineTo(largo / 2, 0); sh.absarc(0, 0, largo / 2, 0, PI, false);
    const ge = new T.ExtrudeGeometry(sh, { depth: sp, bevelEnabled: false, curveSegments: 24 }); ge.translate(0, 0, -sp / 2);
    g.add(mesh(ge, matP, { y: yA }));
    [-1, 1].forEach(f => { const b = new T.Mesh(new T.TorusGeometry(largo / 2 + 0.02, 0.045, 6, 48, PI), matLed(COL.violaCh, 2.2)); b.position.set(0, yA, f * (sp / 2 + 0.04)); g.add(b); });
    // vetrata chiusa nel passaggio, con le righe di luce: si vede il cielo ma non si passa
    const vetro = new T.Mesh(new T.PlaneGeometry(largo, yA + largo / 2), M('#6a5aa8', { transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false }));
    vetro.position.set(0, (yA + largo / 2) / 2, 0); vetro.userData.vivo = true; g.add(vetro);
    for (let k = 1; k < 4; k++) box(g, matLed('#cdb6ff', 1.6), largo, 0.03, 0.03, 0, k * 0.9, 0, { cast: false });
    // cornicione scuro con la striscia di luce
    box(g, M(COL.grafite), L + 0.4, 0.32, sp + 0.4, 0, Hh + 0.16, 0);
    [-1, 1].forEach(f => box(g, matLed(COL.viola, 1.8), L + 0.42, 0.05, 0.05, 0, Hh + 0.02, f * (sp / 2 + 0.22), { cast: false }));
    // la scritta THE BORG col cubo sopra il cornicione, verso la piazza e verso fuori
    const matS = matTex('scritta', () => new T.MeshBasicMaterial({ map: texScrittaBorg(), transparent: true, depthWrite: false }));
    [[-0.02, PI], [0.02, 0]].forEach(([z, ry]) => { const sc = piano(g, matS, 7.6, 3.8, 0, Hh + 2.1, z, ry); sc.renderOrder = 6; sc.userData.vivo = true; });
    [-1, 1].forEach(f => { const al = bagliore(g, 'rgba(150,95,255,0.85)', 11, 5.2, 0, Hh + 2.0, f * 0.12); if (f < 0) al.rotation.y = PI; });
    box(g, M('#1b1626'), 5.2, 0.14, 0.6, 0, Hh + 0.39, 0);
    return g;
  }

  /* ---------------------------------------------------------------
     MURA MODERNE: ogni tratto di muro diventa un palazzo basso della citta' (due piani di finestre accese
     verso la piazza, lesene scure, cornicione con la luce viola). g e' gia' al centro, ruotato: z lungo il muro,
     x di traverso (lato = +1 se fuori e' +x). l = lunghezza del tratto; v = numero per variare i colori.
     --------------------------------------------------------------- */
  const TONI_MURO = ['#d9d2c8', '#c9bcab', '#3b3546', '#d2cbc2', '#a99c8c'];
  function muro(g, l, lato, v) {
    const sp = 1.4, HM = 6.2, rng = semi(v + 11), tono = TONI_MURO[v % TONI_MURO.length], dentro = -lato, rot = dentro > 0 ? PI / 2 : -PI / 2;
    box(g, scuro(tono) ? M(tono) : matPietra(tono), sp, HM, l, 0, HM / 2, 0);
    box(g, M('#55505a'), sp + 0.12, 0.3, l, 0, 0.15, 0);
    box(g, M(COL.grafite), sp + 0.36, 0.26, l, 0, HM + 0.13, 0);
    box(g, matLed(COL.viola, 1.5), 0.05, 0.05, l, dentro * (sp / 2 + 0.19), HM + 0.01, 0, { cast: false });
    const al = bagliore(g, 'rgba(150,100,255,0.7)', l, 1.0, dentro * (sp / 2 + 0.22), HM, 0); al.rotation.y = rot;
    // finestre a campate verso la piazza
    const nb = Math.max(2, Math.round(l / 1.7)), bw = l / nb, xf = dentro * (sp / 2 + 0.012);
    for (let k = 0; k < nb; k++) {
      const z = -l / 2 + (k + 0.5) * bw;
      [[1.55, 1.7], [4.25, 1.6]].forEach(([y, h], f) => {
        const m = f === 0 && rng() < 0.3 ? matVetrina(k % 3) : rng() < 0.72 ? matFinestra(rng() < 0.7 ? (rng() < 0.6 ? 0 : 1) : (rng() < 0.5 ? 2 : 3)) : matVetroScuro();
        box(g, M(COL.grafite), 0.05, h + 0.12, bw - 0.36, dentro * (sp / 2 + 0.01), y, z, { cast: false });
        piano(g, m, bw - 0.5, h, xf + dentro * 0.03, y, z, rot);
      });
      if (k > 0) box(g, M(COL.grafite2), 0.1, HM - 0.3, 0.14, dentro * (sp / 2 + 0.04), HM / 2 + 0.1, -l / 2 + k * bw, { cast: false });
    }
    // fascia scura tra i due piani
    box(g, M(COL.grafite2), 0.08, 0.16, l, dentro * (sp / 2 + 0.03), 2.95, 0, { cast: false });
    return g;
  }

  /* ---------------------------------------------------------------
     TORRE MODERNA (angoli delle mura e ai lati dell'ingresso): blocco di vetro scuro a fasce di finestre,
     spigoli di pietra chiara con la luce lilla, cornicione. Tetto = le torri d'angolo, un piano in piu' e il cubo.
     --------------------------------------------------------------- */
  function torre(g, lato, alta, tetto) {
    const H = alta + (tetto ? 2.6 : 1.4), a = lato / 2, rng = semi(Math.round(lato * 100 + alta * 10));
    box(g, M('#2f2a3a'), lato, H, lato, 0, H / 2, 0);
    // fasce di finestre su tutti e quattro i lati
    const piani = Math.floor((H - 0.6) / 1.55);
    for (let f = 0; f < 4; f++) {
      const ry = f * PI / 2, nx = Math.sin(ry), nz = Math.cos(ry);
      for (let p = 0; p < piani; p++) {
        const y = 0.9 + p * 1.55;
        const w = piano(g, rng() < 0.65 ? matFinestra(rng() * 4 | 0) : matVetroScuro(), lato - 0.9, 1.15, nx * (a + 0.01), y, nz * (a + 0.01), ry);
        w.castShadow = false;
      }
      for (let p = 0; p <= piani; p++) { const b = box(g, M(COL.grafite), lato - 0.7, 0.12, 0.06, nx * (a + 0.03), 0.26 + p * 1.55, nz * (a + 0.03), { cast: false }); b.rotation.y = ry; }
    }
    // spigoli di pietra chiara con la striscia di luce
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(c => {
      box(g, matPietra('#d9d2c8'), 0.4, H, 0.4, c[0] * (a - 0.15), H / 2, c[1] * (a - 0.15));
      box(g, matLed(COL.lilla, 1.6), 0.05, H - 0.4, 0.05, c[0] * (a + 0.06), H / 2, c[1] * (a + 0.06), { cast: false });
    });
    box(g, M(COL.grafite), lato + 0.4, 0.3, lato + 0.4, 0, H + 0.15, 0);
    box(g, M('#6c6772'), lato * 0.4, 0.6, lato * 0.3, 0, H + 0.6, 0);
    return g;
  }

  /* gli aloni additivi si accendono con le luci della sera (programma-principale.js -> B.Moderno.atmosfera) */
  const aloni = [];
  function atmosfera(nome) {
    const a = CFG.atmosfere[nome]; if (!a) return;
    const k = Math.min(1, (a.lampioni || 0) / 2.3);
    aloni.forEach(m => { m.opacity = k * 0.9; });
  }

  B.Moderno = { lastre: () => { const t = texLastre(), map = t.map.clone(), normal = t.normal.clone(); map.needsUpdate = normal.needsUpdate = true; return { map, normal }; }, negozio, casa, muro, torre, lampione, panchina, matStendardo, texStendardo, suolo, discoAnelli, fontana, ingresso, atmosfera, aloni, cubo, texScrittaBorg, matLed, matPietra, matFinestra, matVetroScuro, bagliore, applique, fioriera, COL, tintaChiara };
  // pavimento e fontana della piazza (B3.PM di piazza-modelli.js): stessa firma, aspetto nuovo
  if (B.PM) { B.PM.suolo = suolo; B.PM.discoAnelli = discoAnelli; B.PM.fontana = fontana; }
  // le abitazioni: case moderne al posto delle case medievali
  if (B.casaMedievale) { B.casaMedievale = function (g, o) { casa(g, o); }; }
  B.texStendardo = texStendardo;
})();
