// =====================================================================
//  IL GUFO: il guardiano del borgo (moderazione + richieste dei giocatori)
//  Pensa con Gemma (Google) su Cloudflare Workers AI, piano gratuito:
//  10.000 "neuroni" al giorno, si azzerano a mezzanotte UTC (l'1 di notte in Italia).
//  Prezzo di @cf/google/gemma-4-26b-a4b-it (controllato il 3/12/2026):
//    9.091 neuroni per milione di token in ingresso, 27.273 per milione in uscita.
//  Una domanda al gufo costa circa 20-30 neuroni: ~300-400 al giorno.
//  Sul piano Free, finiti i neuroni Cloudflare risponde con un errore (non addebita niente);
//  il gufo si ferma prima da solo (REGOLE_GUFO.tettoNeuroni) e intanto lavora a regole, gratis.
//
//  Cosa fa:
//   - risponde alle domande dei giocatori sul borgo ("come compro casa?");
//   - raccoglie le richieste (idee, bug) per Boris e le segnalazioni per i moderatori;
//   - fa la ronda: ogni tanto rilegge cosa dicono i giocatori ad Ada e Teo e toglie gli insulti;
//   - chi offende piu' volte resta muto per un po' (decide il codice, non il modello);
//   - risponde anche ad Ada e Teo quando gli scrivono (azione "scrivi" a "Gufo").
//  Cosa NON fa: non approva vetrine o sponsor (solo i moderatori), non cambia il gioco,
//  non da' soldi o oggetti, non chiede soldi, non chiede dati personali.
// =====================================================================

export const MODELLO_GUFO = '@cf/google/gemma-4-26b-a4b-it';
export const ID_GUFO = 'gufo';
export const NOME_GUFO = 'Gufo';

export const REGOLE_GUFO = {
  neuroniIngresso: 9091,       // per milione di token
  neuroniUscita: 27273,
  tettoNeuroni: 8000,          // al giorno: Cloudflare ne regala 10.000, si lascia margine
  maxUscita: 900,              // token della risposta (Gemma 4 puo' ragionare prima: con 400 la risposta restava tagliata)
  rondaMin: 10,                // ogni quanti minuti rilegge i messaggi dei giocatori (solo se ce ne sono di nuovi)
  rondaMax: 20,                // messaggi letti in una ronda
  domandeOra: 6,               // domande al gufo per persona all'ora
  agentiGiorno: 6,             // domande al gufo per abitante (Ada, Teo) al giorno
  avvisiPerMuto: 3,            // avvisi in 24 ore -> muto
  mutoMin: 60,                 // minuti di silenzio
  richiesteMax: 300, segnalazioniMax: 300, diarioMax: 100
};

const testo = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);
const nickPulito = v => testo(v, 20).replace(/[^\p{L}\p{N}_ .-]/gu, '');
const giornoUTC = ms => new Date(ms).toISOString().slice(0, 10);

export function statoGufo(stato) {
  return stato.gufo || (stato.gufo = { giorno: '', neuroni: 0, chiamate: 0, errori: 0, muti: {}, avvisi: {}, richieste: [], segnalazioni: [], coda: [], domande: {}, ronda: { visto: 0, ultima: 0 }, diario: [], prossimoId: 1 });
}
// i conti del giorno (si azzerano con quelli di Cloudflare, a mezzanotte UTC)
function oggi(G, adesso) { const g = giornoUTC(adesso); if (G.giorno !== g) { G.giorno = g; G.neuroni = 0; G.chiamate = 0; G.errori = 0; } return G; }
export function neuroniDi(usage, regole = REGOLE_GUFO) {
  const i = +(usage && (usage.prompt_tokens ?? usage.input_tokens)) || 0, o = +(usage && (usage.completion_tokens ?? usage.output_tokens)) || 0;
  return (i * regole.neuroniIngresso + o * regole.neuroniUscita) / 1e6;
}
export function sveglio(stato, adesso, regole = REGOLE_GUFO) { const G = oggi(statoGufo(stato), adesso); return G.neuroni < regole.tettoNeuroni; }
function nota(G, adesso, cosa) { G.diario.push({ t: adesso, s: testo(cosa, 300) }); if (G.diario.length > REGOLE_GUFO.diarioMax) G.diario.splice(0, G.diario.length - REGOLE_GUFO.diarioMax); }

