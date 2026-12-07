/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: i soldati in campo.
   Dentro il Fronte gli abitanti si vedono da soldati veri: proporzioni
   da adulto, elmetto con gli occhiali, giubbetto con le tasche dei
   caricatori, zaino, fascia della squadra sulle braccia e sull'elmetto,
   l'arma imbracciata. Pelle e capelli restano quelli scelti dal giocatore.
   (Nel borgo e negli altri giochi gli abitanti restano com'erano.)
   Ogni soldato sono 4 maglie + l'arma (prima erano una ventina di pezzi
   e 20 mila triangoli l'uno), le ombre a terra sono un colpo solo per tutti.
   B3.FronteSoldato.crea({ look, squadra, arma }) -> { root, parti, arma(id), aggiorna(dt, s, t), libera() }
   B3.FronteSoldato.ombre(scena, quanti)       -> { metti(i, x, z, r, y), fine(n), mesh }
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI;
  let mat = null;
  const materiale = () => mat || (mat = new T.MeshLambertMaterial({ name: 'fronte:soldato', vertexColors: true }));
  const C = h => ({ color: new T.Color(h) });
  function pz(g, geo, m, x, y, z) { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; }
  const box = (g, w, h, d, m, x, y, z) => pz(g, new T.BoxGeometry(w, h, d), m, x, y, z);
  const palla = (g, rx, ry, rz, m, x, y, z) => { const o = pz(g, new T.SphereGeometry(1, 8, 6), m, x, y, z); o.scale.set(rx, ry, rz); return o; };
  const Y_ = new T.Vector3(0, 1, 0), A_ = new T.Vector3(), D_ = new T.Vector3();
  // un arto: cilindro tra due punti (r0 al primo, r1 al secondo)
  function arto(g, m, a, b, r0, r1) { A_.set(a[0], a[1], a[2]); D_.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = D_.length(), o = pz(g, new T.CylinderGeometry(r1, r0, L, 7), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.quaternion.setFromUnitVectors(Y_, D_.normalize()); return o; }
  // macchie mimetiche: ogni faccia della stoffa prende una tinta un po' diversa, sempre uguale per lo stesso punto
  function mimetica(geo, tinte) {
    const p = geo.attributes.position, c = geo.attributes.color, h = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < p.count; i += 3) {
      const r = c.getX(i), g = c.getY(i), b = c.getZ(i); if (!tinte.some(t => Math.abs(t.r - r) + Math.abs(t.g - g) + Math.abs(t.b - b) < 0.004)) continue;
      const q = 0.085, k = h(Math.round((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 / q), Math.round((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / q), Math.round((p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 / q)), f = k < 0.3 ? 0.72 : k < 0.62 ? 1 : k < 0.86 ? 1.18 : 0.86, v = k > 0.62 && k < 0.86 ? 1.06 : 1;
      for (let j = 0; j < 3; j++) c.setXYZ(i + j, r * f, g * f * v, b * f);
    }
  }
  const fondi = g => B.FronteArmi.fondi(g);

  function crea(opz) {
    opz = opz || {};
    const pal = B.paletteDa ? B.paletteDa(opz.look || {}) : { pelle: '#c99a78', capelli: '#3a2a20' }, sq = opz.squadra || null;
    const divisa = C(sq ? new T.Color(0x5c614a).lerp(new T.Color(sq.colore), 0.12) : 0x5c614a), pant = C(0x4a4d3c), giub = C(0x3d4233), tasca = C(0x33372b), scuro = C(0x1e1f22), cuoio = C(0x2e2620), elm = C(0x4c5340), pelle = C(pal.pelle), cap = C(pal.capelli), fascia = C(sq ? sq.colore : '#c9b07a'), vetro = C(0x18222c);
    const root = new T.Group(), parti = {};
    /* corpo: bacino, busto, giubbetto, zaino, testa ed elmetto */
    const gc = new T.Group();
    box(gc, 0.34, 0.2, 0.22, pant, 0, 0.98, 0); box(gc, 0.37, 0.06, 0.25, scuro, 0, 1.07, 0);
    [[-0.15, 0.1], [0.15, 0.1], [0.19, -0.02]].forEach(q => box(gc, 0.08, 0.1, 0.06, tasca, q[0], 1.02, q[1] + 0.03));   // tasche alla cintura
    const bu = pz(gc, new T.CylinderGeometry(0.2, 0.17, 0.44, 8), divisa, 0, 1.3, 0); bu.scale.z = 0.66;
    box(gc, 0.4, 0.34, 0.285, giub, 0, 1.3, 0.005); box(gc, 0.3, 0.05, 0.29, giub, 0, 1.49, 0);   // giubbetto
    [-0.105, 0, 0.105].forEach(x => { box(gc, 0.085, 0.14, 0.055, tasca, x, 1.225, 0.165); box(gc, 0.087, 0.03, 0.058, scuro, x, 1.29, 0.166); });   // caricatori
    box(gc, 0.1, 0.09, 0.05, tasca, 0.11, 1.4, 0.16); box(gc, 0.03, 0.12, 0.03, scuro, 0.15, 1.5, 0.12); box(gc, 0.09, 0.05, 0.012, fascia, -0.11, 1.41, 0.15);   // radio, antenna, toppa della squadra
    box(gc, 0.3, 0.36, 0.13, tasca, 0, 1.3, -0.2); box(gc, 0.24, 0.1, 0.1, giub, 0, 1.12, -0.2); box(gc, 0.26, 0.06, 0.15, scuro, 0, 1.47, -0.19);   // zaino
    [-1, 1].forEach(k => { palla(gc, 0.09, 0.08, 0.1, divisa, k * 0.235, 1.46, 0); box(gc, 0.06, 0.04, 0.3, giub, k * 0.14, 1.5, 0); });
    pz(gc, new T.CylinderGeometry(0.052, 0.058, 0.1, 7), pelle, 0, 1.555, 0); box(gc, 0.14, 0.05, 0.14, divisa, 0, 1.52, 0);
    palla(gc, 0.1, 0.118, 0.108, pelle, 0, 1.675, 0.005); box(gc, 0.026, 0.03, 0.03, pelle, 0, 1.66, 0.112);   // testa e naso
    [-1, 1].forEach(k => { box(gc, 0.03, 0.012, 0.01, scuro, k * 0.04, 1.69, 0.103); palla(gc, 0.018, 0.03, 0.02, pelle, k * 0.1, 1.67, 0); });   // occhi, orecchie
    palla(gc, 0.1, 0.07, 0.07, cap, 0, 1.62, -0.07);   // i capelli che escono dietro
    const el = pz(gc, new T.SphereGeometry(1, 10, 6, 0, PI * 2, 0, PI * 0.55), elm, 0, 1.69, -0.005); el.scale.set(0.128, 0.125, 0.145);   // elmetto
    const fa = pz(gc, new T.CylinderGeometry(0.13, 0.131, 0.028, 10, 1, true), fascia, 0, 1.7, -0.005); fa.scale.z = 1.13;
    box(gc, 0.2, 0.045, 0.03, scuro, 0, 1.775, 0.11); box(gc, 0.17, 0.035, 0.012, vetro, 0, 1.775, 0.127); box(gc, 0.03, 0.05, 0.05, scuro, -0.132, 1.7, 0.01);   // occhiali sull'elmetto, cuffia
    [-1, 1].forEach(k => box(gc, 0.012, 0.11, 0.012, scuro, k * 0.105, 1.63, 0.03).rotation.x = 0.25);   // sottogola
    /* braccia (seguono lo sguardo in su e in giu', con l'arma). Perno all'altezza delle spalle */
    const sopra = new T.Group(); sopra.position.set(0, 1.42, 0); const gb = new T.Group();
    const dx = [[-0.235, 0.03, 0], [-0.27, -0.2, 0.07], [-0.105, -0.115, 0.27]], sn = [[0.235, 0.03, 0], [0.225, -0.17, 0.27], [-0.045, -0.085, 0.56]];
    [dx, sn].forEach(a => {
      arto(gb, divisa, a[0], a[1], 0.07, 0.058); arto(gb, divisa, a[1], a[2], 0.058, 0.045); palla(gb, 0.05, 0.055, 0.055, scuro, a[2][0], a[2][1], a[2][2]); palla(gb, 0.062, 0.062, 0.062, tasca, a[1][0], a[1][1], a[1][2]);
      const f = arto(gb, fascia, [a[0][0] + (a[1][0] - a[0][0]) * 0.35, a[0][1] + (a[1][1] - a[0][1]) * 0.35, a[0][2] + (a[1][2] - a[0][2]) * 0.35], [a[0][0] + (a[1][0] - a[0][0]) * 0.62, a[0][1] + (a[1][1] - a[0][1]) * 0.62, a[0][2] + (a[1][2] - a[0][2]) * 0.62], 0.073, 0.07); f.scale.x = f.scale.z = 1.02;   // fascia della squadra
    });
    /* gambe: perno all'anca */
    const gamba = k => { const g = new T.Group(); arto(g, pant, [0, 0, 0], [0, -0.45, 0.01], 0.105, 0.082); arto(g, pant, [0, -0.45, 0.01], [0, -0.86, 0], 0.08, 0.062); box(g, 0.12, 0.1, 0.07, tasca, 0, -0.45, 0.065); box(g, 0.1, 0.14, 0.09, pant, k * 0.1, -0.22, 0); box(g, 0.115, 0.14, 0.13, cuoio, 0, -0.86, 0.005); box(g, 0.115, 0.07, 0.17, cuoio, 0, -0.915, 0.085); return g; };
    const tinte = [divisa.color, pant.color];
    const maglia = (g, nome) => { g.updateMatrixWorld(true); const geo = fondi(g); mimetica(geo, tinte); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); const m = new T.Mesh(geo, materiale()); m.name = 'fronte:soldato:' + nome; return m; };
    const mc = maglia(gc, 'corpo'), mb = maglia(gb, 'braccia'), gD = maglia(gamba(-1), 'gamba'), gS = maglia(gamba(1), 'gamba');
    const corpo = new T.Group(); corpo.add(mc); sopra.add(mb); corpo.add(sopra); root.add(corpo);
    const pD = new T.Group(), pS = new T.Group(); pD.position.set(-0.105, 0.95, 0); pS.position.set(0.105, 0.95, 0); pD.add(gD); pS.add(gS); root.add(pD); root.add(pS);
    Object.assign(parti, { corpo, sopra, gambaD: pD, gambaS: pS });
    let gun = null, passo = Math.random() * 6;
    const av = {
      root, parti, vero: true,
      arma(id) { if (gun) sopra.remove(gun); gun = B.FronteArmi.sagoma(id); gun.rotation.y = PI; gun.position.set(-0.105, -0.045, 0.2); gun.scale.setScalar(0.92); sopra.add(gun); av.bocca = gun.userData.bocca; },
      // s = il soldato delle regole (velocita', altezza: in piedi 1.8, accovacciato 1.3, a terra 0.6, e dove guarda)
      aggiorna(dt, s, t) {
        const v = Math.min(1, (s.vel || 0) / 4.5), giu = Math.max(0, Math.min(1, (1.8 - s.alt) / 0.5)), terra = s.alt < 0.9 ? 1 : 0;
        passo += dt * (3 + (s.vel || 0) * 1.7); const sw = Math.sin(passo) * 0.75 * v;
        corpo.position.y = -0.38 * giu * (1 - terra) + Math.abs(Math.cos(passo)) * 0.03 * v; corpo.rotation.x = 0.06 * v + 0.22 * giu * (1 - terra);
        pD.position.y = pS.position.y = 0.95 - 0.38 * giu * (1 - terra);
        pD.rotation.x = -sw - 0.95 * giu * (1 - terra); pS.rotation.x = sw + 0.55 * giu * (1 - terra);
        sopra.rotation.x = -(s.pitch || 0) * 0.9 - corpo.rotation.x; sopra.position.y = 1.42 + Math.sin(t * 1.7 + passo) * 0.004;
        if (terra) { root.rotation.x = PI / 2 * 0.9; root.position.y += 0.22; sopra.rotation.x = -0.5; }
      },
      libera() { [mc, mb, gD, gS].forEach(m => m.geometry.dispose()); }
    };
    av.arma(opz.arma || 'm4a1');
    return av;
  }
  /* le ombre a terra di tutti i soldati: tondi scuri sfumati, un colpo solo */
  function ombre(scena, quanti) {
    // un disco con il centro scuro e il bordo trasparente (la sfumatura sta nei colori dei punti: niente immagine)
    const geo = new T.CircleGeometry(0.5, 14); geo.rotateX(-PI / 2); const n = geo.attributes.position.count, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c[i * 4 + 3] = i === 0 ? 0.82 : 0;
    geo.setAttribute('color', new T.BufferAttribute(c, 4));
    const im = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ name: 'fronte:ombre', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), quanti);
    im.name = 'fronte:ombre'; im.frustumCulled = false; im.count = 0; im.renderOrder = 19; scena.add(im);
    const M = new T.Matrix4();
    return { mesh: im, metti(i, x, z, r, y) { if (i >= quanti) return; M.makeScale(r, 1, r); M.setPosition(x, (y || 0) + 0.035, z); im.setMatrixAt(i, M); }, fine(n) { im.count = Math.min(n, quanti); im.instanceMatrix.needsUpdate = true; } };
  }
  B.FronteSoldato = { crea, ombre, libera() { } };
})();
