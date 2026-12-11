/* THE BORG - KIT AVATAR, CAPELLI: i tagli. Ogni taglio e' una ricetta che usa gli attrezzi di crea-capelli.mjs
   (cuffia, pettina, foglio, ciocca) sulla testa vera del suo sistema. Per aggiungerne uno: una funzione qui + una scheda
   in capi/<S>-CAP-NN/scheda.json con "taglio": "<nome>". Le misure sono prese dal corpo (K.m: sopracciglia, orecchie, fronte). */

/* ciocche sparse sopra un foglio (fili = quelli del foglio): rompono la superficie liscia e il bordo in fondo */
function ciocchesuFoglio(A, M, fili, o) {
  const { K, ciocca, guidaTra, mix } = A, r = o.r;
  for (let n = 0; n < o.quante; n++) {
    const i = Math.min(fili.length - 2, Math.floor(r() * (fili.length - 1))), fr = r(), fa = fili[i], fb = fili[i + 1], L = Math.min(fa.lung, fb.lung) - (o.prima || 0);
    if (L < 0.04) continue;
    const s0 = L * mix(o.da[0], o.da[1], r()), lun = Math.min(L - s0, mix(o.lung[0], o.lung[1], r())), s1 = s0 + lun; if (lun < 0.03) continue;
    const righe = Math.max(3, Math.ceil(lun / (o.passo || 0.022))), amp = (r() - 0.5) * (o.devia || 0.006), su = mix(o.alza[0], o.alza[1], r()), gobba = (o.gobba || 0.002) * r(), tono = r(), punta = o.punta ? mix(o.punta[0], o.punta[1], r()) : 0;
    ciocca(K, M, guidaTra(fa, fb, fr, s0, s1, righe, t => amp * t * t), { slot: Math.floor(r() * 8), larg: mix(o.larg[0], o.larg[1], r()), specchia: r() < 0.5, tono,
      alza: t => su * Math.min(1, t * 6 + 0.25) + gobba * Math.sin(Math.PI * t) + punta * t * t, ombra: t => o.ombra === undefined ? 1 : o.ombra, v0: o.v0 || 0, v1: o.v1 === undefined ? 1 : o.v1, parte: o.parte });
  }
}
const specchiaFili = fili => fili.map(f => ({ lung: f.lung, fine: f.fine, pts: f.pts.map(q => ({ p: [-q.p[0], q.p[1], q.p[2]], s: q.s })) }));
const rumore1 = (r, n) => { const g = Array.from({ length: n + 2 }, () => r()); return x => { const i = Math.max(0, Math.min(n, Math.floor(x))), f = x - i, s = f * f * (3 - 2 * f); return g[i] + (g[i + 1] - g[i]) * s; }; };

