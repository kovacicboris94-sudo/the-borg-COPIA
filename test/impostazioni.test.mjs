// Prove delle Impostazioni e della tastiera personalizzabile (src/borgo/impostazioni.js, dicembre 2026).
//   node test/impostazioni.test.mjs
// Con una pagina finta: ogni gioco ha le sue azioni col tasto che il gioco legge; cambiare un tasto lo salva;
// se il tasto nuovo era di un'altra azione i due si scambiano; Esc/F5/F11 non si possono usare; ripristina; dati rovinati;
// il gioco attivo sceglie il profilo. Poi, con eventi veri: il tasto nuovo arriva al gioco come il tasto di base,
// il tasto vecchio non fa piu' niente, i tasti normali (frecce) passano, mentre scrivi in chat nessun tasto arriva al gioco
// e i tasti tenuti premuti vengono lasciati quando inizi a scrivere.
// La prova nel browser vero (PC e telefono) e' strumenti/prova-tasti.cjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('  ok  ' + m); };
const codice = readFileSync(new URL('../src/borgo/impostazioni.js', import.meta.url), 'utf8');

// mini DOM con eventi: target -> document -> window, cattura su window prima
class Ev { constructor(type, o = {}) { Object.assign(this, { type, key: o.key, repeat: !!o.repeat, isTrusted: !!o.trusted, defaultPrevented: false, stop: false, stopI: false }); } preventDefault() { this.defaultPrevented = true; } stopPropagation() { this.stop = true; } stopImmediatePropagation() { this.stop = this.stopI = true; } }
function nodo(nome) {
  const L = { cattura: {}, bolla: {} };
  return {
    nome, L,
    addEventListener(t, f, c) { const k = c ? 'cattura' : 'bolla'; (L[k][t] = L[k][t] || []).push(f); },
    removeEventListener() { },
    chiama(fase, e) { for (const f of (L[fase][e.type] || []).slice()) { f(e); if (e.stopI) return; } }
  };
}
function pagina(memoria = {}) {
  const win = nodo('window'), doc = nodo('document');
  const giu = {};   // quello che riceve "il gioco" (ascoltatore su window, fase di bolla)
  function invia(target, e) {
    e.target = target;
    win.chiama('cattura', e); if (e.stop) return e;
    if (target.chiama) { target.chiama('bolla', e); if (e.stop) return e; }
    doc.chiama('bolla', e); if (e.stop) return e;
    win.chiama('bolla', e); return e;
  }
  const corpo = Object.assign(nodo('body'), { tagName: 'BODY', dispatchEvent: e => invia(corpo, e), classList: { contains: () => false } });
  const input = Object.assign(nodo('input'), { tagName: 'INPUT', dispatchEvent: e => invia(input, e), blur() { } });
  Object.assign(win, {
    localStorage: { getItem: k => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); } },
    dispatchEvent: e => invia(corpo, e), setTimeout, console
  });
  Object.assign(doc, { body: corpo, head: { appendChild() { } }, documentElement: {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] });
  win.window = win; win.document = doc;
  vm.runInNewContext(codice, Object.assign(win, { JSON, Math, Object, Array, String, KeyboardEvent: class extends Ev { constructor(t, o) { super(t, o); } } }));
  // il gioco: tiene i tasti premuti come fanno tutti i giochi (tasti[e.key.toLowerCase()])
  win.addEventListener('keydown', e => { giu[e.key.toLowerCase()] = true; });
  win.addEventListener('keyup', e => { giu[e.key.toLowerCase()] = false; });
  const premi = (k, t = corpo) => invia(t, new Ev('keydown', { key: k, trusted: true }));
  const lascia = (k, t = corpo) => invia(t, new Ev('keyup', { key: k, trusted: true }));
  return { B: win.B3, TA: win.B3.Tastiera, giu, premi, lascia, input, corpo, memoria, doc, win };
}

/* 1) profili e azioni */
{
  const { TA } = pagina();
  const ids = TA.PROFILI.map(p => p.id);
  ok(['piazza', 'kart', 'nascondino', 'barca', 'fps', 'bubble'].every(i => ids.includes(i)), 'tastiera per piazza, go-kart, nascondino, barca, sparatutto e Borg Bubble');
  ok(TA.PROFILI.every(p => new Set(p.azioni.map(a => a[2])).size === p.azioni.length), 'in ogni gioco due azioni non hanno lo stesso tasto di base');
  ok(TA.tasto('piazza', 'su') === 'w' && TA.tasto('fps', 'salto') === ' ' && TA.tasto('piazza', 'corri') === 'shift', 'tasti di base: W avanti, Spazio salto, Maiusc corri');
  ok(TA.attivo() === 'piazza', 'senza giochi aperti vale la piazza');
}