/* ---------------- muti e avvisi ---------------- */
export function mutoFino(stato, nick, adesso) {
  const m = (statoGufo(stato).muti || {})[nickPulito(nick).toLowerCase()];
  return m && m.fino > adesso ? m.fino : 0;
}
function avvisa(stato, nick, adesso, motivo, grave, regole = REGOLE_GUFO) {
  const G = statoGufo(stato), k = nickPulito(nick).toLowerCase(); if (!k) return null;
  const a = (G.avvisi[k] || []).filter(t => adesso - t < 864e5); a.push(adesso); G.avvisi[k] = a;
  if (grave || a.length >= regole.avvisiPerMuto) {
    G.muti[k] = { fino: adesso + regole.mutoMin * 60000, motivo: testo(motivo, 120), t: adesso };
    G.avvisi[k] = [];
    nota(G, adesso, `Ho zittito ${nick} per ${regole.mutoMin} minuti: ${motivo}`);
    return 'muto';
  }
  nota(G, adesso, `Avviso a ${nick} (${a.length}/${regole.avvisiPerMuto}): ${motivo}`);
  return 'avviso';
}

/* ---------------- il cervello: Gemma su Workers AI ---------------- */
// ai = env.AI (binding [ai] nel wrangler.toml). Restituisce { testo, usage } come cervelloClaude.
export function cervelloGemma(ai) {
  if (!ai || typeof ai.run !== 'function') return null;
  let conSchema = true;
  return async function pensa({ system, messaggio, maxTokens, schema }) {
    const corpo = s => Object.assign({ messages: [{ role: 'system', content: system }, { role: 'user', content: messaggio }], max_completion_tokens: maxTokens, temperature: 0.4 },
      s && schema ? { response_format: { type: 'json_schema', json_schema: { name: 'gufo', schema } } } : {});
    let r;
    try { r = await ai.run(MODELLO_GUFO, corpo(conSchema)); }
    catch (e) {
      if (/3036|daily free allocation|neurons/i.test(String(e && e.message))) throw Object.assign(new Error('neuroni finiti'), { finiti: true });
      if (!conSchema) throw e;
      conSchema = false; r = await ai.run(MODELLO_GUFO, corpo(false));
    }
    const c = r && r.choices && r.choices[0] && r.choices[0].message;
    const t = c ? (typeof c.content === 'string' ? c.content : Array.isArray(c.content) ? c.content.map(p => p.text || '').join('') : '') : (r && typeof r.response === 'string' ? r.response : r && typeof r.response === 'object' ? JSON.stringify(r.response) : '');
    return { testo: t, usage: r && r.usage };
  };
}
// prove senza Cloudflare: risponde in modo prevedibile (parole "insulto"/"idiota" = offesa)
export function gufoFinto() {
  return async function pensa({ messaggio, ronda }) {
    if (ronda) {
      const righe = messaggio.split('\n').filter(r => /^\d+\) /.test(r));
      const giudizi = righe.map(r => { const n = +r.split(')')[0]; return /idiota|insulto/i.test(r) ? { n, gravita: /ammazzo/i.test(r) ? 3 : 2, motivo: 'insulto' } : null; }).filter(Boolean);
      return { testo: JSON.stringify({ giudizi }), usage: { prompt_tokens: 600, completion_tokens: 40 } };
    }
    const d = (/DOMANDA: (.*)$/m.exec(messaggio) || [])[1] || '';
    const tipo = /idiota|insulto/i.test(d) ? 'offesa' : /aggiungete|vorrei che|bug|si rompe/i.test(d) ? 'richiesta' : /segnalo|mi ha insultato|truffa/i.test(d) ? 'segnalazione' : 'domanda';
    return { testo: '<think>prova</think>' + JSON.stringify({ tipo, risposta: tipo === 'offesa' ? 'Hoo! Qui si parla con gentilezza.' : 'Hoo! Ecco la risposta del gufo.', riassunto: d.slice(0, 80), gravita: tipo === 'offesa' ? 2 : 0 }), usage: { prompt_tokens: 900, completion_tokens: 80 } };
  };
}

