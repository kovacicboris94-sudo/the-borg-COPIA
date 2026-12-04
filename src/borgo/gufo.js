/* =====================================================================
   IL GUFO, guardiano del borgo (3/12/2026, Boris: un agente che modera il
   mondo e gestisce le richieste dei giocatori, con Gemma gratis).
   - In piazza: un gufo pirata con il suo palo vicino alla Fontana. Scende e fa la ronda come un
     poliziotto; se qualcuno scrive cose cattive o viene segnalato arriva di corsa (gufo-ronda.js).
     Quando finisce l'energia del giorno torna sul palo a dormire. Toccalo per parlargli.
     Il modello e' modelli/gufo-pirata.glb (fatto in Blender, ~19.000 triangoli, con ossa e
     5 animazioni: riposo, saluto, parla, dorme, cammina);
     finche' non arriva (o se manca) si vede il gufo semplice disegnato da codice.
   - Chiedi: domande sul borgo, idee e problemi per chi crea il gioco.
   - Segnala: un giocatore o una cosa che non va (la leggono i moderatori).
   - Moderatori (variabile MODERATORI sul servizio): richieste, segnalazioni,
     chi e' in silenzio, energia del gufo di oggi.
   Il cervello sta sul servizio degli agenti (agenti/gufo.mjs, POST /gufo):
   Gemma su Cloudflare Workers AI, piano gratuito (si ferma da solo prima).
   ===================================================================== */
