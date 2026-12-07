// Prove del tema 2030 dei menu (src/tema-2030.css + src/avvio/tema-2030.js, dicembre 2026).
//   node test/tema-2030.test.mjs
// Controlla che: il tema sia incluso nella pagina dopo lo stile di base; il CSS sia ben chiuso; ogni regola parta da html.t30
// (cosi' ?tema=classico torna allo stile di prima); il tema dipinga soltanto (nessuna regola sposta o ridimensiona un pannello,
// a parte i piccoli disegni ::before); i testi si leggano (contrasto WCAG sul fondo); copra chat, messaggi, pagine, pannelli del
// borgo e tutti i minigiochi; lo script accenda il tema, lo spenga con ?tema=classico e tenga il foglio del tema in fondo
// quando un minigioco aggiunge il suo stile; le missioni non mostrino piu' il codice dell'icona come testo.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

const pagina = readFileSync('src/pagina.html', 'utf8');
const css = readFileSync('src/tema-2030.css', 'utf8');
const js = readFileSync('src/avvio/tema-2030.js', 'utf8');

/* ---------- inclusione nella pagina ---------- */
const iStile = pagina.indexOf('@@include(src/stile.css)@@'), iTema = pagina.indexOf('@@include(src/tema-2030.css)@@'), iJs = pagina.indexOf('@@include(src/avvio/tema-2030.js)@@');
prova('la pagina include il tema dopo lo stile di base', iStile > 0 && iTema > iStile);
prova('il foglio del tema ha id="tema-2030"', /<style id="tema-2030">\s*@@include\(src\/tema-2030\.css\)@@/.test(pagina));
prova('lo script del tema e\' nella testa, prima del gioco', iJs > iTema && iJs < pagina.indexOf('</head>'));
const costruita = readFileSync('index.html', 'utf8');
prova('index.html contiene il tema costruito', costruita.includes('id="tema-2030"') && costruita.includes('TEMA_2030'));