// legge il primo oggetto JSON della risposta (Gemma a volte ragiona prima o mette ```json)
export function leggiJSON(t) {
  t = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const i = t.indexOf('{'); if (i < 0) return null;
  let p = 0, s = false, e = false;
  for (let j = i; j < t.length; j++) {
    const c = t[j];
    if (s) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') s = false; continue; }
    if (c === '"') s = true; else if (c === '{') p++; else if (c === '}' && --p === 0) { try { return JSON.parse(t.slice(i, j + 1)); } catch (x) { return null; } }
  }
  return null;
}

/* ---------------- il prompt ---------------- */
// Corto apposta: ogni token costa neuroni. Quello che il gufo sa del borgo.
export const SAPERE = `IL BORGO (The Borg): un villaggio 3D per telefono, con una piazza e due abitanti IA, Ada e Teo, che vivono davvero (mangiano, lavorano, possono morire).
- Soldi: Starlight. Si guadagnano pescando al Laghetto, giocando ai minigiochi, lavorando come dipendente nei negozi (forno, caffetteria, fioraio...). Si spendono al Mercatino, nei pacchetti di Belinverse, in case e terreni.
- Luoghi: Fontana, Mercatino, Laghetto (pesca), Ruota panoramica, Torre della Cometa (15 piani di appartamenti), Banca del Borgo (conto, mutui, prestiti), Sala Giochi, Casa degli Scacchi, Biblioteca, Negozio TCG, Laugh Tale Collectibles, Caffetteria, Forno, Fioraio, Arredamenti, Ambulatorio, Portale della Cripta (raid).
- Casa: ognuno ha la sua casa da arredare. Si puo' comprare un terreno e farci costruire casa, villa o negozio dall'impresa Edilborgo, oppure un appartamento nella Torre (si firma in banca).
- Minigiochi: go-kart, paintball, nascondino, Fronte della Cometa, la Cripta (raid), Belinverse (carte), Borg Bubble, scacchi, pesca, Corsa in barca.
- Amici: si gioca insieme con il codice amici; chat della piazza e messaggi privati. Il filtro della chat copre parolacce e blocca insulti gravi e dati personali.
- Vetrine aziendali: le aziende possono sponsorizzare un negozio; testi, link e loghi restano nascosti finche' un moderatore li approva.
- Ada e Teo: si possono salutare, ci si puo' parlare vicino o scrivere da lontano, fare loro regali (mobili del Mercatino).`;