/* 2) cambiare, scambiare, vietati, ripristinare, salvare */
{
  const mem = {}; const { TA } = pagina(mem);
  ok(TA.imposta('piazza', 'su', 'I') === true && TA.tasto('piazza', 'su') === 'i', 'Avanti sulla I (maiuscola o minuscola uguale)');
  ok(JSON.parse(mem['theborg.tastiera.v1']).piazza.su === 'i', 'il cambio resta salvato');
  ok(TA.imposta('piazza', 'su', 's') === 'giu' && TA.tasto('piazza', 'giu') === 'i', 'S era di Indietro: i due tasti si scambiano');
  ok(TA.imposta('piazza', 'su', 'Escape') === false && TA.imposta('piazza', 'su', 'F11') === false, 'Esc e F11 non si possono usare');
  ok(TA.imposta('piazza', 'niente', 'k') === false && TA.imposta('boh', 'su', 'k') === false, 'azioni o giochi che non esistono: niente');
  TA.imposta('kart', 'gas', 'arrowup');
  TA.ripristina('piazza');
  ok(TA.tasto('piazza', 'su') === 'w' && TA.tasto('kart', 'gas') === 'arrowup', 'Ripristina rimette la piazza e non tocca il go-kart');
  TA.imposta('kart', 'gas', 'w');
  ok(!JSON.parse(mem['theborg.tastiera.v1']).kart, 'rimettere il tasto di base non lascia niente salvato');
  const r = pagina({ 'theborg.tastiera.v1': '{rotto' });
  ok(r.TA.tasto('piazza', 'su') === 'w', 'memoria illeggibile: tasti di base');
  const r2 = pagina({ 'theborg.tastiera.v1': JSON.stringify({ piazza: { su: 42 } }) });
  ok(r2.TA.tasto('piazza', 'su') === 'w', 'tasto salvato rovinato: tasto di base');
}

/* 3) il profilo segue il gioco aperto */
{
  const p = pagina();
  p.B.Kart = { attivo: true }; ok(p.TA.attivo() === 'kart', 'go-kart aperto: tastiera del go-kart');
  p.B.Kart.attivo = false; p.B.Raid = { attivo: true }; ok(p.TA.attivo() === 'fps', 'Cripta aperta: tastiera degli sparatutto');
}

/* 4) eventi: traduzione, tasto vecchio spento, tasti normali */
{
  const p = pagina(); p.TA.imposta('piazza', 'su', 'i');
  p.premi('i'); ok(p.giu.w === true && !p.giu.i, 'premendo I il gioco riceve W');
  p.lascia('i'); ok(p.giu.w === false, 'lasciando I il gioco riceve il rilascio di W');
  p.premi('w'); ok(!p.giu.w, 'W non fa piu\' andare avanti');
  p.lascia('w');
  p.premi('ArrowUp'); ok(p.giu.arrowup === true, 'le frecce passano sempre'); p.lascia('ArrowUp');
  p.premi('q'); ok(p.giu.q === true, 'i tasti non cambiati passano come sono'); p.lascia('q');
  p.B.Kart = { attivo: true }; p.premi('w'); ok(p.giu.w === true, 'nel go-kart vale la sua tastiera (W = gas)'); p.lascia('w');
}

/* 5) chat: mentre scrivi nessun tasto arriva al gioco; i tasti tenuti vengono lasciati */
{
  const p = pagina();
  p.premi('w'); ok(p.giu.w === true, 'tengo premuto W: cammino');
  p.doc.chiama('bolla', { type: 'focusin', target: p.input });
  ok(p.giu.w === false, 'inizio a scrivere in chat: W viene lasciato, l\'avatar si ferma');
  p.premi('w', p.input); p.premi('q', p.input); p.premi(' ', p.input);
  ok(!p.giu.w && !p.giu.q && !p.giu[' '], 'scrivendo in chat W, Q e Spazio non arrivano al gioco');
  p.TA.imposta('piazza', 'su', 'i'); p.premi('i', p.input);
  ok(!p.giu.w && !p.giu.i, 'neanche un tasto cambiato arriva al gioco mentre scrivi');
}

/* 6) la pagina */
const pag = readFileSync(new URL('../src/pagina.html', import.meta.url), 'utf8');
const iT = pag.indexOf('@@include(src/borgo/tasti-spostabili.js)@@'), iI = pag.indexOf('@@include(src/borgo/impostazioni.js)@@'), iK = pag.indexOf('@@include(src/minigiochi/go-kart/gioco.js)@@');
ok(iT > 0 && iI > iT && iI < iK, 'la pagina include le Impostazioni dopo i tasti spostabili e prima dei giochi');
ok(codice.includes('requestFullscreen') && codice.includes('webkitRequestFullscreen'), 'schermo intero anche coi browser Safari');

console.log('\n' + n + ' prove superate');
