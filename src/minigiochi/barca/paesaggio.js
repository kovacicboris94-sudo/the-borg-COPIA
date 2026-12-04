/* =====================================================================
   THE BORG 3D - CORSA IN BARCA: il paesaggio intorno al canale
   Rive con l'erba vera (ciuffi, canne, fiori, cespugli), alberi a piu' masse
   che si muovono piano col vento, sassi, case, montagne.
   Ogni mappa ha il suo tema (P.tema: lago, fiume, mare, gola), vedi TEMI.
   B.BarcaPaesaggio.costruisci(g, P, { Z0, Z1, seme, anim, cam }) aggiunge tutto al gruppo g.

   Come e' fatto per andare bene sul telefono:
   - il percorso e' tagliato in PEZZI lunghi 120 m: si disegnano solo quelli davanti alla camera;
   - da lontano gli alberi belli diventano la loro versione leggera (LONTANI), erba e fiori si spengono;
   - in ogni pezzo la terra e' una geometria sola, le cose ferme (sassi, case, monti) un'altra,
     e ogni tipo di pianta e' un InstancedMesh (un disegno solo per tutte);
   - niente ombre, materiali semplici (Lambert), colori nei vertici.
   Niente di solido entra nel canale: tutto sta a |x - P.cx(z)| >= P.mezza - 0.3.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T;
  const PI = Math.PI, TAU = PI * 2;
  const R = () => B.BarcaRegole;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const liscio = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();
  const _v = new T.Vector3(), _n = new T.Vector3(), _a = new T.Vector3(), _b = new T.Vector3(), _nm = new T.Matrix3(), _c = new T.Color(), _c2 = new T.Color();
  const C = h => new T.Color(h);
  const PEZZO = 120, PASSO = 4;

  // rumore morbido e ripetibile (0..1): serve per colline, macchie di colore, boschetti
  function rumore(seme) {
    const k = (seme % 9973) * 0.731;
    const h = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7 + k) * 43758.5453; return n - Math.floor(n); };
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
    };
  }
  const sparso = (x, y, z) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return n - Math.floor(n); };

  /* =====================================================================
     MUCCHIO: tante forme unite in una geometria sola (posizioni, normali, colori)
     v2 = [tinta, piega]: tinta 1 = prende il colore della pianta (foglie), 0 = no (tronco);
     piega = quanto il vertice si sposta col vento.
     ===================================================================== */
  function mucchio() { return { p: [], n: [], c: [], v2: [], i: [], nv: 0 }; }
  function punto(mu, x, y, z, nx, ny, nz, col, tinta, piega) {
    mu.p.push(x, y, z); mu.n.push(nx, ny, nz); mu.c.push(col.r, col.g, col.b); mu.v2.push(tinta || 0, piega || 0); return mu.nv++;
  }
  // triangolo girato in modo che guardi lontano dal punto (ox, oy, oz)
  function triFuori(mu, a, b, c, ox, oy, oz) {
    const p = mu.p; _a.set(p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]); _b.set(p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]);
    _a.cross(_b);
    if (_a.x * (p[a * 3] - ox) + _a.y * (p[a * 3 + 1] - oy) + _a.z * (p[a * 3 + 2] - oz) >= 0) mu.i.push(a, b, c); else mu.i.push(a, c, b);
  }
  // una geometria di three.js dentro il mucchio, spostata con la matrice m4. col: colore fisso o funzione (x, y, z, ny, out) sui punti prima dello spostamento
  function metti(mu, geo, m4, col) {
    const pa = geo.attributes.position, na = geo.attributes.normal, ix = geo.index, base = mu.nv, fn = typeof col === 'function';
    _nm.getNormalMatrix(m4);
    for (let i = 0; i < pa.count; i++) {
      _v.fromBufferAttribute(pa, i); _n.fromBufferAttribute(na, i);
      if (fn) col(_v.x, _v.y, _v.z, _n.y, _c); else _c.copy(col);
      _v.applyMatrix4(m4); _n.applyMatrix3(_nm).normalize();
      punto(mu, _v.x, _v.y, _v.z, _n.x, _n.y, _n.z, _c, 0, 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) mu.i.push(base + ix.getX(i)); else for (let i = 0; i < pa.count; i++) mu.i.push(base + i);
  }
  function chiudi(mu, conV2) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(mu.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(mu.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(mu.c, 3));
    if (conV2) g.setAttribute('v2', new T.Float32BufferAttribute(mu.v2, 2));
    g.setIndex(mu.i); return g;
  }
  const mat4 = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));

  /* ---------- i pezzi con cui si fanno le piante ---------- */
  const _ico = {};
  const ico = d => _ico[d] || (_ico[d] = new T.IcosahedronGeometry(1, d));
  // massa di foglie: una palla un po' storta, scura sotto e chiara sopra. cn = centro di tutta la chioma (le masse si fondono in una)
  function massa(mu, cx, cy, cz, rx, ry, rz, det, c0, c1, o) {
    o = o || {};
    const pa = ico(det).attributes.position, cn = o.cn || [cx, cy, cz], gr = o.grinza == null ? 0.22 : o.grinza, tinta = o.tinta == null ? 1 : o.tinta, kp = o.piega == null ? 0.004 : o.piega;
    for (let i = 0; i < pa.count; i++) {
      const dx = pa.getX(i), dy = pa.getY(i), dz = pa.getZ(i), r = 1 + (sparso(dx + cx, dy + cy, dz + cz) - 0.5) * gr;
      const x = cx + dx * r * rx, y = cy + dy * r * ry, z = cz + dz * r * rz;
      _n.set(x - cn[0], y - cn[1], z - cn[2]).normalize().multiplyScalar(0.55).add(_a.set(dx, dy, dz).multiplyScalar(0.45)).normalize();
      const su = _n.y; _n.y += 0.75; _n.normalize();   // le foglie guardano un po' in su: prendono luce anche in controsole
      _c.copy(c0).lerp(c1, liscio(-0.55, 0.85, su + (sparso(dz, dx, dy) - 0.5) * 0.3));
      mu.i.push(punto(mu, x, y, z, _n.x, _n.y, _n.z, _c, tinta, y * y * kp));
    }
  }
  // tronco o ramo: un tubo che segue i punti [x, y, z, raggio]
  function tubo(mu, punti, seg, c0, c1, tinta, kp) {
    const righe = [];
    punti.forEach((pt, j) => {
      const riga = []; _c.copy(c0).lerp(c1, j / (punti.length - 1));
      for (let i = 0; i < seg; i++) { const a = i / seg * TAU, cs = Math.cos(a), sn = Math.sin(a); riga.push(punto(mu, pt[0] + cs * pt[3], pt[1], pt[2] + sn * pt[3], cs, 0.15, sn, _c, tinta || 0, Math.max(0, pt[1]) * Math.max(0, pt[1]) * (kp == null ? 0.004 : kp))); }
      righe.push(riga);
    });
    for (let j = 0; j < punti.length - 1; j++) for (let i = 0; i < seg; i++) {
      const a = righe[j][i], b = righe[j][(i + 1) % seg], c = righe[j + 1][i], d = righe[j + 1][(i + 1) % seg], pt = punti[j];
      triFuori(mu, a, b, c, pt[0], pt[1], pt[2]); triFuori(mu, b, d, c, pt[0], pt[1], pt[2]);
    }
  }
  // un giro di rami del pino: una gonna a punte, scura al bordo e chiara in cima, chiusa sotto
  function gonna(mu, y0, h, r, seg, c0, c1, giro) {
    const cima = punto(mu, 0, y0 + h, 0, 0, 1, 0, c1, 1, (y0 + h) * (y0 + h) * 0.004), bordo = [];
    for (let i = 0; i < seg; i++) {
      const a = i / seg * TAU + giro, rr = r * (i % 2 ? 1 : 0.74), yy = y0 - (i % 2 ? h * 0.1 : 0), cs = Math.cos(a), sn = Math.sin(a);
      _c.copy(c0).lerp(c1, i % 2 ? 0.12 : 0.38);
      bordo.push(punto(mu, cs * rr, yy, sn * rr, cs * 0.55, 0.83, sn * 0.55, _c, 1, yy * yy * 0.004));
    }
    _c.copy(c0).multiplyScalar(0.62);
    const sotto = punto(mu, 0, y0 + h * 0.3, 0, 0, -1, 0, _c, 1, y0 * y0 * 0.004);
    for (let i = 0; i < seg; i++) { const a = bordo[i], b = bordo[(i + 1) % seg]; triFuori(mu, cima, a, b, 0, y0 + h * 0.2, 0); triFuori(mu, sotto, a, b, 0, y0 + h, 0); }
  }
  // un filo d'erba o una foglia lunga: parte da (x, z), sale di h e si piega in fuori verso (dx, dz).
  // Due triangoli e una faccia sola, girata in fuori: da ogni lato si vedono i fili davanti del ciuffo
  function filo(mu, x, y, z, dx, dz, h, larg, fuori, c0, c1, tinta, kp) {
    const px = -dz, pz = dx, nx = dx * 0.35, nz = dz * 0.35, k = kp == null ? 0.22 : kp;
    _c.copy(c0).lerp(c1, 0.55);
    const a = punto(mu, x - px * larg, y, z - pz * larg, nx, 0.9, nz, c0, tinta, 0), b = punto(mu, x + px * larg, y, z + pz * larg, nx, 0.9, nz, c0, tinta, 0);
    const my = y + h * 0.6, m = punto(mu, x + dx * fuori * 0.35 + px * larg * 0.8, my, z + dz * fuori * 0.35 + pz * larg * 0.8, nx, 0.9, nz, _c, tinta, my * my * k);
    const e = punto(mu, x + dx * fuori, y + h, z + dz * fuori, nx, 0.9, nz, c1, tinta, (y + h) * (y + h) * k);
    const ox = x - dx * 9, oz = z - dz * 9;
    triFuori(mu, a, b, m, ox, y + h * 0.5, oz); triFuori(mu, a, m, e, ox, y + h * 0.5, oz);
  }

  /* =====================================================================
     LE PIANTE (una geometria per tipo, usata tante volte)
     ===================================================================== */
  const FOGLIA_GIU = C('#a3b3b3'), FOGLIA_SU = C('#fffbe0');   // grigi: il verde lo da' il colore di ogni pianta
  const LEGNO0 = C('#4f3626'), LEGNO1 = C('#8a6444');
  const TIPI = {
    // pino a quattro giri di rami
    pino() {
      const mu = mucchio();
      tubo(mu, [[0, -0.5, 0, 0.3], [0, 1.4, 0, 0.2], [0, 3, 0, 0.1]], 6, LEGNO0, LEGNO1);
      [[1.1, 2.4, 2.0], [2.35, 2.2, 1.62], [3.5, 2.0, 1.24], [4.55, 1.9, 0.86]].forEach((s, i) => gonna(mu, s[0], s[1], s[2], 8, FOGLIA_GIU, FOGLIA_SU, i * 0.9));
      return { geo: chiudi(mu, true), raggio: 2.0 };
    },
    // pino lontano: due giri soli
    pinoL() {
      const mu = mucchio();
      tubo(mu, [[0, -0.5, 0, 0.26], [0, 2, 0, 0.14]], 4, LEGNO0, LEGNO1);
      gonna(mu, 1.1, 3.2, 1.9, 6, FOGLIA_GIU, FOGLIA_SU, 0); gonna(mu, 3.1, 3.2, 1.25, 6, FOGLIA_GIU, FOGLIA_SU, 0.6);
      return { geo: chiudi(mu, true), raggio: 1.9 };
    },
    // albero a foglia larga: tronco un po' storto con due rami, chioma a cinque masse
    latifoglia() {
      const mu = mucchio(), cn = [0, 3.9, 0];
      tubo(mu, [[0, -0.5, 0, 0.4], [0.04, 0.5, 0, 0.26], [-0.08, 1.9, 0.05, 0.2], [0.02, 3.3, 0, 0.12]], 6, LEGNO0, LEGNO1);
      tubo(mu, [[-0.06, 1.7, 0.04, 0.12], [-0.8, 2.7, 0.3, 0.06]], 3, LEGNO0, LEGNO1); tubo(mu, [[0, 2.0, 0, 0.11], [0.75, 2.9, -0.4, 0.06]], 3, LEGNO0, LEGNO1);
      massa(mu, 0.1, 4.9, 0, 1.8, 1.7, 1.8, 1, FOGLIA_GIU, FOGLIA_SU, { cn });
      massa(mu, -1.35, 3.75, 0.5, 1.25, 1.05, 1.25, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      massa(mu, 1.25, 3.95, -0.65, 1.3, 1.1, 1.3, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      massa(mu, 0.35, 3.55, 1.3, 1.0, 0.85, 1.0, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      massa(mu, -0.25, 3.7, -1.35, 1.05, 0.9, 1.05, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      return { geo: chiudi(mu, true), raggio: 2.6 };
    },
    // albero lontano: una massa sola
    latifogliaL() {
      const mu = mucchio();
      tubo(mu, [[0, -0.5, 0, 0.3], [0, 2.6, 0, 0.14]], 4, LEGNO0, LEGNO1);
      massa(mu, 0, 4.0, 0, 2.1, 1.75, 2.1, 1, FOGLIA_GIU, FOGLIA_SU, { grinza: 0.3 });
      return { geo: chiudi(mu, true), raggio: 2.2 };
    },
    // salice sul fiume: chioma larga e i rami lunghi che pendono verso l'acqua
    salice() {
      const mu = mucchio(), cn = [0, 3.6, 0];
      tubo(mu, [[0, -0.5, 0, 0.42], [0.1, 0.8, 0, 0.3], [-0.1, 2.2, 0.1, 0.22], [0, 3.4, 0, 0.12]], 6, LEGNO0, LEGNO1);
      massa(mu, 0, 4.3, 0, 2.2, 1.5, 2.2, 1, FOGLIA_GIU, FOGLIA_SU, { cn });
      massa(mu, -1.4, 3.7, 0.6, 1.3, 1.0, 1.3, 0, FOGLIA_GIU, FOGLIA_SU, { cn }); massa(mu, 1.3, 3.8, -0.7, 1.3, 1.0, 1.3, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      const c0 = C('#c9d6b0'), c1 = C('#f4ffd0');
      for (let i = 0; i < 14; i++) {   // le fronde che pendono: strisce a punta, si muovono molto col vento
        const a = i / 14 * TAU + (i % 2) * 0.2, r = 1.9 + (i % 3) * 0.25, cs = Math.cos(a), sn = Math.sin(a), y1 = 4.1 - (i % 2) * 0.3, y0 = 0.9 + sparso(i, 2, 9) * 1.2, w = 0.34;
        const tl = punto(mu, cs * r + sn * w, y1, sn * r - cs * w, cs * 0.6, 0.8, sn * 0.6, c1, 1, 0.07), tr = punto(mu, cs * r - sn * w, y1, sn * r + cs * w, cs * 0.6, 0.8, sn * 0.6, c1, 1, 0.07);
        const m = punto(mu, cs * (r + 0.25) + sn * w * 0.7, (y1 + y0) / 2, sn * (r + 0.25) - cs * w * 0.7, cs * 0.6, 0.8, sn * 0.6, c0, 1, 0.16), e = punto(mu, cs * (r + 0.2), y0, sn * (r + 0.2), cs * 0.6, 0.8, sn * 0.6, c0, 1, 0.26);
        triFuori(mu, tl, tr, m, 0, 2.5, 0); triFuori(mu, tl, m, e, 0, 2.5, 0);
      }
      return { geo: chiudi(mu, true), raggio: 2.5 };
    },
    // felce del sottobosco: nove foglie larghe che si aprono basse
    felce() {
      const mu = mucchio(), c0 = C('#8a9a8a'), c1 = C('#f6ffd8');
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + (i % 2) * 0.25; filo(mu, 0, 0, 0, Math.cos(a), Math.sin(a), 0.42 + (i % 3) * 0.16, 0.17, 0.75 + (i % 2) * 0.25, c0, c1, 1, 0.12); }
      return { geo: chiudi(mu, true), raggio: 0.9 };
    },
    // palma: tronco curvo e nove foglie lunghe ad arco
    palma() {
      const mu = mucchio(), t0 = C('#7a5c3e'), t1 = C('#b0906a'), cx = 1.7, cy = 5.9;
      tubo(mu, [[0, -0.5, 0, 0.3], [0.2, 1.4, 0, 0.21], [0.6, 3.1, 0, 0.18], [1.15, 4.7, 0, 0.16], [cx, cy, 0, 0.14]], 5, t0, t1);
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TAU + 0.2, cs = Math.cos(a), sn = Math.sin(a), su = (i % 3) * 0.25, riga = [];
        [[0.1, 0.1, 0.34], [1.2, 0.75 + su, 0.5], [2.3, 0.45 + su, 0.4], [3.25, -0.6 + su * 0.5, 0.04]].forEach((q, j) => {
          const x = cx + cs * q[0], z = sn * q[0], y = cy + q[1]; _c.copy(FOGLIA_GIU).lerp(FOGLIA_SU, 0.25 + j * 0.25);
          riga.push(punto(mu, x + sn * q[2], y, z - cs * q[2], cs * 0.2, 1, sn * 0.2, _c, 1, 0.04 + j * 0.07), punto(mu, x - sn * q[2], y, z + cs * q[2], cs * 0.2, 1, sn * 0.2, _c, 1, 0.04 + j * 0.07));
        });
        for (let j = 0; j < 3; j++) { const a0 = riga[j * 2], b0 = riga[j * 2 + 1], c0 = riga[j * 2 + 2], d0 = riga[j * 2 + 3]; mu.i.push(a0, b0, c0, b0, d0, c0, a0, c0, b0, b0, c0, d0); }   // le due facce: si vedono da sopra e da sotto
      }
      massa(mu, cx, cy - 0.1, 0, 0.42, 0.42, 0.42, 0, t0, t1, { tinta: 0 });
      return { geo: chiudi(mu, true), raggio: 3.7 };
    },
    // pino marittimo: tronco alto e nudo, chioma larga e piatta come un ombrello
    pinoMar() {
      const mu = mucchio(), cn = [0, 5.4, 0], t0 = C('#5a3c2a'), t1 = C('#9a6a48');
      tubo(mu, [[0, -0.5, 0, 0.38], [0.15, 2.0, 0, 0.26], [-0.1, 4.2, 0.1, 0.22], [0.1, 6.3, 0, 0.14]], 6, t0, t1);
      tubo(mu, [[-0.05, 4.4, 0.1, 0.13], [-1.5, 6.3, 0.6, 0.06]], 3, t0, t1); tubo(mu, [[0, 4.9, 0, 0.12], [1.4, 6.4, -0.7, 0.06]], 3, t0, t1);
      massa(mu, 0, 7.3, 0, 3.0, 1.05, 3.0, 1, FOGLIA_GIU, FOGLIA_SU, { cn, grinza: 0.18 });
      massa(mu, -1.8, 6.85, 0.8, 1.8, 0.8, 1.8, 0, FOGLIA_GIU, FOGLIA_SU, { cn }); massa(mu, 1.7, 6.95, -0.9, 1.9, 0.8, 1.9, 0, FOGLIA_GIU, FOGLIA_SU, { cn }); massa(mu, 0.4, 6.8, 1.9, 1.6, 0.7, 1.6, 0, FOGLIA_GIU, FOGLIA_SU, { cn });
      return { geo: chiudi(mu, true), raggio: 3.4 };
    },
    // agave: una rosa di foglie grosse e appuntite
    agave() {
      const mu = mucchio(), c0 = C('#8fa39a'), c1 = C('#f2fff0');
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + (i % 2) * 0.3; filo(mu, 0, 0, 0, Math.cos(a), Math.sin(a), i % 2 ? 0.55 : 0.95, 0.16, i % 2 ? 0.75 : 0.4, c0, c1, 1, 0.01); }
      return { geo: chiudi(mu, true), raggio: 0.8 };
    },
    // cespuglio: tre masse basse
    cespuglio() {
      const mu = mucchio(), cn = [0, 0.2, 0];
      massa(mu, 0, 0.6, 0, 0.95, 0.9, 0.95, 0, FOGLIA_GIU, FOGLIA_SU, { cn, piega: 0.02, grinza: 0.3 });
      massa(mu, 0.7, 0.4, 0.25, 0.62, 0.6, 0.62, 0, FOGLIA_GIU, FOGLIA_SU, { cn, piega: 0.02 });
      massa(mu, -0.55, 0.35, -0.4, 0.6, 0.58, 0.6, 0, FOGLIA_GIU, FOGLIA_SU, { cn, piega: 0.02 });
      return { geo: chiudi(mu, true), raggio: 1.3 };
    },
    // ciuffo d'erba: otto fili che si aprono a ventaglio
    ciuffo() {
      const mu = mucchio(), c0 = C('#9aa894'), c1 = C('#ffffe6');
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + (i % 2) * 0.3, h = 0.5 + sparso(i, 1, 2) * 0.5; filo(mu, Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06, Math.cos(a), Math.sin(a), i % 4 === 0 ? 0.95 : h, 0.085, i % 4 === 0 ? 0.1 : 0.22 + sparso(i, 3, 1) * 0.3, c0, c1, 1); }
      return { geo: chiudi(mu, true), raggio: 0.5 };
    },
    // canne e tife sulla riva: foglie lunghe, steli dritti e le "pannocchie" marroni
    canne() {
      const mu = mucchio(), v0 = C('#6f9a44'), v1 = C('#c9dc7a'), m0 = C('#6a4426'), m1 = C('#8f5c32');
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * TAU + 0.3, x = Math.cos(a) * 0.14, z = Math.sin(a) * 0.14, h = 1.4 + sparso(i, 5, 2) * 0.9, dx = Math.cos(a), dz = Math.sin(a);
        filo(mu, x, -0.3, z, dx, dz, h + 0.3, 0.055, 0.12 + (i % 2) * 0.32, v0, v1, 0, 0.03);
        if (i % 3 === 0) {   // lo stelo dritto con la pannocchia
          const hh = h * 1.05, ox = x * 2.4, oz = z * 2.4;
          tubo(mu, [[ox, -0.3, oz, 0.035], [ox, hh - 0.3, oz, 0.028]], 3, v0, v1, 0, 0.03);
          tubo(mu, [[ox, hh - 0.3, oz, 0.085], [ox, hh + 0.14, oz, 0.085], [ox, hh + 0.42, oz, 0.012]], 3, m0, m1, 0, 0.03);
        }
      }
      return { geo: chiudi(mu, true), raggio: 0.6 };
    },
    // fiori: quattro steli con la testa colorata (il colore lo sceglie ogni macchia di fiori)
    fiori() {
      const mu = mucchio(), v0 = C('#4f7a3a'), v1 = C('#7fae4a'), bianco = C('#ffffff'), cuore = C('#ffd84a');
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9, r = 0.1 + i * 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.3 + sparso(i, 7, 3) * 0.22, k = h * h * 0.25;
        const s0 = punto(mu, x - 0.02, 0, z, 0, 1, 0, v0, 0, 0), s1 = punto(mu, x + 0.02, 0, z, 0, 1, 0, v0, 0, 0), s2 = punto(mu, x, h, z, 0, 1, 0, v1, 0, k); mu.i.push(s0, s1, s2, s0, s2, s1);
        const cc = punto(mu, x, h + 0.05, z, 0, 1, 0, cuore, 0, k), pet = [];
        for (let q = 0; q < 5; q++) { const b = q / 5 * TAU; pet.push(punto(mu, x + Math.cos(b) * 0.14, h, z + Math.sin(b) * 0.14, Math.cos(b) * 0.3, 0.95, Math.sin(b) * 0.3, bianco, 1, k)); }
        for (let q = 0; q < 5; q++) triFuori(mu, cc, pet[q], pet[(q + 1) % 5], x, -5, z);
      }
      return { geo: chiudi(mu, true), raggio: 0.5 };
    }
  };
  const LONTANI = { pino: 'pinoL', latifoglia: 'latifogliaL', salice: 'latifogliaL' };   // la versione leggera, da lontano
  const PICCOLE = { ciuffo: 1, canne: 1, fiori: 1, cespuglio: 1, felce: 1, agave: 1 };
  const _tipi = {};
  const tipo = n => _tipi[n] || (_tipi[n] = TIPI[n]());

  /* ---------- materiali (fatti una volta sola) ---------- */
  const uVento = { value: 0 };
  let _mat = null;
  function materiali() {
    if (_mat) return _mat;
    // piante: il colore di ogni pianta tinge solo le foglie, e il vento le piega (di piu' in alto)
    const veg = () => {
      const m = new T.MeshLambertMaterial({ vertexColors: true });
      m.onBeforeCompile = sh => {
        sh.uniforms.uVento = uVento;
        sh.vertexShader = 'attribute vec2 v2;\nuniform float uVento;\n' + sh.vertexShader
          .replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\n\tvColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, v2.x );\n#endif')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n\tfloat fV = uVento + instanceMatrix[3].x * 0.23 + instanceMatrix[3].z * 0.17;\n\ttransformed.x += sin( fV ) * v2.y; transformed.z += cos( fV * 0.83 ) * v2.y * 0.7;\n#endif');
      };
      return m;
    };
    _mat = { veg: veg(), solidi: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), terra: {} };
    return _mat;
  }
  // la grana della terra: macchie morbide, puntini e trattini (va bene su erba, sabbia e roccia: il colore lo danno i vertici)
  function matTerra(tipoT) {
    const mt = materiali();
    if (mt.terra[tipoT]) return mt.terra[tipoT];
    const N = 256, [cv, x] = B.tela(N, N);
    let s = 77; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const giro = fn => { for (let ox = -N; ox <= N; ox += N) for (let oy = -N; oy <= N; oy += N) fn(ox, oy); };   // disegna anche oltre i bordi: la texture si ripete senza righe
    x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 70; i++) { const px = r() * N, py = r() * N, rr = 14 + r() * 30, ch = r() < 0.5; giro((ox, oy) => { const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rr); g.addColorStop(0, ch ? 'rgba(255,255,255,.34)' : 'rgba(140,140,140,.3)'); g.addColorStop(1, 'rgba(200,200,200,0)'); x.fillStyle = g; x.fillRect(px + ox - rr, py + oy - rr, rr * 2, rr * 2); }); }
    for (let i = 0; i < 2200; i++) {
      const px = r() * N, py = r() * N, a = r() * TAU, l = 2 + r() * 5, ch = r() < 0.55;
      x.strokeStyle = ch ? 'rgba(255,255,255,' + (0.3 + r() * 0.4) + ')' : 'rgba(100,100,100,' + (0.22 + r() * 0.3) + ')'; x.lineWidth = 1 + r() * 1.2;
      giro((ox, oy) => { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); });
    }
    if (tipoT === 'parete') {   // roccia a strati: fasce di colori diversi, righe scure tra uno strato e l'altro, crepe
      const FASCE = ['#e6d2b4', '#d2b494', '#c49c78', '#efe0c8', '#b89a80', '#dcc4a6', '#cdb090', '#f2e8d4', '#c2a488', '#e0c8a8'];
      let y = 0, i = 0;
      while (y < N + 20) {
        const h = 7 + r() * 24, per = 1 + Math.floor(r() * 3), amp = 1 + r() * 3.5, fase = r() * TAU;
        x.fillStyle = FASCE[(i * 3 + Math.floor(r() * 2)) % FASCE.length]; x.beginPath(); x.moveTo(0, N + 40);
        for (let px = 0; px <= N; px += 8) x.lineTo(px, y + Math.sin(px / N * TAU * per + fase) * amp);
        x.lineTo(N, N + 40); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(70,50,40,' + (0.25 + r() * 0.35) + ')'; x.lineWidth = 1 + r() * 1.6; x.beginPath();
        for (let px = 0; px <= N; px += 8) { const yy = y + Math.sin(px / N * TAU * per + fase) * amp; if (px) x.lineTo(px, yy); else x.moveTo(px, yy); }
        x.stroke(); y += h; i++;
      }
      for (let k = 0; k < 46; k++) { const px = r() * N, py = r() * N, l = 10 + r() * 40; x.strokeStyle = 'rgba(60,45,38,' + (0.15 + r() * 0.3) + ')'; x.lineWidth = 1 + r(); giro((ox, oy) => { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + (r() - 0.5) * 8, py + oy + l * 0.5); x.lineTo(px + ox + (r() - 0.5) * 10, py + oy + l); x.stroke(); }); }
      for (let k = 0; k < 900; k++) { x.fillStyle = r() < 0.5 ? 'rgba(255,250,240,.2)' : 'rgba(70,55,45,.16)'; x.fillRect(r() * N, r() * N, 1 + r() * 3, 1 + r() * 2); }
    }
    const t = B.tex(cv, true);
    return (mt.terra[tipoT] = new T.MeshLambertMaterial({ vertexColors: true, map: t }));
  }

  // l'acqua che cade: fili bianchi e azzurri su fondo trasparente, sfumata ai lati (scorre spostando la texture)
  let _texCascata = null;
  function texCascata() {
    if (_texCascata) return _texCascata;
    const [cv, x] = B.tela(64, 256);
    let s = 31; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    x.fillStyle = 'rgba(170,215,235,.62)'; x.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 70; i++) {
      const px = r() * 64, w = 1 + r() * 3.5, y0 = r() * 256, l = 60 + r() * 150;
      x.fillStyle = r() < 0.7 ? 'rgba(255,255,255,' + (0.35 + r() * 0.5) + ')' : 'rgba(120,180,215,' + (0.3 + r() * 0.3) + ')';
      [0, -256].forEach(o => x.fillRect(px, y0 + o, w, l));
    }
    x.globalCompositeOperation = 'destination-in';
    const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(0,0,0,1)'); g.addColorStop(0.8, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    _texCascata = B.tex(cv, true); return _texCascata;
  }

  /* =====================================================================
     I TEMI: quello che cambia da una mappa all'altra
     off / alt = la riva in sezione: distanza dal bordo del canale e altezza (dal fondo fino alle colline)
     ===================================================================== */
  const SABBIA = C('#dccb9c'), FONDO = C('#7c8468');
  const TEMI = {
    lago: {
      off: [-15, -7, -2.5, 0.3, 1.7, 3.6, 7, 12, 20, 32, 52, 85], alt: [-4.2, -3.2, -1.0, -0.12, 0.32, 0.62, 1.1, 2.0, 3.6, 6.5, 11, 19], colline: 6,
      erba: ['#7dbb58', '#5aa24a', '#a2cf66'], lontano: '#6a9a66', sabbia: '#dccb9c', kSabbia: 4,
      alberi: { passo: 4, quanti: 0.6, da: 5.5, a: 22, tipi: [['pino', 0.45], ['latifoglia', 0.55]] },
      bosco: { passo: 5, quanti: 0.75, da: 22, a: 82, soglia: 0.46, tipi: [['pinoL', 0.5], ['latifogliaL', 0.5]] },
      verdi: { pino: ['#2f7d4c', '#3a8f52', '#2a6e52', '#4a9a4e'], latifoglia: ['#4fa548', '#66b84a', '#3f9550', '#86c24e', '#6fb04a', '#e0a83a', '#d9823a'], cespuglio: ['#6fb555', '#84c45a', '#5aa552', '#9acb5e'] },
      ciuffi: 1, canne: 0.36, fiori: 1, cespugli: 1, sassi: 120, case: 16, montagne: '#8196c4', neve: true
    },
    // FIUME NEL BOSCO: rive basse di terra, bosco fitto fin sull'acqua, salici, felci, tronchi caduti col muschio
    fiume: {
      off: [-11, -6, -2.2, 0.3, 1.2, 2.4, 5, 10, 18, 30, 50, 85], alt: [-3.8, -3.0, -0.9, -0.12, 0.3, 0.55, 0.8, 1.3, 2.4, 4.5, 8, 14], colline: 7,
      erba: ['#5f9a48', '#477f3e', '#74aa50'], lontano: '#3f7448', sabbia: '#9a8660', kSabbia: 4,
      alberi: { passo: 2.8, quanti: 0.85, da: 2.9, a: 15, grande: [1.0, 1.75], tipi: [['salice', 0.09], ['pino', 0.31], ['latifoglia', 0.6]] },
      bosco: { passo: 3, quanti: 0.9, da: 15, a: 62, soglia: 0.1, tipi: [['pinoL', 0.45], ['latifogliaL', 0.55]] },
      verdi: { pino: ['#215f44', '#2a6e48', '#1f5846', '#2f7a4a'], latifoglia: ['#3a8a42', '#4f9c44', '#2f7844', '#62a846', '#3f8f52'], salice: ['#7fb04a', '#8fbb52', '#74a54a'], cespuglio: ['#4f964a', '#62a84c', '#3f8448'], felce: ['#4f9a44', '#66ad48', '#3f8a4a'] },
      ciuffi: 1.2, canne: 0.42, fiori: 0.5, cespugli: 1.3, felci: 0.8, tronchi: 44, sassi: 130, sasso: '#7f8574', muschio: '#6a9a4a',
      case: 4, stileCase: 'legno', montagne: '#5f7f8f', neve: false,
      acqua: { basso: '#4fae84', profondo: '#0d463a', sabbia: '#8f8058' }, nebbia: [110, 560]
    },
    // MARE APERTO: da un lato la costa (spiaggia, ombrelloni, pini marittimi, palme, ulivi, case bianche, scogliere chiare),
    // dall'altro, verso il sole, il mare aperto: una lingua di sabbia e scogli, isolotti con le palme, il faro, faraglioni, vele e isole lontane
    mare: {
      off: [-19, -7, -2.5, 0.3, 2, 5, 9, 14, 22, 36, 58, 95], alt: [-4.2, -3.2, -1.0, -0.12, 0.4, 0.8, 1.2, 2.0, 4, 7.5, 12, 18],
      offS: [-19, -7, -2.5, 0.3, 1.6, 3.4, 5.6, 8, 11, 16, 30, 60], altS: [-4.2, -3.2, -1.0, -0.12, 0.5, 0.85, 0.7, 0.1, -1.2, -3, -4.6, -5],
      sezione(ctx, sg, z, S) {
        const nz = ctx.nz, TM = ctx.TM, n = TM.off.length;
        if (sg > 0) {   // la costa: spiaggia larga, e ogni tanto un promontorio con la scogliera a picco
          const pr = liscio(0.56, 0.74, nz(z / 95 + 3, 17));
          for (let k = 0; k < n; k++) {
            let off = TM.off[k], y = TM.alt[k];
            if (k >= 5) { const q = k - 5; y += pr * Math.min(17, 5.5 + q * 3.2) * (0.8 + nz(z / 14, k) * 0.4); if (q < 4) off = lerp(off, 2.4 + q * 1.5, pr); }
            if (k >= 8) { y = y * (0.55 + nz(z / 58 + 7.3, k * 0.37 + 3) * 0.9) + (pr > 0.1 ? 4 * pr : 0); off += (nz(z / 27 + 9, k + 3.1) - 0.5) * (TM.off[k] - TM.off[k - 1]) * 0.5; }
            S.off[k] = off; S.y[k] = y;
          }
        } else {        // il mare aperto: una lingua bassa di sabbia che ogni tanto diventa un isolotto
          const is = Math.max(liscio(0.5, 0.72, nz(z / 50, 33)), liscio(34, 10, Math.abs(z - TM.faroZ(ctx))));
          for (let k = 0; k < n; k++) {
            let y = TM.altS[k];
            if (k >= 4 && k <= 7) y += is * [0.5, 1.7, 2.0, 1.1][k - 4] + (nz(z / 11, k + 40) - 0.5) * (k === 4 ? 0.2 : 0.6);
            S.off[k] = TM.offS[k]; S.y[k] = y;
          }
        }
      },
      faroZ: ctx => Math.round(ctx.L * 0.46),
      colore(ctx, sg, k, x, y, z, out) {
        const S = ctx.S, nz = ctx.nz, n = nz(x / 5, z / 5);
        if (k < 3) return out.set('#ecdcae').lerp(_c2.set('#6f9aa0'), clamp(-y / 3.5, 0, 1));
        out.set('#f0e0b2').offsetHSL(0, 0, (n - 0.5) * 0.06 - (k === 3 ? 0.08 : 0));
        if (sg < 0 || k < 5) return out;
        const pend = (S.y[k] - S.y[k - 1]) / Math.max(0.5, S.off[k] - S.off[k - 1]);
        if (pend > 0.75 || (k < 10 && (S.y[k + 1] - S.y[k]) / Math.max(0.5, S.off[k + 1] - S.off[k]) > 0.9)) return out.set('#efe6d0').lerp(_c2.set('#cdbb98'), nz(x / 3 + y, z / 6));   // scogliera chiara
        if (k >= 7 || y > 1.7) { const a = nz(x / 13, z / 13), b = nz(x / 41 + 5, z / 41); out.set('#aab468').lerp(_c2.set('#8ea658'), liscio(0.3, 0.7, b)).lerp(_c2.set('#c9c07c'), liscio(0.5, 0.85, a)).lerp(_c2.set('#8f9f6a'), liscio(30, 85, S.off[k]) * 0.7); }
        return out;
      },
      erba: ['#b9bf72', '#a2ae62', '#cfc884'], lontano: '#8f9f6a', sabbia: '#f0e0b2', kSabbia: 6, latoVerde: 1, fascia: 7,
      alberi: { passo: 5, quanti: 0.55, da: 9.5, a: 30, lato: 1, ripido: 2.2, grande: [0.85, 1.35], tipi: [['pinoMar', 0.34], ['palma', 0.2], ['latifoglia', 0.46]] },
      bosco: { passo: 6, quanti: 0.6, da: 30, a: 80, lato: 1, soglia: 0.5, tipi: [['latifogliaL', 0.8], ['pinoL', 0.2]] },
      verdi: { pino: ['#3f7d4c', '#4a8a4e'], pinoMar: ['#3f8a4a', '#4f984e', '#35784a'], palma: ['#5faa48', '#72b84c', '#4f9a4a'], latifoglia: ['#8fa878', '#9db586', '#7f9a6c', '#a8b88a'], cespuglio: ['#5f8f4a', '#74a052', '#4f7f48', '#8aa85a'], agave: ['#6fa58a', '#82b598', '#5f9580'] },
      ciuffi: 0.7, fiori: 0.6, cespugli: 1.2, sassi: 300, sasso: '#8f887a', sassoGrande: 1.7,
      case: 15, stileCase: 'mare', latoCase: 1, montagne: '#a8b6cc', neve: false, latoMonti: 1,
      acqua: { basso: '#32b6dc', profondo: '#0a4fa2', sabbia: '#c8e6d8' }, nebbia: [190, 740], luce: { tinta: '#fff2d2', quanto: 0.25, hemi: 1.08, sole: 1.08 },
      prima(ctx) {
        const { P, MZ, L, rnd, tra, quota, pezzo, lato, occupato, Z0, Z1 } = ctx, TM = ctx.TM;
        // il faro sull'isolotto, in mezzo al percorso
        const zf = TM.faroZ(ctx), xf = lato(-1, zf, 6.2); faro(pezzo(zf).solidi, xf, quota(-1, 6.2, zf) - 0.3, zf); occupato.push([xf, zf, 4]);
        // ombrelloni sulla spiaggia, a gruppetti
        for (let z = 30; z < L; z += 9) {
          if (ctx.nz(z / 40, 91) < 0.52) continue;
          const d = tra(3.6, 7.5), x = lato(1, z, d); ctx.sezione(1, z); if (ctx.S.y[5] > 1.6) continue;   // niente ombrelloni sotto la scogliera
          ombrellone(pezzo(z).solidi, x, quota(1, d, z), z, ['#e8483a', '#2f8fd8', '#f2b63a', '#3fae7a', '#e86aa0'][Math.floor(rnd() * 5)], rnd() * TAU);
        }
        // faraglioni: scogli alti che escono dal mare aperto
        for (let i = 0; i < 16; i++) { const z = Z0 + 60 + rnd() * (Z1 - Z0 - 120), d = tra(22, 46), s = tra(1.8, 3.6); sasso(pezzo(z, 4).solidi, lato(-1, z, d), s * 0.6, z, s, s * tra(1.3, 2.4), s * tra(0.8, 1.1), '#9a917f', rnd); }
        // isole lontane e barche a vela ferme al largo
        for (let i = 0; i < 9; i++) { const z = Z0 + 80 + i * (Z1 - Z0) / 9 + rnd() * 60, r = tra(40, 85); monte(pezzo(z, r).solidi, P.cx(z) - (MZ + tra(210, 420)), -3, z, r, tra(16, 42), '#a9a57a', false, rnd); }
        for (let i = 0; i < 9; i++) { const z = 40 + i * (L / 9) + rnd() * 70; vela(pezzo(z).solidi, P.cx(z) - (MZ + tra(52, 130)), z, tra(0.9, 1.5), rnd() * TAU, i); }
        // il mare lontano: una distesa piatta sotto l'acqua vera, che arriva all'orizzonte (il colore lo sceglie il gioco con l'ora del giorno)
        // vicino e' blu scuro come l'acqua profonda, poi schiarisce verso l'orizzonte
        const za = Z0 - 850, zb = Z1 + 850, xs = [130, -70, -300, -1570], ks = [[0.3, 0.42, 0.68], [0.3, 0.42, 0.68], [1, 1, 1], [1, 1, 1]], gm = new T.BufferGeometry(), vp = [], vc = [];
        xs.forEach((x, i) => { vp.push(x, -0.55, za, x, -0.55, zb); vc.push(...ks[i], ...ks[i]); });
        gm.setAttribute('position', new T.Float32BufferAttribute(vp, 3)); gm.setAttribute('color', new T.Float32BufferAttribute(vc, 3)); gm.setIndex([0, 2, 1, 2, 3, 1, 2, 4, 3, 4, 5, 3, 4, 6, 5, 6, 7, 5]);
        const m = new T.Mesh(gm, API.mareLontano); m.frustumCulled = false; m.userData.paesaggio = true; ctx.gruppo.add(m);
      },
      dopo(ctx) {
        const { rnd, tra, quota, pianta, tinta, lato, libero, pezzo, Z0, Z1, TM, nz } = ctx;
        // sulla lingua di sabbia: scogli, e sugli isolotti palme, agavi ed erba secca
        for (let z = Z0 + 6; z < Z1 - 6; z += 2.6) {
          const zz = z + (rnd() - 0.5) * 2, d = tra(2.2, 7), x = lato(-1, zz, d), y = quota(-1, d, zz);
          if (ctx.pontile(zz, d - 2) || !libero(x, zz, 1.5)) continue;
          if (y > 1.5) {
            const u = rnd();
            if (u < 0.2 && d > 3.8) { const s = tra(0.75, 1.1), dp = Math.max(d, 3.5 * s + 1.3); pianta('palma', lato(-1, zz, dp), quota(-1, dp, zz) - 0.2, zz, s, tinta(TM.verdi.palma), s * tra(0.9, 1.2)); }   // le foglie restano fuori dal canale
            else if (u < 0.45) pianta('agave', x, y, zz, tra(0.9, 1.6), tinta(TM.verdi.agave, 0.08));
            else if (u < 0.8) pianta('ciuffo', x, y - 0.03, zz, tra(1, 1.7), tinta(TM.erba, 0.08));
            else pianta('cespuglio', x, y - 0.05, zz, tra(0.6, 1.1), tinta(TM.verdi.cespuglio, 0.1));
          } else if (rnd() < 0.42) { const s = tra(0.5, 1.5); sasso(pezzo(zz).solidi, x, y - s * 0.1, zz, s, s * tra(0.5, 0.9), s, '#8a8274', rnd); }
        }
        // agavi sulla costa, tra la spiaggia e la macchia
        for (let z = Z0 + 6; z < Z1 - 6; z += 5) { const zz = z + (rnd() - 0.5) * 4, d = tra(7, 20), x = lato(1, zz, d); if (libero(x, zz, 1) && nz(x / 9, zz / 9) > 0.4) pianta('agave', x, quota(1, d, zz), zz, tra(1, 1.9), tinta(TM.verdi.agave, 0.08)); }
      }
    },
    // GOLA DI ROCCIA: pareti alte a strati con due cenge, cascate con la schiuma, pini in cima e sulle cenge, un ponte di corde
    gola: {
      off: [-12.5, -6, -2.2, 0.3, 1.5, 2.3, 3.1, 4.1, 6.4, 7.2, 8.2, 11.4, 12.4, 14, 24, 48, 90],
      alt: [-5, -4, -1.2, -0.12, 0.45, 5, 10, 15, 16, 22, 28, 29.5, 35, 40, 43, 50, 62], parete: true,
      sezione(ctx, sg, z, S) {
        const nz = ctx.nz, TM = ctx.TM, H = 0.8 + nz(z / 70 + sg * 11, 5) * 0.5, pancia = (nz(z / 38 + sg * 3, 9) - 0.5) * 3.6;   // pareti piu' o meno alte, che entrano ed escono
        for (let k = 0; k < TM.off.length; k++) {
          let off = TM.off[k], y = TM.alt[k];
          if (k === 4) y += nz(z / 6, sg * 2 + 1) * 0.5;
          if (k >= 5) {
            y *= H; off += pancia + (nz(z / 9 + k * 1.7, sg * 4 + k) - 0.5) * (k < 13 ? 2.1 : 6);
            if (k >= 14) y += (nz(z / 30, k + sg) - 0.5) * 12;
            off = Math.max(off, 1.6 + (k - 5) * 0.15);   // la parete non entra mai nel canale
          }
          S.off[k] = off; S.y[k] = y;
        }
      },
      colore(ctx, sg, k, x, y, z, out) {
        const n = ctx.nz(x / 7 + k, z / 7);
        if (k < 3) return out.set('#7a7f80').multiplyScalar(1 - Math.min(0.5, -y / 9));
        if (k < 5) return out.set('#b3aa9a').offsetHSL(0, 0, (n - 0.5) * 0.1);
        if (k >= 13) return out.set(k === 13 ? '#9aa57a' : '#7f9a62').lerp(_c2.set('#6f8f6a'), liscio(30, 85, ctx.S.off[k]) * 0.7).offsetHSL(0, 0, (n - 0.5) * 0.08);
        out.set('#fff6ea').lerp(_c2.set('#d6c4b0'), n);
        if (k === 5) out.multiplyScalar(0.78);                                             // bagnato vicino all'acqua
        if (k === 7 || k === 8 || k === 10 || k === 11) out.lerp(_c2.set('#9fb57a'), 0.45);   // muschio sulle cenge
        return out;
      },
      uv(ctx, sg, k, x, y, z, uv, q) { uv[q] = z / 26 + sg * 0.37; uv[q + 1] = (y + z * 0.04 + ctx.nz(z / 16, k * 0.6) * 1.6) / 21; },
      erba: ['#7f9a62', '#6f8a5a', '#8fa56a'], lontano: '#7a8a6a', sabbia: '#b3aa9a', kSabbia: 4, fascia: 0.6,
      bosco: { passo: 5, quanti: 0.8, da: 18, a: 70, soglia: 0.35, tipi: [['pinoL', 0.9], ['latifogliaL', 0.1]] },
      verdi: { pino: ['#2a6650', '#2f7250', '#245c4c', '#356f48'], latifoglia: ['#5a9a4e', '#6aa552'], cespuglio: ['#6f9a52', '#82a85a', '#5f8a4e'] },
      ciuffi: 0.7, canne: 0.16, ponti: [0.36, 0.72], sassi: 240, sasso: '#9a9186', sassoGrande: 1.5,
      acqua: { basso: '#3f9eb0', profondo: '#08324e', sabbia: '#8a8f8a' }, nebbia: [90, 520], luce: { tinta: '#a8c0ea', quanto: 0.35, hemi: 1.15, sole: 0.85 },
      dopo(ctx) {
        const { P, MZ, L, S, rnd, tra, pianta, tinta, TM, Z0, Z1 } = ctx, k7 = 7, k10 = 10, kT = 13;
        // pini e cespugli sulle due cenge e sul bordo in cima (contro il cielo)
        for (let z = Z0 + 8; z < Z1 - 8; z += 4.5) [-1, 1].forEach(sg => {
          const zz = z + (rnd() - 0.5) * 3; ctx.sezione(sg, zz);
          const c = P.cx(zz), su = (k, t, giu) => [c + sg * (MZ + lerp(S.off[k], S.off[k + 1], t)), lerp(S.y[k], S.y[k + 1], t) - giu, zz];
          [k7, k10].forEach(k => {
            if (S.off[k + 1] - S.off[k] < 1.4) return;
            const u = rnd();
            if (u < 0.22) { const q = su(k, 0.55, 0.3), s = tra(0.55, 0.95); pianta('pino', q[0], q[1], q[2], s, tinta(TM.verdi.pino), s * tra(1, 1.3)); }
            else if (u < 0.5) { const q = su(k, 0.5, 0.1), s = tra(0.7, 1.3); pianta('cespuglio', q[0], q[1], q[2], s, tinta(TM.verdi.cespuglio, 0.1)); }
            else if (u < 0.75) { const q = su(k, 0.4, 0.05); pianta('ciuffo', q[0], q[1], q[2], tra(1.2, 2), tinta(TM.erba, 0.1)); }
          });
          if (rnd() < 0.5) { const q = su(kT, 0.12 + rnd() * 0.3, 0.3), s = tra(0.9, 1.6); pianta('pino', q[0], q[1], q[2], s, tinta(TM.verdi.pino), s * tra(1, 1.3)); }
        });
        // le cascate: una ogni 150 m circa, un po' a destra e un po' a sinistra
        const cascate = [];
        for (let z = 96, i = 0; z < L - 30; z += 120 + Math.floor(rnd() * 16) * 4, i++) cascate.push([i % 2 ? 1 : -1, z]);
        TM.cascate(ctx, cascate, 4, kT);
        // ponti di corde tesi in alto tra le pareti (TM.ponti: dove, lungo il percorso; lista vuota = nessuno)
        (TM.ponti || []).forEach(fr => {
          const z = Math.round(L * fr / 4) * 4, c = P.cx(z); ctx.sezione(-1, z); const ax = c - (MZ + S.off[kT] + 1.5), ay = S.y[kT]; ctx.sezione(1, z); const bx = c + MZ + S.off[kT] + 1.5, by = S.y[kT];
          ponteCorde(ctx.pezzo(z).solidi, ax, ay, bx, by, z);
        });
      },
      // cascate: una striscia d'acqua che scende lungo la parete (stessi punti della roccia), schiuma e sbuffi in fondo
      cascate(ctx, lista, k0, k1) {
        const { P, MZ, S, anim } = ctx, pos = [], uv = [], idx = [], sch = mucchio(), bianco = C('#ffffff');
        let nv = 0;
        lista.forEach(([sg, z]) => {
          const col = [-4, 0, 4].map(dz => { ctx.sezione(sg, z + dz); const c = P.cx(z + dz), l = []; for (let k = k0; k <= k1; k++) l.push([c + sg * (MZ + S.off[k]), S.y[k]]); return l; });
          const righe = k1 - k0 + 1, base = nv; let lung = 0;
          for (let j = 0; j < righe; j++) {
            if (j) lung += Math.hypot(col[1][j][0] - col[1][j - 1][0], col[1][j][1] - col[1][j - 1][1]);
            [-0.8, -0.4, 0, 0.4, 0.8].forEach((t, q) => {   // cinque fili: al centro l'acqua sta piu' in fuori (ha spessore)
              const a = col[1][j], b = col[t < 0 ? 0 : 2][j], w = Math.abs(t), x = lerp(a[0], b[0], w) - sg * (0.3 + Math.cos(t * 1.9) * 0.8), y = j === 0 ? 0.05 : lerp(a[1], b[1], w) + 0.1;
              pos.push(x, y, z + t * 4); uv.push(q / 4, -lung / 9); nv++;
            });
          }
          for (let j = 0; j < righe - 1; j++) for (let q = 0; q < 4; q++) { const a = base + j * 5 + q, b = a + 1, c = a + 5, d = c + 1; idx.push(a, b, c, b, d, c); }
          // schiuma dove l'acqua arriva: un cuscino basso e bianco e qualche sbuffo
          const fx = col[1][0][0] + sg * 0.6;
          for (let q = 0; q < 9; q++) massa(sch, fx - sg * (q % 2) * 0.45, 0.1 + (q % 3) * 0.25, z + (q - 4) * 0.85, 0.7 + (q % 2) * 0.25, 0.45 + (q % 3) * 0.2, 1.0, 1, bianco, bianco, { tinta: 0, piega: 0, grinza: 0.35 });
        });
        if (!nv) return;
        const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals();
        const tx = texCascata(), acqua = new T.Mesh(ge, new T.MeshLambertMaterial({ map: tx, transparent: true, depthWrite: false, side: T.DoubleSide, emissive: 0x6f8fa0, emissiveIntensity: 0.55 }));
        const sbuffi = new T.Mesh(chiudi(sch), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa5b0, emissiveIntensity: 0.5, transparent: true, opacity: 0.82, depthWrite: false }));
        acqua.frustumCulled = sbuffi.frustumCulled = false; acqua.renderOrder = 1; sbuffi.renderOrder = 2;
        const g = new T.Group(); g.userData.paesaggio = true; g.add(acqua, sbuffi); ctx.gruppo.add(g);
        anim.push(t => { tx.offset.y = t * 0.55; sbuffi.scale.y = 1 + Math.sin(t * 7) * 0.12 + Math.sin(t * 11.3) * 0.06; });
      }
    }
  };

  /* =====================================================================
     COSTRUISCI
     ===================================================================== */
  function costruisci(gr, P, o) {
    const { Z0, Z1, seme, anim } = o, L = P.L, MZ = P.mezza, tema = TEMI[P.tema] ? P.tema : 'lago', TM = TEMI[tema];
    const rnd = R().caso((seme >>> 0) * 31 + 7), nz = rumore(seme >>> 0), mt = materiali();
    const tra = (a, b) => a + rnd() * (b - a), scegli = l => l[Math.floor(rnd() * l.length) % l.length];
    const nv = TM.off.length, S = { off: new Float32Array(nv), y: new Float32Array(nv) };

    /* ---- i pezzi del percorso ---- */
    const nP = Math.ceil((Z1 - Z0) / PEZZO), pezzi = [];
    for (let i = 0; i < nP; i++) { const g = new T.Group(), gp = new T.Group(), gv = new T.Group(); g.userData.paesaggio = true; gr.add(g); g.add(gp, gv); pezzi.push({ g, gp, gv, code: [], z0: Z0 + i * PEZZO, z1: Z0 + (i + 1) * PEZZO, solidi: mucchio(), piante: {} }); }
    const pezzo = (z, r) => { const pz = pezzi[clamp(Math.floor((z - Z0) / PEZZO), 0, nP - 1)]; if (r) { pz.z0 = Math.min(pz.z0, z - r); pz.z1 = Math.max(pz.z1, z + r); } return pz; };

    /* ---- la riva in sezione a una certa z: riempie S.off e S.y ---- */
    const sezione = TM.sezione ? (sg, z) => TM.sezione(ctx, sg, z, S) : (sg, z) => {
      for (let k = 0; k < nv; k++) {
        let off = TM.off[k], y = TM.alt[k];
        if (k >= TM.colline) {   // colline: su e giu' morbidi, diversi sulle due rive
          const a = nz(z / 58 + sg * 7.3, k * 0.37 + 3), b = nz(z / 19 + 31, k * 1.31 + sg);
          y = y * (0.5 + a * 0.95) + (b - 0.5) * y * 0.3; off += (nz(z / 27 + 9, k + sg * 3.1) - 0.5) * (TM.off[k] - TM.off[k - 1]) * 0.5;
        }
        S.off[k] = off; S.y[k] = y;
      }
    };
    // altezza della terra a distanza d dal bordo del canale
    const quota = (sg, d, z) => {
      sezione(sg, z);
      for (let k = 3; k < nv - 1; k++) if (d < S.off[k + 1]) return lerp(S.y[k], S.y[k + 1], clamp((d - S.off[k]) / (S.off[k + 1] - S.off[k]), 0, 1));
      return S.y[nv - 1];
    };
    const ERBA = TM.erba.map(C), LONT = C(TM.lontano), SAB = C(TM.sabbia);
    // colore della terra in un punto (i vertici: la grana la aggiunge la texture)
    const colore = TM.colore ? (sg, k, x, y, z) => TM.colore(ctx, sg, k, x, y, z, _c) : (sg, k, x, y, z) => {
      const d = S.off[k];
      if (k < 3) return _c.copy(SAB).lerp(FONDO, clamp(-y / 3.5, 0, 1));
      if (k < TM.kSabbia) return _c.copy(SAB).offsetHSL(0, 0, (nz(x / 3, z / 3) - 0.5) * 0.06 - (k === 3 ? 0.07 : 0));
      const a = nz(x / 13, z / 13), b = nz(x / 41 + 5, z / 41);
      _c.copy(ERBA[0]).lerp(ERBA[1], liscio(0.3, 0.7, b)).lerp(ERBA[2], liscio(0.5, 0.85, a));
      if (k === TM.kSabbia) _c.lerp(SAB, 0.45);
      return _c.lerp(LONT, liscio(30, 85, d) * 0.7);
    };
    const ctx = { P, MZ, Z0, Z1, L, TM, S, nz, rnd, tra, scegli, pezzo, quota, anim, nv, pezzi, gruppo: gr };
    ctx.sezione = sezione;

    /* ---- la terra: due strisce che seguono il canale, poi tagliate nei pezzi ---- */
    const nj = Math.round((Z1 - Z0) / PASSO), perPezzo = PEZZO / PASSO;
    const terre = pezzi.map(() => ({ p: [], n: [], c: [], uv: [], i: [], nv: 0 }));
    [-1, 1].forEach(sg => {
      const tot = (nj + 1) * nv, pos = new Float32Array(tot * 3), col = new Float32Array(tot * 3), uv = new Float32Array(tot * 2), idx = [];
      for (let j = 0; j <= nj; j++) {
        const z = Z0 + j * PASSO, c = P.cx(z); sezione(sg, z);
        for (let k = 0; k < nv; k++) {
          const q = j * nv + k, x = c + sg * (MZ + S.off[k]), y = S.y[k];
          pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z;
          const cc = colore(sg, k, x, y, z); col[q * 3] = cc.r; col[q * 3 + 1] = cc.g; col[q * 3 + 2] = cc.b;
          if (TM.uv) TM.uv(ctx, sg, k, x, y, z, uv, q * 2); else { uv[q * 2] = x / 11; uv[q * 2 + 1] = z / 11; }
        }
      }
      for (let j = 0; j < nj; j++) for (let k = 0; k < nv - 1; k++) {
        const a = j * nv + k, b = a + 1, c2 = a + nv, d = c2 + 1;
        if (sg > 0) idx.push(a, c2, b, b, c2, d); else idx.push(a, b, c2, b, d, c2);
      }
      const tmp = new T.BufferGeometry(); tmp.setAttribute('position', new T.BufferAttribute(pos, 3)); tmp.setIndex(idx); tmp.computeVertexNormals();
      const nor = tmp.attributes.normal.array;
      pezzi.forEach((pz, i) => {
        const te = terre[i], ja = i * perPezzo, jb = Math.min(nj, ja + perPezzo), base = te.nv;
        if (ja >= nj) return;
        for (let q = ja * nv; q < (jb + 1) * nv; q++) { te.p.push(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); te.n.push(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]); te.c.push(col[q * 3], col[q * 3 + 1], col[q * 3 + 2]); te.uv.push(uv[q * 2], uv[q * 2 + 1]); te.nv++; }
        for (let j = 0; j < jb - ja; j++) for (let k = 0; k < nv - 1; k++) {
          const a = base + j * nv + k, b = a + 1, c2 = a + nv, d = c2 + 1;
          if (sg > 0) te.i.push(a, c2, b, b, c2, d); else te.i.push(a, b, c2, b, d, c2);
        }
      });
      tmp.dispose();
    });
    const mTerra = matTerra(TM.parete ? 'parete' : 'terra');
    terre.forEach((te, i) => {
      if (!te.nv) return;
      const ge = new T.BufferGeometry();
      ge.setAttribute('position', new T.Float32BufferAttribute(te.p, 3)); ge.setAttribute('normal', new T.Float32BufferAttribute(te.n, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(te.c, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(te.uv, 2)); ge.setIndex(te.i);
      const m = new T.Mesh(ge, mTerra); m.frustumCulled = false; pezzi[i].g.add(m);
    });

    /* ---- piantare: ogni pianta finisce nell'elenco del suo pezzo ---- */
    const pianta = (nome, x, y, z, s, colore2, sy, ry) => {
      const pz = pezzo(z); (pz.piante[nome] || (pz.piante[nome] = [])).push(x, y, z, s, sy || s, ry == null ? rnd() * TAU : ry, colore2.r, colore2.g, colore2.b);
    };
    // sul bordo: mai dentro il canale (conta anche la chioma)
    const lato = (sg, z, d) => P.cx(z) + sg * (MZ + d);
    const pontile = (z, d) => z > -16 && z < 4 && d < 4;
    const occupato = [];   // posti gia' presi (case): gli alberi stanno alla larga
    const libero = (x, z, r) => !occupato.some(q => Math.abs(q[0] - x) < q[2] + r && Math.abs(q[1] - z) < q[2] + r);
    ctx.pianta = pianta; ctx.lato = lato; ctx.occupato = occupato; ctx.libero = libero; ctx.pontile = pontile;
    const tinta = (lista, forza) => new T.Color(scegli(lista)).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * (forza == null ? 0.08 : forza));
    ctx.tinta = tinta;

    /* ---- le cose ferme di ogni mappa (case, fari, pareti...) prima delle piante: prendono il posto ---- */
    if (TM.case) for (let i = 0; i < TM.case; i++) {
      const z = 40 + i * (L / TM.case) + rnd() * 30, sg = TM.latoCase || (i % 2 ? 1 : -1), d = 10.5 + rnd() * 10, x = lato(sg, z, d);
      casa(pezzo(z).solidi, x, quota(sg, d, z), z, rnd() * TAU, i, TM.stileCase);
      occupato.push([x, z, 6]);   // intorno alla casa resta il prato: si vede dall'acqua
    }
    if (TM.prima) TM.prima(ctx);

    /* ---- alberi vicini alla riva (belli) e bosco sulle colline (leggero) ---- */
    const semina = (cfg, vicino) => {
      if (!cfg) return;
      for (let z = Z0 + 6; z < Z1 - 6; z += cfg.passo) [-1, 1].forEach(sg => {
        if (cfg.lato && cfg.lato !== sg) return;
        if (rnd() > cfg.quanti) return;
        let u = rnd(), nome = cfg.tipi[cfg.tipi.length - 1][0];
        for (const tp of cfg.tipi) { if (u < tp[1]) { nome = tp[0]; break; } u -= tp[1]; }
        const tp = tipo(nome), gd = cfg.grande || (vicino ? [0.85, 1.5] : [0.9, 1.7]), s = tra(gd[0], gd[1]), zz = z + (rnd() - 0.5) * cfg.passo;
        const d = Math.max(vicino ? lerp(cfg.da, cfg.a, Math.pow(rnd(), 1.5)) : tra(cfg.da, cfg.a), tp.raggio * s + 0.4), x = lato(sg, zz, d);
        if (!vicino && nz(x / 34 + 50, zz / 34) < cfg.soglia) return;   // il bosco fa macchie, con i prati in mezzo
        if (Math.abs(zz) < 30 && d < 14) return;                        // spazio per il pontile e la partenza
        if (!libero(x, zz, 2)) return;
        const base = TM.verdi[nome] ? nome : nome.indexOf('pino') === 0 ? 'pino' : 'latifoglia';
        const yy = quota(sg, d, zz); if (cfg.ripido && Math.abs(quota(sg, d + 1.5, zz) - yy) > cfg.ripido) return;   // non sulle scogliere
        pianta(nome, x, yy - 0.1, zz, s, tinta(TM.verdi[base] || TM.verdi.latifoglia), s * tra(0.9, 1.2));
      });
    };
    semina(TM.alberi, true); semina(TM.bosco, false);

    /* ---- erba vera sulla riva: ciuffi, canne nell'acqua bassa, fiori a macchie, cespugli ---- */
    const VERDE_ERBA = TM.erba.map(h => C(h).offsetHSL(0, 0.05, 0.04));
    if (TM.ciuffi) for (let z = Z0 + 4; z < Z1 - 4; z += 1.25 / TM.ciuffi) [-1, 1].forEach(sg => {
      if (TM.latoVerde && TM.latoVerde !== sg) return;
      const zz = z + (rnd() - 0.5), d = (TM.fascia && TM.kSabbia > 5 ? 3.4 : TM.off[TM.kSabbia - 1] + 0.65) + Math.pow(rnd(), 1.4) * (TM.fascia || 9);
      if (pontile(zz, d)) return;
      const x = lato(sg, zz, d); if (!libero(x, zz, 0)) return;
      pianta('ciuffo', x, quota(sg, d, zz) - 0.05, zz, tra(0.8, 1.6), _c2.copy(scegli(VERDE_ERBA)).offsetHSL(0, 0, (rnd() - 0.5) * 0.08).clone());
    });
    const VERDE_CANNE = [C('#ffffff'), C('#e9f0c8'), C('#d8e6b0')];
    if (TM.canne) for (let z = Z0 + 4; z < Z1 - 4; z += 1.5) [-1, 1].forEach(sg => {
      if (nz(z / 26 + sg * 40, 70) > TM.canne) return;                 // le canne stanno a gruppi (canneti)
      const zz = z + (rnd() - 0.5) * 0.8, d = tra(0.5, 1.8);   // sul bordo: le foglie non entrano nel canale
      if (pontile(zz, d + 3)) return;
      pianta('canne', lato(sg, zz, d), 0.05, zz, tra(0.8, 1.25), scegli(VERDE_CANNE));
    });
    const PETALI = ['#ffffff', '#ffe36a', '#ff8fb0', '#c89cff', '#ff6a4a', '#8fd0ff'].map(C);
    if (TM.fiori) for (let z = Z0 + 4; z < Z1 - 4; z += 1.1 / TM.fiori) [-1, 1].forEach(sg => {
      if (TM.latoVerde && TM.latoVerde !== sg) return;
      const zz = z + (rnd() - 0.5), d = TM.off[TM.kSabbia] + rnd() * 16, x = lato(sg, zz, d), m = nz(x / 8 + 20, zz / 8 + sg * 9);
      if (m < 0.62 || pontile(zz, d) || !libero(x, zz, 0)) return;   // a macchie: ogni macchia ha il suo colore
      pianta('fiori', x, quota(sg, d, zz) - 0.03, zz, tra(1.2, 2.0), PETALI[Math.floor(nz(x / 30, zz / 30 + 7) * 5.99) % 6]);
    });
    if (TM.cespugli) for (let z = Z0 + 6; z < Z1 - 6; z += 9 / TM.cespugli) [-1, 1].forEach(sg => {
      if (TM.latoVerde && TM.latoVerde !== sg) return;
      const zz = z + (rnd() - 0.5) * 6, s = tra(0.8, 1.7), d = Math.max(TM.off[TM.kSabbia] - 0.5 + rnd() * 14, 1.3 * s + 0.2), x = lato(sg, zz, d);
      if (pontile(zz, d - 2) || !libero(x, zz, 1)) return;
      pianta('cespuglio', x, quota(sg, d, zz) - 0.05, zz, s, tinta(TM.verdi.cespuglio || TM.verdi.latifoglia, 0.1), s * tra(0.9, 1.25));
    });

    if (TM.felci) for (let z = Z0 + 5; z < Z1 - 5; z += 1.6 / TM.felci) [-1, 1].forEach(sg => {
      const zz = z + (rnd() - 0.5) * 1.5, d = 1.6 + Math.pow(rnd(), 1.3) * 12, x = lato(sg, zz, d);
      if (pontile(zz, d) || !libero(x, zz, 0)) return;
      pianta('felce', x, quota(sg, d, zz) + 0.02, zz, tra(0.9, 1.7), tinta(TM.verdi.felce || TM.verdi.latifoglia, 0.1));
    });
    // tronchi caduti col muschio e ceppi tagliati
    for (let i = 0; i < (TM.tronchi || 0); i++) {
      const z = 20 + rnd() * (L - 20), sg = rnd() < 0.5 ? -1 : 1, lung = tra(3.5, 7), d = tra(1.6, 9) + 0.6, x = lato(sg, z, d);
      if (!libero(x, z, 1)) continue;
      if (i % 4 === 3) ceppo(pezzo(z).solidi, x, quota(sg, d, z), z, tra(0.4, 0.65));
      else tronco(pezzo(z).solidi, x, quota(sg, d, z) + 0.28, z, lung, tra(0.3, 0.48), rnd() * TAU, (rnd() - 0.5) * 0.14, TM.muschio || '#6a9a4a');
    }

    /* ---- sassi sul bordo dell'acqua ---- */
    for (let i = 0; i < (TM.sassi || 0); i++) {
      const z = Z0 + 20 + rnd() * (Z1 - Z0 - 40), sg = rnd() < 0.5 ? -1 : 1, s = tra(0.4, TM.sassoGrande || 1.1), d = TM.fascia ? Math.min(s * 0.9 + rnd() * 0.3, 1.38) : s * 0.9 + rnd() * 2.4;
      if (TM.latoSassi && TM.latoSassi !== sg) continue;
      if (pontile(z, d)) continue;
      sasso(pezzo(z).solidi, lato(sg, z, d), quota(sg, d, z) - s * 0.15, z, s, s * tra(0.5, 0.8), s, TM.sasso || '#8f8a7c', rnd, TM.muschio);
    }

    /* ---- montagne lontane, oltre le colline ---- */
    if (TM.montagne) for (let i = 0; i < 26; i++) {
      const sg = i % 2 ? 1 : -1, z = Z0 + 60 + (i >> 1) * 140 + rnd() * 60, h = 50 + rnd() * 60, r = 55 + rnd() * 40;
      if (TM.latoMonti && TM.latoMonti !== sg) continue;
      monte(pezzo(z, r).solidi, P.cx(z) + sg * (MZ + 150 + rnd() * 60), -4, z, r, h, TM.montagne, TM.neve, rnd);
    }
    if (TM.dopo) TM.dopo(ctx);

    /* ---- tutto negli oggetti 3D: per ogni pezzo una geometria di cose ferme e un InstancedMesh per tipo di pianta ---- */
    const conti = {}; API.conti = conti;   // quante piante per tipo e quanti triangoli ha ognuna (per controllare il peso)
    pezzi.forEach(pz => {
      if (pz.solidi.nv) { const m = new T.Mesh(chiudi(pz.solidi), mt.solidi); m.frustumCulled = false; pz.g.add(m); }
      // gli alberi belli hanno anche la versione leggera: sta in coda a quelli del bosco dello stesso tipo,
      // cosi' da lontano basta allungare il conto (un disegno solo per tipo)
      const code = {};
      Object.keys(LONTANI).forEach(nome => { const l = pz.piante[nome]; if (l) { const c = code[LONTANI[nome]] || (code[LONTANI[nome]] = []); for (let i = 0; i < l.length; i++) c.push(l[i]); } });
      Object.keys(code).forEach(nm => { if (!pz.piante[nm]) pz.piante[nm] = []; });
      Object.keys(pz.piante).forEach(nome => {
        const l = pz.piante[nome], n0 = l.length / 9, coda = code[nome], tutti = coda ? l.concat(coda) : l, n = tutti.length / 9, tp = tipo(nome), im = new T.InstancedMesh(tp.geo, mt.veg, n);
        for (let i = 0; i < n; i++) {
          const q = i * 9;
          _m.compose(_p.set(tutti[q], tutti[q + 1], tutti[q + 2]), _q.setFromEuler(_e.set(0, tutti[q + 5], 0)), _s.set(tutti[q + 3], tutti[q + 4], tutti[q + 3])); im.setMatrixAt(i, _m);
          im.setColorAt(i, _c.setRGB(tutti[q + 6], tutti[q + 7], tutti[q + 8]));
        }
        im.frustumCulled = false; (PICCOLE[nome] ? pz.gp : LONTANI[nome] ? pz.gv : pz.g).add(im);
        if (coda) pz.code.push([im, n0, n]);
        const ct = conti[nome] || (conti[nome] = [0, tp.geo.index.count / 3]); ct[0] += n;
      });
      pz.solidi = null; pz.piante = null;
    });

    /* ---- ogni fotogramma: il vento, e si accendono solo i pezzi davanti alla camera ---- */
    const lontano = (TM.nebbia ? TM.nebbia[1] : 620) - 30, cam = o.cam;
    anim.push(t => {
      uVento.value = t * 1.5;
      if (!cam) return;
      cam.getWorldDirection(_v);
      const zc = cam.position.z, a = zc - (_v.z > 0.3 ? 50 : lontano), b = zc + (_v.z < -0.3 ? 50 : lontano);
      for (let i = 0; i < pezzi.length; i++) { const pz = pezzi[i]; pz.g.visible = pz.z1 > a && pz.z0 < b; pz.gp.visible = pz.z1 > zc - 30 && pz.z0 < zc + 170; const vic = pz.z0 < zc + 230; pz.gv.visible = vic; for (let q = 0; q < pz.code.length; q++) { const cd = pz.code[q]; cd[0].count = vic ? cd[1] : cd[2]; cd[0].visible = cd[0].count > 0; } }   // erba e fiori solo vicino, alberi leggeri da lontano
    });
  }

  /* =====================================================================
     LE COSE FERME (finiscono nel mucchio "solidi" del loro pezzo)
     ===================================================================== */
  const _box = new T.BoxGeometry(1, 1, 1), _dod = new T.DodecahedronGeometry(1, 0), _pir = new T.ConeGeometry(1, 1, 4, 1);
  // sasso: scuro sotto e chiaro sopra, un po' schiacciato e storto
  function sasso(mu, x, y, z, sx, sy, sz, col, rnd, muschio) {
    const base = C(col), sc = base.clone().multiplyScalar(0.62), ch = muschio ? C(muschio) : base.clone().lerp(C('#ffffff'), 0.25), k = rnd() * 9;
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rnd() * 0.6, rnd() * TAU, rnd() * 0.6)), _s.set(sx, sy, sz));
    metti(mu, _dod, _m, (px, py, pz, ny, out) => { out.copy(sc).lerp(ch, liscio(-0.5, 0.8, py + (sparso(px + k, py, pz) - 0.5) * 0.5)); });
  }
  // tronco caduto: un cilindro sdraiato, corteccia scura e muschio sopra, il legno chiaro dove e' tagliato
  const _cil = new T.CylinderGeometry(1, 1, 1, 7, 1), CORTECCIA = C('#5f4630'), TAGLIO = C('#c9a070');
  function tronco(mu, x, y, z, lung, r, ry, pend, muschio) {
    const ms = C(muschio);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, PI / 2 + pend)), _s.set(r, lung, r));
    metti(mu, _cil, _m, (px, py, pz, ny, out) => { if (Math.abs(ny) > 0.9) out.copy(TAGLIO); else out.copy(CORTECCIA).lerp(ms, liscio(0.1, 0.8, px + (sparso(px, py * 3, pz) - 0.5) * 0.7)); });
  }
  function ceppo(mu, x, y, z, r) {
    _m.compose(_p.set(x, y + 0.25, z), _q.identity(), _s.set(r, 0.9, r));
    metti(mu, _cil, _m, (px, py, pz, ny, out) => { if (ny > 0.9) out.copy(TAGLIO); else out.copy(CORTECCIA).multiplyScalar(0.8 + sparso(px, 1, pz) * 0.4); });
  }
  // casetta del borgo: muri chiari, tetto rosso, porta, finestre e camino
  const MURI = ['#f1e4cc', '#e9d2b0', '#f4ecdf', '#ead9c0'].map(C), TETTI = ['#c4453b', '#b8503a', '#cf5a44'].map(C);
  const LEGNI = ['#9a6a40', '#8a5c38', '#a8774a'].map(C), TETTI_L = ['#4f5a48', '#5a4a3a', '#44524a'].map(C);
  function casa(mu, x, y, z, ry, i, stile) {
    if (stile === 'mare') return casaBianca(mu, x, y, z, ry, i);
    const lg = stile === 'legno', base = mat4(x, y, z, 0, ry, 0), muro = (lg ? LEGNI : MURI)[i % (lg ? 3 : MURI.length)], tetto = (lg ? TETTI_L : TETTI)[i % 3], scuro = tetto.clone().multiplyScalar(0.8);
    const pz = (px, py, pzz, sx, sy, sz, col, rr) => metti(mu, _box, _m2.copy(base).multiply(_m.compose(_p.set(px, py, pzz), _q.setFromEuler(_e.set(0, rr || 0, 0)), _s.set(sx, sy, sz))), col);
    pz(0, -0.4, 0, 4.3, 2.2, 3.7, C('#a39a8a'));                          // basamento di pietra (sta anche sul pendio)
    pz(0, 2.0, 0, 4, 3, 3.4, (a, b, c, ny, out) => out.copy(muro).multiplyScalar(0.92 + (b + 0.5) * 0.1));
    metti(mu, _pir, _m2.copy(base).multiply(_m.compose(_p.set(0, 4.5, 0), _q.setFromEuler(_e.set(0, PI / 4, 0)), _s.set(3.5, 2, 3.0))), (a, b, c, ny, out) => out.copy(scuro).lerp(tetto, b + 0.5));
    pz(0, 1.25, 1.72, 0.9, 1.5, 0.12, C('#6b4326'));
    [-1.25, 1.25].forEach(xx => { pz(xx, 2.3, 1.72, 0.75, 0.8, 0.1, C('#5f7f9a')); pz(xx, 2.3, -1.72, 0.75, 0.8, 0.1, C('#5f7f9a')); });
    pz(2.02, 2.3, 0, 0.1, 0.8, 0.75, C('#5f7f9a')); pz(1.0, 5.0, -0.6, 0.55, 1.3, 0.55, C('#b9a48c'));
  }
  // casa bianca del mare: cubi bianchi col tetto piatto, porta e finestre azzurre, ogni tanto una cupola blu
  function casaBianca(mu, x, y, z, ry, i) {
    const base = mat4(x, y, z, 0, ry, 0), bianco = C('#fbf8f0'), blu = C(['#2f78c8', '#3a8ad8', '#2a6ab8'][i % 3]), ombra = C('#e4ddd0');
    const pz = (px, py, pzz, sx, sy, sz, col) => metti(mu, _box, _m2.copy(base).multiply(_m.compose(_p.set(px, py, pzz), _q.identity(), _s.set(sx, sy, sz))), col);
    const muro = (a, b, c, ny, out) => out.copy(ombra).lerp(bianco, b + 0.5);
    pz(0, -0.6, 0, 4.6, 2.4, 4.0, ombra); pz(0, 2.0, 0, 4.2, 3.2, 3.6, muro); pz(0, 3.7, 0, 4.5, 0.25, 3.9, bianco);
    pz(2.9, 1.5, 0.3, 2.2, 2.2, 2.6, muro); pz(2.9, 2.7, 0.3, 2.4, 0.2, 2.8, bianco);          // il pezzo piu' basso, con la terrazza
    pz(-0.6, 1.3, 1.82, 0.9, 1.6, 0.1, blu); [0.9, -1.5].forEach(xx => pz(xx, 2.5, 1.82, 0.7, 0.8, 0.1, blu)); [-1, 1].forEach(xx => pz(xx, 2.5, -1.82, 0.7, 0.8, 0.1, blu)); pz(-2.12, 2.5, 0, 0.1, 0.8, 0.7, blu);
    if (i % 3 === 0) metti(mu, ico(1), _m2.copy(base).multiply(_m.compose(_p.set(-0.6, 3.8, 0), _q.identity(), _s.set(1.5, 1.3, 1.5))), blu);
    else pz(-1.2, 4.3, -1, 0.6, 1.0, 0.6, bianco);
  }
  // il faro: torre bianca a fasce rosse, il terrazzino, la lanterna gialla e il tetto rosso, su un basamento di scogli
  const _torre = new T.CylinderGeometry(1.25, 2.0, 13, 12, 6), _cilL = new T.CylinderGeometry(1, 1, 1, 12, 1), _conoL = new T.ConeGeometry(1, 1, 12, 1);
  function faro(mu, x, y, z) {
    const bianco = C('#f8f5ee'), rosso = C('#d8433a'), ferro = C('#3a3f4a'), luce = C('#fff0a0');
    metti(mu, _cilL, _m.compose(_p.set(x, y + 0.5, z), _q.identity(), _s.set(3.2, 1.6, 3.2)), C('#b3aa9a'));
    metti(mu, _torre, _m.compose(_p.set(x, y + 7.8, z), _q.identity(), _s.set(1, 1, 1)), (px, py, pzz, ny, out) => out.copy(Math.floor((py + 6.5) / 2.167 + 0.01) % 2 ? rosso : bianco));
    metti(mu, _cilL, _m.compose(_p.set(x, y + 14.45, z), _q.identity(), _s.set(1.9, 0.3, 1.9)), ferro);
    metti(mu, _cilL, _m.compose(_p.set(x, y + 15.5, z), _q.identity(), _s.set(1.0, 1.8, 1.0)), luce);
    metti(mu, _conoL, _m.compose(_p.set(x, y + 17.1, z), _q.identity(), _s.set(1.35, 1.4, 1.35)), rosso);
    metti(mu, _box, _m.compose(_p.set(x, y + 1.9, z + 1.95), _q.identity(), _s.set(0.9, 1.7, 0.2)), ferro);
  }
  // ombrellone a spicchi di due colori, col suo palo
  const _ombr = new T.ConeGeometry(1.5, 0.55, 8, 1);
  function ombrellone(mu, x, y, z, col, ry) {
    const a = C(col), b = C('#fff8ea');
    metti(mu, _box, _m.compose(_p.set(x, y + 1.0, z), _q.identity(), _s.set(0.08, 2.1, 0.08)), C('#e8e2d6'));
    metti(mu, _ombr, _m.compose(_p.set(x, y + 2.2, z), _q.setFromEuler(_e.set(0.08, ry, 0.06)), _s.set(1, 1, 1)), (px, py, pzz, ny, out) => out.copy(Math.floor((Math.atan2(pzz, px) + PI) / TAU * 8 - 0.5 + 8) % 2 ? a : b));
  }
  // barca a vela ferma al largo: scafo bianco e due vele
  function vela(mu, x, z, s, ry, i) {
    const base = mat4(x, 0, z, 0, ry, 0, s), col = [C('#ffffff'), C('#ffe9c8'), C('#ffd0c0')][i % 3], vl = new T.BufferGeometry();
    metti(mu, _box, _m2.copy(base).multiply(_m.compose(_p.set(0, 0.35, 0), _q.identity(), _s.set(5.5, 0.9, 1.7))), C('#f4f1ea'));
    metti(mu, _box, _m2.copy(base).multiply(_m.compose(_p.set(0, 4.2, 0), _q.identity(), _s.set(0.12, 7.4, 0.12))), C('#7a5c3e'));
    vl.setAttribute('position', new T.Float32BufferAttribute([0.15, 1.2, 0, 0.15, 7.8, 0, 2.9, 1.2, 0.25, -0.15, 1.6, 0, -2.3, 1.6, -0.2, -0.15, 6.6, 0], 3)); vl.setIndex([0, 1, 2, 0, 2, 1, 3, 4, 5, 3, 5, 4]); vl.computeVertexNormals();
    metti(mu, vl, base, col); vl.dispose();
  }
  // ponte di corde: assi di legno che pendono un po' al centro, due corde per le mani e i pali ai capi
  function ponteCorde(mu, ax, ay, bx, by, z) {
    const N = 18, asse = C('#8a6240'), corda = C('#5a4634'), cala = 3;
    const pt = t => [lerp(ax, bx, t), lerp(ay, by, t) - Math.sin(t * PI) * cala];
    for (let i = 0; i < N; i++) {
      const a = pt(i / N), b = pt((i + 1) / N), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), rz = Math.atan2(b[1] - a[1], b[0] - a[0]);
      metti(mu, _box, _m.compose(_p.set(mx, my, z), _q.setFromEuler(_e.set(0, 0, rz)), _s.set(l * 0.82, 0.14, 1.7)), asse);
      [-0.9, 0.9].forEach(dz => { metti(mu, _box, _m.compose(_p.set(mx, my + 1.1, z + dz), _q.setFromEuler(_e.set(0, 0, rz)), _s.set(l * 1.02, 0.09, 0.09)), corda); if (i % 3 === 0) metti(mu, _box, _m.compose(_p.set(a[0], a[1] + 0.55, z + dz), _q.identity(), _s.set(0.07, 1.1, 0.07)), corda); });
    }
    [[ax, ay], [bx, by]].forEach(q => [-0.9, 0.9].forEach(dz => metti(mu, _box, _m.compose(_p.set(q[0], q[1] + 0.9, z + dz), _q.identity(), _s.set(0.3, 2.4, 0.3)), asse)));
  }
  // montagna: tre giri di punti storti e la cima, con la neve in alto se serve
  function monte(mu, x, y, z, r, h, col, neve, rnd) {
    const roccia = C(col), piede = roccia.clone().lerp(C('#6f8f62'), 0.35), bianco = C('#f4f6fb'), N = 8, giri = [[1, 0, piede], [0.62, 0.42, roccia], [0.3, 0.74, neve ? bianco : roccia.clone().multiplyScalar(1.1)]], righe = [];
    const dx = (rnd() - 0.5) * r * 0.25, dz = (rnd() - 0.5) * r * 0.25;
    giri.forEach((gi, j) => { const riga = []; for (let i = 0; i < N; i++) { const a = i / N * TAU + j * 0.3, rr = r * gi[0] * (0.8 + rnd() * 0.4); _c.copy(gi[2]).offsetHSL(0, 0, (rnd() - 0.5) * 0.05); riga.push(punto(mu, x + dx * gi[1] + Math.cos(a) * rr, y + h * gi[1] * (0.9 + rnd() * 0.2), z + dz * gi[1] + Math.sin(a) * rr, 0, 1, 0, _c)); } righe.push(riga); });
    const cima = punto(mu, x + dx, y + h, z + dz, 0, 1, 0, neve ? bianco : roccia);
    for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = righe[j][i], b = righe[j][(i + 1) % N], c = righe[j + 1][i], d = righe[j + 1][(i + 1) % N]; triFuori(mu, a, b, c, x, y + h * 0.3, z); triFuori(mu, b, d, c, x, y + h * 0.3, z); }
    for (let i = 0; i < N; i++) triFuori(mu, righe[2][i], righe[2][(i + 1) % N], cima, x, y + h * 0.3, z);
  }

  const API = { costruisci, TEMI, conti: {}, mareLontano: new T.MeshBasicMaterial({ color: 0x3f8fd0, vertexColors: true }) };
  B.BarcaPaesaggio = API;
})();
