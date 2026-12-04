// La Corsa in barca della Sala Giochi giocata davvero dagli abitanti (il gioco: src/minigiochi/barca/).
// Come nel gioco: 1300 m di canale sul lago contro Lampo, Biscotto e Saetta, boe che fermano di colpo,
// monete d'oro (ogni 5 un turbo, al massimo 3), onde lunghe che fanno saltare chi ci arriva veloce
// (le monete sopra le onde si prendono solo in volo). Un abitante non sterza 60 volte al secondo:
// decide nei momenti chiave (da che parte passare tra le boe, se saltare l'onda, quando usare il turbo)
// e il codice simula il resto. Contano la scelta giusta (gli indizi sono nella domanda), l'esperienza e un po' di fortuna.

const caso = l => l[Math.floor(Math.random() * l.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += Math.random(); return (s - 2) / 0.58; };
const lower = v => String(v || '').toLowerCase();
function scelta(mossa, opzioni) {
  const m = lower(mossa);
  return opzioni.find(o => m === o.id) || opzioni.find(o => m.includes(o.id)) || opzioni.find(o => m.includes(lower(o.nome))) || null;
}
const elenco = l => l.map(o => `"${o.id}": ${o.nome}${o.desc ? ' (' + o.desc + ')' : ''}`);
const fmt = l => l.map(o => '"' + o.id + '"').join(', ');

export const RIVALI = ['Lampo', 'Biscotto', 'Saetta'];
const LATI = [{ id: 'sinistra', nome: 'passa a sinistra' }, { id: 'centro', nome: 'passa al centro' }, { id: 'destra', nome: 'passa a destra' }];
const TURBO = { id: 'turbo', nome: 'usa un turbo' };
// i tratti del percorso: cosa succede e cosa si puo' fare
const TRATTI = {
  boe: o => ({ op: LATI }),
  onda: o => ({ op: [{ id: 'salta', nome: 'arriva veloce e salta l\'onda', desc: 'in volo prendi le monete sopra l\'onda, ma atterrare storto fa perdere tempo' }, { id: 'piano', nome: 'rallenta e passala tranquillo' }] }),
  rivale: o => ({ op: [{ id: 'spingi', nome: 'tieni la linea e spingi', desc: 'una sportellata: chi sta dietro rallenta' }, { id: 'largo', nome: 'allargati e lascialo sfogare' }] }),
  monete: o => ({ op: [{ id: 'prendi', nome: 'vai a prenderle', desc: 'sono vicino alla riva: se la tocchi rallenti' }, { id: 'lascia', nome: 'lasciale e tieni la linea' }] }),
  rettilineo: o => ({ op: [{ id: 'dritto', nome: 'tieni la linea' }] })
};

export default {
  nome: 'Corsa in barca', icona: '🚤',
  regole: 'Corsa sul lago contro 3 barche: le boe fermano di colpo, ogni 5 monete un turbo, sulle onde lunghe se arrivi veloce salti e prendi le monete in volo.',
  nuova(ctx) {
    const esp = ctx.giocatori[0].esperienza || 0;
    // 8 tratti: boe, onde, rivali, monete; il resto e' acqua libera
    const tipi = ['boe', 'boe', 'onda', 'boe', 'rivale', 'onda', 'monete', 'boe'].sort(() => Math.random() - 0.5);
    const st = { esp, tratto: 0, tipi, t: [0, 0, 0, 0], passo: [1, rnd(0.975, 1.02), rnd(0.97, 1.015), rnd(0.96, 1.01)], monete: 0, cariche: 0, colpi: 0, salti: 0, fine: false, sit: null };
    this._avanza(st); this._prepara(st);
    return st;
  },
  tocca: st => (st.fine ? -1 : 0),
  _pos(st) { return st.t.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]).map(x => x[1]); },
  // un pezzo di canale: tutti avanzano, ognuno col suo passo (il mio dipende dall'esperienza)
  _avanza(st) { st.t = st.t.map((t, i) => t + 8 / (i === 0 ? 0.965 + st.esp * 0.07 : st.passo[i]) * (1 + gauss() * 0.015)); },
  _prepara(st) {
    if (st.tratto >= st.tipi.length) { st.fine = true; st.sit = null; return; }
    const tipo = st.tipi[st.tratto], s = { tipo };
    if (tipo === 'boe') {
      s.varco = caso(LATI).id;
      // l'indizio: chi ha esperienza legge meglio dove si apre il varco
      s.indizio = Math.random() < 0.55 + st.esp * 0.4 ? s.varco : caso(LATI).id;
    }
    if (tipo === 'rivale') { const pos = this._pos(st), k = pos.indexOf(0); s.chi = RIVALI[(k === 0 ? pos[1] : pos[k - 1]) - 1]; s.davanti = k !== 0; }
    st.sit = s;
  },
  domanda(st) {
    const s = st.sit, pos = this._pos(st).indexOf(0) + 1;
    const stato = `Corsa in barca, tratto ${st.tratto + 1} di ${st.tipi.length}, sei ${pos}° su 4, monete ${st.monete}, turbo ${st.cariche}.`;
    let t;
    if (s.tipo === 'boe') t = `Davanti c'e' una fila di boe: il varco libero ti sembra a ${s.indizio === 'centro' ? 'centro' : s.indizio}.`;
    else if (s.tipo === 'onda') t = 'Arriva un\'onda lunga, con tre monete sospese sopra la cresta.';
    else if (s.tipo === 'rivale') t = s.davanti ? `${s.chi} e' davanti a te di un soffio, barca contro barca.` : `${s.chi} ti si affianca e cerca di passarti.`;
    else t = 'Una fila di monete corre vicino alla riva.';
    const op = TRATTI[s.tipo](s).op.concat(st.cariche > 0 ? [TURBO] : []);
    return { testo: `${stato} ${t}`, opzioni: elenco(op), formato: fmt(op) };
  },
  applica(st, i, mossa) {
    const s = st.sit, op = TRATTI[s.tipo](s).op.concat(st.cariche > 0 ? [TURBO] : []), o = scelta(mossa, op);
    if (!o) return { ok: false, errore: 'scegli uno tra ' + fmt(op) };
    let d = 0, t = o.nome;   // secondi guadagnati (positivo) o persi
    const bravo = st.esp;
    const moneta = n => { const prima = st.monete; st.monete += n; const nuove = Math.floor(st.monete / 5) - Math.floor(prima / 5); st.cariche = Math.min(3, st.cariche + nuove); return nuove ? ' (un turbo in piu\'!)' : ''; };
    if (o.id === 'turbo') {
      st.cariche--; d = s.tipo === 'boe' ? (Math.random() < 0.5 + bravo * 0.3 ? 1.6 : -2.5) : 2.0;
      t += d < 0 ? ': troppo veloce tra le boe, ne prendi una in pieno!' : ': la barca vola sull\'acqua';
      if (d < 0) st.colpi++;
    } else if (s.tipo === 'boe') {
      if (o.id === s.varco) { d = 0.4; t += ': passi pulito nel varco'; t += moneta(Math.random() < 0.6 ? 4 : 0) ? ' e prendi le monete del varco' : ''; }
      else if (Math.random() < 0.2 + bravo * 0.3) { d = -0.4; t += ': all\'ultimo correggi e la sfiori'; }
      else { d = -2.6; st.colpi++; t += ': boa presa, ti fermi di colpo!'; }
    } else if (s.tipo === 'onda') {
      if (o.id === 'salta') {
        st.salti++;
        if (Math.random() < 0.7 + bravo * 0.25) { d = 0.5; t += ': salto pulito' + moneta(3) + ', 3 monete in volo'; }
        else { d = -1.2; t += ': atterri storto e perdi velocita\''; }
      } else d = -0.3;
    } else if (s.tipo === 'rivale') {
      if (o.id === 'spingi') { if (Math.random() < 0.5 + bravo * 0.25) { d = 0.9; t += `: sportellata, ${s.chi} resta indietro`; } else { d = -1.0; t += `: ${s.chi} ti spinge contro la riva`; } }
      else d = s.davanti ? -0.2 : -0.5;
    } else if (s.tipo === 'monete') {
      if (o.id === 'prendi') { if (Math.random() < 0.6 + bravo * 0.3) { t += ': prese' + moneta(5); d = -0.2; } else { t += ': tocchi la riva, ne prendi solo due' + moneta(2); d = -1.3; } }
    }
    st.t[0] -= d; st.tratto++;
    this._avanza(st); this._prepara(st);   // il pezzo di canale fino al prossimo momento (o all'arrivo)
    return { ok: true, testo: t, attesa: st.fine ? 10 : 9 };
  },
  auto(st) {
    const s = st.sit;
    if (s.tipo === 'boe') return s.indizio;
    if (s.tipo === 'onda') return 'salta';
    if (s.tipo === 'rivale') return st.cariche > 0 ? 'turbo' : 'largo';
    return st.cariche > 0 && Math.random() < 0.5 ? 'turbo' : 'prendi';
  },
  fine(st) {
    if (!st.fine) return null;
    const k = this._pos(st).indexOf(0) + 1;
    return { esiti: [k === 1 ? 'vinto' : 'perso'], testi: [`sei arrivato ${k}° su 4, con ${st.monete} monete${st.colpi ? ` e ${st.colpi} ${st.colpi === 1 ? 'boa presa' : 'boe prese'}` : ''}.`], premi: [k === 1 ? 10 : k <= 2 ? 5 : 2] };
  },
  vista(st) { return 'Corsa in barca' + (st.tratto ? `, tratto ${Math.min(st.tratto, st.tipi.length)} di ${st.tipi.length}, ${this._pos(st).indexOf(0) + 1}°` : ''); }
};