export const TAGLI = {
  /* F-CAP-01. Capelli lisci con la riga in mezzo, che coprono le orecchie e scendono dritti.
     Lunghezza: la massima che non entra mai nel corpo. Nel ballo Bubble la testa va tutta all'indietro e di lato: dietro c'e'
     posto fino alla base del collo, sui lati fino al mento. Piu' lunghi di cosi', rigidi, entrerebbero nella schiena. */
  'lisci-riga-in-mezzo'(A, M, s) {
    const { K, V, G, sm, mix, pettina, foglio, ciocca, cuffia, specchia, dirDa, azDi } = A, T = K.T, m = K.m, r = K.r;
    const rosaPol = 27, rosa = dirDa(180 * G, rosaPol * G);
    // quanto e' lungo il davanti della riga: dalla fronte (attaccatura) alla rosa
    let polF = 20; while (polF < 80 && T.punto(dirDa(0, polF * G))[1] > m.fronte) polF += 0.25;
    const orloLato = s.orloLato || 1.370, orloDietro = s.orloDietro || 1.292;
    const orlo = p => { const a = Math.abs(azDi(K, p)) / G; return mix(orloLato, orloDietro, sm(100, 168, a)); };
    const viso = y => 47 * G * (1 - sm(m.ciglia - 0.012, m.fronte + 0.004, y));
    const fili = [], N1 = 15, N2 = 10;
    for (let k = 0; k < N1 + N2; k++) {
      let da, verso, davanti = 0;
      if (k < N1) { const t = k / (N1 - 1), a = mix(-polF + 1.2, rosaPol, t), d = dirDa(a < 0 ? 0 : Math.PI, Math.abs(a) * G), ind = mix(-10, 4, Math.pow(t, 0.7)) * G;
        da = V.norm([d[0] + 0.016, d[1], d[2]]); verso = [Math.cos(ind), 0, -Math.sin(ind)]; davanti = 1 - sm(0, 0.5, t); }
      else { const f = (k - N1 + 1) / N2, an = mix(4, 90, f) * G; da = V.norm([rosa[0] + 0.016 * Math.cos(an), rosa[1], rosa[2] - 0.016 * Math.sin(an)]); verso = [Math.cos(an), 0, -Math.sin(an)]; if (k === N1 + N2 - 1) { da = rosa; verso = [0, 0, -1]; } }
      const volume = mix(0.0075, 0.0125, 1 - davanti);
      fili.push(pettina(K, { da, verso, lung: 0.62, mappa: 'tenda', simm: true, cede: 20, orlo: p => orlo(p) - 0.012, viso,
        alza: ss => 0.003 + (volume - 0.003) * sm(0, 0.04, ss), }));
    }
    const fini = fili.map(f => f.fine + ' y' + f.pts[f.pts.length - 1].p[1].toFixed(3) + ' L' + f.lung.toFixed(2));
    // foglio di fuori + foglio di sotto (5 mm piu' dentro, 12 mm piu' lungo, piu' scuro): lo spessore dei capelli
    const tono = (() => { const n = A.K.r; const g = fili.map(() => 0.3 + 0.4 * n()); return i => g[i]; })();
    foglio(K, M, fili, { parte: 'foglio', righe: 27, larghezza: 0.16, punte: 0.03, ombra: ss => mix(0.62, 0.96, sm(0, 0.05, ss)), tono, fino: f => f.lung - 0.012 });
    foglio(K, M, fili, { parte: 'foglio-sotto', righe: 17, larghezza: 0.2, punte: 0.035, u0: 0.37, da: 0.085, ombra: () => 0.5, tono: () => 0.4,
      sposta: p => V.sub(p, V.mul(A.fuori(K, p), 0.005)) });
    // bordo davanti sfrangiato: una ciocca lunga a cavallo del primo filo
    { const f = fili[0], n = 16, g = []; for (let j = 0; j <= n; j++) g.push(A.lungo(f, mix(0.012, f.lung - 0.012, j / n)));
      ciocca(K, M, g, { slot: 2, larg: 0.02, tono: 0.5, alza: t => 0.0006, tegola: 0.002, ombra: () => 0.95, v0: 0.12, v1: 0.8, parte: 'bordo' }); }
    specchia(M);
    // ciocche: ogni lato per conto suo (non devono essere gemelle)
    for (const lato of [fili, specchiaFili(fili)]) {
      ciocchesuFoglio(A, M, lato, { r, quante: 26, prima: 0.012, da: [0.04, 0.5], lung: [0.12, 0.22], larg: [0.018, 0.032], alza: [0.0022, 0.0052], devia: 0.008, ombra: 1 });
      ciocchesuFoglio(A, M, lato, { r, quante: 16, prima: 0.0, da: [0.55, 0.75], lung: [0.2, 0.3], larg: [0.014, 0.024], alza: [0.002, 0.004], devia: 0.005, ombra: 0.97 });
    }
    // cuffia: tutta la testa fino all'attaccatura (si vede sulla riga e sotto i fogli)
    cuffia(K, M, { rosa, meridiani: 56, passo: 0.024, simm: true, fascia: 'manto', giri: 5, punte: 0.01, alza: (t, az, y, resto) => 0.0016 + 0.0008 * sm(0, 0.02, resto), ombra: () => 0.42 });
    return { fili: fini };
  },
};

