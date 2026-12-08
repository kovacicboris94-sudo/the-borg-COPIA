/* =====================================================================
   THE BORG - IMPOSTAZIONI (dicembre 2026, B3.Tastiera + B3.Impostazioni)
   Un solo pannello, per PC e telefono: schermo intero, tasti sullo schermo (B3.Tasti) e tasti della tastiera
   per la piazza e per ogni gioco.

   TASTIERA. I giochi leggono e.key ('w', ' ', 'shift'...) dai loro ascoltatori su window: non li tocco.
   Qui, prima di loro (ascoltatore in "cattura" su window), traduco il tasto premuto nel tasto che il gioco
   si aspetta: se hai messo "Avanti" sulla I, premendo I il gioco riceve una W. Il tasto vecchio (la W) non fa
   piu' quella cosa. Tasti che nessuna azione usa (frecce, Esc...) passano come sono.
   Il profilo attivo dipende dal gioco aperto (B3.Kart.attivo, B3.Raid.attivo...), se no e' la piazza.
   Salvato in localStorage theborg.tastiera.v1 = { profilo: { azione: 'tasto' } } (solo i cambiati).

   CHAT. Mentre scrivi (input, textarea, contenteditable) o mentre questo pannello e' aperto, i tasti non
   arrivano ai giochi: un ascoltatore su document ferma l'evento prima di window. Quando inizi a scrivere,
   i tasti tenuti premuti vengono "lasciati" (se no l'avatar continua a camminare).
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {};
  const CHIAVE = 'theborg.tastiera.v1';

  /* ---------- le azioni di ogni gioco, col tasto che il gioco legge ---------- */
  const MUOVI = [['su', 'Avanti', 'w'], ['giu', 'Indietro', 's'], ['sx', 'Sinistra', 'a'], ['dx', 'Destra', 'd']];
  const PROFILI = [
    { id: 'piazza', nome: 'Piazza e case', attivo: () => true, azioni: MUOVI.concat([['corri', 'Corri (tieni premuto)', 'shift'], ['camSx', 'Gira la camera a sinistra', 'q'], ['camDx', 'Gira la camera a destra', 'e']]) },
    { id: 'kart', nome: 'Go-kart', attivo: () => !!(B.Kart && B.Kart.attivo), azioni: [['gas', 'Gas', 'w'], ['freno', 'Freno', 's'], ['sx', 'Sterza a sinistra', 'a'], ['dx', 'Sterza a destra', 'd']] },
    { id: 'nascondino', nome: 'Nascondino', attivo: () => !!(B.Nascondino && B.Nascondino.attivo), azioni: MUOVI.concat([['az', 'Tasto grande (trasformati / tocca)', 'e'], ['ruota', 'Ruota l\'oggetto', 'r']]) },
    { id: 'barca', nome: 'Corsa in barca', attivo: () => !!(B.Barca && B.Barca.attivo), azioni: [['sx', 'Sterza a sinistra', 'a'], ['dx', 'Sterza a destra', 'd'], ['turbo', 'Turbo', 'w'], ['lascia', 'Lascia la trappola', 's']] },
    { id: 'fps', nome: 'Sparatutto', attivo: () => !!((B.Raid && B.Raid.attivo) || (B.Fronte && B.Fronte.attivo) || (B.Paintball && B.Paintball.attivo)),
      azioni: MUOVI.concat([['corsa', 'Scatto', 'shift'], ['salto', 'Salto', ' '], ['ricarica', 'Ricarica', 'r'], ['granata', 'Granata', 'g'], ['cambia', 'Cambia arma', 'q'], ['giu2', 'Accovacciati / scivolata', 'c'], ['terra', 'Sdraiati', 'z'], ['usa', 'Usa / apri / prendi', 'e'], ['mappa', 'Mappa grande (Zona Nova)', 'm'], ['abilita', 'Abilità (Zona Nova: tattica)', 'f'], ['ultimate', 'Abilità finale (Zona Nova)', 'x'], ['ping', 'Segnala alla squadra (Zona Nova)', 't'], ['cura', 'Cura: cella o kit (Zona Nova)', 'h']]) },
    { id: 'bubble', nome: 'Borg Bubble', attivo: () => !!(B.Bubble && B.Bubble.attivo), azioni: [['sx', 'Sinistra', 'a'], ['dx', 'Destra', 'd'], ['salto', 'Salto', 'w'], ['spara', 'Spara', 'x']] }
  ];
  const P = {}; PROFILI.forEach(p => { P[p.id] = p; });

  let scelti = {};
  try { scelti = JSON.parse(localStorage.getItem(CHIAVE) || '{}') || {}; } catch (e) { scelti = {}; }
  if (typeof scelti !== 'object' || Array.isArray(scelti)) scelti = {};
  const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(scelti)); } catch (e) { /* ok */ } };

  const norm = k => (typeof k === 'string' && k.length ? (k.length === 1 ? k.toLowerCase() : k.toLowerCase()) : '');
  const tastoDi = (pid, a) => { const s = scelti[pid] && scelti[pid][a[0]]; return typeof s === 'string' && s ? norm(s) : a[2]; };
  // tasto premuto -> tasto per il gioco ('' = bloccato: era il tasto di un'azione spostata altrove)
  const mappe = {};
  function mappa(pid) {
    if (mappe[pid]) return mappe[pid];
    const p = P[pid], m = {};
    p.azioni.forEach(a => { m[a[2]] = ''; });
    p.azioni.forEach(a => { m[tastoDi(pid, a)] = a[2]; });
    return (mappe[pid] = m);
  }
  const profiloAttivo = () => (PROFILI.slice(1).find(p => { try { return p.attivo(); } catch (e) { return false; } }) || P.piazza).id;

  /* ---------- traduzione dei tasti ---------- */
  const scrive = t => !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
  let pannelloAperto = false, ascoltaTasto = null;
  const tenuti = {};   // tasto fisico -> tasto mandato al gioco
  const KEY_DI = { ' ': ' ', shift: 'Shift', control: 'Control', alt: 'Alt', enter: 'Enter', tab: 'Tab' };
  const keyPerGioco = k => KEY_DI[k] || (k.length === 1 ? k : k.charAt(0).toUpperCase() + k.slice(1));
  function manda(tipo, k, orig) {
    const ev = new KeyboardEvent(tipo, { key: keyPerGioco(k), bubbles: true, cancelable: true, repeat: !!(orig && orig.repeat), shiftKey: k === 'shift' ? tipo === 'keydown' : !!(orig && orig.shiftKey) });
    ((orig && orig.target && orig.target.dispatchEvent) ? orig.target : window).dispatchEvent(ev);
    return ev;
  }
  window.addEventListener('keydown', e => {
    if (!e.isTrusted) return;
    if (ascoltaTasto) { e.preventDefault(); e.stopImmediatePropagation(); ascoltaTasto(e); return; }
    if (pannelloAperto || scrive(e.target)) return;          // ci pensa l'ascoltatore su document
    const k = norm(e.key), m = mappa(profiloAttivo());
    if (!(k in m) || m[k] === k) return;                      // tasto normale o non cambiato: passa com'e'
    e.preventDefault(); e.stopImmediatePropagation();
    if (!m[k]) return;                                        // tasto di un'azione spostata: non fa niente
    tenuti[k] = m[k];
    if (manda('keydown', m[k], e).defaultPrevented) e.preventDefault();
  }, true);
  window.addEventListener('keyup', e => {
    if (!e.isTrusted) return;
    const k = norm(e.key);
    if (k in tenuti) { const g = tenuti[k]; delete tenuti[k]; e.stopImmediatePropagation(); manda('keyup', g, e); return; }
    const m = mappa(profiloAttivo());
    if (k in m && m[k] === '') e.stopImmediatePropagation();
  }, true);
  // mentre scrivi in chat (o il pannello e' aperto) i tasti non arrivano ai giochi su window
  const ferma = e => {
    if (!(pannelloAperto || scrive(e.target))) return;
    if (e.isTrusted && e.key === 'Escape' && scrive(e.target) && !pannelloAperto) { try { e.target.blur(); } catch (x) { /* ok */ } }
    e.stopPropagation();
  };
  document.addEventListener('keydown', ferma); document.addEventListener('keyup', ferma);
  // inizi a scrivere o la finestra perde il fuoco: lascio i tasti tenuti, cosi' niente resta premuto
  function lasciaTutto() {
    Object.keys(tenuti).forEach(k => { const g = tenuti[k]; delete tenuti[k]; manda('keyup', g, null); });
    Object.keys(fisici).forEach(k => { delete fisici[k]; if (!(k in tenuti)) manda('keyup', k, null); });
  }
  const fisici = {};   // tasti normali tenuti premuti (passati ai giochi com'erano)
  window.addEventListener('keydown', e => { if (e.isTrusted && !scrive(e.target) && !pannelloAperto && !(norm(e.key) in tenuti)) fisici[norm(e.key)] = 1; });
  window.addEventListener('keyup', e => { if (e.isTrusted) delete fisici[norm(e.key)]; });
  document.addEventListener('focusin', e => { if (scrive(e.target)) lasciaTutto(); });
  window.addEventListener('blur', lasciaTutto);

  const NOMI_TASTI = { ' ': 'Spazio', shift: 'Maiusc', control: 'Ctrl', alt: 'Alt', enter: 'Invio', tab: 'Tab', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', backspace: '⌫', capslock: 'Bloc Maiusc' };
  const nomeTasto = k => NOMI_TASTI[k] || (k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1));
  // tasti che non si possono usare: servono al gioco o al browser
  const VIETATI = ['escape', 'f5', 'f11', 'f12', 'meta', 'contextmenu', 'unidentified', 'dead', 'process'];

  B.Tastiera = {
    PROFILI, CHIAVE,
    attivo: profiloAttivo,
    tasto: (pid, aid) => { const a = P[pid] && P[pid].azioni.find(x => x[0] === aid); return a ? tastoDi(pid, a) : null; },
    nome: nomeTasto,
    // mette un tasto su un'azione; se un'altra azione dello stesso gioco lo usava, i due si scambiano
    imposta(pid, aid, tasto) {
      const p = P[pid]; const a = p && p.azioni.find(x => x[0] === aid); tasto = norm(tasto);
      if (!a || !tasto || VIETATI.includes(tasto)) return false;
      const vecchio = tastoDi(pid, a), altra = p.azioni.find(x => x !== a && tastoDi(pid, x) === tasto);
      const s = scelti[pid] = scelti[pid] || {};
      const metti = (x, t) => { if (t === x[2]) delete s[x[0]]; else s[x[0]] = t; };
      metti(a, tasto); if (altra) metti(altra, vecchio);
      if (!Object.keys(s).length) delete scelti[pid];
      delete mappe[pid]; salva(); return altra ? altra[0] : true;
    },
    ripristina(pid) { if (pid) delete scelti[pid]; else scelti = {}; Object.keys(mappe).forEach(k => delete mappe[k]); salva(); },
    cambiati: () => JSON.parse(JSON.stringify(scelti)),
    lasciaTutto
  };

  /* ---------- schermo intero ---------- */
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const fsSi = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  function schermoIntero(on) {
    const d = document.documentElement;
    try {
      if (on === undefined) on = !fsEl();
      if (on && !fsEl()) { const r = (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => { }); }
      else if (!on && fsEl()) { const r = (document.exitFullscreen || document.webkitExitFullscreen).call(document); if (r && r.catch) r.catch(() => { }); }
    } catch (e) { return false; }
    return true;
  }
  B.SchermoIntero = { attivo: () => !!fsEl(), possibile: fsSi, cambia: schermoIntero };

  /* ---------- il pannello ---------- */
  function stile() {
    if (document.getElementById('imp-stile')) return;
    const st = document.createElement('style'); st.id = 'imp-stile';
    st.textContent = `
#impostazioni{position:absolute;inset:0;z-index:8500;display:flex;align-items:center;justify-content:center;background:var(--u-velo,rgba(4,3,10,.62));font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--u-testo,#f4f2ff);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#impostazioni .im-box{width:min(560px,calc(100% - 20px));max-height:calc(100% - 20px);display:flex;flex-direction:column;border-radius:var(--u-r-l,22px);background:var(--u-vetro-forte,rgba(12,10,23,.94));border:1px solid var(--u-linea-2,rgba(255,255,255,.15));box-shadow:var(--u-ombra,0 24px 60px -18px rgba(0,0,0,.8));overflow:hidden}
#impostazioni header{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;border-bottom:1px solid var(--u-linea,rgba(255,255,255,.08))}
#impostazioni header div{flex:1;line-height:1.15}
#impostazioni header small{display:block;font:600 9.5px var(--u-mono,ui-monospace,monospace);letter-spacing:.16em;text-transform:uppercase;color:var(--u-acc-2,#a78bfa)}
#impostazioni header b{font-size:18px}
#impostazioni .im-x{width:34px;height:34px;border-radius:10px;border:1px solid var(--u-linea-2,rgba(255,255,255,.15));background:var(--u-strato,rgba(255,255,255,.045));color:inherit;font-size:16px;cursor:pointer}
#impostazioni .im-corpo{overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 16px 16px}
#impostazioni h3{margin:16px 0 8px;font:600 10px var(--u-mono,ui-monospace,monospace);letter-spacing:.16em;text-transform:uppercase;color:var(--u-tenue,#8e88ad)}
#impostazioni .im-riga{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 12px;border-radius:12px;background:var(--u-strato,rgba(255,255,255,.045));border:1px solid var(--u-linea,rgba(255,255,255,.08));margin-bottom:6px;font-size:14px}
#impostazioni .im-riga span small{display:block;font-size:11.5px;color:var(--u-tenue,#8e88ad);margin-top:2px}
#impostazioni button.im-b{font:700 13px system-ui,sans-serif;border-radius:10px;padding:8px 13px;cursor:pointer;color:var(--u-testo,#f4f2ff);background:var(--u-strato-2,rgba(255,255,255,.08));border:1px solid var(--u-linea-2,rgba(255,255,255,.15));white-space:nowrap}
#impostazioni button.im-b.pri{background:var(--u-grad,linear-gradient(135deg,#a78bfa,#7c3aed 52%,#5b21b6));border-color:transparent}
#impostazioni button.im-b:disabled{opacity:.45;cursor:default}
#impostazioni .im-tab{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:6px;scrollbar-width:none}
#impostazioni .im-tab button{flex:0 0 auto;font:600 12px system-ui,sans-serif;border-radius:999px;padding:6px 12px;cursor:pointer;color:var(--u-testo-2,#cdc8e6);background:transparent;border:1px solid var(--u-linea-2,rgba(255,255,255,.15))}
#impostazioni .im-tab button.on{color:#fff;background:rgba(139,92,246,.28);border-color:var(--u-acc-2,#a78bfa)}
#impostazioni kbd{display:inline-block;min-width:44px;text-align:center;font:600 13px var(--u-mono,ui-monospace,monospace);padding:7px 10px;border-radius:9px;background:rgba(0,0,0,.35);border:1px solid var(--u-linea-2,rgba(255,255,255,.15));box-shadow:inset 0 -2px 0 rgba(255,255,255,.06);cursor:pointer;color:var(--u-testo,#f4f2ff)}
#impostazioni kbd.cambiato{border-color:var(--u-acc-2,#a78bfa);color:var(--u-acc-3,#ddd3ff)}
#impostazioni kbd.ascolta{border-color:var(--u-ciano,#22d3ee);color:var(--u-ciano,#22d3ee);animation:impLampo 1s ease-in-out infinite}
@keyframes impLampo{50%{box-shadow:0 0 0 3px rgba(34,211,238,.3)}}
#impostazioni .im-nota{font-size:12px;color:var(--u-tenue,#8e88ad);margin:6px 2px 0;line-height:1.4}
#impostazioni .im-avviso{min-height:16px;font-size:12px;color:var(--u-oro,#fcd34d);margin:4px 2px}
#impostazioni .im-sw{position:relative;width:46px;height:26px;border-radius:13px;border:1px solid var(--u-linea-2,rgba(255,255,255,.15));background:rgba(255,255,255,.08);cursor:pointer;flex:0 0 auto}
#impostazioni .im-sw::after{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#cdc8e6;transition:left .15s}
#impostazioni .im-sw.on{background:var(--u-acc,#8b5cf6);border-color:transparent}
#impostazioni .im-sw.on::after{left:23px;background:#fff}
`;
    document.head.appendChild(st);
  }
  const app = () => document.getElementById('app') || document.body;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SCHERMI = [['piazza', 'Piazza', 'Joystick, Azione, minimappa e i tasti a sinistra'], ['kart', 'Go-kart', 'Sterzo, gas, stop, minimappa'],
    ['nascondino', 'Nascondino', 'Tasto grande, ruota'], ['barca', 'Corsa in barca', 'Sterzo, turbo, trappola, percorso'],
    ['fps', 'Sparatutto', 'Cripta, Fronte e Paintball: fuoco, mira, salto, ricarica...'], ['pesca', 'Pesca al laghetto', 'Il pannello della pesca (si sposta mentre peschi)']];
  const fpsSalvati = () => { try { const j = JSON.parse(localStorage.getItem('theborg.comandi.v1') || 'null'); return j && j.pos && Object.keys(j.pos).length; } catch (e) { return 0; } };
  // anteprima degli sparatutto: comandi finti di B.ComandiFPS su un fondo d'esempio, stesso editor e stessa memoria dei giochi
  let cfAnt = null;
  function anteprimaFps() {
    const CF = B.ComandiFPS; if (!CF) return false;
    const st = document.createElement('div'); st.id = 'tasti-fondo'; st.className = 'tf-fps';
    st.style.cssText = 'z-index:8400;pointer-events:auto'; st.innerHTML = '<span>Anteprima · Sparatutto</span>';
    app().appendChild(st);
    if (B.orienta) B.orienta(true);
    if (!cfAnt) cfAnt = CF.crea({ dove: st }); else st.appendChild(cfAnt.el);
    cfAnt.modifica(() => { st.remove(); if (B.orienta) B.orienta(false); });
    return true;
  }
  function sposta(id) {
    chiudi();
    if (id === 'fps') return anteprimaFps();
    const T = B.Tasti; if (!T) return false;
    const mondo = () => { const m = document.querySelector('#tabbar [data-vai=mondo]'); if (m && document.querySelector('.pagina:not([hidden])')) m.click(); };
    if (id === 'piazza') { mondo(); return T.modifica('piazza'); }
    if (T.haAnteprima(id)) { mondo(); return T.anteprima(id); }
    return T.modifica(id);
  }
  let box = null, tab = 'piazza', daSchermo = null;

  function apri(opz) {
    opz = opz || {}; stile();
    if (box) chiudi();
    tab = opz.profilo && P[opz.profilo] ? opz.profilo : profiloAttivo();
    daSchermo = opz.schermo || null;
    lasciaTutto(); pannelloAperto = true;
    box = document.createElement('div'); box.id = 'impostazioni'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Impostazioni');
    box.innerHTML = '<div class="im-box"><header><div><small>The Borg</small><b>Impostazioni</b></div><button class="im-x" type="button" aria-label="Chiudi">✕</button></header><div class="im-corpo"></div></div>';
    box.addEventListener('pointerdown', e => { if (e.target === box) chiudi(); });
    box.querySelector('.im-x').addEventListener('click', chiudi);
    box.addEventListener('keydown', e => { if (e.key === 'Escape' && !ascoltaTasto) { e.preventDefault(); chiudi(); } });
    app().appendChild(box);
    disegna();
    if (opz.vai === 'tastiera') { const t = box.querySelector('#im-tastiera'); if (t) t.scrollIntoView(); }
    return box;
  }
  function chiudi() {
    if (!box) return; ascoltaTasto = null; box.remove(); box = null;
    setTimeout(() => { pannelloAperto = false; }, 0);   // l'Esc che chiude non arriva al gioco
  }

  function disegna() {
    if (!box) return;
    const c = box.querySelector('.im-corpo'), pc = !B.touch, fs = fsSi();
    const T = B.Tasti, salvati = T ? T.salvati() : {};
    const haSalvati = id => Object.keys(salvati).some(k => k.split('|')[0] === id);
    let h = '<h3>Schermo</h3>' +
      '<div class="im-riga"><span>Schermo intero<small>' + (fs ? (pc ? 'Anche col tasto F11 del computer.' : 'Nasconde le barre del browser.') : 'Su iPhone: Condividi → "Aggiungi a Home" e apri il gioco da lì.') + '</small></span>' +
      '<button class="im-sw' + (fsEl() ? ' on' : '') + '" id="im-fs" type="button" role="switch" aria-checked="' + !!fsEl() + '" aria-label="Schermo intero"' + (fs ? '' : ' disabled') + '></button></div>';
    h += '<h3>Tasti sullo schermo</h3><p class="im-nota" style="margin:0 2px 8px">Apri l\'anteprima: vedi i tasti come in gioco, trascinali, cambia grandezza e trasparenza.</p>';
    SCHERMI.forEach(sc => {
      const ok = sc[0] === 'piazza' || sc[0] === 'fps' || (T && T.haAnteprima(sc[0])) || sc[0] === daSchermo;
      const rip = sc[0] === 'fps' ? !!fpsSalvati() : haSalvati(sc[0]);
      h += '<div class="im-riga"><span>' + esc(sc[1]) + '<small>' + esc(sc[2]) + '</small></span><span style="display:flex;gap:6px">' +
        (ok ? '<button class="im-b' + (sc[0] === daSchermo ? ' pri' : '') + '" data-sposta="' + sc[0] + '" type="button">✥ Anteprima</button>' : '') +
        '<button class="im-b" data-rip-schermo="' + sc[0] + '" type="button"' + (rip ? '' : ' disabled') + '>Ripristina</button></span></div>';
    });
    h += '<h3 id="im-tastiera">Tastiera del computer</h3><div class="im-tab">' + PROFILI.map(p => '<button type="button" data-tab="' + p.id + '" class="' + (p.id === tab ? 'on' : '') + '">' + esc(p.nome) + '</button>').join('') + '</div>';
    const p = P[tab], cambi = scelti[tab] || {};
    p.azioni.forEach(a => {
      const t = tastoDi(tab, a);
      h += '<div class="im-riga"><span>' + esc(a[1]) + (t !== a[2] ? '<small>di base: ' + esc(nomeTasto(a[2])) + '</small>' : '') + '</span><kbd tabindex="0" role="button" data-az="' + a[0] + '" class="' + (cambi[a[0]] ? 'cambiato' : '') + '" aria-label="Cambia il tasto di ' + esc(a[1]) + '">' + esc(nomeTasto(t)) + '</kbd></div>';
    });
    h += '<div class="im-avviso" aria-live="polite"></div><div class="im-riga"><span>Tocca un tasto qui sopra e poi premi quello nuovo.<small>Le frecce funzionano sempre. Esc annulla.</small></span><button class="im-b" id="im-rip-tast" type="button"' + (scelti[tab] ? '' : ' disabled') + '>Ripristina</button></div>';
    h += '<p class="im-nota">Mentre scrivi in chat i tasti del gioco non fanno niente: l\'avatar non si muove e la visuale non gira.</p>';
    c.innerHTML = h;
    const sw = c.querySelector('#im-fs'); if (sw) sw.addEventListener('click', () => { schermoIntero(); setTimeout(disegna, 350); });
    c.querySelectorAll('[data-sposta]').forEach(b => b.addEventListener('click', () => sposta(b.dataset.sposta)));
    c.querySelectorAll('[data-rip-schermo]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.ripSchermo;
      if (id === 'fps') { try { const j = JSON.parse(localStorage.getItem('theborg.comandi.v1') || '{}') || {}; j.pos = {}; localStorage.setItem('theborg.comandi.v1', JSON.stringify(j)); } catch (e) { /* ok */ } }
      else if (B.Tasti) B.Tasti.ripristina(id);
      disegna();
    }));
    c.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; disegna(); }));
    c.querySelector('#im-rip-tast').addEventListener('click', () => { B.Tastiera.ripristina(tab); disegna(); });
    const avviso = c.querySelector('.im-avviso');
    c.querySelectorAll('kbd[data-az]').forEach(k => {
      const via = () => {
        c.querySelectorAll('kbd.ascolta').forEach(x => x.classList.remove('ascolta'));
        k.classList.add('ascolta'); k.textContent = 'premi…'; avviso.textContent = '';
        ascoltaTasto = e => {
          const t = norm(e.key); ascoltaTasto = null;
          if (t === 'escape') { disegna(); return; }
          if (VIETATI.includes(t)) { disegna(); box.querySelector('.im-avviso').textContent = 'Questo tasto non si può usare: scegline un altro.'; return; }
          const r = B.Tastiera.imposta(tab, k.dataset.az, t);
          disegna();
          if (typeof r === 'string') { const al = p.azioni.find(x => x[0] === r); box.querySelector('.im-avviso').textContent = nomeTasto(t) + ' era su "' + (al ? al[1] : r) + '": i due tasti si sono scambiati.'; }
        };
      };
      k.addEventListener('click', via); k.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !ascoltaTasto) { e.preventDefault(); via(); } });
    });
  }
  B.Impostazioni = { apri, chiudi, sposta, aperto: () => !!box };

  // pulsante nel Profilo
  const bp = document.getElementById('btn-impostazioni');
  if (bp) bp.addEventListener('click', () => apri({ profilo: 'piazza' }));
  document.addEventListener('fullscreenchange', () => { if (box) disegna(); });
})();