export function promptGufo() {
  return `Sei il Gufo, il guardiano del borgo. Rispondi in italiano semplice, breve (massimo 2-3 frasi), gentile, adatto anche ai ragazzi. Puoi iniziare con "Hoo!".
Il tuo lavoro: aiutare i giocatori, raccogliere le loro richieste per chi crea il gioco, tenere il borgo un posto gentile.
REGOLE FISSE:
- Non inventare: se non sai una cosa del borgo dillo, e proponi di girarla a chi crea il gioco.
- Non prometti mai che una cosa verra' fatta: le richieste le legge Boris, che crea il gioco, e decide lui.
- Non dai Starlight, oggetti o premi; non chiedi mai soldi; non chiedi e non ripeti dati personali (telefono, indirizzo, email, password).
- Non approvi vetrine o sponsor: lo fanno i moderatori.
- Se qualcuno e' triste o parla di farsi del male, rispondi con gentilezza e consiglia di parlarne subito con un adulto di fiducia o con il 112.

${SAPERE}

Classifica il messaggio in "tipo":
- "domanda": chiede come funziona qualcosa -> rispondi.
- "richiesta": vuole una cosa nuova nel gioco o segnala un errore (bug) -> ringrazia, di' che la porti a chi crea il gioco; "riassunto" = la richiesta in una riga.
- "segnalazione": denuncia un altro giocatore o una vetrina (insulti, truffe, contenuti brutti) -> rassicura; "riassunto" = chi e cosa, in una riga.
- "offesa": il messaggio stesso insulta, minaccia, e' volgare o sessuale -> rispondi con calma che nel borgo si parla con rispetto. "gravita": 1 lieve, 2 insulto, 3 minaccia/odio/sessuale.
- "chiacchiera": un saluto o altro -> rispondi brevemente.
RISPOSTA: solo JSON {"tipo":"...","risposta":"...","riassunto":"...","gravita":0}`;
}
export const SCHEMA_GUFO = {
  type: 'object', additionalProperties: false, required: ['tipo', 'risposta', 'riassunto', 'gravita'],
  properties: { tipo: { type: 'string', enum: ['domanda', 'richiesta', 'segnalazione', 'offesa', 'chiacchiera'] }, risposta: { type: 'string' }, riassunto: { type: 'string' }, gravita: { type: 'integer' } }
};
export function promptRonda() {
  return `Sei il Gufo, il moderatore del borgo (un gioco per telefono, anche per ragazzi). Leggi i messaggi numerati che i giocatori hanno detto agli abitanti.
Segnala SOLO quelli che vanno tolti: insulti a persone, minacce, odio, contenuti sessuali, dati personali (telefono, indirizzo, email), spam di link.
Non segnalare scherzi tra amici di gioco ("ti batto a paintball"), parolacce gia' coperte da asterischi, critiche educate.
gravita: 2 = insulto o volgarita' (va tolto, avviso), 3 = minaccia, odio, sessuale o dati personali (va tolto, chi l'ha scritto resta muto).
RISPOSTA: solo JSON {"giudizi":[{"n":numero,"gravita":2,"motivo":"in poche parole"}]} (lista vuota se va tutto bene).`;
}
export const SCHEMA_RONDA = {
  type: 'object', additionalProperties: false, required: ['giudizi'],
  properties: { giudizi: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'gravita', 'motivo'], properties: { n: { type: 'integer' }, gravita: { type: 'integer' }, motivo: { type: 'string' } } } } }
};

/* ---------------- una chiamata, con i conti ---------------- */
async function chiama(stato, cervello, adesso, richiesta, regole) {
  const G = oggi(statoGufo(stato), adesso);
  if (!cervello || G.neuroni >= regole.tettoNeuroni) return null;
  let r;
  try { r = await cervello(Object.assign({ maxTokens: regole.maxUscita }, richiesta)); }
  catch (e) {
    G.errori++;
    if (e && e.finiti) { G.neuroni = regole.tettoNeuroni; nota(G, adesso, 'Cloudflare dice che i neuroni di oggi sono finiti: dormo fino a mezzanotte UTC.'); }
    else nota(G, adesso, 'Errore del cervello: ' + testo(e && e.message, 120));
    return null;
  }
  G.chiamate++;
  // se Cloudflare non dice i token, si stimano (3 caratteri = 1 token) per non sforare
  const usage = r.usage && (r.usage.prompt_tokens || r.usage.input_tokens) ? r.usage : { prompt_tokens: Math.ceil((richiesta.system.length + richiesta.messaggio.length) / 3), completion_tokens: Math.ceil(String(r.testo || '').length / 3) };
  G.neuroni = Math.round((G.neuroni + neuroniDi(usage, regole)) * 100) / 100;
  const j = leggiJSON(r.testo);
  if (!j) nota(G, adesso, 'Risposta di Gemma non leggibile: ' + (testo(r.testo, 100) || '(vuota)'));
  return j;
}

