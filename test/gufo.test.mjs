// Prove del Gufo, il guardiano del borgo (agenti/gufo.mjs): domande, richieste, segnalazioni,
// ronda di moderazione, silenzi, tetto dei neuroni gratuiti, risposte ad Ada e Teo, pannello dei moderatori.
//   node test/gufo.test.mjs
import assert from 'node:assert/strict';
import { nuovoStato, passo, passoGufo, giocatoreGufo, giocatoreParla, giocatoreRegala, giocatoreTerreno, vistaPubblica, percezione } from '../agenti/motore.mjs';
import { gufoFinto, cervelloGemma, leggiJSON, neuroniDi, sveglio, REGOLE_GUFO, statoGufo, mutoFino, MODELLO_GUFO } from '../agenti/gufo.mjs';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = Date.UTC(2026, 11, 4, 10);
const MOD = 'Boris';
const G = gufoFinto();

// 1) conti: neuroni di Gemma (prezzo del 3/12/2026) e lettura del JSON
ok(Math.abs(neuroniDi({ prompt_tokens: 1e6, completion_tokens: 0 }) - 9091) < 1e-6 && Math.abs(neuroniDi({ prompt_tokens: 0, completion_tokens: 1e6 }) - 27273) < 1e-6, 'neuroni per milione di token');
ok(neuroniDi({ prompt_tokens: 900, completion_tokens: 80 }) < 15, 'una domanda costa pochi neuroni');
ok(leggiJSON('<think>{"no":1}</think>```json\n{"tipo":"domanda","risposta":"a } b"}\n```').risposta === 'a } b', 'JSON dopo il ragionamento e dentro ```');
ok(leggiJSON('niente') === null && leggiJSON('{rotto') === null, 'risposte rotte: null');

// 2) domande, richieste, segnalazioni
const s = nuovoStato(T);
let r = await giocatoreGufo(s, 'Mara', { chiave: 'k-mara', azione: 'chiedi', testo: 'Come si pesca?' }, T, G, MOD);
ok(r.ok && r.tipo === 'domanda' && /Hoo/.test(r.risposta) && r.sveglio, 'risponde a una domanda');
r = await giocatoreGufo(s, 'Mara', { chiave: 'k-mara', azione: 'chiedi', testo: 'Vorrei che aggiungeste i cavalli' }, T + 1, G, MOD);
ok(r.ok && r.tipo === 'richiesta' && s.gufo.richieste.length === 1 && s.gufo.richieste[0].chi === 'Mara', 'la richiesta resta per Boris');
r = await giocatoreGufo(s, 'Mara', { chiave: 'k-mara', azione: 'segnala', contro: 'Pippo', testo: 'mi ha insultato in piazza' }, T + 2, G, MOD);
ok(r.ok && r.tipo === 'segnalazione' && s.gufo.segnalazioni[0].contro === 'Pippo', 'la segnalazione resta per i moderatori');
ok(!(await giocatoreGufo(s, 'Mara', { chiave: 'falsa', azione: 'chiedi', testo: 'ciao' }, T + 3, G, MOD)).ok, 'nessuno si finge Mara');
ok(!(await giocatoreGufo(s, 'Mara', { chiave: 'k-mara', azione: 'chiedi', testo: '   ' }, T + 3, G, MOD)).ok, 'messaggio vuoto: no');
ok(statoGufo(s).neuroni > 0 && statoGufo(s).chiamate === 3, 'i neuroni si contano');

