/* =====================================================================
   THE BORG - FRONTE DELLA COMETA
   Sparatutto a squadre in prima persona, nella Sala Giochi. Milizia della
   Cometa (blu) contro Predoni del Cratere (rossi). Quattro modalita':
     Scontro a squadre, Dominio dei Lampioni, Il Sigillo, Ultima Luce.
   Da soli contro i bot (Recluta, Veterano, Elite) oppure online con gli
   amici (squadre di sole persone, come al paintball).
   Le regole sono in regole.js, le mappe in scenario.js, le armi in armi.js.
   Comandi: quelli condivisi degli sparatutto (comandi-fps.js).
   Non e' cruento: chi viene eliminato "si spegne" in scintille di luce.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, PI = Math.PI, RG = B.FronteRegole, CF = B.ComandiFPS, AR = B.FronteArmi, SN = AR.suoni, FX = B.FronteEffetti, FS = B.FronteSoldato;
  if (!RG || !CF || !AR) return;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const angDiff = (a, b) => ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const F = { attivo: false }; B.Fronte = F;
  // Zona Nova (il battle royale futuristico) gira su questo stesso motore: variante = 'nova' (nova.js, armi-nova.js, scenario-nova.js)
  const NV = B.FronteNova;
  let variante = 'fronte';
  const selN = { dim: 3, liv: 1, classe: 'lince' }, statN = { xp: 0, partite: 0, vittorie: 0, elim: 0, morti: 0, primi: 0 };
  try { Object.assign(selN, JSON.parse(localStorage.getItem('theborg.nova') || '{}')); Object.assign(statN, JSON.parse(localStorage.getItem('theborg.nova.stat') || '{}')); } catch (e) { }
  const salvaSelN = () => { try { localStorage.setItem('theborg.nova', JSON.stringify(selN)); } catch (e) { } };
  const salvaStatN = () => { try { localStorage.setItem('theborg.nova.stat', JSON.stringify(statN)); } catch (e) { } };

  /* ---------- scelte e statistiche salvate sul telefono ---------- */
  const sel = { modo: 'scontro', mappa: 'caso', n: 4, liv: 1, classe: 0 };
  const stat = { xp: 0, partite: 0, vittorie: 0, elim: 0, morti: 0, primi: 0 };
  try { Object.assign(sel, JSON.parse(localStorage.getItem('theborg.fronte') || '{}')); Object.assign(stat, JSON.parse(localStorage.getItem('theborg.fronte.stat') || '{}')); } catch (e) { }
  const salvaSel = () => { try { localStorage.setItem('theborg.fronte', JSON.stringify(sel)); } catch (e) { } };
  const salvaStat = () => { try { localStorage.setItem('theborg.fronte.stat', JSON.stringify(stat)); } catch (e) { } };

  const VEL = 5.0, RAGGIO = 0.38, GITTATA = 160;

  /* ---------- stato della partita ---------- */
  let scena = null, camFps = null, scen = null, fx = null, ombre = null, mp = null, lista = [], grid = null, mini = null, fis = null, postiBot = [];
  let stato = 'menu', tStato = 0, tGara = 0, modo = RG.MODALITA.scontro, soldati = [], io = null, punti = [0, 0], limite = 0;
  let lampioni = [], sig = null, round = 0, vinti = [0, 0], cerchi = null, bottino = [], gufo = [0, 0], fineInfo = null, nPartita = 0;
  let C = null, corpo = null, vista = null, mirK = 0, tCambio = 0, tCalcio = 0, scossa = 0, tColpo = 0, tFlash = 0, azione = null, spettaI = 0, tZonaDanno = 0;
  const granate = [], effetti = [], serieIo = [];
  let semOld = -1, ui = {}, hud = null, pronto = false;
  // Zona Nova: la rotta della nave, quanto e' passato da quando e' partita, la sua grafica
  let nave = null, tNave = 0, naveMesh = null, mappaAperta = false;
  let K = null;   // Zona Nova: abilita' delle classi, segnalazioni, numeri di danno (nova-abilita.js)
  const NK = B.NovaClassi;
  const nova = () => !!(modo && modo.id === 'nova'), br = () => !!(modo && (modo.id === 'ultima' || modo.id === 'nova'));
  const zonaOra = () => nova() ? NV.zona(cerchi, tGara) : RG.zona(cerchi, tGara);

  /* ---------- scena e mappa ---------- */
  function preparaMappa(mappa) {
    liberaScena();
    scena = new T.Scene(); mp = mappa; lista = RG.strutture(mp);
    scen = B.FronteScenario.costruisci(scena, mp);
    grid = RG.griglia(mp, mp.passoGriglia || (mp.piani ? 0.5 : mp.id === 'ultima' ? 1.5 : 1), 0.45);
    fis = { lista, scal: RG.scalette(mp), AX: mp.AX, AZ: mp.AZ, r: RAGGIO };
    // dove possono andare i bot (sui piani alti e sui tetti compresi): i posti che si raggiungono da dove si nasce
    postiBot = [];
    if (mp.piani) { const vis = RG.raggiungibili(grid, [0, 1].flatMap(t => RG.rinascite(mp, t).map(p => RG.postoVicino(grid, p)))); for (let k = 0; k < grid.N; k++) if (vis[k]) postiBot.push(k); }
    mini = scen.minimappa(512);
    camFps = new T.PerspectiveCamera(75, 2, 0.05, mp.id === 'nova' ? 900 : mp.grande ? 520 : 420); camFps.rotation.order = 'YXZ'; scena.add(camFps);
    vista = { g: new T.Group(), m: null, id: '', fatte: {}, oy: 0, op: 0, yaw: 0, pitch: 0 }; camFps.add(vista.g);
    vista.luce = new T.PointLight(0xffd59a, 0, 6); camFps.add(vista.luce); vista.luce.position.set(0.2, -0.1, -0.8);
    ombre = FS.ombre(scena, 24);
    fx = FX.crea(scena); vista.lampo = fx.lampoArma();   // fiammate, scie, colpi sui muri, esplosioni: una chiamata sola
  }
  // libera la memoria grafica della mappa di prima (geometrie e materiali condivisi si ricaricano da soli se servono ancora)
  const butta = sc => sc.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (B.eCache && B.eCache(x)) return; if (x.map) x.map.dispose(); x.dispose(); }); });
  function liberaScena() {
    if (K) { K.libera(); K = null; }
    soldati.forEach(s => togliAvatar(s)); soldati = []; granate.length = 0; effetti.length = 0; liberaFolla();
    if (fx) { fx.libera(); fx = null; }
    if (scena) butta(scena);
    if (scen && scen.libera) scen.libera();   // texture del terreno e del cielo
    scena = null; scen = null;
  }
  /* ---------- effetti: li fa effetti.js (una sola maglia); qui restano solo le serie (pioggia, cometa, gufo) ---------- */
  const scintille = (x, y, z, n, col) => fx.scintille(x, y, z, n, col), botto = (x, y, z, r) => fx.botto(x, y, z, r);
  function aggEffetti(dt) {
    fx.aggiorna(dt, camFps);
    for (let i = effetti.length - 1; i >= 0; i--) if (effetti[i](dt) === false) effetti.splice(i, 1);
  }

  /* ---------- soldati ---------- */
  const nemici = (a, b) => a !== b && a.team !== b.team;
  function nuovoSoldato(o) {
    const s = Object.assign({ x: 0, z: 0, y: 0, vy: 0, yaw: 0, pitch: 0, vel: 0, alt: 1.8, occhi: 1.55, vivo: false, hp: RG.VITA, scudo: 0, armi: [], ai: 0, serie: 0, elim: 0, morti: 0, assist: 0, testa: 0, obb: 0, tDanno: 9, tMorte: 0, tRadar: 0, danniDa: {}, granate: 2, cade: false, via: null, vi: 0, tVia: 0, tLato: 0, lato: 1, tVede: 0, reaz: 0, bloc: 0 }, o);
    if (!s.io && o.conAvatar !== false) creaAvatar(s);
    return s;
  }
  // in campo ci sono gli abitanti del borgo cosi' come sono (pelle, capelli e vestiti di chi gioca), con elmetto, giubbetto e arma.
  // (soldato.js, i soldati "veri", resta spento: si accende solo con F.soldatiVeri = true)
  function creaAvatar(s) {
    const tm = modo.squadre ? RG.SQUADRE[s.team] : null, colSq = tm ? tm.colore : nova() ? NV.COLORI[s.team % NV.COLORI.length] : '#c9b07a';
    if (F.soldatiVeri) {
      const av = FS.crea({ look: s.look, squadra: tm, arma: s.armi[0] ? s.armi[0].id : 'm4a1' }); scena.add(av.root); s.av = av; s.gun = null; s.gunId = s.armi[0] ? s.armi[0].id : 'm4a1';
      if (tm && io && s.team === io.team && !s.io) { s.et = B.etichetta(s.nome, { sfondo: tm.scuro, colore: '#fff', altezza: 0.19 }); s.et.position.y = 2.04; av.root.add(s.et); }
      return;
    }
    const av = B.unisciAvatar(B.creaAvatar(s.look || {})); av.root.scale.setScalar(0.9); scena.add(av.root);
    // elmetto con la fascia della squadra (una maglia sola) e giubbetto con spalline e toppa della squadra (un'altra)
    const P3 = (geo, c, x, y, z) => { const m = new T.Mesh(geo, { color: new T.Color(c) }); m.position.set(x, y, z); return m; }, matV = B.M('#ffffff', { vertexColors: true });
    const el = P3(new T.SphereGeometry(0.5, 16, 10, 0, PI * 2, 0, PI * 0.52), '#5f6650', 0, 0.06, -0.01); el.scale.set(1.04, 0.92, 1.06);
    const fa = P3(new T.TorusGeometry(0.5, 0.045, 6, 24), colSq, 0, 0.1, 0); fa.rotation.x = PI / 2; fa.scale.set(1.04, 1.06, 1);
    av.testa.add(new T.Mesh(AR.fondi([el, fa]), matV));
    const gi = [P3(new T.BoxGeometry(0.56, 0.36, 0.46), '#4f5644', 0, 0.27, 0), P3(new T.BoxGeometry(0.18, 0.09, 0.02), colSq, -0.14, 0.36, 0.235), P3(new T.BoxGeometry(0.3, 0.13, 0.05), '#3f4537', 0, 0.2, 0.245)];
    [-1, 1].forEach(k => gi.push(P3(new T.BoxGeometry(0.1, 0.05, 0.4), colSq, k * 0.2, 0.47, 0)));
    av.parti.busto.add(new T.Mesh(AR.fondi(gi), matV)); [el, fa].concat(gi).forEach(m => m.geometry.dispose());
    const gun = AR.sagoma(s.armi[0] ? s.armi[0].id : 'm4a1'); posaArma(gun); av.parti.busto.add(gun);
    s.av = av; s.gun = gun; s.gunId = s.armi[0] ? s.armi[0].id : 'm4a1';
    if (tm && io && s.team === io.team && !s.io) { s.et = B.etichetta(s.nome, { sfondo: tm.scuro, colore: '#fff', altezza: 0.32 }); s.et.position.y = 2.45; av.root.add(s.et); }
    if (nova() && io && s.team === io.team && !s.io) { s.et = B.etichetta(s.nome, { sfondo: '#0b3a4a', colore: '#bff6ff', altezza: 0.32 }); s.et.position.y = 2.45; av.root.add(s.et); }
  }
  // l'arma degli altri: imbracciata davanti al petto, tra le due manine (il davanti dell'arma e' -z, l'abitante guarda +z)
  function posaArma(gun) { gun.rotation.y = PI; gun.position.set(-0.13, 0.33, 0.3); gun.scale.setScalar(1.05); }
  function togliAvatar(s) { if (!s.av) return; if (scena) scena.remove(s.av.root); if (s.av.vero) { s.av.libera(); if (s.et) { if (s.et.material.map) s.et.material.map.dispose(); s.et.material.dispose(); } } else B.liberaAvatar(s.av); s.av = null; s.et = null; }
  function armaDi(id, rar) { const d = Object.assign({}, RG.ARMI[id]); return { id, rar: rar || 0, arma: CF.arma(d) }; }
  function equipaggia(s, classe) {
    const c = RG.CLASSI[clamp(classe | 0, 0, RG.CLASSI.length - 1)];
    if (s.bot && !s.pr) { s.pr = c.primarie[Math.floor(Math.random() * c.primarie.length)]; s.se = RG.SECONDARIE[Math.floor(Math.random() * RG.SECONDARIE.length)]; }
    s.classe = classe; s.armi = (s.io ? scelteDi(classe) : RG.armiClasse(classe, s.pr, s.se)).map(id => armaDi(id, 0)); s.ai = 0; s.granate = 2;
    cambiaSagoma(s);
  }
  function cambiaSagoma(s) {
    if (!s.av) return; const id = s.armi[s.ai] ? s.armi[s.ai].id : 'm9'; if (id === s.gunId) return;
    if (s.av.vero) { s.av.arma(id); s.gunId = id; return; }
    s.av.parti.busto.remove(s.gun); s.gun = AR.sagoma(id); posaArma(s.gun); s.av.parti.busto.add(s.gun); s.gunId = id;
  }
  // camminare, gradini, salti, cadute e scalette: la fisica e' nelle regole (uguale per me e per i bot)
  /* ---------- arrampicarsi sui bordi (Zona Nova): davanti c'e' un muro, la sua cima e' tra 0,5 e 2 m sopra i piedi
     e sopra c'e' posto per stare in piedi: ci si tira su in un attimo, prima in alto e poi in avanti (niente scatti) ---------- */
  function provaAppiglio(s, dx, dz) {
    if (s.scala || (s.vy || 0) > 3) return false;
    if (RG.liberoIn(lista, mp.AX, mp.AZ, s.x + dx * 0.55, s.z + dz * 0.55, 0.3, s.y, 1.8)) return false;   // davanti non c'e' niente
    for (const av of [0.8, 1.05]) {
      const px = s.x + dx * av, pz = s.z + dz * av, top = RG.suolo(lista, px, pz, s.y + 2.0 - RG.FIS.passo, 0.3), h = top - s.y;
      if (h < 0.5 || h > 2.0) continue;
      if (!RG.liberoIn(lista, mp.AX, mp.AZ, px, pz, RAGGIO, top, 1.8) || RG.soffitto(lista, px, pz, top) < top + 1.8 || RG.soffitto(lista, s.x, s.z, s.y) < top + 1.7) continue;
      s.appiglio = { t: 0, T: 0.26 + h * 0.14, x0: s.x, y0: s.y, z0: s.z, x1: px, y1: top, z1: pz }; s.vy = 0;
      if (s.io && SN.appiglio) SN.appiglio();
      return true;
    }
    return false;
  }
  const liscio = q => q * q * (3 - 2 * q);
  function appiglio(s, dt) {
    const a = s.appiglio; a.t += dt; const k = Math.min(1, a.t / a.T), ky = liscio(Math.min(1, k / 0.6)), kx = liscio(clamp((k - 0.45) / 0.55, 0, 1));
    s.y = a.y0 + (a.y1 - a.y0) * ky; s.x = a.x0 + (a.x1 - a.x0) * kx; s.z = a.z0 + (a.z1 - a.z0) * kx; s.vel = 0;
    if (k >= 1) { s.appiglio = null; s.y = a.y1; s.vy = 0; s.aTerra = true; }
  }
  function corpoFisico(s, vx, vz, salta, dt) { const f = RG.passoFisico(fis, s, { vx, vz, salta }, dt); s.aTerra = f.aTerra; return f.mosso; }
  // caduta dal cielo di Ultima Luce: si scende dritti fino al primo piano sotto i piedi
  function scendiDalCielo(s, dt) { const g = RG.suolo(lista, s.x, s.z, s.y); s.y = Math.max(g, s.y - dt * 8); if (s.y <= g) { s.cade = false; s.vy = 0; } }
  const occhio = s => ({ x: s.x, y: s.y + s.occhi, z: s.z });
  const petto = s => ({ x: s.x, y: s.y + s.alt * 0.62, z: s.z });
  /* altezza da far vedere: per le regole i gradini salgono a scatti di 30 cm, la camera e i pupazzetti
     li seguono morbidi (come una rampa). Le regole (colpi, collisioni) restano su s.y. */
  function yVista(s, dt) {
    if (nova() && inAria(s)) { s.yv = s.y; return s.y; }   // in volo (nave, planata, pedana, teleferica) la quota cambia gia' liscia
    const d = s.yv === undefined ? 0 : s.y - s.yv;
    if (s.yv === undefined || Math.abs(d) > 1.5 || !(dt > 0)) s.yv = s.y;
    else s.yv += d * (1 - Math.exp(-dt * (s.aTerra === false ? 30 : 16)));
    return s.yv;
  }

  /* ---------- nascere ---------- */
  function lato(s) { return modo.id === 'sigillo' ? (s.team === attaccanti() ? 0 : 1) : s.team; }
  function puntoRinascita(s) {
    const l = RG.rinascite(mp, lato(s)), nem = soldati.filter(q => q.vivo && nemici(s, q));
    let best = l[0], bv = -1;
    l.forEach(p => { const d = nem.length ? Math.min(...nem.map(q => Math.hypot(q.x - p.x, q.z - p.z))) : 50, occ = soldati.some(q => q !== s && q.vivo && Math.hypot(q.x - p.x, q.z - p.z) < 1.2); const v = d + Math.random() * 6 - (occ ? 30 : 0); if (v > bv) { bv = v; best = p; } });
    return best;
  }
  function nasci(s, p) {
    p = p || puntoRinascita(s);
    s.x = p.x; s.z = p.z; s.yaw = p.yaw; s.pitch = 0; s.y = p.y || 0; s.yv = undefined; s.vy = 0; s.scala = null; s.aTerra = true; s.vivo = true; s.hp = RG.VITA; s.tDanno = 9; s.serie = 0; s.danniDa = {}; s.via = null; s.cade = false; s.alt = 1.8; s.occhi = 1.55; s.nave = false; s.volo = null; s.fune = null;
    if (s.classeNuova !== undefined) { s.classe = s.classeNuova; s.classeNuova = undefined; }
    if (!br()) equipaggia(s, s.classe);
    s.armi.forEach(a => { a.arma.cur = a.arma.def.cap; a.arma.ris = a.arma.def.ris; a.arma.annulla(); });
    if (s.av) { s.av.root.visible = true; s.av.root.rotation.x = 0; s.av.root.position.set(s.x, 0, s.z); s.morto = 0; }
    if (s.io) { if (corpo) corpo.alt = 1.62; if (C) C.alzati(); mirK = 0; aggVista(true); }
  }

  /* ---------- sparare ---------- */
  const nSpari = { n: 0 }, mieiSpari = [], mieMorti = [], mieGranate = [], mieAzioni = [], mieiPresi = [];
  function spara(s, dirYaw, dirPitch, w, disp, remoto) {
    const def = RG.ARMI[w.id], o = occhio(s), pall = def.pallini || 1, colpiti = new Map();
    const bersagli = soldati.filter(q => q.vivo && nemici(s, q));
    // la bocca dell'arma: per me davanti alla camera, per gli altri davanti al petto
    const bx = o.x + Math.sin(s.yaw) * 0.6 - Math.cos(s.yaw) * (s.io ? 0.16 : 0.2), by = o.y - (s.io ? 0.15 : 0.3), bz = o.z + Math.cos(s.yaw) * 0.6 + Math.sin(s.yaw) * (s.io ? 0.16 : 0.2);
    for (let k = 0; k < pall; k++) {
      const cono = def.pallini ? def.cono : 0, sy = dirYaw + (Math.random() - 0.5) * 2 * (disp + cono), sp = dirPitch + (Math.random() - 0.5) * 2 * (disp + cono) * 0.8;
      const d = RG.direzione(sy, sp); let h = RG.colpo(lista, o, d, GITTATA, bersagli), scudo = null;
      if (K) { const bl = K.blocca(o, d, h.t); if (bl) { if (!remoto) bl.colpisci(RG.danno(w.id, bl.t, false, w.rar)); h = { t: bl.t, chi: null, muro: false }; scudo = bl; } }
      // solo per l'occhio: il colpo che non trova niente si ferma a terra (polvere e segno), le regole non cambiano
      let tt = h.t, suolo = false; if (!h.chi && d.y < -0.001) { const tg = (o.y - 0.02) / -d.y; if (tg < tt) { tt = tg; suolo = true; } }
      const ex = o.x + d.x * tt, ey = o.y + d.y * tt, ez = o.z + d.z * tt;
      if (k < 3 && (!s.io || Math.random() < 0.7)) fx.scia(bx, by, bz, ex, ey, ez, def.forte || !/^(leggero|pistola|sciame)$/.test(def.suono), def.scia);
      if (h.chi) { const c = colpiti.get(h.chi) || { d: 0, testa: false }; c.d += RG.danno(w.id, h.t, h.testa, w.rar); c.testa = c.testa || h.testa; colpiti.set(h.chi, c); if (k < 2) fx.impatto(ex, ey, ez, -d.x, -d.y, -d.z, 'soldato'); }
      else if (scudo && k < 3) scintille(ex, ey, ez, 3, '#b9ffd0');
      else if ((h.muro || suolo) && k < 5) { const q = FX.superficie(lista, mp, ex, ey, ez, d.x, d.y, d.z); fx.impatto(ex, ey, ez, q.nx, q.ny, q.nz, q.sup); }
    }
    const dv = RG.direzione(dirYaw, dirPitch);
    if (!s.io) fx.lampo(bx, by, bz, dv.x, dv.y, dv.z, def.scia);
    // il bossolo salta fuori a destra dell'arma (solo se sono vicino)
    if (!def.nova && (s.io || (io && Math.hypot(s.x - io.x, s.z - io.z) < 28))) { const rx = -Math.cos(s.yaw), rz = Math.sin(s.yaw); fx.bossolo(bx - dv.x * 0.25 + rx * 0.04, by + 0.02, bz - dv.z * 0.25 + rz * 0.04, rx * rnd(1.6, 2.6) - dv.x * 0.5, rnd(1.4, 2.4), rz * rnd(1.6, 2.6) - dv.z * 0.5); }
    s.tRadar = /^(leggero|pistola)$/.test(def.suono) && def.cap > 20 ? 1.2 : 2;   // chi spara compare sul radar degli avversari
    // il suono: forte per me, piu' piano e smorzato da lontano
    if (s.io) SN.sparo(def.suono, 0.9);
    else if (io) { const dx = s.x - io.x, dz = s.z - io.z, dist = Math.hypot(dx, dz), rel = angDiff(io.yaw, Math.atan2(dx, dz)); SN.sparo(def.suono, clamp(1.1 - dist / 70, 0, 0.8), -Math.sin(rel) * 0.8, dist > 25); }
    colpiti.forEach((c, v) => colpisci(v, c.d, s, c.testa, w.id));
    // online: mando i miei spari, gli amici li rifanno sul loro telefono
    if (s.io && gara && !remoto) { nSpari.n++; mieiSpari.push([nSpari.n, +s.x.toFixed(2), +(s.y + s.occhi).toFixed(2), +s.z.toFixed(2), +dirYaw.toFixed(4), +dirPitch.toFixed(4), w.id, w.rar, +disp.toFixed(4)]); if (mieiSpari.length > 10) mieiSpari.shift(); }
  }
  function colpisci(v, dmg, da, testa, arma) {
    if (!v.vivo || dmg <= 0) return;
    if (da.io) segnaColpo(testa);
    if (v.remoto) return;                                   // online: decide il telefono di chi viene colpito
    if (gara && v.io && !da.remoto && da !== io) return;
    // Zona Nova da 100: gli scontri tra bot lontani da me (oltre 120 m) vanno piu' piano, cosi' la partita dura 15-20 minuti
    // come con persone vere (che si nascondono, raccolgono, aspettano) e non si svuota la mappa nel primo minuto (oltre 80 m: un terzo del danno)
    if (nova() && da.bot && v.bot && io && Math.min(Math.hypot(da.x - io.x, da.z - io.z), Math.hypot(v.x - io.x, v.z - io.z)) > 80) dmg *= 0.35;
    if (K) dmg = K.danno(v, dmg, testa, da);
    let dS = 0, rotto = false;
    if (v.scudo > 0) { const a = Math.min(v.scudo, dmg); dS = a; v.scudo -= a; dmg -= a; if (v.scudo <= 0 && nova()) { rotto = true; if (da.io) SN.scudoRotto(); if (v.io) { SN.scudoRotto(); annuncio('Scudo rotto', 'cattivo'); } } }
    const dV = Math.min(Math.max(0, v.hp), dmg);
    v.hp -= dmg; v.tDanno = 0; v.danniDa[da.id] = tGara;
    if (K && da.io && v !== da) K.colpo(v, dS, dV, testa, rotto, v.hp <= 0);
    if (v.cura && v.bot) v.cura = null;   // chi viene colpito smette di curarsi
    if (v.io) { mostraDanno(da); SN.ferito(); if (C) C.vibra(25); scossa = Math.min(1, scossa + dmg / 60); }
    if (v.bot && da !== v) { v.minaccia = da; v.tMinaccia = 3; }
    if (v.hp <= 0) elimina(v, da, testa, arma);
  }
  function elimina(v, da, testa, arma) {
    if (!v.vivo) return;
    v.vivo = false; v.hp = 0; v.morti++; v.causa = arma || (da && da !== v ? 'arma' : 'altro'); v.tFine = tGara; v.serie = 0; v.tMorte = modo.rinascita || 0; v.morto = 0.001;
    if (v.av) scintille(v.x, v.y, v.z, 12, modo.squadre ? RG.SQUADRE[v.team].colore : '#fff1b0');
    if (sig && sig.chi === v) { sig.chi = null; sig.x = v.x; sig.z = v.z; sig.aTerra = true; }
    if (modo.id === 'ultima') { v.posto = soldati.filter(q => q.vivo).length + 1; lasciaCadere(v); }
    if (nova()) { v.nave = false; v.cade = false; v.volo = null; v.fune = null; lasciaCadere(v); if (!soldati.some(q => q.vivo && q.team === v.team)) { const p = NV.postoSquadra(soldati); soldati.forEach(q => { if (q.team === v.team) q.posto = p; }); if (io && v.team !== io.team) annuncio('Squadra eliminata · ne restano ' + NV.squadreVive(soldati), 'buono'); } }
    const contro = da && da !== v && nemici(da, v);
    if (contro) {
      const prima = da.serie; da.elim++; da.serie++; if (testa) da.testa++; if (nova() && NK && da.classe_n) NK.eliminazione(da);
      if (modo.id === 'scontro' && (!gara || capo())) punti[da.team]++;
      if (da.io) { xp(RG.XP.elimina + (testa ? RG.XP.testa : 0), testa ? 'Colpo alla testa' : 'Eliminazione'); SN.elimina(); if (!nova()) serieOttenute(prima, da.serie); }
      else if (da.bot && !nova()) RG.serieNuove(prima, da.serie).forEach(sr => { if (sr.id !== 'cometa') usaSerie(da, sr.id); });
    }
    Object.keys(v.danniDa).forEach(id => { const a = soldati.find(q => q.id === id); if (a && a !== da && a !== v && tGara - v.danniDa[id] < 8 && nemici(a, v)) { a.assist++; if (a.io) xp(RG.XP.assist, 'Aiuto'); } });
    feed(da && da !== v ? da : null, v, arma, testa);
    if (v.io) { mortoIo(da, testa, arma); if (gara) { mieMorti.push([++nSpari.n, da && da !== v ? da.id : '', testa ? 1 : 0, arma || '']); if (mieMorti.length > 4) mieMorti.shift(); } }
  }

  /* ---------- granate e serie di eliminazioni ---------- */
  function lancia(s, remota) {
    if (s.granate <= 0 && !remota) return; if (!remota) s.granate--;
    const d = RG.direzione(s.yaw, s.pitch + 0.25), o = occhio(s);
    const g = { x: o.x + d.x * 0.5, y: o.y, z: o.z + d.z * 0.5, vx: d.x * 15, vy: d.y * 15 + 2, vz: d.z * 15, t: 0, da: s };
    if (remota) Object.assign(g, remota);
    const m = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), B.M('#3d4a32')); scena.add(m); g.m = m; granate.push(g);
    if (s.io) { SN.lancio(); if (gara) { mieGranate.push([++nSpari.n, +g.x.toFixed(2), +g.y.toFixed(2), +g.z.toFixed(2), +g.vx.toFixed(2), +g.vy.toFixed(2), +g.vz.toFixed(2)]); if (mieGranate.length > 3) mieGranate.shift(); } }
  }
  // Zona Nova: le granate delle abilita' (la Carica di Brace): miccia, raggio, danno e colore propri
  const matCarica = {};
  function granataNova(s, o) {
    const d = RG.direzione(s.yaw, (s.pitch || 0) + 0.2), oc = occhio(s), v = o.vel || 15;
    const g = { x: oc.x + d.x * 0.5, y: oc.y, z: oc.z + d.z * 0.5, vx: d.x * v, vy: d.y * v + 2, vz: d.z * v, t: 0, da: s, miccia: o.miccia, r: o.r, danno: o.danno, arma: o.arma };
    const col = o.col || '#ff8a3a', m = new T.Mesh(geoCarica || (geoCarica = new T.IcosahedronGeometry(0.12, 1)), matCarica[col] || (matCarica[col] = new T.MeshBasicMaterial({ color: new T.Color(col) })));
    scena.add(m); g.m = m; granate.push(g); if (s.io) SN.lancio();
  }
  let geoCarica = null;
  function aggGranate(dt) {
    for (let i = granate.length - 1; i >= 0; i--) {
      const g = granate[i]; g.t += dt; g.vy -= 14 * dt;
      const nx = g.x + g.vx * dt, nz = g.z + g.vz * dt;
      // rimbalza sui muri, sui pavimenti dei piani e sotto i soffitti
      const muro = Math.abs(nx) > mp.AX || Math.abs(nz) > mp.AZ || !!RG.dentro(lista, nx, g.y, nz);
      if (muro) { g.vx *= -0.4; g.vz *= -0.4; } else { g.x = nx; g.z = nz; }
      const pav = RG.suolo(lista, g.x, g.z, g.y - 0.35, 0.05) + 0.1, ny = g.y + g.vy * dt;
      if (g.vy > 0 && RG.dentro(lista, g.x, ny + 0.1, g.z)) g.vy *= -0.3; else g.y = ny;
      if (g.y < pav) { g.y = pav; g.vy *= -0.35; g.vx *= 0.6; g.vz *= 0.6; }
      g.m.position.set(g.x, g.y, g.z); g.m.rotation.x += dt * 8;
      if (g.t >= (g.miccia || 1.8)) { scena.remove(g.m); granate.splice(i, 1); esplodi(g.x, g.y, g.z, g.r || 6, g.danno || 130, g.da, g.arma || 'granata', true); }
    }
  }
  function esplodi(x, y, z, r, dmax, da, arma, copertura) {
    botto(x, y + 0.5, z, r * 0.55);
    if (io) { const d = Math.hypot(x - io.x, z - io.z), rel = angDiff(io.yaw, Math.atan2(x - io.x, z - io.z)); SN.esplosione(clamp(1.2 - d / 60, 0, 1), -Math.sin(rel) * 0.7); if (d < r * 2) scossa = Math.min(1, scossa + (1 - d / (r * 2)) * 0.8); }
    soldati.forEach(v => {
      if (!v.vivo) return; const d = Math.hypot(v.x - x, v.z - z, (v.y + 0.8) - y); if (d >= r) return;
      if (v !== da && da && !nemici(da, v)) return;
      if (v === da && nova() && /^(pioggia|carica)$/.test(arma)) return;   // le abilita' non feriscono chi le usa
      if (copertura && !RG.vista(lista, { x, y: y + 0.4, z }, petto(v))) return;
      colpisci(v, Math.round(dmax * (1 - d / r) * (v === da ? 0.5 : 1)), da || v, false, arma);
    });
  }
  // la squadra (o il soldato in Ultima Luce) sopra cui cade la serie: dove gli avversari sono piu' fitti
  function bersaglioSerie(s) {
    const nem = soldati.filter(q => q.vivo && nemici(s, q)); if (!nem.length) return null;
    let best = nem[0], bv = -1; nem.forEach(a => { const v = nem.filter(b => Math.hypot(a.x - b.x, a.z - b.z) < 9).length + Math.random() * 0.5; if (v > bv) { bv = v; best = a; } });
    return { x: best.x, z: best.z };
  }
  function usaSerie(s, id) {
    const nome = RG.SERIE.find(q => q.id === id).nome;
    annuncio((s.io ? 'Hai chiamato ' : (modo.squadre && io && s.team === io.team ? 'Alleati: ' : 'Avversari: ')) + nome, s.io || (io && !nemici(s, io)) ? 'buono' : 'cattivo');
    if (s.io) SN.serie(); else SN.avviso();
    if (id === 'gufo') { gufo[s.team & 1] = tGara + 25; if (modo.id === 'ultima') s.gufo = tGara + 25; gufoVolo(s); return; }
    const p = bersaglioSerie(s); if (!p) return;
    if (id === 'pioggia') {
      let n = 0, tt = -2.2; const stelle = [];
      effetti.push(dt => {
        tt += dt; if (tt < 0) return; if (n < 12 && tt > n * 0.22) { n++; const a = Math.random() * PI * 2, d = Math.random() * 7, m = new T.Mesh(new T.OctahedronGeometry(0.35), new T.MeshBasicMaterial({ color: 0xfff1b0 })); m.position.set(p.x + Math.cos(a) * d, 40, p.z + Math.sin(a) * d); scena.add(m); stelle.push(m); }
        for (let i = stelle.length - 1; i >= 0; i--) { const m = stelle[i]; m.position.y -= dt * 55; m.rotation.y += dt * 9; if (m.position.y <= 0.3) { scena.remove(m); stelle.splice(i, 1); esplodi(m.position.x, 0.2, m.position.z, 3.8, 110, s, 'pioggia', false); } }
        return n < 12 || stelle.length > 0;
      });
    } else if (id === 'cometa') {
      const m = new T.Mesh(new T.IcosahedronGeometry(1.6, 1), new T.MeshBasicMaterial({ color: 0xfff4c8 })), coda = new T.Mesh(new T.ConeGeometry(1.4, 9, 12), new T.MeshBasicMaterial({ color: 0x9fe9ff, transparent: true, opacity: 0.6 }));
      coda.position.y = 4.8; m.add(coda); m.position.set(p.x - 40, 90, p.z - 20); scena.add(m); let tt = -2.5;
      effetti.push(dt => { tt += dt; if (tt < 0) return; const k = Math.min(1, tt / 1.4); m.position.set(p.x - 40 * (1 - k), 90 * (1 - k) + 0.5, p.z - 20 * (1 - k)); m.lookAt(p.x, 0, p.z); m.rotateX(-PI / 2); if (k >= 1) { scena.remove(m); botto(p.x, 1, p.z, 14); esplodi(p.x, 0.5, p.z, 14, 220, s, 'cometa', false); scossa = 1; return false; } });
    }
  }
  function gufoVolo(s) {
    const g = new T.Group(), c = B.M('#8a6a4a'); g.add(B.mesh(new T.SphereGeometry(0.6, 10, 8), c, { cast: false }));
    [-1, 1].forEach(k => { const a = B.mesh(new T.BoxGeometry(1.4, 0.08, 0.5), c, { x: k * 0.9, cast: false }); g.add(a); }); g.add(B.mesh(new T.SphereGeometry(0.16, 8, 6), B.M('#ffd36a'), { y: 0.25, z: 0.45, cast: false }));
    scena.add(g); let tt = 0;
    effetti.push(dt => { tt += dt; const a = tt * 0.5; g.position.set(Math.cos(a) * mp.AX * 0.5, 22, Math.sin(a) * mp.AZ * 0.5); g.rotation.y = -a; g.children[1].rotation.z = Math.sin(tt * 8) * 0.4; g.children[2].rotation.z = -Math.sin(tt * 8) * 0.4; if (tt > 25) { scena.remove(g); return false; } });
  }
  function serieOttenute(prima, dopo) { RG.serieNuove(prima, dopo).forEach(sr => { serieIo.push(sr.id); annuncio(sr.nome + ' pronta: toccala per chiamarla', 'buono'); SN.serie(); }); aggSerieHud(); }

  /* ---------- il mio soldato ---------- */
  let wasRic = false, vuotoT = 0, fovAria = 0;
  function aggIo(dt) {
    const c = C.leggi(dt, mirinoSu), w = io.armi[io.ai] || io.armi[0], def = RG.ARMI[w.id];
    const aTerra = io.aTerra !== false && !io.cade && !io.scala;
    corpo.tick(dt, c, aTerra);
    io.alt = corpo.alt * 1.11; io.occhi = corpo.alt * 0.955;
    const blocca = azione && azione.k > 0;
    const s = Math.sin(io.yaw), co = Math.cos(io.yaw), mx = blocca ? 0 : c.dir.x, my = blocca ? 0 : c.dir.y;
    const vx = s * -my - co * mx, vz = co * -my + s * mx, L = Math.hypot(vx, vz);
    let sp = VEL * corpo.vel * def.vel * (io.cade ? 1.6 : 1) * (K ? NK.velocita(io) : 1); if (io.cura) sp *= 0.45; io.vel = L * sp;
    io.mvL = L; if (L > 0.05) { io.mvX = vx / L; io.mvZ = vz / L; }
    // muoversi, saltare, salire gradini e scalette; caduta dal cielo (Ultima Luce); in Zona Nova anche nave, planata, pedane e teleferiche
    if (nova() && inAria(io)) { const salta = c.prendi('salto'); muoviAria(io, dt, vx, vz, L, salta); }
    else if (io.cade) { if (L > 0.05) RG.muovi3(fis, io, vx * sp * dt, vz * sp * dt, false); scendiDalCielo(io, dt); c.prendi('salto'); }
    else if (io.appiglio) { appiglio(io, dt); c.prendi('salto'); }
    else {
      let salta = false;
      if (c.prendi('salto')) { if (c.giu || c.terra) c.alzati(); else salta = true; }
      // Zona Nova: saltando contro un bordo (muretto, cassa, tetto basso fino a 2 m) ci si tira su con le mani
      if (!(nova() && L > 0.3 && (salta || io.aTerra === false) && provaAppiglio(io, vx / L, vz / L))) corpoFisico(io, L > 0.05 ? vx * sp : 0, L > 0.05 ? vz * sp : 0, salta, dt);
    }
    // mirino
    const mira = (c.mira || F._mira) && !w.arma.inRicarica() && tCambio <= 0 && !blocca; mirK += ((mira ? 1 : 0) - mirK) * Math.min(1, dt * 12);
    fovAria += ((nova() && io.cade ? (io.tuffo ? 14 : 6) : 0) - fovAria) * Math.min(1, dt * 2.5);
    const fov = 75 / (1 + (def.zoom - 1) * mirK) + fovAria; if (Math.abs(camFps.fov - fov) > 0.05) { camFps.fov = fov; camFps.updateProjectionMatrix(); }
    if (c.prendi('ricarica') && w.arma.ricarica()) c.lasciaMira();
    const ric = w.arma.inRicarica(); if (ric && !wasRic) SN.ricarica(); wasRic = ric;
    if ((c.prendi('cambia') || c.eventi.armaN) && io.armi.length > 1) { const n = c.eventi.armaN ? c.eventi.armaN - 1 : 1 - io.ai; c.eventi.armaN = 0; if (n !== io.ai && io.armi[n]) { io.ai = n; tCambio = 0.45; w.arma.annulla(); c.lasciaMira(); SN.cambio(); aggVista(); } }
    else c.eventi.armaN = 0;
    if (c.prendi('granata') && !blocca) { if (io.granate > 0) lancia(io); else annuncio('Niente granate', 'neutro'); }
    // Zona Nova: cure dallo zaino (H o il tasto Cura); sparare la interrompe
    if (nova()) {
      if (c.prendi('cura') && !blocca) { if (io.cura) io.cura = null; else if (!iniziaCura(io)) { const z = NV.zaino(io); annuncio(!z.cella && !z.kit ? 'Zaino vuoto: cerca celle e kit' : 'Sei gia\' al massimo', 'neutro'); } }
      if (io.cura && c.sparo) io.cura = null;
      if (K) {
        const prova = (k, q) => { if (!c.prendi(k) || blocca) return; if (K.usa(io, q)) return; const cl = NK.classe(io.classe_n);
          if (io.nave || io.cade || io.fune) annuncio('Prima tocca terra', 'neutro');
          else if (!NK.pronta(io, q)) annuncio(q === 'finale' ? cl.finale.nome + ' al ' + Math.floor((io.carica || 0) * 100) + '%' : cl.tattica.nome + ' tra ' + Math.ceil(io.cdT || 0) + ' s', 'neutro'); };
        prova('abilita', 'tattica'); prova('ultimate', 'finale');
        if (c.prendi('ping')) K.ping(io);
      }
      aggCura(io, dt);
    }
    tCalcio -= dt; tCambio -= dt;
    if (c.prendi('corpo') && tCalcio <= 0 && !blocca) calcio(io);
    // sparare
    const giuNave = nova() && (io.nave || io.cade);
    const colpo = w.arma.tick(dt, c.sparo && !c.corsa && tCambio <= 0 && !blocca && tCalcio < 0.6 && !giuNave && !io.cura && !io.appiglio, { mira, moto: c.dir.L, giu: c.giu, terra: c.terra, aria: !io.aTerra || !!io.scala });
    if (colpo) {
      let a = io.yaw, p = io.pitch; if (B.touch) { const z = aiuto(a, p, mira ? 0.025 : 0.045); a = z.y; p = z.p; }
      spara(io, a, p, w, colpo.disp);
      io.yaw += colpo.lato * 0.3; io.pitch = clamp(io.pitch + colpo.kick * 0.55, -1.3, 1.3); vista.rinc = Math.min(1, (vista.rinc || 0) + 0.5 + colpo.kick * 6); tFlash = 0.05;
    }
    if (c.sparo && !c.corsa && w.arma.cur <= 0 && w.arma.ris <= 0 && (vuotoT -= dt) <= 0) { vuotoT = 0.4; SN.vuoto(); if (io.armi.length > 1 && io.armi[1 - io.ai].arma.cur + io.armi[1 - io.ai].arma.ris > 0) { io.ai = 1 - io.ai; tCambio = 0.45; aggVista(); } }
    if (w.arma.inRicarica() && c.mira) c.lasciaMira();
    // azione col tasto (piazzare o spegnere il Sigillo, prendere il bottino)
    C.hud({ mun: { cur: w.arma.cur, cap: w.arma.def.cap, ris: w.arma.ris, nome: RG.ARMI[w.id].nome + (w.rar ? ' · ' + RG.RARITA[w.rar].nome : '') }, ric: w.arma.progresso(), granata: { attesa: 0, n: io.granate }, corpo: { attesa: Math.max(0, tCalcio) / RG.CALCIO.attesa } });
  }
  function calcio(s) {
    tCalcio = RG.CALCIO.attesa; SN.calcio(); if (vista) vista.calcio = 0.3;
    const d = RG.direzione(s.yaw, 0);
    const v = soldati.filter(q => q.vivo && nemici(s, q)).find(q => { const dx = q.x - s.x, dz = q.z - s.z, dist = Math.hypot(dx, dz); return dist < RG.CALCIO.gittata && (dx * d.x + dz * d.z) / (dist || 1) > 0.5; });
    if (v) colpisci(v, RG.CALCIO.danno, s, false, 'calcio');
  }
  // aiuto alla mira sul telefono: un nemico visibile vicino alla linea di tiro "attira" il colpo
  function aiuto(yaw, pitch, soglia) {
    let best = soglia, ry = yaw, rp = pitch; const o = occhio(io);
    soldati.forEach(e => {
      if (!e.vivo || !nemici(io, e)) return; const t = petto(e), dx = t.x - o.x, dz = t.z - o.z, dh = Math.hypot(dx, dz); if (dh > 70) return;
      const qy = Math.atan2(dx, dz), qp = Math.atan2(t.y - o.y, dh), df = Math.hypot(angDiff(yaw, qy), pitch - qp) - Math.atan(0.35 / dh);
      if (df < best && RG.vista(lista, o, t)) { best = df; ry = yaw + angDiff(yaw, qy) * 0.75; rp = pitch + (qp - pitch) * 0.75; }
    });
    return { y: ry, p: rp };
  }
  const mirinoSu = () => { const z = aiuto(io.yaw, io.pitch, 0.03); return z.y !== io.yaw; };

  /* ---------- l'arma in mano (prima persona) ---------- */
  // i colori delle braccia come li fa avatar.js: manica dell'abito, avambraccio nudo o coperto, guanti di certi abiti
  function bracciaMie() {
    const p = B.paletteDa(io.look || {}), ab = p.abito, guanti = ab === 0 || ab === 3, manica = ab === 4 ? p.trim : p.giacca;
    return { mano: guanti ? '#2b2030' : p.pelleT, avamb: guanti ? '#6b4326' : ab === 1 ? p.giacca : p.pelleT, polso: guanti || ab === 6 ? p.trim : ab === 7 ? p.camicia : manica, manica };
  }
  function aggVista(subito) {
    const w = io && (io.armi[io.ai] || io.armi[0]); if (!w || !vista) return;
    if (vista.id !== w.id) {
      // ogni arma si costruisce una volta sola per partita; le braccia sono quelle del mio abitante (pelle, maniche, guanti)
      if (vista.m) vista.g.remove(vista.m.root);
      vista.m = vista.fatte[w.id] || (vista.fatte[w.id] = AR.inMano(w.id, { braccia: bracciaMie() }));
      vista.g.add(vista.m.root); vista.id = w.id; vista.m.root.add(vista.lampo); vista.lampo.position.set(0, 0.012, vista.m.bocca - 0.04);
    }
    if (subito) tCambio = 0.3;
  }
  function camPrimaPersona(dt, t) {
    const w = io.armi[io.ai] || io.armi[0], ps = vista.m.posa, corsa = C.corsa ? 1 : 0;
    const passo = io.vel > 0.5 && io.aTerra !== false && !io.scala ? Math.sin(t * 10.5) : 0, bob = passo * 0.028 * (1 - mirK);
    scossa = Math.max(0, scossa - dt * 2.2);
    const sx = (Math.random() - 0.5) * scossa * 0.04, sy = (Math.random() - 0.5) * scossa * 0.04;
    camFps.position.set(io.x, yVista(io, dt) + io.occhi + bob, io.z); camFps.rotation.set(io.pitch + sy, io.yaw + PI + sx, corpo.scivola > 0 ? 0.06 : 0);
    vista.rinc = Math.max(0, (vista.rinc || 0) - dt * 9); vista.calcio = Math.max(0, (vista.calcio || 0) - dt);
    const ric = w.arma.progresso(), cambio = tCambio > 0 ? Math.sin(Math.min(1, tCambio / 0.45) * PI) : 0, cal = vista.calcio > 0 ? Math.sin(vista.calcio / 0.3 * PI) : 0;
    const k = ps.s, r = vista.m.root;
    r.scale.setScalar(k);
    // l'arma respira e resta un filo indietro quando giro lo sguardo (quasi niente mentre miro)
    const molla = Math.min(1, dt * 9), fermo = 1 - mirK * 0.85;
    const kv = 0.022 / Math.max(dt, 0.008); vista.oy += (clamp(angDiff(vista.yaw, io.yaw) * kv, -0.09, 0.09) - vista.oy) * molla; vista.op += (clamp((io.pitch - vista.pitch) * kv, -0.07, 0.07) - vista.op) * molla; vista.yaw = io.yaw; vista.pitch = io.pitch;
    const rx_ = Math.sin(t * 1.5) * 0.0035 * fermo, ry_ = Math.sin(t * 0.85 + 1) * 0.003 * fermo;
    const miraY = -ps.mira * k - 0.004;
    r.position.set(ps.x * (1 - mirK) - corsa * 0.05 + cal * -0.1 + ry_ - vista.oy * 0.25 * fermo, ps.y + (miraY - ps.y) * mirK - corsa * 0.05 + passo * 0.012 * (1 - mirK) - cambio * 0.3 - (ric > 0 ? Math.sin(ric * PI) * 0.06 : 0) + rx_ + vista.op * 0.2 * fermo, ps.z + 0.08 * mirK + vista.rinc * 0.05 + cal * -0.2);
    vista.m.anim(t, dt, { colpo: tFlash > 0.049, ric });
    r.rotation.set(-vista.rinc * 0.05 + cal * 0.5 + (ric > 0 ? Math.sin(ric * PI) * 0.35 : 0) + rx_ * 2 - vista.op * 0.5 * fermo, corsa * 0.55 + cal * 0.6 + vista.oy * 0.6 * fermo, r.rotation.z + corsa * 0.15 + (ric > 0 ? Math.sin(ric * PI) * 0.25 : 0) + vista.oy * 0.5 * fermo);
    tFlash -= dt; vista.lampo.visible = tFlash > 0; vista.luce.intensity = tFlash > 0 ? 1.4 : 0;
    if (vista.lampo.visible) { vista.lampo.rotation.z = Math.random() * PI; const sc = 1.25 + Math.random() * 0.7; vista.lampo.scale.set(sc, sc, sc * (0.8 + Math.random() * 0.6)); }
    // col fucile di precisione e il mirino pieno si guarda nel cannocchiale
    const cannocchiale = RG.ARMI[w.id].zoom >= 3 && mirK > 0.85; vista.g.visible = !cannocchiale; ui.scope.style.display = cannocchiale ? 'block' : 'none';
  }

  /* ---------- i bot ---------- */
  function obiettivoBot(b) {
    const casuale = () => {
      // mappe coi piani: un posto qualsiasi dove si arriva (anche su un tetto o al primo piano)
      if (postiBot.length) { const k = postiBot[Math.floor(Math.random() * postiBot.length)]; return { x: grid.nx[k], z: grid.nz[k], y: grid.ny[k] }; }
      for (let k = 0; k < 20; k++) { const x = rnd(-mp.AX + 3, mp.AX - 3), z = rnd(-mp.AZ + 3, mp.AZ - 3); if (RG.liberoIn(lista, mp.AX, mp.AZ, x, z, 0.8)) return { x, z }; } return { x: 0, z: 0 }; };
    if (modo.id === 'dominio') {
      const l = lampioni.map((q, i) => ({ q, i, d: Math.hypot(q.x - b.x, q.z - b.z) + (q.own === b.team ? 25 : 0) + (b.idx % 3 === i ? -8 : 0) + Math.random() * 10 })).sort((a, c) => a.d - c.d)[0];
      // nel lampione c'e' qualcuno dell'altra squadra: si va a stanarlo
      const dentro = soldati.filter(q => q.vivo && nemici(b, q) && Math.hypot(q.x - l.q.x, q.z - l.q.z) < RG.DOMINIO.raggio + 1);
      if (dentro.length && Math.hypot(b.x - l.q.x, b.z - l.q.z) < 12) { const q = dentro[Math.floor(Math.random() * dentro.length)]; return { x: q.x + rnd(-1, 1), z: q.z + rnd(-1, 1), lamp: l.i }; }
      return { x: l.q.x + rnd(-2.5, 2.5), z: l.q.z + rnd(-2.5, 2.5), lamp: l.i };
    }
    if (modo.id === 'sigillo') {
      const att = b.team === attaccanti();
      if (sig.piazzato) return { x: sig.x + rnd(-1.5, 1.5), z: sig.z + rnd(-1.5, 1.5) };
      if (att) { if (sig.aTerra) return { x: sig.x, z: sig.z }; const st = mp.siti[sig.meta]; return { x: st.x + rnd(-1, 1), z: st.z + rnd(-1, 1) }; }
      const st = mp.siti[b.idx % 2]; return { x: st.x + rnd(-4, 4), z: st.z + rnd(-4, 4) };
    }
    if (br()) {
      if (nova() && b.fuga > tGara && b.puntoFuga) return b.puntoFuga;
      if (K) { const pm = K.metaPing(b); if (pm) return { x: pm.x + rnd(-2, 2), z: pm.z + rnd(-2, 2) }; }   // il compagno va dove l'ho segnalato
      // Zona Nova: si resta vicini al capo della squadra (io, se sono nella sua squadra)
      if (nova()) { const capoSq = capoSquadra(b); if (capoSq && capoSq !== b && Math.hypot(capoSq.x - b.x, capoSq.z - b.z) > 16) { const a = (b.idx * 2.1) % (PI * 2); return { x: capoSq.x + Math.cos(a) * 3, z: capoSq.z + Math.sin(a) * 3, y: capoSq.y > 0.5 ? undefined : 0 }; } }
      const z = zonaOra(), dz = Math.hypot(b.x - z.x, b.z - z.z), dentro = z.prossima ? Math.hypot(b.x - z.prossima.x, b.z - z.prossima.z) < z.prossima.r * 0.85 : true;
      if (dz > z.r * 0.8 || (!dentro && z.tra < 25)) { const zz = z.prossima || z, a = Math.random() * PI * 2, d = Math.random() * zz.r * 0.6; return { x: zz.x + Math.cos(a) * d, z: zz.z + Math.sin(a) * d }; }
      const debole = b.armi.length < 2 || (nova() ? (b.scudoMax || 0) < 75 || b.scudo < (b.scudoMax || 0) * 0.5 || b.hp < 60 : b.scudo < 50) || RG.secondaria(b.armi[0].id);
      if (debole) { const it = bottinoVicino(b.x, b.z, 40).filter(o => !o.preso && !o.y).map(o => ({ o, d: Math.hypot(o.x - b.x, o.z - b.z) })).filter(q => q.d < 40).sort((a, c) => a.d - c.d)[0]; if (it) return { x: it.o.x, z: it.o.z, preso: it.o }; }
      const p = casuale(); return Math.hypot(p.x - z.x, p.z - z.z) < z.r * 0.8 ? p : { x: z.x, z: z.z };
    }
    // scontro: verso dove si combatte (l'ultimo avversario sentito) o un punto a caso nella meta' avversaria
    if (b.sentito && tGara - b.sentito.t < 8) return { x: b.sentito.x + rnd(-3, 3), z: b.sentito.z + rnd(-3, 3), y: b.sentito.y || 0 };
    const p = casuale(); if (postiBot.length) { if (Math.random() < 0.6 && (p.x > 0) === !!b.team) { const q = casuale(); if ((q.x > 0) !== !!b.team) return q; } return p; }
    if (Math.random() < 0.6) p.x = Math.abs(p.x) * (b.team ? -1 : 1) * 0.7; return p;
  }
  // l'obiettivo e' vicino e conta piu' del combattimento: ci si va anche sparando
  function urgente(b) {
    if (modo.id === 'sigillo' && sig) {
      if (sig.chi === b && !sig.piazzato) { const st = mp.siti[sig.meta]; return Math.hypot(b.x - st.x, b.z - st.z) < 16; }
      if (b.team !== attaccanti() && sig.piazzato && !sig.spento) return Math.hypot(b.x - sig.x, b.z - sig.z) < 18;
      if (b.team === attaccanti() && sig.aTerra && !sig.piazzato) return Math.hypot(b.x - sig.x, b.z - sig.z) < 14;
    }
    if (modo.id === 'dominio' && b.meta && b.meta.lamp !== undefined) { const l = lampioni[b.meta.lamp]; return l.own !== b.team && Math.hypot(b.x - l.x, b.z - l.z) < RG.DOMINIO.raggio + 5; }
    return false;
  }
  /* Zona Nova: fin dove un bot va a cercare lo scontro. Appena atterrato o senza un'arma vera e uno scudo
     resta sul bottino e risponde solo da vicino o a chi gli spara: come le persone vere, prima ci si arma. */
  function portataNova(b, L) {
    if (b.fuga > tGara) return 7;
    const armato = b.armi.some(a => !RG.secondaria(a.id)) && (b.scudoMax || 0) > 0;
    const dopo = tGara - (b.tTerra || 0);   // da quanto e' a terra: la voglia di cercare lo scontro cresce piano (piena dopo circa 2 minuti e mezzo)
    const p = dopo < 40 ? 6 : !armato ? 14 : clamp(11 + (dopo - 40) * 0.3, 11, L.vista);
    // lontano da me (oltre 80 m) gli altri si cercano meno all'inizio: la mappa si svuota piano, come in una partita vera
    const lontano = io && Math.hypot(b.x - io.x, b.z - io.z) > 80;
    return lontano ? p * clamp(0.3 + tGara / 1500, 0.3, 1) : p;
  }
  // le cure dallo zaino: fermi (piano) qualche secondo, poi la cella o il kit fanno effetto
  function iniziaCura(s) { const k = NV.curaGiusta(s); if (!k) return false; s.cura = { tipo: k, t: 0, T: K ? NK.tempoCura(s, NV.NOVA.tempoCura[k]) : NV.NOVA.tempoCura[k] }; if (s.io) SN.ricarica(); return true; }
  function aggCura(s, dt) {
    const c = s.cura; if (!c) return; if (!s.vivo || inAria(s)) { s.cura = null; return; }
    c.t += dt; if (c.t >= c.T) { s.cura = null; if (NV.finisciCura(s, c.tipo) && s.io) { if (c.tipo === 'cella') SN.scudo(); else SN.cura && SN.cura(); } }
  }
  function aggBot(b, dt) {
    const w = b.armi[b.ai] || b.armi[0], def = RG.ARMI[w.id], L = b.lvl;
    if (nova() && inAria(b)) { ariaBot(b, dt); return; }
    if (b.cade) scendiDalCielo(b, dt);
    // percezione: ogni tanto cerca avversari visibili
    if ((b.tVede -= dt) <= 0) {
      b.tVede = (0.14 + Math.random() * 0.08) * (soldati.length > 30 && io && Math.hypot(b.x - io.x, b.z - io.z) > 120 ? 2 : 1); const o = occhio(b); let best = null, bd = L.vista;
      const port = nova() ? portataNova(b, L) : L.vista;
      soldati.forEach(e => {
        if (!e.vivo || !nemici(b, e)) return; const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz); if (d > bd) return;
        const ang = Math.abs(angDiff(b.yaw, Math.atan2(dx, dz))), sente = e.tRadar > 0 && d < 30, minacciato = b.minaccia === e && b.tMinaccia > 0;
        if (d > port && !minacciato) return;   // Zona Nova: chi e' appena atterrato o e' senza armi vere non cerca guai lontani
        if (K && (K.nascosto(b, e) || (!minacciato && d > NK.notato(e, Math.min(bd, port))))) return;   // dentro la nube, col velo o felpato (Ombra)
        if (ang > 1.15 && !sente && !minacciato && d > 4) return;
        if (!RG.vista(lista, o, petto(e)) && !RG.vista(lista, o, occhio(e))) return;
        best = e; bd = d;
      });
      if (K && best && best !== b.bers) K.avvista(b, best);
      if (best && best !== b.bers) b.reaz = L.reaz * (0.75 + Math.random() * 0.6) + (b.bers ? 0 : 0.1) + (nova() ? (tGara - (b.tTerra || 0) < 60 ? 0.6 : 0.25) : 0);
      if (best) b.vistoT = tGara; b.bers = best || (b.bers && b.bers.vivo && tGara - (b.vistoT || 0) < 1.2 ? b.bers : null);
      // si sente sparare da lontano: si gira e ci va
      if (!b.bers && (!nova() || portataNova(b, L) >= L.vista)) soldati.forEach(e => { if (e.vivo && nemici(b, e) && e.tRadar > 1.7 && Math.hypot(e.x - b.x, e.z - b.z) < 38) b.sentito = { x: e.x, z: e.z, y: e.y, t: tGara }; });
      // Zona Nova: ferito e lontano dal nemico, si ritira dietro un riparo e si cura (cosi' gli scontri durano e si gioca d'astuzia)
      const disarmato = nova() && !b.armi.some(a => !RG.secondaria(a.id)) && !(b.scudoMax > 0);   // solo la pistola e niente scudo: meglio scappare e armarsi
      if (nova() && b.bers && (b.fuga || 0) < tGara && (b.hp + b.scudo < 55 || disarmato) && Math.hypot(b.bers.x - b.x, b.bers.z - b.z) > 7 && Math.random() < 0.6) {
        const e = b.bers, dx = b.x - e.x, dz = b.z - e.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx) + rnd(-0.6, 0.6), r = 22 + Math.random() * 10;
        b.fuga = tGara + 5 + Math.random() * 3; b.puntoFuga = { x: clamp(b.x + Math.cos(a) * r, -mp.AX + 4, mp.AX - 4), z: clamp(b.z + Math.sin(a) * r, -mp.AZ + 4, mp.AZ - 4) };
        b.bers = null; b.via = null; b.minaccia = null;
      }
    }
    b.tMinaccia = (b.tMinaccia || 0) - dt;
    let mx = 0, mz = 0, vel = VEL * L.vel * def.vel * (K ? NK.velocita(b) : 1), spara_ = false, salta = false;
    const e = b.bers && b.bers.vivo ? b.bers : null, urg = urgente(b), fermo = b.azione && b.azione.k > 0;
    if (b.cura) vel *= 0.45;
    // mira e fuoco
    if (e) {
      const t = (b.mira || (b.mira = Math.random() < 0.25 ? 'testa' : 'petto')) === 'testa' ? occhio(e) : petto(e), o = occhio(b);
      const dx = t.x - o.x, dz = t.z - o.z, dh = Math.hypot(dx, dz), qy = Math.atan2(dx, dz), qp = Math.atan2(t.y - o.y, dh);
      const passo = L.segue * dt; b.yaw += clamp(angDiff(b.yaw, qy), -passo, passo); b.pitch += clamp(qp - b.pitch, -passo, passo);
      const allineato = Math.abs(angDiff(b.yaw, qy)) < 0.12 && Math.abs(qp - b.pitch) < 0.12;
      b.reaz -= dt;
      spara_ = !fermo && b.reaz <= 0 && allineato && dh < Math.max(def.vicino * 2.4, 22) * (def.pallini ? 0.5 : 1) && Math.random() < L.fuoco + 0.2;
      if (!fermo && dh < 1.6 && tGara - (b.tCalcio || 0) > 1.2 && Math.random() < 0.5) { b.tCalcio = tGara; if (Math.abs(angDiff(b.yaw, qy)) < 0.6) colpisci(e, RG.CALCIO.danno, b, false, 'calcio'); }
      if (!urg) {
        // movimento in combattimento: di lato, avanti se l'arma e' corta, indietro se e' lunga
        if ((b.tLato -= dt) <= 0) { b.tLato = 0.6 + Math.random() * 1.2; b.lato = Math.random() < 0.5 ? -1 : 1; b.giu = Math.random() < 0.18 && !def.pallini; }
        const vicino = def.vicino, fw = dh > vicino * 1.3 ? 0.6 : dh < vicino * 0.4 && !def.pallini ? -0.5 : 0.1;
        const nx = dx / dh, nz = dz / dh; mx = -nz * b.lato + nx * fw; mz = nx * b.lato + nz * fw; vel *= 0.65;
        if (def.zoom >= 3) { mx *= 0.3; mz *= 0.3; }
        b.via = null;
      }
    }
    // verso l'obiettivo (anche sparando, se l'obiettivo e' urgente)
    if (!e || urg) {
      if (!e) b.giu = false;
      if (!b.via || b.vi >= b.via.length || (b.tVia -= dt) <= 0) {
        const ob = obiettivoBot(b); b.meta = ob; b.via = RG.percorso(grid, b, ob, mp.id === 'ultima' || mp.grande ? 9000 : 6000) || [ob]; b.vi = 0; b.tVia = (urg ? 2.5 : 5) + Math.random() * 4;
      }
      // la via: camminare, saltare, scendere, salire le scalette (le regole dicono dove spingere)
      let p = b.via[b.vi], q = RG.guida(b, p);
      while (p && q.arrivato) { b.vi++; p = b.via[b.vi]; q = RG.guida(b, p); }
      if (p) { mx = q.mx; mz = q.mz; salta = q.salta; if (!e) { b.yaw += clamp(angDiff(b.yaw, Math.atan2(mx, mz)), -dt * 6, dt * 6); b.pitch *= 1 - dt * 3; } else vel *= 0.8; }
      // fermo sull'obiettivo: si guarda intorno
      if (!e && b.vi >= (b.via ? b.via.length : 0)) { b.yaw += Math.sin(tGara * 0.7 + b.idx) * dt * 0.8; if (b.meta && b.meta.preso) raccogli(b, b.meta.preso); }
      if (!e && w.arma.cur < w.arma.def.cap * 0.4) w.arma.ricarica();
    }
    // obiettivi a tasto: piazzare e spegnere il Sigillo
    if (modo.id === 'sigillo') botSigillo(b, dt, !!(e && e.vivo));
    const m = Math.hypot(mx, mz), x0 = b.x, y0 = b.y, z0 = b.z;
    if (b.cade) { if (m > 0.01) RG.muovi3(fis, b, mx / m * vel * dt, mz / m * vel * dt, false); b.vel = 0; }
    else if (m > 0.01 && !(b.azione && b.azione.k > 0)) {
      mx /= m; mz /= m; corpoFisico(b, mx * vel, mz * vel, salta, dt);
      const fatta = Math.hypot(b.x - x0, b.z - z0, b.y - y0) / dt; b.vel = Math.hypot(b.x - x0, b.z - z0) / dt;
      b.bloc = (b.bloc || 0) + (fatta < vel * 0.25 ? dt : -dt); if (b.bloc > 0.8) { b.bloc = 0; b.via = null; b.lato = -(b.lato || 1); }
    } else { corpoFisico(b, 0, 0, false, dt); b.vel = 0; }
    b.alt = b.giu ? 1.3 : 1.8; b.occhi = b.giu ? 1.12 : 1.55;
    if (nova()) { if (b.cura && e && Math.hypot(e.x - b.x, e.z - b.z) < 10) b.cura = null; else if (!b.cura && !e && tGara - (b.vistoT || 0) > 1.5 && !inAria(b)) iniziaCura(b); if (b.cura) spara_ = false; aggCura(b, dt); }
    const colpo = w.arma.tick(dt, spara_, { mira: true, moto: b.vel / VEL, giu: b.giu });
    if (colpo && e && e.vivo) { const err = L.err * (1 + Math.hypot(e.x - b.x, e.z - b.z) / (nova() ? 22 : 40)) * (b.vel > 1 ? 1.3 : 1) * (e.vel > 3 ? 1.25 : 1); spara(b, b.yaw + rnd(-err, err), b.pitch + rnd(-err, err) * 0.7, w, colpo.disp * 0.5); }
    if (w.arma.cur <= 0 && w.arma.ris <= 0 && b.armi.length > 1) { b.ai = 1 - b.ai; cambiaSagoma(b); }
    if (b.granate > 0 && e && e.vivo && Math.random() < dt * 0.06 * (L.fuoco + 0.2)) { const d = Math.hypot(e.x - b.x, e.z - b.z); if (d > 8 && d < 22) { const py = b.pitch; b.pitch = 0.1 + d / 80; lancia(b); b.pitch = py; } }
    if (br() && !b.bers) raccogliVicino(b);
    if (nova() && !e && !inAria(b) && Math.random() < dt * 0.35) { const fv = NV.funeVicina(mp, b); if (fv) aggancia(b, fv); }
  }

  /* ---------- Dominio dei Lampioni ---------- */
  function preparaLampioni() {
    lampioni = mp.lampioni.map((p, i) => {
      const g = new T.Group(); g.position.set(p.x, p.y || 0, p.z); scena.add(g);
      const anello = new T.Mesh(new T.RingGeometry(RG.DOMINIO.raggio - 0.25, RG.DOMINIO.raggio, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false })); anello.rotation.x = -PI / 2; anello.position.y = 0.04; g.add(anello);
      const disco = new T.Mesh(new T.CircleGeometry(RG.DOMINIO.raggio - 0.25, 48), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false })); disco.rotation.x = -PI / 2; disco.position.y = 0.03; g.add(disco);
      const palo = mp.id === 'borgo' && i === 1 ? null : B.mesh(new T.CylinderGeometry(0.09, 0.12, 3.6, 8), B.M('#2c2431'), { y: 1.8, cast: false }); if (palo) g.add(palo);
      const fiamma = new T.Mesh(new T.SphereGeometry(0.3, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff })); fiamma.position.y = mp.id === 'borgo' && i === 1 ? 3.95 : 3.75; g.add(fiamma);
      const fascio = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 30, 12, 1, true), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, side: T.DoubleSide })); fascio.position.y = 18; g.add(fascio);
      const lettera = lettera3d('ABC'[i]); lettera.position.y = 5.2; g.add(lettera);
      return { x: p.x, z: p.z, y: p.y || 0, own: -1, cap: -1, k: 0, g, anello, disco, fiamma, fascio, nome: 'ABC'[i] };
    });
  }
  function lettera3d(l) {
    const [cv, x] = B.tela(64, 64); x.fillStyle = 'rgba(20,16,30,.75)'; x.beginPath(); x.arc(32, 32, 28, 0, 7); x.fill(); x.lineWidth = 4; x.strokeStyle = '#ffe9a8'; x.stroke();
    x.font = 'bold 38px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(l, 32, 34);
    const s = new T.Sprite(new T.SpriteMaterial({ map: B.tex(cv), depthTest: false, transparent: true })); s.scale.set(1.2, 1.2, 1); s.renderOrder = 30; return s;
  }
  const colSq = t => t < 0 ? '#ffffff' : RG.SQUADRE[t].colore;
  function aggDominio(dt) {
    const host = !gara || capo();
    lampioni.forEach(l => {
      if (host) {
        const dentro = [0, 0]; soldati.forEach(s => { if (s.vivo && Math.hypot(s.x - l.x, s.z - l.z) < RG.DOMINIO.raggio && Math.abs(s.y - l.y) < 2.5) dentro[s.team]++; });
        const prima = l.own, preso = RG.aggLampione(l, dentro, dt);
        if (preso >= 0) { punti[preso] += RG.DOMINIO.conquista; conquistato(l, preso, prima); soldati.forEach(s => { if (s.vivo && s.team === preso && Math.hypot(s.x - l.x, s.z - l.z) < RG.DOMINIO.raggio && Math.abs(s.y - l.y) < 2.5) s.obb++; }); }
      }
      const c = new T.Color(colSq(l.own)); l.anello.material.color.copy(c); l.disco.material.color.copy(c); l.fiamma.material.color.copy(c); l.fascio.material.color.copy(c);
      l.fascio.material.opacity = l.own < 0 ? 0.05 : 0.16; l.fiamma.scale.setScalar(1 + Math.sin(tGara * 5) * 0.08);
    });
    if (host) { const p = RG.puntiDominio(lampioni); punti[0] += p[0] * dt; punti[1] += p[1] * dt; }
  }
  function conquistato(l, team, prima) {
    if (!io) return; const nostro = team === io.team;
    annuncio('Lampione ' + l.nome + (nostro ? ' acceso dalla Milizia' : ' acceso dai Predoni').replace('Milizia', RG.SQUADRE[team].corto).replace('Predoni', RG.SQUADRE[team].corto), nostro ? 'buono' : 'cattivo');
    SN.cattura(nostro);
    if (io.vivo && io.team === team && Math.hypot(io.x - l.x, io.z - l.z) < RG.DOMINIO.raggio && Math.abs(io.y - l.y) < 2.5) xp(RG.XP.conquista, 'Lampione acceso');
  }

  /* ---------- Il Sigillo ---------- */
  const attaccanti = () => RG.attaccaNelRound(round);
  function preparaSiti() {
    sig = { siti: mp.siti.map(st => { const g = new T.Group(); g.position.set(st.x, st.y || 0, st.z); scena.add(g); const an = new T.Mesh(new T.RingGeometry(RG.SIGILLO.raggio - 0.2, RG.SIGILLO.raggio, 40), new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.8, side: T.DoubleSide, depthWrite: false })); an.rotation.x = -PI / 2; an.position.y = 0.04; g.add(an); g.add(B.mesh(new T.CylinderGeometry(0.5, 0.6, 0.5, 8), B.M('#5d5a62'), { y: 0.25, cast: false })); const l = lettera3d(st.id); l.position.y = 3.2; g.add(l); return g; }) };
    const m = new T.Mesh(new T.OctahedronGeometry(0.3), new T.MeshBasicMaterial({ color: 0x9fe9ff })); m.add(new T.Mesh(new T.OctahedronGeometry(0.42), new T.MeshBasicMaterial({ color: 0x9fe9ff, transparent: true, opacity: 0.25, depthWrite: false }))); scena.add(m); sig.m = m;
  }
  function nuovoRoundSigillo() {
    const att = attaccanti(); Object.assign(sig, { chi: null, aTerra: false, piazzato: false, esploso: false, spento: false, miccia: 0, x: 0, y: 0, z: 0, sito: -1, meta: Math.random() < 0.5 ? 0 : 1, tBip: 0 });
    const lista_ = soldati.filter(s => s.team === att); sig.chi = lista_.length ? lista_[Math.floor((gara ? 0 : Math.random()) * lista_.length)] : null;
    if (gara) sig.chi = lista_.sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))[round % Math.max(1, lista_.length)] || null;
    if (sig.chi && sig.chi.io) setTimeout(() => annuncio('Hai il Sigillo: portalo in A o in B e tieni premuto', 'buono'), 600);
  }
  function aggSigillo(dt) {
    const att = attaccanti();
    if (sig.chi && !sig.chi.vivo) { sig.x = sig.chi.x; sig.z = sig.chi.z; sig.y = RG.suolo(lista, sig.chi.x, sig.chi.z, sig.chi.y); sig.chi = null; sig.aTerra = true; }
    // raccolta del Sigillo caduto (solo chi attacca)
    if (sig.aTerra && !sig.piazzato) { const s = soldati.find(q => q.vivo && q.team === att && Math.hypot(q.x - sig.x, q.z - sig.z) < 1.3 && Math.abs(q.y - (sig.y || 0)) < 1.6 && (!gara || q.io || !q.remoto)); if (s) { sig.chi = s; sig.aTerra = false; if (s.io) annuncio('Hai il Sigillo: piazzalo in A o in B', 'buono'); } }
    if (sig.chi && sig.chi.vivo) { const s = sig.chi; sig.m.position.set(s.x - Math.sin(s.yaw) * 0.35, s.y + 1.3, s.z - Math.cos(s.yaw) * 0.35); sig.m.visible = !s.io; }
    else { sig.m.position.set(sig.x, (sig.y || 0) + 0.5 + Math.sin(tGara * 3) * 0.1, sig.z); sig.m.visible = sig.aTerra || sig.piazzato; }
    sig.m.rotation.y += dt * 2;
    if (sig.piazzato) {
      if (!gara || capo()) sig.miccia -= dt;
      const k = sig.miccia / RG.SIGILLO.miccia; sig.tBip -= dt; if (sig.tBip <= 0) { sig.tBip = 0.15 + k * 0.85; SN.bip(k < 0.3); }
      sig.m.children[0].material.color.set(Math.sin(tGara * (20 - k * 15)) > 0 ? '#ff6a5a' : '#9fe9ff');
      if (sig.miccia <= 0 && !sig.esploso) { sig.esploso = true; esplodi(sig.x, (sig.y || 0) + 0.5, sig.z, RG.SIGILLO.esplosione, 400, sig.chiPiazzo || null, 'sigillo', false); }
    }
    // la mia azione col tasto
    const vicinoSito = mp.siti.findIndex(st => Math.hypot(io.x - st.x, io.z - st.z) < RG.SIGILLO.raggio && Math.abs(io.y - (st.y || 0)) < 2.5);
    let puo = null;
    if (io.vivo && sig.chi === io && !sig.piazzato && vicinoSito >= 0) puo = { tipo: 'piazza', sito: vicinoSito, tot: RG.SIGILLO.piazza, testo: 'Piazza il Sigillo in ' + mp.siti[vicinoSito].id };
    if (io.vivo && sig.piazzato && !sig.spento && !sig.esploso && io.team !== att && Math.hypot(io.x - sig.x, io.z - sig.z) < 1.8 && Math.abs(io.y - (sig.y || 0)) < 2) puo = { tipo: 'spegni', tot: RG.SIGILLO.spegni, testo: 'Spegni il Sigillo' };
    pulsanteAzione(puo, dt);
  }
  function botSigillo(b, dt, combatte) {
    const att = b.team === attaccanti();
    let fa = null;
    if (att && sig.chi === b && !sig.piazzato) { const i = mp.siti.findIndex(st => Math.hypot(b.x - st.x, b.z - st.z) < RG.SIGILLO.raggio - 0.3 && Math.abs(b.y - (st.y || 0)) < 2.5); if (i >= 0) fa = { tipo: 'piazza', sito: i, tot: RG.SIGILLO.piazza }; }
    if (!att && sig.piazzato && !sig.spento && !sig.esploso && Math.hypot(b.x - sig.x, b.z - sig.z) < 1.6 && Math.abs(b.y - (sig.y || 0)) < 2) fa = { tipo: 'spegni', tot: RG.SIGILLO.spegni };
    if (!fa) { b.azione = null; return; }
    if (!b.azione || b.azione.tipo !== fa.tipo) {
      // con un avversario vicino si aspetta un attimo, ma con la miccia corta si rischia
      const vicino = combatte && b.bers && Math.hypot(b.bers.x - b.x, b.bers.z - b.z) < 10;
      if (vicino && !(fa.tipo === 'spegni' && sig.miccia < 10) && Math.random() > dt * 0.7) return;
      b.azione = Object.assign(fa, { k: 0 });
    }
    b.azione.k += dt; b.vel = 0;
    if (b.azione.k >= b.azione.tot) { completaAzione(b, b.azione); b.azione = null; }
  }
  function completaAzione(s, a) {
    if (a.tipo === 'piazza') { const st = mp.siti[a.sito]; Object.assign(sig, { piazzato: true, sito: a.sito, x: st.x, z: st.z, y: st.y || 0, chi: null, aTerra: false, miccia: RG.SIGILLO.miccia, chiPiazzo: s }); s.obb++; annuncio('Sigillo piazzato in ' + st.id + '!', io && s.team === io.team ? 'buono' : 'cattivo'); SN.avviso(); if (s.io) xp(RG.XP.piazza, 'Sigillo piazzato'); }
    else { sig.spento = true; s.obb++; annuncio('Sigillo spento!', io && s.team === io.team ? 'buono' : 'cattivo'); SN.cattura(io && s.team === io.team); if (s.io) xp(RG.XP.spegni, 'Sigillo spento'); }
    if (s.io && gara) { mieAzioni.push([++nSpari.n, a.tipo, a.sito === undefined ? -1 : a.sito]); if (mieAzioni.length > 3) mieAzioni.shift(); }
  }
  function esitoRoundSigillo() {
    const att = attaccanti(), vivi = t => soldati.filter(s => s.team === t && s.vivo).length;
    return RG.esitoSigillo({ attVivi: vivi(att), difVivi: vivi(1 - att), piazzato: sig.piazzato, esploso: sig.esploso, spento: sig.spento, tempo: tGara });
  }

  /* ---------- Ultima Luce: bottino e zona ---------- */
  let zonaMesh = null, zonaProx = null;
  function preparaUltima() {
    cerchi = RG.cerchiZona(mp); bottino = RG.bottinoUltima(mp).map(o => Object.assign(o, { preso: false })); bot3 = null; bottino.forEach(modelloBottino);
    // il muro del buio: fitto in basso, sfuma verso l'alto (non tinge piu' di viola tutto il cielo)
    const [cvB, xB] = B.tela(64, 128), gB = xB.createLinearGradient(0, 128, 0, 0); gB.addColorStop(0, 'rgba(255,255,255,.95)'); gB.addColorStop(0.16, 'rgba(255,255,255,.6)'); gB.addColorStop(0.5, 'rgba(255,255,255,.2)'); gB.addColorStop(1, 'rgba(255,255,255,0)'); xB.fillStyle = gB; xB.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 26; i++) { const x0 = (i * 37) % 64, a = 0.05 + ((i * 13) % 7) * 0.012; const g2 = xB.createLinearGradient(0, 128, 0, 30 + (i * 29) % 60); g2.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g2.addColorStop(1, 'rgba(255,255,255,0)'); xB.fillStyle = g2; xB.fillRect(x0, 0, 2 + i % 3, 128); }
    const txB = B.tex(cvB); txB.wrapS = T.RepeatWrapping; txB.repeat.set(48, 1);
    const mat = new T.MeshBasicMaterial({ color: 0x4a2a78, map: txB, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false, fog: false });
    zonaMesh = new T.Mesh(new T.CylinderGeometry(1, 1, 46, 64, 1, true), mat); zonaMesh.position.y = 23; scena.add(zonaMesh);
    zonaProx = new T.Mesh(new T.RingGeometry(0.985, 1, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false })); zonaProx.rotation.x = -PI / 2; zonaProx.position.y = 0.08; scena.add(zonaProx);
  }
  /* il bottino si disegna a gruppi: un colpo solo per tutti gli anelli, uno per i fasci di luce, uno per ogni tipo di oggetto
     (prima erano tre o piu' chiamate per ognuno dei 130 e passa oggetti). Ogni oggetto ha un posto nel suo gruppo. */
  let bot3 = null;
  function gruppiBottino() {
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), UNO = new T.Vector3(1, 1, 1), SU = new T.Vector3(0, 1, 0), NIENTE = new T.Matrix4().makeScale(0, 0, 0), col = new T.Color(), gr = {};
    const nuovo = (geo, mat, cap) => { const im = new T.InstancedMesh(geo, mat, cap); im.name = 'fronte:bottino'; im.frustumCulled = false; im.count = 0; scena.add(im); return { im, liberi: [], cap }; };
    const posto = g => { if (g.liberi.length) return g.liberi.pop(); if (g.im.count >= g.cap) return -1; return g.im.count++; };
    const an = new T.RingGeometry(0.42, 0.55, 24); an.rotateX(-PI / 2);
    const [cv, cx] = B.tela(32, 128), gv = cx.createLinearGradient(0, 128, 0, 0); gv.addColorStop(0, 'rgba(255,255,255,.95)'); gv.addColorStop(0.35, 'rgba(255,255,255,.5)'); gv.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gv; cx.fillRect(0, 0, 32, 128);
    cx.globalCompositeOperation = 'destination-in'; const go = cx.createLinearGradient(0, 0, 32, 0); go.addColorStop(0, 'rgba(0,0,0,0)'); go.addColorStop(0.5, 'rgba(0,0,0,1)'); go.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = go; cx.fillRect(0, 0, 32, 128);
    const fa = AR.fondi([0, PI / 2].map(ry => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 2.8), null); m.position.y = 1.4; m.rotation.y = ry; return m; }));
    const cap = bottino.length + 56;
    gr.anello = nuovo(an, new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false }), cap);
    gr.fascio = nuovo(fa, new T.MeshBasicMaterial({ map: B.tex(cv), transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), cap);
    const matO = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x1c1c1c }), conta = {};
    bottino.forEach(o => { const k = o.tipo === 'arma' ? o.arma : o.tipo; conta[k] = (conta[k] || 0) + 1; });
    const forma = k => {
      const g = new T.Group();
      if (RG.ARMI[k]) { const ga = AR.geoSagoma(k).clone(); ga.rotateY(PI / 2); return ga; }
      if (k === 'corazza') { g.add(B.mesh(new T.BoxGeometry(0.5, 0.55, 0.25), B.M('#3c6bb0'), { cast: false })); g.add(B.mesh(new T.BoxGeometry(0.52, 0.08, 0.27), B.M('#ffd36a'), { y: 0.1, cast: false })); }
      else if (k === 'scudo') { g.add(B.mesh(new T.CylinderGeometry(0.3, 0.3, 0.08, 6), B.M('#dfe4ea'), { cast: false })); g.add(B.mesh(new T.CylinderGeometry(0.2, 0.2, 0.1, 6), B.M('#41e6ff'), { y: 0.01, cast: false })); g.children.forEach(m => { m.rotation.x = PI / 2; }); }
      else if (k === 'cella') { g.add(B.mesh(new T.CylinderGeometry(0.09, 0.09, 0.3, 8), B.M('#2a2d34'), { cast: false })); g.add(B.mesh(new T.CylinderGeometry(0.095, 0.095, 0.16, 8), B.M('#41e6ff'), { cast: false })); }
      else if (k === 'kit') { g.add(B.mesh(new T.BoxGeometry(0.42, 0.24, 0.3), B.M('#e8ecef'), { cast: false })); g.add(B.mesh(new T.BoxGeometry(0.16, 0.25, 0.05), B.M('#ff4a5a'), { cast: false })); g.add(B.mesh(new T.BoxGeometry(0.05, 0.25, 0.16), B.M('#ff4a5a'), { cast: false })); }
      else if (k === 'fiala') { g.add(B.mesh(new T.CylinderGeometry(0.12, 0.15, 0.32, 10), B.M('#7dffb0'), { cast: false })); g.add(B.mesh(new T.CylinderGeometry(0.05, 0.05, 0.12, 8), B.M('#8a5a36'), { y: 0.21, cast: false })); }
      else g.add(B.mesh(new T.SphereGeometry(0.14, 10, 8), B.M(nova() ? '#2a2d34' : '#3d4a32'), { cast: false }));
      const geo = AR.fondi(g); g.traverse(m => { if (m.geometry) m.geometry.dispose(); }); return geo;
    };
    const gruppo = k => gr[k] || (gr[k] = nuovo(forma(k), matO, (conta[k] || 0) + (RG.ARMI[k] ? 22 : 4)));
    return {
      metti(o) {
        const k = o.tipo === 'arma' ? o.arma : o.tipo, g = gruppo(k);
        col.set(o.tipo === 'arma' ? (nova() ? NV.LIVELLI_B[o.rar].colore : RG.RARITA[o.rar].colore) : o.tipo === 'corazza' ? '#4aa3ff' : o.tipo === 'scudo' ? NV.LIVELLI_B[o.liv].colore : o.tipo === 'cella' ? '#3fe0ff' : o.tipo === 'fiala' || o.tipo === 'kit' ? '#7dffb0' : '#ffb347');
        o.p3 = { k, i: posto(g), a: posto(gr.anello), f: posto(gr.fascio) };
        const oy = o.y || 0; M4.makeTranslation(o.x, oy + 0.05, o.z); if (o.p3.a >= 0) { gr.anello.im.setMatrixAt(o.p3.a, M4); gr.anello.im.setColorAt(o.p3.a, col); gr.anello.im.instanceColor.needsUpdate = true; gr.anello.im.instanceMatrix.needsUpdate = true; }
        M4.makeTranslation(o.x, oy, o.z); if (o.p3.f >= 0) { gr.fascio.im.setMatrixAt(o.p3.f, M4); gr.fascio.im.setColorAt(o.p3.f, col); gr.fascio.im.instanceColor.needsUpdate = true; gr.fascio.im.instanceMatrix.needsUpdate = true; }
      },
      togli(o) {
        const p = o.p3; if (!p) return; o.p3 = null;
        [[gr[p.k], p.i], [gr.anello, p.a], [gr.fascio, p.f]].forEach(([g, i]) => { if (i < 0) return; g.im.setMatrixAt(i, NIENTE); g.im.instanceMatrix.needsUpdate = true; g.liberi.push(i); });
      },
      gira(t) {   // gli oggetti girano e dondolano piano
        // mappa grande: girano solo quelli a meno di 70 m dalla vista (piu' in la' sono puntini, nessuno vede la differenza)
        const cp = camFps && camFps.position, l = bottino.length > 300 && cp ? bottinoVicino(cp.x, cp.z, 70) : bottino;
        l.forEach(o => { const p = o.p3; if (!p || p.i < 0) return; Q.setFromAxisAngle(SU, t * 1.5 + o.id); V.set(o.x, (o.y || 0) + 0.6 + Math.sin(t * 2 + o.id) * 0.08, o.z); M4.compose(V, Q, UNO); gr[p.k].im.setMatrixAt(p.i, M4); });
        Object.keys(gr).forEach(k => { if (k !== 'anello' && k !== 'fascio') gr[k].im.instanceMatrix.needsUpdate = true; });
      },
      gruppi: gr
    };
  }
  function modelloBottino(o) { if (!bot3) bot3 = gruppiBottino(); bot3.metti(o); return null; }
  function lasciaCadere(v) {
    if (gara) return;
    const w = v.armi.find(a => !RG.secondaria(a.id)); if (!w) return;
    const o = { id: bottino.length, tipo: 'arma', arma: w.id, rar: w.rar, x: v.x, z: v.z, preso: false }; if (v.y > 0.3) o.y = +v.y.toFixed(2); bottino.push(o); modelloBottino(o);
    if (nova() && v.scudoLiv) { const q = { id: bottino.length, tipo: 'scudo', liv: v.scudoLiv, x: v.x + 0.7, z: v.z + 0.3, preso: false }; if (v.y > 0.3) q.y = o.y; bottino.push(q); modelloBottino(q); }
  }
  // cosa succede prendendo un oggetto: restituisce true se l'ha preso
  function raccogli(s, o, scambia) {
    if (o.preso || Math.hypot(s.x - o.x, s.z - o.z) > 1.8 || Math.abs((o.y || 0) - s.y) > 1.5) return false;
    if (o.tipo === 'arma') {
      const w = armaDi(o.arma, o.rar), gia = s.armi.findIndex(a => a.id === o.arma);
      if (gia >= 0) { if (s.armi[gia].rar >= o.rar) { s.armi[gia].arma.ris = Math.min(s.armi[gia].arma.def.ris * 2, s.armi[gia].arma.ris + w.arma.def.cap * 2); o.preso = true; } else { s.armi[gia] = w; o.preso = true; } }
      else if (s.armi.length < 2) { s.armi.push(w); s.ai = s.armi.length - 1; o.preso = true; }
      else if (scambia || s.bot) { const k = s.bot ? (RG.secondaria(s.armi[0].id) ? 0 : RG.secondaria(s.armi[1].id) ? 1 : s.armi[0].rar <= s.armi[1].rar ? 0 : 1) : s.ai; if (s.bot && s.armi[k].rar > o.rar && !RG.secondaria(s.armi[k].id)) return false; const vecchia = s.armi[k]; s.armi[k] = w; s.ai = k; o.preso = true; if (!gara) { const n = { id: bottino.length, tipo: 'arma', arma: vecchia.id, rar: vecchia.rar, x: s.x + 0.6, z: s.z, preso: false }; bottino.push(n); modelloBottino(n); } }
      if (o.preso) { cambiaSagoma(s); if (s.io) aggVista(true); }
    } else if (o.tipo === 'scudo') { if (!NV.prendiScudo(s, o.liv)) return false; o.preso = true; if (s.io) { SN.scudo(); annuncio('Scudo ' + NV.LIVELLI_B[o.liv].nome.toLowerCase() + ': ' + s.scudoMax + ' punti', 'buono'); } }
    else if (o.tipo === 'cella') { if (!NV.prendiCella(s)) return false; o.preso = true; if (s.io) SN.scudo(); }
    else if (o.tipo === 'kit') { if (!NV.prendiKit(s)) return false; o.preso = true; }
    else if (o.tipo === 'corazza') { if (s.scudo >= RG.ULTIMA.corazza) return false; s.scudo = Math.min(RG.ULTIMA.corazza, s.scudo + o.n); o.preso = true; }
    else if (o.tipo === 'fiala') { if (s.hp >= RG.VITA) return false; s.hp = Math.min(RG.VITA, s.hp + o.n); o.preso = true; }
    else { if (s.granate >= 3) return false; s.granate++; o.preso = true; }
    if (o.preso) { bot3.togli(o); if (s.io) { SN.raccogli(); if (gara) { mieiPresi.push(o.id); if (mieiPresi.length > 12) mieiPresi.shift(); } } }
    return o.preso;
  }
  // il bottino diviso in quadrati di 8 m: con 100 soldati e ~1500 oggetti guardare tutto a ogni passo pesava troppo.
  // Gli oggetti si aggiungono soltanto (mai tolti dalla lista): si indicizzano i nuovi quando la lista cresce.
  const QB_ = 8; let bIdx = { ref: null, n: 0, celle: new Map() };
  const chiaveB = (i, j) => i * 4096 + j;
  function bottinoVicino(x, z, r) {
    if (bIdx.ref !== bottino) bIdx = { ref: bottino, n: 0, celle: new Map() };
    for (; bIdx.n < bottino.length; bIdx.n++) { const o = bottino[bIdx.n], k = chiaveB(Math.floor(o.x / QB_), Math.floor(o.z / QB_)); let c = bIdx.celle.get(k); if (!c) bIdx.celle.set(k, c = []); c.push(o); }
    const out = [], i0 = Math.floor((x - r) / QB_), i1 = Math.floor((x + r) / QB_), j0 = Math.floor((z - r) / QB_), j1 = Math.floor((z + r) / QB_);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = bIdx.celle.get(chiaveB(i, j)); if (c) for (const o of c) if (!o.preso) out.push(o); }
    return out;
  }
  function raccogliVicino(s) { const l = bottinoVicino(s.x, s.z, 1.2); for (const o of l) if (!o.preso && o.tipo !== 'arma' && Math.hypot(s.x - o.x, s.z - o.z) < 1.2 && Math.abs((o.y || 0) - s.y) < 1.5) raccogli(s, o); }
  function aggUltima(dt) {
    const z = zonaOra();
    zonaMesh.scale.set(Math.max(0.5, z.r), 1, Math.max(0.5, z.r)); zonaMesh.position.x = z.x; zonaMesh.position.z = z.z; if (nova()) zonaMesh.material.opacity = 0.4 + Math.sin(tGara * 1.7) * 0.04; else zonaMesh.material.map.offset.x += dt * 0.004;
    const p = z.prossima; zonaProx.visible = !!p && p.r > 0;
    // Zona Nova: il prossimo anello si vede dall'alto (nave, planata); a terra sfuma (sul suolo sembrava una riga dipinta: c'e' la mappa)
    if (nova() && camFps) { const k = clamp((camFps.position.y - 10) / 30, 0, 1); zonaProx.material.opacity = 0.7 * k; if (k <= 0) zonaProx.visible = false; } if (p) { zonaProx.scale.set(p.r, p.r, 1); zonaProx.position.x = p.x; zonaProx.position.z = p.z; }
    if (bot3) bot3.gira(tGara);
    tZonaDanno -= dt; const tick = tZonaDanno <= 0; if (tick) tZonaDanno = 1;
    soldati.forEach(s => { if (!s.vivo || s.remoto || s.nave) return; if (RG.fuoriZona(z, s.x, s.z) && tick) { s.hp -= z.danno; s.tDanno = 0; if (s.io) { SN.buio(); scossa = Math.min(1, scossa + 0.25); } if (s.hp <= 0) elimina(s, null, false, 'buio'); } });
    if (io && io.vivo) {
      raccogliVicino(io);
      const arma = bottinoVicino(io.x, io.z, 1.6).filter(o => !o.preso && o.tipo === 'arma' && Math.hypot(io.x - o.x, io.z - o.z) < 1.6 && Math.abs((o.y || 0) - io.y) < 1.5).sort((a, b) => Math.hypot(io.x - a.x, io.z - a.z) - Math.hypot(io.x - b.x, io.z - b.z))[0];
      if (arma) { const ha = io.armi.find(a => a.id === arma.arma); if (!ha && io.armi.length < 2) raccogli(io, arma); }
      let puo = arma && !arma.preso ? { tipo: 'prendi', o: arma, tot: 0, testo: (io.armi.length < 2 || io.armi.some(a => a.id === arma.arma) ? 'Prendi ' : 'Scambia con ') + RG.ARMI[arma.arma].nome + ' ' + (nova() ? NV.LIVELLI_B[arma.rar].nome : RG.RARITA[arma.rar].nome) } : null;
      if (!puo && nova() && !inAria(io)) { const fv = NV.funeVicina(mp, io); if (fv) puo = { tipo: 'fune', v: fv, tot: 0, testo: fv.da === 'a' ? 'Teleferica: sali' : 'Teleferica: scendi' }; }
      pulsanteAzione(puo, dt);
    } else pulsanteAzione(null, dt);
  }

  /* ---------- Zona Nova: nave, lancio, planata, pedane, teleferiche e squadra ---------- */
  const inAria = s => !!(s.nave || s.cade || s.volo || s.fune);
  // il capo della squadra: io se sono in quella squadra e in piedi, altrimenti il primo ancora vivo
  function capoSquadra(b) { if (io && io.vivo && b.team === io.team) return io; return soldati.find(q => q.vivo && q.team === b.team) || null; }
  const sopraMappa = p => Math.abs(p.x) < mp.AX - 4 && Math.abs(p.z) < mp.AZ - 4;
  function preparaNova(o) {
    cerchi = NV.cerchi(mp); bottino = NV.bottino(mp).map(q => Object.assign(q, { preso: false })); bot3 = null; bottino.forEach(modelloBottino);
    anelloNova();
    nave = NV.rotta(o.seme); tNave = 0; creaNave();
    // ogni squadra di bot sceglie una zona dove atterrare e si lancia quando la nave ci passa vicino; la mia squadra segue me
    const mete = {}, occupate = new Map(), lati = new Map();
    const rx = nave.a.x - nave.da.x, rz = nave.a.z - nave.da.z, rL = Math.hypot(rx, rz) || 1, dRotta = q => Math.abs((q.x - nave.da.x) * rz - (q.z - nave.da.z) * rx) / rL;
    soldati.forEach(s => {
      s.armi = [armaDi(NV.ID('scintilla'), 0)]; s.ai = 0; s.granate = 0; s.scudo = 0; s.scudoMax = 0; s.scudoLiv = 0; s.zaino = { cella: 0, kit: 0 }; s.cura = null; s.fuga = 0; s.tTerra = 0;
      nasci(s, { x: nave.da.x, z: nave.da.z, yaw: nave.yaw, y: nave.y - 2 });
      s.nave = true; cambiaSagoma(s);
      if (s.io) { s.tLancio = F._auto ? 3 : Infinity; return; }
      if (io && s.team === io.team) { s.tLancio = Infinity; s.meta0 = null; return; }
      if (!mete[s.team]) {
        // come nei veri battle royale: le squadre si spargono. Circa 3 su 10 scendono in campo aperto, le altre
        // nella zona meno affollata (a pari numero quella piu' vicina alla rotta); due squadre nella stessa zona
        // scendono ai due lati opposti. Prima tutte sceglievano a caso e in 40 secondi restava meno di meta' dei giocatori.
        let m = null;
        if (Math.random() < 0.4) for (let k = 0; k < 40 && !m; k++) {
          const x = rnd(-mp.AX + 18, mp.AX - 18), z = rnd(-mp.AZ + 18, mp.AZ - 18);
          if (mp.zone.every(q => Math.hypot(q.x - x, q.z - z) > q.r + 14) && Object.values(mete).every(q => Math.hypot(q.x - x, q.z - z) > 30)) m = { x, z, d: 6 };
        }
        if (!m) {
          const zz = mp.zone.map(q => ({ q, n: occupate.get(q) || 0, v: dRotta(q) * 0.004 + Math.random() * 0.5 })).sort((a, b) => a.n - b.n || a.v - b.v)[0].q;
          const n = occupate.get(zz) || 0; occupate.set(zz, n + 1);
          if (!lati.has(zz)) lati.set(zz, Math.random() * PI * 2); const a0 = lati.get(zz) + n * PI, off = n ? zz.r + 14 : 0;   // la seconda squadra scende appena fuori, dall'altra parte
          m = { x: zz.x + Math.cos(a0) * off, z: zz.z + Math.sin(a0) * off, d: n ? 6 : 9 };
        }
        m.t = clamp(NV.tempoVicino(nave, m.x, m.z) + rnd(-1.5, 1.5), 1, nave.durata - 0.5); mete[s.team] = m;
      }
      const m = mete[s.team], a = Math.random() * PI * 2, d = 3 + Math.random() * m.d;
      s.meta0 = { x: m.x + Math.cos(a) * d, z: m.z + Math.sin(a) * d }; s.tLancio = m.t + Math.random() * 0.6;
    });
    io.pitch = -0.3;
    // la figura dei lontani si prepara adesso (ci vogliono decine di millisecondi): mai durante il gioco
    liberaFolla(); if (soldati.length > 30) folla = creaFolla();
    // i personaggi: io quello scelto nel menu, i bot uno a testa diverso dai compagni di squadra
    if (NK && B.NovaAbilita) {
      const usate = {};
      soldati.forEach(s => { const id = s.io ? NK.classe(selN.classe).id : NK.scegliBot(usate[s.team] || []); (usate[s.team] = usate[s.team] || []).push(id); NK.prepara(s, id); });
      if (K) K.libera();
      K = B.NovaAbilita.crea({
        scena, hud, mp, lista, RG, NV, SN, fx, C, nemici, esplodi, annuncio, bottinoVicino,
        cam: () => camFps, soldati: () => soldati, io: () => io, tGara: () => tGara,
        granata: granataNova, scossa: k => { scossa = Math.min(1, scossa + k); }, mat: col => B.M(col),
        muovi: (s, dx, dz) => RG.muovi3(fis, s, dx, dz, false),
        esplosioneFinta: (x, y, z) => { botto(x, y + 0.3, z, 1.4); if (io) SN.esplosione(clamp(0.8 - Math.hypot(x - io.x, z - io.z) / 60, 0, 0.6), 0); },
        lasciaOggetti: (x, z, y, l) => l.forEach((q, i) => { const a = i / l.length * PI * 2, o = Object.assign({ id: bottino.length, x: x + Math.cos(a) * 0.9, z: z + Math.sin(a) * 0.9, preso: false }, q); if (y > 0.3) o.y = +y.toFixed(2); bottino.push(o); modelloBottino(o); }),
        nomeOggetto: o => o.tipo === 'arma' ? RG.ARMI[o.arma].nome : o.tipo === 'scudo' ? 'Scudo ' + NV.LIVELLI_B[o.liv].nome : o.tipo === 'cella' ? 'Cella' : o.tipo === 'kit' ? 'Kit' : o.tipo === 'granata' ? 'Granata' : 'Munizioni',
        tasto: k => C && C.el.querySelector('.cf-' + k)
      });
      K.icone(io); K.presenta(io, 7);
    }
    if (C) ['abilita', 'ultimate', 'ping', 'cura'].forEach(k => { C.eventi[k] = false; });
  }
  // l'anello di energia: un muro azzurro alto fino al cielo (si vede anche dalla nave), con righe che scorrono
  function anelloNova() {
    // muro di energia: pieno e luminoso alla base, sfuma salendo; righe orizzontali sottili che scorrono (niente righe verticali: da dentro sembrerebbero pioggia)
    const [cv, x] = B.tela(16, 256), g = x.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.035, 'rgba(255,255,255,.62)'); g.addColorStop(0.25, 'rgba(255,255,255,.3)'); g.addColorStop(0.7, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 16, 256);
    x.globalCompositeOperation = 'lighter'; for (let j = 8; j < 256; j += 8) { x.fillStyle = 'rgba(255,255,255,' + (0.03 + 0.05 * (j % 32 === 0)) + ')'; x.fillRect(0, j, 16, 1); }
    const tx = B.tex(cv); tx.wrapS = T.RepeatWrapping;
    zonaMesh = new T.Mesh(new T.CylinderGeometry(1, 1, 130, 160, 1, true), new T.MeshBasicMaterial({ color: 0x2bb8ff, map: tx, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false, fog: false }));
    zonaMesh.position.y = 64; zonaMesh.renderOrder = 5; scena.add(zonaMesh);
    zonaProx = new T.Mesh(new T.RingGeometry(0.992, 1, 192), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, side: T.DoubleSide, depthWrite: false })); zonaProx.rotation.x = -PI / 2; zonaProx.position.y = 0.12; scena.add(zonaProx);
  }
  // la nave da trasporto: scafo affusolato, ali, due motori accesi, luci di posizione (il muso guarda +z)
  function creaNave() {
    const g = new T.Group(), sc = B.M('#d9dde4'), sc2 = B.M('#3a3f4a'), ac = B.M('#23262e');
    const luce = c => new T.MeshBasicMaterial({ color: new T.Color(c) });
    const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
    const scafo = add(new T.CylinderGeometry(2.3, 2.7, 15, 14), sc, 0, 0, 0, PI / 2); scafo.scale.set(1, 1, 0.72);
    add(new T.SphereGeometry(2.3, 16, 10, 0, PI * 2, 0, PI / 2), sc, 0, 0, 7.5, PI / 2).scale.set(1, 1.9, 0.72);
    add(new T.CylinderGeometry(2.7, 2.2, 3, 14), sc2, 0, 0, -8.9, PI / 2).scale.set(1, 1, 0.72);
    add(new T.BoxGeometry(2.6, 0.55, 3.2), luce('#7fe9ff'), 0, 1.25, 7.6, -0.25);   // vetri della cabina
    add(new T.BoxGeometry(5.2, 0.14, 13), luce('#27d7ff'), 0, -1.94, -0.5);         // riga di luce sotto lo scafo
    [-1, 1].forEach(k => {
      const ala = add(new T.BoxGeometry(9.5, 0.35, 5.2), sc, k * 6.8, -0.4, -1.8, 0, k * 0.28, k * -0.06);
      add(new T.BoxGeometry(9.6, 0.12, 0.6), ac, k * 6.8, -0.18, -4.2 + 0.2, 0, k * 0.28, k * -0.06);
      add(new T.CylinderGeometry(1.15, 1.3, 5.4, 14), sc2, k * 5.2, -0.6, -6.2, PI / 2);
      add(new T.CircleGeometry(1.0, 20), luce('#8ff0ff'), k * 5.2, -0.6, -8.92, 0, PI);
      add(new T.SphereGeometry(0.22, 8, 6), luce(k < 0 ? '#ff3b4a' : '#3bff8a'), k * 11.3, -0.55, -3.2);
      add(new T.BoxGeometry(0.3, 3.6, 3.2), sc, k * 1.6, 2.2, -7.2, -0.35, 0, k * -0.3);
    });
    // la scia dei motori: due coni morbidi, accesi
    const sciaM = new T.MeshBasicMaterial({ color: 0x5fe6ff, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending });
    g.userData.scie = [-1, 1].map(k => add(new T.ConeGeometry(1.0, 7, 16, 1, true), sciaM, k * 5.2, -0.6, -12.4, -PI / 2));
    g.userData.lampi = g.children.filter(m => m.geometry.type === 'SphereGeometry' && m.material.color && m.material.color.r !== m.material.color.b);
    g.traverse(m => { m.castShadow = false; m.receiveShadow = false; });
    scena.add(g); naveMesh = g; aggNaveMesh(0);
  }
  function aggNaveMesh(t) {
    if (!nave || !naveMesh) return;
    const p = NV.naveA(nave, tNave); naveMesh.visible = tNave < nave.durata + 1;
    naveMesh.position.set(p.x, p.y + 3 + Math.sin(t * 1.3) * 0.25, p.z); naveMesh.rotation.set(Math.sin(t * 0.9) * 0.02, nave.yaw, Math.sin(t * 0.7) * 0.03);
    const k = 0.85 + Math.sin(t * 30) * 0.08; naveMesh.userData.scie.forEach(m => m.scale.set(k, 0.9 + Math.sin(t * 23) * 0.12, k));
    const on = (t % 1.2) < 0.12; naveMesh.userData.lampi.forEach(m => { m.visible = on; });
  }
  function aggNave(dt) {
    if (!nave) return;
    tNave += dt; const p = NV.naveA(nave, tNave), sopra = sopraMappa(p), uscita = (!sopra && p.k > 0.5) || tNave >= nave.durata;
    soldati.forEach(s => {
      if (!s.vivo || !s.nave) return;
      s.x = p.x; s.z = p.z; s.y = p.y - 2;
      if (uscita) { lanciaDaNave(s); if (s.io) annuncio('Lanciato: la nave lascia la colonia', 'neutro'); }
      else if (tNave >= s.tLancio && sopra) lanciaDaNave(s);
    });
  }
  function lanciaDaNave(s) {
    if (!s.nave) return;
    s.nave = false; s.cade = true; s.vy = 0; s.tuffo = false; s.volo = null;
    // niente teletrasporto se la nave e' gia' oltre il bordo: si rientra planando (vedi planata), la camera non scatta
    if (s.io) {
      SN.tuffo(); s.pitch = Math.min(s.pitch, -0.45); if (C) C.alzati();
      // i compagni bot si lanciano subito dopo di me, uno alla volta
      soldati.forEach(q => { if (q.bot && q.nave && q.team === s.team) q.tLancio = tNave + 0.35 + (q.idx % 4) * 0.3; });
    }
  }
  // io in aria: sulla nave, in planata, lanciato da una pedana, appeso alla teleferica
  function muoviAria(s, dt, vx, vz, L, salta) {
    if (s.nave) { if (salta) { if (sopraMappa(NV.naveA(nave, tNave))) lanciaDaNave(s); else annuncio('Aspetta di essere sopra la colonia', 'neutro'); } return; }
    if (s.fune) { const arrivo = passoFune(s, dt); if (arrivo || salta) staccaFune(s, salta && !arrivo); return; }
    if (s.volo) { volo(s, dt, vx, vz, L); return; }
    if (s.cade) planata(s, dt, L > 0.05 ? vx / L : 0, L > 0.05 ? vz / L : 0, s.pitch < -0.75, Math.min(1, L));
  }
  // planata: giu' piano andando avanti veloce; guardando in basso si scende in picchiata
  function planata(s, dt, dx, dz, tuffo, forza) {
    const K = NV.NOVA.caduta, vh = (tuffo ? K.tuffoVel : K.plana) * forza, vd = tuffo ? K.tuffo : K.lenta;
    // velocita' che cambia morbida (niente scatti passando da planata a picchiata)
    s.vCad = (s.vCad || vd) + (vd - (s.vCad || vd)) * Math.min(1, dt * 3);
    s.vhx = (s.vhx || 0) + (dx * vh - (s.vhx || 0)) * Math.min(1, dt * 2.5); s.vhz = (s.vhz || 0) + (dz * vh - (s.vhz || 0)) * Math.min(1, dt * 2.5);
    const tx = clamp(s.x, -mp.AX + 3, mp.AX - 3), tz = clamp(s.z, -mp.AZ + 3, mp.AZ - 3), dd = Math.hypot(tx - s.x, tz - s.z);
    if (dd > 1e-6) { const st = Math.min(dd, 9 * dt); s.x += (tx - s.x) / dd * st; s.z += (tz - s.z) / dd * st; }   // fuori dalla colonia: si rientra dolcemente
    else if (Math.abs(s.vhx) + Math.abs(s.vhz) > 0.01) RG.muovi3(fis, s, s.vhx * dt, s.vhz * dt, false);
    const g = RG.suolo(lista, s.x, s.z, s.y), ny = s.y - s.vCad * dt;
    s.vel = Math.hypot(s.vhx, s.vhz); s.tuffo = tuffo;
    if (ny <= g) { s.y = g; s.cade = false; s.vy = 0; s.aTerra = true; s.vCad = 0; s.vhx = s.vhz = 0; s.via = null; s.tTerra = tGara; if (s.io) { scossa = Math.min(1, scossa + 0.25); SN.calcio(); tCambio = 0.45; } }
    else s.y = ny;
  }
  // il volo dopo la pedana: la fisica normale (gravita', soffitti, atterraggio) con la spinta della pedana
  function volo(s, dt, vx, vz, L) {
    const v = s.volo, sp = VEL * 0.55; v.t += dt;
    corpoFisico(s, v.vx + (L > 0.05 ? vx * sp : 0), v.vz + (L > 0.05 ? vz * sp : 0), false, dt);
    s.vel = Math.hypot(v.vx, v.vz);
    if ((v.t > 0.15 && s.aTerra) || v.t > 8) { s.volo = null; s.via = null; }
  }
  function pedaneTutti() {
    if (!mp.pads) return;
    soldati.forEach(s => {
      if (!s.vivo || s.remoto || inAria(s) || s.scala || (s.tPad || 0) > tGara) return;
      const p = NV.pedanaSotto(mp, s); if (!p) return;
      const P_ = NV.NOVA.pedana, mv = s.io ? (s.mvL > 0.05 ? [s.mvX, s.mvZ] : null) : s.vel > 1 ? [Math.sin(s.yaw), Math.cos(s.yaw)] : null;
      const d = mv || [Math.sin(p.verso), Math.cos(p.verso)];
      s.vy = P_.vy; s.aTerra = false; s.volo = { vx: d[0] * P_.avanti, vz: d[1] * P_.avanti, t: 0 }; s.tPad = tGara + 0.9;
      if (s.io) { SN.pedana(); if (C) C.alzati(); scossa = Math.min(1, scossa + 0.15); }
      else if (io && Math.hypot(s.x - io.x, s.z - io.z) < 20) SN.pedana();
    });
  }
  // teleferica: ci si aggancia da un capo e si scorre fino all'altro; all'inizio si scivola morbidi sotto il cavo
  function aggancia(s, fv) {
    if (!fv || inAria(s)) return;
    const p0 = fv.f[fv.da];
    s.fune = { f: fv.f, da: fv.da, k: 0, t: 0, ox: s.x - p0.x, oy: s.y - p0.y, oz: s.z - p0.z }; s.vy = 0; s.scala = null; s.via = null;
    if (s.io) { SN.teleferica(); if (C) C.alzati(); }
  }
  function passoFune(s, dt) {
    const v = s.fune, arrivo = NV.passoFune(v, s, dt); v.t += dt;
    const k = Math.max(0, 1 - v.t / 0.3), e = k * k * (3 - 2 * k);
    s.x += v.ox * e; s.y += v.oy * e; s.z += v.oz * e;
    const f = v.f, p1 = f[v.da === 'a' ? 'b' : 'a'], p0 = f[v.da];
    if (!s.io && !(s.bers && s.bers.vivo)) s.yaw += clamp(angDiff(s.yaw, Math.atan2(p1.x - p0.x, p1.z - p0.z)), -dt * 5, dt * 5);
    s.vel = 0; return arrivo;
  }
  function staccaFune(s, salto) {
    const v = s.fune; s.fune = null; if (!v) return;
    const f = v.f, p0 = f[v.da], p1 = f[v.da === 'a' ? 'b' : 'a'], L = NV.lunghezzaFune(f);
    if (salto) { s.vy = 5; s.aTerra = false; s.volo = { vx: (p1.x - p0.x) / L * 6, vz: (p1.z - p0.z) / L * 6, t: 0 }; }
    else { s.vy = 0; const g = RG.suolo(lista, s.x, s.z, s.y + 0.05); if (s.y - g < 0.35) s.y = g; s.aTerra = s.y <= g + 0.01; }
  }
  // i bot in aria: si lanciano (aggNave), planano verso la loro zona o dietro al capo, usano pedane e teleferiche
  function ariaBot(b, dt) {
    if (b.nave) { b.vel = 0; return; }
    if (b.fune) { if (passoFune(b, dt)) staccaFune(b, false); return; }
    if (b.volo) { volo(b, dt, 0, 0, 0); return; }
    if (!b.cade) return;
    let m = b.meta0; const capo = capoSquadra(b);
    if (!m && capo && capo !== b) { const a = (b.idx * 2.1) % (PI * 2); m = { x: capo.x + Math.cos(a) * 3, z: capo.z + Math.sin(a) * 3 }; }
    if (!m) { planata(b, dt, 0, 0, true, 0); return; }
    const dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz);
    planata(b, dt, d > 0.5 ? dx / d : 0, d > 0.5 ? dz / d : 0, d < Math.max(4, b.y * 0.28), Math.min(1, d / 3));
    if (d > 0.5) b.yaw += clamp(angDiff(b.yaw, Math.atan2(dx, dz)), -dt * 3, dt * 3);
    b.pitch += (-0.4 - b.pitch) * Math.min(1, dt * 2);
    if (!b.cade) b.meta0 = null;
  }
  // la camera sulla nave: sotto lo scafo, si guarda intorno col dito o col mouse
  function camNave(dt) {
    const p = NV.naveA(nave, tNave);
    camFps.position.set(p.x, io.y + io.occhi, p.z); camFps.rotation.set(io.pitch, io.yaw + PI, 0);
    vista.g.visible = false; ui.scope.style.display = 'none';
  }
  /* ---------- Zona Nova: squadra, consigli e mappa grande ---------- */
  let tSq = 0;
  function aggNovaHud(dt) {
    if (ui.ann) { const su = !!ui.morte && ui.morte.style.display === 'block'; if (su !== ui.ann.classList.contains('su')) { ui.ann.classList.toggle('su', su); while (su && ui.ann.children.length > 2) ui.ann.firstChild.remove(); } }
    let tip = '';
    if (io.vivo && stato === 'gara') {
      if (io.nave) tip = sopraMappa(NV.naveA(nave, tNave)) ? (B.touch ? 'Tocca Salta per lanciarti' : 'Premi Spazio per lanciarti') : 'La nave sta arrivando sopra la colonia';
      else if (io.cade) tip = io.tuffo ? 'Picchiata' : 'Guarda in basso per scendere in picchiata';
      else if (io.fune) tip = (B.touch ? 'Tocca Salta' : 'Spazio') + ' per staccarti';
    }
    if (ui.tip._t !== tip) { ui.tip._t = tip; ui.tip.textContent = tip; ui.tip.style.display = tip ? 'block' : 'none'; }
    if ((tSq -= dt || 0) <= 0) {
      tSq = 0.15; const mates = soldati.filter(s => s.team === io.team);
      const h = mates.length < 2 ? '' : mates.map(s => { const hp = Math.round(clamp(s.hp / RG.VITA, 0, 1) * 100), sc = s.scudoMax ? Math.round(s.scudo / 100 * 100) : 0; return '<div class="' + (s.vivo ? '' : 'fuori') + (s.io ? ' io' : '') + '"><b>' + esc(s.io ? 'Tu' : s.nome) + '</b><span><em style="width:' + sc + '%;background:' + (s.scudoLiv ? NV.LIVELLI_B[s.scudoLiv].colore : 'transparent') + '"></em><u style="width:' + (s.vivo ? hp : 0) + '%"></u></span></div>'; }).join('');
      if (ui.squadra._h !== h) { ui.squadra._h = h; ui.squadra.innerHTML = h; }
    }
    ui.mappa.style.display = mappaAperta ? 'block' : 'none';
    if (mappaAperta) disegnaMappa();
  }
  function disegnaMappa() {
    const cv = ui.mappa, S = cv.width, c = cv.getContext('2d'), k = S / (2 * mp.AX), P = (x, z) => [S / 2 + x * k, S / 2 + z * k];
    c.clearRect(0, 0, S, S); c.drawImage(mini.cv, 0, 0, S, S);
    c.fillStyle = 'rgba(6,10,22,.25)'; c.fillRect(0, 0, S, S);
    // l'anello di adesso (azzurro) e il prossimo (bianco), fuori tutto scuro
    const z = zonaOra();
    if (z.r > 0) { const [x, y] = P(z.x, z.z); c.save(); c.fillStyle = 'rgba(20,90,160,.32)'; c.beginPath(); c.rect(0, 0, S, S); c.moveTo(x + z.r * k, y); c.arc(x, y, z.r * k, 0, PI * 2, true); c.fill('evenodd'); c.restore(); c.strokeStyle = '#41e6ff'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, z.r * k, 0, 7); c.stroke(); }
    if (z.prossima && z.prossima.r > 0) { const [x, y] = P(z.prossima.x, z.prossima.z); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5; c.setLineDash([6, 5]); c.beginPath(); c.arc(x, y, z.prossima.r * k, 0, 7); c.stroke(); c.setLineDash([]); }
    // la rotta della nave
    if (nave && tNave < nave.durata) { const [ax, ay] = P(nave.da.x, nave.da.z), [bx, by] = P(nave.a.x, nave.a.z), q = NV.naveA(nave, tNave), [nx, ny] = P(q.x, q.z); c.strokeStyle = 'rgba(255,214,90,.85)'; c.lineWidth = 2; c.setLineDash([10, 6]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd65a'; c.beginPath(); c.arc(nx, ny, 6, 0, 7); c.fill(); }
    // i nomi delle zone
    const fs = Math.round(clamp((mp.zone.length > 10 ? 9.5 : 13) * S / Math.max(200, cv.clientWidth || S), 11, 26)); c.font = '700 ' + fs + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    // ogni zona: il suo cerchio (quanto e' grande davvero) e un puntino; il nome accanto, dove non copre gli altri
    // (Zona Nova da 100 ha 19 zone: prima i nomi si sovrapponevano sul telefono). Se un nome proprio non ci sta resta il cerchio.
    const occupati = [], copre = b => b.x0 < 2 || b.y0 < 2 || b.x1 > S - 2 || b.y1 > S - 2 || occupati.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    mp.zone.forEach(q => { const [x, y] = P(q.x, q.z), r = Math.max(4, q.r * k); c.fillStyle = 'rgba(127,233,255,.12)'; c.strokeStyle = 'rgba(127,233,255,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#e9f6ff'; c.beginPath(); c.arc(x, y, fs * 0.2, 0, 7); c.fill(); const e = fs * 0.3; occupati.push({ x0: x - e, y0: y - e, x1: x + e, y1: y + e }); });
    mp.zone.forEach(q => {
      const [x, y] = P(q.x, q.z), r = Math.max(4, q.r * k) * 0.55, t = (q.titolo || q.nome).toUpperCase(), l = (q.lato || '').toUpperCase(), f2 = Math.round(fs * 0.72);
      c.font = '700 ' + fs + 'px system-ui,sans-serif'; const w = Math.max(c.measureText(t).width, l ? c.measureText(l).width * 0.8 : 0) + fs * 0.8, hh = l ? fs * 2.3 : fs * 1.5;
      const prove = [[x, y - r - hh / 2 - 3], [x, y + r + hh / 2 + 3], [x + r + w / 2 + 3, y], [x - r - w / 2 - 3, y], [x + r * 0.7 + w / 2, y - r * 0.7 - hh / 2], [x - r * 0.7 - w / 2, y + r * 0.7 + hh / 2], [x + r * 0.7 + w / 2, y + r * 0.7 + hh / 2], [x - r * 0.7 - w / 2, y - r * 0.7 - hh / 2]];
      let b = null; for (const [cx, cy] of prove) { const q2 = { x0: cx - w / 2, y0: cy - hh / 2, x1: cx + w / 2, y1: cy + hh / 2, cx, cy }; if (!copre(q2)) { b = q2; break; } }
      if (!b) return; occupati.push(b);
      c.fillStyle = 'rgba(8,10,20,.78)'; c.fillRect(b.x0, b.y0, w, hh); c.fillStyle = '#41e6ff'; c.fillRect(b.x0, b.y0, Math.max(2, fs * 0.14), hh);
      c.font = '700 ' + fs + 'px system-ui,sans-serif'; c.fillStyle = '#e9f6ff'; c.fillText(t, b.cx, b.cy + 0.5 - (l ? fs * 0.4 : 0));
      if (l) { c.font = '600 ' + f2 + 'px system-ui,sans-serif'; c.fillStyle = '#7fe9ff'; c.fillText(l, b.cx, b.cy + fs * 0.6); }
    });
    // compagni e io
    soldati.forEach(s => { if (!s.vivo || s.team !== io.team || s.io) return; const [x, y] = P(s.x, s.z); c.fillStyle = '#7fe9ff'; c.strokeStyle = '#08101c'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, fs * 0.46, 0, 7); c.fill(); c.stroke(); });
    if (io.vivo) { const [x, y] = P(io.x, io.z); c.save(); c.translate(x, y); c.scale(fs / 13, fs / 13); c.rotate(PI - io.yaw); c.fillStyle = '#ffe9a8'; c.strokeStyle = '#08101c'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 8); c.lineTo(0, 3); c.lineTo(-8, 8); c.closePath(); c.stroke(); c.fill(); c.restore(); }
  }
  function apriMappa(si) { if (!nova() || stato === 'menu') si = false; mappaAperta = si === undefined ? !mappaAperta : !!si; if (ui.mappa) ui.mappa.style.display = mappaAperta ? 'block' : 'none'; }
  /* ---------- Zona Nova: menu e arsenale ---------- */
  function disegnaMenuNova() {
    const g = RG.grado(statN.xp), dim = clamp(selN.dim | 0, 1, 4), nG = NV.giocatoriPer(dim), nSq = nG / dim;
    const scelta = (k, l) => l.map(([v, t]) => '<button class="' + (selN[k] === v ? 'on' : '') + '" data-k="' + k + '" data-v="' + v + '">' + t + '</button>').join('');
    ui.menu.innerHTML = '<div class="testa"><h1>ZONA NOVA</h1><p>Battle royale sulla Colonia Nova · ' + nG + ' giocatori · ' + nSq + ' squadre · ne resta in piedi una</p>' +
      '<div class="grado"><b>' + g.n + '</b><span>' + g.nome + '<small>' + statN.xp + (g.a ? ' / ' + g.a : '') + ' PE · ' + statN.vittorie + ' vittorie · ' + statN.elim + ' eliminazioni</small><u><i style="width:' + Math.round(g.k * 100) + '%"></i></u></span></div></div>' +
      '<ol class="nv-passi">' + [['Lanciati', 'dalla nave, quando vuoi'], ['Plana', 'guarda giu\' per la picchiata'], ['Raccogli', 'armi, scudi, celle, kit'], ['Resta dentro', 'l\'anello si stringe'], ['Vinci', 'ultima squadra in piedi']].map(([a, b], i) => '<li><i>0' + (i + 1) + '</i><b>' + a + '</b><small>' + b + '</small></li>').join('') + '</ol>' +
      '<div class="riga"><em>Squadra</em>' + scelta('dim', [[1, 'Da solo'], [2, 'In due'], [3, 'In tre'], [4, 'In quattro']]) + '</div>' +
      '<div class="riga"><em>Avversari</em>' + scelta('liv', RG.LIVELLI.map((l, i) => [i, l.nome])) + '</div>' +
      (NK ? (() => { const c = NK.classe(selN.classe); return '<div class="riga nv-scelta"><em>Personaggio</em><button class="nv-pers" data-a="pers" style="--c:' + c.colore + '">' + NK.svg(c.id, 'em') + '<span><b>' + esc(c.nome) + '</b><small>' + esc(c.ruolo) + ' · ' + esc(c.tattica.nome) + ' · ' + esc(c.finale.nome) + '</small></span><i>Personaggi ▸</i></button></div>'; })() : '') +
      '<div class="riga equip"><em>Armi</em><button class="armeria" data-a="arm">' + NV.TUTTE.length + ' armi a energia <i>Arsenale ▸</i></button><span class="nota">Si parte con la pistola Scintilla: il resto si trova nella colonia</span></div>' +
      '<p class="nota aiuto">' + (B.touch ? 'Telefono in orizzontale. Sinistra: muoviti. Destra: guarda. Salta per lanciarti dalla nave e per staccarti dalla teleferica. Il tasto in basso prende armi e oggetti e ti aggancia alla teleferica. Tocca MAPPA per la mappa grande.' : '<b>WASD</b> muoviti · <b>mouse</b> guarda · <b>clic</b> spara · <b>tasto destro</b> mirino · <b>Spazio</b> salta e lanciati · <b>E</b> prendi e teleferica · <b>M</b> mappa · <b>F</b> abilità · <b>X</b> finale · <b>H</b> cura · <b>T</b> segnala · <b>R</b> ricarica · <b>G</b> granata · <b>Q</b> cambia arma · <b>Maiusc</b> corri · <b>Esc</b> menu') + '</p>' +
      '<div class="piede"><button class="via" data-a="via">GIOCA</button><button class="s" data-a="cmd">Comandi</button><button class="s" data-a="esci">Esci</button></div>';
    ui.menu.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { selN[b.dataset.k] = +b.dataset.v; salvaSelN(); disegnaMenuNova(); });
    ui.menu.querySelector('[data-a=via]').onclick = () => via();
    ui.menu.querySelector('[data-a=cmd]').onclick = () => apriComandi();
    ui.menu.querySelector('[data-a=arm]').onclick = () => apriArmeria('menu');
    const bp = ui.menu.querySelector('[data-a=pers]'); if (bp) bp.onclick = () => { persVista = NK.classe(selN.classe).id; apriArmeria('menu'); };
    ui.menu.querySelector('[data-a=esci]').onclick = () => F.esci();
    ui.amici = null;
  }
  // la scelta del personaggio: sei carte a sinistra, a destra passiva, abilita' e finale del personaggio guardato
  let persVista = null;
  function disegnaPersonaggi() {
    const c = NK.classe(persVista), mia = NK.classe(selN.classe).id === c.id;
    const riga = (tipo, a, extra) => '<div class="nv-ab"><i>' + NK.svg(a.id) + '</i><span><em>' + tipo + (extra ? ' · ' + extra : '') + '</em><b>' + esc(a.nome) + '</b><small>' + esc(a.testo) + '</small></span></div>';
    ui.arm.innerHTML = '<h3>PERSONAGGI</h3><p class="nota nv-liv">Ognuno ha una passiva sempre attiva, un\'abilità che si ricarica in pochi secondi e una finale che si carica col tempo e con le eliminazioni.' + (B.touch ? '' : ' Tasti: <b>F</b> abilità · <b>X</b> finale.') + '</p>' +
      '<div class="arm-corpo nv-pg"><div class="nv-carte">' + NK.CLASSI.map(q => '<button class="nv-carta' + (q.id === c.id ? ' on' : '') + (NK.classe(selN.classe).id === q.id ? ' mia' : '') + '" data-p="' + q.id + '" style="--c:' + q.colore + '">' + NK.svg(q.id, 'em') + '<b>' + esc(q.nome) + '</b><small>' + esc(q.ruolo) + '</small></button>').join('') + '</div>' +
      '<div class="arm-dati nv-det" style="--c:' + c.colore + '"><div class="nv-testa">' + NK.svg(c.id, 'em') + '<span><h4>' + esc(c.nome) + '</h4><small>' + esc(c.ruolo) + '</small><q>' + esc(c.motto) + '</q></span></div>' +
      riga('Passiva', c.passiva) + riga('Abilità', c.tattica, 'ogni ' + c.tattica.cd + ' s') + riga('Finale', c.finale, 'carica in ' + Math.round(c.finale.carica / 60 * 10) / 10 + ' min') + '</div></div>' +
      '<div class="piede"><button data-a="scegli" class="via"' + (mia ? ' disabled' : '') + '>' + (mia ? 'Scelto' : 'Gioca con ' + esc(c.nome)) + '</button><button class="s" data-a="fatto">Fatto</button></div>';
    ui.arm.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { persVista = b.dataset.p; SN.cambio && SN.cambio(); disegnaPersonaggi(); });
    ui.arm.querySelector('[data-a=scegli]').onclick = () => { selN.classe = c.id; salvaSelN(); SN.pronta && SN.pronta(); disegnaPersonaggi(); };
    ui.arm.querySelector('[data-a=fatto]').onclick = () => { persVista = null; chiudiArmeria(); };
  }
  function disegnaArsenale() {
    if (persVista) return disegnaPersonaggi();
    if (!armaVista || NV.TUTTE.indexOf(armaVista) < 0) armaVista = NV.TUTTE[0];
    const a = RG.ARMI[armaVista], st = RG.statistiche(armaVista), sc = a.scheda || {}, colpi = n => (n === Infinity ? '—' : n);
    const carta = id => { const w = RG.ARMI[id]; if (!fotoArma[id] && !fotoDaFare.includes(id)) fotoDaFare.push(id); return '<button class="carta' + (id === armaVista ? ' vista on' : '') + '" data-w="' + id + '"><img data-foto="' + id + '" alt=""' + (fotoArma[id] ? ' src="' + fotoArma[id] + '"' : '') + '><b>' + esc(w.nome) + '</b><small>' + esc(w.tipo) + '</small></button>'; };
    ui.arm.innerHTML = '<h3>ARSENALE DELLA COLONIA</h3><p class="nota nv-liv">Non si scelgono prima: si trovano nella colonia, in quattro livelli · ' + NV.LIVELLI_B.map(l => '<b style="color:' + l.colore + '">' + l.nome + '</b>').join(' · ') + '</p>' +
      '<div class="arm-corpo"><div class="arm-scelte"><em class="tit">Armi principali</em><div class="carte">' + NV.PRIMARIE.map(carta).join('') + '</div><em class="tit">Pistole</em><div class="carte">' + NV.SECONDARIE.map(carta).join('') + '</div></div>' +
      '<div class="arm-dati"><h4>' + esc(a.nome) + ' <small>' + esc(a.tipo) + '</small></h4>' +
      barra('Danno', st.danno) + barra('Gittata', st.gittata) + barra('Cadenza', st.cadenza) + barra('Precisione', st.precisione) + barra('Mobilità', st.mobilita) + barra('Controllo', st.controllo) +
      '<p class="colpi">Spegne uno senza scudo con <b>' + colpi(st.vicino) + '</b> ' + (a.pallini ? 'colpo pieno' : 'colpi') + ' da vicino, <b>' + colpi(st.lontano) + '</b> da lontano</p>' +
      (sc.nota ? '<p class="sch">' + esc(sc.nota) + '</p>' : '') + '<dl>' + [['Officina', (sc.paese || '') + ', ' + (sc.anno || '')], ['Energia', sc.calibro], ['Caricatore', sc.colpi + ' colpi'], ['Cadenza', sc.cadenza], ['Peso', sc.peso], ['Lunghezza', sc.lunghezza]].map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v || '') + '</dd>').join('') + '</dl></div></div>' +
      '<div class="piede"><button data-a="fatto">Fatto</button></div>';
    ui.arm.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { armaVista = b.dataset.w; disegnaArsenale(); });
    ui.arm.querySelector('[data-a=fatto]').onclick = chiudiArmeria;
  }

  /* ---------- il tasto delle azioni (piazza, spegni, prendi) ---------- */
  let tastoGiu = false;
  function pulsanteAzione(puo, dt) {
    const el = ui.azione;
    if (!puo || !io.vivo) { if (azione) { azione = null; } el.style.display = 'none'; return; }
    el.style.display = 'flex';
    if (!azione || azione.tipo !== puo.tipo || azione.sito !== puo.sito) azione = Object.assign({}, puo, { k: 0 });
    if (el.dataset.t !== puo.testo) { el.dataset.t = puo.testo; el.querySelector('span').textContent = puo.testo + (B.touch ? '' : ' (E)'); }
    if (puo.tot === 0) { if (tastoGiu) { tastoGiu = false; if (puo.tipo === 'fune') aggancia(io, puo.v); else raccogli(io, puo.o, true); } azione.k = 0; el.style.setProperty('--k', '0%'); return; }
    if (tastoGiu) azione.k += dt; else azione.k = 0;
    el.style.setProperty('--k', Math.round(azione.k / puo.tot * 100) + '%');
    if (azione.k >= puo.tot) { completaAzione(io, azione); azione = null; tastoGiu = false; }
  }

  /* ---------- HUD ---------- */
  function annuncio(t, tipo) {
    // stesso tipo di messaggio ancora a schermo (es. "Squadra eliminata · ne restano N" con 33 squadre): si aggiorna quello, non se ne impila un altro
    const k = String(t).split('·')[0].trim(), gia = [...ui.ann.children].find(x => x.dataset.k === k && !x.classList.contains('via'));
    const d = gia || document.createElement('div'); d.className = 'fr-ann ' + (tipo || ''); d.textContent = t; d.dataset.k = k; if (!gia) ui.ann.appendChild(d);
    // col pannello di eliminazione aperto ne restano al massimo due (sotto c'e' il pannello)
    const morto = !!ui.morte && ui.morte.style.display === 'block'; ui.ann.classList.toggle('su', morto);
    while (ui.ann.children.length > (morto ? 2 : 3)) ui.ann.firstChild.remove();
    clearTimeout(d._t1); clearTimeout(d._t2); d._t1 = setTimeout(() => d.classList.add('via'), 2600); d._t2 = setTimeout(() => d.remove(), 3200);
  }
  let xpPartita = 0;
  function xp(n, motivo) {
    xpPartita += n; const d = document.createElement('div'); d.className = 'fr-xp'; d.innerHTML = '<b>+' + n + '</b> ' + esc(motivo); ui.punti.appendChild(d);
    while (ui.punti.children.length > 4) ui.punti.firstChild.remove(); setTimeout(() => d.remove(), 1800);
  }
  function feed(da, v, arma, testa) {
    const col = s => modo.squadre ? RG.SQUADRE[s.team].colore : nova() && io && s.team === io.team ? '#7fe9ff' : s.io ? '#7fd0ff' : '#ff8a7a';
    const nm = s => '<b style="color:' + col(s) + '">' + esc(s.io ? 'Tu' : s.nome) + '</b>';
    const ico = arma === 'granata' ? '💥' : arma === 'calcio' ? '👊' : arma === 'buio' ? (nova() ? '⚡' : '🌑') : arma === 'pioggia' ? '🌠' : arma === 'cometa' ? '☄️' : arma === 'sigillo' ? '💠' : '<i>' + esc((RG.ARMI[arma] || {}).nome || '') + '</i>';
    const d = document.createElement('div'); if ((da && da.io) || v.io) d.className = 'io'; d.innerHTML = (da ? nm(da) + ' ' : '') + ico + (testa ? ' 🎯' : '') + ' ' + nm(v); ui.feed.appendChild(d);
    while (ui.feed.children.length > 5) ui.feed.firstChild.remove(); setTimeout(() => d.remove(), 5000);
  }
  function segnaColpo(testa) { tColpo = 0.18; ui.hit.className = 'fr-hit on' + (testa ? ' testa' : ''); if (testa) SN.testa(); else SN.colpito(); }
  function mostraDanno(da) {
    if (!da || da === io) return; const rel = angDiff(io.yaw, Math.atan2(da.x - io.x, da.z - io.z));
    const d = document.createElement('div'); d.className = 'fr-dir'; d.style.transform = 'rotate(' + (-rel * 180 / PI) + 'deg)'; ui.dir.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  function mortoIo(da, testa, arma) {
    io.tMorte = modo.rinascita || 0; spettaI = 0; io.uccisore = da && da !== io ? da : null;
    ui.morte.innerHTML = '<div>' + (da && da !== io ? 'Eliminato da <b>' + esc(da.nome) + '</b>' + (testa ? ' · colpo alla testa' : '') : arma === 'buio' ? (nova() ? 'L\'anello di energia ti ha spento' : 'Il buio del Re ti ha spento') : 'Ti sei eliminato da solo') + '</div>' + (modo.id === 'ultima' ? '<small>Sei arrivato ' + io.posto + '°</small>' : nova() ? '<small>' + (io.posto ? 'La tua squadra e\' arrivata ' + io.posto + '°' : 'La tua squadra e\' ancora in gioco') + '</small>' : '') + '<small id="fr-rinasci"></small>' + (br() && !gara ? '<button data-a="ris">Vai ai risultati</button>' : '');
    ui.morte.style.display = 'block'; aggSerieHud();
    const r = ui.morte.querySelector('[data-a=ris]'); if (r) r.addEventListener('pointerdown', e => { e.stopPropagation(); fine(null); });
    if (C) C.mostra(false);
  }
  function aggSerieHud() {
    ui.serie.innerHTML = serieIo.map((id, i) => { const s = RG.SERIE.find(q => q.id === id); return '<button data-i="' + i + '">' + ({ gufo: '🦉', pioggia: '🌠', cometa: '☄️' }[id]) + '<span>' + s.nome + '</span></button>'; }).join('');
    ui.serie.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); const i = +b.dataset.i, id = serieIo[i]; if (!id || !io.vivo) return; serieIo.splice(i, 1); usaSerie(io, id); if (gara) { mieAzioni.push([++nSpari.n, 'serie', id]); if (mieAzioni.length > 3) mieAzioni.shift(); } aggSerieHud(); }));
  }
  const fmtT = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let hudK = '';
  function aggHud(dt) {
    // barra in alto
    let h = '';
    if (modo.squadre) {
      const mio = io.team, a = mio, b = 1 - mio, sc = q => modo.id === 'sigillo' ? vinti[q] : Math.floor(punti[q]);
      const lim = modo.id === 'scontro' ? limite : modo.id === 'dominio' ? modo.limite : modo.vinti;
      h = '<span class="sq" style="--c:' + RG.SQUADRE[a].colore + '"><i>' + RG.SQUADRE[a].corto + '</i><b>' + sc(a) + '</b></span><span class="tm">' + (modo.id === 'sigillo' && sig.piazzato ? '💠 ' + fmtT(sig.miccia) : fmtT(tGara)) + '<small>' + (modo.id === 'sigillo' ? 'Round ' + (round + 1) + ' · ' + (attaccanti() === mio ? 'Attacchi' : 'Difendi') : 'a ' + lim) + '</small></span><span class="sq" style="--c:' + RG.SQUADRE[b].colore + '"><b>' + sc(b) + '</b><i>' + RG.SQUADRE[b].corto + '</i></span>';
      if (modo.id === 'dominio') h += '<span class="lp">' + lampioni.map(l => '<em style="--c:' + colSq(l.own) + ';--k:' + Math.round(l.k * 100) + '%;--cc:' + colSq(l.cap) + '">' + l.nome + '</em>').join('') + '</span>';
      if (modo.id === 'sigillo') h += '<span class="vv">' + [mio, 1 - mio].map(t => soldati.filter(s => s.team === t).map(s => '<i style="background:' + (s.vivo ? RG.SQUADRE[t].colore : 'rgba(255,255,255,.18)') + '"></i>').join('')).join('<u></u>') + '</span>';
    } else if (nova()) {
      const z = zonaOra();
      h = '<span class="tm">' + NV.squadreVive(soldati) + '<small>squadre</small></span><span class="tm">' + soldati.filter(s => s.vivo).length + '<small>in gioco</small></span><span class="tm an">' + (z.r > 0 ? fmtT(z.tra) : '—') + '<small>' + (z.chiude ? 'l\'anello si stringe' : 'l\'anello si chiude tra') + '</small></span><span class="tm">' + io.elim + '<small>eliminazioni</small></span>';
    } else {
      const z = RG.zona(cerchi, tGara);
      h = '<span class="tm">' + soldati.filter(s => s.vivo).length + '<small>in gioco</small></span><span class="tm">' + (z.r > 0 ? fmtT(z.tra) : '—') + '<small>' + (z.chiude ? 'il buio avanza' : 'il buio si muove tra') + '</small></span><span class="tm">' + io.elim + '<small>eliminazioni</small></span>';
    }
    if (h !== hudK) { ui.top.innerHTML = h; hudK = h; }
    // vita (e corazza in Ultima Luce)
    const hp = clamp(io.hp / RG.VITA, 0, 1);
    ui.vita.style.setProperty('--v', (hp * 100) + '%'); ui.vita.style.setProperty('--s', (io.scudo / (nova() ? 100 : RG.ULTIMA.corazza) * 100) + '%'); ui.vita.classList.toggle('scudo', br());
    if (nova()) { ui.vita.style.setProperty('--sc', io.scudoLiv ? NV.LIVELLI_B[io.scudoLiv].colore : '#4aa3ff'); aggNovaHud(dt); }
    const nv = Math.max(0, Math.ceil(io.hp)); if (ui.vitaN._n !== nv) { ui.vitaN._n = nv; ui.vitaN.textContent = nv; ui.vita.classList.toggle('media', hp <= 0.6 && hp > 0.3); ui.vita.classList.toggle('poca', hp <= 0.3); }
    ui.rosso.style.opacity = io.vivo ? clamp((0.7 - hp) * 1.4, 0, 0.85) : 0;
    // mirino che si allarga sparando e muovendosi
    const w = io.armi[io.ai] || io.armi[0];
    if (w) { const d = RG.ARMI[w.id], g = 6 + (d.disp * 260 + (w.arma.calore || 0) * 14 + (C.dir ? C.dir.L * 8 : 0) + (d.pallini ? 18 : 0)) * (1 - mirK); ui.mir.style.setProperty('--g', g.toFixed(1) + 'px'); ui.mir.style.opacity = mirK > 0.6 ? 0 : 1; }
    if (tColpo > 0 && (tColpo -= dt) <= 0) ui.hit.className = 'fr-hit';
    // nome dell'avversario sotto il mirino
    const sotto = io.vivo ? RG.colpo(lista, occhio(io), RG.direzione(io.yaw, io.pitch), 80, soldati.filter(q => q.vivo && q !== io)) : null;
    const nm = sotto && sotto.chi ? sotto.chi : null, tx = nm ? (nemici(io, nm) ? '<b class="nem">' : '<b>') + esc(nm.nome) + '</b>' : '';
    if (ui.nome._t !== tx) { ui.nome.innerHTML = tx; ui.nome._t = tx; }
    radar();
  }
  function radar() {
    const c = ui.radar.getContext('2d'), S = ui.radar.width, R = S / 2, vista_ = mp.id === 'ultima' || mp.grande ? 55 : 32, k = R / vista_;
    c.save(); c.clearRect(0, 0, S, S);
    c.fillStyle = '#14161b'; c.fillRect(0, 0, S, S);
    c.translate(R, R); c.rotate(io.yaw - PI);
    const mk = mini.k, sc = k / mk; c.save(); c.scale(sc, sc); c.globalAlpha = 0.9; c.drawImage(mini.cv, -mini.ox - io.x * mk, -mini.oz - io.z * mk); c.restore();
    const P = (x, z) => [(x - io.x) * k, (z - io.z) * k];
    if (modo.id === 'dominio') lampioni.forEach(l => { const [x, y] = P(l.x, l.z); c.fillStyle = colSq(l.own); c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); c.save(); c.translate(x, y); c.rotate(PI - io.yaw); c.fillStyle = '#1a1622'; c.font = 'bold 9px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l.nome, 0, 0.5); c.restore(); });
    if (modo.id === 'sigillo') { mp.siti.forEach(st => { const [x, y] = P(st.x, st.z); c.strokeStyle = '#ffd36a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, RG.SIGILLO.raggio * k, 0, 7); c.stroke(); c.save(); c.translate(x, y); c.rotate(PI - io.yaw); c.fillStyle = '#ffd36a'; c.font = 'bold 10px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(st.id, 0, 0); c.restore(); }); if (sig.aTerra || sig.piazzato) { const [x, y] = P(sig.x, sig.z); c.fillStyle = sig.piazzato ? '#ff6a5a' : '#9fe9ff'; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4, y); c.lineTo(x, y + 5); c.lineTo(x - 4, y); c.fill(); } }
    if (br()) { const z = zonaOra(); [[z, nova() ? '#41e6ff' : '#c08aff', 2], [z.prossima, '#ffffff', 1]].forEach(([q, col, lw]) => { if (!q || q.r <= 0) return; const [x, y] = P(q.x, q.z); c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(x, y, q.r * k, 0, 7); c.stroke(); }); }
    const vedeTutti = modo.squadre ? gufo[io.team] > tGara : (io.gufo || 0) > tGara;
    soldati.forEach(s => {
      if (!s.vivo || s === io) return; const amico = !nemici(io, s); if (!amico && !(s.tRadar > 0 || vedeTutti)) return;
      const [x, y] = P(s.x, s.z); c.fillStyle = amico ? (nova() ? '#7fe9ff' : '#7fd0ff') : '#ff5a4a'; c.strokeStyle = 'rgba(12,14,18,.85)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.stroke();
    });
    c.restore();
    // cornice: anello di distanza, cono di vista, bordo scuro e la mia freccia
    c.strokeStyle = 'rgba(244,236,216,.16)'; c.lineWidth = 1; c.beginPath(); c.arc(R, R, R * 0.5, 0, 7); c.stroke(); c.beginPath(); c.arc(R, R, R * 0.98, 0, 7); c.stroke();
    const cono = c.createRadialGradient(R, R, 0, R, R, R * 0.8); cono.addColorStop(0, 'rgba(255,233,168,.34)'); cono.addColorStop(1, 'rgba(255,233,168,0)'); c.fillStyle = cono; c.beginPath(); c.moveTo(R, R); c.arc(R, R, R * 0.8, -PI / 2 - 0.62, -PI / 2 + 0.62); c.closePath(); c.fill();
    const bordo = c.createRadialGradient(R, R, R * 0.8, R, R, R * 1.42); bordo.addColorStop(0, 'rgba(12,14,18,0)'); bordo.addColorStop(1, 'rgba(12,14,18,.7)'); c.fillStyle = bordo; c.fillRect(0, 0, S, S);
    c.fillStyle = '#ffe9a8'; c.strokeStyle = 'rgba(12,14,18,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(R, R - 9); c.lineTo(R + 6.5, R + 6); c.lineTo(R, R + 2.5); c.lineTo(R - 6.5, R + 6); c.closePath(); c.stroke(); c.fill();
  }

  /* ---------- avatar degli altri ---------- */
  /* Zona Nova da 100: i giocatori lontani (oltre 40 m, a parte i compagni) non sono i pupazzetti veri (43 pezzi l'uno,
     cioe' 43 disegni ciascuno) ma una figura sola, uguale per tutti, disegnata in un colpo per tutti (InstancedMesh).
     A 40 m un giocatore e' alto una ventina di pixel: forma, colori e posa sono gli stessi, il telefono fa un decimo del lavoro. */
  const LOD_AV = 40;
  let folla = null;
  function creaFolla() {
    const b = soldati.find(q => q.bot && q.av && !q.av.vero); if (!b) return null;
    const r = b.av.root, p0 = r.position.clone(), ry = r.rotation.clone(), vis = r.visible; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); r.visible = true;
    // la posa con l'arma (come in aggAvatar)
    const P_ = b.av.parti; P_.bR.rotation.x = -1.35; P_.bR.rotation.z = -0.3; P_.bL.rotation.x = -1.3; P_.bL.rotation.z = 0.75;
    r.updateMatrixWorld(true);
    const pos = [], nor = [], col = [], c = new T.Color();
    r.traverse(m => {
      if (!m.isMesh || m.isSprite || m === b.et || (b.et && b.et.children.includes(m))) return;
      let o = m, vivo = true; while (o && o !== r) { if (!o.visible) vivo = false; o = o.parent; } if (!vivo) return;
      const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (!mt || mt.visible === false || mt.side === T.BackSide || (mt.transparent && mt.opacity < 0.5)) return;
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()); g.applyMatrix4(m.matrixWorld); if (!g.attributes.normal) g.computeVertexNormals();
      const pp = g.attributes.position, nn = g.attributes.normal, cc = g.attributes.color, base = mt.color || c.set(1, 1, 1);
      for (let i = 0; i < pp.count; i++) { pos.push(pp.getX(i), pp.getY(i), pp.getZ(i)); nor.push(nn.getX(i), nn.getY(i), nn.getZ(i)); const k = mt.vertexColors && cc ? [cc.getX(i), cc.getY(i), cc.getZ(i)] : [1, 1, 1]; col.push(base.r * k[0], base.g * k[1], base.b * k[2]); }
      g.dispose();
    });
    r.position.copy(p0); r.rotation.copy(ry); r.visible = vis; r.updateMatrixWorld(true);
    if (!pos.length) return null;
    // semplificata: ogni punto finisce nel centro del suo cubetto, i triangoli diventati piatti si buttano
    // (da 13 mila a 5 mila triangoli entro 90 m, ~2 mila oltre; a quella distanza non si vede nessuna differenza)
    const semplifica = Q => {
      const celle = new Map(), cid = i => { const k = Math.round(pos[i] / Q) + ',' + Math.round(pos[i + 1] / Q) + ',' + Math.round(pos[i + 2] / Q); let c = celle.get(k); if (!c) celle.set(k, c = { x: 0, y: 0, z: 0, n: 0 }); c.x += pos[i]; c.y += pos[i + 1]; c.z += pos[i + 2]; c.n++; return c; };
      const tri = []; for (let i = 0; i < pos.length; i += 9) { const a = cid(i), b = cid(i + 3), d = cid(i + 6); if (a !== b && b !== d && a !== d) tri.push([a, b, d, i]); }
      const P = [], Cc = []; tri.forEach(([a, b, d, i]) => { [a, b, d].forEach(q => P.push(q.x / q.n, q.y / q.n, q.z / q.n)); const rgb = [0, 1, 2].map(k => (col[i + k] + col[i + 3 + k] + col[i + 6 + k]) / 3); Cc.push(...rgb, ...rgb, ...rgb); });
      const ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ge.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); ge.computeVertexNormals();
      const im = new T.InstancedMesh(ge, mat, Math.max(128, soldati.length)); im.count = 0; im.frustumCulled = false; im.name = 'fronte:folla'; scena.add(im);
      return { im, n: 0, tri: P.length / 9 };
    };
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), vicini = semplifica(0.075), lontani = semplifica(0.14);
    return { livelli: [vicini, lontani], mat, M: new T.Matrix4(), Q: new T.Quaternion(), E: new T.Euler(), V: new T.Vector3(), S: new T.Vector3(1, 1, 1), fr: new T.Frustum(), PM: new T.Matrix4(), sf: new T.Sphere(new T.Vector3(), 3) };   // un po' largo: la camera del passo prima
  }
  function liberaFolla() { if (!folla) return; folla.livelli.forEach(l => { if (scena) scena.remove(l.im); l.im.geometry.dispose(); }); folla.mat.dispose(); folla = null; }
  function inFolla(s, y, inc, d) {
    const f = folla; f.sf.center.set(s.x, y + 0.8, s.z); if (!f.fr.intersectsSphere(f.sf)) return;   // fuori dallo schermo: niente
    const l = f.livelli[d > 90 ? 1 : 0]; if (l.n >= l.im.instanceMatrix.count) return;
    f.E.set(inc, s.yaw, 0); f.Q.setFromEuler(f.E); f.V.set(s.x, y, s.z); f.M.compose(f.V, f.Q, f.S); l.im.setMatrixAt(l.n++, f.M);
  }

  function aggAvatar(dt0, t) {
    let nOmbre = 0; const cp = camFps && camFps.position, molti = soldati.length > 30;
    if (molti && nova() && !folla) folla = creaFolla();
    if (folla) { folla.livelli.forEach(l => { l.n = 0; }); camFps.updateMatrixWorld(); folla.PM.multiplyMatrices(camFps.projectionMatrix, camFps.matrixWorldInverse); folla.fr.setFromProjectionMatrix(folla.PM); }
    soldati.forEach(s => {
      let dt = dt0;
      if (!s.av) return; const r = s.av.root, sc0 = s.av.vero ? 1 : 0.9;
      // con tanti giocatori (Zona Nova da 100): lontanissimi non si disegnano, lontani si animano 8 volte al secondo
      if (s.nave && s.vivo) { r.visible = false; return; }
      if (s.velo > 0 && s.vivo && !s.io) { r.visible = false; return; }   // ancora dentro la nave: non si vede, niente posa da calcolare
      if (molti && cp && s.vivo && !s.io) {
        const d = Math.hypot(s.x - cp.x, s.z - cp.z, (s.y || 0) - cp.y), mio = io && s.team === io.team;
        if (d > 190 && !mio) { r.visible = false; return; }
        if (folla && d > LOD_AV && !mio && !(spetta && spetta === s)) { r.visible = false; inFolla(s, yVista(s, dt), nova() ? (s.cade ? (s.tuffo ? 1.2 : 0.8) : s.volo ? 0.18 : 0) : 0, d); return; }
        if (d > 30) { s.tAv = (s.tAv || 0) + dt; if (s.tAv < (d > 65 ? 0.12 : 0.05)) { r.position.set(s.x, yVista(s, dt), s.z); r.rotation.y = s.yaw; r.visible = !s.nave; return; } dt = s.tAv; }
        s.tAv = 0;
      }
      if (!s.vivo) {
        if (s.morto > 0) { s.morto += dt; r.rotation.x = -Math.min(1, s.morto * 3) * PI / 2 * 0.9; const k = clamp(1.4 - s.morto, 0, 1); r.scale.setScalar(sc0 * (0.3 + 0.7 * k)); if (s.morto > 1.4) r.visible = false; }
        return;
      }
      r.visible = !(spetta && spetta === s) && !s.nave; r.scale.setScalar(sc0);
      r.position.set(s.x, yVista(s, dt), s.z); r.rotation.y = s.yaw;
      // Zona Nova: in planata ci si stende in avanti (di piu' in picchiata), braccia aperte; sulla teleferica braccia in alto. Tutto sfumato, niente scatti
      const inc = nova() ? (s.cade ? (s.tuffo ? 1.2 : 0.8) : s.volo ? 0.18 : 0) : 0; s.inc = (s.inc || 0) + (inc - (s.inc || 0)) * Math.min(1, dt * 5); r.rotation.x = s.inc;
      s.kc = (s.kc || 0) + ((s.cade ? 1 : 0) - (s.kc || 0)) * Math.min(1, dt * 6); s.kf = (s.kf || 0) + ((s.fune ? 1 : 0) - (s.kf || 0)) * Math.min(1, dt * 8);
      if (r.visible) { const pav = mp.piani ? RG.suolo(lista, s.x, s.z, s.y + 0.05) : 0, su = s.y - pav; if (su < 3) ombre.metti(nOmbre++, s.x, s.z, 1.15 - Math.min(0.5, su * 0.2), pav); }
      if (s.av.vero) { s.av.aggiorna(dt, s, t); if (s.et) s.et.visible = true; return; }
      s.av.aggiorna(dt, nova() && inAria(s) ? 0 : s.vel, t);
      // posa con l'arma: braccia avanti, il busto segue lo sguardo
      const P_ = s.av.parti, p = s.pitch || 0;
      P_.bR.rotation.x = -1.35 - p * 0.9; P_.bR.rotation.z = -0.3; P_.bL.rotation.x = -1.3 - p * 0.9; P_.bL.rotation.z = 0.75;
      s.gun.rotation.x = -p; s.av.corpo.position.y -= (1.8 - s.alt) * 0.42;
      // sulla scaletta: arma a tracolla, mani sui pioli e gambe che salgono un piolo alla volta (fase dall'altezza: si ferma se si ferma)
      const suScala = !!s.scala; s.gun.visible = !suScala;
      if (suScala) {
        const f = (s.yv === undefined ? s.y : s.yv) / 0.6 * PI * 2, a1 = Math.sin(f), a2 = Math.sin(f + PI);
        r.rotation.y = Math.atan2(-s.scala.nx, -s.scala.nz);
        P_.bR.rotation.x = -2.7 + a1 * 0.35; P_.bR.rotation.z = -0.12; P_.bL.rotation.x = -2.7 + a2 * 0.35; P_.bL.rotation.z = 0.12;
        P_.gR.rotation.x = -0.35 - Math.max(0, a2) * 0.7; P_.gL.rotation.x = -0.35 - Math.max(0, a1) * 0.7;
      }
      if (s.kc > 0.01 || s.kf > 0.01) {
        const mix = (o, k, x, z) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; };
        mix(P_.bR, s.kc, -0.35, -1.25); mix(P_.bL, s.kc, -0.35, 1.25); mix(P_.bR, s.kf, -2.95, -0.12); mix(P_.bL, s.kf, -2.95, 0.12);
      }
      if (s.et) s.et.visible = s.vivo;
    });
    if (folla) folla.livelli.forEach(l => { l.im.count = l.n; l.im.instanceMatrix.needsUpdate = true; });
    ombre.fine(nOmbre);
  }

  /* ---------- flusso della partita ---------- */
  let spetta = null;
  function preparaPartita(o) {
    // o = { modo, mappa (id o seme per Ultima Luce), squadre: [[{id,nome,look,bot,io,remoto}], ...], seme }
    modo = RG.MODALITA[o.modo]; nPartita++;
    const mappa = o.modo === 'ultima' ? RG.mappaUltima(o.seme) : o.modo === 'nova' ? NV.mappaNova(o.seme) : RG.MAPPE[o.mappa];
    preparaMappa(mappa);
    nave = null; tNave = 0; naveMesh = null; mappaAperta = false;
    punti = [0, 0]; vinti = [0, 0]; round = 0; gufo = [0, 0]; xpPartita = 0; granate.length = 0; effetti.length = 0; serieIo.length = 0; lampioni = []; sig = null; bottino = []; bot3 = null; cerchi = null; zonaMesh = null; spetta = null; fineInfo = null; azione = null;
    soldati = o.giocatori.map((g, i) => nuovoSoldato(Object.assign({ conAvatar: false, idx: i, lvl: RG.LIVELLI[o.modo === 'nova' ? selN.liv : sel.liv], tVede: Math.random() * 0.2, classe: g.io ? sel.classe : g.classe !== undefined ? g.classe : Math.floor(Math.random() * RG.CLASSI.length) }, g)));
    io = soldati.find(s => s.io);
    soldati.forEach(s => { if (!s.io) creaAvatar(s); });
    limite = RG.limiteScontro(Math.max(...[0, 1].map(t => soldati.filter(s => s.team === t).length)));
    if (modo.id === 'dominio') preparaLampioni();
    if (modo.id === 'sigillo') preparaSiti();
    if (modo.id === 'ultima') { preparaUltima(); const part = RG.partenzeUltima(mp, soldati.length, o.seme); soldati.forEach((s, i) => { s.armi = [armaDi(s.io ? (sel.secondaria || 'm9') : RG.SECONDARIE[Math.floor(Math.random() * RG.SECONDARIE.length)], 0)]; s.ai = 0; s.granate = 0; s.scudo = 0; nasci(s, part[i % part.length]); s.y = 26 + Math.random() * 6; s.cade = true; cambiaSagoma(s); }); }
    else if (modo.id === 'nova') preparaNova(o);
    else if (modo.id === 'sigillo') { nuovoRoundSigillo(); soldati.forEach(s => nasci(s)); }
    else soldati.forEach(s => nasci(s));
    aggVista(true); hud.classList.remove('menu'); ui.fine.style.display = 'none'; ui.morte.style.display = 'none'; ui.azione.style.display = 'none'; ui.pausa.hidden = true; ui.arm.hidden = true; ui.menu.style.visibility = ''; hudK = ''; ui.feed.innerHTML = ''; ui.ann.innerHTML = ''; aggSerieHud();
    hud.classList.toggle('ultima', br()); hud.classList.toggle('nova', nova());
    stato = 'conto'; tStato = 3.4; semOld = -1;
    tGara = br() ? 0 : modo.tempo;
  }
  function nuovoRound() {
    round++; nuovoRoundSigillo(); granate.forEach(g => scena.remove(g.m)); granate.length = 0;
    soldati.forEach(s => nasci(s)); aggVista(true); ui.morte.style.display = 'none'; spetta = null;
    stato = 'conto'; tStato = 3.4; semOld = -1; tGara = modo.tempo;
    if (round === modo.cambio) annuncio('Si cambia: ora ' + (attaccanti() === io.team ? 'attacchi tu' : 'difendi tu'), 'neutro');
  }
  function giocatoriLocali() {
    const demo = window.CONFIG.utentiDemo.slice().sort(() => Math.random() - 0.5), mio = B.app.io.av.look, nick = (window.Gioco && window.Gioco.stato.giocatore && window.Gioco.stato.giocatore.nick) || 'Tu';
    const l = [{ id: mioId, nome: nick, look: mio, io: true, team: 0 }];
    if (variante === 'nova') { const dim = clamp(selN.dim | 0, 1, 4), nG = NV.giocatoriPer(dim), sq = NV.squadre(nG, dim); l[0].team = 0; for (let i = 1; i < nG; i++) { const giro = Math.floor(i / demo.length); l.push({ id: 'b' + i, nome: demo[i % demo.length].nick + (giro ? String(giro + 1) : ''), look: demo[i % demo.length].look, bot: true, team: sq[i] }); } return l; }
    if (sel.modo === 'ultima') { for (let i = 1; i < RG.MODALITA.ultima.giocatori; i++) l.push({ id: 'b' + i, nome: demo[i].nick, look: demo[i].look, bot: true, team: i }); return l; }
    for (let i = 1; i < sel.n; i++) l.push({ id: 'b' + i, nome: demo[i].nick, look: demo[i].look, bot: true, team: 0 });
    for (let i = 0; i < sel.n; i++) l.push({ id: 'b' + (sel.n + i), nome: demo[sel.n + i].nick, look: demo[sel.n + i].look, bot: true, team: 1 });
    return l;
  }
  function via() {
    SN.sblocca();
    if (variante === 'nova') { gara = 0; preparaPartita({ modo: 'nova', seme: 1 + Math.floor(Math.random() * 1e9), giocatori: giocatoriLocali() }); return; }
    if (amiciQui().some(r => r.d.st === 'menu')) { avviaGara(); return; }
    gara = 0;
    const m = sel.mappa === 'caso' ? RG.ELENCO_MAPPE[Math.floor(Math.random() * RG.ELENCO_MAPPE.length)] : sel.mappa;
    preparaPartita({ modo: sel.modo, mappa: m, seme: 1 + Math.floor(Math.random() * 1e9), giocatori: giocatoriLocali() });
  }
  function fine(vincitore) {
    // vincitore: squadra (0/1), -1 pareggio; in Ultima Luce: il soldato rimasto (o null)
    stato = 'fine'; apriMappa(false); if (C) C.mostra(false); ui.morte.style.display = 'none'; pulsanteAzione(null, 0);
    let vinto = false, par = false, posto = 0;
    if (modo.squadre) { vinto = vincitore === io.team; par = vincitore === -1; }
    else if (nova()) { const vive = soldati.some(q => q.vivo && q.team === io.team); posto = vive ? (NV.squadreVive(soldati) <= 1 ? 1 : NV.squadreVive(soldati)) : io.posto || NV.squadreVive(soldati) + 1; vinto = posto === 1; }
    else { posto = io.vivo ? 1 : io.posto || soldati.length; vinto = posto === 1; }
    const nSq = nova() ? new Set(soldati.map(q => q.team)).size : 0;
    const xpTot = xpPartita + RG.XP.partita + (vinto ? RG.XP.vittoria : 0) + (posto ? Math.max(0, (nova() ? nSq : soldati.length) - posto) * RG.XP.posto * (nova() ? 3 : 1) : 0);
    const st_ = nova() ? statN : stat;
    const gr0 = RG.grado(st_.xp); st_.xp += xpTot; st_.partite++; if (vinto) st_.vittorie++; st_.elim += io.elim; st_.morti += io.morti; if (posto === 1) st_.primi++; if (nova()) salvaStatN(); else salvaStat();
    const gr1 = RG.grado(st_.xp);
    const premio = B.Eco && B.Eco.premioGioco ? (nova() ? B.Eco.premioGioco('nova', NV.premio({ squadre: nSq, posto, elim: io.elim })) : B.Eco.premioGioco('fronte', RG.premio({ modo: modo.id, vinto, pareggio: par, posto, giocatori: soldati.length, online: !!gara }))) : 0;
    if (B.Miss && B.Miss.ev) { B.Miss.ev(nova() ? 'nova' : 'fronte'); B.Miss.ev('gioco'); }
    B.Audio.sfx(vinto ? 'vittoria' : 'sconfitta', 1);
    const titolo = modo.squadre ? (par ? 'Pareggio' : vinto ? 'Vittoria!' : 'Sconfitta') : nova() ? (posto === 1 ? '🪐 Campioni della Zona Nova!' : (selN.dim > 1 ? 'La tua squadra e\' arrivata ' : 'Sei arrivato ') + posto + '° su ' + nSq) : (posto === 1 ? '🌠 Ultima Luce! Sei rimasto solo tu' : 'Sei arrivato ' + posto + '°');
    const righe = l => l.map(s => '<tr class="' + (s.io ? 'io' : '') + (s.vivo ? '' : ' fuori') + '"><td>' + esc(s.io ? s.nome + ' (tu)' : s.nome) + '</td><td>' + s.elim + '</td><td>' + s.morti + '</td><td>' + s.assist + '</td>' + (modo.id === 'dominio' || modo.id === 'sigillo' ? '<td>' + s.obb + '</td>' : '') + '</tr>').join('');
    const testa = '<tr><th></th><th>Elim.</th><th>Fuori</th><th>Aiuti</th>' + (modo.id === 'dominio' || modo.id === 'sigillo' ? '<th>Obiett.</th>' : '') + '</tr>';
    let tab = '';
    if (modo.squadre) [io.team, 1 - io.team].forEach(t => { tab += '<table style="--c:' + RG.SQUADRE[t].colore + '"><caption>' + RG.SQUADRE[t].nome + ' · ' + (modo.id === 'sigillo' ? vinti[t] : Math.floor(punti[t])) + '</caption>' + testa + righe(soldati.filter(s => s.team === t).sort((a, b) => b.elim - a.elim)) + '</table>'; });
    else if (nova()) { const pS = q => q.vivo ? 0 : q.posto || 99; tab = '<table>' + testa + righe(soldati.slice().sort((a, b) => pS(a) - pS(b) || (a.team === io.team ? -1 : 0) - (b.team === io.team ? -1 : 0) || a.team - b.team || b.elim - a.elim).slice(0, 9)) + '</table>'; }
    else tab = '<table>' + testa + righe(soldati.slice().sort((a, b) => (a.vivo ? 0 : a.posto || 99) - (b.vivo ? 0 : b.posto || 99) || b.elim - a.elim).slice(0, 8)) + '</table>';
    const segui = gara && !capo();
    ui.fine.innerHTML = '<h2 class="' + (vinto ? 'ok' : par ? '' : 'ko') + '">' + titolo + '</h2><div class="tabs">' + tab + '</div>' +
      '<div class="premi"><span>+' + xpTot + ' PE</span>' + (gr1.n > gr0.n ? '<span class="su">Nuovo grado: ' + gr1.nome + '!</span>' : '') + (premio ? '<span>' + B.Eco.ico + ' +' + B.Eco.fmt(premio) + '</span>' : '') + '</div>' +
      (segui ? '<p>Aspetta che ' + esc(nomeCapo()) + ' riparta, oppure torna al menu.</p>' : '<button data-a="ri">Rigioca</button>') + '<button class="s" data-a="menu">Menu</button><button class="s" data-a="esci">Esci</button>';
    ui.fine.style.display = 'block';
    const b = a => ui.fine.querySelector('[data-a=' + a + ']');
    if (b('ri')) b('ri').onclick = () => { if (gara) avviaGara(sel.modo === modo.id ? null : modo.id); else via(); };
    b('menu').onclick = () => menu(); b('esci').onclick = () => F.esci();
  }

  /* ---------- un fotogramma ---------- */
  F.frame = function (dt, t, renderer) {
    dt = Math.min(dt, 0.05);
    const asp = renderer.domElement.width / renderer.domElement.height;
    rete(dt);
    if (stato === 'menu') { menuFrame(dt, t, renderer, asp); return; }
    if (stato === 'conto') {
      tStato -= dt; const n = Math.ceil(tStato - 0.4); ui.grande.innerHTML = tStato > 0.4 ? n + '<small>' + modo.nome + ' · ' + mp.nome + '</small>' : 'VIA!'; ui.grande.style.opacity = 1;
      const sv = tStato > 0.4 ? n : 0; if (sv !== semOld) { semOld = sv; B.Audio.bip(sv === 0); }
      if (io.vivo) { const c = C.leggi(dt, null); c.prendi('salto'); }
      if (tStato <= 0) { stato = 'gara'; ui.grande.style.opacity = 0; }
    } else if (stato === 'gara') {
      const host = !gara || capo();
      if (br()) tGara += dt; else if (host) tGara -= dt;
      if (nova()) aggNave(dt);
      soldati.forEach(s => { if (s.tRadar > 0) s.tRadar -= dt; if (s.vivo && !s.remoto) { s.tDanno += dt; if (s.tDanno > RG.RIGENERA.attesa && s.hp < RG.VITA && !br()) s.hp = Math.min(RG.VITA, s.hp + RG.RIGENERA.vel * dt); } });
      if (io.vivo) { if (F._auto) { aggBot(io, dt); io.alt = 1.8; } else aggIo(dt); }
      else if (modo.rinascita) { io.tMorte -= dt; const el = document.getElementById('fr-rinasci'); if (el) el.textContent = 'Torni in campo tra ' + Math.max(0, Math.ceil(io.tMorte)); if (io.tMorte <= 0) { nasci(io); ui.morte.style.display = 'none'; } }
      soldati.forEach(s => {
        if (s.bot && s.vivo && !F._congela) aggBot(s, dt);
        else if (s.bot && !s.vivo && modo.rinascita && (s.tMorte -= dt) <= 0) nasci(s);
      });
      // non ci si attraversa
      for (let i = 0; i < soldati.length; i++) for (let j = i + 1; j < soldati.length; j++) { const a = soldati[i], b = soldati[j]; if (!a.vivo || !b.vivo || a.nave || b.nave || a.fune || b.fune) continue; const dx = b.x - a.x, dz = b.z - a.z; if (dx > 0.75 || dx < -0.75 || dz > 0.75 || dz < -0.75) continue; const d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.001 && Math.abs(a.y - b.y) < 1.5) { const p = (0.75 - d) / 2; if (!a.remoto && !a.scala) RG.muovi3(fis, a, -dx / d * p, -dz / d * p, false); if (!b.remoto && !b.scala) RG.muovi3(fis, b, dx / d * p, dz / d * p, false); } }
      aggGranate(dt);
      if (modo.id === 'dominio') aggDominio(dt);
      if (modo.id === 'sigillo') aggSigillo(dt);
      if (br()) aggUltima(dt);
      if (nova()) pedaneTutti();
      if (K) K.agg(dt);
      if (host) controllaFine();
    } else if (stato === 'fineRound') {
      tStato -= dt; aggGranate(dt);
      if (tStato <= 0 && (!gara || capo())) { const f = RG.fineSigillo(vinti); if (f !== null) fine(f); else nuovoRound(); }
    }
    aggEffetti(dt); aggAvatar(dt, t);
    // camera: io, oppure (eliminato) un compagno o chi mi ha eliminato
    let chi = io;
    if (!io.vivo && stato !== 'fine') {
      if (modo.rinascita) chi = null;
      else { let l = soldati.filter(s => s.vivo && (modo.squadre || nova() ? s.team === io.team : true)); if (!l.length && nova()) l = soldati.filter(s => s.vivo); spetta = l.length ? l[spettaI % l.length] : null; chi = spetta; if (spetta && ui.morte.style.display === 'block') { const el = document.getElementById('fr-rinasci'); if (el) el.textContent = 'Stai guardando ' + spetta.nome + ' · tocca per cambiare'; } }
    } else spetta = null;
    if (chi === io && nova() && io.nave) camNave(dt);
    else if (chi === io) camPrimaPersona(dt, t);
    else if (chi) { camFps.position.set(chi.x, (chi.yv === undefined ? chi.y : chi.yv) + chi.occhi, chi.z); camFps.rotation.set(chi.pitch, chi.yaw + PI, 0); vista.g.visible = false; ui.scope.style.display = 'none'; }
    else {
      vista.g.visible = false; ui.scope.style.display = 'none'; const u = io.uccisore;
      if (u && u.vivo) { const ty = Math.atan2(u.x - camFps.position.x, u.z - camFps.position.z) + PI; camFps.rotation.y += angDiff(camFps.rotation.y, ty) * Math.min(1, dt * 3); camFps.rotation.x += (-0.05 - camFps.rotation.x) * dt * 3; }
      else camFps.rotation.x += (-0.5 - camFps.rotation.x) * dt;
    }
    if (chi === io) vista.g.visible = vista.g.visible && io.vivo && !(nova() && (io.nave || io.cade));
    if (nova() && naveMesh) aggNaveMesh(t);
    if (C) { const vis = stato === 'gara' && io.vivo; if (vis !== C.attivo) C.mostra(vis); }
    if (Math.abs(camFps.aspect - asp) > 0.001) { camFps.aspect = asp; camFps.updateProjectionMatrix(); }
    if (stato !== 'menu') aggHud(dt);
    if (scen && scen.anim) scen.anim(t, dt, camFps);   // cielo e polvere seguono chi guarda
    fotoArmi(renderer); renderer.render(scena, camFps);
    if (renderer.info) F._info = renderer.info.render;
  };
  function controllaFine() {
    if (modo.id === 'scontro') { const e = RG.esitoScontro(punti, limite, tGara); if (e !== null) fine(e); }
    else if (modo.id === 'dominio') { const e = RG.esitoDominio(punti, tGara); if (e !== null) fine(e); }
    else if (modo.id === 'sigillo') {
      const e = esitoRoundSigillo(); if (e === null) return;
      const w = e === 'att' ? attaccanti() : 1 - attaccanti(); vinti[w]++; stato = 'fineRound'; tStato = 3.2;
      mostraFineRound(w, sig.esploso ? 'il Sigillo e\' esploso' : sig.spento ? 'Sigillo spento' : e === 'att' ? 'difensori eliminati' : tGara <= 0 ? 'tempo scaduto' : 'attaccanti eliminati');
    } else if (modo.id === 'ultima') {
      const vivi = soldati.filter(s => s.vivo);
      if (vivi.length <= 1 || (!io.vivo && !gara && false)) fine(vivi[0] || null);
    } else if (nova()) {
      // finisce quando resta una squadra sola, o quando la mia squadra e' tutta fuori
      if (NV.squadreVive(soldati) <= 1 || !soldati.some(s => s.vivo && s.team === io.team)) fine(null);
    }
  }

  function mostraFineRound(w, perche) {
    ui.grande.innerHTML = (w === io.team ? 'Round vinto' : 'Round perso') + '<small>' + (perche ? perche + ' · ' : '') + vinti[io.team] + ' a ' + vinti[1 - io.team] + '</small>'; ui.grande.style.opacity = 1;
    setTimeout(() => { if (stato !== 'conto') ui.grande.style.opacity = 0; }, 2900);
    B.Audio.sfx(w === io.team ? 'vittoria' : 'sconfitta', 0.7);
  }

  /* ---------- menu (lobby) ---------- */
  let menuScena = null, menuScen = null, menuCam = null;
  let menuDi = '';
  function menuFrame(dt, t, renderer, asp) {
    if (menuScena && menuDi !== variante) { butta(menuScena); if (menuScen.libera) menuScen.libera(); menuScena = null; }
    if (!menuScena) { menuScena = new T.Scene(); menuDi = variante; menuScen = B.FronteScenario.costruisci(menuScena, variante === 'nova' ? NV.mappaNova(7) : RG.MAPPE.borgo); menuCam = new T.PerspectiveCamera(50, asp, 0.5, 900); }
    const a = t * 0.06; if (variante === 'nova') { menuCam.position.set(Math.cos(a) * 70, 30, Math.sin(a) * 60); menuCam.lookAt(0, 6, 0); } else { menuCam.position.set(Math.cos(a) * 34, 15, Math.sin(a) * 26); menuCam.lookAt(0, 2, 0); }
    if (Math.abs(menuCam.aspect - asp) > 0.001) { menuCam.aspect = asp; menuCam.updateProjectionMatrix(); }
    tAmici -= dt; if (tAmici <= 0) { tAmici = 0.5; scriviAmici(); }
    menuCam.updateMatrixWorld(); if (menuScen.anim) menuScen.anim(t, dt, menuCam);
    fotoArmi(renderer); renderer.render(menuScena, menuCam);
  }
  function menu() {
    apriMappa(false);
    stato = 'menu'; gara = 0; if (C) C.mostra(false); hud.classList.add('menu'); ui.fine.style.display = 'none'; ui.morte.style.display = 'none'; ui.grande.style.opacity = 0; pulsanteAzione && ui.azione && (ui.azione.style.display = 'none'); ui.scope.style.display = 'none';
    disegnaMenu();
  }
  function disegnaMenu() {
    if (variante === 'nova') return disegnaMenuNova();
    const g = RG.grado(stat.xp), m = RG.MODALITA[sel.modo];
    const carte = RG.ORDINE.map(id => { const q = RG.MODALITA[id]; return '<button class="modo' + (sel.modo === id ? ' on' : '') + '" data-m="' + id + '"><span>' + q.icona + '</span><b>' + q.nome + '</b><small>' + q.desc + '</small></button>'; }).join('');
    const scelta = (k, l) => l.map(([v, t]) => '<button class="' + (sel[k] === v ? 'on' : '') + '" data-k="' + k + '" data-v="' + v + '">' + t + '</button>').join('');
    ui.menu.innerHTML = '<div class="testa"><h1>FRONTE DELLA COMETA</h1><p><i style="color:' + RG.SQUADRE[0].colore + '">' + RG.SQUADRE[0].nome + '</i> contro <i style="color:' + RG.SQUADRE[1].colore + '">' + RG.SQUADRE[1].nome + '</i></p>' +
      '<div class="grado"><b>' + g.n + '</b><span>' + g.nome + '<small>' + stat.xp + (g.a ? ' / ' + g.a : '') + ' PE · ' + stat.vittorie + ' vittorie · ' + stat.elim + ' eliminazioni</small><u><i style="width:' + Math.round(g.k * 100) + '%"></i></u></span></div></div>' +
      '<div class="modi">' + carte + '</div>' +
      (m.squadre ? '<div class="riga"><em>Mappa</em>' + scelta('mappa', RG.ELENCO_MAPPE.map(id => [id, RG.MAPPE[id].nome]).concat([['caso', 'A caso']])) + '</div><div class="riga"><em>Squadre</em>' + scelta('n', [[3, '3 contro 3'], [4, '4 contro 4'], [5, '5 contro 5'], [6, '6 contro 6']]) + '</div>' : '<div class="riga"><em>Valle</em><span class="nota">Una valle nuova ogni partita, 16 soldati</span></div>') +
      '<div class="riga"><em>Avversari</em>' + scelta('liv', RG.LIVELLI.map((l, i) => [i, l.nome])) + '</div>' +
      (m.id !== 'ultima' ? (() => { const [p, q] = scelteDi(sel.classe | 0); return '<div class="riga equip"><em>Armi</em><button class="armeria" data-a="arm"><b>' + esc(RG.CLASSI[clamp(sel.classe | 0, 0, RG.CLASSI.length - 1)].nome) + '</b> · ' + esc(RG.ARMI[p].nome) + ' + ' + esc(RG.ARMI[q].nome) + ' <i>Armeria ▸</i></button></div>'; })() : '<div class="riga equip"><em>Armi</em><button class="armeria" data-a="arm">Pistola ' + esc(RG.ARMI[scelteDi(0)[1]].nome) + ' <i>Armeria ▸</i></button><span class="nota">Il resto si trova nella valle</span></div>') +
'<p class="nota aiuto">' + (B.touch ? 'Telefono in orizzontale. Sinistra: muoviti (spingi in avanti per correre). Destra: trascina per guardare. Tasti: fuoco, mirino, salto, accovacciati, ricarica, granata, colpo col calcio, cambia arma.' : '<b>WASD</b> muoviti · <b>mouse</b> guarda · <b>clic</b> spara · <b>tasto destro</b> mirino · <b>R</b> ricarica · <b>G</b> granata · <b>V</b> colpo col calcio · <b>Q</b> cambia arma · <b>E</b> azione · <b>Maiusc</b> corri · <b>Esc</b> menu') + '</p>' +
      '<div id="fr-amici"></div><div class="piede"><button class="via" data-a="via">GIOCA</button><button class="s" data-a="cmd">Comandi</button><button class="s" data-a="esci">Esci</button></div>';
    ui.menu.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { sel.modo = b.dataset.m; salvaSel(); disegnaMenu(); });
    ui.menu.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const v = b.dataset.v; sel[b.dataset.k] = isNaN(+v) ? v : +v; salvaSel(); disegnaMenu(); });
    ui.menu.querySelector('[data-a=via]').onclick = () => via();
    ui.menu.querySelector('[data-a=cmd]').onclick = () => apriComandi();
    ui.menu.querySelector('[data-a=arm]').onclick = () => apriArmeria('menu');
    ui.menu.querySelector('[data-a=esci]').onclick = () => F.esci();
    ui.amici = ui.menu.querySelector('#fr-amici'); scriviAmici();
  }
  /* ---------- armeria: classe, arma principale, pistola, statistiche e scheda vera dell'arma ---------- */
  let armeriaDa = null, armaVista = null, fotoRT = null, fotoScena = null, fotoCam = null;
  const fotoArma = {}, fotoDaFare = [];
  const scelteDi = ci => RG.armiClasse(ci, (sel.prim || {})[ci], sel.secondaria);
  function apriArmeria(da) { armeriaDa = da; armaVista = null; ui.pausa.hidden = true; ui.menu.style.visibility = 'hidden'; ui.arm.hidden = false; if (C) C.libera(); disegnaArmeria(); }
  function chiudiArmeria() { ui.arm.hidden = true; ui.menu.style.visibility = ''; const da = armeriaDa; armeriaDa = null; if (da === 'pausa') apriPausa(); else disegnaMenu(); }
  const barra = (nome, v) => '<div class="bar"><em>' + nome + '</em><u><i style="width:' + v + '%"></i></u><b>' + v + '</b></div>';
  function disegnaArmeria() {
    if (variante === 'nova') return disegnaArsenale();
    const ci = clamp(sel.classe | 0, 0, RG.CLASSI.length - 1), c = RG.CLASSI[ci], [p, s2] = scelteDi(ci);
    if (!armaVista || !RG.ARMI[armaVista]) armaVista = p;
    const a = RG.ARMI[armaVista], st = RG.statistiche(armaVista), sc = a.scheda, colpi = n => (n === Infinity ? '—' : n);
    const carta = (id, on) => {
      const w = RG.ARMI[id]; if (!fotoArma[id] && !fotoDaFare.includes(id)) fotoDaFare.push(id);
      return '<button class="carta' + (on ? ' on' : '') + (id === armaVista ? ' vista' : '') + '" data-w="' + id + '"><img data-foto="' + id + '" alt=""' + (fotoArma[id] ? ' src="' + fotoArma[id] + '"' : '') + '><b>' + esc(w.nome) + '</b><small>' + esc(w.tipo) + '</small></button>';
    };
    ui.arm.innerHTML = '<h3>ARMERIA</h3>' +
      (modo && modo.id === 'ultima' && armeriaDa === 'pausa' ? '' : '<div class="riga"><em>Classe</em>' + RG.CLASSI.map((k, i) => '<button class="' + (i === ci ? 'on' : '') + '" data-cl="' + i + '">' + k.nome + '</button>').join('') + '<span class="nota">' + esc(c.desc) + '</span></div>') +
      '<div class="arm-corpo"><div class="arm-scelte">' +
      '<em class="tit">Arma principale</em><div class="carte">' + c.primarie.map(id => carta(id, id === p)).join('') + '</div>' +
      '<em class="tit">Pistola</em><div class="carte">' + RG.SECONDARIE.map(id => carta(id, id === s2)).join('') + '</div></div>' +
      '<div class="arm-dati"><h4>' + esc(a.nome) + ' <small>' + esc(a.tipo) + '</small></h4>' +
      barra('Danno', st.danno) + barra('Gittata', st.gittata) + barra('Cadenza', st.cadenza) + barra('Precisione', st.precisione) + barra('Mobilità', st.mobilita) + barra('Controllo', st.controllo) +
      '<p class="colpi">Elimina con <b>' + colpi(st.vicino) + '</b> ' + (a.pallini ? 'colpo pieno' : 'colpi') + ' da vicino, <b>' + colpi(st.lontano) + '</b> da lontano</p>' +
      '<p class="sch">' + esc(sc.nota) + '</p><dl>' + [['Paese', sc.paese + ', ' + sc.anno], ['Calibro', sc.calibro], ['Caricatore', sc.colpi + ' colpi'], ['Cadenza', sc.cadenza], ['Peso', sc.peso], ['Lunghezza', sc.lunghezza]].map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></div></div>' +
      '<div class="piede"><button data-a="fatto">Fatto</button></div>' + (armeriaDa === 'pausa' ? '<p class="nota">Le armi nuove arrivano alla prossima rinascita.</p>' : '');
    ui.arm.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { sel.classe = +b.dataset.cl; armaVista = null; salvaSel(); if (armeriaDa === 'pausa' && io) io.classeNuova = sel.classe; disegnaArmeria(); });
    ui.arm.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
      const id = b.dataset.w; if (!RG.ARMI[id]) return;
      if (RG.secondaria(id)) sel.secondaria = id; else { sel.prim = sel.prim || {}; sel.prim[ci] = id; }
      armaVista = id; salvaSel(); disegnaArmeria();
    });
    ui.arm.querySelector('[data-a=fatto]').onclick = chiudiArmeria;
  }
  /* la foto di ogni arma per le carte: una per fotogramma, disegnata di lato in una piccola immagine e poi tenuta */
  function fotoArmi(renderer) {
    if (!fotoDaFare.length || !ui.arm || ui.arm.hidden || !renderer.readRenderTargetPixels) return;
    const id = fotoDaFare.shift(); if (fotoArma[id]) return;
    const W = 240, H = 96;
    if (!fotoRT) {
      fotoRT = new T.WebGLRenderTarget(W, H); fotoScena = new T.Scene();
      fotoScena.add(new T.HemisphereLight(0xffffff, 0x8090a0, 1.6)); const d = new T.DirectionalLight(0xffffff, 1.2); d.position.set(2, 3, 1); fotoScena.add(d);
      fotoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20); fotoCam.position.set(5, 0, 0); fotoCam.lookAt(0, 0, 0);   // di lato: la canna verso destra
    }
    const m = AR.sagoma(id), box = new T.Box3().setFromObject(m), dim = box.getSize(new T.Vector3()), cen = box.getCenter(new T.Vector3());
    m.position.sub(cen); const h = Math.max(dim.z * H / W, dim.y) * 0.56;
    fotoCam.left = -h * W / H; fotoCam.right = h * W / H; fotoCam.top = h; fotoCam.bottom = -h; fotoCam.updateProjectionMatrix();
    fotoScena.add(m);
    const prima = renderer.getRenderTarget(), col = renderer.getClearColor(new T.Color()), al = renderer.getClearAlpha();
    renderer.setRenderTarget(fotoRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(fotoScena, fotoCam);
    const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(fotoRT, 0, 0, W, H, px);
    renderer.setRenderTarget(prima); renderer.setClearColor(col, al); fotoScena.remove(m);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // le righe arrivano dal basso
    cx.putImageData(img, 0, 0); fotoArma[id] = cv.toDataURL();
    hud.querySelectorAll('img[data-foto="' + id + '"]').forEach(i => { i.src = fotoArma[id]; });
  }
  function liberaFoto() { if (fotoRT) fotoRT.dispose(); fotoRT = fotoScena = fotoCam = null; }
  function apriComandi() { ui.imp.hidden = false; C.impostazioni(ui.imp, () => { ui.imp.hidden = true; if (stato === 'gara' && !B.touch) C.cattura(); }); }
  function apriPausa() {
    if (stato === 'menu' || stato === 'fine') return;
    ui.pausa.hidden = false; if (C) C.libera();
    ui.pausa.innerHTML = '<h3>' + modo.nome + '</h3><p>' + modo.desc + '</p><div class="riga"><em>Classe alla prossima rinascita</em>' + (br() ? '<span class="nota">' + (nova() ? 'In Zona Nova' : 'In Ultima Luce') + ' le armi si trovano</span>' : RG.CLASSI.map((c, i) => '<button class="' + ((io.classeNuova !== undefined ? io.classeNuova : io.classe) === i ? 'on' : '') + '" data-c="' + i + '">' + c.nome + '</button>').join('')) + '</div>' +
      '<div class="piede"><button data-a="torna">Torna a giocare</button><button class="s" data-a="arm">Armeria</button><button class="s" data-a="cmd">Comandi</button><button class="s" data-a="lascia">Abbandona</button></div><p class="nota">Il gioco non si ferma mentre il menu e\' aperto.</p>';
    ui.pausa.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { io.classeNuova = +b.dataset.c; sel.classe = +b.dataset.c; salvaSel(); apriPausa(); });
    const chiudi = () => { ui.pausa.hidden = true; if (!B.touch) C.cattura(); };
    ui.pausa.querySelector('[data-a=torna]').onclick = chiudi;
    ui.pausa.querySelector('[data-a=cmd]').onclick = () => { ui.pausa.hidden = true; apriComandi(); };
    ui.pausa.querySelector('[data-a=arm]').onclick = () => apriArmeria('pausa');
    ui.pausa.querySelector('[data-a=lascia]').onclick = () => { ui.pausa.hidden = true; menu(); };
  }

  /* ---------- online con gli amici ----------
     Come al paintball: la presenza (vedi online/amici.js) porta il mio stato (F.rete) e mi passa quello degli
     amici (F.amico). Chi preme GIOCA con amici nel menu apre una partita: gli altri entrano nella squadra
     piu' corta (in Ultima Luce ognuno per se'). Niente bot: si gioca solo tra persone.
     Il padrone di casa (codice piu' basso) decide tempo, punti, lampioni e round; ognuno decide i colpi che
     prende lui e manda i suoi spari, le granate, le eliminazioni subite e le azioni (piazza, spegni, prendi). */
  const mioId = 'f' + Math.random().toString(36).slice(2, 8), remoti = new Map();
  let gara = 0, tAmici = 0, info = null;
  const nn = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const fresco = r => performance.now() - r.t < 5000;
  const inGara = r => gara && r.d.g === gara && fresco(r);
  const amiciQui = () => [...remoti.values()].filter(fresco);
  const capoR = () => { let m = null; remoti.forEach(r => { if (inGara(r) && String(r.d.id) < (m ? String(m.d.id) : mioId)) m = r; }); return m; };
  const capo = () => !capoR();
  const nomeCapo = () => { const r = capoR(); return r ? r.nick : 'tu'; };
  F.rete = function () {
    if (!F.attivo || variante === 'nova') return null;   // Zona Nova per ora si gioca solo contro i bot
    const d = { id: mioId, st: stato, g: gara, m: (info && info.modo) || sel.modo };
    if (!gara || !io) return d;
    Object.assign(d, { mp: info.mappa, sd: info.seme, n: round, ts: +tStato.toFixed(2), tg: +tGara.toFixed(1), pt: punti.map(v => +v.toFixed(1)), vn: vinti.slice(), t: io.team, x: +io.x.toFixed(2), z: +io.z.toFixed(2), y: +io.y.toFixed(2), r: +io.yaw.toFixed(3), p: +io.pitch.toFixed(3), v: +(io.vel || 0).toFixed(1), a: +io.alt.toFixed(2), vi: io.vivo ? 1 : 0, hp: Math.round(io.hp), w: (io.armi[io.ai] || {}).id, sp: mieiSpari.slice(), mo: mieMorti.slice(), gr: mieGranate.slice(), az: mieAzioni.slice(), pk: mieiPresi.slice(), cl: io.classe, pr: (io.armi[0] || {}).id, se: (io.armi[1] || {}).id });
    if (capo()) {
      if (modo.id === 'dominio') d.lp = lampioni.map(l => [l.own, l.cap, +l.k.toFixed(2)]);
      if (modo.id === 'sigillo' && sig) d.sg = { c: sig.chi ? sig.chi.id : '', at: sig.aTerra ? 1 : 0, pz: sig.piazzato ? 1 : 0, s: sig.sito, x: +sig.x.toFixed(1), y: +(sig.y || 0).toFixed(1), z: +sig.z.toFixed(1), mc: +sig.miccia.toFixed(1), es: sig.esploso ? 1 : 0, sp: sig.spento ? 1 : 0 };
    }
    return d;
  };
  F.amico = function (peer, nick, d, look) {
    const r = remoti.get(peer);
    if (!d || typeof d !== 'object') { if (r) { togliRemoto(r); remoti.delete(peer); } return; }
    if (r) { r.nick = nick || r.nick; r.look = look || r.look; r.d = d; r.t = performance.now(); }
    else remoti.set(peer, { nick: String(nick || 'Amico').slice(0, 20), look: look || {}, d, t: performance.now(), s: null, nSp: maxN(d.sp), nMo: maxN(d.mo), nGr: maxN(d.gr), nAz: maxN(d.az), pk: new Set() });
  };
  const maxN = l => Array.isArray(l) ? l.reduce((m, q) => Math.max(m, nn(q && q[0], 0)), 0) : 0;
  function togliRemoto(r) { if (!r.s) return; const i = soldati.indexOf(r.s); if (i >= 0) soldati.splice(i, 1); togliAvatar(r.s); r.s = null; }
  // apro una partita online: tutti quelli nel menu entrano, i ruoli li decide chi la apre
  function avviaGara(m) {
    const modoId = m || sel.modo, g = 1 + Math.floor(Math.random() * 1e9), seme = 1 + Math.floor(Math.random() * 1e9);
    const mappa = modoId === 'ultima' ? '' : sel.mappa === 'caso' ? RG.ELENCO_MAPPE[seme % RG.ELENCO_MAPPE.length] : sel.mappa;
    entra({ g, modo: modoId, mappa, seme, team: 0 });
  }
  function entra(h) {
    gara = h.g; info = { modo: h.modo, mappa: h.mappa, seme: h.seme };
    const nick = (window.Gioco && window.Gioco.stato.giocatore && window.Gioco.stato.giocatore.nick) || 'Tu';
    remoti.forEach(r => { r.s = null; r.pk = new Set(); r.nSp = maxN(r.d.sp); r.nMo = maxN(r.d.mo); r.nGr = maxN(r.d.gr); r.nAz = maxN(r.d.az); });
    mieiSpari.length = mieMorti.length = mieGranate.length = mieAzioni.length = mieiPresi.length = 0;
    preparaPartita({ modo: h.modo, mappa: h.mappa, seme: h.seme, giocatori: [{ id: mioId, nome: nick, look: B.app.io.av.look, io: true, team: h.modo === 'ultima' ? 0 : h.team }] });
    sincronizza(); if (modo.id === 'ultima') soldati.forEach(s => { if (s.io) { const part = RG.partenzeUltima(mp, 16, h.seme); const p = part[ordineId(s.id) % part.length]; nasci(s, p); s.y = 28; s.cade = true; s.armi = [armaDi(sel.secondaria || 'm9', 0)]; s.ai = 0; aggVista(true); } });
    if (h.ts) tStato = clamp(h.ts - 0.15, 0.3, 3.4);
  }
  const ordineId = id => [mioId, ...amiciQui().filter(inGara).map(r => String(r.d.id))].sort().indexOf(id);
  function squadraCorta() { const c = [0, 0]; remoti.forEach(r => { if (inGara(r)) c[r.d.t ? 1 : 0]++; }); return c[1] < c[0] ? 1 : 0; }
  function sincronizza() {
    remoti.forEach(r => {
      const dentro = inGara(r), team = modo.squadre ? (r.d.t ? 1 : 0) : 2 + ordineId(String(r.d.id));
      if (r.s && (!dentro || r.s.team !== team)) togliRemoto(r);
      if (!dentro || r.s) return;
      r.s = nuovoSoldato({ id: String(r.d.id), nome: r.nick, look: r.look, remoto: true, team, classe: nn(r.d.cl, 0) }); r.s.pr = String(r.d.pr || ''); r.s.se = String(r.d.se || '');
      equipaggia(r.s, r.s.classe); r.s.x = nn(r.d.x, 0); r.s.z = nn(r.d.z, 0); r.s.vivo = !!r.d.vi; r.s.hp = nn(r.d.hp, 100); soldati.push(r.s);
      if (sig && modo.id === 'sigillo' && !sig.chi && stato === 'conto') nuovoRoundSigillo();
    });
  }
  function rete(dt) {
    if (!scena && stato !== 'menu') return;
    if (stato === 'menu' || (stato === 'fine' && gara)) {
      const h = amiciQui().find(r => r.d.st === 'conto' && r.d.g && r.d.g !== gara && nn(r.d.ts, 0) > 0.6 && r.d.m);
      if (h) { gara = h.d.g; entra({ g: h.d.g, modo: h.d.m, mappa: h.d.mp, seme: nn(h.d.sd, 1), team: squadraCorta(), ts: nn(h.d.ts, 3.4) }); }
      if (stato === 'menu') return;
    }
    if (!gara) return;
    sincronizza();
    remoti.forEach(r => {
      const s = r.s, d = r.d; if (!s) return;
      const k = Math.min(1, dt * 12), tx = nn(d.x, s.x), tz = nn(d.z, s.z);
      if (Math.hypot(tx - s.x, tz - s.z) > 5) { s.x = tx; s.z = tz; } else { s.x += (tx - s.x) * k; s.z += (tz - s.z) * k; }
      s.y = nn(d.y, 0); s.yaw += angDiff(s.yaw, nn(d.r, s.yaw)) * k; s.pitch = nn(d.p, 0); s.vel = clamp(nn(d.v, 0), 0, 12); s.alt = clamp(nn(d.a, 1.8), 0.5, 1.9); s.occhi = s.alt * 0.86;
      if (d.w && RG.ARMI[d.w] && (!s.armi[s.ai] || s.armi[s.ai].id !== d.w)) { s.armi = [armaDi(d.w, 0)]; s.ai = 0; cambiaSagoma(s); }
      // spari, granate e azioni nuovi dell'amico: li rifaccio qui (possono colpire me)
      if (Array.isArray(d.sp)) d.sp.forEach(q => { if (Array.isArray(q) && nn(q[0], 0) > r.nSp) { r.nSp = q[0]; if (stato === 'gara' && RG.ARMI[q[6]]) { const o = { x: nn(q[1], s.x), z: nn(q[3], s.z) }; const sx = s.x, sz = s.z, sy = s.y; s.x = o.x; s.z = o.z; s.y = nn(q[2], 1.5) - s.occhi; spara(s, nn(q[4], 0), nn(q[5], 0), { id: q[6], rar: clamp(nn(q[7], 0), 0, 3) }, clamp(nn(q[8], 0), 0, 0.3), true); s.x = sx; s.z = sz; s.y = sy; } } });
      if (Array.isArray(d.gr)) d.gr.forEach(q => { if (Array.isArray(q) && nn(q[0], 0) > r.nGr) { r.nGr = q[0]; if (stato === 'gara') lancia(s, { x: nn(q[1], 0), y: nn(q[2], 1), z: nn(q[3], 0), vx: nn(q[4], 0), vy: nn(q[5], 0), vz: nn(q[6], 0) }); } });
      if (Array.isArray(d.mo)) d.mo.forEach(q => { if (Array.isArray(q) && nn(q[0], 0) > r.nMo) { r.nMo = q[0]; if (s.vivo) { const da = soldati.find(x => x.id === String(q[1])) || null; elimina(s, da, !!q[2], String(q[3] || '')); } } });
      if (Array.isArray(d.az)) d.az.forEach(q => { if (Array.isArray(q) && nn(q[0], 0) > r.nAz) { r.nAz = q[0]; if (q[1] === 'serie' && RG.SERIE.some(x => x.id === q[2])) usaSerie(s, q[2]); else if (sig && capo() && (q[1] === 'piazza' || q[1] === 'spegni')) completaAzione(s, { tipo: q[1], sito: clamp(nn(q[2], 0), 0, 1) }); } });
      if (Array.isArray(d.pk)) d.pk.forEach(id => { if (!r.pk.has(id)) { r.pk.add(id); const o = bottino.find(x => x.id === id); if (o && !o.preso) { o.preso = true; if (bot3) bot3.togli(o); } } });
      if (!s.vivo && d.vi && stato !== 'fine' && modo.rinascita) { s.vivo = true; s.hp = RG.VITA; s.morto = 0; if (s.av) { s.av.root.visible = true; s.av.root.rotation.x = 0; } }
      s.hp = s.vivo ? nn(d.hp, s.hp) : 0;
    });
    // chi non e' padrone di casa segue il suo tempo, i punti e gli obiettivi
    const h = capoR(); if (!h) return; const hd = h.d;
    tGara = nn(hd.tg, tGara); if (Array.isArray(hd.pt)) punti = [nn(hd.pt[0], 0), nn(hd.pt[1], 0)];
    if (hd.lp && lampioni.length) hd.lp.forEach((q, i) => { const l = lampioni[i]; if (!l || !Array.isArray(q)) return; const prima = l.own; l.own = nn(q[0], -1); l.cap = nn(q[1], -1); l.k = nn(q[2], 0); if (l.own !== prima && l.own >= 0) conquistato(l, l.own, prima); });
    if (hd.sg && sig) { const g = hd.sg; sig.chi = soldati.find(x => x.id === String(g.c) || (g.c === mioId && x.io)) || null; sig.aTerra = !!g.at; if (g.pz && !sig.piazzato) annuncio('Sigillo piazzato!', 'neutro'); sig.piazzato = !!g.pz; sig.sito = nn(g.s, -1); sig.x = nn(g.x, 0); sig.y = nn(g.y, 0); sig.z = nn(g.z, 0); sig.miccia = nn(g.mc, 0); if (g.es && !sig.esploso) { sig.esploso = true; esplodi(sig.x, (sig.y || 0) + 0.5, sig.z, RG.SIGILLO.esplosione, 400, null, 'sigillo', false); } sig.spento = !!g.sp; }
    if (modo.id === 'sigillo') {
      if (nn(hd.n, round) > round && (hd.st === 'conto' || hd.st === 'gara')) { vinti = Array.isArray(hd.vn) ? [nn(hd.vn[0], 0), nn(hd.vn[1], 0)] : vinti; round = nn(hd.n, round) - 1; nuovoRound(); }
      else if (hd.st === 'fineRound' && stato === 'gara' && Array.isArray(hd.vn)) { const prima = vinti.slice(); vinti = [nn(hd.vn[0], 0), nn(hd.vn[1], 0)]; const w = vinti[0] > prima[0] ? 0 : 1; stato = 'fineRound'; tStato = 3; mostraFineRound(w, ''); }
    }
    if (hd.st === 'fine' && stato !== 'fine') { const w = modo.squadre ? (punti[0] === punti[1] && modo.id !== 'sigillo' ? -1 : modo.id === 'sigillo' ? (vinti[0] > vinti[1] ? 0 : 1) : punti[0] > punti[1] ? 0 : 1) : null; fine(w); }
  }
  function scriviAmici() {
    const el = ui.amici; if (!el) return; const l = amiciQui(); el.style.display = l.length ? 'block' : 'none'; if (!l.length) return;
    const dove = r => r.d.st === 'menu' ? 'pronto' : r.d.st === 'conto' ? 'parte ora' : 'in partita';
    el.innerHTML = 'Al Fronte con te: ' + l.map(r => esc(r.nick) + ' (' + dove(r) + ')').join(', ') + '<br>' + (l.some(r => r.d.st === 'menu') ? 'Premi GIOCA e giocate insieme, solo tra persone' : 'Quando uno preme GIOCA entri anche tu');
  }

  /* ---------- schermata ---------- */
  function creaHud() {
    const st = document.createElement('style');
    st.textContent = `
body.fr-attivo #toast,body.fr-attivo #barra-alto,body.fr-attivo #controlli,body.fr-attivo #btn-contesto,body.fr-attivo #chat,body.fr-attivo #minimappa-box,body.fr-attivo #joy,body.fr-attivo #tabbar{display:none!important}
body.fr-attivo #app{--h-tab:0px;transition:none}
#fr-hud{position:absolute;inset:0;z-index:12;pointer-events:none;font-family:system-ui,sans-serif;color:#f4ecd8;display:none;-webkit-user-select:none;user-select:none;--oro:#e2b24f;--fondo:rgba(16,14,22,.82)}
body.fr-attivo #fr-hud{display:block}
#fr-hud{--pan:linear-gradient(180deg,rgba(12,14,18,.84),rgba(12,14,18,.62));--osso:#f4ecd8}
#fr-hud .fr-vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,transparent 50%,rgba(8,6,4,.2) 78%,rgba(8,6,4,.46) 100%),linear-gradient(180deg,rgba(255,176,96,.05),rgba(18,40,72,.08))}
#fr-hud .fr-top{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);transform:translateX(-50%);display:flex;align-items:stretch;gap:3px;flex-wrap:wrap;justify-content:center;max-width:62%;filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}
#fr-hud .fr-top .sq{display:flex;align-items:center;gap:8px;min-width:78px;justify-content:flex-end;background:var(--pan);box-shadow:inset 0 -3px 0 var(--c);padding:3px 16px 5px 12px;font-weight:900;font-size:23px;line-height:1;font-variant-numeric:tabular-nums;clip-path:polygon(0 0,100% 0,calc(100% - 9px) 100%,0 100%)}
#fr-hud .fr-top .sq~.sq{justify-content:flex-start;padding:3px 12px 5px 16px;clip-path:polygon(9px 0,100% 0,100% 100%,0 100%)}
#fr-hud .fr-top .sq i{font-style:normal;font-size:9.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--c);filter:brightness(1.35)}
#fr-hud .fr-top .tm{background:var(--pan);min-width:58px;padding:3px 10px 4px;font-weight:900;font-size:18px;text-align:center;font-variant-numeric:tabular-nums;line-height:1.05;box-shadow:inset 0 2px 0 rgba(244,236,216,.55)}
#fr-hud .fr-top .tm small{display:block;font-size:8.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--oro)}
#fr-hud .fr-top .lp{display:flex;gap:6px;flex-basis:100%;justify-content:center;margin-top:3px}
#fr-hud .fr-top .lp em{font-style:normal;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:12px;color:#14161b;background:conic-gradient(var(--cc) var(--k),var(--c) 0);border:2px solid rgba(12,14,18,.85);box-shadow:0 0 0 1.5px rgba(244,236,216,.8)}
#fr-hud .fr-top .vv{display:flex;gap:3px;flex-basis:100%;justify-content:center;align-items:center;margin-top:3px}#fr-hud .fr-top .vv i{width:10px;height:10px;transform:skewX(-12deg);box-shadow:0 0 0 1px rgba(0,0,0,.5)}#fr-hud .fr-top .vv u{width:10px}
#fr-hud .fr-radar{position:absolute;left:calc(env(safe-area-inset-left,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 8px);width:128px;height:128px;border-radius:9px;border:1.5px solid rgba(244,236,216,.7);box-shadow:0 0 0 3px rgba(12,14,18,.6),0 4px 12px rgba(0,0,0,.45)}
#fr-hud .fr-rtac{position:absolute;left:calc(env(safe-area-inset-left,0px) + 5px);top:calc(env(safe-area-inset-top,0px) + 3px);width:141px;height:141px;background:linear-gradient(var(--oro),var(--oro)) 0 0/16px 2px,linear-gradient(var(--oro),var(--oro)) 0 0/2px 16px,linear-gradient(var(--oro),var(--oro)) 100% 100%/16px 2px,linear-gradient(var(--oro),var(--oro)) 100% 100%/2px 16px;background-repeat:no-repeat}
#fr-hud .fr-feed{position:absolute;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 46px);display:flex;flex-direction:column;align-items:flex-end;gap:3px;font-size:12.5px;font-weight:600}
#fr-hud .fr-feed div{background:linear-gradient(90deg,transparent,rgba(12,14,18,.72) 22px);padding:3px 9px 3px 26px;border-right:3px solid rgba(244,236,216,.35);animation:frentra .18s ease-out}#fr-hud .fr-feed div.io{border-right-color:var(--oro);background:linear-gradient(90deg,transparent,rgba(58,44,16,.82) 22px)}
#fr-hud .fr-feed i{font-style:normal;font-size:9.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;opacity:.75;padding:0 5px}@keyframes frentra{from{opacity:0;transform:translateX(14px)}}
#fr-hud .fr-btn{position:absolute;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 8px);pointer-events:auto;padding:7px 14px;background:var(--pan);border:0;box-shadow:inset 0 0 0 1px rgba(244,236,216,.45);color:#f4ecd8;font:inherit;font-weight:800;font-size:11px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;clip-path:polygon(7px 0,100% 0,100% 100%,0 100%)}
#fr-hud .fr-mir{position:absolute;left:50%;top:50%;width:0;height:0;--g:8px;transition:opacity .1s}
#fr-hud .fr-mir i{position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.55)}
#fr-hud .fr-mir i:nth-child(1){width:2px;height:9px;left:-1px;top:calc(-9px - var(--g))}#fr-hud .fr-mir i:nth-child(2){width:2px;height:9px;left:-1px;top:var(--g)}
#fr-hud .fr-mir i:nth-child(3){height:2px;width:9px;top:-1px;left:calc(-9px - var(--g))}#fr-hud .fr-mir i:nth-child(4){height:2px;width:9px;top:-1px;left:var(--g)}
#fr-hud .fr-mir b{position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;background:#fff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.5)}
#fr-hud .fr-hit{position:absolute;left:50%;top:50%;width:38px;height:38px;margin:-19px;opacity:0;--h:#fff;filter:drop-shadow(0 0 1.5px rgba(0,0,0,.9))}
#fr-hud .fr-hit.on{opacity:1;animation:frhit .18s ease-out}#fr-hud .fr-hit::before,#fr-hud .fr-hit::after{content:"";position:absolute;left:50%;top:0;width:3px;height:100%;margin-left:-1.5px;background:linear-gradient(var(--h) 0 30%,transparent 30% 70%,var(--h) 70%);transform:rotate(45deg)}#fr-hud .fr-hit::after{transform:rotate(-45deg)}
#fr-hud .fr-hit.testa{--h:#ffcf4a}@keyframes frhit{from{transform:scale(1.55)}}
#fr-hud .fr-dirs{position:absolute;left:50%;top:50%;width:0;height:0}
#fr-hud .fr-dir{position:absolute;left:-118px;top:-118px;width:236px;height:236px;animation:frdir 1.1s forwards}
#fr-hud .fr-dir::before{content:"";position:absolute;left:50px;top:0;width:136px;height:34px;background:radial-gradient(ellipse 68px 118px at 50% 118px,transparent 88%,rgba(255,64,40,.95) 91%,rgba(255,64,40,.0) 106%);-webkit-mask:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mask:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent)}
@keyframes frdir{from{opacity:1}60%{opacity:.9}to{opacity:0}}
#fr-hud .fr-rosso{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 42%,rgba(150,8,8,.5) 80%,rgba(120,0,0,.9));opacity:0;transition:opacity .2s}
#fr-hud .fr-vita{position:absolute;left:calc(env(safe-area-inset-left,0px) + 12px);bottom:calc(env(safe-area-inset-bottom,0px) + 10px);display:flex;align-items:center;gap:8px;padding:5px 14px 5px 9px;background:linear-gradient(90deg,rgba(12,14,18,.78),rgba(12,14,18,.5) 70%,transparent);border-left:3px solid var(--osso);--v:100%;--s:0%;--cv:#f4ecd8}
#fr-hud .fr-vita::before{content:"";width:13px;height:13px;background:linear-gradient(var(--cv),var(--cv)) 50% 50%/100% 34% no-repeat,linear-gradient(var(--cv),var(--cv)) 50% 50%/34% 100% no-repeat}
#fr-hud .fr-vita b{min-width:34px;font-weight:900;font-size:22px;line-height:1;font-variant-numeric:tabular-nums;color:var(--cv)}
#fr-hud .fr-vita span{position:relative;width:128px;height:8px;background:rgba(244,236,216,.16);transform:skewX(-14deg)}
#fr-hud .fr-vita span u{position:absolute;left:0;top:0;bottom:0;width:var(--v);background:var(--cv);transition:width .15s}
#fr-hud .fr-vita span::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 11px,rgba(12,14,18,.85) 11px 13px)}
#fr-hud .fr-vita span em{display:none;position:absolute;left:0;bottom:11px;height:4px;width:var(--s);background:#4aa3ff;box-shadow:0 0 0 1px rgba(0,0,0,.45)}#fr-hud .fr-vita.scudo span em{display:block}
#fr-hud .fr-vita.media{--cv:#ffc35a;border-left-color:#ffc35a}#fr-hud .fr-vita.poca{--cv:#ff6a55;border-left-color:#ff6a55}
#fr-hud .fr-serie{position:absolute;left:calc(env(safe-area-inset-left,0px) + 154px);top:calc(env(safe-area-inset-top,0px) + 10px);display:flex;flex-direction:column;gap:5px}
#fr-hud .cf .cf-t{background:rgba(12,14,18,.5);border:2px solid rgba(244,236,216,.8);box-shadow:0 2px 8px rgba(0,0,0,.4),inset 0 0 0 1px rgba(0,0,0,.4);color:#fff}
#fr-hud .cf .cf-t svg{width:50%;height:50%;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))}
#fr-hud .cf .cf-t.on{background:rgba(244,236,216,.4);border-color:#fff}
#fr-hud .cf .cf-fuoco,#fr-hud .cf .cf-fuocoSx{background:radial-gradient(circle,rgba(236,84,62,.8),rgba(168,40,30,.62));border-color:#ffe1da;box-shadow:0 0 0 4px rgba(236,84,62,.24),0 3px 10px rgba(0,0,0,.45)}
#fr-hud .cf .cf-fuoco.on,#fr-hud .cf .cf-fuocoSx.on{background:radial-gradient(circle,rgba(255,120,96,.98),rgba(214,58,42,.92))}
#fr-hud .cf .cf-mira.attivo,#fr-hud .cf .cf-giu.attivo{background:rgba(226,178,79,.85);color:#1b1407;border-color:#ffe9a8}
#fr-hud .cf .cf-base{border:2px solid rgba(244,236,216,.6);background:radial-gradient(circle,rgba(12,14,18,.12) 40%,rgba(12,14,18,.42));box-shadow:0 2px 8px rgba(0,0,0,.3)}
#fr-hud .cf .cf-base i{background:rgba(244,236,216,.9);box-shadow:0 2px 6px rgba(0,0,0,.45)}
#fr-hud .cf .cf-mun{right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(8px + env(safe-area-inset-bottom,0px));font:900 32px/1 system-ui,sans-serif;padding:5px 12px 5px 30px;background:linear-gradient(270deg,rgba(12,14,18,.8),rgba(12,14,18,.5) 70%,transparent);border-right:3px solid var(--oro);text-shadow:0 1px 2px rgba(0,0,0,.7)}
#fr-hud .cf .cf-mun small{font-size:14px;opacity:.8;font-weight:800;margin-left:4px}#fr-hud .cf .cf-mun.poco{color:#ff6a55;border-right-color:#ff6a55}
#fr-hud .cf .cf-mun em{font-size:9.5px;font-weight:800;letter-spacing:.16em;margin-bottom:3px}
#fr-hud .cf .cf-ric{font-weight:800;font-size:10px;letter-spacing:.18em;color:var(--oro)}#fr-hud .cf .cf-ric i{height:4px;background:rgba(12,14,18,.7);box-shadow:0 0 0 1px rgba(244,236,216,.35)}#fr-hud .cf .cf-ric i u{background:var(--oro)}
#fr-hud .fr-nome{position:absolute;left:50%;top:calc(50% + 26px);transform:translateX(-50%);font-size:12px;text-shadow:0 1px 2px #000}#fr-hud .fr-nome .nem{color:#ff8a7a}
#fr-hud .fr-serie button{pointer-events:auto;display:flex;align-items:center;gap:6px;background:rgba(226,178,79,.92);color:#1b1407;border:0;padding:5px 9px;font:inherit;font-weight:900;font-size:16px;cursor:pointer;animation:frpulsa 1s infinite alternate}
#fr-hud .fr-serie span{font-size:11px}@keyframes frpulsa{to{box-shadow:0 0 14px rgba(255,210,110,.9)}}
#fr-hud .fr-anns{position:absolute;left:50%;top:22%;transform:translateX(-50%);width:max-content;max-width:80%;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
#fr-hud .fr-anns.su{top:13%}
#fr-hud .fr-anns div{background:var(--fondo);padding:5px 14px;font-weight:800;font-size:14px;border-left:3px solid #aaa;transition:opacity .5s}
#fr-hud .fr-anns div.buono{border-color:#4aa3ff}#fr-hud .fr-anns div.cattivo{border-color:#ff5a4a}#fr-hud .fr-anns div.via{opacity:0}
#fr-hud .fr-punti{position:absolute;left:50%;top:calc(50% + 46px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;font-size:13px;text-shadow:0 1px 2px #000}#fr-hud .fr-xp b{color:#ffd36a}
#fr-hud .fr-grande{position:absolute;left:0;right:0;top:28%;text-align:center;font-size:64px;font-weight:900;text-shadow:0 3px 0 #000,0 0 18px rgba(0,0,0,.8);opacity:0;transition:opacity .3s}
#fr-hud .fr-grande small{display:block;font-size:16px;font-weight:700;margin-top:4px}
#fr-hud .fr-morte{position:absolute;left:50%;top:30%;transform:translateX(-50%);width:max-content;max-width:80%;background:var(--fondo);padding:10px 18px;text-align:center;font-size:16px;display:none;pointer-events:auto;border-top:3px solid #ff5a4a}#fr-hud .fr-morte small{display:block;font-size:12px;opacity:.85;margin-top:4px}#fr-hud .fr-morte button{margin-top:8px;background:var(--oro);color:#1b1407;border:0;padding:7px 14px;font:inherit;font-weight:900;font-size:13px;cursor:pointer}
#fr-hud .fr-azione{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 70px);transform:translateX(-50%);pointer-events:auto;touch-action:none;display:none;align-items:center;gap:8px;padding:9px 16px;background:linear-gradient(90deg,rgba(226,178,79,.95) var(--k,0%),rgba(16,14,22,.88) 0);border:2px solid var(--oro);font-weight:900;font-size:14px;cursor:pointer;--k:0%}
#fr-hud .fr-scope{position:absolute;inset:0;display:none;background:radial-gradient(circle at center,transparent 0 32vh,#000 32.5vh)}
#fr-hud .fr-scope::before{content:"";position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(0,0,0,.85)}#fr-hud .fr-scope::after{content:"";position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(0,0,0,.85)}
#fr-hud .pann{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94%,640px);max-height:94%;overflow-y:auto;background:rgba(14,12,20,.93);border:1px solid rgba(226,178,79,.6);padding:12px 14px;pointer-events:auto}
#fr-hud .fr-menu{display:none}#fr-hud.menu .fr-menu{display:block}#fr-hud.menu>*:not(.fr-menu):not(.pann){display:none!important}
#fr-hud .fr-menu .testa{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#fr-hud .fr-menu h1{margin:0;font:900 24px Georgia,serif;letter-spacing:.06em;color:#ffe9a8}#fr-hud .fr-menu .testa p{margin:0;font-size:12px;flex-basis:100%;order:2}#fr-hud .fr-menu .testa p i{font-style:normal;font-weight:800}
#fr-hud .grado{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800}#fr-hud .grado>b{width:30px;height:30px;display:flex;align-items:center;justify-content:center;background:var(--oro);color:#1b1407;clip-path:polygon(50% 0,100% 30%,85% 100%,15% 100%,0 30%)}
#fr-hud .grado small{display:block;font-size:10px;font-weight:600;opacity:.8}#fr-hud .grado u{display:block;height:4px;background:rgba(255,255,255,.15);margin-top:3px;text-decoration:none}#fr-hud .grado u i{display:block;height:100%;background:var(--oro)}
#fr-hud .modi{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}
#fr-hud .modi .modo{text-align:left;background:rgba(255,255,255,.05);border:1px solid rgba(244,236,216,.2);color:inherit;padding:7px;font:inherit;cursor:pointer;display:flex;flex-direction:column;gap:2px}
#fr-hud .modi .modo span{font-size:20px}#fr-hud .modi .modo b{font-size:13px}#fr-hud .modi .modo small{font-size:10px;opacity:.75;line-height:1.25}
#fr-hud .modi .modo.on{border-color:var(--oro);background:rgba(226,178,79,.16);box-shadow:inset 0 -3px 0 var(--oro)}
#fr-hud .riga{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:5px 0;font-size:12px}
#fr-hud .riga em{font-style:normal;font-weight:800;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.75;min-width:72px}
#fr-hud .riga button{background:rgba(255,255,255,.06);border:1px solid rgba(244,236,216,.25);color:inherit;padding:5px 9px;font:inherit;font-weight:700;font-size:12px;cursor:pointer}
#fr-hud .riga button.on{background:var(--oro);color:#1b1407;border-color:var(--oro)}
#fr-hud .nota{font-size:11px;opacity:.75;flex-basis:100%;margin-left:77px}#fr-hud .nota.aiuto{margin:8px 0 0}#fr-hud .riga .nota:only-of-type{margin-left:0;flex-basis:auto}
#fr-hud .piede{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
#fr-hud .piede button,#fr-hud .fr-fine button{background:var(--oro);color:#1b1407;border:0;padding:9px 16px;font:inherit;font-weight:900;font-size:14px;cursor:pointer}
#fr-hud .piede button.via{padding:10px 40px;font-size:17px;letter-spacing:.08em}
#fr-hud .piede button.s,#fr-hud .fr-fine button.s{background:transparent;color:inherit;border:1px solid rgba(244,236,216,.4)}
#fr-hud #fr-amici{font-size:12px;color:#c9f5da;margin-top:6px;display:none}
#fr-hud .fr-fine{display:none}#fr-hud .fr-fine h2{margin:0 0 6px;font:900 26px Georgia,serif;text-align:center}#fr-hud .fr-fine h2.ok{color:#ffe9a8}#fr-hud .fr-fine h2.ko{color:#ff9a8a}
#fr-hud .fr-fine .tabs{display:flex;gap:8px;flex-wrap:wrap}#fr-hud .fr-fine table{flex:1;min-width:240px;border-collapse:collapse;font-size:12px;border-top:3px solid var(--c,#e2b24f)}
#fr-hud .fr-fine caption{text-align:left;font-weight:900;padding:3px 0}#fr-hud .fr-fine td,#fr-hud .fr-fine th{padding:2px 5px;text-align:right}#fr-hud .fr-fine td:first-child{text-align:left}
#fr-hud .fr-fine tr.io{background:rgba(226,178,79,.2);font-weight:800}#fr-hud .fr-fine tr.fuori td{opacity:.7}
#fr-hud .fr-fine .premi{display:flex;gap:10px;justify-content:center;margin:8px 0;font-weight:900}#fr-hud .fr-fine .premi .su{color:#ffe9a8}#fr-hud .fr-fine p{text-align:center;font-size:12px}
#fr-hud .fr-pausa h3{margin:0 0 4px;font:900 20px Georgia,serif}#fr-hud .fr-pausa p{margin:0 0 6px;font-size:12px}
#fr-hud .fr-arm{width:min(96%,780px);z-index:5}#fr-hud .fr-arm h3{margin:0 0 4px;font:900 20px Georgia,serif;letter-spacing:.08em;color:#ffe9a8}
#fr-hud .arm-corpo{display:flex;gap:12px;align-items:flex-start}#fr-hud .arm-scelte{flex:1.35;min-width:0}#fr-hud .arm-dati{flex:1;min-width:0;background:rgba(255,255,255,.04);border:1px solid rgba(244,236,216,.16);padding:8px 10px}
#fr-hud .arm-scelte .tit{display:block;font-style:normal;font-weight:800;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.75;margin:6px 0 4px}
#fr-hud .carte{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:5px}
#fr-hud .carta{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:1px;background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.02));border:1px solid rgba(244,236,216,.2);color:inherit;padding:4px 6px 5px;font:inherit;cursor:pointer;text-align:left}
#fr-hud .carta img{width:100%;aspect-ratio:5/2;object-fit:contain;display:block;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}#fr-hud .carta img:not([src]){visibility:hidden}
#fr-hud .carta b{font-size:12px}#fr-hud .carta small{font-size:9px;opacity:.7}
#fr-hud .carta.vista{border-color:rgba(255,233,168,.75)}#fr-hud .carta.on{border-color:var(--oro);background:rgba(226,178,79,.18);box-shadow:inset 0 -3px 0 var(--oro)}#fr-hud .carta.on::after{content:'✓';position:absolute;right:5px;top:3px;color:var(--oro);font-weight:900;font-size:12px}
#fr-hud .arm-dati h4{margin:0 0 6px;font:900 17px Georgia,serif;color:#ffe9a8}#fr-hud .arm-dati h4 small{font:700 10px system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase;opacity:.75;color:#f4ecd8}
#fr-hud .bar{display:flex;align-items:center;gap:6px;margin:3px 0;font-size:11px}#fr-hud .bar em{font-style:normal;width:70px;opacity:.85}#fr-hud .bar u{flex:1;height:7px;background:rgba(255,255,255,.12);text-decoration:none;display:block}#fr-hud .bar u i{display:block;height:100%;background:linear-gradient(90deg,#c98d2c,#ffe08a)}#fr-hud .bar b{width:22px;text-align:right;font-size:10px;opacity:.8}
#fr-hud .arm-dati .colpi{margin:6px 0 3px;font-size:11px}#fr-hud .arm-dati .colpi b{color:#ffe08a;font-size:13px}#fr-hud .arm-dati .sch{margin:0 0 5px;font-size:11px;font-style:italic;opacity:.85}
#fr-hud .arm-dati dl{display:grid;grid-template-columns:auto 1fr;gap:1px 8px;margin:0;font-size:10.5px}#fr-hud .arm-dati dt{opacity:.6}#fr-hud .arm-dati dd{margin:0;font-weight:700}
#fr-hud .riga.equip .armeria{display:flex;align-items:center;gap:6px;background:rgba(226,178,79,.14);border:1px solid var(--oro);padding:7px 10px;font-size:13px}#fr-hud .riga.equip .armeria i{font-style:normal;color:#ffe08a;font-weight:900;margin-left:6px}
@media (max-width:560px){#fr-hud .arm-corpo{flex-direction:column}#fr-hud .arm-dati{width:100%;box-sizing:border-box}}
#fr-hud.var-nova{--oro:#41e6ff}
#fr-hud.var-nova .fr-menu h1,#fr-hud.var-nova .fr-arm h3,#fr-hud.var-nova .fr-fine h2,#fr-hud.var-nova .fr-pausa h3,#fr-hud.var-nova .arm-dati h4{font-family:system-ui,sans-serif;font-weight:900;letter-spacing:.32em;color:#e9fbff;text-shadow:0 0 18px rgba(65,230,255,.55)}
#fr-hud.var-nova .fr-fine h2,#fr-hud.var-nova .arm-dati h4,#fr-hud.var-nova .fr-pausa h3{letter-spacing:.04em;text-shadow:0 0 14px rgba(65,230,255,.4)}
#fr-hud.var-nova .piede button,#fr-hud.var-nova .fr-fine button,#fr-hud.var-nova .riga button.on,#fr-hud.var-nova .fr-morte button{background:linear-gradient(135deg,#41e6ff,#7a6bff);color:#06101c}
#fr-hud.var-nova .piede button.s,#fr-hud.var-nova .fr-fine button.s{background:transparent;color:inherit}
#fr-hud.var-nova .fr-fine h2.ok,#fr-hud.var-nova .arm-dati h4,#fr-hud.var-nova .fr-fine .premi .su{color:#bff6ff}
#fr-hud:not(.var-nova) .cf-abilita,#fr-hud:not(.var-nova) .cf-ultimate,#fr-hud:not(.var-nova) .cf-ping,#fr-hud:not(.var-nova) .cf-cura{display:none!important}
#fr-hud .nv-pers{display:flex;align-items:center;gap:10px;flex:1;min-width:0;text-align:left;padding:7px 12px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 22%,transparent),rgba(255,255,255,.03));border:1px solid color-mix(in srgb,var(--c) 70%,transparent);color:#eef6ff}
#fr-hud .nv-pers svg.em{width:30px;height:30px;color:var(--c);flex:none;filter:drop-shadow(0 0 6px var(--c))}#fr-hud .nv-pers span{display:flex;flex-direction:column;min-width:0}#fr-hud .nv-pers b{font-size:15px;letter-spacing:.06em}#fr-hud .nv-pers small{font-size:10.5px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fr-hud .nv-pers i{margin-left:auto;font-style:normal;font-weight:900;color:var(--c);white-space:nowrap}
#fr-hud .nv-pg{align-items:stretch}#fr-hud .nv-carte{flex:1.1;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;min-width:0}
#fr-hud .nv-carta{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:12px 6px 10px;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 16%,rgba(10,14,26,.9)),rgba(10,14,26,.9));border:1px solid rgba(255,255,255,.12);color:#eef6ff;transition:transform .15s,border-color .15s,box-shadow .15s}
#fr-hud .nv-carta svg.em{width:44px;height:44px;color:var(--c);filter:drop-shadow(0 0 8px var(--c))}#fr-hud .nv-carta b{font-size:14px;letter-spacing:.08em}#fr-hud .nv-carta small{font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;opacity:.7}
#fr-hud .nv-carta.on{border-color:var(--c);box-shadow:0 0 0 1px var(--c),0 0 22px color-mix(in srgb,var(--c) 40%,transparent);transform:translateY(-2px)}#fr-hud .nv-carta.mia::after{content:'IN USO';position:absolute;top:4px;right:5px;font:800 8px ui-monospace,monospace;letter-spacing:.12em;color:#08101c;background:var(--c);padding:1px 4px}
#fr-hud .nv-det{border-color:color-mix(in srgb,var(--c) 55%,transparent)!important;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 12%,rgba(8,12,22,.92)),rgba(8,12,22,.92))!important}
#fr-hud .nv-testa{display:flex;gap:12px;align-items:center;margin-bottom:8px}#fr-hud .nv-testa svg.em{width:54px;height:54px;color:var(--c);filter:drop-shadow(0 0 10px var(--c));flex:none}#fr-hud .nv-testa h4{margin:0!important;color:#fff!important}#fr-hud .nv-testa small{font:700 10px ui-monospace,monospace;letter-spacing:.18em;text-transform:uppercase;color:var(--c)}#fr-hud .nv-testa q{display:block;font-size:11.5px;font-style:italic;opacity:.8;margin-top:2px}
#fr-hud .nv-ab{display:flex;gap:10px;align-items:flex-start;padding:7px 0;border-top:1px solid rgba(255,255,255,.08)}#fr-hud .nv-ab>i{flex:none;width:34px;height:34px;display:grid;place-items:center;border:1px solid var(--c);color:var(--c);background:rgba(0,0,0,.25);transform:rotate(45deg)}#fr-hud .nv-ab>i svg{width:18px;height:18px;transform:rotate(-45deg)}
#fr-hud .nv-ab span{display:flex;flex-direction:column;gap:1px}#fr-hud .nv-ab em{font:700 9px ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--c);font-style:normal}#fr-hud .nv-ab b{font-size:13.5px}#fr-hud .nv-ab small{font-size:11px;opacity:.82;line-height:1.35}
@media (max-height:430px){#fr-hud .nv-carta{padding:6px 4px}#fr-hud .nv-carta svg.em{width:28px;height:28px}#fr-hud .nv-testa svg.em{width:38px;height:38px}#fr-hud .nv-ab{padding:4px 0}#fr-hud .nv-ab small{font-size:10px}}
@media (max-width:560px){#fr-hud .nv-carte{width:100%}}
#fr-hud.var-nova .bar u i{background:linear-gradient(90deg,#2a8cff,#41e6ff)}#fr-hud.var-nova .arm-dati .colpi b{color:#7fe9ff}
#fr-hud.var-nova .fr-top .tm.an{box-shadow:inset 0 2px 0 #41e6ff;min-width:96px}#fr-hud.var-nova .fr-top .tm small{color:#7fe9ff}
#fr-hud .fr-vita span em{background:var(--sc,#4aa3ff)}
#fr-hud .nv-passi{list-style:none;display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin:10px 0;padding:0}
#fr-hud .nv-passi li{display:flex;flex-direction:column;gap:1px;padding:7px 8px;background:linear-gradient(180deg,rgba(65,230,255,.09),rgba(65,230,255,.02));border:1px solid rgba(65,230,255,.22);border-radius:4px}
#fr-hud .nv-passi i{font-style:normal;font:600 9.5px ui-monospace,Menlo,monospace;color:#41e6ff;letter-spacing:.12em}#fr-hud .nv-passi b{font-size:13px}#fr-hud .nv-passi small{font-size:10px;opacity:.7;line-height:1.25}
#fr-hud .nv-liv{margin:0 0 4px!important;flex-basis:auto}
#fr-hud .fr-squadra{position:absolute;left:calc(env(safe-area-inset-left,0px) + 8px);top:calc(env(safe-area-inset-top,0px) + 150px);display:flex;flex-direction:column;gap:3px}
#fr-hud .fr-squadra div{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:700;padding:3px 10px 3px 7px;background:linear-gradient(90deg,rgba(8,12,22,.78),rgba(8,12,22,0));border-left:2px solid #7fe9ff}
#fr-hud .fr-squadra div.io{border-left-color:#ffe9a8}#fr-hud .fr-squadra div.fuori{opacity:.38}
#fr-hud .fr-squadra b{width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#fr-hud .fr-squadra span{width:78px;display:flex;flex-direction:column;gap:1px}#fr-hud .fr-squadra span em{display:block;height:3px}#fr-hud .fr-squadra span u{display:block;height:5px;background:#f4f8ff;text-decoration:none}
#fr-hud .fr-squadra span{overflow:hidden;background:rgba(255,255,255,.1)}#fr-hud.nova .fr-feed{top:calc(env(safe-area-inset-top,0px) + 82px)}
#fr-hud .fr-tip{position:absolute;left:50%;top:64%;transform:translateX(-50%);display:none;padding:7px 16px;font-weight:800;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#d8faff;background:rgba(6,12,24,.62);border:1px solid rgba(65,230,255,.45);border-radius:3px;text-shadow:0 1px 2px #000}
#fr-hud .fr-mappa{z-index:6;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(84vh,84vw);height:min(84vh,84vw);display:none;pointer-events:auto;border:1px solid rgba(65,230,255,.55);border-radius:4px;box-shadow:0 0 0 1px rgba(0,0,0,.6),0 24px 70px rgba(0,0,0,.65);background:#0b0f1a}
#fr-hud .fr-mapbtn{top:calc(env(safe-area-inset-top,0px) + 44px)}#fr-hud:not(.nova) .fr-mapbtn,#fr-hud:not(.nova) .fr-squadra,#fr-hud:not(.nova) .fr-tip{display:none!important}
@media (max-height:430px){#fr-hud .fr-squadra{left:calc(env(safe-area-inset-left,0px) + 116px);top:calc(env(safe-area-inset-top,0px) + 6px);gap:2px}#fr-hud .fr-squadra div{font-size:9.5px;padding:2px 6px 2px 5px;gap:5px}#fr-hud .fr-squadra b{width:42px}#fr-hud .fr-squadra span{width:40px}#fr-hud .nv-passi small{display:none}#fr-hud .fr-tip{top:58%;font-size:10.5px}#fr-hud .fr-mappa{width:min(90vh,84vw);height:min(90vh,84vw);top:50%;z-index:12}}
@media (max-height:430px){#fr-hud .modi .modo small{display:none}#fr-hud .fr-radar{width:100px;height:100px}#fr-hud .fr-rtac{width:113px;height:113px}#fr-hud .fr-serie{left:calc(env(safe-area-inset-left,0px) + 126px)}#fr-hud .fr-vita span{width:96px}#fr-hud .fr-grande{font-size:48px}}`;
    document.head.appendChild(st);
    hud = document.createElement('div'); hud.id = 'fr-hud'; hud.className = 'menu';
    hud.innerHTML = '<div class="fr-vig"></div><div class="fr-rosso"></div><div class="fr-scope"></div><div class="fr-top"></div><i class="fr-rtac"></i><canvas class="fr-radar" width="256" height="256"></canvas><div class="fr-serie"></div><div class="fr-feed"></div><button class="fr-btn">Menu</button>' +
      '<div class="fr-mir"><i></i><i></i><i></i><i></i><b></b></div><div class="fr-hit"></div><div class="fr-nome"></div><div class="fr-dirs"></div><div class="fr-anns"></div><div class="fr-punti"></div><div class="fr-grande"></div><div class="fr-morte"></div>' +
      '<div class="fr-vita"><b></b><span><u></u><em></em></span></div><div class="fr-azione"><span></span></div><div class="pann fr-menu"></div><div class="pann fr-fine"></div><div class="pann fr-pausa" hidden></div><div class="pann fr-imp" hidden></div><div class="pann fr-arm" hidden></div><div class="fr-squadra"></div><div class="fr-tip"></div><button class="fr-btn fr-mapbtn">Mappa</button><canvas class="fr-mappa" width="720" height="720"></canvas>';
    document.getElementById('hud').appendChild(hud);
    const q = s => hud.querySelector(s);
    ui = { top: q('.fr-top'), radar: q('.fr-radar'), serie: q('.fr-serie'), feed: q('.fr-feed'), mir: q('.fr-mir'), hit: q('.fr-hit'), nome: q('.fr-nome'), dir: q('.fr-dirs'), ann: q('.fr-anns'), punti: q('.fr-punti'), grande: q('.fr-grande'), morte: q('.fr-morte'), vita: q('.fr-vita'), vitaN: q('.fr-vita b'), rosso: q('.fr-rosso'), azione: q('.fr-azione'), scope: q('.fr-scope'), menu: q('.fr-menu'), fine: q('.fr-fine'), pausa: q('.fr-pausa'), imp: q('.fr-imp'), arm: q('.fr-arm'), squadra: q('.fr-squadra'), tip: q('.fr-tip'), mappa: q('.fr-mappa') };
    q('.fr-mapbtn').addEventListener('click', e => { e.stopPropagation(); apriMappa(); }); ui.mappa.addEventListener('pointerdown', e => { e.stopPropagation(); apriMappa(false); });
    q('.fr-btn').addEventListener('click', () => apriPausa());
    ui.morte.addEventListener('pointerdown', () => { spettaI++; });
    const giu = e => { tastoGiu = true; e.preventDefault(); e.stopPropagation(); }, su = () => { tastoGiu = false; };
    ui.azione.addEventListener('pointerdown', giu); ui.azione.addEventListener('pointerup', su); ui.azione.addEventListener('pointercancel', su); ui.azione.addEventListener('pointerleave', su);
    // i tasti del gioco non partono mai mentre si scrive (chat, nomi)
    const scrive = e => { const t = e.target; return !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))); };
    window.addEventListener('keydown', e => { if (!F.attivo || scrive(e) || e.repeat) return; const k = e.key.toLowerCase(); if (k === 'e') tastoGiu = true; if (k === 'm' && nova() && stato !== 'menu') apriMappa(); });
    window.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'e') tastoGiu = false; });
    C = CF.crea({ dove: hud, tasti: ['fuoco', 'mira', 'salto', 'giu', 'ricarica', 'granata', 'cambia', 'corpo', 'abilita', 'ultimate', 'ping', 'cura'], guarda: (dx, dy) => { if (io && io.vivo) { io.yaw -= dx; io.pitch = clamp(io.pitch - dy, -1.35, 1.35); } }, liberato: () => apriPausa(), puoCatturare: () => ui.pausa.hidden && ui.imp.hidden && stato === 'gara' });
    hud.insertBefore(C.el, ui.top); corpo = CF.corpo();
  }

  const orienta = () => B.orienta(F.attivo);
  F.avvia = function (v) {
    if (!window.B3.app) return;
    if (!pronto) { creaHud(); pronto = true; }
    variante = v === 'nova' && NV ? 'nova' : 'fronte'; hud.classList.toggle('var-nova', variante === 'nova'); document.body.classList.toggle('fr-nova', variante === 'nova');
    F.attivo = true; document.body.classList.add('fr-attivo');
    try { screen.orientation.lock('landscape').catch(() => { }); } catch (e) { }
    orienta(); if (C) C.riposo(); SN.sblocca(); menu();
  };
  F.esci = function () {
    F.attivo = false; gara = 0; stato = 'menu'; if (C) C.mostra(false); document.body.classList.remove('fr-attivo'); document.body.classList.remove('fr-nova');
    liberaScena(); if (menuScena) { butta(menuScena); if (menuScen.libera) menuScen.libera(); menuScena = null; menuScen = null; }   // anche la scena del menu: si rifa' al prossimo ingresso
    AR.libera(); FX.liberaTexture(); FS.libera(); liberaFoto();
    io = null; ui.pausa.hidden = true; ui.imp.hidden = true; ui.azione.style.display = 'none';
    try { screen.orientation.unlock(); } catch (e) { } orienta();
  };
  // Zona Nova si apre dalla Sala Giochi come un gioco a se'
  B.Nova = { avvia: () => {
    // aspetta i pezzi 3D della mappa (di solito sono gia' arrivati); al massimo 6 secondi, poi parte lo stesso
    const pz = B.NovaPezzi; if (!pz || pz.pronti()) return F.avvia('nova');
    const msg = document.createElement('div'); msg.className = 'fr-carica-nova'; msg.textContent = 'Carico la Colonia Nova…';
    msg.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;padding:14px 22px;border-radius:12px;background:rgba(10,12,24,.92);border:1px solid rgba(65,230,255,.5);color:#e9fbff;font:600 15px system-ui,sans-serif;letter-spacing:.04em;pointer-events:none';
    document.body.appendChild(msg);
    let via = false; const vai = () => { if (via) return; via = true; msg.remove(); F.avvia('nova'); }; pz.carica().then(vai, vai); setTimeout(vai, 6000);
  }, get attivo() { return F.attivo && variante === 'nova'; } };
  // per le prove automatiche
  F._s = () => ({ mirK, tCambio, azione, C, stato, modo: modo.id, soldati, io, punti, vinti, round, lampioni, sig, tGara, mp, bottino, sel, gara, cerchi, variante, selN, nave, tNave, mappaAperta, folla });
  F._nv = { appiglio: (s, dx, dz) => provaAppiglio(s || io, dx, dz), lancia: s => lanciaDaNave(s || io), aggancia: (s, fv) => aggancia(s || io, fv), mappa: si => apriMappa(si), inAria, nave: () => nave, naveMesh: () => naveMesh };
  F._nk = () => K;   // prove: le abilita' della partita in corso
  F._viaNova = o => { Object.assign(selN, o || {}); variante = 'nova'; via(); };
  F._via = o => { Object.assign(sel, o || {}); via(); };
  F._scen = () => scen; F._vista = () => vista; F._fx = () => fx; F._bot3 = () => bot3; F._grid = () => grid;
  F._salta = () => { if (stato === 'conto') tStato = 0.01; };
  // simula 'sec' secondi senza disegnare (prove nel browser)
  F._simula = (sec, dt) => { dt = dt || 0.05; const r = { domElement: { width: 1280, height: 720 }, render() { } }; let t = 0; for (let i = 0; i < sec / dt && F.attivo; i++) { t += dt; F.frame(dt, t, r); if (stato === 'fine') break; } return stato; };
})();