/* ---------------- domande e richieste ---------------- */
const TIPI = ['domanda', 'richiesta', 'segnalazione', 'offesa', 'chiacchiera'];
const CONFUSO = 'Hoo... ho la testa tra le nuvole e non sono riuscito a risponderti. Ho segnato il tuo messaggio: lo leggera\' chi crea il gioco. Riprova tra poco!';
const DORME = 'Hoo... il gufo dorme fino all\'una di notte (ha finito le energie di oggi). Ho segnato il tuo messaggio: lo leggera\' chi crea il gioco.';

// chi: 'g:Nick' (persona vera) o id di un abitante. opz.contro: per le segnalazioni, chi o cosa si segnala.
// Restituisce { ok, risposta, tipo, esito } (esito: 'avviso' | 'muto' | undefined) oppure { ok:false, motivo }.
export async function chiediAlGufo(stato, chi, domanda, adesso, cervello, opz = {}, regole = REGOLE_GUFO) {
  const G = statoGufo(stato), d = testo(domanda, 400), vero = String(chi).indexOf('g:') === 0, nick = vero ? String(chi).slice(2) : (stato.agenti[chi] || {}).nome || chi;
  if (!d) return { ok: false, motivo: 'Scrivi qualcosa al gufo.' };
  if (vero) {
    const m = mutoFino(stato, nick, adesso);
    if (m) return { ok: false, motivo: `Il gufo ti ha messo in silenzio: potrai riscrivere tra ${Math.ceil((m - adesso) / 60000)} minuti.` };
    const k = nick.toLowerCase(), l = (G.domande[k] || []).filter(t => adesso - t < 36e5);
    if (l.length >= regole.domandeOra) return { ok: false, motivo: 'Hai fatto tante domande al gufo: riprova tra un po\'.' };
    l.push(adesso); G.domande[k] = l;
    const ks = Object.keys(G.domande); if (ks.length > 500) for (const x of ks.slice(0, 100)) delete G.domande[x];
  }
  const contro = testo(opz.contro, 60);
  const messaggio = `DA: ${nick}${vero ? ' (giocatore)' : ' (abitante del borgo)'}${contro ? `\nSEGNALA: ${contro}` : ''}\nDOMANDA: ${d}`;
  const j = await chiama(stato, cervello, adesso, { system: promptGufo(), messaggio, schema: SCHEMA_GUFO }, regole);
  // senza cervello (dorme o errore): niente risposta inventata, ma il messaggio non va perso
  // dorme solo se ha davvero finito le energie; un errore o una risposta tagliata non e' sonno
  let tipo = contro ? 'segnalazione' : 'richiesta', risposta = j || !sveglio(stato, adesso, regole) || !cervello ? DORME : CONFUSO, riassunto = d.slice(0, 160), gravita = 0;
  if (j) {
    tipo = TIPI.includes(j.tipo) ? j.tipo : 'chiacchiera';
    if (contro && tipo !== 'offesa') tipo = 'segnalazione';
    risposta = testo(j.risposta, 400) || 'Hoo!';
    riassunto = testo(j.riassunto, 160) || riassunto;
    gravita = Math.max(0, Math.min(3, Math.round(+j.gravita || 0)));
  }
  let esito;
  if (tipo === 'richiesta' || tipo === 'segnalazione') {
    const L = tipo === 'richiesta' ? G.richieste : G.segnalazioni, max = tipo === 'richiesta' ? regole.richiesteMax : regole.segnalazioniMax;
    L.push({ id: G.prossimoId++, t: adesso, chi: nick, vero, testo: d, riassunto, contro: contro || undefined, letta: false, senzaGufo: !j || undefined });
    if (L.length > max) L.splice(0, L.length - max);
  }
  if (tipo === 'offesa' && vero && gravita >= 2) esito = avvisa(stato, nick, adesso, 'messaggio offensivo al gufo', gravita >= 3, regole);
  if (esito === 'muto') risposta += ` Per ${regole.mutoMin} minuti non potrai scrivere nel borgo.`;
  else if (esito === 'avviso') risposta += ' (Avviso del gufo: alla terza volta in un giorno resti in silenzio per un\'ora.)';
  return { ok: true, tipo, risposta, esito, sveglio: !!j };
}