// 3) offese: avviso, al terzo silenzio; chi e' in silenzio non parla ad Ada e Teo e non fa regali
const s2 = nuovoStato(T);
for (let i = 0; i < 2; i++) { r = await giocatoreGufo(s2, 'Pippo', { chiave: 'k-p', azione: 'chiedi', testo: 'sei un idiota' }, T + i, G, MOD); ok(r.ok && r.esito === 'avviso', 'avviso ' + (i + 1)); }
r = await giocatoreGufo(s2, 'Pippo', { chiave: 'k-p', azione: 'chiedi', testo: 'idiota' }, T + 5, G, MOD);
ok(r.esito === 'muto' && mutoFino(s2, 'pippo', T + 6) === T + 5 + REGOLE_GUFO.mutoMin * 60000, 'terzo avviso: un\'ora di silenzio');
ok(!giocatoreParla(s2, 'Pippo', 'ciao Ada', 0, 30, T + 10) && giocatoreParla(s2, 'Mara', 'ciao Ada', 0, 30, T + 10), 'in silenzio non parla agli abitanti, gli altri si');
ok(!giocatoreRegala(s2, 'Pippo', { a: 'ada', mobile: 'Sedia', x: 2, z: 30 }, T + 10).ok, 'in silenzio niente regali');
ok(!(await giocatoreGufo(s2, 'Pippo', { chiave: 'k-p', azione: 'chiedi', testo: 'scusa' }, T + 10, G, MOD)).ok, 'in silenzio non scrive nemmeno al gufo');
ok(giocatoreParla(s2, 'Pippo', 'eccomi', 0, 30, T + 5 + REGOLE_GUFO.mutoMin * 60000 + 1), 'dopo un\'ora torna a parlare');

// 4) troppe domande all'ora
const s3 = nuovoStato(T);
for (let i = 0; i < REGOLE_GUFO.domandeOra; i++) await giocatoreGufo(s3, 'Lia', { chiave: 'k', azione: 'chiedi', testo: 'domanda ' + i }, T + i, G, MOD);
ok(!(await giocatoreGufo(s3, 'Lia', { chiave: 'k', azione: 'chiedi', testo: 'ancora' }, T + 100, G, MOD)).ok, 'massimo domande all\'ora');
ok((await giocatoreGufo(s3, 'Lia', { chiave: 'k', azione: 'chiedi', testo: 'ancora' }, T + 36e5 + 100, G, MOD)).ok, 'dopo un\'ora si riprende');

// 5) tetto dei neuroni: il gufo dorme, ma il messaggio non va perso; a mezzanotte UTC si sveglia
const s4 = nuovoStato(T); statoGufo(s4).giorno = '2026-12-04'; statoGufo(s4).neuroni = REGOLE_GUFO.tettoNeuroni;
let chiamato = false; const spia = async () => { chiamato = true; return { testo: '{}' }; };
r = await giocatoreGufo(s4, 'Mara', { chiave: 'k', azione: 'chiedi', testo: 'come compro casa?' }, T, spia, MOD);
ok(r.ok && !r.sveglio && /dorme/.test(r.risposta) && !chiamato && s4.gufo.richieste[0].senzaGufo, 'stanco: nessuna chiamata, messaggio salvato');
ok(vistaPubblica(s4, T).gufo.sveglio === false && vistaPubblica(s4, T).gufo.energia === 0, 'il gioco vede che dorme');
ok(!sveglio(s4, T) && sveglio(s4, Date.UTC(2026, 11, 5, 0, 1)), 'si sveglia a mezzanotte UTC');
// Cloudflare dice "neuroni finiti": il gufo si ferma per il resto del giorno
const s5 = nuovoStato(T), finiti = async () => { throw Object.assign(new Error('neuroni finiti'), { finiti: true }); };
r = await giocatoreGufo(s5, 'Mara', { chiave: 'k', azione: 'chiedi', testo: 'ciao' }, T, finiti, MOD);
ok(r.ok && !r.sveglio && !sveglio(s5, T) && s5.gufo.errori === 1, 'errore 3036: dorme fino a domani');
// un errore qualsiasi: niente risposta inventata, si riprova dopo
const s6 = nuovoStato(T);
r = await giocatoreGufo(s6, 'Mara', { chiave: 'k', azione: 'chiedi', testo: 'ciao' }, T, async () => { throw new Error('rete'); }, MOD);
ok(r.ok && !r.sveglio && sveglio(s6, T), 'errore di rete: il gufo resta sveglio');
ok(!/dorme|energie/.test(r.risposta) && /nuvole/.test(r.risposta), 'errore di rete: non dice di aver finito le energie');
ok(/dorme|energie/.test((await giocatoreGufo(nuovoStato(T), 'Mara', { chiave: 'k', azione: 'chiedi', testo: 'ciao' }, T, finiti, MOD)).risposta), 'neuroni finiti davvero: dice che dorme');
// risposta tagliata o non in JSON (Gemma che ragiona troppo): non dice che dorme e lo scrive nel diario
const sT = nuovoStato(T);
r = await giocatoreGufo(sT, 'Mara', { chiave: 'k', azione: 'chiedi', testo: 'ciao come stai' }, T, async () => ({ testo: 'Allora, devo pensare a cosa rispondere {"tipo":"chiacch', usage: { prompt_tokens: 600, completion_tokens: 900 } }), MOD);
ok(r.ok && !/dorme|energie/.test(r.risposta) && sveglio(sT, T) && vistaPubblica(sT, T).gufo.energia > 90, 'risposta tagliata: energia quasi piena e niente "dorme"');
ok(sT.gufo.diario.some(x => /non leggibile/.test(x.s)), 'il diario dei moderatori dice che la risposta non era leggibile');
ok(REGOLE_GUFO.maxUscita >= 900, 'spazio per la risposta anche se Gemma ragiona');

