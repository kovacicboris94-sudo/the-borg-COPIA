/* =====================================================================
   THE BORG - CASE VERE (dicembre 2026)
   Boris: "voglio le case fatte bene ... grafica da top tier, tutto iper realistico".
   L'esterno delle abitazioni (casa del giocatore, case di Ada e Teo, case e ville dei lotti) rifatto
   come una villetta moderna vera, coi materiali fisici di materiali-veri.js (B3.Vero):
   - zoccolo di granito, piano terra rivestito (cemento a lastre, mattone lungo scuro o travertino),
     piano di sopra che sporge 60 cm (doghe di legno con le lamelle, lamiera aggraffata o intonaco bianco),
     sottogronda di legno coi faretti che lavano la facciata di luce la sera;
   - finestre con telai di alluminio che sporgono, davanzali, e dietro il vetro la STANZA VERA in prospettiva
     (una sola mesh per casa); porta d'ingresso in legno con maniglione, vetro laterale, pensilina, numero,
     citofono e cassetta delle lettere, gradino di granito e lampioncini bassi;
   - tetto piatto con la ghiaia, la copertina del parapetto, pannelli solari, lucernario, sfiati e grondaia;
   - aiuola con le graminacee davanti, condizionatore e pluviale sul fianco.
   Villa: piu' larga, tutta vetrata al piano terra, volume di sopra spostato da un lato e terrazza col
   parapetto di vetro e la pergola dall'altro.
   Ingombri, porte e posti uguali a prima (li decide piazza.js / terreni.js): cambia solo l'aspetto.
   Tutti i pezzi fermi con lo stesso materiale li unisce ottimizza.js (poche chiamate di disegno).
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, CFG = B.CFG;
  const PI = Math.PI;
  if (CFG.stile !== 'moderno' || !B.Vero || !B.Moderno) return;
  const V = B.Vero, MAT = V.MAT;

  const seme = o => Math.round(Math.abs(o.x * 73.13 + o.z * 191.7) * 10 + o.w * 1000 + (o.nome ? o.nome.length * 17 : 0)) + 7;

  /* ---------- pezzi ---------- */
  // parallelepipedo con le UV a metri (se il materiale ha una texture)
  function box(g, mat, w, h, d, x, y, z, o) {
    const geo = new T.BoxGeometry(w, h, d);
    if (mat.map) { const t = (o && o.metri) || metriDi(mat); V.uvMetri(geo, t[0], t[1]); }
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !(o && o.cast === false); m.receiveShadow = true;
    if (o && o.ry) m.rotation.y = o.ry; if (o && o.rx) m.rotation.x = o.rx; if (o && o.rz) m.rotation.z = o.rz;
    g.add(m); return m;
  }
  const METRI = new Map();
  function metriDi(mat) {
    if (METRI.has(mat)) return METRI.get(mat);
    let r = [2, 2]; Object.keys(V.TEX).forEach(k => { const t = V.TEX[k](); if (t.map === mat.map) r = t.metri; });
    METRI.set(mat, r); return r;
  }
  function cil(g, mat, r0, r1, h, x, y, z, seg, o) {
    const m = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg || 12), mat); m.position.set(x, y, z); m.castShadow = !(o && o.cast === false); m.receiveShadow = true;
    if (o && o.rx) m.rotation.x = o.rx; if (o && o.rz) m.rotation.z = o.rz; g.add(m); return m;
  }

  /* ---------- luce che lava il muro (faretti del sottogronda, applique): un ventaglio additivo che si accende la sera ---------- */
  let matVentaglio = null;
  function ventaglio() {
    if (matVentaglio) return matVentaglio;
    const [cv, x] = B.tela(128, 256);
    const img = x.createImageData(128, 256);
    for (let j = 0; j < 256; j++) for (let i = 0; i < 128; i++) {
      const u = (i - 64) / 64, v = j / 256, larg = 0.18 + v * 0.75, k = Math.max(0, 1 - Math.abs(u) / larg), f = Math.pow(k, 1.6) * Math.pow(1 - v, 1.3) * (v < 0.04 ? v / 0.04 : 1);
      const p = (j * 128 + i) * 4; img.data[p] = 255; img.data[p + 1] = 206; img.data[p + 2] = 150; img.data[p + 3] = Math.min(255, f * 255);
    }
    x.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(cv);
    matVentaglio = new T.MeshBasicMaterial({ map: t, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 });
    B.Moderno.aloni.push(matVentaglio);
    return matVentaglio;
  }
  function lavaMuro(g, x, ytop, z, h, ry) {
    const m = new T.Mesh(new T.PlaneGeometry(1.5, h), ventaglio()); m.position.set(x, ytop - h / 2, z); if (ry) m.rotation.y = ry;
    m.renderOrder = 4; m.castShadow = false; m.receiveShadow = false; m.userData.vivo = true;
    // la trasparenza degli edifici copia i materiali: la forza la rimetto io a ogni fotogramma (sera si', giorno no)
    m.onBeforeRender = () => { m.material.opacity = V.stato.sera * 0.85; };
    g.add(m); return m;
  }

  /* ---------- numero civico (texture piccola) ---------- */
  const texNum = {};
  function matNumero(n) {
    if (texNum[n]) return texNum[n];
    const [cv, x] = B.tela(128, 128); x.fillStyle = '#26272c'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#e9e6df'; x.font = '600 84px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 70);
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding;
    texNum[n] = new T.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.6, envMap: V.ENV }); V.fisici.push(texNum[n]); return texNum[n];
  }

  /* ---------- finestra completa: telaio di alluminio che sporge, davanzale, vetro con la stanza ---------- */
  // facciata che guarda +z alla profondita' zf; per i fianchi si usa ry (+PI/2 = guarda +x)
  function finestra(g, F, x, y, zf, w, h, o) {
    o = o || {};
    const ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry), sp = o.sporge || 0.16, tel = o.telaio || 0.07;
    // punto locale (lx lungo la facciata, lz fuori dalla facciata) -> coordinate del gruppo
    const P = (lx, lz) => [x + lx * c + lz * s, z0(lx, lz)];
    function z0(lx, lz) { return zf + (-lx * s + lz * c); }
    const pezzo = (ww, hh, dd, lx, ly, lz) => { const p = P(lx, lz); box(g, MAT.alluminio(), ww, hh, dd, p[0], ly, p[1], { ry, cast: false }); };
    // cornice scatolata
    pezzo(w + tel * 2, tel, sp, 0, y + h / 2 + tel / 2, sp / 2);
    pezzo(w + tel * 2, tel, sp, 0, y - h / 2 - tel / 2, sp / 2);
    pezzo(tel, h, sp, -w / 2 - tel / 2, y, sp / 2);
    pezzo(tel, h, sp, w / 2 + tel / 2, y, sp / 2);
    // montanti interni (vetrate grandi a piu' ante)
    const ante = o.ante || Math.max(1, Math.round(w / 1.5));
    for (let i = 1; i < ante; i++) pezzo(0.045, h, 0.06, -w / 2 + i * w / ante, y, 0.04);
    if (o.traverso) pezzo(w, 0.045, 0.06, 0, y - h / 2 + o.traverso, 0.04);
    // davanzale di granito sotto le finestre alte
    if (!o.aTerra) { const p = P(0, 0.1); box(g, MAT.granito(), w + 0.24, 0.05, 0.22, p[0], y - h / 2 - tel - 0.025, p[1], { ry, metri: [1, 1] }); }
    // il vetro con la stanza (appena davanti al muro: il telaio lo incornicia)
    const pv = P(0, 0.012);
    F.aggiungi(pv[0], y, pv[1], w, h, ry, { accesa: o.accesa, pavimento: o.aTerra ? 0.03 : (o.pavimento || 0.95), profondita: o.profondita, tenda: o.tenda, tapparella: o.tapparella });
  }

  /* ---------- erba ornamentale (graminacee): ciuffi di lame sottili ---------- */
  let geoCiuffo = null;
  function ciuffo() {
    if (geoCiuffo) return geoCiuffo;
    const parti = [];
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * PI * 2, l = new T.ConeGeometry(0.035, 0.55 + (i % 3) * 0.12, 3);
      l.translate(0, 0.3, 0); l.rotateZ(0.25 + (i % 2) * 0.12); l.rotateY(a); parti.push(l);
    }
    geoCiuffo = unisci(parti); return geoCiuffo;
  }
  function unisci(geos) {
    let nv = 0, ni = 0; geos.forEach(q => { const g2 = q.index ? q : q; nv += g2.attributes.position.count; ni += g2.index ? g2.index.count : g2.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = []; let o = 0;
    geos.forEach(q => { pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); if (q.attributes.uv) uv.set(q.attributes.uv.array, o * 2); if (q.index) q.index.array.forEach(i => idx.push(i + o)); else for (let i = 0; i < q.attributes.position.count; i++) idx.push(i + o); o += q.attributes.position.count; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
  }
  function aiuola(g, x, z, w, d, rng) {
    box(g, MAT.cemento('#dcd8d0'), w, 0.42, d, x, 0.21, z, { metri: [2.4, 2.4] });
    box(g, MAT.terra(), w - 0.12, 0.02, d - 0.12, x, 0.42, z, { cast: false });
    const n = Math.max(2, Math.round(w / 0.36));
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(ciuffo(), MAT.foglia(i % 3 === 0 ? '#7d8a4c' : i % 3 === 1 ? '#5f7540' : '#a39a62'));
      m.position.set(x - w / 2 + (i + 0.5) / n * w + (rng() - 0.5) * 0.1, 0.42, z + (rng() - 0.5) * (d - 0.25));
      m.rotation.y = rng() * 6; const s = 0.8 + rng() * 0.5; m.scale.set(s, s * (0.9 + rng() * 0.4), s); m.castShadow = true; m.receiveShadow = false; g.add(m);
    }
  }
  // lampioncino basso da giardino (alluminio scuro, luce che esce di lato)
  function paletto(g, x, z) {
    box(g, MAT.alluminio(), 0.12, 0.62, 0.12, x, 0.31, z);
    box(g, MAT.led('#ffd9a0', 1.4), 0.125, 0.06, 0.125, x, 0.5, z, { cast: false });
  }

  /* ---------- pannelli solari sul tetto ---------- */
  function solari(g, x0, x1, z0, z1, y) {
    const pw = 1.0, pd = 1.62, inc = 0.18;
    const nx = Math.floor((x1 - x0) / (pw + 0.06)), nz = Math.floor((z1 - z0) / (pd * Math.cos(inc) + 0.5));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const px = x0 + (i + 0.5) * (x1 - x0) / nx, pz = z0 + (j + 0.5) * (z1 - z0) / nz;
      const p = box(g, MAT.solare(), pw, 0.04, pd, px, y + 0.3, pz, { rx: -inc, metri: [1.0, 1.62] });
      // UV del pannello: una cella intera per pannello
      const uv = p.geometry.attributes.uv, pos = p.geometry.attributes.position;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, pos.getX(k) / pw + 0.5, pos.getZ(k) / pd + 0.5);
      box(g, MAT.alluminioCh(), 0.04, 0.3, 0.04, px - pw / 2 + 0.06, y + 0.15, pz - pd * 0.4, { cast: false });
      box(g, MAT.alluminioCh(), 0.04, 0.3, 0.04, px + pw / 2 - 0.06, y + 0.15, pz - pd * 0.4, { cast: false });
    }
  }

  /* =====================================================================
     LA CASA
     ===================================================================== */
  const VARIANTI = [
    { terra: 'cemento', sopra: 'legno' },
    { terra: 'mattone', sopra: 'intonaco' },
    { terra: 'pietra', sopra: 'lamiera' },
    { terra: 'cemento', sopra: 'lamiera' },
    { terra: 'pietra', sopra: 'legno' }
  ];
  function tintaCalda(c, k) { const a = new T.Color(c), b = new T.Color('#f4f1ec'); a.lerp(b, k); return '#' + a.getHexString(); }

  function casa(g, o) {
    const rng = V.semi(seme(o)), w = o.w, d = o.d, zf = d / 2, villa = o.abitazione === 'villa';
    const v = VARIANTI[(o.casetta === 'casa_ada' ? 0 : o.casetta === 'casa_teo' ? 2 : ((seme(o) >>> 3) % VARIANTI.length))];
    const H0 = 0.22, H1 = 3.05, H2 = villa ? 3.0 : 2.9, H = H1 + H2, SP = 0.6;
    const px = o.porta || 0;
    const F = V.Finestre(seme(o) + 3);
    const tinta = tintaCalda(o.muro || '#e0dcd4', 0.72);
    const mTerra = v.terra === 'cemento' ? MAT.cemento(tinta) : v.terra === 'mattone' ? MAT.mattone() : MAT.pietra();
    const mSopra = v.sopra === 'legno' ? MAT.legno() : v.sopra === 'lamiera' ? MAT.lamiera() : MAT.intonaco('#f1eee8');

    // larghezza del volume di sopra: la villa lo tiene da un lato e lascia la terrazza dall'altro
    const ws = villa ? Math.round(w * 0.58 * 10) / 10 : w + 0.1, xs = villa ? -(w - ws) / 2 : 0;

    /* --- zoccolo e piano terra --- */
    box(g, MAT.granito(), w + 0.12, H0, d + 0.12, 0, H0 / 2, 0, { metri: [1, 1] });
    box(g, mTerra, w, H1 - H0, d, 0, H0 + (H1 - H0) / 2, 0);
    // soletta fra i piani (sottile, scura) che fa leggere i due volumi
    box(g, MAT.alluminio(), villa ? w + 0.04 : w + 0.06, 0.12, d + 0.04, 0, H1 - 0.02, 0, { cast: false });

    /* --- volume di sopra che sporge in avanti --- */
    box(g, mSopra, ws, H2, d + SP, xs, H1 + H2 / 2, SP / 2);
    const zs = zf + SP;   // facciata del piano di sopra
    // sottogronda di legno sotto la parte che sporge, coi faretti
    box(g, MAT.legno('#c79a6e'), ws - 0.02, 0.03, SP, xs, H1 - 0.005, zf + SP / 2, { cast: false, metri: [1.2, 2.4] });
    const nFar = Math.max(2, Math.round(ws / 1.3));
    for (let i = 0; i < nFar; i++) {
      const fx = xs - ws / 2 + (i + 0.5) * ws / nFar;
      cil(g, MAT.led('#ffe2b8', 1.6), 0.05, 0.05, 0.02, fx, H1 - 0.03, zf + SP * 0.45, 12, { cast: false });
      lavaMuro(g, fx, H1 - 0.05, zf + 0.02, 2.4);
    }
    // lamelle verticali davanti a una parte del piano di sopra (frangisole), solo sul legno
    const fW = villa ? ws - 0.5 : w - 0.6;
    if (v.sopra === 'legno') {
      const x0 = xs + ws / 2 - Math.min(1.5, ws * 0.35) - 0.2, x1 = xs + ws / 2 - 0.2;
      for (let lx = x0; lx <= x1 + 1e-3; lx += 0.14) box(g, MAT.legno('#d6ad80'), 0.045, H2 - 0.5, 0.14, lx, H1 + H2 / 2, zs + 0.07, { metri: [1.2, 2.4] });
    }

    /* --- copertura: copertina del parapetto, ghiaia, pannelli, lucernario --- */
    const cop = v.sopra === 'lamiera' ? MAT.alluminio() : MAT.alluminioCh();
    const yT = H;
    box(g, cop, ws + 0.12, 0.08, 0.16, xs, yT + 0.04, zs - 0.02, { cast: false });
    box(g, cop, ws + 0.12, 0.08, 0.16, xs, yT + 0.04, -zf + 0.06, { cast: false });
    box(g, cop, 0.16, 0.08, d + SP, xs - ws / 2 + 0.02, yT + 0.04, SP / 2, { cast: false });
    box(g, cop, 0.16, 0.08, d + SP, xs + ws / 2 - 0.02, yT + 0.04, SP / 2, { cast: false });
    box(g, MAT.ghiaia(), ws - 0.2, 0.02, d + SP - 0.26, xs, yT + 0.012, SP / 2, { cast: false, metri: [1.5, 1.5] });
    solari(g, xs - ws / 2 + 0.3, xs + ws / 2 - (villa ? 0.3 : 1.3), -zf + 0.35, zs - 0.4, yT - 0.04);
    if (!villa) {
      // lucernario e sfiati nell'angolo libero
      box(g, MAT.alluminio(), 0.9, 0.25, 0.9, xs + ws / 2 - 0.75, yT + 0.08, -zf + 1.0);
      box(g, MAT.vetroRinghiera(), 0.78, 0.02, 0.78, xs + ws / 2 - 0.75, yT + 0.21, -zf + 1.0, { cast: false });
    }
    cil(g, MAT.alluminioCh(), 0.06, 0.06, 0.55, xs + ws / 2 - 0.5, yT + 0.22, zs - 0.6, 10);
    cil(g, MAT.alluminioCh(), 0.09, 0.06, 0.05, xs + ws / 2 - 0.5, yT + 0.52, zs - 0.6, 10, { cast: false });

    /* --- pluviale e condizionatore sul fianco --- */
    const lato = px > 0 ? -1 : 1, xl = lato * (w / 2 + 0.07);
    cil(g, MAT.alluminio(), 0.045, 0.045, H - 0.1, xl, (H - 0.1) / 2 + 0.05, -zf + 0.25, 10);
    box(g, MAT.alluminio(), 0.14, 0.1, 0.2, xl - lato * 0.03, H - 0.05, -zf + 0.25, { cast: false });
    box(g, MAT.acciaioBianco(), 0.3, 0.55, 0.8, lato * (w / 2 + 0.17), 0.5, -zf + 1.2);
    cil(g, MAT.gomma(), 0.2, 0.2, 0.02, lato * (w / 2 + 0.33), 0.52, -zf + 1.2, 18, { rz: PI / 2, cast: false });

    /* --- piano terra: porta, vetro laterale, pensilina, numero, citofono, cassetta --- */
    // porta di legno a doghe verticali con il maniglione lungo
    const DW = 1.04, DH = 2.36;
    box(g, MAT.alluminio(), DW + 0.14, DH + 0.07, 0.12, px, H0 + DH / 2, zf + 0.04);
    box(g, MAT.legno('#8a5a3a'), DW, DH, 0.07, px, H0 + DH / 2, zf + 0.085, { metri: [0.7, 2.4] });
    box(g, MAT.cromo(), 0.035, 1.25, 0.035, px + DW / 2 - 0.16, H0 + 1.15, zf + 0.17, { cast: false });
    box(g, MAT.cromo(), 0.03, 0.03, 0.06, px + DW / 2 - 0.16, H0 + 0.62, zf + 0.14, { cast: false });
    box(g, MAT.cromo(), 0.03, 0.03, 0.06, px + DW / 2 - 0.16, H0 + 1.68, zf + 0.14, { cast: false });
    // vetro laterale (corridoio acceso)
    const sl = -Math.sign(px || 1) * (DW / 2 + 0.27) + px;
    finestra(g, F, sl, H0 + DH / 2, zf, 0.32, DH, { aTerra: true, ante: 1, tenda: 0, tapparella: 0, profondita: 2.2, sporge: 0.1, telaio: 0.05 });
    // gradino di granito e zerbino
    box(g, MAT.granito(), DW + 0.9, 0.12, 0.55, px, 0.06, zf + 0.3, { metri: [1, 1] });
    box(g, MAT.gomma(), 0.9, 0.015, 0.45, px, 0.128, zf + 0.3, { cast: false });
    // pensilina sottile sopra la porta (solo dove il piano di sopra non copre gia')
    if (villa && Math.abs(px - xs) > ws / 2 - 0.6) {
      box(g, MAT.alluminio(), 1.8, 0.08, 1.0, px, H0 + DH + 0.32, zf + 0.5);
      cil(g, MAT.led('#ffe2b8', 1.6), 0.05, 0.05, 0.02, px, H0 + DH + 0.27, zf + 0.6, 12, { cast: false });
      lavaMuro(g, px, H0 + DH + 0.25, zf + 0.02, 2.4);
    }
    // numero civico, citofono, cassetta delle lettere
    const nx = px - Math.sign(px || 1) * (DW / 2 + 0.62);
    { const n = new T.Mesh(new T.PlaneGeometry(0.2, 0.2), matNumero(1 + (seme(o) % 48))); n.position.set(nx, H0 + 1.75, zf + 0.012); g.add(n); }
    box(g, MAT.alluminioCh(), 0.12, 0.2, 0.03, nx, H0 + 1.32, zf + 0.015, { cast: false });
    box(g, MAT.led('#9fd0ff', 1), 0.05, 0.03, 0.005, nx, H0 + 1.38, zf + 0.032, { cast: false });
    box(g, MAT.alluminio(), 0.36, 0.42, 0.14, nx, H0 + 0.95, zf + 0.07);
    box(g, MAT.alluminioCh(), 0.26, 0.015, 0.01, nx, H0 + 1.08, zf + 0.145, { cast: false });
    // applique accanto alla porta
    B.Moderno.applique(g, px + Math.sign(px || 1) * (DW / 2 + 0.2), H0 + 1.9, zf + 0.01);

    // vetrate del piano terra: a sinistra e a destra della porta
    const libL = [-w / 2 + 0.3, Math.min(px - DW / 2 - 0.45, sl - 0.3)], libR = [Math.max(px + DW / 2 + 0.45, sl + 0.3), w / 2 - 0.3];
    [libL, libR].forEach((z0, i) => {
      // sul lato del numero civico lascio 0,5 m di muro pieno
      let a = z0[0], b = z0[1]; if (Math.abs(((a + b) / 2) - nx) < (b - a) / 2 + 0.3) { if (nx < px) b = Math.min(b, nx - 0.3); else a = Math.max(a, nx + 0.3); }
      const lw = b - a; if (lw < 0.55) return;
      finestra(g, F, (a + b) / 2, H0 + 1.25, zf, lw, 2.5, { aTerra: true, ante: Math.max(1, Math.round(lw / 1.3)), traverso: 2.1, profondita: 4.2, tapparella: 0 });
    });

    /* --- piano di sopra: finestre sulla facciata che sporge --- */
    const fy = H1 + 1.42;
    if (villa) {
      // grande vetrata d'angolo + finestra a nastro
      finestra(g, F, xs - 0.15, fy - 0.1, zs, ws - 1.0, 1.9, { ante: 3, pavimento: 0.5, profondita: 4.5, accesa: true });
    } else if (v.sopra === 'legno') {
      const fw = Math.max(1.0, w - 0.6 - Math.min(1.5, (w + 0.1) * 0.35) - 0.6);
      finestra(g, F, -w / 2 + 0.4 + fw / 2, fy, zs, fw, 1.55, { ante: Math.max(1, Math.round(fw / 1.4)), sporge: 0.3, telaio: 0.09, accesa: true });
    } else {
      const nf = w > 4.6 ? 2 : 1, fw = nf === 1 ? Math.min(2.6, w - 1.2) : (w - 1.6) / 2;
      for (let i = 0; i < nf; i++) finestra(g, F, nf === 1 ? 0 : (i === 0 ? -1 : 1) * (fw / 2 + 0.25), fy, zs, fw, 1.6, { ante: Math.max(1, Math.round(fw / 1.4)), sporge: 0.3, telaio: 0.09, accesa: i === 0 });
    }
    // fianchi: una finestra per piano su ogni lato, piu' una sul retro
    [-1, 1].forEach(s => {
      const xf = s * (villa ? (s < 0 ? (ws / 2 - xs * -1) : w / 2) : (w + 0.1) / 2), ry = s * PI / 2;
      const xSopra = villa ? (s < 0 ? xs - ws / 2 : xs + ws / 2) : s * (w + 0.1) / 2;
      if (!(villa && s > 0)) finestra(g, F, xSopra, fy, 0.2, 1.1, 1.4, { ry, profondita: 3 });
      finestra(g, F, s * w / 2, H0 + 1.35, -0.6, 0.9, 1.3, { ry, profondita: 3, pavimento: 1.0 });
      void xf;
    });
    finestra(g, F, xs + ws * 0.15, fy, -zf, 1.3, 1.3, { ry: PI, profondita: 3 });

    /* --- villa: terrazza sul piano terra col parapetto di vetro e la pergola --- */
    if (villa) {
      const tx0 = xs + ws / 2, tx1 = w / 2, tw = tx1 - tx0, tcx = (tx0 + tx1) / 2;
      // pavimento della terrazza (doghe) sopra il piano terra
      box(g, MAT.legno('#b38a64'), tw - 0.05, 0.05, d - 0.1, tcx, H1 + 0.06, 0, { cast: false, metri: [1.2, 2.4] });
      // copertina del bordo e parapetto di vetro sui due lati liberi
      box(g, MAT.alluminioCh(), tw + 0.05, 0.08, 0.14, tcx, H1 + 0.09, zf - 0.02, { cast: false });
      box(g, MAT.alluminioCh(), 0.14, 0.08, d, tx1 - 0.02, H1 + 0.09, 0, { cast: false });
      box(g, MAT.vetroRinghiera(), tw - 0.1, 1.0, 0.03, tcx, H1 + 0.62, zf - 0.08, { cast: false });
      box(g, MAT.vetroRinghiera(), 0.03, 1.0, d - 0.2, tx1 - 0.08, H1 + 0.62, 0, { cast: false });
      box(g, MAT.acciaio(), tw - 0.1, 0.04, 0.05, tcx, H1 + 1.13, zf - 0.08, { cast: false });
      box(g, MAT.acciaio(), 0.05, 0.04, d - 0.2, tx1 - 0.08, H1 + 1.13, 0, { cast: false });
      // pergola: due travi e le lamelle sopra
      const ph = H1 + 2.5;
      [[tx1 - 0.25, zf - 0.3], [tx1 - 0.25, -zf + 0.6]].forEach(q => box(g, MAT.alluminio(), 0.1, 2.4, 0.1, q[0], H1 + 1.25, q[1]));
      box(g, MAT.alluminio(), 0.12, 0.16, d - 0.6, tx1 - 0.25, ph, 0.15);
      for (let z = -zf + 0.6; z <= zf - 0.3 + 1e-3; z += 0.32) box(g, MAT.alluminio(), tw - 0.2, 0.14, 0.05, tcx - 0.05, ph + 0.15, z);
      // porta-finestra sulla terrazza (dal volume di sopra)
      finestra(g, F, tx0 + 0.012, H1 + 1.25, 0, Math.min(2.4, d - 1.6), 2.3, { ry: PI / 2, aTerra: true, ante: 2, profondita: 4 });
      // vasi grandi con alberelli sulla terrazza
      [[tx1 - 0.55, zf - 0.6], [tcx - 0.5, -zf + 0.6]].forEach(q => {
        box(g, MAT.cemento('#5d5a56'), 0.55, 0.6, 0.55, q[0], H1 + 0.38, q[1], { metri: [2.4, 2.4] });
        const c = B.PM.cespuglio(3); c.position.set(q[0], H1 + 0.7, q[1]); c.scale.setScalar(0.62); g.add(c);
      });
      // la piscina e le siepi le mette terreni.js
    }

    /* --- giardinetto davanti: aiuole basse con le graminacee e i lampioncini --- */
    const aW = (w / 2 - 0.25) - (px + DW / 2 + 0.5);
    if (aW > 0.6) aiuola(g, px + DW / 2 + 0.5 + aW / 2, zf + 0.34, aW, 0.46, rng);
    const bW = (px - DW / 2 - 0.5) - (-w / 2 + 0.25);
    if (bW > 0.6 && Math.abs(nx - px) < 1e3) aiuola(g, -w / 2 + 0.25 + bW / 2, zf + 0.34, bW, 0.46, rng);
    paletto(g, px - (DW / 2 + 0.34) * Math.sign(px || 1) * -1, zf + 0.62);

    if (!F.vuoto()) g.add(F.mesh());
    // i pezzi fermi della casa uniti per materiale (le case dei lotti nascono dopo l'unione della piazza)
    if (B.unisciStatici) try { B.unisciStatici(g, {}); } catch (e) { /* resta com'e': solo piu' lenta */ }
    return { alto: H };
  }

  // sostituisce la casa moderna semplice (stile-moderno.js) per tutte le abitazioni
  B.Moderno.casaSemplice = B.Moderno.casa;
  B.Moderno.casa = casa;
  if (B.casaMedievale) B.casaMedievale = function (g, o) { casa(g, o); };
  B.CaseVere = { casa, finestra, aiuola };
})();
