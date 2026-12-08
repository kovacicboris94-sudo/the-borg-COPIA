/* =====================================================================
   THE BORG - ZONA NOVA: le regole del battle royale futuristico (dicembre 2026).
   Gira sul motore del Fronte della Cometa (fisica, bot, armi, effetti, comandi):
   qui ci sono solo le cose sue, tutte calcolate da un seme (stesso seme = stessa
   partita su ogni telefono) e provate in test/nova.test.mjs.
   - la colonia: un pianeta con otto zone (spazioporto, cupole, torre radar,
     quartiere neon, reattore, cristalli, serre sospese, trivella), pedane che
     lanciano in alto e teleferiche verso tetti e piattaforme;
   - la nave che attraversa la mappa: da li' ci si lancia e si plana;
   - l'anello di energia che si stringe in cinque fasi;
   - il bottino a livelli (comune, raro, epico, leggendario), scudi a livelli,
     celle per ricaricare lo scudo, kit medici, granate a impulsi;
   - le squadre (da soli, in due o in tre) e le armi a energia, con nomi nostri.
   Niente nomi, personaggi, poteri, armi o mappe di altri giochi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {}, RG = B.FronteRegole;
  if (!RG) return;
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), f1 = v => +v.toFixed(1);

  /* ---------- numeri della partita ---------- */
  const NOVA = {
    A: 210,                     // la mappa va da -210 a +210 metri (420 m di lato: c'e' posto per 100 giocatori)
    giocatori: 100,             // 100 da soli, 50 coppie, 33 squadre da tre, 25 squadre da quattro
    // le zone: il Reattore al centro e due anelli di zone intorno (n zone, distanza dal centro)
    anelli: [{ n: 8, d0: 82, d1: 96 }, { n: 10, d0: 158, d1: 172 }],
    nave: { y: 115, vel: 30 },   // quota e velocita' della nave (m, m/s)
    caduta: { lenta: 9, tuffo: 22, plana: 16, tuffoVel: 7 },   // planando: discesa lenta e avanti veloce; in picchiata: giu' veloce
    pedana: { vy: 15, avanti: 9, r: 1.1 },                      // la pedana spinge in alto e un po' avanti
    teleferica: { vel: 15, presa: 1.6, cavo: 2.4 },             // m/s lungo il cavo, distanza per agganciarsi, altezza del cavo sui piedi
    // l'anello: partite da 15-20 minuti come nei veri battle royale (prima finiva tutto in 9 minuti e si moriva in un minuto)
    fasi: [
      { attesa: 180, chiude: 110, r: 150, danno: 2 },
      { attesa: 130, chiude: 90, r: 96, danno: 3 },
      { attesa: 100, chiude: 70, r: 58, danno: 5 },
      { attesa: 80, chiude: 55, r: 32, danno: 8 },
      { attesa: 60, chiude: 45, r: 15, danno: 12 },
      { attesa: 45, chiude: 40, r: 0, danno: 16 }
    ],
    r0: 300,
    scudi: [0, 50, 75, 100],    // livello dello scudo (0 = niente): punti di scudo
    cella: 25, kit: 50,          // una cella ricarica 25 di scudo, un kit medico 50 di vita
    // lo zaino delle cure: celle e kit si tengono (fino a 4) e si usano col tasto Cura, fermi qualche secondo
    zaino: { cella: 4, kit: 4 }, tempoCura: { cella: 2.5, kit: 4.5 },
    vitaTot: 100
  };
  const SQUADRE_N = [
    { id: 1, nome: 'Da solo' }, { id: 2, nome: 'In coppia' }, { id: 3, nome: 'Squadra da tre' }, { id: 4, nome: 'Squadra da quattro' }
  ];
  // quanti giocatori in partita con squadre da 'dim' (squadre tutte piene: con le squadre da tre sono 99)
  const giocatoriPer = dim => Math.floor(NOVA.giocatori / Math.max(1, dim)) * Math.max(1, dim);
  // i punti cardinali per dare il nome alle zone (Spazioporto Nord, Cupole Sud-Est...)
  const SETTORI = ['Est', 'Nord-Est', 'Nord', 'Nord-Ovest', 'Ovest', 'Sud-Ovest', 'Sud', 'Sud-Est'];   // da est, in senso antiorario (il nord e' -z)
  // colori delle squadre (la mia e' sempre azzurra nel radar)
  const COLORI = ['#3fe0ff', '#ff4fd8', '#ffd23f', '#7dff6a', '#ff8a3d', '#a98bff', '#ff5a6a', '#4fffc0', '#ffffff'];

  /* ---------- le armi a energia: nomi nostri, numeri tarati come le armi del Fronte ----------
     scia = colore del colpo (r, g, b). nova: true = non compaiono nell'armeria del Fronte. */
  const S_ = (colpi, cadenza, peso, lunghezza, nota) => ({ paese: 'Officine della Colonia', anno: 2187, calibro: 'cella a impulsi', colpi, cadenza, peso, lunghezza, nota });
  const ARMI_N = {
    lancia: { nome: 'Lancia Ionica', tipo: 'Fucile a impulsi', ruolo: 'primaria', danno: 15, min: 11, vicino: 28, lontano: 65, cd: 0.08, cap: 28, ris: 140, tRic: 2.0, disp: 0.03, dispMira: 0.005, rinc: 0.014, zoom: 1.5, vel: 1, suono: 'impulso', scia: [0.35, 0.95, 1],
      scheda: S_(28, '750 impulsi/min', '3,2 kg', '86 cm', 'Il fucile per tutto: preciso, stabile, sempre giusto') },
    falce: { nome: 'Falce', tipo: 'Fucile a raffica', ruolo: 'primaria', danno: 18, min: 14, vicino: 38, lontano: 85, raffica: 3, cd: 0.06, pausa: 0.32, cap: 27, ris: 108, tRic: 2.2, disp: 0.03, dispMira: 0.003, rinc: 0.012, zoom: 1.7, vel: 0.97, suono: 'impulso', scia: [0.78, 0.45, 1],
      scheda: S_(27, 'raffica da 3', '3,4 kg', '92 cm', 'Tre impulsi viola: a media distanza non perdona') },
    sciame: { nome: 'Sciame', tipo: 'Mitraglietta', ruolo: 'primaria', danno: 12, min: 7, vicino: 12, lontano: 30, cd: 0.055, cap: 32, ris: 160, tRic: 1.6, disp: 0.038, dispMira: 0.013, rinc: 0.009, zoom: 1.3, vel: 1.1, suono: 'sciame', scia: [0.55, 1, 0.35],
      scheda: S_(32, '1090 impulsi/min', '2,4 kg', '58 cm', 'Velocissima: svuota lo scudo prima che tu te ne accorga') },
    ronzio: { nome: 'Ronzio', tipo: 'Mitraglietta pesante', ruolo: 'primaria', danno: 15, min: 8, vicino: 15, lontano: 34, cd: 0.085, cap: 30, ris: 150, tRic: 1.9, disp: 0.034, dispMira: 0.011, rinc: 0.011, zoom: 1.3, vel: 1.06, suono: 'impulso', scia: [1, 0.85, 0.3],
      scheda: S_(30, '700 impulsi/min', '2,9 kg', '64 cm', 'Piu\' lenta della Sciame, ma ogni colpo pesa') },
    frattura: { nome: 'Frattura', tipo: 'Fucile al plasma', ruolo: 'primaria', danno: 10, min: 0, vicino: 7, lontano: 17, pallini: 8, cono: 0.075, cd: 0.62, cap: 6, ris: 36, tRic: 2.6, disp: 0.03, dispMira: 0.02, rinc: 0.06, zoom: 1.2, vel: 1.02, suono: 'plasma', scia: [1, 0.55, 0.2],
      scheda: S_(6, 'una scarica ogni 0,6 s', '3,7 kg', '84 cm', 'Otto schegge di plasma: da vicino non si sbaglia') },
    cometa: { nome: 'Ago Cometa', tipo: 'Fucile da tiratore', ruolo: 'primaria', danno: 30, min: 26, vicino: 50, lontano: 150, cd: 0.32, cap: 12, ris: 48, tRic: 2.4, disp: 0.07, dispMira: 0.001, rinc: 0.035, zoom: 2.6, vel: 0.96, suono: 'impulso', scia: [0.8, 0.95, 1],
      scheda: S_(12, 'semiautomatico', '4,0 kg', '108 cm', 'Colpi lunghi e svelti: il ponte tra fucile e cecchino') },
    rotaia: { nome: 'Rotaia', tipo: 'Fucile a rotaia', ruolo: 'primaria', danno: 115, min: 105, vicino: 90, lontano: 250, cd: 1.4, cap: 4, ris: 20, tRic: 3.0, disp: 0.13, dispMira: 0, rinc: 0.1, zoom: 5, vel: 0.88, suono: 'rotaia', scia: [1, 0.35, 0.75], forte: true,
      scheda: S_(4, 'una carica ogni 1,4 s', '6,1 kg', '128 cm', 'Un colpo alla testa spegne chiunque, a ogni distanza') },
    maglio: { nome: 'Maglio', tipo: 'Mitragliatrice a energia', ruolo: 'primaria', danno: 14, min: 12, vicino: 30, lontano: 70, cd: 0.075, cap: 80, ris: 160, tRic: 4.6, disp: 0.048, dispMira: 0.012, rinc: 0.014, zoom: 1.4, vel: 0.86, suono: 'pesanteN', scia: [1, 0.7, 0.2],
      scheda: S_(80, '800 impulsi/min', '8,2 kg', '112 cm', 'Ottanta impulsi senza fermarsi: per tenere a bada una squadra') },
    scintilla: { nome: 'Scintilla', tipo: 'Pistola a impulsi', ruolo: 'secondaria', danno: 13, min: 8, vicino: 14, lontano: 34, cd: 0.12, cap: 16, ris: 96, tRic: 1.3, disp: 0.03, dispMira: 0.01, rinc: 0.022, zoom: 1.25, vel: 1.06, suono: 'sciame', scia: [0.4, 0.9, 1],
      scheda: S_(16, 'semiautomatica', '0,9 kg', '21 cm', 'Leggera e pronta: con questa si atterra') },
    bobina: { nome: 'Bobina', tipo: 'Revolver a carica', ruolo: 'secondaria', danno: 34, min: 20, vicino: 15, lontano: 42, cd: 0.42, cap: 6, ris: 36, tRic: 2.4, disp: 0.028, dispMira: 0.007, rinc: 0.06, zoom: 1.3, vel: 1.03, suono: 'bobina', scia: [1, 0.45, 0.35],
      scheda: S_(6, 'una carica ogni 0,4 s', '1,3 kg', '27 cm', 'Due colpi pieni e il nemico e\' senza scudo') }
  };
  // la modalita' (non sta nel menu del Fronte: Zona Nova ha il suo ingresso e il suo menu)
  RG.MODALITA.nova = { id: 'nova', nome: 'Zona Nova', corto: 'Zona Nova', icona: '🪐', desc: 'Battle royale a squadre su un pianeta di frontiera: lanciati dalla nave, trova armi e scudi, resta dentro l\'anello. Vince l\'ultima squadra in piedi.', giocatori: NOVA.giocatori, squadre: false };
  // le armi entrano nella tabella del Fronte con il prefisso "n_" (cosi' danno, statistiche e comandi sono gli stessi)
  const ID = k => 'n_' + k;
  Object.keys(ARMI_N).forEach(k => { RG.ARMI[ID(k)] = Object.assign({ nova: true }, ARMI_N[k]); });
  const PRIMARIE = Object.keys(ARMI_N).filter(k => ARMI_N[k].ruolo === 'primaria').map(ID);
  const SECONDARIE = Object.keys(ARMI_N).filter(k => ARMI_N[k].ruolo === 'secondaria').map(ID);
  const TUTTE = PRIMARIE.concat(SECONDARIE);
  // il nome del livello (le rarita' del Fronte: comune, rara, epica, leggendaria) con i colori della Colonia
  const LIVELLI_B = [
    { nome: 'Comune', colore: '#c9d2dc' }, { nome: 'Raro', colore: '#3fa8ff' }, { nome: 'Epico', colore: '#b45cff' }, { nome: 'Leggendario', colore: '#ffb627' }
  ];

  /* ---------- la colonia ---------- */
  const POI = [
    { tipo: 'spazioporto', nome: 'Spazioporto' },
    { tipo: 'cupole', nome: 'Cupole Idroponiche' },
    { tipo: 'radar', nome: 'Torre Radar' },
    { tipo: 'neon', nome: 'Quartiere Neon' },
    { tipo: 'cristalli', nome: 'Cava dei Cristalli' },
    { tipo: 'serre', nome: 'Serre Sospese' },
    { tipo: 'trivella', nome: 'Trivella Profonda' }
  ];
  const distBox = (s, x, z) => { const cx = clamp(x, s.x0, s.x1), cz = clamp(z, s.z0, s.z1); return Math.hypot(x - cx, z - cz); };
  function limiti(s) {
    if (s.t === 'b') { s.x0 = s.x - s.w / 2; s.x1 = s.x + s.w / 2; s.z0 = s.z - s.d / 2; s.z1 = s.z + s.d / 2; }
    else { s.x0 = s.x - s.r; s.x1 = s.x + s.r; s.z0 = s.z - s.r; s.z1 = s.z + s.r; }
    s.y0 = s.y || 0; s.y1 = s.y0 + s.h; return s;
  }
  // due pezzi si toccano in pianta (con un po' di spazio per passare)?
  const tocca = (c, q, gap) => {
    if (c.x1 + gap <= q.x0 || q.x1 + gap <= c.x0 || c.z1 + gap <= q.z0 || q.z1 + gap <= c.z0) return false;
    if (c.t === 'b' && q.t === 'b') return true;
    if (c.t === 'c' && q.t === 'c') return Math.hypot(c.x - q.x, c.z - q.z) < c.r + q.r + gap;
    const box = c.t === 'b' ? c : q, cer = c.t === 'b' ? q : c; return distBox(box, cer.x, cer.z) < cer.r + gap;
  };

  function mappaNova(seme) {
    const R = RG.caso((seme >>> 0) ^ 0x4e0fa1c3), A = NOVA.A, out = [], pads = [], zip = [], zone = [], suolo = [];
    // aggiunge un pezzo se non tocca niente (gap = spazio per passare); libero: true = si aggiunge comunque (pezzi appoggiati sopra altri)
    const prova = (s, gap, libero) => {
      const c = limiti(Object.assign({}, s)); if (c.x0 < -A + 2 || c.x1 > A - 2 || c.z0 < -A + 2 || c.z1 > A - 2) return null;
      if (!libero) for (const q of out) { if (q.y0 > 0.5 || c.y0 > 0.5) continue; if (tocca(c, q, gap)) return null; }
      c.i = out.length; out.push(c); return c;
    };
    const vuoto = (x, z, r) => out.every(q => q.y0 > 0.5 ? true : !tocca(limiti({ t: 'c', x, z, r, h: 1 }), q, 0)) && Math.abs(x) < A - r - 2 && Math.abs(z) < A - r - 2;
    const pad = (x, z, verso) => { if (vuoto(x, z, NOVA.pedana.r + 0.4) && pads.every(p => Math.hypot(p.x - x, p.z - z) > 6)) { pads.push({ x: f1(x), z: f1(z), verso: verso === undefined ? +(R() * PI * 2).toFixed(2) : verso }); return true; } return false; };
    // teleferica: da un punto a terra libero (a) fino alla cima di un pezzo (b): ci si aggancia da tutti e due i capi
    const fune = (ax, az, b, by) => { if (!vuoto(ax, az, 0.9)) return false; zip.push({ a: { x: f1(ax), y: 0, z: f1(az) }, b: { x: f1(b.x), y: +by.toFixed(2), z: f1(b.z) } }); return true; };
    // una fune che arriva sul bordo di un tetto (b = punto sul tetto, appena dentro)
    const funeTetto = (s, ang, dist) => {
      const cx = s.x, cz = s.z, ex = Math.cos(ang), ez = Math.sin(ang);
      const rb = s.t === 'b' ? Math.min(s.w, s.d) / 2 - 0.8 : s.r - 0.8, bx = cx + ex * Math.max(0.3, rb), bz = cz + ez * Math.max(0.3, rb);
      for (let k = 0; k < 6; k++) { const d = dist + k * 2; if (fune(cx + ex * d, cz + ez * d, { x: bx, z: bz }, s.y1)) return true; }
      return false;
    };

    // le zone: il Reattore al centro e due anelli di zone intorno; ogni tipo di zona torna piu' volte, col nome del suo lato della mappa
    zone.push({ tipo: 'reattore', nome: 'Reattore Centrale', x: f1((R() - 0.5) * 10), z: f1((R() - 0.5) * 10), r: 20 });
    let mazzo = [];
    NOVA.anelli.forEach((an, ia) => {
      const giro = R() * PI * 2;
      for (let i = 0; i < an.n; i++) {
        if (!mazzo.length) mazzo = POI.slice().sort(() => R() - 0.5);
        const p = mazzo.pop(), a = giro + i / an.n * PI * 2 + (R() - 0.5) * 0.3, d = an.d0 + R() * (an.d1 - an.d0), x = f1(Math.cos(a) * d), z = f1(Math.sin(a) * d);
        const sett = SETTORI[((Math.round(Math.atan2(-z, x) / (PI / 4)) % 8) + 8) % 8];
        let nome = p.nome + ' ' + sett; if (zone.some(q => q.nome === nome)) nome += ia ? ' Esterno' : ' Interno';
        let k = 2; while (zone.some(q => q.nome === nome)) nome = p.nome + ' ' + sett + ' ' + k++;
        zone.push({ tipo: p.tipo, nome, titolo: p.nome, lato: nome.slice(p.nome.length + 1), x, z, r: 18, anello: ia + 1 });
      }
    });
    const intorno = (c, d0, d1) => { const a = R() * PI * 2, d = d0 + R() * (d1 - d0); return [c.x + Math.cos(a) * d, c.z + Math.sin(a) * d]; };

    zone.forEach(c => {
      if (c.tipo === 'reattore') {
        suolo.push({ x0: c.x - 17, x1: c.x + 17, z0: c.z - 17, z1: c.z + 17, c: 'g', sim: false });
        const re = prova({ t: 'c', tipo: 'reattore', x: c.x, z: c.z, r: 5.5, h: 9 }, 2);
        for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; prova({ t: 'c', tipo: 'serbatoio', x: f1(c.x + Math.cos(a) * 11), z: f1(c.z + Math.sin(a) * 11), r: 1.5, h: 5.5 }, 1.6); }
        for (let k = 0; k < 4; k++) { const a = k * PI / 2; const lx = k % 2 === 0; prova({ t: 'b', tipo: 'barriera', x: f1(c.x + Math.cos(a) * 15), z: f1(c.z + Math.sin(a) * 15), w: lx ? 0.7 : 5, d: lx ? 5 : 0.7, h: 1.15 }, 1.6); }
        for (let k = 0; k < 3; k++) { const [x, z] = intorno(c, 7.5, 16); prova({ t: 'b', tipo: 'macchinario', x: f1(x), z: f1(z), w: 2.4, d: 1.6, h: 1.9 }, 1.5); }
        if (re) funeTetto(re, R() * PI * 2, 13);
        pad(c.x + 8.2, c.z - 7.8);
      } else if (c.tipo === 'spazioporto') {
        suolo.push({ x0: c.x - 18, x1: c.x + 18, z0: c.z - 15, z1: c.z + 15, c: 'g', sim: false });
        const lx = R() < 0.5, hg = prova({ t: 'b', tipo: 'hangar', x: c.x, z: c.z, w: lx ? 16 : 11, d: lx ? 11 : 16, h: 7.5 }, 2);
        const tr = prova({ t: 'b', tipo: 'torre_controllo', x: f1(c.x + (lx ? 0 : 10.5)), z: f1(c.z + (lx ? 10 : 0)), w: 4, d: 4, h: 13 }, 2);
        // la navetta da sbarco parcheggiata sulla pista (modellata in Blender): l'ingombro e' la fusoliera, sotto le ali si passa
        for (let g = 0; g < 24; g++) { const [x, z] = intorno(c, 9, 14), gira = R() < 0.5; if (prova({ t: 'b', tipo: 'navetta', x: f1(x), z: f1(z), w: gira ? 12 : 3.6, d: gira ? 3.6 : 12, h: 4.2, verso: gira ? (R() < 0.5 ? 1 : 3) : (R() < 0.5 ? 0 : 2) }, 3.5)) break; }
        for (let k = 0, g = 0; k < 7 && g < 60; g++) {
          const [x, z] = intorno(c, 10, 18), lungo = R() < 0.5, cn = prova({ t: 'b', tipo: 'container', x: f1(x), z: f1(z), w: lungo ? 6 : 2.4, d: lungo ? 2.4 : 6, h: 2.6 }, 1.8);
          if (cn) { k++; if (R() < 0.35) prova({ t: 'b', tipo: 'container', x: cn.x, z: cn.z, w: cn.w, d: cn.d, h: 2.6, y: 2.6 }, 0, true); }
        }
        if (tr) funeTetto(tr, R() * PI * 2, 9);
        if (hg) funeTetto(hg, R() * PI * 2, 8);
        pad(c.x - 12, c.z + 12) || pad(c.x + 12, c.z - 12);
      } else if (c.tipo === 'cupole') {
        suolo.push({ x0: c.x - 15, x1: c.x + 15, z0: c.z - 15, z1: c.z + 15, c: 'r', sim: false });
        for (let k = 0, g = 0; k < 4 && g < 40; g++) { const [x, z] = intorno(c, k ? 7 : 0, k ? 13 : 2), r = 3.5 + R() * 2.2; if (prova({ t: 'c', tipo: 'cupola', x: f1(x), z: f1(z), r: +r.toFixed(1), h: +(r * 0.85).toFixed(1) }, 2.2)) k++; }
        for (let k = 0, g = 0; k < 4 && g < 40; g++) { const [x, z] = intorno(c, 6, 16), lx = R() < 0.5; if (prova({ t: 'b', tipo: 'modulo', x: f1(x), z: f1(z), w: lx ? 5 : 3.4, d: lx ? 3.4 : 5, h: 3 }, 1.8)) k++; }
        pad(c.x + 4, c.z + 9) || pad(c.x - 9, c.z - 4);
      } else if (c.tipo === 'radar') {
        suolo.push({ x0: c.x - 14, x1: c.x + 14, z0: c.z - 14, z1: c.z + 14, c: 'g', sim: false });
        const tw = prova({ t: 'b', tipo: 'torre_radar', x: c.x, z: c.z, w: 4, d: 4, h: 17 }, 2);
        for (let k = 0, g = 0; k < 2 && g < 30; g++) { const [x, z] = intorno(c, 8, 13); if (prova({ t: 'c', tipo: 'antenna', x: f1(x), z: f1(z), r: 2.2, h: 4.5 }, 1.8)) k++; }
        for (let k = 0, g = 0; k < 3 && g < 40; g++) { const [x, z] = intorno(c, 7, 15), lx = R() < 0.5; if (prova({ t: 'b', tipo: 'modulo', x: f1(x), z: f1(z), w: lx ? 5 : 3.4, d: lx ? 3.4 : 5, h: 3 }, 1.8)) k++; }
        if (tw) { funeTetto(tw, R() * PI * 2, 11); funeTetto(tw, R() * PI * 2 + PI, 11); }
        pad(c.x + 10, c.z + 3);
      } else if (c.tipo === 'neon') {
        suolo.push({ x0: c.x - 17, x1: c.x + 17, z0: c.z - 17, z1: c.z + 17, c: 'g', sim: false });
        let alto = null;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          if (i === 0 && j === 0) continue;   // in mezzo la piazzetta
          const w = 7 + Math.round(R() * 2), d = 7 + Math.round(R() * 2), h = 6 + Math.round(R() * 7);
          const b = prova({ t: 'b', tipo: 'grattacielo', x: f1(c.x + i * 11.5), z: f1(c.z + j * 11.5), w, d, h, insegna: Math.floor(R() * 9) }, 2.5);
          if (b && (!alto || b.h > alto.h)) alto = b;
        }
        prova({ t: 'b', tipo: 'cartellone', x: c.x, z: f1(c.z + 3.2), w: 3.6, d: 0.3, h: 3.4 }, 1.2);
        if (alto) funeTetto(alto, Math.atan2(c.z - alto.z, c.x - alto.x), 5);
        pad(c.x - 2.5, c.z - 2.5);
      } else if (c.tipo === 'cristalli') {
        suolo.push({ x0: c.x - 16, x1: c.x + 16, z0: c.z - 16, z1: c.z + 16, c: 'r', sim: false });
        for (let k = 0, g = 0; k < 14 && g < 120; g++) { const [x, z] = intorno(c, 0, 16), grosso = R() < 0.35; if (prova({ t: 'c', tipo: 'cristallo', x: f1(x), z: f1(z), r: +(grosso ? 1.1 + R() * 0.7 : 0.5 + R() * 0.4).toFixed(2), h: +(grosso ? 3 + R() * 2.5 : 1.4 + R()).toFixed(1) }, 1.5)) k++; }
        for (let k = 0, g = 0; k < 6 && g < 60; g++) { const [x, z] = intorno(c, 4, 17), r = 1.4 + R() * 1.8; if (prova({ t: 'c', tipo: 'roccia', x: f1(x), z: f1(z), r: +r.toFixed(2), h: +(1.2 + R() * 2.4).toFixed(1) }, 1.5)) k++; }
        pad(c.x, c.z) || pad(c.x + 5, c.z + 5);
      } else if (c.tipo === 'serre') {
        suolo.push({ x0: c.x - 15, x1: c.x + 15, z0: c.z - 15, z1: c.z + 15, c: 'r', sim: false });
        // due piattaforme alte 5 m sui piloni: ci si sale con la pedana o la teleferica; sopra, le serre di vetro
        [-1, 1].forEach(sg => {
          const x = f1(c.x + sg * 6.5), z = f1(c.z + sg * 2.5), W = 9, D = 9, Y = 5;
          if (!vuoto(x, z, 6.8)) return;
          const pi = prova({ t: 'b', tipo: 'piattaforma', x, z, w: W, d: D, h: 0.4, y: Y }, 0, true);
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => prova({ t: 'c', tipo: 'pilone', x: f1(x + q[0] * (W / 2 - 0.6)), z: f1(z + q[1] * (D / 2 - 0.6)), r: 0.35, h: Y }, 0, true));
          prova({ t: 'b', tipo: 'serra', x, z: f1(z + sg * 1.6), w: 5, d: 3, h: 2.6, y: Y + 0.4 }, 0, true);
          [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach((q, k) => { if (k === (sg < 0 ? 3 : 2)) return; prova({ t: 'b', tipo: 'ringhiera_n', x: f1(x + q[0] * (W / 2 - 0.05)), z: f1(z + q[1] * (D / 2 - 0.05)), w: q[0] ? 0.1 : W, d: q[0] ? D : 0.1, h: 1.0, y: Y + 0.4, passa: true }, 0, true); });
          funeTetto(pi, sg < 0 ? PI : 0, 7) || funeTetto(pi, PI / 2, 8);
          pad(x + sg * 6.6, z, sg < 0 ? PI / 2 : -PI / 2);   // proprio accanto al lato aperto
        });
      } else if (c.tipo === 'trivella') {
        suolo.push({ x0: c.x - 15, x1: c.x + 15, z0: c.z - 15, z1: c.z + 15, c: 'g', sim: false });
        const tv = prova({ t: 'c', tipo: 'trivella', x: c.x, z: c.z, r: 2.4, h: 14 }, 2);
        for (let k = 0, g = 0; k < 4 && g < 50; g++) { const [x, z] = intorno(c, 7, 15), lungo = R() < 0.5; if (prova({ t: 'b', tipo: 'container', x: f1(x), z: f1(z), w: lungo ? 6 : 2.4, d: lungo ? 2.4 : 6, h: 2.6 }, 1.8)) k++; }
        for (let k = 0, g = 0; k < 2 && g < 30; g++) { const [x, z] = intorno(c, 6, 13), lx = R() < 0.5; if (prova({ t: 'b', tipo: 'modulo', x: f1(x), z: f1(z), w: lx ? 5 : 3.4, d: lx ? 3.4 : 5, h: 3 }, 1.8)) k++; }
        if (tv) funeTetto(tv, R() * PI * 2, 9);
        pad(c.x - 8, c.z + 8);
      }
    });
    // strade di servizio: dal Reattore a ogni zona, con i lampioni ai lati (i rover sono parcheggiati lungo la strada)
    const strade = [];
    zone.slice(1).forEach(c => {
      const c0 = c.anello === 1 ? zone[0] : zone.filter(q => q.anello === c.anello - 1).sort((p, q) => Math.hypot(p.x - c.x, p.z - c.z) - Math.hypot(q.x - c.x, q.z - c.z))[0];
      const dx = c.x - c0.x, dz = c.z - c0.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, r0 = c0.tipo === 'reattore' ? 17.5 : 15;
      const a = { x: f1(c0.x + ux * r0), z: f1(c0.z + uz * r0) }, b = { x: f1(c.x - ux * 15), z: f1(c.z - uz * 15) };
      strade.push({ a, b, w: 5 });
      const lun = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 6, k = 0; d < lun - 3; d += 13, k++) { const sg = k % 2 ? 1 : -1; prova({ t: 'c', tipo: 'lampione', x: f1(a.x + ux * d - uz * sg * 3.3), z: f1(a.z + uz * d + ux * sg * 3.3), r: 0.22, h: 4.6, verso: +Math.atan2(-uz * sg, ux * sg).toFixed(2) }, 0.5); }
      if (R() < 0.7) { const d = lun * (0.3 + R() * 0.4), sg = R() < 0.5 ? 1 : -1, x = a.x + ux * d - uz * sg * 5.2, z = a.z + uz * d + ux * sg * 5.2, lungoX = Math.abs(ux) > Math.abs(uz);
        prova({ t: 'b', tipo: 'rover', x: f1(x), z: f1(z), w: lungoX ? 4 : 2.2, d: lungoX ? 2.2 : 4, h: 2.1, verso: (lungoX ? 1 : 0) + (R() < 0.5 ? 2 : 0) }, 1.6); }
    });
    const suStrada = (x, z, m) => strade.some(st => { const ex = st.b.x - st.a.x, ez = st.b.z - st.a.z, L2 = ex * ex + ez * ez, t = clamp(((x - st.a.x) * ex + (z - st.a.z) * ez) / L2, 0, 1); return Math.hypot(st.a.x + ex * t - x, st.a.z + ez * t - z) < st.w / 2 + m; });
    // tra le zone: rocce, barriere e casse per ripararsi
    const KA = (A / 90) * (A / 90);   // quanto e' piu' grande della prima colonia (90 m): coperture, pedane e bottino in proporzione
    // formazioni di roccia: guglie alte in campo aperto, si vedono da lontano (punti di riferimento, ripari per chi attraversa)
    for (let f = 0, g = 0, nF = Math.round(12 * A / 210); f < nF && g < 600; g++) {
      const x = (R() * 2 - 1) * (A - 20), z = (R() * 2 - 1) * (A - 20);
      if (zone.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 16) || suStrada(x, z, 10) || out.some(q => q.tipo === 'roccia' && q.r > 3 && Math.hypot(q.x - x, q.z - z) < 45)) continue;
      const r = +(3.4 + R() * 2.6).toFixed(2); if (!prova({ t: 'c', tipo: 'roccia', x: f1(x), z: f1(z), r, h: +(7 + R() * 8).toFixed(1) }, 2)) continue;
      f++;
      for (let k = 0, n = 3 + Math.floor(R() * 3), gg = 0; k < n && gg < 30; gg++) { const a = R() * PI * 2, d = r + 2.5 + R() * 5, rr = +(1.2 + R() * 2).toFixed(2); if (prova({ t: 'c', tipo: 'roccia', x: f1(x + Math.cos(a) * d), z: f1(z + Math.sin(a) * d), r: rr, h: +(1.5 + R() * 4.5).toFixed(1) }, 1.6)) k++; }
    }
    for (let i = 0, g = 0, nC = Math.round(95 * KA * 0.85); i < nC && g < nC * 30; g++) {
      const x = (R() * 2 - 1) * (A - 4), z = (R() * 2 - 1) * (A - 4);
      if (zone.some(c => Math.hypot(c.x - x, c.z - z) < c.r - 1) || suStrada(x, z, 2.5)) continue;
      const k = R(); let s;
      if (k < 0.5) { const r = 0.9 + R() * 2.6; s = { t: 'c', tipo: 'roccia', x: f1(x), z: f1(z), r: +r.toFixed(2), h: +(0.9 + R() * 3).toFixed(1) }; }
      else if (k < 0.72) { const lungo = R() < 0.5; s = { t: 'b', tipo: 'barriera', x: f1(x), z: f1(z), w: lungo ? 4 : 0.7, d: lungo ? 0.7 : 4, h: 1.15 }; }
      else if (k < 0.88) s = { t: 'b', tipo: 'cassa_n', x: f1(x), z: f1(z), w: 1.5, d: 1.5, h: 1.3 };
      else s = { t: 'c', tipo: 'cristallo', x: f1(x), z: f1(z), r: +(0.5 + R() * 0.5).toFixed(2), h: +(1.4 + R() * 1.4).toFixed(1) };
      if (prova(s, 1.6)) i++;
    }
    // qualche pedana in campo aperto, per correre verso l'anello
    for (let k = 0, g = 0, nP = Math.round(6 * KA); k < nP && g < nP * 50; g++) { const x = (R() * 2 - 1) * (A - 12), z = (R() * 2 - 1) * (A - 12); if (zone.every(c => Math.hypot(c.x - x, c.z - z) > c.r + 4) && pad(x, z)) k++; }
    return {
      id: 'nova', nome: 'Colonia Nova', desc: 'Un pianeta di frontiera: cupole, torri, cristalli e un reattore', stile: 'nova', piani: true, grande: true, passoGriglia: 1.5,
      AX: A, AZ: A, cielo: ['#1c1440', '#ff9a6a'], terra: '#6a5a6e', bordo: '#00ff00', colline: [A + 160, A + 330, 70, [0.3, 0.2, 0.34]], lista: out, suolo, zone, pads, zip, strade, seme
    };
  }
  const NOMI_ZONE = ['Reattore Centrale'].concat(POI.map(p => p.nome));

  /* ---------- la nave: una linea dritta sopra la mappa ---------- */
  function rotta(seme) {
    const R = RG.caso((seme >>> 0) ^ 0x2c1b3f77), a = R() * PI * 2, A = NOVA.A, off = (R() - 0.5) * A * 0.2;
    const nx = Math.cos(a), nz = Math.sin(a), px = -nz * off, pz = nx * off, L = A * 1.35;
    const da = { x: +(px - nx * L).toFixed(1), z: +(pz - nz * L).toFixed(1) }, a_ = { x: +(px + nx * L).toFixed(1), z: +(pz + nz * L).toFixed(1) };
    return { da, a: a_, y: NOVA.nave.y, durata: Math.hypot(a_.x - da.x, a_.z - da.z) / NOVA.nave.vel, yaw: Math.atan2(nx, nz) };
  }
  // dove e' la nave al tempo t (0..durata)
  function naveA(r, t) { const k = clamp(t / r.durata, 0, 1); return { x: r.da.x + (r.a.x - r.da.x) * k, z: r.da.z + (r.a.z - r.da.z) * k, y: r.y, k }; }
  // quando passa piu' vicina a un punto (per i bot: il momento giusto per lanciarsi verso la zona scelta)
  function tempoVicino(r, x, z) {
    const dx = r.a.x - r.da.x, dz = r.a.z - r.da.z, L2 = dx * dx + dz * dz, k = clamp(((x - r.da.x) * dx + (z - r.da.z) * dz) / L2, 0.04, 0.96);
    return k * r.durata;
  }

  /* ---------- l'anello di energia ---------- */
  function cerchi(mp) {
    const R = RG.caso((mp.seme >>> 0) ^ 0x6b43a9b5), out = [{ x: 0, z: 0, r: NOVA.r0 }];
    NOVA.fasi.forEach(f => {
      const p = out[out.length - 1], spazio = Math.max(0, p.r - f.r), a = R() * PI * 2, d = R() * spazio * 0.75;
      let x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      x = clamp(x, -mp.AX + f.r * 0.6 + 4, mp.AX - f.r * 0.6 - 4); z = clamp(z, -mp.AZ + f.r * 0.6 + 4, mp.AZ - f.r * 0.6 - 4);
      if (Math.hypot(x - p.x, z - p.z) > spazio) { x = p.x; z = p.z; }
      out.push({ x: +x.toFixed(2), z: +z.toFixed(2), r: f.r });
    });
    return out;
  }
  function zona(cc, t) {
    let t0 = 0; const F = NOVA.fasi;
    for (let i = 0; i < F.length; i++) {
      const f = F[i], a = cc[i], b = cc[i + 1];
      if (t < t0 + f.attesa) return { x: a.x, z: a.z, r: a.r, fase: i, prossima: b, tra: t0 + f.attesa - t, chiude: false, danno: i ? F[i - 1].danno : 1 };
      t0 += f.attesa;
      if (t < t0 + f.chiude) { const k = (t - t0) / f.chiude; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, r: a.r + (b.r - a.r) * k, fase: i, prossima: b, tra: t0 + f.chiude - t, chiude: true, danno: f.danno }; }
      t0 += f.chiude;
    }
    const u = cc[cc.length - 1]; return { x: u.x, z: u.z, r: u.r, fase: F.length, prossima: u, tra: 0, chiude: false, danno: F[F.length - 1].danno };
  }
  const durataAnello = () => NOVA.fasi.reduce((s, f) => s + f.attesa + f.chiude, 0);

  /* ---------- il bottino: piu' ricco e piu' raro nelle zone, poco in campo aperto ---------- */
  function livello(R, zonaCalda) { const r = R(); return zonaCalda ? (r < 0.3 ? 0 : r < 0.62 ? 1 : r < 0.88 ? 2 : 3) : (r < 0.7 ? 0 : r < 0.94 ? 1 : r < 0.995 ? 2 : 3); }
  function bottino(mp) {
    const R = RG.caso((mp.seme >>> 0) ^ 0x19d3e5a7), out = [], lista = mp.lista;
    const pezzo = (x, z, caldo, y) => {
      const k = R(); let o;
      if (k < 0.42) o = { tipo: 'arma', arma: R() < 0.82 ? PRIMARIE[Math.floor(R() * PRIMARIE.length)] : SECONDARIE[Math.floor(R() * SECONDARIE.length)], rar: livello(R, caldo) };
      else if (k < 0.58) o = { tipo: 'scudo', liv: 1 + Math.min(2, livello(R, caldo)) };
      else if (k < 0.76) o = { tipo: 'cella', n: NOVA.cella };
      else if (k < 0.91) o = { tipo: 'kit', n: NOVA.kit };
      else o = { tipo: 'granata', n: 1 };
      o.id = out.length; o.x = +x.toFixed(1); o.z = +z.toFixed(1); if (y) o.y = y; out.push(o);
    };
    // (si controlla il punto gia' arrotondato come verra' salvato: un oggetto sul bordo di un tetto tondo non deve finire nel vuoto)
    const ok = (x, z, y) => (x = +x.toFixed(1), z = +z.toFixed(1), true) && RG.liberoIn(lista, mp.AX, mp.AZ, x, z, 0.7, y || 0) && RG.suolo(lista, x, z, (y || 0) + 0.05) === (y || 0) && out.every(o => Math.hypot(o.x - x, o.z - z) > 1.6 || Math.abs((o.y || 0) - (y || 0)) > 1);
    mp.zone.forEach(c => { const n = c.tipo === 'reattore' ? 18 : 13; for (let i = 0, g = 0; i < n && g < 300; g++) { const a = R() * PI * 2, d = R() * c.r, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; if (ok(x, z)) { pezzo(x, z, true); i++; } } });
    // sopra le piattaforme e sui tetti con la teleferica: un premio per chi sale
    mp.zip.forEach(f => { for (let g = 0; g < 20; g++) { const x = f.b.x + (R() - 0.5) * 3, z = f.b.z + (R() - 0.5) * 3; if (ok(x, z, f.b.y)) { pezzo(x, z, true, f.b.y); break; } } });
    for (let i = 0, g = 0, nL = Math.round(46 * mp.AX * mp.AX / 8100 * 0.8); i < nL && g < nL * 20; g++) { const x = (R() * 2 - 1) * (mp.AX - 5), z = (R() * 2 - 1) * (mp.AZ - 5); if (ok(x, z)) { pezzo(x, z, false); i++; } }
    return out;
  }

  /* ---------- squadre ---------- */
  // n giocatori in squadre da 'dim': il numero della squadra di ognuno (0, 0, 0, 1, 1, 1, ...)
  const squadre = (n, dim) => Array.from({ length: n }, (_, i) => Math.floor(i / Math.max(1, dim)));
  // quante squadre hanno ancora qualcuno in piedi
  const squadreVive = l => new Set(l.filter(s => s.vivo).map(s => s.team)).size;
  // il posto di una squadra appena eliminata: le squadre ancora vive + 1
  const postoSquadra = l => squadreVive(l) + 1;

  /* ---------- scudo, celle e kit (uguale per me e per i bot) ---------- */
  function prendiScudo(s, liv) {
    const cap = NOVA.scudi[liv] || 0; if (cap <= (s.scudoMax || 0) && s.scudo >= cap) return false;
    if (cap < (s.scudoMax || 0)) return false;   // uno scudo peggiore non si prende
    s.scudoLiv = liv; s.scudoMax = cap; s.scudo = cap; return true;
  }
  // celle e kit vanno nello zaino (fino a 4 per tipo); si usano poi con calma, fermi (vedi cura)
  const zaino = s => s.zaino || (s.zaino = { cella: 0, kit: 0 });
  function prendiCella(s) { const z = zaino(s); if (z.cella >= NOVA.zaino.cella) return false; z.cella++; return true; }
  function prendiKit(s) { const z = zaino(s); if (z.kit >= NOVA.zaino.kit) return false; z.kit++; return true; }
  // cosa curare adesso: prima lo scudo (se c'e' uno scudo da riempire), poi la vita. null = niente da fare
  function curaGiusta(s) {
    const z = zaino(s);
    if (s.scudoMax && s.scudo < s.scudoMax - 1 && z.cella > 0) return 'cella';
    if (s.hp < NOVA.vitaTot - 1 && z.kit > 0) return 'kit';
    return null;
  }
  // fine della cura: l'oggetto si consuma e fa effetto
  function finisciCura(s, tipo) {
    const z = zaino(s); if (!z[tipo]) return false; z[tipo]--;
    if (tipo === 'cella') s.scudo = Math.min(s.scudoMax || 0, s.scudo + NOVA.cella); else s.hp = Math.min(NOVA.vitaTot, s.hp + NOVA.kit);
    return true;
  }

  /* ---------- pedane e teleferiche (le usa il motore per tutti, anche per i bot) ---------- */
  function pedanaSotto(mp, s) { if (!mp.pads) return null; for (const p of mp.pads) if (Math.hypot(s.x - p.x, s.z - p.z) < NOVA.pedana.r && s.y < 0.3) return p; return null; }
  // la teleferica piu' vicina a cui ci si puo' agganciare: { f, da: 'a'|'b' }
  function funeVicina(mp, s) {
    if (!mp.zip) return null; let best = null, bd = NOVA.teleferica.presa;
    mp.zip.forEach(f => ['a', 'b'].forEach(k => { const p = f[k], d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd && Math.abs(s.y - p.y) < 1.2) { bd = d; best = { f, da: k }; } }));
    return best;
  }
  const lunghezzaFune = f => Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y, f.b.z - f.a.z);
  // un passo lungo la fune: k da 0 (partenza) a 1 (arrivo). Restituisce true all'arrivo.
  function passoFune(v, s, dt) {
    const f = v.f, L = lunghezzaFune(f); v.k = Math.min(1, v.k + NOVA.teleferica.vel * dt / L);
    const p0 = f[v.da], p1 = f[v.da === 'a' ? 'b' : 'a'];
    s.x = p0.x + (p1.x - p0.x) * v.k; s.z = p0.z + (p1.z - p0.z) * v.k; s.y = p0.y + (p1.y - p0.y) * v.k;
    return v.k >= 1;
  }

  /* ---------- premio in monete (moltiplicatore della partita, come RG.premio): conta il posto della squadra e un poco le eliminazioni ---------- */
  function premio(o) {
    const n = Math.max(1, o.squadre || 6), p = o.posto || n;
    const k = p === 1 ? 1.6 : p === 2 ? 1.2 : p <= Math.ceil(n / 2) ? 0.9 : 0.6;
    return +(k + Math.min(0.4, (o.elim || 0) * 0.05)).toFixed(2);
  }

  B.FronteNova = {
    NOVA, SQUADRE_N, SETTORI, giocatoriPer, COLORI, ARMI_N, PRIMARIE, SECONDARIE, TUTTE, ID, LIVELLI_B, POI, NOMI_ZONE,
    mappaNova, rotta, naveA, tempoVicino, cerchi, zona, durataAnello, bottino, squadre, squadreVive, postoSquadra,
    prendiScudo, prendiCella, prendiKit, zaino, curaGiusta, finisciCura, pedanaSotto, funeVicina, lunghezzaFune, passoFune, premio
  };
})();
