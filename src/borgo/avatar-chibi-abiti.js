/* =====================================================================
   THE BORG - VESTITI, ACCESSORI E BARBE DELL'AVATAR "CHIBI" (dicembre 2026)
   ABITI[i] (indici di CONFIG.avatar.abiti): cappuccio (la felpa lo tiene; gli altri lo stringono in un colletto: morph del modello),
     manica / gamba (dove finiscono, 0 = spalla o anca, 9 = lunghi), motivo (disegno del tessuto, vedi materiale() in
     avatar-chibi-look.js), pezzi (forme in piu': falde del cappotto, gonna, spalline, corazza), attaccate alle ossa.
   ACCESSORI[i] (indici di CONFIG.avatar.accessori): pezzi (sulla testa o sul busto), taglio (cappelli: piano sopra cui i capelli
     non si disegnano, cosi' non bucano il cappello). vol = quanto i capelli scelti sporgono dalla testa: i cappelli si allargano.
   barba(n): 1 baffi, 2 pizzetto, 3 barba (gusci presi dalla pelle del viso del modello, staccati di poco).
   Misure del modello: testa centro (0, 1,44, 0,02), raggio ~0,3; occhi a x ±0,085, y 1,405; spalle y ~1,0; vita (orlo) y 0,645.
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3, K = B.ChibiLook, PI = Math.PI, { Geo, ciocca, sfera, pT, calotta, attaccatura, mix, liscio, V3, C, matCosa } = K;

  /* anello (lathe) da profilo [[r, y], ...] attorno all'asse y, con apertura (gradi davanti lasciati vuoti) */
  function tornio(G, prof, o) {
    o = o || {}; const S = o.seg || 32, ap = (o.apertura || 0) * PI / 180, cx = o.cx || 0, cz = o.cz || 0, righe = [];
    prof.forEach(([r, y, sh], i) => {
      const riga = [];
      for (let s = 0; s <= S; s++) { const a = ap / 2 + (PI * 2 - ap) * s / S; riga.push(G.v(cx + Math.sin(a) * r * (o.sx || 1), y, cz + Math.cos(a) * r * (o.sz || 1), sh === undefined ? 1 - 0.25 * i / (prof.length - 1) : sh)); }
      righe.push(riga);
    });
    for (let i = 0; i < righe.length - 1; i++) for (let s = 0; s < S; s++) { const a = righe[i][s], b = righe[i][s + 1], c = righe[i + 1][s], d = righe[i + 1][s + 1]; G.tri(a, c, b); G.tri(b, c, d); if (o.dueFacce) { G.tri(a, b, c); G.tri(b, d, c); } }
    if (!ap && o.chiudi) { const l = righe[righe.length - 1], y = prof[prof.length - 1][1], c = G.v(cx, y, cz, 1); for (let s = 0; s < S; s++) G.tri(l[s], l[s + 1], c); }
  }
  const mesh = (G, hex, lucido) => { const m = new T.Mesh(G.fine(), matCosa(hex, lucido)); m.castShadow = true; return m; };
  const mixC = (a, b, k) => B.mixa(a, b, k);

  /* ---------------------------------------------------- VESTITI */
  const ABITI = [
    /* 0 Giacca */            { motivo: 1, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.272, 0.66, 0.9], [0.285, 0.6, 0.85], [0.29, 0.54, 0.75]], { apertura: 50, dueFacce: true, cz: 0.02, sz: 0.85 }); at('bacino', mesh(G, mixC(p.giacca, '#000000', 0.08))); } },
    /* 1 Felpa */             { cappuccio: true, motivo: 0 },
    /* 2 Maglia */            { motivo: 2 },
    /* 3 Cappotto */          { motivo: 3, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.272, 0.66, 0.95], [0.29, 0.56, 0.9], [0.31, 0.44, 0.82], [0.33, 0.34, 0.72]], { apertura: 46, dueFacce: true, cz: 0.02, sz: 0.85 }); at('bacino', mesh(G, mixC(p.giacca, '#000000', 0.06))); } },
    /* 4 Tuta */              { motivo: 4 },
    /* 5 Vestito */           { motivo: 5, gamba: 0.02, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.25, 0.7, 1], [0.27, 0.62, 0.95], [0.33, 0.5, 0.88], [0.38, 0.4, 0.78], [0.385, 0.385, 0.6]], { seg: 40, dueFacce: true, cz: 0.02, sz: 0.86 }); at('bacino', mesh(G, p.giacca));
                                const F = new Geo(); tornio(F, [[0.26, 0.69], [0.265, 0.665]], { seg: 40, cz: 0.02, sz: 0.86 }); at('bacino', mesh(F, p.trim)); } },
    /* 6 Giubbotto */         { motivo: 6, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.13, 1.0, 0.8], [0.15, 1.06, 1], [0.13, 1.12, 0.9]], { seg: 28, apertura: 30, dueFacce: true, cz: -0.01 }); at('busto', mesh(G, p.giacca)); } },
    /* 7 Uniforme */          { motivo: 7, pezzi: (p, at) => { [1, -1].forEach(s => { const G = new Geo(); sfera(G, new V3(s * 0.3, 1.02, -0.01), [0.11, 0.025, 0.085], { ombra: 0.2 }); for (let i = 0; i < 5; i++) ciocca(G, [new V3(s * (0.36 + 0.012 * i), 1.0, -0.06 + i * 0.025), new V3(s * (0.4 + 0.012 * i), 0.94, -0.06 + i * 0.025)], { seg: 3, lati: 5, w: 0.012, d: 0.006, dg: 0.006, su: new V3(s, 0, 0), punta: 1 }); at('busto', mesh(G, p.trim, true)); }); } },
    /* 8 Maglietta */         { motivo: 8, manica: 0.36 },
    /* 9 Giacca di pelle */   { motivo: 9, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.14, 1.0, 0.8], [0.16, 1.05, 1]], { seg: 28, apertura: 70, dueFacce: true, cz: -0.01 }); at('busto', mesh(G, p.giacca)); } },
    /* 10 Camicia a quadri */ { motivo: 10, manica: 0.72, pezzi: (p, at) => { const G = new Geo(); tornio(G, [[0.125, 1.03, 0.85], [0.14, 1.07, 1]], { seg: 28, apertura: 40, dueFacce: true, cz: 0.0 }); at('busto', mesh(G, p.giacca)); } },
    /* 11 Cavaliere */        { motivo: 11, pezzi: (p, at) => {
                                [['bL', 1], ['bR', -1]].forEach(([o, s]) => { const G = new Geo(); for (let i = 0; i < 3; i++) sfera(G, new V3(s * (0.3 + i * 0.035), 1.04 - i * 0.05, -0.01), [0.12 - i * 0.012, 0.07, 0.12 - i * 0.012], { ombra: 0.3, seg: 14, anelli: 8 }); at(o, mesh(G, '#9da3b0', true)); });
                                const G = new Geo(); tornio(G, [[0.27, 0.68, 0.9], [0.29, 0.6, 0.85], [0.3, 0.5, 0.75]], { apertura: 40, dueFacce: true, cz: 0.02, sz: 0.85 }); at('bacino', mesh(G, p.giacca)); } }
  ];

  /* ---------------------------------------------------- ACCESSORI */
  // piano di taglio dei capelli: tutto quello sopra la linea che va da el "fronte" (davanti) a el "nuca" (dietro)
  function piano(elF, elD, su) { const a = pT(0, elF, su), b = pT(180, elD, su), n = new V3(0, b.z - a.z, -(b.y - a.y)).normalize(); if (n.y < 0) n.negate(); return [n.x, n.y, n.z, n.dot(a)]; }
  /* calotta-cappello: guscio da el fronte a el nuca, spessore th sopra i capelli */
  function cupola(G, elF, elD, su, o) {
    o = o || {}; const S = o.seg || 40, R = o.anelli || 12, righe = [];
    for (let r = 0; r <= R; r++) {
      const t = r / R, riga = [];
      for (let s = 0; s < S; s++) { const az = s / S * 360 - 180, e1 = mix(elF, elD, liscio(Math.abs(az) / 180)), el = 90 - (90 - e1) * t, p = pT(az, el, su * (o.gonfio ? 1 + o.gonfio * (1 - t) : 1)); riga.push(G.v(p.x, p.y + (o.alza || 0) * (1 - t), p.z, 1 - 0.25 * t)); }
      righe.push(riga);
    }
    const c = pT(0, 90, su * (o.gonfio ? 1 + o.gonfio : 1)), vc = G.v(c.x, c.y + (o.alza || 0), c.z, 1);
    for (let s = 0; s < S; s++) G.tri(vc, righe[1][(s + 1) % S], righe[1][s]);
    for (let r = 1; r < R; r++) for (let s = 0; s < S; s++) { const a = righe[r][s], b = righe[r][(s + 1) % S], cc = righe[r + 1][s], d = righe[r + 1][(s + 1) % S]; G.tri(a, b, cc); G.tri(b, d, cc); }
    return righe[R];
  }
  /* fascia attorno alla testa seguendo il bordo di una cupola */
  function fascia(G, elF, elD, su, alto, spess, o) {
    o = o || {}; const S = 44, a = [], b = [], c = [], d = [];
    for (let s = 0; s < S; s++) {
      const az = s / S * 360 - 180, e1 = mix(elF, elD, liscio(Math.abs(az) / 180)), p0 = pT(az, e1, su), p1 = pT(az, e1 + alto, su), q0 = pT(az, e1, su + spess), q1 = pT(az, e1 + alto, su + spess);
      a.push(G.v(p0.x, p0.y, p0.z, 0.7)); b.push(G.v(q0.x, q0.y, q0.z, 0.85)); c.push(G.v(q1.x, q1.y, q1.z, 1)); d.push(G.v(p1.x, p1.y, p1.z, 0.8));
    }
    for (let s = 0; s < S; s++) { const n = (s + 1) % S; [[a, b], [b, c], [c, d]].forEach(([u, v]) => { G.tri(u[s], v[s], u[n]); G.tri(u[n], v[s], v[n]); }); }
  }
  const sulCapo = (sc, G, hex, lucido) => { const m = mesh(G, hex, lucido); sc.add(m); return m; };

  const ACCESSORI = [
    /* 0 Molletta luna: una mezzaluna appoggiata sui capelli (in piano sulla superficie, non piu' sporgente in fuori) */
    { pezzi: (p, at, vol, sc) => {
      const sh = K.sopraCapelli(sc, 58, 42), c = pT(58, 42, sh === null ? vol + 0.03 : Math.max(0.02, sh + 0.004)), G = new Geo();
      const n = new V3(c.x - C[0], c.y - C[1], c.z - C[2]).normalize(), lato = new V3(0, 1, 0).cross(n).normalize(), su = n.clone().cross(lato).normalize();
      const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(lato, su, n));
      for (let i = 0; i <= 10; i++) { const a = -1.1 + i * 0.22, r = 0.05 * (1 - Math.abs(i - 5) / 7);
        sfera(G, c.clone().add(su.clone().multiplyScalar(Math.sin(a) * 0.06)).add(lato.clone().multiplyScalar(Math.cos(a) * 0.036 - 0.02)), [r * 0.55, r * 0.55, r * 0.35], { q, seg: 8, anelli: 5, ombra: 0.15 }); }
      sulCapo(sc, G, '#ffd86b', true); } },
    /* 1 Nessuno */ {},
    /* 2 Occhiali */ { pezzi: (p, at, vol, sc) => {
      const G = new Geo(), q = new T.Quaternion();
      [1, -1].forEach(s => { const c = new V3(s * 0.088, 1.405, 0.335); for (let i = 0; i < 24; i++) { const a0 = i / 24 * PI * 2, a1 = (i + 1) / 24 * PI * 2; ciocca(G, [new V3(c.x + Math.cos(a0) * 0.072, c.y + Math.sin(a0) * 0.066, c.z - 0.01 * Math.abs(Math.cos(a0))), new V3(c.x + Math.cos(a1) * 0.072, c.y + Math.sin(a1) * 0.066, c.z - 0.01 * Math.abs(Math.cos(a1)))], { seg: 1, lati: 6, w: 0.016, d: 0.008, dg: 0.008, su: new V3(0, 0, 1), radice: 1, punta: 1, coda: 1, ombra: 0 }); }
        ciocca(G, [new V3(s * 0.16, 1.42, 0.31), new V3(s * 0.27, 1.43, 0.18), new V3(s * 0.305, 1.42, 0.02)], { seg: 6, lati: 5, w: 0.014, d: 0.008, dg: 0.008, su: new V3(0, 1, 0), radice: 1, punta: 1, coda: 1, ombra: 0 }); });
      ciocca(G, [new V3(-0.02, 1.415, 0.345), new V3(0, 1.425, 0.35), new V3(0.02, 1.415, 0.345)], { seg: 4, lati: 5, w: 0.014, d: 0.008, dg: 0.008, su: new V3(0, 1, 0), radice: 1, punta: 1, coda: 1, ombra: 0 });
      sulCapo(sc, G, '#2a1a2e', true);
      const V = new Geo(); [1, -1].forEach(s => sfera(V, new V3(s * 0.088, 1.405, 0.33), [0.066, 0.06, 0.008], { seg: 16, anelli: 4, ombra: 0 })); const m = sulCapo(sc, V, '#bfe6ff'); m.material = new T.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, depthWrite: false }); m.material.userData.usaEGetta = true; } },
    /* 3 Berretto */ { taglio: vol => piano(46, 8, vol + 0.02), pezzi: (p, at, vol, sc) => {
      const G = new Geo(), su = vol + 0.035; cupola(G, 44, 6, su, { gonfio: 0.25, alza: 0.04 });
      for (let i = 0; i < 26; i++) { const az = i / 26 * 360 - 180; ciocca(G, [pT(az, mix(44, 6, liscio(Math.abs(az) / 180)) + 1, su + 0.012), pT(az, 80, su * 1.2)], { seg: 4, lati: 4, w: 0.02, d: 0.008, dg: 0.0, su: null, ombra: 0.2, luce: -0.15, radice: 1, punta: 1 }); }
      sulCapo(sc, G, p.giacca);
      const F = new Geo(); fascia(F, 44, 6, su - 0.005, 14, 0.035); sulCapo(sc, F, mixC(p.giacca, '#000000', 0.15));
      const P = new Geo(), t = pT(0, 90, su * 1.25); sfera(P, new V3(t.x, t.y + 0.07, t.z), 0.075, { seg: 12, anelli: 8, ombra: 0.3 }); for (let i = 0; i < 30; i++) { const a = i * 2.4, e = (i % 5) / 5 * PI - PI / 2; sfera(P, new V3(t.x + Math.cos(a) * Math.cos(e) * 0.07, t.y + 0.07 + Math.sin(e) * 0.07, t.z + Math.sin(a) * Math.cos(e) * 0.07), 0.02, { seg: 5, anelli: 4, ombra: 0.4 }); } sulCapo(sc, P, p.trim); } },
    /* 4 Sciarpa */ { pezzi: (p, at) => {
      const G = new Geo(); for (let i = 0; i < 3; i++) tornio(G, [[0.2, 1.02 + i * 0.045, 0.75], [0.215, 1.045 + i * 0.045, 1], [0.2, 1.07 + i * 0.045, 0.8]], { seg: 30, cz: -0.0, sx: 1 - i * 0.12, sz: 1.08 - i * 0.12 });
      ciocca(G, [new V3(0.11, 1.08, 0.18), new V3(0.13, 0.96, 0.24), new V3(0.14, 0.8, 0.24), new V3(0.145, 0.7, 0.23)], { seg: 8, lati: 6, w: 0.11, d: 0.022, dg: 0.022, su: new V3(0, 0, 1), radice: 1, punta: 1, coda: 1, ombra: 0.25 });
      for (let i = 0; i < 6; i++) ciocca(G, [new V3(0.1 + i * 0.018, 0.71, 0.235), new V3(0.1 + i * 0.018, 0.66, 0.235)], { seg: 2, lati: 4, w: 0.01, d: 0.005, dg: 0.005, su: new V3(0, 0, 1), punta: 1 });
      at('busto', mesh(G, p.trim));
      const R = new Geo(); for (let i = 0; i < 3; i++) tornio(R, [[0.212, 1.035 + i * 0.045], [0.216, 1.05 + i * 0.045]], { seg: 30, sx: 1 - i * 0.12, sz: 1.08 - i * 0.12 }); at('busto', mesh(R, mixC(p.trim, '#ffffff', 0.5))); } },
    /* 5 Cuffie */ { pezzi: (p, at, vol, sc) => {
      const G = new Geo(), su = vol + 0.04, pts = []; for (let i = 0; i <= 12; i++) { const az = 90 - i * 15; pts.push(pT(az >= 0 ? 90 : -90, 90 - Math.abs(az), su)); }
      const arco = []; for (let i = 0; i <= 14; i++) { const t = i / 14, az = t < 0.5 ? 90 : -90, el = t < 0.5 ? 8 + t * 2 * 82 : 90 - (t - 0.5) * 2 * 82; arco.push(pT(az, el, su)); }
      ciocca(G, arco, { seg: 24, lati: 8, w: 0.07, d: 0.02, dg: 0.02, su: new V3(0, 0, 1), radice: 1, punta: 1, coda: 1, ombra: 0.1 }); sulCapo(sc, G, '#2b2730', true);
      const Cf = new Geo(); [1, -1].forEach(s => { const c = pT(s * 90, 2, Math.max(0.035, vol * 0.6) + 0.03); sfera(Cf, c, [0.05, 0.1, 0.1], { seg: 16, anelli: 8, ombra: 0.25 }); }); sulCapo(sc, Cf, p.trim, true);
      const L = new Geo(); [1, -1].forEach(s => { const c = pT(s * 90, 2, Math.max(0.035, vol * 0.6) + 0.075); sfera(L, c, [0.012, 0.06, 0.06], { seg: 12, anelli: 4, ombra: 0 }); }); const ml = sulCapo(sc, L, '#7ad7ff'); ml.material = new T.MeshBasicMaterial({ color: 0x9be6ff }); ml.material.userData.usaEGetta = true; } },
    /* 6 Fiocco */ { pezzi: (p, at, vol, sc) => {
      const sh = K.sopraCapelli(sc, 38, 66), G = new Geo(), c = pT(38, 66, sh === null ? vol + 0.03 : Math.max(0.02, sh - 0.005)), n = new V3(c.x - C[0], c.y - C[1], c.z - C[2]).normalize(), lato = new V3(0, 1, 0).cross(n).normalize(), su = n.clone().cross(lato).normalize();
      [1, -1].forEach(s => sfera(G, c.clone().add(lato.clone().multiplyScalar(s * 0.075)), [0.07, 0.05, 0.035], { q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(lato, su, n)), ombra: 0.35, seg: 12, anelli: 7 }));
      [1, -1].forEach(s => ciocca(G, [c, c.clone().add(lato.clone().multiplyScalar(s * 0.04)).add(su.clone().multiplyScalar(-0.07)), c.clone().add(lato.clone().multiplyScalar(s * 0.06)).add(su.clone().multiplyScalar(-0.12))], { seg: 5, lati: 6, w: 0.05, d: 0.012, dg: 0.012, su: n, radice: 1, punta: 1, coda: 1 }));
      sfera(G, c, [0.03, 0.035, 0.03], { ombra: 0.2 }); sulCapo(sc, G, p.trim); } },
    /* 7 Orecchie gatto */ { pezzi: (p, at, vol, sc) => {
      [1, -1].forEach(s => { const G = new Geo(), b = pT(s * 42, 62, vol), n = new V3(b.x - C[0], b.y - C[1], b.z - C[2]).normalize(), t = b.clone().add(n.clone().multiplyScalar(0.16)).add(new V3(s * 0.02, 0.04, 0));
        ciocca(G, [b, b.clone().lerp(t, 0.5), t], { seg: 6, lati: 3, w: 0.2, d: 0.06, dg: 0.06, su: new V3(0, 0, 1), radice: 1, punta: 0, coda: 0, ombra: 0.2 }); sulCapo(sc, G, p.capelli);
        const I = new Geo(); ciocca(I, [b.clone().add(new V3(0, 0.005, 0.03)), b.clone().lerp(t, 0.5).add(new V3(0, 0, 0.035)), t.clone().add(new V3(0, -0.02, 0.025))], { seg: 5, lati: 3, w: 0.11, d: 0.01, dg: 0.01, su: new V3(0, 0, 1), radice: 1, punta: 0, coda: 0, ombra: 0 }); sulCapo(sc, I, '#f6a8bb'); }); } },
    /* 8 Cappello strega */ { taglio: vol => [0, 1, 0, pT(0, 90, vol + 0.03).y - 0.12], pezzi: (p, at, vol, sc) => {
      const G = new Geo(), su = vol + 0.03, b = pT(0, 90, su).y - 0.14, r0 = 0.36 + vol;
      tornio(G, [[r0 + 0.2, b - 0.005, 0.7], [r0 + 0.2, b + 0.01, 0.95], [r0, b + 0.02, 0.9], [r0 * 0.75, b + 0.16, 1], [r0 * 0.45, b + 0.32], [0.08, b + 0.46], [0.02, b + 0.52]], { seg: 40, cz: 0.01, chiudi: true, dueFacce: true });
      const m = sulCapo(sc, G, '#3a2a5c'); m.rotation.z = -0.08;
      const F = new Geo(); tornio(F, [[r0 * 0.99, b + 0.03], [r0 * 0.93, b + 0.075]], { seg: 40, cz: 0.01 }); const f = sulCapo(sc, F, p.trim); f.rotation.z = -0.08; } },
    /* 9 Corona */ { taglio: null, pezzi: (p, at, vol, sc) => {
      const G = new Geo(), y = pT(0, 90, vol).y - 0.05, r = 0.17 + vol * 0.4;
      tornio(G, [[r, y], [r * 1.02, y + 0.06]], { seg: 40, dueFacce: true, cz: 0.0 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.sin(a) * r * 1.02, z = Math.cos(a) * r * 1.02; ciocca(G, [new V3(x, y + 0.05, z), new V3(x * 1.03, y + 0.1, z * 1.03), new V3(x * 1.05, y + 0.14, z * 1.05)], { seg: 4, lati: 4, w: 0.07, d: 0.015, dg: 0.015, su: new V3(Math.sin(a), 0, Math.cos(a)), radice: 1, punta: 0, coda: 0 }); }
      sulCapo(sc, G, '#ffcc4d', true);
      const P = new Geo(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * PI * 2; sfera(P, new V3(Math.sin(a) * r * 1.03, y + 0.03, Math.cos(a) * r * 1.03), 0.018, { seg: 8, anelli: 5, ombra: 0.1 }); } const pm = sulCapo(sc, P, '#e05a6d', true); } },
    /* 10 Fascia */ { pezzi: (p, at, vol, sc) => { const G = new Geo(); fascia(G, 44, 30, vol + 0.012, 9, 0.02); sulCapo(sc, G, p.trim); } },
    /* 11 Ali */ { pezzi: (p, at) => {
      [1, -1].forEach(s => { const G = new Geo(); for (let i = 0; i < 7; i++) { const a = 0.55 + i * 0.17, l = 0.6 - i * 0.04, r = new V3(s * 0.07, 0.96, -0.2);
          ciocca(G, [r, new V3(s * (0.07 + Math.cos(a) * l * 0.45), 0.96 + Math.sin(a) * l * 0.5, -0.27), new V3(s * (0.07 + Math.cos(a) * l), 0.96 + Math.sin(a) * l * 1.05 - 0.04, -0.33)], { seg: 8, lati: 6, w: 0.13 - i * 0.008, d: 0.022, dg: 0.022, su: new V3(0, 0, -1), radice: 0.5, punta: 0.35, coda: 0.45, ombra: 0.25 }); }
        at('busto', mesh(G, '#f4f1ff')); }); } },
    /* 12 Cappellino */ { taglio: vol => piano(40, 2, vol + 0.03), pezzi: (p, at, vol, sc) => {
      const G = new Geo(), su = vol + 0.035; cupola(G, 38, 2, su, { gonfio: 0.15 }); sulCapo(sc, G, p.giacca);
      const V = new Geo(), a = pT(0, 38, su), pts = [], az0 = q => Math.atan2(q.x - C[0], q.z - C[2]) * 180 / PI;
      for (let i = 0; i <= 12; i++) { const az = -70 + i / 12 * 140, q = pT(az, mix(38, 30, Math.abs(az) / 70), su); pts.push(q); }
      const t = []; pts.forEach(q => { const o = new V3(q.x - C[0], 0, q.z - C[2]).normalize(); t.push(q.clone().add(o.multiplyScalar(0.17)).add(new V3(0, -0.07 - 0.03 * Math.pow(Math.abs(az0(q)) / 70, 2), 0))); });
      for (let i = 0; i < pts.length; i++) { const v0 = V.v(pts[i].x, pts[i].y, pts[i].z, 0.8), v1 = V.v(t[i].x, t[i].y, t[i].z, 1), v2 = V.v(pts[i].x, pts[i].y - 0.03, pts[i].z, 0.6), v3 = V.v(t[i].x, t[i].y - 0.022, t[i].z, 0.6); if (i) { const b = (i - 1) * 4; V.tri(b, v0, b + 1); V.tri(b + 1, v0, v1); V.tri(b + 2, b + 3, v2); V.tri(b + 3, v3, v2); V.tri(b + 1, v1, b + 3); V.tri(b + 3, v1, v3); } }
      sulCapo(sc, V, B.mixa(p.giacca, '#000000', 0.25));
      const Bt = new Geo(), tc = pT(0, 90, su * 1.15); sfera(Bt, tc, [0.025, 0.012, 0.025], { ombra: 0.1 }); sulCapo(sc, Bt, p.trim); } },
    /* 13 Cappello cowboy */ { taglio: vol => [0, 1, 0, pT(0, 46, vol + 0.03).y + 0.01], pezzi: (p, at, vol, sc) => {
      const G = new Geo(), su = vol + 0.03, b = pT(0, 46, su).y - 0.02, r0 = 0.34 + vol * 0.9;
      tornio(G, [[r0 + 0.24, b + 0.06, 0.75], [r0 + 0.2, b + 0.02, 0.85], [r0 + 0.04, b - 0.005, 0.95], [r0, b + 0.01, 0.9], [r0 * 0.96, b + 0.16, 1], [r0 * 0.86, b + 0.24], [r0 * 0.5, b + 0.255], [0.0, b + 0.22]], { seg: 44, cz: 0.0, sz: 1.1, dueFacce: true });
      sulCapo(sc, G, '#8a5a3a');
      const F = new Geo(); tornio(F, [[r0 * 0.995, b + 0.02], [r0 * 0.985, b + 0.065]], { seg: 44, sz: 1.1 }); sulCapo(sc, F, mixC(p.trim, '#2a1a2e', 0.4)); } }
  ];

  /* ---------------------------------------------------- BARBE */
  /* superficie del viso: per (x, y) la z davanti, presa dai vertici del modello (una volta sola) */
  let viso = null;
  function zViso(base, x, y) {
    if (!viso) {
      viso = new Float32Array(61 * 41).fill(-1); const P = base.geo.attributes.position;
      for (let i = 0; i < P.count; i++) { const gx = Math.round((P.getX(i) + 0.3) / 0.01), gy = Math.round((P.getY(i) - 1.1) / 0.01); if (gx < 0 || gx > 60 || gy < 0 || gy > 40) continue; const k = gy * 61 + gx; if (P.getZ(i) > viso[k]) viso[k] = P.getZ(i); }
    }
    const gx = Math.max(0, Math.min(60, Math.round((x + 0.3) / 0.01))), gy = Math.max(0, Math.min(40, Math.round((y - 1.1) / 0.01))); let z = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = Math.max(0, Math.min(40, gy + b)) * 61 + Math.max(0, Math.min(60, gx + a)); if (viso[k] > z) z = viso[k]; }
    return z;
  }
  const sulViso = (base, x, y, su) => new V3(x, y, zViso(base, x, y) + (su || 0.012));
  const geoBarba = {};
  function barba(n, base) {
    if (geoBarba[n] !== undefined) return geoBarba[n];
    const G = new Geo(), baffo = () => [1, -1].forEach(s => ciocca(G, [sulViso(base, s * 0.008, 1.33, 0.014), sulViso(base, s * 0.045, 1.328, 0.016), sulViso(base, s * 0.085, 1.305, 0.012), sulViso(base, s * 0.1, 1.285, 0.008)], { seg: 8, lati: 6, w: 0.032, d: 0.014, dg: 0.008, su: new V3(0, 0.3, 1), radice: 0.9, punta: 0.1, coda: 0.4, ombra: 0.2 }));
    if (n === 1) baffo();
    if (n === 2) { baffo(); ciocca(G, [sulViso(base, 0, 1.262, 0.01), sulViso(base, 0, 1.225, 0.02), sulViso(base, 0, 1.19, 0.02), new V3(0, 1.165, zViso(base, 0, 1.19) - 0.005)], { seg: 8, lati: 8, w: 0.075, d: 0.03, dg: 0.012, su: new V3(0, 0, 1), radice: 0.7, punta: 0.3, coda: 0.5, ombra: 0.2 }); }
    if (n === 3) {
      baffo();
      // guscio della barba: lungo la mascella, da un orecchio all'altro, sotto la bocca
      const S = 28, R = 7, righe = [];
      for (let r = 0; r <= R; r++) {
        const riga = [];
        for (let s = 0; s <= S; s++) {
          const u = s / S * 2 - 1, x = u * 0.255, top = 1.37 - 0.1 * (1 - u * u) * 0 + (Math.abs(u) < 0.45 ? -0.1 + 0.25 * Math.abs(u) * 0.0 : 0), yTop = Math.abs(u) < 0.42 ? 1.27 : mix(1.27, 1.39, liscio((Math.abs(u) - 0.42) / 0.4)), yBot = mix(1.165, 1.27, Math.pow(Math.abs(u), 2.2));
          const y = mix(yTop, yBot, r / R) - (r === R ? 0.02 : 0), z = zViso(base, x, Math.max(1.17, y)), gonf = 0.02 + 0.02 * Math.sin(PI * r / R) * (1 - Math.abs(u) * 0.5);
          riga.push(G.v(x * (1 + gonf), y, (z > -0.5 ? z : 0.1) + gonf - (r === R ? 0.03 : 0), 0.95 - 0.25 * r / R));
        }
        righe.push(riga);
      }
      for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) { const a = righe[r][s], b = righe[r][s + 1], c = righe[r + 1][s], d = righe[r + 1][s + 1]; G.tri(a, c, b); G.tri(b, c, d); }
    }
    return (geoBarba[n] = n ? G.fine() : null);
  }

  K.ABITI = ABITI; K.ACCESSORI = ACCESSORI; K.barba = barba;
})();
