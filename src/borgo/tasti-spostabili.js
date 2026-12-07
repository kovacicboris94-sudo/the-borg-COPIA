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
  const CHIAVE = 'theborg.tasti.v1', S_MIN = 0.5, S_MAX = 2, O_MIN = 0.3, BORDO = 4;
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
    let dx = num(p && p.x, 0) * w, dy = num(p && p.y, 0) * h; const s = clamp(num(p && p.s, 1), S_MIN, S_MAX), o = clamp(num(p && p.o, 1), O_MIN, 1);
    elementi(t).forEach(el => {
      // trasparenza con filter: opacity() si somma all'opacita' che il gioco cambia da solo (tasto acceso/spento)
      if (o < 1) el.style.filter = 'opacity(' + o + ')'; else if (el.style.filter && el.style.filter.indexOf('opacity(') === 0) el.style.removeProperty('filter');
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
#tasti-mod .tm-barra{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;gap:8px;width:max-content;max-width:calc(100% - 16px);box-sizing:border-box;padding:10px 12px;border-radius:var(--u-r,14px);background:var(--u-vetro-forte,rgba(12,10,23,.94));border:1px solid var(--u-linea-2,rgba(255,255,255,.15));box-shadow:var(--u-ombra,0 24px 60px -18px rgba(0,0,0,.8));-webkit-backdrop-filter:var(--u-blur,blur(22px));backdrop-filter:var(--u-blur,blur(22px));z-index:2}
#tasti-mod .tm-riga{display:flex;align-items:center;gap:8px}
#tasti-mod .tm-riga .tm-tit{flex:1}
#tasti-mod .tm-cur{display:grid;grid-template-columns:auto minmax(90px,150px) 40px;align-items:center;gap:6px 8px}
#tasti-mod .tm-cur[hidden]{display:none}
#tasti-mod .tm-tit{display:flex;flex-direction:column;line-height:1.15;margin-right:4px;padding-left:16px;position:relative;cursor:move;touch-action:none}
#tasti-mod .tm-tit::before{content:'⠿';position:absolute;left:0;top:50%;transform:translateY(-50%);font-size:16px;color:var(--u-tenue,#8e88ad)}
#tasti-mod .tm-tit small{font:600 9.5px/1.2 var(--u-mono,ui-monospace,monospace);letter-spacing:.16em;text-transform:uppercase;color:var(--u-acc-2,#a78bfa)}
#tasti-mod .tm-tit b{font-size:14px;font-weight:700}
#tasti-mod .tm-cur span{font:600 10px var(--u-mono,ui-monospace,monospace);letter-spacing:.12em;text-transform:uppercase;color:var(--u-testo-2,#cdc8e6)}
#tasti-mod input[type=range]{width:100%;margin:0;accent-color:var(--u-acc,#8b5cf6)}
#tasti-mod .tm-cur output{text-align:right;font:600 12px var(--u-mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;color:var(--u-testo,#f4f2ff)}
#tasti-mod button{font:700 13px system-ui,sans-serif;border-radius:10px;padding:8px 14px;cursor:pointer;color:var(--u-testo,#f4f2ff);background:var(--u-strato-2,rgba(255,255,255,.08));border:1px solid var(--u-linea-2,rgba(255,255,255,.15))}
#tasti-mod button.tm-ok{background:var(--u-grad,linear-gradient(135deg,#a78bfa,#7c3aed 52%,#5b21b6));border-color:transparent;box-shadow:var(--u-alone,0 0 0 1px rgba(167,139,250,.5))}
#tasti-mod button:focus-visible{outline:2px solid var(--u-acc-2,#a78bfa);outline-offset:2px}
#tasti-mod .tm-aiuto{max-width:300px;font:500 11.5px/1.35 system-ui,sans-serif;color:var(--u-tenue,#8e88ad)}
#tasti-mod .tm-t{position:absolute;box-sizing:border-box;border:1.5px dashed var(--u-acc-2,#a78bfa);border-radius:12px;background:rgba(139,92,246,.12);cursor:grab;touch-action:none}
#tasti-mod .tm-t span{position:absolute;left:50%;top:-19px;transform:translateX(-50%);white-space:nowrap;font:600 9.5px/1 var(--u-mono,ui-monospace,monospace);letter-spacing:.1em;text-transform:uppercase;padding:3px 6px;border-radius:6px;pointer-events:none;display:none}
#tasti-mod .tm-t.sel{border-style:solid;border-color:var(--u-ciano,#22d3ee);background:rgba(34,211,238,.16);box-shadow:0 0 0 3px rgba(34,211,238,.25),0 0 22px rgba(34,211,238,.35)}
#tasti-mod .tm-t.sel span{display:block;color:#04121a;background:var(--u-ciano,#22d3ee)}
#tasti-mod .tm-vuoto{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font:600 14px system-ui,sans-serif;color:var(--u-testo-2,#cdc8e6);max-width:80%}
.tasti-btn{font:inherit;cursor:pointer}
#tasti-fondo{position:absolute;inset:0;z-index:11;pointer-events:none;background:radial-gradient(120% 80% at 50% 0%,#2a1f55 0%,#120d26 45%,#07060e 100%)}
#tasti-fondo::before{content:'';position:absolute;left:0;right:0;bottom:0;height:46%;background:linear-gradient(180deg,rgba(139,92,246,.10),rgba(34,211,238,.06)),repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 48px),repeating-linear-gradient(0deg,rgba(255,255,255,.05) 0 1px,transparent 1px 48px);transform:perspective(420px) rotateX(52deg);transform-origin:50% 100%}
#tasti-fondo > span{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);font:600 11px var(--u-mono,ui-monospace,monospace);letter-spacing:.22em;text-transform:uppercase;color:rgba(221,211,255,.45);white-space:nowrap}
#tasti-fondo.tf-kart{background:radial-gradient(120% 80% at 50% 0%,#1f3a55 0%,#10202e 45%,#06090e 100%)}
#tasti-fondo.tf-barca{background:radial-gradient(120% 80% at 50% 0%,#1d4a6b 0%,#0d2a40 50%,#051220 100%)}
#tasti-fondo.tf-fps{background:radial-gradient(120% 80% at 50% 0%,#3a3020 0%,#1d1810 50%,#0a0806 100%)}
#tasti-fondo.tf-nascondino{background:radial-gradient(120% 80% at 50% 0%,#2c4a2a 0%,#152616 50%,#070d07 100%)}
`;
    document.head.appendChild(st);
  }

  /* ---------- editor: trascina i tasti, grandezza col cursore, ripristina, fatto ---------- */
  let aperto = null;
  function modifica(id, fine, opz) {
    const sc = schermate[id]; if (!sc) return false;
    if (aperto) aperto.chiudi();
    stile();
    // anteprima: il gioco non e' aperto, mostro i suoi tasti su un fondo d'esempio, come in gioco (e in orizzontale se il gioco lo e')
    const ant = !!(opz && opz.anteprima && sc.anteprima); let eraPc = false, fondo = null;
    if (ant) {
      eraPc = document.body.classList.contains('pc'); document.body.classList.remove('pc');   // anche dal computer si vedono i tasti del telefono
      fondo = document.createElement('div'); fondo.id = 'tasti-fondo'; fondo.className = 'tf-' + id;
      fondo.innerHTML = '<span>Anteprima · ' + (sc.nome || id) + '</span>';
      (document.getElementById('hud') || app()).insertBefore(fondo, (document.getElementById('hud') || app()).firstChild);
      document.getElementById('hud') && (document.getElementById('hud').dataset.tastiHidden = document.getElementById('hud').hidden ? '1' : '', document.getElementById('hud').hidden = false);
      try { sc.anteprima(true); } catch (e) { console.warn('[tasti] anteprima', e); }
      if (sc.orizz && B.orienta) B.orienta(true);
    }
    try { sc.prepara && sc.prepara(true); } catch (e) { console.warn('[tasti] prepara', e); }
    const box = document.createElement('div'); box.id = 'tasti-mod'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Sposta i tasti');
    box.innerHTML = '<div class="tm-barra"><div class="tm-riga"><div class="tm-tit"><small>Sposta i tasti</small><b></b></div>' +
      '<button type="button" class="tm-rip">Ripristina</button><button type="button" class="tm-ok">Fatto</button></div>' +
      '<div class="tm-cur" hidden><span>Grandezza</span><input type="range" class="tm-s" min="' + S_MIN * 100 + '" max="' + S_MAX * 100 + '" step="5" value="100" aria-label="Grandezza"><output></output>' +
      '<span>Visibile</span><input type="range" class="tm-o" min="' + O_MIN * 100 + '" max="100" step="5" value="100" aria-label="Visibile"><output></output></div>' +
      '<div class="tm-aiuto">Trascina i tasti dove ti è comodo. Tocca un tasto per cambiare grandezza e trasparenza. La barra si sposta da ⠿.</div></div>';
    box.querySelector('.tm-tit b').textContent = sc.nome || id;
    app().appendChild(box);
    const rg = box.querySelector('.tm-s'), out = rg.nextElementSibling, ro = box.querySelector('.tm-o'), outO = ro.nextElementSibling;
    const pos = posizioni(id);
    // la barra sta al centro (i tasti di solito sono ai bordi); se copre qualcosa si trascina da ⠿
    const barra = box.querySelector('.tm-barra'), cur = box.querySelector('.tm-cur'), aiuto = box.querySelector('.tm-aiuto');
    box.querySelector('.tm-tit').addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation(); const t = e.currentTarget; try { t.setPointerCapture(e.pointerId); } catch (x) { /* ok */ }
      let [lx, ly] = pt(e.clientX, e.clientY); const { w, h } = misuraApp();
      const r0 = rettangolo(barra); let bx = r0.x, by = r0.y;
      const mv = ev => {
        const [x, y] = pt(ev.clientX, ev.clientY); bx = clamp(bx + x - lx, 0, Math.max(0, w - r0.w)); by = clamp(by + y - ly, 0, Math.max(0, h - r0.h)); lx = x; ly = y;
        barra.style.left = bx + 'px'; barra.style.top = by + 'px'; barra.style.transform = 'none'; barra.dataset.mossa = '1';
      };
      const su = () => { t.removeEventListener('pointermove', mv); t.removeEventListener('pointerup', su); t.removeEventListener('pointercancel', su); };
      t.addEventListener('pointermove', mv); t.addEventListener('pointerup', su); t.addEventListener('pointercancel', su);
    });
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
    // la barra non deve coprire i tasti: provo il centro, poi in alto, in basso, ai lati; scelgo dove copre meno
    // (il tasto scelto mai). Se l'hai trascinata tu da ⠿ resta dove l'hai messa.
    function scansa() {
      if (barra.dataset.mossa) return;
      const { w, h } = misuraApp(), b = rettangolo(barra); if (!b) return;
      const rett = Object.keys(maniglie).map(k => ({ k, r: rettangolo(maniglie[k]) })).filter(x => x.r);
      const posti = [[(w - b.w) / 2, (h - b.h) / 2], [(w - b.w) / 2, 8], [(w - b.w) / 2, h - b.h - 8], [8, (h - b.h) / 2], [w - b.w - 8, (h - b.h) / 2], [8, 8], [w - b.w - 8, 8], [8, h - b.h - 8], [w - b.w - 8, h - b.h - 8]];
      let meglio = null, minimo = Infinity;
      posti.forEach(([x, y]) => {
        x = Math.max(0, x); y = Math.max(0, y); let c = 0;
        rett.forEach(({ k, r }) => { const ox = Math.min(x + b.w, r.x + r.w) - Math.max(x, r.x), oy = Math.min(y + b.h, r.y + r.h) - Math.max(y, r.y); if (ox > 0 && oy > 0) c += k === sel ? 1e9 : ox * oy; });
        if (c < minimo) { minimo = c; meglio = [x, y]; }
      });
      if (meglio) { barra.style.left = meglio[0] + 'px'; barra.style.top = meglio[1] + 'px'; barra.style.transform = 'none'; }
    }
    function scegli(k) {
      sel = k; const p = pos[k] || {}; cur.hidden = !k; aiuto.hidden = !!k;
      rg.value = Math.round(clamp(num(p.s, 1), S_MIN, S_MAX) * 100); ro.value = Math.round(clamp(num(p.o, 1), O_MIN, 1) * 100);
      out.textContent = k ? rg.value + '%' : '—'; outO.textContent = k ? ro.value + '%' : '—'; disegna(); scansa();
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
        salva(); scansa();
      };
      d.addEventListener('pointermove', muovi); d.addEventListener('pointerup', su); d.addEventListener('pointercancel', su);
    }
    const cursore = (cur, campo, uscita) => cur.addEventListener('input', () => {
      if (!sel) return; const t = sc.tasti.find(x => x.k === sel), { w, h } = misuraApp();
      const p = pos[sel] = Object.assign({ x: 0, y: 0, s: 1 }, pos[sel] || {}); p[campo] = +cur.value / 100; uscita.textContent = cur.value + '%';
      const r = metti(t, p); p.x = r.dx / w; p.y = r.dy / h; salva(); disegna(); scansa();
    });
    cursore(rg, 's', out); cursore(ro, 'o', outO);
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
      Object.keys(pos).forEach(k => { const p = pos[k]; if (!p || (!p.x && !p.y && num(p.s, 1) === 1 && num(p.o, 1) === 1)) delete pos[k]; });
      if (!Object.keys(pos).length) delete dati[chiave(id)];
      salva(); box.remove();
      try { sc.prepara && sc.prepara(false); } catch (e) { console.warn('[tasti] prepara', e); }
      if (ant) {
        try { sc.anteprima(false); } catch (e) { console.warn('[tasti] anteprima', e); }
        if (fondo) fondo.remove();
        const hd = document.getElementById('hud'); if (hd && hd.dataset.tastiHidden === '1') hd.hidden = true; if (hd) delete hd.dataset.tastiHidden;
        if (eraPc) document.body.classList.add('pc');
        if (sc.orizz && B.orienta) B.orienta(false);
      }
      applica(id);
      if (fine) fine();
    }
    box.querySelector('.tm-ok').addEventListener('click', chiudi);
    const stato = { id, chiudi, box }; aperto = stato;
    applica(id);
    // i giochi possono mostrare i tasti un fotogramma dopo: ridisegno anche dopo
    disegna(); scansa(); requestAnimationFrame(() => { if (aperto === stato) { applica(id); disegna(); scansa(); } });
    return true;
  }

  function registra(id, opz) {
    const vecchia = schermate[id];
    schermate[id] = { nome: opz.nome || id, tasti: (opz.tasti || []).filter(t => t && t.k && t.sel), prepara: opz.prepara || null, anteprima: opz.anteprima || null, orizz: !!opz.orizz };
    if (vecchia) vecchia.tasti.forEach(t => { if (!schermate[id].tasti.some(n => n.sel === t.sel)) metti(t, null); });
    applica(id);
    return schermate[id];
  }

  // pulsante pronto per i menu dei giochi
  function bottone(id, testo, classe) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tasti-btn' + (classe ? ' ' + classe : '');
    b.textContent = !B.touch && testo && testo.length > 2 ? '⚙ Tasti' : (testo || '✥ Sposta i tasti'); b.setAttribute('aria-label', 'Sposta i tasti di questo gioco');
    // dal computer apre le Impostazioni del gioco (tastiera + anteprima dei tasti del telefono); dal telefono sposta subito i tasti
    b.addEventListener('click', e => {
      e.preventDefault(); e.stopPropagation();
      if (!B.touch && B.Impostazioni) B.Impostazioni.apri({ profilo: id, schermo: id }); else modifica(id);
    });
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
    anteprima: (id, fine) => modifica(id, fine, { anteprima: true }),
    haAnteprima: id => !!(schermate[id] && schermate[id].anteprima),
    ripristina(id) { Object.keys(dati).forEach(k => { if (k.split('|')[0] === id) delete dati[k]; }); salva(); applica(id); },
    aperto: () => (aperto ? aperto.id : null),
    chiudi: () => { if (aperto) aperto.chiudi(); },
    schermate: () => Object.keys(schermate),
    salvati: () => JSON.parse(JSON.stringify(dati)),
    CHIAVE
  };

  stile();   // anche il fondo delle anteprime (lo usano le Impostazioni)

  /* ---------- la piazza (e casa, negozi: lo stesso HUD) ---------- */
  let ctxPrima = null;
  registra('piazza', {
    nome: 'Piazza',
    tasti: [
      { k: 'joy', sel: '#joy', nome: 'Joystick' },
      { k: 'mappa', sel: '#minimappa-box', nome: 'Minimappa' },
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
  sopra.textContent = '#joy[style*="translate"],#btn-contesto[style*="translate"],#controlli:has(> [style*="translate"]){z-index:8}' +
    // la minimappa aperta in grande torna al centro, come sempre
    '#minimappa-box.grande{translate:none!important;scale:none!important;filter:none!important}';
  document.head.appendChild(sopra);
  // il menu delle emote si apre dopo il tocco: lo rimetto dentro lo schermo appena compare
  const be = document.getElementById('btn-emote');
  if (be) be.addEventListener('click', () => requestAnimationFrame(() => applica('piazza')));
})();