/* F-CAP-02. Caschetto al mento con la frangia: i capelli partono tutti dalla rosa. Davanti scendono sulla fronte e si fermano
   sopra le sopracciglia (frangia voluta: il viso resta scoperto); sui lati e dietro coprono le orecchie e arrivano al mento,
   con le punte che girano un po' in dentro. Sulla nuca e' un filo piu' corto (caschetto scalato). */
TAGLI['caschetto-frangia'] = function (A, M, s) {
  const { K, V, G, sm, mix, pettina, foglio, ciocca, cuffia, specchia, dirDa, azDi } = A, T = K.T, m = K.m, r = K.r, C = T.C;
  const rosaPol = 22, rosa = dirDa(180 * G, rosaPol * G), yFr = m.ciglia + (s.frangia || 0.011), yLato = s.orloLato || 1.372, yNuca = s.orloDietro || 1.386;
  const orlo = p => { const a = Math.abs(azDi(K, p)) / G; return a < 58 ? mix(yFr, yLato, sm(43, 54, a)) : mix(yLato, yNuca, sm(110, 170, a)); };
  const viso = y => 51 * G * (1 - sm(yFr, yFr + 0.055, y));
  // due fogli che si sovrappongono: la frangia (davanti, corta) e il caschetto (lati e dietro). Sul confine c'e' un filo per tipo.
  const N = 27, KF = 8, filo = (k, frangia) => { const be = Math.PI * k / (N - 1), verso = [Math.sin(be), 0, Math.cos(be)], da = k === 0 || k === N - 1 ? rosa : V.norm([rosa[0] + 0.012 * verso[0], rosa[1], rosa[2] + 0.012 * verso[2]]);
    const lati = frangia ? 0 : sm(38, 60, be / G), vol = mix(0.0085, 0.0135, lati) + (frangia ? 0 : 0.0015);
    return pettina(K, { da, verso, lung: 0.5, mappa: lati, simm: true, cede: 20, orlo: frangia ? () => yFr : p => mix(yLato, yNuca, sm(110, 170, Math.abs(azDi(K, p)) / G)) - 0.01, viso: frangia ? null : viso, aderente: frangia ? false : p => p[1] > m.orAlto + 0.025, alza: ss => 0.003 + (vol - 0.003) * sm(0, 0.04, ss),
      voglia: p => { if (frangia) return [0, -1, 0]; if (p[1] > 1.425) return [0, -1, 0.75 * sm(KF + 6, KF - 2, k) * sm(m.orAlto + 0.01, m.orAlto + 0.04, p[1])]; const f = V.norm([p[0] - C[0], 0, p[2] - C[2]]), k2 = 0.55 * sm(1.425, 1.385, p[1]); return [-f[0] * k2, -1, -f[2] * k2]; } }); };
  const frangia = [], fili = []; for (let k = 0; k <= KF; k++) frangia.push(filo(k, true)); for (let k = KF - 2; k < N; k++) fili.push(filo(k, false));
  const fini = frangia.concat(fili).map(f => f.fine + ' y' + f.pts[f.pts.length - 1].p[1].toFixed(3) + ' L' + f.lung.toFixed(2));
  const toni = Array.from({ length: N + 4 }, () => 0.3 + 0.4 * r());
  foglio(K, M, frangia, { parte: 'frangia', righe: 14, larghezza: 0.16, punte: 0.014, ombra: ss => mix(0.62, 0.96, sm(0, 0.05, ss)), tono: i => toni[i] });
  foglio(K, M, fili, { parte: 'foglio', righe: 22, larghezza: 0.16, punte: 0.016, u0: 0.21, ombra: ss => mix(0.62, 0.96, sm(0, 0.05, ss)), tono: i => toni[i + 3], fino: f => f.lung - 0.01 });
  foglio(K, M, fili, { parte: 'foglio-sotto', righe: 12, larghezza: 0.2, punte: 0.022, u0: 0.37, da: 0.1, ombra: () => 0.5, tono: () => 0.4, sposta: p => V.sub(p, V.mul(A.fuori(K, p), 0.005)) });
  { const f = fili[0], n = 14, g = []; for (let j = 0; j <= n; j++) g.push(A.lungo(f, mix(0.1, f.lung - 0.01, j / n)));
    ciocca(K, M, g, { slot: 5, larg: 0.018, tono: 0.5, alza: () => 0.0006, tegola: 0.002, ombra: () => 0.95, v0: 0.12, v1: 0.8, parte: 'bordo' }); }
  specchia(M);
  for (const lato of [fili, specchiaFili(fili)]) {
    ciocchesuFoglio(A, M, lato.slice(2), { r, quante: 24, prima: 0.01, da: [0.05, 0.5], lung: [0.1, 0.2], larg: [0.018, 0.03], alza: [0.0022, 0.005], devia: 0.007, ombra: 1 });
    ciocchesuFoglio(A, M, lato.slice(2), { r, quante: 12, da: [0.55, 0.75], lung: [0.2, 0.3], larg: [0.014, 0.024], alza: [0.002, 0.004], devia: 0.005, ombra: 0.97 });
  }
  for (const lato of [frangia, specchiaFili(frangia)]) ciocchesuFoglio(A, M, lato, { r, quante: 9, da: [0.3, 0.62], lung: [0.06, 0.11], larg: [0.014, 0.022], alza: [0.002, 0.0038], devia: 0.004, ombra: 1 });
  cuffia(K, M, { rosa, meridiani: 48, passo: 0.026, simm: true, fascia: 'manto', giri: 5, punte: 0.01, alza: (t, az, y, resto) => 0.0016 + 0.0008 * sm(0, 0.02, resto), ombra: () => 0.42 });
  return { fili: fini };
};