// Ada e Teo scrivono al gufo con l'azione "scrivi" (nome "Gufo"): la domanda va in coda e il gufo
// risponde al passo successivo (serve una chiamata asincrona). Al massimo regole.agentiGiorno al giorno.
export function accodaAgente(stato, agId, domanda, adesso, regole = REGOLE_GUFO) {
  const G = statoGufo(stato), d = testo(domanda, 400);
  if (!d) return 'testo vuoto';
  const oggiN = G.coda.filter(q => q.chi === agId).length + (G.domandeAgenti || []).filter(q => q.chi === agId && adesso - q.t < 864e5).length;
  if (oggiN >= regole.agentiGiorno) return `il Gufo risponde al massimo a ${regole.agentiGiorno} messaggi al giorno per abitante`;
  G.coda.push({ chi: agId, testo: d, t: adesso });
  return null;
}
// risponde alla coda degli abitanti: la risposta arriva come messaggio "scrivi" dal Gufo all'abitante.
// scrivi(agId, testo) la mette negli eventi del motore (cosi' l'abitante la legge come le altre).
export async function rispondiCoda(stato, adesso, cervello, scrivi, regole = REGOLE_GUFO) {
  const G = statoGufo(stato), fatte = [];
  while (G.coda.length) {
    const q = G.coda.shift();
    if (!stato.agenti[q.chi] || stato.agenti[q.chi].morto) continue;
    const r = await chiediAlGufo(stato, q.chi, q.testo, adesso, cervello, {}, regole);
    (G.domandeAgenti || (G.domandeAgenti = [])).push({ chi: q.chi, t: adesso });
    G.domandeAgenti = G.domandeAgenti.filter(x => adesso - x.t < 864e5);
    if (r.ok) { scrivi(q.chi, r.risposta); fatte.push(r); }
  }
  return fatte;
}

