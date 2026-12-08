/* =====================================================================
   THE BORG - ZONA NOVA: la vista "da gioco vero" della Colonia Nova (dicembre 2026).
   Sopra scenario-nova.js (le forme) aggiunge:
   - i pezzi modellati in Blender (modelli/nova-pezzi.glb): rocce, cristalli, navetta,
     rover, lampioni, piante aliene. Si scaricano una volta, prima della partita;
     se il file non arriva si usano le forme disegnate da codice.
   - materiali fisici (metallo che riflette il cielo, vernice lucida, vetro), con
     rilievo preso dalle texture; con la grafica "leggera" restano quelli semplici.
   - suolo nuovo: polvere viola con le onde del vento, piazzali a lastre, strade di servizio.
   - cielo: un pianeta con l'anello e una luna; aloni morbidi attorno alle luci.
   B3.NovaPezzi.carica() -> Promise (true se i pezzi sono pronti)
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B && B.T, SC = B && B.FronteScenario, TX = B && B.FronteTex, RG = B && B.FronteRegole, PI = Math.PI;
  if (!SC || !TX || !SC.EXTRA) return;
  const RIC = SC.RICETTE, h = SC.h, mtx = SC.mtx, G = () => SC.geo(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const { crea, rgba, giro, macchia, sassi, crepa } = TX;

  /* ---------- i pezzi di Blender ---------- */
  const PZ = {}; let promessa = null, pronti = false;
  const MAT_PZ = { opaco: 'n_opaco', liscio: 'n_vernice', metallo: 'n_metallo', vetro: 'vetro', luce: 'luce', roccia: 'roccia', cristallo: 'cristallo' };
  function leggi(scena) {
    scena.updateMatrixWorld(true);
    scena.children.forEach(n => {
      const parti = [], inv = new T.Matrix4().copy(n.matrixWorld).invert();
      n.traverse(o => {
        if (!o.isMesh) return;
        const g = o.geometry.clone(); g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
        // colori dei vertici: Blender li esporta "lineari", il gioco li usa come si vedono
        const c = g.attributes.color;
        if (c) { const a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = Math.pow(c.getX(i), 1 / 2.2); a[i * 3 + 1] = Math.pow(c.getY(i), 1 / 2.2); a[i * 3 + 2] = Math.pow(c.getZ(i), 1 / 2.2); } g.setAttribute('color', new T.BufferAttribute(a, 3)); }
        if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.computeBoundingBox();
        const nm = (o.material && o.material.name || '').replace(/\.\d+$/, '');
        parti.push({ g, m: MAT_PZ[nm] || 'n_metallo' });
      });
      if (parti.length) PZ[n.name] = parti;
    });
    return Object.keys(PZ).length > 0;
  }
  function carica() {
    if (promessa) return promessa;
    if (!B.Modelli || !T.GLTFLoader) return (promessa = Promise.resolve(false));
    promessa = B.Modelli.carica('nova-pezzi.glb').then(sc => (pronti = leggi(sc))).catch(() => false);
    return promessa;
  }
  // un pezzo intero al suo posto: (x, y, z), scala (sx, sy, sz), rotazione ry; col = tinta che moltiplica i colori dei vertici
  function pezzo(C, nome, x, y, z, sx, sy, sz, ry, col, o) {
    const P = PZ[nome]; if (!P) return false;
    P.forEach(p => C.forma(p.m, p.g, mtx(x, y, z, sx, sy, sz, ry || 0), col || [1, 1, 1], o || (p.m === 'roccia' ? { uvMondo: 3.2 } : null)));
    return true;
  }
  const varianti = (pre, n, i) => pre + '_' + (Math.floor(h(i, 41) * n) % n);

  /* ---------- texture nuove ---------- */
  const TR = TX.RICETTE;
  // polvere viola del pianeta: onde del vento, sassolini, crepe
  TR.sabbia_n = () => crea({ seme: 61, c0: [118, 84, 98], c1: [162, 122, 128], ka: 1.0, kb: 0.8, kg: 0.32,
    disegna(x, R, s) {
      for (let i = 0; i < 14; i++) macchia(x, s, R() * s, R() * s, 40 + R() * 90, R() < 0.5 ? rgba(80, 52, 70, 0.22) : rgba(190, 150, 150, 0.18));
      sassi(x, R, s, 220, 1, 3.2, R => { const v = 60 + R() * 90; return rgba(v, v * 0.78, v * 0.86, 0.75); });
      for (let i = 0; i < 6; i++) crepa(x, R, s, R() * s, R() * s, 40 + R() * 60, rgba(60, 38, 52, 0.35), 1.2);
    },
    rilievo(x, R, s) {
      // increspature del vento: onde lunghe e un po' storte
      for (let k = 0; k < 26; k++) {
        const y0 = k / 26 * s, a = 3 + R() * 4, f = (1 + Math.floor(R() * 3)) * PI * 2 / s;
        x.strokeStyle = rgba(170, 170, 170, 0.55); x.lineWidth = 2.2; x.beginPath();
        for (let xx = 0; xx <= s; xx += 4) { const y = y0 + Math.sin(xx * f + k) * a; xx ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke();
        x.strokeStyle = rgba(90, 90, 90, 0.5); x.lineWidth = 2; x.beginPath();
        for (let xx = 0; xx <= s; xx += 4) { const y = y0 + 3 + Math.sin(xx * f + k) * a; xx ? x.lineTo(xx, y) : x.moveTo(xx, y); } x.stroke();
      }
      sassi(x, R, s, 160, 1, 3, () => rgba(200, 200, 200, 0.8));
    }, forza: 0.9 });
  // lastre di cemento chiaro della colonia: giunti, bulloni, macchie, segni gialli
  TR.piazzale_n = () => crea({ seme: 62, c0: [138, 136, 146], c1: [172, 170, 178], ka: 0.7, kb: 0.45, kg: 0.12,
    disegna(x, R, s) {
      const n = 2, w = s / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = (R() - 0.5) * 26; x.fillStyle = rgba(128 + v, 128 + v, 132 + v, 0.18); x.fillRect(i * w, j * w, w, w); }
      for (let i = 0; i < 9; i++) macchia(x, s, R() * s, R() * s, 20 + R() * 60, rgba(70, 60, 70, 0.16));
      for (let i = 0; i < 4; i++) crepa(x, R, s, R() * s, R() * s, 30 + R() * 50, rgba(60, 56, 64, 0.4), 1);
      x.fillStyle = rgba(58, 56, 64, 0.9); for (let i = 0; i <= n; i++) { x.fillRect(i * w - 2, 0, 4, s); x.fillRect(0, i * w - 2, s, 4); }
      x.fillStyle = rgba(40, 40, 46, 0.8); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) [[10, 10], [-10, 10], [10, -10], [-10, -10]].forEach(q => { x.beginPath(); x.arc(i * w + q[0], j * w + q[1], 2.4, 0, 7); x.fill(); });
      x.fillStyle = rgba(220, 170, 40, 0.55); x.fillRect(w * 0.12, w * 0.92, w * 0.3, 6); x.fillRect(w * 1.6, w * 0.2, 6, w * 0.22);
    },
    rilievo(x, R, s) { const n = 2, w = s / n; x.fillStyle = '#383838'; for (let i = 0; i <= n; i++) { x.fillRect(i * w - 2, 0, 4, s); x.fillRect(0, i * w - 2, s, 4); } },
    forza: 1.1 });
  // pannelli bianchi delle costruzioni: giunti, prese d'aria, piccole scritte
  TR.pannelli_n = () => crea({ seme: 63, c0: [206, 210, 218], c1: [230, 233, 238], ka: 0.45, kb: 0.3, kg: 0.06,
    disegna(x, R, s) {
      const righe = [0, 0.27, 0.5, 0.77, 1].map(v => v * s);
      for (let r = 0; r < 4; r++) { let u = 0; while (u < s) { const w = s * (0.18 + R() * 0.3), v = (R() - 0.5) * 18; x.fillStyle = rgba(200 + v, 204 + v, 212 + v, 0.35); x.fillRect(u, righe[r], Math.min(w, s - u), righe[r + 1] - righe[r]); x.fillStyle = rgba(70, 74, 86, 0.75); x.fillRect(u, righe[r], 2, righe[r + 1] - righe[r]); u += w; } x.fillRect(0, righe[r], s, 3); }
      for (let i = 0; i < 5; i++) { const px = R() * (s - 60), py = R() * (s - 40); x.fillStyle = rgba(60, 64, 74, 0.8); for (let k = 0; k < 5; k++) x.fillRect(px, py + k * 7, 46, 3); }
      for (let i = 0; i < 4; i++) { x.fillStyle = R() < 0.5 ? rgba(240, 130, 40, 0.8) : rgba(70, 200, 230, 0.8); x.fillRect(R() * s, R() * s, 18 + R() * 30, 5); }
      for (let i = 0; i < 6; i++) macchia(x, s, R() * s, R() * s, 30 + R() * 70, rgba(120, 110, 120, 0.1));
    },
    rilievo(x, R, s) { const righe = [0, 0.27, 0.5, 0.77].map(v => v * s); x.fillStyle = '#404040'; righe.forEach(y => x.fillRect(0, y, s, 3)); for (let i = 0; i < 30; i++) x.fillRect(R() * s, righe[Math.floor(R() * 4)], 2, s * 0.25); },
    forza: 0.7 });

  // finestre dei grattacieli: 8 finestre in fila (1.5 m l'una), con cornice, montante, vetro scuro o stanza accesa
  TR.finestre_n = () => {
    const W = 1024, H = 256, [cv, x] = B.tela(W, H), R = RG.caso(64), cw = W / 8;
    x.fillStyle = '#1b1e26'; x.fillRect(0, 0, W, H);
    const tipi = ['buio', 'caldo', 'buio', 'freddo', 'caldo', 'tende', 'buio', 'neon'];
    for (let i = 0; i < 8; i++) {
      const x0 = i * cw + 9, y0 = 12, w = cw - 18, hh = H - 24, t = tipi[i];
      let g = x.createLinearGradient(0, y0, 0, y0 + hh);
      if (t === 'buio') { g.addColorStop(0, '#2c3a55'); g.addColorStop(0.5, '#141c2c'); g.addColorStop(1, '#0b0f18'); }
      else if (t === 'caldo') { g.addColorStop(0, '#fff1c8'); g.addColorStop(0.25, '#ffc77e'); g.addColorStop(1, '#b86a3a'); }
      else if (t === 'freddo') { g.addColorStop(0, '#e2f6ff'); g.addColorStop(0.3, '#8fd2f2'); g.addColorStop(1, '#3a6f9a'); }
      else if (t === 'tende') { g.addColorStop(0, '#f3dcb0'); g.addColorStop(1, '#a87a52'); }
      else { g.addColorStop(0, '#ffb0f0'); g.addColorStop(0.4, '#c04fd0'); g.addColorStop(1, '#4a1a6a'); }
      x.fillStyle = g; x.fillRect(x0, y0, w, hh);
      if (t !== 'buio') {
        // la stanza: soffitto con la lampada, mobili scuri in basso, una pianta o una persona
        x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(x0 + w * 0.25, y0 + 6, w * 0.5, 5);
        x.fillStyle = 'rgba(30,18,24,.55)'; x.fillRect(x0 + 4, y0 + hh * 0.72, w * (0.35 + R() * 0.3), hh * 0.28);
        x.fillStyle = 'rgba(30,18,24,.45)'; const px = x0 + w * (0.55 + R() * 0.3); x.beginPath(); x.arc(px, y0 + hh * 0.5, 7, 0, 7); x.fill(); x.fillRect(px - 9, y0 + hh * 0.56, 18, hh * 0.44);
        if (t === 'tende') { x.fillStyle = 'rgba(70,50,40,.55)'; for (let k = 0; k < 14; k++) x.fillRect(x0, y0 + k * 7, w, 3); }
      } else {
        // riflesso del cielo in diagonale
        x.fillStyle = 'rgba(190,170,230,.13)'; x.beginPath(); x.moveTo(x0 + w * 0.1, y0 + hh); x.lineTo(x0 + w * 0.55, y0); x.lineTo(x0 + w * 0.8, y0); x.lineTo(x0 + w * 0.35, y0 + hh); x.fill();
      }
      // montante e traverso
      x.fillStyle = '#20232c'; x.fillRect(x0 + w / 2 - 3, y0, 6, hh); x.fillRect(x0, y0 + hh * 0.28, w, 5);
      x.strokeStyle = 'rgba(160,170,190,.5)'; x.lineWidth = 2; x.strokeRect(x0 + 1, y0 + 1, w - 2, hh - 2);
    }
    const t = B.tex(cv, true); t.anisotropy = 4; return t;
  };
  // vetrine dei negozi al piano terra: 4 negozi (4 m l'uno) con scaffali, banco e insegna
  TR.vetrine_n = () => {
    const W = 1024, H = 256, [cv, x] = B.tela(W, H), R = RG.caso(65), cw = W / 4, insegne = ['#3fe6ff', '#ff4fd8', '#ffc84a', '#6dff8a'];
    x.fillStyle = '#15171d'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 4; i++) {
      const x0 = i * cw + 6, w = cw - 12, y0 = 22, hh = H - 26, g = x.createLinearGradient(0, y0, 0, y0 + hh);
      const caldo = i % 2 === 0; g.addColorStop(0, caldo ? '#fff3dc' : '#e8fbff'); g.addColorStop(1, caldo ? '#c79a6a' : '#6fa6c4');
      x.fillStyle = g; x.fillRect(x0, y0, w, hh);
      x.fillStyle = insegne[i]; x.fillRect(x0, 4, w, 14);
      // scaffali con la merce colorata
      for (let r = 0; r < 3; r++) { const y = y0 + 30 + r * 52; x.fillStyle = 'rgba(40,36,40,.75)'; x.fillRect(x0 + 10, y + 34, w * 0.62, 5); for (let k = 0; k < 9; k++) { x.fillStyle = 'hsla(' + (R() * 360 | 0) + ',70%,55%,.9)'; const bw = 8 + R() * 10; x.fillRect(x0 + 14 + k * (w * 0.6 / 9), y + 34 - (12 + R() * 16), bw, 12 + R() * 16); } }
      x.fillStyle = 'rgba(30,26,30,.8)'; x.fillRect(x0 + w * 0.68, y0 + hh * 0.62, w * 0.3, hh * 0.38);   // banco
      x.fillStyle = '#23262e'; x.fillRect(x0 + w - 6, y0, 6, hh); x.fillRect(x0 + w * 0.66, y0, 5, hh);   // telaio della porta
      x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.moveTo(x0, y0 + hh); x.lineTo(x0 + w * 0.3, y0); x.lineTo(x0 + w * 0.42, y0); x.lineTo(x0 + w * 0.12, y0 + hh); x.fill();
    }
    const t = B.tex(cv, true); t.anisotropy = 4; return t;
  };

  /* ---------- rilievo dalle texture: una mappa delle normali calcolata dalla luminosita' ---------- */
  const NORM = {};
  function normali(nome, forza) {
    if (NORM[nome]) return NORM[nome];
    const src = TX.prendi(nome), im = src && src.image; if (!im || !im.getContext) return null;
    const s = im.width, d = im.getContext('2d').getImageData(0, 0, s, s).data, L = new Float32Array(s * s);
    for (let i = 0; i < s * s; i++) L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    const [cv, x] = B.tela(s, s), o = x.createImageData(s, s), e = o.data, k = forza || 2;
    for (let y = 0; y < s; y++) for (let xx = 0; xx < s; xx++) {
      const l = (yy, xq) => L[((yy + s) % s) * s + ((xq + s) % s)];
      const dx = (l(y, xx + 1) - l(y, xx - 1)) * k, dy = (l(y + 1, xx) - l(y - 1, xx)) * k, q = 1 / Math.hypot(dx, dy, 1), i = (y * s + xx) * 4;
      e[i] = (-dx * q * 0.5 + 0.5) * 255; e[i + 1] = (dy * q * 0.5 + 0.5) * 255; e[i + 2] = (q * 0.5 + 0.5) * 255; e[i + 3] = 255;
    }
    x.putImageData(o, 0, 0);
    return (NORM[nome] = B.tex(cv, true));
  }

  /* ---------- materiali fisici ---------- */
  // ruvidezza, metallo, forza del rilievo, quanto riflette il cielo, texture vera (per i nomi nuovi)
  const FIS = {
    metallo: [0.45, 0.3, 1.2, 0.8], lamiera: [0.55, 0.25, 0.9, 0.7], griglia: [0.5, 0.6, 2, 0.9], cemento: [0.82, 0, 1.4, 0.5], roccia: [0.9, 0, 2, 0.4],
    n_metallo: [0.38, 0.5, 0, 1.0, null], n_vernice: [0.3, 0.08, 0, 0.8, null], n_pannelli: [0.4, 0.1, 2.2, 0.7, 'pannelli_n'], liscio: [0.45, 0.05, 0, 0.45, null],
    n_segni: [0.6, 0, 0, 0.3, null], n_opaco: [0.85, 0, 0, 0.3, null], mattoni: [0.85, 0, 2.4, 0.4], intonaco: [0.85, 0, 2, 0.4], stucco: [0.8, 0, 2, 0.4], legno: [0.75, 0, 2.4, 0.4]
  };
  function fabbrica(base, env, leggera, mio) {
    const fatti = {};
    const cristallo = () => {
      const m = leggera ? new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88 })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.0, envMap: env, envMapIntensity: 0.55, transparent: true, opacity: 0.86 });
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * 1.1;'); };
      m.name = 'nova:cristallo'; return m;
    };
    return nome => {
      if (fatti[nome]) return fatti[nome];
      let m;
      if (nome === 'cristallo') m = cristallo();
      else if (nome === 'n_finestre' || nome === 'n_vetrine') m = new T.MeshBasicMaterial({ map: TX.prendi(nome === 'n_finestre' ? 'finestre_n' : 'vetrine_n'), vertexColors: true });
      else if (leggera || !FIS[nome] && nome !== 'vetro') {
        // con la grafica leggera i nomi nuovi diventano i vecchi
        m = base(nome === 'n_metallo' ? 'metallo' : nome === 'n_vernice' || nome === 'n_segni' || nome === 'n_opaco' ? 'liscio' : nome === 'n_pannelli' ? 'pannelli_n' : nome === 'pannelli_n' ? 'lamiera' : nome);
      } else if (nome === 'vetro') {
        m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.2, envMap: env, envMapIntensity: 1.8, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
      } else {
        const f = FIS[nome], tn = f.length > 4 ? f[4] : nome, map = tn ? TX.prendi(tn) : null, nm = f[2] && tn ? normali(tn, f[2]) : null;
        m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: f[0], metalness: f[1], envMap: env, envMapIntensity: f[3], normalMap: nm, side: nome === 'lamiera' ? T.DoubleSide : T.FrontSide });
        if (nm) m.normalScale = new T.Vector2(0.9, 0.9);
        if (nome === 'n_segni') { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
      }
      m.name = m.name || 'nova:' + nome; mio.push(m);
      return (fatti[nome] = m);
    };
  }

  /* ---------- cielo: pianeta con l'anello e una luna, lontanissimi ---------- */
  function texPianeta() {
    const S = 512, [cv, x] = B.tela(S, S / 2), R = RG.caso(77);
    const g = x.createLinearGradient(0, 0, 0, S / 2);
    [[0, '#4a3c6e'], [0.2, '#76608f'], [0.32, '#b48c8a'], [0.42, '#d3b39a'], [0.5, '#a9788a'], [0.62, '#6c5888'], [0.74, '#b9978e'], [0.86, '#5c4a7a'], [1, '#3a3058']].forEach(q => g.addColorStop(q[0], q[1]));
    x.fillStyle = g; x.fillRect(0, 0, S, S / 2);
    for (let i = 0; i < 90; i++) { const y = R() * S / 2, a = 0.05 + R() * 0.12; x.fillStyle = R() < 0.5 ? 'rgba(255,230,210,' + a + ')' : 'rgba(40,20,70,' + a + ')'; x.fillRect(0, y, S, 1 + R() * 4); }
    for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(250,210,180,.35)'; x.beginPath(); x.ellipse(R() * S, S * (0.15 + R() * 0.2), 14 + R() * 12, 6 + R() * 4, 0, 0, 7); x.fill(); }
    const t = B.tex(cv); t.wrapS = T.RepeatWrapping; return t;
  }
  function texAnello() {
    const S = 256, [cv, x] = B.tela(S, 4), R = RG.caso(78);
    for (let i = 0; i < S; i++) { const f = i / S, a = Math.max(0, Math.sin(f * PI)) * (0.25 + 0.55 * R()) * (f > 0.42 && f < 0.48 ? 0.1 : 1); x.fillStyle = 'rgba(' + (220 + R() * 30 | 0) + ',' + (180 + R() * 40 | 0) + ',' + (190 + R() * 40 | 0) + ',' + a.toFixed(3) + ')'; x.fillRect(i, 0, 1, 4); }
    return B.tex(cv);
  }
  function texAlone() {
    const [cv, x] = B.tela(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return B.tex(cv);
  }

  /* ---------- aloni: un punto morbido che brilla attorno a ogni luce importante ---------- */
  let ALONI = null;   // [x, y, z, dimensione, r, g, b] raccolti dalle ricette durante la costruzione
  const alone = (x, y, z, d, c) => { if (ALONI) ALONI.push(x, y, z, d, c[0], c[1], c[2]); };
  function puntiAloni(tex) {
    const n = ALONI.length / 7, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dim = new Float32Array(n);
    for (let i = 0; i < n; i++) { const j = i * 7; pos[i * 3] = ALONI[j]; pos[i * 3 + 1] = ALONI[j + 1]; pos[i * 3 + 2] = ALONI[j + 2]; dim[i] = ALONI[j + 3]; col[i * 3] = ALONI[j + 4]; col[i * 3 + 1] = ALONI[j + 5]; col[i * 3 + 2] = ALONI[j + 6]; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('dim', new T.BufferAttribute(dim, 1));
    const m = new T.ShaderMaterial({
      uniforms: { mappa: { value: tex }, scala: { value: 400 }, tempo: { value: 0 } },
      vertexShader: 'attribute float dim; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scala; uniform float tempo;\n' +
        'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z; vC = color; vA = clamp(1.0 - d / 170.0, 0.0, 1.0) * (0.85 + 0.15 * sin(tempo * 2.0 + position.x * 0.7 + position.z)); gl_PointSize = clamp(dim * scala / max(d, 0.5), 1.0, 220.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D mappa; varying vec3 vC; varying float vA; void main(){ float a = texture2D(mappa, gl_PointCoord).a; gl_FragColor = vec4(vC * a * vA, 1.0); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending
    });
    const p = new T.Points(g, m); p.name = 'nova:aloni'; p.frustumCulled = false; p.renderOrder = 5; return p;
  }

  /* ---------- le ricette che usano i pezzi di Blender (le altre mappe del Fronte non cambiano) ---------- */
  const vecchia = { roccia: RIC.roccia, cristallo: RIC.cristallo };
  RIC.roccia = (C, s, mp) => {
    if (!(mp && mp.id === 'nova' && pronti)) return vecchia.roccia(C, s, mp);
    const k = h(s.i, 7), ry = h(s.i, 8) * PI * 2, t = [0.92 + k * 0.16, 0.86 + k * 0.1, 0.9 + k * 0.12];
    pezzo(C, varianti('roccia', 4, s.i), s.x, -0.08, s.z, s.r * 2.15, s.h * 1.06, s.r * 2.15 * (0.85 + h(s.i, 9) * 0.3), ry, t);
    // sassi caduti intorno
    for (let q = 0; q < 3; q++) { const a = h(s.i, 20 + q) * PI * 2, d = s.r * (1.05 + h(s.i, 30 + q) * 0.5), r = 0.18 + h(s.i, 40 + q) * 0.3; pezzo(C, 'sasso_' + ((s.i + q) % 2), s.x + Math.cos(a) * d, -0.03, s.z + Math.sin(a) * d, r * 2, r * 1.2, r * 2, a, t); }
  };
  RIC.cristallo = (C, s, mp) => {
    if (!(mp && mp.id === 'nova' && pronti)) return vecchia.cristallo(C, s, mp);
    const ry = h(s.i, 8) * PI * 2, k = h(s.i, 11);
    pezzo(C, varianti('cristallo', 3, s.i), s.x, -0.05, s.z, s.r * 2.3, s.h * 1.05, s.r * 2.3, ry, k < 0.5 ? [1, 1, 1] : [1.1, 0.8, 1.05]);
    alone(s.x, s.h * 0.55, s.z, s.h * 1.4, k < 0.5 ? [0.25, 0.6, 0.85] : [0.6, 0.3, 0.75]);
  };
  const per = (c, m) => [c[0] * m, c[1] * m, c[2] * m], GRAF = [0.2, 0.21, 0.24], AZZ = [0.3, 0.92, 1.0];
  vecchia.serbatoio = RIC.serbatoio; vecchia.macchinario = RIC.macchinario;
  // serbatoio: pannelli bianchi, costole scure, una fascia di luce, la scaletta e il tubo che scende
  RIC.serbatoio = (C, s, mp) => {
    if (!(mp && mp.id === 'nova')) return vecchia.serbatoio(C, s, mp);
    const g = G(), d = s.r * 2, x = s.x, z = s.z, a = h(s.i, 3) * PI * 2;
    C.forma('metallo', g.cil, mtx(x, 0, z, d * 1.06, 0.45, d * 1.06, 0), GRAF, { su: 3 });
    C.forma('n_pannelli', g.cil, mtx(x, 0.45, z, d, s.h - s.r * 0.35 - 0.45, d, 0), [0.92, 0.93, 0.96], { su: 3, sv: 1.4, ao: 0.25 });
    C.forma('n_metallo', g.sfera, mtx(x, s.h - s.r * 0.7, z, d * 0.98, s.r * 0.7, d * 0.98, 0), [0.72, 0.74, 0.78], { su: 2 });
    for (let k = 0; k < 8; k++) { const b = k / 8 * PI * 2; C.box('n_metallo', x + Math.cos(b) * (s.r + 0.02), 0.45, z + Math.sin(b) * (s.r + 0.02), 0.12, s.h - s.r * 0.35 - 0.45, 0.1, { c: GRAF, ry: -b, ao: 0.2 }); }
    C.forma('luce', g.cil, mtx(x, s.h * 0.58, z, d * 1.025, 0.14, d * 1.025, 0), AZZ, { su: 1 });
    alone(x + Math.cos(a + 1) * s.r, s.h * 0.6, z + Math.sin(a + 1) * s.r, 1.6, [0.1, 0.35, 0.45]);
    // scaletta
    const lx = x + Math.cos(a) * (s.r + 0.22), lz = z + Math.sin(a) * (s.r + 0.22), tx = -Math.sin(a) * 0.22, tz = Math.cos(a) * 0.22;
    [-1, 1].forEach(sg => C.forma('n_metallo', g.cil8, mtx(lx + tx * sg, 0, lz + tz * sg, 0.05, s.h - 0.5, 0.05, 0), [0.6, 0.62, 0.66]));
    for (let y = 0.4; y < s.h - 0.6; y += 0.35) C.box('n_metallo', lx, y, lz, 0.04, 0.035, 0.44, { c: [0.6, 0.62, 0.66], ry: -a, ao: 0 });
    // tubo verso terra
    const px = x + Math.cos(a + 2.2) * (s.r + 0.15), pz = z + Math.sin(a + 2.2) * (s.r + 0.15);
    C.forma('n_metallo', g.cil8, mtx(px, 0, pz, 0.22, s.h * 0.4, 0.22, 0), [0.85, 0.5, 0.18]);
  };
  // macchinario: telaio grafite, sportelli bianchi, griglie, schermo acceso, cavi
  RIC.macchinario = (C, s, mp) => {
    if (!(mp && mp.id === 'nova')) return vecchia.macchinario(C, s, mp);
    C.box('n_metallo', s.x, 0, s.z, s.w, 0.22, s.d, { c: [0.12, 0.12, 0.14], ao: 0 });
    C.box('n_metallo', s.x, 0.22, s.z, s.w - 0.08, s.h - 0.5, s.d - 0.08, { c: GRAF, ao: 0.3 });
    C.box('n_pannelli', s.x - s.w * 0.18, 0.3, s.z, s.w * 0.55, s.h - 0.7, s.d + 0.02, { c: [0.9, 0.91, 0.94], t: 1.6, ao: 0.25, no: 'T' });
    C.box('n_metallo', s.x + s.w * 0.12, s.h - 0.28, s.z, s.w * 0.6, 0.28, s.d * 0.7, { c: [0.32, 0.33, 0.37], ao: 0 });
    // griglie di ventilazione e schermo sul lato lungo
    const lato = s.w >= s.d, fx = lato ? 0 : 1, fz = lato ? 1 : 0, L = lato ? s.w : s.d, D = lato ? s.d : s.w;
    [-1, 1].forEach(sg => {
      const cx = s.x + fx * sg * (D / 2 + 0.02), cz = s.z + fz * sg * (D / 2 + 0.02), rx = fz, rz = -fx;
      for (let k = 0; k < 5; k++) C.box('n_metallo', cx + rx * L * 0.28, 0.5 + k * 0.16, cz + rz * L * 0.28, lato ? L * 0.3 : 0.03, 0.05, lato ? 0.03 : L * 0.3, { c: [0.06, 0.06, 0.07], ao: 0 });
      C.box('luce', cx - rx * L * 0.18, s.h * 0.52, cz - rz * L * 0.18, lato ? 0.5 : 0.02, 0.32, lato ? 0.02 : 0.5, { c: [0.3, 0.85, 1], ao: 0 });
      C.box('luce', cx + rx * L * 0.05, s.h * 0.52 + 0.1, cz + rz * L * 0.05, lato ? 0.08 : 0.02, 0.08, lato ? 0.02 : 0.08, { c: sg > 0 ? [0.3, 1, 0.4] : [1, 0.6, 0.2], ao: 0 });
    });
    alone(s.x, s.h * 0.55, s.z, 1.3, [0.08, 0.25, 0.32]);
  };
  RIC.navetta = (C, s) => {
    const ry = (s.verso || 0) * PI / 2;
    if (!pezzo(C, 'navetta', s.x, 0, s.z, 1, 1, 1, ry)) { C.box('metallo', s.x, 0, s.z, s.w, s.h, s.d, { c: [0.85, 0.87, 0.9], ao: 0.3 }); return; }
    const c = Math.cos(ry), sn = Math.sin(ry), P = (lx, lz) => [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c];
    [-2.4, 2.4].forEach(lx => { const p = P(lx, 6.2); alone(p[0], 2.8, p[1], 2.6, [0.25, 0.75, 1]); });
    const p = P(0, -2.6); alone(p[0], 4.4, p[1], 1.2, [1, 0.3, 0.3]);
  };
  RIC.rover = (C, s) => {
    const ry = (s.verso || 0) * PI / 2;
    if (!pezzo(C, 'rover', s.x, 0, s.z, 1, 1, 1, ry)) { C.box('metallo', s.x, 0.3, s.z, s.w, s.h - 0.3, s.d, { c: [0.85, 0.84, 0.8] }); return; }
    const c = Math.cos(ry), sn = Math.sin(ry);
    [-0.6, 0.6].forEach(lx => alone(s.x + lx * c + -1.95 * sn, 0.98, s.z - lx * sn + -1.95 * c, 0.9, [1, 0.8, 0.5]));
  };
  RIC.lampione = (C, s) => {
    const ry = s.verso || 0;
    if (!pezzo(C, 'lampione', s.x, 0, s.z, 1, 1, 1, ry)) { const g = G(); C.forma('metallo', g.cil8, mtx(s.x, 0, s.z, 0.14, 4.6, 0.14, 0), [0.25, 0.26, 0.3]); C.forma('luce', g.cil8, mtx(s.x, 4.4, s.z, 0.3, 0.2, 0.3, 0), [0.75, 0.95, 1]); }
    // la testa sporge di 0.65 m verso -z del modello (verso la strada)
    alone(s.x - Math.sin(ry) * 0.65, 4.15, s.z - Math.cos(ry) * 0.65, 3.2, [0.35, 0.62, 0.8]);
  };

  /* ---------- suolo: strisce delle strade, catarifrangenti, piante aliene, sassi ---------- */
  function strade(C, mp) {
    (mp.strade || []).forEach(st => {
      const ex = st.b.x - st.a.x, ez = st.b.z - st.a.z, L = Math.hypot(ex, ez), ux = ex / L, uz = ez / L, nx = -uz, nz = ux;
      const lin = (o, w, y, col, m, tratto, vuoto) => {
        const passo = tratto + (vuoto || 0);
        for (let d = 0; d < L - 0.01; d += passo) {
          const d1 = Math.min(L, d + tratto), q = (u, v) => [st.a.x + ux * v + nx * u, y, st.a.z + uz * v + nz * u];
          C.zona(st.a.x + ux * d, st.a.z + uz * d);
          C.quad(m, q(o - w / 2, d1), q(o + w / 2, d1), q(o + w / 2, d), q(o - w / 2, d), [0, 0, 1, 1], col);
        }
      };
      lin(-st.w / 2 + 0.25, 0.14, 0.022, [0.82, 0.84, 0.88], 'n_segni', L);
      lin(st.w / 2 - 0.25, 0.14, 0.022, [0.82, 0.84, 0.88], 'n_segni', L);
      lin(0, 0.16, 0.022, [0.95, 0.68, 0.18], 'n_segni', 2.2, 1.8);
      // catarifrangenti azzurri ai bordi
      for (let d = 1; d < L; d += 4) [-1, 1].forEach(sg => { const x = st.a.x + ux * d + nx * sg * (st.w / 2 + 0.05), z = st.a.z + uz * d + nz * sg * (st.w / 2 + 0.05); C.zona(x, z); C.box('luce', x, 0, z, 0.16, 0.06, 0.16, { c: [0.35, 0.9, 1], ao: 0 }); if (d % 12 < 4) alone(x, 0.1, z, 0.5, [0.15, 0.45, 0.55]); });
    });
    C.zona();
  }
  function piante(C, mp, R) {
    const lista = mp.lista, libero = (x, z, r) => RG.liberoIn(lista, mp.AX, mp.AZ, x, z, r) && RG.suolo(lista, x, z, 0.05) === 0;
    const vicinoStrada = (x, z) => (mp.strade || []).some(st => { const ex = st.b.x - st.a.x, ez = st.b.z - st.a.z, t = clamp(((x - st.a.x) * ex + (z - st.a.z) * ez) / (ex * ex + ez * ez), 0, 1); return Math.hypot(st.a.x + ex * t - x, st.a.z + ez * t - z) < st.w / 2 + 0.6; });
    const zona = (x, z) => (mp.zone || []).some(c => Math.abs(x - c.x) < c.r - 2 && Math.abs(z - c.z) < c.r - 2);
    // ciuffi di piante che brillano: a gruppi, fuori dai piazzali
    for (let g = 0, n = 0; n < 48 && g < 900; g++) {
      const cx = (R() * 2 - 1) * (mp.AX - 4), cz = (R() * 2 - 1) * (mp.AZ - 4); if (zona(cx, cz) || vicinoStrada(cx, cz)) continue;
      const k = 1 + Math.floor(R() * 4), v = Math.floor(R() * 3);
      for (let j = 0; j < k; j++) { const x = cx + (R() - 0.5) * 2.6, z = cz + (R() - 0.5) * 2.6; if (!libero(x, z, 0.4) || vicinoStrada(x, z)) continue; const sc = 0.7 + R() * 0.8; C.zona(x, z); if (pezzo(C, 'pianta_' + v, x, 0, z, sc, sc * (0.8 + R() * 0.5), sc, R() * PI * 2)) { const tinta = [[0.95, 0.35, 0.9], [0.35, 1.0, 0.75], [1.0, 0.75, 0.3]][v]; if (j === 0) alone(x, 0.8 * sc, z, 1.6 * sc, [tinta[0] * 0.35, tinta[1] * 0.35, tinta[2] * 0.35]); } }
      n++;
    }
    // sassi sparsi (piccoli: ci si cammina sopra)
    for (let g = 0, n = 0; n < 260 && g < 2000; g++) {
      const x = (R() * 2 - 1) * (mp.AX - 2), z = (R() * 2 - 1) * (mp.AZ - 2); if (zona(x, z) || vicinoStrada(x, z) || !libero(x, z, 0.3)) continue;
      const r = 0.08 + R() * R() * 0.3; C.zona(x, z); pezzo(C, 'sasso_' + Math.floor(R() * 2), x, -0.02, z, r * 2, r * (0.8 + R() * 0.6), r * 2, R() * PI * 2, [0.9, 0.86, 0.88]); n++;
    }
    C.zona();
  }

  /* ---------- tutto insieme: si aggancia alla costruzione della scena del Fronte ---------- */
  const vecchioContorno = SC.CONTORNI.nova;
  SC.CONTORNI.nova = (C, mp, ar, R) => {
    if (vecchioContorno) vecchioContorno(C, mp, ar, R);
    strade(C, mp);
    if (pronti) piante(C, mp, R);
    // fari in cima ai piloni del bordo
    const A = mp.AX; for (let u = -A; u <= A; u += 15) [[u, -A], [u, A], [-A, u], [A, u]].forEach(([x, z]) => alone(x, 3.3, z, 1.4, [0.7, 0.12, 0.16]));
  };
  // il suolo di Zona Nova: polvere viola (prima superficie), roccia (seconda), lastre (terza)
  if (SC.ARIA.nova) { SC.ARIA.nova.base = ['sabbia_n', 'roccia', 'piazzale_n']; SC.ARIA.nova.passo = [4.5, 6, 4]; }

  SC.EXTRA.nova = ({ scena, mp, ar, cielo, leggera }) => {
    ALONI = [];
    const mio = [], R = B.app && B.app.renderer;
    let env = null;
    if (!leggera && R && T.PMREMGenerator && cielo && cielo.material && cielo.material.map) {
      try { const pm = new T.PMREMGenerator(R), t = cielo.material.map; t.mapping = T.EquirectangularReflectionMapping; env = pm.fromEquirectangular(t).texture; pm.dispose(); t.mapping = T.UVMapping; mio.push(env); } catch (e) { env = null; }
    }
    // il pianeta e la luna stanno nel cielo, si muovono con la camera (non ci si arriva mai)
    const cieloN = new T.Group(); cieloN.name = 'nova:cielo';
    const tp = texPianeta(), ta = texAnello(); mio.push(tp, ta);
    // il pianeta sta basso sull'orizzonte, lontano dal sole (cosi' si vede bene e non fa controluce)
    const L = ar.sole, azS = Math.atan2(L[2], L[0]), azP = azS + 2.3, elP = 0.36, dirP = new T.Vector3(Math.cos(azP) * Math.cos(elP), Math.sin(elP), Math.sin(azP) * Math.cos(elP));
    const pian = new T.Mesh(new T.SphereGeometry(70, 40, 24), new T.MeshLambertMaterial({ map: tp, fog: false, emissive: new T.Color(0.12, 0.07, 0.2) }));
    pian.position.copy(dirP).multiplyScalar(330); pian.rotation.set(0.35, 0.4, 0.28);
    const anello = new T.Mesh(new T.RingGeometry(88, 150, 96, 1), new T.MeshBasicMaterial({ map: ta, transparent: true, side: T.DoubleSide, fog: false, depthWrite: false, opacity: 0.6 }));
    { const uv = anello.geometry.attributes.uv, p = anello.geometry.attributes.position; for (let i = 0; i < uv.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)); uv.setXY(i, (r - 88) / 62, 0.5); } }
    anello.position.copy(pian.position); anello.rotation.set(PI / 2 - 0.32, 0.18, 0.3);
    const luna = new T.Mesh(new T.SphereGeometry(9, 24, 16), new T.MeshLambertMaterial({ color: 0xcfc4d8, fog: false, emissive: new T.Color(0.1, 0.08, 0.14) }));
    luna.position.set(Math.cos(azP - 0.7) * 280, 120, Math.sin(azP - 0.7) * 280);
    // una luce tutta per il pianeta (cosi' ha il lato in ombra anche se la scena e' gia' illuminata)
    [pian, anello, luna].forEach(o => { o.renderOrder = -9; o.frustumCulled = false; o.material.depthWrite = false; cieloN.add(o); });
    scena.add(cieloN);
    // stelle deboli vicino allo zenit
    const ns = 500, sp = new Float32Array(ns * 3), Rs = RG.caso(5);
    for (let i = 0; i < ns; i++) { const a = Rs() * PI * 2, e = 0.35 + Rs() * 1.2, r = 380; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    const stelle = new T.Points(sg, new T.PointsMaterial({ color: 0xeee4ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
    stelle.renderOrder = -9; stelle.frustumCulled = false; cieloN.add(stelle);
    let aloni = null, blocchi = null, tCull = 0; const tAl = texAlone(); mio.push(tAl);
    return {
      materiali: base => fabbrica(base, env, leggera, mio),
      anim(t, dt, cam) {
        cieloN.position.set(cam.position.x, 0, cam.position.z);
        // i pezzi della colonia (a blocchi di 50 m) oltre la nebbia non si disegnano: la mappa e' grande, il telefono ringrazia
        if (!blocchi) blocchi = scena.children.filter(o => o.isMesh && o.name.indexOf('|') > 0 && o.geometry.boundingSphere).map(o => ({ o, c: o.geometry.boundingSphere.center, r: o.geometry.boundingSphere.radius }));
        if ((tCull -= dt) <= 0) { tCull = 0.25; const p = cam.position, lim = ar.lontano + 10; blocchi.forEach(b => { b.o.visible = Math.hypot(b.c.x - p.x, b.c.z - p.z) - b.r < lim; }); }
        if (!aloni && ALONI && ALONI.length) { aloni = puntiAloni(tAl); scena.add(aloni); ALONI = null; }
        if (aloni) { aloni.material.uniforms.tempo.value = t; const hh = (R && R.domElement && R.domElement.height) || 720; aloni.material.uniforms.scala.value = hh * 0.9 / (2 * Math.tan((cam.fov || 70) * PI / 360)); }
      },
      libera() { mio.forEach(o => o.dispose && o.dispose()); [pian, anello, luna, stelle].forEach(o => o.geometry.dispose()); if (aloni) { aloni.geometry.dispose(); aloni.material.dispose(); } }
    };
  };

  B.NovaPezzi = { carica, pronti: () => pronti, PZ };
})();
