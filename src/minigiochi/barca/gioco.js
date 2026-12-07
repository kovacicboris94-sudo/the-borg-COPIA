/* =====================================================================
   THE BORG 3D - CORSA IN BARCA (minigioco della Sala Giochi)
   Corsa sul lago contro 3 barche del borgo: schiva le boe, raccogli le
   monete tra le onde, salta sulle onde lunghe. L'acqua e' la stessa del
   Laghetto (B3.Acqua: onde, specchio vero, scintille del sole, schiuma,
   cerchi nell'acqua). Le regole stanno in regole.js (B3.BarcaRegole).
   Ha una scena 3D tutta sua, come il Go-Kart: il resto del gioco resta
   fermo e si riprende quando si esce.
   Comandi: frecce o A/D (sul telefono i due tasti a sinistra) per sterzare,
   spazio o W (il tasto TURBO a destra) per il turbo.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh;
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const R = () => B.BarcaRegole;
  const tempo = s => { if (s == null) return '--'; const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2); };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  const BA = { attivo: false };
  const CHIAVE = 'borg_barca_v1';
  const SAV = { record: null, partite: 0, vinte: 0, monete: 0, rec: {}, mappa: 'lago' };
  try { const r = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); if (r) Object.assign(SAV, r); } catch (e) { /* ok */ }
  if (!SAV.rec || typeof SAV.rec !== 'object') SAV.rec = {};
  if (SAV.record != null && SAV.rec.lago == null) SAV.rec.lago = SAV.record;   // il record di prima era sul lago
  const OGG = { mina: { ico: '&#x1F4A3;', nome: 'mina' }, alghe: { ico: '&#x1F33F;', nome: 'alghe' } };
  const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(SAV)); } catch (e) { /* ok */ } };

  const RIVALI = [{ nome: 'Lampo', col: '#e0453a', bravura: 0.92 }, { nome: 'Biscotto', col: '#f2b33d', bravura: 0.78 }, { nome: 'Saetta', col: '#3f7fe0', bravura: 0.64 }];
  const COL_IO = '#2fb59a';

  let scena, cam, hemi, sole, riemp, P = null, gPerc = null, acqua = null, matAcqua = null, cerchi = null, anim = [], barche = [], io = null;
  let boeI = null, boeR = null, boeL = null, moneteI = null, schiume = [], spruzzi = null, hud = null, ui = {}, pronto = false;
  let casseI = null, casseS = null, spinteM = [], trapG = null, matMina = null, matLuce = null, matAlghe = null;
  let stato = 'menu', cd = 0, semOld = -1, tasti = {}, bt = { sx: false, dx: false, turbo: false, lascia: false }, camP = new T.Vector3(), camL = new T.Vector3(), tFine = 0, premio = 0;
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _s = new T.Vector3(), _p = new T.Vector3();

  /* =====================================================================
     SCENA FISSA: cielo, luci, montagne lontane (il percorso si rifa' a ogni gara)
     ===================================================================== */
  function costruisciScena() {
    scena = new T.Scene();
    cam = new T.PerspectiveCamera(62, 16 / 9, 0.3, 1400);
    hemi = new T.HemisphereLight(0xa9c4ee, 0x7d6650, 0.5); scena.add(hemi);
    sole = new T.DirectionalLight(0xffe8be, 0.9); sole.position.set(-60, 120, 80); scena.add(sole); scena.add(sole.target);
    // il sole sta davanti: una luce morbida da dietro la camera schiarisce quello che si vede in controluce (case, alberi, faro)
    riemp = new T.DirectionalLight(0xffffff, 0.3); riemp.position.set(50, 70, -120); scena.add(riemp); scena.add(riemp.target);
  }
  function atmosfera() {
    const nome = (window.Gioco && window.Gioco.stato && window.Gioco.stato.atmosfera) || 'giorno', a = B.CFG.atmosfere[nome] || B.CFG.atmosfere.giorno;
    if (B.Acqua) B.Acqua.atmosfera(nome);
    scena.background = B.texCielo(a.cieloAlto, a.cieloBasso);
    // ogni mappa ha la sua aria: nebbia piu' o meno vicina e luce un po' diversa (TEMI in paesaggio.js)
    const tm = (P && B.BarcaPaesaggio.TEMI[P.tema]) || {}, nb = tm.nebbia || [140, 620], lu = tm.luce;
    scena.fog = new T.Fog(a.nebbia || 0xd6e9f8, nb[0], nb[1]);
    hemi.color.setHex(a.hemiCielo); hemi.groundColor.setHex(a.hemiTerra); hemi.intensity = a.hemi * 1.35;
    sole.color.setHex(a.sole); sole.intensity = a.soleInt * 1.1;
    riemp.color.setHex(a.hemiCielo).lerp(new T.Color(a.sole), 0.5); riemp.intensity = a.hemi * 0.85;
    if (tm.acqua) B.BarcaPaesaggio.mareLontano.color.set(a.cieloBasso).lerp(new T.Color(tm.acqua.profondo), 0.45).multiplyScalar(nome === 'notte' ? 0.6 : 1);   // il mare lontano prende il colore del cielo basso
    if (lu) { const tn = new T.Color(lu.tinta); hemi.color.lerp(tn, lu.quanto); sole.color.lerp(tn, lu.quanto * 0.5); hemi.intensity *= lu.hemi; sole.intensity *= lu.sole; }
    const d = a.soleDir || [-7.5, 15, 10.4]; sole.position.set(d[0] * 8, d[1] * 8, d[2] * 8);
    const notte = nome === 'notte';
    if (boeL) boeL.material.emissiveIntensity = notte ? 2.2 : nome === 'tramonto' ? 1.2 : 0.5;
    return nome;
  }

  /* =====================================================================
     IL PERCORSO: acqua con le onde lunghe, rive, alberi, boe, monete, archi
     ===================================================================== */
  const Z0 = -220; let Z1 = 1560;   // da dove a dove arriva l'acqua (oltre la partenza e l'arrivo; Z1 dipende dalla mappa)
  function libera(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); [].concat(o.material || []).forEach(m => { if (m.map && m.userData.mia) m.map.dispose(); }); }); }

  function costruisciPercorso(seme, mappa) {
    if (gPerc) { scena.remove(gPerc); libera(gPerc); }
    gPerc = new T.Group(); scena.add(gPerc); anim = [];
    P = R().percorso(seme, mappa); Z1 = P.L + 260;
    const L = P.L, MZ = P.mezza;

    /* ---- acqua: un piano solo, lungo, con le onde lunghe nella forma (B3.Acqua per tutto il resto) ---- */
    const lung = Z1 - Z0, righe = Math.round(lung / 1.2);
    const geo = new T.PlaneGeometry(150, lung, 6, righe);   // le onde cambiano solo lungo il percorso: pochi spicchi di lato
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = (Z0 + Z1) / 2 - pos.getY(i);           // la Y del piano diventa -Z dopo la rotazione
      pos.setZ(i, R().altezza(P, z));
    }
    geo.computeVertexNormals();
    const colA = (B.BarcaPaesaggio.TEMI[P.tema] || {}).acqua || {};   // ogni mappa ha la sua acqua (verde nel fiume, blu al mare...)
    matAcqua = B.Acqua.materiale({ forma: [75, lung / 2], scala: 0.12, forza: 0.62, basso: colA.basso || '#3aa6a6', profondo: colA.profondo || '#0c4a66', sabbia: colA.sabbia || '#b9a77e', alfa: 0.96, riflesso: 1, schiuma: 0.0, caust: 0.9 });
    acqua = new T.Mesh(geo, matAcqua); acqua.rotation.x = -PI / 2; acqua.position.set(0, 0, (Z0 + Z1) / 2); acqua.frustumCulled = false;
    gPerc.add(acqua);
    B.Acqua.collega(acqua, { specchio: true, vicino: 5000, centro: new T.Vector3(0, 3, 40), anim, dimFoto: 128 });
    cerchi = B.Acqua.cerchi(matAcqua);

    /* ---- schiuma sulle creste delle onde lunghe ---- */
    const [cvS, xS] = B.tela(256, 32);
    for (let i = 0; i < 520; i++) { const x = Math.random() * 256, y = 16 + (Math.random() - 0.5) * 26 * Math.random(); xS.fillStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.6) + ')'; xS.beginPath(); xS.arc(x, y, 1 + Math.random() * 3.5, 0, 7); xS.fill(); }
    const tS = B.tex(cvS, true); tS.repeat.set(6, 1);
    const matCresta = new T.MeshBasicMaterial({ map: tS, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }); matCresta.userData.mia = true;
    P.onde.forEach(o => {
      const c = P.cx(o.z), cr = new T.Mesh(new T.PlaneGeometry(2 * MZ + 8, 1.6), matCresta);
      cr.rotation.x = -PI / 2; cr.position.set(c, o.a + 0.1, o.z + 0.2); cr.renderOrder = 1; gPerc.add(cr);
      anim.push(t => { tS.offset.x = t * 0.05; });
    });

    /* ---- rive, colline, alberi, sassi, case: il paesaggio della mappa (paesaggio.js) ---- */
    B.BarcaPaesaggio.costruisci(gPerc, P, { Z0, Z1, seme, anim, cam });

    /* ---- pontile di partenza e archi (partenza e arrivo) ---- */
    const legno = M('#a96f44'), legnoS = M('#6b4326');
    [-1, 1].forEach(sg => {
      const pt = new T.Group(); pt.position.set(P.cx(-6) + sg * (MZ - 2), 0, -6); gPerc.add(pt);
      pt.add(mesh(new T.BoxGeometry(5, 0.25, 14), legno, { y: 0.55, lb: 0.03, cast: false }));
      for (let k = 0; k < 4; k++) [-2.1, 2.1].forEach(xx => pt.add(mesh(new T.CylinderGeometry(0.18, 0.18, 2.2, 6), legnoS, { x: xx, y: -0.4, z: -6 + k * 4, cast: false })));
    });
    function arco(z, testo, colA, colB) {
      const g = new T.Group(); g.position.set(P.cx(z), 0, z); gPerc.add(g);
      const W = MZ + 1.5;
      [-1, 1].forEach(s => {
        g.add(mesh(new T.CylinderGeometry(0.9, 1.1, 1.2, 12), M('#f4efe6'), { x: s * W, y: 0.2, l: 0.03, cast: false }));   // galleggiante
        for (let k = 0; k < 6; k++) g.add(mesh(new T.CylinderGeometry(0.55, 0.55, 1.2, 12), M(k % 2 ? colA : colB), { x: s * W, y: 1.2 + k * 1.2, l: 0.025, cast: false }));
      });
      const ban = new T.Group(); ban.position.y = 8.6; g.add(ban);
      ban.add(mesh(new T.BoxGeometry(2 * W + 1.2, 1.9, 0.5), M('#2a1f3a'), { lb: 0.04, cast: false }));
      const [cv, x] = B.tela(1024, 128); x.fillStyle = '#15121f'; x.fillRect(0, 0, 1024, 128);
      for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(i * 32, j * 16, 32, 16); x.fillRect(i * 32, 96 + j * 16, 32, 16); }
      x.font = '900 64px Arial Black, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.strokeStyle = '#7a2fd6'; x.strokeText(testo, 512, 66); x.fillStyle = '#ffd36a'; x.fillText(testo, 512, 66);
      const tx = B.tex(cv);
      [1, -1].forEach(f => { const p = new T.Mesh(new T.PlaneGeometry(2 * W + 1, 1.7), new T.MeshBasicMaterial({ map: tx, fog: false })); p.position.z = f * 0.26; if (f < 0) p.rotation.y = PI; ban.add(p); });
      // linea sull'acqua
      const ln = new T.Mesh(new T.PlaneGeometry(2 * W, 0.8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false })); ln.rotation.x = -PI / 2; ln.position.y = 0.06; g.add(ln);
      anim.push(t => { g.position.y = Math.sin(t * 1.3 + z) * 0.08; });
      return g;
    }
    arco(0, 'PARTENZA', '#e0453a', '#f4efe6');
    arco(L, 'ARRIVO', '#2fb59a', '#ffd36a');

    /* ---- boe: rosse e bianche a strisce con la lucina in cima (instanced, dondolano) ---- */
    const nb = P.boe.length;
    boeI = new T.InstancedMesh(new T.CylinderGeometry(0.55, 0.72, 1.5, 14), new T.MeshToonMaterial({ color: 0xffffff, gradientMap: M('#fff').gradientMap }), nb);
    boeR = new T.InstancedMesh(new T.CylinderGeometry(0.62, 0.66, 0.42, 14), new T.MeshToonMaterial({ color: 0xffffff, gradientMap: M('#fff').gradientMap }), nb * 2);
    boeL = new T.InstancedMesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshToonMaterial({ color: 0xfff1a0, emissive: 0xffc23a, emissiveIntensity: 0.6, gradientMap: M('#fff').gradientMap }), nb);
    P.boe.forEach((o, i) => { boeI.setColorAt(i, new T.Color(i % 3 === 2 ? '#ffd36a' : '#e0453a')); boeR.setColorAt(2 * i, new T.Color('#f4efe6')); boeR.setColorAt(2 * i + 1, new T.Color('#f4efe6')); o.sc = 0; o.ph = Math.random() * 6; });
    [boeI, boeR, boeL].forEach(m => { m.frustumCulled = false; gPerc.add(m); });
    anim.push(aggiornaBoe);

    /* ---- monete d'oro (instanced, girano; quelle sopra le onde brillano di piu') ---- */
    const [cvM, xM] = B.tela(64, 64); const gr = xM.createRadialGradient(28, 26, 4, 32, 32, 32); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(0.5, '#ffd34a'); gr.addColorStop(1, '#c98a1a'); xM.fillStyle = gr; xM.fillRect(0, 0, 64, 64);
    xM.fillStyle = '#b8781a'; xM.font = 'bold 40px Georgia'; xM.textAlign = 'center'; xM.textBaseline = 'middle'; xM.fillText('★', 32, 34);
    const tM = B.tex(cvM);
    const geoM = new T.CylinderGeometry(0.62, 0.62, 0.14, 20); geoM.rotateX(PI / 2);
    moneteI = new T.InstancedMesh(geoM, [new T.MeshToonMaterial({ color: 0xffc93a, emissive: 0x6a4a00, emissiveIntensity: 0.6, gradientMap: M('#fff').gradientMap }), new T.MeshBasicMaterial({ map: tM }), new T.MeshBasicMaterial({ map: tM })], P.monete.length);
    moneteI.frustumCulled = false; gPerc.add(moneteI);
    anim.push(aggiornaMonete);

    /* ---- casse degli oggetti: cassette di legno galleggianti con la stella d'oro (instanced) ---- */
    const [cvC, xC] = B.tela(128, 128);
    xC.fillStyle = '#b77a3e'; xC.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 5; i++) { xC.fillStyle = i % 2 ? '#a96d35' : '#c4874a'; xC.fillRect(0, i * 26, 128, 24); }
    xC.strokeStyle = '#6b4326'; xC.lineWidth = 10; xC.strokeRect(5, 5, 118, 118);
    xC.fillStyle = '#2fb59a'; xC.beginPath(); xC.arc(64, 64, 34, 0, 7); xC.fill();
    xC.fillStyle = '#ffd36a'; xC.font = 'bold 54px Georgia'; xC.textAlign = 'center'; xC.textBaseline = 'middle'; xC.fillText('★', 64, 68);
    const tC = B.tex(cvC);
    casseI = new T.InstancedMesh(new T.BoxGeometry(1.4, 1.4, 1.4), new T.MeshLambertMaterial({ map: tC, emissive: 0x3a2a10, emissiveIntensity: 0.5 }), Math.max(1, P.casse.length));
    casseS = new T.InstancedMesh(new T.TorusGeometry(1.25, 0.08, 6, 24), new T.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.7, depthWrite: false }), Math.max(1, P.casse.length));
    casseI.count = casseS.count = P.casse.length;
    [casseI, casseS].forEach(m => { m.frustumCulled = false; gPerc.add(m); });
    anim.push(aggiornaCasse);

    /* ---- frecce turbo sull'acqua: frecce arancioni che scorrono in avanti ---- */
    const [cvF, xF] = B.tela(64, 128);
    xF.clearRect(0, 0, 64, 128);
    for (let k = 0; k < 2; k++) { const y = 14 + k * 64; xF.fillStyle = 'rgba(255,170,40,.95)'; xF.beginPath(); xF.moveTo(32, y); xF.lineTo(60, y + 30); xF.lineTo(46, y + 30); xF.lineTo(32, y + 16); xF.lineTo(18, y + 30); xF.lineTo(4, y + 30); xF.closePath(); xF.fill(); }
    const tF = B.tex(cvF, true); tF.repeat.set(1, 2);
    const matF = new T.MeshBasicMaterial({ map: tF, transparent: true, depthWrite: false, blending: T.AdditiveBlending }); matF.userData.mia = true;
    const geoF = new T.PlaneGeometry(3.2, 6); geoF.rotateX(-PI / 2);
    spinteM = P.spinte.map(sp => {
      const m = new T.Mesh(geoF, matF); m.position.set(sp.x, R().altezza(P, sp.z) + 0.08, sp.z); m.rotation.y = -(P.cx(sp.z + 1) - P.cx(sp.z - 1)) / 2; m.renderOrder = 1; gPerc.add(m);
      const bordo = new T.Mesh(new T.PlaneGeometry(3.6, 6.4), new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.25, depthWrite: false })); bordo.rotation.x = -PI / 2; bordo.position.y = -0.02; m.add(bordo);
      return m;
    });
    anim.push(t => { tF.offset.y = -t * 1.6; });

    /* ---- trappole lasciate in gara (si creano quando qualcuno le lascia) ---- */
    trapG = new T.Group(); gPerc.add(trapG);
    matMina = M('#2a2d38'); matLuce = new T.MeshBasicMaterial({ color: 0xff3a2a });
    const [cvA, xA] = B.tela(128, 128);
    for (let i = 0; i < 140; i++) { const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.7) * 58; xA.strokeStyle = ['rgba(60,130,50,.85)', 'rgba(90,160,60,.8)', 'rgba(40,100,45,.9)'][i % 3]; xA.lineWidth = 2 + Math.random() * 3; xA.beginPath(); xA.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); xA.quadraticCurveTo(64 + Math.cos(a + 0.4) * (r + 10), 64 + Math.sin(a + 0.4) * (r + 10), 64 + Math.cos(a + 0.2) * (r + 16), 64 + Math.sin(a + 0.2) * (r + 16)); xA.stroke(); }
    matAlghe = new T.MeshLambertMaterial({ map: B.tex(cvA), transparent: true, depthWrite: false }); matAlghe.userData.mia = true;
    anim.push(aggiornaTrappole);

    /* ---- scie e spruzzi ---- */
    const [cvW, xW] = B.tela(64, 64); const gw = xW.createRadialGradient(32, 32, 4, 32, 32, 32); gw.addColorStop(0, 'rgba(255,255,255,.95)'); gw.addColorStop(0.55, 'rgba(255,255,255,.45)'); gw.addColorStop(1, 'rgba(255,255,255,0)'); xW.fillStyle = gw; xW.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 26; i++) { xW.fillStyle = 'rgba(160,200,215,.35)'; xW.beginPath(); xW.arc(32 + (Math.random() - 0.5) * 30, 32 + (Math.random() - 0.5) * 30, 2 + Math.random() * 4, 0, 7); xW.fill(); }
    const tW = B.tex(cvW), matW = new T.MeshBasicMaterial({ map: tW, transparent: true, depthWrite: false, opacity: 0.8 }); matW.userData.mia = true;
    const geoW = new T.PlaneGeometry(1, 1); geoW.rotateX(-PI / 2);
    schiume = [];
    for (let i = 0; i < 150; i++) { const m = new T.Mesh(geoW, matW.clone()); m.visible = false; m.renderOrder = 2; gPerc.add(m); schiume.push({ m, t: 0, dur: 1, s0: 1, s1: 3, vx: 0, vz: 0 }); }
    const NS = 220, gS = new T.BufferGeometry(); gS.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(NS * 3), 3));
    spruzzi = new T.Points(gS, new T.PointsMaterial({ color: 0xeefaff, size: 0.42, map: B.texAlone ? B.texAlone('rgba(240,252,255,1)') : null, transparent: true, opacity: 0.9, depthWrite: false }));
    spruzzi.frustumCulled = false; spruzzi.userData = { p: Array.from({ length: NS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, t: 0 })), k: 0 }; gPerc.add(spruzzi);
  }

  function aggiornaBoe(t, dt) {
    P.boe.forEach((o, i) => {
      if (o.sc > 0) o.sc = Math.max(0, o.sc - dt * 1.6);
      const dond = Math.sin(t * 1.7 + o.ph) * 0.12 + Math.sin(t * 9 + o.ph) * o.sc * 0.5, y = Math.sin(t * 2.1 + o.ph) * 0.12 - o.sc * 0.4;
      _q.setFromEuler(_e.set(dond, 0, Math.cos(t * 1.4 + o.ph) * 0.1 + o.sc * 0.4 * Math.sin(t * 13)));
      _m.compose(_p.set(o.x, y + 0.45, o.z), _q, _s.set(1, 1, 1)); boeI.setMatrixAt(i, _m);
      const up = new T.Vector3(0, 1, 0).applyQuaternion(_q);
      [0.05, 0.6].forEach((h, k) => { _m.compose(_p.set(o.x + up.x * h, y + 0.45 + up.y * h, o.z + up.z * h), _q, _s.set(1, 1, 1)); boeR.setMatrixAt(2 * i + k, _m); });
      _m.compose(_p.set(o.x + up.x * 1.0, y + 0.45 + up.y * 1.0, o.z + up.z * 1.0), _q, _s.setScalar(0.85 + 0.25 * Math.max(0, Math.sin(t * 4 + o.ph)))); boeL.setMatrixAt(i, _m);
    });
    boeI.instanceMatrix.needsUpdate = boeR.instanceMatrix.needsUpdate = boeL.instanceMatrix.needsUpdate = true;
  }
  function aggiornaMonete(t) {
    P.monete.forEach((m, i) => {
      const presa = io && io.prese[m.i];
      if (presa) { m.su = (m.su || 0) + 0.04; }
      const s = presa ? Math.max(0, 1 - m.su * 3) : 1;
      _q.setFromEuler(_e.set(0, t * 3 + m.i * 0.4, 0));
      _m.compose(_p.set(m.x, m.y + Math.sin(t * 2.2 + m.i) * 0.12 + (presa ? m.su * 4 : 0), m.z), _q, _s.set(s, s, s)); moneteI.setMatrixAt(i, _m);
    });
    moneteI.instanceMatrix.needsUpdate = true;
  }
  function aggiornaCasse(t) {
    const ora = io ? io.t : 0;
    P.casse.forEach((c, i) => {
      const via = c.via != null && ora - c.via < R().K.CASSA_TORNA, sc = via ? 0 : c.via != null ? Math.min(1, (ora - c.via - R().K.CASSA_TORNA) * 3) : 1;
      _q.setFromEuler(_e.set(0.25 * Math.sin(t * 1.3 + i), t * 1.2 + i, 0.2 * Math.cos(t * 1.1 + i)));
      const y = R().altezza(P, c.z) + 0.75 + Math.sin(t * 2 + i) * 0.15;
      _m.compose(_p.set(c.x, y, c.z), _q, _s.setScalar(sc)); casseI.setMatrixAt(i, _m);
      _q.setFromEuler(_e.set(PI / 2, 0, 0));
      _m.compose(_p.set(c.x, R().altezza(P, c.z) + 0.08, c.z), _q, _s.setScalar(sc * (1 + 0.15 * Math.sin(t * 3 + i)))); casseS.setMatrixAt(i, _m);
    });
    casseI.instanceMatrix.needsUpdate = casseS.instanceMatrix.needsUpdate = true;
  }
  function meshTrappola(q) {
    const g = new T.Group();
    if (q.tipo === 'mina') {
      g.add(mesh(new T.SphereGeometry(0.6, 14, 10), matMina, { y: 0.15, cast: false, recv: false }));
      for (let k = 0; k < 8; k++) { const sp = mesh(new T.ConeGeometry(0.1, 0.4, 6), matMina, { cast: false, recv: false }); const a = k / 8 * PI * 2; sp.position.set(Math.cos(a) * 0.62, 0.15 + (k % 2 ? 0.25 : -0.05), Math.sin(a) * 0.62); sp.lookAt(Math.cos(a) * 2, 0.15 + (k % 2 ? 1 : -0.3), Math.sin(a) * 2); sp.rotateX(PI / 2); g.add(sp); }
      const luce = new T.Mesh(new T.SphereGeometry(0.14, 8, 6), matLuce); luce.position.y = 0.8; g.add(luce); g.userData.luce = luce;
    } else {
      const d = new T.Mesh(new T.CircleGeometry(R().K.R_ALGHE + 0.3, 24), matAlghe); d.rotation.x = -PI / 2; d.position.y = 0.06; d.renderOrder = 1; g.add(d);
    }
    g.position.set(q.x, R().altezza(P, q.z), q.z); trapG.add(g); q.mesh = g;
  }
  function aggiornaTrappole(t) {
    (P.trappole || []).forEach(q => {
      if (!q.mesh) meshTrappola(q);
      const g = q.mesh;
      if (!q.vivo) { if (g.visible) g.visible = false; return; }
      g.position.y = R().altezza(P, q.z) + (q.tipo === 'mina' ? Math.sin(t * 2.4 + q.i) * 0.1 : 0);
      if (q.tipo === 'mina') { g.rotation.y = t * 0.6; g.userData.luce.visible = Math.sin(t * 9 + q.i) > 0; }
      else g.rotation.y = t * 0.15;
    });
  }

  function schiuma(x, z, s0, s1, dur, vx, vz, op) {
    let p = schiume.find(q => !q.m.visible) || schiume.reduce((a, b) => (a.t / a.dur > b.t / b.dur ? a : b));
    Object.assign(p, { t: 0, dur, s0, s1, vx: vx || 0, vz: vz || 0, op: op || 0.8 }); p.m.visible = true; p.m.position.set(x, R().altezza(P, z) + 0.04, z); p.m.rotation.y = Math.random() * 6;
  }
  function spruzza(x, y, z, n, forza) {
    const S = spruzzi.userData;
    for (let i = 0; i < n; i++) { const q = S.p[S.k++ % S.p.length], a = Math.random() * 6.28, v = forza * (0.4 + Math.random() * 0.8); Object.assign(q, { x, y, z, vx: Math.cos(a) * v, vy: forza * (1 + Math.random() * 1.4), vz: Math.sin(a) * v, t: 1 }); }
  }
  function aggiornaEffetti(dt) {
    schiume.forEach(p => {
      if (!p.m.visible) return; p.t += dt; const u = p.t / p.dur; if (u >= 1) { p.m.visible = false; return; }
      const s = p.s0 + (p.s1 - p.s0) * Math.sqrt(u); p.m.scale.set(s, 1, s * 1.3); p.m.material.opacity = p.op * (1 - u) * (1 - u);
      p.m.position.x += p.vx * dt; p.m.position.z += p.vz * dt; p.vx *= 1 - dt; p.vz *= 1 - dt;
    });
    const S = spruzzi.userData, a = spruzzi.geometry.attributes.position;
    S.p.forEach((q, i) => {
      if (q.t > 0) { q.t -= dt * 0.9; q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < R().altezza(P, q.z) - 0.2) q.t = 0; }
      a.setXYZ(i, q.x, q.t > 0 ? q.y : -50, q.z);
    });
    a.needsUpdate = true;
  }

  /* =====================================================================
     LE BARCHE: scafo a punta, fascia colorata, parabrezza, motore, pilota
     ===================================================================== */
  function modelloBarca(colore, look, nome) {
    const root = new T.Group(), corpo = new T.Group(); root.add(corpo);
    const sag = new T.Shape();   // sagoma vista dall'alto: poppa larga, prua a punta (z verso la prua)
    sag.moveTo(-0.95, -1.9); sag.lineTo(0.95, -1.9); sag.quadraticCurveTo(1.12, 0.2, 0.62, 1.35); sag.quadraticCurveTo(0.3, 1.95, 0, 2.25); sag.quadraticCurveTo(-0.3, 1.95, -0.62, 1.35); sag.quadraticCurveTo(-1.12, 0.2, -0.95, -1.9);
    const scafo = new T.ExtrudeGeometry(sag, { depth: 0.75, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 10 });
    scafo.rotateX(PI / 2); scafo.translate(0, 0.62, 0);   // la profondita' va verso il basso
    // stringo il fondo: lo scafo e' a V, non una scatola
    const sp = scafo.attributes.position; for (let i = 0; i < sp.count; i++) { const y = sp.getY(i); if (y < 0.3) { const k = 0.62 + (y + 0.25) * 0.6; sp.setX(i, sp.getX(i) * clamp(k, 0.45, 1)); } }
    scafo.computeVertexNormals();
    corpo.add(mesh(scafo, M('#f4efe6'), { l: 0.04, cast: false, recv: false }));
    const fascia = new T.ExtrudeGeometry(sag, { depth: 0.22, bevelEnabled: false, curveSegments: 10 }); fascia.rotateX(PI / 2); fascia.scale(1.035, 1, 1.02); fascia.translate(0, 0.56, 0);
    corpo.add(mesh(fascia, M(colore), { cast: false, recv: false }));
    // ponte di legno
    const ponte = new T.ShapeGeometry(sag, 8); ponte.rotateX(-PI / 2); ponte.scale(0.86, 1, 0.9); ponte.translate(0, 0.66, -0.05);
    corpo.add(mesh(ponte, M('#b98552'), { cast: false, recv: false }));
    // parabrezza, sedile, motore fuoribordo
    const vetro = new T.Mesh(new T.BoxGeometry(1.3, 0.42, 0.05), new T.MeshToonMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.55, gradientMap: M('#fff').gradientMap })); vetro.position.set(0, 0.95, 0.55); vetro.rotation.x = -0.5; corpo.add(vetro);
    corpo.add(mesh(new T.BoxGeometry(1.36, 0.06, 0.06), M('#2a2d38'), { y: 1.15, z: 0.44, cast: false }));
    corpo.add(mesh(new T.BoxGeometry(1.0, 0.32, 0.6), M(colore), { y: 0.82, z: -0.55, lb: 0.03, cast: false }));
    const mot = new T.Group(); mot.position.set(0, 0.7, -2.0); corpo.add(mot);
    mot.add(mesh(new T.BoxGeometry(0.5, 0.55, 0.45), M('#2a2d38'), { y: 0.3, lb: 0.03, cast: false }));
    mot.add(mesh(new T.BoxGeometry(0.14, 0.9, 0.18), M('#3a3d48'), { y: -0.35, z: -0.05, cast: false }));
    mot.add(mesh(new T.BoxGeometry(0.52, 0.12, 0.47), M(colore), { y: 0.6, cast: false }));
    const elica = new T.Mesh(new T.BoxGeometry(0.5, 0.06, 0.08), M('#c8c8d0')); elica.position.set(0, -0.72, -0.15); mot.add(elica);
    // pilota: l'avatar del borgo, seduto
    let av = null;
    if (look) { av = B.creaAvatar(look); av.sedT = av.sed = 1; av.root.position.set(0, 0.62, -0.5); av.root.scale.setScalar(0.92); corpo.add(av.root); }
    let et = null;
    if (nome) { et = B.etichetta(nome, { sfondo: colore, colore: '#fff', altezza: 0.42 }); et.position.y = 2.7; root.add(et); }
    return { root, corpo, elica, av, et };
  }

  function nuovaGara(mappa) {
    const seme = (Math.random() * 1e9) >>> 0;
    if (mappa && R().MAPPE[mappa]) { SAV.mappa = mappa; salva(); }
    costruisciPercorso(seme, SAV.mappa);
    const nomeAtm = atmosfera();
    barche.forEach(b => { if (b.mod) scena.remove(b.mod.root); });
    const demo = (window.CONFIG && window.CONFIG.utentiDemo ? window.CONFIG.utentiDemo.slice() : []).sort(() => Math.random() - 0.5);
    const mioLook = B.app && B.app.io && B.app.io.av ? B.app.io.av.look : {};
    const corsie = [1, 0, 2, 3];
    barche = [{ nome: 'Tu', col: COL_IO, look: mioLook, bravura: null }].concat(RIVALI.map((r, i) => Object.assign({}, r, { look: (demo[i] || {}).look || {} }))).map((d, i) => {
      const b = R().nuovaBarca(P, corsie[i], d.nome); b.col = d.col; b.bravura = d.bravura; b.io = i === 0;
      b.mod = modelloBarca(d.col, d.look, b.io ? null : d.nome); scena.add(b.mod.root); b.tScia = 0;
      return b;
    });
    io = barche[0];
    stato = 'conto'; cd = 3.4; semOld = -1; premio = 0;
    camP.set(io.x, 6, io.z - 14); camL.set(io.x, 1, io.z + 8);
    for (const k in tasti) tasti[k] = false; bt.sx = bt.dx = bt.turbo = bt.lascia = false;
    ui.fine.style.display = 'none'; ui.menu.style.display = 'none'; hud.classList.remove('menu');
    BA._atm = nomeAtm;
  }

  /* =====================================================================
     UN FOTOGRAMMA
     ===================================================================== */
  function comandoIo() {
    if (BA._auto) return R().pilota(io, P, BA._auto, barche);   // solo per le prove: guida il computer
    let s = 0;
    if (bt.sx || tasti.arrowleft || tasti.a) s -= 1;
    if (bt.dx || tasti.arrowright || tasti.d) s += 1;
    // sterzo: "sinistra" sullo schermo = verso +x visto da dietro (la camera guarda verso +z, quindi +x e' a sinistra)
    return { sterzo: -s, turbo: bt.turbo || tasti[' '] || tasti.w || tasti.arrowup, lascia: bt.lascia || tasti.s || tasti.arrowdown || tasti.e };
  }
  function eventi(b, ev) {
    for (const e of ev) {
      if (e.tipo === 'boa') {
        const o = P.boe[e.i]; if (o) o.sc = 1;
        spruzza(e.x, 0.6, e.z, 26, 4); schiuma(e.x, e.z, 1.5, 5, 1.4, 0, 0, 0.9);
        if (cerchi) cerchi.tocca(e.x - acqua.position.x, e.z - acqua.position.z, 1.2);
        if (b.io) { messaggio('Boa! 💥'); B.Audio.sfx('boing'); vibra(60); }
      } else if (e.tipo === 'moneta' && b.io) {
        B.Audio.sfx('pop', 0.7); spruzza(e.x, e.y, e.z, 6, 1.5);
        if (e.onda) messaggio('Moneta al volo! ✨');
      } else if (e.tipo === 'carica' && b.io) { messaggio('Turbo pronto! ⚡'); B.Audio.bip(true); }
      else if (e.tipo === 'turbo') { if (b.io) messaggio('TURBO! 🔥'); spruzza(b.x, 0.5, b.z - 2, 14, 3); }
      else if (e.tipo === 'atterra') {
        spruzza(b.x, b.y + 0.2, b.z, 10 + e.forza * 30, 2 + e.forza * 4); schiuma(b.x, b.z, 2, 6, 1.6, 0, 0, 0.9);
        if (cerchi) cerchi.tocca(b.x - acqua.position.x, b.z - acqua.position.z, 0.6 + e.forza);
        if (b.io) { B.Audio.sfx('colpo', 0.5 + e.forza * 0.5); vibra(30); }
      } else if (e.tipo === 'salto' && b.io) messaggio('Salto! 🌊');
      else if (e.tipo === 'urto') { spruzza((e.a.x + e.b.x) / 2, 0.6, (e.a.z + e.b.z) / 2, 10, 2.5); messaggio('Sportellata! 🚤'); B.Audio.sfx('colpo', 0.7); vibra(40); }
      else if (e.tipo === 'riva' && b.io) { spruzza(b.x, 0.4, b.z, 10, 2); B.Audio.sfx('colpo', 0.6); }
      else if (e.tipo === 'arrivo' && b.io) finisci();
      else if (e.tipo === 'cassa') {
        spruzza(e.x, 1, e.z, 12, 2.5); schiuma(e.x, e.z, 1, 3.5, 1, 0, 0, 0.7);
        if (b.io) { B.Audio.sfx('pop', 0.9); messaggio(e.oggetto === 'turbo' ? 'Turbo in più! ⚡' : e.oggetto === 'moneta' ? 'Una moneta 🪙' : e.oggetto === 'mina' ? 'Hai una mina! 💣' : 'Hai le alghe! 🌿'); }
      } else if (e.tipo === 'spinta') {
        spruzza(b.x, 0.5, b.z - 2, 16, 3.5);
        if (b.io) { messaggio('Freccia turbo! 🔥'); B.Audio.bip(true); vibra(25); }
      } else if (e.tipo === 'lascia') {
        spruzza(e.trappola.x, 0.4, e.trappola.z, 8, 1.5); schiuma(e.trappola.x, e.trappola.z, 1, 3, 1, 0, 0, 0.7);
        if (b.io) messaggio(e.trappola.tipo === 'mina' ? 'Mina lasciata! 💣' : 'Alghe lasciate! 🌿');
      } else if (e.tipo === 'mina') {
        spruzza(e.x, 0.6, e.z, 60, 7); schiuma(e.x, e.z, 2, 8, 1.8, 0, 0, 1);
        if (cerchi) cerchi.tocca(e.x - acqua.position.x, e.z - acqua.position.z, 2);
        if (b.io) { messaggio('BOOM! Una mina 💥'); B.Audio.sfx('colpo', 1); vibra(140); }
        else if (e.da === io) { messaggio(b.nome + ' sulla tua mina! 💣'); B.Audio.sfx('colpo', 0.6); }
      } else if (e.tipo === 'alghe') {
        schiuma(b.x, b.z, 1, 3, 0.8, 0, 0, 0.6);
        if (b.io) { messaggio('Alghe! Che fatica 🌿'); B.Audio.sfx('boing', 0.6); vibra(40); }
        else if (e.da === io) messaggio(b.nome + ' nelle tue alghe! 🌿');
      }
    }
  }
  const vibra = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ok */ } };
  let tMsg = 0;
  function messaggio(t) { ui.msg.textContent = t; ui.msg.style.opacity = t ? 1 : 0; tMsg = 1.3; }

  function aggiornaModello(b, dt, t) {
    const m = b.mod, cH = Math.cos(b.h);
    m.root.position.set(b.x, b.y, b.z); m.root.rotation.y = b.h;
    // beccheggio (prua su in velocita' e sulle onde) e rollio (in curva si piega)
    const pend = (R().altezza(P, b.z + 1.5) - R().altezza(P, b.z - 1.5)) / 3;
    const beccheggio = -Math.atan(pend) * 0.9 - b.v / 35 * 0.12 - (b.volo ? clamp(b.vy * 0.03, -0.25, 0.2) : 0);
    m.corpo.rotation.x += (beccheggio - m.corpo.rotation.x) * Math.min(1, dt * 8);
    m.corpo.rotation.z += (-b.sterzo * 0.22 * clamp(b.v / 20, 0, 1) - m.corpo.rotation.z) * Math.min(1, dt * 6);
    m.corpo.position.y = b.volo ? 0 : Math.sin(t * 7 + b.x) * 0.04;
    m.elica.rotation.z += dt * (8 + b.v * 2);
    if (m.av) m.av.aggiorna(dt, 0, t);
    if (m.et) m.et.visible = !io || b.z > io.z - 1;   // il nome di chi e' dietro la camera coprirebbe la vista
    // scia: schiuma che resta dietro, due baffi ai lati della prua
    if (!b.volo && b.v > 4 && b.arrivo == null || (b.arrivo != null && b.v > 6)) {
      b.tScia -= dt;
      if (b.tScia <= 0) {
        b.tScia = 0.045;
        const sx = Math.sin(b.h), lx = cH;
        schiuma(b.x - sx * 2.3, b.z - cH * 2.3, 0.9, 3.2 + b.v * 0.06, 1.7, -sx * 2, -cH * 2, 0.85);
        [-1, 1].forEach(s => schiuma(b.x + lx * s * 0.9 + sx * 0.8, b.z - sx * s * 0.9 + cH * 0.8, 0.5, 1.6, 0.9, lx * s * 3, -sx * s * 3, 0.6));
        if (b.turbo > 0) spruzza(b.x - sx * 2.4, 0.4, b.z - cH * 2.4, 2, 2.5);
      }
    }
  }

  BA.frame = function (dt, t, renderer) {
    dt = Math.min(dt, 0.05);
    const copre = window.UI && window.UI.paginaPiena && window.UI.paginaPiena();
    const asp = renderer.domElement.width / renderer.domElement.height; if (Math.abs(cam.aspect - asp) > 0.001) { cam.aspect = asp; cam.updateProjectionMatrix(); }
    if (copre || !P) return;
    if (stato === 'conto') {
      cd -= dt; const n = Math.ceil(cd - 0.4), sv = cd > 0.4 ? 4 - n : 4;
      ui.grande.style.opacity = 1; ui.grande.textContent = cd > 0.4 ? String(n) : 'VIA!';
      if (sv !== semOld) { semOld = sv; B.Audio.bip(sv === 4); }
      if (cd <= 0.4) { stato = 'corsa'; setTimeout(() => { if (stato !== 'conto') ui.grande.style.opacity = 0; }, 700); }
    }
    if (stato === 'corsa' || stato === 'fine') {
      // a passi piccoli (le regole sono pensate a 1/60 s)
      let resto = dt;
      while (resto > 1e-4) {
        const h = Math.min(resto, 1 / 60); resto -= h;
        barche.forEach(b => eventi(b, R().passo(b, b.io ? (stato === 'fine' ? { sterzo: 0 } : comandoIo()) : R().pilota(b, P, b.bravura, barche), h, P)));
        eventi(io, R().urti(barche).filter(e => e.a === io || e.b === io));
      }
      if (stato === 'fine') tFine += dt;
    }
    if (tMsg > 0) { tMsg -= dt; if (tMsg <= 0) ui.msg.style.opacity = 0; }
    barche.forEach(b => aggiornaModello(b, dt, t));
    anim.forEach(f => f(t, dt));
    if (cerchi) cerchi.passa(dt);
    aggiornaEffetti(dt);
    B.Audio.motoreBarca(stato === 'menu' ? -1 : clamp(io.v / R().K.VTURBO, 0, 1), io.turbo > 0);
    // camera dietro la barca (piu' lontana e bassa quando corre, segue i salti con calma)
    const sx = Math.sin(io.h * 0.5), cz = Math.cos(io.h * 0.5), dist = 9 + io.v * 0.09, alt = 4.2 + io.v * 0.03;
    const ex = r => 1 - Math.exp(-dt * r);
    if (stato === 'menu') {   // nel menu la camera gira piano attorno alla barca ferma al pontile
      const a = 2.4 + Math.sin(t * 0.12) * 0.5; camP.set(io.x + Math.sin(a) * 11, 3.4, io.z - Math.cos(a) * 11 + 2); camL.set(io.x, 1.0, io.z + 1);
    } else {
      _p.set(io.x - sx * dist, Math.max(io.y * 0.6, 0) + alt, io.z - cz * dist);
      camP.lerp(_p, ex(stato === 'fine' ? 1.5 : 6));
      camL.lerp(_s.set(io.x + sx * 8, io.y * 0.5 + 1.2, io.z + cz * 8), ex(8));
    }
    cam.position.copy(camP); cam.lookAt(camL);
    const fv = 60 + clamp(io.v - 20, 0, 20) * 0.6 + (io.turbo > 0 ? 6 : 0); if (Math.abs(fv - cam.fov) > 0.05) { cam.fov += (fv - cam.fov) * ex(4); cam.updateProjectionMatrix(); }
    sole.target.position.set(io.x, 0, io.z); sole.position.set(io.x - 60, 120, io.z + 80);
    // schermata
    const cl = R().classifica(barche);
    ui.pos.textContent = (cl.indexOf(io) + 1) + '°/' + cl.length;
    ui.tempo.textContent = tempo(stato === 'conto' ? 0 : io.arrivo != null ? io.arrivo : io.t);
    ui.monete.textContent = '🪙 ' + io.monete;
    ui.turbo.innerHTML = '⚡'.repeat(io.cariche) + '<span style="opacity:.3">' + '⚡'.repeat(R().K.TURBO_MAX - io.cariche) + '</span>';
    ui.turbo.parentNode.classList.toggle('pieno', io.cariche > 0);
    const og = io.oggetto || ''; if (ui.og.dataset.og !== og) { ui.og.dataset.og = og; ui.og.innerHTML = og ? '<span>' + OGG[og].ico + '</span>LASCIA' : '<span style="opacity:.35">&#x1F4E6;</span>cassa'; ui.og.classList.toggle('pieno', !!og); }
    ui.prog.style.width = clamp(io.z / P.L, 0, 1) * 100 + '%';
    barche.forEach((b, i) => { ui.punti[i].style.left = clamp(b.z / P.L, 0, 1) * 100 + '%'; });
    ui.vel.textContent = Math.round(io.v * 3.6) + ' km/h';
    renderer.render(scena, cam);
  };

  function finisci() {
    if (stato === 'fine') return;
    stato = 'fine'; tFine = 0;
    // si aspetta un attimo che arrivino gli altri (chi non arriva in tempo e' dietro)
    setTimeout(mostraFine, 2200);
  }
  function mostraFine() {
    if (!BA.attivo || stato !== 'fine') return;
    const cl = R().classifica(barche), pos = cl.indexOf(io) + 1, t = io.arrivo, mp = P.mappa;
    const nuovoRec = SAV.rec[mp] == null || t < SAV.rec[mp];
    SAV.partite++; if (pos === 1) SAV.vinte++; SAV.monete += io.monete; if (nuovoRec) SAV.rec[mp] = +t.toFixed(2); salva();
    const molt = (pos === 1 ? 1.6 : pos === 2 ? 1.3 : pos === 3 ? 1.1 : 0.7) * (1 + Math.min(io.monete, 40) / 80);
    premio = B.Eco && B.Eco.premioGioco ? B.Eco.premioGioco('barca', molt) : 0;
    if (B.Miss && B.Miss.ev) { B.Miss.ev('barca'); B.Miss.ev('gioco'); }
    B.Audio.sfx(pos === 1 ? 'vittoria' : 'sconfitta');
    ui.fine.innerHTML = '<h3>' + (pos === 1 ? '&#x1F947; Hai vinto!' : pos === 2 ? '&#x1F948; Secondo posto' : pos === 3 ? '&#x1F949; Terzo posto' : pos + '° posto') + '</h3>' +
      '<div class="r">Tempo ' + tempo(t) + (nuovoRec ? ' &middot; <b>nuovo record!</b>' : ' &middot; record ' + tempo(SAV.rec[mp])) + '</div>' +
      '<div class="r">🪙 ' + io.monete + ' monete &middot; ' + io.colpi + (io.colpi === 1 ? ' boa presa' : ' boe prese') + '</div>' +
      '<ol>' + cl.map(b => '<li' + (b === io ? ' class="io"' : '') + '>' + esc(b.nome) + ' <span>' + (b.arrivo != null ? tempo(b.arrivo) : 'in arrivo') + '</span></li>').join('') + '</ol>' +
      (premio ? '<div class="premio">' + B.Eco.ico + ' +' + B.Eco.fmt(premio) + '</div>' : '') +
      '<button id="bc-ancora">Rigioca</button><button class="s" id="bc-altre">Mappe</button><button class="s" id="bc-via">Esci</button>';
    ui.fine.style.display = 'block';
    ui.fine.querySelector('#bc-ancora').onclick = () => nuovaGara();
    ui.fine.querySelector('#bc-altre').onclick = () => menu();
    ui.fine.querySelector('#bc-via').onclick = () => BA.esci();
  }

  /* =====================================================================
     SCHERMATA (HUD) E COMANDI
     ===================================================================== */
  function creaHud() {
    const st = document.createElement('style');
    st.textContent = `
body.bc-attivo #barra-alto,body.bc-attivo #controlli,body.bc-attivo #btn-contesto,body.bc-attivo #chat,body.bc-attivo #minimappa-box,body.bc-attivo #joy,body.bc-attivo #tabbar{display:none!important}
body.bc-attivo #app{--h-tab:0px;transition:none}
#bc-hud{position:absolute;inset:0;z-index:12;pointer-events:none;font-family:system-ui,sans-serif;color:#fff8e8;display:none}
body.bc-attivo #bc-hud{display:block}
#bc-hud .kb{position:absolute;top:calc(env(safe-area-inset-top,0px) + 12px);padding:7px 13px;border-radius:14px;background:rgba(20,30,50,.7);font-weight:800;font-size:16px;text-shadow:0 1px 2px #000}
#bc-pos{left:12px;font-size:26px!important}
#bc-tempo{left:12px;top:calc(env(safe-area-inset-top,0px) + 62px)!important;font-size:14px!important;font-variant-numeric:tabular-nums}
#bc-mon{left:12px;top:calc(env(safe-area-inset-top,0px) + 100px)!important;font-size:15px!important}
#bc-vel{left:12px;top:calc(env(safe-area-inset-top,0px) + 138px)!important;font-size:13px!important;font-variant-numeric:tabular-nums}
#bc-esci{right:12px;pointer-events:auto;border:0;color:#fff8e8;font:inherit;cursor:pointer}
#bc-barra{position:absolute;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 16px);width:min(46%,340px);height:10px;border-radius:6px;background:rgba(20,30,50,.6);border:2px solid rgba(255,248,232,.6)}
#bc-barra i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:linear-gradient(90deg,#5ad6c4,#ffd36a)}
#bc-barra b{position:absolute;top:-5px;width:14px;height:14px;margin-left:-7px;border-radius:50%;border:2px solid #fff}
#bc-barra b.io{width:18px;height:18px;top:-7px;margin-left:-9px;z-index:2}
#bc-msg{position:absolute;left:0;right:0;top:24%;text-align:center;font-size:28px;font-weight:900;text-shadow:0 3px 0 #0c4a66,0 0 14px #000;opacity:0;transition:opacity .25s}
#bc-grande{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:96px;font-weight:900;text-shadow:0 4px 0 #0c4a66,0 0 18px #000;opacity:0}
#bc-sterzo{position:absolute;left:14px;bottom:22px;display:flex;gap:12px;pointer-events:auto;touch-action:none}
#bc-sterzo button,#bc-tb{width:88px;height:96px;border-radius:30px;border:2px solid rgba(255,248,232,.75);background:rgba(20,30,50,.55);color:#fff8e8;font-size:32px;font-weight:900;touch-action:none;user-select:none;-webkit-user-select:none}
#bc-sterzo button.on{background:rgba(255,211,106,.85);color:#3b2a14}
#bc-tb{position:absolute;right:16px;bottom:22px;width:110px;height:110px;border-radius:50%;font-size:15px;pointer-events:auto;line-height:1.2}
#bc-tb span{display:block;font-size:17px;letter-spacing:1px}
#bc-tb.pieno{background:rgba(255,140,40,.8);box-shadow:0 0 18px rgba(255,180,60,.8)}
#bc-tb.on{transform:scale(.94)}
#bc-og{position:absolute;right:136px;bottom:30px;width:84px;height:84px;border-radius:50%;border:2px solid rgba(255,248,232,.75);background:rgba(20,30,50,.55);color:#fff8e8;font-size:13px;font-weight:900;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;line-height:1.1}
#bc-og span{display:block;font-size:28px}
#bc-og.pieno{background:rgba(214,60,60,.8);box-shadow:0 0 16px rgba(255,120,90,.8)}
#bc-og.on{transform:scale(.94)}
#bc-mappe{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 10px}
#bc-mappe button{margin:0!important;padding:8px 6px!important;font-size:14px!important;background:#3f5a7a!important;color:#fff8e8!important;text-align:left;line-height:1.2}
#bc-mappe button small{display:block;font-weight:600;font-size:11px;opacity:.8}
#bc-mappe button.sc{background:#ffd36a!important;color:#3b2a14!important}
#bc-menu,#bc-fine{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(88%,380px);max-height:92%;overflow-y:auto;background:rgba(14,36,56,.93);border:2px solid #ffd36a;border-radius:22px;padding:14px 16px;pointer-events:auto;text-align:center;display:none}
#bc-menu h3,#bc-fine h3{margin:0 0 8px;font-size:22px;color:#ffe9a8}
#bc-menu p{font-size:14px;line-height:1.4;margin:0 0 10px;text-align:left}
#bc-menu .r,#bc-fine .r{font-size:14px;margin-bottom:6px;opacity:.92}
#bc-fine ol{text-align:left;margin:8px auto;padding-left:26px;max-width:260px;font-size:15px}
#bc-fine li span{float:right;opacity:.8;font-variant-numeric:tabular-nums}
#bc-fine li.io{color:#ffd36a;font-weight:800}
#bc-fine .premio{font-size:16px;font-weight:800;margin:6px 0}
#bc-menu button,#bc-fine button{border:0;border-radius:14px;padding:10px 18px;margin:4px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;background:#ffd36a;color:#3b2a14}
#bc-menu button.s,#bc-fine button.s{background:#3f5a7a;color:#fff8e8}
body.pc #bc-sterzo,body.pc #bc-tb,body.pc #bc-og{display:none}
#bc-hud.menu .kb:not(#bc-esci),#bc-hud.menu #bc-barra,#bc-hud.menu #bc-sterzo,#bc-hud.menu #bc-tb,#bc-hud.menu #bc-og{display:none}`;
    document.head.appendChild(st);
    hud = document.createElement('div'); hud.id = 'bc-hud';
    hud.innerHTML = '<div class="kb" id="bc-pos">1°/4</div><div class="kb" id="bc-tempo">0:00.00</div><div class="kb" id="bc-mon">🪙 0</div><div class="kb" id="bc-vel">0 km/h</div><button class="kb" id="bc-esci">&#x2715; Esci</button>' +
      '<div id="bc-barra"><i></i></div><div id="bc-msg"></div><div id="bc-grande"></div>' +
      '<div id="bc-sterzo"><button id="bc-sx" aria-label="Sinistra">&#x25C0;</button><button id="bc-dx" aria-label="Destra">&#x25B6;</button></div><button id="bc-tb" aria-label="Turbo"><span id="bc-cariche"></span>TURBO</button><button id="bc-og" aria-label="Lascia la trappola"></button>' +
      '<div id="bc-menu"></div><div id="bc-fine"></div>';
    document.getElementById('hud').appendChild(hud);
    ui = { pos: hud.querySelector('#bc-pos'), tempo: hud.querySelector('#bc-tempo'), monete: hud.querySelector('#bc-mon'), vel: hud.querySelector('#bc-vel'), prog: hud.querySelector('#bc-barra i'), msg: hud.querySelector('#bc-msg'), grande: hud.querySelector('#bc-grande'), turbo: hud.querySelector('#bc-cariche'), menu: hud.querySelector('#bc-menu'), fine: hud.querySelector('#bc-fine'), og: hud.querySelector('#bc-og') };
    ui.punti = [COL_IO].concat(RIVALI.map(r => r.col)).map((c, i) => { const b = document.createElement('b'); b.style.background = c; if (!i) b.className = 'io'; hud.querySelector('#bc-barra').appendChild(b); return b; });
    hud.querySelector('#bc-esci').addEventListener('click', () => BA.esci());
    const tieni = (el, k) => {
      const giu = e => { e.preventDefault(); e.stopPropagation(); bt[k] = true; el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } };
      const su = e => { e.preventDefault(); bt[k] = false; el.classList.remove('on'); };
      el.addEventListener('pointerdown', giu); el.addEventListener('pointerup', su); el.addEventListener('pointercancel', su); el.addEventListener('lostpointercapture', su);
    };
    tieni(hud.querySelector('#bc-sx'), 'sx'); tieni(hud.querySelector('#bc-dx'), 'dx'); tieni(hud.querySelector('#bc-tb'), 'turbo'); tieni(ui.og, 'lascia');
    if (B.Tasti) B.Tasti.applica('barca');
    window.addEventListener('keydown', e => { if (!BA.attivo) return; const k = e.key.toLowerCase(); tasti[k] = true; if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault(); });
    window.addEventListener('keyup', e => { tasti[e.key.toLowerCase()] = false; });
  }
  function menu() {
    stato = 'menu'; hud.classList.add('menu');
    ui.fine.style.display = 'none';
    ui.menu.innerHTML = '<h3>&#x1F6A4; Corsa in barca</h3>' +
      '<p>Corri contro Lampo, Biscotto e Saetta. La barca va da sola: tu sterzi.</p>' +
      '<p>&#x1F534; Le <b>boe</b> ti fermano di colpo. &#x1FA99; Ogni 5 <b>monete</b> un <b>turbo</b>, e le <b>frecce arancioni</b> sull\'acqua ti lanciano subito. &#x1F4E6; Le <b>casse</b> danno un turbo, una <b>mina</b> &#x1F4A3; o le <b>alghe</b> &#x1F33F;: lasciale dietro per chi ti insegue. &#x1F30A; Sulle <b>onde lunghe</b> si salta.</p>' +
      '<p style="opacity:.85">' + (B.touch ? 'Tasti &#x25C0; &#x25B6; a sinistra per sterzare, TURBO e LASCIA a destra.' : '<b>Frecce</b> o <b>A</b>/<b>D</b> per sterzare, <b>spazio</b> per il turbo, <b>S</b> o <b>freccia giù</b> per lasciare la trappola.') + '</p>' +
      '<div id="bc-mappe">' + Object.keys(R().MAPPE).map(k => '<button data-m="' + k + '"' + (k === SAV.mappa ? ' class="sc"' : '') + '>' + esc(R().MAPPE[k].nome) + '<small>' + (SAV.rec[k] != null ? 'record ' + tempo(SAV.rec[k]) : esc(R().MAPPE[k].testo)) + '</small></button>').join('') + '</div>' +
      '<div class="r">' + (SAV.partite ? 'Vittorie ' + SAV.vinte + ' su ' + SAV.partite : 'Prima corsa: buona fortuna!') + '</div>' +
      '<button id="bc-parti">Via!</button><button class="s" id="bc-no">Esci</button>';
    ui.menu.style.display = 'block';
    ui.menu.querySelectorAll('#bc-mappe button').forEach(el => { el.onclick = () => { SAV.mappa = el.dataset.m; salva(); ui.menu.querySelectorAll('#bc-mappe button').forEach(x => x.classList.toggle('sc', x === el)); }; });
    ui.menu.querySelector('#bc-parti').onclick = () => nuovaGara();
    ui.menu.querySelector('#bc-no').onclick = () => BA.esci();
    if (B.Tasti) ui.menu.insertBefore(B.Tasti.bottone('barca', '✥ Sposta i tasti', 's'), ui.menu.querySelector('#bc-no'));
  }

  // tasti spostabili (B.Tasti): sterzo, turbo, trappola, esci e percorso; anche in anteprima dalle Impostazioni, senza aprire il gioco
  if (B.Tasti) {
    let eraMenu = false, menuPrima = '';
    B.Tasti.registra('barca', {
      nome: 'Corsa in barca', orizz: true,
      tasti: [{ k: 'sx', sel: '#bc-sx', nome: 'Sinistra' }, { k: 'dx', sel: '#bc-dx', nome: 'Destra' }, { k: 'tb', sel: '#bc-tb', nome: 'Turbo' },
        { k: 'og', sel: '#bc-og', nome: 'Trappola' }, { k: 'esci', sel: '#bc-esci', nome: 'Esci' }, { k: 'barra', sel: '#bc-barra', nome: 'Percorso' }],
      anteprima(on) { if (on && !pronto) { creaHud(); pronto = true; } if (!BA.attivo) document.body.classList.toggle('bc-attivo', on); },
      prepara(on) {
        if (!hud) return;
        if (on) { eraMenu = hud.classList.contains('menu'); hud.classList.remove('menu'); menuPrima = ui.menu.style.display; ui.menu.style.display = 'none'; }
        else { if (eraMenu) hud.classList.add('menu'); ui.menu.style.display = menuPrima; }
      }
    });
  }
  BA.avvia = function () {
    if (!window.B3.app || !R()) return;
    if (!scena) costruisciScena();
    if (!pronto) { creaHud(); pronto = true; }
    BA.attivo = true; document.body.classList.add('bc-attivo'); try { document.getElementById('toast').classList.remove('visibile'); } catch (e) { /* ok */ }
    if (B.app.joy) B.app.joy.x = B.app.joy.y = 0;
    try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { /* ok */ }
    B.orienta(true);
    // dietro al menu si vede gia' il lago (una gara di prova ferma)
    if (!P) { costruisciPercorso(1, SAV.mappa); atmosfera(); barche = []; const b = R().nuovaBarca(P, 1.5, 'Tu'); b.io = true; b.mod = modelloBarca(COL_IO, B.app.io && B.app.io.av ? B.app.io.av.look : {}); scena.add(b.mod.root); b.tScia = 0; barche = [b]; io = b; camP.set(b.x - 6, 5, b.z - 12); camL.set(b.x, 1, b.z + 6); }
    else atmosfera();
    menu();
  };
  BA.esci = function () {
    BA.attivo = false; stato = 'menu'; B.Audio.motoreBarca(-1); document.body.classList.remove('bc-attivo');
    if (ui.fine) ui.fine.style.display = 'none'; if (ui.menu) ui.menu.style.display = 'none'; if (ui.grande) ui.grande.style.opacity = 0;
    for (const k in tasti) tasti[k] = false; bt.sx = bt.dx = bt.turbo = bt.lascia = false;
    if (B.app && B.app.joy) B.app.joy.x = B.app.joy.y = 0;
    try { screen.orientation.unlock(); } catch (e) { /* ok */ } B.orienta(false);
  };
  // per le prove dal browser
  BA._s = () => ({ stato, io: io && { x: io.x, y: io.y, z: io.z, v: io.v, monete: io.monete, colpi: io.colpi, arrivo: io.arrivo, volo: io.volo }, barche: barche.map(b => ({ nome: b.nome, z: b.z, arrivo: b.arrivo })), P });
  BA._via = () => { cd = 0.39; };
  BA._gara = m => nuovaGara(m);
  BA._scena = () => scena;
  BA._tasti = tasti; BA._bt = bt;
  BA._cam = (p, l) => { camP.copy(p); camL.copy(l); };
  BA._io = () => io;
  BA.modello = modelloBarca;   // la barchetta nella vasca della Sala Giochi
  B.Barca = BA;
})();