(function () {
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, G = window.Gioco, PI = Math.PI;
  const A = () => B.AgentiIA || {}, GR = B.GufoRonda;
  const dati = () => (A().dati && A().dati.gufo) || null;
  const chiama = corpo => (A().chiama ? A().chiama('/gufo', corpo) : Promise.resolve({ ok: false, motivo: 'Il borgo non risponde.' }));
  const mioNick = () => (A().mioNick ? A().mioNick() : '');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { g: null, occhi: null, testa: null, zzz: null, bolla: null, bollaFino: 0, pannello: null, scheda: 'chiedi', storia: [], sonoMod: false, inAttesa: false };

  /* ---------- il gufo 3D (leggero: ~3.000 triangoli) ---------- */
  function creaGufo() {
    const g = new T.Group();
    const piuma = M('#8a6a4a'), petto = M('#e3cfa8'), scuro = M('#5b4330'), oro = M('#e0a83a'), nero = M('#1b1410');
    const pal = M('#6b4a2f');
    // palo con la traversa
    g.add(mesh(new T.CylinderGeometry(0.09, 0.12, 1.5, 10), pal, { y: 0.75, l: 0.008 }));
    const trav = mesh(new T.CylinderGeometry(0.06, 0.06, 0.7, 8), pal, { y: 1.5, l: 0.006 }); trav.rotation.z = PI / 2; g.add(trav);
    const corpo = new T.Group(); corpo.position.y = 1.56; corpo.scale.setScalar(1.45); g.add(corpo); S.corpo = corpo;
    const b = mesh(new T.SphereGeometry(0.26, 16, 12), piuma, { y: 0.24, l: 0.01 }); b.scale.set(1, 1.15, 0.92); corpo.add(b);
    const p = mesh(new T.SphereGeometry(0.2, 14, 10), petto, { y: 0.2, z: 0.1 }); p.scale.set(1, 1.15, 0.7); corpo.add(p);
    [-1, 1].forEach(s => { const a = mesh(new T.SphereGeometry(0.16, 10, 8), scuro, { x: s * 0.24, y: 0.24, z: -0.02, l: 0.008 }); a.scale.set(0.45, 1.25, 0.9); a.rotation.z = s * 0.2; corpo.add(a); });
    [-1, 1].forEach(s => corpo.add(mesh(new T.ConeGeometry(0.035, 0.08, 6), oro, { x: s * 0.08, y: 0.0, z: 0.14 })));
    const testa = new T.Group(); testa.position.y = 0.6; corpo.add(testa); S.testa = testa;
    const h = mesh(new T.SphereGeometry(0.24, 16, 12), piuma, { l: 0.01 }); h.scale.set(1.1, 0.95, 0.95); testa.add(h);
    const fac = mesh(new T.SphereGeometry(0.2, 14, 10), petto, { z: 0.08 }); fac.scale.set(1.05, 0.85, 0.6); testa.add(fac);
    [-1, 1].forEach(s => { const c = mesh(new T.ConeGeometry(0.06, 0.18, 6), scuro, { x: s * 0.16, y: 0.22, z: -0.02 }); c.rotation.z = -s * 0.35; testa.add(c); });
    const occhi = [];
    [-1, 1].forEach(s => {
      const o = new T.Group(); o.position.set(s * 0.09, 0.02, 0.2); testa.add(o);
      o.add(mesh(new T.SphereGeometry(0.075, 14, 10), M('#ffffff'), { cast: false }));
      o.add(mesh(new T.SphereGeometry(0.05, 12, 8), oro, { z: 0.035, cast: false }));
      o.add(mesh(new T.SphereGeometry(0.028, 10, 8), nero, { z: 0.065, cast: false }));
      occhi.push(o);
    });
    S.occhi = occhi;
    const becco = mesh(new T.ConeGeometry(0.035, 0.09, 6), oro, { y: -0.06, z: 0.25 }); becco.rotation.x = PI / 2 + 0.5; testa.add(becco);
    // tricorno da pirata (come il gufo di Blender)
    const cap = new T.Group(); cap.position.set(0, 0.2, -0.01); testa.add(cap);
    const tesa = mesh(new T.CylinderGeometry(0.3, 0.3, 0.03, 3), M('#2a2026'), { l: 0.006 }); tesa.rotation.y = PI; cap.add(tesa);
    cap.add(mesh(new T.CylinderGeometry(0.14, 0.17, 0.14, 12), M('#2a2026'), { y: 0.08, l: 0.006 }));
    const nastro = mesh(new T.TorusGeometry(0.155, 0.012, 6, 20), oro, { y: 0.03 }); nastro.rotation.x = PI / 2; cap.add(nastro);
    // cartello
    const [cv, x] = B.tela(256, 96); B.rr(x, 4, 4, 248, 88, 18); x.fillStyle = '#3b2a1e'; x.fill(); x.lineWidth = 5; x.strokeStyle = '#e0a83a'; x.stroke();
    x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.fillStyle = '#ffe9b8'; x.fillText('🦉 Il Gufo', 128, 44); x.font = '22px sans-serif'; x.fillText('tocca per parlare', 128, 76);
    const cart = new T.Mesh(new T.PlaneGeometry(0.75, 0.28), new T.MeshBasicMaterial({ map: B.tex(cv), transparent: true })); cart.position.set(0, 0.95, 0.13); g.add(cart);
    return g;
  }

  function posiziona(a) {
    if (S.g || !a || !a.piazza || !a.gP) return;
    // il palo resta fisso vicino alla Fontana (nel servizio e' una zona dove gli abitanti non costruiscono: PROTETTE in agenti/motore.mjs)
    const p = { x: 5.5, z: 35 }, yaw = p.x > 0 ? -0.35 : 0.35;   // guarda verso chi arriva dall'ingresso
    const g = creaGufo(); g.position.set(p.x, 0, p.z); g.rotation.y = yaw; a.gP.add(g); S.g = g; S.p = p;
    // il gufo vero e proprio sta in un gruppo a parte: scende dal palo e fa la ronda in piazza (gufo-ronda.js)
    const mob = new T.Group(); mob.userData.vivo = true; mob.position.set(p.x, 0, p.z); mob.rotation.y = yaw; a.gP.add(mob); S.mob = mob;
    g.remove(S.corpo); mob.add(S.corpo);
    modello(mob);
    const tocco = new T.Mesh(new T.BoxGeometry(1.1, 3.0, 1.1), new T.MeshBasicMaterial()); tocco.visible = false; tocco.position.y = 1.5; mob.add(tocco);
    g.updateMatrixWorld(true); mob.updateMatrixWorld(true);
    a.piazza.ostacoli.push({ t: 'b', x0: p.x - 0.25, x1: p.x + 0.25, z0: p.z - 0.25, z1: p.z + 0.25 });
    a.piazza.toccabili.push({ obj: tocco, fn: apri });
    // dove atterra scendendo dal palo: davanti, in un punto libero
    const st = a.stanze && a.stanze.piazza, lib = (x, z) => !st || !a.libero || a.libero(st, x, z, 0.45);
    let piede = null;
    for (let k = 0; k < 16 && !piede; k++) { const an = yaw + k * 0.8, d = 0.9 + (k >> 3) * 0.5, q = { x: p.x + Math.sin(an) * d, z: p.z + Math.cos(an) * d }; if (lib(q.x, q.z)) piede = q; }
    if (GR) { S.r = GR.crea({ x: p.x, z: p.z, yaw, piede: piede || undefined }); S.r.st = st; }
    if (a.piazza.anim) a.piazza.anim.push(anima);
  }
  // il gufo pirata di Blender: alto ~1,45 m col cappello, i piedi sulla traversa del palo
  function modello(g) {
    if (!B.Modelli) return;
    B.Modelli.carica('gufo-pirata.glb').then(scena => {
      // con le ossa (animazioni di Blender) si usa la scena originale: clone() rompe lo scheletro; il gufo e' uno solo
      const animato = scena.animations && scena.animations.length > 0;
      const m = animato ? scena : scena.clone(true), k = 0.42;   // nel file e' alto ~3,5 con i piedi a y 0,31
      m.scale.setScalar(k); m.position.y = 1.56 - 0.31 * k;
      // stesso stile cartone del borgo (luce a 4 toni), la texture cotta in Blender resta
      const gm = B.M('#fff').gradientMap;
      m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; const v = o.material; if (v.map) { v.map.encoding = T.LinearEncoding; v.map.anisotropy = 4; v.map.needsUpdate = true; } o.material = new T.MeshToonMaterial({ color: v.color ? v.color.clone() : new T.Color(0xffffff), map: v.map || null, gradientMap: gm }); });
      g.add(m); S.modello = m; S.corpo.visible = false; S.testa = null; S.occhi = null;
      if (animato) {
        S.mixer = new T.AnimationMixer(m); S.azioni = {};
        scena.animations.forEach(c => { S.azioni[c.name] = S.mixer.clipAction(c); });
        suona('riposo');
      }
    }).catch(() => { /* resta il gufo semplice */ });
  }
  // animazioni del gufo di Blender: riposo, saluto, parla, dorme, cammina
  function suona(nome) {
    const a = S.azioni && S.azioni[nome]; if (!a || S.inCorso === nome) return;
    a.reset().setEffectiveWeight(1).fadeIn(0.3).play();
    if (S.inCorso && S.azioni[S.inCorso]) S.azioni[S.inCorso].fadeOut(0.3);
    S.inCorso = nome;
  }
  // un movimento per qualche secondo (saluto quando lo tocchi, parla quando risponde), poi torna al riposo
  function mossa(nome, secondi) { S.mossa = nome; S.mossaFino = Date.now() + secondi * 1000; }

  /* ---------- la ronda: chi c'e' in piazza, dove si puo' andare ---------- */
  const app = () => B.app || {};
  const inPiazza = () => { const a = app(), s = a.stanza && a.stanza(); return !!(s && s.gruppo === a.gP); };
  function giocatori() {
    const a = app(), l = [];
    if (a.io && inPiazza()) l.push({ x: a.io.x, z: a.io.z });
    (a.npc || []).forEach(o => { if (!o.bloccato) l.push({ x: o.x, z: o.z }); });
    return l;
  }
  function puntoLibero() {
    const a = app(), st = S.r && S.r.st;
    for (let k = 0; k < 20; k++) { const x = -24 + Math.random() * 48, z = 23 + Math.random() * 31; if (!st || !a.libero || a.libero(st, x, z, 0.6)) return { x, z }; }
    return null;
  }
  const mondo = { rnd: Math.random, giocatori, puntoLibero, dorme: false, ascolta: null,
    libero: (x, z) => { const a = app(), st = S.r && S.r.st; return !st || !a.libero || a.libero(st, x, z, 0.45); },
    muovi: (r, dx, dz) => { const a = app(); if (r.st && a.muovi) a.muovi(r, dx, dz); else { r.x += dx; r.z += dz; } } };
  // qualcuno ha fatto qualcosa che non va: il gufo arriva di corsa
  function accorri(bersaglio, motivo) {
    if (!S.r || !GR || !inPiazza()) return false;
    GR.insegui(S.r, bersaglio, motivo); return true;
  }
  const versoIo = () => { const io = app().io; return io ? { x: io.x, z: io.z } : null; };
  if (G && G.su) {
    // un messaggio bloccato dal filtro della chat (parolacce, insulti, dati personali...)
    G.su('bloccato', () => accorri(versoIo, 'Hoo! Niente parole cattive nel borgo, marinaio. Ti tengo d\'occhio!'));
    // una parolaccia coperta con *** (il messaggio parte lo stesso): solo in chat, non nei messaggi privati
    G.su('coperto', c => { if (!c || c.tipo === 'chat') accorri(versoIo, 'Hoo! Ho sentito quella parolaccia, marinaio. Nel borgo si parla bene!'); });
    // una segnalazione: va da chi e' stato segnalato (se e' in piazza e si vede), se no da chi ha segnalato
    G.su('segnalazione', s => {
      const o = (app().npc || []).find(q => s && q.id === s.id);
      if (o && !o.bloccato) accorri(() => (o.bloccato ? null : { x: o.x, z: o.z }), 'Hoo! ' + o.nick + ', mi dicono che non ti comporti bene. Qui si rispettano tutti!');
      else accorri(versoIo, 'Hoo! Ho la tua segnalazione: ci penso io.');
    });
  }

  // cammina, corre, si guarda intorno, sbatte le palpebre, dorme sul palo quando ha finito l'energia del giorno
  function anima(t, dt) {
    if (!S.g) return;
    const d = dati(), dorme = d && d.sveglio === false, r = S.r;
    if (r && S.mob) {
      const io = app().io;
      mondo.dorme = dorme; mondo.ascolta = S.pannello && io ? { x: io.x, z: io.z } : null;
      GR.passo(r, Math.min(0.1, dt > 0 ? dt : 1 / 60), mondo);
      if (r.appena === 'arrivato' && r.motivo) dice(r.motivo);
      S.mob.position.set(r.x, -1.56 * (1 - r.alto) + (r.salto || 0), r.z); S.mob.rotation.y = r.yaw;
    }
    const va = r && (r.anim === 'cammina' || r.anim === 'corre');
    if (S.mixer) {
      const ora = dorme && (!r || r.stato === 'palo') ? 'dorme' : va ? 'cammina' : r && r.anim === 'parla' ? 'parla' : S.mossa && Date.now() < S.mossaFino ? S.mossa : 'riposo';
      suona(ora);
      if (S.azioni.cammina) S.azioni.cammina.timeScale = r && r.anim === 'corre' ? 2.6 : 1;
      S.mixer.update(Math.min(0.1, dt > 0 ? dt : 1 / 60));
    }
    // gufo semplice (finche' non arriva quello di Blender): saltella quando cammina
    if (S.corpo && S.corpo.visible) S.corpo.position.y = 1.56 + (va ? Math.abs(Math.sin(t * (r.anim === 'corre' ? 16 : 9))) * 0.06 : 0);
    if (S.testa) S.testa.rotation.y = dorme || va ? 0 : Math.sin(t * 0.5) * 0.5 + Math.sin(t * 1.7) * 0.1;
    if (S.testa) S.testa.rotation.z = dorme ? 0.25 : 0;
    const blink = dorme ? 0.08 : (t % 4 < 0.12 ? 0.1 : 1);
    if (S.occhi) S.occhi.forEach(o => o.scale.y = blink);
    // il modello di Blender senza ossa: si gira piano e respira; dormendo si piega di lato
    if (S.modello && !S.mixer) { S.modello.rotation.y = dorme || va ? 0 : Math.sin(t * 0.45) * 0.35; S.modello.rotation.z = dorme ? 0.18 : Math.sin(t * 1.3) * 0.025; S.modello.scale.y = 0.42 * (1 + Math.sin(t * 2.2) * 0.012); }
    const sopra = 2.95 + (r ? (1 - r.alto) * 0.95 : 0);   // fumetto e Zzz sopra la testa, sul palo o per terra
    const dove = S.mob || S.g;
    if (dorme && !S.zzz) { S.zzz = B.etichetta('Zzz', { sfondo: '#cfd8ff', altezza: 0.3 }); S.zzz.position.set(0.4, sopra, 0); dove.add(S.zzz); }
    if (!dorme && S.zzz) { dove.remove(S.zzz); S.zzz = null; }
    if (S.zzz) S.zzz.position.y = sopra + 0.05 + Math.sin(t * 2) * 0.05;
    if (S.bolla) S.bolla.position.y = sopra;
    if (S.bolla && Date.now() > S.bollaFino) { dove.remove(S.bolla); S.bolla.material.map.dispose(); S.bolla.material.dispose(); S.bolla = null; }
  }
  function dice(testo) {
    if (!S.g) return;
    const dove = S.mob || S.g;
    if (S.bolla) { dove.remove(S.bolla); S.bolla.material.map.dispose(); S.bolla.material.dispose(); }
    S.bolla = B.fumetto(testo); S.bolla.position.y = 2.95 + (S.r ? (1 - S.r.alto) * 0.95 : 0); dove.add(S.bolla); S.bollaFino = Date.now() + 9000;
    mossa('parla', Math.min(8, 2 + String(testo || '').length / 40));
  }

  /* ---------- il pannello ---------- */
  function apri() {
    if (S.pannello) S.pannello.remove();
    const el = document.createElement('div'); el.id = 'gufo-pannello';
    el.style.cssText = 'position:absolute;left:50%;top:calc(70px + env(safe-area-inset-top));transform:translateX(-50%);width:min(440px,94vw);max-height:76vh;overflow:auto;z-index:60;background:#1d1f2b;color:#fff;border:2px solid #e0a83a;border-radius:16px;padding:12px 14px;font-family:sans-serif;box-sizing:border-box';
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => el.addEventListener(ev, e => e.stopPropagation(), { passive: true }));
    (document.getElementById('app') || document.body).appendChild(el); S.pannello = el;
    mossa('saluto', 2);
    disegna();
    chiama({ azione: 'moderatore' }).then(r => { if (r && r.ok && r.moderatore !== S.sonoMod) { S.sonoMod = !!r.moderatore; disegna(); } }).catch(() => { });
  }
  function chiudi() { if (S.pannello) { S.pannello.remove(); S.pannello = null; } }
  const btn = (cls, txt, on) => `<button class="${cls}" style="flex:1;padding:8px;border-radius:10px;border:0;font-weight:700;cursor:pointer;background:${on ? '#e0a83a' : '#2a2d3d'};color:${on ? '#1d1f2b' : '#fff'}">${txt}</button>`;
  function disegna() {
    const el = S.pannello; if (!el) return;
    const d = dati(), en = d ? d.energia : null;
    let h = `<button aria-label="Chiudi" class="gf-x" style="position:absolute;right:8px;top:4px;background:none;border:0;color:#fff;font-size:24px;cursor:pointer">×</button>
      <div style="display:flex;gap:10px;align-items:center"><div style="font-size:40px">🦉</div><div><div style="font-size:19px;font-weight:800">Il Gufo</div><div style="font-size:12px;opacity:.85">Il guardiano del borgo: risponde alle domande, porta le tue idee a chi crea il gioco e tiene il borgo gentile.</div>
      ${en == null ? '' : `<div style="font-size:11px;margin-top:3px;opacity:.9">${d.sveglio ? '⚡ Energia di oggi: ' + en + '%' : '😴 Dorme fino all\'una di notte: i messaggi li legge chi crea il gioco'}</div>`}</div></div>
      <div style="display:flex;gap:6px;margin-top:10px">${btn('gf-t-chiedi', '💬 Chiedi', S.scheda === 'chiedi')}${btn('gf-t-segnala', '🚩 Segnala', S.scheda === 'segnala')}${S.sonoMod ? btn('gf-t-mod', '🛡️ Moderatori', S.scheda === 'mod') : ''}</div>`;
    if (S.scheda === 'mod') { el.innerHTML = h + '<div class="gf-mod" style="margin-top:10px">Un attimo...</div>'; agganci(); return moderatori(); }
    if (S.scheda === 'segnala') h += `<input class="gf-contro" maxlength="60" placeholder="Chi o cosa segnali? (nome del giocatore, negozio...)" style="width:100%;box-sizing:border-box;margin-top:10px;padding:8px;border-radius:9px;border:0;color:#111;background:#fff">`;
    h += `<textarea class="gf-testo" maxlength="400" rows="3" placeholder="${S.scheda === 'segnala' ? 'Cosa è successo?' : 'Es. Come si guadagnano Starlight? Oppure: vorrei i cavalli nel borgo!'}" style="width:100%;box-sizing:border-box;margin-top:8px;padding:8px;border-radius:9px;border:0;color:#111;background:#fff;font-family:sans-serif;resize:vertical"></textarea>
      <button class="gf-manda" ${S.inAttesa ? 'disabled' : ''} style="width:100%;margin-top:6px;padding:10px;border-radius:10px;border:0;background:#3fbf6a;color:#fff;font-weight:800;cursor:pointer">${S.inAttesa ? 'Il gufo ci pensa...' : 'Manda al Gufo'}</button>
      <div class="gf-nota" style="font-size:13px;margin-top:6px;color:#ffd98a"></div>`;
    h += S.storia.slice(-6).reverse().map(q => `<div style="background:#2a2d3d;border-radius:12px;padding:8px 10px;margin-top:8px"><div style="font-size:12px;opacity:.8">Tu: ${esc(q.d)}</div><div style="margin-top:3px">🦉 ${esc(q.r)}</div></div>`).join('');
    h += `<div style="font-size:11px;opacity:.7;margin-top:8px">Non scrivere dati personali (telefono, indirizzo, password). Il gufo è un'intelligenza artificiale: può sbagliare.</div>`;
    el.innerHTML = h; agganci();
    el.querySelector('.gf-manda').addEventListener('click', manda);
  }
  function agganci() {
    const el = S.pannello;
    el.querySelector('.gf-x').addEventListener('click', chiudi);
    [['chiedi', '.gf-t-chiedi'], ['segnala', '.gf-t-segnala'], ['mod', '.gf-t-mod']].forEach(([k, c]) => { const b = el.querySelector(c); if (b) b.addEventListener('click', () => { S.scheda = k; disegna(); }); });
  }
  async function manda() {
    const el = S.pannello; if (!el || S.inAttesa) return;
    const nota = t => { const x = el.querySelector('.gf-nota'); if (x) x.textContent = t; };
    if (!mioNick()) return nota('Prima scegli il tuo nome nel gioco.');
    let t = el.querySelector('.gf-testo').value.trim(); const contro = el.querySelector('.gf-contro') ? el.querySelector('.gf-contro').value.trim() : '';
    if (!t) return nota('Scrivi qualcosa al gufo.');
    if (S.scheda === 'segnala' && !contro) return nota('Scrivi chi o cosa segnali.');
    // lo stesso filtro della chat: niente dati personali o insulti gravi (le segnalazioni possono citare le parole brutte)
    const F = window.FiltroChat;
    if (F && S.scheda === 'chiedi') { const c = F.controlla(t); if (!c.ok) return nota(c.avviso || 'Questo messaggio non si può mandare.'); t = c.testo; }
    S.inAttesa = true; disegna();
    const r = await chiama(S.scheda === 'segnala' ? { azione: 'segnala', contro, testo: t } : { azione: 'chiedi', testo: t }).catch(() => ({ ok: false, motivo: 'Il borgo non risponde.' }));
    S.inAttesa = false;
    if (r.ok) { S.storia.push({ d: (contro ? '🚩 ' + contro + ': ' : '') + t, r: r.risposta }); if (S.storia.length > 20) S.storia.shift(); dice(r.risposta); }
    disegna();
    if (!r.ok) { const x = S.pannello && S.pannello.querySelector('.gf-nota'); if (x) x.textContent = r.motivo || 'Non riuscito.'; }
  }

  /* ---------- i moderatori ---------- */
  async function moderatori() {
    const box = S.pannello && S.pannello.querySelector('.gf-mod'); if (!box) return;
    const r = await chiama({ azione: 'registro' }).catch(() => null);
    if (!r || !r.ok) { box.textContent = (r && r.motivo) || 'Non si può.'; return; }
    const q = (x, tipo) => `<div style="background:#2a2d3d;border-radius:10px;padding:8px;margin-top:6px;${x.letta ? 'opacity:.55' : ''}"><div style="font-size:11px;opacity:.8">${new Date(x.t).toLocaleString('it-IT')} · ${esc(x.chi)}${x.contro ? ' → ' + esc(x.contro) : ''}${x.senzaGufo ? ' · (gufo addormentato)' : ''}</div><div style="font-size:13px;margin-top:2px"><b>${esc(x.riassunto)}</b></div><div style="font-size:12px;opacity:.85">"${esc(x.testo)}"</div>
      <div style="display:flex;gap:6px;margin-top:5px">${x.letta ? '' : `<button class="gf-letta" data-id="${x.id}" style="padding:5px 8px;border-radius:8px;border:1px solid #fff;background:none;color:#fff;cursor:pointer;font-size:12px">✓ Letta</button>`}${tipo === 's' && x.contro ? `<button class="gf-zitto" data-n="${esc(x.contro)}" style="padding:5px 8px;border-radius:8px;border:0;background:#d9534f;color:#fff;cursor:pointer;font-size:12px">🔇 Silenzio 1 ora a ${esc(x.contro)}</button>` : ''}</div></div>`;
    let h = `<div style="font-size:12px;opacity:.85">Gemma oggi: ${r.oggi.chiamate} risposte, ${r.oggi.neuroni} neuroni su ${r.oggi.tetto} gratuiti${r.oggi.errori ? ', ' + r.oggi.errori + ' errori' : ''}.</div>`;
    h += `<div style="margin-top:8px;font-weight:700">🔇 In silenzio adesso</div>` + (r.muti.length ? r.muti.map(m => `<div style="font-size:13px;margin-top:4px">${esc(m.nick)} fino alle ${new Date(m.fino).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} · ${esc(m.motivo)} <button class="gf-smuta" data-n="${esc(m.nick)}" style="padding:4px 8px;border-radius:8px;border:0;background:#3fbf6a;color:#fff;cursor:pointer;font-size:12px">Ridai la parola</button></div>`).join('') : '<div style="font-size:13px;opacity:.8">Nessuno.</div>');
    h += `<div style="margin-top:10px;font-weight:700">🚩 Segnalazioni e messaggi tolti</div>` + (r.segnalazioni.length ? r.segnalazioni.map(x => q(x, 's')).join('') : '<div style="font-size:13px;opacity:.8">Nessuna.</div>');
    h += `<div style="margin-top:10px;font-weight:700">💡 Richieste per il gioco</div>` + (r.richieste.length ? r.richieste.map(x => q(x, 'r')).join('') : '<div style="font-size:13px;opacity:.8">Nessuna.</div>');
    h += `<div style="margin-top:10px;font-weight:700">📓 Diario del gufo</div>` + r.diario.map(x => `<div style="font-size:12px;opacity:.85;margin-top:3px">${new Date(x.t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })} ${esc(x.s)}</div>`).join('');
    box.innerHTML = h;
    const fatto = async corpo => { const x = await chiama(corpo); if (!x.ok) G.emetti('toast', x.motivo || 'Non riuscito.'); moderatori(); };
    box.querySelectorAll('.gf-letta').forEach(b => b.addEventListener('click', () => fatto({ azione: 'letta', id: +b.dataset.id })));
    box.querySelectorAll('.gf-smuta').forEach(b => b.addEventListener('click', () => fatto({ azione: 'smuta', contro: b.dataset.n })));
    box.querySelectorAll('.gf-zitto').forEach(b => b.addEventListener('click', () => { if (b.dataset.sicuro) fatto({ azione: 'zittisci', contro: b.dataset.n, minuti: 60, motivo: 'segnalazione controllata' }); else { b.dataset.sicuro = '1'; b.textContent = 'Sicuro? Tocca ancora'; } }));
  }

  setInterval(() => posiziona(B.app), 2000);
  B.Gufo = { apri, chiudi, dice, stato: S, creaGufo, accorri };
})();