/* ---------- CSS: chiuso bene, tutto sotto html.t30 ---------- */
const pulito = css.replace(/\/\*[\s\S]*?\*\//g, '');
let prof = 0, minimo = 0; for (const c of pulito) { if (c === '{') prof++; else if (c === '}') { prof--; minimo = Math.min(minimo, prof); } }
prova('parentesi graffe bilanciate', prof === 0 && minimo === 0);
// regole: selettore { dichiarazioni }, saltando i keyframes e le media query (si guarda dentro)
const regole = [];
(function leggi(testo) {
  let i = 0;
  while (i < testo.length) {
    const a = testo.indexOf('{', i); if (a < 0) break;
    const sel = testo.slice(i, a).trim();
    let p = 1, j = a + 1; while (p && j < testo.length) { if (testo[j] === '{') p++; else if (testo[j] === '}') p--; j++; }
    const corpo = testo.slice(a + 1, j - 1);
    if (sel.startsWith('@keyframes')) { /* fotogrammi: nessun selettore */ } else if (sel.startsWith('@media')) leggi(corpo); else regole.push({ sel, corpo });
    i = j;
  }
})(pulito);
prova('almeno 250 regole', regole.length >= 250);
const fuori = regole.flatMap(r => r.sel.split(',').map(s => s.trim()).filter(s => !s.startsWith('html.t30')));
prova('ogni selettore parte da html.t30' + (fuori.length ? ' (fuori: ' + fuori.slice(0, 3).join(' | ') + ')' : ''), fuori.length === 0);
const GEOMETRIA = /(^|;)\s*((top|left|right|bottom|inset|width|height|min-width|min-height|max-width|max-height|margin[a-z-]*|display|flex[a-z-]*|grid[a-z-]*|float|z-index)\s*:|position\s*:\s*(absolute|fixed|sticky))/;
const sposta = regole.filter(r => !/::?(before|after)/.test(r.sel) && GEOMETRIA.test(r.corpo.replace(/\s+/g, ' ')));
prova('il tema non sposta e non ridimensiona i pannelli' + (sposta.length ? ' (' + sposta.map(r => r.sel.slice(0, 50)).join(' | ') + ')' : ''), sposta.length === 0);
const trasformati = regole.filter(r => /(^|;)\s*transform\s*:/.test(r.corpo) && !/:active|::?(before|after)/.test(r.sel));
prova('transform solo quando si preme un tasto', trasformati.length === 0);

/* ---------- contrasto dei colori del testo sul fondo ---------- */
const v = n => { const m = css.match(new RegExp('--' + n + ':\\s*(#[0-9a-f]{6})', 'i')); return m && m[1]; };
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrasto = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const fondo = v('u-fondo');
prova('testo principale sul fondo >= 15:1', contrasto(v('u-testo'), fondo) >= 15);
prova('testo secondario sul fondo >= 9:1', contrasto(v('u-testo-2'), fondo) >= 9);
prova('testo tenue sul fondo >= 4.5:1 (leggibile per WCAG AA)', contrasto(v('u-tenue'), fondo) >= 4.5);
prova('colore dei nomi in chat sul fondo >= 7:1', contrasto(v('u-acc-2'), fondo) >= 7);
prova('testo bianco sul viola dei pulsanti >= 4.5:1', contrasto('#ffffff', '#7c3aed') >= 4.5);

/* ---------- copertura: chat, messaggi, pagine, pannelli, minigiochi ---------- */
const COPRE = ['#chat', '#chat-form', '#pagina-messaggi', '.bolla', '#dm-form', '#tabbar', '#barra-alto', '#toast', '#foglio-corpo', '.fc-corpo', '.motivi', '#inizio', '.scheda', '#tut',
  '#menu-emote', '#joy', '.btn-primario', '.btn-secondario', '.pannello-ed', '#pagina-zaino', '#arr-ov', '#mis-ov', '.att-ov', '#gufo-pannello', '#banca-scheda', '#lavoro-scheda',
  '#kart-hud', '#pb-hud', '#nc-hud', '#bc-menu', '#bb', '#fr-hud', '#rd-pan', '#sc', '#bv'];
const mancano = COPRE.filter(s => !regole.some(r => r.sel.includes(s)));
prova('copre tutti i menu (' + COPRE.length + ')' + (mancano.length ? ' mancano: ' + mancano.join(' ') : ''), mancano.length === 0);
const giochi = ['kart-hud', 'pb-hud', 'nc-hud', 'bc-hud', 'bb'];
prova('ogni minigioco ha il suo colore --g', giochi.every(g => new RegExp('#' + g + '\\s*\\{[^}]*--g:\\s*#').test(pulito)));
const senzaRiserva = regole.filter(r => { const d = r.corpo.split(';').map(x => x.trim()); return d.some((x, k) => /^background:\s*color-mix/.test(x) && !d.slice(0, k).some(y => /^background:/.test(y))); });
prova('color-mix ha sempre un colore di riserva prima (telefoni vecchi)' + (senzaRiserva.length ? ' (' + senzaRiserva.map(r => r.sel.slice(0, 40)).join(' | ') + ')' : ''), senzaRiserva.length === 0);

/* ---------- lo script: accende, spegne con ?tema=classico, tiene il foglio in fondo ---------- */
function finto(cerca) {
  const classi = new Set();
  const testa = { figli: [], querySelectorAll() { return this.figli.filter(n => n.nodeName === 'STYLE' || n.nodeName === 'LINK'); }, appendChild(n) { const i = this.figli.indexOf(n); if (i >= 0) this.figli.splice(i, 1); this.figli.push(n); n.spostato = (n.spostato || 0) + 1; return n; } };
  const tema = { nodeName: 'STYLE', id: 'tema-2030' }, base = { nodeName: 'STYLE', id: '' };
  testa.figli.push(base, tema);
  let osservatore = null;
  const mondo = {
    location: { search: cerca },
    document: { readyState: 'complete', head: testa, documentElement: { classList: { add: c => classi.add(c), toggle: (c, s) => (s ? classi.add(c) : classi.delete(c)), contains: c => classi.has(c) } }, getElementById: id => (id === 'tema-2030' ? tema : null), addEventListener() { } },
    MutationObserver: class { constructor(fn) { this.fn = fn; osservatore = this; } observe() { } }
  };
  mondo.window = mondo;
  vm.createContext(mondo); vm.runInContext(js, mondo);
  const aggiungi = n => { testa.figli.push(n); osservatore.fn([{ addedNodes: [n] }]); };
  return { mondo, classi, testa, tema, aggiungi };
}
const a = finto('');
prova('lo script accende il tema (classe t30)', a.classi.has('t30') && a.mondo.TEMA_2030.attivo());
a.aggiungi({ nodeName: 'STYLE', id: '' });
prova('un minigioco aggiunge il suo stile: il tema torna in fondo', a.testa.figli[a.testa.figli.length - 1] === a.tema);
a.aggiungi({ nodeName: 'DIV', id: '' });
const prima = a.tema.spostato;
a.aggiungi({ nodeName: 'SCRIPT', id: '' });
prova('aggiungere altro (non stili) non sposta il foglio', a.tema.spostato === prima);
prova('se il tema e\' gia\' in fondo non lo tocca', a.mondo.TEMA_2030.inFondo() === false);
const b = finto('?tema=classico');
prova('?tema=classico lascia lo stile di prima', !b.classi.has('t30'));
b.mondo.TEMA_2030.accendi(true);
prova('il tema si puo\' riaccendere al volo', b.classi.has('t30'));

/* ---------- missioni: niente codice dell'icona scritto come testo ---------- */
const miss = readFileSync('src/borgo/missioni.js', 'utf8');
const riga = miss.split('\n').find(l => l.includes('premio: ') && l.includes('riga(W.t'));
prova('la missione della settimana non mette l\'icona in un testo semplice', !!riga && !riga.includes('Eco.ico'));

console.log(`\n${ok} ok, ${ko} da sistemare`);
process.exit(ko ? 1 : 0);