/* striscia dell'attaccatura davanti: peli fini che nascono dalla fronte e salgono (fascia RADICI) */
function attaccaturaDavanti(A, M, o) {
  const { K, V, G, griglia, mix, dirDa } = A, T = K.T, f = A.FASCE.radici, g = [];
  for (let k = 0; k <= o.n; k++) { const az = mix(o.az[0], o.az[1], k / o.n) * G, yh = K.attaccatura(az) - (o.sotto || 0.002);
    let pol = 15 * G; while (pol < 100 * G && T.punto(dirDa(az, pol))[1] > yh) pol += 0.25 * G;
    const col = []; for (let j = 0; j < o.file.length; j++) { const [dist, alza] = o.file[j], d = dirDa(az, pol - dist / 0.15), d2 = dirDa(az, pol - dist / 0.15 - 0.02), p = T.punto(d, alza); col.push({ p, d: V.norm(V.sub(T.punto(d2, alza), p)), az }); } g.push(col); }
  griglia(K, M, g, { parte: 'attaccatura', uv: (i, j) => [g[i][j].az * 1.9, mix(f.v0, f.v1, Math.min(1, o.file[j][0] / o.file[1][0]))], ombra: (i, j) => [mix(0.9, 0.7, Math.min(1, j / 2)), 0.5] });
}

