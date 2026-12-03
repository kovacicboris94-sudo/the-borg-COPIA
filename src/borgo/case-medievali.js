/* =====================================================================
   THE BORG 3D - CASE MEDIEVALI: l'esterno delle abitazioni del borgo (chiesto da Boris).
   La casa del giocatore, le case di Ada e Teo, le case e le ville dei lotti non sono piu' "negozi senza merce":
   piano terra in pietra irregolare con cantonali, piano alto a sbalzo con l'ossatura di legno (graticcio),
   finestre con davanzale e scuri, portone di assi con le bandelle di ferro sotto un arco di conci,
   tetto ripido a file di coppi o lastre d'ardesia, comignolo di pietra, insegna di legno intagliato.
   La villa e' un palazzetto: pietra squadrata, portale scolpito, loggia ad archi, bifore e una torre.
   Tutto disegnato da codice e unito in poche mesh per edificio (una per materiale): leggero per il telefono.
   Lo chiama edificio() in src/borgo/piazza.js quando la definizione ha `abitazione: 'casa' | 'villa'`:
   posizione, rotazione, collisione, porta e nome restano quelli di sempre (qui si disegna soltanto).
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, PI = Math.PI;

  /* ---------- colori ---------- */
  const C = h => new T.Color(h);
  const hex = c => '#' + c.getHexString();
  const mix = (a, b, t) => hex(C(a).lerp(C(b), t));
  const tono = (a, k) => (k >= 0 ? mix(a, '#fff6e6', k) : mix(a, '#2a1f1c', -k));
  // numeri "a caso" ma sempre uguali per la stessa casa (tutti i giocatori vedono la stessa)
  function semi(s) { s = (s >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ---------------------------------------------------------------
     TEXTURE disegnate da codice (una per colore, riusate da tutte le case)
     --------------------------------------------------------------- */
  // muro di pietra: file di sassi di larghezza diversa con la malta scura (reg = pietra squadrata della villa)
  function texPietra(base, reg) {
    const S = 256, [cv, x] = B.tela(S, S), R = Math.random;
    x.fillStyle = mix(base, '#3b2f2a', 0.55); x.fillRect(0, 0, S, S);
    const righe = reg ? 4 : 6, rh = S / righe;
    for (let r = 0; r < righe; r++) {
      const ws = []; let tot = 0;
      while (tot < S) { const w = reg ? 62 + R() * 46 : 26 + R() * 46; ws.push(w); tot += w; }
      const k = S / tot; let px = R() * 40;
      ws.forEach(w0 => {
        const w = w0 * k, col = tono(mix(base, R() < 0.5 ? '#b9a58a' : '#8f9096', R() * 0.24), (R() - 0.5) * (reg ? 0.22 : 0.36));
        const m = reg ? 1.6 : 2.2, y = r * rh + m + (reg ? 0 : (R() - 0.5) * 2), h = rh - 2 * m - (reg ? 0 : R() * 3);
        const macchie = []; for (let i = 0; i < 5; i++) macchie.push([R(), R(), 1 + R() * 3, R() < 0.5]);
        [0, -S].forEach(dx => {
          const X = px + dx + m; if (X > S || X + w < 0) return;
          B.rr(x, X, y, w - 2 * m, h, reg ? 3 : 7); x.fillStyle = col; x.fill();
          x.save(); x.clip();
          x.fillStyle = 'rgba(255,248,232,0.24)'; x.fillRect(X, y, w, 2.5);
          x.fillStyle = 'rgba(40,28,24,0.30)'; x.fillRect(X, y + h - 3, w, 3);
          macchie.forEach(q => { x.fillStyle = q[3] ? 'rgba(60,45,38,0.15)' : 'rgba(255,250,240,0.13)'; x.beginPath(); x.arc(X + q[0] * w, y + q[1] * h, q[2], 0, 7); x.fill(); });
          x.restore();
        });
        px += w;
      });
    }
    return B.tex(cv, true);
  }
  // intonaco a calce: chiazze, crepe sottili, puntini
  function texIntonaco(base) {
    const S = 256, [cv, x] = B.tela(S, S), R = Math.random;
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      const cx = R() * S, cy = R() * S, r = 16 + R() * 44, ch = R() < 0.5, a = 0.05 + R() * 0.07;
      for (let dx = -S; dx <= S; dx += S) for (let dy = -S; dy <= S; dy += S) {
        const X = cx + dx, Y = cy + dy; if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > S) continue;
        const g = x.createRadialGradient(X, Y, 0, X, Y, r);
        g.addColorStop(0, ch ? 'rgba(255,250,236,' + a + ')' : 'rgba(92,70,52,' + a + ')'); g.addColorStop(1, ch ? 'rgba(255,250,236,0)' : 'rgba(92,70,52,0)');
        x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r);
      }
    }
    x.strokeStyle = 'rgba(80,58,44,0.22)'; x.lineWidth = 1;
    for (let i = 0; i < 4; i++) { let px = 20 + R() * (S - 40), py = 20 + R() * (S - 40); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 16; py += 5 + R() * 9; x.lineTo(px, py); } x.stroke(); }
    for (let i = 0; i < 260; i++) { x.fillStyle = R() < 0.5 ? 'rgba(70,52,40,0.13)' : 'rgba(255,252,240,0.14)'; x.fillRect(R() * S, R() * S, 1 + R(), 1 + R()); }
    return B.tex(cv, true);
  }
  // legno vecchio: venature lungo la trave
  function texLegno(base) {
    const W = 256, H = 64, [cv, x] = B.tela(W, H), R = Math.random;
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 30; i++) {
      const y = R() * H, a = 0.14 + R() * 0.22, f = R() * 6;
      x.strokeStyle = R() < 0.7 ? 'rgba(28,16,10,' + a + ')' : 'rgba(214,170,120,' + a * 0.7 + ')'; x.lineWidth = 0.8 + R() * 1.6;
      x.beginPath(); for (let px = 0; px <= W; px += 16) { const yy = y + Math.sin(px / W * PI * 2 * (1 + (i % 3)) + f) * 1.6; if (px) x.lineTo(px, yy); else x.moveTo(px, yy); } x.stroke();
    }
    for (let i = 0; i < 3; i++) { const cx = R() * W, cy = R() * H; x.strokeStyle = 'rgba(24,14,8,0.4)'; x.lineWidth = 1.2; x.beginPath(); x.ellipse(cx, cy, 5 + R() * 4, 2 + R() * 2, 0, 0, 7); x.stroke(); }
    return B.tex(cv, true);
  }
  // una fila di coppi (o di lastre d'ardesia): ogni corso del tetto usa questa striscia, spostata di lato
  function texCoppi(base, ardesia) {
    const W = 256, H = 64, [cv, x] = B.tela(W, H), R = Math.random;
    x.fillStyle = tono(base, -0.45); x.fillRect(0, 0, W, H);
    if (!ardesia) {
      for (let i = 0; i < 8; i++) {
        const px = i * 32, col = tono(mix(base, R() < 0.5 ? '#d9905a' : '#8a4a3a', R() * 0.3), (R() - 0.5) * 0.3);
        x.fillStyle = col; x.fillRect(px + 1, 0, 30, H);
        const g = x.createLinearGradient(px, 0, px + 32, 0);
        g.addColorStop(0, 'rgba(30,14,10,0.55)'); g.addColorStop(0.22, 'rgba(30,14,10,0.05)'); g.addColorStop(0.5, 'rgba(255,236,206,0.26)'); g.addColorStop(0.78, 'rgba(30,14,10,0.05)'); g.addColorStop(1, 'rgba(30,14,10,0.55)');
        x.fillStyle = g; x.fillRect(px, 0, 32, H);
        if (R() < 0.3) { x.fillStyle = 'rgba(96,112,62,0.35)'; x.beginPath(); x.ellipse(px + 16 + (R() - 0.5) * 10, H * R(), 7, 4, 0, 0, 7); x.fill(); }   // muschio
      }
    } else {
      let px = 0;
      while (px < W) {
        const w = Math.min(W - px, 34 + R() * 22), col = tono(mix(base, R() < 0.5 ? '#7d8791' : '#5a5560', R() * 0.3), (R() - 0.5) * 0.3);
        x.fillStyle = col; x.fillRect(px + 1.5, 0, w - 3, H);
        x.fillStyle = 'rgba(255,255,255,0.10)'; x.fillRect(px + 1.5, 0, 2, H);
        if (R() < 0.3) { x.fillStyle = 'rgba(96,112,62,0.3)'; x.beginPath(); x.ellipse(px + w / 2, H * R(), 8, 4, 0, 0, 7); x.fill(); }
        px += w;
      }
    }
    // in alto l'ombra del corso sopra, in basso il bordo chiaro e lo spessore scuro del coppo
    const o = x.createLinearGradient(0, 0, 0, 22); o.addColorStop(0, 'rgba(20,10,10,0.55)'); o.addColorStop(1, 'rgba(20,10,10,0)'); x.fillStyle = o; x.fillRect(0, 0, W, 22);
    x.fillStyle = 'rgba(255,240,215,0.22)'; x.fillRect(0, H - 13, W, 5);
    x.fillStyle = 'rgba(24,12,10,0.6)'; x.fillRect(0, H - 8, W, 8);
    const t = B.tex(cv, true); return t;
  }
  // portone di assi con bandelle di ferro, chiodi e anello
  function texPorta(doppia) {
    const W = 128, H = 256, [cv, x] = B.tela(W, H), R = Math.random;
    const n = doppia ? 6 : 5, aw = W / n;
    for (let i = 0; i < n; i++) {
      x.fillStyle = tono('#5d3b24', (R() - 0.5) * 0.3); x.fillRect(i * aw, 0, aw, H);
      for (let k = 0; k < 9; k++) { x.strokeStyle = 'rgba(26,14,8,' + (0.15 + R() * 0.2) + ')'; x.lineWidth = 1; const px = i * aw + R() * aw; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (R() - 0.5) * 4, H); x.stroke(); }
      x.fillStyle = 'rgba(18,9,6,0.75)'; x.fillRect(i * aw - 1, 0, 2.2, H);
    }
    if (doppia) { x.fillStyle = 'rgba(12,6,4,0.9)'; x.fillRect(W / 2 - 1.5, 0, 3, H); }
    const ferro = '#2b262c';
    [0.2, 0.5, 0.8].forEach(k => {
      const y = H * k;
      const band = (x0, x1) => { x.fillStyle = ferro; x.fillRect(Math.min(x0, x1), y - 6, Math.abs(x1 - x0), 12); x.beginPath(); x.moveTo(x1, y - 11); x.lineTo(x1 + (x1 > x0 ? 12 : -12), y); x.lineTo(x1, y + 11); x.closePath(); x.fill(); x.fillStyle = '#8d8790'; for (let px = Math.min(x0, x1) + 8; px < Math.max(x0, x1); px += 16) { x.beginPath(); x.arc(px, y, 2.2, 0, 7); x.fill(); } };
      if (doppia) { band(0, W * 0.36); band(W, W * 0.64); } else band(0, W * 0.72);
    });
    x.strokeStyle = '#1d1a1f'; x.lineWidth = 4; x.beginPath(); x.arc(doppia ? W * 0.58 : W * 0.84, H * 0.56, 8, 0, 7); x.stroke();
    if (doppia) { x.beginPath(); x.arc(W * 0.42, H * 0.56, 8, 0, 7); x.stroke(); }
    const sh = x.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(10,5,4,0.5)'); sh.addColorStop(0.3, 'rgba(10,5,4,0)'); sh.addColorStop(0.85, 'rgba(10,5,4,0)'); sh.addColorStop(1, 'rgba(10,5,4,0.4)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
    return B.tex(cv);
  }
  // vetri piombati a rombi (si accendono la sera)
  function texVetro() {
    const S = 64, [cv, x] = B.tela(S, S), R = Math.random;
    x.fillStyle = '#f2ead8'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 26; i++) { x.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(190,150,90,0.3)'; x.beginPath(); x.arc(R() * S, R() * S, 4 + R() * 6, 0, 7); x.fill(); }
    x.strokeStyle = '#3d2c22'; x.lineWidth = 3.4;
    for (let k = -2; k <= 3; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32 + S, S); x.stroke(); x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32 - S, S); x.stroke(); }
    return B.tex(cv, true);
  }
  // l'insegna con il nome: tavola di legno intagliata (casa) o lapide di pietra (villa)
  function texTarga(nome, pietra) {
    const W = 512, H = 128, [cv, x] = B.tela(W, H), R = Math.random;
    if (pietra) {
      x.fillStyle = '#d9cfbd'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 160; i++) { x.fillStyle = R() < 0.5 ? 'rgba(90,76,62,0.10)' : 'rgba(255,255,250,0.2)'; x.fillRect(R() * W, R() * H, 2 + R() * 5, 1 + R() * 3); }
      x.strokeStyle = '#8c7f6e'; x.lineWidth = 8; x.strokeRect(4, 4, W - 8, H - 8); x.strokeStyle = 'rgba(255,255,250,0.6)'; x.lineWidth = 2; x.strokeRect(12, 12, W - 24, H - 24);
    } else {
      x.fillStyle = '#6b4429'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { x.strokeStyle = R() < 0.7 ? 'rgba(30,16,8,' + (0.15 + R() * 0.25) + ')' : 'rgba(220,170,110,0.18)'; x.lineWidth = 1 + R() * 2; const y = R() * H; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W * 0.3, y + (R() - 0.5) * 10, W * 0.7, y + (R() - 0.5) * 10, W, y + (R() - 0.5) * 6); x.stroke(); }
      x.strokeStyle = '#2e1a0e'; x.lineWidth = 9; x.strokeRect(4, 4, W - 8, H - 8); x.strokeStyle = 'rgba(232,190,120,0.55)'; x.lineWidth = 2.5; x.strokeRect(14, 14, W - 28, H - 28);
      x.fillStyle = '#2b262c'; [[26, 26], [W - 26, 26], [26, H - 26], [W - 26, H - 26]].forEach(p => { x.beginPath(); x.arc(p[0], p[1], 5, 0, 7); x.fill(); });
    }
    let px = Math.floor(H * 0.5); x.textAlign = 'center'; x.textBaseline = 'middle';
    const font = s => { x.font = (pietra ? '700 ' : 'bold ') + s + 'px Georgia, "Times New Roman", serif'; };
    font(px); while (px > 18 && x.measureText(nome).width > W - 84) { px -= 2; font(px); }
    if (pietra) { x.fillStyle = 'rgba(255,255,250,0.8)'; x.fillText(nome, W / 2 + 1.5, H / 2 + 5); x.fillStyle = '#4a3d33'; x.fillText(nome, W / 2, H / 2 + 3); }
    else { x.fillStyle = '#23130a'; x.fillText(nome, W / 2 + 2.5, H / 2 + 6); x.fillStyle = '#f1d9a0'; x.fillText(nome, W / 2, H / 2 + 3); }
    return B.tex(cv);
  }

  /* ---------- materiali con la texture (in cache: case dello stesso colore li condividono) ---------- */
  const MT = {};
  function matTex(k, fn, tile) {
    if (!MT[k]) { MT[k] = new T.MeshToonMaterial({ map: fn(), gradientMap: M('#fff').gradientMap }); MT[k].userData.tile = tile; }
    return MT[k];
  }
  const BORDO = new T.MeshBasicMaterial({ color: B.COLORE_LINEA === undefined ? 0x2a1a2e : B.COLORE_LINEA, side: T.BackSide });   // contorno scuro (come lineaBox di base.js)
  let _vetro = null, _luce = null;
  const vetro = () => { if (!_vetro) { _vetro = B.Mluce('#ffc060', 0.95); const t = texVetro(); _vetro.map = t; _vetro.emissiveMap = t; } return _vetro; };
  const luce = () => _luce || (_luce = B.Mluce('#ffc062', 1));

  /* ---------------------------------------------------------------
     IL "LOTTO" DI PEZZI: tutti i pezzi di una casa finiscono in una mesh per materiale
     --------------------------------------------------------------- */
  const CUBO = (() => { const ge = new T.BoxGeometry(1, 1, 1).toNonIndexed(); return { p: ge.attributes.position.array, n: ge.attributes.normal.array }; })();
  const ICO = (() => { const ge = new T.IcosahedronGeometry(1, 0); const g2 = ge.index ? ge.toNonIndexed() : ge; g2.computeVertexNormals(); return g2; })();
  function Pezzi(g, rng) {
    const parti = new Map(), pila = [new T.Matrix4()];
    const cur = () => pila[pila.length - 1];
    const m4 = new T.Matrix4(), e3 = new T.Euler(), q4 = new T.Quaternion(), p3 = new T.Vector3(), v3 = new T.Vector3(), n3 = new T.Vector3(), s3 = new T.Vector3(1, 1, 1), nm = new T.Matrix3();
    const buf = mat => { let p = parti.get(mat); if (!p) parti.set(mat, p = { pos: [], nor: [], uv: [] }); return p; };
    function emetti(mat, w, h, d, mm, o) {
      const b = buf(mat), tile = (mat.userData && mat.userData.tile) || 1, ou = o.u0 !== undefined ? o.u0 : rng(), ov = o.v0 !== undefined ? o.v0 : rng();
      nm.getNormalMatrix(mm);
      for (let i = 0; i < 36; i++) {
        const px = CUBO.p[i * 3], py = CUBO.p[i * 3 + 1], pz = CUBO.p[i * 3 + 2], nx = CUBO.n[i * 3], ny = CUBO.n[i * 3 + 1], nz = CUBO.n[i * 3 + 2];
        v3.set(px * w, py * h, pz * d).applyMatrix4(mm); b.pos.push(v3.x, v3.y, v3.z);
        n3.set(nx, ny, nz).applyMatrix3(nm).normalize(); b.nor.push(n3.x, n3.y, n3.z);
        let u, v; if (nx) { u = pz * d; v = py * h; } else if (ny) { u = px * w; v = pz * d; } else { u = px * w; v = py * h; }
        b.uv.push(u / tile + ou, v / tile + ov);
      }
    }
    const P = {
      rng,
      // scatola: o = { rx, ry, rz, q (quaternione), lb (contorno), u0, v0 }
      box(mat, w, h, d, x, y, z, o) {
        o = o || {};
        if (o.q) q4.copy(o.q); else { e3.set(o.rx || 0, o.ry || 0, o.rz || 0); q4.setFromEuler(e3); }
        m4.compose(p3.set(x, y, z), q4, s3).premultiply(cur());
        emetti(mat, w, h, d, m4, o);
        if (o.lb) emetti(BORDO, w + 2 * o.lb, h + 2 * o.lb, d + 2 * o.lb, m4, o);
      },
      // triangolo e quadrilatero liberi (tetti, timpani): `verso` dice da che parte guarda la faccia
      tri(mat, a, b, c, ua, ub, uc, verso) {
        const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a));
        if (n.lengthSq() < 1e-10) return; n.normalize();
        if (verso && n.dot(verso) < 0) { const t = b; b = c; c = t; const tu = ub; ub = uc; uc = tu; n.negate(); }
        const bf = buf(mat), mm = cur(); nm.getNormalMatrix(mm); n3.copy(n).applyMatrix3(nm).normalize();
        [[a, ua], [b, ub], [c, uc]].forEach(q => { v3.copy(q[0]).applyMatrix4(mm); bf.pos.push(v3.x, v3.y, v3.z); bf.nor.push(n3.x, n3.y, n3.z); bf.uv.push(q[1][0], q[1][1]); });
      },
      quad(mat, a, b, c, d, ua, ub, uc, ud, verso) { P.tri(mat, a, b, c, ua, ub, uc, verso); P.tri(mat, a, c, d, ua, uc, ud, verso); },
      // una geometria di three.js qualunque: o = { rx, ry, rz, s: [sx,sy,sz], us (scala delle uv), l (contorno) }
      geo(mat, ge, x, y, z, o) {
        o = o || {};
        const src = ge.index ? ge.toNonIndexed() : ge, pa = src.attributes.position, na = src.attributes.normal, ua = src.attributes.uv, us = o.us || 1;
        e3.set(o.rx || 0, o.ry || 0, o.rz || 0); q4.setFromEuler(e3);
        const sc = o.s ? new T.Vector3(o.s[0], o.s[1], o.s[2]) : s3;
        m4.compose(p3.set(x, y, z), q4, sc).premultiply(cur()); nm.getNormalMatrix(m4);
        const b = buf(mat), bl = o.l ? buf(BORDO) : null;
        for (let i = 0; i < pa.count; i++) {
          n3.set(na.getX(i), na.getY(i), na.getZ(i));
          if (bl) { v3.set(pa.getX(i), pa.getY(i), pa.getZ(i)).addScaledVector(n3, o.l / (o.s ? Math.max(o.s[0], o.s[1], o.s[2]) : 1)).applyMatrix4(m4); bl.pos.push(v3.x, v3.y, v3.z); }
          v3.set(pa.getX(i), pa.getY(i), pa.getZ(i)).applyMatrix4(m4); b.pos.push(v3.x, v3.y, v3.z);
          n3.applyMatrix3(nm).normalize(); b.nor.push(n3.x, n3.y, n3.z); if (bl) { bl.nor.push(n3.x, n3.y, n3.z); bl.uv.push(0, 0); }
          b.uv.push(ua ? ua.getX(i) * us : 0, ua ? ua.getY(i) * us : 0);
        }
      },
      blob(mat, r, x, y, z, sy) { P.geo(mat, ICO, x, y, z, { s: [r, r * (sy || 1), r], ry: rng() * 6 }); },
      // lavora "sulla facciata": x lungo il muro, y in alto, z verso fuori (ry = 0 davanti, PI/2 destra, -PI/2 sinistra, PI dietro)
      faccia(ry, x, z, fn) { const m = new T.Matrix4().makeRotationY(ry).setPosition(x, 0, z).premultiply(cur()); pila.push(m); fn(); pila.pop(); },
      chiudi() {
        let tri = 0;
        parti.forEach((p, mat) => {
          if (!p.pos.length) return;
          const ge = new T.BufferGeometry();
          ge.setAttribute('position', new T.BufferAttribute(new Float32Array(p.pos), 3));
          ge.setAttribute('normal', new T.BufferAttribute(new Float32Array(p.nor), 3));
          ge.setAttribute('uv', new T.BufferAttribute(new Float32Array(p.uv), 2));
          const m = new T.Mesh(ge, mat), spento = mat === BORDO || mat === _vetro || mat === _luce;
          m.castShadow = !spento; m.receiveShadow = mat !== BORDO; g.add(m); tri += p.pos.length / 9;
        });
        return tri;
      }
    };
    return P;
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------------------------------------------------------------
     PEZZI DI ARCHITETTURA
     --------------------------------------------------------------- */
  // una falda di tetto a corsi sovrapposti. A,B = linea di gronda; C sopra A, D sopra B (C e D possono coincidere: falda a triangolo)
  function falda(P, st, A, B2, Cc, D, o) {
    o = o || {};
    const mA = A.clone().add(B2).multiplyScalar(0.5), mC = Cc.clone().add(D).multiplyScalar(0.5), len = mA.distanceTo(mC);
    const n = Math.max(2, Math.round(len / (o.passo || 0.33)));
    let du = new T.Vector3().subVectors(B2, A); if (du.lengthSq() < 1e-8) du.subVectors(D, Cc); du.normalize();
    const N = new T.Vector3().crossVectors(du, new T.Vector3().subVectors(mC, mA)).normalize(); if (N.y < 0) N.negate();
    const giu = new T.Vector3().subVectors(mA, mC).normalize(), TU = 1.6;
    const lerp = (p, q, t) => p.clone().lerp(q, t), su = (p, k) => p.clone().addScaledVector(N, k);
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, sp = (i === 0 ? 0.085 : 0.05) + P.rng() * 0.018, ou = P.rng();
      const P0 = lerp(A, Cc, t0), P1 = lerp(B2, D, t0), Q0 = lerp(A, Cc, t1), Q1 = lerp(B2, D, t1);
      const u = p => new T.Vector3().subVectors(p, A).dot(du) / TU + ou;
      P.quad(st.tetto, su(P0, sp), su(P1, sp), su(Q1, 0.006), su(Q0, 0.006), [u(P0), 0.13], [u(P1), 0.13], [u(Q1), 1], [u(Q0), 1], N);
      P.quad(st.tetto, P0, P1, su(P1, sp), su(P0, sp), [u(P0), 0], [u(P1), 0], [u(P1), 0.13], [u(P0), 0.13], giu);
    }
    // tavolato sotto (si vede dalla gronda)
    const gi = N.clone().negate();
    P.quad(st.legnoScuro, su(A, -0.02), su(B2, -0.02), su(D, -0.02), su(Cc, -0.02), [0, 0], [1, 0], [1, 1], [0, 1], gi);
  }
  // fila di coppi di colmo tra due punti
  const qColmo = new T.Quaternion(), X1 = new T.Vector3(1, 0, 0);
  function colmo(P, st, a, b, passo) {
    const d = new T.Vector3().subVectors(b, a), len = d.length(), n = Math.max(1, Math.round(len / (passo || 0.42))); d.normalize();
    qColmo.setFromUnitVectors(X1, d);
    for (let i = 0; i < n; i++) {
      const c = a.clone().addScaledVector(d, (i + 0.5) * len / n);
      P.box(st.colmo, len / n + 0.05, 0.13 + (i % 2) * 0.012, 0.3, c.x, c.y + 0.045, c.z, { q: qColmo, lb: 0.012 });
    }
  }
  // trave tra due punti della facciata (un filo storta, come le travi vere)
  function trave(P, st, x0, y0, x1, y1, sp, o) {
    o = o || {};
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    P.box(o.mat || st.legno, len, sp * (0.94 + P.rng() * 0.12), o.prof || 0.1, (x0 + x1) / 2, (y0 + y1) / 2, o.z === undefined ? 0.025 : o.z, { rz: Math.atan2(dy, dx) + (o.dritta ? 0 : (P.rng() - 0.5) * 0.02), lb: o.lb === undefined ? 0.012 : o.lb });
  }
  // conci di pietra attorno a un arco a tutto sesto
  function arcoConci(P, mats, cx, cy, rIn, rOut, n, z, prof, o) {
    o = o || {};
    const rm = (rIn + rOut) / 2;
    for (let i = 0; i < n; i++) {
      const a = PI * (i + 0.5) / n, chiave = o.chiave && i === (n - 1) / 2, lr = rOut - rIn + (chiave ? 0.09 : 0), r = rm + (chiave ? 0.045 : 0);
      P.box(mats[i % mats.length], lr, PI * rm / n * 1.03, prof + (chiave ? 0.03 : 0), cx + Math.cos(a) * r, cy + Math.sin(a) * r, z, { rz: a, lb: 0.011 });
    }
  }
  // superficie piatta "rettangolo + mezzo cerchio" (vetro di una finestra ad arco, anta di un portone)
  function pannelloArco(P, mat, cx, y0, w, hr, z, uv, tondo) {
    const a = V(cx - w / 2, y0, z), b = V(cx + w / 2, y0, z), c = V(cx + w / 2, y0 + hr, z), d = V(cx - w / 2, y0 + hr, z), vz = V(0, 0, 1);
    P.quad(mat, a, b, c, d, uv(a), uv(b), uv(c), uv(d), vz);
    if (tondo === false) return;
    const r = w / 2, ce = V(cx, y0 + hr, z), ns = 7;
    for (let i = 0; i < ns; i++) {
      const a0 = PI * i / ns, a1 = PI * (i + 1) / ns, p0 = V(cx + Math.cos(a0) * r, y0 + hr + Math.sin(a0) * r, z), p1 = V(cx + Math.cos(a1) * r, y0 + hr + Math.sin(a1) * r, z);
      P.tri(mat, ce, p0, p1, uv(ce), uv(p0), uv(p1), vz);
    }
  }
  const uvVetro = p => [p.x / 0.42, p.y / 0.42];
  // finestra rettangolare con cornice (pietra o legno), croce di legno, davanzale e scuri aperti
  function finestra(P, st, x, y, w, h, o) {
    o = o || {};
    const cor = o.legno ? st.legnoLiscio : st.pietraCh, sp = 0.1, pr = o.legno ? 0.1 : 0.12;
    pannelloArco(P, vetro(), x, y - h / 2, w, h, 0.022, uvVetro, false);
    [-1, 1].forEach(s => P.box(cor, sp, h + 0.02, pr, x + s * (w / 2 + sp / 2), y, pr / 2, { lb: 0.011 }));
    P.box(cor, w + 2 * sp + (o.legno ? 0 : 0.1), sp + 0.02, pr + 0.02, x, y + h / 2 + sp / 2, pr / 2, { lb: 0.011 });
    P.box(o.legno ? cor : st.pietraCh, w + 2 * sp + 0.16, 0.09, pr + 0.14, x, y - h / 2 - 0.045, (pr + 0.14) / 2, { lb: 0.012 });
    const nm = o.montanti || 1;
    for (let i = 1; i <= nm; i++) P.box(st.legnoLiscio, 0.05, h, 0.05, x - w / 2 + i * w / (nm + 1), y, 0.04);
    P.box(st.legnoLiscio, w, 0.05, 0.05, x, y + h * 0.12, 0.04);
    if (o.scuri) [-1, 1].forEach(s => {
      const sw = Math.min(0.42, w * 0.5), sx = x + s * (w / 2 + sp + sw / 2 + 0.02), rz = (P.rng() - 0.5) * 0.05;
      P.box(st.persiane, sw, h + 0.06, 0.05, sx, y, 0.045, { rz, lb: 0.012 });
      [-0.3, 0.3].forEach(k => P.box(st.ferro, sw * 0.86, 0.045, 0.02, sx, y + k * h, 0.08, { rz }));
    });
    if (o.fioriera) {
      P.box(st.legnoLiscio, w + 0.1, 0.18, 0.22, x, y - h / 2 - 0.2, 0.25, { lb: 0.012 });
      for (let i = 0; i < 6; i++) { const fx = x - w / 2 + 0.06 + i * (w - 0.12) / 5; P.blob(M(['#4f8a3a', '#5fa045'][i % 2]), 0.11, fx, y - h / 2 - 0.08, 0.25, 0.8); P.blob(M(['#e8607a', '#f4d35e', '#f6f1e4', '#d9534f'][(i + (o.fioriera | 0)) % 4]), 0.065, fx + 0.03, y - h / 2 + 0.01, 0.3 + (i % 2) * 0.05); }
    }
  }
  // finestra ad arco in pietra (monofora), con l'inferriata se serve
  function monofora(P, st, x, ys, w, hr, o) {
    o = o || {};
    pannelloArco(P, vetro(), x, ys, w, hr, 0.022, uvVetro);
    [-1, 1].forEach(s => P.box(st.pietraCh, 0.11, hr, 0.12, x + s * (w / 2 + 0.055), ys + hr / 2, 0.06, { lb: 0.011 }));
    P.box(st.pietraCh, w + 0.4, 0.1, 0.24, x, ys - 0.05, 0.12, { lb: 0.012 });
    arcoConci(P, o.bicromo ? [st.pietraCh, st.pietraRossa] : [st.pietraCh], x, ys + hr, w / 2, w / 2 + 0.13, 5, 0.06, 0.12, { chiave: true });
    if (o.grata) {
      for (let i = 1; i <= 2; i++) P.box(st.ferro, 0.03, hr + w / 2 - 0.03, 0.03, x - w / 2 + i * w / 3, ys + (hr + w / 2 - 0.03) / 2, 0.07);
      [0.3, 0.7].forEach(k => P.box(st.ferro, w, 0.03, 0.03, x, ys + hr * k, 0.07));
    } else P.box(st.legnoLiscio, 0.045, hr + w / 2 - 0.02, 0.04, x, ys + (hr + w / 2) / 2, 0.04);
    if (o.scuri) [-1, 1].forEach(s => { const sx = x + s * (w / 2 + 0.11 + 0.17); P.box(st.persiane, 0.3, hr + 0.04, 0.05, sx, ys + hr / 2, 0.04, { lb: 0.012 }); [0.25, 0.75].forEach(k => P.box(st.ferro, 0.26, 0.04, 0.02, sx, ys + hr * k, 0.075)); });
  }
  // bifora: due luci ad arco con la colonnina in mezzo, sotto un arco di scarico
  const MEZZO = new T.CircleGeometry(1, 10, 0, PI), CIL8 = new T.CylinderGeometry(1, 1, 1, 8), CIL6 = new T.CylinderGeometry(1, 1, 1, 6), CONO6 = new T.ConeGeometry(1, 1, 6), CONO4 = new T.ConeGeometry(1, 1, 4);
  function bifora(P, st, x, ys, o) {
    o = o || {};
    const lw = o.lw || 0.36, gap = 0.1, hr = o.hr || 0.85, R = lw + gap / 2 + 0.02;
    P.geo(st.pietraCh, MEZZO, x, ys + hr, 0.02, { s: [R, R, 1] });
    [-1, 1].forEach(s => pannelloArco(P, vetro(), x + s * (lw / 2 + gap / 2), ys, lw, hr, 0.045, uvVetro));
    P.geo(vetro(), new T.CircleGeometry(0.085, 8), x, ys + hr + R * 0.62, 0.045, { us: 0.3 });
    P.geo(st.pietraCh, CIL8, x, ys + hr / 2, 0.07, { s: [0.045, hr, 0.045], l: 0.01 });
    P.box(st.pietraCh, 0.16, 0.07, 0.14, x, ys + hr + 0.03, 0.07, { lb: 0.01 });
    [-1, 1].forEach(s => P.box(st.pietraCh, 0.12, hr, 0.13, x + s * (R + 0.04), ys + hr / 2, 0.065, { lb: 0.011 }));
    P.box(st.pietraCh, 2 * R + 0.44, 0.11, 0.26, x, ys - 0.055, 0.13, { lb: 0.012 });
    arcoConci(P, [st.pietraCh, st.pietraRossa], x, ys + hr, R - 0.02, R + 0.15, 7, 0.065, 0.13, { chiave: true });
  }
  // portone ad arco: soglia, stipiti a blocchi, arco di conci con la chiave, anta di assi con le bandelle
  function portone(P, st, px, lw, hr, o) {
    o = o || {};
    const r = lw / 2, sp = o.sp || 0.3, pr = 0.17, mats = o.bicromo ? [st.pietraCh, st.pietraRossa] : [st.pietraCh, st.pietraMed];
    P.box(st.pietraMed, lw + 2 * sp + 0.3, 0.13, 0.44, px, 0.065, 0.2, { lb: 0.012 });
    const nb = Math.round((hr - 0.13) / 0.38), bh = (hr - 0.13) / nb;
    [-1, 1].forEach(s => { for (let i = 0; i < nb; i++) { const lungo = i % 2 === 0, bw = sp + (lungo ? 0.1 : 0); P.box(mats[lungo ? 0 : 1], bw, bh - 0.015, pr, px + s * (r + bw / 2), 0.13 + bh * (i + 0.5), pr / 2, { lb: 0.011 }); } });
    arcoConci(P, mats, px, hr, r, r + sp, o.conci || 7, pr / 2, pr, { chiave: true });
    const tp = o.doppia ? st.portaDoppia : st.porta, uv = p => [(p.x - px + r) / lw, p.y / (hr + r)];
    pannelloArco(P, tp, px, 0.1, lw, hr - 0.1, 0.045, uv);
  }
  // lanterna di ferro appesa a un braccio
  function lanterna(P, st, x, y, z) {
    P.box(st.ferro, 0.05, 0.05, 0.36, x, y + 0.3, z + 0.18);
    P.box(st.ferro, 0.03, 0.14, 0.03, x, y + 0.22, z + 0.3);
    P.box(luce(), 0.17, 0.24, 0.17, x, y, z + 0.3);
    P.geo(st.ferro, CONO4, x, y + 0.18, z + 0.3, { s: [0.16, 0.12, 0.16], ry: PI / 4 });
    P.box(st.ferro, 0.2, 0.035, 0.2, x, y - 0.135, z + 0.3);
  }
  // pietre d'angolo alternate lunghe e corte
  function cantonale(P, st, cx, cz, sx, sz, y0, y1, o) {
    o = o || {};
    const passo = o.passo || 0.31, n = Math.max(1, Math.floor((y1 - y0) / passo)), ph = (y1 - y0) / n, A = o.lungo || 0.5, Bc = o.corto || 0.3, sp = 0.045;
    for (let i = 0; i < n; i++) {
      const pari = i % 2 === 0, a = pari ? A : Bc, b = pari ? Bc : A;
      P.box(i % 3 === 1 ? st.pietraMed : st.pietraCh, a, ph - 0.03, b, cx + sx * (sp - a / 2), y0 + ph * (i + 0.5), cz + sz * (sp - b / 2), { lb: 0.011 });
    }
  }
  // comignolo di pietra con la cappa e due vasi di cotto
  function comignolo(P, st, x, z, y0, y1) {
    P.box(st.pietra, 0.7, y1 - y0, 0.62, x, (y0 + y1) / 2, z, { lb: 0.02 });
    P.box(st.pietraCh, 0.88, 0.13, 0.8, x, y1 + 0.02, z, { lb: 0.014 });
    P.box(st.pietraMed, 0.78, 0.1, 0.7, x, y1 - 0.35, z, { lb: 0.012 });
    [-1, 1].forEach(s => P.geo(M('#b5633f'), CIL6, x + s * 0.17, y1 + 0.22, z, { s: [0.1, 0.3, 0.1], l: 0.012 }));
  }
  // edera che sale lungo uno spigolo, muschio alla base
  function edera(P, x, z, h, n) {
    const verdi = ['#4f8a3a', '#5fa045', '#3f7a35', '#6bb04e'];
    for (let i = 0; i < n; i++) { const k = i / n; P.blob(M(verdi[i % 4]), 0.17 + P.rng() * 0.14, x + (P.rng() - 0.5) * 0.4 * (1 - k * 0.5), 0.3 + k * h + (P.rng() - 0.5) * 0.15, z + (P.rng() - 0.3) * 0.22, 0.85); }
  }
  function botte(P, st, x, z) {
    P.geo(st.legnoLiscio, CIL8, x, 0.36, z, { s: [0.27, 0.72, 0.27], l: 0.014 });
    [0.14, 0.58].forEach(y => P.geo(st.ferro, CIL8, x, y, z, { s: [0.285, 0.05, 0.285] }));
    P.geo(M('#3a2a20'), CIL8, x, 0.725, z, { s: [0.23, 0.01, 0.23] });
  }
  // l'insegna di legno appesa a due ferri (z = quanto sporge dalla facciata)
  function insegna(P, st, nome, x, y, w, h, pietra) {
    if (!nome) return;
    const mt = new T.MeshBasicMaterial({ map: texTarga(nome, pietra) });
    P.box(pietra ? st.pietraMed : st.legnoScuro, w + 0.1, h + 0.1, 0.07, x, y, 0.075, { lb: 0.014 });
    P.quad(mt, V(x - w / 2, y - h / 2, 0.125), V(x + w / 2, y - h / 2, 0.125), V(x + w / 2, y + h / 2, 0.125), V(x - w / 2, y + h / 2, 0.125), [0, 0], [1, 0], [1, 1], [0, 1], V(0, 0, 1));
    if (!pietra) [-1, 1].forEach(s => { P.box(st.ferro, 0.05, 0.05, 0.14, x + s * (w / 2 - 0.2), y + h / 2 + 0.1, 0.07); P.box(st.ferro, 0.035, 0.16, 0.035, x + s * (w / 2 - 0.2), y + h / 2 + 0.06, 0.12); });
  }

  /* ---------- lo stile di una casa: i suoi colori portati a materiali medievali ---------- */
  function stile(o, villa) {
    const muro = o.muro || '#cdb08a', sopra = o.muroSopra || muro;
    const pBase = villa ? mix('#b9ae9d', muro, 0.3) : mix('#a39684', muro, 0.32);
    const iBase = mix(sopra, '#e6d8ba', villa ? 0.3 : 0.38);
    // tetto: i colori caldi diventano coppi di cotto, quelli freddi lastre d'ardesia della stessa tinta
    const ct = C(o.tetto || '#7a3a4a'), hsl = { h: 0, s: 0, l: 0 }; ct.getHSL(hsl);
    const caldo = hsl.h < 0.12 || hsl.h > 0.9;
    const tBase = caldo ? mix(o.tetto || '#7a3a4a', '#b5633f', 0.5) : hex(C('#000').setHSL(hsl.h, hsl.s * 0.5, Math.min(0.42, Math.max(0.3, hsl.l * 1.15))));
    const lBase = '#4b3323';
    return {
      pietra: matTex('p' + pBase + (villa ? 'r' : ''), () => texPietra(pBase, villa), villa ? 1.6 : 1.5),
      pietraScura: matTex('p' + mix(tono(pBase, -0.28), '#56603f', 0.18), () => texPietra(mix(tono(pBase, -0.28), '#56603f', 0.18), villa), villa ? 1.6 : 1.5),
      pietraCh: M(tono(pBase, 0.3)), pietraMed: M(tono(pBase, 0.08)), pietraRossa: M(mix(tono(pBase, -0.1), '#a0563e', 0.55)),
      intonaco: matTex('i' + iBase, () => texIntonaco(iBase), 2.6),
      legno: matTex('l' + lBase, () => texLegno(lBase), 0.9), legnoScuro: M('#3a271b'), legnoLiscio: M('#6b4a30'),
      tetto: matTex('t' + tBase + (caldo ? 'c' : 'a'), () => texCoppi(tBase, !caldo), 1.6), colmo: M(tono(tBase, -0.12)),
      persiane: M(mix(o.persiane || '#2f6a78', '#4a3a2c', 0.3)), ferro: M('#2c2431'),
      porta: matTex('porta', () => texPorta(false), 1), portaDoppia: matTex('porta2', () => texPorta(true), 1)
    };
  }

  /* ---------------------------------------------------------------
     CASA DI BORGO: pietra sotto, graticcio a sbalzo sopra, tetto a due falde con il frontone
     --------------------------------------------------------------- */
  function pianoTerra(P, st, w, d, h1, o) {
    o = o || {};
    const hz = o.zoccolo || 0.42;
    P.box(st.pietraScura, w + 0.14, hz, d + 0.14, 0, hz / 2, 0, { lb: 0.02, u0: 0.1, v0: 0.2 });
    P.box(st.pietra, w, h1 - hz, d, 0, hz + (h1 - hz) / 2, 0, { u0: 0.3, v0: 0.05 });
    (o.angoli || [[-1, 1], [1, 1], [-1, -1], [1, -1]]).forEach(c => cantonale(P, st, c[0] * w / 2, c[1] * d / 2, c[0], c[1], hz + 0.02, o.yAngoli || h1 - 0.22, o.cant));
  }
  // ossatura di legno di una parete laterale o di dietro (larga L, da y0 alta h)
  function telaioSemplice(P, st, L, y0, h, o) {
    o = o || {};
    const e = L / 2 - 0.1, yt = y0 + h - 0.09, yb = y0 + 0.1, ry = y0 + h * 0.4;
    trave(P, st, -L / 2 - 0.02, yb, L / 2 + 0.02, yb, 0.2, { dritta: true }); trave(P, st, -L / 2 - 0.02, yt, L / 2 + 0.02, yt, 0.18, { dritta: true });
    [-1, 1].forEach(s => trave(P, st, s * e, yb + 0.1, s * e, yt - 0.09, 0.2));
    const n = Math.max(2, Math.round(L / 1.15));
    for (let i = 1; i < n; i++) trave(P, st, -e + i * 2 * e / n, yb + 0.1, -e + i * 2 * e / n, yt - 0.09, 0.13);
    trave(P, st, -e, ry, e, ry, 0.12);
    if (!o.senzaSaette) [-1, 1].forEach(s => trave(P, st, s * (e - 0.08), ry + 0.06, s * (e - 2 * e / n + 0.07), yb + 0.1, 0.11));
    if (o.finestra) finestra(P, st, 0, y0 + h * 0.62, 0.5, 0.62, { legno: true });
  }
  function casa(P, st, o) {
    const w = o.w, d = o.d, px = o.porta || 0, zb = d / 2, rng = P.rng;
    const h1 = 2.75, h2 = 2.3, H = h1 + h2, jf = 0.42, js = 0.18, WU = w + 2 * js, DU = d + jf, zc = jf / 2, zf = zb + jf;
    const lato = rng() < 0.5 ? -1 : 1;   // da che parte sta il frontone (dall'altra il comignolo)

    /* piano terra in pietra */
    pianoTerra(P, st, w, d, h1);
    const wx = Math.min(w / 2 - 0.75, 1.0 + w * 0.12), ww = w > 5 ? 0.9 : 0.72;
    P.faccia(0, 0, zb, () => {
      portone(P, st, px, 1.0, 1.5);
      finestra(P, st, px - wx, 1.55, ww, 0.95, { fioriera: lato > 0 ? 1 : 0 });
      finestra(P, st, px + wx, 1.55, ww, 0.95, { fioriera: lato > 0 ? 0 : 2 });
      lanterna(P, st, px + 0.93, 2.12, 0);
    });
    [-1, 1].forEach(s => P.faccia(s * PI / 2, s * w / 2, 0, () => finestra(P, st, s * 0.5, 1.6, 0.55, 0.8, {})));

    /* lo sbalzo: teste dei travetti, mensole a saetta, trave di bordo */
    const nt = Math.round(WU / 0.5);
    for (let i = 0; i <= nt; i++) P.box(st.legno, 0.13, 0.15, jf + 0.2, -WU / 2 + 0.08 + i * (WU - 0.16) / nt, h1 - 0.085, zb + jf / 2 - 0.08);
    const nmn = w > 5 ? 5 : 4;
    for (let i = 0; i < nmn; i++) { const x = -w / 2 + 0.16 + i * (w - 0.32) / (nmn - 1); if (Math.abs(x - px) < 0.75) continue; P.box(st.legno, 0.13, 0.66, 0.13, x, h1 - 0.38, zb + jf / 2 - 0.02, { rx: 0.72, lb: 0.012 }); }
    [-1, 1].forEach(s => P.box(st.legno, 0.13, 0.66, 0.13, px + s * 0.9, h1 - 0.38, zb + jf / 2 - 0.02, { rx: 0.72, lb: 0.012 }));

    /* piano alto a graticcio */
    P.box(st.intonaco, WU, h2, DU, 0, h1 + h2 / 2, zc, { u0: 0.2, v0: 0.4 });
    const e = WU / 2 - 0.11, wc = WU * 0.27, fw = 0.8, fh = 0.95, fy = h1 + 1.22, xi = wc - fw / 2 - 0.17, xo = wc + fw / 2 + 0.17, ry = h1 + 0.72, yt = H - 0.09;
    P.faccia(0, 0, zf, () => {
      trave(P, st, -WU / 2 - 0.04, h1 + 0.1, WU / 2 + 0.04, h1 + 0.1, 0.24, { prof: 0.16, z: 0.03, dritta: true });   // trave di bordo dello sbalzo
      trave(P, st, -WU / 2 - 0.04, yt, WU / 2 + 0.04, yt, 0.18, { dritta: true });
      [-1, 1].forEach(s => {
        trave(P, st, s * e, h1 + 0.22, s * e, yt - 0.09, 0.22);
        trave(P, st, s * xi, h1 + 0.22, s * xi, yt - 0.09, 0.14); trave(P, st, s * xo, h1 + 0.22, s * xo, yt - 0.09, 0.14);
        trave(P, st, s * wc, h1 + 0.22, s * wc, ry - 0.06, 0.11);
        if (e - xo > 0.3) trave(P, st, s * (xo + 0.07), h1 + 0.24, s * (e - 0.1), ry - 0.05, 0.11);
        trave(P, st, s * (xi - 0.07), ry + 0.07, s * 0.06, yt - 0.1, 0.11);                                           // croce di Sant'Andrea al centro
        finestra(P, st, s * wc, fy, fw, fh, { legno: true, scuri: true });
      });
      trave(P, st, -e, ry, e, ry, 0.13);
      trave(P, st, -xi + 0.07, yt - 0.1, -0.06, ry + 0.07, 0.11); trave(P, st, 0.06, ry + 0.07, xi - 0.07, yt - 0.1, 0.11);
      if (!o.senzaNome) insegna(P, st, o.nome, 0, h1 + 0.44, Math.min(2.5, 2 * xi + 0.5), 0.5);
    });
    // fianchi e retro
    const rh = DU / 2 * Math.tan(0.75), yr = H + rh;
    [-1, 1].forEach(s => P.faccia(s * PI / 2, s * WU / 2, zc, () => {
      telaioSemplice(P, st, DU, h1, h2, { finestra: true });
      // timpano del fianco: intonaco, monaco, catena, saette
      P.tri(st.intonaco, V(-DU / 2, H, 0), V(DU / 2, H, 0), V(0, yr, 0), [-DU / 5.2, H / 2.6], [DU / 5.2, H / 2.6], [0, yr / 2.6], V(0, 0, 1));
      trave(P, st, 0, H, 0, yr - 0.25, 0.16); trave(P, st, -DU * 0.27, H + rh * 0.46, DU * 0.27, H + rh * 0.46, 0.13);
      [-1, 1].forEach(k => { trave(P, st, k * DU * 0.26, H, k * DU * 0.26, H + rh * 0.44, 0.12); trave(P, st, k * (DU / 2 - 0.12), H + 0.06, k * 0.1, yr - 0.22, 0.15, { dritta: true }); });
    }));
    P.faccia(PI, 0, -d / 2, () => telaioSemplice(P, st, WU, h1, h2, {}));

    /* tetto ripido a due falde */
    const tp = rh / (DU / 2), ov = 0.36, og = 0.3, s = DU / 2 + ov, ye = H - ov * tp, X = WU / 2 + og;
    falda(P, st, V(-X, ye, zc + s), V(X, ye, zc + s), V(-X, yr, zc), V(X, yr, zc));
    falda(P, st, V(-X, ye, zc - s), V(X, ye, zc - s), V(-X, yr, zc), V(X, yr, zc));
    colmo(P, st, V(-X - 0.03, yr + 0.02, zc), V(X + 0.03, yr + 0.02, zc));
    [-1, 1].forEach(sx => P.faccia(sx * PI / 2, sx * (X - 0.02), zc, () => [-1, 1].forEach(k => trave(P, st, k * (s + 0.04), ye + 0.0, 0, yr + 0.04, 0.22, { prof: 0.07, z: 0.02, dritta: true, mat: st.legnoScuro }))));

    /* il frontone: un timpano sopra la finestra da un lato, con il suo tettuccio */
    const fx = lato * wc, hw = WU / 2 - wc + 0.02, tp2 = Math.tan(0.9), ay = H + hw * tp2, o2 = 0.16, ye2 = H - o2 * tp2, zF = zf + 0.26;
    const zM = y => zc + (yr - y) / tp;   // dove il tetto grande arriva a quell'altezza
    P.faccia(0, fx, zf, () => {
      P.tri(st.intonaco, V(-hw, H, 0), V(hw, H, 0), V(0, ay, 0), [-hw / 2.6, 0.1], [hw / 2.6, 0.1], [0, 0.1 + hw * tp2 / 2.6], V(0, 0, 1));
      trave(P, st, -hw, H + 0.02, hw, H + 0.02, 0.16, { dritta: true });
      [-1, 1].forEach(k => trave(P, st, k * (hw - 0.1), H + 0.08, k * 0.08, ay - 0.16, 0.14, { dritta: true }));
      trave(P, st, 0, ay - 0.62, 0, ay - 0.2, 0.12);
      finestra(P, st, 0, H + hw * tp2 * 0.36, 0.42, 0.5, { legno: true });
      [-1, 1].forEach(k => trave(P, st, k * (hw + o2 + 0.03), ye2 - 0.02, 0, ay + 0.05, 0.2, { prof: 0.07, z: 0.24, dritta: true, mat: st.legnoScuro }));
    });
    [-1, 1].forEach(k => falda(P, st, V(fx + k * (hw + o2), ye2, zF), V(fx + k * (hw + o2), ye2, zM(ye2)), V(fx, ay, zF), V(fx, ay, zM(ay)), { passo: 0.3 }));
    colmo(P, st, V(fx, ay + 0.02, zF + 0.02), V(fx, ay + 0.02, zM(ay) - 0.1));

    /* comignolo, botte, edera */
    comignolo(P, st, -lato * WU * 0.27, zc - 0.85, H + 0.6, yr + 0.75);
    botte(P, st, -lato * (w / 2 - 0.38), zb + 0.33);
    edera(P, lato * (w / 2 + 0.02), zb + 0.05, 2.3, 11);
    for (let i = 0; i < 5; i++) P.blob(M(['#56703a', '#4f8a3a'][i % 2]), 0.2 + rng() * 0.12, (rng() - 0.5) * w * 0.9, 0.06, zb + 0.1, 0.35);
  }

  /* ---------------------------------------------------------------
     CASA STRETTA DI CITTA' (la casa del giocatore, tra due botteghe): il timpano guarda la piazza, due sbalzi
     --------------------------------------------------------------- */
  function casaStretta(P, st, o) {
    const w = o.w, d = o.d, px = o.porta || 0, zb = d / 2, rng = P.rng;
    const h1 = 2.75, h2 = 2.3, H = h1 + h2, jf = 0.4, j2 = 0.22, DU = d + jf, zc = jf / 2, zf = zb + jf, zg = zf + j2;
    pianoTerra(P, st, w, d, h1);
    P.faccia(0, 0, zb, () => {
      portone(P, st, px, 1.0, 1.5);
      finestra(P, st, px - (w / 2 + 0.8) / 2 - 0.02, 1.62, 0.42, 0.7, {});
      lanterna(P, st, px + (w / 2 + 0.8) / 2 - 0.05, 2.05, 0);
    });
    // primo sbalzo
    const nt = Math.round(w / 0.48);
    for (let i = 0; i <= nt; i++) P.box(st.legno, 0.13, 0.15, jf + 0.2, -w / 2 + 0.08 + i * (w - 0.16) / nt, h1 - 0.085, zb + jf / 2 - 0.08);
    [-1, 1].forEach(s => { P.box(st.legno, 0.13, 0.66, 0.13, s * (w / 2 - 0.14), h1 - 0.38, zb + jf / 2 - 0.02, { rx: 0.72, lb: 0.012 }); P.box(st.legno, 0.13, 0.66, 0.13, px + s * 0.9, h1 - 0.38, zb + jf / 2 - 0.02, { rx: 0.72, lb: 0.012 }); });
    // piano alto
    P.box(st.intonaco, w, h2, DU, 0, h1 + h2 / 2, zc, { u0: 0.2, v0: 0.4 });
    const e = w / 2 - 0.11, fw = 1.3, fh = 0.98, fy = h1 + 1.3, xs = fw / 2 + 0.17, ry = h1 + 0.74, yt = H - 0.09;
    P.faccia(0, 0, zf, () => {
      trave(P, st, -w / 2 - 0.04, h1 + 0.1, w / 2 + 0.04, h1 + 0.1, 0.24, { prof: 0.16, z: 0.03, dritta: true });
      trave(P, st, -w / 2 - 0.04, yt, w / 2 + 0.04, yt, 0.18, { dritta: true });
      [-1, 1].forEach(s => {
        trave(P, st, s * e, h1 + 0.22, s * e, yt - 0.09, 0.22);
        trave(P, st, s * xs, h1 + 0.22, s * xs, yt - 0.09, 0.14);
        trave(P, st, s * (xs + 0.07), h1 + 0.24, s * (e - 0.1), ry - 0.05, 0.11);
      });
      trave(P, st, -e, ry, e, ry, 0.13);
      finestra(P, st, 0, fy, fw, fh, { legno: true, scuri: true, montanti: 2 });
      if (!o.senzaNome) insegna(P, st, o.nome, 0, h1 + 0.44, Math.min(1.9, w - 1.3), 0.46);
    });
    [-1, 1].forEach(s => P.faccia(s * PI / 2, s * w / 2, zc, () => telaioSemplice(P, st, DU, h1, h2, { senzaSaette: true })));
    P.faccia(PI, 0, -d / 2, () => telaioSemplice(P, st, w, h1, h2, {}));
    // secondo sbalzo e timpano sulla piazza
    const tp = Math.tan(0.93), rh = w / 2 * tp, yr = H + rh, ov = 0.2, ye = H - ov * tp, X = w / 2 + ov, zF = zg + 0.3, zR = -d / 2 - 0.22;
    P.box(st.legnoScuro, w, 0.1, j2 + 0.2, 0, H - 0.02, zf + j2 / 2 - 0.08);
    for (let i = 0; i <= 6; i++) P.box(st.legno, 0.12, 0.13, j2 + 0.16, -w / 2 + 0.1 + i * (w - 0.2) / 6, H - 0.12, zf + j2 / 2 - 0.02);
    const timpano = dietro => {
      P.tri(st.intonaco, V(-w / 2, H, 0), V(w / 2, H, 0), V(0, yr, 0), [-w / 5.2, 0.2], [w / 5.2, 0.2], [0, 0.2 + rh / 2.6], V(0, 0, 1));
      trave(P, st, -w / 2 - 0.03, H + 0.09, w / 2 + 0.03, H + 0.09, 0.2, { prof: 0.14, dritta: true });
      [-1, 1].forEach(k => trave(P, st, k * (w / 2 - 0.1), H + 0.14, k * 0.09, yr - 0.2, 0.15, { dritta: true }));
      trave(P, st, -w * 0.21, H + rh * 0.56, w * 0.21, H + rh * 0.56, 0.13);
      trave(P, st, 0, H + rh * 0.56, 0, yr - 0.24, 0.13);
      if (!dietro) {
        [-1, 1].forEach(k => { trave(P, st, k * 0.42, H + 0.18, k * 0.42, H + rh * 0.52, 0.12); trave(P, st, k * 0.5, H + 0.2, k * (w / 2 - 0.42), H + rh * 0.3, 0.1); });
        finestra(P, st, 0, H + rh * 0.3, 0.5, 0.58, { legno: true });
      }
    };
    P.faccia(0, 0, zg, () => { timpano(false); [-1, 1].forEach(k => trave(P, st, k * (X + 0.03), ye - 0.02, 0, yr + 0.05, 0.22, { prof: 0.07, z: 0.3, dritta: true, mat: st.legnoScuro })); });
    P.faccia(PI, 0, -d / 2, () => { timpano(true); [-1, 1].forEach(k => trave(P, st, k * (X + 0.03), ye - 0.02, 0, yr + 0.05, 0.22, { prof: 0.07, z: 0.2, dritta: true, mat: st.legnoScuro })); });
    [-1, 1].forEach(k => falda(P, st, V(k * X, ye, zF), V(k * X, ye, zR), V(0, yr, zF), V(0, yr, zR)));
    colmo(P, st, V(0, yr + 0.02, zF + 0.03), V(0, yr + 0.02, zR - 0.03));
    comignolo(P, st, w * 0.24, -d * 0.2, H + 0.5, yr + 0.55);
    edera(P, -w / 2 + 0.05, zb + 0.06, 2.2, 9);
    void rng;
  }

  /* ---------------------------------------------------------------
     VILLA: palazzetto di pietra con portale scolpito, loggia ad archi, bifore, cornicione e torre
     --------------------------------------------------------------- */
  function villa(P, st, o) {
    const w = o.w, d = o.d, px = o.porta || 0, zb = d / 2, rng = P.rng;
    const h1 = 3.0, h2 = 2.9, H = h1 + h2, tw = 2.4, tx = w / 2 - tw / 2, tz = d / 2 - tw / 2, HT = H + 3.1;
    const lx0 = -w / 2 + 0.4, lx1 = px - 0.98, LW = lx1 - lx0, lp = 0.95;
    const cant = { passo: 0.45, lungo: 0.62, corto: 0.38 };

    /* piano terra di pietra squadrata, fascia marcapiano */
    pianoTerra(P, st, w, d, h1, { zoccolo: 0.48, angoli: [[-1, 1], [-1, -1], [1, -1]], yAngoli: H - 0.2, cant });
    P.box(st.pietraCh, w + 0.16, 0.16, d + 0.16, 0, h1, 0, { lb: 0.014 });

    /* piano nobile intonacato, con il vano della loggia */
    P.box(st.intonaco, w, h2, d - lp, 0, h1 + h2 / 2, -lp / 2, { u0: 0.1, v0: 0.3 });
    P.box(st.intonaco, w / 2 - lx1, h2, lp, (lx1 + w / 2) / 2, h1 + h2 / 2, zb - lp / 2, { u0: 0.5, v0: 0.3 });
    P.box(st.intonaco, lx0 + w / 2, h2, lp, (lx0 - w / 2) / 2, h1 + h2 / 2, zb - lp / 2, { u0: 0.7, v0: 0.3 });
    P.box(st.pietraMed, LW, 0.1, lp, lx0 + LW / 2, h1 + 0.13, zb - lp / 2);
    P.box(st.legnoScuro, LW, 0.12, lp, lx0 + LW / 2, H - 0.3, zb - lp / 2);
    // la parete ad archi della loggia (un pezzo solo, con i tre fornici)
    const yb = 0.9, ys = 1.72, ra = 0.3, passo = LW / 3, hl = h2 - 0.08;
    const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(LW, 0); sh.lineTo(LW, hl); sh.lineTo(0, hl); sh.lineTo(0, 0);
    for (let i = 0; i < 3; i++) { const cx = passo * (i + 0.5), b = new T.Path(); b.moveTo(cx - ra, yb); b.lineTo(cx + ra, yb); b.lineTo(cx + ra, ys); b.absarc(cx, ys, ra, 0, PI, false); b.lineTo(cx - ra, yb); sh.holes.push(b); }
    P.geo(st.intonaco, new T.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 5 }), lx0, h1 + 0.08, zb - 0.3, { us: 1 / 2.6 });
    P.faccia(0, lx0, zb, () => {
      const y0 = h1 + 0.08;
      P.box(st.pietraCh, LW + 0.12, 0.1, 0.44, LW / 2, y0 + yb, -0.11, { lb: 0.012 });
      for (let i = 0; i < 3; i++) arcoConci(P, [st.pietraCh, st.pietraRossa], passo * (i + 0.5), y0 + ys, ra, ra + 0.13, 5, 0.03, 0.07, { chiave: true });
      for (let i = 0; i <= 3; i++) {
        const cx = Math.min(LW - 0.09, Math.max(0.09, passo * i));
        P.geo(st.pietraCh, CIL8, cx, y0 + yb + (ys - yb) / 2, 0.05, { s: [0.065, ys - yb, 0.065], l: 0.01 });
        P.box(st.pietraCh, 0.2, 0.09, 0.2, cx, y0 + ys - 0.02, 0.05, { lb: 0.01 });
        P.box(st.pietraCh, 0.18, 0.08, 0.18, cx, y0 + yb + 0.09, 0.05, { lb: 0.01 });
      }
      // in fondo alla loggia una porta-finestra illuminata
      pannelloArco(P, vetro(), LW / 2, y0 + 0.1, 0.7, 1.35, -lp + 0.03, uvVetro);
      [-1, 1].forEach(s => P.box(st.pietraCh, 0.1, 1.4, 0.08, LW / 2 + s * 0.4, y0 + 0.75, -lp + 0.04));
    });

    /* facciata */
    P.faccia(0, 0, zb, () => {
      // portale: colonne, capitelli, doppio arco a due colori, scalini
      P.box(st.pietraMed, 2.5, 0.12, 0.56, px, 0.06, 0.26, { lb: 0.012 });
      portone(P, st, px, 1.3, 1.8, { doppia: true, sp: 0.34, bicromo: true, conci: 9 });
      [-1, 1].forEach(s => {
        P.box(st.pietraCh, 0.3, 0.3, 0.3, px + s * 1.13, 0.27, 0.2, { lb: 0.012 });
        P.geo(st.pietraCh, CIL8, px + s * 1.13, 1.12, 0.2, { s: [0.095, 1.4, 0.095], l: 0.012 });
        P.box(st.pietraCh, 0.3, 0.16, 0.3, px + s * 1.13, 1.9, 0.2, { lb: 0.012 });
        lanterna(P, st, px + s * 1.13, 2.35, 0.02);
      });
      // stemma sulla chiave dell'arco
      P.box(st.persiane, 0.32, 0.36, 0.06, px, 2.86, 0.2, { lb: 0.012 }); P.box(M('#e3c46a'), 0.09, 0.4, 0.02, px, 2.86, 0.235, { rz: 0.72 });
      // finestre con l'inferriata a sinistra, feritoia della torre a destra
      const gx = (lx0 + lx1) / 2;
      [-0.6, 0.6].forEach(k => monofora(P, st, gx + k, 1.3, 0.52, 0.85, { grata: true, bicromo: true }));
      // lapide con il nome e bifora sopra il portale
      if (!o.senzaNome) insegna(P, st, o.nome, px, h1 + 0.43, Math.min(1.8, 2 * (tx - tw / 2 - px) - 0.3), 0.42, true);
      bifora(P, st, px, h1 + 0.9, {});
    });
    // fianchi e retro
    P.faccia(-PI / 2, -w / 2, 0, () => { [-1.5, 1.2].forEach(k => { monofora(P, st, k, 1.3, 0.5, 0.85, { grata: true }); monofora(P, st, k, h1 + 0.95, 0.5, 0.9, { scuri: true }); }); });
    P.faccia(PI / 2, w / 2, 0, () => { monofora(P, st, 1.3, 1.3, 0.5, 0.85, { grata: true }); monofora(P, st, 1.3, h1 + 0.95, 0.5, 0.9, { scuri: true }); });
    P.faccia(PI, 0, -zb, () => [-1.8, 1.8].forEach(k => monofora(P, st, k, h1 + 0.95, 0.5, 0.9, {})));

    /* cornicione su mensoline */
    P.box(st.pietraCh, w + 0.26, 0.15, d + 0.26, 0, H - 0.08, 0, { lb: 0.014 });
    const nm = Math.round(w / 0.6);
    for (let i = 0; i <= nm; i++) { const x = -w / 2 + 0.1 + i * (w - 0.2) / nm; P.box(st.pietraMed, 0.16, 0.2, 0.2, x, H - 0.25, zb + 0.06); }
    const nl = Math.round(d / 0.6);
    for (let i = 0; i <= nl; i++) { const z = -d / 2 + 0.1 + i * (d - 0.2) / nl; [-1, 1].forEach(s => P.box(st.pietraMed, 0.2, 0.2, 0.15, s * (w / 2 + 0.06), H - 0.25, z)); }

    /* tetto a padiglione di coppi */
    const ov = 0.42, tp = Math.tan(0.56), X = w / 2 + ov, Z = d / 2 + ov, ye = H + 0.04 - ov * tp, yr = ye + Z * tp, xr = X - Z;
    const E = [V(-X, ye, Z), V(X, ye, Z), V(X, ye, -Z), V(-X, ye, -Z)], R0 = V(-xr, yr, 0), R1 = V(xr, yr, 0);
    falda(P, st, E[0], E[1], R0, R1); falda(P, st, E[2], E[3], R1, R0); falda(P, st, E[1], E[2], R1, R1); falda(P, st, E[3], E[0], R0, R0);
    const su = p => p.clone().setY(p.y + 0.03);
    colmo(P, st, su(R0), su(R1)); colmo(P, st, su(E[0]), su(R0), 0.6); colmo(P, st, su(E[3]), su(R0), 0.6); colmo(P, st, su(E[2]), su(R1), 0.6);
    // (lo spigolo davanti a destra finisce nella torre)
    const c1 = E[1].clone().lerp(R1, 0.55); colmo(P, st, su(c1), su(R1), 0.6);

    /* la torre */
    const TW = tw + 0.12;
    P.box(st.pietra, TW, HT, TW, tx + 0.06, HT / 2, tz + 0.06, { u0: 0.6, v0: 0 });
    P.box(st.pietraScura, TW + 0.12, 0.48, TW + 0.12, tx + 0.06, 0.24, tz + 0.06, { lb: 0.02 });
    const cxT = tx + 0.06, czT = tz + 0.06;
    [[1, 1, 0.5], [-1, 1, 0.5], [1, -1, 0.5]].forEach(c => cantonale(P, st, cxT + c[0] * TW / 2, czT + c[1] * TW / 2, c[0], c[1], c[2], HT - 0.42, cant));
    P.box(st.pietraCh, TW + 0.1, 0.12, TW + 0.1, cxT, H + 0.55, czT, { lb: 0.012 });
    // cella in cima: bifore sui lati che si vedono, mensoline, cornice
    const yB = H + 1.05;
    P.faccia(0, cxT, czT + TW / 2, () => { bifora(P, st, 0, yB, { lw: 0.34 }); monofora(P, st, 0, h1 + 0.95, 0.46, 0.8, { bicromo: true }); monofora(P, st, 0, 1.35, 0.3, 0.8, {}); });
    P.faccia(PI / 2, cxT + TW / 2, czT, () => { bifora(P, st, 0, yB, { lw: 0.34 }); monofora(P, st, 0, h1 + 0.95, 0.46, 0.8, {}); monofora(P, st, 0, 1.35, 0.3, 0.8, {}); });
    P.faccia(-PI / 2, cxT - TW / 2, czT, () => bifora(P, st, 0, yB, { lw: 0.34 }));
    for (let i = 0; i < 6; i++) { const k = -TW / 2 + 0.12 + i * (TW - 0.24) / 5; [-1, 1].forEach(s => { P.box(st.pietraMed, 0.16, 0.24, 0.22, cxT + k, HT - 0.27, czT + s * (TW / 2 + 0.07)); P.box(st.pietraMed, 0.22, 0.24, 0.16, cxT + s * (TW / 2 + 0.07), HT - 0.27, czT + k); }); }
    P.box(st.pietraCh, TW + 0.42, 0.16, TW + 0.42, cxT, HT - 0.07, czT, { lb: 0.014 });
    const XT = TW / 2 + 0.36, yT = HT + 0.02, aT = V(cxT, yT + 1.75, czT);
    const ET = [V(cxT - XT, yT, czT + XT), V(cxT + XT, yT, czT + XT), V(cxT + XT, yT, czT - XT), V(cxT - XT, yT, czT - XT)];
    for (let i = 0; i < 4; i++) { falda(P, st, ET[i], ET[(i + 1) % 4], aT, aT, { passo: 0.3 }); colmo(P, st, su(ET[i]), su(aT), 0.55); }
    P.box(st.ferro, 0.04, 0.9, 0.04, cxT, aT.y + 0.4, czT);
    P.blob(M('#e3c46a'), 0.09, cxT, aT.y + 0.1, czT);
    P.box(st.persiane, 0.5, 0.26, 0.025, cxT + 0.27, aT.y + 0.68, czT, { lb: 0.01 });

    /* comignoli, vasi con il bosso ai lati del portale, edera */
    comignolo(P, st, -w * 0.3, -d * 0.16, H + 0.5, yr + 0.35);
    comignolo(P, st, w * 0.08, -d * 0.28, H + 0.5, yr + 0.2);
    [-1, 1].forEach(s => { const vx = px + s * 1.72; P.geo(M('#b5633f'), CIL8, vx, 0.2, zb + 0.3, { s: [0.2, 0.4, 0.2], l: 0.012 }); P.geo(M('#3f7a35'), CONO6, vx, 0.95, zb + 0.3, { s: [0.24, 1.1, 0.24], l: 0.012 }); });
    edera(P, -w / 2 + 0.02, zb + 0.05, 2.6, 12);
    void rng;
  }

  /* ---------- l'ingresso: riempie il gruppo `g` (gia' messo al suo posto da edificio() in piazza.js) ---------- */
  B.casaMedievale = function (g, o) {
    const seme = Math.round(Math.abs(o.x * 73.13 + o.z * 191.7) * 10 + o.w * 1000 + (o.nome ? o.nome.length * 17 : 0)) + 7;
    const P = Pezzi(g, semi(seme)), eVilla = o.abitazione === 'villa', st = stile(o, eVilla);
    if (eVilla) villa(P, st, o); else if (o.w < 4.2) casaStretta(P, st, o); else casa(P, st, o);
    const tri = P.chiudi();
    (B.casaMedievale.triangoli = B.casaMedievale.triangoli || {})[o.nome || '?'] = tri;
    return g;
  };
})();