// 6) la ronda: rilegge cosa dicono i giocatori agli abitanti e toglie gli insulti
const s7 = nuovoStato(T);
giocatoreParla(s7, 'Mara', 'ciao Ada, bella casa', 0, 30, T + 1000);
giocatoreParla(s7, 'Pippo', 'Ada sei una idiota', 0, 30, T + 2000);
giocatoreParla(s7, 'Zed', 'insulto e ti ammazzo', 0, 30, T + 3000, { a: 'teo' });
let g = await passoGufo(s7, T + 4000, G);
ok(g.tolti.length === 2, 'due messaggi tolti');
ok(s7.eventi.find(e => e.chi === 'g:Mara').testo === 'ciao Ada, bella casa', 'il messaggio gentile resta');
ok(s7.eventi.filter(e => e.tolto).every(e => e.testo === '(messaggio tolto dal Gufo)') && s7.cronaca.filter(e => e.tolto).length === 2, 'tolti da eventi e cronaca');
ok(mutoFino(s7, 'Zed', T + 5000) > 0 && !mutoFino(s7, 'Pippo', T + 5000) && s7.gufo.avvisi.pippo.length === 1, 'minaccia: silenzio; insulto: avviso');
ok(s7.gufo.segnalazioni.filter(x => x.ronda).length === 2, 'i moderatori vedono cosa ha tolto');
g = await passoGufo(s7, T + 5000, G);
ok(g.tolti === null, 'la ronda non riparte prima di 10 minuti');
let chiamate = s7.gufo.chiamate;
g = await passoGufo(s7, T + 4000 + REGOLE_GUFO.rondaMin * 60000 + 1, G);
ok(g.tolti === null && s7.gufo.chiamate === chiamate, 'niente di nuovo: nessuna chiamata');
// gli abitanti non leggono piu' l'insulto
ok(!/idiota/.test(percezione(s7, s7.agenti.ada, T + 6000)), 'Ada non legge l\'insulto tolto');

// 7) Ada e Teo scrivono al Gufo: risponde con un messaggio da lontano, che leggono come gli altri
const s8 = nuovoStato(T), ada = s8.agenti.ada;
ada.stanza = null; ada.prossimaGita = ada.prossimaEsplorazione = ada.abitudineDopo = T + 864e5; s8.agenti.teo.prossimoPensiero = T + 864e5;
let primo = true;
const claude = async q => ({ testo: JSON.stringify({ pensiero: 'p', azioni: q.agente === 'ada' && !q.mossa && primo ? (primo = false, [{ tipo: 'scrivi', nome: 'Gufo', testo: 'come si guadagnano Starlight?' }]) : [], ricorda: '', prossimo_pensiero_minuti: 120, sforzo_prossimo: 'basso', memoria_nuova: '' }), usage: { input_tokens: 10, output_tokens: 10 }, stop_reason: 'end_turn' });
ada.prossimoPensiero = T;
await passo(s8, T + 30000, claude);
ok(s8.gufo.coda.length === 1 && ada.esiti.some(e => /Gufo: consegnato/.test(e)), 'Ada ha scritto al Gufo');
g = await passoGufo(s8, T + 30000, G);
ok(g.risposte.length === 1 && s8.gufo.coda.length === 0, 'il Gufo ha risposto');
const risposta = s8.eventi.find(e => e.chi === 'gufo' && e.a === 'ada' && e.tipo === 'scrivi');
ok(risposta && /Hoo/.test(risposta.testo), 'risposta come messaggio da lontano');
ok(/Gufo ti ha scritto da lontano/.test(percezione(s8, ada, T + 60000)), 'Ada legge la risposta del Gufo');
ok(vistaPubblica(s8, T + 60000).gufo.nome === 'Gufo', 'il gioco vede il Gufo');
// in pausa il gufo non lavora
g = await passoGufo(s8, T + 9e6, G, { pausa: true });
ok(g.tolti === null && g.risposte.length === 0, 'pausa: fermo');

