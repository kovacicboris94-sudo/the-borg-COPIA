/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le armi (modelli e suoni).
   - inMano(id): l'arma vista in prima persona, con pezzi che si muovono
     (otturatore, caricatore che esce in ricarica, pompa, leva dell'otturatore).
   - sagoma(id): l'arma semplice in mano agli altri soldati (pochi pezzi).
   - suoni: spari, colpo a segno, testa, eliminazione, ricarica, esplosioni,
     tutto sintetizzato (nessun file). Rispetta il tasto degli effetti del borgo.
   Il davanti dell'arma e' verso -z; la bocca della canna e' in 'bocca' (z negativa).
   Sono armi vere (dieci primarie e cinque secondarie), disegnate da codice con le proporzioni e i pezzi
   che le fanno riconoscere. Niente marchi, niente scritte, niente decorazioni di fantasia.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI;

  /* ---------- di cosa sono fatte: [colore, trama (0 metallo, 1 polimero, 2 legno, 3 stoffa), quanto luccica] ---------- */
  const TIPI = {
    acc: [0x2c2e33, 0, 0.8], accC: [0x50545c, 0, 0.6], nero: [0x17181b, 1, 0.28], gomma: [0x0f1012, 1, 0.1], buio: [0x050506, 1, 0],
    oliva: [0x4b5137, 1, 0.26], verde: [0x435033, 1, 0.26], bachelite: [0x5e2c1c, 1, 0.55],
    legno: [0x66391c, 2, 0.42], legnoS: [0x4a2c16, 2, 0.32], legnoL: [0x7a401b, 2, 0.5], ottone: [0xb9913f, 0, 0.9], lente: [0x1a2c46, 0, 1.6],
    // le braccia del pupazzo: colori veri messi da inMano (pelle e vestiti di chi gioca)
    p_mano: [0xf0c8a0, 9, 0], p_avamb: [0xf0c8a0, 9, 0], p_polso: [0x7fb7e8, 9, 0], p_manica: [0x7fb7e8, 9, 0]
  };
  const marche = {};
  const mk = n => marche[n] || (marche[n] = { color: new T.Color(TIPI[n][0]), userData: { trama: TIPI[n][1], lucido: TIPI[n][2], tipo: n, pupazzo: TIPI[n][1] === 9 } });
  function pz(g, geo, n, x, y, z) { const m = new T.Mesh(geo, typeof n === 'string' ? mk(n) : n); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; }
  let basso = false;   // si sta costruendo la versione semplice: tubi con meno lati, profili senza smusso
  const blocco = (g, w, h, d, n, x, y, z) => pz(g, new T.BoxGeometry(w, h, d), n, x, y, z);
  const tubo = (g, r, len, n, x, y, z, seg, r2) => { const m = pz(g, new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, basso ? Math.min(seg || 12, 6) : seg || 12), n, x, y, z); m.rotation.x = PI / 2; return m; };
  const anello = (g, r, len, n, x, y, z, seg) => { const m = pz(g, new T.CylinderGeometry(r, r, len, seg || 10, 1, true), n, x, y, z); m.rotation.x = PI / 2; return m; };   // costola: un tubo senza tappi
  const piolo = (g, r, h, n, x, y, z, seg) => pz(g, new T.CylinderGeometry(r, r, h, seg || 8), n, x, y, z);   // cilindro in piedi
  const perno = (g, r, len, n, x, y, z) => { const m = pz(g, new T.CylinderGeometry(r, r, len, basso ? 5 : 8), n, x, y, z); m.rotation.z = PI / 2; return m; };
  const uovo = (g, rx, ry, rz, n, x, y, z) => { const m = pz(g, basso ? new T.SphereGeometry(1, 6, 4) : new T.SphereGeometry(1, 10, 7), n, x, y, z); m.scale.set(rx, ry, rz); return m; };
  function profilo(g, punti, spessore, n, x, smusso, buco) {   // profilo laterale [[z, y], ...] estruso sull'asse x, con gli spigoli smussati; 'buco' = un foro passante
    const sh = new T.Shape(); punti.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath();
    if (buco) { const h = new T.Path(); buco.forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); sh.holes.push(h); }
    const b = basso ? 0 : smusso === undefined ? 0.006 : smusso;
    const geo = new T.ExtrudeGeometry(sh, { depth: spessore - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -(spessore - 2 * b) / 2); geo.rotateY(-PI / 2); geo.computeVertexNormals();
    const m = pz(g, geo, n, x || 0, 0, 0); return m;
  }
  // tubo a sezione qualsiasi (ottagono, astina...) lungo z
  function sezione(g, w, h, sm, z0, z1, n, y) { const s = [[-w / 2 + sm, -h / 2], [w / 2 - sm, -h / 2], [w / 2, -h / 2 + sm], [w / 2, h / 2 - sm], [w / 2 - sm, h / 2], [-w / 2 + sm, h / 2], [-w / 2, h / 2 - sm], [-w / 2, -h / 2 + sm]], sh = new T.Shape(); s.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]))); sh.closePath(); const geo = new T.ExtrudeGeometry(sh, { depth: z1 - z0, bevelEnabled: false }); geo.translate(0, y || 0, z0); return pz(g, geo, n); }
  function slitta(g, z0, z1, y, lo) { blocco(g, 0.034, 0.012, z1 - z0, 'acc', 0, y, (z0 + z1) / 2); if (!lo) for (let z = z0 + 0.012; z < z1; z += 0.024) blocco(g, 0.042, 0.009, 0.013, 'nero', 0, y + 0.009, z); }
  function grilletto(g, z, y, r, k) {   // ponticello (mezzo anello allungato) e grilletto: y = il filo sotto il castello
    r = r || 0.024; const t = pz(g, new T.TorusGeometry(r, 0.0042, 4, basso ? 6 : 10, PI), 'acc', 0, y, z); t.rotation.set(0, PI / 2, PI); t.scale.x = k || 1.35;
    blocco(g, 0.008, r * 0.95, 0.007, 'accC', 0, y - r * 0.38, z + r * 0.15).rotation.x = 0.3;
  }
  function volata(g, r, z, y, lo) { tubo(g, r, 0.07, 'acc', 0, y, z, 10); tubo(g, r * 0.62, 0.012, 'buio', 0, y, z - 0.031, 8); if (!lo) for (let i = 0; i < 3; i++) [-1, 1].forEach(s => blocco(g, 0.004, r * 0.9, 0.009, 'buio', s * r * 0.97, y, z + 0.022 - i * 0.02)); }
  function viti(g, lista, x) { lista.forEach(p => [-1, 1].forEach(s => perno(g, p[2] || 0.006, 0.004, 'accC', s * x, p[1], p[0]))); }
  let texVetro = null;
  function vetro() {   // il vetro del mirino: appena azzurro, con il punto rosso al centro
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
    pz(o, new T.CircleGeometry(r * 1.3, 12), 'lente', 0, 0, -len * 0.622).rotation.y = PI; pz(o, new T.CircleGeometry(r * 1.15, 12), 'lente', 0, 0, len * 0.607);   // le due lenti: davanti e dalla parte dell'occhio
    return o;
  }
  /* ---------- le braccia: quelle dei pupazzi del borgo viste dai miei occhi. Corte e paffute, manina tonda a muffola
     con il pollice, pelle e maniche dell'abitante che gioca (i colori arrivano da fuori: vedi inMano) ---------- */
  function braccioPupazzo(g, hx, hy, hz, ex, ey, ez) {   // dalla mano (h) verso il gomito (e), che resta fuori dallo schermo
    const d = new T.Vector3(ex - hx, ey - hy, ez - hz), L = d.length(); d.normalize(); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d);
    const tratto = (n, a, b, r0, r1) => { const m = pz(g, new T.CylinderGeometry(r1, r0, b - a, 12), n, hx + d.x * (a + b) / 2, hy + d.y * (a + b) / 2, hz + d.z * (a + b) / 2); m.quaternion.copy(q); return m; };
    tratto('p_avamb', 0.02, 0.2, 0.056, 0.062); tratto('p_polso', 0.185, 0.225, 0.088, 0.088); tratto('p_manica', 0.21, L, 0.08, 0.094);
  }
  function manina(g, x, y, z, px, py, pz_) { uovo(g, 0.058, 0.066, 0.062, 'p_mano', x, y, z).geometry = new T.SphereGeometry(1, 14, 10); uovo(g, 0.027, 0.027, 0.027, 'p_mano', x + px, y + py, z + pz_); }
  // mano destra sull'impugnatura (centro dell'impugnatura in y, z; mezza larghezza w)
  function manoDestra(g, y, z, w) { manina(g, w * 0.5, y + 0.005, z + 0.012, -w - 0.03, 0.05, -0.02); braccioPupazzo(g, w * 0.5 + 0.01, y - 0.01, z + 0.04, 0.3, y - 0.36, z + 0.66); }
  // mano sinistra sotto l'astina (y = fondo dell'astina, w = mezza larghezza)
  function manoSinistra(g, y, z, w) { manina(g, -0.012, y - 0.03, z, -w - 0.03, 0.055, -0.01); braccioPupazzo(g, -0.02, y - 0.045, z + 0.03, -0.3, y - 0.38, z + 0.88); }
  const scatto = (s, dt, colpo, dur) => { if (colpo) s.k = dur; s.k = Math.max(0, (s.k || 0) - dt); return s.k / dur; };
  const fuori = r => (r <= 0 ? 0 : r < 0.32 ? r / 0.32 : r < 0.62 ? 1 : Math.max(0, (1 - r) / 0.38));   // caricatore: esce, resta fuori, rientra
  const mobile = (g, nome, x, y, z) => { const m = new T.Group(); m.userData.pezzo = nome; m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };

  /* ---------- pezzi che tornano in piu' armi ---------- */
  const tira = r => (r > 0.74 && r < 0.96 ? Math.sin((r - 0.74) / 0.22 * PI) : 0);   // la leva d'armamento tirata a fine ricarica
  // castello, impugnatura, caricatore dritto da 30 e otturatore: uguali per M4A1 e M16A4
  function corpoAR(g, lo) {
    profilo(g, [[-0.135, 0.055], [0.15, 0.055], [0.16, 0.04], [0.16, -0.025], [0.11, -0.04], [-0.005, -0.04], [-0.01, -0.085], [-0.1, -0.075], [-0.105, -0.02], [-0.135, -0.015]], 0.05, 'acc');
    profilo(g, [[0.07, -0.035], [0.125, -0.035], [0.18, -0.19], [0.165, -0.2], [0.118, -0.2], [0.068, -0.08]], 0.044, 'nero', 0, 0.012);
    grilletto(g, 0.03, -0.045);
    const car = mobile(g, 'car'); profilo(car, [[-0.095, -0.06], [-0.015, -0.06], [-0.012, -0.14], [-0.032, -0.255], [-0.112, -0.24], [-0.1, -0.14]], 0.032, 'accC', 0, 0.005);
    const ot = mobile(g, 'ot'); blocco(ot, 0.006, 0.02, 0.07, 'accC', 0.0235, 0.024, -0.03);   // l'otturatore dietro la finestra di espulsione
    if (lo) return;
    [-0.11, -0.17, -0.215].forEach((y, i) => { blocco(car, 0.035, 0.005, 0.082, 'acc', 0, y, -0.056 - i * 0.008).rotation.x = i * 0.08; });
    blocco(car, 0.036, 0.012, 0.088, 'acc', 0, -0.25, -0.072).rotation.x = 0.17;
    blocco(g, 0.004, 0.026, 0.085, 'buio', 0.0245, 0.024, -0.025); blocco(g, 0.012, 0.022, 0.022, 'acc', 0.027, 0.03, 0.035);   // finestra e deviatore dei bossoli
    const fa = perno(g, 0.008, 0.026, 'acc', 0.033, 0.034, 0.085); fa.rotation.y = -0.5;   // spingi-otturatore
    blocco(g, 0.005, 0.034, 0.014, 'acc', -0.0265, 0.004, -0.03); perno(g, 0.008, 0.006, 'accC', -0.027, -0.012, 0.09); blocco(g, 0.004, 0.006, 0.03, 'accC', -0.029, -0.012, 0.075);
    blocco(g, 0.042, 0.01, 0.022, 'acc', 0, 0.05, 0.16); viti(g, [[-0.09, -0.008], [0.125, -0.018], [0.03, -0.015, 0.005]], 0.0255);
    blocco(g, 0.02, 0.012, 0.012, 'nero', 0, -0.09, 0.115);   // il dente dell'impugnatura
  }
  // torretta triangolare del mirino sulla canna
  function torrettaAR(g, z, lo) {
    profilo(g, [[z - 0.032, -0.006], [z + 0.03, -0.006], [z + 0.03, 0.03], [z + 0.01, 0.09], [z - 0.008, 0.09], [z - 0.032, 0.03]], 0.02, 'acc', 0, 0.004);
    if (lo) return;
    [-1, 1].forEach(s => { blocco(g, 0.004, 0.02, 0.016, 'acc', s * 0.0085, 0.098, z); blocco(g, 0.003, 0.03, 0.022, 'buio', s * 0.0095, 0.05, z + 0.002); });
    blocco(g, 0.004, 0.016, 0.004, 'accC', 0, 0.096, z); blocco(g, 0.008, 0.014, 0.03, 'acc', 0, -0.012, z);
  }
  // astina tonda a costole, con l'anello davanti al castello
  function astinaAR(g, z0, z1, n, lo) {
    const m = tubo(g, 0.031, z1 - z0, 'nero', 0, 0.008, (z0 + z1) / 2, 10, 0.035); m.scale.x = 0.9;
    tubo(g, 0.037, 0.03, 'acc', 0, 0.01, z1 + 0.012, 10, 0.031); tubo(g, 0.03, 0.012, 'acc', 0, 0.008, z0 - 0.004, 8);
    if (lo) return;
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, a = anello(g, 0.0335 + k * 0.004, 0.012, 'gomma', 0, 0.008, z0 + (z1 - z0) * k, 10); a.scale.x = 0.9; }
  }
  // cannocchiale corto sovietico: attacco sul fianco sinistro del castello, paraocchio di gomma, due torrette
  function pso(g, y, z, lo) {
    const o = new T.Group(); o.position.set(-0.01, y, z); o.scale.setScalar(1.18); g.add(o);
    tubo(o, 0.02, 0.2, 'acc', 0, 0, 0, 10); tubo(o, 0.028, 0.12, 'acc', 0, 0, -0.15, 10, 0.024);
    tubo(o, 0.024, 0.07, 'acc', 0, 0, 0.13, 10); tubo(o, 0.022, 0.07, 'gomma', 0, 0, 0.195, 10, 0.029);
    blocco(o, 0.012, 0.085, 0.13, 'acc', -0.019, -0.055, 0.0); blocco(o, 0.03, 0.014, 0.05, 'acc', -0.008, -0.022, 0.0);
    if (!lo) { piolo(o, 0.012, 0.024, 'acc', 0, 0.028, -0.03); perno(o, 0.012, 0.024, 'acc', 0.028, 0, -0.03); blocco(o, 0.014, 0.022, 0.03, 'nero', 0.004, -0.028, 0.07); blocco(o, 0.003, 0.03, 0.05, 'buio', -0.0255, -0.06, 0.0); perno(o, 0.007, 0.008, 'accC', -0.028, -0.085, 0.04); }
    pz(o, new T.CircleGeometry(0.026, 12), 'lente', 0, 0, -0.2105).rotation.y = PI; pz(o, new T.CircleGeometry(0.021, 12), 'lente', 0, 0, 0.2);
    return o;
  }
  // le due mani sulla pistola: la destra impugna, la sinistra la sorregge da sotto
  function dueMani(g, y, z, w) {
    manoDestra(g, y, z, w);
    const sx = mobile(g, 'sx'); manina(sx, -0.04, y - 0.005, z - 0.035, -0.01, 0.07, -0.02); braccioPupazzo(sx, -0.045, y - 0.02, z - 0.005, -0.3, y - 0.36, z + 0.585);
  }
  // tacche di presa sul carrello
  const tacche = (c, n, x, y, z, h) => { for (let i = 0; i < n; i++) [-1, 1].forEach(s => blocco(c, 0.003, h, 0.0035, 'buio', s * x, y, z + i * 0.008)); };

  /* ---------- i modelli: armi vere, senza marchi ne' scritte. 'lo' = versione semplice per chi la tiene in mano da lontano
     (niente braccia, niente minuterie). Misure: 1,4 unita' per metro vero; la canna e' sempre a y = 0,012 ---------- */
  const DISEGNI = {
    /* AKM: castello di lamiera con coperchio, legno lamellare, caricatore curvo d'acciaio, tubo del gas sopra la canna */
    akm(lo) {
      const g = new T.Group();
      profilo(g, [[-0.15, 0.036], [0.19, 0.036], [0.19, -0.03], [0.17, -0.046], [-0.15, -0.046]], 0.046, 'acc');
      sezione(g, 0.042, 0.034, 0.013, -0.125, 0.185, 'acc', 0.05);   // coperchio
      profilo(g, [[-0.2, 0.03], [-0.12, 0.03], [-0.12, 0.064], [-0.185, 0.07], [-0.2, 0.06]], 0.036, 'acc', 0, 0.004);   // blocco dell'alzo
      blocco(g, 0.014, 0.006, 0.09, 'accC', 0, 0.075, -0.15).rotation.x = -0.05; blocco(g, 0.022, 0.012, 0.006, 'acc', 0, 0.08, -0.106);
      sezione(g, 0.054, 0.054, 0.015, -0.385, -0.2, 'legnoL', -0.004); tubo(g, 0.022, 0.165, 'legnoL', 0, 0.05, -0.285, 8);   // astina e paramano
      blocco(g, 0.05, 0.075, 0.012, 'acc', 0, 0.014, -0.39); tubo(g, 0.0095, 0.08, 'accC', 0, 0.05, -0.42, 8);
      profilo(g, [[-0.47, 0.0], [-0.425, 0.0], [-0.425, 0.064], [-0.45, 0.064], [-0.47, 0.03]], 0.026, 'acc', 0, 0.004);   // presa di gas
      tubo(g, 0.0105, 0.5, 'acc', 0, 0.012, -0.44, 8);
      profilo(g, [[-0.65, -0.004], [-0.6, -0.004], [-0.6, 0.03], [-0.614, 0.07], [-0.632, 0.07], [-0.65, 0.03]], 0.02, 'acc', 0, 0.004);   // mirino
      profilo(g, [[-0.714, 0.002], [-0.7, 0.03], [-0.675, 0.03], [-0.675, -0.006], [-0.708, -0.006]], 0.03, 'acc', 0, 0.005);   // freno di bocca tagliato obliquo
      profilo(g, [[0.185, 0.03], [0.5, 0.008], [0.52, 0.004], [0.52, -0.115], [0.5, -0.12], [0.3, -0.058], [0.19, -0.04]], 0.044, 'legnoL', 0, 0.012);
      blocco(g, 0.04, 0.125, 0.008, 'acc', 0, -0.056, 0.524);
      profilo(g, [[0.07, -0.046], [0.122, -0.046], [0.168, -0.17], [0.153, -0.185], [0.108, -0.185], [0.062, -0.075]], 0.04, 'legnoL', 0, 0.011);
      grilletto(g, 0.02, -0.052);
      const car = mobile(g, 'car'); profilo(car, [[-0.118, -0.046], [-0.036, -0.046], [-0.05, -0.125], [-0.085, -0.195], [-0.135, -0.25], [-0.2, -0.212], [-0.165, -0.15], [-0.135, -0.09]], 0.034, 'accC', 0, 0.005);
      const ot = mobile(g, 'ot'); blocco(ot, 0.004, 0.018, 0.1, 'accC', 0.0225, 0.036, -0.04); blocco(ot, 0.024, 0.012, 0.016, 'accC', 0.034, 0.036, -0.085);
      if (!lo) {
        [[-0.087, -0.1, 0.2], [-0.115, -0.158, 0.5], [-0.155, -0.212, 0.66]].forEach(p => { blocco(car, 0.037, 0.006, 0.062, 'acc', 0, p[1], p[0]).rotation.x = p[2]; });
        [-0.06, 0.02, 0.1].forEach(z => blocco(g, 0.034, 0.004, 0.012, 'acc', 0, 0.068, z));
        [-1, 1].forEach(s => blocco(g, 0.004, 0.024, 0.016, 'acc', s * 0.009, 0.078, -0.622)); blocco(g, 0.004, 0.018, 0.004, 'accC', 0, 0.076, -0.622);
        tubo(g, 0.004, 0.32, 'accC', 0, -0.009, -0.54, 6);   // bacchetta
        blocco(g, 0.003, 0.02, 0.12, 'buio', 0.0225, 0.036, -0.05); blocco(g, 0.003, 0.012, 0.115, 'accC', 0.0245, -0.01, 0.065).rotation.x = 0.07;   // finestra e leva del selettore
        viti(g, [[-0.13, -0.02], [0.0, -0.03], [0.05, 0.01], [0.16, -0.01]], 0.0235); [-1, 1].forEach(s => blocco(g, 0.004, 0.016, 0.12, 'legnoS', s * 0.0275, -0.002, -0.29));
        manoDestra(g, -0.115, 0.115, 0.022); manoSinistra(mobile(g, 'sx'), -0.032, -0.29, 0.027);
      }
      const s = {};
      return { root: g, bocca: -0.71, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.07), r = fuori(i.ric); P_.ot.position.z = Math.max(k, tira(i.ric)) * 0.075; P_.car.position.set(0, -r * 0.22, r * 0.02); P_.car.rotation.x = r * 0.45; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.22); P_.sx.rotation.x = r * 0.35; } };
    },
    /* M4A1: carabina con calcio a sei scatti sul tubo, slitta piatta con il punto rosso, torretta del mirino, spegnifiamma a gabbia */
    m4a1(lo) {
      const g = new T.Group(); corpoAR(g, lo);
      astinaAR(g, -0.405, -0.165, 6, lo); torrettaAR(g, -0.44, lo);
      tubo(g, 0.011, 0.19, 'acc', 0, 0.012, -0.56, 8); volata(g, 0.0155, -0.675, 0.012, lo);
      slitta(g, -0.13, 0.15, 0.061, lo); olografico(g, 0.07, 0.01, lo);
      tubo(g, 0.017, 0.26, 'acc', 0, 0.022, 0.285, 8);   // tubo del calcio
      profilo(g, [[0.24, 0.046], [0.462, 0.046], [0.476, 0.03], [0.476, -0.104], [0.452, -0.11], [0.24, -0.004]], 0.044, 'nero', 0, 0.01, [[0.335, -0.004], [0.44, -0.004], [0.44, -0.066]]);
      if (!lo) { blocco(g, 0.048, 0.125, 0.008, 'gomma', 0, -0.045, 0.478); tubo(g, 0.021, 0.014, 'accC', 0, 0.022, 0.17, 8); blocco(g, 0.012, 0.012, 0.05, 'acc', 0, -0.012, 0.3);
        manoDestra(g, -0.125, 0.125, 0.024); manoSinistra(mobile(g, 'sx'), -0.026, -0.3, 0.03); }
      const s = {};
      return { root: g, bocca: -0.71, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.06), r = fuori(i.ric); P_.ot.position.z = k * 0.045; P_.car.position.set(0, -r * 0.26, r * 0.03); P_.car.rotation.x = r * 0.15; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.24); P_.sx.rotation.x = r * 0.35; } };
    },
    /* M16A4: lo stesso castello con la canna lunga, il calcio fisso pieno e la maniglia con l'alzo montata sulla slitta */
    m16a4(lo) {
      const g = new T.Group(); corpoAR(g, lo);
      astinaAR(g, -0.585, -0.165, 9, lo); torrettaAR(g, -0.625, lo);
      tubo(g, 0.011, 0.17, 'acc', 0, 0.012, -0.735, 8); volata(g, 0.0155, -0.815, 0.012, lo);
      blocco(g, 0.034, 0.012, 0.28, 'acc', 0, 0.061, 0.01);
      // maniglia di trasporto: due piedi, la sbarra sopra e la scatola dell'alzo dietro
      profilo(g, [[-0.12, 0.066], [-0.07, 0.066], [-0.05, 0.096], [0.07, 0.096], [0.075, 0.066], [0.15, 0.066], [0.15, 0.112], [0.135, 0.124], [0.08, 0.124], [0.06, 0.112], [-0.07, 0.112], [-0.1, 0.1]], 0.026, 'acc', 0, 0.005);
      profilo(g, [[0.16, 0.045], [0.535, 0.03], [0.548, 0.02], [0.548, -0.115], [0.53, -0.122], [0.21, -0.04], [0.16, -0.028]], 0.046, 'nero', 0, 0.012);   // calcio fisso
      blocco(g, 0.048, 0.14, 0.01, 'gomma', 0, -0.048, 0.552);
      if (!lo) { perno(g, 0.012, 0.012, 'accC', 0.02, 0.1, 0.115); [-1, 1].forEach(s => blocco(g, 0.004, 0.018, 0.008, 'acc', s * 0.011, 0.126, 0.11)); perno(g, 0.009, 0.01, 'accC', 0.018, 0.082, -0.095); blocco(g, 0.01, 0.01, 0.03, 'acc', 0, -0.022, -0.6);
        manoDestra(g, -0.125, 0.125, 0.024); manoSinistra(mobile(g, 'sx'), -0.026, -0.36, 0.03); }
      const s = {};
      return { root: g, bocca: -0.85, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.06), r = fuori(i.ric); P_.ot.position.z = k * 0.045; P_.car.position.set(0, -r * 0.26, r * 0.03); P_.car.rotation.x = r * 0.15; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.3); P_.sx.rotation.x = r * 0.35; } };
    },
    /* FAMAS F1: tutto dietro (caricatore dopo l'impugnatura), maniglia lunga quanto l'arma, gambe del bipiede ripiegate ai fianchi */
    famas(lo) {
      const g = new T.Group();
      profilo(g, [[-0.31, 0.042], [-0.05, 0.052], [-0.05, -0.06], [-0.13, -0.06], [-0.3, -0.03]], 0.058, 'nero', 0, 0.012);   // astina
      profilo(g, [[-0.055, 0.055], [0.3, 0.055], [0.3, -0.066], [-0.055, -0.06]], 0.054, 'acc', 0, 0.008);   // castello
      profilo(g, [[0.28, 0.072], [0.565, 0.072], [0.585, 0.05], [0.585, -0.1], [0.56, -0.112], [0.28, -0.072]], 0.062, 'nero', 0, 0.014);   // calcio con il poggiaguancia
      blocco(g, 0.06, 0.17, 0.024, 'gomma', 0, -0.022, 0.598);
      // la maniglia: un arco dal davanti dell'astina fin sopra il caricatore
      profilo(g, [[-0.27, 0.045], [-0.215, 0.045], [-0.15, 0.128], [0.2, 0.128], [0.245, 0.055], [0.305, 0.055], [0.25, 0.15], [0.22, 0.16], [-0.165, 0.16], [-0.2, 0.146]], 0.03, 'nero', 0, 0.007);
      tubo(g, 0.011, 0.07, 'acc', 0, 0.012, -0.335, 8); tubo(g, 0.0155, 0.09, 'acc', 0, 0.012, -0.405, 8); tubo(g, 0.008, 0.01, 'buio', 0, 0.012, -0.447, 6);
      [-1, 1].forEach(s => blocco(g, 0.008, 0.012, 0.32, 'accC', s * 0.034, 0.03, -0.1));   // bipiede chiuso
      profilo(g, [[-0.03, -0.06], [0.022, -0.06], [0.062, -0.19], [0.047, -0.2], [0.0, -0.2], [-0.04, -0.085]], 0.042, 'nero', 0, 0.011);
      grilletto(g, -0.07, -0.066);
      const car = mobile(g, 'car'); profilo(car, [[0.165, -0.06], [0.24, -0.06], [0.222, -0.205], [0.147, -0.195]], 0.03, 'acc', 0, 0.005);
      const ot = mobile(g, 'ot'); blocco(ot, 0.016, 0.014, 0.03, 'acc', 0, 0.064, -0.04);   // la leva d'armamento sotto la maniglia
      if (!lo) {
        [-0.36, -0.385].forEach(z => tubo(g, 0.019, 0.008, 'accC', 0, 0.012, z, 8));
        blocco(g, 0.01, 0.014, 0.01, 'acc', 0, 0.166, -0.16); [-1, 1].forEach(s => blocco(g, 0.004, 0.018, 0.014, 'acc', s * 0.01, 0.168, 0.2));
        blocco(g, 0.004, 0.024, 0.07, 'buio', 0.0275, 0.03, 0.2); viti(g, [[0.0, 0.0], [0.26, -0.03], [0.12, 0.02]], 0.0275); perno(g, 0.012, 0.064, 'acc', 0, 0.056, -0.235);
        for (let i = 0; i < 4; i++) [-1, 1].forEach(s => blocco(g, 0.004, 0.05, 0.008, 'gomma', s * 0.0295, -0.004, -0.25 + i * 0.04));
        blocco(car, 0.034, 0.012, 0.085, 'nero', 0, -0.203, 0.184).rotation.x = -0.13;
        manoDestra(g, -0.13, 0.015, 0.023); manoSinistra(mobile(g, 'sx'), -0.05, -0.2, 0.03);
      }
      const s = {};
      return { root: g, bocca: -0.45, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.05), r = fuori(i.ric); P_.ot.position.z = Math.max(k * 0.4, tira(i.ric)) * 0.08; P_.car.position.set(0, -r * 0.24, r * 0.03); P_.car.rotation.x = -r * 0.25; P_.sx.position.set(-r * 0.02, -r * 0.14, r * 0.38); P_.sx.rotation.x = r * 0.3; } };
    },
    /* MP5 (calcio a slitta): tubo d'armamento sopra la canna con la manetta a sinistra, mirino ad anello, alzo a tamburo, caricatore curvo */
    mp5(lo) {
      const g = new T.Group();
      profilo(g, [[-0.1, 0.068], [0.19, 0.068], [0.215, 0.04], [0.215, -0.018], [-0.1, -0.018]], 0.044, 'acc', 0, 0.012);   // castello
      tubo(g, 0.015, 0.29, 'acc', 0, 0.052, -0.24, 8); tubo(g, 0.0105, 0.1, 'acc', 0, 0.012, -0.385, 8);   // tubo d'armamento e canna
      profilo(g, [[-0.345, 0.03], [-0.1, 0.036], [-0.1, -0.034], [-0.19, -0.036], [-0.335, -0.012]], 0.046, 'nero', 0, 0.013);   // astina sottile
      profilo(g, [[-0.4, 0.04], [-0.36, 0.04], [-0.36, 0.072], [-0.4, 0.072]], 0.014, 'acc', 0, 0.003);
      blocco(g, 0.04, 0.05, 0.075, 'acc', 0, -0.04, -0.056);   // bocchetta del caricatore
      profilo(g, [[-0.02, -0.018], [0.2, -0.018], [0.2, -0.042], [0.12, -0.05], [0.158, -0.19], [0.142, -0.2], [0.094, -0.2], [0.058, -0.085], [0.05, -0.045], [-0.02, -0.045]], 0.04, 'nero', 0, 0.01);   // scatola dello scatto e impugnatura
      grilletto(g, 0.012, -0.05);
      [-1, 1].forEach(s => blocco(g, 0.007, 0.012, 0.5, 'acc', s * 0.0255, 0.03, 0.28)); blocco(g, 0.062, 0.03, 0.022, 'acc', 0, 0.03, 0.225);   // aste del calcio
      profilo(g, [[0.515, 0.062], [0.548, 0.056], [0.552, -0.085], [0.53, -0.095], [0.522, -0.02]], 0.058, 'gomma', 0, 0.008);
      const car = mobile(g, 'car'); profilo(car, [[-0.088, -0.06], [-0.03, -0.06], [-0.038, -0.13], [-0.058, -0.195], [-0.09, -0.255], [-0.145, -0.228], [-0.115, -0.17], [-0.097, -0.115]], 0.03, 'acc', 0, 0.005);
      const ot = mobile(g, 'ot'); perno(ot, 0.008, 0.03, 'nero', -0.028, 0.052, -0.3);   // manetta d'armamento
      if (lo) { blocco(g, 0.03, 0.03, 0.014, 'acc', 0, 0.086, -0.38); blocco(g, 0.026, 0.02, 0.026, 'acc', 0, 0.082, 0.16); }
      else {
        pz(g, new T.TorusGeometry(0.014, 0.0035, 4, 10), 'acc', 0, 0.088, -0.38); blocco(g, 0.004, 0.016, 0.004, 'accC', 0, 0.08, -0.38);
        piolo(g, 0.014, 0.02, 'acc', 0, 0.084, 0.16, 8); blocco(g, 0.034, 0.01, 0.04, 'acc', 0, 0.074, 0.16); blocco(g, 0.008, 0.006, 0.004, 'buio', 0, 0.095, 0.174);
        blocco(g, 0.004, 0.008, 0.2, 'buio', -0.016, 0.062, -0.23); tubo(g, 0.014, 0.012, 'accC', 0, 0.012, -0.425, 8);
        blocco(g, 0.004, 0.02, 0.07, 'buio', 0.0225, 0.04, 0.0); perno(g, 0.008, 0.006, 'accC', -0.0225, -0.03, 0.1); blocco(g, 0.004, 0.006, 0.03, 'accC', -0.024, -0.03, 0.085);
        viti(g, [[-0.07, -0.005], [0.18, -0.008], [0.02, -0.03, 0.005]], 0.0225); blocco(car, 0.033, 0.01, 0.066, 'acc', 0, -0.245, -0.119).rotation.x = 0.46;
        manoDestra(g, -0.125, 0.105, 0.022); manoSinistra(mobile(g, 'sx'), -0.042, -0.22, 0.025);
      }
      const s = {};
      // in ricarica la manetta resta tirata indietro finche' il caricatore non e' dentro, poi scatta avanti
      return { root: g, bocca: -0.435, anim(P_, t, dt, i) { scatto(s, dt, i.colpo, 0.05); const r = fuori(i.ric), q = i.ric, m = q <= 0 ? 0 : q < 0.12 ? q / 0.12 : q < 0.86 ? 1 : Math.max(0, (0.92 - q) / 0.06); P_.ot.position.z = m * 0.13; P_.car.position.set(0, -r * 0.26, r * 0.02); P_.car.rotation.x = r * 0.2; P_.sx.position.set(-r * 0.03, -r * 0.2, r * 0.16); P_.sx.rotation.x = r * 0.3; } };
    },
    /* Uzi: castello a scatola, caricatore dritto dentro l'impugnatura, calcio di metallo pieghevole, pomello d'armamento sopra */
    uzi(lo) {
      const g = new T.Group();
      profilo(g, [[-0.24, 0.052], [0.29, 0.052], [0.29, -0.03], [-0.24, -0.03]], 0.056, 'acc', 0, 0.006);
      blocco(g, 0.046, 0.008, 0.5, 'acc', 0, 0.056, 0.02);   // coperchio
      tubo(g, 0.011, 0.1, 'acc', 0, 0.012, -0.285, 8); tubo(g, 0.021, 0.03, 'accC', 0, 0.012, -0.252, 10);   // canna e ghiera
      sezione(g, 0.066, 0.058, 0.014, -0.215, -0.035, 'nero', -0.032);   // astina
      blocco(g, 0.04, 0.03, 0.2, 'acc', 0, -0.042, 0.06);
      profilo(g, [[0.04, -0.04], [0.128, -0.04], [0.136, -0.2], [0.05, -0.2]], 0.046, 'nero', 0, 0.01);   // impugnatura (dentro c'e' il caricatore)
      grilletto(g, 0.0, -0.057, 0.022, 1.4);
      [-1, 1].forEach(s => { blocco(g, 0.006, 0.02, 0.28, 'accC', s * 0.02, -0.02, 0.425).rotation.x = 0.06; });   // calcio aperto
      blocco(g, 0.05, 0.11, 0.012, 'accC', 0, -0.05, 0.57);
      const car = mobile(g, 'car'); blocco(car, 0.03, 0.2, 0.05, 'accC', 0, -0.27, 0.092); blocco(car, 0.034, 0.008, 0.056, 'acc', 0, -0.372, 0.092);
      const ot = mobile(g, 'ot'); blocco(ot, 0.03, 0.016, 0.028, 'nero', 0, 0.066, -0.1);
      // mirino e alzo con le orecchie di protezione
      [-0.205, 0.255].forEach(z => { blocco(g, 0.03, 0.008, 0.024, 'acc', 0, 0.062, z); [-1, 1].forEach(s => blocco(g, 0.005, 0.026, 0.022, 'acc', s * 0.013, 0.076, z)); });
      if (!lo) {
        blocco(g, 0.004, 0.016, 0.004, 'accC', 0, 0.076, -0.205); blocco(g, 0.014, 0.014, 0.004, 'accC', 0, 0.072, 0.255);
        [-1, 1].forEach(s => { blocco(g, 0.003, 0.01, 0.3, 'buio', s * 0.0275, 0.03, 0.09); blocco(g, 0.003, 0.008, 0.2, 'buio', s * 0.0275, 0.008, 0.14); });
        for (let i = 0; i < 5; i++) [-1, 1].forEach(s => blocco(g, 0.004, 0.04, 0.008, 'gomma', s * 0.0325, -0.034, -0.19 + i * 0.034));
        blocco(g, 0.004, 0.024, 0.075, 'buio', 0.0275, 0.03, -0.1); blocco(g, 0.02, 0.09, 0.008, 'acc', 0, -0.11, 0.136);   // finestra di espulsione e sicura dorsale
        blocco(g, 0.006, 0.008, 0.03, 'accC', -0.0255, -0.036, 0.07); viti(g, [[0.26, 0.0], [-0.2, 0.02]], 0.0285); perno(g, 0.008, 0.05, 'acc', 0, -0.012, 0.29);
        for (let i = 0; i < 3; i++) blocco(g, 0.048, 0.004, 0.02, 'gomma', 0, -0.09 - i * 0.04, 0.09);
        manoDestra(g, -0.125, 0.09, 0.025); manoSinistra(mobile(g, 'sx'), -0.062, -0.13, 0.03);
      }
      const s = {};
      return { root: g, bocca: -0.335, anim(P_, t, dt, i) { scatto(s, dt, i.colpo, 0.05); const r = fuori(i.ric); P_.ot.position.z = tira(i.ric) * 0.12; P_.car.position.set(0, -r * 0.3, 0); P_.sx.position.set(-r * 0.02, -r * 0.24, r * 0.2); P_.sx.rotation.x = r * 0.3; g.rotation.z = r * 0.12; } };
    },
    /* M1014: semiautomatico calibro 12. Serbatoio a tubo sotto la canna, alzo ad anello con le alette, calcio a scheletro con il poggiaguancia */
    m1014(lo) {
      const g = new T.Group();
      profilo(g, [[-0.25, 0.046], [0.07, 0.046], [0.13, 0.02], [0.13, -0.045], [0.0, -0.062], [-0.25, -0.062]], 0.054, 'acc', 0, 0.01);
      tubo(g, 0.0155, 0.67, 'acc', 0, 0.012, -0.573, 10); tubo(g, 0.011, 0.01, 'buio', 0, 0.012, -0.905, 8);   // canna
      tubo(g, 0.0155, 0.58, 'acc', 0, -0.03, -0.54, 10); tubo(g, 0.018, 0.03, 'accC', 0, -0.03, -0.838, 10);   // serbatoio a tubo e tappo
      blocco(g, 0.02, 0.07, 0.02, 'acc', 0, -0.008, -0.78);
      profilo(g, [[-0.63, 0.032], [-0.25, 0.038], [-0.25, -0.062], [-0.4, -0.066], [-0.62, -0.052]], 0.06, 'nero', 0, 0.014);   // astina
      profilo(g, [[0.07, -0.05], [0.126, -0.044], [0.178, -0.19], [0.162, -0.2], [0.112, -0.2], [0.066, -0.085]], 0.044, 'nero', 0, 0.012);
      grilletto(g, 0.035, -0.066);
      blocco(g, 0.032, 0.01, 0.2, 'acc', 0, 0.05, -0.1);   // slitta
      profilo(g, [[-0.9, 0.024], [-0.87, 0.024], [-0.87, 0.074], [-0.888, 0.074]], 0.008, 'acc', 0, 0.002);   // mirino
      // calcio: tubo, poggiaguancia, calciolo e il tirante sotto
      tubo(g, 0.017, 0.34, 'acc', 0, 0.012, 0.3, 8);
      profilo(g, [[0.25, 0.05], [0.475, 0.05], [0.475, 0.0], [0.25, -0.004]], 0.046, 'nero', 0, 0.012);
      blocco(g, 0.05, 0.165, 0.03, 'gomma', 0, -0.035, 0.49);
      profilo(g, [[0.16, -0.14], [0.478, -0.118], [0.478, -0.094], [0.17, -0.118]], 0.022, 'nero', 0, 0.005);
      const ot = mobile(g, 'ot'); blocco(ot, 0.004, 0.024, 0.09, 'accC', 0.0255, 0.012, -0.12); perno(ot, 0.007, 0.03, 'acc', 0.04, 0.012, -0.15);   // otturatore e manetta
      if (lo) blocco(g, 0.034, 0.03, 0.014, 'acc', 0, 0.07, 0.05);
      else {
        pz(g, new T.TorusGeometry(0.011, 0.0035, 4, 10), 'acc', 0, 0.074, 0.05); [-1, 1].forEach(s => blocco(g, 0.005, 0.034, 0.028, 'acc', s * 0.02, 0.07, 0.05)); blocco(g, 0.046, 0.008, 0.03, 'acc', 0, 0.057, 0.05);
        [-1, 1].forEach(s => blocco(g, 0.004, 0.022, 0.012, 'acc', s * 0.008, 0.066, -0.885));
        blocco(g, 0.004, 0.028, 0.11, 'buio', 0.0255, 0.012, -0.11); for (let z = -0.19; z < -0.01; z += 0.024) blocco(g, 0.04, 0.008, 0.013, 'nero', 0, 0.058, z);
        for (let i = 0; i < 3; i++) [-1, 1].forEach(s => blocco(g, 0.004, 0.008, 0.3, 'gomma', s * 0.0305, -0.035 + i * 0.022, -0.43));
        blocco(g, 0.03, 0.006, 0.1, 'buio', 0, -0.062, -0.13); viti(g, [[0.09, -0.01], [-0.2, -0.03], [0.0, -0.035]], 0.0275); blocco(g, 0.006, 0.014, 0.02, 'accC', -0.0275, -0.02, -0.06);
        manoDestra(g, -0.125, 0.122, 0.024); manoSinistra(mobile(g, 'sx'), -0.064, -0.42, 0.03);
      }
      const s = {};
      // le cartucce si spingono una alla volta nel serbatoio, da sotto: la mano sinistra va e viene
      return { root: g, bocca: -0.91, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.09), r = fuori(i.ric), su = i.ric > 0 ? Math.abs(Math.sin(i.ric * PI * 5)) : 0; P_.ot.position.z = k * 0.08; P_.sx.position.set(r * 0.01, -r * (0.05 + su * 0.05), r * 0.3); g.rotation.z = r * 0.32; } };
    },
    /* SVD: canna lunga e sottile, astina di legno traforata, calcio a scheletro con il foro per il pollice, cannocchiale sul fianco sinistro */
    svd(lo) {
      const g = new T.Group();
      profilo(g, [[-0.222, 0.04], [0.11, 0.04], [0.13, 0.02], [0.13, -0.04], [-0.222, -0.046]], 0.046, 'acc');
      sezione(g, 0.042, 0.03, 0.012, -0.2, 0.125, 'acc', 0.052);
      sezione(g, 0.05, 0.072, 0.016, -0.544, -0.222, 'legnoL', 0.016);   // astina
      blocco(g, 0.052, 0.076, 0.012, 'acc', 0, 0.016, -0.548); blocco(g, 0.03, 0.05, 0.036, 'acc', 0, 0.03, -0.607); tubo(g, 0.008, 0.06, 'accC', 0, 0.046, -0.575, 6);   // presa di gas
      tubo(g, 0.0092, 0.46, 'acc', 0, 0.012, -0.77, 8, 0.0115); tubo(g, 0.014, 0.1, 'acc', 0, 0.012, -1.04, 8); tubo(g, 0.007, 0.01, 'buio', 0, 0.012, -1.087, 6);   // canna e spegnifiamma
      profilo(g, [[-0.995, 0.0], [-0.955, 0.0], [-0.955, 0.03], [-0.965, 0.074], [-0.985, 0.074], [-0.995, 0.03]], 0.02, 'acc', 0, 0.004);   // mirino
      blocco(g, 0.014, 0.006, 0.08, 'accC', 0, 0.071, -0.19); blocco(g, 0.03, 0.03, 0.03, 'acc', 0, 0.052, -0.215);   // alzo
      // calcio a scheletro: un pezzo solo con il foro
      profilo(g, [[0.1, 0.03], [0.2, 0.036], [0.6, 0.012], [0.622, 0.004], [0.622, -0.132], [0.6, -0.14], [0.43, -0.105], [0.21, -0.142], [0.172, -0.146], [0.13, -0.062], [0.1, -0.046]], 0.044, 'legnoL', 0, 0.011,
        [[0.245, 0.0], [0.5, -0.016], [0.535, -0.07], [0.44, -0.072], [0.25, -0.1], [0.218, -0.05]]);
      blocco(g, 0.04, 0.14, 0.008, 'acc', 0, -0.064, 0.626); sezione(g, 0.04, 0.036, 0.012, 0.3, 0.48, 'nero', 0.04);   // calciolo e poggiaguancia
      grilletto(g, 0.035, -0.05);
      const car = mobile(g, 'car'); profilo(car, [[-0.13, -0.046], [-0.026, -0.046], [-0.032, -0.14], [-0.052, -0.186], [-0.166, -0.166], [-0.146, -0.1]], 0.036, 'acc', 0, 0.005);
      const ot = mobile(g, 'ot'); blocco(ot, 0.004, 0.018, 0.1, 'accC', 0.0225, 0.038, -0.07); blocco(ot, 0.024, 0.012, 0.016, 'accC', 0.034, 0.038, -0.11);
      pso(g, 0.115, 0.0, lo);
      if (!lo) {
        for (let i = 0; i < 6; i++) [-1, 1].forEach(s => blocco(g, 0.004, 0.011, 0.034, 'buio', s * 0.0235, 0.028, -0.51 + i * 0.05).rotation.x = -0.45);
        for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.3; blocco(g, 0.004, 0.006, 0.07, 'buio', Math.cos(a) * 0.0125, 0.012 + Math.sin(a) * 0.0125, -1.04).rotation.z = a; }   // le feritoie dello spegnifiamma
        [-1, 1].forEach(s => blocco(g, 0.004, 0.02, 0.016, 'acc', s * 0.009, 0.08, -0.975)); blocco(g, 0.004, 0.016, 0.004, 'accC', 0, 0.078, -0.975);
        [-0.09, -0.135].forEach(y => blocco(car, 0.039, 0.006, 0.095, 'accC', 0, y, -0.09).rotation.x = 0.14);
        blocco(g, 0.003, 0.02, 0.11, 'buio', 0.0225, 0.038, -0.07); blocco(g, 0.003, 0.012, 0.1, 'accC', 0.0245, -0.012, 0.06).rotation.x = 0.07; viti(g, [[-0.19, -0.02], [0.06, -0.02]], 0.0235);
        manoDestra(g, -0.105, 0.168, 0.022); manoSinistra(mobile(g, 'sx'), -0.022, -0.4, 0.026);
      }
      const s = {};
      return { root: g, bocca: -1.09, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.09), r = fuori(i.ric); P_.ot.position.z = Math.max(k, tira(i.ric)) * 0.08; P_.car.position.set(0, -r * 0.2, r * 0.02); P_.car.rotation.x = r * 0.35; P_.sx.position.set(-r * 0.03, -r * 0.18, r * 0.3); P_.sx.rotation.x = r * 0.3; } };
    },
    /* M24: otturatore girevole-scorrevole con la manetta a destra, calcio verde di materiale composito con il calciolo regolabile, canna pesante, cannocchiale grande */
    m24(lo) {
      const g = new T.Group();
      profilo(g, [[-0.63, -0.03], [-0.62, 0.0], [-0.22, 0.004], [0.1, -0.004], [0.14, 0.02], [0.2, 0.036], [0.42, 0.036], [0.42, -0.132], [0.4, -0.138], [0.27, -0.1], [0.205, -0.132], [0.172, -0.138], [0.125, -0.062], [0.05, -0.05], [-0.6, -0.046]], 0.058, 'oliva', 0, 0.015);
      tubo(g, 0.0135, 0.86, 'acc', 0, 0.012, -0.65, 10, 0.017); tubo(g, 0.008, 0.01, 'buio', 0, 0.012, -1.077, 8);   // canna pesante
      tubo(g, 0.0215, 0.31, 'acc', 0, 0.012, -0.085, 10); tubo(g, 0.014, 0.035, 'acc', 0, 0.012, 0.086, 8);   // castello tondo e codetta dell'otturatore
      blocco(g, 0.022, 0.008, 0.2, 'acc', 0, 0.037, -0.08);   // basetta del cannocchiale
      blocco(g, 0.03, 0.09, 0.016, 'acc', 0, -0.04, 0.427); blocco(g, 0.052, 0.165, 0.02, 'gomma', 0, -0.05, 0.445);   // calciolo regolabile
      grilletto(g, 0.07, -0.052); blocco(g, 0.028, 0.008, 0.13, 'acc', 0, -0.05, -0.05);
      [-1, 1].forEach(s => { blocco(g, 0.011, 0.011, 0.24, 'acc', s * 0.022, -0.03, -0.735); blocco(g, 0.014, 0.014, 0.03, 'gomma', s * 0.022, -0.03, -0.865); }); blocco(g, 0.056, 0.024, 0.03, 'acc', 0, -0.04, -0.612);   // bipiede chiuso in avanti
      // la manetta: fa perno sull'asse dell'otturatore, pomello tondo in fuori e in basso
      const ot = mobile(g, 'ot', 0, 0.012, 0.055); const br = blocco(ot, 0.055, 0.012, 0.012, 'accC', 0.044, -0.014, 0); br.rotation.z = -0.5; uovo(ot, 0.017, 0.017, 0.017, 'nero', 0.07, -0.03, 0); tubo(ot, 0.0125, 0.06, 'accC', 0, 0, 0.0, 8);
      cannocchiale(g, 0.09, -0.07, 0.4, 0.021, lo);
      if (!lo) {
        blocco(g, 0.004, 0.02, 0.1, 'buio', 0.0205, 0.016, -0.06); perno(g, 0.02, 0.012, 'accC', 0, -0.04, 0.416); viti(g, [[0.3, -0.03], [-0.5, -0.02]], 0.03);
        blocco(g, 0.006, 0.012, 0.02, 'acc', 0.014, 0.03, 0.08); [-0.55, -0.3].forEach(z => blocco(g, 0.01, 0.008, 0.014, 'acc', 0, -0.05, z));
        manoDestra(g, -0.09, 0.168, 0.025); manoSinistra(mobile(g, 'sx'), -0.046, -0.36, 0.031);
      }
      const s = {};
      // a ogni colpo: manetta su, indietro, avanti, giu'. In ricarica l'otturatore resta aperto mentre si infilano i colpi dall'alto
      return { root: g, bocca: -1.08, anim(P_, t, dt, i) {
        const k = scatto(s, dt, i.colpo, 1.0), f = k > 0.12 && k < 0.88 ? 1 - (k - 0.12) / 0.76 : 0, q = i.ric, ap = q <= 0 ? 0 : q < 0.15 ? q / 0.15 : q < 0.85 ? 1 : Math.max(0, (1 - q) / 0.15);
        const su = Math.max(Math.min(1, f * 5, (1 - f) * 5), Math.min(1, ap * 2)), dietro = Math.max(f > 0 ? Math.sin(f * PI) : 0, Math.max(0, ap * 2 - 1));
        P_.ot.rotation.z = su * 1.15; P_.ot.position.z = 0.055 + dietro * 0.1; const r = fuori(q); P_.sx.position.set(r * 0.02, r * 0.05, r * 0.3); P_.sx.rotation.x = r * 0.15; g.rotation.z = r * 0.2;
      } };
    },
    /* M249: mitragliatrice leggera. Coperchio dell'alimentazione a costole, scatola da 200 colpi sotto con il nastro, paracalore, bipiede e maniglia sulla canna */
    m249(lo) {
      const g = new T.Group();
      profilo(g, [[-0.25, 0.05], [0.25, 0.05], [0.25, -0.05], [0.16, -0.062], [-0.25, -0.062]], 0.064, 'acc', 0, 0.007);
      profilo(g, [[-0.238, 0.05], [0.04, 0.05], [0.04, 0.074], [0.0, 0.086], [-0.2, 0.086], [-0.238, 0.07]], 0.058, 'acc', 0, 0.006);   // coperchio dell'alimentazione
      tubo(g, 0.013, 0.55, 'acc', 0, 0.012, -0.525, 8); volata(g, 0.016, -0.817, 0.012, lo);
      profilo(g, [[-0.66, -0.036], [-0.6, -0.036], [-0.6, 0.03], [-0.618, 0.092], [-0.634, 0.092], [-0.66, 0.03]], 0.024, 'acc', 0, 0.004);   // presa di gas con il mirino
      tubo(g, 0.01, 0.38, 'accC', 0, -0.026, -0.45, 6);   // cilindro del gas
      sezione(g, 0.05, 0.03, 0.012, -0.57, -0.255, 'acc', 0.036);   // paracalore
      sezione(g, 0.066, 0.058, 0.016, -0.52, -0.25, 'nero', -0.042);   // astina
      [-1, 1].forEach(s => blocco(g, 0.009, 0.009, 0.32, 'acc', s * 0.03, -0.082, -0.47)); blocco(g, 0.07, 0.02, 0.024, 'acc', 0, -0.05, -0.625);   // bipiede chiuso sotto l'astina
      // maniglia di trasporto, piegata di lato
      tubo(g, 0.009, 0.1, 'nero', 0.046, 0.06, -0.3, 6); blocco(g, 0.04, 0.008, 0.012, 'acc', 0.028, 0.05, -0.26).rotation.z = 0.5;
      profilo(g, [[0.07, -0.06], [0.126, -0.06], [0.172, -0.2], [0.157, -0.21], [0.11, -0.21], [0.066, -0.09]], 0.044, 'nero', 0, 0.012);
      grilletto(g, 0.035, -0.07);
      profilo(g, [[0.25, 0.046], [0.555, 0.06], [0.6, 0.05], [0.604, -0.1], [0.57, -0.112], [0.4, -0.076], [0.25, -0.05]], 0.054, 'nero', 0, 0.013);   // calcio pieno
      profilo(g, [[0.045, 0.05], [0.115, 0.05], [0.115, 0.09], [0.1, 0.106], [0.06, 0.106], [0.045, 0.09]], 0.03, 'acc', 0, 0.004);   // alzo
      const car = mobile(g, 'car'); blocco(car, 0.1, 0.135, 0.17, 'verde', -0.004, -0.133, -0.11); blocco(car, 0.012, 0.085, 0.05, 'ottone', -0.04, 0.0, -0.13).rotation.z = 0.2;   // scatola e nastro
      const ot = mobile(g, 'ot'); blocco(ot, 0.016, 0.02, 0.03, 'accC', 0.04, 0.0, -0.09);
      if (!lo) {
        [-0.016, 0, 0.016].forEach(x => blocco(g, 0.007, 0.005, 0.19, 'accC', x, 0.088, -0.1)); blocco(g, 0.05, 0.014, 0.014, 'accC', 0, 0.062, 0.03);
        for (let i = 0; i < 5; i++) blocco(g, 0.02, 0.004, 0.03, 'buio', 0, 0.0515, -0.54 + i * 0.062);
        for (let i = 0; i < 4; i++) [-1, 1].forEach(s => blocco(g, 0.004, 0.012, 0.045, 'gomma', s * 0.0325, -0.04, -0.48 + i * 0.062));
        [-1, 1].forEach(s => blocco(g, 0.004, 0.018, 0.014, 'acc', s * 0.01, 0.1, -0.626)); blocco(g, 0.004, 0.016, 0.004, 'accC', 0, 0.096, -0.626);
        perno(g, 0.01, 0.012, 'accC', 0.02, 0.085, 0.08); blocco(g, 0.004, 0.006, 0.2, 'buio', 0.0325, 0.0, 0.0); viti(g, [[0.2, 0.0], [-0.2, 0.02], [0.2, -0.04]], 0.0325);
        blocco(car, 0.104, 0.012, 0.174, 'nero', -0.004, -0.07, -0.11); blocco(car, 0.03, 0.03, 0.06, 'nero', -0.004, -0.058, -0.11); blocco(g, 0.05, 0.02, 0.008, 'nero', 0, 0.066, 0.602);
        manoDestra(g, -0.135, 0.122, 0.025); manoSinistra(mobile(g, 'sx'), -0.07, -0.42, 0.033);
      }
      const s = {};
      return { root: g, bocca: -0.855, anim(P_, t, dt, i) { scatto(s, dt, i.colpo, 0.06); const r = fuori(i.ric); P_.ot.position.z = tira(i.ric) * 0.12; P_.car.position.set(-r * 0.1, -r * 0.2, 0); g.rotation.z = r * 0.22; P_.sx.position.set(-r * 0.03, -r * 0.16, r * 0.3); P_.sx.rotation.x = r * 0.3; } };
    },
    /* M1911: carrello con le tacche dietro, guancette di legno, cane a vista, sicura dorsale */
    m1911(lo) {
      const g = new T.Group();
      const c = mobile(g, 'ot'); profilo(c, [[-0.19, 0.038], [0.07, 0.038], [0.077, 0.026], [0.077, -0.004], [-0.19, -0.004]], 0.036, 'acc', 0, 0.006);
      blocco(c, 0.005, 0.01, 0.012, 'acc', 0, 0.042, -0.178); blocco(c, 0.02, 0.01, 0.012, 'acc', 0, 0.042, 0.062); tubo(c, 0.0075, 0.008, 'buio', 0, 0.02, -0.188, 8);
      profilo(g, [[-0.145, -0.004], [0.08, -0.004], [0.104, -0.012], [0.086, -0.032], [0.116, -0.168], [0.106, -0.178], [0.04, -0.178], [0.006, -0.046], [-0.03, -0.03], [-0.145, -0.028]], 0.03, 'acc', 0, 0.006);
      profilo(g, [[0.014, -0.04], [0.08, -0.035], [0.107, -0.162], [0.046, -0.167]], 0.04, 'legno', 0, 0.007);   // guancette
      grilletto(g, -0.024, -0.03, 0.019, 1.25);
      const car = mobile(g, 'car'); blocco(car, 0.024, 0.14, 0.04, 'accC', 0, -0.105, 0.066).rotation.x = -0.22; blocco(car, 0.028, 0.008, 0.05, 'accC', 0, -0.182, 0.076);
      blocco(g, 0.01, 0.022, 0.012, 'acc', 0, 0.012, 0.088).rotation.x = -0.6;   // cane
      if (!lo) {
        tacche(c, 6, 0.0175, 0.018, 0.02, 0.03); blocco(c, 0.004, 0.016, 0.045, 'buio', 0.0165, 0.024, -0.04); tubo(c, 0.006, 0.008, 'accC', 0, 0.004, -0.188, 6);
        viti(g, [[0.045, -0.06, 0.004], [0.085, -0.14, 0.004]], 0.0205); blocco(g, 0.005, 0.01, 0.03, 'accC', -0.0165, -0.012, 0.055); blocco(g, 0.005, 0.008, 0.04, 'accC', -0.0165, -0.012, -0.03);
        dueMani(g, -0.1, 0.065, 0.021);
      }
      const s = {};
      return { root: g, bocca: -0.195, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.08), r = fuori(i.ric); P_.ot.position.z = k * 0.055; P_.car.position.set(0, -r * 0.2, r * 0.045); g.rotation.z = r * 0.4; P_.sx.position.set(-r * 0.05, -r * 0.14, r * 0.1); } };
    },
    /* M9: carrello aperto sopra, con la canna scoperta; leve della sicura sui due lati, tutto nero */
    m9(lo) {
      const g = new T.Group();
      tubo(g, 0.0095, 0.2, 'accC', 0, 0.02, -0.1, 8); tubo(g, 0.006, 0.006, 'buio', 0, 0.02, -0.199, 6);   // la canna che si vede
      const c = mobile(g, 'ot'); profilo(c, [[-0.03, 0.04], [0.076, 0.04], [0.086, 0.026], [0.086, -0.002], [-0.03, -0.002]], 0.038, 'acc', 0, 0.006);
      [-1, 1].forEach(s => blocco(c, 0.009, 0.026, 0.16, 'acc', s * 0.0145, 0.011, -0.108)); blocco(c, 0.038, 0.01, 0.16, 'acc', 0, 0.002, -0.108);
      blocco(c, 0.03, 0.014, 0.026, 'acc', 0, 0.03, -0.177); blocco(c, 0.005, 0.01, 0.01, 'acc', 0, 0.042, -0.178); blocco(c, 0.02, 0.01, 0.01, 'acc', 0, 0.044, 0.07);
      profilo(g, [[-0.155, -0.003], [0.086, -0.003], [0.104, -0.016], [0.09, -0.04], [0.118, -0.176], [0.104, -0.186], [0.04, -0.186], [0.01, -0.05], [-0.02, -0.036], [-0.155, -0.03]], 0.032, 'acc', 0, 0.006);
      profilo(g, [[0.018, -0.045], [0.084, -0.04], [0.11, -0.17], [0.05, -0.175]], 0.042, 'nero', 0, 0.008);
      grilletto(g, -0.022, -0.032, 0.02, 1.3);
      const car = mobile(g, 'car'); blocco(car, 0.026, 0.14, 0.044, 'accC', 0, -0.112, 0.068).rotation.x = -0.21; blocco(car, 0.03, 0.01, 0.056, 'nero', 0, -0.19, 0.076);
      uovo(g, 0.006, 0.012, 0.01, 'acc', 0, 0.014, 0.096);   // cane tondo
      if (!lo) {
        tacche(c, 6, 0.0185, 0.02, 0.025, 0.03); [-1, 1].forEach(s => blocco(c, 0.006, 0.008, 0.024, 'accC', s * 0.021, 0.022, 0.064).rotation.x = 0.3);   // sicura sui due lati
        blocco(g, 0.004, 0.008, 0.045, 'accC', -0.0175, -0.014, -0.02); viti(g, [[0.05, -0.065, 0.004], [0.09, -0.15, 0.004]], 0.0215); blocco(g, 0.034, 0.012, 0.006, 'acc', 0, -0.06, -0.058);
        dueMani(g, -0.105, 0.067, 0.022);
      }
      const s = {};
      return { root: g, bocca: -0.205, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.08), r = fuori(i.ric); P_.ot.position.z = k * 0.055; P_.car.position.set(0, -r * 0.2, r * 0.045); g.rotation.z = r * 0.4; P_.sx.position.set(-r * 0.05, -r * 0.14, r * 0.1); } };
    },
    /* Makarov: piccola e tonda, impugnatura di bachelite marrone in un pezzo solo, liscia */
    makarov(lo) {
      const g = new T.Group();
      const c = mobile(g, 'ot'); profilo(c, [[-0.14, 0.028], [-0.132, 0.038], [0.058, 0.038], [0.07, 0.022], [0.07, -0.004], [-0.14, -0.004]], 0.034, 'acc', 0, 0.009);
      blocco(c, 0.004, 0.008, 0.01, 'acc', 0, 0.041, -0.128); blocco(c, 0.016, 0.008, 0.01, 'acc', 0, 0.041, 0.052); tubo(c, 0.0065, 0.008, 'buio', 0, 0.018, -0.138, 8);
      profilo(g, [[-0.112, -0.004], [0.07, -0.004], [0.082, -0.016], [0.072, -0.036], [0.088, -0.142], [0.078, -0.152], [0.02, -0.152], [0.0, -0.046], [-0.02, -0.03], [-0.112, -0.028]], 0.028, 'acc', 0, 0.006);
      profilo(g, [[0.014, -0.04], [0.078, -0.034], [0.096, -0.14], [0.03, -0.146]], 0.04, 'bachelite', 0, 0.011);
      grilletto(g, -0.026, -0.03, 0.018, 1.25);
      const car = mobile(g, 'car'); blocco(car, 0.022, 0.11, 0.036, 'accC', 0, -0.092, 0.05).rotation.x = -0.16; blocco(car, 0.026, 0.008, 0.05, 'accC', 0, -0.156, 0.054);
      blocco(g, 0.008, 0.016, 0.01, 'acc', 0, 0.012, 0.076).rotation.x = -0.5;
      if (!lo) {
        tacche(c, 5, 0.0165, 0.018, 0.022, 0.026); blocco(c, 0.005, 0.008, 0.02, 'accC', -0.0185, 0.022, 0.05).rotation.x = -0.4; blocco(c, 0.004, 0.012, 0.032, 'buio', 0.0155, 0.026, -0.03);
        perno(g, 0.005, 0.004, 'accC', -0.021, -0.09, 0.056); pz(g, new T.TorusGeometry(0.007, 0.002, 4, 8), 'accC', -0.016, -0.15, 0.085).rotation.y = PI / 2;   // vite e anello del correggiolo
        dueMani(g, -0.092, 0.05, 0.021);
      }
      const s = {};
      return { root: g, bocca: -0.145, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.075), r = fuori(i.ric); P_.ot.position.z = k * 0.045; P_.car.position.set(0, -r * 0.17, r * 0.03); g.rotation.z = r * 0.4; P_.sx.position.set(-r * 0.05, -r * 0.14, r * 0.1); } };
    },
    /* Skorpion vz.61: pistola mitragliatrice. Caricatore curvo davanti al grilletto, calcio di filo ripiegato sopra, pomelli d'armamento ai lati */
    skorpion(lo) {
      const g = new T.Group();
      profilo(g, [[-0.225, 0.042], [0.1, 0.042], [0.112, 0.026], [0.112, -0.01], [-0.225, -0.01]], 0.04, 'acc', 0, 0.007);
      profilo(g, [[-0.2, -0.008], [0.112, -0.008], [0.112, -0.034], [0.02, -0.042], [-0.19, -0.042]], 0.036, 'acc', 0, 0.006);
      tubo(g, 0.0085, 0.05, 'acc', 0, 0.015, -0.245, 8); tubo(g, 0.005, 0.006, 'buio', 0, 0.015, -0.268, 6);
      profilo(g, [[0.022, -0.04], [0.086, -0.035], [0.118, -0.15], [0.102, -0.166], [0.052, -0.166], [0.03, -0.1]], 0.04, 'legno', 0, 0.012);
      grilletto(g, -0.014, -0.042, 0.02, 1.4);
      // calcio di filo ripiegato in avanti: due aste sopra il castello e la spalliera ad arco davanti alla bocca
      [-1, 1].forEach(s => { blocco(g, 0.005, 0.005, 0.345, 'accC', s * 0.024, 0.05, -0.07); blocco(g, 0.005, 0.03, 0.005, 'accC', s * 0.024, 0.036, -0.243); });
      blocco(g, 0.053, 0.005, 0.005, 'accC', 0, 0.022, -0.243); blocco(g, 0.05, 0.012, 0.012, 'acc', 0, 0.044, 0.104);
      [-0.2, 0.07].forEach(z => { [-1, 1].forEach(s => blocco(g, 0.004, 0.018, 0.016, 'acc', s * 0.009, 0.05, z)); });   // orecchie del mirino e dell'alzo
      const car = mobile(g, 'car'); profilo(car, [[-0.128, -0.04], [-0.072, -0.04], [-0.078, -0.1], [-0.1, -0.172], [-0.154, -0.16], [-0.138, -0.1]], 0.022, 'accC', 0, 0.004);
      const ot = mobile(g, 'ot'); perno(ot, 0.009, 0.052, 'accC', 0, 0.022, -0.085);   // pomelli d'armamento
      if (!lo) {
        blocco(g, 0.004, 0.014, 0.004, 'accC', 0, 0.05, -0.2); blocco(g, 0.012, 0.012, 0.004, 'accC', 0, 0.048, 0.07);
        blocco(g, 0.004, 0.016, 0.05, 'buio', 0.0185, 0.026, -0.03); viti(g, [[0.09, -0.02], [-0.17, -0.025], [0.07, -0.1, 0.004]], 0.0205); blocco(g, 0.005, 0.008, 0.024, 'accC', -0.0195, -0.02, 0.04);
        blocco(car, 0.025, 0.008, 0.06, 'acc', 0, -0.168, -0.128).rotation.x = 0.22;
        dueMani(g, -0.1, 0.07, 0.021);
      }
      const s = {};
      return { root: g, bocca: -0.27, anim(P_, t, dt, i) { const k = scatto(s, dt, i.colpo, 0.05), r = fuori(i.ric); P_.ot.position.z = Math.max(k, tira(i.ric)) * 0.05; P_.car.position.set(0, -r * 0.18, r * 0.02); P_.car.rotation.x = r * 0.2; g.rotation.z = r * 0.3; P_.sx.position.set(-r * 0.03, -r * 0.12, -r * 0.06); } };
    },
    /* Nagant M1895: revolver a sette colpi, canna lunga e sottile, cane a vista, guance di legno e anello per il correggiolo */
    nagant(lo) {
      const g = new T.Group();
      profilo(g, [[-0.118, 0.032], [0.0, 0.036], [0.02, 0.03], [0.026, 0.0], [0.046, -0.02], [0.072, -0.13], [0.056, -0.142], [0.02, -0.136], [0.0, -0.046], [-0.03, -0.038], [-0.118, -0.038]], 0.026, 'acc', 0, 0.005,
        [[-0.094, 0.026], [-0.03, 0.026], [-0.03, -0.03], [-0.094, -0.03]]);   // il fusto con la finestra del tamburo
      tubo(g, 0.0082, 0.14, 'acc', 0, 0.015, -0.182, 8, 0.0095); tubo(g, 0.005, 0.006, 'buio', 0, 0.015, -0.25, 6);
      profilo(g, [[-0.246, 0.02], [-0.226, 0.02], [-0.226, 0.034], [-0.234, 0.042], [-0.244, 0.034]], 0.005, 'acc', 0, 0.001);   // mirino a mezzaluna
      tubo(g, 0.005, 0.11, 'accC', 0.008, -0.004, -0.165, 6);   // bacchetta dell'estrattore
      profilo(g, [[0.022, -0.016], [0.05, -0.024], [0.08, -0.13], [0.062, -0.148], [0.02, -0.142], [0.002, -0.05]], 0.038, 'legno', 0, 0.01);
      grilletto(g, -0.008, -0.04, 0.019, 1.2);
      profilo(g, [[0.012, 0.02], [0.03, 0.05], [0.048, 0.052], [0.04, 0.034], [0.03, 0.004]], 0.01, 'acc', 0, 0.002);   // cane
      // il tamburo gira di un settimo di giro a ogni colpo
      const ot = mobile(g, 'ot', 0, -0.002, -0.062); tubo(ot, 0.027, 0.056, 'accC', 0, 0, 0, 14);
      for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + PI / 7, sc = blocco(ot, 0.011, 0.006, 0.036, 'acc', Math.sin(a) * 0.0255, Math.cos(a) * 0.0255, 0.012); sc.rotation.z = -a; }
      if (!lo) {
        pz(g, new T.TorusGeometry(0.008, 0.002, 4, 8), 'accC', 0, -0.152, 0.042).rotation.y = PI / 2; blocco(g, 0.014, 0.008, 0.004, 'buio', 0, 0.036, 0.008);
        blocco(g, 0.006, 0.03, 0.02, 'acc', 0.0155, 0.0, -0.022); viti(g, [[0.04, -0.07, 0.004], [-0.105, -0.02, 0.004]], 0.0195);
        dueMani(g, -0.085, 0.045, 0.02);
      }
      const s = { a: 0, v: 0 };
      return { root: g, bocca: -0.255, anim(P_, t, dt, i) { if (i.colpo && !s.giu) s.v += PI * 2 / 7; s.giu = !!i.colpo; s.a += (s.v - s.a) * Math.min(1, dt * 16); const r = fuori(i.ric); P_.ot.rotation.z = s.a + i.ric * PI * 2; g.rotation.z = r * 0.45; P_.sx.position.set(r * 0.02, r * 0.07, -r * 0.03); } };
    }
  };
  // ogni disegno si puo' chiedere pieno o semplice: in quello semplice i tubi hanno meno lati e i profili non sono smussati
  const MODELLI = {};
  Object.keys(DISEGNI).forEach(k => { MODELLI[k] = lo => { basso = !!lo; try { return DISEGNI[k](lo); } finally { basso = false; } }; });
  // dove sta in mano in prima persona (x a destra, y in basso, z avanti) e quanto e' grande
  const POSA = {
    // mira = altezza della linea di mira nel modello (per centrare il mirino quando si mira).
    // z: quanto sta avanti (le armi lunghe come prima: il fucile si vede bene in basso a destra)
    akm: { x: 0.21, y: -0.19, z: -0.52, s: 0.6, mira: 0.087 }, m4a1: { x: 0.21, y: -0.2, z: -0.52, s: 0.6, mira: 0.106 },
    m16a4: { x: 0.21, y: -0.2, z: -0.56, s: 0.58, mira: 0.108 }, famas: { x: 0.21, y: -0.21, z: -0.5, s: 0.6, mira: 0.176 },
    mp5: { x: 0.2, y: -0.19, z: -0.48, s: 0.62, mira: 0.09 }, uzi: { x: 0.2, y: -0.18, z: -0.47, s: 0.64, mira: 0.086 },
    m1014: { x: 0.21, y: -0.19, z: -0.55, s: 0.58, mira: 0.076 }, svd: { x: 0.22, y: -0.21, z: -0.58, s: 0.56, mira: 0.115 },
    m24: { x: 0.22, y: -0.2, z: -0.58, s: 0.56, mira: 0.09 }, m249: { x: 0.22, y: -0.215, z: -0.56, s: 0.58, mira: 0.102 },
    m1911: { x: 0.19, y: -0.17, z: -0.42, s: 0.8, mira: 0.05 }, m9: { x: 0.19, y: -0.17, z: -0.42, s: 0.8, mira: 0.052 },
    makarov: { x: 0.19, y: -0.165, z: -0.42, s: 0.8, mira: 0.048 }, skorpion: { x: 0.19, y: -0.175, z: -0.44, s: 0.78, mira: 0.062 },
    nagant: { x: 0.19, y: -0.165, z: -0.42, s: 0.8, mira: 0.046 }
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
    const br = (opz && opz.braccia) || {}, cb = { p_mano: new T.Color(br.mano || '#f0c8a0'), p_avamb: new T.Color(br.avamb || br.mano || '#f0c8a0'), p_polso: new T.Color(br.polso || br.manica || '#7fb7e8'), p_manica: new T.Color(br.manica || '#7fb7e8') };
    const pup = o => !!(o.material && o.material.userData && o.material.userData.pupazzo);
    gruppi.forEach(G => {
      const geo = fondi(G, { solo: o => !o.userData.vetro && !pup(o) && padrone(o) === G, arma: true });
      const gp = fondi(G, { solo: o => pup(o) && padrone(o) === G, colore: o => cb[o.material.userData.tipo] });
      const n = new T.Group(); if (G !== g) { n.position.copy(G.position); n.quaternion.copy(G.quaternion); P_[G.userData.pezzo] = n; }
      if (geo.attributes.position.count) { const m = new T.Mesh(geo, materiale()); m.name = 'fronte:arma'; n.add(m); }
      if (gp.attributes.position.count) { const m = new T.Mesh(gp, B.M('#ffffff', { vertexColors: true })); m.name = 'fronte:braccio'; if (B.linea) B.linea(m, 0.011); n.add(m); }   // stesso materiale e stesso contorno scuro degli abitanti
      fuoriG.add(n);
    });
    vetri.forEach(v => { const w = new T.Matrix4().copy(v.matrixWorld); v.removeFromParent(); v.matrix.copy(w); v.matrix.decompose(v.position, v.quaternion, v.scale); v.name = 'fronte:vetro'; fuoriG.add(v); });
    g.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    ['ot', 'car', 'sx'].forEach(k => { if (!P_[k]) P_[k] = new T.Group(); });
    return { root: fuoriG, P: P_ };
  }
  /* l'arma in mano a me: opz.braccia = { mano, avamb, polso, manica } i colori del mio abitante */
  function inMano(id, opz) {
    const f = MODELLI[id] || MODELLI.m4a1, mod = f(false), pk = impacchetta(mod, opz), g0 = mod.root;
    return { root: pk.root, bocca: mod.bocca, posa: POSA[id] || POSA.m4a1, id, anim(t, dt, i) { mod.anim(pk.P, t, dt, i); pk.root.rotation.z = g0.rotation.z; } };
  }

  /* ---------- l'arma in mano agli altri (e a terra come bottino): la stessa forma senza minuterie, una maglia sola ---------- */
  const geoSag = {};
  function sagomaMat() { return matSagoma || (matSagoma = new T.MeshLambertMaterial({ name: 'fronte:sagoma', vertexColors: true })); }
  function geoSagoma(id) {
    if (geoSag[id]) return geoSag[id];
    const mod = (MODELLI[id] || MODELLI.m4a1)(true); mod.root.traverse(o => { if (o.isMesh && o.userData.vetro) o.removeFromParent(); });
    const geo = fondi(mod.root); mod.root.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); }); geo.userData.bocca = mod.bocca; geo.userData.condivisa = true;
    return (geoSag[id] = geo);
  }
  function sagoma(id) { const geo = geoSagoma(id), m = new T.Mesh(geo, sagomaMat()), g = new T.Group(); m.name = 'fronte:sagoma'; g.add(m); g.userData.bocca = geo.userData.bocca; return g; }

  /* ---------- fonde tanti pezzi in una geometria sola (il colore di ogni pezzo va sui suoi punti) ---------- */
  function fondi(radice, opz) {
    const pezzi = Array.isArray(radice) ? radice : null, P = [], Nn = [], Cc = [], U = [], m4 = new T.Matrix4(), n3 = new T.Matrix3(), inv = new T.Matrix4(), v = new T.Vector3(), c = new T.Color(), tiene = (opz && opz.solo) || null, arma = !!(opz && opz.arma), Pe = [], Lu = [];
    const uno = o => {
      if (!o.isMesh || (tiene && !tiene(o))) return; let g = o.geometry; if (g.index) g = g.toNonIndexed();
      m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, cc = g.attributes.color; if (o.material && o.material.color) c.copy(o.material.color); else c.setRGB(1, 1, 1); if (opz && opz.colore) { const cc2 = opz.colore(o); if (cc2) c.copy(cc2); }
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4); P.push(v.x, v.y, v.z);
        if (n) { v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); Nn.push(v.x, v.y, v.z); } else Nn.push(0, 1, 0);
        if (cc) Cc.push(cc.getX(i) * c.r, cc.getY(i) * c.g, cc.getZ(i) * c.b); else Cc.push(c.r, c.g, c.b);
        if (u) U.push(u.getX(i), u.getY(i)); else U.push(0, 0);
      }
      if (arma) {   // trama e riflesso dal tipo di materiale; le maniche prendono il colore della squadra
        const ud = (o.material && o.material.userData) || {}, tr = ud.trama || 0;
        for (let i = 0; i < p.count; i++) { Pe.push(tr === 0 ? 1 : 0, tr === 1 ? 1 : 0, tr === 2 ? 1 : 0, tr === 3 ? 1 : 0); Lu.push(ud.lucido === undefined ? 0.3 : ud.lucido); }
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
  // che rumore fa ogni arma (i nomi sono quelli di SPARI qui sotto)
  const SUONO = { akm: 'fucile', m4a1: 'medio', m16a4: 'medio', famas: 'medio', mp5: 'leggero', uzi: 'leggero', m1014: 'calibro12', svd: 'cecchino', m24: 'otturatore', m249: 'mitraglia', m1911: 'pistolaGrossa', m9: 'pistola', makarov: 'pistola', skorpion: 'leggero', nagant: 'revolver' };
  const SPARI = {
    leggero: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 900 : 1700, 0.9, 0.3 * v, 0.07); tono(o, t, 260, 90, 0.18 * v, 0.06); },
    medio: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 600 : 1100, 0.7, 0.36 * v, 0.11); tono(o, t, 170, 55, 0.3 * v, 0.1); rumore(o, t + 0.02, 'lowpass', 500, 0, 0.08 * v, 0.25); },
    pesante: (o, t, v, l) => { rumore(o, t, 'lowpass', l ? 500 : 900, 0, 0.5 * v, 0.22); tono(o, t, 120, 40, 0.42 * v, 0.2); rumore(o, t + 0.05, 'lowpass', 350, 0, 0.12 * v, 0.6); },
    // 7,62 corto: piu' basso e piu' secco del 5,56
    fucile: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 520 : 900, 0.7, 0.42 * v, 0.13); tono(o, t, 150, 45, 0.36 * v, 0.13); rumore(o, t + 0.02, 'lowpass', 420, 0, 0.1 * v, 0.3); },
    // fucili di precisione: schiocco, botto profondo e coda lunga
    cecchino: (o, t, v, l) => { if (!l) rumore(o, t, 'highpass', 2600, 0, 0.16 * v, 0.03); rumore(o, t, 'lowpass', l ? 450 : 1000, 0, 0.55 * v, 0.26); tono(o, t, 110, 34, 0.46 * v, 0.24); rumore(o, t + 0.06, 'lowpass', 300, 0, 0.14 * v, 0.8); },
    // lo stesso botto, poi l'otturatore aperto e richiuso a mano
    otturatore: (o, t, v, l) => { SPARI.cecchino(o, t, v, l); if (!l) { rumore(o, t + 0.3, 'bandpass', 2300, 5, 0.07 * v, 0.04); rumore(o, t + 0.5, 'bandpass', 1500, 4, 0.08 * v, 0.05); rumore(o, t + 0.72, 'bandpass', 2700, 5, 0.07 * v, 0.04); } },
    // mitragliatrice: corpo basso ma corto, perche' i colpi si accavallano
    mitraglia: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 480 : 820, 0.6, 0.4 * v, 0.1); tono(o, t, 135, 48, 0.36 * v, 0.1); rumore(o, t + 0.015, 'lowpass', 380, 0, 0.08 * v, 0.2); },
    // calibro 12 semiautomatico: il botto della pompa senza la pompa
    calibro12: (o, t, v, l) => { rumore(o, t, 'lowpass', l ? 600 : 1200, 0, 0.55 * v, 0.26); tono(o, t, 135, 42, 0.42 * v, 0.18); rumore(o, t + 0.05, 'lowpass', 320, 0, 0.1 * v, 0.4); },
    // pistole: 9 mm secca, .45 piu' grossa, revolver con lo scatto del cane prima del colpo
    pistola: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 800 : 1500, 0.9, 0.32 * v, 0.075); tono(o, t, 230, 80, 0.2 * v, 0.07); },
    pistolaGrossa: (o, t, v, l) => { rumore(o, t, 'bandpass', l ? 600 : 1050, 0.8, 0.36 * v, 0.1); tono(o, t, 165, 55, 0.3 * v, 0.1); rumore(o, t + 0.02, 'lowpass', 450, 0, 0.06 * v, 0.18); },
    revolver: (o, t, v, l) => { if (!l) rumore(o, t, 'bandpass', 3400, 7, 0.06 * v, 0.02); rumore(o, t + 0.012, 'bandpass', l ? 700 : 1250, 0.8, 0.34 * v, 0.09); tono(o, t + 0.012, 190, 60, 0.26 * v, 0.09); rumore(o, t + 0.03, 'lowpass', 500, 0, 0.06 * v, 0.2); },
    // armi di Zona Nova (energia, niente polvere da sparo): ronzio che scende, schiocco elettrico, coda brillante
    impulso: (o, t, v, l) => { tono(o, t, l ? 900 : 1500, 260, 0.16 * v, 0.09, 'square'); rumore(o, t, 'bandpass', l ? 1200 : 2600, 1.2, 0.22 * v, 0.06); tono(o, t, 220, 70, 0.22 * v, 0.08); },
    sciame: (o, t, v, l) => { tono(o, t, l ? 1100 : 1900, 500, 0.11 * v, 0.06, 'square'); rumore(o, t, 'bandpass', l ? 1500 : 3000, 1.4, 0.16 * v, 0.045); },
    plasma: (o, t, v, l) => { rumore(o, t, 'lowpass', l ? 700 : 1400, 0, 0.42 * v, 0.2); tono(o, t, 340, 60, 0.3 * v, 0.2, 'sawtooth'); tono(o, t + 0.02, 900, 200, 0.08 * v, 0.14, 'triangle'); },
    rotaia: (o, t, v, l) => { if (!l) tono(o, t, 2400, 4200, 0.06 * v, 0.05, 'sine'); rumore(o, t + 0.03, 'highpass', l ? 1400 : 3000, 0, 0.3 * v, 0.06); tono(o, t + 0.03, 160, 40, 0.42 * v, 0.32); rumore(o, t + 0.08, 'lowpass', 400, 0, 0.12 * v, 0.7); },
    pesanteN: (o, t, v, l) => { tono(o, t, l ? 600 : 1000, 180, 0.14 * v, 0.1, 'square'); rumore(o, t, 'lowpass', l ? 500 : 900, 0, 0.36 * v, 0.12); tono(o, t, 130, 45, 0.3 * v, 0.1); },
    bobina: (o, t, v, l) => { tono(o, t, 600, 2200, 0.06 * v, 0.05, 'triangle'); rumore(o, t + 0.04, 'bandpass', l ? 900 : 1700, 0.9, 0.34 * v, 0.09); tono(o, t + 0.04, 200, 60, 0.3 * v, 0.12, 'sawtooth'); },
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
    avviso() { if (muti()) return; const t = ac.currentTime; [0, 0.18].forEach(d => tono(mst, t + d, 740, 740, 0.08, 0.14, 'triangle')); },
    // Zona Nova: il salto dalla nave, la pedana che lancia in alto, la teleferica, lo scudo che si ricarica o si rompe
    tuffo() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'bandpass', 500, 0.6, 0.22, 0.9); tono(mst, t, 300, 120, 0.08, 0.6, 'sawtooth'); },
    pedana() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 180, 900, 0.16, 0.35, 'sawtooth'); rumore(mst, t, 'lowpass', 600, 0, 0.25, 0.3); },
    teleferica() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'bandpass', 3200, 3, 0.07, 0.6); tono(mst, t, 520, 760, 0.04, 0.6, 'triangle'); },
    scudo() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 520, 1040, 0.09, 0.22, 'triangle'); tono(mst, t + 0.08, 780, 1560, 0.06, 0.2, 'sine'); },
    scudoRotto() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'highpass', 2600, 0, 0.22, 0.18); tono(mst, t, 1200, 300, 0.1, 0.22, 'square'); },
    // Zona Nova (classi): cura finita, segnalazione, abilita' pronta, abilita' usata (tattica / finale), onda radar, scatto
    cura() { if (muti()) return; const t = ac.currentTime; [0, 0.09, 0.18].forEach((d, i) => tono(mst, t + d, 520 + i * 160, 620 + i * 160, 0.07, 0.16, 'sine')); },
    ping(nemico) { if (muti()) return; const t = ac.currentTime; if (nemico) { tono(mst, t, 880, 880, 0.1, 0.09, 'square'); tono(mst, t + 0.1, 880, 880, 0.1, 0.09, 'square'); } else { tono(mst, t, 1320, 990, 0.08, 0.16, 'triangle'); } },
    pronta() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 660, 1320, 0.06, 0.25, 'triangle'); },
    abilita(finale) { if (muti()) return; const t = ac.currentTime; tono(mst, t, finale ? 140 : 300, finale ? 700 : 900, finale ? 0.14 : 0.09, finale ? 0.7 : 0.3, 'sawtooth'); rumore(mst, t, 'bandpass', finale ? 900 : 1800, 1.5, finale ? 0.18 : 0.1, finale ? 0.8 : 0.3); },
    onda() { if (muti()) return; const t = ac.currentTime; tono(mst, t, 1800, 400, 0.08, 0.9, 'sine'); tono(mst, t + 0.05, 1200, 300, 0.05, 0.9, 'sine'); },
    scatto() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'bandpass', 1400, 0.8, 0.2, 0.28); tono(mst, t, 220, 660, 0.07, 0.22, 'sawtooth'); },
    nebbia() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'lowpass', 900, 0.4, 0.28, 1.4); },
    appiglio() { if (muti()) return; const t = ac.currentTime; rumore(mst, t, 'lowpass', 700, 0, 0.22, 0.12); rumore(mst, t + 0.16, 'bandpass', 500, 0.6, 0.16, 0.1); }
  };

  /* armi nuove disegnate fuori da qui (armi-nova.js): stessi attrezzi, stessa versione semplice */
  function registra(id, disegno, posa, suono) {
    DISEGNI[id] = disegno; MODELLI[id] = lo => { basso = !!lo; try { return disegno(lo); } finally { basso = false; } };
    if (posa) POSA[id] = posa; if (suono) SUONO[id] = suono; delete geoSag[id];
  }
  const attrezzi = { pz, blocco, tubo, anello, perno, uovo, profilo, sezione, olografico, cannocchiale, manoDestra, manoSinistra, dueMani, mobile, scatto, fuori, grilletto, TIPI, mk, vetro };
  B.FronteArmi = { inMano, sagoma, geoSagoma, fondi, POSA, MODELLI, SUONO, SPARI, registra, attrezzi, suoni: S, libera() { [texTrama, texAmb, texVetro].forEach(t => { if (t) t.dispose(); }); } };
})();
