# Mappa del gioco (src/)

`src/pagina.html` è il modello della pagina: ogni `@@include(percorso)@@` incolla un file. **L'ordine degli include è l'ordine di caricamento**: un modulo usa solo quello che è caricato prima. Tutti i moduli si appendono a un solo oggetto globale, `window.B3` (nei file si chiama `B`). L'app vera nasce in `programma-principale.js` (`B.app` = renderer, scena, stanze, `entraStanza`, `muovi`, `libero`, `gP`, `piazza`...).

Dimensioni tra parentesi: file grandi da leggere a pezzi (Grep + offset).

## avvio/ (primi script)
- `schermata-home.js` codice `?amici=` salvato per l'app sulla Home · `aggiorna.js` avvisa quando c'è una versione nuova · `errori-telefono.js` mostra gli errori sul telefono · `secondo-piano.js` app chiusa o in background · `orientamento.js` verticale/orizzontale.

## borgo/ (il mondo)
| File | Cosa contiene |
|---|---|
| `configurazione.js` | dati, testi, utenti demo (id u1..u18) |
| `base.js` | materiali, texture disegnate da codice |
| `acqua.js` | acqua vera del laghetto e della fontana (`B.Acqua`): onde, specchio vero sul laghetto (solo da vicino, mai in grafica leggera), foto a 360° per la fontana, veli che cadono |
| `avatar.js` (54K) · `foto-avatar.js` | avatar chibi 3D e le sue anteprime |
| `avatar-chibi.js` | **avatar da modello 3D (campione, dicembre 2026, `B.AvatarChibi`)**: il pupazzetto mandato da Boris (`modelli/avatar-chibi.glb`, una mesh con la pelle e 11 ossa, 15 mila triangoli, texture 1024, fatto da `strumenti/prepara-avatar-chibi.py`). Stessa forma di `B.creaAvatar` (root, corpo, testa, proxy, `parti`), movimenti calcolati qui (respiro, camminata, seduto, sdraiato, bici, saluti). Camminata e corsa coi piedi piantati (`passi()` + `gamba()`): il piede d'appoggio resta fermo nel mondo e la gamba si calcola dal piede all'anca; il passo segue la strada fatta davvero da `root` (non la velocità passata ad `aggiorna`), sotto ~1 unità/s cammina, sopra ~1,7 corre con un momento di volo; la scarpa rotola tallone-punta grazie a due ossa dei piedi aggiunte all'avvio (`pieL`, `pieR`: 13 ossa in tutto); da fermo i piedi tornano sotto il corpo con passetti. `av.tappeto = true` = cammina sul posto (anteprime). Stato dei piedi in `av.passo`. Lo indossano il giocatore in piazza e due abitanti demo; si accende con `CFG.avatarModello = 'chibi'` in `base.js` (`''` = avatar di sempre), il file arriva dopo l'avvio e lo scambio lo fa `programma-principale.js`. Non ancora: capelli/colori a scelta, armature della Cripta, fototessere, minigiochi, amici online. Prova `test/avatar-chibi.test.mjs` |
| `bici.js` | **la bicicletta (dicembre 2026, `B.Bici`)**: modello (bici compatta in stile moderno, una mesh con 7 ossa rigide + il vetro del fanalino che si accende la sera: 2 chiamate di disegno, ~3 mila triangoli, geometria e materiali in comune), misure su misura di chi guida (`calcola(m)`: due taglie, avatar chibi e avatar di codice; chi guida dichiara le sue misure in `av.misure`) e movimento (`aggiorna(av, dt, vel)`, chiamato da `av.aggiorna` dei due avatar): ruote che girano per la strada fatta davvero da `root`, guarnitura a rapporto fisso (`RAPPORTO`), pedali piani, ruota libera quando si rallenta, un piede a terra da fermi con la bici appoggiata, piega in curva e manubrio che gira. Lo stato sta in `av.bs` (caviglie, manopole, bacino, piega): piedi e mani li porta la cinematica inversa dell'avatar (`gamba()` e `braccio()` in `avatar-chibi.js`, `ik3` in `avatar.js`). Si sale e si scende con `B.Bici.monta(av)` / `smonta(av)` (giocatore: `setBici` in `programma-principale.js`, pulsante `#btn-bici`; amici online: `amici.js`; Ada e Teo: `agenti-ia.js`): mai aggiungere o togliere la bici a mano, mai buttare via la sua geometria. In bici il giocatore ha piu' slancio (accelera e si ferma piu' piano: `muoviIo`). Prova `test/bici.test.mjs` |
| `ottimizza.js` | unisce i pezzi fermi in poche mesh (prestazioni) |
| `modelli-glb.js` | carica i .glb di `modelli/` |
| `piazza-modelli.js` · `piazza.js` (48K) | la piazza: edifici, fontana, alberi, lampioni |
| `stile-moderno.js` | **stile moderno del borgo (dicembre 2026, `B.Moderno`)**: Boris ha lasciato lo stile medievale. Qui i modelli nuovi: negozi a due piani con vetrina e insegna illuminata, case moderne (sostituisce `B.casaMedievale`), lampioni, panchine, stendardi viola col cubo, pavimento a lastre (`B.PM.suolo`), fontana col cubo di THE BORG (`B.PM.fontana`), mura come palazzi della citta' (`muro`, `torre`) e ingresso THE BORG al posto della Porta (`ingresso`). Si accende con `CFG.stile = 'moderno'` in `base.js` (con `CFG.contorni = false`: niente contorni neri). Ingombri, porte e posti a sedere uguali a prima: prova `test/stile-moderno.test.mjs` |
| `materiali-veri.js` | **materiali veri (dicembre 2026, `B.Vero`)**: ambiente a 360 gradi per i riflessi (piccola scena a parte fotografata in un cubo da 128 px UNA volta per atmosfera: `B.Vero.atmosfera(nome, renderer)` da `programma-principale.js`), materiali fisici `MeshStandardMaterial` con texture da codice condivise a 512 px (`MAT.cemento/legno/mattone/pietra/lamiera/intonaco/granito/ghiaia/solare/alluminio/acciaio/cromo/vetroRinghiera/led`), UV a metri (`uvMetri`). **Finestre con la stanza dentro** (interior mapping): `Finestre(seme)` raccoglie i vetri di un edificio in UNA mesh con uno shader che disegna stanza in prospettiva, mobili, tende, luci accese la sera e il riflesso del cielo; i numeri di ogni stanza sono uguali nei 4 vertici e il seme e' intero (se no esce rumore) |
| `case-vere.js` | **le abitazioni vere (dicembre 2026)**: casa del giocatore, case di Ada e Teo, case e ville dei lotti (sostituisce `B.Moderno.casa`, che resta in `B.Moderno.casaSemplice`). Villetta moderna: zoccolo di granito, piano terra rivestito, piano di sopra che sporge 60 cm con sottogronda e faretti che lavano il muro la sera, telai che sporgono, porta di legno al centro (sulla `porta` della definizione), numero, citofono, cassetta, aiuole con le graminacee, tetto piatto con ghiaia, pannelli solari, lucernario; villa con la terrazza, il parapetto di vetro e la pergola. 5 varianti di materiali (Ada e Teo fisse). I pezzi fermi si uniscono dentro la casa (`B.unisciStatici(g)`): le case dei lotti nascono dopo l'unione della piazza. Prova `test/case-ruota-vere.test.mjs` |
| `ruota-vera.js` | **la ruota panoramica vera (dicembre 2026, `B.RuotaVera`)**: anelli a traliccio d'acciaio bianco, 64 cavi dal mozzo, cavalletti a "A" con controventi, 8 cabine di vetro con la panca (geometria in comune), LED su anelli e cavi con giochi di luce la sera (shader, programma che cambia ogni 14 s), alone finto, pedana coi parapetti di vetro, biglietteria con la stanza dentro, totem luminoso. La chiama `costruisciRuota` di `attivita-piazza.js` (che tiene ingombri, porta, posto a sedere e il giro); le luci le muove `Ruota.frame` con `W.luciRuota`. Le cabine passano fra i due anelli (|z| 1,15) e la parte che gira sta entro |z| 1,45 (i cavalletti sono a 1,75) |
| `case-medievali.js` | l'esterno delle abitazioni (casa del giocatore, case di Ada e Teo, case e ville dei lotti): lo chiama `edificio()` di `piazza.js` quando la definizione ha `abitazione` |
| `mura-cosmo.js` (136K) | mura e cosmo. Mura di pietra vera: una sola texture di pietra con rilievo (`texPietraMura`, 1024x512, fatta una volta), sporco/umido/muschio/colature nel colore dei vertici (`tempo()`), ogni tratto, torre e la Porta sono UNA mesh (`Racc`, `muro()`, `torre()`, `porta()`); battenti di legno con ferri (`texLegnoPorta`), lanterne e torce che si accendono la sera con le finestre (aloni finti, nessuna luce vera), bordo dell'isola di roccia (`texRoccia`). Gli ingombri (`ostBox`), `MURA`, `PORTA` e `B.Mura` non si toccano: prova `test/mura.test.mjs`. Cosmo: volta dello spazio e galassia calcolate pixel per pixel (shader, `B.Cosmo.volta`), stelle, pianeti (sfere, anelli e lune calcolati: `pianeta()`, `luna()`, `B.Cosmo.pianeti`; il sole lo sposta `B.Cosmo.atmosfera`; con la camera del gioco si rimpiccioliscono, `B.Cosmo.riduci`), cometa, asteroidi |
| `torre.js` (46K) · `torre-negozi.js` | Torre della Cometa: 15 piani, ascensore (`B.TORRE`, `B.Ascensore`) |
| `casa.js` | la casa del giocatore |
| `biblioteca.js` · `biblioteca-letture.js` | Biblioteca e leggio |
| `casette-agenti.js` | case di Ada e Teo (x ±22, z 63) |
| `interni.js` | interni esplorabili di negozi, banca, ambulatorio (`B.INTERNI`) |
| `sala-giochi.js` · `casa-scacchi.js` | Sala Giochi (cabinati, vasca della Corsa in barca con acqua vera) e Casa degli Scacchi |
| `suoni.js` | musica ed effetti |
| `logica.js` | logica locale simulata (bot, chat demo) |
| `coins-arredi.js` (50K) | monete (`B.Eco`), negozio di arredi, arredare casa |
| `mobili-interattivi.js` | mobili che fanno qualcosa (`B3.MobInt`) |
| `missioni.js` | missioni e serie giornaliera |
| `attivita-piazza.js` (92K) | pesca al Laghetto, ruota panoramica, Mercatino (`B.ATTIVITA_CFG`) |
| `portale-cripta.js` | portale della Cripta in piazza |
| `programma-principale.js` (41K) | avvio dell'app, stanze, movimento, collisioni, `B.app` |
| `interfaccia.js` (48K) | schermata iniziale, barra, chat, messaggi privati, profilo |
| `tutorial.js` · `zaino.js` | primo accesso · pagina Zaino |
| `agenti-ia.js` (57K) | Ada e Teo nel gioco: scheda, cronaca, banconi, regali, DM (`URL_PREDEFINITO` = servizio Cloudflare) |
| `gufo.js` | il Gufo, col suo palo vicino alla Fontana (x 5.5, z 35): pannello Chiedi / Segnala / Moderatori, servizio `/gufo` |
| `gufo-ronda.js` | movimenti del Gufo: scende dal palo, fa la ronda in piazza, corre da chi scrive cose bloccate dal filtro o viene segnalato, torna a dormire sul palo (test `test/gufo-ronda.test.mjs`) |
| `terreni.js` (49K) | lotti, case, ville, cantieri, insegne dei negozi |
| `banca.js` | Banca del Borgo: conto, mutui, prestiti, appartamenti |
| `lavoro.js` | turni da dipendente per i giocatori |
| `impresa.js` | Edilborgo, l'impresa edile |

## Altre cartelle
- `chat/filtro.js` filtro della chat (parolacce, dati personali). Prova: `test/filtro.test.mjs`.
- `negozi/` Laugh Tale Collectibles (insegna + interno) e negozio TCG.
- `online/amici.js` gioco con gli amici (PeerJS, oppure Nakama con `?server=`). Client Nakama: `server/client/nakama-stanza.js` (incluso da lì).
- `minigiochi/` uno per cartella, di solito `gioco.js` + regole/modelli: `go-kart`, `paintball`, `nascondino`, `fronte` (Fronte della Cometa: `regole.js` regole e mappe, `texture.js` superfici disegnate da codice, `scenario.js` il campo in 3D con poche forme unite, `armi.js` armi in mano con le braccia + suoni, `effetti.js` fiammate, scie, fori ed esplosioni in una maglia sola, `soldato.js` soldato realistico spento (si accende con `F.soldatiVeri`), in campo restano i pupazzetti, `gioco.js` 118K), `cripta` (raid, `gioco.js` 362K), `belinverse` (carte + tavolo), `borg-bubble`, `scacchi` (`motore.js` = regole), `barca` (Corsa in barca: `regole.js` = 4 mappe (`MAPPE`), percorso, fisica, salti, casse, frecce turbo, mine e alghe, avversari; `paesaggio.js` = il paesaggio di ogni mappa (`TEMI`: rive, erba, alberi, case, pareti e cascate della gola, costa e faro del mare, colori dell'acqua, nebbia e luce), tagliato in pezzi da 120 m con le piante a `InstancedMesh`; `gioco.js` = scena con l'acqua di `B.Acqua`, HUD, `B.Barca`; motore `B.Audio.motoreBarca` in `suoni.js`). `comandi-fps.js` = comandi condivisi degli sparatutto.
- `stile.css` stile dell'interfaccia.
- `librerie/` e `dati/`: codice di terzi e immagini in base64, **non si leggono**.

## Collegamenti con gli agenti
Le copie in `agenti/giochi/` di `scacchi/motore.js` e `belinverse/carte.js` devono restare uguali agli originali (`test/giochi-agenti.test.mjs` lo controlla): se cambi gli originali, ricopiali. Posizioni di luoghi, banconi e stanze sono duplicate in `agenti/motore.mjs` (`LUOGHI`, `STANZE`), `agenti/interni.mjs` e `agenti/borgo-cose.mjs`: se sposti qualcosa nel gioco, aggiornale.