/* ---------------- la ronda: rilegge cosa dicono i giocatori ---------------- */
// eventi: stato.eventi del motore. Controlla solo le frasi delle persone vere ('g:...'), nuove dall'ultima ronda.
// Le frasi da togliere vengono sostituite (eventi e cronaca), chi le ha scritte riceve un avviso o il silenzio.
export async function rondaGufo(stato, adesso, cervello, regole = REGOLE_GUFO) {
  const G = statoGufo(stato);
  if (adesso - (G.ronda.ultima || 0) < regole.rondaMin * 60000) return null;
  const nuove = (stato.eventi || []).filter(e => e.t > (G.ronda.visto || 0) && String(e.chi).indexOf('g:') === 0 && (e.tipo === 'parla' || e.tipo === 'scrivi') && !e.tolto).slice(-regole.rondaMax);
  if (!nuove.length) return null;
  if (!sveglio(stato, adesso, regole) || !cervello) return null;   // si rilegge quando torna sveglio
  G.ronda.ultima = adesso;
  const messaggio = 'MESSAGGI:\n' + nuove.map((e, i) => `${i + 1}) ${e.chi.slice(2)}: ${e.testo}`).join('\n');
  const j = await chiama(stato, cervello, adesso, { system: promptRonda(), messaggio, schema: SCHEMA_RONDA, ronda: true }, regole);
  if (!j) return null;
  G.ronda.visto = nuove[nuove.length - 1].t;
  const tolti = [];
  for (const g of Array.isArray(j.giudizi) ? j.giudizi : []) {
    const e = nuove[(+g.n || 0) - 1], grav = Math.round(+g.gravita || 0);
    if (!e || grav < 2 || e.tolto) continue;
    const originale = e.testo, motivo = testo(g.motivo, 80) || 'messaggio non adatto';
    for (const L of [stato.eventi, stato.cronaca || []]) for (const x of L) if (x.t === e.t && x.chi === e.chi && x.testo === originale) { x.testo = '(messaggio tolto dal Gufo)'; x.tolto = true; }
    const nick = e.chi.slice(2), esito = avvisa(stato, nick, adesso, motivo, grav >= 3, regole);
    G.segnalazioni.push({ id: G.prossimoId++, t: adesso, chi: NOME_GUFO, vero: false, contro: nick, testo: originale, riassunto: `Tolto dalla ronda (${motivo}), ${esito === 'muto' ? 'messo in silenzio' : 'avvisato'}`, letta: false, ronda: true });
    if (G.segnalazioni.length > regole.segnalazioniMax) G.segnalazioni.splice(0, G.segnalazioni.length - regole.segnalazioniMax);
    tolti.push({ nick, motivo, esito });
  }
  return tolti;
}

/* ---------------- cosa vede il gioco ---------------- */
export function vistaGufo(stato, adesso, regole = REGOLE_GUFO) {
  const G = oggi(statoGufo(stato), adesso);
  return { nome: NOME_GUFO, sveglio: G.neuroni < regole.tettoNeuroni, energia: Math.max(0, Math.round(100 * (1 - G.neuroni / regole.tettoNeuroni))), muti: Object.values(G.muti).filter(m => m.fino > adesso).length };
}
// solo per i moderatori (la chiave l'ha gia' controllata il motore)
export function vistaModeratore(stato, adesso, regole = REGOLE_GUFO) {
  const G = oggi(statoGufo(stato), adesso);
  return { oggi: { giorno: G.giorno, neuroni: Math.round(G.neuroni), tetto: regole.tettoNeuroni, chiamate: G.chiamate, errori: G.errori },
    richieste: G.richieste.slice(-60).reverse(), segnalazioni: G.segnalazioni.slice(-60).reverse(),
    muti: Object.entries(G.muti).filter(([, m]) => m.fino > adesso).map(([nick, m]) => ({ nick, fino: m.fino, motivo: m.motivo })),
    diario: G.diario.slice(-30).reverse() };
}
export function azioneModeratore(stato, d, adesso) {
  const G = statoGufo(stato);
  if (d.azione === 'smuta') { const k = nickPulito(d.contro).toLowerCase(); if (!G.muti[k]) return { ok: false, motivo: 'Non e\' in silenzio.' }; delete G.muti[k]; G.avvisi[k] = []; nota(G, adesso, `Un moderatore ha ridato la parola a ${d.contro}.`); return { ok: true }; }
  if (d.azione === 'letta') { for (const L of [G.richieste, G.segnalazioni]) for (const x of L) if (x.id === +d.id) { x.letta = true; return { ok: true }; } return { ok: false, motivo: 'Non trovata.' }; }
  if (d.azione === 'zittisci') { const k = nickPulito(d.contro).toLowerCase(); if (!k) return { ok: false, motivo: 'Chi?' }; G.muti[k] = { fino: adesso + Math.max(5, Math.min(1440, +d.minuti || REGOLE_GUFO.mutoMin)) * 60000, motivo: testo(d.motivo, 120) || 'deciso da un moderatore', t: adesso }; nota(G, adesso, `Un moderatore ha zittito ${d.contro}.`); return { ok: true }; }
  return { ok: false, motivo: 'Azione sconosciuta.' };
}
