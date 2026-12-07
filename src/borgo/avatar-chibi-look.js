/* =====================================================================
   THE BORG - ASPETTO DELL'AVATAR "CHIBI" (dicembre 2026, B.ChibiLook)
   Il pupazzetto di Boris (modelli/avatar-chibi.glb) diventa personalizzabile: pelle, capelli, vestiti, scarpe, accessori.
   - Il file .glb (fatto da strumenti/personalizza-avatar-chibi.py) ha: il corpo SENZA capelli (testa liscia), una texture
     "neutra" (grigi da colorare + viso dipinto), una maschera che dice dove sono pelle, maglia, pantaloni, scarpe e dettagli
     (due riquadri affiancati: rosso/verde/blu = pelle/maglia/pantaloni, poi scarpe/dettagli), la coordinata lungo braccia e
     gambe di ogni vertice (attributo `arto`: maniche e pantaloni corti si tagliano li') e i capelli originali ("Ribelle").
   - materiale(): un materiale a toni per avatar; i colori del look sono numeri passati al disegno (nessuna texture in piu').
   - capelli(stile): le 18 pettinature, modellate qui da codice attorno al cranio (cranio(): la stessa forma usata dallo
     strumento per fare la testa liscia). Ogni pettinatura = una calotta + ciocche a "foglia" sovrapposte + sfere (ricci, crocchie).
     Una geometria sola per stile, tenuta in memoria e condivisa da tutti gli avatar con quello stile.
   - vesti(av, base, p): chiamata da B.AvatarChibi.crea(); mette capelli, vestiti, accessori sulle ossa dell'avatar.
   Misure: quelle del modello (alto 1,9; poi B.AvatarChibi lo scala a 2,1). x = sinistra dell'avatar, z = davanti.
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3, PI = Math.PI, D = PI / 180, V3 = T.Vector3;
  const liscio = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const mix = (a, b, k) => a + (b - a) * k;
  function seme(n) { let s = (n * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  /* ---------- il cranio (uguale a strumenti/personalizza-avatar-chibi.py) ---------- */
  const C = [0, 1.44, 0.02];
  function rho(ux, uy, uz) {
    const ax = 0.30, ay = uy > 0 ? 0.33 : 0.30, az = uz > 0 ? 0.305 : 0.31, n = 2.3;
    let r = Math.pow(Math.pow(Math.abs(ux / ax), n) + Math.pow(Math.abs(uy / ay), n) + Math.pow(Math.abs(uz / az), n), -1 / n);
    if (uy < 0) r *= 1 - 0.08 * uy * uy;
    return r;
  }
  /* punto attorno alla testa: az in gradi (0 = davanti, 90 = sinistra dell'avatar, 180 = dietro), el in gradi (90 = cima,
     0 = altezza del centro), su = distanza dalla cute */
  function pT(az, el, su) {
    const a = az * D, e = el * D, ux = Math.sin(a) * Math.cos(e), uy = Math.sin(e), uz = Math.cos(a) * Math.cos(e), r = rho(ux, uy, uz) + (su || 0);
    return new V3(C[0] + ux * r, C[1] + uy * r, C[2] + uz * r);
  }
  /* quanto i capelli scelti sporgono dalla cute in una direzione (az, el): raggi da fuori verso il centro della testa contro la mesh
     "capelli" di sulCapo; si prende il punto piu' esterno di 5 raggi vicini (le ciocche hanno spazi in mezzo). Senza capelli: null.
     Serve agli accessori appoggiati sui capelli (molletta, fiocco): prima stavano a una distanza fissa e restavano per aria. */
  const fuoriCache = {}, rc = new T.Raycaster(), tmpM = new T.Mesh(undefined, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  function sopraCapelli(sc, az, el) {
    const m = sc && sc.children.find(o => o.name === 'capelli'); if (!m) return null;
    const k = m.geometry.uuid + '|' + az + '|' + el; if (fuoriCache[k] !== undefined) return fuoriCache[k];
    tmpM.geometry = m.geometry; tmpM.matrixWorld.identity(); let su = null;
    [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]].forEach(([da, de]) => {
      const o = pT(az + da, el + de, 0.8), dir = new V3(C[0], C[1], C[2]).sub(o).normalize(); rc.set(o, dir); rc.far = 1.2;
      const h = rc.intersectObject(tmpM, false)[0]; if (!h) return;
      const v = h.point.clone().sub(new V3(C[0], C[1], C[2])), l = v.length(), q = v.multiplyScalar(1 / l), f = l - rho(q.x, q.y, q.z);
      if (su === null || f > su) su = f;
    });
    tmpM.geometry = undefined; return (fuoriCache[k] = su);
  }
  /* attaccatura: fin dove scendono i capelli (elevazione) a ogni azimut. Fronte alta, tempie, sopra le orecchie, nuca bassa */
  const ATT = [[0, 36], [28, 35], [50, 27], [68, 14], [84, 12], [100, 4], [118, -16], [140, -30], [180, -36]];
  function attaccatura(az) {
    let a = Math.abs(((az + 180) % 360 + 360) % 360 - 180);
    for (let i = 1; i < ATT.length; i++) if (a <= ATT[i][0]) { const p = ATT[i - 1], q = ATT[i]; return mix(p[1], q[1], liscio((a - p[0]) / (q[0] - p[0]))); }
    return ATT[ATT.length - 1][1];
  }

  /* ---------- costruttore di geometria (posizioni + "ombra" per vertice) ---------- */
  function Geo() { this.p = []; this.c = []; this.i = []; }
  Geo.prototype.v = function (x, y, z, o) { this.p.push(x, y, z); this.c.push(o); return this.p.length / 3 - 1; };
  Geo.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  Geo.prototype.fine = function () {
    const g = new T.BufferGeometry(), n = this.p.length / 3, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = Math.max(0.35, Math.min(1, this.c[k]));
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  };

  /* curva morbida (Catmull-Rom) per n punti */
  function curva(pts, n) {
    if (pts.length < 2) return pts.slice();
    const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); return c.getPoints(n);
  }
  const _t = new V3(), _s = new V3(), _n = new V3(), _o = new V3();
  /* verso "fuori" in un punto: dal centro della testa sopra, dall'asse del corpo sotto (capelli lunghi) */
  function fuori(p, out) { out.set(p.x - C[0], Math.max(0, p.y - C[1]) + (p.y < C[1] ? 0 : 0), p.z - C[2]); if (p.y < C[1]) out.y = 0; if (out.lengthSq() < 1e-8) out.set(0, 1, 0); return out.normalize(); }

  /* CIOCCA: una "foglia" di capelli lungo una curva. pts = punti di controllo (V3).
     o: w larghezza massima, d spessore sopra, dg spessore sotto, radice (0..1 larghezza all'inizio), punta (0 = a punta, 1 = tonda),
        coda (da dove comincia a stringersi, 0..1), seg, lati, rot (torsione in gradi lungo la ciocca), ombra (scuro alla radice),
        piatta (1 = sezione schiacciata sul capo), su (V3 fisso al posto del verso "fuori") */
  function ciocca(G, pts, o) {
    o = o || {};
    const seg = o.seg || 9, K = o.lati || 8, w = o.w || 0.1, d = o.d || 0.04, dg = o.dg === undefined ? d * 0.45 : o.dg, rad = o.radice === undefined ? 0.55 : o.radice,
      punta = o.punta === undefined ? 0.35 : o.punta, coda = o.coda === undefined ? 0.45 : o.coda, om = o.ombra === undefined ? 0.3 : o.ombra, rot = (o.rot || 0) * D, luce = o.luce || 0;
    const P = curva(pts, seg), anelli = [];
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, p = P[i];
      _t.copy(P[Math.min(seg, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize();
      if (o.su) _o.copy(o.su); else fuori(p, _o);
      _s.crossVectors(_t, _o); if (_s.lengthSq() < 1e-6) _s.set(1, 0, 0); _s.normalize(); _n.crossVectors(_s, _t).normalize();
      if (rot) { const a = rot * u, cs = Math.cos(a), sn = Math.sin(a), sx = _s.x * cs + _n.x * sn, sy = _s.y * cs + _n.y * sn, sz = _s.z * cs + _n.z * sn; _n.set(_n.x * cs - _s.x * sn, _n.y * cs - _s.y * sn, _n.z * cs - _s.z * sn); _s.set(sx, sy, sz); }
      let f = mix(rad, 1, liscio(u / 0.3));
      if (u > coda) { const q = (u - coda) / (1 - coda); f *= mix(Math.pow(Math.max(0, 1 - q), 0.85), Math.sqrt(Math.max(0, 1 - q * q)), punta); }
      const fd = Math.pow(Math.max(f, 0), 0.75);
      if (i === seg) { anelli.push([G.v(p.x, p.y, p.z, 1 - om * 0.15 + luce)]); break; }
      const an = [];
      for (let k = 0; k < K; k++) {
        const a = k / K * PI * 2, ca = Math.cos(a), sa = Math.sin(a), hh = sa > 0 ? d * fd : dg * fd, lx = ca * w * 0.5 * f, ly = sa * hh;
        // ombra: scuro alla radice, sotto e sui bordi; chiaro sul dorso
        const ao = 1 - om * (1 - u) * (1 - u) - (sa < 0 ? 0.2 * -sa : 0) - 0.07 * Math.abs(ca) + 0.05 * Math.max(0, sa) + luce;
        an.push(G.v(p.x + _s.x * lx + _n.x * ly, p.y + _s.y * lx + _n.y * ly, p.z + _s.z * lx + _n.z * ly, ao));
      }
      anelli.push(an);
    }
    // tappo alla radice
    const p0 = P[0], c0 = G.v(p0.x, p0.y, p0.z, 1 - om);
    for (let k = 0; k < K; k++) G.tri(c0, anelli[0][(k + 1) % K], anelli[0][k]);
    for (let i = 0; i < seg - 1; i++) for (let k = 0; k < K; k++) { const a = anelli[i][k], b = anelli[i][(k + 1) % K], c = anelli[i + 1][k], e = anelli[i + 1][(k + 1) % K]; G.tri(a, b, c); G.tri(b, e, c); }
    const ul = anelli[seg - 1], tip = anelli[seg][0];
    for (let k = 0; k < K; k++) G.tri(ul[k], ul[(k + 1) % K], tip);
  }
  /* ciocca data con punti attorno alla testa: [[az, el, su], ...]; gli ultimi possono essere V3 (capelli che scendono) */
  const pt = q => q.isVector3 ? q : pT(q[0], q[1], q[2] || 0);
  function cio(G, punti, o) { ciocca(G, punti.map(pt), o); }

  /* CALOTTA: guscio attorno al cranio dalla cima fino all'attaccatura.
     o: sp(az, t) spessore, giu(az) quanti gradi sotto (+) o sopra (-) l'attaccatura normale, solchi (numero), fondo (profondita' dei solchi),
        giro (torsione dei solchi in gradi), seg, anelli, cima [az, el] (dove nascono i solchi), filo (spessore del bordo) */
  function calotta(G, o) {
    o = o || {};
    const S = o.seg || 56, R = o.anelli || 16, sp = o.sp || (() => 0.03), giu = o.giu || (() => 0), sol = o.solchi || 0, fondo = o.fondo === undefined ? 0.3 : o.fondo, giro = (o.giro || 0), filo = o.filo === undefined ? 0.35 : o.filo;
    const elMin = o.elMin || null, righe = [];
    for (let r = 0; r <= R + 1; r++) {
      const t = Math.min(1, r / R), riga = [];
      for (let s = 0; s < S; s++) {
        const az = s / S * 360 - 180, e1 = elMin ? elMin(az) : attaccatura(az) - giu(az), el = 90 - (90 - e1) * Math.pow(t, 0.9);
        let h = sp(az, t, el);
        let ao = 1;
        if (o.ao) ao += o.ao(az, t, el);
        if (sol) { const fase = (az + giro * t) / 360 * sol * PI * 2, onda = Math.pow(Math.abs(Math.sin(fase)), 0.6), k = liscio(t / 0.25); h *= 1 - fondo * (1 - onda) * k; ao -= 0.22 * (1 - onda) * k; }
        if (t > 0.8) { const q = (t - 0.8) / 0.2; h *= mix(1, filo, q * q); ao -= 0.1 * q; }
        if (r === R + 1) { h = -0.004; ao = 0.6; }          // bordo che rientra sotto, verso la cute
        const p = pT(az, r === R + 1 ? e1 + 1.5 : el, h);
        riga.push(G.v(p.x, p.y, p.z, ao));
      }
      righe.push(riga);
    }
    for (let r = 0; r <= R; r++) for (let s = 0; s < S; s++) {
      const a = righe[r][s], b = righe[r][(s + 1) % S], c = righe[r + 1][s], e = righe[r + 1][(s + 1) % S];
      if (r > 0) G.tri(a, c, b); G.tri(b, c, e);
    }
    // la cima: un vertice solo
    const pc = pT(0, 90, sp(0, 0)), vc = G.v(pc.x, pc.y, pc.z, 1);
    for (let s = 0; s < S; s++) G.tri(vc, righe[1][s], righe[1][(s + 1) % S]);
  }

  /* SFERA schiacciabile (ricci, crocchie, pompon). r = raggio o [rx, ry, rz]; ao = ombra in basso */
  function sfera(G, c, r, o) {
    o = o || {};
    const rx = r.length ? r[0] : r, ry = r.length ? r[1] : r, rz = r.length ? r[2] : r, S = o.seg || 10, R = o.anelli || 7, om = o.ombra === undefined ? 0.28 : o.ombra, righe = [];
    const q = o.q || null, v = new V3();
    for (let i = 0; i <= R; i++) {
      const th = i / R * PI, riga = [];
      for (let s = 0; s < (i === 0 || i === R ? 1 : S); s++) {
        const ph = s / S * PI * 2; v.set(Math.sin(th) * Math.cos(ph) * rx, Math.cos(th) * ry, Math.sin(th) * Math.sin(ph) * rz);
        if (q) v.applyQuaternion(q);
        riga.push(G.v(c.x + v.x, c.y + v.y, c.z + v.z, 1 - om * (0.5 - 0.5 * Math.cos(th)) + (o.luce || 0)));
      }
      righe.push(riga);
    }
    for (let i = 0; i < R; i++) for (let s = 0; s < S; s++) {
      const a = righe[i][s % righe[i].length], b = righe[i][(s + 1) % righe[i].length], c2 = righe[i + 1][s % righe[i + 1].length], e = righe[i + 1][(s + 1) % righe[i + 1].length];
      if (i > 0) G.tri(a, b, c2); if (i < R - 1) G.tri(b, e, c2);
    }
  }

  /* STRATO: un giro di ciocche attorno alla testa. Ogni ciocca nasce a (az, elR) e finisce a (az + giro, elT).
     o: n, az0, az1, elR, elT, suR, suT, gobba (quanto si gonfia a meta'), giro, w, d, var (0..1 irregolarita'), seme, e le opzioni di ciocca.
        cade: metri in piu' verso il basso dopo la fine (capelli che pendono dritti), dentro: quanto la punta rientra verso il collo */
  function strato(G, o) {
    const n = o.n, rnd = seme(o.seme || 7), va = o.var === undefined ? 0.35 : o.var;
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1), az = mix(o.az0, o.az1, f) + (rnd() - 0.5) * va * (o.az1 - o.az0) / n, k = 1 + (rnd() - 0.5) * va;
      const elR = (typeof o.elR === 'function' ? o.elR(az) : o.elR) + (rnd() - 0.5) * 6 * va, elT = (typeof o.elT === 'function' ? o.elT(az) : o.elT) + (rnd() - 0.5) * 8 * va;
      const giro = (o.giro || 0) * (az < 0 && o.specchio ? -1 : 1) + (rnd() - 0.5) * 10 * va, suR = o.suR === undefined ? 0.02 : o.suR, suT = o.suT === undefined ? 0.03 : o.suT, gob = (o.gobba || 0) * k;
      const pts = [], N = 4;
      for (let j = 0; j <= N; j++) { const u = j / N; pts.push(pT(az + giro * u * u, mix(elR, elT, u), mix(suR, suT, u) + gob * Math.sin(PI * u))); }
      if (o.cade) { const ult = pts[N], giuV = o.cade * k; pts.push(new V3(ult.x * (1 - (o.dentro || 0) * 0.5), ult.y - giuV * 0.5, mix(ult.z, C[2], (o.dentro || 0) * 0.3)), new V3(ult.x * (1 - (o.dentro || 0)), ult.y - giuV, mix(ult.z, C[2], (o.dentro || 0) * 0.6))); }
      ciocca(G, pts, Object.assign({}, o, { w: (o.w || 0.1) * k, d: (o.d || 0.04) * (1 + (rnd() - 0.5) * va) }));
    }
  }

  /* ---------- materiale del corpo: i colori e il motivo del vestito entrano nel disegno come numeri ----------
     Zone (dalla maschera): pelle, maglia, pantaloni, scarpe, dettagli (logo, strisce, lacci della felpa).
     uManica / uGamba: dove finiscono maniche e pantaloni (coordinata lungo l'arto, 0 = spalla o anca; 9 = lunghi).
     uMotivo: 0 liscio, 1 giacca (camicia a V e risvolti), 2 maglia a coste, 3 cappotto, 4 tuta (cerniera e bande),
     5 vestito, 6 piumino (trapuntato), 7 uniforme (bottoni e cintura), 8 maglietta, 9 pelle (cerniera di traverso),
     10 camicia a quadri, 11 armatura. Le misure sono quelle del modello (petto davanti a z ~0,2, orlo della maglia a y ~0,645). */
  const col = h => new T.Color(h);
  const FRAMMENTO = `
    vec3 mA = texture2D(uMasc, vec2(min(vUv.x * 0.5, 0.4995), vUv.y)).rgb;
    vec3 mB = texture2D(uMasc, vec2(max(0.5 + vUv.x * 0.5, 0.5005), vUv.y)).rgb;
    // cappuccio stretto in colletto (morph): quei punti erano dentro del cappuccio o pelle del collo; ora sono tutti maglia, tinta unita
    float cap = smoothstep(0.002, 0.012, vMorf);
    mA = mix(mA, vec3(0.0, 1.0, 0.0), cap); mB = mix(mB, vec3(0.0), cap); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), cap);
    // sul busto non ci sono tratti dipinti: i punti senza zona (bordi delle isole della texture) diventano maglia, niente macchie bianche
    float busto0 = step(0.6, vPosB.y) * step(vPosB.y, 1.26) * (1.0 - step(0.0, vArto.x)) * (1.0 - step(0.0, vArto.y));
    mA.g += busto0 * clamp(1.0 - (mA.r + mA.g + mA.b + mB.r + mB.g), 0.0, 1.0);
    float kM = smoothstep(uManica - 0.012, uManica + 0.012, vArto.x), kG = smoothstep(uGamba - 0.012, uGamba + 0.012, vArto.y);
    float zTop = mA.g * (1.0 - kM), zDet = mB.g * (1.0 - kM), zPant = mA.b * (1.0 - kG);
    float nudo = (mA.g + mB.g) * kM + mA.b * kG;
    vec3 p = vPosB; float ax = abs(p.x), davanti = smoothstep(0.08, 0.15, p.z), braccio = step(0.0, vArto.x);
    vec3 cT = cTop, cD = cDet, cP = cPant; float ombra = 1.0;
    int mo = int(uMotivo + 0.5);
    if (mo != 0 && mo != 4) {                                          // senza logo, strisce e lacci: niente ombre di quei disegni
      float lacci = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.12, 0.14, ax)) * step(0.78, p.y) * step(p.y, 1.14);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), clamp(zDet + lacci * zTop, 0.0, 1.0)); zTop += zDet; zDet = 0.0; }              // logo e strisce della felpa solo su felpa, tuta e piumino
    if (mo == 1 || mo == 3 || mo == 9) {                                       // giacca, cappotto, pelle: camicia a V e risvolti
      float v = (1.0 - p.y) * 0.36, dentro = (1.0 - braccio) * davanti * step(0.74, p.y) * (1.0 - smoothstep(v - 0.006, v + 0.006, ax));
      float risv = (1.0 - braccio) * davanti * step(0.72, p.y) * (1.0 - smoothstep(v + 0.05, v + 0.06, ax)) * (1.0 - dentro);
      cT = mix(cT, cT * 0.82 + cD * 0.1, risv); ombra -= 0.12 * (smoothstep(v + 0.045, v + 0.06, ax) - smoothstep(v + 0.06, v + 0.075, ax)) * davanti * (1.0 - braccio);
      cT = mix(cT, mo == 9 ? cD : cCam, dentro);
      if (mo == 1 || mo == 3) { float bt = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.012, 0.018, length(vec2(p.x - v - 0.035 + 0.0, mod(p.y, 0.09) - 0.045)))) * step(p.y, 0.8) * step(0.67, p.y); cT = mix(cT, cD, bt); }
    }
    if (mo == 2) { ombra *= 0.9 + 0.1 * smoothstep(-0.3, 0.6, sin(atan(p.x, p.z) * 70.0 + (braccio > 0.5 ? vArto.x * 0.0 : 0.0))) ; float bordo = step(p.y, 0.7) * (1.0 - braccio) + braccio * smoothstep(0.86, 0.9, vArto.x); cT = mix(cT, cT * 0.78, bordo * 0.6); }
    if (mo == 4) { float z = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.006, 0.01, ax)); cT = mix(cT, cD, z); float b = smoothstep(0.205, 0.212, ax) * (1.0 - smoothstep(0.235, 0.242, ax)); cP = mix(cP, cD, b * (1.0 - braccio)); }
    if (mo == 6) { float q = braccio > 0.5 ? vArto.x * 11.0 : p.y * 26.0; ombra *= 0.8 + 0.2 * smoothstep(0.0, 0.5, abs(sin(q * 3.14159))); float z = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.006, 0.01, ax)); cT = mix(cT, cD, z); }
    if (mo == 7) { float bt = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.012, 0.018, length(vec2(ax - 0.07, mod(p.y, 0.075) - 0.037)))) * step(0.7, p.y) * step(p.y, 1.0); cT = mix(cT, cD, bt);
      float cint = (1.0 - braccio) * step(0.648, p.y) * (1.0 - step(0.69, p.y)); cT = mix(cT, cP * 0.6, cint); float fib = cint * davanti * (1.0 - smoothstep(0.03, 0.035, ax)); cT = mix(cT, cD, fib);
      float pol = braccio * smoothstep(0.82, 0.84, vArto.x); cT = mix(cT, cD, pol); }
    if (mo == 9) { float z = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.005, 0.009, abs(p.x - (p.y - 0.85) * 0.3 - 0.04))) * step(0.66, p.y); cT = mix(cT, cD, z); }
    if (mo == 10) { vec2 q = vec2(braccio > 0.5 ? vArto.x * 2.2 : atan(p.x, p.z) * 0.9, braccio > 0.5 ? atan(p.y - 0.9, p.z) * 0.5 : p.y * 2.0);
      float a = smoothstep(0.35, 0.45, abs(fract(q.x * 3.0) - 0.5)), b = smoothstep(0.35, 0.45, abs(fract(q.y * 3.0) - 0.5));
      float c = smoothstep(0.47, 0.49, abs(fract(q.x * 3.0 + 0.25) - 0.5)) + smoothstep(0.47, 0.49, abs(fract(q.y * 3.0 + 0.25) - 0.5));
      cT = cT * (1.0 - 0.28 * a - 0.28 * b + 0.1 * a * b); cT = mix(cT, cD, clamp(c, 0.0, 1.0) * 0.7);
      float z = (1.0 - braccio) * davanti * (1.0 - smoothstep(0.012, 0.016, ax)); cT = mix(cT, cT * 0.8, z); }
    if (mo == 11) { float pl = braccio > 0.5 ? vArto.x * 7.0 : p.y * 14.0; ombra *= 0.78 + 0.22 * smoothstep(0.05, 0.25, fract(pl)); cT = mix(vec3(0.66, 0.68, 0.74), cT, 0.1);
      float tab = (1.0 - braccio) * step(abs(p.x), 0.11) * step(p.y, 0.95); cT = mix(cT, cTop, tab * davanti); float cr = tab * davanti * step(abs(p.x), 0.025) * step(0.72, p.y) * step(p.y, 0.9) + tab * davanti * step(abs(p.y - 0.84), 0.022) * step(abs(p.x), 0.07); cT = mix(cT, cD, cr); }
    // pelle: la texture del modello ha graffi e chiazze grigie (resti dei capelli e dei riflessi tolti): si tiene il colore ma la luce
    // resta uniforme; i tratti scuri (occhi, bocca, sopracciglia) non si toccano
    { float lumP = dot(diffuseColor.rgb, vec3(0.3333)); float kP = clamp(mA.r, 0.0, 1.0) * smoothstep(0.5, 0.68, lumP) * 0.85;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.92 / max(lumP, 0.05)), kP); }
    vec3 tinta = (mA.r + nudo) * cPelle + zTop * cT * ombra + zPant * cP + mB.r * cScar + zDet * cD;
    float resto = clamp(1.0 - (mA.r + mA.g + mA.b + mB.r + mB.g), 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92), nudo) * (tinta + vec3(resto));`;
  function materiale(base) {
    const m = new T.MeshToonMaterial({ color: 0xffffff, map: base.mat.map, gradientMap: base.mat.gradientMap, side: T.DoubleSide });   // due facce: dal colletto si vede l'interno della giacca, non un buco
    const U = { uMasc: { value: base.masc }, cPelle: { value: col('#f6d5b8') }, cTop: { value: col('#2b2730') }, cPant: { value: col('#2b2030') }, cScar: { value: col('#f2efe9') }, cDet: { value: col('#e8e2d6') },
      cCam: { value: col('#f4e8d2') }, uManica: { value: 9 }, uGamba: { value: 9 }, uMotivo: { value: 0 } };
    m.userData.u = U; m.userData.chibi = true;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 arto;\nvarying vec2 vArto;\nvarying vec3 vPosB;\nvarying float vMorf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArto = arto; vPosB = position;').replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvMorf = length(transformed - position);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMasc;\nuniform vec3 cPelle, cTop, cPant, cScar, cDet, cCam;\nuniform float uManica, uGamba, uMotivo;\nvarying vec2 vArto;\nvarying vec3 vPosB;\nvarying float vMorf;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAMMENTO);
    };
    m.customProgramCacheKey = () => 'chibi-look-3';
    return m;
  }
  const tinta = (c, hex, k) => { c.set(hex); c.multiplyScalar(1 / k); };

  /* ---------- capelli: una geometria per stile (in memoria), un materiale per colore ---------- */
  const STILI = [], geoStile = {};
  function capelli(stile, base) {
    if (geoStile[stile] === undefined) {
      const f = STILI[stile]; let g = null;
      if (f === 'ribelle') {
        if (base && base.capelli) { const G = new Geo(); calotta(G, { sp: () => 0.012, giu: () => -6, seg: 40, anelli: 10, filo: 1 }); const sotto = G.fine(); sotto.attributes.color.array.fill(0.62); g = unisci([sotto, ribelle(base.capelli)]); sotto.dispose(); }
      }
      else if (f) { const G = new Geo(); f(G); g = G.fine(); }
      if (!g && f === 'ribelle' && !base) return null;      // riprovera' quando c'e' il modello
      geoStile[stile] = g;
    }
    return geoStile[stile];
  }
  /* i capelli del modello originale: colore unico, un po' d'ombra dove rientrano verso la testa */
  function ribelle(geo) {
    const g = geo.clone(), P = g.attributes.position, n = P.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = P.getX(i) - C[0], y = P.getY(i) - C[1], z = P.getZ(i) - C[2], l = Math.hypot(x, y, z) || 1, fu = l - rho(x / l, y / l, z / l);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0.72 + 0.28 * liscio(fu / 0.09);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); lisciaNormali(g, 3); return g;
  }
  /* normali piu' morbide (media coi vicini, n passate; i punti doppi nella stessa posizione contano come uno): i capelli del modello
     hanno tante faccette piccole che con la luce a scalini facevano chiazze */
  function lisciaNormali(g, n) {
    const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, cnt = P.count, chiave = new Map(), id = new Int32Array(cnt);
    for (let i = 0; i < cnt; i++) { const k = Math.round(P.getX(i) * 2000) + ',' + Math.round(P.getY(i) * 2000) + ',' + Math.round(P.getZ(i) * 2000); if (!chiave.has(k)) chiave.set(k, chiave.size); id[i] = chiave.get(k); }
    const m = chiave.size, vic = Array.from({ length: m }, () => new Set());
    for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { const u = id[I[t + a]], v = id[I[t + (a + 1) % 3]]; if (u !== v) { vic[u].add(v); vic[v].add(u); } }
    let nn = new Float32Array(m * 3); for (let i = 0; i < cnt; i++) { nn[id[i] * 3] += N.getX(i); nn[id[i] * 3 + 1] += N.getY(i); nn[id[i] * 3 + 2] += N.getZ(i); }
    for (let pass = 0; pass < n; pass++) {
      const o = new Float32Array(m * 3);
      for (let u = 0; u < m; u++) { let x = nn[u * 3], y = nn[u * 3 + 1], z = nn[u * 3 + 2]; const l0 = Math.hypot(x, y, z) || 1; x /= l0; y /= l0; z /= l0; let sx = x, sy = y, sz = z;
        vic[u].forEach(v => { const l = Math.hypot(nn[v * 3], nn[v * 3 + 1], nn[v * 3 + 2]) || 1; sx += nn[v * 3] / l * 0.5; sy += nn[v * 3 + 1] / l * 0.5; sz += nn[v * 3 + 2] / l * 0.5; });
        o[u * 3] = sx; o[u * 3 + 1] = sy; o[u * 3 + 2] = sz; }
      nn = o;
    }
    for (let i = 0; i < cnt; i++) { const u = id[i], l = Math.hypot(nn[u * 3], nn[u * 3 + 1], nn[u * 3 + 2]) || 1; N.setXYZ(i, nn[u * 3] / l, nn[u * 3 + 1] / l, nn[u * 3 + 2] / l); }
    N.needsUpdate = true;
  }
  /* unisce piu' geometrie (posizione, normale, colore) in una */
  function unisci(lista) {
    lista = lista.filter(Boolean); let nv = 0, ni = 0; lista.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; });
    const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let ov = 0, oi = 0;
    lista.forEach(g => {
      const a = g.attributes; p.set(a.position.array, ov * 3); n.set(a.normal.array, ov * 3);
      if (a.color) c.set(a.color.array, ov * 3); else c.fill(1, ov * 3, (ov + a.position.count) * 3);
      const gi = g.index.array; for (let k = 0; k < gi.length; k++) I[oi + k] = gi[k] + ov; ov += a.position.count; oi += gi.length;
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
    g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
  const matCap = {};
  /* taglio: [nx, ny, nz, d] = piano (coordinate del modello): sotto un cappello i capelli sopra il piano non si disegnano */
  function matCapelli(hex, taglio) {
    const chiave = hex + (taglio ? taglio.join(',') : '');
    if (!matCap[chiave]) {
      const m = new T.MeshToonMaterial({ color: new T.Color(hex), vertexColors: true, gradientMap: B.M('#fff').gradientMap });
      // riflesso dei capelli: una fascia di luce morbida dove la ciocca guarda in alto verso chi guarda (come nei cartoni 3D)
      const lum = new T.Color(hex), l = 0.2126 * lum.r + 0.7152 * lum.g + 0.0722 * lum.b;
      m.userData.luce = { value: new T.Color(hex).lerp(new T.Color('#fff6e8'), 0.3).multiplyScalar(0.16 + 0.26 * (1 - l)) };
      m.onBeforeCompile = sh => {
        sh.uniforms.cLuce = m.userData.luce; sh.uniforms.uTaglio = { value: new T.Vector4().fromArray(taglio || [0, 0, 0, -1]) };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPosH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosH = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cLuce;\nuniform vec4 uTaglio;\nvarying vec3 vPosH;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uTaglio.w > -0.5 && dot(vPosH, uTaglio.xyz) > uTaglio.w) discard;')
          .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nvec3 nV = normalize(vNormal); float fascia = smoothstep(0.84, 0.95, dot(nV, normalize(vec3(-0.25, 0.85, 0.46)))) * (1.0 - smoothstep(0.96, 1.0, dot(nV, normalize(vec3(-0.25, 0.85, 0.46)))) * 0.4);\ngl_FragColor.rgb += cLuce * fascia * vColor.r * vColor.r;');
      };
      m.customProgramCacheKey = () => 'chibi-capelli-2';
      matCap[chiave] = m;
    }
    return matCap[chiave];
  }
  const matAcc = {};
  function matCosa(hex, lucido) {
    const k = hex + (lucido ? 'L' : '');
    if (!matAcc[k]) matAcc[k] = new T.MeshToonMaterial({ color: new T.Color(hex), vertexColors: true, gradientMap: B.M('#fff').gradientMap, side: T.DoubleSide, emissive: lucido ? new T.Color(hex).multiplyScalar(0.12) : new T.Color(0) });
    return matAcc[k];
  }

  /* ---------- veste un avatar: colori, capelli, vestito, accessorio, barba ---------- */
  const VOLUME = [];                       // quanto i capelli di ogni stile sporgono sopra la cute (per i cappelli): riempito dalle pettinature
  function vesti(av, base) {
    const p = av.p || B.paletteDa(av.look || {}), pelle = av.pelle, ot = base.ossa[2].pos;
    const mat = materiale(base), U = mat.userData.u; pelle.material = mat;
    tinta(U.cPelle.value, p.pelle, 1.04); tinta(U.cTop.value, p.giacca, 0.9); tinta(U.cPant.value, p.pantaloni, 0.9); tinta(U.cScar.value, p.stivali, 1); tinta(U.cDet.value, p.trim, 1); tinta(U.cCam.value, p.camicia, 1);
    const pezzi = [], attacca = (osso, obj) => { const o = base.ossa[base.ossa.findIndex(q => q.nome === osso)].pos, g = new T.Group(); g.position.set(-o[0], -o[1], -o[2]); g.add(obj); av.ossa[osso].add(g); pezzi.push(g); return obj; };
    const sulCapo = new T.Group(); attacca('testa', sulCapo);
    // vestito
    const K = B.ChibiLook; const ab = (K.ABITI || [])[p.abito] || {};
    U.uMotivo.value = ab.motivo || 0; U.uManica.value = ab.manica === undefined ? 9 : ab.manica; U.uGamba.value = ab.gamba === undefined ? 9 : ab.gamba;
    if (pelle.morphTargetInfluences && pelle.morphTargetInfluences.length) pelle.morphTargetInfluences[0] = ab.cappuccio ? 0 : 1;
    if (ab.pezzi) ab.pezzi(p, attacca, base);
    // accessorio (puo' tagliare i capelli: cappelli)
    const acc = (K.ACCESSORI || [])[p.accessorio] || {}, vol = VOLUME[p.stile] === undefined ? 0.05 : VOLUME[p.stile];
    const taglio = acc.taglio ? acc.taglio(vol) : null;
    const g = capelli(p.stile, base);
    if (g) { const m = new T.Mesh(g, matCapelli(p.capelli, taglio)); m.name = 'capelli'; m.castShadow = true; m.frustumCulled = false; sulCapo.add(m); av.capelli = m; }
    if (acc.pezzi) acc.pezzi(p, attacca, vol, sulCapo);
    if (K.barba && p.barba) { const b = K.barba(p.barba, base); if (b) { const m = new T.Mesh(b, matCapelli(p.capelli)); m.name = 'barba'; sulCapo.add(m); } }
    av.root.traverse(o => { if (o.isMesh && o !== pelle && o.visible) { o.frustumCulled = false; if (o.castShadow === false) o.castShadow = true; } });
    av.sulCapo = sulCapo; av.matCorpo = mat;
    av.spoglia = function () {
      mat.dispose();
      // vestiti e accessori sono fatti per questo avatar: si buttano (capelli e barbe sono in comune, i materiali di matCosa pure)
      pezzi.forEach(g => { g.traverse(o => { if (!o.isMesh || o.name === 'capelli' || o.name === 'barba') return; o.geometry.dispose(); if (o.material && o.material.userData.usaEGetta) o.material.dispose(); }); if (g.parent) g.parent.remove(g); });
    };
  }

  /* bozzi regolari ma non ripetuti (ricci, afro): 0..1 */
  function bozzi(az, el, f) {
    const a = az * D, e = el * D, x = Math.cos(e) * Math.sin(a) * f, y = Math.sin(e) * f, z = Math.cos(e) * Math.cos(a) * f;
    const v = Math.sin(x * 1.7 + y * 0.6) * Math.sin(y * 1.9 - z * 0.7) * Math.sin(z * 1.8 + x * 0.5) + 0.5 * Math.sin(x * 3.1 - z * 2.3 + 1) * Math.sin(y * 3.3 + x * 1.1);
    return 0.5 + 0.5 * Math.max(-1, Math.min(1, v * 1.3));
  }
  B.ChibiLook = { bozzi, C, rho, pT, sopraCapelli, attaccatura, Geo, ciocca, cio, calotta, sfera, strato, seme, STILI, VOLUME, capelli, materiale, matCapelli, matCosa, vesti, unisci, V3, mix, liscio };
})();