// 8) moderatori (MODERATORI + chiave del gioco, come per le vetrine)
giocatoreTerreno(s, 'Boris', { chiave: 'k-boris', azione: 'banca' }, T);
ok(!(await giocatoreGufo(s, 'Mara', { chiave: 'k-mara', azione: 'registro' }, T, G, MOD)).ok, 'Mara non e\' moderatrice');
ok(!(await giocatoreGufo(s, 'Boris', { chiave: 'falsa', azione: 'registro' }, T, G, MOD)).ok, 'chiave sbagliata: no');
ok((await giocatoreGufo(s, 'Boris', { chiave: 'k-boris', azione: 'moderatore' }, T, G, MOD)).moderatore === true, 'Boris e\' moderatore');
r = await giocatoreGufo(s, 'Boris', { chiave: 'k-boris', azione: 'registro' }, T, G, MOD);
ok(r.ok && r.richieste.length === 1 && r.segnalazioni.length === 1 && r.oggi.tetto === REGOLE_GUFO.tettoNeuroni, 'registro: richieste, segnalazioni, neuroni');
ok((await giocatoreGufo(s, 'Boris', { chiave: 'k-boris', azione: 'letta', id: r.richieste[0].id }, T, G, MOD)).ok && s.gufo.richieste[0].letta, 'segnata come letta');
ok((await giocatoreGufo(s, 'Boris', { chiave: 'k-boris', azione: 'zittisci', contro: 'Pippo', minuti: 30 }, T, G, MOD)).ok && mutoFino(s, 'Pippo', T + 1) === T + 30 * 60000, 'il moderatore zittisce');
ok((await giocatoreGufo(s, 'Boris', { chiave: 'k-boris', azione: 'smuta', contro: 'Pippo' }, T, G, MOD)).ok && !mutoFino(s, 'Pippo', T + 1), 'e ridà la parola');

// 9) il collegamento con Workers AI (finto env.AI): forma della risposta, schema rifiutato, neuroni finiti
let ultimo;
const ai = { run: async (m, corpo) => { ultimo = { m, corpo }; return { choices: [{ message: { content: '{"tipo":"domanda","risposta":"Hoo! Al Laghetto.","riassunto":"","gravita":0}' } }], usage: { prompt_tokens: 1000, completion_tokens: 50 } }; } };
r = await cervelloGemma(ai)({ system: 'S', messaggio: 'M', maxTokens: 400, schema: { type: 'object' } });
ok(ultimo.m === MODELLO_GUFO && ultimo.corpo.messages[0].role === 'system' && ultimo.corpo.max_completion_tokens === 400 && ultimo.corpo.response_format.type === 'json_schema', 'richiesta a Gemma');
ok(leggiJSON(r.testo).risposta === 'Hoo! Al Laghetto.' && r.usage.prompt_tokens === 1000, 'risposta letta da choices');
let volte = 0;
const aiSchema = { run: async (m, corpo) => { volte++; if (corpo.response_format) throw new Error('bad input'); return { response: '{"tipo":"chiacchiera"}' }; } };
r = await cervelloGemma(aiSchema)({ system: 'S', messaggio: 'M', maxTokens: 10, schema: {} });
ok(volte === 2 && leggiJSON(r.testo).tipo === 'chiacchiera', 'schema rifiutato: riprova senza, legge anche "response"');
await assert.rejects(cervelloGemma({ run: async () => { throw new Error('3036: You have used up your daily free allocation of 10,000 neurons'); } })({ system: 'S', messaggio: 'M', maxTokens: 10 }), e => e.finiti === true); n++;
ok(cervelloGemma(undefined) === null, 'senza binding AI niente gufo');

console.log(`gufo: ${n} controlli passati`);