/* M-CAP-01. Sfumato ai lati (rasato che sfuma fino alla pelle su nuca, tempie e basette) e sopra capelli corti mossi, portati in avanti e in su. */
TAGLI['sfumato-mosso'] = function (A, M, s) {
  const { K, V, G, sm, mix, pettina, foglio, cuffia, specchia, dirDa, azDi } = A, T = K.T, m = K.m, r = K.r;
  const rosaPol = 24, rosa = dirDa(180 * G, rosaPol * G), cresta = m.fronte - 0.014;
  // lati e nuca: rasato, piu' corto in basso, che sfuma nella pelle
  cuffia(K, M, { rosa, meridiani: 64, passo: 0.019, inizio: 0.07, simm: true, fascia: 'rasato', giri: 9,
    margine: az => 0.012 * (1 - sm(46, 58, Math.abs(az) / G)), sfuma: az => 0.032 * sm(48, 62, Math.abs(az) / G),
    alza: (t, az, y, resto) => 0.0015 + 0.0022 * sm(0.01, 0.07, resto), ombra: q => mix(0.8, 0.62, sm(0.05, 0.1, q.resto)) });
  // sopra: i capelli partono dalla rosa; in avanti arrivano alla fronte e li' si alzano, di lato e dietro si fermano alla cresta
  const fili = [], N = 19;
  for (let k = 0; k < N; k++) { const be = Math.PI * k / (N - 1), verso = [Math.sin(be), 0, Math.cos(be)], da = k === 0 || k === N - 1 ? rosa : V.norm([rosa[0] + 0.01 * verso[0], rosa[1], rosa[2] + 0.01 * verso[2]]);
    fili.push(pettina(K, { da, verso, lung: 0.24, mappa: 'liscio', simm: true, aderente: true, cede: 6, alza: ss => 0.004 + 0.011 * sm(0, 0.035, ss),
      voglia: (p, ss, d) => [d[0], d[1], d[2] + 0.25],
      orlo: p => { const a = Math.abs(azDi(K, p)) / G; return a < 50 ? K.attaccatura(a * G) + mix(0.001, 0.012, sm(30, 50, a)) : mix(cresta, cresta - 0.012, sm(100, 170, a)); } })); }
  const fini = fili.map(f => f.fine + ' y' + f.pts[f.pts.length - 1].p[1].toFixed(3) + ' L' + f.lung.toFixed(2));
  const toni = fili.map(() => 0.3 + 0.4 * r()), davanti = f => { const e = f.pts[f.pts.length - 1].p; return 1 - sm(35, 60, Math.abs(azDi(K, e)) / G); };
  foglio(K, M, fili, { parte: 'tetto', righe: 11, larghezza: 0.15, punte: 0.016, radice: 0.25, ombra: ss => mix(0.7, 0.92, sm(0, 0.03, ss)), tono: i => toni[i],
    sposta: (p, ss, f) => { const fine = sm(0.035, 0, f.lung - ss), dv = davanti(f); return V.add(p, V.mul(A.fuori(K, p), fine * mix(-0.0095, 0.006, dv))); } });
  specchia(M);
  for (const lato of [fili, specchiaFili(fili)]) {
    ciocchesuFoglio(A, M, lato, { r, quante: 56, da: [0.1, 0.72], lung: [0.035, 0.06], larg: [0.017, 0.027], alza: [0.002, 0.0045], punta: [0.001, 0.006], devia: 0.01, passo: 0.012, v0: 0.05, v1: 0.72 });
    ciocchesuFoglio(A, M, lato.slice(0, 8), { r, quante: 14, da: [0.72, 0.8], lung: [0.04, 0.06], larg: [0.014, 0.02], alza: [0.002, 0.004], punta: [0.003, 0.009], devia: 0.008, passo: 0.012, v0: 0.05, v1: 0.75 });   // ciuffo davanti
  }
  attaccaturaDavanti(A, M, { az: [-54, 54], n: 22, file: [[0, 0.0014], [0.013, 0.0045], [0.03, 0.006]] });
  return { fili: fini };
};

/* M-CAP-02. Riga di lato (a sinistra del personaggio) con il ciuffo: sopra i capelli sono medi, pettinati dalla riga verso destra
   e all'indietro; davanti salgono dalla fronte (ciuffo) e poi si adagiano. Lati e nuca corti, pettinati in giu'. Non e' simmetrico. */
