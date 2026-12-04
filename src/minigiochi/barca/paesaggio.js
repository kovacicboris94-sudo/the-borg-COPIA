/* =====================================================================
   THE BORG 3D - CORSA IN BARCA: il paesaggio intorno al canale
   Rive (sabbia, erba, colline), montagne lontane, alberi, sassi, case.
   Ogni mappa ha il suo tema (P.tema: lago, fiume, mare, gola), vedi TEMI.
   B.BarcaPaesaggio.costruisci(g, P, { Z0, Z1, seme, anim }) aggiunge tutto al gruppo g.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh;
  const PI = Math.PI;
  const R = () => B.BarcaRegole;
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();

  // quello che cambia da una mappa all'altra
  const TEMI = {
    lago:  { alberi: 0.65, pini: 0.45, case: 16, montagne: 0x8196c4, neve: true },
    fiume: { alberi: 0.9,  pini: 0.6,  case: 6,  montagne: 0x6f8aa8, neve: false },
    mare:  { alberi: 0.25, pini: 0.1,  case: 10, montagne: 0x9aaec8, neve: false },
    gola:  { alberi: 0.3,  pini: 0.8,  case: 0,  montagne: 0x8a7a6a, neve: true }
  };

  function costruisci(gr, P, o) {
    const { Z0, Z1, seme } = o, g = gr, L = P.L, MZ = P.mezza, TM = TEMI[P.tema] || TEMI.lago;
    /* ---- rive: due strisce di terra che seguono il canale (sabbia, erba, colline) ---- */
    const OFF = [-MZ, -7, -2.5, 0.4, 2, 5, 10, 18, 30, 52, 85], ALT = [-4.2, -3.2, -1.0, -0.12, 0.35, 0.8, 1.6, 3.2, 6, 11, 19];   // dal fondo in mezzo al canale fino alle colline
    const colRiva = (k, s) => { const c = new T.Color(k === 0 ? '#8f8a6a' : k <= 3 ? '#c9b48a' : k === 4 ? '#a9b468' : k < 7 ? '#6fae57' : k < 9 ? '#5f9e4f' : '#7d9a62'); c.offsetHSL(0, 0, (s - 0.5) * 0.05); return c; };
    [-1, 1].forEach(sg => {
      const passi = Math.round((Z1 - Z0) / 4), nv = OFF.length, v = [], col = [], idx = [];
      let sem = R().caso(seme * 7 + (sg > 0 ? 3 : 5));
      for (let j = 0; j <= passi; j++) {
        const z = Z0 + j * 4, c = P.cx(z);
        for (let k = 0; k < nv; k++) {
          const ru = sem(), y = ALT[k] + (k >= 6 ? (ru - 0.5) * ALT[k] * 0.5 + Math.sin(z * 0.03 + k + sg) * (k - 2) * 0.4 : 0);
          v.push(c + sg * (MZ + OFF[k] + (k >= 5 ? (ru - 0.5) * 2 : 0)), y, z); const cc = colRiva(k, ru); col.push(cc.r, cc.g, cc.b);
        }
      }
      for (let j = 0; j < passi; j++) for (let k = 0; k < nv - 1; k++) {
        const a = j * nv + k, b = a + 1, c2 = a + nv, d = c2 + 1;
        if (sg > 0) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
      }
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(v, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(col, 3)); ge.setIndex(idx); ge.computeVertexNormals();
      const riva = new T.Mesh(ge, new T.MeshLambertMaterial({ vertexColors: true })); g.add(riva);
    });
    // montagne lontane, oltre le colline
    const matMonte = new T.MeshLambertMaterial({ color: TM.montagne }), matNeve = new T.MeshLambertMaterial({ color: 0xf2f4fa });
    for (let i = 0; i < 26; i++) {
      const sg = i % 2 ? 1 : -1, z = Z0 + 60 + (i >> 1) * 140 + Math.random() * 60, h = 50 + Math.random() * 60, r = 55 + Math.random() * 40;
      const m = new T.Mesh(new T.ConeGeometry(r, h, 7), matMonte); m.position.set(P.cx(z) + sg * (MZ + 150 + Math.random() * 60), h / 2 - 4, z); g.add(m);
      const n = new T.Mesh(new T.ConeGeometry(r * 0.3, h * 0.3, 7), matNeve); n.position.set(m.position.x, h - h * 0.15 - 4, z); if (TM.neve) g.add(n);
    }

    /* ---- alberi e sassi sulle rive (instanced: pochi disegni anche se sono tanti) ---- */
    const alberi = [];
    for (let z = Z0 + 10; z < Z1 - 10; z += 5) [-1, 1].forEach(sg => {
      if (Math.random() > TM.alberi) return;
      const d = 7 + Math.pow(Math.random(), 1.6) * 40, x = P.cx(z) + sg * (MZ + d);
      if (Math.abs(z) < 30 && d < 14) return;   // spazio per il pontile
      alberi.push({ x, z: z + (Math.random() - 0.5) * 4, s: 0.8 + Math.random() * 0.9, pino: Math.random() < TM.pini, y: d < 10 ? 0.6 : d < 18 ? 1.3 : 2.4 });
    });
    const tronchi = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.32, 2.4, 6), new T.MeshLambertMaterial({ color: 0x7a5232 }), alberi.length);
    const pini = alberi.filter(a => a.pino), tondi = alberi.filter(a => !a.pino);
    const chiomeP = new T.InstancedMesh(new T.ConeGeometry(1.7, 4.6, 7), new T.MeshLambertMaterial({ color: 0xffffff }), pini.length);
    const chiomeT = new T.InstancedMesh(new T.IcosahedronGeometry(1.9, 1), new T.MeshLambertMaterial({ color: 0xffffff }), tondi.length);
    const VERDI = ['#2f8a4f', '#3a9a58', '#4aaa52', '#5cc05a', '#7bd05a', '#e0a23a'];
    alberi.forEach((a, i) => { _m.compose(_p.set(a.x, a.y + 1.2 * a.s, a.z), _q.identity(), _s.set(a.s, a.s, a.s)); tronchi.setMatrixAt(i, _m); });
    pini.forEach((a, i) => { _m.compose(_p.set(a.x, a.y + 4.2 * a.s, a.z), _q.identity(), _s.set(a.s, a.s * 1.1, a.s)); chiomeP.setMatrixAt(i, _m); chiomeP.setColorAt(i, new T.Color(VERDI[i % 3])); });
    tondi.forEach((a, i) => { _m.compose(_p.set(a.x, a.y + 3.4 * a.s, a.z), _q.setFromEuler(_e.set(0, i, 0)), _s.set(a.s * 1.1, a.s * 0.95, a.s * 1.1)); chiomeT.setMatrixAt(i, _m); chiomeT.setColorAt(i, new T.Color(VERDI[2 + (i % 4)])); });
    [tronchi, chiomeP, chiomeT].forEach(m => { m.frustumCulled = false; g.add(m); });
    const sassi = new T.InstancedMesh(new T.DodecahedronGeometry(0.8, 0), new T.MeshLambertMaterial({ color: 0x8a8578 }), 160);
    for (let i = 0; i < 160; i++) { const z = Z0 + 20 + Math.random() * (Z1 - Z0 - 40), sg = Math.random() < 0.5 ? -1 : 1, s = 0.5 + Math.random() * 1.1; _m.compose(_p.set(P.cx(z) + sg * (MZ + 0.2 + Math.random() * 2.2), -0.1, z), _q.setFromEuler(_e.set(Math.random() * 3, Math.random() * 3, 0)), _s.set(s, s * 0.6, s)); sassi.setMatrixAt(i, _m); }
    sassi.frustumCulled = false; g.add(sassi);
    // casette sulle colline (con il tetto rosso, come nel borgo)
    for (let i = 0; i < TM.case; i++) {
      const z = 40 + i * (L / TM.case) + Math.random() * 30, sg = i % 2 ? 1 : -1, x = P.cx(z) + sg * (MZ + 13 + Math.random() * 10), cs = new T.Group();
      cs.position.set(x, 1.7, z); cs.rotation.y = Math.random() * PI; gr.add(cs);
      cs.add(mesh(new T.BoxGeometry(4, 3, 3.4), M(['#f1e4cc', '#e9d2b0', '#f4ecdf'][i % 3]), { y: 1.5, lb: 0.04, cast: false, recv: false }));
      const tetto = mesh(new T.ConeGeometry(3.4, 2, 4), M('#c4453b'), { y: 4, cast: false, recv: false }); tetto.rotation.y = PI / 4; tetto.scale.set(1.05, 1, 0.9); cs.add(tetto);
      cs.add(mesh(new T.BoxGeometry(0.9, 1.5, 0.1), M('#6b4326'), { y: 0.75, z: 1.72, cast: false, recv: false }));
    }
  }

  B.BarcaPaesaggio = { costruisci, TEMI };
})();
