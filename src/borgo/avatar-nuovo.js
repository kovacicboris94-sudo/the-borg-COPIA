/* =====================================================================
   THE BORG - GLI AVATAR NUOVI NEL GIOCO (B.AvatarNuovo, dicembre 2026)
   Boris: "Mettili proprio nel gioco". I due corpi ufficiali del kit (avatar-kit.js: F femminile, M maschile, ognuno col SUO
   scheletro originale di Meshy) prendono il posto del pupazzetto chibi per tutti: giocatore, abitanti, Ada e Teo, clienti,
   amici online, foto del profilo. Per ora senza vestiti (i capi arrivano col sistema di personalizzazione).
   Si accende con B.CFG.avatarModello = 'kit' (base.js); B.AvatarChibi (avatar-chibi.js) gira le chiamate qui.

   Stessa forma dell'avatar chibi, cosi' il resto del gioco non cambia: root, corpo, proxy, aggiorna(dt, vel, tempo),
   sedT/sdrT/bicT, faiEmote, misure (per la bici), libera.
   - Maschio/Femmina dal look (look.corpo: 0 = Maschio, 1 = Femmina, come CONFIG.avatar.corpi), pelle da look.pelle.
   - Altezza: stessa scala per tutti e due (lui 2,1 come gli altri avatar del gioco, lei un po' piu' bassa).
   - Camminata e corsa: le clip della libreria, ma il tempo della clip lo decide la strada fatta DAVVERO (fase += strada /
     passo): il piede d'appoggio resta fermo per terra, niente piedi che strisciano. Fra camminata e corsa si sfuma con la
     stessa fase. Il corpo si alza o si abbassa perche' i piedi tocchino il pavimento (appoggio del kit).
   - Le ossa le muove questo file (niente AnimationMixer): ogni fotogramma riposo -> clip pesate -> pose a mano.
   - Seduto: clip da seduti col bacino dove lo mettono gli altri avatar (0,25 sopra root). Sdraiato: posa di riposo
     (root lo gira il gioco). Bici: bacino sulla sella, piedi ai pedali e mani alle manopole con la cinematica inversa
     (due ossa per gamba e per braccio). Gesti: saluta, applaudi, ridi, evviva con le braccia guidate; balla con la clip.
   Prova: test/avatar-nuovo.test.mjs
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3, PI = Math.PI;
  const ALTEZZA = 2.1, K = ALTEZZA / 1.70;            // lui (1,70 m) alto come gli altri avatar; lei (1,65 m) resta piu' bassa
  const CLIP = { F: { cammina: 'Walking@F', corre: 'Running@F', seduto: 'seduta_su_sedia@F', balla: 'Bubble_Dance@F' },
    M: { cammina: 'Walking@M', corre: 'Running@M', seduto: 'seduto@M', balla: 'Boom_Dance@M' } };
  const ANCA_SEDUTO = 0.28;                           // bacino sopra root da seduti (0,25 per gli altri avatar; questi hanno le gambe piu' lunghe: 3 cm in piu' e i piedi poggiano)
  const dati = {}, studi = {}; let attesa = null;
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const attivo = () => !!(B.CFG && B.CFG.avatarModello === 'kit' && B.AvatarKit);
  const pronto = () => !!(dati.F && dati.M);
  const sistemaDi = look => (look && +look.corpo === 1) ? 'F' : 'M';

  function carica() {
    if (attesa) return attesa;
    if (!B.AvatarKit) return (attesa = Promise.reject(new Error('B.AvatarKit mancante')));
    attesa = Promise.all(B.AvatarKit.SISTEMI.map(s => B.AvatarKit.carica(s).then(d => {
      // come il resto del gioco (e il chibi): luce "a scalini" (MeshToonMaterial) e niente conversione sRGB delle texture.
      // Il materiale PBR di Meshy, senza la mappa d'ambiente, nel borgo veniva scuro e marrone.
      d.g.scene.traverse(o => {
        if (!o.isMesh || !o.material || o.material.isMeshToonMaterial) return;
        const m = o.material, map = m.map; if (map) { map.encoding = T.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
        const tm = new T.MeshToonMaterial({ color: 0xdedede, map: map || null, normalMap: m.normalMap || null, gradientMap: B.M ? B.M('#fff').gradientMap : null });
        tm.name = m.name; o.material = tm;
      });
      dati[s] = d;
    })));
    attesa.catch(e => console.warn('avatar nuovi non caricati', e));
    return attesa;
  }

  /* tracce di una clip, una volta sola: ogni traccia legge il valore all'istante t (rotazioni + posizione del bacino) */
  function campioni(c) {
    if (c.userData.campioni) return c.userData.campioni;
    return (c.userData.campioni = c.tracks.map(t => { const p = T.PropertyBinding.parseTrackName(t.name); return { nome: p.nodeName.replace('mixamorig', ''), prop: p.propertyName, f: t.createInterpolant() }; })
      .filter(x => x.prop === 'quaternion' || (x.prop === 'position' && x.nome === 'Hips')));
  }

  /* Misure di un sistema, una volta sola (con il primo avatar, a scala 1, prima che si muova): passo di camminata e corsa,
     appoggio delle clip, bacino delle clip da seduti, misure per la bici. */
  function studia(S, kit) {
    if (studi[S]) return studi[S];
    const O = kit.ossa, cl = CLIP[S], st = { clip: {} }, v = new T.Vector3();
    kit.root.updateMatrixWorld(true);
    const P = n => O[n].getWorldPosition(new T.Vector3());
    const tutte = Object.values(O), qs = tutte.map(o => o.quaternion.clone()), hp = O.Hips.position.clone();
    const posa = (c, t) => { campioni(c).forEach(x => { const o = O[x.nome]; if (!o) return; const val = x.f.evaluate(t); if (x.prop === 'quaternion') o.quaternion.fromArray(val); else o.position.fromArray(val); }); kit.root.updateMatrixWorld(true); };
    for (const k of Object.keys(cl)) {
      const c = kit.clip(cl[k]); if (!c) continue;
      const s = { c, dur: c.duration, appoggio: kit.appoggio(c), passo: 0, bacino: 0 };
      if (k === 'cammina' || k === 'corre') { // velocita' del piede d'appoggio (quello piu' basso) rispetto al corpo
        const N = 48, vz = []; let prima = null;
        for (let i = 0; i <= N; i++) {
          posa(c, c.duration * i / N); const L = P('LeftToeBase'), R = P('RightToeBase'), basso = L.y < R.y ? 'L' : 'R', z = basso === 'L' ? L.z : R.z;
          if (prima && prima.basso === basso) vz.push((z - prima.z) / (c.duration / N)); prima = { basso, z };
        }
        vz.sort((a, b) => a - b); const vel = -vz[Math.floor(vz.length * 0.3)];   // all'indietro, la parte ferma a terra
        s.vel = vel; s.passo = vel * c.duration;                                // strada (m) per un giro di clip
      }
      if (k === 'seduto') { let y = 0; for (let i = 0; i < 8; i++) { posa(c, c.duration * i / 8); y += O.Hips.position.y / 8; } s.bacino = y; }
      st.clip[k] = s;
    }
    tutte.forEach((o, i) => o.quaternion.copy(qs[i])); O.Hips.position.copy(hp); kit.root.updateMatrixWorld(true);
    // misure per la bici (B.Bici.calcola), in unita' del gioco
    const uL = P('LeftUpLeg'), kn = P('LeftLeg'), an = P('LeftFoot'), tb = P('LeftToeBase'), sh = P('LeftArm'), el = P('LeftForeArm'), wr = P('LeftHand'), sp = P('Spine');
    const piede = (() => { const g = kit.pelle.geometry, Pp = g.attributes.position, Z = g.attributes._zona, zp = B.AvatarKit.ZONE.indexOf('piede'); let zmin = 1e9, zmax = -1e9, xl = 0;
      for (let i = 0; i < Pp.count; i++) { if (Math.round(Z.getX(i)) !== zp || Pp.getX(i) <= 0) continue; v.fromBufferAttribute(Pp, i); if (v.y > 0.03) continue; zmin = Math.min(zmin, v.z); zmax = Math.max(zmax, v.z); xl = Math.max(xl, Math.abs(v.x - an.x)); }
      return { zmin, zmax, xl }; })();
    st.misure = { tipo: 'kit-' + S, hx: uL.x * K, anca: uL.y * K, L1: uL.distanceTo(kn) * K, L2: kn.distanceTo(an) * K, ha: an.y * K, zb: (tb.z - an.z) * K,
      zt: (piede.zmax - an.z) * 0.9 * K, zh: (an.z - piede.zmin) * 0.9 * K, lw: piede.xl * K, sa: 0.11, spX: sh.x * K, spY: (sh.y - uL.y) * K, buY: (sp.y - uL.y) * K,
      br: (sh.distanceTo(el) + el.distanceTo(wr) + 0.07) * K, lean: 0.24, libero: true };
    // orientamento a riposo del piede rispetto al corpo (per posarlo piatto sul pedale)
    st.piedeRiposo = { Left: O.LeftFoot.getWorldQuaternion(new T.Quaternion()), Right: O.RightFoot.getWorldQuaternion(new T.Quaternion()) };
    st.palmo = wr.distanceTo(el) * 0.0 + 0.07;      // dal polso al centro del palmo (m)
    return (studi[S] = st);
  }

  /* ---------- cinematica inversa a due ossa (nel mondo) ---------- */
  const qI = new T.Quaternion(), qd = new T.Quaternion(), qp = new T.Quaternion(), qx = new T.Quaternion();
  const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vd = new T.Vector3(), ve = new T.Vector3(), vf = new T.Vector3(), vg = new T.Vector3();
  /* gira l'osso (nel mondo) di q, solo per la parte w */
  function giraMondo(o, q, w) {
    qd.copy(qI).slerp(q, w); o.parent.getWorldQuaternion(qp);
    qx.copy(qp).invert().multiply(qd).multiply(qp); o.quaternion.premultiply(qx); o.updateMatrixWorld(true);
  }
  function verso(o, da, a, w) { qx.setFromUnitVectors(da, a); giraMondo(o, qx.clone(), w); }
  /* A (spalla/anca) -> Bo (gomito/ginocchio) -> C (polso/caviglia): C va su bersaglio (mondo), il gomito verso polo */
  function ik(A, Bo, C, bersaglio, polo, w) {
    if (w < 0.002) return;
    A.getWorldPosition(va); Bo.getWorldPosition(vb); C.getWorldPosition(vc);
    const lab = va.distanceTo(vb), lbc = vb.distanceTo(vc);
    vd.subVectors(bersaglio, va); const d = Math.max(Math.abs(lab - lbc) + 1e-4, Math.min((lab + lbc) * 0.999, vd.length())); vd.normalize();
    ve.copy(polo).addScaledVector(vd, -polo.dot(vd)); if (ve.lengthSq() < 1e-8) ve.set(0, 0, 1); ve.normalize();
    const ca = Math.max(-1, Math.min(1, (lab * lab + d * d - lbc * lbc) / (2 * lab * d))), sa = Math.sqrt(1 - ca * ca);
    vf.copy(va).addScaledVector(vd, lab * ca).addScaledVector(ve, lab * sa);                       // dove va il gomito
    verso(A, vg.subVectors(vb, va).normalize().clone(), vf.clone().sub(va).normalize(), w);
    Bo.getWorldPosition(vb); C.getWorldPosition(vc);
    const fine = va.clone().addScaledVector(vd, d);
    verso(Bo, vg.subVectors(vc, vb).normalize().clone(), fine.sub(vb).normalize(), w);
  }

  /* ---------- un avatar ---------- */
  function crea(look) {
    if (!pronto()) return null;
    look = look || {};
    const S = sistemaDi(look), kit = B.AvatarKit.creaDa(S, dati[S]), st = studia(S, kit), O = kit.ossa;
    kit.root.scale.setScalar(K);
    const root = new T.Group(), corpo = new T.Group(); root.add(corpo); corpo.add(kit.root);
    kit.pelle.castShadow = true; kit.pelle.receiveShadow = false; kit.pelle.name = 'avatar-nuovo';
    const pelli = (B.CFG.avatar && B.CFG.avatar.pelli) || []; if (look.pelle !== undefined && pelli[look.pelle]) kit.tingiPelle(pelli[look.pelle]);
    // area invisibile per toccare l'avatar (uguale a quella degli altri avatar)
    const proxy = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 2.3, 8), new T.MeshBasicMaterial()); proxy.position.y = 1.15; proxy.visible = false; proxy.userData.avatar = true; root.add(proxy);

    /* posa da fermi: le braccia del modello sono aperte "ad A" (per il rig): le abbasso lungo i fianchi e piego appena i gomiti.
       Diventa la posa di riposo da cui partono tutte le altre (le clip la sostituiscono dove animano le braccia). */
    kit.root.updateMatrixWorld(true);
    for (const [lato, sg] of [['Left', 1], ['Right', -1]]) {
      giraMondo(O[lato + 'Arm'], new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -sg * 0.30), 1);
      giraMondo(O[lato + 'ForeArm'], new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.18), 1);
    }
    const nomi = Object.keys(O).filter(n => O[n].isBone), R = nomi.map(n => O[n].quaternion.clone()), HP0 = O.Hips.position.clone();
    const ix = {}; nomi.forEach((n, i) => { ix[n] = i; });
    const Q = nomi.map(() => new T.Quaternion()), HP = new T.Vector3(), tq = new T.Quaternion(), tv = new T.Vector3();
    function mescola(s, t, w) {
      if (!s || w < 0.002) return;
      campioni(s.c).forEach(x => { const i = ix[x.nome]; if (i === undefined) return; const val = x.f.evaluate(t);
        if (x.prop === 'quaternion') Q[i].slerp(tq.fromArray(val), w); else HP.lerp(tv.fromArray(val), w); });
    }
    const av = { chibi: true, kit: true, sistema: S, corporatura: S === 'F' ? 1 : 0, parti: { busto: O.Spine2, bL: O.LeftArm, bR: O.RightArm, gL: O.LeftUpLeg, gR: O.RightUpLeg },
      root, corpo, testa: O.Head, proxy, pelle: kit.pelle, ossa: O, avatarKit: kit,
      fase: 0, e: 0, sed: 0, sedT: 0, sdr: 0, sdrT: 0, emote: null, bic: 0, bicT: 0, fb: 0, tappeto: false, p: B.paletteDa ? B.paletteDa(look) : null, look: Object.assign({}, look),
      misure: st.misure };
    O.LeftUpLeg.userData.gin = O.LeftLeg; O.RightUpLeg.userData.gin = O.RightLeg; O.LeftArm.userData.go = O.LeftForeArm; O.RightArm.userData.go = O.RightForeArm;
    const G = { ok: false, ux: 0, uz: 0, sp: 0, mv: 0, run: 0, phi: 0, app: 0 };
    av.passo = G;
    const W = { cammina: st.clip.cammina, corre: st.clip.corre, seduto: st.clip.seduto, balla: st.clip.balla };
    const altroAsse = new T.Vector3();

    av.aggiorna = function (dt, vel, tempo) {
      dt = dt || 0; vel = vel || 0; tempo = tempo || 0;
      av.e += (Math.min(1, vel / B.CFG.velocita) - av.e) * Math.min(1, dt * 10);
      /* strada fatta davvero (in unita' dell'avatar) */
      const rp = root.position, sc = root.scale.x || 1;
      let dx = rp.x - G.ux, dz = rp.z - G.uz; G.ux = rp.x; G.uz = rp.z;
      if (!G.ok || dx * dx + dz * dz > (0.7 + vel * dt * 3) * (0.7 + vel * dt * 3)) { G.ok = true; dx = dz = 0; }    // primo giro o salto (cambio stanza)
      let dist = Math.hypot(dx, dz); if (av.tappeto && vel > 0.05) dist = vel * dt;                                  // anteprime: il terreno scorre sotto
      dist /= sc;
      av.sed += (av.sedT - av.sed) * Math.min(1, dt * 8); av.sdr += (av.sdrT - av.sdr) * Math.min(1, dt * 5); av.bic += (av.bicT - av.bic) * Math.min(1, dt * 5);
      const bs = B.Bici ? B.Bici.aggiorna(av, dt, vel) : null, bc = bs ? sm(av.bic) : 0;
      const fermi = Math.max(sm(av.sed), sm(av.sdr), bc);
      if (dt > 0) G.sp += (dist / dt * (1 - fermi) - G.sp) * Math.min(1, dt * 10);
      const ms = G.sp / K;                                                                    // metri al secondo del corpo
      G.mv += (sm(ms / 0.35) - G.mv) * Math.min(1, dt * 9); G.run += (sm((ms - 1.9) / 1.6) - G.run) * Math.min(1, dt * 6);
      const mv = G.mv * (1 - fermi), run = G.run, passo = ((W.cammina ? W.cammina.passo : 1.4) * (1 - run) + (W.corre ? W.corre.passo : 3) * run) * K;
      if (mv > 0.01) { G.phi = (G.phi + dist / passo) % 1; }
      av.fase = 2 * PI * G.phi;
      /* posa: riposo -> camminata/corsa -> seduto -> sdraiato (riposo) -> ballo */
      for (let i = 0; i < Q.length; i++) Q[i].copy(R[i]); HP.copy(HP0);
      if (W.cammina) mescola(W.cammina, G.phi * W.cammina.dur, mv);
      if (W.corre) mescola(W.corre, G.phi * W.corre.dur, mv * run);
      let su = ((W.cammina ? W.cammina.appoggio : 0) * (1 - run) + (W.corre ? W.corre.appoggio : 0) * run) * mv;
      // da fermi: respiro
      const fermo = 1 - mv;
      const ws = sm(av.sed) * (1 - bc);
      if (W.seduto && ws > 0.002) { const d = W.seduto.dur, u = (tempo * 0.5) % (2 * d), t = u < d ? u : 2 * d - u; mescola(W.seduto, t, ws); su += ((ANCA_SEDUTO / K - W.seduto.bacino) - su) * ws; }
      const wl = sm(av.sdr) * (1 - bc);
      if (wl > 0.002) { for (let i = 0; i < Q.length; i++) Q[i].slerp(R[i], wl); HP.lerp(HP0, wl); su *= 1 - wl; }
      // emote
      const em = av.emote; let we = 0;
      if (em) {
        if (vel > 0.3 || av.sed > 0.3 || av.sdr > 0.3 || bc > 0.3) av.emote = null;
        else { em.t += dt; if (em.t >= em.dur) av.emote = null; else we = Math.min(1, em.t / 0.25, (em.dur - em.t) / 0.3); }
      }
      if (em && av.emote && em.tipo === 'balla' && W.balla) { mescola(W.balla, em.t % W.balla.dur, we); su += (W.balla.appoggio - su) * we; }
      // in bici: posa di riposo per il corpo, poi gambe e braccia con la cinematica inversa
      if (bc > 0.002) { for (let i = 0; i < Q.length; i++) Q[i].slerp(R[i], bc); HP.lerp(HP0, bc); su *= 1 - bc; }
      G.app += (su - G.app) * Math.min(1, dt * 8 + (G.ok && dt === 0 ? 1 : 0));
      for (let i = 0; i < Q.length; i++) O[nomi[i]].quaternion.copy(Q[i]);
      O.Hips.position.copy(HP); O.Hips.position.y += G.app;
      // respiro e piccoli movimenti da fermi (sopra la posa)
      const resp = Math.sin(tempo * 2.1);
      if (fermo > 0.01) { O.Spine1.rotateX(resp * 0.012 * fermo); O.Neck.rotateX(-resp * 0.008 * fermo); }
      /* corpo: in bici il bacino va sulla sella; nei gesti saltella */
      corpo.position.set(0, 0, 0); corpo.rotation.set(0, 0, 0);
      if (bc > 0.002) { corpo.position.set(bs.cx * bc, bs.cy * bc, bs.cz * bc); corpo.rotation.z = bs.rz * bc; }
      if (av.emote && we > 0) {
        const te = av.emote.t, A = Math.abs;
        if (av.emote.tipo === 'ridi') corpo.position.y += A(Math.sin(te * 15)) * 0.04 * we;
        if (av.emote.tipo === 'applaudi') corpo.position.y += A(Math.sin(te * 6.5)) * 0.025 * we;
        if (av.emote.tipo === 'evviva') { const u = (te % 0.8) / 0.8; corpo.position.y += 4 * 0.35 * u * (1 - u) * we; }
      }
      if (!(bc > 0.002 || (av.emote && we > 0))) return;
      root.updateWorldMatrix(true, true);
      const asse = (x, y, z) => altroAsse.set(x, y, z).transformDirection(root.matrixWorld);
      const punto = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(root.matrixWorld);
      const rq = root.getWorldQuaternion(new T.Quaternion());
      if (bc > 0.002) {
        // busto in avanti con la piega della bici, testa che guarda avanti
        const dx3 = asse(1, 0, 0).clone();
        ['Spine', 'Spine1', 'Spine2'].forEach(n => giraMondo(O[n], new T.Quaternion().setFromAxisAngle(dx3, bs.piega / 3), bc));
        giraMondo(O.Spine, new T.Quaternion().setFromAxisAngle(asse(0, 1, 0).clone(), bs.by), bc);
        giraMondo(O.Neck, new T.Quaternion().setFromAxisAngle(dx3, -0.8 * bs.piega), bc);
        giraMondo(O.Head, new T.Quaternion().setFromAxisAngle(asse(0, 1, 0).clone(), bs.ty), bc);
        for (const [lato, f, sg] of [['Left', bs.L, 1], ['Right', bs.R, -1]]) {
          ik(O[lato + 'UpLeg'], O[lato + 'Leg'], O[lato + 'Foot'], punto(f.x, f.y, f.z), asse(sg * 0.15, 0.1, 1).clone().normalize(), bc);
          // piede piatto sul pedale: orientamento a riposo, poi giro (dy), punta (th) e piega (rz)
          const voluto = rq.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(f.th, f.dy, f.rz, 'YXZ'))).multiply(st.piedeRiposo[lato]);
          const o = O[lato + 'Foot']; o.parent.getWorldQuaternion(qp); const loc = qp.clone().invert().multiply(voluto); o.quaternion.slerp(loc, bc); o.updateMatrixWorld(true);
        }
        for (const [lato, m, sg] of [['Left', bs.mL, 1], ['Right', bs.mR, -1]])
          ik(O[lato + 'Arm'], O[lato + 'ForeArm'], O[lato + 'Hand'], punto(m.x, m.y + 0.02, m.z - st.palmo * K), asse(sg * 0.7, -0.5, -0.5).clone().normalize(), bc);
      }
      if (av.emote && we > 0) {
        const te = av.emote.t, tipo = av.emote.tipo, polo = sg => asse(sg * 0.8, -0.5, -0.3).clone().normalize();
        const mano = (lato, x, y, z) => ik(O[lato + 'Arm'], O[lato + 'ForeArm'], O[lato + 'Hand'], punto(x, y, z), polo(lato === 'Left' ? 1 : -1), we);
        if (tipo === 'saluta') { mano('Right', -0.42 + Math.sin(te * 9) * 0.14, 2.3, 0.12); giraMondo(O.Head, new T.Quaternion().setFromAxisAngle(asse(0, 0, 1).clone(), 0.12), we); }
        else if (tipo === 'applaudi') { const c = 0.5 + 0.5 * Math.sin(te * 13); mano('Left', 0.05 + 0.1 * c, 1.42, 0.42); mano('Right', -0.05 - 0.1 * c, 1.42, 0.42); }
        else if (tipo === 'ridi') { mano('Left', 0.16, 1.2, 0.3); mano('Right', -0.16, 1.2, 0.3); giraMondo(O.Neck, new T.Quaternion().setFromAxisAngle(asse(1, 0, 0).clone(), -0.3), we); }
        else if (tipo === 'evviva') { mano('Left', 0.4, 2.6, 0.08); mano('Right', -0.4, 2.6, 0.08); }
      }
    };
    av.faiEmote = function (tipo, dur) { av.emote = { tipo, t: 0, dur: dur || 3 }; };
    av.libera = function () { if (av.bk && B.Bici) B.Bici.smonta(av, true); kit.pelle.skeleton.dispose(); kit.spoglia(); proxy.geometry.dispose(); proxy.material.dispose(); };
    av.aggiorna(0, 0, 0);
    return av;
  }

  B.AvatarNuovo = { ALTEZZA, K, CLIP, attivo, pronto, carica, crea, sistemaDi, get studi() { return studi; } };
})();
