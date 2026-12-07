/* =====================================================================
   THE BORG - AVATAR "CHIBI" DA MODELLO 3D (campione, dicembre 2026)
   Boris ha mandato un pupazzetto fatto con Meshy (testa grande, felpa nera, sneakers). Qui diventa un avatar del gioco.
   - Il file e' modelli/avatar-chibi.glb: UNA mesh sola con la pelle (14 mila triangoli, 11 ossa, texture 1024),
     preparata da strumenti/prepara-avatar-chibi.py partendo dal modello originale (890 mila triangoli, 32 MB).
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

  const attivo = () => B.CFG.avatarModello === 'chibi';
  const perChi = id => attivo() && (id === 'io' || (B.CFG.avatarModelloDemo || []).indexOf(id) >= 0);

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
    const alt = geo.boundingBox.max.y - geo.boundingBox.min.y;
    base = { geo, mat: materiale(dati.map), ossa: ossa.map(o => ({ nome: o.nome, genitore: o.genitore < 0 ? -1 : ORDINE.indexOf(dati.ossa[o.genitore].nome), pos: o.pos.slice() })), alt, scala: ALTEZZA / alt };
    return base;
  }
  /* dalla scena letta dal GLTFLoader ai dati grezzi */
  function daScena(scena) {
    let sm = null; scena.traverse(o => { if (o.isSkinnedMesh && !sm) sm = o; });
    if (!sm) throw new Error('avatar chibi: nel file non c\'e\' la mesh con la pelle');
    scena.updateMatrixWorld(true);
    const bb = sm.skeleton.bones, v = new T.Vector3();
    const ossa = bb.map(b => ({ nome: b.name, genitore: bb.indexOf(b.parent), pos: v.setFromMatrixPosition(b.matrixWorld).toArray() }));
    return { geometria: sm.geometry, ossa, map: sm.material && sm.material.map };
  }
  function carica() {
    if (attesa) return attesa;
    if (!B.Modelli) return (attesa = Promise.reject(new Error('B.Modelli mancante')));
    attesa = B.Modelli.carica(FILE).then(scena => { prepara(daScena(scena)); inAttesa.splice(0).forEach(f => { try { f(); } catch (e) { console.warn(e); } }); return base; });
    attesa.catch(() => { });      // se il file non arriva resta l'avatar di sempre
    return attesa;
  }
  /* chiama f quando il modello e' pronto (subito se lo e' gia'); se l'interruttore e' spento non fa nulla */
  function quandoPronto(f) { if (!attivo()) return; if (base) { f(); return; } inAttesa.push(f); carica(); }

  /* ---------- un avatar ---------- */
  function crea(look) {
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
      fase: 0, e: 0, sed: 0, sedT: 0, sdr: 0, sdrT: 0, emote: null, bic: 0, bicT: 0, fb: 0, p: B.paletteDa ? B.paletteDa(look || {}) : null, look: Object.assign({}, look) };
    // posa "virtuale": gli stessi numeri dell'avatar di codice (braccio: z = quanto si apre dal fianco), tradotti sulle ossa alla fine
    const q = { gL: { x: 0 }, gR: { x: 0 }, kL: { x: 0 }, kR: { x: 0 }, bL: { x: 0, z: 0 }, bR: { x: 0, z: 0 }, eL: { x: 0 }, eR: { x: 0 }, busto: { x: 0, y: 0, z: 0 }, testa: { x: 0, y: 0, z: 0 } };
    av.aggiorna = function (dt, vel, tempo) {
      const v = Math.min(1, vel / B.CFG.velocita);
      av.e += (v - av.e) * Math.min(1, dt * 10);
      if (vel > 0.05) av.fase += dt * vel * 2.5;
      const e = av.e, sw = Math.sin(av.fase) * e, cs = Math.cos(av.fase) * e, S = Math.sin, A = Math.abs, resp = S(tempo * 2.1);
      // camminata e corsa: gambe corte, passo piu' piccolo; da fermo respira e dondola appena
      q.gL.x = sw * 0.8; q.gR.x = -sw * 0.8;
      q.kL.x = Math.max(0, -sw) * 0.95 * e; q.kR.x = Math.max(0, sw) * 0.95 * e;
      q.bL.x = -sw * 0.75; q.bR.x = sw * 0.75; q.bL.z = 0.24 + resp * 0.012 * (1 - e); q.bR.z = -0.24 - resp * 0.012 * (1 - e);
      q.eL.x = -0.12 - 0.5 * e * (sw > 0 ? 1 : 0.4); q.eR.x = -0.12 - 0.5 * e * (sw < 0 ? 1 : 0.4);
      corpo.position.y = A(cs) * 0.07 + resp * 0.008 * (1 - e);
      corpo.rotation.x = 0.09 * e; corpo.rotation.z = 0;
      q.busto.x = resp * 0.012 * (1 - e); q.busto.y = sw * 0.14; q.busto.z = S(tempo * 0.9) * 0.012 * (1 - e);
      q.testa.x = -0.03 * e + resp * 0.014; q.testa.y = -sw * 0.09; q.testa.z = S(tempo * 0.9 + 1) * 0.015 * (1 - e);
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
              corpo.position.y += A(S(te * 8)) * 0.11 * w; to(q.busto, 'y', S(te * 4) * 0.4);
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
              const u = (te % 0.8) / 0.8; corpo.position.y += 4 * 0.4 * u * (1 - u) * w; to(q.bL, 'z', 2.6); to(q.bR, 'z', -2.6); to(q.bL, 'x', 0); to(q.bR, 'x', 0);
              to(q.gL, 'x', 0.3 * (1 - 2 * u)); to(q.gR, 'x', 0.3 * (1 - 2 * u)); to(q.kL, 'x', 0.6 * u); to(q.kR, 'x', 0.6 * u);
            }
          }
        }
      }
      /* seduto e sdraiato (sfumano dentro e fuori) */
      av.sed += (av.sedT - av.sed) * Math.min(1, dt * 8);
      av.sdr += (av.sdrT - av.sdr) * Math.min(1, dt * 5);
      if (av.sdr > 0.002) {
        const d = 1 - av.sdr; q.gL.x *= d; q.gR.x *= d; q.kL.x *= d; q.kR.x *= d; q.bL.x *= d; q.bR.x *= d; corpo.position.y *= d; corpo.rotation.x *= d;
      }
      const sd = av.sed;
      if (sd > 0.002) {
        q.gL.x += (-1.45 - q.gL.x) * sd; q.gR.x += (-1.45 - q.gR.x) * sd; q.kL.x += (1.35 - q.kL.x) * sd; q.kR.x += (1.35 - q.kR.x) * sd;
        q.bL.x += (-0.45 - q.bL.x) * sd; q.bR.x += (-0.45 - q.bR.x) * sd;
        corpo.position.y -= (ANCA - 0.25) * sd; corpo.rotation.x *= (1 - sd);     // il sedere arriva dove arriva quello dell'avatar di codice
      }
      /* in bicicletta: seduto sulla sella, busto in avanti, mani al manubrio, piedi che girano coi pedali */
      av.bic += (av.bicT - av.bic) * Math.min(1, dt * 8);
      if (vel > 0.05) av.fb += dt * vel * 1.1;
      const bc = av.bic;
      if (bc > 0.002) {
        const BI = B.BICI || { lean: 0.22, giu: -0.05 }, ph = av.fb, m = (o, c, val) => { o[c] += (val - o[c]) * bc; };
        corpo.position.y += ((0.55 + BI.giu - ANCA) - corpo.position.y) * bc; corpo.rotation.x *= (1 - bc);
        m(q.gL, 'x', -1.05 + S(ph) * 0.38); m(q.gR, 'x', -1.05 - S(ph) * 0.38); m(q.kL, 'x', 1.0 - S(ph) * 0.4); m(q.kR, 'x', 1.0 + S(ph) * 0.4);
        m(q.bL, 'x', -1.0 - BI.lean); m(q.bR, 'x', -1.0 - BI.lean); m(q.bL, 'z', 0.12); m(q.bR, 'z', -0.12); m(q.eL, 'x', -0.25); m(q.eR, 'x', -0.25);
        m(q.busto, 'x', BI.lean); m(q.busto, 'y', 0); m(q.testa, 'x', -BI.lean);
      }
      /* dalla posa virtuale alle ossa */
      O.gL.rotation.x = q.gL.x; O.gR.rotation.x = q.gR.x; O.ginL.rotation.x = q.kL.x; O.ginR.rotation.x = q.kR.x;
      O.bL.rotation.set(q.bL.x, 0, q.bL.z - A0); O.bR.rotation.set(q.bR.x, 0, q.bR.z + A0);
      O.goL.rotation.x = q.eL.x; O.goR.rotation.x = q.eR.x;
      O.busto.rotation.set(q.busto.x, q.busto.y, q.busto.z); O.testa.rotation.set(q.testa.x, q.testa.y, q.testa.z);
    };
    av.faiEmote = function (tipo, dur) { av.emote = { tipo, t: 0, dur: dur || 3 }; };
    av.libera = function () { schel.dispose(); proxy.geometry.dispose(); proxy.material.dispose(); };   // mesh, materiale e texture sono in comune: restano
    av.aggiorna(0, 0, 0);
    return av;
  }

  /* l'avatar chibi per "io" o per un abitante, oppure null (interruttore spento, non e' fra i prescelti, file non ancora arrivato) */
  function per(id, look) { if (!perChi(id)) return null; if (!base) { carica(); return null; } return crea(look); }

  B.AvatarChibi = { FILE, ALTEZZA, ORDINE, attivo, perChi, prepara, daScena, carica, quandoPronto, crea, per, get pronto() { return !!base; }, get base() { return base; } };
})();
