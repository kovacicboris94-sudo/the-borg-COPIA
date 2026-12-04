/* =====================================================================
   THE BORG - LE MURA E IL COSMO
   Il borgo e' un'isola murata che galleggia nel cosmo.
   Mura: torri con il tetto di coppi agli angoli, torri merlate a meta' dei
   lati, merli, edera e la Porta del Borgo a sud (chiusa: fuori c'e' il vuoto).
   Sotto l'isola: rocce sospese con i cristalli che brillano.
   Intorno: la volta del cosmo (nebulose, Via Lattea e stelle calcolate pixel per pixel), stelle che
   brillano, pianeti che ruotano (uno con gli anelli, una luna), la cometa con
   la coda, asteroidi che girano attorno all'isola e stelle cadenti.
   Lo chiama piazza.js (B3.costruisciMuraCosmo); la minimappa disegna le mura
   con B3.Mura.mappa. Si cammina solo dentro le mura.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, CFG = B.CFG, PI = Math.PI;
  const PZ = CFG.plaza;
  // linee centrali delle mura (appena fuori dal selciato) e porta a sud
  const MURA = { s: PZ.z1 + 0.6, n: PZ.z0 - 0.6, e: PZ.x1 + 0.6, o: PZ.x0 - 0.6, sp: 1.4, h: 3.4 };
  const PORTA = { x: 0, mezza: 2.5, torri: 8.8 };   // apertura larga 5 m, torri della porta fino a 8,8 m dal centro
  const CX = (PZ.x0 + PZ.x1) / 2, CZ = (PZ.z0 + PZ.z1) / 2;   // centro dell'isola

  // numeri casuali con seme: tutti vedono lo stesso cielo
  let seme = 20261118;
  const rnd = (a, b) => { seme = (seme * 16807) % 2147483647; return a + (seme / 2147483647) * (b - a); };

  // oggetti del cosmo con un nome: il telescopio della torre dice cosa si sta guardando
  B.Cosmo = { oggetti: [] };
  const nomina = (obj, nome) => { obj.userData.nome = nome; B.Cosmo.oggetti.push({ obj, nome }); return obj; };

  /* ---------- la forma di un asteroide: un sasso irregolare a facce piatte, con bozzi e crateri ----------
     Lo spostamento dipende solo dalla direzione del vertice: i vertici doppi restano attaccati (niente crepe).
     Restituisce { geo, linea }: geo ha il colore per vertice (crateri scuri, bordi chiari; con lava = braci accese),
     linea ha le normali "a palla" per il contorno scuro. det = dettaglio dell'icosaedro (1 = 80 triangoli, 3 = 320, 5 = 720). */
  function geoAsteroide(seed, det, lava) {
    let s = (seed * 7919 + 17) % 2147483647; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 4; i++) r();
    const ge = new T.IcosahedronGeometry(1, det === undefined ? 3 : det), p = ge.attributes.position, n = p.count;
    const f = [0, 0, 0, 0, 0, 0].map(() => r() * 6.283), al = [0.82 + r() * 0.34, 0.68 + r() * 0.26, 0.8 + r() * 0.34];
    const crateri = [];
    for (let i = 0, nc = det === 0 ? 0 : 3 + Math.floor(r() * 3); i < nc; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u);
      crateri.push({ x: q * Math.cos(a), y: u, z: q * Math.sin(a), amp: 0.34 + r() * 0.3, prof: 0.15 + r() * 0.12 });
    }
    const col = new Float32Array(n * 3), nor = new Float32Array(n * 3), v = new T.Vector3();
    let faccia = 0;
    for (let j = 0; j < n; j++) {
      if (j % 3 === 0) faccia = (r() - 0.5) * 0.2;   // ogni faccia ha una sfumatura sua: il sasso resta leggibile anche in ombra
      v.fromBufferAttribute(p, j).normalize();
      let h = 1 + 0.2 * Math.sin(v.x * 2.1 + f[0]) * Math.cos(v.y * 1.7 + f[1]) + 0.14 * Math.sin(v.z * 2.6 + f[2] + v.x * 1.3)
        + 0.07 * Math.sin(v.x * 5.3 + f[3]) * Math.sin(v.y * 4.7 + f[4]) * Math.sin(v.z * 5.9 + f[5]);
      const grana = Math.sin(v.x * 9.1 + f[1]) * Math.sin(v.y * 8.3 + f[2]) * Math.sin(v.z * 7.7 + f[0]);
      let ombra = 0, bordo = 0;
      for (const c of crateri) {
        const q = Math.acos(Math.max(-1, Math.min(1, v.x * c.x + v.y * c.y + v.z * c.z))) / c.amp;
        if (q < 1) { h -= c.prof * (1 - q * q); ombra = Math.max(ombra, (1 - q * q) * 0.34 + 0.12); }
        else if (q < 1.4) { const k = 1 - (q - 1) / 0.4; h += c.prof * 0.4 * k; bordo = Math.max(bordo, k); }
      }
      nor.set([v.x, v.y, v.z], j * 3);
      p.setXYZ(j, v.x * h * al[0], v.y * h * al[1], v.z * h * al[2]);
      if (lava) {   // sasso infuocato: creste scure, solchi e crateri incandescenti
        const k = Math.max(0, Math.min(1, (0.93 - h) * 3 + grana * 0.7 + ombra * 2.2 + faccia));
        col.set(k < 0.5 ? [0.2 + k * 1.6, 0.1 + k * 0.6, 0.09 + k * 0.06] : [1, 0.4 + (k - 0.5) * 1.1, 0.12 + (k - 0.5) * 0.9], j * 3);
      } else {
        const chiazza = Math.sin(v.x * 1.9 + f[4]) * Math.sin(v.y * 2.3 + f[5]) + Math.sin(v.z * 3.1 + f[3]) * 0.5 > 0.25 ? 0.14 : 0;   // chiazze piu' scure, come i "mari" della luna
        const k = Math.max(0.28, Math.min(1, 0.8 + faccia + (h - 1) * 0.8 + grana * 0.1 - chiazza - ombra * 1.25 + bordo * 0.3));
        col.set([k, k * (0.96 + bordo * 0.04), k * (1.06 - bordo * 0.14 + ombra * 0.2)], j * 3);   // crateri freddi e scuri, bordi chiari e caldi
      }
    }
    ge.setAttribute('color', new T.BufferAttribute(col, 3));
    ge.computeVertexNormals(); ge.computeBoundingSphere();
    const linea = new T.BufferGeometry(); linea.setAttribute('position', p); linea.setAttribute('normal', new T.BufferAttribute(nor, 3)); linea.boundingSphere = ge.boundingSphere;
    return { geo: ge, linea };
  }
  B.Cosmo.geoAsteroide = geoAsteroide;

  B.costruisciMuraCosmo = function (o) {
    const { scene, ostacoli, anim, fadeVoci, edifici } = o;
    const ostBox = (cx, cz, w, d) => ostacoli.push({ t: 'b', x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });
    const gm = M('#ffffff').gradientMap;
    const pietra = '#a39a8c', pietraScura = '#7a726a', pietraChiara = '#b8ae9f', merlo = '#aaa092', coppi = '#b0583f';
    const matPietra = B.PM.matMuro(pietra);   // pietra squadrata a corsi, con il piede piu' scuro (piazza-modelli.js)

    /* =================================================================
       LE MURA
       ================================================================= */
    // un tratto di muro (diviso in pezzi da ~9 m: diventano trasparenti solo quelli davanti alla camera)
    function muro(x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 9)), a = Math.atan2(x1 - x0, z1 - z0);
      // verso l'esterno del borgo (per l'edera e le pietre sporgenti)
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, cxB = (PZ.x0 + PZ.x1) / 2, czB = (PZ.z0 + PZ.z1) / 2;
      const ox = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.sign(mx - cxB), oz = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? Math.sign(mz - czB) : 0;
      for (let i = 0; i < n; i++) {
        const ax = x0 + (x1 - x0) * i / n, az = z0 + (z1 - z0) * i / n, bx = x0 + (x1 - x0) * (i + 1) / n, bz = z0 + (z1 - z0) * (i + 1) / n;
        const l = L / n, cx = (ax + bx) / 2, cz = (az + bz) / 2;
        const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = a; scene.add(g);
        g.add(mesh(new T.BoxGeometry(MURA.sp + 0.3, 0.7, l), M(pietraScura), { y: 0.35, lb: 0.03 }));                 // zoccolo
        g.add(mesh(B.PM.scatolaUV(MURA.sp, MURA.h - 0.7, l, 3.2, 0.3), matPietra, { y: 0.7 + (MURA.h - 0.7) / 2, lb: 0.03 }));
        g.add(mesh(new T.BoxGeometry(MURA.sp + 0.25, 0.22, l + 0.02), M(pietraChiara), { y: MURA.h + 0.11, lb: 0.02 }));   // cornice
        // merli
        const nm = Math.max(2, Math.round(l / 1.35));
        for (let k = 0; k < nm; k++) g.add(mesh(new T.BoxGeometry(MURA.sp * 0.8, 0.62, 0.62), M(merlo), { y: MURA.h + 0.22 + 0.31, z: -l / 2 + (k + 0.5) * l / nm, lb: 0.02 }));
        // pietre sporgenti ed edera, sul lato esterno
        const lato = (ox || oz) ? ((Math.cos(a) * ox - Math.sin(a) * oz) >= 0 ? 1 : -1) : 1;
        for (let k = 0; k < 3; k++) g.add(mesh(new T.BoxGeometry(0.12, rnd(0.35, 0.6), rnd(0.6, 1.2)), M(rnd(0, 1) > 0.5 ? '#8f867a' : '#b0a698'), { x: lato * (MURA.sp / 2 + 0.04), y: rnd(1.0, MURA.h - 0.4), z: rnd(-l / 2 + 0.8, l / 2 - 0.8), cast: false }));
        if (rnd(0, 1) > 0.45) {
          const ez = rnd(-l / 2 + 1.2, l / 2 - 1.2), eh = rnd(1.4, MURA.h - 0.2);
          for (let k = 0; k < 6; k++) { const b = mesh(new T.IcosahedronGeometry(rnd(0.35, 0.6), 0), M(k % 2 ? '#4f8a3f' : '#5f9c48'), { x: lato * (MURA.sp / 2 + 0.1), y: rnd(0.4, eh), z: ez + rnd(-0.9, 0.9), cast: false, l: 0.015 }); b.scale.x = 0.45; g.add(b); }
        }
        fadeVoci.push({ g, x: cx, z: cz, w: Math.abs(bx - ax) + MURA.sp, d: Math.abs(bz - az) + MURA.sp, tipo: 'edificio' });
        ostBox(cx, cz, Math.abs(bx - ax) + MURA.sp, Math.abs(bz - az) + MURA.sp);
      }
    }
    // torre delle mura: pianta quadrata, merli, feritoie e tetto di coppi
    function torre(x, z, lato, alta, tetto) {
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      g.add(mesh(new T.BoxGeometry(lato + 0.5, 0.9, lato + 0.5), M(pietraScura), { y: 0.45, lb: 0.03 }));
      g.add(mesh(B.PM.scatolaUV(lato, alta - 0.9, lato, 3.2, 0.32), matPietra, { y: 0.9 + (alta - 0.9) / 2, lb: 0.03 }));
      g.add(mesh(new T.BoxGeometry(lato + 0.45, 0.3, lato + 0.45), M(pietraChiara), { y: alta + 0.15, lb: 0.02 }));
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(d => {
        // feritoie
        [alta * 0.45, alta * 0.75].forEach(y => { const f = new T.Mesh(new T.PlaneGeometry(0.22, 0.9), M('#2a1f2c')); f.position.set(d[0] * (lato / 2 + 0.02), y, d[1] * (lato / 2 + 0.02)); f.rotation.y = Math.atan2(d[0], d[1]); f.castShadow = false; g.add(f); });
        if (!tetto) for (let k = 0; k < 3; k++) { const t = -lato / 2 + (k + 0.5) * lato / 3, m = mesh(new T.BoxGeometry(0.7, 0.66, 0.7), M(merlo), { lb: 0.02 }); m.position.set(d[0] * (lato / 2) + (d[1] ? t : 0), alta + 0.3 + 0.33, d[1] * (lato / 2) + (d[0] ? t : 0)); g.add(m); }
      });
      if (tetto) {
        B.PM.tettoPadiglione(g, { a: lato * 0.58, h: lato * 0.75, y: alta + 0.3, colore: coppi, r: 0.13 });   // coppi veri a corsi (piazza-modelli.js)
        g.add(mesh(new T.SphereGeometry(0.14, 8, 6), M('#c8923a'), { y: alta + 0.3 + lato * 0.75 + 0.1, l: 0.015 }));
      }
      fadeVoci.push({ g, x, z, w: lato + 0.5, d: lato + 0.5, tipo: 'edificio' });
      ostBox(x, z, lato + 0.5, lato + 0.5);
      return g;
    }

    const { s, n, e, o: w } = MURA;
    // torri agli angoli e a meta' dei lati (a ovest, a meta', c'e' gia' la Torre dell'Orologio: la torre va piu' a sud)
    const TA = 4.4, tA = TA / 2 + 0.25;
    [[w, n], [e, n], [w, s], [e, s]].forEach(p => torre(p[0], p[1], TA, 5.8, true));
    torre(-27, n, 3.6, 4.8, false); torre(27, n, 3.6, 4.8, false);
    torre(-28, s, 3.6, 4.8, false); torre(28, s, 3.6, 4.8, false);
    torre(e, 30, 3.6, 4.8, false); torre(w, 52, 3.6, 4.8, false);
    // tratti di muro tra le torri
    muro(w + tA, n, -27 - 2, n); muro(-27 + 2, n, 27 - 2, n); muro(27 + 2, n, e - tA, n);
    muro(e, n + tA, e, 30 - 2); muro(e, 30 + 2, e, s - tA);
    muro(w, n + tA, w, 52 - 2); muro(w, 52 + 2, w, s - tA);
    muro(w + tA, s, -28 - 2, s); muro(-28 + 2, s, -PORTA.torri, s);
    muro(PORTA.torri, s, 28 - 2, s); muro(28 + 2, s, e - tA, s);

    /* ---------- la Porta del Borgo (a sud) ---------- */
    (function porta() {
      const g = new T.Group(); g.position.set(PORTA.x, 0, s); scene.add(g);
      const LA = 4.4, HA = 6.2, P = PORTA.mezza;
      // muro con l'arco
      const sh = new T.Shape(); sh.moveTo(-LA, 0); sh.lineTo(LA, 0); sh.lineTo(LA, HA); sh.lineTo(-LA, HA); sh.lineTo(-LA, 0);
      const foro = new T.Path(); foro.moveTo(-P, 0); foro.lineTo(-P, 3.0); foro.absarc(0, 3.0, P, PI, 0, true); foro.lineTo(P, 0); foro.lineTo(-P, 0); sh.holes.push(foro);
      const ge = new T.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false, curveSegments: 14 }); ge.translate(0, 0, -1.1);
      { // stessa pietra a corsi delle mura: le uv dell'estrusione sono gia' in metri; il piede e' piu' scuro
        const uv = ge.attributes.uv, pp = ge.attributes.position, col = new Float32Array(pp.count * 3);
        for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) / 3.2, uv.getY(i) / 3.2); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = pp.getY(i) < 0.01 ? 0.7 : 1; }
        ge.setAttribute('color', new T.BufferAttribute(col, 3));
      }
      g.add(mesh(ge, matPietra, { l: 0.03 }));
      // conci dell'arco e chiave di volta, sul lato esterno
      for (let k = 0; k <= 8; k++) {
        const an = PI - k / 8 * PI, cx = Math.cos(an) * (P + 0.3), cy = 3.0 + Math.sin(an) * (P + 0.3);
        const c = mesh(new T.BoxGeometry(0.62, k === 4 ? 0.95 : 0.7, 0.2), M(k === 4 ? '#e2d4c6' : pietraChiara), { x: cx, y: cy, z: 1.15, lb: 0.012 }); c.rotation.z = an - PI / 2; g.add(c);
      }
      g.add(mesh(new T.BoxGeometry(LA * 2 + 0.3, 0.26, 2.5), M(pietraChiara), { y: HA + 0.13, lb: 0.02 }));
      for (let k = 0; k < 6; k++) g.add(mesh(new T.BoxGeometry(0.7, 0.66, 1.4), M(merlo), { x: -LA + (k + 0.5) * LA * 2 / 6, y: HA + 0.26 + 0.33, lb: 0.02 }));
      // stemma del borgo sopra l'arco: scudo con la stella della cometa
      const [cv, x] = B.tela(256, 300);
      x.fillStyle = '#2f2342'; x.beginPath(); x.moveTo(20, 20); x.lineTo(236, 20); x.lineTo(236, 170); x.quadraticCurveTo(236, 260, 128, 290); x.quadraticCurveTo(20, 260, 20, 170); x.closePath(); x.fill();
      x.lineWidth = 14; x.strokeStyle = '#f2c76e'; x.stroke();
      x.fillStyle = '#f2c76e'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 30 : 74, an = -PI / 2 + i * PI / 5; x.lineTo(128 + Math.cos(an) * r, 150 + Math.sin(an) * r); } x.closePath(); x.fill();
      const st = new T.Mesh(new T.PlaneGeometry(1.3, 1.52), new T.MeshToonMaterial({ map: B.tex(cv), gradientMap: gm, transparent: true, alphaTest: 0.5 }));
      st.position.set(0, 4.9, 1.13); st.castShadow = false; g.add(st);
      // battenti di legno chiusi: fuori dalle mura c'e' il cosmo
      [-1, 1].forEach(lato => {
        const pv = new T.Group(); pv.position.set(lato * P, 0, 0.2); pv.rotation.y = 0; g.add(pv);
        const b = mesh(new T.BoxGeometry(P - 0.05, 3.9, 0.2), M('#6b4126'), { x: -lato * (P - 0.05) / 2 * -1, y: 1.95, lb: 0.015 });
        b.position.x = lato * (P - 0.05) / 2 * -1; pv.add(b);
        [0.7, 2.0, 3.3].forEach(y => pv.add(mesh(new T.BoxGeometry(P - 0.1, 0.12, 0.25), M('#2c2431'), { x: b.position.x, y, cast: false })));
      });
      // lunetta di legno sopra i battenti: l'arco e' chiuso del tutto
      const lu = mesh(new T.CircleGeometry(P, 16, 0, PI), M('#5a361f'), { y: 3.0, z: 0.25, cast: false }); g.add(lu);
      // torri ai lati della porta, con le lanterne
      [-1, 1].forEach(lato => {
        const t = torre(lato * (LA + 2.2), s, 4.4, 7.4, true);
        B.PM.lanterna(t, -lato * 1.2, 3.0, 2.2);
        // stendardo
        const [c2, x2] = B.tela(64, 192); x2.fillStyle = '#2f2342'; x2.fillRect(0, 0, 64, 192); x2.fillStyle = '#f2c76e'; x2.fillRect(0, 0, 64, 14); x2.beginPath(); x2.moveTo(0, 150); x2.lineTo(32, 192); x2.lineTo(64, 150); x2.lineTo(64, 192); x2.lineTo(0, 192); x2.fill();
        x2.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 17, an = -PI / 2 + i * PI / 5; x2.lineTo(32 + Math.cos(an) * r, 80 + Math.sin(an) * r); } x2.closePath(); x2.fill();
        const sb = new T.Mesh(new T.PlaneGeometry(0.9, 2.7), new T.MeshToonMaterial({ map: B.tex(c2), gradientMap: gm, transparent: true, alphaTest: 0.5, side: T.DoubleSide }));
        sb.position.set(lato * 0.6, 4.6, 2.23); sb.castShadow = false; t.add(sb);
      });
      ostBox(-(P + LA) / 2 - 0.0, s, LA - P, 2.2); ostBox((P + LA) / 2, s, LA - P, 2.2);
      fadeVoci.push({ g, x: PORTA.x, z: s, w: LA * 2, d: 2.2, tipo: 'edificio' });
      edifici.push({ g: new T.Group(), x: PORTA.x, z: s - 3, w: 0, d: 0, nome: 'Porta del Borgo', soloNome: true });
    })();


    /* =================================================================
       SOTTO L'ISOLA: rocce sospese e cristalli
       ================================================================= */
    // la lastra dell'isola, larga abbastanza da reggere le mura
    scene.add(mesh(new T.BoxGeometry(PZ.w + 4.8, 2.2, PZ.d + 4.8), M('#8a7a82'), { x: CX, y: -1.12, z: CZ, lb: 0.05, cast: false }));
    const roccia = ['#6f6270', '#5f5463', '#7a6c78'];
    // uno spuntone di roccia che pende sotto l'isola: facce piatte e irregolari, strati di colore (terra chiara in alto, roccia viola in fondo)
    const matSpuntoni = M('#ffffff', { vertexColors: true }), matBordoS = B.PM.matLinea(0.05);
    function spuntone(x, yCima, z, rr, h, lati, f) {
      const ge = new T.ConeGeometry(rr, h, lati, 4, true); ge.rotateX(PI);   // punta in giu'
      const p = ge.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), a = Math.atan2(Z, X), u = 0.5 - Y / h;   // u: 0 in alto, 1 in punta
        const k = 1 + Math.sin(a * 3 + f + u * 4) * 0.16 + Math.sin(a * 5 - f * 2 + u * 9) * 0.08 + (u > 0.05 && u < 0.95 ? Math.sin(u * 14 + f) * 0.07 : 0);
        p.setXYZ(i, X * k + Math.sin(f + u * 2.5) * rr * 0.22 * u, Y, Z * k + Math.cos(f * 1.7 + u * 2) * rr * 0.22 * u);
      }
      ge.computeVertexNormals();
      const piatta = ge.toNonIndexed(), q = piatta.attributes.position, col = new Float32Array(q.count * 3);
      for (let i = 0; i < q.count; i += 3) {
        const u = 0.5 - (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3 / h, strato = Math.floor(u * 6 + Math.sin(f) * 0.5) % 2 ? 0.07 : 0, ombra = 0.92 + Math.sin(i * 12.9898 + f) * 0.08;
        const c = [(0.6 - u * 0.24 - strato) * ombra, (0.5 - u * 0.2 - strato) * ombra, (0.49 - u * 0.1 - strato * 0.6) * ombra];
        for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
      }
      piatta.setAttribute('color', new T.BufferAttribute(col, 3)); piatta.computeVertexNormals();
      const m = new T.Mesh(piatta, matSpuntoni); m.position.set(x, yCima - h / 2, z); m.castShadow = false; m.receiveShadow = true; m.add(new T.Mesh(ge, matBordoS)); m.children[0].castShadow = false;
      return m;
    }
    // la radice: un grande cono di roccia rovesciato sotto il centro
    { const r = spuntone(CX, -2.2, CZ, 40, 34, 11, 1.3); r.scale.set(1.35, 1, 1.05); scene.add(r); }
    for (let i = 0; i < 34; i++) {
      const x = rnd(PZ.x0 + 3, PZ.x1 - 3), z = rnd(PZ.z0 + 3, PZ.z1 - 3), rr = rnd(3, 8), h = rnd(6, 18);
      const c = spuntone(x, -2.2 + rnd(0, 1.5), z, rr, h, 8, i * 1.37); c.rotation.y = rnd(0, PI); scene.add(c);
    }
    /* cristalli che brillano sotto l'isola (non si accendono e spengono con la sera: sono magici).
       Ogni cristallo e' un prisma a sei facce con la punta; le facce hanno luminosita' diverse, come una gemma.
       Tutti i ciuffi sono UNA mesh, e tutti gli aloni sono UNA nuvola di punti che pulsa: due disegni in tutto. */
    const CRI = ['#7fe3ff', '#c39bff', '#ff9bd8'].map(c => new T.Color(c));
    const gemma = (() => {   // la forma di base: alta 2, larga 1, punta in alto
      const corpo = new T.CylinderGeometry(0.42, 0.5, 1.2, 6, 1, true).toNonIndexed(), punta = new T.ConeGeometry(0.42, 0.7, 6, 1, true).toNonIndexed(), fondo = new T.ConeGeometry(0.5, 0.3, 6, 1, true).toNonIndexed();
      punta.translate(0, 0.95, 0); fondo.rotateX(PI); fondo.translate(0, -0.75, 0);
      const ar = []; [corpo, punta, fondo].forEach(q => { q.computeVertexNormals(); const a = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < a.count; i++) ar.push([new T.Vector3().fromBufferAttribute(a, i), new T.Vector3().fromBufferAttribute(n, i)]); q.dispose(); });
      return ar;
    })();
    const LUCE_GEMMA = new T.Vector3(0.5, 0.6, 0.62).normalize();
    // aggiunge un ciuffo (un cristallo grande e due piccoli storti) agli elenchi pos/col; m4 = dove e come e' girato
    function ciuffoCristalli(pos, col, m4, tinta) {
      const v = new T.Vector3(), n = new T.Vector3(), m = new T.Matrix4(), nm = new T.Matrix3(), q = new T.Quaternion(), e = new T.Euler();
      [[0, 0, 0, 1, 0, 0], [0.42, -0.35, 0.1, 0.52, 0.5, 0.3], [-0.36, -0.42, -0.16, 0.42, -0.55, -0.4]].forEach(c => {
        m.compose(v.set(c[0], c[1], c[2]), q.setFromEuler(e.set(c[5], 0, -c[4])), n.set(c[3], c[3], c[3])).premultiply(m4); nm.getNormalMatrix(m);
        gemma.forEach(g => {
          v.copy(g[0]).applyMatrix4(m); n.copy(g[1]).applyMatrix3(nm).normalize(); pos.push(v.x, v.y, v.z);
          const k = 0.5 + 0.5 * Math.abs(n.dot(LUCE_GEMMA)) + (g[0].y > 0.9 ? 0.25 : 0), b = Math.max(0, k - 0.95) * 1.2;   // facce chiare e scure, punta quasi bianca
          col.push(Math.min(1, tinta.r * k + b), Math.min(1, tinta.g * k + b), Math.min(1, tinta.b * k + b));
        });
      });
    }
    const matCristalli = new T.MeshBasicMaterial({ vertexColors: true });
    const geoDaElenchi = (pos, col) => { const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(col, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere(); return ge; };
    const aloniCri = [];   // [x, y, z, r, g, b, grandezza, fase]
    {
      const pos = [], col = [], m4 = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3();
      for (let i = 0; i < 26; i++) {
        const s = rnd(0.8, 2.2), t = CRI[i % 3];
        p.set(rnd(PZ.x0 + 6, PZ.x1 - 6), rnd(-24, -5), rnd(PZ.z0 + 6, PZ.z1 - 6)); q.setFromEuler(e.set(rnd(-0.4, 0.4) + PI, rnd(0, PI), rnd(-0.4, 0.4))); sc.set(s * 1.1, s * 1.1, s * 1.1);
        ciuffoCristalli(pos, col, m4.compose(p, q, sc), t); aloniCri.push([p.x, p.y, p.z, t.r, t.g, t.b, s * 5.5, i * 1.7]);
      }
      const c = new T.Mesh(geoDaElenchi(pos, col), matCristalli); c.castShadow = c.receiveShadow = false; c.userData.vivo = true; scene.add(c);
    }
    /* rocce sospese: quattro isolette che galleggiano accanto al borgo, con l'erba in cima e un ciuffo di cristalli sotto */
    {
      const geoIsoletta = f => {
        const ge = new T.IcosahedronGeometry(1, 2), p = ge.attributes.position, v = new T.Vector3(), col = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).normalize(); nor.set([v.x, v.y, v.z], i * 3);
          const k = 1 + Math.sin(v.x * 3.1 + f) * Math.cos(v.z * 2.7 + f * 2) * 0.16 + Math.sin(v.y * 5 + v.x * 4 + f) * 0.06;
          // sopra piatta (il prato), sotto allungata a punta
          const y = v.y > 0.22 ? 0.22 + (v.y - 0.22) * 0.12 : v.y * (1.5 + Math.sin(f + v.x * 2) * 0.2);
          p.setXYZ(i, v.x * k * (v.y < 0 ? 1 + v.y * 0.45 : 1), y, v.z * k * (v.y < 0 ? 1 + v.y * 0.45 : 1));
        }
        for (let i = 0; i < p.count; i += 3) {
          const yc = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, om = 0.9 + Math.sin(i * 7.31 + f) * 0.1;
          const c = yc > 0.24 ? [0.4 * om, 0.62 * om, 0.3 * om] : yc > 0.12 ? [0.42 * om, 0.33 * om, 0.26 * om] : [(0.55 + yc * 0.12) * om, (0.47 + yc * 0.1) * om, (0.5 + yc * 0.04) * om];
          for (let k = 0; k < 3; k++) col.set(c, (i + k) * 3);
        }
        ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere();
        const linea = new T.BufferGeometry(); linea.setAttribute('position', p); linea.setAttribute('normal', new T.BufferAttribute(nor, 3)); linea.boundingSphere = ge.boundingSphere;
        return { geo: ge, linea };
      };
      const cp = [], cc = []; ciuffoCristalli(cp, cc, new T.Matrix4().makeRotationX(PI), new T.Color('#ffffff'));
      const geoCiuffoBianco = geoDaElenchi(cp, cc), matBordoI = B.PM.matLinea(0.03), isolette = [];
      [[-70, -5, 14, 3.4, 0], [72, -8, 58, 2.6, 1], [-34, -9, 86, 2.2, 2], [44, -6, -27, 3.0, 0]].forEach((d, i) => {
        const fo = geoIsoletta(i * 2.3 + 0.7), m = new T.Mesh(fo.geo, matSpuntoni); m.position.set(CX + d[0], d[1], CZ - 30 + d[2]); m.scale.set(d[3], d[3] * 0.9, d[3]);
        m.add(new T.Mesh(fo.linea, matBordoI));
        const c = new T.Mesh(geoCiuffoBianco, new T.MeshBasicMaterial({ vertexColors: true, color: CRI[d[4]] })); c.position.y = -1.75; c.scale.setScalar(0.55); m.add(c);
        m.traverse(q => { q.castShadow = q.receiveShadow = false; }); m.userData.vivo = true; nomina(m, 'Una roccia sospesa'); scene.add(m);
        isolette.push({ m, y: d[1], f: i * 1.9 });
        aloniCri.push([m.position.x, d[1] - 2 * d[3], m.position.z, CRI[d[4]].r, CRI[d[4]].g, CRI[d[4]].b, d[3] * 2.4, 40 + i * 2.1, isolette.length - 1]);
      });
      // gli aloni di tutti i cristalli: una nuvola di punti grandi e morbidi, ognuno col suo respiro
      const n = aloniCri.length, pp = new Float32Array(n * 3), pc = new Float32Array(n * 3), pd = new Float32Array(n * 2);
      aloniCri.forEach((a, i) => { pp.set([a[0], a[1], a[2]], i * 3); pc.set([a[3], a[4], a[5]], i * 3); pd.set([a[6], a[7]], i * 2); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pp, 3)); ge.setAttribute('color', new T.BufferAttribute(pc, 3)); ge.setAttribute('dati', new T.BufferAttribute(pd, 2));
      const mt = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, alto: { value: 800 } },
        // la grandezza e' in metri: si calcola quanto e' grande sullo schermo (vale sia per la camera del gioco sia per il telescopio)
        vertexShader: 'attribute vec2 dati; attribute vec3 color; uniform float t; uniform float alto; varying vec3 vC; varying float vL;\n' +
          'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec4 a = projectionMatrix * mv; vec4 b = projectionMatrix * (mv + vec4(0.0, dati.x, 0.0, 0.0));\n' +
          ' vL = 0.7 + 0.3 * sin(t * 1.3 + dati.y); vC = color; gl_PointSize = abs(b.y / b.w - a.y / a.w) * alto * 0.5 * (0.9 + 0.1 * vL); gl_Position = a; }',
        fragmentShader: 'varying vec3 vC; varying float vL;\n' +
          'void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(vC * k * k * 0.55 * vL, 1.0); }',
        transparent: true, blending: T.AdditiveBlending, depthWrite: false
      });
      const punti = new T.Points(ge, mt), dim = new T.Vector2(); punti.frustumCulled = false; punti.userData.vivo = true; scene.add(punti);
      punti.onBeforeRender = r => { r.getDrawingBufferSize(dim); mt.uniforms.alto.value = dim.y; };
      anim.push(t => {
        mt.uniforms.t.value = t;
        isolette.forEach(q => { q.m.position.y = q.y + Math.sin(t * 0.45 + q.f) * 0.7; q.m.rotation.y = t * 0.03 + q.f; });
        // gli aloni delle isolette le seguono
        aloniCri.forEach((a, i) => { if (a[8] !== undefined) { const q = isolette[a[8]]; pp[i * 3 + 1] = q.m.position.y - 2 * q.m.scale.x; } }); ge.attributes.position.needsUpdate = true;
      });
    }
    seme = 335506901;   // (il seme che c'era qui prima delle rocce nuove: il resto del cosmo resta dov'era)

    /* =================================================================
       IL COSMO
       ================================================================= */
    /* ---------- la volta: lo spazio profondo calcolato pixel per pixel (niente disegno da ingrandire: resta nitido a ogni zoom) ----------
       Una sola sfera, un solo materiale. Per ogni pixel si parte dalla direzione in cui si guarda (dal centro della sfera):
       - nebulose e Via Lattea: rumore morbido a piu' ottave, con le strisce di polvere scura;
       - stelle: il cielo e' diviso in caselle (a fasce di latitudine, tutte grandi uguali) e ogni casella ha la sua stella,
         tonda e larga pochi pixel dello schermo comunque si guardi (camera del gioco, telescopio, zoom);
         sette strati di caselle sempre piu' fitte: zoomando col telescopio compaiono stelle nuove invece di quadretti;
       - una grana finissima toglie le bande di colore nelle sfumature scure;
       - si disegna in fondo a tutto e per ultima: costa solo nei pixel dove il cielo si vede.
       B.Cosmo.volta = la sfera (per le prove e per chi vuole regolarla). */
    (function volta() {
      // numeri casuali suoi: cambiare il disegno del cielo non sposta il resto del cosmo
      let sv = 60221; const rv = (a, b) => { sv = (sv * 16807) % 2147483647; return a + (sv / 2147483647) * (b - a); };
      // il rumore: 256x256 numeri a caso. Nel verde c'e' il rosso spostato di (37,17), nell'alfa il blu spostato:
      // cosi' una sola lettura da' due "fette" vicine e il rumore in 3D costa pochissimo
      const N = 256, ca = new Uint8Array(N * N), cb = new Uint8Array(N * N), dati = new Uint8Array(N * N * 4);
      for (let i = 0; i < N * N; i++) { ca[i] = Math.floor(rv(0, 256)); cb[i] = Math.floor(rv(0, 256)); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, j = ((y + 17) & 255) * N + ((x + 37) & 255);
        dati[i * 4] = ca[i]; dati[i * 4 + 1] = ca[j]; dati[i * 4 + 2] = cb[i]; dati[i * 4 + 3] = cb[j];
      }
      const rum = new T.DataTexture(dati, N, N, T.RGBAFormat); rum.wrapS = rum.wrapT = T.RepeatWrapping; rum.magFilter = rum.minFilter = T.LinearFilter; rum.generateMipmaps = false; rum.needsUpdate = true;
      // rumore morbido in 3D, due valori per volta (una sola lettura)
      const GLSL_RUMORE = 'vec2 rumore(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
        '  vec4 c = texture2D(rum, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0); return mix(c.rb, c.ga, f.z); }';
      // prima di ogni disegno: quanti pixel veri ha il telefono per punto e, per i telefoni vecchissimi senza le "derivate",
      // quanto e' grande un pixel (cosi' le stelle si calcolano in modo piu' semplice). quanto(cam) = grandezza dello schermo intero
      const regola = (mat, quanto) => {
        const dim = new T.Vector2(); let visto = false;
        return (r, sc, cam) => {
          if (!visto) { visto = true; if (!(r.capabilities.isWebGL2 || r.extensions.has('OES_standard_derivatives'))) { delete mat.defines.DERIVATE; mat.extensions.derivatives = false; mat.needsUpdate = true; } }
          r.getDrawingBufferSize(dim); mat.uniforms.pr.value = r.getPixelRatio(); mat.uniforms.px.value = quanto(cam) / Math.max(1, dim.y);
        };
      };
      B.Cosmo.rumore = { tex: rum, glsl: GLSL_RUMORE, regola };   // lo usa anche la galassia
      // la Via Lattea: una fascia inclinata che attraversa tutto il cielo; "cuore" e' la direzione del suo centro luminoso
      const viaN = new T.Vector3(0.44, 0.66, -0.61).normalize(), viaC = new T.Vector3(-0.72, 0.05, -0.69); viaC.addScaledVector(viaN, -viaC.dot(viaN)).normalize();
      const v3 = v => 'vec3(' + v.x.toFixed(5) + ', ' + v.y.toFixed(5) + ', ' + v.z.toFixed(5) + ')';
      const RAGGIO = 165;
      const mat = new T.ShaderMaterial({
        uniforms: { rum: { value: rum }, t: { value: 0 }, pr: { value: 1 }, px: { value: 0.0006 } },
        defines: { DERIVATE: '' }, extensions: { derivatives: true },
        // la volta sta sempre in fondo a tutto (profondita' massima) e si disegna per ultima fra le cose piene:
        // cosi' il telefono calcola il cielo solo nei pixel dove si vede davvero, non sotto la piazza e le case
        vertexShader: 'varying vec3 vP;\nvoid main(){ vP = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
        fragmentShader: [
          'uniform sampler2D rum; uniform float t; uniform float pr; uniform float px;',
          'varying vec3 vP;',
          'const float PI = 3.14159265;',
          'const mat3 GIRA = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);',
          'const vec3 VIA_N = ' + v3(viaN) + '; const vec3 VIA_C = ' + v3(viaC) + ';',
          GLSL_RUMORE,
          'vec2 nubi5(vec3 p){ vec2 s = vec2(0.0); float a = 0.5; for (int k = 0; k < 5; k++) { s += a * rumore(p); p = GIRA * p * 2.02 + vec3(11.7, 5.3, 8.1); a *= 0.5; } return s; }',
          'vec2 nubi4(vec3 p){ vec2 s = vec2(0.0); float a = 0.5; for (int k = 0; k < 4; k++) { s += a * rumore(p); p = GIRA * p * 2.03 + vec3(3.1, 14.2, 6.7); a *= 0.5; } return s; }',
          'void main(){',
          '  vec3 d = normalize(vP);',
          // ----- nebulose
          '  vec3 q = d * 1.7 + vec3(4.1, 2.7, 6.3);',
          '  vec2 w1 = rumore(q), w2 = rumore(GIRA * q * 2.1 + vec3(7.7, 1.3, 3.9));',
          '  vec3 qq = d * 2.6 + 1.1 * (vec3(w1, w2.x) - 0.5) + vec3(1.7, 9.2, 5.5);',
          '  vec2 f = nubi5(qq);',
          '  vec2 g = nubi4(GIRA * qq * 3.1 + vec3(f.yx - 0.5, 0.0) * 0.9);',
          '  vec3 col = mix(vec3(0.016, 0.013, 0.046), vec3(0.036, 0.026, 0.092), smoothstep(0.25, 0.75, w1.y * 0.6 + f.y * 0.5));',
          '  float zona = smoothstep(0.32, 0.62, w2.y * 0.55 + w1.x * 0.45);',
          '  float neb = smoothstep(0.40, 0.80, f.x); neb *= (0.45 + 1.1 * g.y) * zona;',
          '  float tinta = w1.y * 0.65 + f.y * 0.6;',
          '  vec3 cn = mix(vec3(0.46, 0.13, 0.56), vec3(0.11, 0.25, 0.66), smoothstep(0.34, 0.56, tinta)); cn = mix(cn, vec3(0.05, 0.40, 0.44), smoothstep(0.60, 0.82, tinta));',
          '  col += cn * neb * 0.82 + vec3(0.62, 0.20, 0.34) * neb * smoothstep(0.62, 0.92, f.x) * 0.5;',
          // ----- Via Lattea: fascia chiara, cuore caldo, strisce di polvere scura
          '  float la = dot(d, VIA_N) + 0.11 * (f.y - 0.5) + 0.05 * (g.y - 0.5);',
          '  float cuore = smoothstep(-0.35, 1.0, dot(d, VIA_C));',
          '  float lw = 0.12 + 0.13 * cuore * cuore;',
          '  float fascia = exp(-la * la / (lw * lw));',
          '  float polv = smoothstep(0.40, 0.74, g.x * 0.75 + f.x * 0.25) * exp(-la * la / (lw * lw * 0.34));',
          '  float lum = fascia * (0.20 + 0.50 * cuore) * (0.55 + 0.9 * f.x);',
          '  col *= 1.0 - 0.55 * polv;',
          '  col += mix(vec3(0.46, 0.53, 0.86), vec3(1.0, 0.82, 0.60), cuore * fascia) * lum * (1.0 - 0.88 * polv) + vec3(0.11, 0.035, 0.02) * polv * lum;',
          // ----- stelle
          '  float lat = asin(clamp(d.y, -1.0, 1.0)), lon = atan(d.z, d.x), cl = max(length(d.xz), 0.0001);',
          '  #ifdef DERIVATE',
          // quanto cielo c'e' in un pixel, in orizzontale e in verticale: le stelle restano tonde sullo schermo anche se la volta e' vista di sbieco
          '  vec3 est = vec3(-d.z, 0.0, d.x) / cl, nord = vec3(-d.y * d.x, cl * cl, -d.y * d.z) / cl, gx = dFdx(vP), gy = dFdy(vP); float il = 1.0 / length(vP);',
          '  float ja = dot(gx, est) * il, jb = dot(gy, est) * il, jc = dot(gx, nord) * il, jd = dot(gy, nord) * il;',
          '  #else',
          '  float ja = px, jb = 0.0, jc = 0.0, jd = px;',
          '  #endif',
          '  float det = ja * jd - jb * jc, idet = (det < 0.0 ? -1.0 : 1.0) / max(abs(det), 1e-13);',
          '  float pf = max(sqrt(0.5 * (ja * ja + jb * jb + jc * jc + jd * jd)), 1e-7);',
          '  float fitte = 0.7 + 1.7 * fascia * (1.0 - 0.75 * polv);',
          '  vec3 st = vec3(0.0); float R = 14.0, clat = cos(lat), x01 = lon / (2.0 * PI) + 0.5, y01 = lat / PI + 0.5;',
          '  for (int k = 0; k < 7; k++) {',
          '    float c = PI / R, cpx = c / (pf * pr);',                                   // lato di una casella, in pixel "veri" del telefono
          '    float y = y01 * R, r = min(floor(y), R - 1.0), fy = y - r;',
          '    float n = max(1.0, floor(2.0 * R * cos((r + 0.5) * c - 0.5 * PI)));',
          '    float x = x01 * n, co = min(floor(x), n - 1.0), fx = x - co;',
          '    vec4 h = texture2D(rum, (vec2(co, r) + float(k) * vec2(53.0, 91.0) + 0.5) / 256.0);',
          '    vec2 j = 0.25 + 0.5 * h.rg, o = vec2(fx - j.x, fy - j.y);',
          '    vec2 e = vec2(o.x * (2.0 * PI / n) * clat, o.y * c);',               // distanza dalla stella, in cielo
          '    vec2 p = vec2(jd * e.x - jb * e.y, ja * e.y - jc * e.x) * idet;',   // ... e in pixel dello schermo
          '    float u = h.a, m = u * u * u, rr = length(p) / pr;',
          '    float grande = m * m * smoothstep(40.0, 130.0, cpx);',
          '    float s = 0.55 + 0.6 * m + 1.1 * grande;',
          '    float luce = exp(-rr * rr / (2.0 * s * s)) + (0.10 * m + 0.25 * grande) * exp(-rr / (2.4 * s));',
          '    vec2 ap = abs(p) / (pr * s); luce += 0.55 * grande * smoothstep(0.80, 0.97, u) * exp(-min(ap.x, ap.y) * 2.4 - max(ap.x, ap.y) * 0.17);',   // la croce di luce delle piu' grosse
          '    float lim = 0.17 * cpx, vivo = smoothstep(13.0, 26.0, cpx) * (1.0 - smoothstep(0.55 * lim, lim, rr)) * step(max(abs(o.x), abs(o.y)), 0.25) * step(0.42, h.b);',
          '    float cu = fract(h.g * 9.7 + h.b * 5.3);',
          '    vec3 tc = mix(mix(vec3(1.0, 0.68, 0.46), vec3(1.0, 0.95, 0.84), smoothstep(0.0, 0.35, cu)), vec3(0.68, 0.80, 1.0), smoothstep(0.55, 1.0, cu));',
          '    float brilla = 1.0 + 0.22 * sin(t * (1.2 + 2.8 * h.g) + 40.0 * h.r);',
          '    st += tc * (luce * (0.16 + 1.5 * m * m) * vivo * brilla * (1.25 - 0.07 * float(k)));',
          '    R *= 2.5;',
          '  }',
          '  col += st * fitte;',
          // ----- grana finissima (meno di un gradino di colore, diversa a ogni pixel): niente bande nelle sfumature scure
          '  vec4 gr = texture2D(rum, gl_FragCoord.xy / 256.0); col += (gr.r + gr.b - 1.0) / 255.0;',
          '  gl_FragColor = vec4(col, 1.0);',
          '}'
        ].join('\n'),
        side: T.BackSide, depthWrite: false, fog: false
      });
      const sfera = new T.Mesh(new T.SphereGeometry(RAGGIO, 32, 16), mat);
      sfera.position.set(CX, -10, CZ); sfera.renderOrder = 10; sfera.frustumCulled = false; sfera.userData.vivo = true; sfera.castShadow = sfera.receiveShadow = false;
      sfera.onBeforeRender = regola(mat, cam => cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom / RAGGIO : 2 * Math.tan(cam.fov * PI / 360) / cam.zoom);
      scene.add(sfera); B.Cosmo.volta = sfera;
      anim.push(t => { mat.uniforms.t.value = t % 3600; });
    })();
    seme = 978559054;   // (il seme che c'era qui prima del cielo nuovo: tutto il resto del cosmo resta dov'era)

    /* ---------- stelle vicine che brillano: ognuna col suo colore, la sua grandezza e il suo ritmo (una sola chiamata di disegno) ---------- */
    {
      const n = 560, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dati = new Float32Array(n * 2);
      const TINTE = [[1, 1, 1], [0.82, 0.9, 1], [0.7, 0.82, 1], [1, 0.95, 0.8], [1, 0.86, 0.62], [1, 0.76, 0.66]];
      for (let i = 0; i < n; i++) {
        let x, y, z; do { const an = rnd(0, PI * 2), r = rnd(75, 150); x = CX + Math.cos(an) * r; z = CZ + Math.sin(an) * r; y = rnd(-110, 130); } while (Math.abs(x - CX) < 62 && Math.abs(z - CZ) < 50 && y > -40);
        pos.set([x, y, z], i * 3); col.set(TINTE[Math.floor(rnd(0, TINTE.length))], i * 3);
        const q = rnd(0, 1); dati.set([q > 0.97 ? rnd(15, 20) : q > 0.84 ? rnd(8, 12) : rnd(3.2, 6), rnd(0, 100)], i * 2);   // grandezza in pixel, fase del luccichio
      }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(pos, 3)); ge.setAttribute('color', new T.BufferAttribute(col, 3)); ge.setAttribute('dati', new T.BufferAttribute(dati, 2));
      const mt = new T.ShaderMaterial({
        uniforms: { t: { value: 0 }, pr: { value: Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1) } },
        vertexShader: 'attribute vec2 dati; attribute vec3 color; uniform float t; uniform float pr; varying vec3 vC; varying float vL; varying float vG;\n' +
          'void main(){ float f = dati.y; float l = 0.62 + 0.38 * sin(t * (0.9 + fract(f * 0.37) * 2.6) + f * 6.2832); vC = color; vL = l; vG = smoothstep(7.0, 11.0, dati.x);\n' +
          ' gl_PointSize = dati.x * pr * (0.8 + 0.2 * l); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vC; varying float vL; varying float vG;\n' +
          'void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float k = 1.0 - r;\n' +
          ' float nucleo = k * k * k * mix(1.9, 3.2, vG); float raggi = vG * k * max(0.0, 1.0 - 16.0 * min(abs(d.x), abs(d.y)));\n' +
          ' gl_FragColor = vec4(vC * (nucleo + raggi * 0.9) * vL, 1.0); }',
        transparent: true, blending: T.AdditiveBlending, depthWrite: false
      });
      const p = new T.Points(ge, mt); p.userData.vivo = true; scene.add(p);
      anim.push(t => { mt.uniforms.t.value = t; });
    }
    seme = 182301878;   // (come sopra)

    /* ---------- pianeti: lontani e piccoli, sfere lisce calcolate pixel per pixel, anelli veri ----------
       Ogni pianeta e' una sfera con un materiale calcolato (niente disegni da ingrandire: resta nitido anche col telescopio):
       - la luce arriva dal sole del borgo (cambia con giorno, tramonto e notte): lato in luce, lato in ombra e in mezzo
         un passaggio morbido; il bordo del disco e' piu' scuro, come nelle sfere vere;
       - gassosi: fasce di nubi che scorrono a velocita' diverse, vortici, una tempesta ovale; rocciosi: mari scuri e crateri
         con l'orlo in luce e l'ombra dentro;
       - l'atmosfera e' un velo di luce sul bordo, piu' un guscio appena piu' grande che sfuma nel buio (segue la sfera
         con ogni camera, niente piu' sprite che non combacia).
       - gli anelli sono un disco calcolato nel piano dell'equatore: fasce e vuoti nitidi a ogni zoom, l'ombra del pianeta
         sugli anelli e quella degli anelli sul pianeta (prima era un disegno di 256 puntini che girava storto col pianeta).
       Ogni pianeta sta in un gruppo (quello col nome per il telescopio): il gruppo e' inclinato, il pianeta ci gira dentro.
       B.Cosmo.pianeti = l'elenco (per le prove); B.Cosmo.atmosfera(nome) = sposta il sole dei pianeti. */
    const RUM = B.Cosmo.rumore;
    const tintaP = { value: new T.Color(1, 1, 1) }, tempoP = { value: 0 }, soli = [], versoSole = new T.Vector3(-0.49, 0.54, 0.68), vB = new T.Vector3();
    B.Cosmo.atmosfera = nome => {
      const a = B.CFG.atmosfere[nome]; if (!a) return;
      // lo stesso sole che fa le ombre in piazza, un po' piu' basso (cosi' la parte in ombra si vede di lato e non solo sotto)
      const d = a.soleDir || [-10, 15, -5]; versoSole.set(d[0], d[1] * 0.55, d[2]).normalize();
      tintaP.value.setHex(a.sole).lerp(new T.Color(1, 1, 1), 0.72);   // appena tinta dalla luce del momento
      // ogni pianeta ha il suo sole: e' quello del borgo, girato quel tanto che basta perche' dalla piazza
      // si veda sempre un po' piu' di mezzo disco in luce (mai un pianeta tutto buio perche' ha il sole dietro)
      soli.forEach(q => {
        vB.set(CX - q.g.position.x, 0, CZ - q.g.position.z).normalize();
        const k = versoSole.dot(vB); q.u.value.copy(versoSole); if (k < 0.3) q.u.value.addScaledVector(vB, 0.3 - k); q.u.value.normalize();
      });
    };
    /* Quanto sono grandi. Il telescopio ha la prospettiva: i pianeti sono lontani e piccoli (il Gigante, il piu' grosso, e' largo
       meno di 8 gradi). La camera del gioco invece non ha prospettiva: li' una cosa lontana resta grande quanto e', e ingrandendo
       cresce come le case (per questo il Gigante riempiva lo schermo). Allora con la camera del gioco ogni pianeta, coi suoi
       anelli e le sue lune, si rimpicciolisce attorno al proprio centro: tiene circa la stessa grandezza sullo schermo a ogni zoom
       (il Gigante un terzo della larghezza, poco di piu' ingrandendo), come fa una cosa lontana davvero.
       riduci(m) = di quanto, se m e' la meta' del lato corto dello schermo in metri (15 a zoom minimo, 4,6 a zoom 1). */
    const RID_K = 0.0565, RID_E = 0.78;
    B.Cosmo.riduci = m => Math.min(1, RID_K * Math.pow(m, RID_E));
    const GLSL_VISTA = [
      'uniform vec3 centro;   // il centro del pianeta (anche per i suoi anelli e le sue lune)',
      'vec4 inVista(vec4 pw){',
      '  vec4 mv = viewMatrix * pw;',
      '  if (projectionMatrix[3][3] > 0.5) {   // camera del gioco',
      '    vec3 c = (viewMatrix * vec4(centro, 1.0)).xyz; float m = 1.0 / max(projectionMatrix[0][0], projectionMatrix[1][1]);',
      '    mv.xyz = c + (mv.xyz - c) * min(1.0, ' + RID_K + ' * pow(m, ' + RID_E + '));',
      '  }',
      '  return projectionMatrix * mv;',
      '}'
    ].join('\n');
    // dal punto della sfera al sole e all'occhio, nel verso del pianeta (cosi' il disegno gira con lui e la luce resta ferma)
    const VS_PIANETA = [
      'uniform vec3 sole;',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      GLSL_VISTA,
      'void main(){',
      '  vO = normalize(position);',
      '  vec4 pw = modelMatrix * vec4(position, 1.0);',
      '  mat3 giro = mat3(modelMatrix);',
      '  // camera del gioco (senza prospettiva): si guarda sempre nello stesso verso; telescopio: dal punto verso l\'occhio',
      '  vec3 occhio = projectionMatrix[3][3] > 0.5 ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - pw.xyz;',
      '  vL = normalize(sole * giro); vV = normalize(occhio * giro);',
      '  gl_Position = inVista(pw);',
      '}'
    ].join('\n');
    const FS_TESTA = [
      'uniform sampler2D rum; uniform float t; uniform vec3 tinta;',
      'uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3; uniform vec3 cT; uniform vec3 cA;',
      'uniform vec4 fa;   // fasce (o grandezza dei mari), turbolenza, seme, forza dell\'atmosfera',
      'uniform vec4 tp;   // la tempesta: dove (xyz) e quanto e\' grande (0 = niente)',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      RUM.glsl
    ].join('\n');
    // quanta polvere c'e' in un punto degli anelli (u = 0 bordo interno, 1 bordo esterno): fasce fitte e rade, righe sottili,
    // un vuoto largo e uno stretto. La usano gli anelli e il pianeta (per l'ombra che gli anelli gli fanno addosso)
    const GLSL_ANELLI = [
      'float anelli(float u){',
      '  if (u <= 0.0 || u >= 1.0) return 0.0;',
      '  float largo = texture2D(rum, vec2(u * 0.33 + 0.21, 0.63)).r, fine = texture2D(rum, vec2(u * 2.3 + 0.4, 0.21)).b;',
      '  float a = (0.5 + 0.5 * smoothstep(0.2, 0.8, largo)) * (0.72 + 0.28 * fine);',
      '  a *= smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.95, u);',
      '  a *= mix(0.3, 1.0, smoothstep(0.13, 0.19, u));                                              // l\'anello interno, rado',
      '  a *= 1.0 - 0.96 * smoothstep(0.5, 0.52, u) * smoothstep(0.6, 0.58, u);                      // il vuoto largo',
      '  a *= 1.0 - 0.85 * smoothstep(0.795, 0.805, u) * smoothstep(0.835, 0.825, u);                // il vuoto stretto',
      '  a *= mix(1.0, 0.55, smoothstep(0.84, 0.9, u));                                              // l\'anello esterno, piu\' rado',
      '  return a;',
      '}'
    ].join('\n');
    // gli anelli: un disco nel piano dell'equatore. Luce dal sole, l'ombra del pianeta che ci cade sopra, controluce quando
    // il sole sta dall'altra parte (la polvere fitta fa buio, quella rada lascia passare)
    const VS_ANELLI = [
      'uniform vec3 sole;',
      'varying vec3 vP; varying vec3 vL; varying vec3 vV;',
      GLSL_VISTA,
      'void main(){',
      '  vP = position;',
      '  vec4 pw = modelMatrix * vec4(position, 1.0);',
      '  mat3 giro = mat3(modelMatrix);',
      '  vec3 occhio = projectionMatrix[3][3] > 0.5 ? vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : cameraPosition - pw.xyz;',
      '  vL = normalize(sole * giro); vV = normalize(occhio * giro);',
      '  gl_Position = inVista(pw);',
      '}'
    ].join('\n');
    const FS_ANELLI = [
      'uniform sampler2D rum; uniform vec3 tinta; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2;',
      'uniform vec3 an;   // raggio interno, raggio esterno, raggio del pianeta',
      'varying vec3 vP; varying vec3 vL; varying vec3 vV;',
      GLSL_ANELLI,
      'void main(){',
      '  vec3 L = normalize(vL), V = normalize(vV);',
      '  float rr = length(vP.xz), u = (rr - an.x) / (an.y - an.x), a = anelli(u);',
      '  if (a < 0.004) discard;',
      '  float tono = texture2D(rum, vec2(u * 0.9 + 0.07, 0.41)).g;',
      '  vec3 col = mix(mix(c0, c1, smoothstep(0.25, 0.75, tono)), c2, smoothstep(0.62, 1.0, u) * 0.75);',
      '  // l\'ombra del pianeta: il punto e\' dietro al pianeta rispetto al sole?',
      '  float s = dot(vP, L), fuori = length(vP - L * s);',
      '  float ombra = s < 0.0 ? smoothstep(an.z * 0.96, an.z * 1.05, fuori) : 1.0;',
      '  float stesso = step(0.0, L.y * V.y);                                         // sole e occhio dalla stessa parte degli anelli?',
      '  float luce = mix(0.5 * (1.0 - 0.6 * a), 0.72 + 0.28 * sqrt(abs(L.y)), stesso) * (0.1 + 0.9 * ombra);',
      '  gl_FragColor = vec4(col * tinta * luce * 1.06, a * 0.95);',
      '}'
    ].join('\n');
    // pianeta gassoso
    const FS_GAS = [
      FS_TESTA,
      'uniform vec2 an;   // gli anelli (raggio interno ed esterno, in raggi del pianeta) per la loro ombra',
      GLSL_ANELLI,
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float lat = n.y, seme = fa.z;',
      '  // le fasce scorrono a velocita\' diverse: la longitudine gira secondo la latitudine',
      '  float gi = t * 0.016 * sin(lat * fa.x * 1.3 + seme), cs = cos(gi), sn = sin(gi);',
      '  vec3 q = vec3(n.x * cs - n.z * sn, n.y, n.x * sn + n.z * cs);',
      '  // la tempesta ovale: piega le fasce attorno a se\' e dentro gira a spirale',
      '  float rt = 9.0, ang = 0.0;',
      '  if (tp.w > 0.0) { vec3 est = normalize(cross(vec3(0.0, 1.0, 0.0), tp.xyz)), nord = cross(tp.xyz, est), dd = n - tp.xyz; vec2 e = vec2(dot(dd, est), dot(dd, nord) * 1.8) / tp.w; rt = length(e); ang = atan(e.y, e.x); }',
      '  float vic = exp(-rt * rt * 0.7);',
      '  vec2 w1 = rumore(q * vec3(2.2, 6.5, 2.2) + seme);',
      '  vec2 w2 = rumore(q * vec3(5.0, 15.0, 5.0) + w1.x * 2.2 + seme * 1.7);',
      '  vec2 w3 = rumore(q * vec3(12.0, 34.0, 12.0) + w2.y * 1.6);',
      '  float s = lat * fa.x + ((w1.x - 0.5) * 1.5 + (w2.x - 0.5) * 0.7) * fa.y + vic * sin(ang) * 0.9;',
      '  float a = 0.5 + 0.5 * sin(s * 3.14159), b = 0.5 + 0.5 * sin(s * 2.37 + 1.3 + w1.y * 2.4);',
      '  vec3 col = mix(c0, c1, smoothstep(0.22, 0.78, a));',
      '  col = mix(col, c2, smoothstep(0.35, 0.9, b) * 0.62);',
      '  col = mix(col, c3, smoothstep(0.52, 0.86, w2.y * 0.6 + w3.x * 0.4) * (0.25 + 0.5 * a));     // venature scure dentro le fasce',
      '  col *= 0.88 + 0.24 * w3.y;',
      '  if (rt < 1.6) {',
      '    float sp = rumore(vec3(cos(ang + (1.5 - rt) * 3.0 + t * 0.05), sin(ang + (1.5 - rt) * 3.0 + t * 0.05), rt) * 2.6 + seme).x;',
      '    vec3 ct = mix(cT, cT * 1.5 + 0.1, smoothstep(0.35, 0.8, sp) * 0.6) * (0.75 + 0.25 * smoothstep(0.0, 0.7, rt));',
      '    col = mix(col, ct, smoothstep(1.0, 0.82, rt));',
      '    col = mix(col, c2 * 1.08, smoothstep(0.16, 0.0, abs(rt - 1.12)) * 0.55);             // il collare chiaro',
      '  }',
      '  col = mix(col, col * vec3(0.5, 0.46, 0.6), smoothstep(0.62, 0.98, abs(lat)));        // calotte ai poli piu\' scure',
      '  float nl = dot(n, L), nv = clamp(dot(n, V), 0.0, 1.0);',
      '  float luce = smoothstep(-0.14, 0.4, nl) * (0.6 + 0.4 * clamp(nl, 0.0, 1.0));',
      '  OMBRA_ANELLI',
      '  float lembo = mix(0.5, 1.0, pow(nv, 0.5));                                            // il bordo del disco e\' piu\' scuro',
      '  vec3 c = col * tinta * luce * lembo + col * vec3(0.05, 0.05, 0.085);                // lato in ombra: non nero, un filo di blu',
      '  // atmosfera: un velo di luce sul bordo, dal lato del sole (e un po\' oltre: la luce gira attorno)',
      '  float fr = pow(1.0 - nv, 3.0);',
      '  c += cA * fr * fa.w * (0.1 + 0.9 * smoothstep(-0.3, 0.25, nl));',
      '  c = mix(c, c * vec3(1.12, 0.74, 0.55), smoothstep(0.34, -0.06, nl) * smoothstep(-0.2, 0.06, nl) * 0.7);   // tramonto lungo il confine dell\'ombra',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n');
    // pianeta roccioso: mari scuri, grana, crateri di quattro grandezze (ognuno nella sua casella: una lettura per strato)
    const FS_ROCCIA = [
      FS_TESTA,
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float seme = fa.z;',
      '  vec2 m1 = rumore(n * fa.x + seme), m2 = rumore(n * fa.x * 2.6 + 3.1 + seme), m3 = rumore(n * 13.0 + seme), m4 = rumore(n * 37.0);',
      '  float mari = smoothstep(0.47, 0.6, m1.x * 0.62 + m2.x * 0.38);',
      '  vec3 col = mix(c0, c1, mari * 0.9);',
      '  col *= 0.84 + 0.3 * (m3.x * 0.6 + m4.x * 0.4);',
      '  vec3 nn = n; float sc = 2.6;',
      '  for (int k = 0; k < 4; k++) {',
      '    vec3 p = n * sc + float(k) * 7.3 + seme, ce = floor(p);',
      '    vec4 h = texture2D(rum, (ce.xy + vec2(37.0, 17.0) * ce.z + 0.5) / 256.0);',
      '    vec3 d = p - (ce + 0.5 + (h.rgb - 0.5) * 0.4); float rad = 0.13 + 0.17 * h.a, r = length(d) / rad;',
      '    if (r < 1.4) {',
      '      vec3 fuori = d - n * dot(d, n); fuori /= max(1e-4, length(fuori));',
      '      // dentro la conca il terreno sale verso l\'orlo, fuori dall\'orlo scende',
      '      float pend = r < 1.0 ? smoothstep(0.15, 0.95, r) * 1.15 : -smoothstep(1.4, 1.0, r) * 0.85;',
      '      nn -= fuori * pend * fa.y;',
      '      col = mix(col, c2, smoothstep(1.0, 0.55, r) * 0.38);                 // il fondo scuro',
      '      col = mix(col, c3, smoothstep(1.4, 1.0, r) * step(1.0, r) * 0.3);    // l\'orlo e i detriti chiari',
      '    }',
      '    sc *= 2.15;',
      '  }',
      '  nn = normalize(nn);',
      '  float nl = dot(n, L), nv = clamp(dot(n, V), 0.0, 1.0);',
      '  float luce = smoothstep(-0.04, 0.16, nl) * pow(clamp(dot(nn, L) * 0.85 + 0.15, 0.0, 1.0), 0.8);',
      '  float lembo = mix(0.78, 1.0, pow(nv, 0.5));',
      '  // lato in ombra: la luce che torna dal borgo lo fa intravedere',
      '  vec3 c = col * tinta * luce * lembo * 1.08 + col * vec3(0.07, 0.075, 0.12) * (0.6 + 0.4 * clamp(dot(nn, V), 0.0, 1.0));',
      '  c += cA * pow(1.0 - nv, 3.0) * fa.w * (0.1 + 0.9 * smoothstep(-0.3, 0.25, nl));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n');
    // il guscio dell'atmosfera: luce che sfuma dal bordo del pianeta verso il buio (ks = quanto e' piu' grande del pianeta)
    const FS_GUSCIO = [
      'uniform vec3 cA; uniform float ks; uniform float forza;',
      'varying vec3 vO; varying vec3 vL; varying vec3 vV;',
      'void main(){',
      '  vec3 n = normalize(vO), L = normalize(vL), V = normalize(vV);',
      '  float cv = dot(n, V), b = ks * sqrt(max(0.0, 1.0 - cv * cv));           // a che distanza dal centro passa lo sguardo (1 = bordo del pianeta)',
      '  if (b < 0.985) discard;',
      '  float g = pow(clamp(1.0 - (b - 1.0) / (ks - 1.0), 0.0, 1.0), 2.6) * smoothstep(0.985, 1.0, b);',
      '  vec3 bordo = normalize(n - V * cv);                                        // il punto del bordo piu\' vicino',
      '  float sole = smoothstep(-0.45, 0.35, dot(bordo, L)), contro = smoothstep(0.2, -0.9, dot(V, L));   // controluce: l\'atmosfera si accende tutta',
      '  gl_FragColor = vec4(cA * g * forza * (0.06 + sole * (0.8 + 0.5 * contro)), 1.0);',
      '}'
    ].join('\n');
    // l'ombra degli anelli sul pianeta: dal punto si va verso il sole e si guarda dove si attraversa il piano degli anelli
    const OMBRA_ANELLI = 'if (abs(L.y) > 0.001) { float ta = -n.y / L.y; if (ta > 0.0) { vec3 H = n + L * ta; luce *= 1.0 - 0.82 * anelli((length(H.xz) - an.x) / (an.y - an.x)); } }';
    const col3 = c => { const k = new T.Color(c); return new T.Vector3(k.r, k.g, k.b); };
    const pianeti = [], lune = [];
    B.Cosmo.pianeti = [];
    /* o: { r, tipo: 'gas' | 'roccia', col: [4 colori], tempesta: [colore, x, y, z, grandezza], atmo: colore, forza: quanto si vede l'atmosfera,
            fasce, mosso, seme, vel: giri, incl: [x, z] inclinazione dell'asse, seg: spicchi della sfera,
            anelli: { da, a: raggio interno ed esterno (in raggi del pianeta), col: [3 colori] } } */
    function pianeta(x, y, z, o) {
      const g = new T.Group(); g.position.set(x, y, z); if (o.incl) g.rotation.set(o.incl[0], 0, o.incl[1]); g.userData.vivo = true; scene.add(g);
      const soleP = { value: new T.Vector3() }, centro = { value: g.position }; soli.push({ g, u: soleP });
      const tp = o.tempesta ? new T.Vector4(o.tempesta[1], o.tempesta[2], o.tempesta[3], 0).normalize().setW(o.tempesta[4]) : new T.Vector4(0, 0, 1, 0);
      const mat = new T.ShaderMaterial({
        uniforms: {
          rum: { value: RUM.tex }, t: tempoP, sole: soleP, tinta: tintaP, centro,
          c0: { value: col3(o.col[0]) }, c1: { value: col3(o.col[1]) }, c2: { value: col3(o.col[2]) }, c3: { value: col3(o.col[3]) },
          cT: { value: col3(o.tempesta ? o.tempesta[0] : '#000000') }, cA: { value: col3(o.atmo || '#000000') },
          fa: { value: new T.Vector4(o.fasce, o.mosso, o.seme, o.atmo ? (o.forza || 1) : 0) }, tp: { value: tp },
          an: { value: o.anelli ? new T.Vector2(o.anelli.da, o.anelli.a) : new T.Vector2(0, 0) }
        },
        vertexShader: VS_PIANETA, fragmentShader: (o.tipo === 'roccia' ? FS_ROCCIA : FS_GAS).replace('OMBRA_ANELLI', o.anelli ? OMBRA_ANELLI : ''), fog: false
      });
      const seg = o.seg || 64, p = new T.Mesh(new T.SphereGeometry(o.r, seg, seg / 2), mat); p.castShadow = p.receiveShadow = false; g.add(p);
      let guscio = null;
      if (o.atmo && o.tipo !== 'roccia') {
        const ks = 1.17;
        guscio = new T.Mesh(new T.SphereGeometry(o.r * ks, 32, 16), new T.ShaderMaterial({
          uniforms: { sole: soleP, centro, cA: { value: col3(o.atmo) }, ks: { value: ks }, forza: { value: (o.forza || 1) * 0.62 } },
          vertexShader: VS_PIANETA, fragmentShader: FS_GUSCIO, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false
        }));
        guscio.castShadow = guscio.receiveShadow = false; guscio.renderOrder = 1; g.add(guscio);
      }
      g.userData.sole = soleP;
      let anelli = null;
      if (o.anelli) {
        const q = o.anelli, ge = new T.RingGeometry(o.r * q.da, o.r * q.a, 128, 1); ge.rotateX(-PI / 2);
        anelli = new T.Mesh(ge, new T.ShaderMaterial({
          uniforms: { rum: { value: RUM.tex }, sole: soleP, tinta: tintaP, centro, c0: { value: col3(q.col[0]) }, c1: { value: col3(q.col[1]) }, c2: { value: col3(q.col[2]) }, an: { value: new T.Vector3(o.r * q.da, o.r * q.a, o.r) } },
          vertexShader: VS_ANELLI, fragmentShader: FS_ANELLI, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false
        }));
        anelli.castShadow = anelli.receiveShadow = false; anelli.renderOrder = 2; g.add(anelli);
      }
      pianeti.push([p, o.vel]); B.Cosmo.pianeti.push({ gruppo: g, sfera: p, guscio, anelli, r: o.r, lune: [] });
      return g;
    }
    // una luna che gira attorno al suo pianeta (non e' figlia del pianeta: non ruota con lui).
    // E' una piccola sfera di roccia con i suoi crateri, illuminata dallo stesso sole del pianeta. col = [terra chiara, mari, fondo dei crateri, orli]
    function luna(p, r, dist, vel, col, incl, nome, seme) {
      const mat = new T.ShaderMaterial({
        uniforms: {
          rum: { value: RUM.tex }, t: tempoP, sole: p.userData.sole, tinta: tintaP, centro: { value: p.position },
          c0: { value: col3(col[0]) }, c1: { value: col3(col[1]) }, c2: { value: col3(col[2]) }, c3: { value: col3(col[3]) }, cT: { value: col3('#000000') }, cA: { value: col3('#000000') },
          fa: { value: new T.Vector4(1.9, 0.85, seme, 0) }, tp: { value: new T.Vector4(0, 0, 1, 0) }, an: { value: new T.Vector2(0, 0) }
        },
        vertexShader: VS_PIANETA, fragmentShader: FS_ROCCIA, fog: false
      });
      const m = new T.Mesh(new T.SphereGeometry(r, 32, 16), mat); m.castShadow = m.receiveShadow = false; m.userData.vivo = true; nomina(m, nome); scene.add(m);
      m.frustumCulled = false;   // con la camera del gioco si disegna piu' vicina al pianeta di dove sta davvero
      lune.push({ m, p, dist, vel, incl, f: lune.length * 2.1 }); B.Cosmo.pianeti.find(q => q.gruppo === p).lune.push(m);
    }
    // il gigante a strisce, a nord-ovest
    const giga = nomina(pianeta(CX - 84, -3, CZ - 128, {
      r: 10, tipo: 'gas', col: ['#edb974', '#b4522b', '#f6dfae', '#74331f'], tempesta: ['#c2331c', 0.72, -0.34, 0.6, 0.2], atmo: '#ffb46e',
      fasce: 6.5, mosso: 1, seme: 3.7, vel: 0.05, incl: [0.12, 0.25], seg: 96
    }), 'Il Gigante a strisce');
    luna(giga, 0.9, 15, 0.11, ['#d9c9ae', '#a58b72', '#75604f', '#f4ead8'], 0.3, 'Una luna del Gigante', 2.4);       // sabbia
    luna(giga, 0.6, 19.5, -0.07, ['#a9c4dc', '#6b8fb4', '#4a6a92', '#e6f3ff'], -0.5, 'Una luna del Gigante', 8.1);     // ghiaccio
    // quello con gli anelli, a est
    nomina(pianeta(CX + 124, 0, CZ - 44, {
      r: 6, tipo: 'gas', col: ['#3d8fd6', '#1c4c9c', '#93dcf2', '#15357a'], atmo: '#7cc9ff',
      fasce: 4.5, mosso: 0.75, seme: 11.2, vel: 0.08, incl: [0.22, 0.4],
      anelli: { da: 1.28, a: 2.3, col: ['#f6e6c2', '#d2ac7c', '#b99cb4'] }
    }), 'Il pianeta con gli anelli');
    // la luna piena di crateri, a sud-ovest
    nomina(pianeta(CX - 112, 2, CZ + 74, {
      r: 4, tipo: 'roccia', col: ['#d2cee4', '#8581ac', '#5d5884', '#f6f4ff'], atmo: '#b9c4ff', forza: 0.22,
      fasce: 1.5, mosso: 1, seme: 5.3, vel: 0.03, incl: [0.2, -0.1]
    }), 'La Luna del Borgo');
    // un piccolo pianeta rosa, lontano a sud-est, con la sua lunetta
    const rosa = nomina(pianeta(CX + 98, -4, CZ + 110, {
      r: 4.6, tipo: 'gas', col: ['#ec6aa4', '#a52c78', '#ffb9d6', '#6a2a86'], tempesta: ['#fff1f7', -0.5, 0.42, 0.75, 0.16], atmo: '#ff8ccb',
      fasce: 5, mosso: 1.5, seme: 21.9, vel: 0.06, incl: [-0.15, 0.3]
    }), 'Il pianetino rosa');
    luna(rosa, 0.62, 8.2, 0.16, ['#e6d6f0', '#b095c8', '#806a9e', '#fbf4ff'], 0.45, 'La lunetta del pianetino rosa', 14.6);
    B.Cosmo.atmosfera('giorno');
    anim.push((t, dt) => {
      tempoP.value = t % 3600;
      pianeti.forEach(q => { q[0].rotation.y = t * q[1]; });
      lune.forEach(q => { const a = q.f + t * q.vel, c = q.p.position; q.m.position.set(c.x + Math.cos(a) * q.dist, c.y + Math.sin(a) * q.dist * Math.sin(q.incl), c.z + Math.sin(a) * q.dist * Math.cos(q.incl)); q.m.rotation.y = a; });
    });
    seme = 1098751512;   // (il seme che c'era qui prima dei pianeti nuovi: asteroidi e galassia restano dov'erano)

    /* ---------- la cometa: nucleo di ghiaccio, chioma luminosa, coda di polvere larga e curva, coda azzurra dritta, scintille ---------- */
    (function cometa() {
      const g = new T.Group(); g.userData.vivo = true; nomina(g, 'La Cometa'); scene.add(g);
      const nucleo = new T.Mesh(new T.IcosahedronGeometry(1.5, 1), new T.MeshBasicMaterial({ color: 0xf4fbff })); g.add(nucleo);
      // chioma: cuore bianco e alone azzurro-dorato, in un solo sprite
      const [cv, x] = B.tela(128, 128), rg = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.1, 'rgba(240,250,255,.95)'); rg.addColorStop(0.24, 'rgba(180,225,255,.5)'); rg.addColorStop(0.55, 'rgba(255,220,160,.16)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = rg; x.fillRect(0, 0, 128, 128);
      const alone = new T.Sprite(new T.SpriteMaterial({ map: B.tex(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); alone.scale.set(24, 24, 1); g.add(alone);
      // sfumatura di una coda: chiara vicino alla testa (u = 1), bordi morbidi
      const texCoda = (c0, c1, c2) => {
        const [c, q] = B.tela(128, 32), lg = q.createLinearGradient(0, 0, 128, 0);
        lg.addColorStop(0, c0); lg.addColorStop(0.55, c1); lg.addColorStop(1, c2); q.fillStyle = lg; q.fillRect(0, 0, 128, 32);
        q.globalCompositeOperation = 'destination-in';
        const vg = q.createLinearGradient(0, 0, 0, 32); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
        q.fillStyle = vg; q.fillRect(0, 0, 128, 32); q.globalCompositeOperation = 'source-over'; return B.tex(c);
      };
      // un nastro lungo L che parte dalla testa e va all'indietro (-x): due nastri incrociati, cosi' si vede da ogni lato.
      // l0/l1 = mezza larghezza a testa e in fondo, curva = di quanto piega di lato (z) in fondo
      const nastro = (L, l0, l1, curva, N) => {
        const ps = [], uv = [], ix = [];
        for (let k = 0; k < 2; k++) for (let i = 0; i <= N; i++) {
          const u = i / N, w = l0 + (l1 - l0) * Math.sqrt(u), cz = curva * u * u, b = ps.length / 3;
          if (k === 0) ps.push(-L * u, w, cz, -L * u, -w, cz); else ps.push(-L * u, 0, cz + w, -L * u, 0, cz - w);
          uv.push(1 - u, 1, 1 - u, 0);
          if (i < N) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
        const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(ix); ge.computeBoundingSphere(); return ge;
      };
      const matCoda = map => new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const polvere = new T.Mesh(nastro(62, 1.4, 9, 13, 12), matCoda(texCoda('rgba(255,170,110,0)', 'rgba(255,214,150,.2)', 'rgba(255,244,214,.8)'))); g.add(polvere);
      const ioni = new T.Mesh(nastro(84, 0.9, 2.6, 0, 2), matCoda(texCoda('rgba(90,150,255,0)', 'rgba(130,190,255,.3)', 'rgba(215,240,255,.9)'))); g.add(ioni);
      // scintille di ghiaccio che restano indietro nella coda
      let ss = 911; const rs = () => { ss = (ss * 16807) % 2147483647; return ss / 2147483647; };
      const ns = 46, pp = new Float32Array(ns * 3);
      for (let i = 0; i < ns; i++) { const u = 0.04 + rs() * 0.8, w = 0.6 + 6 * Math.sqrt(u); pp.set([-62 * u, (rs() - 0.5) * 2 * w, 13 * u * u + (rs() - 0.5) * 2 * w], i * 3); }
      const geS = new T.BufferGeometry(); geS.setAttribute('position', new T.BufferAttribute(pp, 3));
      const scintille = new T.Points(geS, new T.PointsMaterial({ color: 0xeaf6ff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); g.add(scintille);
      g.traverse(q => { q.castShadow = q.receiveShadow = false; });
      const v = new T.Vector3(), d = new T.Vector3(), asse = new T.Vector3(1, 0, 0);
      anim.push(t => {
        // giro lento su un'ellisse inclinata attorno all'isola (un giro ogni 3 minuti)
        const a = t * 0.035, pos = an => v.set(CX + Math.cos(an) * 128, -40 + Math.sin(an * 2) * 18, CZ + Math.sin(an) * 115);
        pos(a); g.position.copy(v); pos(a + 0.01); d.copy(v).sub(g.position).normalize();
        g.quaternion.setFromUnitVectors(asse, d);
        const p = 1 + Math.sin(t * 3.1) * 0.06; alone.scale.set(24 * p, 24 * p, 1); nucleo.rotation.set(t * 0.4, t * 0.6, 0);
        scintille.material.opacity = 0.55 + Math.sin(t * 5.3) * 0.25; ioni.scale.y = ioni.scale.z = 1 + Math.sin(t * 2.2) * 0.12;
      });
    })();

    /* ---------- asteroidi e meteoriti attorno all'isola ----------
       Sassi veri (bozzi, crateri, contorno), una nuvola di detriti e tre meteoriti infuocati con la scia.
       Gli asteroidi condividono 4 forme; i detriti sono 8 mesh in tutto. Niente luci vere. */
    const TINTE = ['#8b7d8a', '#75687a', '#988a8c', '#8c7767', '#a08672', '#6f6672'];
    const matBordoA = B.PM.matLinea(0.02);
    const asteroidi = [], forme = [0, 1, 2, 3].map(k => geoAsteroide(11 + k * 5, 3)), formeGrandi = [0, 1, 2].map(k => geoAsteroide(11 + k * 5, 5));   // i piu' grossi hanno piu' facce
    // qualche asteroide porta un ciuffo di cristalli, come quelli sotto l'isola
    const geoCiuffo = (() => {
      const parti = [[0, 0.5, 0, 0.16, 0.55, 0], [0.16, 0.36, 0.05, 0.11, 0.36, 0.5], [-0.13, 0.33, -0.08, 0.1, 0.3, -0.45], [0.02, 0.3, 0.17, 0.08, 0.24, 0.3]], ar = [];
      parti.forEach(q => { const ge = new T.OctahedronGeometry(1, 0); ge.scale(q[3], q[4], q[3]); ge.rotateZ(-q[5]); ge.scale(1.5, 1.5, 1.5); ge.translate(q[0] * 1.5, q[1] * 1.5 + 0.55, q[2] * 1.5); ar.push(...ge.attributes.position.array); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(ar, 3)); ge.computeVertexNormals(); ge.computeBoundingSphere(); return ge;
    })();
    const matCiuffi = ['#7fe3ff', '#c39bff', '#ff9bd8'].map(c => new T.MeshBasicMaterial({ color: c }));
    for (let i = 0; i < 22; i++) {
      const R = rnd(1.2, 3.4); for (let k = 0; k < 324; k++) rnd(0, 1);   // (numeri "bruciati": il resto del cosmo resta uguale a prima per tutti)
      const fo = R > 2.1 ? formeGrandi[i % formeGrandi.length] : forme[i % forme.length], a = new T.Mesh(fo.geo, M(TINTE[i % TINTE.length], { vertexColors: true }));
      a.scale.set(R * (0.85 + (i * 7 % 5) * 0.07), R * (0.8 + (i * 3 % 4) * 0.08), R * (0.9 + (i * 5 % 3) * 0.08));
      a.add(new T.Mesh(fo.linea, matBordoA));
      if (i % 4 === 1) { const c = new T.Mesh(geoCiuffo, matCiuffi[(i >> 2) % 3]); c.rotation.set(i * 1.3, i * 0.7, i * 2.1); a.add(c); }
      a.traverse(q => { q.castShadow = q.receiveShadow = false; });
      a.userData.vivo = true; nomina(a, 'Un asteroide'); scene.add(a);
      asteroidi.push({ m: a, r: rnd(78, 100), an: rnd(0, PI * 2), v: rnd(0.01, 0.03) * (i % 2 ? 1 : -1), y: rnd(-28, -6), f: rnd(0, 6), rot: rnd(0.2, 0.6) });
    }
    anim.push(t => asteroidi.forEach(q => {
      const an = q.an + t * q.v; q.m.position.set(CX + Math.cos(an) * q.r, q.y + Math.sin(t * 0.5 + q.f) * 1.2, CZ + Math.sin(an) * q.r * 0.9);
      q.m.rotation.set(t * q.rot * 0.7, t * q.rot, q.f);
    }));
    // detriti: due anelli di sassolini che girano piano in versi opposti. Ogni anello e' fatto di 4 spicchi gia' uniti
    // (una mesh per spicchio: quelli fuori dallo schermo non si disegnano, e a ogni fotogramma gira solo il gruppo)
    {
      let sd = 4711; const rd = (a, b) => { sd = (sd * 16807) % 2147483647; return a + (sd / 2147483647) * (b - a); };
      const sasso = geoAsteroide(3, 1).geo, np = sasso.attributes.position.count, matDetriti = M('#ffffff', { vertexColors: true });
      const m4 = new T.Matrix4(), pos = new T.Vector3(), qu = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3(), tinta = new T.Color();
      [1, -1].forEach(verso => {
        const g = new T.Group(); g.position.set(CX, 0, CZ); g.userData.vivo = true; nomina(g, 'Una scia di detriti'); scene.add(g);
        const N = 44, spicchi = [[], [], [], []];
        for (let i = 0; i < N; i++) {
          // a grappoli: i sassolini si raccolgono in piccoli sciami
          const an = (Math.floor(rd(0, 9)) / 9 * PI * 2 + rd(-0.3, 0.3) + (verso > 0 ? 0.35 : 0) + PI * 4) % (PI * 2), r = rd(76, 112), k = rd(0.22, 0.75) * (rd(0, 1) > 0.9 ? 1.6 : 1);
          pos.set(Math.cos(an) * r, rd(-34, 2), Math.sin(an) * r); qu.setFromEuler(eu.set(rd(0, 6), rd(0, 6), rd(0, 6))); sc.set(k * rd(0.8, 1.3), k * rd(0.7, 1.1), k);
          const ge = sasso.clone().applyMatrix4(m4.compose(pos, qu, sc)), c = ge.attributes.color; tinta.set(TINTE[i % TINTE.length]);
          for (let j = 0; j < np; j++) c.setXYZ(j, c.getX(j) * tinta.r, c.getY(j) * tinta.g, c.getZ(j) * tinta.b);
          spicchi[Math.min(3, Math.floor(an / (PI / 2)))].push(ge);
        }
        spicchi.forEach(lista => {
          if (!lista.length) return;
          const ge = new T.BufferGeometry();
          ['position', 'normal', 'color'].forEach(n => { const ar = new Float32Array(lista.length * np * 3); lista.forEach((q, i) => ar.set(q.attributes[n].array, i * np * 3)); ge.setAttribute(n, new T.BufferAttribute(ar, 3)); });
          ge.computeBoundingSphere(); lista.forEach(q => q.dispose());
          const m = new T.Mesh(ge, matDetriti); m.castShadow = m.receiveShadow = false; g.add(m);
        });
        anim.push(t => { g.rotation.y = t * 0.012 * verso; });
      });
    }
    // meteoriti infuocati: un sasso incandescente, l'alone e la scia di fuoco (niente luci vere)
    {
      const [cv, x] = B.tela(128, 32), lg = x.createLinearGradient(0, 0, 128, 0);
      lg.addColorStop(0, 'rgba(255,60,20,0)'); lg.addColorStop(0.4, 'rgba(255,80,25,.22)'); lg.addColorStop(0.8, 'rgba(255,130,40,.55)'); lg.addColorStop(1, 'rgba(255,200,110,.9)');
      x.fillStyle = lg; x.fillRect(0, 0, 128, 32);
      // la scia si assottiglia verso la coda e sfuma ai bordi
      x.globalCompositeOperation = 'destination-in';
      const vg = x.createLinearGradient(0, 0, 0, 32); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = vg; x.fillRect(0, 0, 128, 32); x.globalCompositeOperation = 'source-over';
      const matScia = new T.MeshBasicMaterial({ map: B.tex(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      const matAlone = new T.SpriteMaterial({ map: B.texAlone('rgba(255,170,90,0.95)'), blending: T.AdditiveBlending, depthWrite: false, transparent: true });
      const matBrace = new T.MeshBasicMaterial({ vertexColors: true });
      // la scia: due piani incrociati, stretti in coda (un triangolo allungato per piano)
      const L = 20, geoScia = new T.BufferGeometry(), ps = [], uv = [];
      for (let k = 0; k < 2; k++) { const a = k * PI / 2, sy = Math.cos(a), sz = Math.sin(a); [[-L, 0.2, 0], [-0.1, 1.0, 1], [-0.1, -1.0, 1], [-L, -0.2, 0]].forEach(q => { ps.push(q[0], q[1] * sy, q[1] * sz); uv.push(q[2], q[1] > 0 ? 1 : 0); }); }
      geoScia.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); geoScia.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geoScia.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); geoScia.computeBoundingSphere();
      const infuocati = [], asse = new T.Vector3(1, 0, 0), v = new T.Vector3(), d = new T.Vector3();
      [[96, -16, 0.5, 0.085, 0.38, 1.9], [108, -30, 2.7, -0.06, -0.3, 2.4], [88, -8, 4.6, 0.07, 0.22, 1.5]].forEach((c, i) => {
        const g = new T.Group(); g.userData.vivo = true; nomina(g, 'Un meteorite infuocato'); scene.add(g);
        const sasso = new T.Mesh(geoAsteroide(40 + i, 2, true).geo, matBrace); sasso.scale.setScalar(c[5]); g.add(sasso);
        const alone = new T.Sprite(matAlone); alone.scale.set(c[5] * 6.5, c[5] * 6.5, 1); g.add(alone);
        const scia = new T.Mesh(geoScia, matScia); scia.scale.set(c[5] * 0.8, c[5] * 0.8, c[5] * 0.8); g.add(scia);
        g.traverse(q => { q.castShadow = q.receiveShadow = false; });
        infuocati.push({ g, sasso, alone, scia, r: c[0], y: c[1], f: c[2], v: c[3], inc: c[4], s: c[5] });
      });
      anim.push(t => infuocati.forEach(q => {
        // orbita inclinata e un po' schiacciata; la scia guarda sempre indietro
        const pos = an => v.set(CX + Math.cos(an) * q.r, q.y + Math.sin(an + q.f) * q.r * q.inc * 0.5, CZ + Math.sin(an) * q.r * 0.92);
        const an = q.f + t * q.v; pos(an); q.g.position.copy(v); pos(an + 0.01 * Math.sign(q.v)); d.copy(v).sub(q.g.position).normalize();
        q.g.quaternion.setFromUnitVectors(asse, d);
        q.sasso.rotation.set(t * 1.3, t * 0.9, 0);
        const tr = 1 + Math.sin(t * 9 + q.f) * 0.08 + Math.sin(t * 23 + q.f * 3) * 0.05;   // il fuoco tremola
        q.alone.scale.set(q.s * 6.5 * tr, q.s * 6.5 * tr, 1); q.scia.scale.x = q.s * 0.8 * (1 + Math.sin(t * 6 + q.f) * 0.1);
      }));
    }

    /* ---------- in alto: la galassia a spirale (si vede bene dal telescopio della torre) ----------
       Calcolata pixel per pixel come la volta: bracci di gas con la polvere scura, nucleo caldo e stelline tonde
       che restano nitide a ogni zoom (prima era un disegno 256x256 con i puntini quadrati). */
    (function galassia() {
      const R = B.Cosmo.rumore, LATO = 70;
      const mat = new T.ShaderMaterial({
        uniforms: { rum: { value: R.tex }, pr: { value: 1 }, px: { value: 0.002 } },
        defines: { DERIVATE: '' }, extensions: { derivatives: true },
        vertexShader: 'varying vec2 vU;\nvoid main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: [
          'uniform sampler2D rum; uniform float pr; uniform float px;',
          'varying vec2 vU;',
          R.glsl,
          // quanto sono fitti i bracci in un punto (0..1): due bracci a spirale, piu' densi verso il centro
          'float bracci(vec2 e, float storto){ float r = length(e); return pow(0.5 + 0.5 * cos(2.0 * (atan(e.y, e.x) - 10.4 * pow(r, 0.8) + storto)), 3.0); }',
          'void main(){',
          '  vec2 e = vec2(vU.x, vU.y / 0.62); float r = length(e);',                       // il disco e' visto inclinato
          '  vec2 n = rumore(vec3(e * 3.2, 1.7)) * 0.55 + rumore(vec3(e * 7.1, 5.2)) * 0.28 + rumore(vec3(e * 15.3, 9.4)) * 0.17 + rumore(vec3(e * 33.0, 3.3)) * 0.10 - 0.05;',
          '  float storto = 1.5 * (n.x - 0.5), br = bracci(e, storto);',
          '  float bordo = 1.0 - smoothstep(0.60, 0.98, r), disco = exp(-r * 3.0) * bordo;',
          '  float nucleo = 0.85 * exp(-r * r / 0.006) + 0.30 * exp(-r * 9.0);',
          '  float polv = smoothstep(0.42, 0.80, n.y) * bracci(e, storto + 0.55) * smoothstep(0.05, 0.25, r);',   // la polvere scura sul bordo interno dei bracci
          '  float lb = disco * (0.24 + 1.9 * br * (0.22 + 2.4 * n.y * n.y)) * (1.0 - 0.7 * polv);',
          '  vec3 col = vec3(0.48, 0.44, 1.0) * lb + vec3(1.0, 0.42, 0.68) * disco * br * smoothstep(0.58, 0.85, n.x) * 0.8 + vec3(1.0, 0.90, 0.78) * nucleo * bordo * (1.0 - 0.45 * polv);',
          // le stelline: come nella volta, una per casella, tonde in pixel dello schermo; ce ne sono di piu' dentro i bracci
          '  #ifdef DERIVATE',
          '  vec2 gx = dFdx(e), gy = dFdy(e); float ja = gx.x, jb = gy.x, jc = gx.y, jd = gy.y;',
          '  #else',
          '  float ja = px, jb = 0.0, jc = 0.0, jd = px;',
          '  #endif',
          '  float det = ja * jd - jb * jc, idet = (det < 0.0 ? -1.0 : 1.0) / max(abs(det), 1e-13);',
          '  float pf = max(sqrt(0.5 * (ja * ja + jb * jb + jc * jc + jd * jd)), 1e-7);',
          '  vec3 st = vec3(0.0); float S = 20.0;',
          '  for (int k = 0; k < 4; k++) {',
          '    float cpx = 1.0 / (S * pf * pr);',
          '    vec2 P = e * S + float(k) * vec2(0.37, 0.61), c = floor(P);',
          '    vec4 h = texture2D(rum, (c + float(k) * vec2(53.0, 91.0) + 0.5) / 256.0);',
          '    vec2 j = 0.25 + 0.5 * h.rg, o = P - c - j, es = (c + j - float(k) * vec2(0.37, 0.61)) / S;',
          '    vec2 d = o / S, p = vec2(jd * d.x - jb * d.y, ja * d.y - jc * d.x) * idet;',
          '    float rs = length(es), fitte = exp(-rs * 3.0) * (1.0 - smoothstep(0.60, 0.98, rs)) * (0.3 + 3.0 * bracci(es, storto)) + 0.6 * exp(-rs * 9.0);',
          '    float u = h.a, m = u * u * u, rr = length(p) / pr, s = 0.5 + 0.55 * m;',
          '    float lim = 0.17 * cpx, vivo = smoothstep(6.0, 12.0, cpx) * (1.0 - smoothstep(0.55 * lim, lim, rr)) * step(h.b, fitte);',
          '    float cu = fract(h.g * 9.7 + h.b * 5.3);',
          '    st += mix(vec3(1.0, 0.84, 0.92), vec3(0.74, 0.80, 1.0), cu) * (exp(-rr * rr / (2.0 * s * s)) * (0.22 + 1.1 * m * m) * vivo);',
          '    S *= 2.5;',
          '  }',
          '  col += st * (1.0 - 0.5 * polv);',
          '  vec4 gr = texture2D(rum, gl_FragCoord.xy / 256.0); col += (gr.r + gr.b - 1.0) / 255.0 * step(0.004, lb + nucleo);',
          '  gl_FragColor = vec4(max(col, 0.0), 1.0);',
          '}'
        ].join('\n'),
        blending: T.AdditiveBlending, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false
      });
      const ga = new T.Mesh(new T.PlaneGeometry(LATO, LATO), mat);
      ga.position.set(CX + 30, 110, CZ - 70); ga.lookAt(CX - 20, 40, CZ + 10); ga.rotateZ(0.3);   // guarda il borgo (e la Torre), un po' di traverso
      ga.castShadow = ga.receiveShadow = false; ga.userData.vivo = true; nomina(ga, 'La Galassia del Borgo'); scene.add(ga);
      ga.onBeforeRender = R.regola(mat, cam => (cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * Math.tan(cam.fov * PI / 360) / cam.zoom * cam.position.distanceTo(ga.position)) / (LATO / 2));
    })();
    seme = 642965599;   // (il seme che c'era qui dopo la galassia disegnata: quello che viene dopo resta dov'era)

    /* ---------- stelle cadenti: una striscia di luce con la testa che brilla e la coda che svanisce; ogni tanto ne passano due o tre insieme ---------- */
    (function cadenti() {
      const [cv, x] = B.tela(128, 16), lg = x.createLinearGradient(0, 0, 128, 0);
      lg.addColorStop(0, 'rgba(150,190,255,0)'); lg.addColorStop(0.55, 'rgba(190,215,255,.3)'); lg.addColorStop(0.9, 'rgba(240,245,255,.85)'); lg.addColorStop(1, 'rgba(255,255,255,1)');
      x.fillStyle = lg; x.fillRect(0, 0, 128, 16);
      x.globalCompositeOperation = 'destination-in';   // bordi morbidi
      const vg = x.createLinearGradient(0, 0, 0, 16); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = vg; x.fillRect(0, 0, 128, 16); x.globalCompositeOperation = 'source-over';
      const texScia = B.tex(cv);
      const [c2, x2] = B.tela(64, 64), rg = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.2, 'rgba(225,238,255,.8)'); rg.addColorStop(0.5, 'rgba(160,200,255,.22)'); rg.addColorStop(1, 'rgba(140,180,255,0)');
      x2.fillStyle = rg; x2.fillRect(0, 0, 64, 64);
      const texTesta = B.tex(c2);
      // la scia: due triangoli incrociati lunghi 1 (testa in x = 0, punta della coda in x = -1); la lunghezza si da' con la scala
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 0, 0.5, 0, 0, -0.5, 0, -1, 0, 0, 0, 0, 0.5, 0, 0, -0.5], 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0.5, 1, 1, 1, 0, 0, 0.5, 1, 1, 1, 0], 2)); geo.computeBoundingSphere();
      const asse = new T.Vector3(1, 0, 0), stelle = [];
      for (let i = 0; i < 3; i++) {
        const g = new T.Group(); g.userData.vivo = true; g.userData.cadente = true; g.visible = false; scene.add(g);
        const scia = new T.Mesh(geo, new T.MeshBasicMaterial({ map: texScia, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); scia.frustumCulled = false; g.add(scia);
        const testa = new T.Sprite(new T.SpriteMaterial({ map: texTesta, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); g.add(testa);
        stelle.push({ g, scia, testa, t0: -99, dur: 1, da: new T.Vector3(), dir: new T.Vector3(), lun: 20, vel: 60, gr: 1 });
      }
      function parte(q, t, vicino) {
        q.t0 = t; q.dur = 1.0 + Math.random() * 0.7; q.vel = 50 + Math.random() * 35; q.lun = 16 + Math.random() * 16; q.gr = 0.75 + Math.random() * 0.7;
        if (vicino) { q.da.copy(vicino.da).add(asse.clone().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(26)); q.dir.copy(vicino.dir); asse.set(1, 0, 0); }   // sciame: stessa direzione, poco lontano
        else {
          const an = Math.random() * PI * 2, r = 105 + Math.random() * 30;
          q.da.set(CX + Math.cos(an) * r, 28 - Math.random() * 80, CZ + Math.sin(an) * r);
          q.dir.set(-Math.sin(an) + (Math.random() - 0.5), -0.25 - Math.random() * 0.3, Math.cos(an) + (Math.random() - 0.5)).normalize();
        }
        q.g.quaternion.setFromUnitVectors(asse, q.dir);
      }
      let prossima = 3, ultimoT = 0, sciame = 0, guida = null;
      anim.push(t => {
        if (t < ultimoT - 1) prossima = t + 2;   // il tempo e' ripartito (la piazza e' appena stata costruita)
        ultimoT = t;
        if (t > prossima) {
          const q = stelle.find(s => t > s.t0 + s.dur);
          if (q) {
            parte(q, t, sciame > 0 ? guida : null);
            if (sciame > 0) sciame--; else { guida = q; sciame = Math.random() < 0.28 ? 1 + Math.floor(Math.random() * 2) : 0; }
            prossima = t + (sciame > 0 ? 0.2 + Math.random() * 0.3 : 3 + Math.random() * 4);
          }
        }
        for (const q of stelle) {
          const k = (t - q.t0) / q.dur, on = k >= 0 && k <= 1; q.g.visible = on; if (!on) continue;
          q.g.position.copy(q.da).addScaledVector(q.dir, (t - q.t0) * q.vel);
          const luce = Math.pow(Math.sin(k * PI), 0.6), coda = Math.min(1, k * 5) * (k > 0.7 ? 0.4 + (1 - k) * 2 : 1);   // la coda si allunga all'inizio e si accorcia mentre si spegne
          q.scia.scale.set(q.lun * coda, 0.7 * q.gr, 0.7 * q.gr); q.scia.material.opacity = luce;
          const s = (2.6 + Math.sin(t * 40) * 0.3) * q.gr; q.testa.scale.set(s, s, 1); q.testa.material.opacity = luce;
        }
      });
    })();
  };

  /* ---------- per la minimappa: le mura attorno alla piazza ---------- */
  B.Mura = {
    MURA,
    mappa(c) {
      const m = MURA, sp = m.sp;
      c.fillStyle = '#9a8a82'; c.fillRect(m.o - sp, m.n - sp, m.e - m.o + sp * 2, m.s - m.n + sp * 2);
    }
  };
})();
