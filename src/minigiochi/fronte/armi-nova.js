/* =====================================================================
   THE BORG - ZONA NOVA: le armi a energia (modelli in mano e a terra).
   Disegnate da codice con gli attrezzi di armi.js (stessa luce, stesse braccia
   del pupazzo in prima persona, stessa versione semplice per gli altri):
   corpi di polimero bianco o grafite, celle di energia al posto dei caricatori,
   emettitori ad anelli in punta e strisce di luce del colore del colpo.
   Nomi e forme nostri: nessuna arma di altri giochi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B && B.T, AR = B && B.FronteArmi, NV = B && B.FronteNova, PI = Math.PI;
  if (!AR || !AR.registra || !NV) return;
  const A = AR.attrezzi, { blocco, tubo, anello, profilo, sezione, olografico, cannocchiale, manoDestra, manoSinistra, mobile, scatto, fuori, grilletto, TIPI } = A;

  // materiali nuovi: [colore, trama (1 = polimero, 0 = metallo), quanto luccica]
  Object.assign(TIPI, {
    n_bianco: [0xe4e8ee, 0, 0.5], n_grigio: [0x9aa1ab, 0, 0.42], n_grafite: [0x2a2d34, 1, 0.38], n_scuro: [0x15161a, 1, 0.2], n_canna: [0x3b3f47, 0, 0.9],
    n_azzurro: [0x41e6ff, 1, 1.4], n_viola: [0xb45cff, 1, 1.4], n_verde: [0x7dff6a, 1, 1.3], n_oro: [0xffc23f, 1, 1.4], n_arancio: [0xff8a3d, 1, 1.4], n_rosa: [0xff4fb0, 1, 1.4], n_rosso: [0xff5a5a, 1, 1.4]
  });

  /* fucile componibile. c = {
       corpo: [z0, z1] castello, alto: altezza del castello, col: colore del corpo, sec: secondo colore, luce: colore delle strisce,
       canna: [z0, z1] (punta), rc: raggio canna, guardia: [z0, z1] astina, alette: quante alette di raffreddamento,
       cella: { z, h, w, d, curva } (la cella d'energia sotto), calcio: 'pieno' | 'scheletro' | 'corto' | null,
       mirino: 'olo' | 'lungo' | 'medio' | null, bocca: z della bocca, largo: canna larga (plasma), doppia: due canne sovrapposte } */
  function fucile(lo, c) {
    const g = new T.Group(), [z0, z1] = c.corpo, H = c.alto || 0.1, col = c.col, sec = c.sec || 'n_grafite', luce = c.luce;
    // castello: un profilo con lo scalino davanti e la parte alta inclinata
    profilo(g, [[z0, H * 0.55], [z0 + 0.06, H * 0.62], [z1 - 0.05, H * 0.62], [z1, H * 0.45], [z1, -H * 0.4], [z0 + 0.04, -H * 0.4], [z0, -H * 0.2]], 0.058, col);
    profilo(g, [[z0 + 0.02, H * 0.2], [z1 - 0.02, H * 0.2], [z1 - 0.02, -H * 0.1], [z0 + 0.02, -H * 0.1]], 0.064, sec, 0, 0.004);   // fascia scura sul fianco
    [-1, 1].forEach(s => blocco(g, 0.004, 0.008, (z1 - z0) * 0.7, luce, s * 0.033, H * 0.05, (z0 + z1) / 2));   // strisce di luce sui due lati
    // impugnatura e grilletto
    const zg = z1 - 0.12;
    profilo(g, [[zg - 0.04, -H * 0.38], [zg + 0.03, -H * 0.38], [zg + 0.09, -0.2], [zg + 0.07, -0.215], [zg + 0.02, -0.215], [zg - 0.03, -H * 0.5]], 0.044, 'n_scuro', 0, 0.01);
    grilletto(g, zg - 0.07, -H * 0.42, 0.022, 1.3);
    // astina con le alette e la canna con gli anelli dell'emettitore
    const [g0, g1] = c.guardia;
    sezione(g, 0.064, H * 0.95, 0.016, g0, g1, sec, 0.0);
    blocco(g, 0.004, 0.01, (g1 - g0) * 0.8, luce, 0.033, -H * 0.18, (g0 + g1) / 2); blocco(g, 0.004, 0.01, (g1 - g0) * 0.8, luce, -0.033, -H * 0.18, (g0 + g1) / 2);
    for (let k = 0; k < (c.alette || 0); k++) blocco(g, 0.07, 0.012, 0.01, 'n_grigio', 0, H * 0.47, g0 + 0.02 + k * (g1 - g0 - 0.04) / Math.max(1, (c.alette || 1) - 1));
    const [c0, c1] = c.canna, rc = c.rc || 0.013;
    tubo(g, rc, c1 - c0, 'n_canna', 0, 0.012, (c0 + c1) / 2, 10);
    if (c.doppia) tubo(g, rc * 0.8, (c1 - c0) * 0.9, 'n_canna', 0, -0.03, (c0 + c1) / 2 + (c1 - c0) * 0.05, 8);
    const nr = c.largo ? 4 : 3;
    for (let k = 0; k < nr; k++) anello(g, rc * (c.largo ? 2.2 : 1.7), 0.012, k === 1 ? luce : 'n_grafite', 0, 0.012, c0 + 0.02 + k * 0.03, 12);
    if (c.largo) { tubo(g, rc * 2.4, 0.05, 'n_grafite', 0, 0.012, c0 + 0.01, 12); tubo(g, rc * 1.4, 0.004, luce, 0, 0.012, c0 - 0.016, 10); }
    // la cella d'energia (si sfila in ricarica)
    const ce = c.cella, car = mobile(g, 'car');
    if (ce) {
      const m = blocco(car, ce.w || 0.034, ce.h, ce.d || 0.07, 'n_grafite', 0, -H * 0.4 - ce.h / 2, ce.z); if (ce.curva) m.rotation.x = ce.curva;
      const v = blocco(car, (ce.w || 0.034) + 0.004, ce.h * 0.55, 0.018, luce, 0, -H * 0.4 - ce.h * 0.5, ce.z); if (ce.curva) v.rotation.x = ce.curva;
    }
    // calcio
    if (c.calcio === 'pieno') profilo(g, [[z1, H * 0.5], [z1 + 0.22, H * 0.42], [z1 + 0.24, H * 0.3], [z1 + 0.24, -0.11], [z1 + 0.2, -0.12], [z1 + 0.04, -H * 0.3]], 0.05, col);
    else if (c.calcio === 'scheletro') profilo(g, [[z1, H * 0.45], [z1 + 0.24, H * 0.35], [z1 + 0.25, -0.1], [z1 + 0.21, -0.105], [z1 + 0.02, -H * 0.35]], 0.044, sec, 0, 0.008, [[z1 + 0.05, H * 0.18], [z1 + 0.2, H * 0.14], [z1 + 0.2, -0.07], [z1 + 0.06, -H * 0.15]]);
    else if (c.calcio === 'corto') profilo(g, [[z1, H * 0.4], [z1 + 0.12, H * 0.32], [z1 + 0.12, -0.06], [z1, -H * 0.3]], 0.046, sec);
    if (c.calcio) blocco(g, 0.05, 0.004, 0.06, luce, 0, H * 0.46, z1 + 0.08);
    // il carrello che arretra a ogni colpo (sopra il castello)
    const ot = mobile(g, 'ot'); blocco(ot, 0.05, 0.022, (z1 - z0) * 0.42, sec, 0, H * 0.62 + 0.011, z0 + (z1 - z0) * 0.62);
    // mirino
    const ym = H * 0.62 + 0.022;
    if (c.mirino === 'olo') olografico(g, ym, z0 + (z1 - z0) * 0.45, lo);
    else if (c.mirino === 'lungo') cannocchiale(g, ym + 0.04, z0 + (z1 - z0) * 0.4, 0.26, 0.022, lo);
    else if (c.mirino === 'medio') cannocchiale(g, ym + 0.032, z0 + (z1 - z0) * 0.42, 0.16, 0.019, lo);
    else { blocco(g, 0.01, 0.022, 0.01, 'n_scuro', 0, ym + 0.006, c0 + 0.06); blocco(g, 0.03, 0.02, 0.012, 'n_scuro', 0, ym + 0.006, z1 - 0.04); }
    if (!lo) { manoDestra(g, -0.13, zg + 0.03, 0.024); manoSinistra(mobile(g, 'sx'), -H * 0.48, (g0 + g1) / 2 + 0.02, 0.032); }
    const s = {}, k_ = c.rinculo || 0.05;
    return { root: g, bocca: c.bocca, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.07), r = fuori(i.ric); P_.ot.position.z = k * k_; P_.car.position.set(0, -r * 0.24, r * 0.04); P_.car.rotation.x = r * 0.12; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.22); P_.sx.rotation.x = r * 0.3; g.rotation.z = r * 0.2; } };
  }
  // pistola componibile: carrello, impugnatura, cella nell'impugnatura, emettitore o tamburo
  function pistola(lo, c) {
    const g = new T.Group(), luce = c.luce;
    const ot = mobile(g, 'ot');
    profilo(ot, [[-0.17, 0.045], [0.08, 0.045], [0.09, 0.03], [0.09, -0.004], [-0.17, -0.004]], 0.04, c.col, 0, 0.006);
    [-1, 1].forEach(s => blocco(ot, 0.004, 0.006, 0.14, luce, s * 0.021, 0.024, -0.05));
    if (c.tamburo) { tubo(g, 0.034, 0.07, 'n_grafite', 0, 0.006, 0.02, 10); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; tubo(g, 0.006, 0.072, luce, Math.cos(a) * 0.024, 0.006 + Math.sin(a) * 0.024, 0.02, 6); } }
    tubo(g, 0.011, 0.06, 'n_canna', 0, 0.02, -0.2, 8); anello(g, 0.017, 0.012, luce, 0, 0.02, -0.21, 10); anello(g, 0.017, 0.012, 'n_grafite', 0, 0.02, -0.19, 10);
    profilo(g, [[-0.15, -0.004], [0.08, -0.004], [0.1, -0.02], [0.088, -0.04], [0.118, -0.18], [0.1, -0.19], [0.04, -0.19], [0.01, -0.05], [-0.15, -0.03]], 0.034, c.sec || 'n_grafite', 0, 0.006);
    grilletto(g, -0.022, -0.032, 0.02, 1.3);
    const car = mobile(g, 'car'); blocco(car, 0.028, 0.13, 0.04, 'n_scuro', 0, -0.11, 0.072).rotation.x = -0.21; blocco(car, 0.03, 0.05, 0.02, luce, 0, -0.1, 0.05).rotation.x = -0.21;
    blocco(g, 0.008, 0.016, 0.01, 'n_scuro', 0, 0.056, -0.15); blocco(g, 0.026, 0.014, 0.01, 'n_scuro', 0, 0.056, 0.07);
    if (!lo) A.dueMani(g, -0.105, 0.067, 0.022);
    const s = {};
    return { root: g, bocca: -0.225, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.08), r = fuori(i.ric); P_.ot.position.z = c.tamburo ? k * 0.012 : k * 0.05; P_.car.position.set(0, -r * 0.2, r * 0.045); g.rotation.z = r * 0.4; P_.sx.position.set(-r * 0.05, -r * 0.14, r * 0.1); } };
  }

  const DIS = {
    lancia: lo => fucile(lo, { corpo: [-0.14, 0.16], alto: 0.1, col: 'n_bianco', luce: 'n_azzurro', guardia: [-0.42, -0.14], alette: 4, canna: [-0.68, -0.42], cella: { z: -0.06, h: 0.13, curva: 0.18 }, calcio: 'pieno', mirino: 'olo', bocca: -0.7 }),
    falce: lo => fucile(lo, { corpo: [-0.16, 0.16], alto: 0.11, col: 'n_grafite', sec: 'n_grigio', luce: 'n_viola', guardia: [-0.46, -0.16], alette: 6, canna: [-0.74, -0.46], cella: { z: -0.07, h: 0.12, curva: 0.1 }, calcio: 'scheletro', mirino: 'medio', bocca: -0.76 }),
    sciame: lo => fucile(lo, { corpo: [-0.1, 0.12], alto: 0.11, col: 'n_bianco', sec: 'n_grafite', luce: 'n_verde', guardia: [-0.28, -0.1], alette: 3, canna: [-0.42, -0.28], cella: { z: -0.03, h: 0.17, w: 0.03, d: 0.05 }, calcio: 'corto', mirino: 'olo', bocca: -0.44 }),
    ronzio: lo => fucile(lo, { corpo: [-0.12, 0.13], alto: 0.13, col: 'n_grigio', sec: 'n_grafite', luce: 'n_oro', guardia: [-0.32, -0.12], alette: 4, canna: [-0.48, -0.32], rc: 0.016, cella: { z: -0.04, h: 0.1, w: 0.05, d: 0.09 }, calcio: 'scheletro', mirino: 'olo', bocca: -0.5 }),
    frattura: lo => fucile(lo, { corpo: [-0.16, 0.15], alto: 0.12, col: 'n_grafite', sec: 'n_scuro', luce: 'n_arancio', guardia: [-0.48, -0.16], alette: 0, canna: [-0.66, -0.48], rc: 0.018, largo: true, doppia: true, cella: { z: -0.1, h: 0.08, w: 0.05, d: 0.11 }, calcio: 'pieno', mirino: null, bocca: -0.69, rinculo: 0.09 }),
    cometa: lo => fucile(lo, { corpo: [-0.18, 0.18], alto: 0.1, col: 'n_bianco', sec: 'n_grafite', luce: 'n_azzurro', guardia: [-0.52, -0.18], alette: 5, canna: [-0.86, -0.52], cella: { z: -0.08, h: 0.1, w: 0.034, d: 0.06 }, calcio: 'pieno', mirino: 'medio', bocca: -0.88 }),
    rotaia: lo => fucile(lo, { corpo: [-0.2, 0.2], alto: 0.11, col: 'n_grafite', sec: 'n_grigio', luce: 'n_rosa', guardia: [-0.6, -0.2], alette: 8, canna: [-1.0, -0.6], rc: 0.012, doppia: true, cella: { z: -0.1, h: 0.08, w: 0.044, d: 0.1 }, calcio: 'scheletro', mirino: 'lungo', bocca: -1.02, rinculo: 0.08 }),
    maglio: lo => fucile(lo, { corpo: [-0.2, 0.2], alto: 0.14, col: 'n_grigio', sec: 'n_grafite', luce: 'n_oro', guardia: [-0.56, -0.2], alette: 7, canna: [-0.82, -0.56], rc: 0.017, cella: { z: -0.02, h: 0.12, w: 0.09, d: 0.13 }, calcio: 'pieno', mirino: 'olo', bocca: -0.84 }),
    scintilla: lo => pistola(lo, { col: 'n_bianco', luce: 'n_azzurro' }),
    bobina: lo => pistola(lo, { col: 'n_grafite', sec: 'n_scuro', luce: 'n_rosso', tamburo: true })
  };
  // dove stanno in prima persona (come le armi del Fronte della stessa grandezza)
  const POSE = {
    lancia: { x: 0.21, y: -0.2, z: -0.52, s: 0.6, mira: 0.108 }, falce: { x: 0.21, y: -0.2, z: -0.54, s: 0.58, mira: 0.13 },
    sciame: { x: 0.2, y: -0.19, z: -0.47, s: 0.64, mira: 0.11 }, ronzio: { x: 0.2, y: -0.2, z: -0.48, s: 0.62, mira: 0.12 },
    frattura: { x: 0.21, y: -0.2, z: -0.55, s: 0.58, mira: 0.085 }, cometa: { x: 0.22, y: -0.21, z: -0.58, s: 0.56, mira: 0.125 },
    rotaia: { x: 0.22, y: -0.21, z: -0.6, s: 0.55, mira: 0.14 }, maglio: { x: 0.22, y: -0.22, z: -0.56, s: 0.57, mira: 0.13 },
    scintilla: { x: 0.19, y: -0.17, z: -0.42, s: 0.8, mira: 0.06 }, bobina: { x: 0.19, y: -0.17, z: -0.42, s: 0.8, mira: 0.06 }
  };
  Object.keys(DIS).forEach(k => AR.registra(NV.ID(k), DIS[k], POSE[k], NV.ARMI_N[k].suono));
})();
