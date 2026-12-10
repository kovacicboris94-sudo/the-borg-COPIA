/* =====================================================================
   THE BORG - AVATAR "CHIBI" DA MODELLO 3D (campione, dicembre 2026)
   Boris ha mandato un pupazzetto fatto con Meshy (testa grande, felpa nera, sneakers). Qui diventa un avatar del gioco.
   - Il file e' modelli/avatar-chibi.glb: UNA mesh sola con la pelle (14 mila triangoli, 11 ossa, texture 1024),
     preparata da strumenti/prepara-avatar-chibi.py partendo dal modello originale (890 mila triangoli, 32 MB).
   - Camminata e corsa (dicembre 2026, "strisciava troppo"): piedi piantati a terra, vedi passi() e gamba() piu' sotto.
   - Il modello non aveva scheletro ne' animazioni: le ossa le mette lo strumento, i movimenti (respiro, camminata, corsa,
     seduto, sdraiato, bici, saluti) sono calcolati qui, con gli stessi segnali dell'avatar disegnato da codice
     (av.aggiorna(dt, vel, tempo), av.sedT, av.sdrT, av.bicT, av.faiEmote).
   - L'oggetto restituito ha la stessa forma di B.creaAvatar: root, corpo, testa, proxy, parti { busto, bL, bR, gL, gR }
     (gL.userData.gin = ginocchio, bL.userData.go = gomito), fase, look, p. Qui pero' le parti sono OSSA, non gruppi di pezzi.
   - Il file arriva dopo l'avvio: fino ad allora si vede l'avatar di sempre, poi B.AvatarChibi.quandoPronto() fa lo scambio.
   - Interruttore: B.CFG.avatarModello = 'chibi' (base.js). Con '' torna tutto com'era. B.CFG.avatarModelloDemo = abitanti
     demo che lo indossano per prova.
   - Non ancora: capelli/colori/vestiti scelti dal giocatore (il modello ha un aspetto solo, dipinto nella texture),
     armature della Cripta, fototessere (restano quelle dell'avatar di codice).
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3, PI = Math.PI;
  const FILE = 'avatar-chibi.glb';
  const ALTEZZA = 2.1;             // altezza in piazza (come gli avatar di codice)
  const A0 = 0.83;                 // il modello ha le braccia aperte a "A": angolo del braccio dalla verticale
  const ORDINE = ['bacino', 'busto', 'testa', 'bL', 'goL', 'bR', 'goR', 'gL', 'ginL', 'gR', 'ginR'];
  let base = null;                 // { geo, mat, ossa: [{ nome, genitore, pos }], alt, scala }
  let attesa = null; const inAttesa = [];

  const attivo = () => B.CFG.avatarModello === 'chibi' || nuovi();
  /* avatar nuovi del kit (avatar-nuovo.js, B.CFG.avatarModello = 'kit'): stesse chiamate, li fa B.AvatarNuovo */
  const nuovi = () => !!(B.AvatarNuovo && B.AvatarNuovo.attivo());
  const perChi = id => attivo() && (id === 'io' || B.CFG.avatarModelloDemo === '*' || (B.CFG.avatarModelloDemo || []).indexOf(id) >= 0);

  /* materiale del gioco: luce a toni come tutto il resto (segue giorno, tramonto e notte), niente contorno nero */
  function materiale(map) {
    if (map) { map.encoding = T.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }   // come le texture disegnate dal gioco
    const m = new T.MeshToonMaterial({ color: new T.Color(0xffffff), map: map || null, gradientMap: B.M('#fff').gradientMap });
    m.userData.chibi = true; return m;
  }

  /* dati grezzi -> modello pronto. dati = { geometria (con skinIndex e skinWeight), ossa: [{ nome, genitore, pos:[x,y,z] }], map } */
  function prepara(dati) {
    const geo = dati.geometria; geo.computeBoundingBox(); geo.computeBoundingSphere();
    const ossa = ORDINE.map(n => { const o = dati.ossa.find(q => q.nome === n); if (!o) throw new Error('avatar chibi: manca l\'osso ' + n); return o; });
    // gli indici delle ossa nel file seguono l'ordine del file: li porto nell'ordine fisso di qui
    const mappa = dati.ossa.map(o => ORDINE.indexOf(o.nome)), si = geo.attributes.skinIndex;
    if (mappa.some((v, i) => v !== i)) for (let i = 0; i < si.array.length; i++) si.array[i] = Math.max(0, mappa[si.array[i]]);
    // altezza col ciuffo originale (i capelli ora sono a parte): cosi' la scala resta quella di prima, qualunque pettinatura
    const bb = new T.Box3().setFromBufferAttribute(geo.attributes.position); if (dati.capelli) { dati.capelli.computeBoundingBox(); bb.union(dati.capelli.boundingBox); }
    const alt = bb.max.y - bb.min.y;
    base = { geo, mat: materiale(dati.map), ossa: ossa.map(o => ({ nome: o.nome, genitore: o.genitore < 0 ? -1 : ORDINE.indexOf(dati.ossa[o.genitore].nome), pos: o.pos.slice() })), alt, scala: ALTEZZA / alt };
    base.mano = mani(geo, base.ossa); base.piede = piedi(geo, base.ossa);
    // aspetto a scelta: maschera delle zone da colorare, coordinata lungo gli arti, capelli originali
    if (geo.attributes._arto) { geo.setAttribute('arto', geo.attributes._arto); geo.deleteAttribute('_arto'); }
    if (dati.masc) { const k = dati.masc; k.encoding = T.LinearEncoding; k.generateMipmaps = false; k.minFilter = k.magFilter = T.LinearFilter; k.needsUpdate = true; base.masc = k; }
    base.capelli = dati.capelli || null;
    lisciaTesta(geo);
    return base;
  }
  /* La testa senza capelli del modello ha bozzi sui lati e dietro (dove c'erano i capelli e sotto le orecchie): con la luce a scalini
     si vedevano chiazze. Le normali dei punti che stanno sul cranio liscio (B.ChibiLook.rho) si piegano verso quelle del cranio;
     orecchie (sporgono), naso, bocca e occhi (davanti al centro) restano come sono. Solo le normali: la forma non cambia. */
  function lisciaTesta(geo) {
    const K = B.ChibiLook; if (!K || !K.rho || geo.userData.lisciata) return; geo.userData.lisciata = true;
    const P = geo.attributes.position, N = geo.attributes.normal, C = K.C, e = 0.002;
    const F = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return l / K.rho(x / l, y / l, z / l); };
    let n = 0;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i) - C[0], y = P.getY(i) - C[1], z = P.getZ(i) - C[2];
      if (y < -0.27) continue;                                                   // collo e corpo
      const l = Math.hypot(x, y, z), f = l - K.rho(x / l, y / l, z / l);
      const vicino = 1 - (y < -0.1 ? smooth(0.02, 0.05, Math.abs(f)) : smooth(0.01, 0.028, Math.abs(f)));                      // sul cranio (non orecchie, non cappuccio)
      const viso = smooth(0.1, 0.2, z) * (1 - smooth(0.13, 0.2, Math.abs(x))) * (1 - smooth(0.05, 0.12, y + 0.17)) ;   // davanti: occhi, naso, bocca
      const giu = smooth(-0.27, -0.2, y);                                       // sfuma verso il collo
      const k = 0.85 * vicino * (1 - viso) * giu; if (k <= 0.01) continue;
      let gx = F(x + e, y, z) - F(x - e, y, z), gy = F(x, y + e, z) - F(x, y - e, z), gz = F(x, y, z + e) - F(x, y, z - e); const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      let nx = N.getX(i) + (gx - N.getX(i)) * k, ny = N.getY(i) + (gy - N.getY(i)) * k, nz = N.getZ(i) + (gz - N.getZ(i)) * k; const nl = Math.hypot(nx, ny, nz) || 1;
      N.setXYZ(i, nx / nl, ny / nl, nz / nl); n++;
    }
    N.needsUpdate = true; geo.userData.normaliLisciate = n;
  }
  function smooth(a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
  /* Le ossa dei piedi. Nel file la scarpa e' attaccata allo stinco (ginL, ginR): cosi' dondolerebbe con la gamba. Qui si aggiungono
     due ossa alla caviglia (pieL, pieR) e si passano a loro i vertici della scarpa, con una fascia sfumata sotto l'orlo dei pantaloni:
     la scarpa puo' restare piatta a terra mentre la gamba le gira sopra. Restituisce le misure della scarpa (caviglia, punta, tallone). */
  function piedi(geo, ossa) {
    const CAV = 0.12, P = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, I = si.array, W = sw.array;
    const liscio = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); let zMin = 0, zMax = 0, xLarg = 0;
    [['pieL', 8], ['pieR', 10]].forEach(([nome, stinco]) => {
      const nuovo = ossa.length, ps = ossa[stinco].pos; ossa.push({ nome, genitore: stinco, pos: [ps[0], CAV, ps[2]] });
      for (let i = 0; i < P.count; i++) {
        let c = -1; for (let j = 0; j < 4; j++) if (I[i * 4 + j] === stinco && W[i * 4 + j] > 0) c = j;
        if (c < 0) continue;
        const y = P.getY(i), z = P.getZ(i), f = Math.max(liscio((0.165 - y) / 0.06), y < 0.215 ? liscio((z - 0.135) / 0.03) : 0);   // scarpa: sotto la caviglia, e la linguetta davanti
        if (f <= 0.001) continue;
        if (y < 0.04) { if (z < zMin) zMin = z; if (z > zMax) zMax = z; const lx = Math.abs(P.getX(i) - ps[0]); if (lx > xLarg) xLarg = lx; }
        if (f >= 0.999) { I[i * 4 + c] = nuovo; continue; }
        let l = -1; for (let j = 0; j < 4; j++) if (j !== c && (l < 0 || W[i * 4 + j] < W[i * 4 + l])) l = j;                        // il posto piu' leggero (di solito vuoto)
        const tot = W[i * 4 + c] + W[i * 4 + l], parte = sw.array instanceof Float32Array ? tot * f : Math.round(tot * f);
        I[i * 4 + l] = nuovo; W[i * 4 + l] = parte; W[i * 4 + c] = tot - parte;
      }
    });
    si.needsUpdate = true; sw.needsUpdate = true;
    return { y: CAV, zt: zMax * 0.9, zh: -zMin * 0.9, lw: xLarg };
  }
  /* Il centro della mano sinistra rispetto al gomito (per appoggiarla alle manopole della bici): la punta delle dita e' il vertice
     dell'avambraccio piu' lontano dal gomito, il palmo sta a tre quarti della strada. La destra e' lo specchio. */
  function mani(geo, ossa) {
    const P = geo.attributes.position, I = geo.attributes.skinIndex.array, W = geo.attributes.skinWeight.array, go = ossa[4].pos; let far = 0, p = [go[0] + 0.2, go[1] - 0.2, go[2]];
    for (let i = 0; i < P.count; i++) { let mio = false; for (let j = 0; j < 4; j++) if (I[i * 4 + j] === 4 && W[i * 4 + j] > 0) mio = true; if (!mio) continue; const d = Math.hypot(P.getX(i) - go[0], P.getY(i) - go[1], P.getZ(i) - go[2]); if (d > far) { far = d; p = [P.getX(i), P.getY(i), P.getZ(i)]; } }
    return [(p[0] - go[0]) * 0.76, (p[1] - go[1]) * 0.76, (p[2] - go[2]) * 0.76];
  }
  /* dalla scena letta dal GLTFLoader ai dati grezzi */
  function daScena(scena) {
    let sm = null; scena.traverse(o => { if (o.isSkinnedMesh && !sm) sm = o; });
    if (!sm) throw new Error('avatar chibi: nel file non c\'e\' la mesh con la pelle');
    scena.updateMatrixWorld(true);
    const bb = sm.skeleton.bones, v = new T.Vector3();
    const ossa = bb.map(b => ({ nome: b.name, genitore: bb.indexOf(b.parent), pos: v.setFromMatrixPosition(b.matrixWorld).toArray() }));
    // aspetto a scelta (B.ChibiLook): la maschera delle zone viaggia nel posto della texture "che brilla", i capelli originali sono una mesh a parte
    let cap = null; scena.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && o.name === 'capelli-ribelle') cap = o.geometry; });
    return { geometria: sm.geometry, ossa, map: sm.material && sm.material.map, masc: sm.material && sm.material.emissiveMap, capelli: cap };
  }
  function carica() {
    if (attesa) return attesa;
    if (nuovi()) { attesa = B.AvatarNuovo.carica().then(() => { inAttesa.splice(0).forEach(f => { try { f(); } catch (e) { console.warn(e); } }); }); attesa.catch(() => { }); return attesa; }
    if (!B.Modelli) return (attesa = Promise.reject(new Error('B.Modelli mancante')));
    attesa = B.Modelli.carica(FILE).then(scena => { prepara(daScena(scena)); inAttesa.splice(0).forEach(f => { try { f(); } catch (e) { console.warn(e); } }); return base; });
    attesa.catch(() => { });      // se il file non arriva resta l'avatar di sempre
    return attesa;
  }
  /* chiama f quando il modello e' pronto (subito se lo e' gia'); se l'interruttore e' spento non fa nulla */
  function quandoPronto(f) { if (!attivo()) return; if (pronto()) { f(); return; } inAttesa.push(f); carica(); }
  const pronto = () => nuovi() ? B.AvatarNuovo.pronto() : !!base;

  /* ---------- un avatar ---------- */
  function crea(look) {
    if (nuovi()) return B.AvatarNuovo.crea(look);
    if (!base) return null;
    const root = new T.Group(), corpo = new T.Group(), fig = new T.Group(); root.add(corpo); corpo.add(fig); fig.scale.setScalar(base.scala);
    const ossa = base.ossa.map(o => { const b = new T.Bone(); b.name = o.nome; return b; }), inv = [];
    base.ossa.forEach((o, i) => {
      const g = o.genitore, p = o.pos, pg = g >= 0 ? base.ossa[g].pos : [0, 0, 0];
      ossa[i].position.set(p[0] - pg[0], p[1] - pg[1], p[2] - pg[2]); (g >= 0 ? ossa[g] : fig).add(ossa[i]);
      inv.push(new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
    });
    const O = {}; ossa.forEach(b => { O[b.name] = b; });
    const pelle = new T.SkinnedMesh(base.geo, base.mat); pelle.name = 'avatar-chibi'; pelle.castShadow = true; pelle.receiveShadow = false; pelle.frustumCulled = false;
    fig.add(pelle); const schel = new T.Skeleton(ossa, inv); pelle.bind(schel, new T.Matrix4());
    O.gL.userData.gin = O.ginL; O.gR.userData.gin = O.ginR; O.bL.userData.go = O.goL; O.bR.userData.go = O.goR;

    /* area invisibile per toccare l'avatar (uguale a quella dell'avatar di codice) */
    const proxy = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 2.3, 8), new T.MeshBasicMaterial()); proxy.position.y = 1.15; proxy.visible = false; proxy.userData.avatar = true; root.add(proxy);

    const k = base.scala, ANCA = base.ossa[7].pos[1] * k;        // altezza dell'anca da terra
    const av = { chibi: true, corporatura: 0, parti: { busto: O.busto, bL: O.bL, bR: O.bR, gL: O.gL, gR: O.gR }, root, corpo, testa: O.testa, proxy, pelle, ossa: O,
      fase: 0, e: 0, sed: 0, sedT: 0, sdr: 0, sdrT: 0, emote: null, bic: 0, bicT: 0, fb: 0, tappeto: false, p: B.paletteDa ? B.paletteDa(look || {}) : null, look: Object.assign({}, look) };
    // posa "virtuale": gli stessi numeri dell'avatar di codice (braccio: z = quanto si apre dal fianco), tradotti sulle ossa alla fine.
    // Per le gambe qui c'e' solo la parte "a mano" (seduto, bici, balli): la camminata la mette passi() coi piedi fermi a terra.
    const q = { gL: { x: 0 }, gR: { x: 0 }, kL: { x: 0 }, kR: { x: 0 }, bL: { x: 0, z: 0 }, bR: { x: 0, z: 0 }, eL: { x: 0 }, eR: { x: 0 }, busto: { x: 0, y: 0, z: 0 }, testa: { x: 0, y: 0, z: 0 } };

    /* ---------- camminata e corsa coi piedi piantati ----------
       Il piede d'appoggio resta FERMO nel mondo (punto fissato quando tocca terra) mentre il corpo gli passa sopra: la gamba si
       calcola al contrario, dal piede all'anca (coscia + stinco, due ossa). Il passo dipende dalla strada fatta davvero
       (spostamento di root fra un fotogramma e l'altro), non dal tempo: niente piu' piedi che strisciano.
       - fino a ~1 unita'/s cammina (c'e' sempre un piede a terra); sopra ~1,7 corre (tempo di volo fra un appoggio e l'altro):
         con gambe cosi' corte a 4,6 unita'/s non si puo' camminare, si corre;
       - la scarpa rotola: appoggia il tallone, sta piatta, poi si stacca dalla punta (ruota attorno al tallone o alla punta);
       - bacino: scende quando i piedi sono lontani, sale a meta' appoggio (camminata) o in volo (corsa); non sale mai piu' di
         quanto la gamba d'appoggio arriva;
       - da fermo i piedi tornano sotto il corpo con piccoli passi (anche quando ci si gira sul posto). */
    const pd = base.piede, HX = base.ossa[7].pos[0] * k, HA = pd.y * k, ZT = pd.zt * k, ZH = pd.zh * k;
    const L1 = base.ossa[7].pos[1] - base.ossa[8].pos[1], L2 = base.ossa[8].pos[1] - pd.y, LT = L1 + L2, LW = LT * k;
    const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), ang = d => { d = (d + PI) % (2 * PI); if (d < 0) d += 2 * PI; return d - PI; };
    const piede = lato => ({ lato, pl: true, x: 0, z: 0, yaw: 0, sx: 0, sz: 0, syaw: 0, cx: 0, cz: 0, cyaw: 0, u: 0, u0: 0, um: 0, pf: 0, th: 0, h: 0.06, dur: 0.2, alz: 0, ax: 0, ay: 0, az: 0, dy: 0, d2: 0, hx: 0, hz: 0 });
    const FL = piede(1), FR = piede(-1), G = { anti: 0, imb: 0, rol: 0, lat: 0, s: 0.2, dphi: 0, ok: false, ux: 0, uz: 0, gx: 0, gz: 0, dx: 0, dz: 1, sp: 0, phi: 0, mov: false, posa: false, yOff: 0, wik: 1, acc: 0, spPrima: 0, beta: 0.62, run: 0, mv: 0 };
    av.passo = { L: FL, R: FR, G };                               // stato dei piedi (lo leggono le prove)
    const v1 = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), qI = new T.Quaternion(), AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1);
    const testaY = O.testa.position.y;
    /* misure per la bici (B.Bici.calcola): con queste la bici nasce della taglia giusta */
    const sp = base.ossa[3].pos, gom = base.ossa[4].pos, UB = new T.Vector3(gom[0] - sp[0], gom[1] - sp[1], gom[2] - sp[2]), LB1 = UB.length(), FB = new T.Vector3().fromArray(base.mano), LB2 = FB.length();
    UB.normalize(); FB.normalize();
    av.misure = { tipo: 'chibi', hx: HX, anca: ANCA, L1: L1 * k, L2: L2 * k, ha: HA, zb: 0.36 * ZT, zt: ZT, zh: ZH, lw: pd.lw * k, sa: 0.11, spX: sp[0] * k, spY: (sp[1] - base.ossa[7].pos[1]) * k, buY: (base.ossa[1].pos[1] - base.ossa[7].pos[1]) * k, br: (LB1 + LB2) * k, lean: 0.24, libero: true };
    const BL = { ax: 0, ay: 0, az: 0, dy: 0, th: 0, rz: 0 }, BR = { ax: 0, ay: 0, az: 0, dy: 0, th: 0, rz: 0 };   // caviglie in bici (mescolate con quelle del passo)
    const u2 = new T.Vector3(), f2 = new T.Vector3(), h2 = new T.Vector3(), qd = new T.Quaternion(), qe = new T.Quaternion();
    /* un braccio fino a un punto (spazio di root): spalla e gomito, due ossa. lato = 1 sinistra, -1 destra; w = quanto conta */
    function braccio(lato, oB, oG, tx, ty, tz, w) {
      v1.set(tx, ty, tz).sub(corpo.position).applyQuaternion(qa.copy(corpo.quaternion).conjugate()).multiplyScalar(1 / k).sub(O.bacino.position).applyQuaternion(qa.copy(O.bacino.quaternion).conjugate())
        .sub(O.busto.position).applyQuaternion(qa.copy(O.busto.quaternion).conjugate()).sub(oB.position);
      const d = Math.min((LB1 + LB2) * 0.998, Math.max(Math.abs(LB1 - LB2) + 0.02, v1.length())); v1.normalize();
      u2.set(UB.x * lato, UB.y, UB.z); f2.set(FB.x * lato, FB.y, FB.z); h2.crossVectors(u2, AZ).normalize();        // il gomito si piega portando la mano in avanti
      const fi0 = Math.acos(Math.max(-1, Math.min(1, u2.dot(f2)))), fi = Math.acos(Math.max(-1, Math.min(1, (d * d - LB1 * LB1 - LB2 * LB2) / (2 * LB1 * LB2))));
      qe.setFromAxisAngle(h2, fi - fi0); f2.applyQuaternion(qe).multiplyScalar(LB2).addScaledVector(u2, LB1).normalize();
      qd.setFromUnitVectors(f2, v1).premultiply(qb.setFromAxisAngle(v1, -lato * 0.5));                                 // gomiti un po' in fuori
      oB.quaternion.slerp(qd, w); oG.quaternion.slerp(qe, w);
    }

    const altroPl = f => mov_ || (f === FL ? FR : FL).pl; let mov_ = false;
    function aCasa(f, px, pz, cy, sy, yaw) { f.pl = true; f.x = f.cx = px + f.lato * HX * cy; f.z = f.cz = pz - f.lato * HX * sy; f.yaw = f.cyaw = yaw; f.u = f.um = f.u0 = 0; f.th = 0; f.alz = 0; }
    function stacca(f, u0, hx, hz) { f.pl = false; f.sx = f.x - hx; f.sz = f.z - hz; f.syaw = f.yaw; f.u0 = u0; f.u = f.um = 0; }   // sx, sz: da dove parte, rispetto a "casa" (sotto l'anca)
    /* piede in aria: da dove si e' staccato a dove atterrera', misurato rispetto al corpo che intanto avanza. Parte e arriva quasi fermo sul terreno */
    function inAria(f, hx, hz, yaw, avanti, m) {
      const u = f.u, u2 = u * u, u3 = u2 * u, E = 3 * u2 - 2 * u3, a = avanti * E + m * (2 * u3 - 3 * u2 + u);
      f.cx = hx + f.sx * (1 - E) + G.dx * a; f.cz = hz + f.sz * (1 - E) + G.dz * a; f.cyaw = f.syaw + ang(yaw - f.syaw) * E;
    }

    /* aggiorna i piedi; lascia in f.ax/ay/az la caviglia (nello spazio di root) e in G i numeri del passo */
    function passi(dt, vel, resp) {
      const rp = root.position, yaw = root.rotation.y, cy = Math.cos(yaw), sy = Math.sin(yaw), sc = root.scale.x || 1;
      let ddx = rp.x - G.ux, ddz = rp.z - G.uz; G.ux = rp.x; G.uz = rp.z;
      const attivo = G.wik >= 0.5;                                // seduto, sdraiato, in bici: i piedi li porta la posa
      if (!G.ok || !attivo || ddx * ddx + ddz * ddz > (0.7 + vel * dt * 3) * (0.7 + vel * dt * 3)) {   // primo giro, o un salto (cambio stanza): piedi sotto il corpo
        G.ok = true; ddx = ddz = 0; aCasa(FL, rp.x + G.gx, rp.z + G.gz, cy, sy, yaw); aCasa(FR, rp.x + G.gx, rp.z + G.gz, cy, sy, yaw); G.posa = false; G.mov = false;
      }
      if (av.tappeto && vel > 0.05) { const d = vel * dt; G.gx += sy * d; G.gz += cy * d; ddx += sy * d; ddz += cy * d; }   // prove e anteprime: il terreno scorre sotto
      const px = rp.x + G.gx, pz = rp.z + G.gz, dist = Math.hypot(ddx, ddz), mov = attivo && vel > 0.05;
      if (dist > 1e-5) { G.dx = ddx / dist; G.dz = ddz / dist; }
      if (dt > 0) { G.sp += ((attivo ? dist / dt : 0) - G.sp) * Math.min(1, dt * 12); G.acc += ((G.sp - G.spPrima) / dt - G.acc) * Math.min(1, dt * 6); G.spPrima = G.sp; }
      const sp = G.sp / sc, run = sm((sp - 1.0) / 0.7); G.mv += (sm(sp / 0.6) - G.mv) * Math.min(1, dt * 9); const mv = G.mv;   // mv: quanto "sta camminando" (entra ed esce morbido)
      /* misure del passo alla velocita' di adesso: s = strada per passo, Tst = strada fatta con un piede a terra, beta = parte del ciclo a terra */
      const sW = 0.20 + 0.14 * Math.min(sp, 1.3), tV = 0.06 + 0.10 * (1 - Math.exp(-Math.max(0, sp - 1.7) / 2.2));
      const TR = Math.min(0.52, 0.46 + 0.02 * Math.max(0, sp - 1.7)), sR = TR + Math.max(sp, 1.7) * tV;
      const s = (sW + (sR - sW) * run) * sc, Tst = (1.24 * sW + (TR - 1.24 * sW) * run) * sc, beta = Tst / (2 * s);
      const avanti = (0.5 - 0.25 * run) * Tst * mv, frena = -Math.min((1 - beta) * 2 * s, 0.7 * sc) * mv, largo = HX * (1 - 0.22 * run) * sc;
      const thHs = (0.30 - 0.20 * run) * mv, thTo = (0.42 + 0.20 * run) * mv, calcio = (0.06 + 0.26 * run) * mv, alza = (0.03 + 0.015 * mv + 0.03 * run) * sc;
      G.beta = beta; G.run = run; G.s = s;
      if (mov) {
        if (!G.mov) {                                             // si parte: stacca per primo il piede rimasto indietro (o quello gia' in aria)
          const pL = (FL.cx - px) * G.dx + (FL.cz - pz) * G.dz, pR = (FR.cx - px) * G.dx + (FR.cz - pz) * G.dz;
          const f = !FL.pl ? FL : !FR.pl ? FR : pL <= pR ? FL : FR;
          let fl = f.pl ? beta : beta + f.u * (1 - beta); if (!f.pl) { f.u0 = 0; f.um = f.u; }
          G.phi = f === FL ? fl : fl - 0.5; G.phi -= Math.floor(G.phi);
          FL.pf = G.phi; FR.pf = (G.phi + 0.5) % 1;
        }
        G.dphi = dist / (2 * s); G.phi += G.dphi; G.phi -= Math.floor(G.phi);
      } else if (G.mov) G.posa = true;                            // ci si ferma: i piedi tornano sotto il corpo
      G.mov = mov; mov_ = mov;
      /* bacino: quanto scende e dondola (poi, piu' sotto: fin dove puo' stare senza tirare via da terra il piede d'appoggio) */
      G.anti = beta / 2 - 0.285;                                  // quando la coscia sinistra e' piu' avanti (un po' prima che il piede tocchi; in corsa molto prima)
      const f4 = 4 * PI * G.phi, Aw = 0.012, Ar = 0.012 + 0.6 * tV * tV;
      let y = -(0.012 * (1 - run) + 0.015 * run) * mv + (-Aw * Math.cos(f4 - 2 * PI * (beta - 0.5)) * (1 - run) - Ar * Math.cos(f4 - 2 * PI * beta) * run) * mv;
      G.imb = -(0.11 + 0.05 * run) * mv * Math.cos(2 * PI * (G.phi - G.anti));                            // il bacino gira: avanti l'anca della gamba che va avanti
      G.rol = 0.045 * (1 - 0.5 * run) * mv * Math.cos(2 * PI * (G.phi - beta / 2));           // e si abbassa dal lato della gamba in aria
      G.lat = (0.028 - 0.018 * run) * mv * Math.cos(2 * PI * (G.phi - beta / 2));             // e si sposta sopra il piede d'appoggio
      const Lm = LW * (1 - 0.03 * mv), ci = Math.cos(G.imb), si = Math.sin(G.imb), yAnca = ANCA + y;
      for (let i = 0; i < 2; i++) {
        const f = i ? FR : FL, altro = i ? FL : FR, hx = px + f.lato * largo * cy, hz = pz - f.lato * largo * sy;   // "casa" del piede: sotto l'anca
        let thD = 0;
        if (mov) {
          const fl = (G.phi + (i ? 0.5 : 0)) % 1;
          if (f.pl) { if (fl + 0.5 * G.dphi >= beta ) stacca(f, Math.max(0, Math.min(0.8, (fl - beta) / (1 - beta))), hx, hz); }
          else if (fl < f.pf - 0.25) {                            // tocca terra: da qui il piede non si muove piu'
            const d = avanti - fl * 2 * s; f.pl = true; f.x = hx + G.dx * d; f.z = hz + G.dz * d; f.yaw = yaw; f.alz = 0;
          }
          f.pf = fl;
          if (f.pl) { const w = Math.min(1, fl / beta), z = sm((w - 0.45) / 0.55); thD = -thHs * (1 - sm(w / 0.25)) + thTo * z * z; }
          else {
            const ur = (fl - beta) / (1 - beta), u = ur <= f.u0 ? 0 : (ur - f.u0) / (1 - f.u0); if (u > f.um) f.um = u; f.u = f.um; f.h = alza;
            inAria(f, hx, hz, yaw, avanti, frena);
            thD = thTo * (1 - sm(f.u / 0.4)) - thHs * sm((f.u - 0.6) / 0.4) + calcio * Math.sin(PI * Math.min(1, f.u / 0.5));
          }
        } else if (!f.pl) {                                       // da fermo: finisce il passo che stava facendo, verso casa
          f.u += dt / f.dur; f.um = f.u;
          if (f.u >= 1) { f.u = 1; inAria(f, hx, hz, yaw, avanti, frena); f.pl = true; f.x = f.cx; f.z = f.cz; f.yaw = yaw; f.alz = 0; }
          else inAria(f, hx, hz, yaw, avanti, frena);
        } else if (altro.pl) {                                    // da fermo: se il piede e' rimasto lontano o storto (ci si e' girati) fa un passetto
          const er = Math.hypot(f.x - hx, f.z - hz), ey = Math.abs(ang(yaw - f.yaw)), ea = Math.hypot(altro.x - (px + altro.lato * largo * cy), altro.z - (pz - altro.lato * largo * sy)) + Math.abs(ang(yaw - altro.yaw)) * 0.3;
          if ((er > (G.posa ? 0.012 : 0.06) * sc || ey > (G.posa ? 0.05 : 0.3)) && er + ey * 0.3 >= ea - 1e-9) { stacca(f, 0, hx, hz); f.dur = 0.15 + 0.22 * Math.min(1, er / (0.4 * sc)) + 0.1 * Math.min(1, ey); f.h = (0.025 + 0.16 * Math.min(0.5, er / sc) + 0.03 * Math.min(1, ey)) * sc; G.posa = true; }
        }
        if (f.pl) { f.cx = f.x; f.cz = f.z; f.cyaw = f.yaw; f.alz = 0; } else f.alz = f.h * Math.pow(Math.sin(PI * Math.pow(f.u, 0.85)), 0.7);   // sale e scende ripido: tocca terra dall'alto, senza sfiorarla
        const lx = ((f.cx - px) * cy - (f.cz - pz) * sy) / sc, lz = ((f.cx - px) * sy + (f.cz - pz) * cy) / sc, dy = ang(f.cyaw - yaw), sdy = Math.sin(dy), cdy = Math.cos(dy);
        if (f.pl) {                                               // il tallone si alza quanto basta perche' la gamba arrivi (il corpo e' andato avanti)
          const ox = lx - (G.lat + f.lato * HX * ci), oz0 = lz + f.lato * HX * si, fuori = t => { const c = Math.cos(t), sn = Math.sin(t), o = ZT * (1 - c) + HA * sn, yy = yAnca - ZT * sn - HA * c, xx = ox + sdy * o, zz = oz0 + cdy * o; return xx * xx + zz * zz + yy * yy - Lm * Lm; };
          if (oz0 * cdy + ox * sdy < 0 && fuori(Math.max(0, thD)) > 0) { let a = Math.max(0, thD), b = 0.85; if (fuori(b) < 0) { for (let n = 0; n < 6; n++) { const m = (a + b) / 2; if (fuori(m) > 0) a = m; else b = m; } } thD = b; if (f.th < thD) f.th += (thD - f.th) * 0.7; }
        }
        f.th += (thD - f.th) * Math.min(1, dt * (45 + 30 * sp)); f.hx = hx; f.hz = hz;
        /* dal punto a terra alla caviglia: la scarpa ruota attorno alla punta (tallone su) o al tallone (punta su) */
        const th = f.th, c = Math.cos(th), sn = Math.sin(th), oz = th > 0 ? ZT * (1 - c) + HA * sn : -ZH * (1 - c) + HA * sn, oy = (th > 0 ? ZT * sn : -ZH * sn) + HA * c;
        f.dy = dy; f.ax = lx + sdy * oz; f.az = lz + cdy * oz; f.ay = f.alz / sc + oy;
      }
      if (G.posa && FL.pl && FR.pl && !mov) { const eL = Math.hypot(FL.x - (px + largo * cy), FL.z - (pz - largo * sy)), eR = Math.hypot(FR.x - (px - largo * cy), FR.z - (pz + largo * sy)); if (eL < 0.012 * sc && eR < 0.012 * sc && Math.abs(ang(yaw - FL.yaw)) < 0.05 && Math.abs(ang(yaw - FR.yaw)) < 0.05) G.posa = false; }
      for (let i = 0; i < 2; i++) {
        const f = i ? FR : FL, ax = G.lat + f.lato * HX * ci, az = -f.lato * HX * si, d2 = (f.ax - ax) * (f.ax - ax) + (f.az - az) * (f.az - az);
        const peso = f.pl ? 1 : sm((f.u - 0.6) / 0.4);            // il piede che sta per atterrare conta gia' un po'
        const lim = f.ay + Math.sqrt(Math.max(Lm * Lm - d2, 0.3 * Lm * Lm)) - ANCA + (1 - peso) * 0.25;
        f.d2 = d2; if (f.pl && Lm * Lm - d2 < 0.3 * Lm * Lm && altroPl(f)) { stacca(f, 0, f.hx, f.hz); f.pf = 0.99; continue; }   // la gamba non ci arriva piu': il piede si stacca subito
        if (lim < y) y = lim;
      }
      if (y < G.yOff) G.yOff = y; else G.yOff += Math.min((y - G.yOff) * Math.min(1, dt * 30), 0.9 * dt);   // giu' subito (la gamba non si allunga), su con calma
      for (let i = 0; i < 2; i++) {                               // gambe corte: in aria la caviglia non puo' arrivare fin sotto l'anca
        const f = i ? FR : FL; if (f.pl) continue;
        const r2 = 0.68 * 0.68 * LW * LW - f.d2; if (r2 > 0) { const tetto = ANCA + G.yOff - Math.sqrt(r2); if (f.ay > tetto) { f.ay = Math.max(tetto, HA); const tm = Math.asin(Math.min(1, (f.ay - HA) / ZT)); if (f.th > tm) f.th = tm; } }
      }
    }

    /* una gamba: dall'anca alla caviglia fissata (coscia e stinco), poi il piede piatto nel mondo. X, K = posa a mano (seduto, bici), w = quanto conta il passo */
    function gamba(f, oG, oK, oP, X, K, w, su, corta) {
      if (w < 0.002) { oG.rotation.set(X, 0, 0); oK.rotation.set(K, 0, 0); oP.quaternion.identity(); return; }
      v1.set(f.ax, f.ay + su, f.az).sub(corpo.position).applyQuaternion(qa.copy(corpo.quaternion).conjugate()).multiplyScalar(1 / k).sub(O.bacino.position).applyQuaternion(qa.copy(O.bacino.quaternion).conjugate()).sub(oG.position);
      const d = v1.length() || 1e-6, dc = Math.min(LT * 0.9999, Math.max(LT * (corta || 0.64), d)); v1.multiplyScalar(1 / d);
      const piega = PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - dc * dc) / (2 * L1 * L2)))), a1 = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc))));
      const gam = Math.asin(Math.max(-1, Math.min(1, v1.x))), alf = Math.atan2(-v1.z, -v1.y), giro = Math.max(-0.6, Math.min(0.6, f.dy * 0.5));
      oG.quaternion.setFromAxisAngle(v1, giro * w).multiply(qa.setFromAxisAngle(AX, X + alf * w)).multiply(qa.setFromAxisAngle(AZ, gam * w)).multiply(qa.setFromAxisAngle(AX, -a1 * w));
      oK.rotation.set(K + piega * w, 0, 0);
      qa.copy(corpo.quaternion).multiply(O.bacino.quaternion).multiply(oG.quaternion).multiply(oK.quaternion).conjugate();
      qb.setFromAxisAngle(AY, f.dy).multiply(qc.setFromAxisAngle(AX, f.th)); if (f.rz) qb.premultiply(qc.setFromAxisAngle(AZ, f.rz)); qa.multiply(qb);
      if (w >= 0.998) oP.quaternion.copy(qa); else oP.quaternion.slerpQuaternions(qI, qa, w);
    }

    av.aggiorna = function (dt, vel, tempo) {
      const v = Math.min(1, vel / B.CFG.velocita);
      av.e += (v - av.e) * Math.min(1, dt * 10);
      const S = Math.sin, C = Math.cos, A = Math.abs, resp = S(tempo * 2.1);
      passi(dt, vel, resp);
      const mv = G.mv, run = G.run, fi = 2 * PI * G.phi, fermo = 1 - mv, sp = G.sp; av.fase = fi;
      // le gambe partono da zero: qui sotto si aggiunge solo la posa a mano (balli, seduto, bici), il passo lo mette gamba()
      q.gL.x = q.gR.x = q.kL.x = q.kR.x = 0; let wik = 1;
      // braccia: opposte alle gambe (sinistra indietro quando la gamba sinistra e' avanti), gomiti piu' piegati in corsa
      const osc = C(fi - 2 * PI * G.anti - 0.2), amp = (0.22 + 0.3 * Math.min(1, sp / 1.3)) * (1 - run) + (0.62 + 0.035 * Math.min(8, sp)) * run;
      q.bL.x = (osc * amp + 0.12 * run) * mv; q.bR.x = (-osc * amp + 0.12 * run) * mv;
      q.bL.z = 0.24 + resp * 0.012 * fermo + 0.05 * run * mv; q.bR.z = -0.24 - resp * 0.012 * fermo - 0.05 * run * mv;
      q.eL.x = -0.12 - (0.18 + 1.05 * run + (0.22 - 0.1 * run) * Math.max(0, -osc)) * mv; q.eR.x = -0.12 - (0.18 + 1.05 * run + (0.22 - 0.1 * run) * Math.max(0, osc)) * mv;
      // corpo: il bacino sale e scende (lo decide passi()), si piega in avanti con la velocita' e un po' di piu' quando accelera
      const pend = (0.035 * mv + 0.03 * Math.min(8, sp) + Math.max(-0.1, Math.min(0.12, G.acc * 0.006))) * mv;
      corpo.position.y = G.yOff + resp * 0.008 * fermo;
      corpo.rotation.x = 0; corpo.rotation.z = 0;
      const petto = -0.75 * G.imb;                                // le spalle girano al contrario del bacino
      q.busto.x = resp * 0.012 * fermo + pend * 0.72 + 0.018 * run * mv * C(2 * fi - 4 * PI * G.beta); q.busto.y = petto - G.imb; q.busto.z = S(tempo * 0.9) * 0.012 * fermo - G.rol * 1.3;
      q.testa.x = -0.55 * pend + resp * 0.014; q.testa.y = -0.85 * petto; q.testa.z = S(tempo * 0.9 + 1) * 0.015 * fermo + G.rol * 0.3;
      let bx = pend * 0.28, by = G.imb, bz = G.rol, blat = G.lat;
      /* emote (saluta, balla, ridi, applaudi, evviva) */
      const em = av.emote;
      if (em) {
        if (vel > 0.3 || av.sed > 0.3 || av.sdr > 0.3) av.emote = null;
        else {
          em.t += dt; const te = em.t;
          if (te >= em.dur) av.emote = null;
          else {
            const w = Math.min(1, te / 0.2, (em.dur - te) / 0.25), to = (o, c, val) => { o[c] += (val - o[c]) * w; };
            if (em.tipo === 'saluta') { to(q.bR, 'z', -2.55 + S(te * 10) * 0.28); to(q.bR, 'x', 0); to(q.eR, 'x', -0.25); to(q.testa, 'z', 0.12); }
            else if (em.tipo === 'balla') {
              wik *= 1 - w; corpo.position.y += A(S(te * 8)) * 0.11 * w; to(q.busto, 'y', S(te * 4) * 0.4);
              to(q.bL, 'z', 1.5 + S(te * 8) * 0.6); to(q.bR, 'z', -1.5 + S(te * 8 + 1.6) * 0.6); to(q.bL, 'x', 0); to(q.bR, 'x', 0);
              to(q.gL, 'x', S(te * 8) * 0.5); to(q.gR, 'x', -S(te * 8) * 0.5); to(q.kL, 'x', Math.max(0, -S(te * 8)) * 0.7); to(q.kR, 'x', Math.max(0, S(te * 8)) * 0.7);
              to(q.testa, 'z', S(te * 4) * 0.18);
            } else if (em.tipo === 'ridi') {
              corpo.position.y += A(S(te * 15)) * 0.05 * w; to(q.testa, 'x', -0.3); to(q.bL, 'x', -0.9); to(q.bR, 'x', -0.9); to(q.bL, 'z', 0.15); to(q.bR, 'z', -0.15); to(q.eL, 'x', -1.1); to(q.eR, 'x', -1.1);
              corpo.rotation.x += (-0.1 - corpo.rotation.x) * w; to(q.busto, 'z', S(te * 15) * 0.05);
            } else if (em.tipo === 'applaudi') {
              const c = 0.5 + 0.5 * S(te * 13); to(q.bL, 'x', -1.2); to(q.bR, 'x', -1.2); to(q.bL, 'z', 0.5 - c * 0.45); to(q.bR, 'z', -0.5 + c * 0.45); to(q.eL, 'x', -0.6); to(q.eR, 'x', -0.6);
              corpo.position.y += A(S(te * 6.5)) * 0.03 * w;
            } else if (em.tipo === 'evviva') {
              wik *= 1 - w; const u = (te % 0.8) / 0.8; corpo.position.y += 4 * 0.4 * u * (1 - u) * w; to(q.bL, 'z', 2.6); to(q.bR, 'z', -2.6); to(q.bL, 'x', 0); to(q.bR, 'x', 0);
              to(q.gL, 'x', 0.3 * (1 - 2 * u)); to(q.gR, 'x', 0.3 * (1 - 2 * u)); to(q.kL, 'x', 0.6 * u); to(q.kR, 'x', 0.6 * u);
            }
          }
        }
      }
      /* seduto e sdraiato (sfumano dentro e fuori) */
      av.sed += (av.sedT - av.sed) * Math.min(1, dt * 8);
      av.sdr += (av.sdrT - av.sdr) * Math.min(1, dt * 5);
      if (av.sdr > 0.002) {
        const d = 1 - av.sdr; wik *= d; q.gL.x *= d; q.gR.x *= d; q.kL.x *= d; q.kR.x *= d; q.bL.x *= d; q.bR.x *= d; corpo.position.y *= d; corpo.rotation.x *= d;
      }
      const sd = av.sed;
      if (sd > 0.002) {
        wik *= 1 - sd; q.gL.x += (-1.45 - q.gL.x) * sd; q.gR.x += (-1.45 - q.gR.x) * sd; q.kL.x += (1.35 - q.kL.x) * sd; q.kR.x += (1.35 - q.kR.x) * sd;
        q.bL.x += (-0.45 - q.bL.x) * sd; q.bR.x += (-0.45 - q.bR.x) * sd;
        corpo.position.y -= (ANCA - 0.25) * sd; corpo.rotation.x *= (1 - sd);     // il sedere arriva dove arriva quello dell'avatar di codice
      }
      /* in bicicletta (B.Bici, bici.js): bacino sulla sella, piedi sui pedali e mani alle manopole con la cinematica inversa,
         busto in avanti con la velocita', tutto piegato in curva insieme alla bici; da fermo un piede a terra */
      av.bic += (av.bicT - av.bic) * Math.min(1, dt * 5);
      const bs = B.Bici ? B.Bici.aggiorna(av, dt, vel) : null, bc = bs ? sm(av.bic) : 0; let wG = wik;
      corpo.position.x = 0; corpo.position.z = 0;
      if (bc > 0.002) {
        const m = (o, c, val) => { o[c] += (val - o[c]) * bc; };
        wG += (1 - wG) * bc; wik *= 1 - bc;
        corpo.position.x = bs.cx * bc; corpo.position.y += (bs.cy - corpo.position.y) * bc; corpo.position.z = bs.cz * bc; corpo.rotation.x *= (1 - bc); corpo.rotation.z = bs.rz * bc;
        q.gL.x *= 1 - bc; q.gR.x *= 1 - bc; q.kL.x *= 1 - bc; q.kR.x *= 1 - bc;
        m(q.busto, 'x', bs.piega); m(q.busto, 'y', bs.by); m(q.busto, 'z', bs.bz); m(q.testa, 'x', -0.8 * bs.piega); m(q.testa, 'y', bs.ty); m(q.testa, 'z', bs.tz);
        m(q.bL, 'x', -0.9); m(q.bR, 'x', -0.9); m(q.bL, 'z', 0.2); m(q.bR, 'z', -0.2); m(q.eL, 'x', -0.3); m(q.eR, 'x', -0.3);
      }
      /* dalla posa virtuale alle ossa */
      G.wik = bc > 0.002 ? (bc > 0.85 ? 0 : wG) : wik;             // salendo in bici i passi continuano finche' contano ancora qualcosa (niente scatto a meta')
      O.bacino.rotation.set(bx * wik, by * wik, bz * wik); O.bacino.position.x = blat * wik / k;
      O.testa.position.y = testaY - 0.4 * G.yOff * wik / k;       // la testa balla meno del corpo
      const su = resp * 0.008 * fermo;                            // il respiro alza tutto insieme, piedi compresi (come prima)
      O.busto.rotation.set(q.busto.x, q.busto.y, q.busto.z); O.testa.rotation.set(q.testa.x, q.testa.y, q.testa.z);
      O.bL.rotation.set(q.bL.x, 0, q.bL.z - A0); O.bR.rotation.set(q.bR.x, 0, q.bR.z + A0);
      O.goL.rotation.set(q.eL.x, 0, 0); O.goR.rotation.set(q.eR.x, 0, 0);
      if (bc > 0.002) {                                           // in bici: caviglie verso i pedali (o a terra), mani alle manopole
        for (let i = 0; i < 2; i++) {
          const f = i ? FR : FL, t = i ? bs.R : bs.L, o = i ? BR : BL;
          o.ax = f.ax + (t.x - f.ax) * bc; o.ay = f.ay + (t.y - f.ay) * bc; o.az = f.az + (t.z - f.az) * bc; o.dy = f.dy + (t.dy - f.dy) * bc; o.th = f.th + (t.th - f.th) * bc; o.rz = t.rz * bc;
        }
        gamba(BL, O.gL, O.ginL, O.pieL, q.gL.x, q.kL.x, wG, su * (1 - bc), 0.64 - 0.24 * bc); gamba(BR, O.gR, O.ginR, O.pieR, q.gR.x, q.kR.x, wG, su * (1 - bc), 0.64 - 0.24 * bc);
        braccio(1, O.bL, O.goL, bs.mL.x, bs.mL.y, bs.mL.z, bc); braccio(-1, O.bR, O.goR, bs.mR.x, bs.mR.y, bs.mR.z, bc);
      } else { gamba(FL, O.gL, O.ginL, O.pieL, q.gL.x, q.kL.x, wik, su); gamba(FR, O.gR, O.ginR, O.pieR, q.gR.x, q.kR.x, wik, su); }
    };
    av.faiEmote = function (tipo, dur) { av.emote = { tipo, t: 0, dur: dur || 3 }; };
    if (B.ChibiLook && B.ChibiLook.vesti && base.masc) B.ChibiLook.vesti(av, base);      // capelli, colori, vestiti e accessori del look
    av.libera = function () { if (av.bk && B.Bici) B.Bici.smonta(av, true); schel.dispose(); proxy.geometry.dispose(); proxy.material.dispose(); if (av.spoglia) av.spoglia(); };   // mesh, materiale e texture sono in comune: restano
    av.aggiorna(0, 0, 0);
    return av;
  }

  /* l'avatar chibi per "io" o per un abitante, oppure null (interruttore spento, non e' fra i prescelti, file non ancora arrivato) */
  function per(id, look) { if (!perChi(id)) return null; if (!pronto()) { carica(); return null; } return crea(look); }

  /* un avatar per chiunque (amici, Ada e Teo, clienti, foto): il chibi se il modello c'e', altrimenti quello di codice (unito se unisci) */
  function qualsiasi(look, unisci) { if (attivo() && pronto()) return crea(look); const g = B.creaAvatar(look); return unisci && B.unisciAvatar ? B.unisciAvatar(g) : g; }

  B.AvatarChibi = { qualsiasi, FILE, ALTEZZA, ORDINE, attivo, perChi, prepara, daScena, carica, quandoPronto, crea, per, get pronto() { return pronto(); }, get base() { return base; } };
})();
