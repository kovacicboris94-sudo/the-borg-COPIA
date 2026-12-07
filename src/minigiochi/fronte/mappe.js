/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le mappe con i piani (dicembre 2026).
   Quattro campi in stili diversi, tutti con posti in alto dove si sale:
   - Hotel Aurora: dentro un grande albergo, atrio a due piani con lo scalone,
     camere al primo piano e il tetto con la scaletta di servizio.
   - Tetti di Neon: un isolato di citta' di notte, insegne accese, palazzi di
     altezze diverse con scalette, una scala antincendio e tetti collegati.
   - Porto dei Container: container uno sopra l'altro, scalette, salti da un
     container all'altro, una gru enorme sul molo.
   - Fabbrica: un capannone al chiuso con le passerelle in alto lungo i muri,
     un ponte sospeso in mezzo, scale e scalette.
   Come le altre mappe (regole.js): ogni mappa e' scritta per meta' (lato ovest)
   e ribaltata intorno al centro. y = dove comincia il pezzo (pavimenti, architravi,
   ringhiere stanno in alto), t: 'l' = scaletta a pioli, passa = i colpi passano
   (ringhiere). piani: true = la griglia dei bot conosce piani, salti e scalette.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, RG = B && B.FronteRegole;
  if (!RG) return;
  const G = RG.gradini;
  const b = (tipo, x, z, w, d, h, o) => Object.assign({ t: 'b', tipo, x, z, w, d, h }, o || {});
  const c = (tipo, x, z, r, h, o) => Object.assign({ t: 'c', tipo, x, z, r, h }, o || {});
  const scaletta = (x, z, nx, nz, y0, y1, o) => Object.assign({ t: 'l', x, z, nx, nz, w: 0.8, y0, y1 }, o || {});
  // rettangolo da x0 a x1, z0 a z1 (comodo per muri e pavimenti)
  const R = (tipo, x0, x1, z0, z1, h, o) => b(tipo, +((x0 + x1) / 2).toFixed(3), +((z0 + z1) / 2).toFixed(3), +(x1 - x0).toFixed(3), +(z1 - z0).toFixed(3), h, o);

  /* ---------------- HOTEL AURORA ----------------
     Albergo da x -21 a 21, z -16 a 16. Piano terra fino a 3,4 (soletta 3,4-3,6), primo piano fino a 7,0 (tetto 7,0-7,2).
     Atrio al centro (x e z tra -8 e 8) aperto fino al lucernario, con due scaloni che salgono al ballatoio. */
  const hotel = [
    // facciata ovest, piano terra: porta grande (z -1,6..1,6) e porta laterale (z 10..12)
    R('facciata', -21, -20.6, -16, -1.6, 3.6), R('facciata', -21, -20.6, 1.6, 10, 3.6), R('facciata', -21, -20.6, 12, 16, 3.6),
    R('architrave', -21, -20.6, -1.6, 1.6, 0.8, { y: 2.8 }), R('architrave', -21, -20.6, 10, 12, 0.8, { y: 2.8 }),
    // facciata ovest, primo piano: due finestroni sulla terrazza
    R('facciata', -21, -20.6, -16, -6, 3.6, { y: 3.6 }), R('facciata', -21, -20.6, -3.5, 3.5, 3.6, { y: 3.6 }), R('facciata', -21, -20.6, 6, 16, 3.6, { y: 3.6 }),
    R('davanzale', -21, -20.6, -6, -3.5, 0.9, { y: 3.6 }), R('davanzale', -21, -20.6, 3.5, 6, 0.9, { y: 3.6 }),
    R('architrave', -21, -20.6, -6, -3.5, 1.0, { y: 6.2 }), R('architrave', -21, -20.6, 3.5, 6, 1.0, { y: 6.2 }),
    // lati lunghi (nord e sud): ribaltati fanno tutto il giro
    R('facciata', -21, 0, -16, -15.6, 7.2), R('facciata', -21, 0, 15.6, 16, 7.2),
    // soletta del primo piano (moquette sopra), tutto tranne l'atrio
    R('solaio', -20.6, -8, -15.6, 15.6, 0.2, { y: 3.4 }), R('solaio', -8, 0, -15.6, -8, 0.2, { y: 3.4 }), R('solaio', -8, 0, 8, 15.6, 0.2, { y: 3.4 }),
    // tetto (si cammina sopra) e lucernario sull'atrio
    R('tetto', -20.6, -8, -15.6, 15.6, 0.2, { y: 7.0 }), R('tetto', -8, 0, -15.6, -8, 0.2, { y: 7.0 }), R('tetto', -8, 0, 8, 15.6, 0.2, { y: 7.0 }),
    b('lucernario', 0, 0, 16, 16, 0.8, { y: 7.0, sim: false }),
    // parapetti del tetto (varco per la scaletta di servizio sul lato nord)
    R('parapetto', -21, -20.6, -15.6, 15.6, 1.0, { y: 7.2 }), R('parapetto', -21, -14.6, -16, -15.6, 1.0, { y: 7.2 }), R('parapetto', -13.4, 0, -16, -15.6, 1.0, { y: 7.2 }), R('parapetto', -21, 0, 15.6, 16, 1.0, { y: 7.2 }),
    scaletta(-14, -16, 0, -1, 0, 7.2),
    // colonne dell'atrio e della hall
    b('pilastro', -8, 4, 0.6, 0.6, 7.0), b('pilastro', -8, -4, 0.6, 0.6, 7.0), b('pilastro', -8, 8, 0.6, 0.6, 7.0),
    b('pilastro', -14.3, -8, 0.5, 0.5, 3.4), b('pilastro', -14.3, 8, 0.5, 0.5, 3.4),
    // lo scalone: sale verso ovest e arriva al ballatoio
    ...G(-3.2, -7.2, 'O', 1.6, 0, 3.6, { tipo: 'scalone' }),
    // ringhiere di vetro del ballatoio (i colpi passano)
    R('ringhiera', -8.12, -8, -6.4, 8, 1.0, { y: 3.6, passa: true }), R('ringhiera', -8, 0, 8, 8.12, 1.0, { y: 3.6, passa: true }), R('ringhiera', -8, 0, -8.12, -8, 1.0, { y: 3.6, passa: true }),
    // piano terra: hall con la reception, ristorante (nord) e salotto (sud)
    b('banco', -12.5, -4.5, 1.0, 3.6, 1.1), R('parete', -20.6, -15, -8.12, -7.88, 3.4), R('parete', -20.6, -15, 7.88, 8.12, 3.4),
    b('banco', -18, -13, 4, 0.9, 1.1), c('tavolo', -12, -12, 0.55, 0.78), c('tavolo', -15.5, -11, 0.55, 0.78), c('tavolo', -10, -14, 0.55, 0.78),
    b('divano', -18.5, 12.5, 2.4, 0.9, 0.85), b('divano', -12, 12.6, 0.9, 2.4, 0.85), b('divano', -4.6, 2.6, 0.9, 2.4, 0.85),
    c('vaso', -9.6, 14.4, 0.42, 1.3), c('vaso', -20, -9.4, 0.42, 1.3), c('vaso', -5.6, -4.6, 0.42, 1.3), c('vaso', -1.4, 14.6, 0.42, 1.3),
    // primo piano: corridoio lungo l'atrio, tre camere verso la facciata
    R('parete', -12.12, -11.88, -15.6, -11, 3.4, { y: 3.6 }), R('parete', -12.12, -11.88, -9.4, -1, 3.4, { y: 3.6 }), R('parete', -12.12, -11.88, 1, 9.4, 3.4, { y: 3.6 }), R('parete', -12.12, -11.88, 11, 15.6, 3.4, { y: 3.6 }),
    R('architrave', -12.12, -11.88, -11, -9.4, 1.0, { y: 6.0 }), R('architrave', -12.12, -11.88, -1, 1, 1.0, { y: 6.0 }), R('architrave', -12.12, -11.88, 9.4, 11, 1.0, { y: 6.0 }),
    R('parete', -20.6, -12, -6.12, -5.88, 3.4, { y: 3.6 }), R('parete', -20.6, -12, 5.88, 6.12, 3.4, { y: 3.6 }),
    b('letto', -18.6, -12, 2.0, 2.2, 0.6, { y: 3.6 }), b('letto', -18.6, 12, 2.0, 2.2, 0.6, { y: 3.6 }), b('armadio', -14, -15.1, 1.6, 0.6, 2.2, { y: 3.6 }),
    b('scrivania', -15, 0, 0.8, 1.8, 0.8, { y: 3.6 }), c('vaso', -6, 14.6, 0.42, 1.3, { y: 3.6 }), b('divano', -4, 13.6, 2.4, 0.9, 0.85, { y: 3.6 }),
    // tetto: macchine dell'aria e un serbatoio
    b('condizionatore', -16, -6, 1.6, 1.2, 1.1, { y: 7.2 }), b('condizionatore', -11, 10, 1.2, 1.6, 1.1, { y: 7.2 }), b('condizionatore', -4, -12.5, 1.6, 1.2, 1.1, { y: 7.2 }),
    // fuori: terrazza d'ingresso e giardini
    b('aiuola', -23.6, -6.2, 1.2, 3.2, 0.9), b('aiuola', -23.6, 6.2, 1.2, 3.2, 0.9), b('carro', -27, -15.5, 3.2, 1.6, 1.6), b('carro', -22.6, 17.8, 1.6, 3.2, 1.6),
    b('siepe', -8, -18.2, 6, 0.9, 1.2), b('siepe', -16, 18.4, 5, 0.9, 1.2), c('albero', -27.5, 17, 0.45, 6), c('albero', -18, -18.6, 0.45, 6), c('albero', -27, -11.8 - 6.5, 0.45, 6)
  ];

  /* ---------------- TETTI DI NEON ----------------
     Isolato di citta' di notte: quattro palazzi per lato (4,2 / 7,2 / 6,0 / 3,6 m), insegne al neon, strade strette. */
  const neon = [
    R('palazzo', -22, -13, -20, -12, 4.2, { insegna: 1 }), R('palazzo', -13, -6, -20, -13, 7.2, { insegna: 2 }), R('palazzo', -22, -14, 10, 20, 6.0, { insegna: 3 }), R('palazzo', -10, -4, 7, 14, 3.6, { insegna: 4 }),
    // scalette: sul palazzo basso, dal tetto basso a quello alto, sul palazzino, sul palazzo nord
    scaletta(-19.5, -12, 0, 1, 0, 4.2), scaletta(-13, -16, -1, 0, 4.2, 7.2), scaletta(-7, 7, 0, -1, 0, 3.6), scaletta(-14, 17, 1, 0, 0, 6.0),
    // scala antincendio (sale verso sud fino al tetto del palazzo nord) e scala del palazzino
    ...G(-14.8, 2, 'S', 1.6, 0, 6.0, { tipo: 'scala_ferro' }), ...G(-4.8, 2.2, 'S', 1.6, 0, 3.6, { tipo: 'scala_ferro' }),
    // parapetti (varchi dove arrivano scale e scalette)
    R('parapetto', -22, -20.1, -12.3, -12, 0.9, { y: 4.2 }), R('parapetto', -18.9, -13, -12.3, -12, 0.9, { y: 4.2 }),
    R('parapetto', -13, -6, -13.3, -13, 0.9, { y: 7.2 }), R('parapetto', -6.3, -6, -20, -13.3, 0.9, { y: 7.2 }),
    R('parapetto', -22, -15.6, 10, 10.3, 0.9, { y: 6.0 }), R('parapetto', -14.3, -14, 10.3, 16.4, 0.9, { y: 6.0 }), R('parapetto', -14.3, -14, 17.6, 20, 0.9, { y: 6.0 }),
    R('parapetto', -10, -7.6, 7, 7.3, 0.9, { y: 3.6 }), R('parapetto', -4.3, -4, 7.3, 14, 0.9, { y: 3.6 }),
    // sui tetti: macchine dell'aria e un cartellone luminoso
    b('condizionatore', -16, -17, 1.6, 1.2, 1.0, { y: 4.2 }), b('condizionatore', -9, -18, 1.2, 1.6, 1.0, { y: 7.2 }), b('condizionatore', -19, 15.5, 1.6, 1.2, 1.0, { y: 6.0 }),
    b('cartellone', -8, 12.6, 3.2, 0.3, 2.0, { y: 3.6 }),
    // strada: auto, cassonetti, barriere, casse
    b('carro', -20, -6, 3.2, 1.6, 1.6), b('carro', -9.5, -3, 1.6, 3.2, 1.6), b('cassone', -12, -10.8, 1.8, 1.1, 1.3), b('cassone', -22.6, 7, 1.1, 1.8, 1.3),
    b('muretto', -2, 4.5, 0.6, 3, 1.0), b('casse', -17, 6, 1.6, 1.6, 2.2), b('cassa', -6, -9, 1.4, 1.4, 1.2), c('botte', -2.5, -13, 0.5, 1.1),
    c('lampione', 0, 0, 0.22, 4.2, { sim: false, neon: 1 })
  ];

  /* ---------------- PORTO DEI CONTAINER ----------------
     Container da 6 x 2,4 x 2,6 m. Pile da uno e due, scalette, salti tra i container, una gru sul molo. */
  const CT = 2.6;
  const cont = (x, z, lungoX, piano, o) => b('container', x, z, lungoX ? 6 : 2.4, lungoX ? 2.4 : 6, CT, Object.assign({ y: piano * CT }, o || {}));
  const porto = [
    cont(-17, -12, true, 0), cont(-17, -12, true, 1), scaletta(-14, -12, 1, 0, 0, 2 * CT),
    cont(-9, -12, true, 0), scaletta(-12, -12, -1, 0, 0, CT),
    cont(-20, 4, false, 0), cont(-20, 4, false, 1), scaletta(-20, 1, 0, -1, 0, 2 * CT),
    cont(-16.4, 4, false, 0), scaletta(-15.2, 4, 1, 0, 0, CT),
    // due container vicini: dal piu' alto si salta sull'altro
    cont(-9.5, 12.5, true, 0), cont(-9.5, 12.5, true, 1), cont(-17, 12.5, true, 0), scaletta(-6.5, 12.5, 1, 0, 0, 2 * CT),
    cont(-3.6, -5, false, 0),
    // la gru: quattro gambe e due travi in alto
    b('gru', -6, -9, 1.0, 1.0, 12), b('gru', -6, 9, 1.0, 1.0, 12), R('gru_trave', -7, 7, -9.5, -8.5, 1.2, { y: 11.4, sim: false }), R('gru_trave', -7, 7, 8.5, 9.5, 1.2, { y: 11.4, sim: false }),
    b('muletto', -9, 3.5, 1.3, 2.4, 2.1), b('casse', -12, -5, 1.6, 1.6, 2.2), b('cassa', -24, -16, 1.4, 1.4, 1.2), b('cassa', -14, 8, 1.4, 1.4, 1.2),
    c('bitta', -23, -18.6, 0.35, 0.7), c('bitta', -11, -18.6, 0.35, 0.7), c('botte', -3.5, 9, 0.5, 1.1), c('botte', -25, 15, 0.5, 1.1),
    b('sacchi', -24.2, -3, 0.8, 4, 1.0), b('sacchi', -12.8, 0, 0.8, 3.2, 1.0), c('lampione', 0, 0, 0.22, 4.2, { sim: false })
  ];

  /* ---------------- FABBRICA ----------------
     Capannone da x -24 a 24, z -17 a 17, alto 9 m. Passerelle a 4,2 m lungo i muri lunghi, ponte sospeso in mezzo. */
  const fabbrica = [
    R('muro_fab', -24, -23.6, -17, -3, 9), R('muro_fab', -24, -23.6, 3, 9, 9), R('muro_fab', -24, -23.6, 12, 17, 9),
    R('architrave', -24, -23.6, -3, 3, 4.8, { y: 4.2 }), R('architrave', -24, -23.6, 9, 12, 5.5, { y: 3.5 }),
    R('muro_fab', -24, 0, -17, -16.6, 9), R('muro_fab', -24, 0, 16.6, 17, 9),
    R('tetto_fab', -23.6, 0, -16.6, 16.6, 0.3, { y: 9 }),
    // passerelle lungo i muri (ribaltate fanno i due lati) e ponte in mezzo
    R('passerella', -23.6, 0, -16.6, -14.2, 0.2, { y: 4.0 }), R('passerella', -23.6, 0, 14.2, 16.6, 0.2, { y: 4.0 }),
    R('passerella', -1.2, 1.2, -14.2, 14.2, 0.2, { y: 4.0, sim: false }),
    R('ringhiera', -1.32, -1.2, -14.2, 14.2, 1.0, { y: 4.2, sim: false, passa: true }), R('ringhiera', 1.2, 1.32, -14.2, 14.2, 1.0, { y: 4.2, sim: false, passa: true }),
    R('ringhiera', -23.6, -19, -14.26, -14.14, 1.0, { y: 4.2, passa: true }), R('ringhiera', -17.4, -1.2, -14.26, -14.14, 1.0, { y: 4.2, passa: true }),
    R('ringhiera', -23.6, -8.6, 14.14, 14.26, 1.0, { y: 4.2, passa: true }), R('ringhiera', -7.4, -1.2, 14.14, 14.26, 1.0, { y: 4.2, passa: true }),
    b('pilastro', 0, -7, 0.5, 0.5, 4.0, { sim: false }), b('pilastro', 0, 7, 0.5, 0.5, 4.0, { sim: false }),
    // scala alla passerella nord e scaletta a quella sud
    ...G(-18.2, -8.6, 'N', 1.6, 0, 4.2, { tipo: 'scala_ferro' }), scaletta(-8, 14.2, 0, -1, 0, 4.2),
    // macchine, serbatoi, scaffali, nastro, casse
    b('macchinario', -14, -3, 3, 2, 2.2), b('macchinario', -8, 4, 2.5, 2.5, 1.8), c('serbatoio', -20, 6.6, 1.3, 5), c('serbatoio', -5, -11.5, 1.1, 3.6),
    b('scaffale', -15, 9.2, 5, 1.0, 3.2), b('scaffale', -15, 12.2, 5, 1.0, 3.2), b('nastro', -9, -8.4, 7, 1.2, 1.0),
    b('casse', -5, -5, 1.6, 1.6, 2.2), b('cassa', -11, -11.2, 1.4, 1.4, 1.2), c('botte', -4, 10, 0.5, 1.1), b('casse', -21, -11, 1.6, 1.6, 2.2),
    // cortile fuori (dove si nasce)
    b('container', -27, -15.5, 6, 2.4, 2.6), b('casse', -26, 15.5, 1.6, 1.6, 2.2), b('sacchi', -26.5, 0, 0.8, 3, 1.0), c('lampione', 0, 0, 0.22, 4.0, { sim: false })
  ];

  const MAPPE = {
    hotel: { id: 'hotel', nome: 'Hotel Aurora', desc: 'Dentro un grande albergo: scalone, ballatoio, camere e tetto', stile: 'hotel', piani: true, interno: true, AX: 30, AZ: 20, cielo: ['#7ab0e0', '#f2d9b8'], terra: '#b8b0a4', erba: '#6f9a58',
      meta: hotel, lampioni: [{ x: -16, z: 2 }, { x: 0, z: 0 }, { x: 16, z: -2 }], siti: [{ id: 'A', x: 16.5, z: -12 }, { id: 'B', x: 17.5, z: 10 }],
      suolo: [{ c: 'g', x0: -30, x1: -21, z0: -20, z1: 20 }, { c: 'g', x0: -30, x1: 30, z0: -20, z1: -16 }, { c: 'r', x0: -20.6, x1: -15, z0: -15.6, z1: -8 }, { c: 'r', x0: -20.6, x1: -8, z0: 8, z1: 15.6 }] },
    neon: { id: 'neon', nome: 'Tetti di Neon', desc: 'Citta\' di notte: palazzi, insegne e tetti da conquistare', stile: 'neon', piani: true, AX: 30, AZ: 20, cielo: ['#1a1238', '#3a2a5e'], terra: '#3a3a44', erba: '#2c3a2c',
      meta: neon, lampioni: [{ x: -19, z: -2 }, { x: 0, z: 1.8 }, { x: 19, z: 2 }], siti: [{ id: 'A', x: 18.5, z: -2.5 }, { id: 'B', x: 12, z: 6 }],
      suolo: [{ c: 'g', x0: -30, x1: -24, z0: -20, z1: 20 }, { c: 'r', x0: -3, x1: 3, z0: -20, z1: 20 }] },
    porto: { id: 'porto', nome: 'Porto dei Container', desc: 'Container uno sopra l\'altro, scalette e una gru sul molo', stile: 'porto', piani: true, AX: 30, AZ: 20, cielo: ['#e89a6a', '#ffe0b8'], terra: '#8a8478', erba: '#7a8058',
      meta: porto, lampioni: [{ x: -19, z: -4 }, { x: 0, z: 1.8 }, { x: 19, z: 4 }], siti: [{ id: 'A', x: 13, z: -4.5 }, { id: 'B', x: 12.5, z: 8 }],
      suolo: [{ c: 'g', x0: -30, x1: 30, z0: -20, z1: -17.4 }, { c: 'r', x0: -30, x1: -23, z0: -20, z1: 20 }] },
    fabbrica: { id: 'fabbrica', nome: 'Fabbrica', desc: 'Capannone al chiuso: passerelle in alto, ponte sospeso, scale e scalette', stile: 'fabbrica', piani: true, interno: true, AX: 30, AZ: 20, cielo: ['#9aa8b4', '#d8d4c8'], terra: '#8c8a84', erba: '#6a7350',
      meta: fabbrica, lampioni: [{ x: -16, z: 1 }, { x: 0, z: 1.8 }, { x: 16, z: -1 }], siti: [{ id: 'A', x: 18, z: -5 }, { id: 'B', x: 7, z: 10.5 }],
      suolo: [{ c: 'g', x0: -30, x1: -24, z0: -20, z1: 20 }, { c: 'g', x0: -30, x1: 30, z0: -20, z1: -17 }, { c: 'r', x0: -20, x1: -8, z0: -6, z1: 6 }] }
  };
  Object.assign(RG.MAPPE, MAPPE);
  ['hotel', 'neon', 'porto', 'fabbrica'].forEach(id => { if (RG.ELENCO_MAPPE.indexOf(id) < 0) RG.ELENCO_MAPPE.push(id); });
})();
