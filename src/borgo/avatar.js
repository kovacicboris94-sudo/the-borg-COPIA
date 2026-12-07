/* =====================================================================
   BORGO LUME 3D - AVATAR CHIBI ANIME (modello 3D costruito da codice)
   Il "look" e' un oggetto di numeri (vedi CONFIG.avatar): pettinatura,
   colori, abito, accessorio. creaAvatar(look) costruisce il modello.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh;
  const PI = Math.PI;
  // stile moderno (dicembre 2026): sneakers con la suola alta, pantaloni lunghi dritti, niente accessori medievali (borsetta, spilla, nastri)
  const MOD = B.CFG.stile === 'moderno';

  /* ----- colori ----- */
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mixa(h, con, k) {
    const a = hexRgb(h), b = hexRgb(con);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  const scegli = (lista, i) => lista[(((i | 0) % lista.length) + lista.length) % lista.length];

  function paletteDa(look) {
    const A = window.CONFIG.avatar, L = Object.assign({}, A.lookIniziale, look || {});
    const cap = scegli(A.capelli, L.capelli), gia = scegli(A.giacche, L.giacca), stiv = scegli(A.stivali, L.stivali);
    return {
      pelle: scegli(A.pelli, L.pelle), pelleT: mixa(scegli(A.pelli, L.pelle), '#c27c66', 0.08), capelli: cap, capelliLuce: mixa(cap, '#fff4e0', 0.2),
      giacca: gia, giaccaLuce: mixa(gia, '#ffffff', 0.18), trim: scegli(A.dettagli, L.dettagli),
      camicia: '#f4e8d2', pantaloni: scegli(A.pantaloni, L.pantaloni), stivali: stiv, stivaliLuce: mixa(stiv, '#ffffff', 0.22),
      occhi: scegli(A.occhi, L.occhi), espr: (L.espressione | 0), prop: (L.prop | 0), viso: ((L.viso | 0) % 2 + 2) % 2, corpo: ((L.corpo | 0) % 2 + 2) % 2, barba: ((L.barba | 0) % 4 + 4) % 4,
      stile: ((L.stile | 0) % A.stili.length + A.stili.length) % A.stili.length,
      abito: ((L.abito | 0) % A.abiti.length + A.abiti.length) % A.abiti.length,
      accessorio: ((L.accessorio | 0) % A.accessori.length + A.accessori.length) % A.accessori.length
    };
  }

  /* numeri "a caso" ma sempre uguali per la stessa pettinatura */
  function seme(n) { let s = n * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  /* ----- faccia dipinta (occhi anime, sorriso, guance) su una sfera ----- */
  const cacheFacce = {};
  function texFaccia(p) {
    const chiave = p.occhi + '|' + p.capelli + '|' + p.pelle + '|' + p.espr + '|' + p.viso + '|' + p.barba + '|' + p.corpo; if (cacheFacce[chiave]) return cacheFacce[chiave];
    const W = 1024, H = 512, [cv, x] = B.tela(W, H), cx = W / 4, cy = 284;
    const E = p.espr, V = p.viso, LIN = '#2a1410', iride = p.occhi;
    const iScura = mixa(iride, '#000000', 0.55), iChiara = mixa(iride, '#ffffff', 0.55), pupilla = mixa(iride, '#000000', 0.78);
    const ciglia = p.corpo === 1 && !V;                                // ciglia lunghe per la ragazza dal viso dolce
    // occhio chiuso felice: arco con un piccolo ricciolo di ciglia
    const arco = (px, sg) => {
      x.strokeStyle = LIN; x.lineCap = 'round'; x.lineWidth = 12;
      x.beginPath(); x.moveTo(px - 40, cy + 12); x.quadraticCurveTo(px, cy - 32, px + 40, cy + 12); x.stroke();
      x.lineWidth = 6; x.beginPath(); x.moveTo(px + sg * 38, cy + 8); x.lineTo(px + sg * 54, cy - 2); x.stroke();
    };
    // sopracciglio: un tratto che si assottiglia, colore dei capelli piu' scuro
    const ciglio = (px, sg, y0, y1, piega, spess) => {
      const c = mixa(p.capelli, '#1a0d0a', 0.35); x.fillStyle = c;
      const ix = px - sg * 30, ox = px + sg * 32;                       // interno (verso il naso) ed esterno
      x.beginPath(); x.moveTo(ix, y0 - spess / 2);
      x.quadraticCurveTo(px, Math.min(y0, y1) - piega - spess / 2, ox, y1);
      x.quadraticCurveTo(px, Math.min(y0, y1) - piega + spess / 2, ix, y0 + spess / 2); x.closePath(); x.fill();
    };
    const occhio = (ox, sg) => {
      const px = cx + ox, w = V ? 42 : 47, h = V ? 50 : 64;
      if (E === 1 || (E === 5 && sg === 1)) { arco(px, sg); if (E === 1) ciglio(px, sg, cy - 76, cy - 72, 14, 9); return; }
      x.save(); x.translate(px, cy);
      // bianco dell'occhio: sopra un po' piatto, sotto tondo
      const bianco = () => { x.beginPath(); x.moveTo(-w, -h * 0.25); x.bezierCurveTo(-w, -h * 1.05, w, -h * 1.12, w, -h * 0.2); x.bezierCurveTo(w, h * 1.25, -w, h * 1.25, -w, -h * 0.25); x.closePath(); };
      bianco(); x.fillStyle = '#fffdf8'; x.fill();
      x.save(); bianco(); x.clip();
      // iride: scura sopra, chiara sotto, con il bordo scuro
      const iy = 6, iw = w - 6, ih = h - 4;
      let g = x.createLinearGradient(0, iy - ih, 0, iy + ih); g.addColorStop(0, iScura); g.addColorStop(0.45, iride); g.addColorStop(1, iChiara);
      x.fillStyle = g; x.beginPath(); x.ellipse(sg * 2, iy, iw, ih, 0, 0, 7); x.fill();
      x.strokeStyle = iScura; x.lineWidth = 5; x.stroke();
      // riflesso a mezzaluna in basso
      g = x.createRadialGradient(sg * 2, iy + ih * 0.55, 2, sg * 2, iy + ih * 0.55, iw * 0.9); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(sg * 2, iy + ih * 0.45, iw * 0.8, ih * 0.5, 0, 0, 7); x.fill();
      // pupilla
      const pw = E === 2 ? 9 : 17, ph = E === 2 ? 14 : 27;
      x.fillStyle = pupilla; x.beginPath(); x.ellipse(sg * 2, iy + 2, pw, ph, 0, 0, 7); x.fill();
      // ombra della palpebra sul bianco e sull'iride
      g = x.createLinearGradient(0, -h, 0, -h * 0.35); g.addColorStop(0, 'rgba(40,16,20,0.55)'); g.addColorStop(1, 'rgba(40,16,20,0)');
      x.fillStyle = g; x.fillRect(-w - 4, -h - 4, 2 * w + 8, h * 0.7);
      x.restore();
      // luci: una grande, una piccola, un puntino
      x.fillStyle = '#ffffff';
      x.beginPath(); x.ellipse(sg * 2 - sg * 14, -14, 12, 15, sg * 0.4, 0, 7); x.fill();
      x.beginPath(); x.ellipse(sg * 2 + sg * 14, 28, 6, 7, 0, 0, 7); x.fill();
      x.globalAlpha = 0.8; x.beginPath(); x.arc(sg * 2 - sg * 2, -30, 3.5, 0, 7); x.fill(); x.globalAlpha = 1;
      // riga di ciglia sopra: piu' spessa verso l'esterno, con una codina
      x.fillStyle = LIN; x.beginPath();
      x.moveTo(-sg * (w + 2), -h * 0.15);
      x.bezierCurveTo(-sg * (w + 2), -h * 1.1, sg * (w + 4), -h * 1.18, sg * (w + 12), -h * 0.32);
      x.lineTo(sg * (w + 20), -h * 0.5 + (ciglia ? -10 : 0));
      x.bezierCurveTo(sg * (w + 6), -h * 1.48, -sg * (w + 6), -h * 1.3, -sg * (w + 2), -h * 0.15);
      x.closePath(); x.fill();
      if (ciglia || !V) {                                               // due ciglia all'angolo esterno
        x.strokeStyle = LIN; x.lineCap = 'round'; x.lineWidth = 5;
        x.beginPath(); x.moveTo(sg * (w - 2), -h * 0.86); x.quadraticCurveTo(sg * (w + 14), -h * 1.08, sg * (w + 22), -h * 1.0); x.stroke();
        if (ciglia) { x.beginPath(); x.moveTo(sg * (w + 8), -h * 0.66); x.quadraticCurveTo(sg * (w + 24), -h * 0.76, sg * (w + 30), -h * 0.66); x.stroke(); }
      }
      // riga di sotto, corta e leggera verso l'esterno
      x.strokeStyle = 'rgba(42,20,16,0.75)'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(sg * w * 0.05, h * 1.02); x.quadraticCurveTo(sg * w * 0.75, h * 0.95, sg * (w + 2), h * 0.35); x.stroke();
      if (E === 4) {                                                    // assonnato: palpebra abbassata
        x.save(); x.beginPath(); x.ellipse(sg * 6, -h * 0.35, w + 24, h * 1.05, 0, 0, 7); x.rect(-w - 40, -2, 2 * w + 80, h * 2); x.clip('evenodd');
        x.globalCompositeOperation = 'destination-out'; x.fillRect(-w - 40, -h * 1.6, 2 * w + 80, h * 1.6); x.restore();
        x.fillStyle = LIN; x.beginPath(); x.moveTo(-w - 2, -4); x.quadraticCurveTo(0, 6, w + 10, -10); x.lineTo(w + 8, -2); x.quadraticCurveTo(0, 16, -w - 2, 4); x.closePath(); x.fill();
      }
      x.restore();
      if (E === 3) ciglio(px, sg, cy - 64, cy - 96, -6, 12);           // arrabbiato: verso il naso in giu'
      else if (E === 2) ciglio(px, sg, cy - 104, cy - 100, 14, 9);
      else if (E === 4) ciglio(px, sg, cy - 76, cy - 72, 6, 9);
      else if (V) ciglio(px, sg, cy - 76, cy - 84, 4, 14);
      else ciglio(px, sg, cy - 86, cy - 84, 14, 9);
    };
    occhio(-86, -1); occhio(86, 1);
    if (p.barba) {
      const bc = mixa(p.capelli, '#000000', 0.25); x.fillStyle = bc;
      if (p.barba === 1 || p.barba === 3) { x.beginPath(); x.moveTo(cx - 62, cy + 52); x.quadraticCurveTo(cx - 30, cy + 36, cx, cy + 46); x.quadraticCurveTo(cx + 30, cy + 36, cx + 62, cy + 52); x.quadraticCurveTo(cx + 30, cy + 62, cx, cy + 56); x.quadraticCurveTo(cx - 30, cy + 62, cx - 62, cy + 52); x.fill(); }
      if (p.barba === 2) { x.beginPath(); x.moveTo(cx - 30, cy + 100); x.quadraticCurveTo(cx, cy + 92, cx + 30, cy + 100); x.quadraticCurveTo(cx + 26, cy + 160, cx, cy + 172); x.quadraticCurveTo(cx - 26, cy + 160, cx - 30, cy + 100); x.fill(); }
      if (p.barba === 3) { x.beginPath(); x.moveTo(cx - 150, cy + 40); x.quadraticCurveTo(cx - 150, cy + 140, cx, cy + 164); x.quadraticCurveTo(cx + 150, cy + 140, cx + 150, cy + 40); x.quadraticCurveTo(cx + 110, cy + 78, cx + 60, cy + 84); x.quadraticCurveTo(cx, cy + 70, cx - 60, cy + 84); x.quadraticCurveTo(cx - 110, cy + 78, cx - 150, cy + 40); x.fill(); }
    }
    // guance: rosa sfumato e tre trattini
    [-1, 1].forEach(sg => {
      const gx = cx + sg * 122, gy = cy + 56, g = x.createRadialGradient(gx, gy, 2, gx, gy, 36);
      g.addColorStop(0, V ? 'rgba(240,110,110,0.28)' : 'rgba(255,110,120,0.45)'); g.addColorStop(1, 'rgba(255,110,120,0)');
      x.fillStyle = g; x.beginPath(); x.ellipse(gx, gy, 40, 22, 0, 0, 7); x.fill();
      if (!V) { x.strokeStyle = 'rgba(220,80,90,0.5)'; x.lineWidth = 3; x.lineCap = 'round'; for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(gx + k * 11 - 4, gy + 5); x.lineTo(gx + k * 11 + 4, gy - 5); x.stroke(); } }
    });
    // ombra dei capelli sulla fronte: il viso non resta piatto anche con tanta luce
    let gf = x.createLinearGradient(0, cy - 190, 0, cy - 96); gf.addColorStop(0, 'rgba(170,80,80,0.32)'); gf.addColorStop(1, 'rgba(170,80,80,0)');
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = gf; x.fillRect(cx - 230, cy - 200, 460, 110);
    // sfumatura calda ai lati del viso
    gf = x.createRadialGradient(cx, cy + 10, 120, cx, cy + 10, 250); gf.addColorStop(0, 'rgba(200,110,90,0)'); gf.addColorStop(1, 'rgba(200,110,90,0.22)');
    x.fillStyle = gf; x.fillRect(cx - 260, cy - 200, 520, 240); x.globalCompositeOperation = 'source-over';
    // naso: un'ombra piccola e una luce
    x.fillStyle = 'rgba(160,80,60,0.45)'; x.beginPath(); x.ellipse(cx + 2, cy + 44, 5, 3.5, 0, 0, 7); x.fill();
    // bocca
    const labbro = '#7a3238', dentro = '#9c3442', lingua = '#ff8e9a';
    x.strokeStyle = labbro; x.lineWidth = 6; x.lineCap = 'round'; x.lineJoin = 'round';
    if (E === 1) { x.fillStyle = dentro; x.beginPath(); x.moveTo(cx - 30, cy + 64); x.quadraticCurveTo(cx, cy + 70, cx + 30, cy + 64); x.quadraticCurveTo(cx + 22, cy + 112, cx, cy + 112); x.quadraticCurveTo(cx - 22, cy + 112, cx - 30, cy + 64); x.fill(); x.stroke(); x.fillStyle = lingua; x.beginPath(); x.ellipse(cx, cy + 100, 15, 8, 0, 0, 7); x.fill(); }
    else if (E === 2) { x.fillStyle = dentro; x.beginPath(); x.ellipse(cx, cy + 84, 13, 18, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = lingua; x.beginPath(); x.ellipse(cx, cy + 94, 8, 5, 0, 0, 7); x.fill(); }
    else if (E === 3) { x.beginPath(); x.moveTo(cx - 24, cy + 86); x.quadraticCurveTo(cx, cy + 66, cx + 24, cy + 86); x.stroke(); }
    else if (E === 4) { x.beginPath(); x.moveTo(cx - 12, cy + 76); x.quadraticCurveTo(cx, cy + 80, cx + 12, cy + 75); x.stroke(); }
    else if (E === 5) { x.fillStyle = dentro; x.beginPath(); x.moveTo(cx - 24, cy + 66); x.quadraticCurveTo(cx + 4, cy + 104, cx + 30, cy + 62); x.quadraticCurveTo(cx + 4, cy + 80, cx - 24, cy + 66); x.fill(); x.stroke(); }
    else if (V) { x.beginPath(); x.moveTo(cx - 20, cy + 74); x.quadraticCurveTo(cx, cy + 84, cx + 20, cy + 72); x.stroke(); }
    else { x.beginPath(); x.moveTo(cx - 22, cy + 68); x.quadraticCurveTo(cx - 11, cy + 82, cx, cy + 72); x.quadraticCurveTo(cx + 11, cy + 82, cx + 22, cy + 68); x.stroke(); }
    const t = B.tex(cv); t.userData = { condivisa: true }; return (cacheFacce[chiave] = t);
  }

  /* ===================================================================== */
  /* ---------- capelli scolpiti ----------
     Niente primitive incollate: le ciocche sono "petali" grossi che seguono una curva (geoCiocca) e la massa
     dei capelli e' un casco unico con l'orlo a ciocche e i solchi tra una ciocca e l'altra (geoCasco).
     Tutte le geometrie hanno position/normal/uv (servono a unisciAvatar) e normali morbide (contorno senza buchi). */
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  // punto sulla testa: a = giro (0 davanti, + verso destra), th = discesa dalla cima, r = raggio
  const sf = (a, th, r) => [Math.sin(a) * Math.sin(th) * r, Math.cos(th) * r * 0.97 + 0.015, Math.cos(a) * Math.sin(th) * r - 0.015];
  // superficie da anelli chiusi di punti; capo/coda = punti che chiudono l'inizio e la fine
  function geoAnelli(anelli, capo, coda) {
    const n = anelli[0].length, m = anelli.length, P = [], U = [], I = [];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = anelli[j][i]; P.push(v.x, v.y, v.z); U.push(i / n, j / m); }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    if (capo) { const k = P.length / 3; P.push(capo.x, capo.y, capo.z); U.push(0.5, 0); for (let i = 0; i < n; i++) I.push(k, i, (i + 1) % n); }
    if (coda) { const k = P.length / 3, b = (m - 1) * n; P.push(coda.x, coda.y, coda.z); U.push(0.5, 1); for (let i = 0; i < n; i++) I.push(k, b + (i + 1) % n, b + i); }
    let vol = 0;                                   // le facce devono guardare fuori
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
    }
    if (vol < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeVertexNormals(); return g;
  }
  function unisciGeo(lista) {
    if (lista.length === 1) return lista[0];
    const P = [], N = [], U = [], I = []; let base = 0;
    lista.forEach(g => {
      const p = g.attributes.position.array, nn = g.attributes.normal.array, u = g.attributes.uv.array, ix = g.index.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(nn[i]); } for (let i = 0; i < u.length; i++) U.push(u[i]);
      for (let i = 0; i < ix.length; i++) I.push(ix[i] + base); base += g.attributes.position.count; g.dispose();
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I); return g;
  }
  /* ciocca: pts = punti della curva, w = larghezza, s = spessore.
     o.su = verso dello spessore (se manca: in fuori dalla testa), o.lat = verso della larghezza (al posto di su),
     o.base = quanto e' larga alla radice (0..1), o.punta = punta piu' aguzza (>1) o piu' tonda (<0.6), o.sotto = quanto sporge sotto */
  function geoCiocca(pts, w, s, o) {
    o = o || {};
    const cur = new T.CatmullRomCurve3(pts.map(q => V3(q[0], q[1], q[2]))), m = o.m || 7, n = o.n || 8, an = [];
    const base = o.base === undefined ? 0.5 : o.base, sotto = o.sotto === undefined ? 0.4 : o.sotto, esp = o.punta || 0.8;
    const tg = V3(), su = V3(), la = V3();
    for (let j = 0; j < m; j++) {
      const t = j / m, c = cur.getPoint(t); cur.getTangent(t, tg);
      if (o.lat) { la.copy(o.lat); su.crossVectors(la, tg).normalize(); la.crossVectors(tg, su).normalize(); }
      else {
        if (o.su) su.copy(o.su); else su.copy(c).normalize();
        la.crossVectors(tg, su); if (la.lengthSq() < 1e-5) la.set(1, 0, 0); la.normalize(); su.crossVectors(la, tg).normalize();
      }
      const x = Math.max(0, (t - 0.4) / 0.6), k = (base + (1 - base) * Math.sin(Math.min(1, t / 0.4) * PI / 2)) * Math.pow(1 - x * x, esp), ks = Math.sqrt(k), an1 = [];
      for (let i = 0; i < n; i++) {
        const th = i / n * 2 * PI, cx = Math.cos(th) * w * 0.5 * k, sy = Math.sin(th), cy = sy * s * 0.5 * ks * (sy < 0 ? sotto : 1);
        an1.push(V3(c.x + la.x * cx + su.x * cy, c.y + la.y * cx + su.y * cy, c.z + la.z * cx + su.z * cy));
      }
      an.push(an1);
    }
    return geoAnelli(an, cur.getPoint(0), cur.getPoint(1));
  }
  /* casco: la massa dei capelli. o.orlo(a) = fin dove scendono a ogni giro; l'orlo e' fatto di nL ciocche
     pettinate di lato (amp = quanto sono lunghe le punte), con un solco tra una e l'altra e il bordo ripiegato in dentro */
  const FORMA_CIOCCA = [0, 0.22, 0.5, 0.8, 1, 0.5], SOLCO_CIOCCA = [1, 0.4, 0.08, 0, 0.08, 0.4];
  function geoCasco(o) {
    const nL = o.nL || 10, per = 6, n = nL * per, m = o.m || 9, r0 = o.r || 0.47, an = [], amp = [], R = o.R || Math.random;
    for (let k = 0; k < nL; k++) amp.push((o.amp || 0) * (0.55 + R() * 0.9));
    const giro = o.verso === -1 ? -1 : 1;
    const orli = [], raggi = [];
    for (let i = 0; i < n; i++) {
      const a = giro * (-PI + (i + 0.5) / n * 2 * PI), k = Math.floor(i / per);
      orli.push([a, o.orlo(a) + amp[k] * (FORMA_CIOCCA[i % per] - 0.35), SOLCO_CIOCCA[i % per]]);
    }
    for (let j = 1; j <= m; j++) {
      const v = j / m, an1 = [];
      for (let i = 0; i < n; i++) {
        const q = orli[i], r = r0 + (o.svasa || 0) * Math.pow(v, 5) - (o.solco || 0) * v * q[2] + (o.gonfia || 0) * Math.sin(v * PI);
        const pt = sf(q[0], q[1] * v, r); an1.push(V3(pt[0], pt[1], pt[2]));
      }
      an.push(an1);
    }
    const bordo = [];                               // bordo ripiegato in dentro: da' spessore all'orlo
    for (let i = 0; i < n; i++) { const q = orli[i], pt = sf(q[0], q[1] - 0.03, r0 + (o.svasa || 0) - 0.04); bordo.push(V3(pt[0], pt[1], pt[2])); }
    an.push(bordo);
    const c = sf(0, 0, r0); return geoAnelli(an, V3(c[0], c[1], c[2]), null);
  }

  /* ---------- accessori sopra i capelli ----------
     Ogni pettinatura ha un volume diverso: i cappelli coprono i capelli che sporgerebbero dalla calotta,
     corona e orecchie salgono sopra le pettinature alte, fascia, cuffie, molletta e fiocco si allargano
     quanto serve per restare fuori dai capelli. */
  function adattaAccessori(acc, capelli, testa, nCap0, nTes0, code) {
    if (acc === 1 || acc === 4 || acc === 11 || acc === 2) return;
    const capelliVeri = capelli.children.slice(0, nCap0), dondolano = new Set(code);
    capelli.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(capelli.matrixWorld).invert(), box = o => new T.Box3().setFromObject(o).applyMatrix4(inv);
    const info = capelliVeri.map(o => ({ o, b: box(o), coda: dondolano.has(o) }));
    // cappelli: via i ciuffi sopra la tesa (restano la "campana" sui lati, i capelli lunghi e le code)
    const tesa = { 3: 0.12, 12: 0.12, 13: 0.4, 8: 0.42, 9: 0.5, 7: 0.5 }[acc];
    if (tesa !== undefined) info.forEach(i => { if (i.coda || i.o.userData.campana) return; const c = (i.b.min.y + i.b.max.y) / 2; const via = acc === 3 || acc === 12 ? c > tesa : acc === 13 || acc === 8 ? i.b.max.y > tesa + 0.12 : i.b.max.y > 0.62; if (via) i.o.visible = false; });
    // i ciuffi a punta non contano per la misura: contano le masse (calotta, campana, ricci, panino...)
    const resto = info.filter(i => i.o.visible && !i.coda && !(i.o.geometry && i.o.geometry.type === 'ConeGeometry') && !i.o.userData.punte);
    // quanto sono larghi i capelli intorno alla fronte e quanto sono alti
    let largo = 0.46, alto = 0.47;
    resto.forEach(i => {
      if (i.o.userData.largo) largo = Math.max(largo, i.o.userData.largo);   // capelli scolpiti: dicono loro quanto sono larghi sulla fronte
      else if (i.b.max.y > 0.12 && i.b.min.y < 0.32 && i.b.max.y - i.b.min.y < 1) largo = Math.max(largo, Math.abs(i.b.min.x), Math.abs(i.b.max.x), Math.abs(i.b.max.z) * 0.95);
      if (Math.abs((i.b.min.x + i.b.max.x) / 2) < 0.3 && Math.abs((i.b.min.z + i.b.max.z) / 2) < 0.3) alto = Math.max(alto, i.b.max.y);
    });
    largo = Math.min(largo, 0.7);
    const nuovi = capelli.children.slice(nCap0).concat(testa.children.slice(nTes0));
    if (acc === 9 || acc === 7) {                                       // corona e orecchie: sopra la pettinatura
      const su = Math.max(0, alto - 0.49); nuovi.forEach(o => { o.position.y += su; });
      if (acc === 9 && largo > 0.5) { const k = Math.min(1.5, largo / 0.48); nuovi.forEach(o => { o.position.x *= k; o.position.z *= k; o.scale.x *= k; o.scale.z *= k; }); }
    } else if (acc === 10 || acc === 5) {                               // fascia e cuffie: si allargano fuori dai capelli
      const k = Math.max(1, (largo + 0.025) / (acc === 10 ? 0.435 : 0.47));
      nuovi.forEach(o => { o.position.x *= k; o.position.z *= k; if (acc === 10 && o.geometry && o.geometry.type === 'TorusGeometry') o.scale.multiplyScalar(k); else if (acc === 5 && o.geometry && o.geometry.type === 'TorusGeometry') o.scale.multiplyScalar(k); });
      if (acc === 10) nuovi.forEach(o => { o.scale.z *= 1; });
    } else if (acc === 0 || acc === 6) {                                // molletta e fiocco: appoggiati sopra i capelli
      nuovi.forEach(o => { const d = o.position.clone(), r = d.length(); if (r < 0.01) return; o.position.copy(d.multiplyScalar(Math.max(r, largo + 0.04) / r)); });
    }
  }
  function creaAvatar(look) {
    const p = paletteDa(look), ab = p.abito;
    const root = new T.Group(), corpo = new T.Group(); root.add(corpo);
    const gm = M('#fff').gradientMap;
    const pelle = M(p.pelleT), giacca = M(p.giacca), giaccaL = M(p.giaccaLuce), trim = M(p.trim), cap = M(p.capelli), capL = M(p.capelliLuce), stiv = M(p.stivali), pant = M(p.pantaloni);
    const stivL = M(p.stivaliLuce);
    const lung = ab === 3;                       // cappotto lungo
    const code = [];                              // parti dei capelli che dondolano

    /* ---------- gambe ---------- */
    function gamba(s) {
      const anca = new T.Group(); anca.position.set(s * 0.15, 0.55, 0);
      anca.add(mesh(new T.CylinderGeometry(0.115, 0.105, 0.22, 14), pant, { y: -0.11, l: 0.02 }));
      anca.add(mesh(new T.CylinderGeometry(0.124, 0.13, 0.05, 16), M(mixa(p.pantaloni, '#000000', 0.22)), { y: -0.215, l: 0.018 }));
      const gin = new T.Group(); gin.position.y = -0.24; anca.add(gin);
      if (MOD) {
        // pantalone lungo e dritto fino alla scarpa, e sneaker tonda con la suola alta chiara
        gin.add(mesh(new T.CylinderGeometry(0.106, 0.112, 0.15, 14), pant, { y: -0.045 }));
        gin.add(mesh(new T.CylinderGeometry(0.114, 0.114, 0.025, 14), M(mixa(p.pantaloni, '#000000', 0.18)), { y: -0.115 }));
        const piede = new T.Group(); gin.add(piede);
        const tom = mesh(new T.SphereGeometry(0.115, 16, 10), stiv, {}); tom.scale.set(0.98, 0.72, 1.45); tom.position.set(0, -0.175, 0.045); piede.add(tom);
        const lin = mesh(new T.SphereGeometry(0.105, 14, 8, 0, PI * 2, 0, PI * 0.5), stivL, {}); lin.scale.set(0.9, 0.55, 0.9); lin.position.set(0, -0.12, 0.0); piede.add(lin);
        const suolaS = mesh(new T.CylinderGeometry(0.122, 0.122, 0.06, 18), M('#f4f2ee'), { y: -0.235, z: 0.045 }); suolaS.scale.z = 1.5; piede.add(suolaS);
        const riga = mesh(new T.CylinderGeometry(0.124, 0.124, 0.014, 18), M(mixa(p.stivali, '#000000', 0.35)), { y: -0.215, z: 0.045 }); riga.scale.z = 1.52; piede.add(riga);
        piede.add(mesh(new T.BoxGeometry(0.07, 0.012, 0.06), M('#ffffff'), { y: -0.118, z: 0.11 }));
        anca.userData.gin = gin; corpo.add(anca); return anca;
      }
      gin.add(mesh(new T.CylinderGeometry(0.066, 0.062, 0.12, 10), pelle, { y: -0.03 }));
      const piede = new T.Group(); gin.add(piede);
      // stivaletto tondo: gambale, punta a cupola, suola scura e risvolto chiaro
      piede.add(mesh(new T.LatheGeometry([[0.104, -0.22], [0.106, -0.16], [0.1, -0.09], [0.104, -0.05]].map(v => new T.Vector2(v[0], v[1])), 14), stiv, { l: 0.02 }));
      const punta = mesh(new T.SphereGeometry(0.11, 14, 7, 0, PI * 2, 0, PI * 0.56), stiv, { y: -0.225, z: 0.07 }); punta.scale.set(1, 0.85, 1.45); B.linea(punta, 0.02); piede.add(punta);
      const suola = mesh(new T.CylinderGeometry(0.114, 0.11, 0.04, 14), M(mixa(p.stivali, '#1c1418', 0.6)), { y: -0.245, z: 0.06, l: 0.014 }); suola.scale.z = 1.5; piede.add(suola);
      const risvolto = mesh(new T.TorusGeometry(0.106, 0.022, 6, 14), stivL, { y: -0.05, l: 0.012 }); risvolto.rotation.x = PI / 2; piede.add(risvolto);
      piede.add(mesh(new T.SphereGeometry(0.022, 8, 6), trim, { y: -0.13, z: 0.105 }));
      anca.userData.gin = gin; corpo.add(anca); return anca;
    }
    const gL = gamba(1), gR = gamba(-1);

    /* ---------- busto ---------- */
    const busto = new T.Group(); busto.position.y = 0.55; corpo.add(busto);
    // corporatura: 0 ragazzo (spalle piu' larghe), 1 ragazza (spalle e vita piu' sottili)
    if (p.corpo === 1) busto.scale.set(0.88, 1, 0.92); else busto.scale.set(1.1, 1.03, 1.04);
    // busto morbido da pupazzo: un po' piu' largo in basso, spalle tonde che salgono verso il collo
    const PROF = [[0.256, 0.03], [0.259, 0.09], [0.25, 0.17], [0.241, 0.26], [0.238, 0.35], [0.232, 0.42], [0.214, 0.47], [0.183, 0.505], [0.135, 0.53], [0.07, 0.545], [0.001, 0.55]];
    const rT = y => { for (let i = 1; i < PROF.length; i++) if (y <= PROF[i][1]) { const a = PROF[i - 1], b = PROF[i], k = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * Math.max(0, k); } return 0.001; };
    const t = mesh(new T.LatheGeometry(PROF.map(v => new T.Vector2(v[0], v[1])), 22), ab === 4 ? M(p.trim) : giacca, { l: 0.022 }); t.scale.z = 0.82; busto.add(t);
    // fianchi tondi sotto il busto: niente buco tra le gambe
    const fianchi = mesh(new T.SphereGeometry(0.256, 20, 5, 0, PI * 2, PI * 0.5, PI * 0.5), pant, { y: 0.035, l: 0.018 }); fianchi.scale.set(1, 0.42, 0.82); busto.add(fianchi);
    // pezzo di stoffa che segue la curva del busto (al posto delle tavolette piatte)
    function fascia(larg, yA, yB, mat, xc, su) {
      const ra = rT(yA) + (su || 0.008), rb = rT(yB) + (su || 0.008), rm = (ra + rb) / 2, tl = larg / rm, tc = Math.asin(Math.max(-1, Math.min(1, (xc || 0) / rm)));
      const ge = new T.CylinderGeometry(rb, ra, yB - yA, 8, 12, true, tc - tl / 2, tl), pp = ge.attributes.position, ym = (yA + yB) / 2;
      for (let i = 0; i < pp.count; i++) { const px = pp.getX(i), pz = pp.getZ(i), r = Math.hypot(px, pz) || 1, k = (rT(pp.getY(i) + ym) + (su || 0.008)) / r; pp.setXYZ(i, px * k, pp.getY(i), pz * k); }
      ge.computeVertexNormals();
      const m = mesh(ge, mat, {}); m.position.y = ym; m.scale.z = 0.82; busto.add(m); return m;
    }
    const sulPetto = (xx, y, d) => Math.sqrt(Math.max(0, rT(y) * rT(y) - xx * xx)) * 0.82 + (d || 0.012);
    if (lung) {
      const g2 = mesh(new T.CylinderGeometry(0.27, 0.38, 0.4, 20), giacca, { y: -0.1, l: 0.02 }); g2.scale.z = 0.88; g2.userData.gonna = 1; busto.add(g2);
      const o2 = mesh(new T.CylinderGeometry(0.382, 0.388, 0.03, 20), trim, { y: -0.285 }); o2.scale.z = 0.88; o2.userData.gonna = 1; busto.add(o2);
    } else if (ab < 4) {
      const gonna = mesh(new T.CylinderGeometry(0.265, ab === 2 ? 0.27 : 0.31, ab === 2 ? 0.08 : 0.12, 18), giacca, { y: ab === 2 ? 0.04 : 0.07, l: 0.02 }); gonna.scale.z = 0.86; gonna.userData.gonna = 1; busto.add(gonna);
      if (ab === 0) { const orlo = mesh(new T.CylinderGeometry(0.288, 0.3, 0.025, 18), trim, { y: 0.012 }); orlo.scale.z = 0.86; orlo.userData.gonna = 1; busto.add(orlo); }
    }
    if (ab === 0 || ab === 3) {                                  // camicia e bordi ambra, curvi sul petto
      fascia(0.2, 0.06, 0.47, M(p.camicia), 0, 0.006);
      fascia(0.024, 0.06, 0.475, trim, -0.108, 0.011); fascia(0.024, 0.06, 0.475, trim, 0.108, 0.011);
      for (let i = 0; i < 3; i++) busto.add(mesh(new T.SphereGeometry(0.016, 8, 6), M(mixa(p.camicia, '#000000', 0.25)), { y: 0.2 + i * 0.09, z: sulPetto(0, 0.2 + i * 0.09, 0.01) }));
    }
    if (ab === 3) for (let i = 0; i < 3; i++) { const yy = 0.14 + i * 0.11; busto.add(mesh(new T.SphereGeometry(0.026, 10, 8), trim, { x: -0.14, y: yy, z: sulPetto(0.14, yy, 0.012), l: 0.008 })); busto.add(mesh(new T.SphereGeometry(0.026, 10, 8), trim, { x: 0.14, y: yy, z: sulPetto(0.14, yy, 0.012), l: 0.008 })); }
    // colletto / cappuccio
    if (ab === 2 || ab >= 4) {
      const gir = mesh(new T.TorusGeometry(0.12, 0.028, 8, 18), trim, { y: 0.5, z: 0.02 }); gir.rotation.x = PI / 2; gir.scale.y = 0.9; busto.add(gir);
    } else {
      const coll = mesh(new T.CylinderGeometry(ab === 3 ? 0.23 : 0.2, 0.27, ab === 3 ? 0.14 : 0.1, 16), M(p.giaccaLuce), { y: 0.5, l: 0.02 }); coll.scale.z = 0.85; busto.add(coll);
      const cappS = ab === 1 ? 1.3 : 1;
      const capp = mesh(new T.SphereGeometry(0.19, 14, 10, 0, PI * 2, 0, PI * 0.6), M(p.giaccaLuce), { y: ab === 1 ? 0.46 : 0.42, z: -0.16, l: 0.02 }); capp.rotation.x = 0.7; capp.scale.set(1.15 * cappS, 0.9 * cappS, cappS); busto.add(capp);
    }
    if (ab === 4) {                                              // tuta con bretelle
      const sal = mesh(new T.CylinderGeometry(0.262, 0.262, 0.3, 18), giacca, { y: 0.17, l: 0.02 }); sal.scale.z = 0.86; busto.add(sal);
      busto.add(mesh(new T.BoxGeometry(0.2, 0.2, 0.04), giacca, { y: 0.4, z: 0.205, l: 0.014 }));
      [-1, 1].forEach(sg => { busto.add(mesh(new T.BoxGeometry(0.05, 0.3, 0.03), giacca, { x: sg * 0.1, y: 0.43, z: 0.2, l: 0.012 })); busto.add(mesh(new T.SphereGeometry(0.03, 8, 6), trim, { x: sg * 0.1, y: 0.33, z: 0.228 })); });
      busto.add(mesh(new T.BoxGeometry(0.1, 0.07, 0.03), M(mixa(p.giacca, '#000000', 0.2)), { y: 0.38, z: 0.228 }));
    }
    if (ab === 5) {                                              // vestito svasato
      const ve = mesh(new T.CylinderGeometry(0.262, 0.46, 0.42, 24), giacca, { y: -0.04, l: 0.02 }); ve.scale.z = 0.9; ve.userData.gonna = 1; busto.add(ve);
      const orl = mesh(new T.CylinderGeometry(0.462, 0.468, 0.04, 24), trim, { y: -0.245 }); orl.scale.z = 0.9; orl.userData.gonna = 1; busto.add(orl);
      const cn = mesh(new T.CylinderGeometry(0.262, 0.262, 0.05, 18), trim, { y: 0.15, l: 0.012 }); cn.scale.z = 0.84; busto.add(cn);
      const fi = new T.Group(); fi.position.set(0, 0.15, -0.24); busto.add(fi);
      [-1, 1].forEach(sg => { const a = mesh(new T.ConeGeometry(0.1, 0.2, 10), trim, { l: 0.012, x: sg * 0.1 }); a.rotation.z = -sg * PI / 2; fi.add(a); }); fi.add(mesh(new T.SphereGeometry(0.045, 10, 8), trim, { l: 0.01 }));
    }
    if (ab === 6) {                                              // giubbotto sportivo
      const or6 = mesh(new T.CylinderGeometry(0.262, 0.262, 0.07, 18), trim, { y: 0.05, l: 0.014 }); or6.scale.z = 0.84; busto.add(or6);
      const fa = mesh(new T.CylinderGeometry(0.247, 0.25, 0.06, 18), M(p.camicia), { y: 0.38, l: 0.01 }); fa.scale.z = 0.83; busto.add(fa);
      fascia(0.016, 0.08, 0.44, M('#d8d8e0'), 0, 0.01);
      busto.add(mesh(new T.BoxGeometry(0.04, 0.04, 0.03), trim, { y: 0.42, z: 0.22 }));
    }
    if (ab === 7) {                                              // uniforme: blazer, cravatta, gonna a pieghe
      const go = mesh(new T.CylinderGeometry(0.262, 0.4, 0.2, 20), pant, { y: -0.04, l: 0.02 }); go.scale.z = 0.9; go.userData.gonna = 1; busto.add(go);
      fascia(0.15, 0.27, 0.48, M(p.camicia), 0, 0.006);                       // scollo a V della camicia
      [-1, 1].forEach(sg => fascia(0.032, 0.1, 0.48, giaccaL, sg * 0.09, 0.01));   // revers
      fascia(0.04, 0.2, 0.44, trim, 0, 0.013);                                    // cravatta
      busto.add(mesh(new T.SphereGeometry(0.032, 10, 8), trim, { y: 0.45, z: sulPetto(0, 0.45, 0.014), l: 0.008 }));
      [0.16, 0.24].forEach(yy => busto.add(mesh(new T.SphereGeometry(0.018, 8, 6), M('#e8d9a8'), { x: 0.13, y: yy, z: sulPetto(0.13, yy, 0.01) })));
    }
    if (ab === 8) {                                              // maglietta a righe e pantaloni lunghi
      [0.1, 0.22].forEach(yy => { const b = mesh(new T.CylinderGeometry(0.247, 0.25, 0.05, 18), trim, { y: yy + 0.15, l: 0.01 }); b.scale.z = 0.83; busto.add(b); });
      const pl = mesh(new T.CylinderGeometry(0.262, 0.27, 0.1, 18), pant, { y: 0.04, l: 0.016 }); pl.scale.z = 0.85; busto.add(pl);
    }
    if (ab === 9) {                                              // giacca di pelle
      const or9 = mesh(new T.CylinderGeometry(0.262, 0.262, 0.06, 18), M('#2b2730'), { y: 0.05, l: 0.014 }); or9.scale.z = 0.84; busto.add(or9);
      const zp = mesh(new T.BoxGeometry(0.02, 0.44, 0.03), M('#c9ccd6'), { x: -0.02, y: 0.27, z: 0.212 }); zp.rotation.z = 0.12; busto.add(zp);
      [-1, 1].forEach(sg => { const r = mesh(new T.BoxGeometry(0.1, 0.24, 0.04), M(mixa(p.giacca, '#000000', 0.25)), { x: sg * 0.11, y: 0.38, z: 0.21, l: 0.012 }); r.rotation.z = -sg * 0.45; busto.add(r); busto.add(mesh(new T.SphereGeometry(0.028, 8, 6), M('#c9ccd6'), { x: sg * 0.27, y: 0.5, z: 0.0 })); });
    }
    if (ab === 10) {                                             // camicia a quadri
      const gm2 = M(mixa(p.giacca, '#ffffff', 0.35));
      [-0.24, -0.12, 0, 0.12, 0.24].forEach(xx => fascia(0.03, 0.06, 0.46, gm2, xx, 0.005));
      [0.14, 0.27, 0.4].forEach(yy => { const r = mesh(new T.CylinderGeometry(rT(yy + 0.015) + 0.007, rT(yy - 0.015) + 0.007, 0.03, 28, 1, true), gm2, { y: yy }); r.scale.z = 0.82; busto.add(r); });
      for (let i = 0; i < 4; i++) busto.add(mesh(new T.SphereGeometry(0.018, 6, 6), M('#f4e8d2'), { y: 0.14 + i * 0.1, z: sulPetto(0, 0.14 + i * 0.1, 0.012) }));
      [-1, 1].forEach(sg => { const r = mesh(new T.BoxGeometry(0.1, 0.07, 0.03), M(p.camicia), { x: sg * 0.07, y: 0.5, z: 0.2, l: 0.01 }); r.rotation.z = sg * 0.5; busto.add(r); });
      const pl = mesh(new T.CylinderGeometry(0.262, 0.27, 0.1, 18), pant, { y: 0.04, l: 0.016 }); pl.scale.z = 0.85; busto.add(pl);
    }
    if (ab === 11) {                                             // cavaliere: corazza, spalline, cintura
      const met = M('#8d96ad');
      const co = mesh(new T.SphereGeometry(0.28, 18, 14), met, { y: 0.3, z: 0.03, l: 0.02 }); co.scale.set(0.95, 0.85, 0.85); busto.add(co);
      busto.add(mesh(new T.BoxGeometry(0.1, 0.1, 0.02), trim, { y: 0.32, z: 0.235 }));
      [-1, 1].forEach(sg => busto.add(mesh(new T.SphereGeometry(0.115, 12, 10), M('#7a839b'), { x: sg * 0.31, y: 0.5, l: 0.018 })));
      const cn = mesh(new T.CylinderGeometry(0.265, 0.265, 0.06, 18), M('#6b4326'), { y: 0.12, l: 0.012 }); cn.scale.z = 0.85; busto.add(cn);
      const pl = mesh(new T.CylinderGeometry(0.262, 0.27, 0.1, 18), pant, { y: 0.04, l: 0.016 }); pl.scale.z = 0.85; busto.add(pl);
    }
    if (ab === 1) {                                              // felpa: tasca e lacci
      busto.add(mesh(new T.BoxGeometry(0.3, 0.14, 0.05), giaccaL, { y: 0.1, z: 0.215, l: 0.012 }));
      [-1, 1].forEach(s => busto.add(mesh(new T.CylinderGeometry(0.014, 0.014, 0.2, 6), trim, { x: s * 0.06, y: 0.4, z: 0.225 })));
    }
    if (ab === 2) {                                              // maglia: emblema luna sul petto
      const em = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), new T.MeshToonMaterial({ map: B.texLuna(), transparent: true, gradientMap: gm, emissive: new T.Color(p.trim), emissiveIntensity: 0.25 }));
      em.position.set(0, 0.28, 0.2); busto.add(em);
    }
    if ((ab === 0 || ab === 3) && !MOD) {                        // cintura, fibbia, borsetta
      const cint = mesh(new T.CylinderGeometry(0.262, 0.262, 0.055, 18), M('#6b4326'), { y: 0.11, l: 0.015 }); cint.scale.z = 0.84; busto.add(cint);
      busto.add(mesh(new T.BoxGeometry(0.07, 0.06, 0.03), trim, { y: 0.11, z: 0.225 }));
    }
    if (ab === 0 && !MOD) {
      const tasca = new T.Group(); tasca.position.set(0.29, 0.02, 0.02); busto.add(tasca);
      tasca.add(mesh(new T.BoxGeometry(0.09, 0.15, 0.13), M('#7a4e2d'), { lb: 0.012 }));
      tasca.add(mesh(new T.BoxGeometry(0.095, 0.05, 0.135), M('#5a3820'), { y: 0.06 }));
      const spilla = new T.Mesh(new T.TorusGeometry(0.04, 0.012, 8, 16, 4.6), M(p.trim, { emissive: new T.Color(p.trim), emissiveIntensity: 0.35 }));
      spilla.position.set(0.1, 0.38, 0.222); spilla.rotation.z = 0.8; busto.add(spilla);
    }
    if (ab !== 2 && !MOD) {                                      // emblema sulla schiena
      const emb = new T.Mesh(new T.PlaneGeometry(0.28, 0.28), new T.MeshToonMaterial({ map: B.texLuna(), transparent: true, gradientMap: gm, emissive: new T.Color(p.trim), emissiveIntensity: 0.25 }));
      emb.position.set(0, 0.3, -0.225); emb.rotation.y = PI; busto.add(emb);
    }

    /* ---------- braccia ---------- */
    const guanti = (ab === 0 || ab === 3) && !MOD;
    function braccio(s) {
      const sp = new T.Group(); sp.position.set(s * 0.3, 0.47, 0); busto.add(sp);
      const manica = ab === 4 ? M(p.trim) : giacca;
      sp.add(mesh(new T.SphereGeometry(0.092, 12, 8), manica, { y: -0.005, l: 0.02 }));                 // spalla tonda
      sp.add(mesh(new T.CylinderGeometry(0.084, 0.09, 0.16, 12), manica, { y: -0.085, l: 0.02 }));
      if (ab === 6 || ab === 7) sp.add(mesh(new T.CylinderGeometry(0.092, 0.092, 0.04, 12), ab === 6 ? trim : M(p.camicia), { y: -0.16 }));
      if (guanti) sp.add(mesh(new T.CylinderGeometry(0.095, 0.095, 0.03, 12), trim, { y: -0.17 }));
      const go = new T.Group(); go.position.y = -0.17; sp.add(go);
      if (ab === 1) go.add(mesh(new T.CylinderGeometry(0.074, 0.072, 0.13, 10), giacca, { y: -0.055, l: 0.016 }));
      else go.add(mesh(new T.CylinderGeometry(0.066, 0.06, 0.12, 10), pelle, { y: -0.05 }));
      if (guanti) go.add(mesh(new T.CylinderGeometry(0.076, 0.07, 0.09, 12), M('#6b4326'), { y: -0.06, l: 0.015 }));
      // manina a muffola con il pollice
      const mm = guanti ? M('#2b2030') : pelle, mano = mesh(new T.SphereGeometry(0.068, 12, 9), mm, { y: -0.145, l: 0.018 }); mano.scale.set(0.88, 1.08, 0.95); go.add(mano);
      go.add(mesh(new T.SphereGeometry(0.03, 8, 6), mm, { x: -s * 0.045, y: -0.125, z: 0.035, l: 0.012 }));
      sp.userData.go = go; return sp;
    }
    const bL = braccio(1), bR = braccio(-1);
    function nastro(s) {
      const g = new T.Group(); g.position.set(s * 0.33, 0.43, -0.02); busto.add(g);
      const m = new T.Mesh(new T.PlaneGeometry(0.075, 0.34, 1, 4), new T.MeshToonMaterial({ color: new T.Color(p.trim), side: T.DoubleSide, gradientMap: gm }));
      m.position.y = -0.17; m.castShadow = true; g.add(m); return g;
    }
    const nL = ab === 0 && !MOD ? nastro(1) : null, nR = ab === 0 && !MOD ? nastro(-1) : null;

    /* ---------- testa ---------- */
    const testa = new T.Group(); testa.position.y = 0.55 + 0.52 + 0.4; corpo.add(testa);
    const kT = ([1, 0.84, 1.2][p.prop] || 1) * (MOD ? 1.08 : 1); testa.scale.setScalar(kT);   // stile moderno: testa un filo piu' grande, da pupazzetto
    const cranio = mesh(new T.SphereGeometry(0.43, 32, 24), pelle, { l: 0.024 }); cranio.scale.set(1.0, 0.93, 0.96); testa.add(cranio);
    const faccia = new T.Mesh(new T.SphereGeometry(0.434, 48, 32), new T.MeshToonMaterial({ map: texFaccia(p), transparent: true, gradientMap: gm }));
    faccia.scale.set(1.0, 0.93, 0.96); testa.add(faccia);
    [-1, 1].forEach(s => { const o = mesh(new T.SphereGeometry(0.075, 10, 8), pelle, { x: s * 0.42, y: -0.04, z: 0.0 }); o.scale.set(0.6, 1, 0.8); testa.add(o); });

    /* ---------- capelli ---------- */
    const capelli = new T.Group(); capelli.name = 'capelli'; testa.add(capelli);
    const R = seme(p.stile + 3);
    const rn = (a, b) => a + R() * (b - a);
    const matDoppia = (col) => new T.MeshToonMaterial({ color: new T.Color(col), gradientMap: gm, side: T.DoubleSide });
    let capD = null;
    const agg = (geo, mat, l, dove) => { const c = mesh(geo, mat || cap, { l: l || 0.016 }); (dove || capelli).add(c); return c; };
    const calotta = (th) => { const c = mesh(new T.SphereGeometry(0.46, 32, 20, 0, PI * 2, 0, PI * (th || 0.44)), cap, { l: 0.022 }); c.position.set(0, 0.015, -0.015); capelli.add(c); return c; };
    function campana(phiLibero, theta, raggio) {
      const c = mesh(new T.SphereGeometry(raggio || 0.47, 32, 20, PI / 2 + phiLibero, 2 * PI - 2 * phiLibero, 0, PI * theta), capD || (capD = matDoppia(p.capelli)), { l: 0.022 });
      c.position.set(0, 0.0, -0.02); c.userData.campana = 1; capelli.add(c); return c;
    }
    // la massa dei capelli: lib = quanto resta libero il viso, thF = orlo sulla fronte, thB = orlo su lati e nuca
    function casco(lib, thB, o) {
      o = Object.assign({ R, r: 0.472, amp: 0.16, solco: 0.012, thF: 1.02 }, o || {});
      o.orlo = a => { const x = Math.min(1, Math.max(0, (Math.abs(a) - lib) / 0.3)); return o.thF + (thB - o.thF) * x * x * (3 - 2 * x); };
      const c = agg(geoCasco(o), capD || (capD = matDoppia(p.capelli)), 0.022); c.userData.campana = 1; c.userData.largo = o.r + 0.004; return c;
    }
    // frangia: ciocche che partono dalla riga in cima e scendono sulla fronte, una sopra l'altra
    function frangia(lungMin, lungMax, nCiuffi, liscia, riga) {
      if (liscia === undefined) liscia = p.stile >= 8;
      if (riga === undefined) riga = 0.2;
      const passo = 1.7 / (nCiuffi - 1), scure = [], chiare = [];
      for (let i = 0; i < nCiuffi; i++) {
        const a = -0.85 + i * passo, l = rn(lungMin, lungMax), lato = a < riga ? -1 : 1, rr = 0.474 + (i % 2) * 0.012;
        const thF = 1.02 + l * 1.45 + Math.abs(a) * 0.1, a0 = riga + (a - riga) * 0.3, piega = liscia ? 0.03 : 0.13;
        const g = geoCiocca([sf(a0, 0.3, 0.45), sf(a0 + (a - a0) * 0.65, 0.7, rr + 0.01), sf(a + lato * 0.01, thF - 0.25, rr + 0.008), sf(a + lato * piega, thF, rr - 0.006)],
          passo * 0.46 * (liscia ? 1.55 : 1.4), 0.065, { punta: liscia ? 0.5 : 1.25, base: 0.45, m: 9 });
        (i % 3 === 1 ? chiare : scure).push(g);
      }
      const f = agg(unisciGeo(scure), cap); f.userData.largo = 0.485; if (chiare.length) agg(unisciGeo(chiare), capL).userData.largo = 0.485; return f;
    }
    // ciocca davanti all'orecchio
    function basetta(s, lungh, mat) {
      return agg(geoCiocca([sf(s * 1.25, 0.75, 0.45), sf(s * 1.3, 1.25, 0.485), sf(s * 1.27, 1.25 + lungh * 0.6, 0.48), sf(s * 1.16, 1.25 + lungh, 0.455)], 0.17, 0.07, { punta: 1.2, m: 8 }), mat || cap);
    }
    // uno strato di ciocche appoggiate sulla testa, con le punte che si aprono in fuori
    function strato(aDa, aA, nC, th, lungh, apri, mat, w) {
      const geo = [];
      for (let i = 0; i < nC; i++) {
        const a = aDa + (aA - aDa) * (nC === 1 ? 0.5 : i / (nC - 1)) + rn(-0.06, 0.06), l = lungh * rn(0.8, 1.2), g = rn(-0.12, 0.12);
        geo.push(geoCiocca([sf(a, th - 0.45, 0.445), sf(a, th - 0.1, 0.485), sf(a + g, th + l * 0.6, 0.495 + apri * 0.4), sf(a + g * 2.2, th + l, 0.5 + apri)], w || 0.24, 0.09, { punta: 1.4, base: 0.45, m: 8 }));
      }
      const m = agg(unisciGeo(geo), mat || cap); m.userData.punte = 1; return m;
    }
    // punta dritta in fuori dalla testa, che si piega verso il basso (o verso l'alto con piega negativa)
    function geoPunta(a, th, lungh, w, piega, s, alza) {
      const p0 = V3(...sf(a, th, 0.37)), d = V3(...sf(a, th, 1)).sub(V3(0, 0.015, -0.015)).normalize(); d.y += alza || 0; d.normalize();
      const b = V3(...sf(a, th + 0.03, 1)).sub(V3(...sf(a, th, 1))).normalize();
      const d2 = d.clone().addScaledVector(b, piega).normalize(), d3 = d.clone().addScaledVector(b, piega * 2.2).normalize();
      const p1 = p0.clone().addScaledVector(d, 0.07 + lungh * 0.4), p2 = p1.clone().addScaledVector(d2, lungh * 0.35), p3 = p2.clone().addScaledVector(d3, lungh * 0.25);
      return geoCiocca([p0, p1, p2, p3].map(v => [v.x, v.y, v.z]), w, s || w * 0.6, { su: b, sotto: 0.85, base: 1.35, punta: 1.5, m: 8 });
    }
    // coda di capelli: una ciocca grossa e due piu' sottili ai lati, in un gruppo che dondola
    function geoCoda(pts, w, s, lat, fuori) {
      const geo = [geoCiocca(pts, w, s, { lat, sotto: 1, base: 0.55, punta: 0.9, m: 11 })], n = pts.length;
      [-1, 1].forEach(sg => {
        const q = pts.map((v, i) => { const k = sg * w * 0.3 * Math.min(1, i / (n - 2)), f = i === n - 1 ? 0.12 : 0; return [v[0] + lat.x * k + (pts[i - 1] ? (pts[i - 1][0] - v[0]) * f : 0) + fuori.x * 0.02, v[1] + lat.y * k + (pts[i - 1] ? (pts[i - 1][1] - v[1]) * f : 0) + fuori.y * 0.02, v[2] + lat.z * k + (pts[i - 1] ? (pts[i - 1][2] - v[2]) * f : 0) + fuori.z * 0.02]; });
        geo.push(geoCiocca(q, w * 0.6, s * 0.8, { lat, sotto: 1, base: 0.5, punta: 1, m: 7, n: 6 }));
      });
      return unisciGeo(geo);
    }
    // capelli lunghi sulla schiena: ciocche larghe una accanto all'altra, in un gruppo che dondola dalla nuca
    function schiena(lungh, onde) {
      const g = new T.Group(); g.position.set(0, 0.02, -0.26); capelli.add(g);
      const geo = [], nC = 5;
      for (let i = 0; i < nC; i++) {
        const b = -1.2 + i * 0.6, sx = Math.sin(b), cz = -Math.cos(b), l = lungh * (1 - Math.abs(b) * 0.1) * rn(0.94, 1.04), on = onde ? (i % 2 ? 1 : -1) * 0.05 : 0;
        const X = k => sx * 0.42 * k, Z = k => 0.14 + cz * 0.25 * k;
        geo.push(geoCiocca([[X(0.8), 0.1, Z(0.6)], [X(1) + on, -l * 0.3, Z(1)], [X(0.98) - on, -l * 0.62, Z(1.02)], [X(0.9) + on * 0.6, -l * 0.86, Z(0.95)], [X(0.8), -l, Z(0.8)]],
          0.34, 0.15, { su: V3(sx, 0, cz), sotto: 0.7, base: 0.85, punta: 0.75, m: 8 }));
      }
      agg(unisciGeo(geo), cap, 0.02, g); code.push(g); return g;
    }
    function legaccio(x, y, z, col) { const s = mesh(new T.SphereGeometry(0.055, 10, 8), M(col || p.trim), { x, y, z, l: 0.012 }); capelli.add(s); return s; }
    const X1 = V3(1, 0, 0), Z1 = V3(0, 0, 1);
    const ciuffetto = (pts, mat, w) => agg(geoCiocca(pts, w || 0.075, 0.055, { sotto: 1, punta: 1.2, m: 6, n: 6 }), mat, 0.013);

    const st = p.stile;
    if (st === 0) {                                                    // Ribelle (originale)
      casco(0.95, 1.85, { amp: 0.3, solco: 0.02, svasa: 0.025 });
      frangia(0.16, 0.26, 5, false, 0.25);
      basetta(-1, 0.4); basetta(1, 0.4);
      strato(1.75, 2 * PI - 1.75, 7, 1.3, 0.55, 0.09, cap, 0.22);
      strato(1.8, 2 * PI - 1.8, 5, 0.85, 0.5, 0.08, capL, 0.2);
      strato(2.5, 2 * PI - 2.5, 3, 0.45, 0.42, 0.06, cap, 0.2);
      ciuffetto([[0.02, 0.44, 0.05], [0.04, 0.55, 0.07], [0.11, 0.6, 0.08], [0.17, 0.57, 0.09]], cap, 0.07);
      ciuffetto([[-0.03, 0.44, 0.02], [-0.03, 0.51, 0.03], [0.02, 0.545, 0.04], [0.06, 0.53, 0.05]], capL, 0.055);
    } else if (st === 1) {                                             // Corto
      casco(1.0, 1.72, { amp: 0.2 }); frangia(0.14, 0.2, 6);
      basetta(-1, 0.28); basetta(1, 0.28);
      ciuffetto([[0.02, 0.42, 0.06], [0.05, 0.53, 0.08], [0.12, 0.57, 0.09], [0.17, 0.53, 0.1]], capL, 0.06);
    } else if (st === 2) {                                             // Caschetto
      casco(0.82, 2.3, { r: 0.482, amp: 0.1, svasa: -0.04, nL: 12, gonfia: 0.01 }); frangia(0.2, 0.26, 7, true, 0);
    } else if (st === 3) {                                             // Lungo
      casco(0.72, 2.15, { r: 0.482, amp: 0.12, nL: 12 }); frangia(0.2, 0.3, 6);
      schiena(1.08);
      [-1, 1].forEach(s => agg(geoCiocca([sf(s * 1.05, 0.8, 0.45), sf(s * 1.02, 1.5, 0.485), [s * 0.4, -0.42, 0.17], [s * 0.38, -0.62, 0.19], [s * 0.34, -0.8, 0.18]], 0.15, 0.085, { su: V3(s * 0.5, 0, 0.85).normalize(), sotto: 0.7, base: 0.8, punta: 1.2, m: 9 }), cap));
    } else if (st === 4) {                                             // Codino
      casco(1.05, 1.92); frangia(0.18, 0.26, 6);
      const cd = new T.Group(); cd.position.set(0, 0.18, -0.46); capelli.add(cd);
      cd.add(mesh(new T.SphereGeometry(0.065, 10, 8), trim, { l: 0.012 }));
      agg(geoCoda([[0, 0, 0.02], [0, -0.22, -0.13], [0, -0.58, -0.2], [0, -0.86, -0.17], [0, -0.98, -0.12]], 0.27, 0.17, X1, V3(0, 0, 1)), cap, 0.018, cd);
      code.push(cd);
    } else if (st === 5) {                                             // Due code
      casco(1.0, 1.9); frangia(0.18, 0.26, 6);
      [-1, 1].forEach(s => {
        const cd = new T.Group(); cd.position.set(s * 0.44, 0.12, -0.12); capelli.add(cd);
        cd.add(mesh(new T.SphereGeometry(0.065, 10, 8), trim, { l: 0.012 }));
        agg(geoCoda([[-s * 0.02, 0, 0], [s * 0.1, -0.2, 0], [s * 0.11, -0.55, 0], [s * 0.07, -0.82, 0.01], [s * 0.02, -0.95, 0.02]], 0.23, 0.17, Z1, V3(-s, 0, 0)), cap, 0.018, cd);
        cd.rotation.z = -s * 0.25; cd.userData.lato = s; code.push(cd);
      });
    } else if (st === 6) {                                             // Ricci
      calotta(0.42);
      for (let i = 0; i < 26; i++) {
        const th = rn(0.25, 1.65), ph = rn(0, 2 * PI), r = 0.43;
        if (Math.sin(ph) > 0.35 && th > 0.95) continue;                // niente sul viso
        const b = mesh(new T.IcosahedronGeometry(rn(0.13, 0.19), 1), i % 3 ? cap : capL, { l: 0.02 });
        b.position.set(Math.cos(ph) * Math.sin(th) * r, Math.cos(th) * r * 0.95, Math.sin(ph) * Math.sin(th) * r * 0.96 - 0.02); capelli.add(b);
      }
      for (let i = 0; i < 6; i++) { const b = mesh(new T.IcosahedronGeometry(0.1, 1), i % 2 ? cap : capL, { l: 0.016 }); b.position.set(-0.3 + i * 0.12, 0.4, 0.36); capelli.add(b); }
    } else if (st === 7) {                                             // A punte
      casco(1.0, 1.6, { amp: 0.3, solco: 0.02, svasa: 0.03 });
      const scure = [], chiare = [];
      for (let i = 0; i < 15; i++) {
        const fila = i < 5 ? 0 : i < 10 ? 1 : 2, k = i - (fila === 0 ? 0 : fila === 1 ? 5 : 10);
        const a = fila === 0 ? k * 2 * PI / 5 + 0.6 : fila === 1 ? k * 2 * PI / 5 : 1.75 + k * (2 * PI - 3.5) / 4;
        const th = [0.28, 0.72, 1.15][fila] + rn(-0.06, 0.06);
        (i % 3 === 0 ? chiare : scure).push(geoPunta(a + rn(-0.1, 0.1), th, [0.34, 0.3, 0.25][fila] * rn(0.9, 1.1), rn(0.18, 0.21), rn(0.1, 0.3), 0.16, [0.2, 0.6, 0.75][fila]));
      }
      agg(unisciGeo(scure), cap).userData.punte = 1; agg(unisciGeo(chiare), capL).userData.punte = 1;
      frangia(0.18, 0.3, 5, false);
    } else if (st === 8) {                                             // Panino
      casco(1.0, 1.9, { amp: 0.1 }); frangia(0.16, 0.24, 6);
      const pn = mesh(new T.SphereGeometry(0.2, 16, 12), cap, { l: 0.02, y: 0.56, z: -0.12 }); capelli.add(pn);
      const pr = mesh(new T.TorusGeometry(0.19, 0.03, 8, 20), M(p.trim), { l: 0.012, y: 0.44, z: -0.1 }); pr.rotation.x = PI / 2 - 0.2; capelli.add(pr);
    } else if (st === 9) {                                             // Cresta
      casco(1.15, 1.57, { r: 0.462, amp: 0.05, solco: 0.006 });
      const scure = [], chiare = [];
      for (let i = 0; i < 8; i++) {
        const q = -0.95 + i * 0.3, l = 0.3 + Math.sin(i / 7 * PI) * 0.22, cy = Math.cos(q * 0.9), sz = -Math.sin(q);
        const by = 0.4 * cy + 0.02, bz = 0.4 * sz, dy = cy, dz = sz * 0.9 - 0.25;
        (i % 2 ? chiare : scure).push(geoCiocca([[0, by - dy * 0.06, bz - dz * 0.06], [0, by + dy * l * 0.45, bz + dz * l * 0.45], [0, by + dy * l * 0.8, bz + dz * l * 0.8 - 0.05], [0, by + dy * l, bz + dz * l - 0.13]], 0.27, 0.17, { su: X1, sotto: 1, base: 1.2, punta: 1.1, m: 7 }));
      }
      agg(unisciGeo(scure), cap).userData.punte = 1; agg(unisciGeo(chiare), capL).userData.punte = 1;
    } else if (st === 10) {                                            // Treccia
      casco(1.05, 1.92, { amp: 0.1 }); frangia(0.18, 0.26, 6);
      const tr = new T.Group(); tr.position.set(0, 0.12, -0.46); capelli.add(tr);
      for (let i = 0; i < 6; i++) { const sg = i % 2 ? 1 : -1, b = mesh(new T.SphereGeometry(0.1 - i * 0.006, 10, 8), i % 2 ? cap : capL, { l: 0.014, x: sg * 0.028, y: -0.1 - i * 0.14, z: -0.1 - i * 0.03 }); b.scale.set(1.25, 0.95, 0.95); b.rotation.z = sg * 0.55; tr.add(b); }
      tr.add(mesh(new T.SphereGeometry(0.06, 10, 8), trim, { l: 0.012, y: -0.95, z: -0.28 }));
      agg(geoCiocca([[0, -0.95, -0.28], [0, -1.04, -0.29], [0.02, -1.16, -0.27]], 0.15, 0.12, { lat: X1, sotto: 1, base: 0.7, m: 5 }), cap, 0.014, tr);
      code.push(tr);
    } else if (st === 11) {                                            // Onde
      casco(0.78, 2.1, { r: 0.482, amp: 0.14, nL: 12, svasa: 0.02 }); frangia(0.2, 0.3, 6);
      [-1, 1].forEach(sg => {
        const geo = [0, 1].map(j => { const x = sg * (0.44 - j * 0.06), z = 0.12 - j * 0.3, on = 0.055; return geoCiocca([[x * 0.9, 0.1, z], [x + sg * on, -0.12, z], [x - sg * on * 0.6, -0.34, z + 0.02], [x + sg * on, -0.56, z + 0.02], [x - sg * on * 0.5, -0.74, z + 0.03], [x + sg * 0.03, -0.86, z + 0.03]], 0.2, 0.13, { su: V3(sg, 0, 0), sotto: 0.8, base: 0.8, m: 10 }); });
        agg(unisciGeo(geo), sg > 0 ? cap : cap);
      });
      schiena(0.72, true);
    } else if (st === 12) {                                            // Rasato
      calotta(0.4);
      const ra = mesh(new T.SphereGeometry(0.455, 28, 16, 0, PI * 2, 0, PI * 0.36), capL, { l: 0.01 }); ra.position.set(0, 0.02, 0.0); capelli.add(ra);
    } else if (st === 13) {                                            // Coda alta
      casco(1.05, 1.82); frangia(0.16, 0.24, 6);
      const cd = new T.Group(); cd.position.set(0, 0.4, -0.34); capelli.add(cd);
      cd.add(mesh(new T.SphereGeometry(0.075, 10, 8), trim, { l: 0.012 }));
      agg(geoCoda([[0, -0.02, 0.04], [0, 0.07, -0.12], [0, -0.1, -0.29], [0, -0.42, -0.34], [0, -0.7, -0.29], [0, -0.86, -0.22]], 0.28, 0.25, X1, V3(0, 0, 1)), cap, 0.018, cd);
      code.push(cd);
    } else if (st === 14) {                                            // Ciuffo
      casco(1.1, 1.82, { amp: 0.1 });
      const geo = [-0.3, -0.11, 0.09, 0.28].map((x, i) => { const h = i === 1 || i === 2 ? 0.05 : 0, z = h * 0.6; return geoCiocca([[x, 0.28, 0.33 + z * 0.5], [x * 1.05, 0.43 + h, 0.39 + z], [x * 1.02, 0.53 + h, 0.25 + z], [x * 0.95, 0.52 + h * 0.6, 0.04], [x * 0.85, 0.45, -0.16]], 0.25, 0.26, { su: V3(0, 0.5, 0.86), sotto: 1, base: 0.9, punta: 0.75, m: 9 }); });
      agg(unisciGeo(geo), cap, 0.02);
      basetta(-1, 0.22); basetta(1, 0.22);
    } else if (st === 15) {                                            // Undercut
      casco(1.25, 1.57, { r: 0.462, amp: 0.04, solco: 0.006 }); frangia(0.08, 0.13, 5);
      const geo = [-0.26, -0.08, 0.1, 0.27].map((z, i) => { const k = 1 - Math.abs(z) * 0.5, f = i === 3 ? 0.07 : 0; return geoCiocca([[-0.33 * k, 0.3, z], [-0.2 * k, 0.45 * (0.9 + k * 0.1), z], [0.08, 0.5 * (0.88 + k * 0.12), z + f * 0.5], [0.34 * k, 0.4, z + f], [0.47 * k, 0.2, z + f * 1.3]], 0.25, 0.15, { su: V3(0, 1, 0), sotto: 0.5, base: 0.8, punta: 0.8, m: 9 }); });
      agg(unisciGeo(geo), cap, 0.02);
    } else if (st === 16) {                                            // Afro
      calotta(0.42);
      for (let i = 0; i < 34; i++) {
        const th = rn(0.2, 1.7), ph = rn(0, 2 * PI), r = 0.5;
        if (Math.sin(ph) > 0.3 && th > 0.85) continue;
        const b = mesh(new T.IcosahedronGeometry(rn(0.17, 0.25), 1), i % 6 ? cap : capL, { l: 0.02 });
        b.position.set(Math.cos(ph) * Math.sin(th) * r, Math.cos(th) * r * 0.95 + 0.04, Math.sin(ph) * Math.sin(th) * r * 0.96 - 0.04); capelli.add(b);
      }
    } else {                                                           // Spazzola
      calotta(0.42); campana(1.15, 0.55, 0.465);
      const bx = mesh(new T.CylinderGeometry(0.4, 0.44, 0.16, 22), cap, { l: 0.02, y: 0.4, z: 0.0 }); capelli.add(bx);
    }

    /* ---------- accessori ---------- */
    const nCap0 = capelli.children.length, nTes0 = testa.children.length;   // per segnare gli accessori (il casco della Cripta li nasconde)
    const acc = p.accessorio;
    if (acc === 0) {                                                   // molletta a mezzaluna
      const mo = new T.Mesh(new T.TorusGeometry(0.075, 0.02, 8, 18, 4.4), M(p.trim, { emissive: new T.Color(p.trim), emissiveIntensity: 0.55 }));
      mo.position.set(0.3, 0.27, 0.27); mo.rotation.set(0.15, 0.55, 0.4); mo.castShadow = true; capelli.add(mo);
    } else if (acc === 2) {                                            // occhiali
      const fr = M('#2a2230');
      [-1, 1].forEach(s => {
        const an = mesh(new T.TorusGeometry(0.135, 0.017, 8, 24), fr, { x: s * 0.205, y: -0.065, z: 0.388 }); an.scale.y = 1.2; an.rotation.y = s * 0.5; testa.add(an);
        const vt = new T.Mesh(new T.CircleGeometry(0.133, 20), new T.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.16 })); vt.position.set(s * 0.205, -0.065, 0.389); vt.scale.y = 1.2; vt.rotation.y = s * 0.5; testa.add(vt);
        testa.add(mesh(new T.CylinderGeometry(0.014, 0.014, 0.27, 6), fr, { x: s * 0.4, y: -0.05, z: 0.16 })).children.slice(-1)[0].rotation.x = PI / 2;
      });
      testa.add(mesh(new T.BoxGeometry(0.08, 0.02, 0.02), fr, { y: -0.04, z: 0.435 }));
    } else if (acc === 3) {                                            // berretto
      const be = mesh(new T.SphereGeometry(0.5, 28, 16, 0, PI * 2, 0, PI * 0.5), M(p.giaccaLuce), { l: 0.022 }); be.position.set(0, 0.08, -0.005); be.scale.set(1, 0.9, 1.02); capelli.add(be);
      const bd = mesh(new T.TorusGeometry(0.49, 0.055, 8, 28), M(p.trim), { l: 0.014 }); bd.rotation.x = PI / 2; bd.position.set(0, 0.07, -0.005); bd.scale.set(1, 1.02, 1.0); capelli.add(bd);
      capelli.add(mesh(new T.SphereGeometry(0.085, 12, 10), M(p.trim), { y: 0.55, l: 0.014 }));
    } else if (acc === 4) {                                            // sciarpa
      const sc = mesh(new T.TorusGeometry(0.2, 0.075, 10, 22), M(p.trim), { y: 0.5, z: 0.01, l: 0.016 }); sc.rotation.x = PI / 2; sc.scale.set(1.15, 0.9, 1); busto.add(sc);
      const cd = new T.Group(); cd.position.set(0.1, 0.5, 0.2); busto.add(cd);
      cd.add(mesh(new T.BoxGeometry(0.11, 0.38, 0.04), M(mixa(p.trim, '#000000', 0.12)), { y: -0.17, lb: 0.012 }));
      cd.rotation.z = 0.08; code.push(cd); cd.userData.sciarpa = true;
    } else if (acc === 5) {                                            // cuffie
      const ar = mesh(new T.TorusGeometry(0.47, 0.035, 8, 28, PI), M('#2a2a36'), { l: 0.014 }); ar.rotation.z = 0; ar.position.set(0, 0, 0); ar.rotation.y = 0; testa.add(ar);
      [-1, 1].forEach(s => { const co = mesh(new T.CylinderGeometry(0.13, 0.13, 0.1, 16), M(p.trim), { x: s * 0.46, y: -0.01, l: 0.016 }); co.rotation.z = PI / 2; testa.add(co); const ci = mesh(new T.CylinderGeometry(0.1, 0.1, 0.03, 16), M('#2a2a36'), { x: s * 0.52, y: -0.01 }); ci.rotation.z = PI / 2; testa.add(ci); });
    } else if (acc === 6) {                                            // fiocco
      const fi = new T.Group(); fi.position.set(-0.26, 0.4, 0.28); fi.rotation.set(0.3, -0.3, 0.2); capelli.add(fi);
      [-1, 1].forEach(s => { const a = mesh(new T.ConeGeometry(0.11, 0.22, 10), M(p.trim), { l: 0.014, x: s * 0.12 }); a.rotation.z = -s * PI / 2; fi.add(a); });
      fi.add(mesh(new T.SphereGeometry(0.052, 10, 8), M(mixa(p.trim, '#000000', 0.2)), { l: 0.01 }));
    } else if (acc === 7) {                                            // orecchie da gatto
      [-1, 1].forEach(s => {
        const o = mesh(new T.ConeGeometry(0.15, 0.3, 4), cap, { l: 0.018, x: s * 0.27, y: 0.48, z: -0.04 }); o.rotation.z = -s * 0.32; o.rotation.y = PI / 4; capelli.add(o);
        const i = mesh(new T.ConeGeometry(0.09, 0.2, 4), M('#f4a3b8'), { x: s * 0.27, y: 0.46, z: -0.0 }); i.rotation.z = -s * 0.32; i.rotation.y = PI / 4; capelli.add(i);
      });
    }

    if (acc === 12) {                                                  // cappellino da baseball
      const dm = mesh(new T.SphereGeometry(0.49, 24, 14, 0, PI * 2, 0, PI * 0.5), M(p.giaccaLuce), { l: 0.02 }); dm.position.set(0, 0.08, -0.01); dm.scale.set(1, 0.85, 1.02); capelli.add(dm);
      const vi = mesh(new T.CylinderGeometry(0.34, 0.34, 0.035, 20, 1, false, -PI / 2, PI), M(p.trim), { l: 0.014 }); vi.position.set(0, 0.1, 0.42); vi.scale.set(1.05, 1, 0.9); vi.rotation.x = 0.12; capelli.add(vi);
      capelli.add(mesh(new T.SphereGeometry(0.05, 8, 6), M(p.trim), { y: 0.56, z: -0.01 }));
    } else if (acc === 13) {                                           // cappello da cowboy
      const br = mesh(new T.CylinderGeometry(0.66, 0.66, 0.04, 30), M('#8a5a36'), { l: 0.016, y: 0.38 }); br.scale.z = 0.9; capelli.add(br);
      [-1, 1].forEach(sg => { const al = mesh(new T.CylinderGeometry(0.12, 0.12, 0.04, 10), M('#8a5a36'), { x: sg * 0.62, y: 0.43, l: 0.012 }); al.rotation.z = sg * 0.4; capelli.add(al); });
      const cr = mesh(new T.CylinderGeometry(0.3, 0.38, 0.3, 20), M('#8a5a36'), { l: 0.018, y: 0.55 }); capelli.add(cr);
      capelli.add(mesh(new T.CylinderGeometry(0.382, 0.39, 0.07, 20), M(p.trim), { l: 0.01, y: 0.43 }));
    }
    if (acc === 8) {                                                   // cappello da strega
      const br = mesh(new T.CylinderGeometry(0.62, 0.62, 0.035, 28), M('#2d2340'), { l: 0.016, y: 0.4 }); capelli.add(br);
      const co = mesh(new T.ConeGeometry(0.34, 0.7, 20), M('#2d2340'), { l: 0.018, y: 0.77 }); co.rotation.z = 0.08; capelli.add(co);
      const fa = mesh(new T.CylinderGeometry(0.345, 0.37, 0.09, 20), M(p.trim), { l: 0.012, y: 0.48 }); capelli.add(fa);
    } else if (acc === 9) {                                            // corona
      const ba = mesh(new T.CylinderGeometry(0.32, 0.34, 0.1, 20), M('#f2c04a', { emissive: new T.Color('#f2c04a'), emissiveIntensity: 0.25 }), { l: 0.014, y: 0.47, z: 0.0 }); capelli.add(ba);
      for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, pt = mesh(new T.ConeGeometry(0.06, 0.16, 6), M('#f2c04a', { emissive: new T.Color('#f2c04a'), emissiveIntensity: 0.25 }), { l: 0.012, x: Math.sin(a) * 0.32, y: 0.58, z: Math.cos(a) * 0.32 }); capelli.add(pt); capelli.add(mesh(new T.SphereGeometry(0.03, 8, 6), M('#e0475b'), { x: Math.sin(a) * 0.32, y: 0.67, z: Math.cos(a) * 0.32 })); }
    } else if (acc === 10) {                                           // fascia sulla fronte
      const fa = mesh(new T.TorusGeometry(0.435, 0.04, 8, 30, PI * 1.9), M(p.trim), { l: 0.014 }); fa.rotation.x = PI / 2 - 0.12; fa.rotation.z = PI * 0.05; fa.position.set(0, 0.22, 0.0); capelli.add(fa);
      const nd = new T.Group(); nd.position.set(-0.36, 0.2, -0.28); capelli.add(nd); [-1, 1].forEach(sg => { const a = mesh(new T.ConeGeometry(0.06, 0.22, 6), M(p.trim), { l: 0.01, x: sg * 0.03, y: -0.12 }); a.rotation.z = sg * 0.4; a.rotation.x = PI; nd.add(a); }); code.push(nd);
    } else if (acc === 11) {                                           // ali
      [-1, 1].forEach(sg => {
        const al = new T.Group(); al.position.set(sg * 0.1, 0.4, -0.27); al.rotation.set(0, sg * 0.6, sg * 0.15); busto.add(al);
        [0, 1, 2].forEach(i => { const pi = mesh(new T.CapsuleGeometry(0.05 - i * 0.005, 0.2 + (2 - i) * 0.08, 4, 8), M('#fbf6ec'), { l: 0.014, x: sg * (0.1 + i * 0.1), y: 0.08 - i * 0.09 }); pi.rotation.z = -sg * (0.8 + i * 0.3); al.add(pi); });
      });
    }

    capelli.children.slice(nCap0).forEach(o => { o.userData.accessorio = 1; }); testa.children.slice(nTes0).forEach(o => { o.userData.accessorio = 1; });
    adattaAccessori(acc, capelli, testa, nCap0, nTes0, code);
    corpo.traverse(o => { if (o.isMesh && o.castShadow !== false) o.castShadow = true; });

    /* area invisibile per toccare l'avatar */
    const proxy = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 2.3, 8), new T.MeshBasicMaterial()); proxy.position.y = 1.15; proxy.visible = false; proxy.userData.avatar = true; root.add(proxy);

    const av = { corporatura: p.corpo, parti: { busto, bL, bR, gL, gR }, root, corpo, testa, proxy, fase: 0, e: 0, sed: 0, sedT: 0, sdr: 0, sdrT: 0, emote: null, bic: 0, bicT: 0, fb: 0, p, look: Object.assign({}, look) };
    av.aggiorna = function (dt, vel, tempo) {
      const v = Math.min(1, vel / B.CFG.velocita);
      av.e += (v - av.e) * Math.min(1, dt * 10);
      if (vel > 0.05) av.fase += dt * vel * 2.5;
      const e = av.e, sw = Math.sin(av.fase) * e, cs = Math.cos(av.fase) * e;
      gL.rotation.x = sw * 0.95; gR.rotation.x = -sw * 0.95;
      gL.userData.gin.rotation.x = Math.max(0, -sw) * 1.15 * e; gR.userData.gin.rotation.x = Math.max(0, sw) * 1.15 * e;
      bL.rotation.x = -sw * 0.8; bR.rotation.x = sw * 0.8;
      bL.rotation.z = 0.13; bR.rotation.z = -0.13;
      bL.userData.go.rotation.x = -0.15 - 0.55 * e * (sw > 0 ? 1 : 0.4); bR.userData.go.rotation.x = -0.15 - 0.55 * e * (sw < 0 ? 1 : 0.4);
      corpo.position.y = Math.abs(cs) * 0.085 + Math.sin(tempo * 2.1) * 0.01 * (1 - e);
      corpo.rotation.x = 0.1 * e; busto.rotation.y = sw * 0.16; testa.rotation.y = -sw * 0.1; testa.rotation.x = -0.04 * e + Math.sin(tempo * 2.1) * 0.015;
      testa.position.y = 1.47 + (kT - 1) * 0.4 + Math.abs(cs) * 0.02;
      capelli.rotation.x = -0.05 * e - Math.abs(cs) * 0.03 * e; capelli.position.y = Math.sin(av.fase * 2) * 0.012 * e;
      if (nL) {
        nL.rotation.x = 0.35 * e + Math.sin(av.fase - 0.6) * 0.5 * e + Math.sin(tempo * 2) * 0.05; nR.rotation.x = nL.rotation.x + 0.1;
        nL.rotation.z = -0.1 - 0.15 * e; nR.rotation.z = 0.1 + 0.15 * e;
      }
      for (let i = 0; i < code.length; i++) {
        const c = code[i], lato = c.userData.lato || 0;
        if (c.userData.sciarpa) { c.rotation.x = 0.1 + 0.5 * e + Math.sin(av.fase - 0.5) * 0.3 * e; continue; }
        c.rotation.x = 0.06 + 0.35 * e + Math.sin(av.fase * 1 - 0.8 + i) * 0.28 * e + Math.sin(tempo * 1.7 + i) * 0.03;
        if (lato) c.rotation.z = -lato * (0.25 + 0.25 * e);
      }
      /* emote (saluta, balla, ridi, applaudi, evviva) */
      const em = av.emote;
      if (em) {
        if (vel > 0.3 || av.sed > 0.3 || av.sdr > 0.3) av.emote = null;
        else {
          em.t += dt; const te = em.t;
          if (te >= em.dur) av.emote = null;
          else {
            const w = Math.min(1, te / 0.2, (em.dur - te) / 0.25), S = Math.sin, A = Math.abs;
            const to = (o, k, val) => { o.rotation[k] += (val - o.rotation[k]) * w; };
            const gl = gL.userData.gin, gr = gR.userData.gin, el = bL.userData.go, er = bR.userData.go;
            if (em.tipo === 'saluta') {
              to(bR, 'z', -2.55 + S(te * 10) * 0.28); to(bR, 'x', 0); to(er, 'x', -0.25); testa.rotation.z += (0.12 - testa.rotation.z) * w;
            } else if (em.tipo === 'balla') {
              corpo.position.y += A(S(te * 8)) * 0.13 * w; busto.rotation.y += (S(te * 4) * 0.45 - busto.rotation.y) * w;
              to(bL, 'z', 1.5 + S(te * 8) * 0.7); to(bR, 'z', -1.5 + S(te * 8 + 1.6) * 0.7); to(bL, 'x', 0); to(bR, 'x', 0);
              to(gL, 'x', S(te * 8) * 0.55); to(gR, 'x', -S(te * 8) * 0.55); to(gl, 'x', Math.max(0, -S(te * 8)) * 0.8); to(gr, 'x', Math.max(0, S(te * 8)) * 0.8);
              testa.rotation.z += (S(te * 4) * 0.2 - testa.rotation.z) * w;
            } else if (em.tipo === 'ridi') {
              corpo.position.y += A(S(te * 15)) * 0.06 * w; to(testa, 'x', -0.35); to(bL, 'x', -0.9); to(bR, 'x', -0.9); to(bL, 'z', -0.1); to(bR, 'z', 0.1); to(el, 'x', -1.2); to(er, 'x', -1.2);
              corpo.rotation.x += (-0.12 - corpo.rotation.x) * w; busto.rotation.z += (S(te * 15) * 0.05 - busto.rotation.z) * w;
            } else if (em.tipo === 'applaudi') {
              const c = 0.5 + 0.5 * S(te * 13); to(bL, 'x', -1.25); to(bR, 'x', -1.25); to(bL, 'z', 0.55 - c * 0.55); to(bR, 'z', -0.55 + c * 0.55); to(el, 'x', -0.7); to(er, 'x', -0.7);
              corpo.position.y += A(S(te * 6.5)) * 0.03 * w;
            } else if (em.tipo === 'evviva') {
              const u = (te % 0.8) / 0.8; corpo.position.y += 4 * 0.45 * u * (1 - u) * w; to(bL, 'z', 2.7); to(bR, 'z', -2.7); to(bL, 'x', 0); to(bR, 'x', 0);
              to(gL, 'x', 0.35 * (1 - 2 * u)); to(gR, 'x', 0.35 * (1 - 2 * u)); to(gl, 'x', 0.7 * u); to(gr, 'x', 0.7 * u);
            }
          }
        }
      }
      /* posa da seduto (sfuma dentro e fuori) */
      av.sed += (av.sedT - av.sed) * Math.min(1, dt * 8);
      av.sdr += (av.sdrT - av.sdr) * Math.min(1, dt * 5);
      if (av.sdr > 0.002) {                                        // sdraiato: gambe e braccia distese
        const q = av.sdr; gL.rotation.x *= (1 - q); gR.rotation.x *= (1 - q); gL.userData.gin.rotation.x *= (1 - q); gR.userData.gin.rotation.x *= (1 - q);
        bL.rotation.x *= (1 - q); bR.rotation.x *= (1 - q); corpo.position.y *= (1 - q); corpo.rotation.x *= (1 - q);
      }
      const sd = av.sed;
      if (sd > 0.002) {
        gL.rotation.x += (-1.5 - gL.rotation.x) * sd; gR.rotation.x += (-1.5 - gR.rotation.x) * sd;
        gL.userData.gin.rotation.x += (1.5 - gL.userData.gin.rotation.x) * sd; gR.userData.gin.rotation.x += (1.5 - gR.userData.gin.rotation.x) * sd;
        bL.rotation.x += (-0.55 - bL.rotation.x) * sd; bR.rotation.x += (-0.55 - bR.rotation.x) * sd;
        corpo.position.y -= 0.3 * sd; corpo.rotation.x *= (1 - sd);
      }
      /* in bicicletta (B.Bici, bici.js): bacino sulla sella, piedi sui pedali (o uno a terra da fermo) e mani alle manopole con la
         cinematica inversa, busto in avanti, tutto piegato in curva insieme alla bici */
      av.bic += (av.bicT - av.bic) * Math.min(1, dt * 5);
      const bs = B.Bici ? B.Bici.aggiorna(av, dt, vel) : null, bc = bs ? av.bic : 0;
      busto.rotation.x = 0; testa.position.z = 0;
      if (bc > 0.002) {
        av._inBici = true;
        const k = bc * bc * (3 - 2 * bc), L = bs.piega * k, bz = bs.bz * k, lim1 = x => x < -1 ? -1 : x > 1 ? 1 : x, P = { x: 0, y: 0, z: 0 };
        corpo.position.x = bs.cx * k; corpo.position.y += (bs.cy - corpo.position.y) * k; corpo.position.z = bs.cz * k; corpo.rotation.x *= (1 - k); corpo.rotation.z = bs.rz * k;
        busto.rotation.x = L; busto.rotation.y *= (1 - k); busto.rotation.z = bz;
        const cz = Math.cos(corpo.rotation.z), sz = Math.sin(corpo.rotation.z);
        const loc = (x, y, z) => { const dx = x - corpo.position.x, dy = y - corpo.position.y; P.x = dx * cz + dy * sz; P.y = -dx * sz + dy * cz; P.z = z - corpo.position.z; };   // da root a corpo
        // due segmenti verso un punto: a = rotazione x del primo, g = rotazione z (di lato), k = piega (ginocchio indietro, gomito avanti)
        const ik3 = (l1, l2, tx, ty, tz, avanti) => {
          const D = Math.min(Math.hypot(tx, ty, tz), l1 + l2 - 0.004), ck = lim1((D * D - l1 * l1 - l2 * l2) / (2 * l1 * l2)), kf = Math.acos(ck), A = l1 + l2 * ck;
          const g = Math.asin(lim1(tx / Math.max(A, 1e-6))), Y = -A * Math.cos(g), Z = (avanti ? 1 : -1) * l2 * Math.sin(kf);
          return { a: Math.atan2(tz, ty) - Math.atan2(Z, Y), g, k: kf };
        };
        const giro = d => { d = (d + PI) % (2 * PI); if (d < 0) d += 2 * PI; return d - PI; };
        const MB = B.Bici.CODICE, SUO_L = Math.hypot(MB.L2 + MB.ha, MB.zb), SUO_A = Math.atan2(MB.zb, MB.L2 + MB.ha);
        [[gL, bs.L, 1], [gR, bs.R, -1]].forEach(([g, f, s]) => {
          // la scarpa e' attaccata allo stinco: il secondo segmento va dal ginocchio al punto della suola che sta sul pedale (f.x, f.y, f.z)
          loc(f.x, f.y, f.z); const r = ik3(0.24, SUO_L, P.x - s * 0.15, P.y - 0.55, P.z, false);
          g.rotation.x += (giro(r.a) - g.rotation.x) * k; g.rotation.z = r.g * k; g.userData.gin.rotation.x += (r.k + SUO_A - g.userData.gin.rotation.x) * k;
        });
        const cL = Math.cos(L), sL = Math.sin(L), cb = Math.cos(bz), sb = Math.sin(bz);
        [[bL, bs.mL, 1], [bR, bs.mR, -1]].forEach(([b, t, s]) => {
          loc(t.x, t.y, t.z); const y0 = P.y - 0.55, y1 = y0 * cL + P.z * sL, z1 = -y0 * sL + P.z * cL, x2 = P.x * cb + y1 * sb, y2 = -P.x * sb + y1 * cb;   // da corpo a busto
          const r = ik3(0.17, 0.145, x2 / busto.scale.x - s * 0.3, y2 / busto.scale.y - 0.47, z1 / busto.scale.z, true);   // il busto e' piu' largo o piu' stretto secondo la corporatura
          b.rotation.x += (giro(r.a) - b.rotation.x) * k; b.rotation.z += (r.g - b.rotation.z) * k; b.userData.go.rotation.x += (-r.k - b.userData.go.rotation.x) * k;
        });
        const ht = testa.position.y - 0.55;                       // la testa segue il busto piegato
        testa.position.y = 0.55 + ht * cL * cb; testa.position.z = ht * sL; testa.position.x = -ht * sb * cL;
        testa.rotation.x += (-bs.piega * 0.9 - testa.rotation.x) * k; testa.rotation.y += bs.ty * k; testa.rotation.z = (bs.bz + bs.tz) * k;
      } else if (av._inBici) {
        av._inBici = false; corpo.position.x = 0; corpo.position.z = 0; corpo.rotation.z = 0; busto.rotation.z = 0; testa.position.x = 0; testa.rotation.z = 0; gL.rotation.z = 0; gR.rotation.z = 0;
      }
    };
    av.faiEmote = function (tipo, dur) { av.emote = { tipo, t: 0, dur: dur || 3 }; };
    return av;
  }

  /* libera la memoria grafica di un avatar non piu' usato (materiali e texture condivisi restano) */
  function liberaAvatar(av) {
    if (av.bk && B.Bici) B.Bici.smonta(av, true);   // la bici ha geometria e materiali in comune: non si buttano
    if (av.libera) { av.libera(); return; }          // avatar da modello 3D (avatar-chibi.js): mesh e texture sono in comune
    av.root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material; if (m && m !== MAT_OUT && !B.eCache(m)) m.dispose();
    });
  }


  /* unisce i pezzi fermi di ciascun gruppo (stesso materiale) in una sola mesh: molte meno chiamate di disegno.
     Le parti che si muovono sono i gruppi (braccia, gambe, testa...), quindi l'animazione resta uguale. */
  const MAT_OUT = new T.MeshBasicMaterial({ color: 0x2a1a2e, side: T.BackSide, visible: !!B.CFG.contorni });   // stile moderno: contorni spenti
  function unisciAvatar(av) {
    if (av.chibi) return av;                         // avatar da modello 3D: e' gia' una mesh sola
    const v1 = new T.Vector3();
    function raccogli(m, mat, out, ok) {            // la mesh e le sue mesh figlie (i contorni)
      if (!m.isMesh || !m.geometry || m.isInstancedMesh || m.isSkinnedMesh) { ok.v = false; return; }
      const g = m.geometry; if (!g.attributes.position || !g.attributes.normal || !g.attributes.uv) { ok.v = false; return; }
      m.updateMatrix(); const mm = mat.clone().multiply(m.matrix);
      out.push({ m, mm });
      m.children.forEach(c => { if (c.isGroup || c.isObject3D && !c.isMesh) ok.v = false; else raccogli(c, mm, out, ok); });
    }
    function processa(g) {
      g.children.filter(c => c.isGroup).forEach(processa);
      const gruppi = {}, daTogliere = [];
      g.children.forEach(c => {
        if (!c.isMesh || !c.visible || Array.isArray(c.material)) return;
        const out = [], ok = { v: true }; raccogli(c, new T.Matrix4(), out, ok); if (!ok.v) return;
        out.forEach(o => {
          const mt = o.m.material; if (!mt || Array.isArray(mt)) return;
          let id = mt.uuid, mat = mt;
          if (mt.isShaderMaterial && mt.uniforms && mt.uniforms.t) { id = 'OUT'; o.out = mt.uniforms.t.value; mat = MAT_OUT; }
          else if (mt.isMeshBasicMaterial && !mt.map && !mt.transparent) id = 'B' + mt.color.getHex() + '|' + mt.side;
          const k = id + '|' + o.m.castShadow + '|' + o.m.receiveShadow + '|' + o.m.renderOrder;
          (gruppi[k] = gruppi[k] || { mat, cast: o.m.castShadow, recv: o.m.receiveShadow, ro: o.m.renderOrder, lista: [] }).lista.push(o);
        });
        daTogliere.push(c);
      });
      const chiavi = Object.keys(gruppi); if (!daTogliere.length) return;
      daTogliere.forEach(c => g.remove(c));
      chiavi.forEach(k => {
        const G = gruppi[k], parti = G.lista.map(o => { const ge = o.m.geometry.index ? o.m.geometry.toNonIndexed() : o.m.geometry.clone(); if (o.out) { const pp = ge.attributes.position, nn = ge.attributes.normal; for (let i = 0; i < pp.count; i++) pp.setXYZ(i, pp.getX(i) + nn.getX(i) * o.out, pp.getY(i) + nn.getY(i) * o.out, pp.getZ(i) + nn.getZ(i) * o.out); } ge.applyMatrix4(o.mm); if (o.mm.determinant() < 0) { const p = ge.attributes.position, n = ge.attributes.normal, u = ge.attributes.uv; for (let i = 0; i + 2 < p.count; i += 3) [p, n, u].forEach(a => { for (let c = 0; c < a.itemSize; c++) { const t = a.array[i * a.itemSize + a.itemSize + c]; a.array[i * a.itemSize + a.itemSize + c] = a.array[i * a.itemSize + 2 * a.itemSize + c]; a.array[i * a.itemSize + 2 * a.itemSize + c] = t; } }); } return ge; });
        let tot = 0; parti.forEach(p => { tot += p.attributes.position.count; });
        const P = new Float32Array(tot * 3), N = new Float32Array(tot * 3), U = new Float32Array(tot * 2); let o = 0;
        parti.forEach(p => { P.set(p.attributes.position.array, o * 3); N.set(p.attributes.normal.array, o * 3); U.set(p.attributes.uv.array, o * 2); o += p.attributes.position.count; p.dispose(); });
        const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(P, 3)); ge.setAttribute('normal', new T.BufferAttribute(N, 3)); ge.setAttribute('uv', new T.BufferAttribute(U, 2));
        const mesh = new T.Mesh(ge, G.mat); mesh.castShadow = G.cast; mesh.receiveShadow = G.recv; mesh.renderOrder = G.ro; g.add(mesh);
      });
    }
    processa(av.root);
    // le mesh originali tolte dal gruppo restano da liberare: le geometrie vecchie non servono piu'
    return av;
  }
  B.unisciAvatar = unisciAvatar;
  B.creaAvatar = creaAvatar; B.paletteDa = paletteDa; B.liberaAvatar = liberaAvatar; B.mixa = mixa;
})();
