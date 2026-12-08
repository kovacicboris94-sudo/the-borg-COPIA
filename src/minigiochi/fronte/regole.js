/* =====================================================================
   THE BORG - FRONTE DELLA COMETA: le regole (senza grafica).
   Sparatutto a squadre in prima persona nello spirito dei grandi sparatutto
   militari, con un'identita' nostra: la Milizia della Cometa contro i
   Predoni del Cratere. Qui ci sono armi, classi, modalita', mappe, percorsi
   dei bot, colpi, punteggi, la zona di Ultima Luce e i premi.
   E' tutto qui perche' si possa provare da solo (test/fronte.test.mjs) e
   perche' online tutti i telefoni vedano la stessa mappa (stesso seme).
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {};
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // il corpo: passo = gradino che si sale camminando, alt = altezza in piedi, r = ingombro, rApp = quanto piede serve per stare su un bordo, scala = metri al secondo sulle scalette
  const FIS = { passo: 0.45, alt: 1.8, r: 0.38, rApp: 0.22, grav: 17, salto: 5.4, scala: 3.2, presa: 0.8 };

  /* numeri casuali ripetibili: stesso seme, stessa sequenza (anche su telefoni diversi) */
  function caso(seme) {
    let a = (seme >>> 0) || 1;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- le due squadre ---------- */
  const SQUADRE = [
    { nome: 'Milizia della Cometa', corto: 'Milizia', colore: '#3f8cff', scuro: '#1d3f7a', giacca: 5 },
    { nome: 'Predoni del Cratere', corto: 'Predoni', colore: '#ff5a4a', scuro: '#7a2018', giacca: 7 }
  ];

  /* ---------- armi ----------
     Armi vere (nomi militari, nessuna marca), con i numeri di gioco tarati sui loro dati reali.
     Per i comandi condivisi (comandi-fps.js): cd (secondi tra un colpo e l'altro), cap (caricatore), ris (scorta),
     tRic (ricarica), disp/dispMira (dispersione dal fianco e col mirino), rinc (rinculo), zoom.
     Danno: pieno fino a 'vicino' metri, poi scende fino a 'min' a 'lontano' metri. pallini > 1 = pompa. vel = velocita' del soldato.
     ruolo: 'primaria' o 'secondaria'. scheda: i dati veri dell'arma (mostrati nel menu). */
  const ARMI = {
    // --- primarie ---
    akm: { nome: 'AKM', tipo: 'Fucile d\'assalto', ruolo: 'primaria', danno: 33, min: 26, vicino: 30, lontano: 75, cd: 0.1, cap: 30, ris: 150, tRic: 2.3, disp: 0.036, dispMira: 0.008, rinc: 0.024, zoom: 1.5, vel: 0.96, suono: 'fucile',
      scheda: { paese: 'Unione Sovietica', anno: 1959, calibro: '7,62×39 mm', colpi: 30, cadenza: '600 colpi/min', peso: '3,1 kg', lunghezza: '88 cm', nota: 'Forte a ogni distanza, ma il rinculo e\' duro' } },
    m4a1: { nome: 'M4A1', tipo: 'Fucile d\'assalto', ruolo: 'primaria', danno: 26, min: 19, vicino: 26, lontano: 60, cd: 0.075, cap: 30, ris: 150, tRic: 1.9, disp: 0.03, dispMira: 0.005, rinc: 0.013, zoom: 1.5, vel: 1, suono: 'medio',
      scheda: { paese: 'Stati Uniti', anno: 1994, calibro: '5,56×45 mm', colpi: 30, cadenza: '800 colpi/min', peso: '3,0 kg', lunghezza: '84 cm', nota: 'Preciso e facile da tenere: l\'arma per tutti' } },
    famas: { nome: 'FAMAS F1', tipo: 'Fucile d\'assalto', ruolo: 'primaria', danno: 23, min: 16, vicino: 22, lontano: 50, cd: 0.06, cap: 25, ris: 125, tRic: 2.4, disp: 0.034, dispMira: 0.007, rinc: 0.016, zoom: 1.45, vel: 1.02, suono: 'medio',
      scheda: { paese: 'Francia', anno: 1978, calibro: '5,56×45 mm', colpi: 25, cadenza: '1000 colpi/min', peso: '3,6 kg', lunghezza: '76 cm', nota: 'Il piu\' veloce dei fucili, ma finisce presto i colpi' } },
    m16a4: { nome: 'M16A4', tipo: 'Fucile a raffica', ruolo: 'primaria', danno: 34, min: 26, vicino: 40, lontano: 90, raffica: 3, cd: 0.06, pausa: 0.34, cap: 30, ris: 120, tRic: 2.2, disp: 0.03, dispMira: 0.003, rinc: 0.012, zoom: 1.7, vel: 0.96, suono: 'medio',
      scheda: { paese: 'Stati Uniti', anno: 1998, calibro: '5,56×45 mm', colpi: 30, cadenza: 'raffica da 3', peso: '3,6 kg', lunghezza: '100 cm', nota: 'Una raffica giusta elimina: il re della media distanza' } },
    mp5: { nome: 'MP5', tipo: 'Mitraglietta', ruolo: 'primaria', danno: 25, min: 14, vicino: 13, lontano: 32, cd: 0.075, cap: 30, ris: 150, tRic: 1.8, disp: 0.036, dispMira: 0.012, rinc: 0.01, zoom: 1.3, vel: 1.08, suono: 'leggero',
      scheda: { paese: 'Germania Ovest', anno: 1966, calibro: '9×19 mm', colpi: 30, cadenza: '800 colpi/min', peso: '2,9 kg', lunghezza: '70 cm', nota: 'Svelta e stabile: la migliore tra le case' } },
    uzi: { nome: 'Uzi', tipo: 'Mitraglietta', ruolo: 'primaria', danno: 34, min: 10, vicino: 7, lontano: 20, cd: 0.1, cap: 32, ris: 160, tRic: 1.6, disp: 0.042, dispMira: 0.018, rinc: 0.009, zoom: 1.25, vel: 1.12, suono: 'leggero',
      scheda: { paese: 'Israele', anno: 1954, calibro: '9×19 mm', colpi: 32, cadenza: '600 colpi/min', peso: '3,5 kg', lunghezza: '65 cm', nota: 'Tre colpi da vicinissimo, quasi niente da lontano' } },
    m1014: { nome: 'M1014', tipo: 'Fucile a pompa', ruolo: 'primaria', danno: 15, min: 0, vicino: 6, lontano: 16, pallini: 8, cono: 0.08, cd: 0.3, cap: 7, ris: 42, tRic: 3.0, disp: 0.03, dispMira: 0.02, rinc: 0.06, zoom: 1.2, vel: 1, suono: 'calibro12',
      scheda: { paese: 'Italia (per gli Stati Uniti)', anno: 1999, calibro: 'calibro 12', colpi: 7, cadenza: 'semiautomatico', peso: '3,8 kg', lunghezza: '101 cm', nota: 'Un colpo elimina da vicino, oltre i 15 metri non serve' } },
    svd: { nome: 'SVD Dragunov', tipo: 'Fucile di precisione', ruolo: 'primaria', danno: 80, min: 70, vicino: 60, lontano: 200, cd: 0.4, cap: 10, ris: 40, tRic: 2.6, disp: 0.1, dispMira: 0, rinc: 0.05, zoom: 3.5, vel: 0.92, suono: 'cecchino',
      scheda: { paese: 'Unione Sovietica', anno: 1963, calibro: '7,62×54R mm', colpi: 10, cadenza: 'semiautomatico', peso: '4,3 kg', lunghezza: '122 cm', nota: 'Elimina con un colpo alla testa e spara di seguito' } },
    m24: { nome: 'M24', tipo: 'Fucile di precisione', ruolo: 'primaria', danno: 110, min: 100, vicino: 90, lontano: 250, cd: 1.3, cap: 5, ris: 25, tRic: 3.0, disp: 0.13, dispMira: 0, rinc: 0.1, zoom: 5, vel: 0.88, suono: 'otturatore',
      scheda: { paese: 'Stati Uniti', anno: 1988, calibro: '7,62×51 mm', colpi: 5, cadenza: 'otturatore a mano', peso: '5,4 kg', lunghezza: '109 cm', nota: 'Un colpo, un avversario, a qualsiasi distanza' } },
    m249: { nome: 'M249', tipo: 'Mitragliatrice leggera', ruolo: 'primaria', danno: 28, min: 22, vicino: 32, lontano: 75, cd: 0.08, cap: 100, ris: 200, tRic: 5.5, disp: 0.05, dispMira: 0.013, rinc: 0.015, zoom: 1.4, vel: 0.84, suono: 'mitraglia',
      scheda: { paese: 'Belgio (per gli Stati Uniti)', anno: 1984, calibro: '5,56×45 mm', colpi: 100, cadenza: '750 colpi/min', peso: '7,5 kg', lunghezza: '104 cm', nota: 'Cento colpi senza fermarsi, ma pesa e ricarica piano' } },
    // --- secondarie ---
    m9: { nome: 'M9', tipo: 'Pistola', ruolo: 'secondaria', danno: 28, min: 18, vicino: 14, lontano: 35, cd: 0.13, cap: 15, ris: 75, tRic: 1.4, disp: 0.03, dispMira: 0.01, rinc: 0.025, zoom: 1.25, vel: 1.05, suono: 'pistola',
      scheda: { paese: 'Italia (per gli Stati Uniti)', anno: 1985, calibro: '9×19 mm', colpi: 15, cadenza: 'semiautomatica', peso: '0,95 kg', lunghezza: '22 cm', nota: 'Tanti colpi nel caricatore: la pistola piu\' completa' } },
    m1911: { nome: 'M1911', tipo: 'Pistola', ruolo: 'secondaria', danno: 40, min: 22, vicino: 12, lontano: 30, cd: 0.2, cap: 7, ris: 42, tRic: 1.5, disp: 0.03, dispMira: 0.01, rinc: 0.04, zoom: 1.25, vel: 1.04, suono: 'pistolaGrossa',
      scheda: { paese: 'Stati Uniti', anno: 1911, calibro: '.45 ACP', colpi: 7, cadenza: 'semiautomatica', peso: '1,1 kg', lunghezza: '22 cm', nota: 'Pochi colpi ma pesanti: tre bastano da vicino' } },
    makarov: { nome: 'Makarov PM', tipo: 'Pistola', ruolo: 'secondaria', danno: 30, min: 15, vicino: 10, lontano: 28, cd: 0.14, cap: 8, ris: 48, tRic: 1.1, disp: 0.03, dispMira: 0.011, rinc: 0.022, zoom: 1.2, vel: 1.1, suono: 'pistola',
      scheda: { paese: 'Unione Sovietica', anno: 1951, calibro: '9×18 mm', colpi: 8, cadenza: 'semiautomatica', peso: '0,73 kg', lunghezza: '16 cm', nota: 'Piccola e leggera: si ricarica in un attimo' } },
    skorpion: { nome: 'Skorpion vz. 61', tipo: 'Pistola mitragliatrice', ruolo: 'secondaria', danno: 18, min: 9, vicino: 8, lontano: 22, cd: 0.07, cap: 20, ris: 100, tRic: 1.6, disp: 0.045, dispMira: 0.02, rinc: 0.012, zoom: 1.2, vel: 1.06, suono: 'leggero',
      scheda: { paese: 'Cecoslovacchia', anno: 1961, calibro: '7,65 mm (.32 ACP)', colpi: 20, cadenza: '850 colpi/min', peso: '1,3 kg', lunghezza: '27 cm', nota: 'Spara a raffica continua: una piccola mitraglietta' } },
    nagant: { nome: 'Nagant M1895', tipo: 'Revolver', ruolo: 'secondaria', danno: 50, min: 28, vicino: 14, lontano: 40, cd: 0.4, cap: 7, ris: 35, tRic: 3.2, disp: 0.028, dispMira: 0.008, rinc: 0.06, zoom: 1.3, vel: 1.04, suono: 'revolver',
      scheda: { paese: 'Russia', anno: 1895, calibro: '7,62×38R mm', colpi: 7, cadenza: 'a tamburo', peso: '0,8 kg', lunghezza: '23 cm', nota: 'Due colpi eliminano, ma ricaricare il tamburo e\' lento' } }
  };
  const PRIMARIE = Object.keys(ARMI).filter(k => ARMI[k].ruolo === 'primaria');
  const SECONDARIE = Object.keys(ARMI).filter(k => ARMI[k].ruolo === 'secondaria');
  const secondaria = id => !!(ARMI[id] && ARMI[id].ruolo === 'secondaria');
  const TESTA = 1.5;            // moltiplicatore del colpo alla testa
  const VITA = 100, RIGENERA = { attesa: 4, vel: 30 };   // la vita torna dopo 4 secondi senza colpi
  const CALCIO = { danno: 100, gittata: 1.7, attesa: 1.0 };   // colpo col calcio dell'arma: elimina da vicino

  /* danno di un colpo (di un pallino per la pompa) a una certa distanza */
  function danno(id, dist, testa, rar) {
    const a = ARMI[id]; if (!a) return 0;
    let d = a.danno;
    if (dist > a.vicino) d = dist >= a.lontano ? a.min : a.danno + (a.min - a.danno) * (dist - a.vicino) / (a.lontano - a.vicino);
    d *= (testa ? TESTA : 1) * (RARITA[rar || 0] || RARITA[0]).k;
    return Math.max(0, Math.round(d));
  }

  /* ---------- classi: ognuna sceglie tra le sue armi primarie, la pistola si sceglie tra tutte ----------
     armi = equipaggiamento di partenza se non si sceglie niente (primaria, secondaria) */
  const CLASSI = [
    { id: 'assalto', nome: 'Assaltatore', armi: ['m4a1', 'm9'], primarie: ['m4a1', 'akm', 'famas'], desc: 'Fucile d\'assalto: va bene a ogni distanza' },
    { id: 'incursore', nome: 'Incursore', armi: ['mp5', 'makarov'], primarie: ['mp5', 'uzi'], desc: 'Mitraglietta e passo svelto: da vicino' },
    { id: 'guastatore', nome: 'Guastatore', armi: ['m1014', 'm1911'], primarie: ['m1014'], desc: 'Fucile a pompa: nei vicoli e dietro gli angoli' },
    { id: 'tiratore', nome: 'Tiratore', armi: ['m24', 'm9'], primarie: ['m24', 'svd'], desc: 'Fucile di precisione: un colpo, un avversario' },
    { id: 'mitragliere', nome: 'Mitragliere', armi: ['m249', 'm1911'], primarie: ['m249'], desc: 'Caricatore enorme, passo pesante' },
    { id: 'raffica', nome: 'Pattugliatore', armi: ['m16a4', 'skorpion'], primarie: ['m16a4'], desc: 'Raffiche da tre colpi, precise da lontano' }
  ];
  /* le armi di una classe con le scelte del giocatore (indici o id), sempre valide */
  function armiClasse(classe, primaria, sec) {
    const c = CLASSI[clamp(classe | 0, 0, CLASSI.length - 1)];
    const p = c.primarie.includes(primaria) ? primaria : c.armi[0];
    const s2 = secondaria(sec) ? sec : c.armi[1];
    return [p, s2];
  }

  /* ---------- statistiche per il menu: barre da 0 a 100 e colpi per eliminare ---------- */
  const tra = (v, a, b) => Math.round(clamp((v - a) / (b - a), 0, 1) * 100);
  function colpiPer(id, dist) {
    const a = ARMI[id]; if (!a) return Infinity;
    const d = danno(id, dist, false) * (a.pallini || 1);
    return d > 0 ? Math.ceil(VITA / d) : Infinity;
  }
  function statistiche(id) {
    const a = ARMI[id]; if (!a) return null;
    const rpm = a.raffica ? 60 * a.raffica / ((a.raffica - 1) * a.cd + a.pausa) : 60 / a.cd;
    const perColpo = a.danno * (a.pallini || 1);
    return {
      danno: tra(perColpo, 0, 120),
      gittata: Math.round(100 * Math.sqrt(clamp(a.lontano / 250, 0, 1))),
      cadenza: tra(rpm, 0, 1000),
      precisione: Math.round(0.4 * tra(0.14 - a.disp, 0, 0.12) + 0.6 * tra(0.02 - a.dispMira, 0, 0.02)),
      mobilita: tra(a.vel, 0.8, 1.15),
      controllo: tra(0.11 - a.rinc, 0, 0.105),
      rpm: Math.round(rpm), vicino: colpiPer(id, 1), lontano: colpiPer(id, a.lontano)
    };
  }

  /* rarita' delle armi trovate in Ultima Luce (stessi colori della Cripta) */
  const RARITA = [
    { nome: 'comune', colore: '#d8d8d8', k: 1 },
    { nome: 'rara', colore: '#4aa3ff', k: 1.07 },
    { nome: 'epica', colore: '#b066ff', k: 1.14 },
    { nome: 'leggendaria', colore: '#ffb02e', k: 1.22 }
  ];

  /* ---------- serie di eliminazioni (senza morire) ---------- */
  const SERIE = [
    { n: 3, id: 'gufo', nome: 'Gufo Spia', desc: 'per 25 secondi vedi gli avversari sulla mappa' },
    { n: 5, id: 'pioggia', nome: 'Pioggia di Stelle', desc: 'stelle cadenti dove ci sono piu\' avversari' },
    { n: 8, id: 'cometa', nome: 'Cometa', desc: 'una cometa colpisce tutta la zona degli avversari' }
  ];
  const serieNuove = (prima, dopo) => SERIE.filter(s => prima < s.n && dopo >= s.n);

  /* ---------- modalita' ---------- */
  const MODALITA = {
    scontro: { id: 'scontro', nome: 'Scontro a squadre', corto: 'Scontro', icona: '⚔️', desc: 'Due squadre, vince chi arriva prima al numero di eliminazioni.', tempo: 300, rinascita: 3, squadre: true },
    dominio: { id: 'dominio', nome: 'Dominio dei Lampioni', corto: 'Dominio', icona: '🏮', desc: 'Accendi i tre lampioni con il colore della tua squadra e tienili: ogni lampione acceso fa punti.', tempo: 360, rinascita: 4, limite: 200, squadre: true },
    sigillo: { id: 'sigillo', nome: 'Il Sigillo', corto: 'Sigillo', icona: '💠', desc: 'Una vita per round. Chi attacca piazza il Sigillo della Cometa in A o B, chi difende lo spegne.', tempo: 100, rinascita: 0, vinti: 4, cambio: 3, squadre: true },
    ultima: { id: 'ultima', nome: 'Ultima Luce', corto: 'Ultima Luce', icona: '🌠', desc: 'Tutti contro tutti in una valle enorme. Raccogli armi e corazze, resta nella luce: il buio del Re si stringe.', giocatori: 16, squadre: false }
  };
  const ORDINE = ['scontro', 'dominio', 'sigillo', 'ultima'];
  const limiteScontro = n => n * 6;                       // 4 contro 4 = 24 eliminazioni

  /* Scontro: 0 o 1 = squadra vincitrice, -1 = pareggio, null = si continua */
  function esitoScontro(punti, limite, tempo) {
    if (punti[0] >= limite || punti[1] >= limite) return punti[0] >= limite && punti[1] >= limite ? -1 : punti[0] >= limite ? 0 : 1;
    if (tempo <= 0) return punti[0] === punti[1] ? -1 : punti[0] > punti[1] ? 0 : 1;
    return null;
  }

  /* ---------- Dominio dei Lampioni ----------
     Ogni lampione: { own: squadra che lo tiene (-1 nessuna), cap: chi lo sta prendendo (-1), k: avanzamento 0..1 }.
     dentro = [n squadra 0, n squadra 1] vicini al lampione. Con tutte e due le squadre si blocca;
     con una sola sale (piu' veloce con piu' soldati, al massimo il doppio). Restituisce la squadra che l'ha appena acceso, o -1. */
  const DOMINIO = { raggio: 4, tempo: 6, punti: 1, conquista: 5 };
  function aggLampione(l, dentro, dt) {
    const a = dentro[0] > 0, b = dentro[1] > 0;
    if (a && b) return -1;                                       // conteso: fermo
    if (!a && !b) { l.k = Math.max(0, l.k - dt / (DOMINIO.tempo * 2)); if (l.k === 0) l.cap = -1; return -1; }
    const T = a ? 0 : 1, n = dentro[T];
    if (l.own === T) { l.k = Math.max(0, l.k - dt / DOMINIO.tempo); if (l.k === 0) l.cap = -1; return -1; }
    if (l.cap !== T) { l.cap = T; l.k = 0; }
    l.k += dt / DOMINIO.tempo * Math.min(2, 1 + 0.5 * (n - 1));
    if (l.k >= 1) { l.own = T; l.cap = -1; l.k = 0; return T; }
    return -1;
  }
  /* punti al secondo: uno per ogni lampione acceso */
  const puntiDominio = lampioni => [0, 1].map(t => lampioni.filter(l => l.own === t).length * DOMINIO.punti);
  function esitoDominio(punti, tempo) {
    const L = MODALITA.dominio.limite;
    if (punti[0] >= L || punti[1] >= L) return punti[0] === punti[1] ? -1 : punti[0] > punti[1] ? 0 : 1;
    if (tempo <= 0) return Math.floor(punti[0]) === Math.floor(punti[1]) ? -1 : punti[0] > punti[1] ? 0 : 1;
    return null;
  }

  /* ---------- Il Sigillo (cerca e distruggi) ---------- */
  const SIGILLO = { piazza: 3, spegni: 5, miccia: 35, raggio: 2.2, esplosione: 9 };
  /* chi attacca in un round (0-based): le squadre si scambiano dopo MODALITA.sigillo.cambio round */
  const attaccaNelRound = r => (Math.floor(r / MODALITA.sigillo.cambio) % 2);
  /* o = { attVivi, difVivi, piazzato, esploso, spento, tempo }: 'att', 'dif' o null */
  function esitoSigillo(o) {
    if (o.esploso) return 'att';
    if (o.spento) return 'dif';
    if (o.difVivi <= 0) return 'att';
    if (!o.piazzato && o.attVivi <= 0) return 'dif';
    if (!o.piazzato && o.tempo <= 0) return 'dif';
    return null;
  }
  const fineSigillo = vinti => vinti[0] >= MODALITA.sigillo.vinti ? 0 : vinti[1] >= MODALITA.sigillo.vinti ? 1 : null;

  /* ---------- le mappe delle modalita' a squadre ----------
     Strutture: b = rettangolo (centro x,z, larghezza w, profondita' d, altezza h), c = cilindro (raggio r, altezza h).
     Ogni mappa e' descritta per meta' (lato ovest) e ribaltata intorno al centro: cosi' e' uguale per le due squadre.
     sim: false = sta al centro e non si ribalta. La squadra 0 parte a ovest, la 1 a est. */
  const MAPPE = {
    borgo: {
      id: 'borgo', nome: 'Borgo Vecchio', desc: 'Vicoli, case di pietra e un campanile', AX: 30, AZ: 20, cielo: ['#7fb6e8', '#f6dcb8'], terra: '#b9a582', erba: '#7fa35c',
      meta: [
        { t: 'b', tipo: 'casa', x: -22, z: -14.5, w: 8, d: 6, h: 5.5 },
        { t: 'b', tipo: 'casa', x: -22, z: 14, w: 7, d: 7, h: 5 },
        { t: 'b', tipo: 'casa', x: -11.5, z: -16, w: 6, d: 5, h: 4.6 },
        { t: 'b', tipo: 'casa', x: -10, z: 15.5, w: 8, d: 5, h: 5 },
        { t: 'b', tipo: 'torre', x: -15, z: 2, w: 3.2, d: 3.2, h: 10 },
        { t: 'b', tipo: 'muro', x: -16, z: -6.5, w: 6, d: 0.6, h: 2.6 },
        { t: 'b', tipo: 'muro', x: -5.5, z: 8.5, w: 0.6, d: 6, h: 2.6 },
        { t: 'b', tipo: 'muretto', x: -24.5, z: 4, w: 0.6, d: 5, h: 1.0 },
        { t: 'b', tipo: 'muretto', x: -8, z: -4, w: 4, d: 0.6, h: 1.0 },
        { t: 'b', tipo: 'carro', x: -19, z: 8.5, w: 3.2, d: 1.6, h: 1.6 },
        { t: 'b', tipo: 'bancarella', x: -5, z: -11.5, w: 3, d: 1.6, h: 2.4 },
        { t: 'b', tipo: 'cassa', x: -12, z: -8.5, w: 1.4, d: 1.4, h: 1.2 },
        { t: 'b', tipo: 'cassa', x: -27, z: -6, w: 1.4, d: 1.4, h: 1.2 },
        { t: 'b', tipo: 'casse', x: -27, z: 9, w: 1.6, d: 1.6, h: 2.2 },
        { t: 'b', tipo: 'casse', x: -9, z: 2.5, w: 1.6, d: 1.6, h: 2.2 },
        { t: 'c', tipo: 'botte', x: -20, z: -2.5, r: 0.5, h: 1.1 },
        { t: 'c', tipo: 'botte', x: -3.5, z: 4, r: 0.5, h: 1.1 },
        { t: 'c', tipo: 'albero', x: -27, z: -17.5, r: 0.45, h: 6 },
        { t: 'c', tipo: 'albero', x: -15.5, z: 10, r: 0.45, h: 6 },
        { t: 'b', tipo: 'muretto', x: -3.6, z: 0, w: 0.6, d: 3.4, h: 1.0 },
        { t: 'c', tipo: 'lampione', x: 0, z: 0, r: 0.22, h: 4.2, sim: false },
        { t: 'b', tipo: 'muretto', x: 0, z: -12, w: 4, d: 0.6, h: 1.0, sim: false },
        { t: 'b', tipo: 'muretto', x: 0, z: 12, w: 4, d: 0.6, h: 1.0, sim: false }
      ],
      lampioni: [{ x: -19, z: 2 }, { x: 0, z: 0 }, { x: 19, z: -2 }],
      siti: [{ id: 'A', x: 15.5, z: -11.5 }, { id: 'B', x: 17, z: 10 }]
    },
    cava: {
      id: 'cava', nome: 'Cava della Cometa', desc: 'Rocce, binari e il frammento della cometa', AX: 30, AZ: 20, cielo: ['#e8a273', '#ffe4c2'], terra: '#c7a07a', erba: '#a7835c',
      meta: [
        { t: 'c', tipo: 'roccia', x: -20, z: -10, r: 2.2, h: 3.2 },
        { t: 'c', tipo: 'roccia', x: -13, z: 7, r: 1.8, h: 2.4 },
        { t: 'c', tipo: 'roccia', x: -6, z: -13, r: 2.6, h: 4.2 },
        { t: 'c', tipo: 'roccia', x: -25, z: 13, r: 1.4, h: 1.2 },
        { t: 'c', tipo: 'roccia', x: -9, z: 15.5, r: 2.0, h: 3.0 },
        { t: 'b', tipo: 'capanno', x: -19, z: 15.5, w: 6, d: 4, h: 3.6 },
        { t: 'b', tipo: 'silo', x: -10.5, z: -3, w: 2.6, d: 2.6, h: 7 },
        { t: 'b', tipo: 'carrello', x: -7.5, z: 5, w: 1.2, d: 2.0, h: 1.3 },
        { t: 'b', tipo: 'carrello', x: -26, z: -2.5, w: 1.2, d: 2.0, h: 1.3 },
        { t: 'b', tipo: 'impalcatura', x: -3.5, z: -7, w: 4, d: 0.8, h: 3 },
        { t: 'c', tipo: 'cristallo', x: -13, z: -16, r: 0.7, h: 2.2 },
        { t: 'c', tipo: 'cristallo', x: -16, z: -1, r: 0.6, h: 1.8 },
        { t: 'b', tipo: 'sacchi', x: -22, z: 2.5, w: 0.8, d: 4, h: 1.0 },
        { t: 'b', tipo: 'sacchi', x: -4, z: 11.5, w: 4, d: 0.8, h: 1.0 },
        { t: 'b', tipo: 'cassa', x: -16, z: -6.5, w: 1.4, d: 1.4, h: 1.2 },
        { t: 'b', tipo: 'casse', x: -27.5, z: 7, w: 1.6, d: 1.6, h: 2.2 },
        { t: 'c', tipo: 'frammento', x: 0, z: 0, r: 2.2, h: 1.5, sim: false }
      ],
      lampioni: [{ x: -18, z: -4 }, { x: 0, z: 7 }, { x: 18, z: 4 }],
      siti: [{ id: 'A', x: 17, z: -11 }, { id: 'B', x: 15, z: 9 }]
    }
  };
  const ELENCO_MAPPE = ['borgo', 'cava'];   // le mappe con piani, tetti e scale si aggiungono da mappe.js
  // dove si nasce: ogni squadra sul suo lato, file di punti dietro le coperture
  function rinascite(mp, team) {
    const s = team ? 1 : -1, out = [];
    for (let i = 0; i < 8; i++) out.push({ x: s * (mp.AX - 2.5 - (i % 2) * 1.6), z: (i - 3.5) * 3.2 * s, yaw: s < 0 ? PI / 2 : -PI / 2 });
    return out.filter(p => liberoIn(strutture(mp), mp.AX, mp.AZ, p.x, p.z, 0.6));
  }
  /* tutte le strutture di una mappa (meta' + ribaltata). Memorizzate. */
  const cacheS = new WeakMap();
  const SPECCHIO = { E: 'O', O: 'E', S: 'N', N: 'S' };
  function strutture(mp) {
    if (mp.lista) return mp.lista;
    if (cacheS.has(mp)) return cacheS.get(mp);
    const out = [];
    mp.meta.forEach(s => { if (s.t === 'l') return; out.push(Object.assign({}, s)); if (s.sim !== false) out.push(Object.assign({}, s, { x: -s.x, z: -s.z }, s.dir ? { dir: SPECCHIO[s.dir] } : {})); });
    out.forEach((s, i) => { s.i = i; limiti(s); });
    cacheS.set(mp, out); return out;
  }
  /* y = dove comincia il pezzo (0 = a terra: pavimenti dei piani, passerelle e architravi stanno in alto), h = quanto e' alto */
  function limiti(s) {
    if (s.t === 'b') { s.x0 = s.x - s.w / 2; s.x1 = s.x + s.w / 2; s.z0 = s.z - s.d / 2; s.z1 = s.z + s.d / 2; }
    else { s.x0 = s.x - s.r; s.x1 = s.x + s.r; s.z0 = s.z - s.r; s.z1 = s.z + s.r; }
    s.y0 = s.y || 0; s.y1 = s.y0 + s.h;
    return s;
  }
  /* scalette a pioli: x, z = centro sul muro (o sul bordo della passerella), nx, nz = verso dove si sta per salire, w = larghezza, y0 -> y1 */
  const cacheL = new WeakMap();
  function scalette(mp) {
    if (cacheL.has(mp)) return cacheL.get(mp);
    const out = [];
    (mp.meta || []).forEach(s => { if (s.t !== 'l') return; const a = Object.assign({ w: 0.8, y0: 0 }, s); out.push(a); if (s.sim !== false) out.push(Object.assign({}, a, { x: -a.x, z: -a.z, nx: -a.nx, nz: -a.nz })); });
    cacheL.set(mp, out); return out;
  }
  /* una rampa di gradini: (x, z) = centro del bordo dove si comincia a salire, dir = verso dove si sale ('E' +x, 'O' -x, 'S' +z, 'N' -z).
     Ogni gradino e' un pezzo pieno (alzata 0,3 al massimo, pedata 0,4): si sale camminando. Il piano d'arrivo comincia a n * 0,4 m. */
  function gradini(x, z, dir, larg, y0, y1, extra) {
    const n = Math.max(1, Math.ceil((y1 - y0) / 0.3 - 1e-6)), al = (y1 - y0) / n, run = 0.4, out = [];
    const dx = dir === 'E' ? 1 : dir === 'O' ? -1 : 0, dz = dir === 'S' ? 1 : dir === 'N' ? -1 : 0;
    for (let k = 1; k <= n; k++) { const c = (k - 0.5) * run; out.push(Object.assign({ t: 'b', tipo: 'gradino', x: +(x + dx * c).toFixed(3), z: +(z + dz * c).toFixed(3), w: dx ? run : larg, d: dx ? larg : run, y: y0, h: +(al * k).toFixed(4), k, n, dir }, extra || {})); }
    return out;
  }

  /* ---------- Ultima Luce: la valle, il bottino e la zona ---------- */
  const ULTIMA = { A: 75, fasi: [
    { attesa: 50, chiude: 40, r: 48, danno: 2 },
    { attesa: 40, chiude: 35, r: 30, danno: 4 },
    { attesa: 35, chiude: 30, r: 17, danno: 7 },
    { attesa: 30, chiude: 25, r: 8, danno: 11 },
    { attesa: 20, chiude: 25, r: 0, danno: 16 }
  ], r0: 106, corazza: 100 };
  function mappaUltima(seme) {
    const R = caso(seme ^ 0x2f6b9e1d), A = ULTIMA.A, out = [], villaggi = [];
    // si aggiunge solo se non tocca niente (con un po' di spazio per passare)
    const prova = (s, gap) => {
      const c = limiti(Object.assign({ i: out.length }, s));
      if (c.x0 < -A + 1 || c.x1 > A - 1 || c.z0 < -A + 1 || c.z1 > A - 1) return null;
      for (const q of out) {
        if (c.x1 + gap <= q.x0 || q.x1 + gap <= c.x0 || c.z1 + gap <= q.z0 || q.z1 + gap <= c.z0) continue;
        if (c.t === 'b' && q.t === 'b') return null;
        if (c.t === 'c' && q.t === 'c') { if (Math.hypot(c.x - q.x, c.z - q.z) < c.r + q.r + gap) return null; continue; }
        const box = c.t === 'b' ? c : q, cer = c.t === 'b' ? q : c; if (distBox(box, cer.x, cer.z) < cer.r + gap) return null;
      }
      out.push(c); return c;
    };
    const f1 = v => +v.toFixed(1);
    // villaggi lontani tra loro
    for (let g = 0; g < 400 && villaggi.length < 7; g++) {
      const x = (R() * 2 - 1) * (A - 16), z = (R() * 2 - 1) * (A - 16);
      if (villaggi.every(v => Math.hypot(v.x - x, v.z - z) > 34)) villaggi.push({ x: f1(x), z: f1(z), nome: NOMI_VILLAGGI[villaggi.length] });
    }
    villaggi.forEach(v => {
      const n = 4 + Math.floor(R() * 3), giro = R() * PI * 2;
      for (let i = 0; i < n; i++) {
        const a = giro + i / n * PI * 2 + (R() - 0.5) * 0.4, d = 8 + R() * 4, w = 5 + Math.round(R() * 3), dd = 5 + Math.round(R() * 3);
        prova({ t: 'b', tipo: R() < 0.2 ? 'torre' : 'casa', x: f1(v.x + Math.cos(a) * d), z: f1(v.z + Math.sin(a) * d), w, d: dd, h: 4 + Math.round(R() * 2) }, 2.2);
      }
      for (let i = 0; i < 7; i++) {
        const a = R() * PI * 2, d = 2 + R() * 13, x = f1(v.x + Math.cos(a) * d), z = f1(v.z + Math.sin(a) * d), k = R();
        if (k < 0.35) prova({ t: 'b', tipo: 'cassa', x, z, w: 1.4, d: 1.4, h: 1.2 }, 1.4);
        else if (k < 0.6) prova({ t: 'c', tipo: 'botte', x, z, r: 0.5, h: 1.1 }, 1.4);
        else if (k < 0.8) { const lungo = R() < 0.5; prova({ t: 'b', tipo: 'muretto', x, z, w: lungo ? 4 : 0.6, d: lungo ? 0.6 : 4, h: 1.0 }, 1.4); }
        else prova({ t: 'b', tipo: 'carro', x, z, w: 3.2, d: 1.6, h: 1.6 }, 1.4);
      }
    });
    // boschi e rocce fuori dai villaggi
    for (let i = 0, g = 0; i < 110 && g < 2000; g++) {
      const x = f1((R() * 2 - 1) * (A - 3)), z = f1((R() * 2 - 1) * (A - 3));
      if (villaggi.some(v => Math.hypot(v.x - x, v.z - z) < 15)) continue;
      const roccia = R() < 0.22, r = roccia ? +(0.8 + R() * 1.8).toFixed(2) : 0.45, h = roccia ? +(0.9 + R() * 2.6).toFixed(1) : 6 + Math.round(R() * 3);
      if (prova({ t: 'c', tipo: roccia ? 'roccia' : 'albero', x, z, r, h }, 1.2)) i++;
    }
    return { id: 'ultima', nome: 'Valle della Cometa', AX: A, AZ: A, cielo: ['#6a8fd0', '#ffd7a8'], terra: '#9db36a', erba: '#86a85a', lista: out, villaggi, seme };
  }
  const NOMI_VILLAGGI = ['Pietralunga', 'Borgo Lucciola', 'Mulino Basso', 'Campo dei Gufi', 'Fonte Chiara', 'Rocca Spenta', 'Le Casette'];
  const distBox = (s, x, z) => { const cx = clamp(x, s.x0, s.x1), cz = clamp(z, s.z0, s.z1); return Math.hypot(x - cx, z - cz); };

  /* bottino sparso nella valle: soprattutto nei villaggi, qualcosa nei boschi */
  const ARMI_BOTTINO = Object.keys(ARMI);
  function bottinoUltima(mp) {
    const R = caso(mp.seme ^ 0x7a3c11), out = [], lista = mp.lista;
    const pezzo = (x, z) => {
      const k = R(); let o;
      if (k < 0.5) { const r = R(), rar = r < 0.5 ? 0 : r < 0.8 ? 1 : r < 0.95 ? 2 : 3; o = { tipo: 'arma', arma: ARMI_BOTTINO[Math.floor(R() * ARMI_BOTTINO.length)], rar }; }
      else if (k < 0.72) o = { tipo: 'corazza', n: R() < 0.7 ? 50 : 100 };
      else if (k < 0.9) o = { tipo: 'fiala', n: 50 };
      else o = { tipo: 'granata', n: 1 };
      o.id = out.length; o.x = +x.toFixed(1); o.z = +z.toFixed(1); out.push(o);
    };
    const ok = (x, z) => liberoIn(lista, mp.AX, mp.AZ, x, z, 0.7) && out.every(o => Math.hypot(o.x - x, o.z - z) > 1.6);
    mp.villaggi.forEach(v => { for (let i = 0, g = 0; i < 14 && g < 200; g++) { const a = R() * PI * 2, d = R() * 16, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; if (ok(x, z)) { pezzo(x, z); i++; } } });
    for (let i = 0, g = 0; i < 40 && g < 800; g++) { const x = (R() * 2 - 1) * (mp.AX - 4), z = (R() * 2 - 1) * (mp.AZ - 4); if (ok(x, z)) { pezzo(x, z); i++; } }
    return out;
  }
  /* punti di partenza in Ultima Luce: sparsi, lontani tra loro */
  function partenzeUltima(mp, n, seme) {
    const R = caso((seme || mp.seme) ^ 0x51ed27), out = [];
    for (let g = 0; g < 4000 && out.length < n; g++) {
      const x = (R() * 2 - 1) * (mp.AX - 8), z = (R() * 2 - 1) * (mp.AZ - 8);
      const dmin = g < 2500 ? 26 : 14;
      if (liberoIn(mp.lista, mp.AX, mp.AZ, x, z, 0.8) && out.every(p => Math.hypot(p.x - x, p.z - z) > dmin)) out.push({ x: +x.toFixed(1), z: +z.toFixed(1), yaw: +(R() * PI * 2).toFixed(2) });
    }
    return out;
  }
  /* i cerchi della zona: ognuno dentro il precedente (stesso seme = stessa zona per tutti) */
  function cerchiZona(mp) {
    const R = caso(mp.seme ^ 0x1b873593), out = [{ x: 0, z: 0, r: ULTIMA.r0 }];
    ULTIMA.fasi.forEach(f => {
      const p = out[out.length - 1], spazio = Math.max(0, p.r - f.r), a = R() * PI * 2, d = R() * spazio * 0.8;
      let x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      x = clamp(x, -mp.AX + f.r * 0.5, mp.AX - f.r * 0.5); z = clamp(z, -mp.AZ + f.r * 0.5, mp.AZ - f.r * 0.5);
      if (Math.hypot(x - p.x, z - p.z) > spazio) { x = p.x; z = p.z; }
      out.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: f.r });
    });
    return out;
  }
  /* la zona al tempo t (secondi dall'inizio): { x, z, r, fase, prossima: {x,z,r}, tra (secondi al prossimo cambio), chiude, danno } */
  function zona(cerchi, t) {
    let t0 = 0;
    for (let i = 0; i < ULTIMA.fasi.length; i++) {
      const f = ULTIMA.fasi[i], a = cerchi[i], b = cerchi[i + 1];
      if (t < t0 + f.attesa) return { x: a.x, z: a.z, r: a.r, fase: i, prossima: b, tra: t0 + f.attesa - t, chiude: false, danno: i ? ULTIMA.fasi[i - 1].danno : 1 };
      t0 += f.attesa;
      if (t < t0 + f.chiude) { const k = (t - t0) / f.chiude; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + (b.r - a.r) * k, fase: i, prossima: b, tra: t0 + f.chiude - t, chiude: true, danno: f.danno }; }
      t0 += f.chiude;
    }
    const u = cerchi[cerchi.length - 1]; return { x: u.x, z: u.z, r: u.r, fase: ULTIMA.fasi.length, prossima: u, tra: 0, chiude: false, danno: ULTIMA.fasi[ULTIMA.fasi.length - 1].danno };
  }
  const fuoriZona = (z, x, y) => Math.hypot(x - z.x, y - z.z) > z.r;

  /* ---------- spazio libero e movimento ---------- */
  /* senza y: conta tutto (come una pianta). Con y (i piedi) e alt: conta solo quello che sta tra un passo sopra i piedi e la testa */
  function liberoIn(lista, AX, AZ, x, z, r, y, alt) { return !chiBlocca(lista, AX, AZ, x, z, r, y, alt); }
  /* ---------- indice dei pezzi per quadrati di 8 m: con mappe grandi (Zona Nova da 100, ~1500 pezzi)
     le domande "cosa c'e' qui?" guardano solo i pezzi vicini invece di tutta la lista.
     Ogni pezzo sta nei quadrati che tocca allargato di MARGINE: vale per domande con raggio fino a MARGINE. ---------- */
  const QI = 8, MARGINE = 2, INDICI = new WeakMap();
  function indice(lista) {
    if (lista.length < 80) return null;
    let ix = INDICI.get(lista); if (ix && ix.n === lista.length) return ix;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const s of lista) { if (s.x0 < x0) x0 = s.x0; if (s.z0 < z0) z0 = s.z0; if (s.x1 > x1) x1 = s.x1; if (s.z1 > z1) z1 = s.z1; }
    x0 -= MARGINE + QI; z0 -= MARGINE + QI;
    const W = Math.ceil((x1 - x0 + MARGINE + QI) / QI) + 1, H = Math.ceil((z1 - z0 + MARGINE + QI) / QI) + 1, celle = Array.from({ length: W * H }, () => []);
    for (const s of lista) {
      const i0 = Math.floor((s.x0 - MARGINE - x0) / QI), i1 = Math.floor((s.x1 + MARGINE - x0) / QI), j0 = Math.floor((s.z0 - MARGINE - z0) / QI), j1 = Math.floor((s.z1 + MARGINE - z0) / QI);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) celle[j * W + i].push(s);
    }
    ix = { n: lista.length, x0, z0, W, H, celle, timbro: 0, visto: new Uint32Array(lista.length + 1) };
    lista.forEach((s, k) => { s._k = k; });
    INDICI.set(lista, ix); return ix;
  }
  // i pezzi vicini al punto (x, z) per una domanda di raggio r (se r e' troppo grande: tutta la lista)
  function vicini(lista, x, z, r) {
    const ix = indice(lista); if (!ix || r > MARGINE) return lista;
    const i = Math.floor((x - ix.x0) / QI), j = Math.floor((z - ix.z0) / QI);
    return i < 0 || j < 0 || i >= ix.W || j >= ix.H ? [] : ix.celle[j * ix.W + i];
  }
  // il primo pezzo che non lascia stare il cerchio in (x, z): null = libero, BORDO = fuori dal campo
  const BORDO = { bordo: true };
  function chiBlocca(lista, AX, AZ, x, z, r, y, alt) {
    if (Math.abs(x) > AX - r || Math.abs(z) > AZ - r) return BORDO;
    const su = y === undefined ? -Infinity : y + FIS.passo, testa = y === undefined ? Infinity : y + (alt || FIS.alt);
    lista = vicini(lista, x, z, r);
    for (let i = 0; i < lista.length; i++) {
      const s = lista[i]; if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue;
      // i gradini contano mezzo gradino piu' bassi: e' la rampa (vedi rampa) che li fa salire, non ci si sbatte
      if ((s.dir ? s.y1 - (s.y1 - s.y0) / (2 * s.k) : s.y1) <= su || s.y0 >= testa) continue;
      if (s.t === 'b') { if (distBox(s, x, z) < r) return s; }
      else if ((x - s.x) * (x - s.x) + (z - s.z) * (z - s.z) < (r + s.r) * (r + s.r)) return s;
    }
    return null;
  }
  // verso dove spinge fuori il pezzo s chi sta in (x, z): per scivolarci lungo (attorno a pilastri e serbatoi senza tremare)
  function normale(s, x, z, AX, AZ) {
    let nx, nz;
    if (s.bordo) { nx = Math.abs(x) / AX > Math.abs(z) / AZ ? -Math.sign(x) : 0; nz = nx ? 0 : -Math.sign(z); }
    else if (s.t === 'b') { nx = x - Math.max(s.x0, Math.min(x, s.x1)); nz = z - Math.max(s.z0, Math.min(z, s.z1)); if (!nx && !nz) { const dx = Math.min(x - s.x0, s.x1 - x), dz = Math.min(z - s.z0, s.z1 - z); if (dx < dz) nx = x - s.x0 < s.x1 - x ? -1 : 1; else nz = z - s.z0 < s.z1 - z ? -1 : 1; } }
    else { nx = x - s.x; nz = z - s.z; }
    const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l];
  }

  // tocca il cerchio (x, z, r)?
  const tocca = (s, x, z, r) => x >= s.x0 - r && x <= s.x1 + r && z >= s.z0 - r && z <= s.z1 + r && (s.t === 'b' ? distBox(s, x, z) <= r : Math.hypot(x - s.x, z - s.z) <= s.r + r);
  /* dove si appoggiano i piedi: il piano piu' alto sotto (x, z) che non supera y di piu' di un passo (0 = terra) */
  function suolo(lista, x, z, y, r) {
    r = r === undefined ? FIS.rApp : r; let g = 0; lista = vicini(lista, x, z, r);
    for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (s.y1 > g && s.y1 <= y + FIS.passo + 1e-6 && tocca(s, x, z, r)) { const q = s.dir ? rampa(s, x, z) : s.y1; if (q > g) g = q; } }
    return g;
  }
  /* sui gradini il pavimento e' una rampa: si sale (e si scende) liscio invece che a scatti di 30 cm.
     L'altezza segue la linea dei gradini (mezzo gradino sopra), mai oltre la cima del gradino toccato. */
  function rampa(s, x, z) {
    const dx = s.dir === 'E' ? 1 : s.dir === 'O' ? -1 : 0, dz = s.dir === 'S' ? 1 : s.dir === 'N' ? -1 : 0, run = dx ? s.w : s.d, al = (s.y1 - s.y0) / s.k;
    const a = (x - s.x) * dx + (z - s.z) * dz + (s.k - 0.5) * run;
    return Math.min(s.y1, s.y0 + (a / run + 0.5) * al);
  }
  /* il soffitto: il fondo piu' basso di quello che sta sopra la testa (Infinity = cielo aperto) */
  function soffitto(lista, x, z, y, r) {
    r = r === undefined ? FIS.rApp : r; let c = Infinity; lista = vicini(lista, x, z, r);
    for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (s.y0 < c && s.y0 > y + FIS.passo && tocca(s, x, z, r)) c = s.y0; }
    return c;
  }
  // un punto e' dentro un pezzo? (granate)
  function dentro(lista, x, y, z) {
    lista = vicini(lista, x, z, 0);
    for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (y < s.y0 || y > s.y1 || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; if (s.t === 'b' || Math.hypot(x - s.x, z - s.z) < s.r) return s; }
    return null;
  }

  /* ---------- il corpo: camminare, gradini, salti, cadute e scalette (uguale per il giocatore e per i bot) ---------- */
  // la scaletta qui vicino: davanti (fino a 0,8 m dal muro) e tra la sua base e la cima
  function scalaVicina(scal, x, z, y) {
    if (!scal) return null;
    for (let i = 0; i < scal.length; i++) {
      const L = scal[i], dx = x - L.x, dz = z - L.z, dn = dx * L.nx + dz * L.nz, u = -dx * L.nz + dz * L.nx;
      if (dn > -0.15 && dn < FIS.presa && Math.abs(u) < L.w / 2 + 0.2 && y > L.y0 - 0.1 && y < L.y1 + 0.3) return L;
    }
    return null;
  }
  function muovi3(m, s, dx, dz, aTerra) {
    const R = m.r || FIS.r, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.15)), sx = dx / n, sz = dz / n, alt = s.alt || FIS.alt; let mosso = false;
    for (let i = 0; i < n; i++) {
      let ok = false;
      const blocco = chiBlocca(m.lista, m.AX, m.AZ, s.x + sx, s.z + sz, R, s.y, alt);
      if (!blocco) { s.x += sx; s.z += sz; ok = true; }
      else {
        // prima si scivola lungo il pezzo che blocca (tangente), poi lungo gli assi, poi girando un poco
        const n = normale(blocco, s.x, s.z, m.AX, m.AZ), dn = sx * n[0] + sz * n[1];
        if (dn < 0) { const tx = sx - n[0] * dn, tz = sz - n[1] * dn; if (tx * tx + tz * tz > 1e-8 && liberoIn(m.lista, m.AX, m.AZ, s.x + tx, s.z + tz, R, s.y, alt)) { s.x += tx; s.z += tz; ok = true; } }
      }
      if (!ok) {
        if (Math.abs(sx) > 1e-5 && liberoIn(m.lista, m.AX, m.AZ, s.x + sx, s.z, R, s.y, alt)) { s.x += sx; ok = true; }
        if (Math.abs(sz) > 1e-5 && liberoIn(m.lista, m.AX, m.AZ, s.x, s.z + sz, R, s.y, alt)) { s.z += sz; ok = true; }
        // contro uno spigolo: si scivola di lato girando un poco
        if (!ok) for (const a of [0.35, -0.35, 0.7, -0.7]) { const c = Math.cos(a) * 0.8, n = Math.sin(a) * 0.8, qx = sx * c - sz * n, qz = sx * n + sz * c; if (liberoIn(m.lista, m.AX, m.AZ, s.x + qx, s.z + qz, R, s.y, alt)) { s.x += qx; s.z += qz; ok = true; break; } }
      }
      if (!ok) break; mosso = true;
      if (aTerra) { const g = suolo(m.lista, s.x, s.z, s.y); if (g > s.y) s.y = g; }   // il gradino si sale camminando
    }
    return mosso;
  }
  /* un passo di fisica. m = { lista, scal, AX, AZ }, s = soldato { x, y, z, vy, alt, scala }, c = { vx, vz (m/s), salta }.
     Restituisce { mosso, aTerra, scala } */
  function passoFisico(m, s, c, dt) {
    // stacco dalla scaletta col salto: una spinta all'indietro che si spegne piano (niente teletrasporto) e per un attimo non ci si riaggrappa
    if (s.stacco > 0) { const k = s.stacco / 0.4; c = Object.assign({}, c, { vx: (c.vx || 0) + s.spx * k, vz: (c.vz || 0) + s.spz * k }); s.stacco = Math.max(0, s.stacco - dt); }
    const sp = Math.hypot(c.vx || 0, c.vz || 0);
    let terra = suolo(m.lista, s.x, s.z, s.y);
    const aTerra = s.y <= terra + 0.02 && (s.vy || 0) <= 0;
    // --- la scaletta ---
    let L = s.scala && scalaVicina([s.scala], s.x, s.z, s.y) ? s.scala : null;
    if (!L && !(s.stacco > 0)) {
      const q = scalaVicina(m.scal, s.x, s.z, s.y);
      if (q) {
        const verso = sp > 0.1 ? -((c.vx || 0) * q.nx + (c.vz || 0) * q.nz) / sp : 0;
        if ((verso > 0.35 && s.y < q.y1 - 0.05) || (!aTerra && (s.vy || 0) <= 0 && s.y > q.y0 + 0.3 && s.y < q.y1 - 0.02)) L = q;
      }
    }
    if (L && c.salta && s.y > L.y0 + 0.2) { s.scala = null; s.vy = FIS.salto * 0.5; s.stacco = 0.4; s.spx = L.nx * 3.5; s.spz = L.nz * 3.5; L = null; c = Object.assign({}, c, { salta: false }); }
    if (L) {
      s.scala = L; s.vy = 0;
      const verso = sp > 0.1 ? -((c.vx || 0) * L.nx + (c.vz || 0) * L.nz) / sp : 0;
      // ci si tiene alla scaletta: davanti al muro, in mezzo ai montanti
      const dx = s.x - L.x, dz = s.z - L.z, dn = dx * L.nx + dz * L.nz, u = -dx * L.nz + dz * L.nx, k = Math.min(1, dt * 10);
      const dn2 = dn + ((m.r || FIS.r) + 0.08 - dn) * k, u2 = u * (1 - k);
      s.x = L.x + L.nx * dn2 - L.nz * u2; s.z = L.z + L.nz * dn2 + L.nx * u2;
      if (Math.abs(verso) > 0.2) s.y += Math.sign(verso) * FIS.scala * dt;
      if (s.y >= L.y1) {
        s.y = L.y1;
        // in cima: chi spinge verso il muro scende sul tetto
        if (verso > 0.2) { s.scala = null; muovi3(m, s, (c.vx || 0) * dt, (c.vz || 0) * dt, true); }
        return { mosso: true, aTerra: false, scala: true };
      }
      terra = suolo(m.lista, s.x, s.z, s.y);
      if (s.y <= terra) { s.y = terra; if (verso <= 0.2) s.scala = null; }   // giu' in fondo si lascia la scaletta
      return { mosso: true, aTerra: s.y <= terra, scala: !!s.scala };
    }
    s.scala = null;
    // --- camminare ---
    const mosso = sp > 1e-4 ? muovi3(m, s, (c.vx || 0) * dt, (c.vz || 0) * dt, aTerra) : false;
    // --- salto, caduta, gradini in discesa ---
    terra = suolo(m.lista, s.x, s.z, s.y);
    if (c.salta && aTerra) s.vy = FIS.salto;
    if ((s.vy || 0) > 0 || s.y > terra + 0.001) {
      if ((s.vy || 0) <= 0 && aTerra && s.y - terra <= FIS.passo + 0.01) { s.y = terra; s.vy = 0; }
      else {
        s.vy = (s.vy || 0) - FIS.grav * dt; let ny = s.y + s.vy * dt;
        if (s.vy > 0) { const tetto = soffitto(m.lista, s.x, s.z, s.y, (m.r || FIS.r) * 0.8); if (ny + (s.alt || FIS.alt) > tetto) { ny = Math.max(s.y, tetto - (s.alt || FIS.alt)); s.vy = 0; } }
        if (ny <= terra) { ny = terra; s.vy = 0; }
        s.y = ny;
      }
    } else { s.y = terra; s.vy = 0; }
    return { mosso, aTerra: s.y <= terra + 0.001 && s.vy <= 0, scala: false };
  }

  /* ---------- colpi: raggio contro strutture e soldati ----------
     o = origine {x,y,z}, d = direzione normalizzata {x,y,z}. Restituisce la distanza del primo ostacolo (o max). */
  function raggioBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let tmin = -Infinity, tmax = Infinity;
    const asse = (o, d, a, b) => {
      if (Math.abs(d) < 1e-9) return o >= a && o <= b;
      let t1 = (a - o) / d, t2 = (b - o) / d; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; }
      if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; return tmin <= tmax;
    };
    if (!asse(ox, dx, x0, x1) || !asse(oy, dy, y0, y1) || !asse(oz, dz, z0, z1)) return Infinity;
    if (tmax < 0) return Infinity;
    return tmin >= 0 ? tmin : 0;
  }
  function raggioCil(ox, oy, oz, dx, dy, dz, cx, cz, r, h, y0) {
    let best = Infinity; if (y0) { oy -= y0; }
    const px = ox - cx, pz = oz - cz, a = dx * dx + dz * dz, b = 2 * (px * dx + pz * dz), c = px * px + pz * pz - r * r;
    if (c <= 0 && oy >= 0 && oy <= h) return 0;
    if (a > 1e-9) { const D = b * b - 4 * a * c; if (D >= 0) { const t = (-b - Math.sqrt(D)) / (2 * a); if (t >= 0) { const y = oy + dy * t; if (y >= 0 && y <= h) best = t; } } }
    if (Math.abs(dy) > 1e-9) { const t = (h - oy) / dy; if (t >= 0 && t < best) { const x = px + dx * t, z = pz + dz * t; if (x * x + z * z <= r * r) best = t; } }
    return best;
  }
  function ostacolo(lista, o, d, max) {
    let best = max;
    const ex = o.x + d.x * max, ez = o.z + d.z * max, bx0 = Math.min(o.x, ex), bx1 = Math.max(o.x, ex), bz0 = Math.min(o.z, ez), bz1 = Math.max(o.z, ez);
    const ix = indice(lista);
    if (ix && (bx1 - bx0) * (bz1 - bz0) < 0.5 * (ix.W * ix.H * QI * QI)) {
      // mappa grande: si guardano solo i quadrati lungo il raggio (passo di mezzo quadrato), ogni pezzo una volta
      const t = ++ix.timbro, n = Math.max(1, Math.ceil(Math.hypot(ex - o.x, ez - o.z) / (QI * 0.5)));
      for (let q = 0; q <= n; q++) {
        const px = o.x + (ex - o.x) * q / n, pz = o.z + (ez - o.z) * q / n, ci = Math.floor((px - ix.x0) / QI), cj = Math.floor((pz - ix.z0) / QI);
        for (let jj = cj - 1; jj <= cj + 1; jj++) for (let ii = ci - 1; ii <= ci + 1; ii++) {
          if (ii < 0 || jj < 0 || ii >= ix.W || jj >= ix.H) continue; const cel = ix.celle[jj * ix.W + ii];
          for (let k = 0; k < cel.length; k++) {
            const s = cel[k]; if (ix.visto[s._k] === t) continue; ix.visto[s._k] = t;
            if (s.passa || s.x1 < bx0 || s.x0 > bx1 || s.z1 < bz0 || s.z0 > bz1) continue;
            const tt = s.t === 'b' ? raggioBox(o.x, o.y, o.z, d.x, d.y, d.z, s.x0, s.y0 || 0, s.z0, s.x1, s.y1 === undefined ? s.h : s.y1, s.z1) : raggioCil(o.x, o.y, o.z, d.x, d.y, d.z, s.x, s.z, s.r, s.h, s.y0 || 0);
            if (tt < best) best = tt;
          }
        }
      }
      return best;
    }
    for (let i = 0; i < lista.length; i++) {
      const s = lista[i]; if (s.passa || s.x1 < bx0 || s.x0 > bx1 || s.z1 < bz0 || s.z0 > bz1) continue;   // passa = ringhiere: i colpi passano tra le sbarre
      const t = s.t === 'b' ? raggioBox(o.x, o.y, o.z, d.x, d.y, d.z, s.x0, s.y0 || 0, s.z0, s.x1, s.y1 === undefined ? s.h : s.y1, s.z1) : raggioCil(o.x, o.y, o.z, d.x, d.y, d.z, s.x, s.z, s.r, s.h, s.y0 || 0);
      if (t < best) best = t;
    }
    return best;
  }
  /* sagoma di un soldato: corpo e testa (alt = altezza: in piedi 1.8, accovacciato 1.3, a terra 0.6) */
  const SAGOMA = { r: 0.34, testa: 0.38 };
  function colpisceSoldato(o, d, s, max) {
    const alt = s.alt || 1.8, rr = SAGOMA.r, rt = SAGOMA.testa;
    const tc = raggioBox(o.x, o.y, o.z, d.x, d.y, d.z, s.x - rr, (s.y || 0), s.z - rr, s.x + rr, (s.y || 0) + alt - rt, s.z + rr);
    const tt = raggioBox(o.x, o.y, o.z, d.x, d.y, d.z, s.x - 0.24, (s.y || 0) + alt - rt, s.z - 0.24, s.x + 0.24, (s.y || 0) + alt, s.z + 0.24);
    const t = Math.min(tc, tt); if (t > max) return null;
    return { t, testa: tt <= tc };
  }
  /* il colpo: il primo soldato prima di un muro. soldati = [{x,y,z,alt,...}] (escluso chi spara) */
  function colpo(lista, o, d, max, soldati) {
    const muro = ostacolo(lista, o, d, max); let best = null;
    for (const s of soldati) { const c = colpisceSoldato(o, d, s, muro); if (c && (!best || c.t < best.t)) best = { t: c.t, testa: c.testa, chi: s }; }
    return best || { t: muro, chi: null, muro: muro < max };
  }
  /* si vedono? (dagli occhi di a al petto/testa di b) */
  function vista(lista, a, b) {
    const o = { x: a.x, y: a.y, z: a.z }, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
    if (L < 0.01) return true;
    return ostacolo(lista, o, { x: dx / L, y: dy / L, z: dz / L }, L) >= L - 0.05;
  }
  const direzione = (yaw, pitch) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });

  /* ---------- percorsi dei bot: griglia a piani e A* ----------
     Ogni cella puo' avere piu' "posti" uno sopra l'altro (terra, gradini, pavimento del primo piano, tetto...).
     Da un posto si va a quello accanto camminando (dislivello fino a un passo), saltando (su un gradino alto fino a 1 m
     o sopra un vuoto fino a 2 m), lasciandosi cadere (fino a 8 m) o con una scaletta. Le mappe vecchie (senza piani) hanno
     solo la terra: per loro e' la griglia di sempre. */
  const MOSSE = ['cammina', 'giu', 'salto', 'scala'];
  function griglia(mp, passo, r) {
    passo = passo || 1; r = r === undefined ? 0.5 : r;
    const lista = strutture(mp), scal = scalette(mp), W = Math.floor(2 * mp.AX / passo), H = Math.floor(2 * mp.AZ / passo), piani = !!mp.piani;
    const nx = [], nz = [], ny = [], rp = [], inizio = new Int32Array(W * H + 1);
    // i pezzi vicini a ogni quadrato di 2 m (per non guardare tutta la mappa a ogni prova)
    const QB = 2, BW = Math.ceil(2 * mp.AX / QB) + 1, BH = Math.ceil(2 * mp.AZ / QB) + 1, secchi = [];
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const x0 = -mp.AX + i * QB - 1.2, z0 = -mp.AZ + j * QB - 1.2, x1 = x0 + QB + 2.4, z1 = z0 + QB + 2.4; secchi.push(lista.filter(s => s.x1 >= x0 && s.x0 <= x1 && s.z1 >= z0 && s.z0 <= z1)); }
    const vic = (x, z) => secchi[clamp(Math.floor((z + mp.AZ) / QB), 0, BH - 1) * BW + clamp(Math.floor((x + mp.AX) / QB), 0, BW - 1)];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = -mp.AX + (i + 0.5) * passo, z = -mp.AZ + (j + 0.5) * passo; inizio[k] = nx.length;
      const alt = [0], lv = vic(x, z);
      const rampe = [];   // sui gradini: l'altezza della rampa in questo punto (vedi rampa)
      if (piani) for (let q = 0; q < lv.length; q++) { const s = lv[q]; if (s.t !== 'b' || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; if (s.dir) { const y = suolo(lv, x, z, s.y1, 0); if (alt.indexOf(y) < 0) { alt.push(y); rampe.push(y); } } else if (Math.min(s.w, s.d) >= 0.5 && alt.indexOf(s.y1) < 0) alt.push(s.y1); }   // sopra ringhiere e parapetti non ci si ferma
      alt.sort((a, b) => a - b);
      for (const y of alt) {
        if (piani ? !liberoIn(lv, mp.AX, mp.AZ, x, z, rampe.indexOf(y) < 0 ? r : Math.min(r, 0.3), y, FIS.alt) : !liberoIn(lv, mp.AX, mp.AZ, x, z, r)) continue;
        if (piani && suolo(lv, x, z, y, 0) !== y) continue;   // davvero appoggiati li'
        nx.push(x); nz.push(z); ny.push(y); rp.push(rampe.indexOf(y) >= 0 ? 1 : 0);
      }
    }
    inizio[W * H] = nx.length;
    const N = nx.length, g = { W, H, passo, AX: mp.AX, AZ: mp.AZ, N, nx: Float32Array.from(nx), nz: Float32Array.from(nz), ny: Float32Array.from(ny), inizio, piani };
    // vecchio formato: celle bloccate a terra
    g.b = new Uint8Array(W * H).fill(1); for (let k = 0; k < W * H; k++) for (let n = inizio[k]; n < inizio[k + 1]; n++) if (ny[n] === 0) g.b[k] = 0;
    // archi
    const da = [], ar = [], co = [], ti = [], posto = (i, j, y, tol) => { if (i < 0 || j < 0 || i >= W || j >= H) return -1; const k = j * W + i; let best = -1, bd = tol; for (let n = inizio[k]; n < inizio[k + 1]; n++) { const d = Math.abs(ny[n] - y); if (d <= bd) { bd = d; best = n; } } return best; };
    const posti = (i, j) => { if (i < 0 || j < 0 || i >= W || j >= H) return []; const k = j * W + i, o = []; for (let n = inizio[k]; n < inizio[k + 1]; n++) o.push(n); return o; };
    const arco = (a, b, c, t) => { da.push(a); ar.push(b); co.push(c); ti.push(t); };
    // il tratto da a a b e' libero all'altezza y (passaggio stretto: raggio 0.3)
    const libero = (x0, z0, x1, z1, y) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.25)); for (let q = 1; q < n; q++) { const f = q / n, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; if (!liberoIn(vic(x, z), mp.AX, mp.AZ, x, z, 0.3, y, FIS.alt)) return false; } return true; };
    const sotto = (x, z, y) => suolo(vic(x, z), x, z, y, 0.05) >= y - 0.05;   // c'e' un pavimento a quell'altezza
    // per saltare o cadere da a a b serve aria libera dal piano piu' basso fino alla testa sul piano piu' alto
    const colonna = (a, b) => { const lo = ny[a] < ny[b] ? a : b, hi = lo === a ? b : a; return liberoIn(vic(nx[lo], nz[lo]), mp.AX, mp.AZ, nx[lo], nz[lo], 0.3, ny[lo], ny[hi] - ny[lo] + FIS.alt); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (const a of posti(i, j)) {
      const ya = ny[a];
      // salti e cadute partono solo dal bordo di un piano (accanto c'e' un vuoto o un dislivello)
      let bordo = false; if (piani) for (let dj = -1; dj <= 1 && !bordo; dj++) for (let di = -1; di <= 1; di++) if ((di || dj) && posto(i + di, j + dj, ya, FIS.passo) < 0) { bordo = true; break; }
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const diag = di && dj, base = diag ? 1.414 : 1;
        for (const b of posti(i + di, j + dj)) {
          const dy = ny[b] - ya;
          if (Math.abs(dy) <= FIS.passo + 1e-6 || ((rp[a] || rp[b]) && Math.abs(dy) <= 0.65)) {   // sulla rampa dei gradini si cammina anche se sale di piu'
            // niente angoli tagliati: anche le due celle di lato devono avere un posto a quell'altezza
            if (diag && (posto(i + di, j, ya, FIS.passo) < 0 || posto(i, j + dj, ya, FIS.passo) < 0)) continue;
            arco(a, b, base + Math.abs(dy), 0);
          } else if (piani && dy > 0 && dy <= 1.0 && colonna(a, b) && libero(nx[a], nz[a], nx[b], nz[b], ny[b])) arco(a, b, base + 3, 2);
          else if (piani && dy < 0 && dy >= -8 && colonna(a, b) && libero(nx[a], nz[a], nx[b], nz[b], ya)) arco(a, b, base + 1 - dy * 0.3, 1);
        }
        if (!piani || !bordo) continue;
        // due o piu' celle in la': caduta da un bordo, salto su un gradino alto o sopra un vuoto
        for (let d = 2; d <= 4; d++) {
          const ii = i + di * d, jj = j + dj * d, dist = d * base * passo;
          for (const b of posti(ii, jj)) {
            const dy = ny[b] - ya, mezzo = { x: (nx[a] + nx[b]) / 2, z: (nz[a] + nz[b]) / 2 };
            if (Math.abs(dy) <= FIS.passo && sotto(mezzo.x, mezzo.z, ya)) continue;   // ci si arriva camminando
            if (Math.abs(dy) > 0.05 && !colonna(a, b)) continue;
            if (dy < -FIS.passo && dy >= -8 && dist <= 1.05 && libero(nx[a], nz[a], nx[b], nz[b], ya)) arco(a, b, d * base + 1 - dy * 0.3, 1);
            else if (dy > FIS.passo && dy <= 1.0 && dist <= 1.05 && libero(nx[a], nz[a], nx[b], nz[b], ny[b])) arco(a, b, d * base + 3, 2);
            else if (dy <= 0.3 && dy >= -6 && dist <= 2.05 && libero(nx[a], nz[a], nx[b], nz[b], ya + 0.3)) arco(a, b, d * base * 1.5 + 3 - Math.min(0, dy) * 0.3, 2);
          }
        }
      }
    }
    // scalette: dal piede alla cima e ritorno
    g.scal = scal.map(L => {
      const cel = (x, z) => [clamp(Math.floor((x + mp.AX) / passo), 0, W - 1), clamp(Math.floor((z + mp.AZ) / passo), 0, H - 1)];
      const vicino = (x, z, y) => { const [ci, cj] = cel(x, z); let best = -1, bd = 9; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) for (const n of posti(ci + di, cj + dj)) { if (Math.abs(ny[n] - y) > 0.1) continue; const d = Math.hypot(nx[n] - x, nz[n] - z); if (d < bd) { bd = d; best = n; } } return best; };
      const a = vicino(L.x + L.nx * 0.7, L.z + L.nz * 0.7, L.y0), b = vicino(L.x - L.nx * 0.55, L.z - L.nz * 0.55, L.y1);
      if (a >= 0 && b >= 0) { const c = (L.y1 - L.y0) * 1.3 + 2; arco(a, b, c, 3); arco(b, a, c, 3); }
      return [a, b];
    });
    // archi raccolti per partenza
    const E = da.length, cnt = new Int32Array(N + 1); for (let e = 0; e < E; e++) cnt[da[e] + 1]++; for (let n = 0; n < N; n++) cnt[n + 1] += cnt[n];
    const ea = new Int32Array(E), ec = new Float32Array(E), et = new Uint8Array(E), pos = cnt.slice(0, N);
    for (let e = 0; e < E; e++) { const q = pos[da[e]]++; ea[q] = ar[e]; ec[q] = co[e]; et[q] = ti[e]; }
    Object.assign(g, { ep: cnt, ea, ec, et, E, vic, AXm: mp.AX, AZm: mp.AZ });
    return g;
  }
  const cella = (g, x, z) => [clamp(Math.floor((x + g.AX) / g.passo), 0, g.W - 1), clamp(Math.floor((z + g.AZ) / g.passo), 0, g.H - 1)];
  const centro = (g, i, j) => ({ x: -g.AX + (i + 0.5) * g.passo, z: -g.AZ + (j + 0.5) * g.passo });
  const bloccata = (g, i, j) => i < 0 || j < 0 || i >= g.W || j >= g.H || g.b[j * g.W + i] === 1;
  // il posto della griglia piu' vicino a un punto (x, z, y): prima l'altezza giusta, poi la distanza
  function postoVicino(g, p, raggio) {
    const [i, j] = cella(g, p.x, p.z), y = p.y || 0; let best = -1, bv = Infinity;
    for (let k = 0; k <= (raggio || 12) && (best < 0 || k <= 2); k++) for (let dj = -k; dj <= k; dj++) for (let di = -k; di <= k; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== k) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.W || jj >= g.H) continue;
      const c = jj * g.W + ii; for (let n = g.inizio[c]; n < g.inizio[c + 1]; n++) { const dy = g.ny[n] - y, v = Math.hypot(g.nx[n] - p.x, g.nz[n] - p.z) + (dy > FIS.passo ? 6 + dy * 3 : Math.abs(dy) * 2.5); if (v < bv) { bv = v; best = n; } }
    }
    return best;
  }
  // via = [{ x, z, y, t }]: t = come ci si arriva ('cammina', 'giu', 'salto', 'scala')
  function percorso(g, da, a, maxNodi) {
    const st = postoVicino(g, da), fi = postoVicino(g, a); if (st < 0 || fi < 0) return null;
    if (st === fi) return [{ x: a.x, z: a.z, y: g.ny[fi], t: 'cammina' }];
    // memoria riusata tra una ricerca e l'altra (la griglia della Zona Nova ha centinaia di migliaia di posti:
    // creare e riempire quattro array a ogni ricerca costava piu' della ricerca stessa). timbro = "toccato in questa ricerca".
    const N = g.N; let M = g._astar;
    if (!M) M = g._astar = { gs: new Float32Array(N), da0: new Int32Array(N), dt0: new Uint8Array(N), tocco: new Uint32Array(N), chiuso: new Uint32Array(N), timbro: 0, hf: new Float32Array(1024), hk: new Int32Array(1024) };
    if (++M.timbro >= 0xfffffff0) { M.tocco.fill(0); M.chiuso.fill(0); M.timbro = 1; }
    const T = M.timbro, gs = M.gs, da0 = M.da0, dt0 = M.dt0, tocco = M.tocco, chiuso = M.chiuso;
    let n_ = 0;
    const push = (k, f) => {
      if (n_ >= M.hf.length) { const a = new Float32Array(M.hf.length * 2), b = new Int32Array(M.hk.length * 2); a.set(M.hf); b.set(M.hk); M.hf = a; M.hk = b; }
      const hf = M.hf, hk = M.hk; let i = n_++;
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hk[i] = hk[p]; i = p; }
      hf[i] = f; hk[i] = k;
    };
    const pop = () => {
      const hf = M.hf, hk = M.hk, top = hk[0]; n_--;
      if (n_ > 0) { const f = hf[n_], k = hk[n_]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i, fm = f; if (l < n_ && hf[l] < fm) { m = l; fm = hf[l]; } if (r < n_ && hf[r] < fm) m = r; if (m === i) break; hf[i] = hf[m]; hk[i] = hk[m]; i = m; } hf[i] = f; hk[i] = k; }
      return top;
    };
    const vale = k => tocco[k] === T ? gs[k] : Infinity;
    const hx = g.nx[fi], hz = g.nz[fi], hy = g.ny[fi], h = k => { const dx = Math.abs(g.nx[k] - hx) / g.passo, dz = Math.abs(g.nz[k] - hz) / g.passo; return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + Math.abs(g.ny[k] - hy) * 0.5; };
    gs[st] = 0; da0[st] = -1; dt0[st] = 0; tocco[st] = T; push(st, h(st)); let nodi = 0, trovato = false;
    while (n_ > 0) {
      const k = pop(); if (chiuso[k] === T) continue; chiuso[k] = T;
      if (k === fi) { trovato = true; break; }
      if (++nodi > (maxNodi || 60000)) break;
      const gk = gs[k];
      for (let e = g.ep[k]; e < g.ep[k + 1]; e++) { const nk = g.ea[e], c = gk + g.ec[e]; if (c < vale(nk)) { gs[nk] = c; tocco[nk] = T; da0[nk] = k; dt0[nk] = g.et[e]; push(nk, c + h(nk)); } }
    }
    if (!trovato) return null;
    const nodi_ = []; for (let k = fi; k !== -1; k = da0[k]) nodi_.push(k); nodi_.reverse();
    const pt = nodi_.map(k => ({ x: g.nx[k], z: g.nz[k], y: g.ny[k], t: MOSSE[dt0[k]] })); pt[0].t = 'cammina';
    pt[pt.length - 1] = { x: a.x, z: a.z, y: pt[pt.length - 1].y, t: pt[pt.length - 1].t };
    // si tengono solo i punti dove cambia direzione, saltando quelli in linea retta libera sullo stesso piano
    // se il bot non sta proprio sul primo posto, ci passa prima (cosi' non taglia gli spigoli)
    const out = []; let cur = 0;
    if (Math.hypot(da.x - pt[0].x, da.z - pt[0].z) > 0.3 && !lineaLibera(g, { x: da.x, z: da.z, y: pt[0].y }, pt[Math.min(1, pt.length - 1)])) out.push(pt[0]);
    while (cur < pt.length - 1) {
      let nx = cur + 1;
      for (let q = pt.length - 1; q > cur + 1; q--) {
        let piatto = true; for (let r = cur + 1; r <= q; r++) if (pt[r].t !== 'cammina' || Math.abs(pt[r].y - pt[cur].y) > 0.01) { piatto = false; break; }
        if (piatto && lineaLibera(g, pt[cur], pt[q])) { nx = q; break; }
      }
      out.push(pt[nx]); cur = nx;
    }
    return out;
  }
  // in linea retta da a a b sullo stesso piano: ogni punto ha un posto della griglia e c'e' spazio per il corpo intero
  function lineaLibera(g, a, b) {
    const y = a.y || 0, L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / Math.min(0.2, g.passo * 0.45)));
    for (let k = 1; k < n; k++) {
      const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n, [i, j] = cella(g, x, z), c = j * g.W + i; let ok = false;
      for (let q = g.inizio[c]; q < g.inizio[c + 1]; q++) if (Math.abs(g.ny[q] - y) < 0.01) { ok = true; break; }
      if (!ok) return false;
      if (g.vic && !liberoIn(g.vic(x, z), g.AXm, g.AZm, x, z, FIS.r + 0.04, y, FIS.alt)) return false;
    }
    return true;
  }
  /* dove si arriva partendo da certi posti (avanti = seguendo gli archi, indietro = al contrario) */
  function raggiungibili(g, partenze, indietro) {
    const vis = new Uint8Array(g.N), coda = partenze.filter(k => k >= 0); coda.forEach(k => { vis[k] = 1; });
    let inv = null;
    if (indietro) { inv = Array.from({ length: g.N }, () => []); for (let k = 0; k < g.N; k++) for (let e = g.ep[k]; e < g.ep[k + 1]; e++) inv[g.ea[e]].push(k); }
    while (coda.length) { const k = coda.pop(); if (indietro) { for (const q of inv[k]) if (!vis[q]) { vis[q] = 1; coda.push(q); } } else for (let e = g.ep[k]; e < g.ep[k + 1]; e++) { const q = g.ea[e]; if (!vis[q]) { vis[q] = 1; coda.push(q); } } }
    return vis;
  }
  /* un bot segue la via: dove spingere e quando saltare. Restituisce { mx, mz, salta, arrivato } */
  function guida(s, p) {
    if (!p) return { mx: 0, mz: 0, salta: false, arrivato: true };
    const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), dy = (p.y || 0) - s.y;
    if (d < 0.3 && dy < 0.6 && dy > -1.2) return { mx: 0, mz: 0, salta: false, arrivato: true };
    if (d < 0.15) return { mx: 0, mz: 0, salta: false, arrivato: dy > -2 };
    return { mx: dx / d, mz: dz / d, salta: p.t === 'salto' && !s.scala && d < (dy > FIS.passo ? 1.3 : 2.4) && d > 0.35, arrivato: false };
  }

  /* ---------- grado del giocatore (punti esperienza) ---------- */
  const XP = { elimina: 100, testa: 25, assist: 40, conquista: 150, piazza: 200, spegni: 200, vittoria: 500, partita: 200, posto: 60 };
  const GRADI = [
    ['Recluta', 0], ['Soldato', 1000], ['Caporale', 3000], ['Sergente', 6500], ['Maresciallo', 11000], ['Tenente', 17000],
    ['Capitano', 25000], ['Maggiore', 35000], ['Colonnello', 48000], ['Generale della Cometa', 65000]
  ];
  function grado(xp) {
    let i = 0; while (i + 1 < GRADI.length && xp >= GRADI[i + 1][1]) i++;
    const prossimo = GRADI[i + 1] ? GRADI[i + 1][1] : null;
    return { n: i + 1, nome: GRADI[i][0], xp, da: GRADI[i][1], a: prossimo, k: prossimo ? (xp - GRADI[i][1]) / (prossimo - GRADI[i][1]) : 1 };
  }

  /* ---------- premio in Starlight (per B.Eco.premioGioco) ----------
     o = { modo, vinto, pareggio, posto, giocatori, online }: da 0.6 (partecipazione) a 1.6 (vittoria in Ultima Luce) */
  function premio(o) {
    let k;
    if (o.modo === 'ultima') { const n = o.giocatori || 16, p = o.posto || n; k = p === 1 ? 1.6 : p <= 3 ? 1.2 : p <= n / 2 ? 0.9 : 0.6; }
    else k = o.vinto ? 1.4 : o.pareggio ? 0.9 : 0.6;
    return +(k * (o.online ? 1.2 : 1)).toFixed(2);
  }

  /* ---------- bot: livelli ---------- */
  const LIVELLI = [
    { nome: 'Recluta', reaz: 0.75, err: 0.075, segue: 3.5, vel: 0.82, vista: 34, fuoco: 0.55 },
    { nome: 'Veterano', reaz: 0.42, err: 0.045, segue: 6, vel: 0.92, vista: 45, fuoco: 0.75 },
    { nome: 'Élite', reaz: 0.24, err: 0.026, segue: 9, vel: 1, vista: 60, fuoco: 0.95 }
  ];

  B.FronteRegole = {
    caso, SQUADRE, ARMI, PRIMARIE, SECONDARIE, secondaria, TESTA, VITA, RIGENERA, CALCIO, danno, CLASSI, armiClasse, statistiche, colpiPer, RARITA, SERIE, serieNuove,
    MODALITA, ORDINE, limiteScontro, esitoScontro, DOMINIO, aggLampione, puntiDominio, esitoDominio,
    SIGILLO, attaccaNelRound, esitoSigillo, fineSigillo,
    MAPPE, ELENCO_MAPPE, rinascite, strutture, ULTIMA, mappaUltima, bottinoUltima, partenzeUltima, cerchiZona, zona, fuoriZona,
    liberoIn, ostacolo, colpisceSoldato, colpo, vista, direzione, SAGOMA, griglia, cella, percorso, lineaLibera, postoVicino, raggiungibili, guida,
    FIS, suolo, soffitto, dentro, scalette, scalaVicina, passoFisico, muovi3, gradini, limiti,
    XP, GRADI, grado, premio, LIVELLI
  };
})();
