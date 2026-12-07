/* =====================================================================
   THE BORG - LE MURA E IL COSMO
   Il borgo e' un'isola murata che galleggia nel cosmo.
   Mura di pietra vera (conci a corsi irregolari con le fughe, rilievo, umido al piede, muschio e colature):
   torri con il tetto di coppi agli angoli, torri merlate a meta' dei lati, camminamento coi merli, edera
   e la Porta del Borgo a sud (chiusa: fuori c'e' il vuoto) con i battenti ferrati e le torce.
   Il bordo dell'isola e' una scogliera di roccia.
   Sotto l'isola: rocce sospese con i cristalli che brillano.
   Intorno: la volta del cosmo (nebulose, Via Lattea e stelle calcolate pixel per pixel), stelle che
   brillano, pianeti che ruotano (uno con gli anelli, una luna), la cometa con
   la coda, asteroidi che girano attorno all'isola e stelle cadenti.
   Lo chiama piazza.js (B3.costruisciMuraCosmo); la minimappa disegna le mura
   con B3.Mura.mappa. Si cammina solo dentro le mura.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, CFG = B.CFG, PI = Math.PI;
  const PZ = CFG.plaza;
  // linee centrali delle mura (appena fuori dal selciato) e porta a sud
  const MURA = { s: PZ.z1 + 0.6, n: PZ.z0 - 0.6, e: PZ.x1 + 0.6, o: PZ.x0 - 0.6, sp: 1.4, h: 3.4 };
  const PORTA = { x: 0, mezza: 2.5, torri: 8.8 };   // apertura larga 5 m, torri della porta fino a 8,8 m dal centro
  const CX = (PZ.x0 + PZ.x1) / 2, CZ = (PZ.z0 + PZ.z1) / 2;   // centro dell'isola

  // numeri casuali con seme: tutti vedono lo stesso cielo
  let seme = 20261118;
  const rnd = (a, b) => { seme = (seme * 16807) % 2147483647; return a + (seme / 2147483647) * (b - a); };

  // oggetti del cosmo con un nome: il telescopio della torre dice cosa si sta guardando
  B.Cosmo = { oggetti: [] };
  const nomina = (obj, nome) => { obj.userData.nome = nome; B.Cosmo.oggetti.push({ obj, nome }); return obj; };

  /* ---------- la forma di un asteroide: un sasso irregolare a facce piatte, con bozzi e crateri ----------
     Lo spostamento dipende solo dalla direzione del vertice: i vertici doppi restano attaccati (niente crepe).
     Restituisce { geo, linea }: geo ha il colore per vertice (crateri scuri, bordi chiari; con lava = braci accese),
     linea ha le normali "a palla" per il contorno scuro. det = dettaglio dell'icosaedro (1 = 80 triangoli, 3 = 320, 5 = 720). */
  function geoAsteroide(seed, det, lava) {
    let s = (seed * 7919 + 17) % 2147483647; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 4; i++) r();
    const ge = new T.IcosahedronGeometry(1, det === undefined ? 3 : det), p = ge.attributes.position, n = p.count;
    const f = [0, 0, 0, 0, 0, 0].map(() => r() * 6.283), al = [0.82 + r() * 0.34, 0.68 + r() * 0.26, 0.8 + r() * 0.34];
    const crateri = [];
    for (let i = 0, nc = det === 0 ? 0 : 3 + Math.floor(r() * 3); i < nc; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u);
      crateri.push({ x: q * Math.cos(a), y: u, z: q * Math.sin(a), amp: 0.34 + r() * 0.3, prof: 0.15 + r() * 0.12 });
    }
    const col = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new T.Vector3();
    let faccia = 0;
    for (let j = 0; j < n; j++) {
      if (j % 3 === 0) faccia = (r() - 0.5) * 0.2;   // ogni faccia ha una sfumatura sua: il sasso resta leggibile anche in ombra
      v.fromBufferAttribute(p, j).normalize();
      let h = 1 + 0.2 * Math.sin(v.x * 2.1 + f[0]) * Math.cos(v.y * 1.7 + f[1]) + 0.14 * Math.sin(v.z * 2.6 + f[2] + v.x * 1.3)
        + 0.07 * Math.sin(v.x * 5.3 + f[3]) * Math.sin(v.y * 4.7 + f[4]) * Math.sin(v.z * 5.9 + f[5]);
      const grana = Math.sin(v.x * 9.1 + f[1]) * Math.sin(v.y * 8.3 + f[2]) * Math.sin(v.z * 7.7 + f[0]);
      let ombra = 0, bordo = 0;
      for (const c of crateri) {
        const q = Math.acos(Math.max(-1, Math.min(1, v.x * c.x + v.y * c.y + v.z * c.z))) / c.amp;
        if (q < 1) { h -= c.prof * (1 - q * q); ombra = Math.max(ombra, (1 - q * q) * 0.34 + 0.12); }
        else if (q < 1.4) { const k = 1 - (q - 1) / 0.4; h += c.prof * 0.4 * k; bordo = Math.max(bordo, k); }
      }
      nor.set([v.x, v.y, v.z], j * 3);
      p.setXYZ(j, v.x * h * al[0], v.y * h * al[1], v.z * h * al[2]);
      if (lava) {   // sasso infuocato: creste scure, solchi e crateri incandescenti
        const k = Math.max(0, Math.min(1, (0.93 - h) * 3 + grana * 0.7 + ombra * 2.2 + faccia));
        col.set(k < 0.5 ? [0.2 + k * 1.6, 0.1 + k * 0.6, 0.09 + k * 0.06] : [1, 0.4 + (k - 0.5) * 1.1, 0.12 + (k - 0.5) * 0.9], j * 3);
      } else {
        const chiazza = Math.sin(v.x * 1.9 + f[4]) * Math.sin(v.y * 2.3 + f[5]) + Math.sin(v.z * 3.1 + f[3]) * 0.5 > 0.25 ? 0.14 : 0;   // chiazze piu' scure, come i "mari" della luna
        const k = Math.max(0.28, Math.min(1, 0.8 + faccia + (h - 1) * 0.8 + grana * 0.1 - chiazza - ombra * 1.25 + bordo * 0.3));
        col.set([k, k * (0.96 + bordo * 0.04), k * (1.06 - bordo * 0.14 + ombra * 0.2)], j * 3);   // crateri freddi e scuri, bordi chiari e caldi
      }
    }
    ge.setAttribute('color', new T.BufferAttribute(col, 3));
    ge.computeVertexNormals(); ge.computeBoundingSphere();
    const linea = new T.BufferGeometry(); linea.setAttribute('position', p); linea.setAttribute('normal', new T.BufferAttribute(nor, 3)); linea.boundingSphere = ge.boundingSphere;
    return { geo: ge, linea };
  }
  B.Cosmo.geoAsteroide = geoAsteroide;

  /* =====================================================================
     LA PIETRA DELLE MURA (texture disegnate da codice, fatte una volta sola e condivise)
     Una sola texture di pietra (colore + rilievo) per mura, torri e Porta: conci irregolari a corsi con le fughe di malta.
     - "conci": i rettangoli delle pietre grandi; i pezzi lavorati (merli, cornici, cantonali, conci dell'arco) prendono
       ognuno UNA pietra della texture, cosi' non hanno fughe e non serve un secondo materiale;
     - "tas": un tassello di colore piatto dentro una pietra; ferro, foglie e altri pezzi a tinta unita puntano li' e
       prendono il colore dai vertici. Risultato: ogni tratto di mura e' UNA mesh e UNA chiamata di disegno.
     Sporco, umido, muschio e colature non stanno nella texture ma nel colore dei vertici (tempo()): non si ripetono mai.
     ===================================================================== */
  const TU = 6.4, TV = 3.2;                 // metri coperti dalla texture della pietra (1024 x 512 punti)
  const TAS = [150, 144, 132];              // colore del tassello piatto
  const esa = c => '#' + c.getHexString();
  const misto = (a, b, t, d) => esa(new T.Color(a).lerp(new T.Color(b), t).multiplyScalar(1 + (d || 0)));
  const grigio = v => { v = Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
  const casuale = s0 => { let s = s0; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  // dal disegno delle altezze (chiaro = sporge) alla mappa del rilievo; un po' sfocata e con la grana della pietra
  function rilievo(hc, forza, grana, R) {
    const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data, [cv, x] = B.tela(w, h);
    if (typeof src.length === 'number' && src.length >= w * h * 4) {
      let a = new Float32Array(w * h), b = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) a[i] = src[i * 4];
      for (let giro = 0; giro < 2; giro++) {
        for (let j = 0; j < h; j++) { const j0 = ((j + h - 1) % h) * w, j1 = j * w, j2 = ((j + 1) % h) * w; for (let i = 0; i < w; i++) { const i0 = (i + w - 1) % w, i2 = (i + 1) % w; b[j1 + i] = (a[j0 + i0] + a[j0 + i] + a[j0 + i2] + a[j1 + i0] + a[j1 + i] * 2 + a[j1 + i2] + a[j2 + i0] + a[j2 + i] + a[j2 + i2]) / 10; } }
        const q = a; a = b; b = q;
        if (giro === 0) for (let i = 0; i < w * h; i++) a[i] += (R() - 0.5) * grana;
      }
      const out = x.createImageData(w, h), d = out.data, k = forza / 255;
      for (let j = 0; j < h; j++) { const j0 = ((j + h - 1) % h) * w, j1 = j * w, j2 = ((j + 1) % h) * w; for (let i = 0; i < w; i++) {
        const dx = (a[j1 + (i + 1) % w] - a[j1 + (i + w - 1) % w]) * k, dy = (a[j2 + i] - a[j0 + i]) * k, l = Math.hypot(dx, dy, 1), o = (j1 + i) * 4;
        d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
      } }
      x.putImageData(out, 0, 0);
    }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
  }
  // grana fine su tutto il disegno (un punto alla volta)
  function sgrana(x, w, h, forza, R) {
    const im = x.getImageData(0, 0, w, h), d = im.data; if (typeof d.length !== 'number') return;
    for (let i = 0; i < d.length; i += 4) { const n = (R() - 0.5) * forza * (R() < 0.04 ? 2.6 : 1); d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9; }
    x.putImageData(im, 0, 0);
  }
  let _pietra = null;
  function texPietraMura() {
    if (_pietra) return _pietra;
    const W = 1024, H = 512, [cv, x] = B.tela(W, H), [hc, hx] = B.tela(W, H), R = casuale(90210);
    x.fillStyle = '#6a6156'; x.fillRect(0, 0, W, H); hx.fillStyle = grigio(58); hx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3200; i++) { x.fillStyle = R() < 0.5 ? 'rgba(158,146,124,0.4)' : 'rgba(36,30,26,0.32)'; x.fillRect(R() * W, R() * H, 1 + R() * 2.2, 1 + R() * 2.2); }   // sabbia della malta
    const corsi = [96, 56, 84, 62, 100, 48, 66], toni = ['#9c9484', '#8c857a', '#a89c85', '#827f79', '#b0a590', '#93836f', '#a39a8c', '#8f8b82'];
    const conci = []; let tas = null, y0 = 0;
    corsi.forEach((ch, r) => {
      const ws = []; let tot = 0; while (tot < W) { const w = R() < 0.2 ? 58 + R() * 40 : 98 + R() * 124; ws.push(w); tot += w; }
      const k = W / tot; let px = R() * 80;
      const posti = [];
      ws.forEach(w0 => { const w = w0 * k; if (ch > 80 && w < 150 && R() < 0.4) { const q = ch * (0.4 + R() * 0.2); posti.push([px, w, 0, q], [px, w, q, ch - q]); } else posti.push([px, w, 0, ch]); px += w; });
      posti.forEach(po => {
        const px = po[0], w = po[1], f = 2.4 + R() * 1.8, X0 = px + f, Y0 = y0 + po[2] + f + (R() - 0.5) * 2, X1 = px + w - f, Y1 = y0 + po[2] + po[3] - f + (R() - 0.5) * 2, LW = X1 - X0, LH = Y1 - Y0;
        const sm = () => 2.5 + R() * R() * 13, j = () => (R() - 0.5) * 2.4;
        const a = [sm(), sm(), sm(), sm(), sm(), sm(), sm(), sm()];
        const pts = [[X0, Y0 + a[0]], [X0 + a[1], Y0], [X0 + LW / 2, Y0 + j()], [X1 - a[2], Y0], [X1, Y0 + a[3]], [X1 + j() * 0.5, Y0 + LH / 2], [X1, Y1 - a[4]], [X1 - a[5], Y1], [X0 + LW / 2, Y1 + j()], [X0 + a[6], Y1], [X0, Y1 - a[7]], [X0 + j() * 0.5, Y0 + LH / 2]].map(p => [p[0] + j() * 0.5, p[1] + j() * 0.5]);
        const primo = !tas && r === 3 && LW > 70;
        const col = primo ? 'rgb(' + TAS.join(',') + ')' : misto(toni[(R() * toni.length) | 0], toni[(R() * toni.length) | 0], R(), (R() - 0.5) * 0.24);
        const liv = 150 + (R() - 0.4) * 60, mac = [], buchi = [], lich = [];
        for (let i = 0, n = 6 + R() * 9; i < n; i++) mac.push([R(), R(), 4 + R() * 16, 3 + R() * 9, R() < 0.55, 0.05 + R() * 0.1, R() * 3]);
        for (let i = 0, n = primo ? 0 : 8 + R() * 22; i < n; i++) buchi.push([R(), R(), 0.6 + R() * 1.6]);
        if (!primo && R() < 0.16) for (let i = 0, n = 3 + R() * 7; i < n; i++) lich.push([R(), R(), 1.5 + R() * 4.5, R() < 0.6]);
        const crepa = !primo && R() < 0.14 ? [R(), R() < 0.5 ? 0 : 1, R() * 0.5 + 0.3, (R() - 0.5) * 0.5, (R() - 0.5) * 0.4] : null;
        const rig = R() < 0.3 ? 6 + R() * 10 : 0, luce = (R() - 0.5) * 0.14;
        [0, -W].forEach(dx => {
          if (X1 + dx < -2 || X0 + dx > W + 2) return;
          const via = g => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + dx, p[1]) : g.moveTo(p[0] + dx, p[1])); g.closePath(); };
          x.save(); via(x); x.clip(); x.fillStyle = col; x.fillRect(X0 + dx - 3, Y0 - 3, LW + 6, LH + 6);
          const sf = x.createLinearGradient(0, Y0, 0, Y1); sf.addColorStop(0, luce > 0 ? 'rgba(255,250,236,' + luce.toFixed(3) + ')' : 'rgba(30,24,20,' + (-luce).toFixed(3) + ')'); sf.addColorStop(1, 'rgba(30,24,20,0.1)'); x.fillStyle = sf; x.fillRect(X0 + dx - 3, Y0 - 3, LW + 6, LH + 6);
          mac.forEach(m => { x.fillStyle = m[4] ? 'rgba(46,38,32,' + m[5].toFixed(3) + ')' : 'rgba(255,248,230,' + m[5].toFixed(3) + ')'; x.beginPath(); x.ellipse(X0 + dx + m[0] * LW, Y0 + m[1] * LH, m[2], m[3], m[6], 0, 7); x.fill(); });
          if (rig) { x.strokeStyle = 'rgba(40,32,28,0.1)'; x.lineWidth = 1; for (let q = -LH; q < LW; q += rig) { x.beginPath(); x.moveTo(X0 + dx + q, Y1); x.lineTo(X0 + dx + q + LH * 0.5, Y0); x.stroke(); } }   // segni dello scalpello
          buchi.forEach(b => { x.fillStyle = 'rgba(30,24,20,0.34)'; x.beginPath(); x.arc(X0 + dx + b[0] * LW, Y0 + b[1] * LH, b[2], 0, 7); x.fill(); x.fillStyle = 'rgba(255,250,236,0.16)'; x.fillRect(X0 + dx + b[0] * LW - b[2], Y0 + b[1] * LH + b[2], b[2] * 2, 1); });
          lich.forEach(l => { x.fillStyle = l[3] ? 'rgba(186,188,150,0.5)' : 'rgba(196,170,96,0.42)'; x.beginPath(); x.arc(X0 + dx + l[0] * LW, Y0 + l[1] * LH, l[2], 0, 7); x.fill(); });
          if (crepa) { x.strokeStyle = 'rgba(26,20,18,0.5)'; x.lineWidth = 1.3; x.beginPath(); const cx0 = X0 + dx + crepa[0] * LW, cy0 = crepa[1] ? Y1 : Y0, sy = crepa[1] ? -1 : 1; x.moveTo(cx0, cy0); x.lineTo(cx0 + crepa[3] * 30, cy0 + sy * LH * crepa[2] * 0.5); x.lineTo(cx0 + crepa[4] * 40, cy0 + sy * LH * crepa[2]); x.stroke(); }
          x.lineWidth = 9; x.strokeStyle = 'rgba(34,27,22,0.16)'; via(x); x.stroke(); x.lineWidth = 3.5; x.strokeStyle = 'rgba(28,22,19,0.3)'; via(x); x.stroke();
          x.fillStyle = 'rgba(255,250,236,0.15)'; x.fillRect(X0 + dx, Y0, LW, 3); x.fillStyle = 'rgba(22,17,15,0.2)'; x.fillRect(X0 + dx, Y1 - 4, LW, 4);
          x.restore();
          hx.save(); via(hx); hx.clip(); hx.fillStyle = grigio(liv); hx.fillRect(X0 + dx - 3, Y0 - 3, LW + 6, LH + 6);
          buchi.forEach(b => { hx.fillStyle = 'rgba(0,0,0,0.5)'; hx.beginPath(); hx.arc(X0 + dx + b[0] * LW, Y0 + b[1] * LH, b[2], 0, 7); hx.fill(); });
          if (crepa) { hx.strokeStyle = 'rgba(0,0,0,0.6)'; hx.lineWidth = 2; hx.beginPath(); const cx0 = X0 + dx + crepa[0] * LW, cy0 = crepa[1] ? Y1 : Y0, sy = crepa[1] ? -1 : 1; hx.moveTo(cx0, cy0); hx.lineTo(cx0 + crepa[3] * 30, cy0 + sy * LH * crepa[2] * 0.5); hx.lineTo(cx0 + crepa[4] * 40, cy0 + sy * LH * crepa[2]); hx.stroke(); }
          hx.lineWidth = 16; hx.strokeStyle = grigio(liv - 22); via(hx); hx.stroke(); hx.lineWidth = 9; hx.strokeStyle = grigio(liv - 48); via(hx); hx.stroke(); hx.lineWidth = 4; hx.strokeStyle = grigio(liv - 78); via(hx); hx.stroke();
          hx.restore();
        });
        if (LW > 104 && LH > 44 && !primo) conci.push([(X0 + 11) / W, 1 - (Y1 - 10) / H, (X1 - 11) / W, 1 - (Y0 + 10) / H]);
        if (primo) { const cx = ((X0 + X1) / 2 % W + W) % W; tas = { cx: Math.max(12, Math.min(W - 12, cx)), cy: (Y0 + Y1) / 2 }; }
      });
      y0 += ch;
    });
    // muschio nelle fughe, qua e la'
    for (let i = 0; i < 26; i++) { const yy = [96, 152, 236, 298, 398, 446, 512][(R() * 7) | 0], xx = R() * W, rx = 8 + R() * 22; [0, -W, W].forEach(dx => { x.fillStyle = 'rgba(66,82,44,0.34)'; x.beginPath(); x.ellipse(xx + dx, yy % H, rx, 2.5 + R() * 2.5, 0, 0, 7); x.fill(); }); }
    sgrana(x, W, H, 15, R);
    if (!tas) tas = { cx: 512, cy: 259 };
    x.fillStyle = 'rgb(' + TAS.join(',') + ')'; x.fillRect(tas.cx - 9, tas.cy - 9, 18, 18); hx.fillStyle = grigio(150); hx.fillRect(tas.cx - 11, tas.cy - 11, 22, 22);
    const map = B.tex(cv, true); map.anisotropy = 8;
    return (_pietra = { map, normal: rilievo(hc, 3.0, 4, R), conci, tas: [tas.cx / W, 1 - tas.cy / H] });
  }
  // il legno dei battenti: 8 tavole verticali (la texture copre un battente largo 2,5 m e alto 6 m); in cima una fascia di ferro piatto
  const FERRO_UV = [0.5, 1 - 12 / 1024], LEGNO_V = 0.96 / 6;
  let _legno = null;
  function texLegnoPorta() {
    if (_legno) return _legno;
    const W = 512, H = 1024, [cv, x] = B.tela(W, H), [hc, hx] = B.tela(W, H), R = casuale(4471), Y0 = 30;
    x.fillStyle = '#231812'; x.fillRect(0, 0, W, H); hx.fillStyle = grigio(40); hx.fillRect(0, 0, W, H);
    for (let p = 0; p < 8; p++) {
      const X0 = p * 64 + 2, LW = 60, col = misto('#5d4129', R() < 0.5 ? '#6f4d2f' : '#4a3323', R(), (R() - 0.5) * 0.16), liv = 150 + (R() - 0.5) * 36;
      x.fillStyle = col; x.fillRect(X0, Y0, LW, H - Y0); hx.fillStyle = grigio(liv); hx.fillRect(X0, Y0, LW, H - Y0);
      for (let i = 0; i < 46; i++) {   // venature
        const vx = X0 + R() * LW, on = R() * 6.3, am = 1 + R() * 2.5, sc = R() < 0.6, al = 0.08 + R() * 0.2;
        x.strokeStyle = sc ? 'rgba(28,17,10,' + al.toFixed(3) + ')' : 'rgba(214,170,116,' + (al * 0.6).toFixed(3) + ')'; x.lineWidth = 0.7 + R() * 1.4; hx.strokeStyle = sc ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.14)'; hx.lineWidth = x.lineWidth;
        [x, hx].forEach(g => { g.beginPath(); for (let yy = Y0; yy <= H; yy += 32) { const xx = Math.max(X0 + 1, Math.min(X0 + LW - 1, vx + Math.sin(yy * 0.012 + on) * am)); yy === Y0 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); });
      }
      for (let i = 0, n = R() * 2.4; i < n; i++) { const kx = X0 + 12 + R() * (LW - 24), ky = Y0 + 40 + R() * (H - Y0 - 80); for (let q = 4; q > 0; q--) { x.strokeStyle = 'rgba(26,15,9,' + (0.2 + q * 0.08) + ')'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(kx, ky, q * 2.2, q * 3.6, 0, 0, 7); x.stroke(); } x.fillStyle = 'rgba(20,12,8,0.75)'; x.beginPath(); x.ellipse(kx, ky, 2.4, 3.6, 0, 0, 7); x.fill(); hx.fillStyle = 'rgba(0,0,0,0.4)'; hx.beginPath(); hx.ellipse(kx, ky, 4, 6, 0, 0, 7); hx.fill(); }
      x.fillStyle = 'rgba(255,230,190,0.1)'; x.fillRect(X0, Y0, 2.5, H - Y0); x.fillStyle = 'rgba(12,7,4,0.36)'; x.fillRect(X0 + LW - 3.5, Y0, 3.5, H - Y0);
      hx.fillStyle = grigio(liv - 50); hx.fillRect(X0, Y0, 3, H - Y0); hx.fillRect(X0 + LW - 3, Y0, 3, H - Y0);
    }
    // in basso il legno e' piu' grigio e consumato (pioggia e anni)
    const gr = x.createLinearGradient(0, H - 260, 0, H); gr.addColorStop(0, 'rgba(120,112,100,0)'); gr.addColorStop(1, 'rgba(120,112,100,0.34)'); x.fillStyle = gr; x.fillRect(0, H - 260, W, 260);
    sgrana(x, W, H, 14, R);
    x.fillStyle = '#3b3633'; x.fillRect(0, 0, W, Y0 - 4); hx.fillStyle = grigio(150); hx.fillRect(0, 0, W, Y0 - 4);
    const map = B.tex(cv, true); map.anisotropy = 8;
    return (_legno = { map, normal: rilievo(hc, 2.6, 14, R) });
  }
  // la roccia del bordo dell'isola: strati orizzontali ondulati, crepe e grana
  let _roccia = null;
  function texRoccia() {
    if (_roccia) return _roccia;
    const S = 512, [cv, x] = B.tela(S, S), [hc, hx] = B.tela(S, S), R = casuale(31337);
    x.fillStyle = '#6f6660'; x.fillRect(0, 0, S, S); hx.fillStyle = grigio(120); hx.fillRect(0, 0, S, S);
    let yy = 0; const strati = [];
    while (yy < S) { const h = 14 + R() * 44; strati.push([yy, Math.min(h, S - yy), misto('#756b62', R() < 0.5 ? '#5d5650' : '#8a7d6d', R(), (R() - 0.5) * 0.2), 100 + R() * 90, 1 + ((R() * 3) | 0), R() * 6.3, 2 + R() * 7]); yy += h; }
    strati.forEach(s => [0, -S, S].forEach(dy => [x, hx].forEach((g, qi) => {
      g.fillStyle = qi ? grigio(s[3]) : s[2]; g.beginPath(); g.moveTo(0, s[0] + dy + s[1] + 8);
      for (let i = 0; i <= 32; i++) g.lineTo(i * 16, s[0] + dy + Math.sin(i / 32 * 6.2832 * s[4] + s[5]) * s[6] + Math.sin(i / 32 * 6.2832 * 5 + s[5] * 2) * 1.6);
      g.lineTo(S, s[0] + dy + s[1] + 8); g.closePath(); g.fill();
      if (!qi) { g.strokeStyle = 'rgba(24,18,16,0.34)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 32; i++) { const py = s[0] + dy + Math.sin(i / 32 * 6.2832 * s[4] + s[5]) * s[6] + Math.sin(i / 32 * 6.2832 * 5 + s[5] * 2) * 1.6; i ? g.lineTo(i * 16, py) : g.moveTo(0, py); } g.stroke(); }
    })));
    for (let i = 0; i < 150; i++) { const px = R() * S, py = R() * S, rx = 6 + R() * 26, ry = 3 + R() * 10, sc = R() < 0.55, al = 0.05 + R() * 0.1; [0, -S, S].forEach(dx => [0, -S, S].forEach(dy => { x.fillStyle = sc ? 'rgba(34,26,24,' + al.toFixed(3) + ')' : 'rgba(236,222,196,' + al.toFixed(3) + ')'; x.beginPath(); x.ellipse(px + dx, py + dy, rx, ry, 0, 0, 7); x.fill(); hx.fillStyle = sc ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.12)'; hx.beginPath(); hx.ellipse(px + dx, py + dy, rx, ry, 0, 0, 7); hx.fill(); })); }
    for (let i = 0; i < 22; i++) {   // crepe che scendono
      let px = R() * S, py = R() * S; const n = 3 + R() * 5, pts = [[px, py]]; for (let k = 0; k < n; k++) { px += (R() - 0.5) * 26; py += 10 + R() * 26; pts.push([px, py]); }
      [0, -S, S].forEach(dx => [0, -S].forEach(dy => [x, hx].forEach((g, qi) => { g.strokeStyle = qi ? 'rgba(0,0,0,0.7)' : 'rgba(20,15,14,0.5)'; g.lineWidth = qi ? 3 : 1.6; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(p[0] + dx, p[1] + dy) : g.moveTo(p[0] + dx, p[1] + dy)); g.stroke(); })));
    }
    sgrana(x, S, S, 22, R);
    const map = B.tex(cv, true); map.anisotropy = 4;
    return (_roccia = { map, normal: rilievo(hc, 3.4, 30, R) });
  }
  let _matMura = null, _matLegno = null, _matRoccia = null, _luceMura = null;
  const gmT = () => M('#ffffff').gradientMap;
  const matMura = () => { if (!_matMura) { const t = texPietraMura(); _matMura = new T.MeshToonMaterial({ map: t.map, normalMap: t.normal, normalScale: new T.Vector2(1.1, 1.1), vertexColors: true, gradientMap: gmT() }); } return _matMura; };
  const matLegnoPorta = () => { if (!_matLegno) { const t = texLegnoPorta(); _matLegno = new T.MeshToonMaterial({ map: t.map, normalMap: t.normal, normalScale: new T.Vector2(1, 1), vertexColors: true, gradientMap: gmT() }); } return _matLegno; };
  const matRoccia = () => { if (!_matRoccia) { const t = texRoccia(); _matRoccia = new T.MeshToonMaterial({ map: t.map, normalMap: t.normal, normalScale: new T.Vector2(1.3, 1.3), vertexColors: true, gradientMap: gmT() }); } return _matRoccia; };
  const luceMura = () => _luceMura || (_luceMura = B.Mluce('#ffb85a', 1));   // fiamme e vetri delle lanterne: si accendono la sera con le finestre

  /* ---------- il tempo sulla pietra: colore dei vertici (x, z = posizione nel borgo, y = altezza) ----------
     piede umido e piu' scuro col muschio, chiazze grandi, colature scure sotto la cornice (top = quota della cornice) */
  const rum = (x, z) => Math.sin(x * 0.37 + 1.3) * Math.cos(z * 0.41 + 0.7) * 0.5 + Math.sin(x * 1.13 + z * 0.71 + 2.1) * 0.3 + Math.sin(x * 2.9 - z * 2.3 + 4) * 0.2;
  const caso = (a, b) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
  function tempo(x, y, z, top, k0) {
    const n = rum(x + y * 0.6, z - y * 0.4), n2 = rum(x * 2.3 + 9 + y, z * 2.3 - y * 1.7);
    let k = (k0 || 1) * (0.97 + n * 0.1 + n2 * 0.045);
    const um = Math.max(0, 1 - y / (1.05 + n2 * 0.4));
    k *= 1 - um * um * 0.36;
    let verde = Math.max(0, um * um * (0.34 + 0.4 * n));
    if (top !== undefined) {
      const g = Math.max(0, 1 - (top - y) / 1.5);
      if (g > 0) { const c = caso(Math.round(x * 40), Math.round(z * 40)), st = c > 0.45 ? (c - 0.45) * 1.8 : 0; k *= 1 - g * (0.05 + st * 0.36); verde += g * st * 0.14; }
    }
    const caldo = n2 * 0.03;
    return [k * (1 - verde * 0.3 + caldo), k * (1 - verde * 0.03), k * (1 - verde * 0.44 - caldo)];
  }

  /* ---------- raccolta di facce: tutto quello che ci finisce dentro diventa UNA mesh (posizioni, normali, uv, colore dei vertici) ---------- */
  const V3 = (x, y, z) => new T.Vector3(x, y, z), SU = V3(0, 1, 0);
  function Racc() {
    const pos = [], nor = [], uv = [], col = [], e1 = new T.Vector3(), e2 = new T.Vector3(), n = new T.Vector3();
    const R = {
      n: 0,
      tri(a, b, c, ua, ub, uc, ca, cb, cc, verso) {
        e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); if (n.lengthSq() < 1e-14) return; n.normalize();
        if (verso && n.dot(verso) < 0) { let q = b; b = c; c = q; q = ub; ub = uc; uc = q; q = cb; cb = cc; cc = q; n.negate(); }
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); nor.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
        uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]); R.n++;
      },
      // quattro punti in giro; uvf(p, i) e colf(p, i) danno uv e colore di ogni punto
      q(a, b, c, d, uvf, colf, verso) {
        const ua = uvf(a, 0), ub = uvf(b, 1), uc = uvf(c, 2), ud = uvf(d, 3), ca = colf(a, 0), cb = colf(b, 1), cc = colf(c, 2), cd = colf(d, 3);
        R.tri(a, b, c, ua, ub, uc, ca, cb, cc, verso); R.tri(a, c, d, ua, uc, ud, ca, cc, cd, verso);
      },
      mesh(mat) {
        const ge = new T.BufferGeometry();
        ge.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); ge.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3));
        ge.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); ge.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3));
        ge.computeBoundingSphere(); ge.computeBoundingBox();
        const m = new T.Mesh(ge, mat); m.castShadow = true; m.receiveShadow = true; return m;
      }
    };
    return R;
  }
  const passi = (a, b, passo) => { const n = Math.max(1, Math.round((b - a) / passo)), out = []; for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n); return out; };
  /* una parete a griglia: punto = O + U*u*stringi(v) + V*v (us, vs = le righe della griglia). uv in metri (texture a ripetizione).
     o: { ou, ov, sv (metri per unita' di v), col(p), verso, salta(i, j), stringi(v) } */
  function faccia(R, O, U, V, us, vs, o) {
    const sv = o.sv || 1, G = [];
    for (let j = 0; j < vs.length; j++) {
      const riga = [], k = o.stringi ? o.stringi(vs[j]) : 1;
      for (let i = 0; i < us.length; i++) { const p = V3(0, 0, 0).copy(O).addScaledVector(U, us[i] * k).addScaledVector(V, vs[j]); riga.push({ p, uv: [(us[i] + (o.ou || 0)) / TU, (vs[j] * sv + (o.ov || 0)) / TV], c: o.col(p) }); }
      G.push(riga);
    }
    for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < us.length; i++) {
      if (o.salta && o.salta(i, j)) continue;
      const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i];
      R.tri(a.p, b.p, c.p, a.uv, b.uv, c.uv, a.c, b.c, c.c, o.verso); R.tri(a.p, c.p, d.p, a.uv, c.uv, d.uv, a.c, c.c, d.c, o.verso);
    }
  }
  /* una scatola orientata: C = centro, AX AY AZ = assi, sx sy sz = misure. facce = quali fare ('X' = verso +AX, 'x' = verso -AX, ...).
     uvPer(wu, hv, U, V) restituisce la funzione uv della faccia (punti nell'ordine: basso-sinistra, basso-destra, alto-destra, alto-sinistra) */
  const AXX = V3(1, 0, 0), AYY = V3(0, 1, 0), AZZ = V3(0, 0, 1);
  function scatola(R, C, AX, AY, AZ, sx, sy, sz, facce, uvPer, colf) {
    for (const f of facce) {
      const l = f.toLowerCase(), sg = f === l ? -1 : 1;
      const Nn = l === 'x' ? AX : l === 'y' ? AY : AZ, U = l === 'x' ? AZ : AX, V = l === 'y' ? AZ : AY;
      const hn = (l === 'x' ? sx : l === 'y' ? sy : sz) / 2, wu = l === 'x' ? sz : sx, hv = l === 'y' ? sz : sy;
      const c = V3(0, 0, 0).copy(C).addScaledVector(Nn, sg * hn), P = (a, b) => V3(0, 0, 0).copy(c).addScaledVector(U, a * wu / 2).addScaledVector(V, b * hv / 2);
      R.q(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), uvPer(wu, hv, U, V), colf, V3(0, 0, 0).copy(Nn).multiplyScalar(sg));
    }
  }
  const cassa = (R, x0, x1, y0, y1, z0, z1, facce, uvPer, colf) => scatola(R, V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), AXX, AYY, AZZ, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), facce, uvPer, colf);
  // una forma qualsiasi di three.js a tinta unita (uv = un punto solo)
  function aggiungi(R, geo, m4, uvPunto, tinta) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, a = V3(0, 0, 0), b = V3(0, 0, 0), c = V3(0, 0, 0);
    for (let i = 0; i + 2 < p.count; i += 3) { a.fromBufferAttribute(p, i).applyMatrix4(m4); b.fromBufferAttribute(p, i + 1).applyMatrix4(m4); c.fromBufferAttribute(p, i + 2).applyMatrix4(m4); R.tri(a, b, c, uvPunto, uvPunto, uvPunto, tinta, tinta, tinta); }
    if (g !== geo) g.dispose();
  }
  const m4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), V3(sx || 1, sy === undefined ? (sx || 1) : sy, sz === undefined ? (sx || 1) : sz));

  B.costruisciMuraCosmo = function (o) {
    const { scene, ostacoli, anim, fadeVoci, edifici } = o;
    const ostBox = (cx, cz, w, d) => ostacoli.push({ t: 'b', x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });
    const gm = M('#ffffff').gradientMap, coppi = '#b0583f';
    /* =================================================================
       LE MURA: pietra vera a corsi irregolari, con il tempo addosso.
       Ogni tratto, ogni torre e la Porta sono UNA mesh di pietra (piu' i vetri delle lanterne): poche chiamate di disegno.
       Gli ingombri per le collisioni (ostBox) e le voci che sbiadiscono (fadeVoci) sono quelli di sempre.
       ================================================================= */
    const PT = texPietraMura(), MAT = matMura();
    // numeri casuali delle mura: una serie a parte, cosi' il cosmo (che usa rnd) resta quello di sempre
    let semeM = 7031977; const rm = (a, b) => { semeM = (semeM * 16807) % 2147483647; return a + (semeM / 2147483647) * (b - a); };
    const tinta = hex => { const c = new T.Color(hex); return [c.r * 255 / TAS[0], c.g * 255 / TAS[1], c.b * 255 / TAS[2]]; };   // colore pieno, da usare col tassello piatto
    const uvTas = () => () => PT.tas, FERRO = tinta('#2b2725'), ferroCol = () => FERRO;
    // uv a ripetizione, in metri
    const uvT = (ou, ov) => (wu, hv, U, V) => p => [(p.dot(U) + ou) / TU, (p.dot(V) + ov) / TV];
    // uv di UNA pietra della texture (ritagliata sulle proporzioni della faccia, girata se serve)
    const uvC = (wu, hv) => {
      const c = PT.conci[(rm(0, 1) * PT.conci.length) | 0]; let u0 = c[0], v0 = c[1], u1 = c[2], v1 = c[3];
      const rw = (u1 - u0) * TU, rh = (v1 - v0) * TV, gira = (wu < hv) !== (rw < rh), fw = gira ? hv : wu, fh = gira ? wu : hv;
      if (fw / fh > rw / rh) { const q = (rh - rw * fh / fw) / 2 / TV; v0 += q; v1 -= q; } else { const q = (rw - rh * fw / fh) / 2 / TU; u0 += q; u1 -= q; }
      const q = gira ? [[u0, v1], [u0, v0], [u1, v0], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      return (p, i) => q[i];
    };
    const perTinta = (colf, k) => p => { const c = colf(p); return [c[0] * k, c[1] * k * 0.995, c[2] * k * 0.97]; };
    // un concio lavorato (una pietra sola, un po' piu' chiara o piu' scura delle vicine)
    const concio = (R, C, AX, AY, AZ, sx, sy, sz, facce, colf, k) => scatola(R, C, AX, AY, AZ, sx, sy, sz, facce, uvC, perTinta(colf, (k || 1.04) * rm(0.95, 1.05)));
    const concioA = (R, x0, x1, y0, y1, z0, z1, facce, colf, k) => concio(R, V3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), AXX, AYY, AZZ, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), facce, colf, k);
    const luci = [];   // dove fanno luce lanterne e torce: { x, y, z, nx, nz } (posizione nel mondo e verso del muro)

    /* ---------- edera: tralci che salgono, fatti di foglie vere (tre triangoli l'una) ---------- */
    const VERDI = ['#243f1f', '#2f5224', '#385f28', '#43692c', '#294a21', '#33582a', '#5a6630', '#20381c'].map(tinta);
    function foglia(R, c, U, N, s, col) {
      const th = rm(-1, 1), cs = Math.cos(th), sn = Math.sin(th);
      const A = V3(0, 0, 0).addScaledVector(U, cs).addScaledVector(SU, sn).addScaledVector(N, rm(-0.45, 0.45)), Bv = V3(0, 0, 0).addScaledVector(U, -sn).addScaledVector(SU, cs).addScaledVector(N, rm(-0.5, 0.15));
      const P = (a, b) => V3(0, 0, 0).copy(c).addScaledVector(A, a * s).addScaledVector(Bv, b * s);
      const tip = P(0, -1), r = P(0.85, -0.1), l = P(-0.85, -0.1), tr = P(0.45, 0.72), tl = P(-0.45, 0.72), sc = [col[0] * 0.74, col[1] * 0.74, col[2] * 0.74], ch = [col[0] * 1.16, col[1] * 1.16, col[2] * 1.1];
      R.tri(tip, r, l, PT.tas, PT.tas, PT.tas, ch, col, col, N); R.tri(l, r, tr, PT.tas, PT.tas, PT.tas, col, col, sc, N); R.tri(l, tr, tl, PT.tas, PT.tas, PT.tas, col, sc, sc, N);
    }
    function edera(R, O, U, N, larg, alt) {
      for (let t = 0, nt = 3 + ((rm(0, 1) * 3) | 0); t < nt; t++) {
        let u = rm(-larg / 2, larg / 2) * 0.7, v = 0, dir = rm(-0.3, 0.3); const cima = alt * rm(0.5, 1);
        while (v < cima) {
          v += rm(0.1, 0.17); u += dir * 0.12 + rm(-0.05, 0.05); if (rm(0, 1) < 0.1) dir = rm(-0.6, 0.6);
          const fitto = 1 - v / cima * 0.45;
          for (let k = 0, nf = rm(0, 1) < 0.7 * fitto ? 3 : 2; k < nf; k++) {
            const fuori = rm(0.025, 0.13), col = VERDI[(rm(0, 1) * VERDI.length) | 0], om = 0.66 + fuori * 3.2;
            foglia(R, V3(0, 0, 0).copy(O).addScaledVector(U, u + rm(-0.24, 0.24) * fitto).addScaledVector(SU, v + rm(-0.1, 0.1)).addScaledVector(N, fuori), U, N, rm(0.085, 0.15), [col[0] * om, col[1] * om, col[2] * om]);
          }
        }
      }
    }
    // ciuffi d'erba al piede del muro
    const ERBE = ['#4a6a2c', '#5d7a34', '#75843c', '#8a8648'].map(tinta);
    function erba(R, O, U, N, lung) {
      for (let i = 0, n = Math.round(lung / 1.5); i < n; i++) {
        if (rm(0, 1) < 0.35) continue;
        const c = V3(0, 0, 0).copy(O).addScaledVector(U, rm(-lung / 2, lung / 2)).addScaledVector(N, rm(0.02, 0.12));
        for (let k = 0, nk = 4 + ((rm(0, 1) * 4) | 0); k < nk; k++) {
          const b = V3(0, 0, 0).copy(c).addScaledVector(U, rm(-0.14, 0.14)).addScaledVector(N, rm(-0.02, 0.1)), w = rm(0.025, 0.045), h = rm(0.14, 0.36), col = ERBE[(rm(0, 1) * ERBE.length) | 0];
          const cima = V3(0, 0, 0).copy(b).addScaledVector(SU, h).addScaledVector(U, rm(-0.12, 0.12)).addScaledVector(N, rm(0, 0.12));
          R.tri(V3(0, 0, 0).copy(b).addScaledVector(U, -w), V3(0, 0, 0).copy(b).addScaledVector(U, w), cima, PT.tas, PT.tas, PT.tas, [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6], [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6], col, N);
        }
      }
    }
    /* lanterna di ferro battuto appesa a un braccio. O = punto sul muro, N = verso fuori dal muro. Il vetro va in Rl (materiale che si accende la sera) */
    function lanternaMura(R, Rl, O, N, mondo) {
      const U = V3(-N.z, 0, N.x), P = (u, y, n) => V3(0, 0, 0).copy(O).addScaledVector(U, u).addScaledVector(SU, y).addScaledVector(N, n);
      const sc = (c, sx, sy, sz, R2, col) => scatola(R2 || R, c, U, SU, N, sx, sy, sz, 'xXyYzZ', uvTas, col || ferroCol);
      sc(P(0, 0.38, 0.02), 0.1, 0.34, 0.04); sc(P(0, 0.5, 0.2), 0.035, 0.035, 0.4); sc(P(0, 0.42, 0.36), 0.02, 0.14, 0.02);   // piastra, braccio, gancio
      { const a = P(0, 0.34, 0.03), b = P(0, 0.48, 0.2), d = V3(0, 0, 0).subVectors(b, a), c = V3(0, 0, 0).addVectors(a, b).multiplyScalar(0.5), ax = d.clone().normalize(), ay = V3(0, 0, 0).crossVectors(ax, U).normalize(); scatola(R, c, U, ay, ax, 0.025, 0.025, d.length(), 'xXyY', uvTas, ferroCol); }   // saetta
      const L = P(0, 0.16, 0.36);
      sc(V3(0, 0, 0).copy(L).addScaledVector(SU, 0.165), 0.25, 0.03, 0.25); sc(V3(0, 0, 0).copy(L).addScaledVector(SU, -0.165), 0.21, 0.03, 0.21);
      sc(V3(0, 0, 0).copy(L).addScaledVector(SU, 0.23), 0.13, 0.1, 0.13); sc(V3(0, 0, 0).copy(L).addScaledVector(SU, -0.2), 0.07, 0.05, 0.07);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => sc(V3(0, 0, 0).copy(L).addScaledVector(U, q[0] * 0.095).addScaledVector(N, q[1] * 0.095), 0.022, 0.3, 0.022));
      scatola(Rl, L, U, SU, N, 0.17, 0.3, 0.17, 'xXzZ', () => () => [0, 0], () => [1, 1, 1]);
      if (mondo) { const w = mondo(L); luci.push({ x: w[0], y: L.y, z: w[1], nx: mondo(V3(N.x, 0, N.z), true)[0], nz: mondo(V3(N.x, 0, N.z), true)[1], d: 0.36 }); }
    }
    /* torcia al muro (ai lati della Porta): piastra, braccio, coppa di ferro e fiamma */
    function torciaMura(R, Rl, O, N, mondo) {
      const U = V3(-N.z, 0, N.x), P = (u, y, n) => V3(0, 0, 0).copy(O).addScaledVector(U, u).addScaledVector(SU, y).addScaledVector(N, n);
      scatola(R, P(0, 0, 0.02), U, SU, N, 0.14, 0.4, 0.04, 'xXyYZ', uvTas, ferroCol);
      scatola(R, P(0, 0.1, 0.07), U, SU, N, 0.2, 0.05, 0.1, 'xXyYZ', uvTas, ferroCol);
      const a = P(0, -0.12, 0.05), b = P(0, 0.42, 0.34), d = V3(0, 0, 0).subVectors(b, a), ax = d.clone().normalize(), ay = V3(0, 0, 0).crossVectors(ax, U).normalize(), LEGNO = tinta('#4a3524');
      scatola(R, V3(0, 0, 0).addVectors(a, b).multiplyScalar(0.5), U, ay, ax, 0.055, 0.055, d.length(), 'xXyY', uvTas, () => LEGNO);
      const q = new T.Quaternion().setFromUnitVectors(SU, ax), mm = (p, s, sy) => new T.Matrix4().compose(p, q, V3(s, sy || s, s));
      aggiungi(R, new T.CylinderGeometry(0.115, 0.06, 0.16, 7, 1, true), mm(V3(0, 0, 0).copy(b).addScaledVector(ax, 0.06), 1), PT.tas, FERRO);
      aggiungi(R, new T.CylinderGeometry(0.125, 0.125, 0.03, 7), mm(V3(0, 0, 0).copy(b).addScaledVector(ax, 0.13), 1), PT.tas, FERRO);
      const f = V3(0, 0, 0).copy(b).addScaledVector(ax, 0.13);
      aggiungi(Rl, new T.ConeGeometry(0.1, 0.36, 6), new T.Matrix4().makeTranslation(f.x, f.y + 0.17, f.z), [0, 0], [1, 1, 1]);
      aggiungi(Rl, new T.ConeGeometry(0.065, 0.2, 5), new T.Matrix4().makeTranslation(f.x + U.x * 0.05, f.y + 0.1, f.z + U.z * 0.05), [0, 0], [1, 1, 1]);
      aggiungi(Rl, new T.IcosahedronGeometry(0.085, 0), new T.Matrix4().makeTranslation(f.x, f.y + 0.03, f.z), [0, 0], [1, 1, 1]);
      if (mondo) { const w = mondo(V3(f.x, f.y, f.z)), nn = mondo(V3(N.x, 0, N.z), true); luci.push({ x: w[0], y: f.y + 0.15, z: w[1], nx: nn[0], nz: nn[1], d: 0.36, forte: 1.25 }); }
    }
    // muretto con i merli e le loro copertine: lungo U da u0 a u1, spesso sp verso -N a partire dal filo esterno E (punto a u = 0, alla quota del camminamento)
    function parapetto(R, E, U, N, u0, u1, centri, lm, colf, ou, ov) {
      const sp = 0.38, hb = 0.4, hm = 0.56, P = (u, y, n) => V3(0, 0, 0).copy(E).addScaledVector(U, u).addScaledVector(SU, y).addScaledVector(N, n);
      scatola(R, P((u0 + u1) / 2, hb / 2, -sp / 2), U, SU, N, u1 - u0, hb, sp, 'zZY', uvT(ou, ov), colf);
      centri.forEach(c => {
        scatola(R, P(c, hb + hm / 2, -sp / 2), U, SU, N, lm, hm, sp, 'xXzZ', uvT(ou + c * 0.37, ov + 0.41), colf);
        concio(R, P(c, hb + hm + 0.05, -sp / 2), U, SU, N, lm + 0.1, 0.1, sp + 0.1, 'xXyYzZ', colf, 1.1);
      });
    }

    // un tratto di muro (diviso in pezzi da ~9 m: diventano trasparenti solo quelli davanti alla camera)
    function muro(x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 9)), a = Math.atan2(x1 - x0, z1 - z0);
      // verso l'esterno del borgo (per i merli)
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, cxB = (PZ.x0 + PZ.x1) / 2, czB = (PZ.z0 + PZ.z1) / 2;
      const ox = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.sign(mx - cxB), oz = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? Math.sign(mz - czB) : 0;
      const ca = Math.cos(a), sa = Math.sin(a), MS = MURA.sp / 2, H = MURA.h;
      for (let i = 0; i < n; i++) {
        const ax = x0 + (x1 - x0) * i / n, az = z0 + (z1 - z0) * i / n, bx = x0 + (x1 - x0) * (i + 1) / n, bz = z0 + (z1 - z0) * (i + 1) / n;
        const l = L / n, cx = (ax + bx) / 2, cz = (az + bz) / 2;
        const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = a; scene.add(g);
        const lato = (ox || oz) ? ((Math.cos(a) * ox - Math.sin(a) * oz) >= 0 ? 1 : -1) : 1;
        // stile moderno (src/borgo/stile-moderno.js): al posto del muro di pietra, la fila di palazzi della citta' (stessi ingombri)
        if (B.Moderno) {
          B.Moderno.muro(g, L / n + (i === 0 ? 0.34 : 0) + (i === n - 1 ? 0.34 : 0), lato, Math.round(Math.abs(cx * 3.1 + cz * 7.7)));
          fadeVoci.push({ g, x: cx, z: cz, w: Math.abs(bx - ax) + MURA.sp, d: Math.abs(bz - az) + MURA.sp, tipo: 'edificio' });
          ostBox(cx, cz, Math.abs(bx - ax) + MURA.sp, Math.abs(bz - az) + MURA.sp);
          continue;
        }
        const R = Racc(), col = (top, k) => p => tempo(cx + p.x * ca + p.z * sa, p.y, cz - p.x * sa + p.z * ca, top, k);
        const za = -l / 2 - (i === 0 ? 0.34 : 0), zb = l / 2 + (i === n - 1 ? 0.34 : 0), lz = zb - za, us = passi(za, zb, 0.56);
        [1, -1].forEach(sg => {
          const N = V3(sg, 0, 0), ou = rm(0, TU), ov = rm(0, TV), fuori = sg === lato;
          // scarpa (il piede che si allarga) e parete
          faccia(R, V3(sg * (MS + 0.16), 0, 0), AZZ, V3(-sg * 0.14, 0.75, 0), us, [0, 0.5, 1], { ou, ov, sv: 0.76, col: col(undefined, 0.88), verso: N });
          faccia(R, V3(sg * MS, 0, 0), AZZ, SU, us, [0.75, 1.15, 1.75, 2.4, 2.95, H], { ou, ov: ov + 0.3, col: col(H), verso: N });
          faccia(R, V3(sg * MS, 0.75, 0), AZZ, V3(sg * 0.02, 0, 0), [za, zb], [0, 1], { ou, ov, col: col(undefined, 0.8), verso: SU });
          // lesena dove due pezzi si incontrano (nasconde la giuntura)
          if (i > 0) {
            concioA(R, sg * (MS - 0.02), sg * (MS + 0.2), 0, 0.78, -l / 2 - 0.34, -l / 2 + 0.34, (sg > 0 ? 'X' : 'x') + 'zZY', col(undefined, 0.84), 1);
            for (let k = 0, y = 0.78; k < 6; k++, y += 0.437) { const hw = 0.25; concioA(R, sg * (MS - 0.02), sg * (MS + 0.1), y, y + 0.43, -l / 2 - hw, -l / 2 + hw, (sg > 0 ? 'X' : 'x') + 'zZ', col(H), 1.02); }
          }
          erba(R, V3(sg * (MS + 0.17), 0.0, 0), AZZ, N, l);
          if (rm(0, 1) < (fuori ? 0.3 : 0.42)) { const ez = rm(-l / 2 + 1.6, l / 2 - 1.6); edera(R, V3(sg * (MS + 0.01), 0.55, ez), AZZ, N, rm(1.4, 2.6), rm(1.6, fuori ? 3.6 : 2.8)); edera(R, V3(sg * (MS + 0.14), 0, ez), AZZ, N, 1.2, 0.7); }
        });
        // cornice in aggetto: i suoi conci sono anche le lastre del camminamento
        const nb = Math.max(2, Math.round(lz / 1.15));
        for (let k = 0; k < nb; k++) concioA(R, -MS - 0.13, MS + 0.13, H, H + 0.2, za + lz * k / nb, za + lz * (k + 1) / nb, 'xXyY', col(H + 2, 1), 1.02);
        // parapetto coi merli sul lato di fuori, cordolo sul lato della piazza
        const nm = Math.max(2, Math.round(l / 1.35)), centri = []; for (let k = 0; k < nm; k++) centri.push(-l / 2 + (k + 0.5) * l / nm);
        parapetto(R, V3(lato * (MS + 0.1), H + 0.2, 0), AZZ, V3(lato, 0, 0), za, zb, centri, 0.78, col(H + 3), rm(0, TU), rm(0, TV));
        const nc = Math.max(2, Math.round(lz / 1.7));
        for (let k = 0; k < nc; k++) concioA(R, -lato * (MS + 0.1), -lato * (MS - 0.14), H + 0.2, H + 0.38, za + lz * k / nc, za + lz * (k + 1) / nc, 'xXY', col(H + 3), 1.06);
        g.add(R.mesh(MAT));
        fadeVoci.push({ g, x: cx, z: cz, w: Math.abs(bx - ax) + MURA.sp, d: Math.abs(bz - az) + MURA.sp, tipo: 'edificio' });
        ostBox(cx, cz, Math.abs(bx - ax) + MURA.sp, Math.abs(bz - az) + MURA.sp);
      }
    }
    // torre delle mura: pianta quadrata con la scarpa, cantonali, fasce, feritoie vere, merli o tetto di coppi. opz.lanterne: [[dx, dz, u, y]]
    const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    function torre(x, z, lato, alta, tetto, opz) {
      opz = opz || {};
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      if (B.Moderno) {   // stile moderno: torre di vetro e pietra con gli spigoli di luce (stessi ingombri)
        B.Moderno.torre(g, lato, alta, tetto);
        fadeVoci.push({ g, x, z, w: lato + 0.5, d: lato + 0.5, tipo: 'edificio' });
        ostBox(x, z, lato + 0.5, lato + 0.5);
        return g;
      }
      const R = Racc(), Rl = Racc(), a = lato / 2, col = (top, k) => p => tempo(x + p.x, p.y, z + p.z, top, k), mondo = (p, dir) => dir ? [p.x, p.z] : [x + p.x, z + p.z];
      const y1 = alta * 0.45, y2 = alta * 0.75, vs = [0.9]; if (y1 - 0.45 > 2) vs.push(1.5); vs.push(y1 - 0.45, y1 + 0.45, y2 - 0.45, y2 + 0.45); if (alta - y2 - 0.45 > 1.2) vs.push(alta - 0.6); vs.push(alta);
      const us = passi(-a, -0.085, 0.8).concat(passi(0.085, a, 0.8)), iS = us.indexOf(-0.085), jS = [vs.indexOf(y1 - 0.45), vs.indexOf(y2 - 0.45)];
      const ou = rm(0, TU), ov = rm(0, TV);
      DIR.forEach((d, f) => {
        const N = V3(d[0], 0, d[1]), U = V3(-d[1], 0, d[0]), P = (u, y, n) => V3(0, 0, 0).addScaledVector(U, u).addScaledVector(SU, y).addScaledVector(N, a + n);
        // scarpa e parete (con i fori delle feritoie)
        faccia(R, V3(0, 0, 0).addScaledVector(N, a + 0.25), U, V3(0, 0.9, 0).addScaledVector(N, -0.19), passi(-a - 0.25, a + 0.25, 0.9), [0, 0.5, 1], { ou: ou + f * lato, ov, sv: 0.92, col: col(undefined, 0.88), verso: N, stringi: v => (a + 0.25 - 0.19 * v) / (a + 0.25) });
        faccia(R, V3(0, 0, 0).addScaledVector(N, a), U, SU, us, vs, { ou: ou + f * lato + 1.7, ov, col: col(alta), verso: N, salta: (i, j) => i === iS && (j === jS[0] || j === jS[1]) });
        [y1, y2].forEach(yc => {
          // strombatura scura della feritoia e i suoi conci
          const b = 0.3, q = (u, y, n) => P(u, yc + y, n), sc = () => [0.5, 0.48, 0.46], bu = () => [0.05, 0.045, 0.06], mix = (p, i) => (i === 0 || i === 3) ? sc() : bu();
          R.q(q(-0.085, -0.45, 0), q(-0.05, -0.42, -b), q(-0.05, 0.42, -b), q(-0.085, 0.45, 0), uvTas(), (p, i) => (i === 0 || i === 3) ? sc() : bu(), U);
          R.q(q(0.085, -0.45, 0), q(0.05, -0.42, -b), q(0.05, 0.42, -b), q(0.085, 0.45, 0), uvTas(), mix, V3(0, 0, 0).copy(U).negate());
          R.q(q(-0.085, -0.45, 0), q(0.085, -0.45, 0), q(0.05, -0.42, -b), q(-0.05, -0.42, -b), uvTas(), (p, i) => i < 2 ? sc() : bu(), SU);
          R.q(q(-0.085, 0.45, 0), q(0.085, 0.45, 0), q(0.05, 0.42, -b), q(-0.05, 0.42, -b), uvTas(), (p, i) => i < 2 ? [0.3, 0.29, 0.28] : bu(), V3(0, -1, 0));
          R.q(q(-0.05, -0.42, -b), q(0.05, -0.42, -b), q(0.05, 0.42, -b), q(-0.05, 0.42, -b), uvTas(), bu, N);
          concio(R, q(0, 0.56, 0.008), U, SU, N, 0.62, 0.22, 0.04, 'xXyYZ', col(alta), 1.03); concio(R, q(0, -0.54, 0.015), U, SU, N, 0.5, 0.18, 0.06, 'xXyYZ', col(alta), 1.02);
        });
        // fasce (cordoni) sopra la scarpa e sotto la cima, mensole e cornice in cima
        [[0.86, 1.02, 0.08], [alta - 0.92, alta - 0.78, 0.06]].forEach(q => { const nb = Math.round(lato / 1.1), pr = q[2], lu = f % 2 ? a : a + pr; for (let k = 0; k < nb; k++) concio(R, P(-lu + (k + 0.5) * 2 * lu / nb, (q[0] + q[1]) / 2, pr / 2), U, SU, N, 2 * lu / nb, q[1] - q[0], pr, 'yYZ' + (f % 2 ? '' : 'xX'), col(alta), 1.08); });
        { const nm = Math.round(lato / 0.62); for (let k = 0; k < nm; k++) concio(R, P(-a + (k + 0.5) * lato / nm, alta - 0.16, 0.085), U, SU, N, 0.2, 0.3, 0.17, 'xXyZ', col(alta), 0.98); }
        { const nb = Math.round(lato / 1.2), pr = 0.225, lu = f % 2 ? a : a + pr; for (let k = 0; k < nb; k++) concio(R, P(-lu + (k + 0.5) * 2 * lu / nb, alta + 0.15, pr / 2), U, SU, N, 2 * lu / nb, 0.3, pr, 'yYZ' + (f % 2 ? '' : 'xX'), col(alta + 2), 1.1); }
        erba(R, P(0, 0, 0.26), U, N, lato);
      });
      // cantonali: conci lunghi e corti alternati sugli spigoli
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach((c, qi) => {
        for (let k = 0, y = 1.02; y + 0.3 < alta - 0.92; k++, y += 0.44) {
          const lx = (k + qi) % 2 ? 0.74 : 0.42, lzz = (k + qi) % 2 ? 0.42 : 0.74, pr = 0.022, h = Math.min(0.43, alta - 0.92 - y);
          concioA(R, c[0] * (a + pr), c[0] * (a + pr - lx), y, y + h, c[1] * (a + pr), c[1] * (a + pr - lzz), 'xXzZ', col(alta), 1.03);
        }
      });
      const yt = alta + 0.3;
      if (tetto) {
        B.PM.tettoPadiglione(g, { a: lato * 0.58, h: lato * 0.75, y: yt, colore: coppi, r: 0.13 });   // coppi veri a corsi, come le case (piazza-modelli.js)
        aggiungi(R, new T.SphereGeometry(0.14, 7, 5), m4(0, yt + lato * 0.75 + 0.1, 0), PT.tas, tinta('#b98a3c'));
        aggiungi(R, new T.CylinderGeometry(0.03, 0.05, 0.3, 5), m4(0, yt + lato * 0.75 + 0.3, 0), PT.tas, tinta('#8a6a34'));
      } else {
        // terrazza lastricata, muretto e merli (agli angoli e due per lato)
        const e = a + 0.225, ot = rm(0, TU);
        faccia(R, V3(0, yt, 0), AXX, AZZ, passi(-e, e, 1.4), passi(-e, e, 1.4), { ou: ot, ov: ot, col: col(undefined, 0.86), verso: SU });
        DIR.forEach((d, f) => {
          const N = V3(d[0], 0, d[1]), U = V3(-d[1], 0, d[0]), gap = (2 * e - 1.44 - 1.24) / 3, c = 0.31 + gap / 2;
          parapetto(R, V3(0, yt, 0).addScaledVector(N, e), U, N, -e, e, [-c, c], 0.62, col(alta + 3), ot + f * 1.3, ot);
        });
        [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(c => {
          cassa(R, c[0] * e, c[0] * (e - 0.72), yt + 0.4, yt + 0.96, c[1] * e, c[1] * (e - 0.72), 'xXzZ', uvT(ot, ot), col(alta + 3));
          concioA(R, c[0] * (e + 0.05), c[0] * (e - 0.77), yt + 0.96, yt + 1.06, c[1] * (e + 0.05), c[1] * (e - 0.77), 'xXyYzZ', col(alta + 3), 1.1);
        });
      }
      // lanterne: sul lato che guarda la piazza (o dove dice opz.lanterne)
      let lan = opz.lanterne;
      if (!lan) { const dxc = CX - x, dzc = CZ - z, d = Math.abs(dxc) / PZ.w > Math.abs(dzc) / PZ.d ? [Math.sign(dxc), 0] : [0, Math.sign(dzc)], U = [-d[1], d[0]], su = Math.sign(U[0] * dxc + U[1] * dzc) || 1; lan = [[d[0], d[1], su * Math.min(a - 0.6, 1.45), 2.35]]; }
      lan.forEach(q => { const N = V3(q[0], 0, q[1]), U = V3(-q[1], 0, q[0]); lanternaMura(R, Rl, V3(0, q[3], 0).addScaledVector(N, a).addScaledVector(U, q[2]), N, mondo); });
      if (opz.edera) { const d = opz.edera, N = V3(d[0], 0, d[1]), U = V3(-d[1], 0, d[0]); edera(R, V3(0, 0.3, 0).addScaledVector(N, a + 0.02).addScaledVector(U, d[2]), U, N, 2.2, alta * 0.8); edera(R, V3(0, 0, 0).addScaledVector(N, a + 0.2).addScaledVector(U, d[2]), U, N, 1.6, 0.9); }
      g.add(R.mesh(MAT));
      if (Rl.n) { const v = Rl.mesh(luceMura()); v.castShadow = false; g.add(v); }
      fadeVoci.push({ g, x, z, w: lato + 0.5, d: lato + 0.5, tipo: 'edificio' });
      ostBox(x, z, lato + 0.5, lato + 0.5);
      return g;
    }

    const { s, n, e, o: w } = MURA;
    // torri agli angoli e a meta' dei lati (a ovest, a meta', c'e' gia' la Torre dell'Orologio: la torre va piu' a sud)
    const TA = 4.4, tA = TA / 2 + 0.25;
    [[w, n], [e, n], [w, s], [e, s]].forEach((p, i) => torre(p[0], p[1], TA, 5.8, true, i === 1 ? { edera: [-1, 0, -1.2] } : i === 2 ? { edera: [0, -1, -1.2] } : null));
    torre(-27, n, 3.6, 4.8, false); torre(27, n, 3.6, 4.8, false, { edera: [0, 1, 0.9] });
    torre(-28, s, 3.6, 4.8, false, { edera: [0, -1, 0.9] }); torre(28, s, 3.6, 4.8, false);
    torre(e, 30, 3.6, 4.8, false, { edera: [-1, 0, 0.9] }); torre(w, 52, 3.6, 4.8, false);
    // tratti di muro tra le torri
    muro(w + tA, n, -27 - 2, n); muro(-27 + 2, n, 27 - 2, n); muro(27 + 2, n, e - tA, n);
    muro(e, n + tA, e, 30 - 2); muro(e, 30 + 2, e, s - tA);
    muro(w, n + tA, w, 52 - 2); muro(w, 52 + 2, w, s - tA);
    muro(w + tA, s, -28 - 2, s); muro(-28 + 2, s, -PORTA.torri, s);
    muro(PORTA.torri, s, 28 - 2, s); muro(28 + 2, s, e - tA, s);

    /* ---------- la Porta del Borgo (a sud) ----------
       Arco di conci veri con la chiave di volta, battenti di tavole di quercia con bande e borchie di ferro, saracinesca alzata,
       sbarra di legno dalla parte della piazza (la Porta e' chiusa: fuori c'e' il vuoto), torce che si accendono la sera. */
    (function porta() {
      const g = new T.Group(); g.position.set(PORTA.x, 0, s); scene.add(g);
      const LA = 4.4, HA = 6.2, P = PORTA.mezza, Y0 = 3.0, ZF = 1.1;
      if (B.Moderno) {
        // stile moderno: l'ingresso di THE BORG (arco di pietra chiara, scritta e cubo che si illuminano), torri moderne ai lati
        B.Moderno.ingresso(g, 2 * P, LA);
        [-1, 1].forEach(lato => torre(lato * (LA + 2.2), s, 4.4, 7.4, true));
        ostBox(-(P + LA) / 2 - 0.0, s, LA - P, 2.2); ostBox((P + LA) / 2, s, LA - P, 2.2);
        fadeVoci.push({ g, x: PORTA.x, z: s, w: LA * 2, d: 2.2, tipo: 'edificio' });
        edifici.push({ g: new T.Group(), x: PORTA.x, z: s - 3, w: 0, d: 0, nome: 'Porta del Borgo', soloNome: true });
        return;
      }
      const R = Racc(), Rw = Racc(), Rl = Racc(), col = (top, k) => p => tempo(PORTA.x + p.x, p.y, s + p.z, top, k), mondo = (p, dir) => dir ? [p.x, p.z] : [PORTA.x + p.x, s + p.z];
      const arco = xx => Y0 + Math.sqrt(Math.max(0, P * P - xx * xx)), ou = rm(0, TU), ov = rm(0, TV);
      const NS = 14, xs = []; for (let k = 0; k <= NS; k++) xs.push(-P * Math.cos(k / NS * PI));
      [1, -1].forEach(sg => {
        const N = V3(0, 0, sg), z = sg * ZF, oq = ou + (sg > 0 ? 0 : 2.7), uvf = p => [(p.x + oq) / TU, (p.y + ov) / TV], cf = col(HA);
        // piedritti e muro sopra l'arco
        [[-LA, -P], [P, LA]].forEach(q => faccia(R, V3(0, 0, z), AXX, SU, passi(q[0], q[1], 0.65), [0, 0.5, 1.1, 2, 3, 4.2, 5.3, HA], { ou: oq, ov, col: cf, verso: N }));
        for (let k = 0; k < NS; k++) {
          const xa = xs[k], xb = xs[k + 1], ya = arco(xa), yb = arco(xb), ma = (ya + HA) / 2, mb = (yb + HA) / 2;
          R.q(V3(xa, ya, z), V3(xb, yb, z), V3(xb, mb, z), V3(xa, ma, z), uvf, cf, N); R.q(V3(xa, ma, z), V3(xb, mb, z), V3(xb, HA, z), V3(xa, HA, z), uvf, cf, N);
        }
        // conci dell'arco: cunei alternati, la chiave di volta piu' grande e piu' in fuori
        const NC = 13;
        for (let k = 0; k < NC; k++) {
          const chiave = k === (NC - 1) / 2, t0 = PI - k / NC * PI, t1 = PI - (k + 1) / NC * PI, r0 = P - 0.02, r1 = P + (chiave ? 0.62 : 0.46 + (k % 2) * 0.07), pr = chiave ? 0.12 : 0.055 + (k % 2) * 0.025, zz = sg * (ZF + pr);
          const pt = (t, r, zq) => V3(Math.cos(t) * r, Y0 + Math.sin(t) * r, zq), kk = (chiave ? 1.14 : k % 2 ? 1.07 : 0.98) * rm(0.96, 1.04), c2 = perTinta(col(HA + 2), kk);
          R.q(pt(t0, r0, zz), pt(t1, r0, zz), pt(t1, r1, zz), pt(t0, r1, zz), uvC(0.62, r1 - r0), c2, N);
          const rad = V3(Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2), 0);
          R.q(pt(t0, r1, z), pt(t1, r1, z), pt(t1, r1, zz), pt(t0, r1, zz), uvf, c2, rad);
          R.q(pt(t0, r0, z), pt(t1, r0, z), pt(t1, r0, zz), pt(t0, r0, zz), uvf, c2, V3(-rad.x, -rad.y, 0));
          [[t0, 1], [t1, -1]].forEach(q => R.q(pt(q[0], r0, z), pt(q[0], r1, z), pt(q[0], r1, zz), pt(q[0], r0, zz), uvf, c2, V3(-Math.sin(q[0]) * q[1], Math.cos(q[0]) * q[1], 0)));
        }
        // stipiti: conci lunghi e corti, imposta dell'arco, zoccolo
        [-1, 1].forEach(sx => {
          for (let k = 0; k < 6; k++) { const lu = k % 2 ? 0.4 : 0.64, y = 0.6 + k * 0.385; if (k === 0) concioA(R, sx * (P - 0.035), sx * (P + 0.64), 0, 0.6, sg * (ZF - 0.4), sg * (ZF + 0.1), 'xXY' + (sg > 0 ? 'Z' : 'z'), col(undefined, 0.86), 1); concioA(R, sx * (P - 0.03), sx * (P + lu), y, y + 0.38, sg * (ZF - 0.35), sg * (ZF + 0.06), 'xXyY' + (sg > 0 ? 'Z' : 'z'), cf, 1.07); }
          concioA(R, sx * (P - 0.08), sx * (P + 0.78), 2.9, 3.08, sg * (ZF - 0.4), sg * (ZF + 0.11), 'xXyY' + (sg > 0 ? 'Z' : 'z'), cf, 1.12);
          for (let k = 0; k < 2; k++) concioA(R, sx * (P + 0.65 + k * 0.56), sx * (P + 0.65 + (k + 1) * 0.56 - 0.01), 0, 0.56, sg * (ZF - 0.3), sg * (ZF + 0.09), 'xXY' + (sg > 0 ? 'Z' : 'z'), col(undefined, 0.86), 1);
          torciaMura(R, Rl, V3(sx * 3.5, 2.5, z), N, mondo);
          erba(R, V3(sx * 3.45, 0, sg * (ZF + 0.1)), AXX, N, 1.7);
        });
        // mensole, parapetto e merli
        for (let k = 0; k < 15; k++) { const xx = -LA + 0.3 + k * (LA * 2 - 0.6) / 14; if (Math.abs(xx) > 1.25) concioA(R, xx - 0.1, xx + 0.1, HA - 0.28, HA, sg * ZF, sg * (ZF + 0.17), 'xXy' + (sg > 0 ? 'Z' : 'z'), cf, 0.98); }
        const cm = []; for (let k = 0; k < 6; k++) cm.push(-LA + (k + 0.5) * LA * 2 / 6);
        parapetto(R, V3(0, HA + 0.24, sg * (ZF + 0.14)), V3(sg, 0, 0), N, -LA, LA, cm, 0.8, col(HA + 3), rm(0, TU), rm(0, TV));
      });
      // l'interno dell'arco (stipiti e volta): piu' scuro, la luce ci arriva poco
      {
        const giro = [[-P, 0], [-P, 1], [-P, 2], [-P, Y0]]; for (let k = 1; k <= NS; k++) giro.push([xs[k], arco(xs[k])]); giro.push([P, 2], [P, 1], [P, 0]);
        let lun = 0; const ci = col(undefined, 0.78);
        for (let k = 0; k + 1 < giro.length; k++) {
          const a = giro[k], b = giro[k + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), l0 = lun, l1 = lun + d, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          [[-ZF, 0], [0, ZF]].forEach(zq => R.q(V3(a[0], a[1], zq[0]), V3(a[0], a[1], zq[1]), V3(b[0], b[1], zq[1]), V3(b[0], b[1], zq[0]), (p, i) => [(p.z + ou) / TU, ((i < 2 ? l0 : l1) + ov) / TV], p => { const c = ci(p), q = 0.72 + 0.28 * Math.abs(p.z) / ZF; return [c[0] * q, c[1] * q, c[2] * q]; }, V3(-mx, my > Y0 ? Y0 - my : 0, 0)));
          lun = l1;
        }
      }
      // cornice (le sue lastre sono il camminamento sopra la Porta)
      for (let k = 0; k < 8; k++) concioA(R, -LA + k * LA / 4, -LA + (k + 1) * LA / 4, HA, HA + 0.24, -ZF - 0.18, ZF + 0.18, 'yYzZ', col(HA + 2), 1.03);
      edera(R, V3(-3.5, 0.5, -ZF - 0.01), AXX, V3(0, 0, -1), 1.6, 4.6); edera(R, V3(-3.5, 0, -ZF - 0.12), AXX, V3(0, 0, -1), 1.4, 0.8);
      g.add(R.mesh(MAT));

      /* --- i battenti: tavole di quercia fino in cima all'arco, bande e borchie di ferro, anelli; dietro, traverse e la sbarra --- */
      const ZA = 0.32, ZB = 0.14, PD = P + 0.05, top = xx => Y0 + 0.05 + Math.sqrt(Math.max(0, PD * PD - xx * xx));
      const legnoCol = p => { const k = (0.74 + 0.26 * Math.min(1, p.y / 1.1)) * (0.94 + 0.1 * caso(Math.floor((p.x + P) / 0.3125 + 0.001), 3)); return [k, k, k]; };
      const fe = () => () => FERRO_UV, feCol = p => { const k = 0.92 + 0.16 * caso(Math.round(p.x * 31), Math.round(p.y * 17)); return [k, k, k * 1.04]; };
      for (let k = 0; k < 16; k++) {
        const xa = -P + k * 0.3125 - (k === 0 ? 0.05 : 0), xb = -P + (k + 1) * 0.3125 + (k === 15 ? 0.05 : 0), uvw = p => [(p.x + P) / 2.5, p.y * LEGNO_V];
        [[ZA, 1], [ZB, -1]].forEach(q => {
          const N = V3(0, 0, q[1]);
          Rw.q(V3(xa, 0, q[0]), V3(xb, 0, q[0]), V3(xb, Y0, q[0]), V3(xa, Y0, q[0]), uvw, legnoCol, N); Rw.q(V3(xa, Y0, q[0]), V3(xb, Y0, q[0]), V3(xb, top(xb), q[0]), V3(xa, top(xa), q[0]), uvw, legnoCol, N);
        });
      }
      // una trave: la venatura corre lungo il lato piu' lungo
      const uvTrave = (wu, hv) => { const pl = (rm(0, 8) | 0) * 0.125 + 0.02, lu = wu >= hv, Lq = Math.max(wu, hv), v0 = rm(0, Math.max(0, 5.6 - Lq)); return (p, i) => [pl + (lu ? [0, 0, 1, 1] : [0, 1, 1, 0])[i] * 0.085, (v0 + (lu ? [0, 1, 1, 0] : [0, 0, 1, 1])[i] * Lq) * LEGNO_V]; };
      const trave = (x0, x1, y0, y1, z0, z1, facce, k) => cassa(Rw, x0, x1, y0, y1, z0, z1, facce || 'xXyYzZ', uvTrave, () => [k || 0.9, k || 0.9, k || 0.9]);
      const ferro = (x0, x1, y0, y1, z0, z1, facce) => cassa(Rw, x0, x1, y0, y1, z0, z1, facce || 'xXyYzZ', fe, feCol);
      const borchia = (x, y, z, r, sg) => aggiungi(Rw, new T.ConeGeometry(r, r * 0.9, 4), m4(x, y, z + sg * r * 0.4, sg * PI / 2, 0, 0), FERRO_UV, [1.15, 1.15, 1.2]);
      trave(-0.075, 0.075, 0, top(0) - 0.05, ZA, ZA + 0.07, 'xXZ', 0.8);                                   // battuta al centro
      [-1, 1].forEach(sx => {
        [0.55, 1.75, 2.95].forEach(y => {   // bande di ferro con la punta a lancia verso il centro, borchie in fila
          ferro(sx * 0.42, sx * (P - 0.01), y - 0.085, y + 0.085, ZA, ZA + 0.035, 'xXyYZ');
          ferro(sx * 0.2, sx * 0.42, y - 0.05, y + 0.05, ZA, ZA + 0.03, 'xXyYZ');
          for (let k = 0; k < 6; k++) borchia(sx * (0.6 + k * 0.36), y, ZA + 0.035, 0.036, 1);
        });
        for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) borchia(sx * (0.5 + k * 0.56), 1.15 + j * 1.2, ZA, 0.03, 1);
        ferro(sx * 0.36, sx * 0.62, 1.2, 1.5, ZA, ZA + 0.025, 'xXyYZ');                                   // piastra e anello
        aggiungi(Rw, new T.TorusGeometry(0.13, 0.022, 5, 10), m4(sx * 0.49, 1.27, ZA + 0.06, 0.25, 0, 0), FERRO_UV, [1.25, 1.25, 1.3]);
        // dietro (verso la piazza): traverse, saetta e staffe della sbarra
        [0.55, 1.75, 2.95].forEach(y => trave(sx * 0.1, sx * (P - 0.02), y - 0.1, y + 0.1, ZB - 0.07, ZB, 'xXyYz', 0.82));
        trave(sx * 0.1, sx * 2.1, 4.25, 4.43, ZB - 0.07, ZB, 'xXyYz', 0.82);
        { const a = V3(sx * 0.25, 0.7, ZB - 0.035), b = V3(sx * 2.3, 2.85, ZB - 0.035), d = V3(0, 0, 0).subVectors(b, a), ax = d.clone().normalize(), ay = V3(0, 0, 0).crossVectors(AZZ, ax).normalize(); scatola(Rw, V3(0, 0, 0).addVectors(a, b).multiplyScalar(0.5), ax, ay, AZZ, d.length(), 0.17, 0.07, 'yYz', uvTrave, () => [0.8, 0.8, 0.8]); }
        [0.75, 1.95].forEach(xx => { ferro(sx * xx - 0.045, sx * xx + 0.045, 1.2, 1.62, ZB - 0.33, ZB - 0.3, 'xXyYzZ'); ferro(sx * xx - 0.045, sx * xx + 0.045, 1.2, 1.25, ZB - 0.3, ZB, 'xXyY'); });
      });
      trave(-PD + 0.12, PD - 0.12, 1.26, 1.5, ZB - 0.29, ZB - 0.08, 'xXyYzZ', 0.95);                       // la sbarra
      // saracinesca alzata, dentro l'arco dalla parte di fuori
      { const zs = 0.74, sp = 0.035;
        for (let k = 0; k < 11; k++) { const xx = -2.2 + k * 0.44, yt = arco(xx) + 0.05, yb = 4.28 + (k % 2) * 0.0; if (yt - yb < 0.2) continue; ferro(xx - sp, xx + sp, yb, yt, zs - sp, zs + sp, 'xXzZ'); aggiungi(Rw, new T.ConeGeometry(0.055, 0.2, 4), m4(xx, yb - 0.1, zs, PI, PI / 4, 0), FERRO_UV, [1, 1, 1.05]); }
        [4.5, 5.0].forEach(y => { const hw = Math.sqrt(P * P - (y - Y0) * (y - Y0)) + 0.03; ferro(-hw, hw, y - sp, y + sp, zs - sp * 0.8, zs + sp * 0.8, 'yYzZ'); });
      }
      g.add(Rw.mesh(matLegnoPorta()));
      { const v = Rl.mesh(luceMura()); v.castShadow = false; g.add(v); }
      // stemma del borgo sulla chiave di volta: scudo con la stella della cometa
      const [cv, x] = B.tela(256, 300);
      x.fillStyle = '#2f2342'; x.beginPath(); x.moveTo(20, 20); x.lineTo(236, 20); x.lineTo(236, 170); x.quadraticCurveTo(236, 260, 128, 290); x.quadraticCurveTo(20, 260, 20, 170); x.closePath(); x.fill();
      x.lineWidth = 14; x.strokeStyle = '#d9b15e'; x.stroke();
      x.fillStyle = '#d9b15e'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 30 : 74, an = -PI / 2 + i * PI / 5; x.lineTo(128 + Math.cos(an) * r, 150 + Math.sin(an) * r); } x.closePath(); x.fill();
      const st = new T.Mesh(new T.PlaneGeometry(0.74, 0.865), new T.MeshToonMaterial({ map: B.tex(cv), gradientMap: gm, transparent: true, alphaTest: 0.5 }));
      st.position.set(0, 5.74, ZF + 0.135); st.castShadow = false; g.add(st);
      // torri ai lati della porta, con le lanterne (fuori e dentro) e lo stendardo
      [-1, 1].forEach(lato => {
        const t = torre(lato * (LA + 2.2), s, 4.4, 7.4, true, { lanterne: [[0, 1, lato * 1.25, 2.7], [0, -1, -lato * 1.25, 2.7]] });
        const [c2, x2] = B.tela(64, 192); x2.fillStyle = '#2f2342'; x2.fillRect(0, 0, 64, 192); x2.fillStyle = '#d9b15e'; x2.fillRect(0, 0, 64, 14); x2.beginPath(); x2.moveTo(0, 150); x2.lineTo(32, 192); x2.lineTo(64, 150); x2.lineTo(64, 192); x2.lineTo(0, 192); x2.fill();
        x2.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, an = -PI / 2 + i * PI / 5; x2.lineTo(32 + Math.cos(an) * r, 80 + Math.sin(an) * r); } x2.closePath(); x2.fill();
        const sb = new T.Mesh(new T.PlaneGeometry(0.9, 2.7), new T.MeshToonMaterial({ map: B.tex(c2), gradientMap: gm, transparent: true, alphaTest: 0.5, side: T.DoubleSide }));
        sb.position.set(lato * 0.6, 4.75, 2.3); sb.castShadow = false; t.add(sb);
      });
      ostBox(-(P + LA) / 2 - 0.0, s, LA - P, 2.2); ostBox((P + LA) / 2, s, LA - P, 2.2);
      fadeVoci.push({ g, x: PORTA.x, z: s, w: LA * 2, d: 2.2, tipo: 'edificio' });
      edifici.push({ g: new T.Group(), x: PORTA.x, z: s - 3, w: 0, d: 0, nome: 'Porta del Borgo', soloNome: true });
    })();

    /* ---------- la luce di lanterne e torce: aloni sul muro e a terra, tutti in UNA mesh che si accende la sera (nessuna luce vera) ---------- */
    {
      const n = luci.length * 2, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), idx = [];
      luci.forEach((q, i) => {
        const r = 1.5 * (q.forte || 1), tx = -q.nz, tz = q.nx, wx = q.x - q.nx * (q.d - 0.05), wz = q.z - q.nz * (q.d - 0.05), y = q.y - 0.1;
        pos.set([wx - tx * r, y - r, wz - tz * r, wx + tx * r, y - r, wz + tz * r, wx + tx * r, y + r, wz + tz * r, wx - tx * r, y + r, wz - tz * r], i * 24);
        const gx = q.x + q.nx * 1.0, gz = q.z + q.nz * 1.0, rt = 2.5 * (q.forte || 1);
        pos.set([gx - rt, 0.045, gz - rt, gx + rt, 0.045, gz - rt, gx + rt, 0.045, gz + rt, gx - rt, 0.045, gz + rt], i * 24 + 12);
        for (let k = 0; k < 2; k++) { uv.set([0, 0, 1, 0, 1, 1, 0, 1], (i * 2 + k) * 8); const b = (i * 2 + k) * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }
      });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeBoundingSphere();
      const m = new T.Mesh(ge, B.PM.matLuceTerra()); m.renderOrder = 2; m.userData.vivo = true; m.castShadow = m.receiveShadow = false; scene.add(m);
    }
    seme = 222053634;   // il cosmo riparte dallo stesso numero di quando le mura consumavano la serie comune: asteroidi, rocce e cristalli restano dov'erano

    /* =================================================================
       SOTTO L'ISOLA: rocce sospese e cristalli
       ================================================================= */
    /* il bordo dell'isola: una scogliera di roccia a strati che regge le mura (prima era una lastra liscia).
       In cima un ripiano di terra e muschio fuori dalle mura; sotto si stringe verso la radice. Una mesh sola. */
    {
      const R = Racc(), hx = PZ.w / 2 + 3.8, hz = PZ.d / 2 + 3.8, per = [];
      [[-hx, -hz, 1, 0, 2 * hx], [hx, -hz, 0, 1, 2 * hz], [hx, hz, -1, 0, 2 * hx], [-hx, hz, 0, -1, 2 * hz]].forEach(q => {
        const nn = Math.round(q[4] / 1.7);
        for (let i = 0; i < nn; i++) { const t = i / nn * q[4], ang = i === 0; per.push({ x: CX + q[0] + q[2] * t, z: CZ + q[1] + q[3] * t, nx: ang ? Math.sign(q[0]) * 0.7071 : q[3], nz: ang ? Math.sign(q[1]) * 0.7071 : -q[2] }); }   // agli spigoli la roccia esce in diagonale
      });
      const prof = [[0, -0.02], [0.14, -0.34], [0.36, -1.0], [0.06, -1.7], [-0.8, -2.4], [-2.0, -3.1]], NP = per.length, G = [];
      let cum = 0;
      per.forEach((p, i) => {
        const gobba = Math.sin(i * 0.37) * 0.22 + Math.sin(i * 0.13 + 1) * 0.2, riga = [];
        prof.forEach((q, j) => {
          const fr = j === 0 ? (caso(i, 7) - 0.5) * 0.3 : (caso(i * 1.7, j * 3.1) - 0.5) * 0.62, off = q[0] + gobba + fr, y = q[1] + (j > 0 && j < 5 ? (caso(i * 2.3, j * 5.7) - 0.5) * 0.3 : 0);
          const k = (j === 0 ? 0.95 : 0.86 - j * 0.045) * (0.9 + caso(i * 0.9, j * 1.3) * 0.2), viola = j / 5 * 0.16;
          riga.push({ p: V3(p.x + p.nx * off, y, p.z + p.nz * off), c: [k * (1 - viola * 0.3), k * (1 - viola), k * (1 + viola * 0.2)] });
        });
        G.push({ riga, u: cum }); const q = per[(i + 1) % NP]; cum += Math.hypot(q.x - p.x, q.z - p.z);
      });
      const TR = 4.2;
      for (let i = 0; i < NP; i++) {
        const A = G[i], Bq = G[(i + 1) % NP], uB = i === NP - 1 ? cum : Bq.u, p = per[i], N = V3(p.nx, 0, p.nz);
        for (let j = 0; j + 1 < prof.length; j++) {
          const a = A.riga[j], b = Bq.riga[j], c = Bq.riga[j + 1], d = A.riga[j + 1];
          R.tri(a.p, b.p, c.p, [A.u / TR, a.p.y / TR], [uB / TR, b.p.y / TR], [uB / TR, c.p.y / TR], a.c, b.c, c.c, N); R.tri(a.p, c.p, d.p, [A.u / TR, a.p.y / TR], [uB / TR, c.p.y / TR], [A.u / TR, d.p.y / TR], a.c, c.c, d.c, N);
        }
        // il ripiano in cima: terra, sassi e chiazze di muschio
        const ix = PZ.w / 2 + 0.45, iz = PZ.d / 2 + 0.45, dentro = q => V3(Math.max(CX - ix, Math.min(CX + ix, q.x)), -0.02, Math.max(CZ - iz, Math.min(CZ + iz, q.z)));
        const a = A.riga[0], b = Bq.riga[0], ai = dentro(a.p), bi = dentro(b.p), uvp = q => [q.x / TR, q.z / TR];
        const cp = q => { const m = rum(q.x * 1.7, q.z * 1.7), v = Math.max(0, Math.min(1, m * 2.2 + 0.25)), k = 0.86 + rum(q.x * 3 + 5, q.z * 3) * 0.12; return [k * (1.0 - v * 0.26), k * (0.97 - v * 0.1), k * (0.9 - v * 0.36)]; };
        R.tri(a.p, b.p, bi, uvp(a.p), uvp(b.p), uvp(bi), cp(a.p), cp(b.p), cp(bi), SU); R.tri(a.p, bi, ai, uvp(a.p), uvp(bi), uvp(ai), cp(a.p), cp(bi), cp(ai), SU);
      }
      { // sotto il selciato e il fondo
        const ix = PZ.w / 2 + 0.45, iz = PZ.d / 2 + 0.45, sc = () => [0.5, 0.48, 0.48], uvp = q => [q.x / TR, q.z / TR];
        R.q(V3(CX - ix, -0.02, CZ - iz), V3(CX + ix, -0.02, CZ - iz), V3(CX + ix, -0.02, CZ + iz), V3(CX - ix, -0.02, CZ + iz), uvp, sc, SU);
        const bx = hx - 1.6, bz = hz - 1.6; R.q(V3(CX - bx, -3.08, CZ - bz), V3(CX + bx, -3.08, CZ - bz), V3(CX + bx, -3.08, CZ + bz), V3(CX - bx, -3.08, CZ + bz), uvp, () => [0.62, 0.52, 0.66], V3(0, -1, 0));
      }
      const m = R.mesh(matRoccia()); m.castShadow = false; scene.add(m);
    }
    const roccia = ['#6f6270', '#5f5463', '#7a6c78'];
    // uno spuntone di roccia che pende sotto l'isola: facce piatte e irregolari, strati di colore (terra chiara in alto, roccia viola in fondo)
    const matSpuntoni = M('#ffffff', { vertexColors: true }), matBordoS = B.PM.matLinea(0.05);
    function spuntone(x, yCima, z, rr, h, lati, f) {
      const ge = new T.ConeGeometry(rr, h, lati, 4, true); ge.rotateX(PI);   // punta in giu'
      const p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), u = 0.5 - Y / h;   // u: 0 in alto, 1 in punta
        const k = 1 + Math.sin(a * 3 + f + u * 4) * 0.16 + Math.sin(a * 5 - f * 2 + u * 9) * 0.08 + (u > 0.05 && u < 0.95 ? Math.sin(u * 14 + f) * 0.07 : 0);
        p.setXYZ(i, X * k + Math.sin(f + u * 2.5) * rr * 0.22 * u, Y, Z * k + Math.cos(f * 1.7 + u * 2) * rr * 0.22 * u);
      }
      ge.computeVertexNormals();
      const piatta = ge.toNonIndexed(), q = piatta.attributes.position, col = new Float32Array(q.count * 3);
      for (let i = 0; i < q.count; i += 3) {
        const u = 0.5 - (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 / h, strato = Math.floor(u * 6 + Math.sin(f) * 0.5) % 2 ? 0.07 : 0, ombra = 0.92 + Math.sin(i * 12.9898 + f) * 0.08;
        const c = [(0.6 - u * 0.24 - strato) * ombra, (0.5 - u * 0.2 - strato) * ombra, (0.49 - u * 0.1 - strato * 0.6) * ombra];
        for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
      }
      piatta.setAttribute('color', new T.BufferAttribute(col, 3)); piatta.computeVertexNormals();
      const m = new T.Mesh(piatta, matSpuntoni); m.position.set(x, yCima - h / 2, z); m.castShadow = false; m.receiveShadow = true; m.add(new T.Mesh(ge, matBordoS)); m.children[0].castShadow = false;
      return m;
    }
    // la radice: un grande cono di roccia rovesciato sotto il centro
    { const r = spuntone(CX, -2.2, CZ, 40, 34, 11, 1.3); r.scale.set(1.35, 1, 1.05); scene.add(r); }
    for (let i = 0; i < 34; i++) {
      const x = rnd(PZ.x0 + 3, PZ.x1 - 3), z = rnd(PZ.z0 + 3, PZ.z1 - 3), rr = rnd(3, 8), h = rnd(6, 18);
      const c = spuntone(x, -2.2 + rnd(0, 1.5), z, rr, h, 8, i * 1.37); c.rotation.y = rnd(0, PI); scene.add(c);
    }
    /* cristalli che brillano sotto l'isola (non si accendono e spengono con la sera: sono magici).
       Ogni cristallo e' un prisma a sei facce con la punta; le facce hanno luminosita' diverse, come una gemma.
       Tutti i ciuffi sono UNA mesh, e tutti gli aloni sono UNA nuvola di punti che pulsa: due disegni in tutto. */
    const CRI = ['#7fe3ff', '#c39bff', '#ff9bd8'].map(c => new T.Color(c));
    const gemma = (() => {   // la forma di base: alta 2, larga 1, punta in alto
      const corpo = new T.CylinderGeometry(0.42, 0.5, 1.2, 6, 1, true).toNonIndexed(), punta = new T.ConeGeometry(0.42, 0.7, 6, 1, true).toNonIndexed(), fondo = new T.ConeGeometry(0.5, 0.3, 6, 1, true).toNonIndexed();
      punta.translate(0, 0.95, 0); fondo.rotateX(PI); fondo.translate(0, -0.75, 0);
      const ar = []; [corpo, punta, fondo].forEach(q => { q.computeVertexNormals(); const a = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < a.count; i++) ar.push([new T.Vector3().fromBufferAttribute(a, i), new T.Vector3().fromBufferAttribute(n, i)]); q.dispose(); });
      return ar;
    })();
    const LUCE_GEMMA = new T.Vector3(0.5, 0.6, 0.62).normalize();
    // aggiunge un ciuffo (un cristallo grande e due piccoli storti) agli elenchi pos/col; m4 = dove e come e' girato
    function ciuffoCristalli(pos, col, m4, tinta) {
      const v = new T.Vector3(), n = new T.Vector3(), m = new T.Matrix4(), nm = new T.Matrix3(), q = new T.Quaternion(), e = new T.Euler();
      [[0, 0, 0, 1, 0, 0], [0.42, -0.35, 0.1, 0.52, 0.5, 0.3], [-0.36, -0.42, -0.16, 0.42, -0.55, -0.4]].forEach(c => {
        m.compose(v.set(c[0], c[1], c[2]), q.setFromEuler(e.set(c[5], 0, -c[4])), n.set(c[3], c[3], c[3])).premultiply(m4); nm.getNormalMatrix(m);
        gemma.forEach(g => {
          v.copy(g[0]).applyMatrix4(m); n.copy(g[1]).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z);
          const k = 0.5 + 0.5 * Math.abs(n.dot(LUCE_GEMMA)) + (g[0].y > 0.9 ? 0.25 : 0), b = Math.max(0, k - 0.95) * 1.2;   // facce chiare e scure, punta quasi bianca
          col.push(Math.min(1, tinta.r * k + b), Math.min(1, tinta.g * k + b), Math.min(1, tinta.b * k + b));
        });
      });
    }
    const matCristalli = new T.MeshBasicMaterial({ vertexColors: true });
    const geoDaElenchi = (pos, col) => { const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(col, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere(); return ge; };
    const aloniCri = [];   // [x, y, z, r, g, b, grandezza, fase]
    {
      const pos = [], col = [], m4 = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3();
      for (let i = 0; i < 26; i++) {
        const s = rnd(0.8, 2.2), t = CRI[i % 3];
        p.set(rnd(PZ.x0 + 6, PZ.x1 - 6), rnd(-24, -5), rnd(PZ.z0 + 6, PZ.z1 - 6)); q.setFromEuler(e.set(rnd(-0.4, 0.4) + PI, rnd(0, PI), rnd(-0.4, 0.4))); sc.set(s * 1.1, s * 1.1, s * 1.1);
        ciuffoCristalli(pos, col, m4.compose(p, q, sc), t); aloniCri.push([p.x, p.y, p.z, t.r, t.g, t.b, s * 5.5, i * 1.7]);
      }
      const c = new T.Mesh(geoDaElenchi(pos, col), matCristalli); c.castShadow = c.receiveShadow = false; c.userData.vivo = true; scene.add(c);
    }
    /* rocce sospese: quattro isolette che galleggiano accanto al borgo, con l'erba in cima e un ciuffo di cristalli sotto */
    {
      const geoIsoletta = f => {
        const ge = new T.IcosahedronGeometry(1, 2), p = ge.attributes.position, v = new T.Vector3(), col = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).normalize(); nor.set([v.x, v.y, v.z], i * 3);
          const k = 1 + Math.sin(v.x * 3.1 + f) * Math.cos(v.z * 2.7 + f * 2) * 0.16 + Math.sin(v.y * 5 + v.x * 4 + f) * 0.06;
          // sopra piatta (il prato), sotto allungata a punta
          const y = v.y > 0.22 ? 0.22 + (v.y - 0.22) * 0.12 : v.y * (1.5 + Math.sin(f + v.x * 2) * 0.2);
          p.setXYZ(i, v.x * k * (v.y < 0 ? 1 + v.y * 0.45 : 1), y, v.z * k * (v.y < 0 ? 1 + v.y * 0.45 : 1));
        }
        for (let i = 0; i < p.count; i += 3) {
          const yc = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, om = 0.9 + Math.sin(i * 7.31 + f) * 0.1;
          const c = yc > 0.24 ? [0.4 * om, 0.62 * om, 0.3 * om] : yc > 0.12 ? [0.42 * om, 0.33 * om, 0.26 * om] : [(0.55 + yc * 0.12) * om, (0.47 + yc * 0.1) * om, (0.5 + yc * 0.04) * om];
          for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
        }
        ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere();
        const linea = new T.BufferGeometry(); linea.setAttribute('position', p); linea.setAttribute('normal', new T.BufferAttribute(nor, 3)); linea.boundingSphere = ge.boundingSphere;
        return { geo: ge, linea };
      };
      const cp = [], cc = []; ciuffoCristalli(cp, cc, new T.Matrix4().makeRotationX(PI), new T.Color('#ffffff'));
      const geoCiuffoBianco = geoDaElenchi(cp, cc), matBordoI = B.PM.matLinea(0.03), isolette = [];
      [[-70, -5, 14, 3.4, 0], [72, -8, 58, 2.6, 1], [-34, -9, 86, 2.2, 2], [44, -6, -27, 3.0, 0]].forEach((d, i) => {
        const fo = geoIsoletta(i * 2.3 + 0.7), m = new T.Mesh(fo.geo, matSpuntoni); m.position.set(CX + d[0], d[1], CZ - 30 + d[2]); m.scale.set(d[3], d[3] * 0.9, d[3]);
        m.add(new T.Mesh(fo.linea, matBordoI));
        const c = new T.Mesh(geoCiuffoBianco, new T.MeshBasicMaterial({ vertexColors: true, color: CRI[d[4]] })); c.position.y = -1.75; c.scale.setScalar(0.55); m.add(c);
        m.traverse(q => { q.castShadow = q.receiveShadow = false; }); m.userData.vivo = true; nomina(m, 'Una roccia sospesa'); scene.add(m);
        isolette.push({ m, y: d[1], f: i * 1.9 });
        aloniCri.push([m.position.x, d[1] - 2 * d[3], m.position.z, CRI[d[4]].r, CRI[d[4]].g, CRI[d[4]].b, d[3] * 2.4, 40 + i * 2.1, isolette.length - 1]);
      });
      // gli aloni di tutti i cristalli: una nuvola di punti grandi e morbidi, ognuno col suo respiro
      const n = aloniCri.length, pp = new Float32Array(n * 3), pc = new Float32Array(n * 3), pd = new Float32Array(n * 2);
      aloniCri.forEach((a, i) => { pp.set([a[0], a[1], a[2]], i * 3); pc.set([a[3], a[4], a[5]], i * 3); pd.set([a[6], a[7]], i * 2); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pp, 3)); ge.setAttribute('color', new T.BufferAttribute(pc, 3)); ge.setAttribute('dati', new T.BufferAttribute(pd, 2));
      const mt = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, alto: { value: 800 } },
        // la grandezza e' in metri: si calcola quanto e' grande sullo schermo (vale sia per la camera del gioco sia per il telescopio)
        vertexShader: 'attribute vec2 dati; attribute vec3 color; uniform float t; uniform float alto; varying vec3 vC; varying float vL;\n' +
          'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec4 a = projectionMatrix * mv; vec4 b = projectionMatrix * (mv + vec4(0.0, dati.x, 0.0, 0.0));\n' +
          ' vL = 0.7 + 0.3 * sin(t * 1.3 + dati.y); vC = color; gl_PointSize = abs(b.y / b.w - a.y / a.w) * alto * 0.5 * (0.9 + 0.1 * vL); gl_Position = a; }',
        fragmentShader: 'varying vec3 vC; varying float vL;\n' +
          'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(vC * k * k * 0.55 * vL, 1.0); }',
        transparent: true, blending: T.AdditiveBlending, depthWrite: false
      });
      const punti = new T.Points(ge, mt), dim = new T.Vector2(); punti.frustumCulled = false; punti.userData.vivo = true; scene.add(punti);
      punti.onBeforeRender = r => { r.getDrawingBufferSize(dim); mt.uniforms.alto.value = dim.y; };
      anim.push(t => {
        mt.uniforms.t.value = t;
        isolette.forEach(q => { q.m.position.y = q.y + Math.sin(t * 0.45 + q.f) * 0.7; q.m.rotation.y = t * 0.03 + q.f; });
        // gli aloni delle isolette le seguono
        aloniCri.forEach((a, i) => { if (a[8] !== undefined) { const q = isolette[a[8]]; pp[i * 3 + 1] = q.m.position.y - 2 * q.m.scale.x; } }); ge.attributes.position.needsUpdate = true;
      });
    }
    seme = 335506901;   // (il seme che c'era qui prima delle rocce nuove: il resto del cosmo resta dov'era)

    /* =================================================================
       IL COSMO
       ================================================================= */
    /* ---------- la volta: lo spazio profondo calcolato pixel per pixel (niente disegno da ingrandire: resta nitido a ogni zoom) ----------
       Una sola sfera, un solo materiale. Per ogni pixel si parte dalla direzione in cui si guarda (dal centro della sfera):
       - nebulose e Via Lattea: rumore morbido a piu' ottave, con le strisce di polvere scura;
       - stelle: il cielo e' diviso in caselle (a fasce di latitudine, tutte grandi uguali) e ogni casella ha la sua stella,
         tonda e larga pochi pixel dello schermo comunque si guardi (camera del gioco, telescopio, zoom);
         sette strati di caselle sempre piu' fitte: zoomando col telescopio compaiono stelle nuove invece di quadretti;
       - una grana finissima toglie le bande di colore nelle sfumature scure;
       - si disegna in fondo a tutto e per ultima: costa solo nei pixel dove il cielo si vede.
       B.Cosmo.volta = la sfera (per le prove e per chi vuole regolarla). */
    (function volta() {
      // numeri casuali suoi: cambiare il disegno del cielo non sposta il resto del cosmo
      let sv = 60221; const rv = (a, b) => { sv = (sv * 16807) % 2147483647; return a + (sv / 2147483647) * (b - a); };
      // il rumore: 256x256 numeri a caso. Nel verde c'e' il rosso spostato di (37,17), nell'alfa il blu spostato:
      // cosi' una sola lettura da' due "fette" vicine e il rumore in 3D costa pochissimo
      const N = 256, ca = new Uint8Array(N * N), cb = new Uint8Array(N * N), dati = new Uint8Array(N * N * 4);
      for (let i = 0; i < N * N; i++) { ca[i] = Math.floor(rv(0, 256)); cb[i] = Math.floor(rv(0, 256)); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, j = ((y + 17) & 255) * N + ((x + 37) & 255);
        dati[i * 4] = ca[i]; dati[i * 4 + 1] = ca[j]; dati[i * 4 + 2] = cb[i]; dati[i * 4 + 3] = cb[j];
      }
      const rum = new T.DataTexture(dati, N, N, T.RGBAFormat); rum.wrapS = rum.wrapT = T.RepeatWrapping; rum.magFilter = rum.minFilter = T.LinearFilter; rum.generateMipmaps = false; rum.needsUpdate = true;
      // rumore morbido in 3D, due valori per volta (una sola lettura)
      const GLSL_RUMORE = 'vec2 rumore(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
        '  vec4 c = texture2D(rum, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0); return mix(c.rb, c.ga, f.z); }';
      // prima di ogni disegno: quanti pixel veri ha il telefono per punto e, per i telefoni vecchissimi senza le "derivate",
      // quanto e' grande un pixel (cosi' le stelle si calcolano in modo piu' semplice). quanto(cam) = grandezza dello schermo intero
      const regola = (mat, quanto) => {
        const dim = new T.Vector2(); let visto = false;
        return (r, sc, cam) => {
          if (!visto) { visto = true; if (!(r.capabilities.isWebGL2 || r.extensions.has('OES_standard_derivatives'))) { delete mat.defines.DERIVATE; mat.extensions.derivatives = false; mat.needsUpdate = true; } }
          r.getDrawingBufferSize(dim); mat.uniforms.pr.value = r.getPixelRatio(); mat.uniforms.px.value = quanto(cam) / Math.max(1, dim.y);
        };
      };
      B.Cosmo.rumore = { tex: rum, glsl: GLSL_RUMORE, regola };   // lo usa anche la galassia
      // la Via Lattea: una fascia inclinata che attraversa tutto il cielo; "cuore" e' la direzione del suo centro luminoso
      const viaN = new T.Vector3(0.44, 0.66, -0.61).normalize(), viaC = new T.Vector3(-0.72, 0.05, -0.69); viaC.addScaledVector(viaN, -viaC.dot(viaN)).normalize();
      const v3 = v => 'vec3(' + v.x.toFixed(5) + ', ' + v.y.toFixed(5) + ', ' + v.z.toFixed(5) + ')';
      const RAGGIO = 165;
      const mat = new T.ShaderMaterial({
        uniforms: { rum: { value: rum }, t: { value: 0 }, pr: { value: 1 }, px: { value: 0.0006 } },
        defines: { DERIVATE: '' }, extensions: { derivatives: true },
        // la volta sta sempre in fondo a tutto (profondita' massima) e si disegna per ultima fra le cose piene:
        // cosi' il telefono calcola il cielo solo nei pixel dove si vede davvero, non sotto la piazza e le case
        vertexShader: 'varying vec3 vP;\nvoid main(){ vP = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
        fragmentShader: [
          'uniform sampler2D rum; uniform float t; uniform float pr; uniform float px;',
          'varying vec3 vP;',
          'const float PI = 3.14159265;',
          'const mat3 GIRA = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);',
          'const vec3 VIA_N = ' + v3(viaN) + '; const vec3 VIA_C = ' + v3(viaC) + ';',
          GLSL_RUMORE,
          'vec2 nubi5(vec3 p){ vec2 s = vec2(0.0); float a = 0.5; for (int k = 0; k < 5; k++) { s += a * rumore(p); p = GIRA * p * 2.02 + vec3(11.7, 5.3, 8.1); a *= 0.5; } return s; }',
          'vec2 nubi4(vec3 p){ vec2 s = vec2(0.0); float a = 0.5; for (int k = 0; k < 4; k++) { s += a * rumore(p); p = GIRA * p * 2.03 + vec3(3.1, 14.2, 6.7); a *= 0.5; } return s; }',
          'void main(){',
          '  vec3 d = normalize(vP);',
          // ----- nebulose
          '  vec3 q = d * 1.7 + vec3(4.1, 2.7, 6.3);',
          '  vec2 w1 = rumore(q), w2 = rumore(GIRA * q * 2.1 + vec3(7.7, 1.3, 3.9));',
          '  vec3 qq = d * 2.6 + 1.1 * (vec3(w1, w2.x) - 0.5) + vec3(1.7, 9.2, 5.5);',
          '  vec2 f = nubi5(qq);',
          '  vec2 g = nubi4(GIRA * qq * 3.1 + vec3(f.yx - 0.5, 0.0) * 0.9);',
          '  vec3 col = mix(vec3(0.016, 0.013, 0.046), vec3(0.036, 0.026, 0.092), smoothstep(0.25, 0.75, w1.y * 0.6 + f.y * 0.5));',
          '  float zona = smoothstep(0.32, 0.62, w2.y * 0.55 + w1.x * 0.45);',
          '  float neb = smoothstep(0.40, 0.80, f.x); neb *= (0.45 + 1.1 * g.y) * zona;',
          '  float tinta = w1.y * 0.65 + f.y * 0.6;',
          '  vec3 cn = mix(vec3(0.46, 0.13, 0.56), vec3(0.11, 0.25, 0.66), smoothstep(0.34, 0.56, tinta)); cn = mix(cn, vec3(0.05, 0.40, 0.44), smoothstep(0.60, 0.82, tinta));',
          '  col += cn * neb * 0.82 + vec3(0.62, 0.20, 0.34) * neb * smoothstep(0.62, 0.92, f.x) * 0.5;',
          // ----- Via Lattea: fascia chiara, cuore caldo, strisce di polvere scura
          '  float la = dot(d, VIA_N) + 0.11 * (f.y - 0.5) + 0.05 * (g.y - 0.5);',
          '  float cuore = smoothstep(-0.35, 1.0, dot(d, VIA_C));',
          '  float lw = 0.12 + 0.13 * cuore * cuore;',
          '  float fascia = exp(-la * la / (lw * lw));',
          '  float polv = smoothstep(0.40, 0.74, g.x * 0.75 + f.x * 0.25) * exp(-la * la / (lw * lw * 0.34));',
          '  float lum = fascia * (0.20 + 0.50 * cuore) * (0.55 + 0.9 * f.x);',
          '  col *= 1.0 - 0.55 * polv;',
          '  col += mix(vec3(0.46, 0.53, 0.86), vec3(1.0, 0.82, 0.60), cuore * fascia) * lum * (1.0 - 0.88 * polv) + vec3(0.11, 0.035, 0.02) * polv * lum;',
          // ----- stelle
          '  float lat = asin(clamp(d.y, -1.0, 1.0)), lon = atan(d.z, d.x), cl = max(length(d.xz), 0.0001);',
          '  #ifdef DERIVATE',
          // quanto cielo c'e' in un pixel, in orizzontale e in verticale: le stelle restano tonde sullo schermo anche se la volta e' vista di sbieco
          '  vec3 est = vec3(-d.z, 0.0, d.x) / cl, nord = vec3(-d.y * d.x, cl * cl, -d.y * d.z) / cl, gx = dFdx(vP), gy = dFdy(vP); float il = 1.0 / length(vP);',
          '  float ja = dot(gx, est) * il, jb = dot(gy, est) * il, jc = dot(gx, nord) * il, jd = dot(gy, nord) * il;',
          '  #else',
          '  float ja = px, jb = 0.0, jc = 0.0, jd = px;',
          '  #endif',
          '  float det = ja * jd - jb * jc, idet = (det < 0.0 ? -1.0 : 1.0) / max(abs(det), 1e-13);',
          '  float pf = max(sqrt(0.5 * (ja * ja + jb * jb + jc * jc + jd * jd)), 1e-7);',
          '  float fitte = 0.7 + 1.7 * fascia * (1.0 - 0.75 * polv);',
          '  vec3 st = vec3(0.0); float R = 14.0, clat = cos(lat), x01 = lon / (2.0 * PI) + 0.5, y01 = lat / PI + 0.5;',
          '  for (int k = 0; k < 7; k++) {',
          '    float c = PI / R, cpx = c / (pf * pr);',                                   // lato di una casella, in pixel "veri" del telefono
          '    float y = y01 * R, r = min(floor(y), R - 1.0), fy = y - r;',
          '    float n = max(1.0, floor(2.0 * R * cos((r + 0.5) * c - 0.5 * PI)));',
          '    float x = x01 * n, co = min(floor(x), n - 1.0), fx = x - co;',
          '    vec4 h = texture2D(rum, (vec2(co, r) + float(k) * vec2(53.0, 91.0) + 0.5) / 256.0);',
          '    vec2 j = 0.25 + 0.5 * h.rg, o = vec2(fx - j.x, fy - j.y);',
          '    vec2 e = vec2(o.x * (2.0 * PI / n) * clat, o.y * c);',               // distanza dalla stella, in cielo
          '    vec2 p = vec2(jd * e.x - jb * e.y, ja * e.y - jc * e.x) * idet;',   // ... e in pixel dello schermo
          '    float u = h.a, m = u * u * u, rr = length(p) / pr;',
          '    float grande = m * m * smoothstep(40.0, 130.0, cpx);',
          '    float s = 0.55 + 0.6 * m + 1.1 * grande;',
          '    float luce = exp(-rr * rr / (2.0 * s * s)) + (0.10 * m + 0.25 * grande) * exp(-rr / (2.4 * s));',
          '    vec2 ap = abs(p) / (pr * s); luce += 0.55 * grande * smoothstep(0.80, 0.97, u) * exp(-min(ap.x, ap.y) * 2.4 - max(ap.x, ap.y) * 0.17);',   // la croce di luce delle piu' grosse
          '    float lim = 0.17 * cpx, vivo = smoothstep(13.0, 26.0, cpx) * (1.0 - smoothstep(0.55 * lim, lim, rr)) * step(max(abs(o.x), abs(o.y)), 0.25) * step(0.42, h.b);',
          '    float cu = fract(h.g * 9.7 + h.b * 5.3);',
          '    vec3 tc = mix(mix(vec3(1.0, 0.68, 0.46), vec3(1.0, 0.95, 0.84), smoothstep(0.0, 0.35, cu)), vec3(0.68, 0.80, 1.0), smoothstep(0.55, 1.0, cu));',
          '    float brilla = 1.0 + 0.22 * sin(t * (1.2 + 2.8 * h.g) + 40.0 * h.r);',
          '    st += tc * (luce * (0.16 + 1.5 * m * m) * vivo * brilla * (1.25 - 0.07 * float(k)));',
          '    R *= 2.5;',
          '  }',
          '  col += st * fitte;',
          // ----- grana finissima (meno di un gradino di colore, diversa a ogni pixel): niente bande nelle sfumature scure
          '  vec4 gr = texture2D(rum, gl_FragCoord.xy / 256.0); col += (gr.r + gr.b - 1.0) / 255.0;',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n'),
        side: T.BackSide, depthWrite: false, fog: false
      });
      const sfera = new T.Mesh(new T.SphereGeometry(RAGGIO, 32, 16), mat);
      sfera.position.set(CX, -10, CZ); sfera.renderOrder = 10; sfera.frustumCulled = false; sfera.userData.vivo = true; sfera.castShadow = sfera.receiveShadow = false;
      sfera.onBeforeRender = regola(mat, cam => cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom / RAGGIO : 2 * Math.tan(cam.fov * PI / 360) / cam.zoom);
      scene.add(sfera); B.Cosmo.volta = sfera;
      anim.push(t => { mat.uniforms.t.value = t % 3600; });
    })();
    seme = 978559054;   // (il seme che c'era qui prima del cielo nuovo: tutto il resto del cosmo resta dov'era)

    /* ---------- stelle vicine che brillano: ognuna col suo colore, la sua grandezza e il suo ritmo (una sola chiamata di disegno) ---------- */
    {
      const n = 560, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dati = new Float32Array(n * 2);
      const TINTE = [[1, 1, 1], [0.82, 0.9, 1], [0.7, 0.82, 1], [1, 0.95, 0.8], [1, 0.86, 0.62], [1, 0.76, 0.66]];
      for (let i = 0; i < n; i++) {
        let x, y, z; do { const an = rnd(0, PI * 2), r = rnd(75, 150); x = CX + Math.cos(an) * r; z = CZ + Math.sin(an) * r; y = rnd(-110, 130); } while (Math.abs(x - CX) < 62 && Math.abs(z - CZ) < 50 && y > -40);
        pos.set([x, y, z], i * 3); col.set(TINTE[Math.floor(rnd(0, TINTE.length))], i * 3);
        const q = rnd(0, 1); dati.set([q > 0.97 ? rnd(15, 20) : q > 0.84 ? rnd(8, 12) : rnd(3.2, 6), rnd(0, 100)], i * 2);   // grandezza in pixel, fase del luccichio
      }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.setAttribute('dati', new T.BufferAttribute(dati, 2));
      const mt = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, pr: { value: Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) } },
        vertexShader: 'attribute vec2 dati; attribute vec3 color; uniform float t; uniform float pr; varying vec3 vC; varying float vL; varying float vG;\n' +
          'void main(){ float f = dati.y; float l = 0.62 + 0.38 * sin(t * (0.9 + fract(f * 0.37) * 2.6) + f * 6.2832); vC = color; vL = l; vG = smoothstep(7.0, 11.0, dati.x);\n' +
          ' gl_PointSize = dati.x * pr * (0.8 + 0.2 * l); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vC; varying float vL; varying float vG;\n' +
          'void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float k = 1.0 - r;\n' +
          ' float nucleo = k * k * k * mix(1.9, 3.2, vG); float raggi = vG * k * max(0.0, 1.0 - 16.0 * min(abs(d.x), abs(d.y)));\n' +
          ' gl_FragColor = vec4(vC * (nucleo + raggi * 0.9) * vL, 1.0); }',
        transparent: true, blending: T.AdditiveBlending, depthWrite: false
      });
      const p = new T.Points(ge, mt); p.userData.vivo = true; scene.add(p);
      anim.push(t => { mt.uniforms.t.value = t; });
    }
    seme = 182301878;   // (come sopra)

    /* ---------- pianeti: lontani e piccoli, sfere lisce calcolate pixel per pixel, anelli veri ----------
       Ogni pianeta e' una sfera con un materiale calcolato (niente disegni da ingrandire: resta nitido anche col telescopio):
       - la luce arriva dal sole del borgo (cambia con giorno, tramonto e notte): lato in luce, lato in ombra e in mezzo
         un passaggio morbido; il bordo del disco e' piu' scuro, come nelle sfere vere;
       - gassosi: fasce di nubi che scorrono a velocita' diverse, vortici, una tempesta ovale; rocciosi: mari scuri e crateri
         con l'orlo in luce e l'ombra dentro;
       - l'atmosfera e' un velo di luce sul bordo, piu' un guscio appena piu' grande che sfuma nel buio (segue la sfera
         con ogni camera, niente piu' sprite che non combacia).
       - gli anelli sono un disco calcolato nel piano dell'equatore: fasce e vuoti nitidi a ogni zoom, l'ombra del pianeta
         sugli anelli e quella degli anelli sul pianeta (prima era un disegno di 256 puntini che girava storto col pianeta).
       Ogni pianeta sta in un gruppo (quello col nome per il telescopio): il gruppo e' inclinato, il pianeta ci gira dentro.
       B.Cosmo.pianeti = l'elenco (per le prove); B.Cosmo.atmosfera(nome) = sposta il sole dei pianeti. */
    const RUM = B.Cosmo.rumore;
    const tintaP = { value: new T.Color(1, 1, 1) }, tempoP = { value: 0 }, soli = [], versoSole = new T.Vector3(-0.49, 0.54, 0.68), vB = new T.Vector3();
    B.Cosmo.atmosfera = nome => {
      const a = B.CFG.atmosfere[nome]; if (!a) return;
      // lo stesso sole che fa le ombre in piazza, un po' piu' basso (cosi' la parte in ombra si vede di lato e non solo sotto)
      const d = a.soleDir || [-10, 15, -5]; versoSole.set(d[0], d[1] * 0.55, d[2]).normalize();
      tintaP.value.setHex(a.sole).lerp(new T.Color(1, 1, 1), 0.72);   // appena tinta dalla luce del momento
      // ogni pianeta ha il suo sole: e' quello del borgo, girato quel tanto che basta perche' dalla piazza
      // si veda sempre un po' piu' di mezzo disco in luce (mai un pianeta tutto buio perche' ha il sole dietro)
      soli.forEach(q => {
        vB.set(CX - q.g.position.x, 0, CZ - q.g.position.z).normalize();
        const k = versoSole.dot(vB); q.u.value.copy(versoSole); if (k < 0.3) q.u.value.addScaledVector(vB, 0.3 - k); q.u.value.normalize();
      });
    };
    /* Quanto sono grandi. Il telescopio ha la prospettiva: i pianeti sono lontani e piccoli (il Gigante, il piu' grosso, e' largo
       meno di 8 gradi). La camera del gioco invece non ha prospettiva: li' una cosa lontana resta grande quanto e', e ingrandendo
       cresce come le case (per questo il Gigante riempiva lo schermo). Allora con la camera del gioco ogni pianeta, coi suoi
       anelli e le sue lune, si rimpicciolisce attorno al proprio centro: tiene circa la stessa grandezza sullo schermo a ogni zoom
       (il Gigante un terzo della larghezza, poco di piu' ingrandendo), come fa una cosa lontana davvero.
       riduci(m) = di quanto, se m e' la meta' del lato corto dello schermo in metri (15 a zoom minimo, 4,6 a zoom 1). */
    const RID_K = 0.0565, RID_E = 0.78;
    B.Cosmo.riduci = m => Math.min(1, RID_K * Math.pow(m, RID_E));
    const GLSL_VISTA = [
      'uniform vec3 centro;   // il centro del pianeta (anche per i suoi anelli e le sue lune)',
      'vec4 inVista(vec4 pw){',
      '  vec4 mv = viewMatrix * pw;',
      '  if (projectionMatrix[3][3] > 0.5) {   // camera del gioco',
      '    vec3 c = (viewMatrix * vec4(centro, 1.0)).xyz; float m = 1.0 / max(projectionMatrix[0][0], projectionMatrix[1][1]);',
      '    mv.xyz = c + (mv.xyz - c) * min(1.0, ' + RID_K + ' * pow(m, ' + RID_E + '));',
      '  }',
      '  return projectionMatrix * mv;',
      '}'
    ].join('\n');
    // dal punto della sfera al sole e all'occhio, nel verso del pianeta (cosi' il disegno gira con lui e la luce resta ferma)
    const VS_PIANETA = [
      'uniform vec3 sole;',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      GLSL_VISTA,
      'void main(){',
      '  vO = normalize(position);',
      '  vec4 pw = modelMatrix * vec4(position, 1.0);',
      '  mat3 giro = mat3(modelMatrix);',
      '  // camera del gioco (senza prospettiva): si guarda sempre nello stesso verso; telescopio: dal punto verso l\'occhio',
      '  vec3 occhio = projectionMatrix[3][3] > 0.5 ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - pw.xyz;',
      '  vL = normalize(sole * giro); vV = normalize(occhio * giro);',
      '  gl_Position = inVista(pw);',
      '}'
    ].join('\n');
    const FS_TESTA = [
      'uniform sampler2D rum; uniform float t; uniform vec3 tinta;',
      'uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 cT; uniform vec3 cA;',
      'uniform vec4 fa;   // fasce (o grandezza dei mari), turbolenza, seme, forza dell\'atmosfera',
      'uniform vec4 tp;   // la tempesta: dove (xyz) e quanto e\' grande (0 = niente)',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      RUM.glsl
    ].join('\n');
    // quanta polvere c'e' in un punto degli anelli (u = 0 bordo interno, 1 bordo esterno): fasce fitte e rade, righe sottili,
    // un vuoto largo e uno stretto. La usano gli anelli e il pianeta (per l'ombra che gli anelli gli fanno addosso)
    const GLSL_ANELLI = [
      'float anelli(float u){',
      '  if (u <= 0.0 || u >= 1.0) return 0.0;',
      '  float largo = texture2D(rum, vec2(u * 0.33 + 0.21, 0.63)).r, fine = texture2D(rum, vec2(u * 2.3 + 0.4, 0.21)).b;',
      '  float a = (0.5 + 0.5 * smoothstep(0.2, 0.8, largo)) * (0.72 + 0.28 * fine);',
      '  a *= smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.95, u);',
      '  a *= mix(0.3, 1.0, smoothstep(0.13, 0.19, u));                                              // l\'anello interno, rado',
      '  a *= 1.0 - 0.96 * smoothstep(0.5, 0.52, u) * smoothstep(0.6, 0.58, u);                      // il vuoto largo',
      '  a *= 1.0 - 0.85 * smoothstep(0.795, 0.805, u) * smoothstep(0.835, 0.825, u);                // il vuoto stretto',
      '  a *= mix(1.0, 0.55, smoothstep(0.84, 0.9, u));                                              // l\'anello esterno, piu\' rado',
      '  return a;',
      '}'
    ].join('\n');
    // gli anelli: un disco nel piano dell'equatore. Luce dal sole, l'ombra del pianeta che ci cade sopra, controluce quando
    // il sole sta dall'altra parte (la polvere fitta fa buio, quella rada lascia passare)
    const VS_ANELLI = [
      'uniform vec3 sole;',
      'varying vec3 vP; varying vec3 vL; varying vec3 vV;',
      GLSL_VISTA,
      'void main(){',
      '  vP = position;',
      '  vec4 pw = modelMatrix * vec4(position, 1.0);',
      '  mat3 giro = mat3(modelMatrix);',
      '  vec3 occhio = projectionMatrix[3][3] > 0.5 ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - pw.xyz;',
      '  vL = normalize(sole * giro); vV = normalize(occhio * giro);',
      '  gl_Position = inVista(pw);',
      '}'
    ].join('\n');
    const FS_ANELLI = [
      'uniform sampler2D rum; uniform vec3 tinta; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2;',
      'uniform vec3 an;   // raggio interno, raggio esterno, raggio del pianeta',
      'varying vec3 vP; varying vec3 vL; varying vec3 vV;',
      GLSL_ANELLI,
      'void main(){',
      '  vec3 L = normalize(vL), V = normalize(vV);',
      '  float rr = length(vP.xz), u = (rr - an.x) / (an.y - an.x), a = anelli(u);',
      '  if (a < 0.004) discard;',
      '  float tono = texture2D(rum, vec2(u * 0.9 + 0.07, 0.41)).g;',
      '  vec3 col = mix(mix(c0, c1, smoothstep(0.25, 0.75, tono)), c2, smoothstep(0.62, 1.0, u) * 0.75);',
      '  // l\'ombra del pianeta: il punto e\' dietro al pianeta rispetto al sole?',
      '  float s = dot(vP, L), fuori = length(vP - L * s);',
      '  float ombra = s < 0.0 ? smoothstep(an.z * 0.96, an.z * 1.05, fuori) : 1.0;',
      '  float stesso = step(0.0, L.y * V.y);                                         // sole e occhio dalla stessa parte degli anelli?',
      '  float luce = mix(0.5 * (1.0 - 0.6 * a), 0.72 + 0.28 * sqrt(abs(L.y)), stesso) * (0.1 + 0.9 * ombra);',
      '  gl_FragColor = vec4(col * tinta * luce * 1.06, a * 0.95);',
      '}'
    ].join('\n');
    // pianeta gassoso
    const FS_GAS = [
      FS_TESTA,
      'uniform vec2 an;   // gli anelli (raggio interno ed esterno, in raggi del pianeta) per la loro ombra',
      GLSL_ANELLI,
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float lat = n.y, seme = fa.z;',
      '  // le fasce scorrono a velocita\' diverse: la longitudine gira secondo la latitudine',
      '  float gi = t * 0.016 * sin(lat * fa.x * 1.3 + seme), cs = cos(gi), sn = sin(gi);',
      '  vec3 q = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);',
      '  // la tempesta ovale: piega le fasce attorno a se\' e dentro gira a spirale',
      '  float rt = 9.0, ang = 0.0;',
      '  if (tp.w > 0.0) { vec3 est = normalize(cross(vec3(0.0, 1.0, 0.0), tp.xyz)), nord = cross(tp.xyz, est), dd = n - tp.xyz; vec2 e = vec2(dot(dd, est), dot(dd, nord) * 1.8) / tp.w; rt = length(e); ang = atan(e.y, e.x); }',
      '  float vic = exp(-rt * rt * 0.7);',
      '  vec2 w1 = rumore(q * vec3(2.2, 6.5, 2.2) + seme);',
      '  vec2 w2 = rumore(q * vec3(5.0, 15.0, 5.0) + w1.x * 2.2 + seme * 1.7);',
      '  vec2 w3 = rumore(q * vec3(12.0, 34.0, 12.0) + w2.y * 1.6);',
      '  float s = lat * fa.x + ((w1.x - 0.5) * 1.5 + (w2.x - 0.5) * 0.7) * fa.y + vic * sin(ang) * 0.9;',
      '  float a = 0.5 + 0.5 * sin(s * 3.14159), b = 0.5 + 0.5 * sin(s * 2.37 + 1.3 + w1.y * 2.4);',
      '  vec3 col = mix(c0, c1, smoothstep(0.22, 0.78, a));',
      '  col = mix(col, c2, smoothstep(0.35, 0.9, b) * 0.62);',
      '  col = mix(col, c3, smoothstep(0.52, 0.86, w2.y * 0.6 + w3.x * 0.4) * (0.25 + 0.5 * a));     // venature scure dentro le fasce',
      '  col *= 0.88 + 0.24 * w3.y;',
      '  if (rt < 1.6) {',
      '    float sp = rumore(vec3(cos(ang + (1.5 - rt) * 3.0 + t * 0.05), sin(ang + (1.5 - rt) * 3.0 + t * 0.05), rt) * 2.6 + seme).x;',
      '    vec3 ct = mix(cT, cT * 1.5 + 0.1, smoothstep(0.35, 0.8, sp) * 0.6) * (0.75 + 0.25 * smoothstep(0.0, 0.7, rt));',
      '    col = mix(col, ct, smoothstep(1.0, 0.82, rt));',
      '    col = mix(col, c2 * 1.08, smoothstep(0.16, 0.0, abs(rt - 1.12)) * 0.55);             // il collare chiaro',
      '  }',
      '  col = mix(col, col * vec3(0.5, 0.46, 0.6), smoothstep(0.62, 0.98, abs(lat)));        // calotte ai poli piu\' scure',
      '  float nl = dot(n, L), nv = clamp(dot(n, V), 0.0, 1.0);',
      '  float luce = smoothstep(-0.14, 0.4, nl) * (0.6 + 0.4 * clamp(nl, 0.0, 1.0));',
      '  OMBRA_ANELLI',
      '  float lembo = mix(0.5, 1.0, pow(nv, 0.5));                                            // il bordo del disco e\' piu\' scuro',
      '  vec3 c = col * tinta * luce * lembo + col * vec3(0.05, 0.05, 0.085);                // lato in ombra: non nero, un filo di blu',
      '  // atmosfera: un velo di luce sul bordo, dal lato del sole (e un po\' oltre: la luce gira attorno)',
      '  float fr = pow(1.0 - nv, 3.0);',
      '  c += cA * fr * fa.w * (0.1 + 0.9 * smoothstep(-0.3, 0.25, nl));',
      '  c = mix(c, c * vec3(1.12, 0.74, 0.55), smoothstep(0.34, -0.06, nl) * smoothstep(-0.2, 0.06, nl) * 0.7);   // tramonto lungo il confine dell\'ombra',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n');
    // pianeta roccioso: mari scuri, grana, crateri di quattro grandezze (ognuno nella sua casella: una lettura per strato)
    const FS_ROCCIA = [
      FS_TESTA,
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float seme = fa.z;',
      '  vec2 m1 = rumore(n * fa.x + seme), m2 = rumore(n * fa.x * 2.6 + 3.1 + seme), m3 = rumore(n * 13.0 + seme), m4 = rumore(n * 37.0);',
      '  float mari = smoothstep(0.47, 0.6, m1.x * 0.62 + m2.x * 0.38);',
      '  vec3 col = mix(c0, c1, mari * 0.9);',
      '  col *= 0.84 + 0.3 * (m3.x * 0.6 + m4.x * 0.4);',
      '  vec3 nn = n; float sc = 2.6;',
      '  for (int k = 0; k < 4; k++) {',
      '    vec3 p = n * sc + float(k) * 7.3 + seme, ce = floor(p);',
      '    vec4 h = texture2D(rum, (ce.xy + vec2(37.0, 17.0) * ce.z + 0.5) / 256.0);',
      '    vec3 d = p - (ce + 0.5 + (h.rgb - 0.5) * 0.4); float rad = 0.13 + 0.17 * h.a, r = length(d) / rad;',
      '    if (r < 1.4) {',
      '      vec3 fuori = d - n * dot(d, n); fuori /= max(1e-4, length(fuori));',
      '      // dentro la conca il terreno sale verso l\'orlo, fuori dall\'orlo scende',
      '      float pend = r < 1.0 ? smoothstep(0.15, 0.95, r) * 1.15 : -smoothstep(1.4, 1.0, r) * 0.85;',
      '      nn -= fuori * pend * fa.y;',
      '      col = mix(col, c2, smoothstep(1.0, 0.55, r) * 0.38);                 // il fondo scuro',
      '      col = mix(col, c3, smoothstep(1.4, 1.0, r) * step(1.0, r) * 0.3);    // l\'orlo e i detriti chiari',
      '    }',
      '    sc *= 2.15;',
      '  }',
      '  nn = normalize(nn);',
      '  float nl = dot(n, L), nv = clamp(dot(n, V), 0.0, 1.0);',
      '  float luce = smoothstep(-0.04, 0.16, nl) * pow(clamp(dot(nn, L) * 0.85 + 0.15, 0.0, 1.0), 0.8);',
      '  float lembo = mix(0.78, 1.0, pow(nv, 0.5));',
      '  // lato in ombra: la luce che torna dal borgo lo fa intravedere',
      '  vec3 c = col * tinta * luce * lembo * 1.08 + col * vec3(0.07, 0.075, 0.12) * (0.6 + 0.4 * clamp(dot(nn, V), 0.0, 1.0));',
      '  c += cA * pow(1.0 - nv, 3.0) * fa.w * (0.1 + 0.9 * smoothstep(-0.3, 0.25, nl));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n');
    // il guscio dell'atmosfera: luce che sfuma dal bordo del pianeta verso il buio (ks = quanto e' piu' grande del pianeta)
    const FS_GUSCIO = [
      'uniform vec3 cA; uniform float ks; uniform float forza;',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float cv = dot(n, V), b = ks * sqrt(max(0.0, 1.0 - cv * cv));           // a che distanza dal centro passa lo sguardo (1 = bordo del pianeta)',
      '  if (b < 0.985) discard;',
      '  float g = pow(clamp(1.0 - (b - 1.0) / (ks - 1.0), 0.0, 1.0), 2.6) * smoothstep(0.985, 1.0, b);',
      '  vec3 bordo = normalize(n - V * cv);                                        // il punto del bordo piu\' vicino',
      '  float sole = smoothstep(-0.45, 0.35, dot(bordo, L)), contro = smoothstep(0.2, -0.9, dot(V, L));   // controluce: l\'atmosfera si accende tutta',
      '  gl_FragColor = vec4(cA * g * forza * (0.06 + sole * (0.8 + 0.5 * contro)), 1.0);',
      '}'
    ].join('\n');
    // l'ombra degli anelli sul pianeta: dal punto si va verso il sole e si guarda dove si attraversa il piano degli anelli
    const OMBRA_ANELLI = 'if (abs(L.y) > 0.001) { float ta = -n.y / L.y; if (ta > 0.0) { vec3 H = n + L * ta; luce *= 1.0 - 0.82 * anelli((length(H.xz) - an.x) / (an.y - an.x)); } }';
    const col3 = c => { const k = new T.Color(c); return new T.Vector3(k.r, k.g, k.b); };
    const pianeti = [], lune = [];
    B.Cosmo.pianeti = [];
    /* o: { r, tipo: 'gas' | 'roccia', col: [4 colori], tempesta: [colore, x, y, z, grandezza], atmo: colore, forza: quanto si vede l'atmosfera,
            fasce, mosso, seme, vel: giri, incl: [x, z] inclinazione dell'asse, seg: spicchi della sfera,
            anelli: { da, a: raggio interno ed esterno (in raggi del pianeta), col: [3 colori] } } */
    function pianeta(x, y, z, o) {
      const g = new T.Group(); g.position.set(x, y, z); if (o.incl) g.rotation.set(o.incl[0], 0, o.incl[1]); g.userData.vivo = true; scene.add(g);
      const soleP = { value: new T.Vector3() }, centro = { value: g.position }; soli.push({ g, u: soleP });
      const tp = o.tempesta ? new T.Vector4(o.tempesta[1], o.tempesta[2], o.tempesta[3], 0).normalize().setW(o.tempesta[4]) : new T.Vector4(0, 0, 1, 0);
      const mat = new T.ShaderMaterial({
        uniforms: {
          rum: { value: RUM.tex }, t: tempoP, sole: soleP, tinta: tintaP, centro,
          c0: { value: col3(o.col[0]) }, c1: { value: col3(o.col[1]) }, c2: { value: col3(o.col[2]) }, c3: { value: col3(o.col[3]) },
          cT: { value: col3(o.tempesta ? o.tempesta[0] : '#000000') }, cA: { value: col3(o.atmo || '#000000') },
          fa: { value: new T.Vector4(o.fasce, o.mosso, o.seme, o.atmo ? (o.forza || 1) : 0) }, tp: { value: tp },
          an: { value: o.anelli ? new T.Vector2(o.anelli.da, o.anelli.a) : new T.Vector2(0, 0) }
        },
        vertexShader: VS_PIANETA, fragmentShader: (o.tipo === 'roccia' ? FS_ROCCIA : FS_GAS).replace('OMBRA_ANELLI', o.anelli ? OMBRA_ANELLI : ''), fog: false
      });
      const seg = o.seg || 64, p = new T.Mesh(new T.SphereGeometry(o.r, seg, seg / 2), mat); p.castShadow = p.receiveShadow = false; g.add(p);
      let guscio = null;
      if (o.atmo && o.tipo !== 'roccia') {
        const ks = 1.17;
        guscio = new T.Mesh(new T.SphereGeometry(o.r * ks, 32, 16), new T.ShaderMaterial({
          uniforms: { sole: soleP, centro, cA: { value: col3(o.atmo) }, ks: { value: ks }, forza: { value: (o.forza || 1) * 0.62 } },
          vertexShader: VS_PIANETA, fragmentShader: FS_GUSCIO, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
        }));
        guscio.castShadow = guscio.receiveShadow = false; guscio.renderOrder = 1; g.add(guscio);
      }
      g.userData.sole = soleP;
      let anelli = null;
      if (o.anelli) {
        const q = o.anelli, ge = new T.RingGeometry(o.r * q.da, o.r * q.a, 128, 1); ge.rotateX(-PI / 2);
        anelli = new T.Mesh(ge, new T.ShaderMaterial({
          uniforms: { rum: { value: RUM.tex }, sole: soleP, tinta: tintaP, centro, c0: { value: col3(q.col[0]) }, c1: { value: col3(q.col[1]) }, c2: { value: col3(q.col[2]) }, an: { value: new T.Vector3(o.r * q.da, o.r * q.a, o.r) } },
          vertexShader: VS_ANELLI, fragmentShader: FS_ANELLI, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false
        }));
        anelli.castShadow = anelli.receiveShadow = false; anelli.renderOrder = 2; g.add(anelli);
      }
      pianeti.push([p, o.vel]); B.Cosmo.pianeti.push({ gruppo: g, sfera: p, guscio, anelli, r: o.r, lune: [] });
      return g;
    }
    // una luna che gira attorno al suo pianeta (non e' figlia del pianeta: non ruota con lui).
    // E' una piccola sfera di roccia con i suoi crateri, illuminata dallo stesso sole del pianeta. col = [terra chiara, mari, fondo dei crateri, orli]
    function luna(p, r, dist, vel, col, incl, nome, seme) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          rum: { value: RUM.tex }, t: tempoP, sole: p.userData.sole, tinta: tintaP, centro: { value: p.position },
          c0: { value: col3(col[0]) }, c1: { value: col3(col[1]) }, c2: { value: col3(col[2]) }, c3: { value: col3(col[3]) }, cT: { value: col3('#000000') }, cA: { value: col3('#000000') },
          fa: { value: new T.Vector4(1.9, 0.85, seme, 0) }, tp: { value: new T.Vector4(0, 0, 1, 0) }, an: { value: new T.Vector2(0, 0) }
        },
        vertexShader: VS_PIANETA, fragmentShader: FS_ROCCIA, fog: false
      });
      const m = new T.Mesh(new T.SphereGeometry(r, 32, 16), mat); m.castShadow = m.receiveShadow = false; m.userData.vivo = true; nomina(m, nome); scene.add(m);
      m.frustumCulled = false;   // con la camera del gioco si disegna piu' vicina al pianeta di dove sta davvero
      lune.push({ m, p, dist, vel, incl, f: lune.length * 2.1 }); B.Cosmo.pianeti.find(q => q.gruppo === p).lune.push(m);
    }
    // il gigante a strisce, a nord-ovest
    const giga = nomina(pianeta(CX - 84, -3, CZ - 128, {
      r: 10, tipo: 'gas', col: ['#edb974', '#b4522b', '#f6dfae', '#74331f'], tempesta: ['#c2331c', 0.72, -0.34, 0.6, 0.2], atmo: '#ffb46e',
      fasce: 6.5, mosso: 1, seme: 3.7, vel: 0.05, incl: [0.12, 0.25], seg: 96
    }), 'Il Gigante a strisce');
    luna(giga, 0.9, 15, 0.11, ['#d9c9ae', '#a58b72', '#75604f', '#f4ead8'], 0.3, 'Una luna del Gigante', 2.4);       // sabbia
    luna(giga, 0.6, 19.5, -0.07, ['#a9c4dc', '#6b8fb4', '#4a6a92', '#e6f3ff'], -0.5, 'Una luna del Gigante', 8.1);     // ghiaccio
    // quello con gli anelli, a est
    nomina(pianeta(CX + 124, 0, CZ - 44, {
      r: 6, tipo: 'gas', col: ['#3d8fd6', '#1c4c9c', '#93dcf2', '#15357a'], atmo: '#7cc9ff',
      fasce: 4.5, mosso: 0.75, seme: 11.2, vel: 0.08, incl: [0.22, 0.4],
      anelli: { da: 1.28, a: 2.3, col: ['#f6e6c2', '#d2ac7c', '#b99cb4'] }
    }), 'Il pianeta con gli anelli');
    // la luna piena di crateri, a sud-ovest
    nomina(pianeta(CX - 112, 2, CZ + 74, {
      r: 4, tipo: 'roccia', col: ['#d2cee4', '#8581ac', '#5d5884', '#f6f4ff'], atmo: '#b9c4ff', forza: 0.22,
      fasce: 1.5, mosso: 1, seme: 5.3, vel: 0.03, incl: [0.2, -0.1]
    }), 'La Luna del Borgo');
    // un piccolo pianeta rosa, lontano a sud-est, con la sua lunetta
    const rosa = nomina(pianeta(CX + 98, -4, CZ + 110, {
      r: 4.6, tipo: 'gas', col: ['#ec6aa4', '#a52c78', '#ffb9d6', '#6a2a86'], tempesta: ['#fff1f7', -0.5, 0.42, 0.75, 0.16], atmo: '#ff8ccb',
      fasce: 5, mosso: 1.5, seme: 21.9, vel: 0.06, incl: [-0.15, 0.3]
    }), 'Il pianetino rosa');
    luna(rosa, 0.62, 8.2, 0.16, ['#e6d6f0', '#b095c8', '#806a9e', '#fbf4ff'], 0.45, 'La lunetta del pianetino rosa', 14.6);
    B.Cosmo.atmosfera('giorno');
    anim.push((t, dt) => {
      tempoP.value = t % 3600;
      pianeti.forEach(q => { q[0].rotation.y = t * q[1]; });
      lune.forEach(q => { const a = q.f + t * q.vel, c = q.p.position; q.m.position.set(c.x + Math.cos(a) * q.dist, c.y + Math.sin(a) * q.dist * Math.sin(q.incl), c.z + Math.sin(a) * q.dist * Math.cos(q.incl)); q.m.rotation.y = a; });
    });
    seme = 1098751512;   // (il seme che c'era qui prima dei pianeti nuovi: asteroidi e galassia restano dov'erano)

    /* ---------- la cometa: nucleo di ghiaccio, chioma luminosa, coda di polvere larga e curva, coda azzurra dritta, scintille ---------- */
    (function cometa() {
      const g = new T.Group(); g.userData.vivo = true; nomina(g, 'La Cometa'); scene.add(g);
      const nucleo = new T.Mesh(new T.IcosahedronGeometry(1.5, 1), new T.MeshBasicMaterial({ color: 0xf4fbff })); g.add(nucleo);
      // chioma: cuore bianco e alone azzurro-dorato, in un solo sprite
      const [cv, x] = B.tela(128, 128), rg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.1, 'rgba(240,250,255,.95)'); rg.addColorStop(0.24, 'rgba(180,225,255,.5)'); rg.addColorStop(0.55, 'rgba(255,220,160,.16)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = rg; x.fillRect(0, 0, 128, 128);
      const alone = new T.Sprite(new T.SpriteMaterial({ map: B.tex(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); alone.scale.set(24, 24, 1); g.add(alone);
      // sfumatura di una coda: chiara vicino alla testa (u = 1), bordi morbidi
      const texCoda = (c0, c1, c2) => {
        const [c, q] = B.tela(128, 32), lg = q.createLinearGradient(0, 0, 128, 0);
        lg.addColorStop(0, c0); lg.addColorStop(0.55, c1); lg.addColorStop(1, c2); q.fillStyle = lg; q.fillRect(0, 0, 128, 32);
        q.globalCompositeOperation = 'destination-in';
        const vg = q.createLinearGradient(0, 0, 0, 32); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = vg; q.fillRect(0, 0, 128, 32); q.globalCompositeOperation = 'source-over'; return B.tex(c);
      };
      // un nastro lungo L che parte dalla testa e va all'indietro (-x): due nastri incrociati, cosi' si vede da ogni lato.
      // l0/l1 = mezza larghezza a testa e in fondo, curva = di quanto piega di lato (z) in fondo
      const nastro = (L, l0, l1, curva, N) => {
        const ps = [], uv = [], ix = [];
        for (let k = 0; k < 2; k++) for (let i = 0; i <= N; i++) {
          const u = i / N, w = l0 + (l1 - l0) * Math.sqrt(u), cz = curva * u * u, b = ps.length / 3;
          if (k === 0) ps.push(-L * u, w, cz, -L * u, -w, cz); else ps.push(-L * u, 0, cz + w, -L * u, 0, cz - w);
          uv.push(1 - u, 1, 1 - u, 0);
          if (i < N) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
        const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(ix); ge.computeBoundingSphere(); return ge;
      };
      const matCoda = map => new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const polvere = new T.Mesh(nastro(62, 1.4, 9, 13, 12), matCoda(texCoda('rgba(255,170,110,0)', 'rgba(255,214,150,.2)', 'rgba(255,244,214,.8)'))); g.add(polvere);
      const ioni = new T.Mesh(nastro(84, 0.9, 2.6, 0, 2), matCoda(texCoda('rgba(90,150,255,0)', 'rgba(130,190,255,.3)', 'rgba(215,240,255,.9)'))); g.add(ioni);
      // scintille di ghiaccio che restano indietro nella coda
      let ss = 911; const rs = () => { ss = (ss * 16807) % 2147483647; return ss / 2147483647; };
      const ns = 46, pp = new Float32Array(ns * 3);
      for (let i = 0; i < ns; i++) { const u = 0.04 + rs() * 0.8, w = 0.6 + 6 * Math.sqrt(u); pp.set([-62 * u, (rs() - 0.5) * 2 * w, 13 * u * u + (rs() - 0.5) * 2 * w], i * 3); }
      const geS = new T.BufferGeometry(); geS.setAttribute('position', new T.BufferAttribute(pp, 3));
      const scintille = new T.Points(geS, new T.PointsMaterial({ color: 0xeaf6ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); g.add(scintille);
      g.traverse(q => { q.castShadow = q.receiveShadow = false; });
      const v = new T.Vector3(), d = new T.Vector3(), asse = new T.Vector3(1, 0, 0);
      anim.push(t => {
        // giro lento su un'ellisse inclinata attorno all'isola (un giro ogni 3 minuti)
        const a = t * 0.035, pos = an => v.set(CX + Math.cos(an) * 128, -40 + Math.sin(an * 2) * 18, CZ + Math.sin(an) * 115);
        pos(a); g.position.copy(v); pos(a + 0.01); d.copy(v).sub(g.position).normalize();
        g.quaternion.setFromUnitVectors(asse, d);
        const p = 1 + Math.sin(t * 3.1) * 0.06; alone.scale.set(24 * p, 24 * p, 1); nucleo.rotation.set(t * 0.4, t * 0.6, 0);
        scintille.material.opacity = 0.55 + Math.sin(t * 5.3) * 0.25; ioni.scale.y = ioni.scale.z = 1 + Math.sin(t * 2.2) * 0.12;
      });
    })();

    /* ---------- asteroidi e meteoriti attorno all'isola ----------
       Sassi veri (bozzi, crateri, contorno), una nuvola di detriti e tre meteoriti infuocati con la scia.
       Gli asteroidi condividono 4 forme; i detriti sono 8 mesh in tutto. Niente luci vere. */
    const TINTE = ['#8b7d8a', '#75687a', '#988a8c', '#8c7767', '#a08672', '#6f6672'];
    const matBordoA = B.PM.matLinea(0.02);
    const asteroidi = [], forme = [0, 1, 2, 3].map(k => geoAsteroide(11 + k * 5, 3)), formeGrandi = [0, 1, 2].map(k => geoAsteroide(11 + k * 5, 5));   // i piu' grossi hanno piu' facce
    // qualche asteroide porta un ciuffo di cristalli, come quelli sotto l'isola
    const geoCiuffo = (() => {
      const parti = [[0, 0.5, 0, 0.16, 0.55, 0], [0.16, 0.36, 0.05, 0.11, 0.36, 0.5], [-0.13, 0.33, -0.08, 0.1, 0.3, -0.45], [0.02, 0.3, 0.17, 0.08, 0.24, 0.3]], ar = [];
      parti.forEach(q => { const ge = new T.OctahedronGeometry(1, 0); ge.scale(q[3], q[4], q[3]); ge.rotateZ(-q[5]); ge.scale(1.5, 1.5, 1.5); ge.translate(q[0] * 1.5, q[1] * 1.5 + 0.55, q[2] * 1.5); ar.push(...ge.attributes.position.array); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(ar, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere(); return ge;
    })();
    const matCiuffi = ['#7fe3ff', '#c39bff', '#ff9bd8'].map(c => new T.MeshBasicMaterial({ color: c }));
    for (let i = 0; i < 22; i++) {
      const R = rnd(1.2, 3.4); for (let k = 0; k < 324; k++) rnd(0, 1);   // (numeri "bruciati": il resto del cosmo resta uguale a prima per tutti)
      const fo = R > 2.1 ? formeGrandi[i % formeGrandi.length] : forme[i % forme.length], a = new T.Mesh(fo.geo, M(TINTE[i % TINTE.length], { vertexColors: true }));
      a.scale.set(R * (0.85 + (i * 7 % 5) * 0.07), R * (0.8 + (i * 3 % 4) * 0.08), R * (0.9 + (i * 5 % 3) * 0.08));
      a.add(new T.Mesh(fo.linea, matBordoA));
      if (i % 4 === 1) { const c = new T.Mesh(geoCiuffo, matCiuffi[(i >> 2) % 3]); c.rotation.set(i * 1.3, i * 0.7, i * 2.1); a.add(c); }
      a.traverse(q => { q.castShadow = q.receiveShadow = false; });
      a.userData.vivo = true; nomina(a, 'Un asteroide'); scene.add(a);
      asteroidi.push({ m: a, r: rnd(78, 100), an: rnd(0, PI * 2), v: rnd(0.01, 0.03) * (i % 2 ? 1 : -1), y: rnd(-28, -6), f: rnd(0, 6), rot: rnd(0.2, 0.6) });
    }
    anim.push(t => asteroidi.forEach(q => {
      const an = q.an + t * q.v; q.m.position.set(CX + Math.cos(an) * q.r, q.y + Math.sin(t * 0.5 + q.f) * 1.2, CZ + Math.sin(an) * q.r * 0.9);
      q.m.rotation.set(t * q.rot * 0.7, t * q.rot, q.f);
    }));
    // detriti: due anelli di sassolini che girano piano in versi opposti. Ogni anello e' fatto di 4 spicchi gia' uniti
    // (una mesh per spicchio: quelli fuori dallo schermo non si disegnano, e a ogni fotogramma gira solo il gruppo)
    {
      let sd = 4711; const rd = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (sd / 2147483647) * (b - a); };
      const sasso = geoAsteroide(3, 1).geo, np = sasso.attributes.position.count, matDetriti = M('#ffffff', { vertexColors: true });
      const m4 = new T.Matrix4(), pos = new T.Vector3(), qu = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3(), tinta = new T.Color();
      [1, -1].forEach(verso => {
        const g = new T.Group(); g.position.set(CX, 0, CZ); g.userData.vivo = true; nomina(g, 'Una scia di detriti'); scene.add(g);
        const N = 44, spicchi = [[], [], [], []];
        for (let i = 0; i < N; i++) {
          // a grappoli: i sassolini si raccolgono in piccoli sciami
          const an = (Math.floor(rd(0, 9)) / 9 * PI * 2 + rd(-0.3, 0.3) + (verso > 0 ? 0.35 : 0) + PI * 4) % (PI * 2), r = rd(76, 112), k = rd(0.22, 0.75) * (rd(0, 1) > 0.9 ? 1.6 : 1);
          pos.set(Math.cos(an) * r, rd(-34, 2), Math.sin(an) * r); qu.setFromEuler(eu.set(rd(0, 6), rd(0, 6), rd(0, 6))); sc.set(k * rd(0.8, 1.3), k * rd(0.7, 1.1), k);
          const ge = sasso.clone().applyMatrix4(m4.compose(pos, qu, sc)), c = ge.attributes.color; tinta.set(TINTE[i % TINTE.length]);
          for (let j = 0; j < np; j++) c.setXYZ(j, c.getX(j) * tinta.r, c.getY(j) * tinta.g, c.getZ(j) * tinta.b);
          spicchi[Math.min(3, Math.floor(an / (PI / 2)))].push(ge);
        }
        spicchi.forEach(lista => {
          if (!lista.length) return;
          const ge = new T.BufferGeometry();
          ['position', 'normal', 'color'].forEach(n => { const ar = new Float32Array(lista.length * np * 3); lista.forEach((q, i) => ar.set(q.attributes[n].array, i * np * 3)); ge.setAttribute(n, new T.BufferAttribute(ar, 3)); });
          ge.computeBoundingSphere(); lista.forEach(q => q.dispose());
          const m = new T.Mesh(ge, matDetriti); m.castShadow = m.receiveShadow = false; g.add(m);
        });
        anim.push(t => { g.rotation.y = t * 0.012 * verso; });
      });
    }
    // meteoriti infuocati: un sasso incandescente, l'alone e la scia di fuoco (niente luci vere)
    {
      const [cv, x] = B.tela(128, 32), lg = x.createLinearGradient(0, 0, 128, 0);
      lg.addColorStop(0, 'rgba(255,60,20,0)'); lg.addColorStop(0.4, 'rgba(255,80,25,.22)'); lg.addColorStop(0.8, 'rgba(255,130,40,.55)'); lg.addColorStop(1, 'rgba(255,200,110,.9)');
      x.fillStyle = lg; x.fillRect(0, 0, 128, 32);
      // la scia si assottiglia verso la coda e sfuma ai bordi
      x.globalCompositeOperation = 'destination-in';
      const vg = x.createLinearGradient(0, 0, 0, 32); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = vg; x.fillRect(0, 0, 128, 32); x.globalCompositeOperation = 'source-over';
      const matScia = new T.MeshBasicMaterial({ map: B.tex(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const matAlone = new T.SpriteMaterial({ map: B.texAlone('rgba(255,170,90,0.95)'), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
      const matBrace = new T.MeshBasicMaterial({ vertexColors: true });
      // la scia: due piani incrociati, stretti in coda (un triangolo allungato per piano)
      const L = 20, geoScia = new T.BufferGeometry(), ps = [], uv = [];
      for (let k = 0; k < 2; k++) { const a = k * PI / 2, sy = Math.cos(a), sz = Math.sin(a); [[-L, 0.2, 0], [-0.1, 1.0, 1], [-0.1, -1.0, 1], [-L, -0.2, 0]].forEach(q => { ps.push(q[0], q[1] * sy, q[1] * sz); uv.push(q[2], q[1] > 0 ? 1 : 0); }); }
      geoScia.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); geoScia.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geoScia.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); geoScia.computeBoundingSphere();
      const infuocati = [], asse = new T.Vector3(1, 0, 0), v = new T.Vector3(), d = new T.Vector3();
      [[96, -16, 0.5, 0.085, 0.38, 1.9], [108, -30, 2.7, -0.06, -0.3, 2.4], [88, -8, 4.6, 0.07, 0.22, 1.5]].forEach((c, i) => {
        const g = new T.Group(); g.userData.vivo = true; nomina(g, 'Un meteorite infuocato'); scene.add(g);
        const sasso = new T.Mesh(geoAsteroide(40 + i, 2, true).geo, matBrace); sasso.scale.setScalar(c[5]); g.add(sasso);
        const alone = new T.Sprite(matAlone); alone.scale.set(c[5] * 6.5, c[5] * 6.5, 1); g.add(alone);
        const scia = new T.Mesh(geoScia, matScia); scia.scale.set(c[5] * 0.8, c[5] * 0.8, c[5] * 0.8); g.add(scia);
        g.traverse(q => { q.castShadow = q.receiveShadow = false; });
        infuocati.push({ g, sasso, alone, scia, r: c[0], y: c[1], f: c[2], v: c[3], inc: c[4], s: c[5] });
      });
      anim.push(t => infuocati.forEach(q => {
        // orbita inclinata e un po' schiacciata; la scia guarda sempre indietro
        const pos = an => v.set(CX + Math.cos(an) * q.r, q.y + Math.sin(an + q.f) * q.r * q.inc * 0.5, CZ + Math.sin(an) * q.r * 0.92);
        const an = q.f + t * q.v; pos(an); q.g.position.copy(v); pos(an + 0.01 * Math.sign(q.v)); d.copy(v).sub(q.g.position).normalize();
        q.g.quaternion.setFromUnitVectors(asse, d);
        q.sasso.rotation.set(t * 1.3, t * 0.9, 0);
        const tr = 1 + Math.sin(t * 9 + q.f) * 0.08 + Math.sin(t * 23 + q.f * 3) * 0.05;   // il fuoco tremola
        q.alone.scale.set(q.s * 6.5 * tr, q.s * 6.5 * tr, 1); q.scia.scale.x = q.s * 0.8 * (1 + Math.sin(t * 6 + q.f) * 0.1);
      }));
    }

    /* ---------- in alto: la galassia a spirale (si vede bene dal telescopio della torre) ----------
       Calcolata pixel per pixel come la volta: bracci di gas con la polvere scura, nucleo caldo e stelline tonde
       che restano nitide a ogni zoom (prima era un disegno 256x256 con i puntini quadrati). */
    (function galassia() {
      const R = B.Cosmo.rumore, LATO = 70;
      const mat = new T.ShaderMaterial({
        uniforms: { rum: { value: R.tex }, pr: { value: 1 }, px: { value: 0.002 } },
        defines: { DERIVATE: '' }, extensions: { derivatives: true },
        vertexShader: 'varying vec2 vU;\nvoid main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D rum; uniform float pr; uniform float px;',
          'varying vec2 vU;',
          R.glsl,
          // quanto sono fitti i bracci in un punto (0..1): due bracci a spirale, piu' densi verso il centro
          'float bracci(vec2 e, float storto){ float r = length(e); return pow(0.5 + 0.5 * cos(2.0 * (atan(e.y, e.x) - 10.4 * pow(r, 0.8) + storto)), 3.0); }',
          'void main(){',
          '  vec2 e = vec2(vU.x, vU.y / 0.62); float r = length(e);',                       // il disco e' visto inclinato
          '  vec2 n = rumore(vec3(e * 3.2, 1.7)) * 0.55 + rumore(vec3(e * 7.1, 5.2)) * 0.28 + rumore(vec3(e * 15.3, 9.4)) * 0.17 + rumore(vec3(e * 33.0, 3.3)) * 0.10 - 0.05;',
          '  float storto = 1.5 * (n.x - 0.5), br = bracci(e, storto);',
          '  float bordo = 1.0 - smoothstep(0.60, 0.98, r), disco = exp(-r * 3.0) * bordo;',
          '  float nucleo = 0.85 * exp(-r * r / 0.006) + 0.30 * exp(-r * 9.0);',
          '  float polv = smoothstep(0.42, 0.80, n.y) * bracci(e, storto + 0.55) * smoothstep(0.05, 0.25, r);',   // la polvere scura sul bordo interno dei bracci
          '  float lb = disco * (0.24 + 1.9 * br * (0.22 + 2.4 * n.y * n.y)) * (1.0 - 0.7 * polv);',
          '  vec3 col = vec3(0.48, 0.44, 1.0) * lb + vec3(1.0, 0.42, 0.68) * disco * br * smoothstep(0.58, 0.85, n.x) * 0.8 + vec3(1.0, 0.90, 0.78) * nucleo * bordo * (1.0 - 0.45 * polv);',
          // le stelline: come nella volta, una per casella, tonde in pixel dello schermo; ce ne sono di piu' dentro i bracci
          '  #ifdef DERIVATE',
          '  vec2 gx = dFdx(e), gy = dFdy(e); float ja = gx.x, jb = gy.x, jc = gx.y, jd = gy.y;',
          '  #else',
          '  float ja = px, jb = 0.0, jc = 0.0, jd = px;',
          '  #endif',
          '  float det = ja * jd - jb * jc, idet = (det < 0.0 ? -1.0 : 1.0) / max(abs(det), 1e-13);',
          '  float pf = max(sqrt(0.5 * (ja * ja + jb * jb + jc * jc + jd * jd)), 1e-7);',
          '  vec3 st = vec3(0.0); float S = 20.0;',
          '  for (int k = 0; k < 4; k++) {',
          '    float cpx = 1.0 / (S * pf * pr);',
          '    vec2 P = e * S + float(k) * vec2(0.37, 0.61), c = floor(P);',
          '    vec4 h = texture2D(rum, (c + float(k) * vec2(53.0, 91.0) + 0.5) / 256.0);',
          '    vec2 j = 0.25 + 0.5 * h.rg, o = P - c - j, es = (c + j - float(k) * vec2(0.37, 0.61)) / S;',
          '    vec2 d = o / S, p = vec2(jd * d.x - jb * d.y, ja * d.y - jc * d.x) * idet;',
          '    float rs = length(es), fitte = exp(-rs * 3.0) * (1.0 - smoothstep(0.60, 0.98, rs)) * (0.3 + 3.0 * bracci(es, storto)) + 0.6 * exp(-rs * 9.0);',
          '    float u = h.a, m = u * u * u, rr = length(p) / pr, s = 0.5 + 0.55 * m;',
          '    float lim = 0.17 * cpx, vivo = smoothstep(6.0, 12.0, cpx) * (1.0 - smoothstep(0.55 * lim, lim, rr)) * step(h.b, fitte);',
          '    float cu = fract(h.g * 9.7 + h.b * 5.3);',
          '    st += mix(vec3(1.0, 0.84, 0.92), vec3(0.74, 0.80, 1.0), cu) * (exp(-rr * rr / (2.0 * s * s)) * (0.22 + 1.1 * m * m) * vivo);',
          '    S *= 2.5;',
          '  }',
          '  col += st * (1.0 - 0.5 * polv);',
          '  vec4 gr = texture2D(rum, gl_FragCoord.xy / 256.0); col += (gr.r + gr.b - 1.0) / 255.0 * step(0.004, lb + nucleo);',
          '  gl_FragColor = vec4(max(col, 0.0), 1.0);',
          '}'
        ].join('\n'),
        blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false
      });
      const ga = new T.Mesh(new T.PlaneGeometry(LATO, LATO), mat);
      ga.position.set(CX + 30, 110, CZ - 70); ga.lookAt(CX - 20, 40, CZ + 10); ga.rotateZ(0.3);   // guarda il borgo (e la Torre), un po' di traverso
      ga.castShadow = ga.receiveShadow = false; ga.userData.vivo = true; nomina(ga, 'La Galassia del Borgo'); scene.add(ga);
      ga.onBeforeRender = R.regola(mat, cam => (cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * Math.tan(cam.fov * PI / 360) / cam.zoom * cam.position.distanceTo(ga.position)) / (LATO / 2));
    })();
    seme = 642965599;   // (il seme che c'era qui dopo la galassia disegnata: quello che viene dopo resta dov'era)

    /* ---------- stelle cadenti: una striscia di luce con la testa che brilla e la coda che svanisce; ogni tanto ne passano due o tre insieme ---------- */
    (function cadenti() {
      const [cv, x] = B.tela(128, 16), lg = x.createLinearGradient(0, 0, 128, 0);
      lg.addColorStop(0, 'rgba(150,190,255,0)'); lg.addColorStop(0.55, 'rgba(190,215,255,.3)'); lg.addColorStop(0.9, 'rgba(240,245,255,.85)'); lg.addColorStop(1, 'rgba(255,255,255,1)');
      x.fillStyle = lg; x.fillRect(0, 0, 128, 16);
      x.globalCompositeOperation = 'destination-in';   // bordi morbidi
      const vg = x.createLinearGradient(0, 0, 0, 16); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = vg; x.fillRect(0, 0, 128, 16); x.globalCompositeOperation = 'source-over';
      const texScia = B.tex(cv);
      const [c2, x2] = B.tela(64, 64), rg = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.2, 'rgba(225,238,255,.8)'); rg.addColorStop(0.5, 'rgba(160,200,255,.22)'); rg.addColorStop(1, 'rgba(140,180,255,0)');
      x2.fillStyle = rg; x2.fillRect(0, 0, 64, 64);
      const texTesta = B.tex(c2);
      // la scia: due triangoli incrociati lunghi 1 (testa in x = 0, punta della coda in x = -1); la lunghezza si da' con la scala
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 0, 0.5, 0, 0, -0.5, 0, -1, 0, 0, 0, 0, 0.5, 0, 0, -0.5], 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0.5, 1, 1, 1, 0, 0, 0.5, 1, 1, 1, 0], 2)); geo.computeBoundingSphere();
      const asse = new T.Vector3(1, 0, 0), stelle = [];
      for (let i = 0; i < 3; i++) {
        const g = new T.Group(); g.userData.vivo = true; g.userData.cadente = true; g.visible = false; scene.add(g);
        const scia = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texScia, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); scia.frustumCulled = false; g.add(scia);
        const testa = new T.Sprite(new T.SpriteMaterial({ map: texTesta, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g.add(testa);
        stelle.push({ g, scia, testa, t0: -99, dur: 1, da: new T.Vector3(), dir: new T.Vector3(), lun: 20, vel: 60, gr: 1 });
      }
      function parte(q, t, vicino) {
        q.t0 = t; q.dur = 1.0 + Math.random() * 0.7; q.vel = 50 + Math.random() * 35; q.lun = 16 + Math.random() * 16; q.gr = 0.75 + Math.random() * 0.7;
        if (vicino) { q.da.copy(vicino.da).add(asse.clone().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(26)); q.dir.copy(vicino.dir); asse.set(1, 0, 0); }   // sciame: stessa direzione, poco lontano
        else {
          const an = Math.random() * PI * 2, r = 105 + Math.random() * 30;
          q.da.set(CX + Math.cos(an) * r, 28 - Math.random() * 80, CZ + Math.sin(an) * r);
          q.dir.set(-Math.sin(an) + (Math.random() - 0.5), -0.25 - Math.random() * 0.3, Math.cos(an) + (Math.random() - 0.5)).normalize();
        }
        q.g.quaternion.setFromUnitVectors(asse, q.dir);
      }
      let prossima = 3, ultimoT = 0, sciame = 0, guida = null;
      anim.push(t => {
        if (t < ultimoT - 1) prossima = t + 2;   // il tempo e' ripartito (la piazza e' appena stata costruita)
        ultimoT = t;
        if (t > prossima) {
          const q = stelle.find(s => t > s.t0 + s.dur);
          if (q) {
            parte(q, t, sciame > 0 ? guida : null);
            if (sciame > 0) sciame--; else { guida = q; sciame = Math.random() < 0.28 ? 1 + Math.floor(Math.random() * 2) : 0; }
            prossima = t + (sciame > 0 ? 0.2 + Math.random() * 0.3 : 3 + Math.random() * 4);
          }
        }
        for (const q of stelle) {
          const k = (t - q.t0) / q.dur, on = k >= 0 && k <= 1; q.g.visible = on; if (!on) continue;
          q.g.position.copy(q.da).addScaledVector(q.dir, (t - q.t0) * q.vel);
          const luce = Math.pow(Math.sin(k * PI), 0.6), coda = Math.min(1, k * 5) * (k > 0.7 ? 0.4 + (1 - k) * 2 : 1);   // la coda si allunga all'inizio e si accorcia mentre si spegne
          q.scia.scale.set(q.lun * coda, 0.7 * q.gr, 0.7 * q.gr); q.scia.material.opacity = luce;
          const s = (2.6 + Math.sin(t * 40) * 0.3) * q.gr; q.testa.scale.set(s, s, 1); q.testa.material.opacity = luce;
        }
      });
    })();
  };

  /* ---------- per la minimappa: le mura attorno alla piazza ---------- */
  B.Mura = {
    MURA,
    mappa(c) {
      const m = MURA, sp = m.sp;
      c.fillStyle = B.CFG && B.CFG.stile === 'moderno' ? '#4a3a6e' : '#9a8a82'; c.fillRect(m.o - sp, m.n - sp, m.e - m.o + sp * 2, m.s - m.n + sp * 2);
    }
  };
})();
