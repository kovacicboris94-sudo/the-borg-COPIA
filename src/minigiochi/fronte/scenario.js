/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le mappe in 3D.
   Ogni struttura delle regole (casa, torre, muro, cassa, roccia...) diventa un
   pezzo di campo di battaglia: muri scrostati, barriere di cemento, sacchi di
   sabbia, casse, fusti, rottami. L'ingombro resta quello delle regole (stessa
   pianta, stessa altezza): qui cambia solo quello che si vede.
   Tutti i pezzi fermi finiscono in poche forme unite, una per materiale (e per
   zona nella valle di Ultima Luce): poche chiamate di disegno anche sul telefono.
   Le ombre sono dipinte nel terreno, non calcolate a ogni fotogramma.
   B3.FronteScenario.costruisci(scena, mappa) -> { anim(t, dt, camera), minimappa, libera() }
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI, RG = B.FronteRegole, TX = B.FronteTex;
  if (!RG || !TX) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;

  // varieta' ripetibile: lo stesso pezzo ha sempre lo stesso aspetto
  const h = (i, k) => { const s = Math.sin(i * 127.1 + (k || 0) * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pick = (l, i, k) => l[Math.floor(h(i, k) * l.length)];
  const cacheK = {};
  const K = (hex, m) => { const c = cacheK[hex] || (cacheK[hex] = (() => { const n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; })()); return m === undefined ? c : [c[0] * m, c[1] * m, c[2] * m]; };
  const BIANCO = [1, 1, 1], per = (c, m) => [c[0] * m, c[1] * m, c[2] * m], verso = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

  /* ---------- luce e aria di ogni mappa ---------- */
  const ARIA = {
    borgo: { sole: [-0.55, 0.6, 0.42], cSole: [1.0, 0.87, 0.7], kSole: 1.08, cCielo: [0.6, 0.68, 0.82], cSuolo: [0.42, 0.36, 0.3], kEmi: 0.52, nebbia: [0.74, 0.71, 0.66], vicino: 14, lontano: 210, zenit: [0.26, 0.40, 0.62], nuvole: 0.55, base: ['selciato', 'terra', 'asfalto'], passo: [2.5, 3.6, 4.2] },
    cava: { sole: [0.5, 0.5, 0.55], cSole: [1.0, 0.80, 0.58], kSole: 1.08, cCielo: [0.7, 0.66, 0.72], cSuolo: [0.56, 0.44, 0.34], kEmi: 0.66, nebbia: [0.78, 0.66, 0.54], vicino: 12, lontano: 190, zenit: [0.36, 0.42, 0.56], nuvole: 0.7, base: ['ghiaia', 'terra', 'roccia'], passo: [3, 3.6, 7] },
    ultima: { sole: [-0.45, 0.66, -0.5], cSole: [1.0, 0.93, 0.80], kSole: 1.05, cCielo: [0.60, 0.68, 0.84], cSuolo: [0.36, 0.40, 0.28], kEmi: 0.54, nebbia: [0.70, 0.76, 0.80], vicino: 26, lontano: 270, zenit: [0.26, 0.45, 0.72], nuvole: 0.4, base: ['erba', 'terra', 'ghiaia'], passo: [3, 3.6, 3] }
  };
  const norma = v => { const k = 1 / Math.hypot(v[0], v[1], v[2]); return [v[0] * k, v[1] * k, v[2] * k]; };

  /* ---------- forme di base, riusate ---------- */
  let GEO = null;
  function geo() {
    if (GEO) return GEO;
    const sasso = (det, seme) => { const g = new T.IcosahedronGeometry(0.5, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + h(Math.round(x * 91) + Math.round(y * 53) * 7 + Math.round(z * 37) * 13, seme) * 0.36; p.setXYZ(i, x * k, Math.max(-0.2, y * k) + 0.2, z * k); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 0.2, z = p.getZ(i), l = 0.7 / (Math.hypot(x, y, z) || 1), nx = n.getX(i) + x * l, ny = n.getY(i) + y * l, nz = n.getZ(i) + z * l, q = 1 / Math.hypot(nx, ny, nz); n.setXYZ(i, nx * q, ny * q, nz * q); } return g; };   // spigoli ammorbiditi
    const sacco = new T.BoxGeometry(1, 1, 1, 4, 2, 3), sp = sacco.attributes.position, v = new T.Vector3();
    for (let i = 0; i < sp.count; i++) { v.fromBufferAttribute(sp, i); const l = v.length(), n = v.clone().multiplyScalar(0.62 / l); v.lerp(n, 0.78); sp.setXYZ(i, v.x, v.y + 0.5, v.z); } sacco.computeVertexNormals();
    const cil = (n, r1) => { const g = new T.CylinderGeometry(r1 === undefined ? 0.5 : r1, 0.5, 1, n); g.translate(0, 0.5, 0); return g; };
    const chioma = sasso(1, 5); chioma.translate(0, -0.2, 0); { const p = chioma.attributes.position, n = chioma.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 0.2, z = p.getZ(i), k = 1 / (Math.hypot(x, y, z) || 1); n.setXYZ(i, x * k, y * k, z * k); } }
    return (GEO = { cil: cil(12), cil8: cil(8), tronco: cil(7, 0.3), cono: (() => { const g = new T.ConeGeometry(0.5, 1, 9); g.translate(0, 0.5, 0); return g; })(), ruota: (() => { const g = new T.CylinderGeometry(0.5, 0.5, 1, 12); g.rotateZ(PI / 2); return g; })(),
      sasso0: sasso(0, 1), sasso1: sasso(1, 2), sasso2: sasso(2, 3), chioma, sacco, sfera: (() => { const g = new T.SphereGeometry(0.5, 10, 7); g.translate(0, 0.5, 0); return g; })() });
  }
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V1 = new T.Vector3(), V2 = new T.Vector3(), N3 = new T.Matrix3();
  const mtx = (x, y, z, sx, sy, sz, ry, rx, rz) => { E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); Q.setFromEuler(E); return M4.compose(V1.set(x, y, z), Q, V2.set(sx, sy, sz)); };

  /* ---------- il cantiere: raccoglie facce e forme, alla fine fa una sola mesh per materiale (e zona) ---------- */
  function cantiere(passo) {
    const L = {}, C = {}; let tr = null, zk = '';
    const lotto = m => L[m + zk] || (L[m + zk] = { m, p: [], n: [], u: [], c: [], i: [] });
    const P = (x, y, z) => tr ? [tr.x + x * tr.c + z * tr.s, y, tr.z - x * tr.s + z * tr.c] : [x, y, z];
    // i pezzi che seguono vanno nella zona di questo punto (per non disegnare la valle intera)
    C.zona = (x, z) => { zk = passo && x !== undefined ? '|' + Math.floor(x / passo) + '|' + Math.floor(z / passo) : ''; };
    // i pezzi che seguono sono dati in misure "locali": centro (x, z) e rotazione ry
    C.porta = (x, z, ry) => { tr = x === undefined ? null : { x, z, c: Math.cos(ry || 0), s: Math.sin(ry || 0) }; };
    // quadrilatero: a, b in basso, c, d in alto (giro antiorario visto da fuori); uv = [u0, v0, u1, v1]
    C.quad = (m, a, b, c, d, uv, col, colAlto) => {
      a = P(a[0], a[1], a[2]); b = P(b[0], b[1], b[2]); c = P(c[0], c[1], c[2]); d = P(d[0], d[1], d[2]);
      const l = lotto(m), i0 = l.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const k = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= k; ny *= k; nz *= k;
      col = col || BIANCO; colAlto = colAlto || col;
      l.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); l.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
      l.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]); l.c.push(col[0], col[1], col[2], col[0], col[1], col[2], colAlto[0], colAlto[1], colAlto[2], colAlto[0], colAlto[1], colAlto[2]);
      l.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    };
    C.tri = (m, a, b, c, ua, ub, uc, col) => {
      a = P(a[0], a[1], a[2]); b = P(b[0], b[1], b[2]); c = P(c[0], c[1], c[2]);
      const l = lotto(m), i0 = l.p.length / 3, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const k = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= k; ny *= k; nz *= k; col = col || BIANCO;
      l.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); l.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); l.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
      for (let j = 0; j < 3; j++) l.c.push(col[0], col[1], col[2]); l.i.push(i0, i0 + 1, i0 + 2);
    };
    /* scatola: centro (cx, cz), da y0, larga w, alta hh, profonda d.
       o = { c colore, t metri per ripetizione della texture, ry rotazione, ao quanto scurisce verso terra,
             no: facce da saltare tra S(+z) N(-z) E(+x) O(-x) T(tetto), sotto: disegna anche il fondo, uv: ritaglio fisso, cima: colore del tetto } */
    C.box = (m, cx, y0, cz, w, hh, d, o) => {
      o = o || {}; const t = o.t || 2, ry = o.ry || 0, c = Math.cos(ry), s = Math.sin(ry), col = o.c || BIANCO, ao = o.ao === undefined ? 0.22 : o.ao, no = o.no || '';
      const cb = per(col, 1 - ao), y1 = y0 + hh, hw = w / 2, hd = d / 2, p = (lx, y, lz) => [cx + lx * c + lz * s, y, cz - lx * s + lz * c];
      const f = (cx * 0.731 + cz * 0.377) % 1, uvL = (a0, a1) => o.uv || [a0 / t + f, y0 / t, a1 / t + f, y1 / t];
      if (no.indexOf('S') < 0) C.quad(m, p(-hw, y0, hd), p(hw, y0, hd), p(hw, y1, hd), p(-hw, y1, hd), uvL(-hw, hw), cb, col);
      if (no.indexOf('N') < 0) C.quad(m, p(hw, y0, -hd), p(-hw, y0, -hd), p(-hw, y1, -hd), p(hw, y1, -hd), uvL(hw + w, hw + 2 * w), cb, col);
      if (no.indexOf('E') < 0) C.quad(m, p(hw, y0, hd), p(hw, y0, -hd), p(hw, y1, -hd), p(hw, y1, hd), uvL(hw, hw + d), cb, col);
      if (no.indexOf('O') < 0) C.quad(m, p(-hw, y0, -hd), p(-hw, y0, hd), p(-hw, y1, hd), p(-hw, y1, -hd), uvL(-hw - d, -hw), cb, col);
      if (no.indexOf('T') < 0) C.quad(o.mCima || m, p(-hw, y1, hd), p(hw, y1, hd), p(hw, y1, -hd), p(-hw, y1, -hd), o.uv || [-hw / t + f, -hd / t, hw / t + f, hd / t], o.cima || col);
      if (o.sotto) C.quad(m, p(-hw, y0, -hd), p(hw, y0, -hd), p(hw, y0, hd), p(-hw, y0, hd), o.uv || [0, 0, w / t, d / t], per(cb, 0.6));
    };
    // decalcomania del foglio su una faccia verticale: centro della faccia (cx, cz), normale (nx, nz), u = spostamento lungo il muro
    C.decal = (nome, cx, cz, nx, nz, u, y0, w, hh, fuori, col) => {
      const r = TX.RITAGLI[nome]; if (!r) return; const f = fuori === undefined ? 0.025 : fuori, rx = nz, rz = -nx, ox = cx + nx * f, oz = cz + nz * f;
      C.quad('foglio', [ox + rx * (u - w / 2), y0, oz + rz * (u - w / 2)], [ox + rx * (u + w / 2), y0, oz + rz * (u + w / 2)], [ox + rx * (u + w / 2), y0 + hh, oz + rz * (u + w / 2)], [ox + rx * (u - w / 2), y0 + hh, oz + rz * (u - w / 2)], r, col);
    };
    // una forma di three.js (cilindro, sasso, sacco...) messa al suo posto con una matrice
    C.forma = (m, g, M, col, o) => {
      o = o || {}; const l = lotto(m), i0 = l.p.length / 3, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, su = o.su || 1, sv = o.sv || su, ao = o.ao || 0, v = new T.Vector3(), n = new T.Vector3();
      if (!g.boundingBox) g.computeBoundingBox(); const y0 = g.boundingBox.min.y, dy = (g.boundingBox.max.y - y0) || 1; N3.getNormalMatrix(M); col = col || BIANCO;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i); const k = 1 - ao * (1 - clamp((v.y - y0) / dy * (o.aoK || 1), 0, 1)); v.applyMatrix4(M); n.fromBufferAttribute(na, i).applyMatrix3(N3).normalize();
        const q = P(v.x, v.y, v.z); l.p.push(q[0], q[1], q[2]);
        if (tr) l.n.push(n.x * tr.c + n.z * tr.s, n.y, -n.x * tr.s + n.z * tr.c); else l.n.push(n.x, n.y, n.z);
        if (o.uvMondo) l.u.push((q[0] + q[1] * 0.5) / o.uvMondo, (q[2] + q[1] * 0.7) / o.uvMondo); else l.u.push(ua.getX(i) * su, ua.getY(i) * sv);
        l.c.push(col[0] * k, col[1] * k, col[2] * k);
      }
      if (g.index) { const ix = g.index; for (let i = 0; i < ix.count; i++) l.i.push(i0 + ix.getX(i)); } else for (let i = 0; i < pa.count; i++) l.i.push(i0 + i);
    };
    // maglia liscia: f(i, j) -> [x, y, z, u, v, r, g, b]; chiusa = l'ultima colonna tocca la prima
    C.maglia = (m, nu, nv, f, chiusa) => {
      const l = lotto(m), i0 = l.p.length / 3, W = nu + 1, pt = [], nn = new Float32Array(W * (nv + 1) * 3);
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i, j), w = P(q[0], q[1], q[2]); pt.push(w); l.p.push(w[0], w[1], w[2]); l.u.push(q[3], q[4]); l.c.push(q[5], q[6], q[7]); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W, A = pt[a], Bq = pt[b], D = pt[d], Cq = pt[c];
        const ux = Cq[0] - A[0], uy = Cq[1] - A[1], uz = Cq[2] - A[2], vx = D[0] - Bq[0], vy = D[1] - Bq[1], vz = D[2] - Bq[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        [a, b, c, d].forEach(q => { nn[q * 3] += nx; nn[q * 3 + 1] += ny; nn[q * 3 + 2] += nz; });
        l.i.push(i0 + a, i0 + b, i0 + c, i0 + a, i0 + c, i0 + d);
      }
      if (chiusa) for (let j = 0; j <= nv; j++) { const a = j * W, b = a + nu; for (let k = 0; k < 3; k++) { const s = nn[a * 3 + k] + nn[b * 3 + k]; nn[a * 3 + k] = s; nn[b * 3 + k] = s; } }
      for (let q = 0; q < W * (nv + 1); q++) { const k = 1 / (Math.hypot(nn[q * 3], nn[q * 3 + 1], nn[q * 3 + 2]) || 1); l.n.push(nn[q * 3] * k, nn[q * 3 + 1] * k, nn[q * 3 + 2] * k); }
    };
    C.chiudi = (scena, materiale) => {
      const out = [];
      Object.keys(L).forEach(k => {
        const l = L[k], g = new T.BufferGeometry(), nv = l.p.length / 3; if (!nv) return;
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(l.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(l.n), 3));
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(l.u), 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(l.c), 3));
        g.setIndex(new T.BufferAttribute(nv > 65535 ? new Uint32Array(l.i) : new Uint16Array(l.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
        const me = new T.Mesh(g, materiale(l.m)); me.name = 'fronte:' + k; me.matrixAutoUpdate = false; me.castShadow = false; me.receiveShadow = false;
        if (l.m === 'lontano') me.renderOrder = -5;
        scena.add(me); out.push(me);
      });
      return out;
    };
    return C;
  }
  // le quattro facce di una struttura a scatola: S(+z) N(-z) E(+x) O(-x)
  const FACCE = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const faccia = (s, k) => { const nx = FACCE[k][0], nz = FACCE[k][1]; return { cx: s.x + nx * s.w / 2, cz: s.z + nz * s.d / 2, nx, nz, L: nx ? s.d : s.w }; };

  /* ---------- materiali: leggeri, con la texture e il colore dei vertici ---------- */
  function materiali() {
    const fatti = {};
    return nome => {
      if (fatti[nome]) return fatti[nome];
      let m;
      if (nome === 'luce') m = new T.MeshBasicMaterial({ vertexColors: true });
      else if (nome === 'lontano') m = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
      else if (nome === 'liscio') m = new T.MeshLambertMaterial({ vertexColors: true });
      else if (nome === 'foglio') m = new T.MeshLambertMaterial({ map: TX.prendi('foglio'), vertexColors: true, alphaTest: 0.35, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      else m = new T.MeshLambertMaterial({ map: TX.prendi(nome), vertexColors: true, side: nome === 'tegole' || nome === 'lamiera' ? T.DoubleSide : T.FrontSide });
      m.name = 'fronte:' + nome; return (fatti[nome] = m);
    };
  }

  /* ---------- cielo: cupola con sfumatura, foschia all'orizzonte, sole e nuvole ---------- */
  function texCielo(ar) {
    const W = 1024, H = 512, [cv, x] = B.tela(W, H), n = TX.campi(), S = 512, im = x.createImageData(W, H), d = im.data, L = norma(ar.sole);
    const az0 = Math.atan2(L[2], -L[0]), el0 = Math.asin(L[1]), z = ar.zenit, nb = ar.nebbia, cs = ar.cSole;
    for (let y = 0, i = 0; y < H; y++) {
      const el = (1 - y / (H / 2)) * PI / 2, su = el > 0, e = Math.max(el, 0), kq = Math.pow(1 - e / (PI / 2), 2.2), ce = Math.cos(e), se = Math.sin(e);
      for (let xx = 0; xx < W; xx++, i += 4) {
        const az = xx / W * PI * 2; let r = mix(z[0], nb[0], kq), g = mix(z[1], nb[1], kq), b = mix(z[2], nb[2], kq);
        if (su) {
          // alone del sole
          const cd = Math.cos(az - az0) * ce * Math.cos(el0) + se * Math.sin(el0), al = Math.pow(Math.max(cd, 0), 24) * 0.55 + Math.pow(Math.max(cd, 0), 700) * 1.6 + Math.pow(Math.max(cd, 0), 3) * 0.12;
          r += cs[0] * al; g += cs[1] * al; b += cs[2] * al * 0.9;
          // nuvole su un piano alto
          const k = 0.6 / (se + 0.12), u = Math.cos(az) * ce * k, v = Math.sin(az) * ce * k, f = (a, c) => n.a[((((v * a + c) * S) | 0) & 511) * S + ((((u * a + c * 2) * S) | 0) & 511)];
          let dn = f(0.5, 0.1) * 0.65 + f(1.3, 0.4) * 0.35; const lum = f(0.5, 0.115) * 0.65 + f(1.3, 0.415) * 0.35;
          dn = clamp((dn - (1 - ar.nuvole) * 0.72) * 3.2, 0, 1) * clamp(se * 7, 0, 1);
          if (dn > 0) { const ch = clamp(0.9 + (dn - clamp((lum - (1 - ar.nuvole) * 0.72) * 3.2, 0, 1)) * 0.8 + al * 0.5, 0.62, 1.22), a = dn * 0.9; r = mix(r, mix(nb[0], cs[0], 0.5) * 1.08 * ch, a); g = mix(g, mix(nb[1], cs[1], 0.5) * 1.08 * ch, a); b = mix(b, mix(nb[2], cs[2] + 0.12, 0.5) * 1.08 * ch, a); }
        }
        d[i] = clamp(r * 255, 0, 255); d[i + 1] = clamp(g * 255, 0, 255); d[i + 2] = clamp(b * 255, 0, 255); d[i + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    const t = B.tex(cv); t.wrapS = T.RepeatWrapping; return t;
  }

  /* ---------- terreno: tre superfici vere mescolate da una mappa, piu' una mappa di ombre e macchie ---------- */
  function texTerreno(mp, ar, lista, leggera) {
    const big = mp.id === 'ultima', W = leggera ? 1024 : 2048, H = big ? W : W / 2, AX = mp.AX, AZ = mp.AZ, kx = W / (2 * AX), kz = H / (2 * AZ), R = RG.caso(91 + mp.id.length * 7 + (mp.seme || 0));
    const X = v => (v + AX) * kx, Z = v => (v + AZ) * kz, [ct, t] = B.tela(W, H), [cm, m] = B.tela(W, H), L = norma(ar.sole), ox = -L[0] / L[1], oz = -L[2] / L[1];
    t.fillStyle = '#808080'; t.fillRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'lighter';
    // chiazza morbida su un canale della maschera (r = seconda superficie, g = terza, b = acqua)
    const chiazza = (x, z, r, canale, forza) => { const g = m.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * kx), c = canale === 'r' ? '255,0,0' : canale === 'g' ? '0,255,0' : '0,0,255'; g.addColorStop(0, 'rgba(' + c + ',' + forza + ')'); g.addColorStop(0.6, 'rgba(' + c + ',' + forza * 0.8 + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); m.fillStyle = g; m.fillRect(X(x - r), Z(z - r), 2 * r * kx, 2 * r * kz); };
    const alone = (x, z, r, col, a) => { const g = t.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * kx); g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); t.fillStyle = g; t.fillRect(X(x - r), Z(z - r), 2 * r * kx, 2 * r * kz); };
    const libero = (x, z, r) => RG.liberoIn(lista, AX, AZ, x, z, r);
    // grandi chiazze chiare e scure: il terreno non e' mai tutto uguale
    for (let i = 0; i < (big ? 260 : 70); i++) alone((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 3 + R() * 7, R() < 0.5 ? '70,62,52' : '168,158,140', 0.1 + R() * 0.14);
    const cratere = (x, z, r) => { chiazza(x, z, r * 1.5, 'r', 1); alone(x, z, r * 1.7, '150,140,124', 0.5); alone(x, z, r, '34,30,28', 0.75); alone(x + r * 0.15, z + r * 0.1, r * 0.5, '14,12,12', 0.6); for (let k = 0; k < 14; k++) { const a = R() * PI * 2, d = r * (0.9 + R() * 1.4); t.fillStyle = 'rgba(46,40,36,' + (0.3 + R() * 0.4) + ')'; t.fillRect(X(x + Math.cos(a) * d), Z(z + Math.sin(a) * d), 2 + R() * 4, 2 + R() * 4); } };
    const pozza = (x, z, r) => { for (let k = 0; k < 4; k++) chiazza(x + (R() - 0.5) * r, z + (R() - 0.5) * r, r * (0.5 + R() * 0.5), 'b', 0.8); chiazza(x, z, r * 1.5, 'r', 0.7); alone(x, z, r * 1.6, '60,52,44', 0.4); };
    // tracce di ruote: due solchi paralleli lungo una curva
    const tracce = (pt, largo) => {
      [-1, 1].forEach(sg => { t.strokeStyle = 'rgba(40,34,28,.4)'; t.lineWidth = 0.32 * kx; t.lineCap = 'round'; t.lineJoin = 'round'; t.setLineDash([0.14 * kx, 0.07 * kx]); t.beginPath(); pt.forEach((p, i) => { const q = pt[Math.min(i + 1, pt.length - 1)], pr = pt[Math.max(i - 1, 0)], dx = q[0] - pr[0], dz = q[1] - pr[1], k = sg * largo / 2 / (Math.hypot(dx, dz) || 1), xx = X(p[0] - dz * k), zz = Z(p[1] + dx * k); i ? t.lineTo(xx, zz) : t.moveTo(xx, zz); }); t.stroke(); t.setLineDash([]); });
      m.strokeStyle = 'rgba(255,0,0,.55)'; m.lineWidth = (largo + 0.9) * kx; m.lineCap = 'round'; m.lineJoin = 'round'; m.beginPath(); pt.forEach((p, i) => i ? m.lineTo(X(p[0]), Z(p[1])) : m.moveTo(X(p[0]), Z(p[1]))); m.stroke();
    };
    if (mp.id === 'borgo') {
      // la strada d'asfalto che attraversa il borgo e la piazzetta al centro
      m.fillStyle = 'rgba(0,255,0,1)'; m.fillRect(0, Z(-3.3), W, 6.6 * kz); m.fillRect(X(-3.4), 0, 6.8 * kx, H);
      for (let i = 0; i < 260; i++) { const lungoX = R() < 0.65, u = (R() * 2 - 1) * (lungoX ? AX : AZ), sg = R() < 0.5 ? -1 : 1, r = 0.4 + R() * 1.1; m.globalCompositeOperation = R() < 0.6 ? 'lighter' : 'source-over'; const xx = lungoX ? u : sg * 3.4, zz = lungoX ? sg * 3.3 : u; if (m.globalCompositeOperation === 'lighter') chiazza(xx, zz, r, 'g', 0.9); else { m.fillStyle = '#000'; m.beginPath(); m.arc(X(xx), Z(zz), r * 0.7 * kx, 0, 7); m.fill(); } }
      m.globalCompositeOperation = 'lighter';
      t.fillStyle = 'rgba(214,206,184,.5)'; for (let u = -AX + 1; u < AX; u += 4.2) if (Math.abs(u) > 5) t.fillRect(X(u), Z(-0.08), 2 * kx * (0.6 + R() * 0.4), 0.16 * kz);
      t.strokeStyle = 'rgba(214,206,184,.35)'; t.lineWidth = 0.14 * kx; t.setLineDash([1.2 * kx, 0.5 * kx, 0.4 * kx, 0.9 * kx]); [-3.0, 3.0].forEach(z => { t.beginPath(); t.moveTo(0, Z(z)); t.lineTo(W, Z(z)); t.stroke(); }); t.setLineDash([]);
      [[-12, 0], [14, -1], [1.5, 9]].forEach(p => { t.fillStyle = 'rgba(50,48,46,.8)'; t.beginPath(); t.arc(X(p[0]), Z(p[1]), 0.42 * kx, 0, 7); t.fill(); t.strokeStyle = 'rgba(150,146,138,.6)'; t.lineWidth = 2; t.stroke(); t.strokeStyle = 'rgba(20,20,20,.6)'; for (let k = -2; k <= 2; k++) { t.beginPath(); t.moveTo(X(p[0] - 0.3), Z(p[1] + k * 0.13)); t.lineTo(X(p[0] + 0.3), Z(p[1] + k * 0.13)); t.stroke(); } });   // tombini
      [[-7, 1.2, 1.5], [9.5, -1, 1.2], [-21, -9, 1.3], [20, 11, 1.6], [4, -15, 1.1], [-2, 16, 1.2], [24, -3, 1.0]].forEach(c => { if (libero(c[0], c[1], 0.2)) cratere(c[0], c[1], c[2]); });
      [[5, 1.5, 1.3], [-17, -2, 1.1], [16, 7.5, 1.4], [-9, -11, 1.0], [11, -9, 0.9], [-25, 1, 1.2]].forEach(c => pozza(c[0], c[1], c[2]));
      tracce([[-30, -1.2], [-18, -1.6], [-9, -0.6], [-2, 1.4], [8, 1.2], [18, -0.4], [30, 0.6]], 1.5); tracce([[1.2, -20], [0.6, -12], [2.2, -5], [1, 3], [-1.6, 11], [-0.6, 20]], 1.5);
      for (let i = 0; i < 46; i++) chiazza((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 1 + R() * 2.2, 'r', 0.75);
      for (let i = 0; i < 22; i++) alone((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 0.6 + R() * 1.2, '20,18,18', 0.4);   // bruciature e olio
    } else if (mp.id === 'cava') {
      // piste dei camion e binari; la roccia affiora verso i bordi
      for (let i = 0; i < 60; i++) { const a = R() * PI * 2, d = 0.72 + R() * 0.3; chiazza(Math.cos(a) * AX * d, Math.sin(a) * AZ * d, 2 + R() * 4, 'g', 0.8); }
      for (let i = 0; i < 26; i++) chiazza((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 1.5 + R() * 3, 'g', 0.6);
      [-1, 1].forEach(sg => { const pt = []; for (let u = -AX; u <= AX; u += 1.5) pt.push([u, sg * (9 + Math.cos(u / 9) * 2)]); t.strokeStyle = 'rgba(52,46,40,.5)'; t.lineWidth = 2.6 * kx; t.beginPath(); pt.forEach((p, i) => i ? t.lineTo(X(p[0]), Z(p[1])) : t.moveTo(X(p[0]), Z(p[1]))); t.stroke(); });
      tracce([[-30, 3], [-20, 5.5], [-12, 2], [-5, -3], [4, -4.5], [14, -1], [22, -5], [30, -3]], 2.0); tracce([[-14, -20], [-12, -11], [-3, -3], [3, 4], [12, 11], [14, 20]], 2.0);
      alone(0, 0, 9, '26,20,30', 0.8); alone(0, 0, 4.5, '10,8,14', 0.7); chiazza(0, 0, 7, 'r', 1);
      for (let k = 0; k < 40; k++) { const a = R() * PI * 2, d = 3 + R() * 7; t.fillStyle = 'rgba(30,24,34,' + (0.3 + R() * 0.4) + ')'; t.beginPath(); t.ellipse(X(Math.cos(a) * d), Z(Math.sin(a) * d), 2 + R() * 5, 1 + R() * 2, a, 0, 7); t.fill(); }
      [[-17, 9, 1.6], [12, -12, 1.4], [22, 5, 1.8], [-24, -7, 1.3], [7, 14, 1.2]].forEach(c => pozza(c[0], c[1], c[2]));
      [[-11, 12, 1.2], [16, -6, 1.3], [24, 14, 1.1], [-22, -15, 1.2]].forEach(c => { if (libero(c[0], c[1], 0.2)) cratere(c[0], c[1], c[2]); });
      for (let i = 0; i < 40; i++) chiazza((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 1 + R() * 2.5, 'r', 0.7);
    } else {
      // valle: sentieri di terra tra i villaggi, piazzette di ghiaia
      const V = mp.villaggi || [];
      V.forEach((v, i) => { const w = V[(i + 1) % V.length], pt = []; for (let k = 0; k <= 12; k++) { const f = k / 12, bx = (v.x + w.x) / 2 + 8, bz = (v.z + w.z) / 2 - 8; pt.push([(1 - f) * (1 - f) * v.x + 2 * f * (1 - f) * bx + f * f * w.x, (1 - f) * (1 - f) * v.z + 2 * f * (1 - f) * bz + f * f * w.z]); } tracce(pt, 1.6); });
      V.forEach(v => { chiazza(v.x, v.z, 15, 'r', 0.9); chiazza(v.x, v.z, 9, 'g', 0.85); alone(v.x, v.z, 14, '150,140,120', 0.25); for (let k = 0; k < 3; k++) { const a = R() * 7, d = 4 + R() * 9; pozza(v.x + Math.cos(a) * d, v.z + Math.sin(a) * d, 0.8 + R() * 0.7); } for (let k = 0; k < 2; k++) { const a = R() * 7, d = 3 + R() * 10, cx = v.x + Math.cos(a) * d, cz = v.z + Math.sin(a) * d; if (libero(cx, cz, 0.2)) cratere(cx, cz, 0.9 + R() * 0.6); } });
      for (let i = 0; i < 240; i++) chiazza((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 1 + R() * 3, 'r', 0.5 + R() * 0.3);
      for (let i = 0; i < 160; i++) alone((R() * 2 - 1) * AX, (R() * 2 - 1) * AZ, 2 + R() * 5, R() < 0.5 ? '150,150,90' : '50,70,40', 0.16);
    }
    // ombre: sporco ai piedi di ogni struttura e l'ombra lunga del sole (disegnate piccole e ingrandite: vengono morbide)
    const q = 4, [co, o] = B.tela(W / q, H / q), ax = v => X(v) / q, az = v => Z(v) / q;
    o.fillStyle = '#000';
    lista.forEach(s => {
      const hh = s.h + (s.tipo === 'casa' ? 0.7 : s.tipo === 'torre' ? 1 : 0), dx = ox * hh, dz = oz * hh;
      if (s.t === 'b') {
        const c = [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]];
        for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; o.beginPath(); o.moveTo(ax(a[0]), az(a[1])); o.lineTo(ax(b[0]), az(b[1])); o.lineTo(ax(b[0] + dx), az(b[1] + dz)); o.lineTo(ax(a[0] + dx), az(a[1] + dz)); o.fill(); }
        o.fillRect(ax(s.x0 + dx), az(s.z0 + dz), (s.x1 - s.x0) * kx / q, (s.z1 - s.z0) * kz / q);
      } else if (s.tipo === 'albero') {
        o.lineWidth = s.r * 1.2 * kx / q; o.beginPath(); o.moveTo(ax(s.x), az(s.z)); o.lineTo(ax(s.x + dx * 0.5), az(s.z + dz * 0.5)); o.stroke();
        for (let k = 0; k < 5; k++) { o.beginPath(); o.arc(ax(s.x + dx * (0.5 + k * 0.1) + (h(s.i, k) - 0.5) * 1.6), az(s.z + dz * (0.5 + k * 0.1) + (h(s.i, k + 5) - 0.5) * 1.6), (1.0 + h(s.i, k + 9) * 0.6) * kx / q, 0, 7); o.fill(); }
      } else if (s.tipo === 'lampione') { o.lineWidth = Math.max(1, 0.2 * kx / q); o.beginPath(); o.moveTo(ax(s.x), az(s.z)); o.lineTo(ax(s.x + dx), az(s.z + dz)); o.stroke(); }
      else { const n = 6; for (let k = 0; k <= n; k++) { const f = k / n, r = s.r * (s.tipo === 'roccia' ? 1.05 - f * 0.55 : 1); o.beginPath(); o.arc(ax(s.x + dx * f * 0.8), az(s.z + dz * f * 0.8), Math.max(1, r * kx / q), 0, 7); o.fill(); } }
    });
    t.save(); t.globalAlpha = 0.5; t.imageSmoothingEnabled = true; t.drawImage(co, 0, 0, W, H); t.restore();
    // sporco di contatto: un bordo scuro stretto attorno a ogni pianta
    o.clearRect(0, 0, W / q, H / q);
    lista.forEach(s => { const e = 0.3; if (s.t === 'b') o.fillRect(ax(s.x0 - e), az(s.z0 - e), (s.x1 - s.x0 + 2 * e) * kx / q, (s.z1 - s.z0 + 2 * e) * kz / q); else { o.beginPath(); o.arc(ax(s.x), az(s.z), Math.max(1, (s.r + e) * kx / q), 0, 7); o.fill(); } });
    t.save(); t.globalAlpha = 0.34; t.drawImage(co, 0, 0, W, H); t.restore();
    // fuori dal campo: bordo neutro (i colori del bordo si allungano fino all'orizzonte)
    const bordo = mp.id === 'borgo' ? '#ff0000' : mp.id === 'cava' ? '#00ff00' : '#000000';
    m.globalCompositeOperation = 'source-over'; m.fillStyle = bordo; m.fillRect(0, 0, W, 3); m.fillRect(0, H - 3, W, 3); m.fillRect(0, 0, 3, H); m.fillRect(W - 3, 0, 3, H);
    t.fillStyle = mp.id === 'ultima' ? '#7c7c7c' : '#747474'; t.fillRect(0, 0, W, 3); t.fillRect(0, H - 3, W, 3); t.fillRect(0, 0, 3, H); t.fillRect(W - 3, 0, 3, H);
    const tt = B.tex(ct), tm = B.tex(cm); tt.anisotropy = 2; tm.anisotropy = 2; return { tinta: tt, maschera: tm };
  }
  function matTerreno(mp, ar, tx) {
    const m = new T.MeshLambertMaterial({ map: TX.prendi(ar.base[0]) }); m.name = 'fronte:terreno';
    const U = { tB: { value: TX.prendi(ar.base[1]) }, tC: { value: TX.prendi(ar.base[2]) }, tTinta: { value: tx.tinta }, tMaschera: { value: tx.maschera },
      uCampo: { value: new T.Vector2(0.5 / mp.AX, 0.5 / mp.AZ) }, uPasso: { value: new T.Vector3(1 / ar.passo[0], 1 / ar.passo[1], 1 / ar.passo[2]) }, uCielo: { value: new T.Vector3(mix(ar.zenit[0], ar.nebbia[0], 0.6), mix(ar.zenit[1], ar.nebbia[1], 0.6), mix(ar.zenit[2], ar.nebbia[2], 0.6)) } };
    m.userData.uniformi = U;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPosM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosM = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPosM;\nuniform sampler2D tB;\nuniform sampler2D tC;\nuniform sampler2D tTinta;\nuniform sampler2D tMaschera;\nuniform vec2 uCampo;\nuniform vec3 uPasso;\nuniform vec3 uCielo;')
        .replace('#include <map_fragment>', [
          'vec2 pm = vPosM.xz;',
          'vec2 um = clamp(vec2(pm.x * uCampo.x + 0.5, 0.5 - pm.y * uCampo.y), 0.001, 0.999);',
          'vec3 mk = texture2D(tMaschera, um).rgb;',
          'vec3 ca = texture2D(map, pm * uPasso.x).rgb;',
          'vec3 cb = texture2D(tB, pm * uPasso.y).rgb;',
          'vec3 cc = texture2D(tC, pm * uPasso.z).rgb;',
          'float rot = (ca.g - 0.42) * 1.4;',
          'float kb = smoothstep(0.38, 0.62, mk.r + rot * mk.r * (1.0 - mk.r) * 4.0);',
          'float kc = smoothstep(0.38, 0.62, mk.g + rot * mk.g * (1.0 - mk.g) * 4.0);',
          'vec3 ct = mix(mix(ca, cc, kc), cb, kb) * texture2D(tTinta, um).rgb * 2.0;',
          'float acqua = smoothstep(0.42, 0.56, mk.b + rot * 0.12);',
          'vec3 vv = normalize(cameraPosition - vPosM);',
          'float fr = pow(1.0 - max(vv.y, 0.0), 3.0);',
          'ct *= 0.8 + 0.42 * texture2D(tB, pm * 0.011).g;',
          'ct = mix(ct, mix(ct * 0.3, uCielo * 0.8, 0.08 + 0.7 * fr), acqua);',
          'diffuseColor.rgb *= ct;'
        ].join('\n'));
    };
    return m;
  }

  /* ---------- lontano: colline nella foschia, tutto intorno ---------- */
  function colline(C, ar, R, r0, r1, alt, colore, seme) {
    const nu = 80, nv = 4, nb = ar.nebbia, prof = [0, 0.55, 1, 0.8, 0.35];
    const onda = a => 0.55 + 0.25 * Math.sin(a * 3 + seme) + 0.2 * Math.sin(a * 7 + seme * 2.3) + 0.14 * Math.sin(a * 13 + seme * 5.1) + 0.08 * Math.sin(a * 29 + seme);
    C.maglia('lontano', nu, nv, (i, j) => {
      const a = i / nu * PI * 2, f = j / nv, r = mix(r0, r1, f) * (1 + 0.06 * Math.sin(a * 5 + seme)), y = prof[j] * alt * onda(a + j * 0.13) - 3, k = clamp(0.5 + f * 0.25 - prof[j] * 0.1 + 0.1 * Math.sin(a * 17 + j), 0, 1), c = verso(colore, nb, k);
      return [-Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, c[0] * (0.92 + prof[j] * 0.1), c[1] * (0.92 + prof[j] * 0.1), c[2] * (0.92 + prof[j] * 0.1)];
    }, true);
  }

  /* minimappa vista dall'alto (per l'HUD): sfondo e strutture */
  function minimappa(mp, S) {
    const [cv, x] = B.tela(S, S), k = S / (2 * Math.max(mp.AX, mp.AZ)), ox = S / 2, oz = S / 2;
    x.fillStyle = mp.id === 'borgo' ? '#8d8676' : mp.id === 'cava' ? '#9a8566' : '#6f8452'; x.fillRect(0, 0, S, S);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, S, oz - mp.AZ * k); x.fillRect(0, oz + mp.AZ * k, S, S); x.fillRect(0, 0, ox - mp.AX * k, S); x.fillRect(ox + mp.AX * k, 0, S, S);
    (RG.strutture(mp)).forEach(s => {
      x.fillStyle = s.tipo === 'albero' ? '#46703f' : s.h > 2.2 ? '#3d3a40' : '#6d6870';
      if (s.t === 'b') x.fillRect(ox + s.x0 * k, oz + s.z0 * k, (s.x1 - s.x0) * k, (s.z1 - s.z0) * k);
      else { x.beginPath(); x.arc(ox + s.x * k, oz + s.z * k, Math.max(1, s.r * k), 0, 7); x.fill(); }
    });
    return { cv, k, ox, oz };
  }

  /* ---------- (vecchio) pezzi a tinta unita, in attesa di essere rifatti ---------- */
  let GEOV = null;
  function geoV() {
    if (GEOV) return GEOV;
    const tetto = new T.BufferGeometry();
    const v = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5];
    const idx = [0, 2, 1, 3, 4, 5, 0, 3, 5, 0, 5, 2, 1, 2, 5, 1, 5, 4, 0, 1, 4, 0, 4, 3];
    const pos = []; idx.forEach(i => pos.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]));
    tetto.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); tetto.computeVertexNormals();
    const pir = new T.ConeGeometry(0.7071, 1, 4, 1); pir.rotateY(PI / 4); pir.translate(0, 0.5, 0);
    const cil = new T.CylinderGeometry(0.5, 0.5, 1, 14); cil.translate(0, 0.5, 0);
    const cono = new T.ConeGeometry(0.5, 1, 8); cono.translate(0, 0.5, 0);
    const box = new T.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const ruota = new T.CylinderGeometry(0.5, 0.5, 1, 14); ruota.rotateZ(PI / 2);
    const roccia = new T.IcosahedronGeometry(0.5, 1); roccia.translate(0, 0.35, 0);
    const p = roccia.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.82 + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.3; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } roccia.computeVertexNormals();
    const sfera = new T.SphereGeometry(0.5, 12, 9); sfera.translate(0, 0.5, 0);
    return (GEOV = { box, cil, cono, tetto, pir, ruota, roccia, sfera });
  }
  function lotti() {
    const L = {}, mt = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
    const add = (g, m, x, y, z, sx, sy, sz, ry, colore, rx, rz) => { const k = g + '|' + m; (L[k] = L[k] || { g, m, l: [] }).l.push([x, y, z, sx, sy, sz, ry || 0, colore, rx || 0, rz || 0]); };
    add.chiudi = scena => {
      const G = geoV(), out = [];
      const MAT = { toon: () => new T.MeshLambertMaterial({ color: 0xffffff }), luce: () => new T.MeshBasicMaterial({ color: 0xffffff }), vetro: () => new T.MeshLambertMaterial({ color: 0xffffff, emissive: new T.Color('#2a3550'), emissiveIntensity: 0.5 }) };
      Object.keys(L).forEach(k => {
        const lo = L[k], n = lo.l.length, im = new T.InstancedMesh(G[lo.g], MAT[lo.m](), n);
        lo.l.forEach((p, i) => { pv.set(p[0], p[1], p[2]); sv.set(p[3], p[4], p[5]); e.set(p[8], p[6], p[9], 'YXZ'); q.setFromEuler(e); mt.compose(pv, q, sv); im.setMatrixAt(i, mt); im.setColorAt(i, col.set(p[7])); });
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; scena.add(im); out.push(im);
      });
      return out;
    };
    return add;
  }
  const PIETRA = ['#e3d2b4', '#d9c3a1', '#cdb594', '#e8dcc4', '#d4bc98'], TEGOLE = ['#b9573f', '#a84b39', '#c46a48', '#9c4a3a'];
  const LEGNO = '#9a6a3e', LEGNO_S = '#6b4326', FERRO = '#4c5058';
  function finestreV(add, s, y, lato, salta) {
    const lungo = lato === 'z' ? s.w : s.d, n = Math.max(1, Math.floor(lungo / 2.6));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n - 0.5; if (salta && Math.abs(u) < 0.18) continue;
      [-1, 1].forEach(sg => {
        if (lato === 'z') { const x = s.x + u * s.w, z = sg > 0 ? s.z1 : s.z0; add('box', 'toon', x, y - 0.55, z, 1.0, 1.1, 0.1, 0, '#f4ecdf'); add('box', 'vetro', x, y - 0.47, z + sg * 0.04, 0.78, 0.94, 0.08, 0, '#3f5277'); }
        else { const z = s.z + u * s.d, x = sg > 0 ? s.x1 : s.x0; add('box', 'toon', x, y - 0.55, z, 0.1, 1.1, 1.0, 0, '#f4ecdf'); add('box', 'vetro', x + sg * 0.04, y - 0.47, z, 0.08, 0.94, 0.78, 0, '#3f5277'); }
      });
    }
  }
  const VECCHIE = {
    casa(add, s) {
      const c = pick(PIETRA, s.i), lungoZ = s.d > s.w;
      add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, 0, c);
      add('box', 'toon', s.x, 0, s.z, s.w + 0.12, 0.5, s.d + 0.12, 0, '#8f7a62');
      add('box', 'toon', s.x, s.h - 0.05, s.z, s.w + 0.5, 0.18, s.d + 0.5, 0, '#f1e6d2');
      add('tetto', 'toon', s.x, s.h + 0.1, s.z, (lungoZ ? s.w : s.d) + 0.6, 1.4 + Math.min(s.w, s.d) * 0.12, (lungoZ ? s.d : s.w) + 0.6, lungoZ ? 0 : PI / 2, pick(TEGOLE, s.i, 2));
      add('box', 'toon', s.x + s.w * 0.25, s.h + 0.4, s.z + s.d * 0.15, 0.6, 1.5, 0.6, 0, '#8f7a62');
      add('box', 'toon', s.x, 0, s.z1 + 0.03, 1.15, 2.15, 0.14, 0, LEGNO_S);
      add('box', 'toon', s.x, 0, s.z0 - 0.03, 1.15, 2.15, 0.14, 0, LEGNO_S);
      finestreV(add, s, s.h * 0.68 + 0.4, 'z', true); finestreV(add, s, s.h * 0.68 + 0.4, 'x', false);
      if (s.h > 4.8) finestreV(add, s, 2.2, 'x', false);
    },
    torre(add, s) {
      const c = pick(PIETRA, s.i);
      add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, 0, c);
      add('box', 'toon', s.x, 0, s.z, s.w + 0.2, 0.7, s.d + 0.2, 0, '#8f7a62');
      add('box', 'toon', s.x, s.h - 0.25, s.z, s.w + 0.4, 0.3, s.d + 0.4, 0, '#f1e6d2');
      add('pir', 'toon', s.x, s.h, s.z, s.w + 0.7, Math.max(2, s.w * 0.9), s.d + 0.7, 0, pick(TEGOLE, s.i, 3));
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([a, b]) => {
        add('box', 'luce', s.x + a * (s.w / 2 + 0.02), s.h - 2.2, s.z + b * (s.d / 2 + 0.02), a ? 0.08 : 0.9, 1.3, b ? 0.08 : 0.9, 0, '#2a2030');
        add('cil', 'toon', s.x + a * (s.w / 2), s.h - 4.2, s.z + b * (s.d / 2), 0.95, 0.06, 0.95, a ? a * PI / 2 : (b > 0 ? 0 : PI), '#3a3040', PI / 2);
        add('cil', 'toon', s.x + a * (s.w / 2 + 0.03), s.h - 4.2, s.z + b * (s.d / 2 + 0.03), 0.8, 0.05, 0.8, a ? a * PI / 2 : (b > 0 ? 0 : PI), '#efe6d2', PI / 2);
      });
      add('box', 'toon', s.x, 0, s.z1 + 0.03, 1.1, 2.2, 0.14, 0, LEGNO_S);
    },
    muro(add, s) { add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, 0, pick(PIETRA, s.i, 4)); add('box', 'toon', s.x, s.h, s.z, s.w + 0.14, 0.14, s.d + 0.14, 0, '#f1e6d2'); },
    muretto(add, s) { add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, 0, pick(PIETRA, s.i, 5)); add('box', 'toon', s.x, s.h, s.z, s.w + 0.16, 0.12, s.d + 0.16, 0, '#efe2c8'); },
    carro(add, s) {
      const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, ry = lx ? 0 : PI / 2;
      const P = (u, v) => lx ? [s.x + u, s.z + v] : [s.x + v, s.z + u];
      add('box', 'toon', s.x, 0.62, s.z, s.w, 0.5, s.d, 0, LEGNO);
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => { const p = P(a * (L / 2 - 0.5), b * (W / 2 + 0.05)); add('ruota', 'toon', p[0], 0.55, p[1], 0.18, 1.1, 1.1, ry, LEGNO_S); });
      for (let k = 0; k < 3; k++) { const p = P((k - 1) * L * 0.28, 0); add('sfera', 'toon', p[0], 1.05, p[1], L * 0.3, 0.6, W * 0.7, ry, k % 2 ? '#d8c08a' : '#e6cf96'); }
    },
    bancarella(add, s) {
      add('box', 'toon', s.x, 0, s.z, s.w, 1.0, s.d, 0, LEGNO);
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => add('box', 'toon', s.x + a * (s.w / 2 - 0.08), 0, s.z + b * (s.d / 2 - 0.08), 0.1, 2.35, 0.1, 0, LEGNO_S));
      const n = 5, c1 = pick(['#d94a4a', '#3f8cff', '#2fae6e', '#e8a93a'], s.i);
      for (let k = 0; k < n; k++) { const lx = s.w >= s.d; const u = (k + 0.5) / n - 0.5; add('box', 'toon', s.x + (lx ? u * (s.w + 0.4) : 0), 2.3, s.z + (lx ? 0 : u * (s.d + 0.4)), lx ? (s.w + 0.4) / n : s.w + 0.5, 0.12, lx ? s.d + 0.5 : (s.d + 0.4) / n, 0, k % 2 ? '#fff6e6' : c1); }
      for (let k = 0; k < 4; k++) add('sfera', 'toon', s.x + (h(s.i, k) - 0.5) * s.w * 0.7, 1.0, s.z + (h(s.i, k + 9) - 0.5) * s.d * 0.6, 0.32, 0.28, 0.32, 0, pick(['#e8613a', '#f2c040', '#8cc152', '#d94a7a'], s.i, k));
    },
    cassa(add, s) { add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, h(s.i) * 0.3, '#b8834a'); add('box', 'toon', s.x, s.h * 0.15, s.z, s.w + 0.04, 0.1, s.d + 0.04, h(s.i) * 0.3, '#7a5230'); add('box', 'toon', s.x, s.h * 0.78, s.z, s.w + 0.04, 0.1, s.d + 0.04, h(s.i) * 0.3, '#7a5230'); },
    casse(add, s) {
      add('box', 'toon', s.x, 0, s.z, s.w, s.h * 0.55, s.d, 0, '#b8834a'); add('box', 'toon', s.x, s.h * 0.27, s.z, s.w + 0.04, 0.1, s.d + 0.04, 0, '#7a5230');
      add('box', 'toon', s.x + 0.1, s.h * 0.55, s.z - 0.05, s.w * 0.8, s.h * 0.45, s.d * 0.8, 0.4, '#c69356'); add('box', 'toon', s.x + 0.1, s.h * 0.75, s.z - 0.05, s.w * 0.82, 0.08, s.d * 0.82, 0.4, '#7a5230');
    },
    botte(add, s) { add('cil', 'toon', s.x, 0, s.z, s.r * 2, s.h, s.r * 2, 0, '#9a6236'); [0.18, 0.82].forEach(f => add('cil', 'toon', s.x, s.h * f - 0.04, s.z, s.r * 2.06, 0.08, s.r * 2.06, 0, '#3a3540')); },
    albero(add, s) {
      add('cil', 'toon', s.x, 0, s.z, s.r * 1.4, s.h * 0.45, s.r * 1.4, 0, '#7a4e2e');
      const pino = h(s.i, 7) < 0.4, v = ['#4d9a4f', '#5aa957', '#3f8a46', '#68b25d'];
      if (pino) { for (let k = 0; k < 3; k++) add('cono', 'toon', s.x, s.h * (0.3 + k * 0.2), s.z, 3.2 - k * 0.8, s.h * 0.38, 3.2 - k * 0.8, 0, pick(v, s.i, k)); }
      else { add('sfera', 'toon', s.x, s.h * 0.38, s.z, 3.4, 2.8, 3.4, 0, pick(v, s.i)); add('sfera', 'toon', s.x + 0.5, s.h * 0.58, s.z - 0.3, 2.5, 2.2, 2.5, 0, pick(v, s.i, 1)); add('sfera', 'toon', s.x - 0.6, s.h * 0.5, s.z + 0.5, 2.0, 1.8, 2.0, 0, pick(v, s.i, 2)); }
    },
    lampione(add, s) { add('cil', 'toon', s.x, 0, s.z, 0.18, s.h, 0.18, 0, '#2c2431'); add('cil', 'toon', s.x, 0, s.z, 0.5, 0.3, 0.5, 0, '#2c2431'); add('box', 'luce', s.x, s.h - 0.15, s.z, 0.42, 0.5, 0.42, 0, '#ffe2a0'); add('pir', 'toon', s.x, s.h + 0.35, s.z, 0.6, 0.35, 0.6, 0, '#2c2431'); },
    roccia(add, s) { add('roccia', 'toon', s.x, -0.15, s.z, s.r * 2.2, s.h * 1.25, s.r * 2.2, h(s.i) * 6, pick(['#9a8a7a', '#8b7d70', '#a8998a', '#7f7468'], s.i)); if (s.r > 1.5) add('roccia', 'toon', s.x + s.r * 0.6, -0.1, s.z - s.r * 0.4, s.r * 1.1, s.h * 0.6, s.r * 1.1, h(s.i, 2) * 6, '#8b7d70'); },
    capanno(add, s) {
      add('box', 'toon', s.x, 0, s.z, s.w, s.h, s.d, 0, '#a07446');
      for (let k = 0; k < 5; k++) add('box', 'toon', s.x, 0.35 + k * 0.65, s.z1 + 0.02, s.w, 0.06, 0.05, 0, '#7a5230');
      add('box', 'toon', s.x, s.h - 0.1, s.z, s.w + 0.6, 0.18, s.d + 0.8, 0, '#5d5a62', 0.12);
      add('box', 'toon', s.x, 0, s.z1 + 0.04, 1.1, 2.1, 0.1, 0, LEGNO_S);
      add('box', 'luce', s.x + s.w * 0.3, s.h - 1.1, s.z1 + 0.05, 0.8, 0.6, 0.05, 0, '#ffd27a');
    },
    silo(add, s) {
      add('cil', 'toon', s.x, 0, s.z, s.w * 1.04, s.h, s.d * 1.04, 0, '#8a9097'); add('cono', 'toon', s.x, s.h, s.z, s.w * 1.1, 1.4, s.d * 1.1, 0, '#6d737b');
      for (let k = 1; k < 5; k++) add('cil', 'toon', s.x, s.h * k / 5, s.z, s.w * 1.08, 0.1, s.d * 1.08, 0, '#5d6269');
      [-0.22, 0.22].forEach(o => add('box', 'toon', s.x + o, 0, s.z1 + 0.12, 0.05, s.h, 0.05, 0, '#3a3540')); for (let y = 0.4; y < s.h; y += 0.45) add('box', 'toon', s.x, y, s.z1 + 0.12, 0.44, 0.04, 0.04, 0, '#3a3540');
    },
    carrello(add, s) {
      add('box', 'toon', s.x, 0.3, s.z, s.w, s.h - 0.3, s.d, 0, '#8a5a3a'); add('box', 'toon', s.x, s.h - 0.08, s.z, s.w + 0.08, 0.1, s.d + 0.08, 0, '#4c5058');
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => add('ruota', 'toon', s.x + a * (s.w / 2 + 0.02), 0.22, s.z + b * (s.d / 2 - 0.35), 0.1, 0.44, 0.44, 0, FERRO));
      for (let k = 0; k < 4; k++) add('roccia', 'luce', s.x + (h(s.i, k) - 0.5) * s.w * 0.6, s.h - 0.25, s.z + (h(s.i, k + 3) - 0.5) * s.d * 0.6, 0.35, 0.35, 0.35, k, '#7fe8ff');
    },
    impalcatura(add, s) {
      const lx = s.w >= s.d, L = lx ? s.w : s.d, n = Math.round(L / 1.3);
      for (let k = 0; k <= n; k++) { const u = k / n - 0.5; add('box', 'toon', s.x + (lx ? u * L : 0), 0, s.z + (lx ? 0 : u * L), 0.14, s.h + 0.4, 0.14, 0, LEGNO_S); }
      for (let y = 0.2; y < s.h; y += 0.36) add('box', 'toon', s.x, y, s.z, lx ? s.w : s.w * 0.7, 0.3, lx ? s.d * 0.7 : s.d, 0, h(s.i, y * 10) < 0.5 ? '#b8834a' : '#a87542');
    },
    cristallo(add, s) {
      add('roccia', 'toon', s.x, -0.1, s.z, s.r * 2.2, 0.8, s.r * 2.2, 0, '#5a5068');
      for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + h(s.i, k); add('cono', 'luce', s.x + Math.cos(a) * s.r * 0.35, 0.1, s.z + Math.sin(a) * s.r * 0.35, 0.36, s.h * (0.6 + h(s.i, k + 2) * 0.4), 0.36, a, k % 2 ? '#8af0ff' : '#c6a6ff', Math.cos(a) * 0.35, Math.sin(a) * 0.35); }
    },
    sacchi(add, s) {
      const lx = s.w >= s.d, L = lx ? s.w : s.d, n = Math.round(L / 0.7);
      for (let r = 0; r < 3; r++) for (let k = 0; k < n - (r % 2); k++) { const u = (k + 0.5 + (r % 2) * 0.5) / n - 0.5; add('sfera', 'toon', s.x + (lx ? u * L : 0), r * 0.32, s.z + (lx ? 0 : u * L), lx ? 0.78 : s.w * 1.05, 0.4, lx ? s.d * 1.05 : 0.78, 0, pick(['#c9b07a', '#bba06c', '#d3bd88'], s.i, r * 10 + k)); }
    },
    frammento(add, s) {
      add('cil', 'toon', s.x, -0.05, s.z, s.r * 3.4, 0.1, s.r * 3.4, 0, '#6a5240');
      add('roccia', 'toon', s.x, -0.2, s.z, s.r * 2.1, s.h * 1.6, s.r * 2.1, 0.7, '#3a3346');
      for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2; add('roccia', 'luce', s.x + Math.cos(a) * s.r * 0.7, 0.2 + h(s.i, k) * s.h * 0.8, s.z + Math.sin(a) * s.r * 0.7, 0.5, 0.7, 0.5, a, k % 2 ? '#ffe9a8' : '#9fe9ff'); }
      add('sfera', 'luce', s.x, s.h * 0.95, s.z, 0.9, 0.9, 0.9, 0, '#fff4c8');
    }
  };

  const RICETTE = {};
  const FASE = 3;
  /* ---------- edifici: muri veri (intonaco scrostato, mattoni, cemento), finestre, porte, danni, tetti ---------- */
  const INTONACI = [[1.0, 0.96, 0.88], [1.0, 0.9, 0.72], [1.0, 0.88, 0.8], [0.9, 0.93, 0.88], [1.05, 1.04, 1.0], [0.86, 0.9, 0.95], [0.98, 0.84, 0.66], [0.92, 0.9, 0.86]];
  const SCURO = [0.2, 0.2, 0.21], RUGGINE = [0.62, 0.38, 0.24];
  // pezzo che sporge da una faccia (davanzale, grondaia, condizionatore): u lungo il muro, sp = quanto esce
  function sporge(C, m, f, u, y0, lw, hh, sp, o) { const rx = f.nz, rz = -f.nx; C.box(m, f.cx + rx * u + f.nx * sp / 2, y0, f.cz + rz * u + f.nz * sp / 2, f.nx ? sp : lw, hh, f.nx ? lw : sp, o); }
  function finestre(C, s, porte) {
    const piani = s.h >= 4.4 ? (s.h >= 7.5 ? 3 : 2) : 1, hp = s.h / piani;
    for (let k = 0; k < 4; k++) {
      const f = faccia(s, k), n = Math.max(1, Math.floor(f.L / 2.5)), porta = porte && k < 2;
      for (let p = 0; p < piani; p++) for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) / n - 0.5) * f.L, id = s.i * 31 + k * 7 + p * 3 + j, y0 = p * hp + (p ? 0.85 : 1.05), r = h(id, 1);
        if ((porta && p === 0 && Math.abs(u) < 1.0) || y0 + 1.5 > s.h - 0.1 || h(id, 2) < 0.08) continue;
        C.decal(r < 0.3 ? 'finestra1' : r < 0.52 ? 'finestra2' : r < 0.76 ? 'finestra3' : 'finestra0', f.cx, f.cz, f.nx, f.nz, u, y0, 1.0, 1.4, 0.03);
        if (s.lontano) continue;
        sporge(C, 'cemento', f, u, y0 - 0.07, 1.16, 0.08, 0.15, { c: [0.86, 0.84, 0.8], ao: 0.3, sotto: true });
        if (h(id, 3) < 0.18 && p > 0) sporge(C, 'metallo', f, u + 0.2, y0 - 0.75, 0.75, 0.5, 0.32, { c: [0.8, 0.8, 0.78], ao: 0.4, sotto: true });   // condizionatore
      }
      if (porta && !s.lontano) { C.decal(pick(['porta0', 'porta1', 'porta2', 'porta0'], s.i, k), f.cx, f.cz, f.nx, f.nz, 0, 0, 1.2, 2.25, 0.03); sporge(C, 'cemento', f, 0, 0, 1.5, 0.12, 0.4, { c: [0.8, 0.78, 0.74], ao: 0.3 }); }
      if (s.lontano && h(s.i, 20 + k) > 0.3) continue;
      // danni: buco di granata, crepe, raffiche
      if (h(s.i, 20 + k) < 0.4 && s.h > 3.5) { const lato = f.L / 2 - 1.1, u = (h(s.i, 30 + k) * 2 - 1) * Math.max(0, lato), y = 1.4 + h(s.i, 40 + k) * Math.max(0, s.h - 3.4); C.decal('buco', f.cx, f.cz, f.nx, f.nz, u, y, 1.7, 1.7, 0.05); }
      if (h(s.i, 50 + k) < 0.6) C.decal('crepe', f.cx, f.cz, f.nx, f.nz, (h(s.i, 51 + k) - 0.5) * (f.L - 1.4), s.h - 2.4 - h(s.i, 52 + k) * Math.max(0, s.h - 3.2), 1.3, 2.2, 0.035, [0.9, 0.9, 0.9]);
      for (let j = 0; j < 2; j++) if (h(s.i, 60 + k * 3 + j) < 0.55) C.decal('fori', f.cx, f.cz, f.nx, f.nz, (h(s.i, 61 + k * 5 + j) - 0.5) * (f.L - 1.2), 0.7 + h(s.i, 63 + k + j) * 1.3, 1.0, 1.0, 0.04);
      if (h(s.i, 70 + k) < 0.5) { const lato = h(s.i, 71 + k) < 0.5 ? -1 : 1; sporge(C, 'metallo', f, lato * (f.L / 2 - 0.22), 0.1, 0.09, s.h - 0.3, 0.09, { c: [0.45, 0.42, 0.4], ao: 0.2, t: 1 }); }   // pluviale
    }
  }
  // tetto a due falde (colmo lungo il lato lungo), con i triangoli del timpano
  function tettoFalde(C, s, m, tinta, cMuro, mMuro) {
    const lungoZ = s.d > s.w, W = lungoZ ? s.w : s.d, D = lungoZ ? s.d : s.w, rh = 1.3 + W * 0.13, sb = 0.38, xe = W / 2 + sb, ye = s.h - rh * sb / (W / 2), yr = s.h + rh, De = D / 2 + sb, t = 2.2, sl = Math.hypot(xe, yr - ye) / t;
    C.porta(s.x, s.z, lungoZ ? 0 : PI / 2);
    const scuro = per(tinta, 0.82);
    C.quad(m, [xe, ye, De], [xe, ye, -De], [0, yr, -De], [0, yr, De], [0, 0, 2 * De / t, sl], scuro, tinta);
    C.quad(m, [-xe, ye, -De], [-xe, ye, De], [0, yr, De], [0, yr, -De], [0.37, 0, 0.37 + 2 * De / t, sl], scuro, tinta);
    const tm = mMuro === 'mattoni' ? 2.4 : 4;
    [1, -1].forEach(sg => { const a = [-sg * W / 2, s.h, sg * D / 2], b = [sg * W / 2, s.h, sg * D / 2], c = [0, yr - 0.06, sg * D / 2]; C.tri(mMuro, a, b, c, [0, s.h / tm], [W / tm, s.h / tm], [W / 2 / tm, (yr) / tm], cMuro); });
    C.box('cemento', 0, yr - 0.1, 0, 0.3, 0.16, 2 * De, { c: per(tinta, 0.9), ao: 0, t: 1.5 });   // colmo
    C.porta();
    return yr;
  }
  RICETTE.casa = (C, s) => {
    const v = h(s.i, 11), tipo = v < 0.5 ? 0 : v < 0.8 ? 1 : 2, mat = h(s.i, 12) < 0.16 ? 'mattoni' : tipo === 1 && h(s.i, 13) < 0.45 ? 'cemento' : 'intonaco';
    const tinta = mat === 'intonaco' ? pick(INTONACI, s.i, 3) : mat === 'mattoni' ? [1, 0.96, 0.92] : [0.96, 0.95, 0.92];
    C.box(mat, s.x, 0, s.z, s.w, s.h, s.d, { c: tinta, t: mat === 'mattoni' ? 2.4 : 4, ao: 0.32, no: 'T' });
    C.box('cemento', s.x, 0, s.z, s.w + 0.14, 0.45 + h(s.i, 4) * 0.3, s.d + 0.14, { c: [0.72, 0.7, 0.66], ao: 0.5, t: 2.5 });
    finestre(C, s, true);
    if (tipo === 1) {
      // tetto piano: soletta, parapetto sbrecciato, cisterna
      C.quad('cemento', [s.x0, s.h, s.z1], [s.x1, s.h, s.z1], [s.x1, s.h, s.z0], [s.x0, s.h, s.z0], [0, 0, s.w / 3, s.d / 3], [0.7, 0.69, 0.66]);
      C.box('cemento', s.x, s.h - 0.25, s.z, s.w + 0.24, 0.25, s.d + 0.24, { c: [0.8, 0.78, 0.74], ao: 0.25, no: 'T', sotto: true });
      for (let k = 0; k < 4; k++) { const f = faccia(s, k), n = Math.max(2, Math.round(f.L / 1.1)); for (let j = 0; j < n; j++) { const alto = h(s.i * 13 + k * 5 + j, 5), hh = alto < 0.16 ? 0.08 : 0.2 + alto * 0.38; sporge(C, mat, f, ((j + 0.5) / n - 0.5) * f.L, s.h, f.L / n + 0.01, hh, -0.24, { c: per(tinta, 0.95), ao: 0.15, t: mat === 'mattoni' ? 2.4 : 4 }); } }
      const tx = s.x + (h(s.i, 6) - 0.5) * (s.w - 2.4), tz = s.z + (h(s.i, 7) - 0.5) * (s.d - 2.4);
      C.forma('metallo', geo().cil, mtx(tx, s.h + 0.35, tz, 1.1, 1.0, 1.1, 0), [0.7, 0.72, 0.74], { su: 3, ao: 0.35 }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', tx + q[0] * 0.38, s.h, tz + q[1] * 0.38, 0.07, 0.36, 0.07, { c: SCURO }));
    } else {
      const m = tipo === 2 ? 'lamiera' : 'tegole', tt = tipo === 2 ? pick([[0.78, 0.6, 0.48], [0.7, 0.72, 0.7], [0.62, 0.7, 0.62]], s.i, 8) : pick([[1, 1, 1], [0.92, 0.88, 0.84], [1.06, 0.98, 0.9]], s.i, 8);
      C.box('cemento', s.x, s.h - 0.2, s.z, s.w + 0.3, 0.2, s.d + 0.3, { c: [0.82, 0.8, 0.76], ao: 0.25, no: 'T', sotto: true });
      const yr = tettoFalde(C, s, m, tt, tinta, mat);
      if (tipo === 0) C.box('mattoni', s.x + (s.d > s.w ? 0.9 : s.w * 0.25), s.h + 0.3, s.z + (s.d > s.w ? s.d * 0.2 : 0.8), 0.55, yr - s.h + 0.25, 0.55, { c: [0.9, 0.86, 0.82], t: 1.2, ao: 0.2, cima: SCURO });
    }
  };
  RICETTE.torre = (C, s) => {
    const tinta = [0.9, 0.9, 0.9], ex = s.w / 2 + 0.36, ez = s.d / 2 + 0.36, rh = clamp(Math.min(s.w, s.d) * 0.9, 2, 3.4), t = 2.2, alta = s.h > 7;
    C.box('mattoni', s.x, 0, s.z, s.w, s.h, s.d, { c: tinta, t: 2.4, ao: 0.3, no: 'T' });
    C.box('cemento', s.x, 0, s.z, s.w + 0.22, 0.9, s.d + 0.22, { c: [0.74, 0.72, 0.68], ao: 0.5, t: 2 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('cemento', s.x + q[0] * (s.w / 2 - 0.14), 0.9, s.z + q[1] * (s.d / 2 - 0.14), 0.34, s.h - 0.9, 0.34, { c: [0.88, 0.86, 0.82], ao: 0.2, t: 1.2, no: 'T' }));
    if (alta) C.box('cemento', s.x, s.h - 3.3, s.z, s.w + 0.2, 0.16, s.d + 0.2, { c: [0.84, 0.82, 0.78], ao: 0.2, sotto: true });
    C.box('cemento', s.x, s.h - 0.28, s.z, s.w + 0.4, 0.28, s.d + 0.4, { c: [0.84, 0.82, 0.78], ao: 0.25, sotto: true });
    for (let k = 0; k < 4; k++) {
      const f = faccia(s, k);
      C.decal('arco', f.cx, f.cz, f.nx, f.nz, 0, s.h - 2.7, 1.1, 1.9, 0.03);
      if (alta && h(s.i, k) < 0.7) C.decal('finestra3', f.cx, f.cz, f.nx, f.nz, 0, s.h * 0.42, 0.7, 1.0, 0.03);
      if (alta && h(s.i, 20 + k) < 0.45) C.decal('buco', f.cx, f.cz, f.nx, f.nz, (h(s.i, 30 + k) - 0.5) * 0.8, 2.6 + h(s.i, 40 + k) * 1.2, 1.5, 1.5, 0.05);
      C.decal('crepe', f.cx, f.cz, f.nx, f.nz, (h(s.i, 51 + k) - 0.5) * 1.2, Math.max(0.2, s.h - 6 + h(s.i, 52 + k)), 1.3, Math.min(2.4, s.h - 3), 0.035);
      if (h(s.i, 60 + k) < 0.6) C.decal('fori', f.cx, f.cz, f.nx, f.nz, (h(s.i, 61 + k) - 0.5), 0.9 + h(s.i, 62 + k), 1.0, 1.0, 0.04);
    }
    C.decal('porta0', s.x, s.z1, 0, 1, 0, 0, 1.15, 2.2, 0.035);
    const y = s.h, a = [s.x, y + rh, s.z], c0 = [0.86, 0.84, 0.82];
    [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]].forEach((q, i) => { const e = i % 2 ? ez : ex, sl = Math.hypot(i % 2 ? ex : ez, rh) / t; C.tri('tegole', [s.x + q[0] * ex, y, s.z + q[1] * ez], [s.x + q[2] * ex, y, s.z + q[3] * ez], a, [i * 0.3, 0], [i * 0.3 + 2 * e / t, 0], [i * 0.3 + e / t, sl], c0); });
  };
  RICETTE.muro = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, mat = h(s.i, 2) < 0.55 ? 'mattoni' : 'cemento', tinta = mat === 'mattoni' ? [0.98, 0.94, 0.9] : [0.92, 0.91, 0.88], t = mat === 'mattoni' ? 2.4 : 2.5, rotto = 0.34;
    C.box(mat, s.x, 0, s.z, s.w, s.h - rotto, s.d, { c: tinta, t, ao: 0.35 });
    C.box('cemento', s.x, 0, s.z, s.w + 0.12, 0.22, s.d + 0.12, { c: [0.7, 0.68, 0.64], ao: 0.5 });
    const n = Math.round(L / 0.5);
    for (let j = 0; j < n; j++) { const k = h(s.i * 17 + j, 3), hh = k < 0.2 ? 0 : rotto * (0.35 + 0.65 * h(s.i * 17 + j, 4)), u = ((j + 0.5) / n - 0.5) * L; if (hh) C.box(mat, s.x + (lx ? u : 0), s.h - rotto, s.z + (lx ? 0 : u), lx ? L / n : s.w, hh, lx ? s.d : L / n, { c: tinta, t, ao: 0 }); }
    [lx ? 0 : 2, lx ? 1 : 3].forEach((k, q) => {
      const f = faccia(s, k);
      if (h(s.i, 10 + q) < 0.7) C.decal('fori', f.cx, f.cz, f.nx, f.nz, (h(s.i, 11 + q) - 0.5) * (L - 1.2), 0.8 + h(s.i, 12 + q) * 0.8, 1.0, 1.0, 0.03);
      if (h(s.i, 14 + q) < 0.6) C.decal('crepe', f.cx, f.cz, f.nx, f.nz, (h(s.i, 15 + q) - 0.5) * (L - 1.4), 0.1, 1.2, s.h - 0.6, 0.03);
      if (h(s.i, 16 + q) < 0.45) C.decal('cartello', f.cx, f.cz, f.nx, f.nz, (h(s.i, 17 + q) - 0.5) * (L - 1.6), 1.25, 0.8, 0.56, 0.04);
      else if (h(s.i, 18 + q) < 0.5) C.decal(pick(['st1', 'st0', 'st5'], s.i, q), f.cx, f.cz, f.nx, f.nz, (h(s.i, 19 + q) - 0.5) * (L - 2), 1.3, 1.4, 0.44, 0.03, [0.9, 0.9, 0.86]);
    });
    if (h(s.i, 22) < 0.6) { const y = s.h - 0.12; C.quad('foglio', lx ? [s.x0, y, s.z] : [s.x, y, s.z0], lx ? [s.x1, y, s.z] : [s.x, y, s.z1], lx ? [s.x1, y + 0.5, s.z] : [s.x, y + 0.5, s.z1], lx ? [s.x0, y + 0.5, s.z] : [s.x, y + 0.5, s.z0], (r => [r[0], r[1], r[0] + (r[2] - r[0]) * Math.min(1, L / 4), r[3]])(TX.RITAGLI.filo), [0.8, 0.8, 0.8]); }
  };
  // barriere di cemento (tipo "new jersey"), un pezzo ogni due metri circa
  RICETTE.muretto = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = (lx ? s.d : s.w) / 2, n = Math.max(1, Math.round(L / 1.9)), pr = [[W, 0], [W, 0.13], [W * 0.56, 0.4], [W * 0.4, s.h]], t = 2;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    for (let j = 0; j < n; j++) {
      const x0 = -L / 2 + j * L / n + 0.03, x1 = -L / 2 + (j + 1) * L / n - 0.03, id = s.i * 23 + j, v = h(id, 1), tinta = v < 0.18 ? [1.0, 0.93, 0.72] : v < 0.28 ? [0.84, 0.86, 0.8] : per([0.94, 0.93, 0.9], 0.9 + h(id, 2) * 0.2), f = h(id, 3);
      for (let q = 0; q < 3; q++) {
        const a = pr[q], b = pr[q + 1], c0 = per(tinta, 0.62 + 0.38 * a[1] / s.h), c1 = per(tinta, 0.62 + 0.38 * b[1] / s.h), uv = [x0 / t + f, a[1] / t + f, x1 / t + f, b[1] / t + f + (a[0] - b[0]) / t];
        C.quad('cemento', [x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]], uv, c0, c1);
        C.quad('cemento', [x1, a[1], -a[0]], [x0, a[1], -a[0]], [x0, b[1], -b[0]], [x1, b[1], -b[0]], uv, c0, c1);
        C.quad('cemento', [x1, a[1], a[0]], [x1, a[1], -a[0]], [x1, b[1], -b[0]], [x1, b[1], b[0]], [f, a[1] / t, f + 2 * a[0] / t, b[1] / t], per(c0, 0.9), per(c1, 0.9));
        C.quad('cemento', [x0, a[1], -a[0]], [x0, a[1], a[0]], [x0, b[1], b[0]], [x0, b[1], -b[0]], [f, a[1] / t, f + 2 * a[0] / t, b[1] / t], per(c0, 0.9), per(c1, 0.9));
      }
      const zt = pr[3][0]; C.quad('cemento', [x0, s.h, zt], [x1, s.h, zt], [x1, s.h, -zt], [x0, s.h, -zt], [x0 / t, 0, x1 / t, 2 * zt / t], tinta);
      // scritta a stampino sulla faccia inclinata
      if (h(id, 4) < 0.5) { const sg = h(id, 5) < 0.5 ? 1 : -1, r = TX.RITAGLI[pick(['st0', 'st1', 'st5', 'st3'], id, 6)], xm = (x0 + x1) / 2, w = 0.5, za = (pr[2][0] + 0.012) * sg, zb = (pr[3][0] + 0.012) * sg, ya = 0.48, yb = 0.82, zy = y => mix(za, zb, (y - 0.4) / (s.h - 0.4));
        if (r) C.quad('foglio', [xm - sg * w, ya, zy(ya)], [xm + sg * w, ya, zy(ya)], [xm + sg * w, yb, zy(yb)], [xm - sg * w, yb, zy(yb)], r, [0.85, 0.85, 0.82]); }
    }
    C.porta();
  };
  RICETTE.capanno = (C, s) => {
    const tinta = pick([[0.78, 0.82, 0.76], [0.86, 0.7, 0.58], [0.74, 0.8, 0.86]], s.i, 1), o = 0.45, ya = s.h + 0.55, yb = s.h + 0.05;
    C.box('lamiera', s.x, 0, s.z, s.w, s.h, s.d, { c: tinta, t: 2, ao: 0.35, no: 'T' });
    C.box('cemento', s.x, 0, s.z, s.w + 0.16, 0.3, s.d + 0.16, { c: [0.7, 0.68, 0.64], ao: 0.5 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', s.x + q[0] * (s.w / 2), 0.3, s.z + q[1] * (s.d / 2), 0.14, s.h - 0.3, 0.14, { c: [0.4, 0.38, 0.36], t: 1, ao: 0.2 }));
    // tetto a una falda, piu' alto sul davanti
    const tt = per(tinta, 0.8);
    C.quad('lamiera', [s.x0 - o, ya + 0.06, s.z1 + o], [s.x1 + o, ya + 0.06, s.z1 + o], [s.x1 + o, yb, s.z0 - o], [s.x0 - o, yb, s.z0 - o], [0, 0, (s.w + 2 * o) / 2, (s.d + 2 * o) / 2], tt);
    C.quad('lamiera', [s.x0, s.h, s.z1], [s.x1, s.h, s.z1], [s.x1, ya, s.z1], [s.x0, ya, s.z1], [0, s.h / 2, s.w / 2, ya / 2], tinta);
    C.tri('lamiera', [s.x1, s.h, s.z1], [s.x1, s.h, s.z0], [s.x1, ya, s.z1], [0, s.h / 2], [s.d / 2, s.h / 2], [0, ya / 2], tinta); C.tri('lamiera', [s.x0, s.h, s.z0], [s.x0, s.h, s.z1], [s.x0, ya, s.z1], [0, s.h / 2], [s.d / 2, s.h / 2], [s.d / 2, ya / 2], tinta);
    C.decal('porta1', s.x, s.z1, 0, 1, -s.w * 0.22, 0.05, 1.15, 2.2, 0.03); C.decal('finestra2', s.x, s.z1, 0, 1, s.w * 0.22, 1.2, 1.0, 1.3, 0.03); C.decal('cartello', s.x, s.z1, 0, 1, -s.w * 0.22 + 1.2, 1.5, 0.7, 0.5, 0.035);
    C.decal('finestra1', s.x, s.z0, 0, -1, 0, 1.3, 1.0, 1.3, 0.03); C.decal('fori', s.x1, s.z, 1, 0, 0.4, 0.9, 1.0, 1.0, 0.03); C.decal('st5', s.x0, s.z, -1, 0, 0, 2.2, 1.6, 0.5, 0.03, [0.9, 0.9, 0.86]);
  };
  RICETTE.silo = (C, s) => {
    const G = geo(), tinta = [0.82, 0.8, 0.76], r = s.w;
    C.forma('cemento', G.cil, mtx(s.x, 0, s.z, r * 1.06, 0.35, r * 1.06, 0), [0.7, 0.68, 0.64], { su: 4, sv: 0.2, ao: 0.4 });
    C.forma('metallo', G.cil, mtx(s.x, 0.3, s.z, r, s.h - 0.3, r, h(s.i) * 3), tinta, { su: 4, sv: s.h / 2.5, ao: 0.4, aoK: 3 });
    for (let k = 1; k < 5; k++) C.forma('metallo', G.cil, mtx(s.x, s.h * k / 5, s.z, r * 1.03, 0.09, r * 1.03, 0), [0.5, 0.42, 0.36], { su: 4, sv: 0.05 });
    C.forma('metallo', G.cono, mtx(s.x, s.h, s.z, r * 1.05, 1.3, r * 1.05, 0), [0.66, 0.6, 0.54], { su: 3, sv: 0.6 });
    [-0.2, 0.2].forEach(o => C.box('metallo', s.x + o, 0.3, s.z1 + 0.1, 0.045, s.h - 0.2, 0.045, { c: SCURO, ao: 0 })); for (let y = 0.6; y < s.h; y += 0.4) C.box('metallo', s.x, y, s.z1 + 0.1, 0.4, 0.035, 0.035, { c: SCURO, ao: 0 });
  };
  // intorno al Borgo Vecchio il paese continua: case danneggiate a ridosso del campo e palazzi piu' alti dietro
  const finta = (i, x, z, w, d, hh) => ({ i, t: 'b', x, z, w, d, h: hh, x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  function dintorni(C, mp, R) {
    const A = mp.AX, Z = mp.AZ; let id = 500;
    const fila = (lungoX, sg) => {
      const L = lungoX ? A + 10 : Z + 0.6, bordo = lungoX ? Z : A;
      for (let u = -L; u < L;) {
        const w = 6 + R() * 4.5, d = 7 + R() * 2, hh = 5.6 + R() * 5.4, c = sg * (bordo + 0.75 + d / 2);
        RICETTE.casa(C, lungoX ? finta(id++, u + w / 2, c, w, d, hh) : finta(id++, c, u + w / 2, d, w, hh)); u += w;
        if (R() < 0.32) { const g = 2.2 + R() * 2.6, m = sg * (bordo + 1.1); RICETTE.muro(C, lungoX ? finta(id++, u + g / 2, m, g, 0.6, 3) : finta(id++, m, u + g / 2, 0.6, g, 3)); u += g; } else u += 0.1;
      }
    };
    fila(true, -1); fila(true, 1); fila(false, -1); fila(false, 1);
    for (let i = 0; i < 30; i++) { const a = R() * PI * 2, d = 26 + R() * 60, x = Math.cos(a) * (A + d), z = Math.sin(a) * (Z + d); const s = finta(id++, x, z, 8 + R() * 9, 8 + R() * 7, 8 + R() * 9); s.lontano = true; RICETTE.casa(C, s); }
  }
  /* ---------- coperture: sacchi di sabbia, casse, fusti, container, rottami, barriere alte ---------- */
  function sacchiMuro(C, s) {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, G = geo(), righe = Math.max(2, Math.round(s.h / 0.3)), hr = s.h / (righe + 0.09), n = Math.max(2, Math.round(L / 0.72)), lb = L / n;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    for (let r = 0; r < righe; r++) for (let k = 0; k < n - (r % 2); k++) {
      const id = s.i * 53 + r * 11 + k, u = -L / 2 + (k + 0.5 + (r % 2) * 0.5) * lb, v = h(id, 1);
      C.forma('sacco', G.sacco, mtx(u + (h(id, 2) - 0.5) * 0.06, r * hr, (h(id, 3) - 0.5) * 0.07, lb / 1.13, hr * 0.99, W / 1.19, (h(id, 4) - 0.5) * 0.16), per([1, 0.97, 0.9], 0.8 + v * 0.3), { ao: 0.42 });
    }
    C.porta();
  }
  RICETTE.sacchi = sacchiMuro;
  const jersey = RICETTE.muretto;
  RICETTE.muretto = (C, s, mp) => (h(s.i, 9) < 0.34 ? sacchiMuro(C, s) : jersey(C, s, mp));
  function cassa(C, x, y, z, w, hh, d, ry, id) {
    const mil = h(id, 1) < 0.42, tinta = mil ? per([0.6, 0.68, 0.48], 0.9 + h(id, 2) * 0.2) : per([1, 0.95, 0.88], 0.82 + h(id, 2) * 0.3), bordo = per(tinta, 0.66), e = 0.075, o = { c: bordo, t: 1.3, ao: 0.15 };
    C.porta(x, z, ry);
    C.box('legno', 0, y, 0, w - 0.05, hh, d - 0.05, { c: tinta, t: 1.25, ao: 0.32 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('legno', q[0] * (w / 2 - e / 2), y, q[1] * (d / 2 - e / 2), e, hh, e, o));
    [y, y + hh - e].forEach(yy => { [-1, 1].forEach(sg => { C.box('legno', 0, yy, sg * (d / 2 - e / 2), w - 2 * e, e, e, o); C.box('legno', sg * (w / 2 - e / 2), yy, 0, e, e, d - 2 * e, o); }); });
    const st = mil ? pick(['st4', 'st0', 'st5'], id, 3) : pick(['st2', 'st3', 'st1'], id, 3), k = h(id, 4) < 0.5 ? 0 : 1, lw = Math.min(w, d) * 0.62;
    C.decal(st, 0, (k ? -1 : 1) * d / 2, 0, k ? -1 : 1, 0, y + hh * 0.36, lw, lw * 0.31, 0.012, mil ? [1, 1, 1] : [0.9, 0.9, 0.9]); C.decal(st, (k ? 1 : -1) * w / 2, 0, k ? 1 : -1, 0, 0, y + hh * 0.36, lw, lw * 0.31, 0.012, mil ? [1, 1, 1] : [0.9, 0.9, 0.9]);
    C.porta();
  }
  RICETTE.cassa = (C, s) => cassa(C, s.x, 0, s.z, s.w, s.h, s.d, (h(s.i) - 0.5) * 0.16, s.i);
  RICETTE.casse = (C, s) => { const hb = s.h * 0.55; cassa(C, s.x, 0, s.z, s.w, hb, s.d, 0, s.i); cassa(C, s.x + 0.08, hb, s.z - 0.05, s.w * 0.74, s.h - hb, s.d * 0.74, 0.3 + h(s.i) * 0.3, s.i + 77); };
  const FUSTI = [[0.42, 0.5, 0.36], [0.62, 0.3, 0.22], [0.3, 0.42, 0.56], [0.74, 0.62, 0.26], [0.5, 0.5, 0.5]];
  function fusto(C, x, z, r, hh, id) {
    const G = geo(), c = pick(FUSTI, id, 1), d = 2 * r;
    C.forma('metallo', G.cil, mtx(x, 0, z, d, hh, d, h(id, 2) * 6), c, { su: 2, sv: 1, ao: 0.45 });
    [0.02, 0.34, 0.66, 0.97].forEach(f => C.forma('metallo', G.cil, mtx(x, hh * f, z, d * 1.05, hh * 0.03, d * 1.05, 0), per(c, 0.75), { su: 2, sv: 0.05 }));
    C.forma('metallo', G.cil, mtx(x, hh - 0.03, z, d * 0.9, 0.012, d * 0.9, 0), per(c, 0.5), { su: 1, sv: 0.05 });
  }
  RICETTE.botte = (C, s) => { const a0 = h(s.i) * 6; for (let k = 0; k < 3; k++) { const a = a0 + k * 2.094; fusto(C, s.x + Math.cos(a) * s.r * 0.5, s.z + Math.sin(a) * s.r * 0.5, s.r * 0.47, s.h * (k === 1 ? 0.92 : 1), s.i * 7 + k); } };
  // un'auto bruciata e abbandonata (sta dentro l'ingombro del vecchio carro)
  RICETTE.carro = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = (lx ? s.d : s.w) - 0.12, G = geo(), base = pick([[0.8, 0.46, 0.3], [0.56, 0.62, 0.46], [0.86, 0.84, 0.78], [0.5, 0.56, 0.66]], s.i, 1), scuro = per(base, 0.5), t = 1.6;
    C.porta(s.x, s.z, (lx ? 0 : PI / 2) + (h(s.i, 2) < 0.5 ? PI : 0));
    C.box('metallo', 0, 0.3, 0, L, 0.58, W, { c: base, t, ao: 0.5, sotto: true });
    C.box('metallo', L / 2 - 0.02, 0.36, 0, 0.1, 0.2, W + 0.06, { c: SCURO, ao: 0.2 }); C.box('metallo', -L / 2 + 0.02, 0.36, 0, 0.1, 0.2, W + 0.06, { c: SCURO, ao: 0.2 });
    const xb0 = -L * 0.4, xb1 = L * 0.16, xt0 = -L * 0.33, xt1 = L * 0.03, yb = 0.88, yt = s.h - 0.12, wb = W / 2 - 0.02, wt = W / 2 - 0.16, tetto = per(base, 0.85);
    const lati = [[[xb0, yb, wb], [xb1, yb, wb], [xt1, yt, wt], [xt0, yt, wt]], [[xb1, yb, -wb], [xb0, yb, -wb], [xt0, yt, -wt], [xt1, yt, -wt]], [[xb1, yb, wb], [xb1, yb, -wb], [xt1, yt, -wt], [xt1, yt, wt]], [[xb0, yb, -wb], [xb0, yb, wb], [xt0, yt, wt], [xt0, yt, -wt]]];
    lati.forEach((q, i) => {
      C.quad('metallo', q[0], q[1], q[2], q[3], [0, 0, 0.6, 0.4], per(base, 0.7), tetto);
      const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (yb + yt) / 2, cz = (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4, sp = i === 0 ? [0, 0.012] : i === 1 ? [0, -0.012] : i === 2 ? [0.012, 0] : [-0.012, 0];
      const v = q.map(p => [cx + (p[0] - cx) * 0.8 + sp[0] * 2, cy + (p[1] - cy) * 0.66 + 0.02, cz + (p[2] - cz) * 0.8 + sp[1] * 2]);
      C.quad('foglio', v[0], v[1], v[2], v[3], TX.RITAGLI.vetroAuto, [0.9, 0.9, 0.9]);
    });
    C.quad('metallo', [xt0, yt, wt], [xt1, yt, wt], [xt1, yt, -wt], [xt0, yt, -wt], [0, 0, 0.6, 0.5], tetto);
    C.box('metallo', L * 0.33, 0.88, 0, L * 0.3, 0.05, W * 0.9, { c: per(base, 0.8), ao: 0.1, ry: 0 });   // cofano
    const manca = Math.floor(h(s.i, 3) * 5);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q, i) => { if (i === manca) { C.box('metallo', q[0] * L * 0.31, 0.12, q[1] * (W / 2 - 0.12), 0.3, 0.2, 0.1, { c: SCURO }); return; } C.forma('metallo', G.ruota, mtx(q[0] * L * 0.31, 0.32, q[1] * (W / 2 - 0.06), 0.2, 0.64, 0.64, PI / 2), [0.16, 0.16, 0.17], { su: 1, ao: 0.3 }); C.forma('metallo', G.ruota, mtx(q[0] * L * 0.31, 0.32, q[1] * (W / 2 + 0.045), 0.02, 0.34, 0.34, PI / 2), scuro, { su: 1 }); });
    C.porta();
  };
  // container da carico (al posto della bancarella): lamiera ondulata, telaio, porte, numeri a stampino
  RICETTE.bancarella = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, tinta = pick([[0.52, 0.6, 0.44], [0.78, 0.42, 0.3], [0.38, 0.52, 0.66], [0.8, 0.72, 0.5]], s.i, 1), tel = per(tinta, 0.6), o = { c: tel, t: 1, ao: 0.2 };
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    C.box('lamiera', 0, 0.14, 0, L - 0.08, s.h - 0.26, W - 0.08, { c: tinta, t: 1.1, ao: 0.3, no: 'T' });
    C.box('metallo', 0, 0, 0, L, 0.16, W, o); C.box('metallo', 0, s.h - 0.13, 0, L, 0.13, W, { c: tel, t: 1, ao: 0.1, cima: per(tinta, 0.8) });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.box('metallo', q[0] * (L / 2 - 0.06), 0.16, q[1] * (W / 2 - 0.06), 0.12, s.h - 0.29, 0.12, o));
    [-0.45, -0.15, 0.15, 0.45].forEach(v => C.box('metallo', L / 2 - 0.02, 0.2, v * W * 0.8, 0.04, s.h - 0.4, 0.035, { c: per(tinta, 0.45), ao: 0 }));
    C.box('metallo', L / 2 - 0.01, 0.16, 0, 0.03, s.h - 0.3, 0.03, { c: SCURO, ao: 0 });
    C.decal('st5', 0, W / 2 - 0.02, 0, 1, L * 0.2, s.h * 0.68, 1.1, 0.34, 0.02); C.decal('st0', 0, -W / 2 + 0.02, 0, -1, L * 0.2, s.h * 0.68, 1.1, 0.34, 0.02); C.decal('st4', 0, W / 2 - 0.02, 0, 1, -L * 0.22, s.h * 0.3, 1.0, 0.31, 0.02);
    C.porta();
  };
  RICETTE.albero = (C, s, mp) => {
    const G = geo(), v = h(s.i, 7), morto = v > (mp && mp.id === 'ultima' ? 0.94 : 0.72), pino = v < 0.4, cor = [0.5, 0.43, 0.36];
    if (pino) {
      C.forma('legno', G.tronco, mtx(s.x, 0, s.z, s.r * 1.3, s.h * 0.9, s.r * 1.3, h(s.i) * 6), cor, { su: 2, sv: 3, ao: 0.3 });
      for (let k = 0; k < 6; k++) { const d = 3.1 - k * 0.46; C.forma('foglie', G.cono, mtx(s.x + (h(s.i, k + 20) - 0.5) * 0.2, s.h * (0.16 + k * 0.142), s.z + (h(s.i, k + 30) - 0.5) * 0.2, d, s.h * 0.3, d, h(s.i, k) * 6, (h(s.i, k + 40) - 0.5) * 0.14, (h(s.i, k + 50) - 0.5) * 0.14), per([0.74, 0.86, 0.78], 0.74 + h(s.i, k + 3) * 0.3), { su: 4, sv: 1.5, ao: 0.6 }); }
    } else if (morto) {
      C.forma('legno', G.tronco, mtx(s.x, 0, s.z, s.r * 1.5, s.h * 0.99, s.r * 1.5, h(s.i) * 6, 0.03, 0.02), per(cor, 0.6), { su: 2, sv: 3, ao: 0.3 });
      for (let k = 0; k < 5; k++) { const a = k * 1.4 + h(s.i, k) * 2, y = s.h * (0.4 + k * 0.1); C.forma('legno', G.tronco, mtx(s.x, y, s.z, 0.2, 1.4 + h(s.i, k + 5) * 1.2, 0.2, a, 0.9 + h(s.i, k + 9) * 0.4, 0), per(cor, 0.55), { su: 1, sv: 2 }); }
    } else {
      C.forma('legno', G.tronco, mtx(s.x, 0, s.z, s.r * 1.9, s.h * 0.58, s.r * 1.9, h(s.i) * 6, 0.03, -0.02), cor, { su: 2, sv: 3, ao: 0.3 });
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + h(s.i, k) * 2; C.forma('legno', G.tronco, mtx(s.x, s.h * 0.4, s.z, 0.3, s.h * 0.34, 0.3, a, 0.75, 0), per(cor, 0.85), { su: 1, sv: 2 }); }
      for (let k = 0; k < 8; k++) { const a = k * 0.82 + h(s.i, k) * 2, d = k ? 1.1 + h(s.i, k + 3) * 0.9 : 0, sc = k ? 2.0 + h(s.i, k + 6) * 1.1 : 3.2; C.forma('foglie', G.chioma, mtx(s.x + Math.cos(a) * d, s.h * (0.68 + (k ? (h(s.i, k + 9) - 0.5) * 0.3 : 0.14)), s.z + Math.sin(a) * d, sc, sc * 0.78, sc, a * 3), per([1, 1.04, 0.9], 0.74 + h(s.i, k + 12) * 0.4), { su: 3, ao: 0.6 }); }
    }
  };
  RICETTE.lampione = (C, s) => {
    const G = geo();
    C.forma('metallo', G.cil8, mtx(s.x, 0, s.z, 0.42, 0.5, 0.42, 0), per(SCURO, 1.1), { su: 1, ao: 0.4 });
    C.forma('metallo', G.cil8, mtx(s.x, 0, s.z, 0.15, s.h - 0.2, 0.15, 0, 0.03, 0.02), per(SCURO, 1.2), { su: 1, sv: 3 });
    C.box('metallo', s.x + 0.32, s.h - 0.3, s.z + 0.1, 0.8, 0.06, 0.06, { c: SCURO, ao: 0 }); C.box('metallo', s.x + 0.62, s.h - 0.42, s.z + 0.1, 0.44, 0.12, 0.22, { c: per(SCURO, 1.3), ao: 0, sotto: true });
    C.box('luce', s.x + 0.62, s.h - 0.45, s.z + 0.1, 0.3, 0.035, 0.14, { c: [1, 0.9, 0.66], ao: 0, sotto: true });
  };
  function masso(C, x, z, r, hh, id, tinta) {   // un sasso grande quanto il suo ingombro: largo 2r, alto hh
    const G = geo(), g = r > 1.2 ? G.sasso2 : r > 0.4 ? G.sasso1 : G.sasso0; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
    C.forma('roccia', g, mtx(x, -hh * 0.03, z, r * 2.06 / (b.max.x - b.min.x), hh * 1.04 / b.max.y, r * 2.06 / (b.max.z - b.min.z), h(id) * 6), tinta, { uvMondo: 3.2, ao: 0.5, aoK: 1.6 });
  }
  const ROCCE = [[1, 0.96, 0.9], [0.92, 0.9, 0.86], [1.06, 0.98, 0.88], [0.86, 0.84, 0.8]];
  RICETTE.roccia = (C, s) => {
    const t = pick(ROCCE, s.i);
    masso(C, s.x, s.z, s.r, s.h, s.i, t);
    if (s.r > 1.5) masso(C, s.x + s.r * 0.62, s.z - s.r * 0.45, s.r * 0.5, s.h * 0.5, s.i + 31, per(t, 0.92));
    for (let k = 0; k < 4; k++) { const a = h(s.i, k) * 7, d = s.r * (1.0 + h(s.i, k + 4) * 0.15); masso(C, s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 0.16 + h(s.i, k + 8) * 0.2, 0.2 + h(s.i, k + 12) * 0.16, s.i * 5 + k, per(t, 0.9)); }
  };
  RICETTE.carrello = (C, s) => {
    const G = geo(), c = [0.6, 0.42, 0.3];
    C.box('metallo', s.x, 0.34, s.z, s.w, s.h - 0.46, s.d, { c, t: 1.2, ao: 0.4, sotto: true }); C.box('metallo', s.x, s.h - 0.14, s.z, s.w + 0.08, 0.08, s.d + 0.08, { c: per(c, 0.6), ao: 0, mCima: 'liscio', cima: [0.05, 0.05, 0.06] });
    C.box('metallo', s.x, 0.2, s.z, s.w * 0.7, 0.14, s.d * 0.9, { c: SCURO, ao: 0 });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => C.forma('metallo', G.ruota, mtx(s.x + q[0] * (s.w / 2 - 0.02), 0.22, s.z + q[1] * (s.d / 2 - 0.36), 0.09, 0.44, 0.44, 0), SCURO, { su: 1, ao: 0.3 }));
    for (let k = 0; k < 6; k++) C.forma(k % 3 ? 'roccia' : 'luce', G.sasso0, mtx(s.x + (h(s.i, k) - 0.5) * s.w * 0.6, s.h - 0.22, s.z + (h(s.i, k + 3) - 0.5) * s.d * 0.7, 0.42, 0.42, 0.42, k), k % 3 ? [0.55, 0.5, 0.48] : [0.5, 0.92, 1], { ao: 0.5 });
  };
  // barriere alte di cemento a "T" (al posto dell'impalcatura)
  RICETTE.impalcatura = (C, s) => {
    const lx = s.w >= s.d, L = lx ? s.w : s.d, W = lx ? s.d : s.w, n = Math.max(1, Math.round(L / 1.35)), lb = L / n;
    C.porta(s.x, s.z, lx ? 0 : PI / 2);
    for (let j = 0; j < n; j++) {
      const u = -L / 2 + (j + 0.5) * lb, id = s.i * 29 + j, tinta = per([0.95, 0.94, 0.9], 0.86 + h(id, 1) * 0.22);
      C.box('cemento', u, 0, 0, lb - 0.05, 0.3, W, { c: per(tinta, 0.9), ao: 0.45, t: 2 });
      C.box('cemento', u, 0.3, 0, lb - 0.05, s.h - 0.3, 0.32, { c: tinta, ao: 0.3, t: 2.5 });
      C.box('metallo', u, s.h, 0, 0.16, 0.07, 0.05, { c: RUGGINE, ao: 0 });
      [1, -1].forEach(sg => { if (h(id, 2 + sg) < 0.5) C.decal(pick(['st5', 'st0', 'st1'], id, sg), u, sg * 0.16, 0, sg, 0, s.h * 0.62, lb * 0.7, lb * 0.22, 0.012, [0.3, 0.3, 0.3]); if (h(id, 5 + sg) < 0.45) C.decal('fori', u, sg * 0.16, 0, sg, 0, 0.8 + h(id, 6) * 0.8, 0.9, 0.9, 0.014); C.decal('strisce', u, sg * 0.16, 0, sg, 0, 0.32, lb - 0.07, 0.2, 0.01, [0.8, 0.8, 0.8]); });
    }
    C.porta();
  };
  RICETTE.cristallo = (C, s) => {
    const G = geo();
    masso(C, s.x, s.z, s.r * 1.1, 0.7, s.i, [0.5, 0.46, 0.56]);
    for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + h(s.i, k), hh = s.h * (0.55 + h(s.i, k + 2) * 0.45); C.forma('luce', G.cono, mtx(s.x + Math.cos(a) * s.r * 0.35, 0.1, s.z + Math.sin(a) * s.r * 0.35, 0.34, hh, 0.34, a, Math.cos(a) * 0.4, Math.sin(a) * 0.4), k % 2 ? [0.6, 0.98, 1.0] : [0.82, 0.7, 1.0], { ao: 0.72 }); }
  };
  RICETTE.frammento = (C, s) => {
    const G = geo();
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2 + h(k, 1) * 0.3, d = s.r * (1.5 + h(k, 2) * 0.35); masso(C, s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 0.3 + h(k, 3) * 0.45, 0.2 + h(k, 4) * 0.3, k, [0.5, 0.44, 0.42]); }
    C.forma('roccia', G.sasso2, mtx(s.x, -0.2, s.z, s.r * 2.1, s.h * 1.7, s.r * 2.1, 0.7), [0.34, 0.3, 0.4], { uvMondo: 2.4, ao: 0.4 });
    for (let k = 0; k < 9; k++) { const a = k / 9 * PI * 2; C.forma('luce', G.sasso0, mtx(s.x + Math.cos(a) * s.r * 0.72, 0.15 + h(s.i, k) * s.h * 0.75, s.z + Math.sin(a) * s.r * 0.72, 0.42, 0.62, 0.42, a, 0.4, 0.3), k % 2 ? [1, 0.9, 0.62] : [0.6, 0.92, 1], { ao: 0.5 }); }
    C.forma('luce', G.sfera, mtx(s.x, s.h * 0.95, s.z, 0.8, 0.7, 0.8, 0), [1, 0.95, 0.78], { ao: 0.35 });
  };

  /* ---------- piccole cose sparse, che non bloccano nessuno: macerie, ciuffi d'erba, assi, sassi, binari ---------- */
  function ciuffo(C, x, z, w, hh, col, a) {
    const r = TX.RITAGLI.ciuffo, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2;
    C.quad('foglio', [x - c, 0, z - s], [x + c, 0, z + s], [x + c, hh, z + s], [x - c, hh, z - s], r, per(col, 0.7), col); C.quad('foglio', [x + s, 0, z - c], [x - s, 0, z + c], [x - s, hh, z + c], [x + s, hh, z - c], r, per(col, 0.7), col);
  }
  function arredi(C, mp, lista, R) {
    const G = geo(), A = mp.AX, Z = mp.AZ, big = mp.id === 'ultima', erba = mp.id === 'ultima' ? [0.8, 1, 0.66] : mp.id === 'cava' ? [1, 0.86, 0.6] : [0.92, 0.92, 0.66];
    const libero = (x, z, r) => RG.liberoIn(lista, A, Z, x, z, r);
    lista.forEach(s => {
      if (s.t !== 'b' || !(s.tipo === 'casa' || s.tipo === 'torre' || s.tipo === 'muro' || s.tipo === 'capanno')) return;
      C.zona(s.x, s.z);
      const n = s.tipo === 'muro' ? 5 : big ? 5 : 9;
      for (let j = 0; j < n; j++) {
        const f = faccia(s, Math.floor(h(s.i, j) * 4)), u = (h(s.i, j + 20) - 0.5) * f.L, d = 0.12 + h(s.i, j + 40) * 0.5, x = f.cx + f.nz * u + f.nx * d, z = f.cz - f.nx * u + f.nz * d, k = h(s.i, j + 60);
        if (Math.abs(x) > A - 0.2 || Math.abs(z) > Z - 0.2) continue;
        if (k < 0.3) ciuffo(C, x, z, 0.5 + k, 0.3 + k * 0.9, per(erba, 0.8 + k), k * 9);   // al massimo 57 cm: non nasconde nessuno
        else if (k < 0.62) C.forma('cemento', G.sasso0, mtx(x, -0.03, z, 0.22 + k * 0.4, 0.14 + k * 0.2, 0.2 + k * 0.3, k * 20), k < 0.45 ? [0.86, 0.6, 0.48] : [0.84, 0.82, 0.78], { uvMondo: 1.5, ao: 0.4 });
        else if (k < 0.82) C.box('mattoni', x, 0, z, 0.24, 0.07 + k * 0.06, 0.12, { ry: k * 30, t: 1.2, ao: 0.3, c: [0.95, 0.9, 0.86] });
        else C.box('legno', x, 0, z, 0.9 + k, 0.035, 0.14, { ry: k * 17, t: 1.3, ao: 0.2, c: [0.8, 0.76, 0.7] });
      }
    });
    // sparsi sul campo
    const n = big ? 620 : mp.id === 'cava' ? 150 : 130;
    for (let i = 0; i < n; i++) {
      const x = (R() * 2 - 1) * (A - 0.4), z = (R() * 2 - 1) * (Z - 0.4), k = R(), q = R();
      if (!libero(x, z, 0.2)) continue; C.zona(x, z);
      if (big ? k < 0.72 : mp.id === 'cava' ? k < 0.28 : k < 0.36) { if (mp.id === 'borgo' && Math.abs(z) < 3.4) continue; ciuffo(C, x, z, 0.5 + q * 0.5, 0.28 + q * 0.3, per(erba, 0.75 + q * 0.4), q * 9); }
      else if (k < (mp.id === 'borgo' ? 0.62 : 0.86)) C.forma('roccia', G.sasso0, mtx(x, -0.03, z, 0.14 + q * 0.34, 0.1 + q * 0.16, 0.14 + q * 0.3, q * 20), per([0.95, 0.9, 0.84], 0.8 + q * 0.3), { uvMondo: 1.6, ao: 0.4 });
      else if (k < 0.8 && mp.id === 'borgo') C.box('mattoni', x, 0, z, 0.24, 0.07, 0.12, { ry: q * 30, t: 1.2, ao: 0.3, c: [0.95, 0.9, 0.86] });
      else C.box('legno', x, 0, z, 0.8 + q * 1.2, 0.035, 0.13 + q * 0.06, { ry: q * 17, t: 1.3, ao: 0.2, c: [0.78, 0.74, 0.68] });
    }
    if (mp.id === 'cava') {
      // binari veri: rotaie e traversine (basse, non intralciano)
      C.zona();
      [-1, 1].forEach(sg => {
        const f = u => sg * (9 + Math.cos(u / 9) * 2);
        for (let u = -A; u < A - 0.01; u += 1.5) {
          const z0 = f(u), z1 = f(u + 1.5), a = Math.atan2(-(z1 - z0), 1.5), l = Math.hypot(1.5, z1 - z0) + 0.02, xm = u + 0.75, zm = (z0 + z1) / 2;
          if (Math.hypot(xm, zm) < 3.6) continue;
          [-0.55, 0.55].forEach(o => C.box('metallo', xm + Math.sin(a) * o, 0.03, zm + Math.cos(a) * o, l, 0.09, 0.07, { ry: a, c: [0.42, 0.34, 0.3], t: 1, ao: 0.2, cima: [0.62, 0.6, 0.58] }));
          [0.25, 0.75, 1.25].forEach(k => { const xx = u + k, zz = f(xx); if (libero(xx, zz, 0.1)) C.box('legno', xx, 0, zz, 0.2, 0.06, 1.6, { ry: a, c: [0.5, 0.44, 0.38], t: 1.3, ao: 0.3 }); });
        }
      });
    }
  }
  // il bosco di pini e querce oltre la recinzione della valle
  function bosco(C, mp, R) {
    const A = mp.AX;
    for (let i = 0; i < 170; i++) { const a = R() * PI * 2, d = A + 4 + R() * 26, x = Math.cos(a) * d * 1.2, z = Math.sin(a) * d * 1.2; if (Math.abs(x) < A + 2.5 && Math.abs(z) < A + 2.5) continue; C.zona(x, z); RICETTE.albero(C, { i: 900 + i, x, z, r: 0.45, h: 7 + R() * 4 }, { id: 'bosco' }); }
    C.zona();
  }

  /* ---------- fuori dal campo ---------- */
  // pareti a gradoni della cava, tutto intorno
  function scogliere(C, mp, R) {
    const A = mp.AX, Z = mp.AZ, nu = 112, on = [], t = 6;
    for (let i = 0; i <= nu; i++) on.push(R()); on[nu] = on[0];
    const raggio = (a, f) => 1.125 * Math.pow(Math.pow(Math.abs(Math.cos(a)) / (A + f), 6) + Math.pow(Math.abs(Math.sin(a)) / (Z + f), 6), -1 / 6);   // rettangolo con gli angoli tondi, sempre fuori dal campo
    [[0.7, -0.3, 2.6, 7, 0.62], [2.6, 7, 8.5, 7.5, 1.0], [8.5, 7.5, 11, 15.5, 0.7], [11, 15.5, 18, 16.2, 1.02], [18, 16.2, 21.5, 27, 0.74], [21.5, 27, 90, 31, 1.0]].forEach((b, q) => {
      C.maglia('roccia', nu, 1, (i, j) => {
        const a = i / nu * PI * 2, w = (on[i] - 0.5) * 2.4 + Math.sin(a * 9 + q) * 0.8, d = raggio(a, (j ? b[2] : b[0]) + w * (j && q === 5 ? 0 : 1)), y = (j ? b[3] : b[1]) + (q && !(q === 5 && j) ? (on[(i * 7 + q * 3) % nu] - 0.5) * 1.2 : 0), k = b[4] * (j ? 1 : 0.8) * (0.9 + on[(i * 3) % nu] * 0.2);
        return [Math.cos(a) * d, y, Math.sin(a) * d, i / nu * 34, (j ? b[3] : b[1]) / t + (b[2] - b[0] > 4 ? j * (b[2] - b[0]) / t : 0), k, k * 0.95, k * 0.88];
      }, true);
    });
  }
  // recinzione di rete con i paletti, sul bordo della valle
  function recinto(C, mp) {
    const A = mp.AX + 0.5, r = TX.RITAGLI.rete, passo = 3, c = [0.8, 0.8, 0.78];
    for (let u = -A; u < A - 0.01; u += passo) [[u, -A, 1, 0], [u, A, 1, 0], [-A, u, 0, 1], [A, u, 0, 1]].forEach(q => {
      const x = q[0], z = q[1], dx = q[2] * passo, dz = q[3] * passo; C.zona(x, z);
      C.box('cemento', x, 0, z, 0.12, 2.0, 0.12, { c: [0.8, 0.78, 0.74], ao: 0.3, t: 1 });
      [0, 0.5].forEach(f => C.quad('foglio', [x + dx * f, 0.05, z + dz * f], [x + dx * (f + 0.5), 0.05, z + dz * (f + 0.5)], [x + dx * (f + 0.5), 1.85, z + dz * (f + 0.5)], [x + dx * f, 1.85, z + dz * f], r, c));
    });
    C.zona();
  }
  function contorno(C, mp, ar, R, add) {
    C.zona(); C.porta();
    const A = mp.AX, Cz = mp.AZ, big = Math.max(A, Cz);
    if (mp.id === 'borgo') { colline(C, ar, R, 230, 380, 52, [0.34, 0.39, 0.42], 1.7); colline(C, ar, R, 140, 240, 26, [0.33, 0.35, 0.32], 4.1); }
    else if (mp.id === 'cava') { colline(C, ar, R, 220, 380, 80, [0.44, 0.36, 0.32], 2.2); scogliere(C, mp, R); }
    else { colline(C, ar, R, 300, 460, 100, [0.32, 0.41, 0.50], 3.3); colline(C, ar, R, big * 1.7, big * 2.9, 40, [0.24, 0.34, 0.27], 5.2); recinto(C, mp); }
    let conCase = true, conBosco = true;
    conCase = FASE >= 2; conBosco = FASE >= 3;
    if (!conCase && mp.id === 'borgo') {
      const fila = (x0, x1, z, lato) => { for (let x = x0; x < x1;) { const w = 5 + R() * 3, hh = 5 + R() * 3.5, s = { i: (x * 7 + z) | 0, x: x + w / 2, z: z + lato * 3.2, w, d: 6, h: hh }; s.x0 = s.x - w / 2; s.x1 = s.x + w / 2; s.z0 = s.z - 3; s.z1 = s.z + 3; VECCHIE.casa(add, s); x += w + 0.2; } };
      fila(-A - 8, A + 8, -Cz - 0.4, -1); fila(-A - 8, A + 8, Cz + 0.4, 1);
      for (let z = -Cz; z < Cz;) { const d = 5 + R() * 3, hh = 5 + R() * 3; [-1, 1].forEach(sg => { const s = { i: (z * 13 + sg) | 0, x: sg * (A + 3.6), z: z + d / 2, w: 6, d, h: hh }; s.x0 = s.x - 3; s.x1 = s.x + 3; s.z0 = s.z - d / 2; s.z1 = s.z + d / 2; VECCHIE.casa(add, s); }); z += d + 0.2; }
    }
    if (!conBosco && mp.id === 'ultima') for (let i = 0; i < 160; i++) { const a = R() * PI * 2, d = A + 3 + R() * 20, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < A + 2 && Math.abs(z) < A + 2) continue; add('cono', 'toon', x, 0, z, 3.4, 7 + R() * 3, 3.4, 0, pick(['#3f8a46', '#4d9a4f'], i)); }
    if (conCase && mp.id === 'borgo') dintorni(C, mp, R);
    if (conBosco && mp.id === 'ultima') bosco(C, mp, R);
    C.zona(); C.porta();
  }

  function costruisci(scena, mp) {
    const ar = ARIA[mp.id] || ARIA.borgo, R = RG.caso(((mp.seme || 0) ^ (mp.id.length * 977)) + 13), lista = RG.strutture(mp), big = mp.id === 'ultima';
    const leggera = !!(window.Gioco && window.Gioco.stato && window.Gioco.stato.grafica === 'leggera');
    const L = norma(ar.sole), nb = new T.Color(ar.nebbia[0], ar.nebbia[1], ar.nebbia[2]), mio = [];
    TX.prendi('foglio');
    scena.background = nb.clone(); scena.fog = new T.Fog(nb, ar.vicino, ar.lontano);
    const emi = new T.HemisphereLight(new T.Color(ar.cCielo[0], ar.cCielo[1], ar.cCielo[2]), new T.Color(ar.cSuolo[0], ar.cSuolo[1], ar.cSuolo[2]), ar.kEmi); scena.add(emi);
    const sole = new T.DirectionalLight(new T.Color(ar.cSole[0], ar.cSole[1], ar.cSole[2]), ar.kSole); sole.position.set(L[0] * 100, L[1] * 100, L[2] * 100); sole.castShadow = false; scena.add(sole);
    // cupola del cielo: segue la camera, cosi' non ci si arriva mai
    const cielo = new T.Mesh(new T.SphereGeometry(400, 24, 12), new T.MeshBasicMaterial({ map: texCielo(ar), side: T.BackSide, fog: false, depthWrite: false })); cielo.name = 'fronte:cielo'; cielo.renderOrder = -10; cielo.frustumCulled = false; scena.add(cielo); mio.push(cielo.material.map);
    // terreno: un solo piano grande, il campo e tutto quello che c'e' intorno
    const tx = texTerreno(mp, ar, lista, leggera), mTerra = matTerreno(mp, ar, tx); mio.push(tx.tinta, tx.maschera);
    const campo = new T.Mesh(new T.PlaneGeometry(1000, 1000), mTerra); campo.name = 'fronte:terreno'; campo.rotation.x = -PI / 2; scena.add(campo);
    const C = cantiere(big ? 50 : 0), mats = materiali();
    const add = lotti(), NUOVE = FASE >= 3 ? null : FASE === 2 ? { casa: 1, torre: 1, muro: 1, muretto: 1, capanno: 1, silo: 1 } : {};
    lista.forEach(s => {
      if (NUOVE && !NUOVE[s.tipo]) { const v = VECCHIE[s.tipo]; if (v) v(add, s); return; }
      const r = RICETTE[s.tipo]; if (r) { C.zona(s.x, s.z); C.porta(); r(C, s, mp); }
    });
    if (typeof arredi === 'function' && (typeof FASE === 'undefined' || FASE >= 3)) arredi(C, mp, lista, R);
    C.porta();
    contorno(C, mp, ar, R, add);
    if (0)
    contorno(C, mp, ar, R);
    const mesh = C.chiudi(scena, mats);
    add.chiudi(scena).forEach(m => mesh.push(m));
    // polvere nell'aria, vicino a chi guarda
    let polvere = null;
    if (!leggera) {
      const n = 160, pos = new Float32Array(n * 3), base = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) base[i] = R() * 24;
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const [cv, x] = B.tela(32, 32), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
      const tp = B.tex(cv); mio.push(tp);
      polvere = new T.Points(g, new T.PointsMaterial({ map: tp, size: 0.07, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, color: new T.Color(mix(ar.cSole[0], 1, 0.4), mix(ar.cSole[1], 1, 0.4), mix(ar.cSole[2], 1, 0.4)), fog: false }));
      polvere.name = 'fronte:polvere'; polvere.frustumCulled = false; polvere.userData.base = base; scena.add(polvere);
    }
    function anim(t, dt, cam) {
      if (!cam) return; const p = cam.position;
      cielo.position.set(p.x, 0, p.z); cielo.updateMatrixWorld();
      if (polvere) {
        const a = polvere.geometry.attributes.position, b = polvere.userData.base, w = (v, c) => c + ((((v - c) % 24) + 24) % 24) - 12;
        for (let i = 0; i < a.count; i++) { const j = i * 3; a.array[j] = w(b[j] + t * 0.22 + Math.sin(t * 0.3 + i) * 0.4, p.x); a.array[j + 1] = w(b[j + 1] - t * 0.05 + Math.sin(t * 0.23 + i * 1.7) * 0.3, p.y); a.array[j + 2] = w(b[j + 2] + t * 0.1 + Math.cos(t * 0.27 + i) * 0.4, p.z); }
        a.needsUpdate = true;
      }
    }
    // le texture fatte apposta per questa mappa si buttano; quelle condivise restano pronte per la prossima partita
    function libera() { mio.forEach(t => t.dispose()); TX.libera(); }
    return { mesh, anim, libera, minimappa: S => minimappa(mp, S), aria: ar };
  }

  B.FronteScenario = { costruisci, minimappa, RICETTE, ARIA, cantiere };
})();
