/* =====================================================================
   THE BORG - TASTI SPOSTABILI (dicembre 2026, B3.Tasti)
   In tutto il gioco il giocatore puo' spostare e ingrandire i tasti a schermo
   (piazza, pesca, go-kart, nascondino, corsa in barca...). Gli sparatutto hanno
   gia' il loro editor in comandi-fps.js (c.modifica), questo e' quello degli altri.

   Ogni schermata si registra una volta:
     B.Tasti.registra('kart', { nome: 'Go-kart', tasti: [{ k: 'gas', sel: '#k-bt [data-b=gas]', nome: 'Gas' }, ...],
                                prepara(on) { ... mostra i tasti mentre si spostano ... } });
   Lo spostamento NON tocca il CSS dei giochi: si usano le proprieta' `translate` e `scale`
   (si sommano al transform che il tasto ha gia'). Si salva per schermata e per orientamento
   (verticale / orizzontale) in localStorage theborg.tasti.v1, come frazione dell'app,
   cosi' su telefoni diversi il tasto resta nello stesso punto. Un tasto non esce mai dallo schermo.
   B.Tasti.bottone(id) da' il pulsante "Sposta i tasti" da mettere nei menu dei giochi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {};
  const CHIAVE = 'theborg.tasti.v1', S_MIN = 0.6, S_MAX = 1.8, BORDO = 4;
  const schermate = {};
  let dati = {};
  try { dati = JSON.parse(localStorage.getItem(CHIAVE) || '{}') || {}; } catch (e) { dati = {}; }
  if (typeof dati !== 'object' || Array.isArray(dati)) dati = {};
  const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(dati)); } catch (e) { /* memoria piena o privata: resta per questa volta */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

  const app = () => document.getElementById('app') || document.body;
  // l'app puo' essere ruotata di 90 gradi (orientamento.js): misure e tocchi vanno letti dentro l'app
  const pt = (x, y) => (B.pt ? B.pt(x, y) : [x, y]);
  const misuraApp = () => { const a = app(); return { w: a.clientWidth || innerWidth, h: a.clientHeight || innerHeight }; };
  function rettangolo(el) {
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return null;
    const a = pt(r.left, r.top), b = pt(r.right, r.bottom), base = app().getBoundingClientRect(), o = pt(base.left, base.top), o2 = pt(base.right, base.bottom);
    const ox = Math.min(o[0], o2[0]), oy = Math.min(o[1], o2[1]);
    const x1 = Math.min(a[0], b[0]) - ox, y1 = Math.min(a[1], b[1]) - oy;
    return { x: x1, y: y1, w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
  }
  const visibile = el => !!(el && el.isConnected && rettangolo(el) && getComputedStyle(el).visibility !== 'hidden');
  const orient = () => ((B.rot && B.rot.on) || document.body.classList.contains('orizz') || innerWidth > innerHeight ? 'o' : 'v');
  const chiave = id => id + '|' + orient();
  const posizioni = id => (dati[chiave(id)] = dati[chiave(id)] || {});
  const letti = id => dati[chiave(id)] || {};

  function elementi(t) { return Array.from(document.querySelectorAll(t.sel)); }
  // se l'elemento (visibile) esce dallo schermo, corregge lo spostamento e lo rimette; da' lo spostamento finale
  function dentro(el, dx, dy, w, h) {
    const r = visibile(el) && rettangolo(el); if (!r) return [dx, dy];
    let cx = 0, cy = 0;
    if (r.x < BORDO) cx = BORDO - r.x; else if (r.x + r.w > w - BORDO) cx = (w - BORDO) - (r.x + r.w);
    if (r.y < BORDO) cy = BORDO - r.y; else if (r.y + r.h > h - BORDO) cy = (h - BORDO) - (r.y + r.h);
    if (r.w > w - 2 * BORDO) cx = 0; if (r.h > h - 2 * BORDO) cy = 0;
    if (cx || cy) { dx += cx; dy += cy; el.style.translate = Math.round(dx) + 'px ' + Math.round(dy) + 'px'; }
    return [dx, dy];
  }
  // mette lo spostamento salvato su un tasto (e su quello che gli va dietro, es. il menu delle emote)
  function metti(t, p) {
    const { w, h } = misuraApp();
    let dx = num(p && p.x, 0) * w, dy = num(p && p.y, 0) * h; const s = clamp(num(p && p.s, 1), S_MIN, S_MAX);
    elementi(t).forEach(el => {
      if (!p || (!p.x && !p.y && s === 1)) { el.style.removeProperty('translate'); el.style.removeProperty('scale'); return; }
      el.style.translate = Math.round(dx) + 'px ' + Math.round(dy) + 'px';
      if (s !== 1) el.style.scale = String(s); else el.style.removeProperty('scale');
      // mai fuori dallo schermo: se lo schermo e' cambiato (telefono girato) lo riporto dentro
      [dx, dy] = dentro(el, dx, dy, w, h);
    });
    if (t.con) document.querySelectorAll(t.con).forEach(el => {
      if (!(p && (p.x || p.y))) { el.style.removeProperty('translate'); return; }
      el.style.translate = Math.round(dx) + 'px ' + Math.round(dy) + 'px';
      let [ex, ey] = dentro(el, dx, dy, w, h);
      // il menu non deve coprire il suo tasto (se no non si chiude piu'): se lo copre, lo metto dall'altra parte
      const tasto = elementi(t).find(visibile), a = tasto && rettangolo(tasto), m = visibile(el) && rettangolo(el);
      if (a && m && m.x < a.x + a.w && m.x + m.w > a.x && m.y < a.y + a.h && m.y + m.h > a.y) {
        const sx = a.x - 6 - (m.x + m.w), dxs = a.x + a.w + 6 - m.x;
        ex += (a.x - 6 - m.w >= BORDO) ? sx : dxs; el.style.translate = Math.round(ex) + 'px ' + Math.round(ey) + 'px';
      }
    });
    return { dx, dy, s };
  }
  function applica(id) {
    const sc = schermate[id]; if (!sc) return;
    const pos = letti(id); sc.tasti.forEach(t => metti(t, pos[t.k]));
  }
  function applicaTutti() { Object.keys(schermate).forEach(applica); }

  /* ---------- aspetto dell'editor (stile 2030, con colori di riserva se il tema e' spento) ---------- */
  function stile() {
    if (document.getElementById('tasti-stile')) return;
    const st = document.createElement('style'); st.id = 'tasti-stile';
    st.textContent = `
#tasti-mod{position:absolute;inset:0;z-index:9000;background:rgba(4,3,10,.5);touch-action:none;-webkit-user-select:none;user-select:none;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--u-testo,#f4f2ff)}
#tasti-mod .tm-barra{position:absolute;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px 10px;width:max-content;max-width:calc(100% - 16px);box-sizing:border-box;padding:9px 12px;border-radius:var(--u-r,14px);background:var(--u-vetro-forte,rgba(12,10,23,.94));border:1px solid var(--u-linea-2,rgba(255,255,255,.15));box-shadow:var(--u-ombra,0 24px 60px -18px rgba(0,0,0,.8));-webkit-backdrop-filter:var(--u-blur,blur(22px));backdrop-filter:var(--u-blur,blur(22px));z-index:2}
#tasti-mod .tm-tit{display:flex;flex-direction:column;line-height:1.15;margin-right:4px}
#tasti-mod .tm-tit small{font:600 9.5px/1.2 var(--u-mono,ui-monospace,monospace);letter-spacing:.16em;text-transform:uppercase;color:var(--u-acc-2,#a78bfa)}
#tasti-mod .tm-tit b{font-size:14px;font-weight:700}
#tasti-mod label{display:flex;align-items:center;gap:7px;font:600 10px var(--u-mono,ui-monospace,monospace);letter-spacing:.12em;text-transform:uppercase;color:var(--u-testo-2,#cdc8e6)}
#tasti-mod input[type=range]{width:110px;accent-color:var(--u-acc,#8b5cf6)}
#tasti-mod label output{min-width:38px;text-align:right;font-variant-numeric:tabular-nums;color:var(--u-testo,#f4f2ff)}
#tasti-mod button{font:700 13px system-ui,sans-serif;border-radius:10px;padding:8px 14px;cursor:pointer;color:var(--u-testo,#f4f2ff);background:var(--u-strato-2,rgba(255,255,255,.08));border:1px solid var(--u-linea-2,rgba(255,255,255,.15))}
#tasti-mod button.tm-ok{background:var(--u-grad,linear-gradient(135deg,#a78bfa,#7c3aed 52%,#5b21b6));border-color:transparent;box-shadow:var(--u-alone,0 0 0 1px rgba(167,139,250,.5))}
#tasti-mod button:focus-visible{outline:2px solid var(--u-acc-2,#a78bfa);outline-offset:2px}
#tasti-mod .tm-aiuto{position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);max-width:92%;text-align:center;font:600 12px system-ui,sans-serif;color:var(--u-testo-2,#cdc8e6);background:var(--u-vetro,rgba(15,12,28,.78));border:1px solid var(--u-linea,rgba(255,255,255,.08));border-radius:999px;padding:6px 14px;pointer-events:none}
#tasti-mod .tm-t{position:absolute;box-sizing:border-box;border:1.5px dashed var(--u-acc-2,#a78bfa);border-radius:12px;background:rgba(139,92,246,.12);cursor:grab;touch-action:none}
#tasti-mod .tm-t span{position:absolute;left:50%;top:-19px;transform:translateX(-50%);white-space:nowrap;font:600 9.5px/1 var(--u-mono,ui-monospace,monospace);letter-spacing:.1em;text-transform:uppercase;color:var(--u-testo,#f4f2ff);background:var(--u-vetro-forte,rgba(12,10,23,.94));padding:3px 6px;border-radius:6px;pointer-events:none}
#tasti-mod .tm-t.sel{border-style:solid;border-color:var(--u-ciano,#22d3ee);background:rgba(34,211,238,.16);box-shadow:0 0 0 3px rgba(34,211,238,.25),0 0 22px rgba(34,211,238,.35)}
#tasti-mod .tm-t.sel span{color:#04121a;background:var(--u-ciano,#22d3ee)}
#tasti-mod .tm-vuoto{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font:600 14px system-ui,sans-serif;color:var(--u-testo-2,#cdc8e6);max-width:80%}
.tasti-btn{font:inherit;cursor:pointer}
`;
    document.head.appendChild(st);
  }

  /* ---------- editor: trascina i tasti, grandezza col cursore, ripristina, fatto ---------- */
  let aperto = null;
  function modifica(id, fine) {
    const sc = schermate[id]; if (!sc) return false;
    if (aperto) aperto.chiudi();
    stile();
    try { sc.prepara && sc.prepara(true); } catch (e) { console.warn('[tasti] prepara', e); }
    const box = document.createElement('div'); box.id = 'tasti-mod'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Sposta i tasti');
    box.innerHTML = '<div class="tm-barra"><div class="tm-tit"><small>Sposta i tasti</small><b></b></div>' +
      '<label>Grandezza <input type="range" min="' + S_MIN * 100 + '" max="' + S_MAX * 100 + '" step="5" value="100" disabled><output>—</output></label>' +
      '<button type="button" class="tm-rip">Ripristina</button><button type="button" class="tm-ok">Fatto</button></div>' +
      '<div class="tm-aiuto">Trascina un tasto dove ti è comodo · toccalo e cambia la grandezza</div>';
    box.querySelector('.tm-tit b').textContent = sc.nome || id;
    app().appendChild(box);
    const rg = box.querySelector('input'), out = box.querySelector('output');
    const pos = posizioni(id);
    let sel = null; const maniglie = {};

    function disegna() {
      sc.tasti.forEach(t => {
        const el = elementi(t).find(visibile), m = maniglie[t.k];
        if (!el) { if (m) { m.remove(); delete maniglie[t.k]; } return; }
        const r = rettangolo(el); let d = m;
        if (!d) {
          d = document.createElement('div'); d.className = 'tm-t'; d.dataset.k = t.k;
          d.setAttribute('role', 'button'); d.setAttribute('aria-label', 'Sposta ' + (t.nome || t.k));
          d.innerHTML = '<span></span>'; d.firstChild.textContent = t.nome || t.k;
          d.addEventListener('pointerdown', e => afferra(e, t));
          box.insertBefore(d, box.firstChild); maniglie[t.k] = d;
        }
        const g = 6; d.style.left = (r.x - g) + 'px'; d.style.top = (r.y - g) + 'px'; d.style.width = (r.w + 2 * g) + 'px'; d.style.height = (r.h + 2 * g) + 'px';
        d.classList.toggle('sel', sel === t.k);
      });
      let v = box.querySelector('.tm-vuoto');
      if (!Object.keys(maniglie).length) { if (!v) { v = document.createElement('div'); v.className = 'tm-vuoto'; v.textContent = 'Qui non ci sono tasti da spostare su questo schermo.'; box.appendChild(v); } }
      else if (v) v.remove();
    }
    function scegli(k) {
      sel = k; const p = pos[k] || {}; rg.disabled = !k; rg.value = Math.round(clamp(num(p.s, 1), S_MIN, S_MAX) * 100);
      out.textContent = k ? rg.value + '%' : '—'; disegna();
    }
    function afferra(e, t) {
      e.preventDefault(); e.stopPropagation(); scegli(t.k);
      const d = maniglie[t.k]; try { d.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      let [lx, ly] = pt(e.clientX, e.clientY);
      const p = pos[t.k] = Object.assign({ x: 0, y: 0, s: 1 }, pos[t.k] || {});
      const muovi = ev => {
        if (ev.pointerId !== e.pointerId) return;
        const [x, y] = pt(ev.clientX, ev.clientY), { w, h } = misuraApp();
        p.x += (x - lx) / w; p.y += (y - ly) / h; lx = x; ly = y;
        const r = metti(t, p); p.x = r.dx / w; p.y = r.dy / h;   // il tasto si ferma al bordo dello schermo
        disegna();
      };
      const su = ev => {
        if (ev.pointerId !== e.pointerId) return;
        d.removeEventListener('pointermove', muovi); d.removeEventListener('pointerup', su); d.removeEventListener('pointercancel', su);
        salva();
      };
      d.addEventListener('pointermove', muovi); d.addEventListener('pointerup', su); d.addEventListener('pointercancel', su);
    }
    rg.addEventListener('input', () => {
      if (!sel) return; const t = sc.tasti.find(x => x.k === sel), { w, h } = misuraApp();
      const p = pos[sel] = Object.assign({ x: 0, y: 0, s: 1 }, pos[sel] || {}); p.s = +rg.value / 100; out.textContent = rg.value + '%';
      const r = metti(t, p); p.x = r.dx / w; p.y = r.dy / h; salva(); disegna();
    });
    // toccare il vuoto toglie la scelta
    box.addEventListener('pointerdown', e => { if (e.target === box) scegli(null); });
    box.querySelector('.tm-rip').addEventListener('click', () => { delete dati[chiave(id)]; salva(); applica(id); Object.keys(pos).forEach(k => delete pos[k]); dati[chiave(id)] = pos; scegli(null); });
    const tastiera = e => { if (e.key === 'Escape') { e.preventDefault(); chiudi(); } };
    window.addEventListener('keydown', tastiera);
    const ridisegna = () => setTimeout(() => { applica(id); disegna(); }, 60);
    window.addEventListener('resize', ridisegna);
    function chiudi() {
      if (aperto !== stato) return; aperto = null;
      window.removeEventListener('keydown', tastiera); window.removeEventListener('resize', ridisegna);
      Object.keys(pos).forEach(k => { const p = pos[k]; if (!p || (!p.x && !p.y && num(p.s, 1) === 1)) delete pos[k]; });
      if (!Object.keys(pos).length) delete dati[chiave(id)];
      salva(); box.remove();
      try { sc.prepara && sc.prepara(false); } catch (e) { console.warn('[tasti] prepara', e); }
      applica(id);
      if (fine) fine();
    }
    box.querySelector('.tm-ok').addEventListener('click', chiudi);
    const stato = { id, chiudi, box }; aperto = stato;
    applica(id);
    // i giochi possono mostrare i tasti un fotogramma dopo: ridisegno anche dopo
    disegna(); requestAnimationFrame(() => { if (aperto === stato) { applica(id); disegna(); } });
    return true;
  }

  function registra(id, opz) {
    const vecchia = schermate[id];
    schermate[id] = { nome: opz.nome || id, tasti: (opz.tasti || []).filter(t => t && t.k && t.sel), prepara: opz.prepara || null };
    if (vecchia) vecchia.tasti.forEach(t => { if (!schermate[id].tasti.some(n => n.sel === t.sel)) metti(t, null); });
    applica(id);
    return schermate[id];
  }

  // pulsante pronto per i menu dei giochi
  function bottone(id, testo, classe) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tasti-btn' + (classe ? ' ' + classe : '');
    b.textContent = testo || '✥ Sposta i tasti'; b.setAttribute('aria-label', 'Sposta i tasti di questo gioco');
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); modifica(id); });
    return b;
  }

  // il telefono gira o la finestra cambia: rimetto i tasti (e li tengo dentro lo schermo)
  let tRes = 0;
  window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(applicaTutti, 420); });
  // l'app si ruota da sola quando si entra in un gioco (B.orienta): anche allora rimetto i tasti dell'orientamento giusto
  if (typeof B.orienta === 'function' && !B.orienta.tasti) {
    const orig = B.orienta;
    B.orienta = function () { const r = orig.apply(this, arguments); try { applicaTutti(); } catch (e) { /* ok */ } return r; };
    B.orienta.tasti = true;
  }

  B.Tasti = {
    registra, applica, applicaTutti, modifica, bottone,
    ripristina(id) { Object.keys(dati).forEach(k => { if (k.split('|')[0] === id) delete dati[k]; }); salva(); applica(id); },
    aperto: () => (aperto ? aperto.id : null),
    chiudi: () => { if (aperto) aperto.chiudi(); },
    schermate: () => Object.keys(schermate),
    salvati: () => JSON.parse(JSON.stringify(dati)),
    CHIAVE
  };

  /* ---------- la piazza (e casa, negozi: lo stesso HUD) ---------- */
  let ctxPrima = null;
  registra('piazza', {
    nome: 'Piazza',
    tasti: [
      { k: 'joy', sel: '#joy', nome: 'Joystick' },
      { k: 'contesto', sel: '#btn-contesto', nome: 'Azione' },
      { k: 'casa', sel: '#btn-casa', nome: 'Casa' },
      { k: 'musica', sel: '#btn-musica', nome: 'Musica' },
      { k: 'audio', sel: '#btn-audio', nome: 'Suoni' },
      { k: 'bici', sel: '#btn-bici', nome: 'Bici' },
      { k: 'corri', sel: '#btn-corri', nome: 'Corri' },
      { k: 'cam', sel: '#btn-cam', nome: 'Camera' },
      { k: 'arreda', sel: '#btn-arreda', nome: 'Arreda' },
      { k: 'emote', sel: '#btn-emote', nome: 'Emote', con: '#menu-emote' }
    ],
    prepara(on) {
      const bc = document.getElementById('btn-contesto');
      if (on) {
        const mondo = document.querySelector('#tabbar [data-vai=mondo]'); if (mondo && document.querySelector('.pagina:not([hidden])')) mondo.click();
        // il tasto Azione compare solo vicino a una porta: lo mostro finto per poterlo spostare
        if (bc && bc.hidden) { ctxPrima = bc.textContent; bc.textContent = 'Azione'; bc.hidden = false; bc.dataset.tastiFinto = '1'; }
      } else if (bc && bc.dataset.tastiFinto) { delete bc.dataset.tastiFinto; if (bc.textContent === 'Azione') { bc.hidden = true; bc.textContent = ctxPrima || ''; } ctxPrima = null; }
    }
  });
  // un tasto portato sopra la chat deve restare toccabile: chi e' stato spostato sale sopra la chat (z 7)
  const sopra = document.createElement('style'); sopra.id = 'tasti-sopra';
  sopra.textContent = '#joy[style*="translate"],#btn-contesto[style*="translate"],#controlli:has(> [style*="translate"]){z-index:8}';
  document.head.appendChild(sopra);
  // il menu delle emote si apre dopo il tocco: lo rimetto dentro lo schermo appena compare
  const be = document.getElementById('btn-emote');
  if (be) be.addEventListener('click', () => requestAnimationFrame(() => applica('piazza')));
  const bp = document.getElementById('btn-sposta-tasti');
  if (bp) bp.addEventListener('click', () => modifica('piazza'));
})();
