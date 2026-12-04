/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le armi (modelli e suoni).
   - inMano(id): l'arma vista in prima persona, con pezzi che si muovono
     (otturatore, caricatore che esce in ricarica, pompa, leva dell'otturatore).
   - sagoma(id): l'arma semplice in mano agli altri soldati (pochi pezzi).
   - suoni: spari, colpo a segno, testa, eliminazione, ricarica, esplosioni,
     tutto sintetizzato (nessun file). Rispetta il tasto degli effetti del borgo.
   Il davanti dell'arma e' verso -z; la bocca della canna e' in 'bocca' (z negativa).
   Forme e nomi sono nostri: niente copie di armi di altri giochi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI;

  /* ---------- di cosa sono fatte: [colore, trama (0 metallo, 1 polimero, 2 legno, 3 stoffa), quanto luccica] ---------- */
  const TIPI = {
    acc: [0x2c2e33, 0, 0.8], accC: [0x50545c, 0, 0.6], nero: [0x17181b, 1, 0.28], gomma: [0x0f1012, 1, 0.1], buio: [0x050506, 1, 0],
    oliva: [0x4b5137, 1, 0.26], sabbia: [0xa38c61, 1, 0.26], sabbiaS: [0x7d6a47, 1, 0.22], grigio: [0x737a83, 1, 0.42], giallo: [0xd6a628, 1, 0.34], verde: [0x435033, 1, 0.26],
    legno: [0x7a4a24, 2, 0.42], legnoS: [0x553218, 2, 0.32], oro: [0xc9973a, 0, 0.95], azz: [0x4fb6e2, 1, 0.5], lente: [0x1a2c46, 0, 1.6],
    manica: [0x4b5137, 3, 0.03], polso: [0x26282c, 3, 0.05], guanto: [0x1c1d21, 3, 0.1], nocca: [0x34363c, 1, 0.3]
  };
  const marche = {};
  const mk = n => marche[n] || (marche[n] = { color: new T.Color(TIPI[n][0]), userData: { trama: TIPI[n][1], lucido: TIPI[n][2], tipo: n } });
  function pz(g, geo, n, x, y, z) { const m = new T.Mesh(geo, typeof n === 'string' ? mk(n) : n); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; }
  const blocco = (g, w, h, d, n, x, y, z) => pz(g, new T.BoxGeometry(w, h, d), n, x, y, z);
  const tubo = (g, r, len, n, x, y, z, seg, r2) => { const m = pz(g, new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, seg || 12), n, x, y, z); m.rotation.x = PI / 2; return m; };
  const perno = (g, r, len, n, x, y, z) => { const m = pz(g, new T.CylinderGeometry(r, r, len, 8), n, x, y, z); m.rotation.z = PI / 2; return m; };
  const uovo = (g, rx, ry, rz, n, x, y, z) => { const m = pz(g, new T.SphereGeometry(1, 10, 7), n, x, y, z); m.scale.set(rx, ry, rz); return m; };
  function dito(g, r, len, n, x, y, z, rx, ry, rz) { const m = pz(g, new T.CapsuleGeometry(r, len, 2, 6), n, x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); return m; }   // la capsula nasce dritta lungo y
  function profilo(g, punti, spessore, n, x, smusso) {   // profilo laterale [[z, y], ...] estruso sull'asse x, con gli spigoli smussati
    const sh = new T.Shape(); punti.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath();
    const b = smusso === undefined ? 0.006 : smusso;
    const geo = new T.ExtrudeGeometry(sh, { depth: spessore - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -(spessore - 2 * b) / 2); geo.rotateY(-PI / 2); geo.computeVertexNormals();
    const m = pz(g, geo, n, x || 0, 0, 0); return m;
  }
  // tubo a sezione qualsiasi (ottagono, astina...) lungo z
  function sezione(g, w, h, sm, z0, z1, n, y) { const s = [[-w / 2 + sm, -h / 2], [w / 2 - sm, -h / 2], [w / 2, -h / 2 + sm], [w / 2, h / 2 - sm], [w / 2 - sm, h / 2], [-w / 2 + sm, h / 2], [-w / 2, h / 2 - sm], [-w / 2, -h / 2 + sm]], sh = new T.Shape(); s.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); const geo = new T.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }); geo.translate(0, y || 0, z0); return pz(g, geo, n); }
  function slitta(g, z0, z1, y, lo) { blocco(g, 0.034, 0.012, z1 - z0, 'acc', 0, y, (z0 + z1) / 2); if (!lo) for (let z = z0 + 0.012; z < z1; z += 0.024) blocco(g, 0.042, 0.009, 0.013, 'nero', 0, y + 0.009, z); }
  function grilletto(g, z, y) { const t = pz(g, new T.TorusGeometry(0.032, 0.0055, 5, 12, PI), 'acc', 0, y, z); t.rotation.set(0, PI / 2, PI); blocco(g, 0.01, 0.034, 0.009, 'accC', 0, y + 0.004, z - 0.004).rotation.x = 0.35; }
  function volata(g, r, z, y, lo) { tubo(g, r, 0.07, 'acc', 0, y, z, 10); tubo(g, r * 0.62, 0.012, 'buio', 0, y, z - 0.031, 8); if (!lo) for (let i = 0; i < 3; i++) [-1, 1].forEach(s => blocco(g, 0.004, r * 0.9, 0.009, 'buio', s * r * 0.97, y, z + 0.022 - i * 0.02)); }
  function viti(g, lista, x) { lista.forEach(p => [-1, 1].forEach(s => perno(g, p[2] || 0.006, 0.004, 'accC', s * x, p[1], p[0]))); }
  let texVetro = null;
  function vetro() {   // il vetro del mirino: appena azzurro, con il punto e il cerchietto della cometa al centro
    if (!texVetro) { const [cv, x] = B.tela(64, 64); x.fillStyle = 'rgba(150,215,255,.16)'; x.fillRect(0, 0, 64, 64); x.strokeStyle = 'rgba(190,235,255,.5)'; x.lineWidth = 2; x.strokeRect(1, 1, 62, 62); x.strokeStyle = 'rgba(110,225,255,.95)'; x.lineWidth = 1.6; x.beginPath(); x.arc(32, 32, 9, 0, 7); x.stroke(); x.fillStyle = '#9ff0ff'; x.beginPath(); x.arc(32, 32, 2.2, 0, 7); x.fill(); texVetro = B.tex(cv); texVetro.name = 'fronte:vetro'; }
    return new T.MeshBasicMaterial({ map: texVetro, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, name: 'fronte:vetro' });
  }
  function olografico(g, y, z, lo) {
    const o = new T.Group(); o.position.set(0, y, z); g.add(o);
    blocco(o, 0.062, 0.016, 0.1, 'acc', 0, 0.004, 0); if (lo) { blocco(o, 0.06, 0.05, 0.06, 'acc', 0, 0.034, 0); return o; }
    [-1, 1].forEach(s => { blocco(o, 0.007, 0.052, 0.07, 'acc', s * 0.0275, 0.036, -0.005); blocco(o, 0.004, 0.02, 0.03, 'nero', s * 0.033, 0.022, 0.02); });
    blocco(o, 0.062, 0.008, 0.07, 'acc', 0, 0.064, -0.005); blocco(o, 0.05, 0.02, 0.028, 'nero', 0, 0.02, 0.05); perno(o, 0.008, 0.012, 'accC', 0.036, 0.012, 0.03);
    const v = pz(o, new T.PlaneGeometry(0.048, 0.046), vetro(), 0, 0.036, -0.03); v.userData.vetro = true;
    return o;
  }
  function cannocchiale(g, y, z, len, r, lo) {
    const o = new T.Group(); o.position.set(0, y, z); g.add(o);
    tubo(o, r, len, 'acc', 0, 0, 0, 12); tubo(o, r * 1.45, len * 0.24, 'acc', 0, 0, -len * 0.5, 12, r * 1.05); tubo(o, r * 1.3, len * 0.2, 'acc', 0, 0, len * 0.5, 12); tubo(o, r * 1.38, 0.012, 'gomma', 0, 0, len * 0.6, 12);
    [-len * 0.2, len * 0.2].forEach(zz => { blocco(o, r * 1.5, r * 1.6, 0.022, 'nero', 0, -r * 1.3, zz); if (!lo) perno(o, 0.006, r * 3.3, 'accC', 0, -r * 1.3, zz); });
    if (!lo) { tubo(o, r * 0.55, r * 1.3, 'nero', 0, r * 1.3, 0, 8).rotation.x = 0; perno(o, r * 0.55, r * 1.3, 'nero', r * 1.3, 0, 0); }
    pz(o, new T.CircleGeometry(r * 1.3, 14), 'lente', 0, 0, -len * 0.622).rotation.y = PI;
    return o;
  }
  /* ---------- le braccia: maniche del colore della squadra, guanti scuri ---------- */
  function avambraccio(g, px, py, pz_, gx, gy, gz) {   // dal polso (p) al gomito (g)
    const a = new T.Vector3(px, py, pz_), b = new T.Vector3(gx, gy, gz), d = b.clone().sub(a), L = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
    const m = pz(g, new T.CylinderGeometry(0.066, 0.036, L, 10, 3), 'manica', (px + gx) / 2, (py + gy) / 2, (pz_ + gz) / 2); m.quaternion.copy(q); m.scale.set(1, 1, 0.88);
    const c = pz(g, new T.CylinderGeometry(0.039, 0.037, 0.035, 10), 'polso', px + d.x / L * 0.012, py + d.y / L * 0.012, pz_ + d.z / L * 0.012); c.quaternion.copy(q); c.scale.set(1, 1, 0.9);
    for (let i = 1; i <= 3; i++) { const k = 0.13 * i, r = pz(g, new T.TorusGeometry(0.036 + 0.03 * k + 0.003, 0.004, 4, 10), 'manica', px + d.x * k, py + d.y * k, pz_ + d.z * k); r.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), PI / 2)); r.scale.set(1, 0.88, 1); }   // pieghe della manica
  }
  // mano destra sull'impugnatura (centro dell'impugnatura in y, z; mezza larghezza w)
  function manoDestra(g, y, z, w) {
    const x = w + 0.012;
    uovo(g, 0.024, 0.05, 0.044, 'guanto', x + 0.006, y + 0.012, z + 0.012); uovo(g, 0.03, 0.03, 0.032, 'guanto', 0.006, y + 0.052, z + 0.04);   // dorso e incavo del pollice
    blocco(g, 0.012, 0.03, 0.05, 'nocca', x + 0.024, y + 0.02, z + 0.005);
    for (let i = 0; i < 3; i++) { const yy = y + 0.018 - i * 0.024, zz = z - 0.03 + i * 0.007; dito(g, 0.0115, 0.05, 'guanto', 0, yy, zz - 0.004, 0, 0, PI / 2); dito(g, 0.011, 0.02, 'guanto', -x + 0.002, yy, zz + 0.014, PI / 2, 0, 0); dito(g, 0.0115, 0.026, 'guanto', x, yy + 0.002, zz + 0.018, PI / 2, 0, 0); }
    dito(g, 0.011, 0.05, 'guanto', x - 0.004, y + 0.047, z - 0.04, PI / 2 - 0.12, 0, 0); dito(g, 0.012, 0.045, 'guanto', -x + 0.003, y + 0.044, z - 0.012, PI / 2 - 0.2, 0, 0);   // indice lungo il fusto, pollice a sinistra
    avambraccio(g, x * 0.6, y - 0.012, z + 0.062, 0.3, y - 0.36, z + 0.66);
  }
  // mano sinistra sotto l'astina (y = fondo dell'astina, w = mezza larghezza)
  function manoSinistra(g, y, z, w) {
    uovo(g, 0.044, 0.022, 0.052, 'guanto', -0.006, y - 0.016, z + 0.004); blocco(g, 0.05, 0.012, 0.05, 'nocca', -0.006, y - 0.034, z + 0.004);
    dito(g, 0.012, 0.05, 'guanto', -w - 0.01, y + 0.03, z - 0.02, PI / 2 - 0.25, 0, 0); uovo(g, 0.02, 0.026, 0.03, 'guanto', -w - 0.004, y + 0.006, z + 0.022);   // pollice lungo il fianco sinistro
    for (let i = 0; i < 4; i++) { const zz = z - 0.036 + i * 0.024; dito(g, 0.0115, 0.034, 'guanto', w + 0.009, y + 0.016, zz, 0, 0, 0.12); dito(g, 0.011, 0.016, 'guanto', w - 0.004, y + 0.044, zz, 0, 0, 1.1); }
    avambraccio(g, -0.03, y - 0.03, z + 0.06, -0.3, y - 0.38, z + 0.88);
  }
  const scatto = (s, dt, colpo, dur) => { if (colpo) s.k = dur; s.k = Math.max(0, (s.k || 0) - dt); return s.k / dur; };
  const fuori = r => (r <= 0 ? 0 : r < 0.32 ? r / 0.32 : r < 0.62 ? 1 : Math.max(0, (1 - r) / 0.38));   // caricatore: esce, resta fuori, rientra
  const mobile = (g, nome, x, y, z) => { const m = new T.Group(); m.userData.pezzo = nome; m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };

  /* ---------- i modelli. 'lo' = versione semplice per chi la tiene in mano da lontano (niente braccia, niente minuterie) ---------- */
  const MODELLI = {
    // Falco: fucile d'assalto. Fusto scuro, astina e calcio verde oliva, filetto d'oro della Milizia.
    falco(lo) {
      const g = new T.Group();
      profilo(g, [[-0.2, 0.07], [0.27, 0.07], [0.3, 0.05], [0.3, -0.035], [0.12, -0.055], [0.03, -0.075], [-0.09, -0.075], [-0.2, -0.045]], 0.07, 'acc');
      profilo(g, [[0.29, 0.05], [0.47, 0.035], [0.535, 0.035], [0.54, -0.1], [0.5, -0.115], [0.43, -0.05], [0.3, -0.03]], 0.054, 'oliva', 0, 0.01);   // calcio
      blocco(g, 0.058, 0.14, 0.014, 'gomma', 0, -0.035, 0.545); blocco(g, 0.03, 0.03, 0.2, 'acc', 0, 0.032, 0.38);
      profilo(g, [[0.06, -0.06], [0.12, -0.06], [0.17, -0.21], [0.15, -0.228], [0.095, -0.228], [0.05, -0.085]], 0.06, 'nero', 0, 0.012);     // impugnatura
      grilletto(g, 0.035, -0.083);
      const car = mobile(g, 'car'); profilo(car, [[-0.065, -0.07], [0.0, -0.07], [0.035, -0.2], [0.01, -0.27], [-0.07, -0.258], [-0.085, -0.12]], 0.044, 'accC', 0, 0.006);
      if (!lo) { for (let i = 0; i < 3; i++) blocco(car, 0.048, 0.006, 0.07, 'acc', 0, -0.13 - i * 0.04, -0.035 - i * 0.008).rotation.x = 0.22; blocco(car, 0.05, 0.016, 0.085, 'nero', 0, -0.266, -0.03).rotation.x = 0.12; }
      sezione(g, 0.066, 0.094, 0.016, -0.49, -0.19, 'oliva', 0.005);   // astina
      if (!lo) { for (let i = 0; i < 5; i++) [-1, 1].forEach(s => { blocco(g, 0.006, 0.014, 0.036, 'buio', s * 0.031, 0.018, -0.24 - i * 0.05); blocco(g, 0.006, 0.014, 0.036, 'buio', s * 0.031, -0.016, -0.24 - i * 0.05); });
        [-1, 1].forEach(s => { blocco(g, 0.004, 0.008, 0.3, 'oro', s * 0.0355, -0.03, 0.05); blocco(g, 0.004, 0.05, 0.11, 'buio', s * 0.0345, 0.022, 0.0); blocco(g, 0.005, 0.03, 0.07, 'accC', 0.0345 * s, 0.02, s > 0 ? 0.0 : 0.02); });
        viti(g, [[0.2, -0.02], [0.03, -0.045], [-0.15, -0.02], [0.24, 0.03, 0.008]], 0.036); blocco(g, 0.012, 0.014, 0.03, 'accC', -0.04, -0.01, 0.1); blocco(g, 0.014, 0.022, 0.05, 'acc', 0.04, 0.04, 0.2); }
      tubo(g, 0.014, 0.2, 'accC', 0, 0.012, -0.58); blocco(g, 0.03, 0.045, 0.035, 'acc', 0, 0.03, -0.52); volata(g, 0.021, -0.675, 0.012, lo);
      slitta(g, -0.46, 0.25, 0.076, lo); olografico(g, 0.09, -0.02, lo);
      if (!lo) { blocco(g, 0.012, 0.03, 0.014, 'acc', 0, 0.1, -0.44); blocco(g, 0.03, 0.02, 0.02, 'acc', 0, 0.09, 0.22); }
      const leva = mobile(g, 'ot'); blocco(leva, 0.05, 0.016, 0.03, 'accC', 0, 0.056, 0.24); blocco(leva, 0.022, 0.012, 0.018, 'acc', -0.034, 0.056, 0.245);
      if (!lo) { manoDestra(g, -0.14, 0.11, 0.03); manoSinistra(mobile(g, 'sx'), -0.042, -0.33, 0.033); }
      const s = {};
      return { root: g, bocca: -0.71, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.06), r = fuori(i.ric); P_.ot.position.z = k * 0.035; P_.car.position.set(0, -r * 0.26, r * 0.05); P_.car.rotation.x = r * 0.4; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.3); P_.sx.rotation.x = r * 0.35; } };
    },
    // Vespa: mitraglietta corta con calcio a filo e caricatore dritto. Nero e giallo vespa.
    vespa(lo) {
      const g = new T.Group();
      profilo(g, [[-0.16, 0.065], [0.17, 0.065], [0.19, 0.04], [0.19, -0.05], [-0.02, -0.06], [-0.16, -0.05]], 0.066, 'acc');
      profilo(g, [[0.04, -0.05], [0.1, -0.05], [0.14, -0.2], [0.12, -0.215], [0.075, -0.215], [0.03, -0.07]], 0.056, 'nero', 0, 0.012);
      grilletto(g, 0.015, -0.07);
      const car = mobile(g, 'car'); blocco(car, 0.038, 0.24, 0.05, 'accC', 0, -0.17, -0.06); blocco(car, 0.044, 0.022, 0.056, 'giallo', 0, -0.29, -0.06); if (!lo) [-0.12, -0.2].forEach(y => blocco(car, 0.041, 0.005, 0.052, 'acc', 0, y, -0.06));
      blocco(g, 0.05, 0.06, 0.07, 'acc', 0, -0.075, -0.06);
      [-1, 1].forEach(s => { tubo(g, 0.006, 0.26, 'accC', s * 0.025, 0.02, 0.32, 6); }); blocco(g, 0.06, 0.085, 0.014, 'gomma', 0, -0.01, 0.455); blocco(g, 0.056, 0.02, 0.03, 'acc', 0, 0.02, 0.2);
      tubo(g, 0.027, 0.2, 'nero', 0, 0.005, -0.26, 10); if (!lo) for (let i = 0; i < 4; i++) [-1, 1].forEach(s => blocco(g, 0.006, 0.012, 0.028, 'buio', s * 0.025, 0.005, -0.19 - i * 0.042));
      tubo(g, 0.013, 0.08, 'accC', 0, 0.005, -0.4); tubo(g, 0.008, 0.01, 'buio', 0, 0.005, -0.436, 8);
      blocco(g, 0.07, 0.01, 0.25, 'giallo', 0, -0.045, 0.0);
      if (!lo) { viti(g, [[0.14, 0.0], [-0.1, -0.02], [0.05, 0.03]], 0.034); [-1, 1].forEach(s => blocco(g, 0.004, 0.04, 0.09, 'buio', s * 0.0325, 0.02, 0.02)); blocco(g, 0.005, 0.026, 0.06, 'accC', 0.0325, 0.02, 0.03); blocco(g, 0.014, 0.012, 0.03, 'accC', -0.038, -0.02, 0.07); }
      slitta(g, -0.14, 0.16, 0.07, lo); olografico(g, 0.084, 0.0, lo);
      const ot = mobile(g, 'ot'); blocco(ot, 0.014, 0.02, 0.04, 'accC', -0.04, 0.03, 0.08); if (!lo) perno(ot, 0.009, 0.02, 'nero', -0.054, 0.03, 0.08);
      if (!lo) { manoDestra(g, -0.13, 0.085, 0.028); manoSinistra(mobile(g, 'sx'), -0.035, -0.2, 0.03); }
      const s = {};
      return { root: g, bocca: -0.45, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.045), r = fuori(i.ric); P_.ot.position.z = k * 0.03; P_.car.position.y = -r * 0.28; P_.car.rotation.x = r * 0.25; P_.sx.position.set(-r * 0.02, -r * 0.22, r * 0.2); P_.sx.rotation.x = r * 0.3; } };
    },
    // Bufera: fucile a pompa. Legno caldo, tubo serbatoio sotto la canna, pompa che scorre a ogni colpo.
    bufera(lo) {
      const g = new T.Group();
      profilo(g, [[-0.1, 0.06], [0.2, 0.06], [0.22, 0.03], [0.22, -0.05], [-0.1, -0.05]], 0.068, 'acc');
      profilo(g, [[0.2, 0.045], [0.5, 0.0], [0.53, -0.01], [0.54, -0.14], [0.5, -0.15], [0.3, -0.07], [0.2, -0.05]], 0.056, 'legno', 0, 0.014);
      blocco(g, 0.056, 0.14, 0.016, 'gomma', 0, -0.075, 0.545); grilletto(g, 0.08, -0.06);
      tubo(g, 0.018, 0.6, 'acc', 0, 0.03, -0.38, 12); tubo(g, 0.012, 0.012, 'buio', 0, 0.03, -0.676, 10); tubo(g, 0.016, 0.48, 'accC', 0, -0.012, -0.32, 10); tubo(g, 0.019, 0.02, 'acc', 0, -0.012, -0.56, 10);
      blocco(g, 0.008, 0.012, 0.56, 'acc', 0, 0.052, -0.38); blocco(g, 0.014, 0.05, 0.02, 'acc', 0, 0.01, -0.5);
      if (!lo) { [-1, 1].forEach(s => blocco(g, 0.004, 0.034, 0.1, 'buio', s * 0.0335, 0.012, 0.03)); blocco(g, 0.006, 0.026, 0.085, 'accC', 0.0335, 0.012, 0.035); viti(g, [[0.17, 0.02], [-0.06, -0.02], [0.1, -0.03]], 0.035); blocco(g, 0.03, 0.01, 0.1, 'buio', 0, -0.052, 0.0); }
      const pompa = mobile(g, 'ot'); sezione(pompa, 0.064, 0.05, 0.014, -0.42, -0.22, 'legnoS', -0.02);
      if (!lo) for (let i = 0; i < 7; i++) [-1, 1].forEach(s => blocco(pompa, 0.004, 0.036, 0.01, 'legno', s * 0.032, -0.02, -0.4 + i * 0.027));
      uovo(g, 0.006, 0.006, 0.006, 'oro', 0, 0.062, -0.655);
      if (!lo) { manoDestra(g, -0.1, 0.27, 0.026); manoSinistra(pompa, -0.046, -0.32, 0.032); }
      const s = {};
      return { root: g, bocca: -0.68, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.45), r = fuori(i.ric), p = k > 0.25 ? Math.sin((1 - (k - 0.25) / 0.75) * PI) : 0; P_.ot.position.z = p * 0.09; g.rotation.z = r * 0.35; } };
    },
    // Aquila: fucile di precisione color sabbia, cannocchiale lungo e otturatore a leva.
    aquila(lo) {
      const g = new T.Group();
      profilo(g, [[-0.2, 0.06], [0.24, 0.06], [0.26, 0.03], [0.26, -0.05], [-0.2, -0.05]], 0.064, 'acc');
      profilo(g, [[0.24, 0.05], [0.5, 0.05], [0.56, 0.02], [0.57, -0.13], [0.52, -0.14], [0.36, -0.08], [0.26, -0.06]], 0.056, 'sabbia', 0, 0.012);
      blocco(g, 0.05, 0.03, 0.16, 'sabbiaS', 0, 0.07, 0.43); blocco(g, 0.056, 0.15, 0.016, 'gomma', 0, -0.055, 0.575);
      profilo(g, [[0.1, -0.05], [0.15, -0.05], [0.2, -0.19], [0.18, -0.205], [0.13, -0.205], [0.08, -0.07]], 0.054, 'sabbiaS', 0, 0.012);
      grilletto(g, 0.06, -0.07);
      profilo(g, [[-0.62, 0.035], [-0.2, 0.045], [-0.2, -0.05], [-0.6, -0.035]], 0.058, 'sabbia', 0, 0.012);
      if (!lo) for (let i = 0; i < 5; i++) [-1, 1].forEach(s => blocco(g, 0.006, 0.014, 0.045, 'buio', s * 0.027, 0.0, -0.27 - i * 0.065));
      tubo(g, 0.014, 0.42, 'accC', 0, 0.012, -0.78, 10, 0.011); volata(g, 0.022, -1.0, 0.012, lo);
      const car = mobile(g, 'car'); blocco(car, 0.04, 0.1, 0.07, 'acc', 0, -0.08, -0.03); blocco(car, 0.044, 0.014, 0.074, 'nero', 0, -0.13, -0.03);
      cannocchiale(g, 0.12, -0.05, 0.36, 0.026, lo);
      [-1, 1].forEach(s => blocco(g, 0.008, 0.008, 0.2, 'acc', s * 0.02, -0.06, -0.5));   // bipiede chiuso
      if (!lo) { viti(g, [[0.2, 0.0], [-0.1, 0.01], [0.0, -0.03]], 0.033); blocco(g, 0.005, 0.03, 0.09, 'buio', 0.0325, 0.03, 0.06); }
      const leva = mobile(g, 'ot', 0.035, 0.04, 0.16); blocco(leva, 0.045, 0.012, 0.012, 'accC', 0.02, 0, 0); uovo(leva, 0.013, 0.013, 0.013, 'nero', 0.048, 0, 0);
      if (!lo) { manoDestra(g, -0.12, 0.14, 0.026); manoSinistra(mobile(g, 'sx'), -0.045, -0.36, 0.03); }
      const s = {};
      return { root: g, bocca: -1.04, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 1.1), r = fuori(i.ric), b = k > 0.2 && k < 0.85 ? Math.sin((k - 0.2) / 0.65 * PI) : 0; P_.ot.rotation.z = -b * 1.2; P_.ot.position.z = 0.16 + b * 0.06; P_.car.position.y = -r * 0.2; P_.sx.position.set(0, -r * 0.16, r * 0.3); P_.sx.rotation.x = r * 0.3; } };
    },
    // Tuono: mitragliatrice con cassetta di munizioni sotto, maniglia e scudo forato sulla canna.
    tuono(lo) {
      const g = new T.Group();
      profilo(g, [[-0.22, 0.08], [0.25, 0.08], [0.28, 0.05], [0.28, -0.06], [-0.22, -0.06]], 0.086, 'acc');
      profilo(g, [[0.27, 0.05], [0.5, 0.04], [0.53, -0.12], [0.48, -0.13], [0.3, -0.06]], 0.058, 'verde', 0, 0.012); blocco(g, 0.06, 0.16, 0.016, 'gomma', 0, -0.04, 0.53);
      profilo(g, [[0.08, -0.06], [0.14, -0.06], [0.18, -0.21], [0.16, -0.226], [0.11, -0.226], [0.07, -0.08]], 0.06, 'nero', 0, 0.012);
      grilletto(g, 0.05, -0.08);
      const car = mobile(g, 'car'); blocco(car, 0.11, 0.12, 0.13, 'verde', 0.01, -0.12, -0.06); blocco(car, 0.112, 0.012, 0.132, 'oro', 0.01, -0.07, -0.06); if (!lo) { blocco(car, 0.114, 0.006, 0.134, 'nero', 0.01, -0.15, -0.06); perno(car, 0.01, 0.006, 'accC', 0.068, -0.11, -0.06); blocco(car, 0.03, 0.02, 0.05, 'oro', -0.02, -0.052, -0.06); }
      tubo(g, 0.034, 0.36, 'acc', 0, 0.02, -0.4, 12); if (!lo) for (let i = 0; i < 6; i++) [-1, 1].forEach(s => { blocco(g, 0.006, 0.016, 0.026, 'buio', s * 0.033, 0.02, -0.26 - i * 0.05); blocco(g, 0.016, 0.006, 0.026, 'buio', s * 0.014, 0.052, -0.26 - i * 0.05); });
      tubo(g, 0.017, 0.12, 'accC', 0, 0.02, -0.64, 10); volata(g, 0.026, -0.71, 0.02, lo);
      const man = new T.Group(); man.position.set(0, 0.13, -0.02); g.add(man); blocco(man, 0.02, 0.012, 0.16, 'nero', 0, 0, 0); [-0.07, 0.07].forEach(z => blocco(man, 0.016, 0.05, 0.012, 'acc', 0, -0.025, z));
      [-1, 1].forEach(s => blocco(g, 0.01, 0.01, 0.24, 'acc', s * 0.022, -0.04, -0.5));
      if (!lo) { blocco(g, 0.07, 0.01, 0.2, 'nero', 0, 0.083, 0.14); viti(g, [[0.22, 0.0], [-0.16, 0.0], [0.0, 0.04], [0.1, -0.03]], 0.044); blocco(g, 0.02, 0.012, 0.014, 'acc', 0, 0.096, 0.2); blocco(g, 0.012, 0.03, 0.012, 'acc', 0, 0.07, -0.56); }
      const ot = mobile(g, 'ot'); blocco(ot, 0.014, 0.024, 0.04, 'accC', 0.05, 0.03, 0.06); if (!lo) perno(ot, 0.008, 0.02, 'nero', 0.064, 0.03, 0.06);
      if (!lo) { manoDestra(g, -0.14, 0.13, 0.03); manoSinistra(mobile(g, 'sx'), -0.026, -0.36, 0.035); }
      const s = {};
      return { root: g, bocca: -0.74, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.06), r = fuori(i.ric); P_.ot.position.z = k * 0.03; P_.car.position.set(r * 0.08, -r * 0.22, 0); g.rotation.z = r * 0.25; P_.sx.position.set(-r * 0.02, -r * 0.2, r * 0.26); P_.sx.rotation.x = r * 0.3; } };
    },
    // Saetta: fucile a raffica compatto (caricatore dietro l'impugnatura), grigio e azzurro, mirino lungo.
    saetta(lo) {
      const g = new T.Group();
      profilo(g, [[-0.28, 0.07], [0.32, 0.07], [0.36, 0.045], [0.38, -0.08], [0.2, -0.095], [-0.05, -0.085], [-0.28, -0.05]], 0.08, 'grigio', 0, 0.012);
      blocco(g, 0.07, 0.15, 0.016, 'gomma', 0, -0.02, 0.385);
      profilo(g, [[-0.08, -0.08], [-0.02, -0.08], [0.03, -0.23], [0.01, -0.245], [-0.045, -0.245], [-0.09, -0.095]], 0.06, 'nero', 0, 0.012);
      grilletto(g, -0.09, -0.1);
      const car = mobile(g, 'car'); profilo(car, [[0.2, -0.09], [0.29, -0.09], [0.3, -0.21], [0.21, -0.21]], 0.046, 'accC', 0, 0.006); if (!lo) blocco(car, 0.05, 0.014, 0.1, 'nero', 0, -0.212, 0.252);
      [-1, 1].forEach(s => blocco(g, 0.004, 0.012, 0.42, 'azz', s * 0.0405, 0.0, 0.02));
      if (!lo) { for (let i = 0; i < 4; i++) [-1, 1].forEach(s => blocco(g, 0.005, 0.016, 0.04, 'buio', s * 0.04, 0.035, -0.22 + i * 0.055)); [-1, 1].forEach(s => blocco(g, 0.005, 0.03, 0.08, 'buio', s * 0.04, 0.03, 0.2)); blocco(g, 0.006, 0.022, 0.066, 'accC', 0.04, 0.03, 0.2); viti(g, [[0.32, -0.03], [-0.2, -0.02], [0.1, -0.06], [-0.24, 0.04]], 0.041); profilo(g, [[-0.28, -0.05], [-0.14, -0.078], [-0.14, -0.092], [-0.27, -0.066]], 0.05, 'nero', 0, 0.004); }
      tubo(g, 0.015, 0.14, 'accC', 0, 0.01, -0.35, 10); volata(g, 0.022, -0.425, 0.01, lo);
      slitta(g, -0.24, 0.3, 0.076, lo); cannocchiale(g, 0.118, -0.02, 0.2, 0.02, lo);
      const ot = mobile(g, 'ot'); blocco(ot, 0.02, 0.02, 0.05, 'azz', -0.044, 0.04, 0.18);
      if (!lo) { manoDestra(g, -0.16, -0.03, 0.028); manoSinistra(mobile(g, 'sx'), -0.07, -0.21, 0.04); }
      const s = {};
      return { root: g, bocca: -0.46, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.05), r = fuori(i.ric); P_.ot.position.z = k * 0.03; P_.car.position.set(0, -r * 0.24, r * 0.05); P_.car.rotation.x = -r * 0.3; P_.sx.position.set(-r * 0.02, -r * 0.16, r * 0.34); P_.sx.rotation.x = r * 0.3; } };
    },
    // Grillo: pistola con carrello che scorre a ogni colpo e un grillo inciso d'oro. Si tiene con due mani.
    grillo(lo) {
      const g = new T.Group();
      const carr = mobile(g, 'ot'); profilo(carr, [[-0.17, 0.045], [0.06, 0.045], [0.07, 0.03], [0.07, -0.005], [-0.17, -0.005]], 0.048, 'accC', 0, 0.007);
      if (!lo) { for (let i = 0; i < 6; i++) [-1, 1].forEach(s => blocco(carr, 0.004, 0.03, 0.0035, 'acc', s * 0.0235, 0.02, 0.018 + i * 0.0085)); blocco(carr, 0.002, 0.012, 0.03, 'oro', -0.0245, 0.02, -0.08); blocco(carr, 0.004, 0.018, 0.045, 'buio', 0.0235, 0.026, -0.04); }
      blocco(carr, 0.008, 0.014, 0.008, 'acc', 0, 0.052, -0.16); blocco(carr, 0.022, 0.012, 0.008, 'acc', 0, 0.051, 0.055); tubo(carr, 0.008, 0.012, 'buio', 0, 0.022, -0.168, 8);
      profilo(g, [[-0.15, -0.005], [0.04, -0.005], [0.07, -0.16], [0.05, -0.18], [0.0, -0.18], [-0.01, -0.03], [-0.15, -0.025]], 0.044, 'nero', 0, 0.01);
      grilletto(g, -0.04, -0.035); if (!lo) { blocco(g, 0.03, 0.008, 0.07, 'acc', 0, -0.03, -0.11); viti(g, [[0.03, -0.09], [-0.05, -0.015, 0.004]], 0.023); }
      const car = mobile(g, 'car'); blocco(car, 0.03, 0.03, 0.04, 'acc', 0, -0.19, 0.03);
      if (!lo) {
        manoDestra(g, -0.1, 0.035, 0.022);
        const sx = mobile(g, 'sx'); uovo(sx, 0.022, 0.05, 0.046, 'guanto', -0.044, -0.1, 0.02); for (let i = 0; i < 4; i++) dito(sx, 0.0115, 0.05, 'guanto', -0.002, -0.058 - i * 0.023, -0.043 + i * 0.006, 0, 0, PI / 2); dito(sx, 0.012, 0.05, 'guanto', -0.034, -0.04, -0.02, PI / 2 - 0.15, 0, 0); avambraccio(sx, -0.045, -0.13, 0.06, -0.3, -0.46, 0.62);
      }
      const s = {};
      return { root: g, bocca: -0.18, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.08), r = fuori(i.ric); P_.ot.position.z = k * 0.05; P_.car.position.y = -r * 0.18; g.rotation.z = r * 0.4; P_.sx.position.set(-r * 0.05, -r * 0.14, r * 0.1); } };
    }
  };
  // dove sta in mano in prima persona (x a destra, y in basso, z avanti) e quanto e' grande
  const POSA = {
    // mira = altezza della linea di mira nel modello (per centrare il mirino quando si mira)
    falco: { x: 0.21, y: -0.2, z: -0.58, s: 0.6, mira: 0.126 }, vespa: { x: 0.2, y: -0.19, z: -0.5, s: 0.66, mira: 0.12 },
    bufera: { x: 0.21, y: -0.19, z: -0.58, s: 0.6, mira: 0.064 }, aquila: { x: 0.22, y: -0.21, z: -0.6, s: 0.56, mira: 0.12 },
    tuono: { x: 0.22, y: -0.215, z: -0.6, s: 0.58, mira: 0.1 }, saetta: { x: 0.21, y: -0.2, z: -0.55, s: 0.62, mira: 0.118 },
    grillo: { x: 0.19, y: -0.17, z: -0.42, s: 0.8, mira: 0.061 }
  };

  /* ---------- la trama (metallo spazzolato, polimero, legno, stoffa: una per canale) e il materiale ---------- */
  let texTrama = null, texAmb = null, matArma = null, matSagoma = null;
  function trama() {
    if (texTrama) return texTrama;
    const S = 256, d = new Uint8Array(S * S * 4), h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y, px, py) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (a, b) => h(((a % px) + px) % px, ((b % py) + py) % py); return (w(xi, yi) * (1 - u) + w(xi + 1, yi) * u) * (1 - v) + (w(xi, yi + 1) * (1 - u) + w(xi + 1, yi + 1) * u) * v; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S, k = (j * S + i) * 4;
      const graffi = Math.min(0.6, Math.pow(vn(u * 6, v * 90, 6, 90), 14) * 2.2 + Math.pow(vn(u * 3 + 9, v * 40, 3, 40), 22) * 3);
      const met = 0.46 + (vn(u * 4, v * 128, 4, 128) - 0.5) * 0.16 + (vn(u * 5, v * 5, 5, 5) - 0.5) * 0.18 + graffi * 0.22;
      const pol = 0.5 + (h(i, j) - 0.5) * 0.1 + (vn(u * 64, v * 64, 64, 64) - 0.5) * 0.12 + (vn(u * 4, v * 4, 4, 4) - 0.5) * 0.08;
      const on = vn(u * 3, v * 3, 3, 3), leg = 0.5 + Math.sin((v * 14 + on * 2.2) * PI * 2) * 0.06 + (vn(u * 8, v * 96, 8, 96) - 0.5) * 0.2 + (on - 0.5) * 0.14;
      const sto = 0.5 + Math.sin(u * PI * 2 * 48) * Math.sin(v * PI * 2 * 48) * 0.13 + (vn(u * 32, v * 32, 32, 32) - 0.5) * 0.1 + (vn(u * 3, v * 3, 3, 3) - 0.5) * 0.22;
      d[k] = Math.max(0, Math.min(255, met * 255)); d[k + 1] = Math.max(0, Math.min(255, pol * 255)); d[k + 2] = Math.max(0, Math.min(255, leg * 255)); d[k + 3] = Math.max(0, Math.min(255, sto * 255));
    }
    texTrama = new T.DataTexture(d, S, S, T.RGBAFormat); texTrama.wrapS = texTrama.wrapT = T.RepeatWrapping; texTrama.magFilter = T.LinearFilter; texTrama.minFilter = T.LinearMipmapLinearFilter; texTrama.generateMipmaps = true; texTrama.anisotropy = 4; texTrama.name = 'fronte:trama'; texTrama.needsUpdate = true;
    return texTrama;
  }
  function ambiente() {   // quello che si specchia sul metallo: cielo chiaro sopra, terra scura sotto, il sole da una parte
    if (texAmb) return texAmb;
    const [cv, x] = B.tela(64, 32), g = x.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, '#8fa9c8'); g.addColorStop(0.42, '#cfd6da'); g.addColorStop(0.5, '#7d766a'); g.addColorStop(1, '#2a2622'); x.fillStyle = g; x.fillRect(0, 0, 64, 32);
    const s = x.createRadialGradient(44, 9, 0, 44, 9, 9); s.addColorStop(0, 'rgba(255,246,220,1)'); s.addColorStop(1, 'rgba(255,246,220,0)'); x.fillStyle = s; x.fillRect(30, 0, 30, 20);
    texAmb = new T.CanvasTexture(cv); texAmb.mapping = T.EquirectangularReflectionMapping; texAmb.name = 'fronte:riflesso'; return texAmb;
  }
  function materiale() {
    if (matArma) return matArma;
    const m = new T.MeshPhongMaterial({ name: 'fronte:arma', vertexColors: true, map: trama(), envMap: ambiente(), combine: T.AddOperation, reflectivity: 0.14, specular: 0x17191c, shininess: 34 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 peso;attribute float lucido;varying vec4 vPeso;varying float vLucido;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeso=peso;vLucido=lucido;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPeso;varying float vLucido;')
        .replace('#include <map_fragment>', 'float trama=dot(texture2D(map,vUv),vPeso);diffuseColor.rgb*=trama*2.0;')
        .replace('#include <specularmap_fragment>', 'float specularStrength=vLucido*(0.3+trama*1.4);');
    };
    m.customProgramCacheKey = () => 'fronte-arma';
    return (matArma = m);
  }
  /* fonde i pezzi di un'arma: una maglia per il corpo (con la mano destra) e una per ogni pezzo che si muove */
  function impacchetta(mod, opz) {
    const g = mod.root, P_ = {}, fuoriG = new T.Group(), gruppi = [g]; g.updateMatrixWorld(true);
    g.traverse(o => { if (o.userData.pezzo) gruppi.push(o); });
    const padrone = o => { let p = o.parent; while (p && p !== g && !p.userData.pezzo) p = p.parent; return p || g; };
    const vetri = []; g.traverse(o => { if (o.isMesh && o.userData.vetro) vetri.push(o); });
    const col = opz && opz.manica ? new T.Color(opz.manica) : null;
    gruppi.forEach(G => {
      const geo = fondi(G, { solo: o => !o.userData.vetro && padrone(o) === G, arma: true, tinta: col });
      const n = new T.Group(); if (G !== g) { n.position.copy(G.position); n.quaternion.copy(G.quaternion); P_[G.userData.pezzo] = n; }
      if (geo.attributes.position.count) { const m = new T.Mesh(geo, opz && opz.semplice ? sagomaMat() : materiale()); m.name = 'fronte:arma'; n.add(m); }
      fuoriG.add(n);
    });
    vetri.forEach(v => { const w = new T.Matrix4().copy(v.matrixWorld); v.removeFromParent(); v.matrix.copy(w); v.matrix.decompose(v.position, v.quaternion, v.scale); v.name = 'fronte:vetro'; fuoriG.add(v); });
    g.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    ['ot', 'car', 'sx'].forEach(k => { if (!P_[k]) P_[k] = new T.Group(); });
    return { root: fuoriG, P: P_ };
  }
  /* l'arma in mano a me: opz.manica = colore della manica (quello della squadra) */
  function inMano(id, opz) {
    const f = MODELLI[id] || MODELLI.falco, mod = f(false), pk = impacchetta(mod, opz), g0 = mod.root;
    return { root: pk.root, bocca: mod.bocca, posa: POSA[id] || POSA.falco, id, anim(t, dt, i) { mod.anim(pk.P, t, dt, i); pk.root.rotation.z = g0.rotation.z; } };
  }

  /* ---------- l'arma in mano agli altri (e a terra come bottino): la stessa forma senza minuterie, una maglia sola ---------- */
  const geoSag = {};
  function sagomaMat() { return matSagoma || (matSagoma = new T.MeshLambertMaterial({ name: 'fronte:sagoma', vertexColors: true })); }
  function geoSagoma(id) {
    if (geoSag[id]) return geoSag[id];
    const mod = (MODELLI[id] || MODELLI.falco)(true); mod.root.traverse(o => { if (o.isMesh && o.userData.vetro) o.removeFromParent(); });
    const geo = fondi(mod.root); mod.root.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); geo.userData.bocca = mod.bocca; geo.userData.condivisa = true;
    return (geoSag[id] = geo);
  }
  function sagoma(id) { const geo = geoSagoma(id), m = new T.Mesh(geo, sagomaMat()), g = new T.Group(); m.name = 'fronte:sagoma'; g.add(m); g.userData.bocca = geo.userData.bocca; return g; }

  /* ---------- fonde tanti pezzi in una geometria sola (il colore di ogni pezzo va sui suoi punti) ---------- */
  function fondi(radice, opz) {
    const pezzi = Array.isArray(radice) ? radice : null, P = [], Nn = [], Cc = [], U = [], m4 = new T.Matrix4(), n3 = new T.Matrix3(), inv = new T.Matrix4(), v = new T.Vector3(), c = new T.Color(), tiene = (opz && opz.solo) || null, arma = !!(opz && opz.arma), Pe = [], Lu = [], tinta = opz && opz.tinta;
    const uno = o => {
      if (!o.isMesh || (tiene && !tiene(o))) return; let g = o.geometry; if (g.index) g = g.toNonIndexed();
      m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, cc = g.attributes.color; if (o.material && o.material.color) c.copy(o.material.color); else c.setRGB(1, 1, 1);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z);
        if (n) { v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); Nn.push(v.x, v.y, v.z); } else Nn.push(0, 1, 0);
        if (cc) Cc.push(cc.getX(i) * c.r, cc.getY(i) * c.g, cc.getZ(i) * c.b); else Cc.push(c.r, c.g, c.b);
        if (u) U.push(u.getX(i), u.getY(i)); else U.push(0, 0);
      }
      if (arma) {   // trama e riflesso dal tipo di materiale; le maniche prendono il colore della squadra
        const ud = (o.material && o.material.userData) || {}, tr = ud.trama || 0, k0 = Cc.length - p.count * 3;
        for (let i = 0; i < p.count; i++) { Pe.push(tr === 0 ? 1 : 0, tr === 1 ? 1 : 0, tr === 2 ? 1 : 0, tr === 3 ? 1 : 0); Lu.push(ud.lucido === undefined ? 0.3 : ud.lucido); if (tinta && ud.tipo === 'manica') { Cc[k0 + i * 3] = tinta.r; Cc[k0 + i * 3 + 1] = tinta.g; Cc[k0 + i * 3 + 2] = tinta.b; } }
      }
      if (g !== o.geometry) g.dispose();
    };
    if (pezzi) pezzi.forEach(o => { o.updateMatrixWorld(true); o.traverse(uno); });
    else { radice.updateMatrixWorld(true); inv.copy(radice.matrixWorld).invert(); radice.traverse(uno); }
    if (arma) {   // uv: ogni faccia proiettata dal lato da cui si guarda (la trama corre lungo l'arma)
      for (let i = 0; i < P.length; i += 9) {
        const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
        const nx = Math.abs(ay * bz - az * by), ny = Math.abs(az * bx - ax * bz), nz = Math.abs(ax * by - ay * bx), K = 6.5;
        for (let k = 0; k < 3; k++) { const x = P[i + k * 3], y = P[i + k * 3 + 1], z = P[i + k * 3 + 2], j = (i / 3 + k) * 2; if (nx >= ny && nx >= nz) { U[j] = z * K; U[j + 1] = y * K; } else if (ny >= nz) { U[j] = z * K; U[j + 1] = x * K; } else { U[j] = x * K; U[j + 1] = y * K; } }
      }
    }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    if (arma) { geo.setAttribute('peso', new T.Float32BufferAttribute(Pe, 4)); geo.setAttribute('lucido', new T.Float32BufferAttribute(Lu, 1)); }
    return geo;
  }

  /* ---------- suoni (sintetizzati) ---------- */
  let ac = null, mst = null, rum = null;
  function audio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
    ac = new A(); mst = ac.createGain(); mst.gain.value = 0.6; mst.connect(ac.destination);
    rum = ac.createBuffer(1, ac.sampleRate * 1.2, ac.sampleRate); const d = rum.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }
  const muti = () => !ac || (B.Audio && B.Audio.effettiMuti && B.Audio.effettiMuti());
  function uscita(pan) { if (pan === undefined || !ac.createStereoPanner) return mst; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(mst); return p; }
  function rumore(out, t, tipo, f, q, v, dur) {
    const n = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = rum;
    fl.type = tipo; fl.frequency.value = f; if (q) fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(fl); fl.connect(g); g.connect(out); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02);
  }
  function tono(out, t, f0, f1, v, dur, forma) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = forma || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  const SPARI = {
    leggero: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 900 : 1700, 0.9, 0.3 * v, 0.07); tono(o, t, 260, 90, 0.18 * v, 0.06); },
    medio: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 600 : 1100, 0.7, 0.36 * v, 0.11); tono(o, t, 170, 55, 0.3 * v, 0.1); rumore(o, t + 0.02, 'lowpass', 500, 0, 0.08 * v, 0.25); },
    pesante: (o, t, v, l) => { rumore(o, t, 'lowpass', l ? 500 : 900, 0, 0.5 * v, 0.22); tono(o, t, 120, 40, 0.42 * v, 0.2); rumore(o, t + 0.05, 'lowpass', 350, 0, 0.12 * v, 0.6); },
    pompa: (o, t, v, l) => { rumore(o, t, 'lowpass', l ? 600 : 1200, 0, 0.55 * v, 0.28); tono(o, t, 140, 45, 0.4 * v, 0.18); if (!l) { rumore(o, t + 0.32, 'bandpass', 2400, 4, 0.08 * v, 0.05); rumore(o, t + 0.45, 'bandpass', 2000, 4, 0.08 * v, 0.05); } }
  };
  const S = {
    sblocca() { audio(); },
    // tipo di sparo, volume 0..1, pan -1..1, lontano = suono smorzato
    sparo(tipo, vol, pan, lontano) { if (muti() || vol < 0.02) return; (SPARI[tipo] || SPARI.medio)(uscita(pan), ac.currentTime, vol, lontano); },
    colpito() { if (muti()) return; rumore(mst, ac.currentTime, 'highpass', 3200, 0, 0.12, 0.035); },
    testa() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 1900, 1850, 0.12, 0.12, 'triangle'); tono(mst, t, 2850, 2800, 0.06, 0.1); },
    elimina() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 880, 870, 0.12, 0.09, 'triangle'); tono(mst, t + 0.08, 1320, 1310, 0.12, 0.14, 'triangle'); },
    ferito(pan) { if (muti()) return; const t = ac.currentTime, o = uscita(pan); rumore(o, t, 'lowpass', 400, 0, 0.3, 0.12); tono(o, t, 90, 50, 0.25, 0.12); },
    ricarica() { if (muti()) return; const t = ac.currentTime; rumore(mst, t + 0.05, 'bandpass', 2600, 5, 0.12, 0.04); rumore(mst, t + 0.55, 'bandpass', 1800, 5, 0.16, 0.05); rumore(mst, t + 0.75, 'bandpass', 3200, 6, 0.1, 0.03); },
    vuoto() { if (muti()) return; rumore(mst, ac.currentTime, 'bandpass', 3800, 8, 0.1, 0.03); },
    esplosione(vol, pan) { if (muti() || vol < 0.02) return; const t = ac.currentTime, o = uscita(pan); rumore(o, t, 'lowpass', 700, 0, 0.7 * vol, 0.9); tono(o, t, 80, 30, 0.6 * vol, 0.5); rumore(o, t + 0.1, 'lowpass', 250, 0, 0.3 * vol, 1.2); },
    lancio() { if (muti()) return; rumore(mst, ac.currentTime, 'bandpass', 900, 1.5, 0.1, 0.15); },
    calcio() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'lowpass', 900, 0, 0.3, 0.1); tono(mst, t, 160, 70, 0.25, 0.08); },
    cambio() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'bandpass', 2200, 4, 0.08, 0.05); rumore(mst, t + 0.18, 'bandpass', 3000, 5, 0.07, 0.04); },
    raccogli() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 660, 660, 0.08, 0.08, 'triangle'); tono(mst, t + 0.07, 990, 990, 0.08, 0.1, 'triangle'); },
    cattura(nostra) { if (muti()) return; const t = ac.currentTime, n = nostra ? [72, 76, 79, 84] : [72, 69, 65, 60]; n.forEach((m, i) => tono(mst, t + i * 0.09, 440 * Math.pow(2, (m - 69) / 12), 440 * Math.pow(2, (m - 69) / 12), 0.1, 0.2, 'triangle')); },
    bip(alto) { if (muti()) return; tono(mst, ac.currentTime, alto ? 1500 : 1100, alto ? 1500 : 1100, 0.07, 0.06, 'square'); },
    serie() { if (muti()) return; const t = ac.currentTime; [67, 71, 74, 79].forEach((m, i) => tono(mst, t + i * 0.1, 440 * Math.pow(2, (m - 69) / 12), 440 * Math.pow(2, (m - 69) / 12), 0.11, 0.28, 'sawtooth')); },
    buio() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 70, 55, 0.18, 0.4, 'sawtooth'); },
    avviso() { if (muti()) return; const t = ac.currentTime; [0, 0.18].forEach(d => tono(mst, t + d, 740, 740, 0.08, 0.14, 'triangle')); }
  };

  B.FronteArmi = { inMano, sagoma, geoSagoma, fondi, POSA, MODELLI, suoni: S, libera() { [texTrama, texAmb, texVetro].forEach(t => { if (t) t.dispose(); }); } };
})();