TAGLI['riga-di-lato-ciuffo'] = function (A, M, s) {
  const { K, V, G, sm, mix, pettina, foglio, ciocca, cuffia, dirDa, azDi } = A, T = K.T, m = K.m, r = K.r;
  const azRiga = 40, xr = 0.068, rosa = V.norm([xr * 0.9, 0.125, -0.075]);
  cuffia(K, M, { rosa, meridiani: 72, passo: 0.021, simm: false, fascia: 'manto', giri: 6, punte: 0.014, radice: 0.2,
    alza: (t, az, y, resto) => 0.0016 + 0.002 * sm(0.004, 0.05, resto), ombra: () => 0.88 });
  // radici: lungo l'attaccatura davanti (dalla tempia destra alla riga), poi lungo la riga fino alla rosa
  const radici = [], NF = 13, NR = 11;
  for (let k = 0; k < NF; k++) { const t = k / (NF - 1), az = mix(-50, azRiga, t) * G, yh = K.attaccatura(az) + 0.004; let pol = 15 * G; while (pol < 100 * G && T.punto(dirDa(az, pol))[1] > yh) pol += 0.25 * G;
    radici.push({ da: dirDa(az, pol), pett: V.norm([mix(-0.75, -0.6, t), 0, mix(-0.55, -1, Math.sin(Math.PI * t))]), ciuffo: mix(0.012, 0.031, Math.sin(Math.PI * Math.min(1, t * 1.25) * 0.8)), davanti: 1 }); }
  const dFronte = radici[NF - 1].da;
  for (let k = 1; k <= NR; k++) { const t = k / NR, z = mix(dFronte[2] * 0.155, -0.068, t), d = V.norm([xr, Math.sqrt(Math.max(0.0004, 0.155 * 0.155 - xr * xr - z * z)), z]), da = V.norm(mixV3(dFronte, d, Math.min(1, t * 3)));
    radici.push({ da, pett: V.norm([-1, 0, mix(-0.75, -0.3, sm(0, 0.35, t)) - 0.5 * sm(0.7, 1, t)]), ciuffo: mix(0.02, 0.0095, sm(0, 0.4, t)), davanti: 0 }); }
  const cresta = m.fronte - 0.018, fili = radici.map(q => pettina(K, { da: q.da, verso: q.pett, lung: 0.21, mappa: 'liscio', simm: false, aderente: true, cede: 16,
    alza: ss => 0.0035 + q.ciuffo * sm(0, 0.028, ss) * (1 - 0.6 * sm(0.06, 0.15, ss)), voglia: () => q.pett,
    orlo: p => { const az = azDi(K, p) / G; return az > 0 && az < 120 ? -1 : mix(cresta, cresta - 0.016, sm(90, 170, Math.abs(az))); } }));
  const fini = fili.map(f => f.fine + ' y' + f.pts[f.pts.length - 1].p[1].toFixed(3) + ' L' + f.lung.toFixed(2));
  const toni = fili.map(() => 0.3 + 0.4 * r());
  foglio(K, M, fili, { parte: 'sopra', righe: 13, larghezza: 0.15, punte: 0.022, radice: 0.12, ombra: ss => mix(0.66, 0.95, sm(0, 0.03, ss)), tono: i => toni[i],
    sposta: (p, ss, f) => V.sub(p, V.mul(A.fuori(K, p), 0.004 * sm(0.03, 0, f.lung - ss))) });
  ciocchesuFoglio(A, M, fili, { r, quante: 38, da: [0.08, 0.6], lung: [0.06, 0.1], larg: [0.016, 0.026], alza: [0.0016, 0.003], punta: [0, 0.002], devia: 0.004, passo: 0.016, ombra: 0.95 });
  ciocchesuFoglio(A, M, fili.slice(0, NF), { r, quante: 14, da: [0.06, 0.2], lung: [0.05, 0.09], larg: [0.014, 0.022], alza: [0.0015, 0.003], devia: 0.004, passo: 0.012, ombra: 0.95 });   // il ciuffo
  for (const k of [0, fili.length - 1]) { const f = fili[k], n = 8, g = []; for (let j = 0; j <= n; j++) g.push(A.lungo(f, mix(0.006, f.lung, j / n))); ciocca(K, M, g, { slot: 3 + k % 3, larg: 0.018, tono: 0.5, alza: () => 0.0006, tegola: 0.002, ombra: () => 0.92, v0: 0.12, v1: 0.85, parte: 'bordo' }); }
  attaccaturaDavanti(A, M, { az: [-56, azRiga + 14], n: 20, file: [[0, 0.0014], [0.012, 0.004], [0.022, 0.0036]] });
  return { fili: fini };
};
const mixV3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
