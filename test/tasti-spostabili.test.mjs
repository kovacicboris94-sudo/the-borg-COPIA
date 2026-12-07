// Prove dei tasti spostabili (src/borgo/tasti-spostabili.js, dicembre 2026).
//   node test/tasti-spostabili.test.mjs
// Controlla, con una pagina finta: lo spostamento salvato si rimette sui tasti (translate/scale, senza toccare il CSS dei giochi);
// si salva per schermata e per orientamento; un tasto non esce mai dallo schermo (anche dopo aver girato il telefono);
// grandezza tra 50% e 200%; dati rovinati non rompono niente; ripristina; il tasto che "va dietro" (menu emote) si sposta insieme.
// Poi controlla che la piazza, la pesca, il go-kart, il nascondino e la corsa in barca registrino i loro tasti e abbiano il pulsante,
// e che la pagina includa il modulo dopo orientamento.js e prima dei minigiochi.
// La prova nel browser vero (trascinare, cursore, ripristina, telefono ruotato) e' strumenti/prova-tasti.cjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const codice = readFileSync(new URL('../src/borgo/tasti-spostabili.js', import.meta.url), 'utf8');

/* ---------- pagina finta: ogni elemento ha un rettangolo base, translate e scale lo spostano ---------- */
function pagina(W, H, memoria = {}) {
  const els = {};
  const elemento = (sel, x, y, w, h) => {
    const style = { translate: '', scale: '', removeProperty(k) { this[k] = ''; } };
    const e = {
      sel, style, isConnected: true, nascosto: false,
      getBoundingClientRect() {
        if (this.nascosto) return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        const [tx, ty] = (style.translate || '0px 0px').split(' ').map(v => parseFloat(v) || 0), s = parseFloat(style.scale) || 1;
        const cx = x + w / 2 + tx, cy = y + h / 2 + ty, ww = w * s, hh = h * s;
        return { left: cx - ww / 2, top: cy - hh / 2, right: cx + ww / 2, bottom: cy + hh / 2, width: ww, height: hh };
      }
    };
    (els[sel] = els[sel] || []).push(e); return e;
  };
  const app = { clientWidth: W, clientHeight: H, getBoundingClientRect: () => ({ left: 0, top: 0, right: W, bottom: H, width: W, height: H }) };
  const ascolta = {};
  const win = {
    innerWidth: W, innerHeight: H,
    addEventListener(t, f) { (ascolta[t] = ascolta[t] || []).push(f); }, removeEventListener() { },
    localStorage: { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } },
    getComputedStyle: () => ({ visibility: 'visible' }),
    requestAnimationFrame: f => setTimeout(f, 0), setTimeout, clearTimeout, console
  };
  const doc = {
    body: { classList: { contains: c => c === 'orizz' && win.orizz } },
    head: { appendChild() { } }, addEventListener() { },
    getElementById: id => (id === 'app' ? app : null),
    querySelector: () => null,
    querySelectorAll: sel => els[sel] || [],
    createElement: () => ({ style: {}, setAttribute() { }, addEventListener() { }, classList: { add() { }, toggle() { } } }),
    documentElement: {}
  };
  win.window = win; win.document = doc;
  vm.runInNewContext(codice, Object.assign(win, { JSON, Math, Object, Array, String, Number, isFinite }));
  return { T: win.B3.Tasti, elemento, memoria, app, win, ascolta };
}
const tr = e => e.style.translate.split(' ').map(v => parseFloat(v) || 0);
const salvato = (memoria, x) => JSON.stringify(Object.assign({}, x));

/* 1) senza niente di salvato i tasti restano dove li mette il gioco */
{
  const p = pagina(400, 800);
  const gas = p.elemento('#gas', 300, 600, 80, 80);
  p.T.registra('kart', { nome: 'Go-kart', tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(gas.style.translate === '' && gas.style.scale === '', 'senza spostamenti salvati il tasto resta al suo posto');
  ok(p.T.schermate().includes('piazza') && p.T.schermate().includes('kart'), 'la piazza si registra da sola, il gioco si aggiunge');
}

/* 2) uno spostamento salvato si rimette, in frazione dell'app (stesso punto su telefoni diversi) */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: -0.25, y: -0.1, s: 1.2 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 300, 600, 80, 80);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  const [x, y] = tr(gas);
  ok(x === -100 && y === -80, 'lo spostamento salvato torna (−25% e −10% dell\'app = −100 px, −80 px)');
  ok(gas.style.scale === '1.2', 'anche la grandezza salvata torna');
  const p2 = pagina(800, 1600, mem); const g2 = p2.elemento('#gas', 600, 1200, 160, 160);
  p2.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(tr(g2)[0] === -200 && tr(g2)[1] === -160, 'su uno schermo doppio lo spostamento e\' doppio (stesso punto)');
}

/* 3) per orientamento: quello del verticale non si usa in orizzontale */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: -0.25, y: 0 } } }) };
  const p = pagina(800, 400, mem);   // finestra larga = orizzontale
  const gas = p.elemento('#gas', 600, 300, 80, 80);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(gas.style.translate === '', 'in orizzontale non usa la disposizione del verticale');
}

/* 4) mai fuori dallo schermo */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: 0.5, y: 0.5 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 300, 600, 80, 80);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  const r = gas.getBoundingClientRect();
  ok(r.left >= 0 && r.top >= 0 && r.right <= 400 && r.bottom <= 800, 'un tasto spinto fuori torna dentro lo schermo');
  ok(r.right >= 400 - 5 && r.bottom >= 800 - 5, 'si ferma attaccato al bordo, non torna a caso');
}

