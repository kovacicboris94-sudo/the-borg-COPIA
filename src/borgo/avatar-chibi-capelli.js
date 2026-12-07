/* =====================================================================
   THE BORG - LE PETTINATURE DELL'AVATAR "CHIBI" (dicembre 2026)
   Le 18 pettinature di CONFIG.avatar.stili, modellate con gli attrezzi di B.ChibiLook (calotta, ciocca, strato, sfera).
   L'indice e' quello dell'editor. 'ribelle' = i capelli del modello originale di Boris.
   Angoli: az 0 = davanti, 90 = sinistra dell'avatar, 180 = dietro; el 90 = cima della testa, 0 = altezza delle orecchie.
   Misure del corpo utili: spalle a y ~1,0 (x fino a 0,45), cappuccio della felpa dietro il collo (y 0,95-1,15, z fino a -0,25).
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, K = B.ChibiLook, S = K.STILI, { bozzi, calotta, ciocca, cio, strato, sfera, pT, attaccatura, mix, liscio, V3, C, seme } = K;
  const PI = Math.PI;

  /* frangia: ciocche che scendono sulla fronte da una riga (az della riga), fino a el "fine" */
  function frangia(G, o) {
    strato(G, Object.assign({ n: 9, az0: -46, az1: 46, elR: 70, elT: 40, suR: 0.03, suT: 0.035, gobba: 0.03, w: 0.12, d: 0.035, giro: 0, seme: 11, var: 0.3, punta: 0.2, coda: 0.5 }, o));
  }
  /* ciocche che dalla cima scendono verso l'attaccatura tutt'attorno (danno il "pettinato" sopra la calotta) */
  function giro(G, o) {
    strato(G, Object.assign({ n: 14, az0: -168, az1: 168, elR: 74, elT: az => attaccatura(az) + 6, suR: 0.03, suT: 0.028, gobba: 0.025, w: 0.17, d: 0.035, giro: 0, seme: 21, var: 0.3, punta: 0.4 }, o));
  }
  /* capelli che pendono (lunghi): da attorno alla testa giu' fino a y "fino". Restano dietro le spalle se |az| > 75 */
  function pendenti(G, o) {
    const rnd = seme(o.seme || 31), n = o.n, va = o.var === undefined ? 0.3 : o.var;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), az = mix(o.az0, o.az1, f) + (rnd() - 0.5) * va * (o.az1 - o.az0) / n, k = 1 + (rnd() - 0.5) * va, aa = Math.abs(az);
      if (o.salta && aa < o.salta) continue;
      const fr = 1 - liscio((aa - 40) / 50), p0 = pT(az, o.elR || 62, 0.03), p1 = pT(az, 18, 0.045 + (o.gonfio || 0) + 0.03 * fr), p2 = pT(az, -18, 0.06 + (o.gonfio || 0) * 1.3 + 0.07 * fr);
      const fino = (o.fino + (rnd() - 0.5) * 0.06) - (o.scala ? o.scala(az) : 0), dietro = aa > 75;
      // dove pende: i lati vanno dietro le spalle, il davanti resta davanti; un po' di onda se o.onde
      const out = new V3(p2.x - C[0], 0, p2.z - C[2]).normalize(), r0 = Math.hypot(p2.x - C[0], p2.z - C[2]);
      const pts = [p0, p1, p2], N = 4;
      for (let j = 1; j <= N; j++) {
        const u = j / N, y = mix(p2.y, fino, u), r = r0 + (o.apre || 0.05) * u + (dietro ? 0.02 : 0.03) * Math.sin(PI * u);
        let x = C[0] + out.x * r, z = C[2] + out.z * r;
        if (dietro && Math.abs(x) > 0.2) { const t = liscio(u * 1.5); x = mix(x, Math.sign(x) * 0.2, t * 0.6); z = mix(z, Math.min(z, -0.26), t); }
        if (o.onde) { const w = Math.sin(u * PI * 2.2 + i) * o.onde; x += out.z * w; z -= out.x * w; }
        pts.push(new V3(x, y, z));
      }
      ciocca(G, pts, { seg: 14, lati: 8, w: (o.w || 0.12) * k, d: o.d || 0.035, dg: o.dg || 0.02, radice: 0.7, punta: o.punta === undefined ? 0.25 : o.punta, coda: o.coda || 0.7, ombra: 0.35, rot: (rnd() - 0.5) * 30 });
    }
  }
  /* coda / codino: da un punto della testa, una ciocca grossa che pende (mossa da o.su per l'altezza) */
  function coda(G, attacco, pts, o) {
    const pa = pT(attacco[0], attacco[1], attacco[2] || 0.03);
    // elastico
    sfera(G, pa, [o.el || 0.05, o.el || 0.05, o.el || 0.05], { ombra: 0.1, luce: -0.25, seg: 10, anelli: 6 });
    const rnd = seme(o.seme || 51), n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const dx = (rnd() - 0.5) * 0.06, dz = (rnd() - 0.5) * 0.06;
      ciocca(G, [pa].concat(pts.map((p, j) => new V3(p[0] + dx * (j + 1) / pts.length, p[1], p[2] + dz * (j + 1) / pts.length))), Object.assign({ seg: 14, lati: 9, w: 0.15, d: 0.06, dg: 0.05, radice: 0.6, punta: 0.15, coda: 0.45, ombra: 0.25, su: new V3(pa.x - C[0], 0, pa.z - C[2]).normalize(), rot: (rnd() - 0.5) * 50 }, o.ciocca || {}));
    }
  }
  /* treccia: mezze sfere alternate lungo una curva */
  function treccia(G, pts, o) {
    const curva = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new V3(p[0], p[1], p[2]))), n = o.n || 9, q = new THREE.Quaternion(), su = new V3(0, 1, 0), dir = new V3();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, p = curva.getPointAt(u); curva.getTangentAt(u, dir); q.setFromUnitVectors(su, dir);
      const lato = new V3(i % 2 ? 1 : -1, 0, 0).applyQuaternion(q).multiplyScalar(o.r * 0.32), r = o.r * (1 - 0.35 * u);
      const q2 = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), (i % 2 ? 1 : -1) * 0.5); q2.premultiply(q);
      sfera(G, p.clone().add(lato), [r * 0.95, r * 1.35 * (o.lungo || 1), r * 0.8], { q: q2, ombra: 0.35, seg: 10, anelli: 7 });
    }
  }

  S[0] = 'ribelle';
  // quanto sporgono sopra la cute (i cappelli si allargano di tanto)
  [0.1, 0.06, 0.07, 0.06, 0.04, 0.05, 0.13, 0.08, 0.04, 0.02, 0.04, 0.07, 0.012, 0.04, 0.1, 0.09, 0.2, 0.08].forEach((v, i) => { K.VOLUME[i] = v; });

  /* 1 CORTO: taglio corto ordinato, riga a lato e ciuffo pettinato verso destra */
  S[1] = G => {
    calotta(G, { sp: (az, t) => 0.032 + 0.018 * Math.sin(t * 2.8), giu: az => Math.abs(az) < 40 ? 0 : 7, solchi: 24, fondo: 0.35, giro: 25 });
    giro(G, { n: 13, az0: -170, az1: 170, elR: 66, suR: 0.04, suT: 0.03, gobba: 0.03, w: 0.19, d: 0.04, elT: az => attaccatura(az) + (Math.abs(az) < 40 ? 6 : -2) });
    strato(G, { n: 7, az0: -50, az1: 62, elR: 80, elT: 34, suR: 0.05, suT: 0.036, gobba: 0.045, w: 0.16, d: 0.045, giro: -22, seme: 5, var: 0.25, punta: 0.45 });
    strato(G, { n: 6, az0: -160, az1: 160, elR: 86, elT: 58, suR: 0.05, suT: 0.05, gobba: 0.025, w: 0.22, d: 0.045, giro: 30, seme: 9 });
  };

  /* 2 CASCHETTO: bob alla mascella, frangia dritta */
  S[2] = G => {
    calotta(G, { sp: (az, t) => 0.04 + 0.02 * Math.sin(t * 2.6), giu: () => 2, solchi: 28, fondo: 0.25 });
    strato(G, { n: 22, az0: -175, az1: 175, elR: 70, elT: -28, suR: 0.035, suT: 0.085, gobba: 0.03, w: 0.16, d: 0.04, dg: 0.03, seme: 41, var: 0.2, punta: 0.35, coda: 0.6,
      elT: az => Math.abs(az) < 50 ? 99 : -30 + 8 * liscio((Math.abs(az) - 120) / 60) });
    frangia(G, { n: 11, az0: -54, az1: 54, elR: 76, elT: 34, suT: 0.04, w: 0.12, punta: 0.1, coda: 0.65 });
    strato(G, { n: 6, az0: -160, az1: 160, elR: 88, elT: 62, suR: 0.05, suT: 0.06, gobba: 0.02, w: 0.24, d: 0.05, seme: 3 });
  };

  /* 3 LUNGO: capelli lunghi lisci fino a meta' schiena, riga in mezzo */
  S[3] = G => {
    calotta(G, { sp: (az, t) => 0.035 + 0.015 * Math.sin(t * 2.6), giu: () => 3, solchi: 30, fondo: 0.2, giro: 0 });
    // dalla riga in mezzo, ciocche che scendono ai lati della fronte
    strato(G, { n: 8, az0: 6, az1: 78, elR: 86, elT: 26, suR: 0.04, suT: 0.05, gobba: 0.03, w: 0.16, d: 0.04, seme: 61, var: 0.2, punta: 0.3, giro: 22 });
    strato(G, { n: 8, az0: -6, az1: -78, elR: 86, elT: 26, suR: 0.04, suT: 0.05, gobba: 0.03, w: 0.16, d: 0.04, seme: 62, var: 0.2, punta: 0.3, giro: -22 });
    pendenti(G, { n: 16, az0: -168, az1: 168, fino: 0.6, w: 0.17, d: 0.045, seme: 63, scala: az => Math.abs(az) < 75 ? -0.14 : 0, salta: 55 });
    [1, -1].forEach(s => pendenti(G, { n: 3, az0: s * 58, az1: s * 80, fino: 0.86, w: 0.13, d: 0.035, seme: 64 + s, elR: 50, gonfio: 0.015 }));
  };

  /* 4 CODINO: corto e tirato indietro, codino basso sulla nuca */
  S[4] = G => {
    calotta(G, { sp: (az, t) => 0.03 + 0.012 * Math.sin(t * 2.8), giu: () => 2, solchi: 26, fondo: 0.3, giro: 0 });
    strato(G, { n: 14, az0: -150, az1: 150, elR: 40, elT: 30, suR: 0.03, suT: 0.035, gobba: 0.02, w: 0.16, d: 0.03, seme: 71, var: 0.2,
      elR: az => attaccatura(az) + 2, elT: az => Math.abs(az) < 60 ? 80 : mix(40, 5, liscio((Math.abs(az) - 60) / 100)), giro: 0 });
    frangia(G, { n: 4, az0: -50, az1: -20, elR: 78, elT: 40, w: 0.1, seme: 72 });
    coda(G, [180, 2, 0.03], [[0, 1.38, -0.4], [0, 1.25, -0.43], [0.01, 1.12, -0.42]], { n: 3, el: 0.045, ciocca: { w: 0.12, d: 0.045, dg: 0.04 } });
  };

  /* 5 DUE CODE: riga in mezzo, due code basse ai lati */
  S[5] = G => {
    calotta(G, { sp: (az, t) => 0.032 + 0.014 * Math.sin(t * 2.8), giu: () => 3, solchi: 26, fondo: 0.25 });
    strato(G, { n: 7, az0: 6, az1: 100, elR: 86, elT: 22, suR: 0.04, suT: 0.04, gobba: 0.02, w: 0.16, d: 0.03, seme: 83, var: 0.15, punta: 0.6, coda: 0.7, giro: 30 });
    strato(G, { n: 7, az0: -6, az1: -100, elR: 86, elT: 22, suR: 0.04, suT: 0.04, gobba: 0.02, w: 0.16, d: 0.03, seme: 84, var: 0.15, punta: 0.6, coda: 0.7, giro: -30 });
    frangia(G, { n: 8, az0: -44, az1: 44, elR: 80, elT: 38, w: 0.12, punta: 0.2, seme: 81 });
    [1, -1].forEach(s => {
      coda(G, [s * 112, 12, 0.04], [[s * 0.4, 1.38, -0.16], [s * 0.42, 1.22, -0.15], [s * 0.4, 1.05, -0.12], [s * 0.36, 0.9, -0.1]], { n: 4, el: 0.05, seme: 82 + s, ciocca: { w: 0.15, d: 0.06, dg: 0.055 } });
    });
  };

  /* 6 RICCI: massa di riccioli morbidi, qualche ricciolo che cade sulla fronte */
  S[6] = G => {
    calotta(G, { seg: 96, anelli: 30, sp: (az, t, el) => 0.07 + 0.035 * liscio(t * 1.4) * (1 - 0.4 * liscio((Math.abs(az) - 120) / 60)) + 0.04 * bozzi(az, el, 9), ao: (az, t, el) => -0.32 * (1 - bozzi(az, el, 9)), giu: () => 4, filo: 0.5 });
    const rnd = seme(92);
    for (let i = 0; i < 26; i++) {
      const az = rnd() * 330 - 165, el = attaccatura(az) + 6 + rnd() * 30;
      const c = pT(az, el, 0.085 + rnd() * 0.03), r = 0.045 + rnd() * 0.02; sfera(G, c, [r, r * 0.9, r], { ombra: 0.45, seg: 9, anelli: 6 });
    }
    for (let i = 0; i < 6; i++) { const az = -45 + i * 18 + (rnd() - 0.5) * 6, p = pT(az, 34 - rnd() * 6, 0.05); sfera(G, p, [0.04, 0.045, 0.035], { ombra: 0.4, seg: 8, anelli: 6 }); }
  };

  /* 7 A PUNTE: punte da cartone animato, all'indietro e verso fuori */
  S[7] = G => {
    calotta(G, { sp: (az, t) => 0.04, giu: () => 0, solchi: 20, fondo: 0.3 });
    const rnd = seme(101);
    for (let i = 0; i < 20; i++) {
      const az = -180 + i * 18 + (rnd() - 0.5) * 8, el = 48 + rnd() * 28, front = 1 - liscio((Math.abs(az) - 20) / 70);
      const p0 = pT(az, el, 0.02), out = new V3(p0.x - C[0], p0.y - C[1], p0.z - C[2]).normalize(), l = 0.2 + rnd() * 0.08;
      const tip = p0.clone().add(out.clone().multiplyScalar(l)).add(new V3(0, 0.06 + 0.06 * front, -0.12 * (1 - front) + 0.02));
      ciocca(G, [p0, p0.clone().lerp(tip, 0.5).add(out.clone().multiplyScalar(0.025)), tip], { seg: 8, lati: 7, w: 0.22, d: 0.075, dg: 0.055, radice: 1, punta: 0, coda: 0.1, ombra: 0.35 });
    }
    for (let i = 0; i < 6; i++) { const az = (rnd() - 0.5) * 30, p0 = pT(az, 86, 0.02), tip = p0.clone().add(new V3((rnd() - 0.5) * 0.1, 0.2, -0.08)); ciocca(G, [p0, p0.clone().lerp(tip, 0.5), tip], { seg: 6, lati: 7, w: 0.2, d: 0.07, dg: 0.07, su: new V3(0, 0, 1), radice: 1, punta: 0, coda: 0.1 }); }
    strato(G, { n: 16, az0: -170, az1: 170, elR: 55, elT: az => attaccatura(az) - 4, suR: 0.03, suT: 0.06, gobba: 0.03, w: 0.16, d: 0.05, seme: 102, punta: 0, coda: 0.2, radice: 1 });
    frangia(G, { n: 6, az0: -45, az1: 45, elR: 70, elT: 30, w: 0.13, d: 0.04, punta: 0, coda: 0.25, radice: 1, seme: 103, giro: -10 });
  };

  /* 8 PANINO: tutto raccolto in una crocchia in cima */
  S[8] = G => {
    calotta(G, { sp: (az, t) => 0.026 + 0.01 * t, giu: () => 3, solchi: 32, fondo: 0.4, giro: 0 });
    strato(G, { n: 18, az0: -175, az1: 175, elR: az => attaccatura(az) + 1, elT: 84, suR: 0.03, suT: 0.03, gobba: 0.012, w: 0.12, d: 0.022, seme: 111, var: 0.15, punta: 0.6, coda: 0.7 });
    const c = pT(-10, 78, 0.1); sfera(G, c, [0.14, 0.12, 0.14], { ombra: 0.4, seg: 14, anelli: 9 });
    // giri della crocchia
    for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; ciocca(G, [0, 1, 2, 3].map(j => { const b = a + j * 0.55, r = 0.12 - j * 0.01; return new V3(c.x + Math.cos(b) * r, c.y + 0.03 + j * 0.015, c.z + Math.sin(b) * r); }), { seg: 8, lati: 6, w: 0.08, d: 0.03, dg: 0.025, su: new V3(0, 1, 0), punta: 0.4 }); }
  };

  /* 9 CRESTA: lati rasati, cresta al centro */
  S[9] = G => {
    calotta(G, { sp: () => 0.008, giu: () => 0, solchi: 0, filo: 1 });
    for (let i = 0; i < 9; i++) {
      const el = 40 + i * 14, az = el > 90 ? 180 : 0, ee = el > 90 ? 180 - el : el, p0 = pT(az, ee, 0.005), out = new V3(0, p0.y - C[1], p0.z - C[2]).normalize();
      const tip = p0.clone().add(out.clone().multiplyScalar(0.17 + 0.05 * Math.sin(i / 8 * PI))).add(new V3(0, 0.02, -0.05));
      ciocca(G, [p0, p0.clone().lerp(tip, 0.5), tip], { seg: 7, lati: 7, w: 0.13, d: 0.09, dg: 0.09, su: new V3(1, 0, 0), radice: 1, punta: 0, coda: 0.2, ombra: 0.3 });
    }
  };

  /* 10 TRECCIA: tirati indietro, una treccia lunga dietro */
  S[10] = G => {
    calotta(G, { sp: (az, t) => 0.03 + 0.01 * Math.sin(t * 2.8), giu: () => 3, solchi: 30, fondo: 0.35 });
    strato(G, { n: 16, az0: -175, az1: 175, elR: az => attaccatura(az) + 3, elT: az => Math.abs(az) > 120 ? -8 : 60, suR: 0.03, suT: 0.04, gobba: 0.02, w: 0.14, d: 0.03, seme: 121, var: 0.2, punta: 0.6, coda: 0.7,
      giro: 0 });
    treccia(G, [[0, 1.36, -0.37], [0, 1.2, -0.37], [0, 1.0, -0.3], [0, 0.82, -0.24], [0, 0.66, -0.22]], { n: 11, r: 0.075 });
    const fine = new V3(0, 0.6, -0.22); sfera(G, fine, [0.045, 0.06, 0.045], { ombra: 0.2 });
    frangia(G, { n: 3, az0: -46, az1: -30, elR: 60, elT: 10, w: 0.06, d: 0.02, seme: 122, cade: 0.08 });
  };

  /* 11 ONDE: capelli mossi alle spalle */
  S[11] = G => {
    calotta(G, { sp: (az, t) => 0.04 + 0.02 * Math.sin(t * 2.6), giu: () => 3, solchi: 26, fondo: 0.3, giro: 30 });
    strato(G, { n: 7, az0: -14, az1: -78, elR: 86, elT: 32, suR: 0.045, suT: 0.06, gobba: 0.04, w: 0.17, d: 0.045, seme: 131, giro: -24, punta: 0.3 });
    strato(G, { n: 7, az0: 14, az1: 78, elR: 86, elT: 32, suR: 0.045, suT: 0.06, gobba: 0.04, w: 0.17, d: 0.045, seme: 132, giro: 24, punta: 0.3 });
    pendenti(G, { n: 17, az0: -168, az1: 168, fino: 0.88, w: 0.17, d: 0.045, seme: 133, onde: 0.035, gonfio: 0.02, apre: 0.08, punta: 0.5, salta: 56 });
    [1, -1].forEach(s => pendenti(G, { n: 3, az0: s * 58, az1: s * 82, fino: 0.95, w: 0.14, d: 0.04, seme: 134 + s, elR: 52, gonfio: 0.02, onde: 0.03, punta: 0.5 }));
  };

  /* 12 RASATO: rasato corto (quasi pelle) */
  S[12] = G => {
    calotta(G, { sp: () => 0.009, giu: () => 0, solchi: 0, filo: 1, seg: 48, anelli: 12 });
  };

  /* 13 CODA ALTA: tutti tirati su in una coda alta */
  S[13] = G => {
    calotta(G, { sp: (az, t) => 0.028 + 0.01 * t, giu: () => 3, solchi: 30, fondo: 0.4 });
    strato(G, { n: 18, az0: -175, az1: 175, elR: az => attaccatura(az) + 1, elT: az => Math.abs(az) > 120 ? 66 : 80, suR: 0.03, suT: 0.03, gobba: 0.015, w: 0.12, d: 0.024, seme: 141, var: 0.15, punta: 0.6, coda: 0.7,
      giro: 0 });
    coda(G, [180, 50, 0.04], [[0, 1.78, -0.42], [0, 1.66, -0.47], [0, 1.45, -0.47], [0, 1.2, -0.4], [0, 1.02, -0.32]], { n: 4, el: 0.055, seme: 142, ciocca: { w: 0.16, d: 0.065, dg: 0.055 } });
    [1, -1].forEach(s => strato(G, { n: 2, az0: s * 66, az1: s * 78, elR: 40, elT: 0, suR: 0.03, suT: 0.05, w: 0.06, d: 0.02, seme: 143 + s, cade: 0.05, punta: 0.2 }));
  };

  /* 14 CIUFFO: ciuffo alto davanti, lati corti */
  S[14] = G => {
    calotta(G, { sp: (az, t) => 0.024 + 0.012 * t, giu: () => 4, solchi: 26, fondo: 0.3 });
    strato(G, { n: 14, az0: -165, az1: 165, elR: 70, elT: az => attaccatura(az) + 2, suR: 0.035, suT: 0.022, gobba: 0.01, w: 0.17, d: 0.026, seme: 151 });
    const rnd = seme(152);
    for (let i = 0; i < 9; i++) {
      const a = -48 + i * 12, q = a / 48, x = Math.sin(a * PI / 180) * 0.3, h = 0.1 * (1 - q * q * 0.6);
      ciocca(G, [pT(a, 36, 0.01), pT(a * 1.05, 50, 0.07 + h * 0.4), pT(a * 1.08, 66, 0.08 + h * 0.6), pT(a * 1.05, 82, 0.05 + h * 0.3), pT(a * 0.5 + 180, 72, 0.02)],
        { seg: 16, lati: 9, w: 0.17, d: 0.07, dg: 0.04, radice: 0.9, punta: 0.6, coda: 0.75, ombra: 0.3, rot: (rnd() - 0.5) * 20 });
    }
  };

  /* 15 UNDERCUT: lati rasati, sopra lunghi pettinati di lato */
  S[15] = G => {
    calotta(G, { sp: () => 0.009, giu: () => 0, solchi: 0, filo: 1 });
    const rnd = seme(161);
    for (let i = 0; i < 13; i++) {
      const az = -150 + i * 25 + (rnd() - 0.5) * 8, f = Math.abs(az) < 60 ? 1 : 0.7;
      // dalla cima verso il lato destro dell'avatar (az -90), gonfi sopra
      const p0 = pT(az, 48, 0.005), p1 = pT(az, 70, 0.1 * f), p2 = pT(mix(az, -90, 0.3), 84, 0.13 * f), p3 = pT(mix(az, -90, 0.65), 66, 0.1), p4 = pT(mix(az, -90, 0.85), 44, 0.06);
      ciocca(G, [p0, p1, p2, p3, p4], { seg: 14, lati: 9, w: 0.26, d: 0.075, dg: 0.035, radice: 0.9, punta: 0.4, coda: 0.6, ombra: 0.35, rot: (rnd() - 0.5) * 20 });
    }
    strato(G, { n: 4, az0: -20, az1: 30, elR: 70, elT: 40, suR: 0.08, suT: 0.06, gobba: 0.04, w: 0.15, d: 0.05, giro: -45, seme: 162, punta: 0.3 });
  };

  /* 16 AFRO: grande e tondo, soffice */
  S[16] = G => {
    calotta(G, { seg: 110, anelli: 34, sp: (az, t, el) => 0.17 - 0.03 * liscio((Math.abs(az) - 140) / 40) - 0.1 * liscio((t - 0.78) / 0.22) * (1 - 0.6 * liscio((Math.abs(az) - 60) / 60)) + 0.03 * bozzi(az, el, 14) + 0.015 * bozzi(az + 40, el, 26),
      ao: (az, t, el) => -0.3 * (1 - bozzi(az, el, 14)) - 0.1 * (1 - bozzi(az + 40, el, 26)), giu: az => Math.abs(az) < 50 ? -2 : 6, filo: 0.25 });
  };

  /* 17 SPAZZOLA: corti, dritti in su (a spazzola), sopra piatti */
  S[17] = G => {
    calotta(G, { sp: (az, t) => 0.03 + 0.05 * liscio((1 - t) * 1.6), giu: () => 0, solchi: 40, fondo: 0.25, filo: 0.4 });
    const rnd = seme(181);
    for (let i = 0; i < 70; i++) {
      const az = rnd() * 360 - 180, el = 50 + rnd() * 40; if (el < attaccatura(az) + 10) continue;
      const p0 = pT(az, el, 0.04 + 0.04 * liscio((el - 50) / 30)), tip = new V3(p0.x * 1.05, p0.y + 0.07, p0.z * 1.05);
      ciocca(G, [p0, tip], { seg: 3, lati: 5, w: 0.06, d: 0.03, dg: 0.03, su: new V3(p0.x, 0, p0.z).normalize(), radice: 1, punta: 0, coda: 0.2, ombra: 0.4 });
    }
  };
})();