/* 5) grandezza tra 50% e 200%, dati rovinati non rompono niente */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: 'ciao', y: null, s: 9 }, fr: { s: 0.01 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 100, 100, 60, 60), fr = p.elemento('#fr', 200, 100, 60, 60);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }, { k: 'fr', sel: '#fr' }] });
  ok(gas.style.scale === '2' && fr.style.scale === '0.5', 'la grandezza resta fra 50% e 200%');
  ok(tr(gas)[0] === 0 && tr(gas)[1] === 0, 'numeri rovinati = nessuno spostamento');
  const p2 = pagina(400, 800, { 'theborg.tasti.v1': '{rotto' });
  const g2 = p2.elemento('#gas', 100, 100, 60, 60); p2.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(g2.style.translate === '', 'memoria illeggibile: il gioco parte lo stesso');
  const p3 = pagina(400, 800, { 'theborg.tasti.v1': '[1,2]' }); p3.T.registra('kart', { tasti: [] });
  ok(true, 'memoria con una lista al posto dell\'elenco: nessun errore');
}

/* 6) ripristina e cambio di schermata */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: -0.1, y: 0 } }, 'kart|o': { gas: { x: 0.1 } }, 'barca|v': { tb: { x: -0.1 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 300, 600, 80, 80);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(gas.style.translate !== '', 'prima del ripristino il tasto e\' spostato');
  p.T.ripristina('kart');
  const d = JSON.parse(mem['theborg.tasti.v1']);
  ok(gas.style.translate === '' && !d['kart|v'] && !d['kart|o'], 'ripristina toglie la disposizione del gioco (verticale e orizzontale)');
  ok(d['barca|v'] && d['barca|v'].tb, 'ripristina non tocca gli altri giochi');
}

/* 7) il menu delle emote va dietro al tasto Emote */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'piazza|v': { emote: { x: 0.2, y: 0.1 } } }) };
  const p = pagina(400, 800, mem);
  const em = p.elemento('#btn-emote', 10, 300, 38, 38), menu = p.elemento('#menu-emote', 60, 300, 200, 40);
  p.T.applica('piazza');
  ok(em.style.translate === '80px 80px' && menu.style.translate === '80px 80px', 'il menu delle emote segue il tasto Emote');
}

/* 8) il telefono gira: dopo il resize i tasti si rimettono per il nuovo orientamento */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: -0.25 } }, 'kart|o': { gas: { x: -0.1 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 300, 300, 80, 80);
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(tr(gas)[0] === -100, 'in verticale la disposizione del verticale');
  p.win.innerWidth = 800; p.win.innerHeight = 400; p.app.clientWidth = 800; p.app.clientHeight = 400; p.win.orizz = true;
  p.ascolta.resize.forEach(f => f());
  await new Promise(r => setTimeout(r, 500));
  ok(tr(gas)[0] === -80, 'girato il telefono usa quella dell\'orizzontale');
}

/* 9) un tasto nascosto (display:none) prende lo spostamento ma non viene "corretto" */
{
  const mem = { 'theborg.tasti.v1': salvato(null, { 'kart|v': { gas: { x: 0.9 } } }) };
  const p = pagina(400, 800, mem);
  const gas = p.elemento('#gas', 300, 600, 80, 80); gas.nascosto = true;
  p.T.registra('kart', { tasti: [{ k: 'gas', sel: '#gas' }] });
  ok(tr(gas)[0] === 360, 'nascosto: niente correzione (non si sa ancora dov\'e\'), si corregge quando compare');
}

/* ---------- i giochi usano il modulo ---------- */
const leggi = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const pag = leggi('src/pagina.html');
const iOr = pag.indexOf('@@include(src/avvio/orientamento.js)@@'), iTa = pag.indexOf('@@include(src/borgo/tasti-spostabili.js)@@'), iKart = pag.indexOf('@@include(src/minigiochi/go-kart/gioco.js)@@');
ok(iOr > 0 && iTa > iOr && iTa < iKart, 'la pagina include il modulo dopo orientamento.js e prima dei minigiochi');
ok(/id="btn-impostazioni"/.test(pag), 'nel Profilo c\'e\' il pulsante delle Impostazioni (tasti e schermo)');
for (const [f, id, sel] of [
  ['src/minigiochi/go-kart/gioco.js', 'kart', ['#k-sterzo [data-b=sx]', '#k-bt [data-b=gas]', '#k-esci']],
  ['src/minigiochi/nascondino/gioco.js', 'nascondino', ['#nc-az', '#nc-ruota', '#nc-esci']],
  ['src/minigiochi/barca/gioco.js', 'barca', ['#bc-sx', '#bc-dx', '#bc-tb', '#bc-og']],
  ['src/borgo/attivita-piazza.js', 'pesca', ['#pesca-pan']]
]) {
  const s = leggi(f);
  ok(s.includes("Tasti.registra('" + id + "'") && sel.every(x => s.includes("'" + x + "'")), id + ': registra i suoi tasti');
  ok(s.includes("Tasti.bottone('" + id + "'"), id + ': ha il pulsante per spostarli');
}
const fps = leggi('src/minigiochi/comandi-fps.js');
ok(fps.includes('c.modifica = function') && fps.includes('Sposta i tasti'), 'gli sparatutto tengono il loro editor (Cripta, Paintball, Fronte)');
const costruita = leggi('index.html');
ok(costruita.includes('B.Tasti = {') && costruita.includes('btn-impostazioni') && costruita.includes('B.Tastiera = {'), 'index.html e\' costruito con il modulo');

console.log('\n' + n + ' prove superate');
