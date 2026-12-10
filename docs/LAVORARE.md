# Lavorare sul progetto: build, prove, pubblicazione

## Ciclo normale
1. Ramo del thread, aggiornato con `git fetch origin main && git merge origin/main`.
2. Modifica `src/` (gioco) o `agenti/` (servizio). Mai `index.html` a mano.
3. `node strumenti/costruisci.mjs` (scrive `index.html`). Controllo: `node strumenti/costruisci.mjs --controlla`.
4. Prove: solo quelle della parte toccata (elenco sotto). Se una fallisce, ripeti solo quella.
5. Commit di `src/` + `index.html` insieme, push, PR su `main`, merge quando la CI è verde (regole in `CLAUDE.md`).

## Prove (`test/`, Node 18+, nessuna dipendenza tranne `agenti/`)
| Parte | Prova |
|---|---|
| chat | `filtro.test.mjs` |
| tema 2030 dei menu (`src/tema-2030.css`: tutto sotto `html.t30`, solo colori e bordi, contrasto dei testi, copre chat/messaggi/pagine/pannelli/minigiochi, il foglio resta in fondo) | `tema-2030.test.mjs` |
| minigiochi | `cripta`, `nascondino`, `fronte`, `scacchi`, `musica`, `barca` |
| messa online | `sito.test.mjs` |
| dettagli grafici della piazza e del cosmo (alberi, panchine, lampioni, asteroidi, stelle, volta dello spazio, galassia, pianeti con anelli e lune) | `dettagli.test.mjs` |
| mura, torri, Porta del Borgo e bordo di roccia dell'isola (ingombri per le collisioni e misure della minimappa uguali a prima, tetto di chiamate di disegno e triangoli, texture al massimo 1024 e condivise) | `mura.test.mjs` |
| acqua del laghetto e della fontana | `acqua.test.mjs` |
| stile moderno del borgo (negozi, case, mura, ingresso THE BORG, fontana, arredo, avatar con le sneakers: ingombri uguali alle mura di pietra, tetto di triangoli) | `stile-moderno.test.mjs` |
| avatar "chibi" da modello 3D (`modelli/avatar-chibi.glb`: peso, triangoli, texture, ossa; stesse parti dell'avatar di codice; respiro, seduto, bici, saluti; camminata e corsa: il piede d'appoggio striscia meno di 2 cm a 1, 2,3, 4,6 e 7,8 unità/s, in curva, a 20-30 fps, niente scatti partendo e fermandosi, da fermo come prima; interruttore spento = avatar di sempre) | `avatar-chibi.test.mjs` |
| avatar chibi vestito (ogni pettinatura, vestito, accessorio e barba si costruisce entro 32 mila triangoli e 8 disegni; occhi scoperti; molletta e fiocco appoggiati ai capelli di tutte le pettinature; colletto senza buchi; cappuccio, cappelli che tagliano i capelli, 60 look a caso, camminata e seduto, si libera senza perdite, interruttore spento) | `avatar-chibi-look.test.mjs` |
| kit avatar Meshy F e M (`modelli/avatar/`, `src/borgo/avatar-kit.js`: corpi in metri con lo scheletro originale, 24 ossa, zone, agganci, texture ≤1024, peso; libreria animazioni pulita; capi di prova con le stesse ossa del loro corpo, nel budget, collaudo passato). Strumenti e foto nel browser: `strumenti/avatar-kit/LEGGIMI.md` | `avatar-kit.test.mjs` |
| avatar nuovi F e M nel gioco (`src/borgo/avatar-nuovo.js`: acceso di serie, passa da `B.AvatarChibi`; ognuno col suo scheletro; piedi a terra e non rialzati, niente capi; camminata e corsa col piede d'appoggio fermo; seduto, sdraiato, bici con piedi e mani al posto giusto, gesti; `libera()`; interruttore spento = avatar di sempre) | `avatar-nuovo.test.mjs` |
| bicicletta (`src/borgo/bici.js`: modello in 2 chiamate di disegno e meno di 6 mila triangoli; ruote che girano per la strada fatta, rapporto fisso, pedali piani; piedi sui pedali entro 1,5 cm e mani sulle manopole a 2, 3,9, 7 e 11,5 unità/s, a 30 fps e in curva, per l'avatar chibi e per quello di codice; ruota libera rallentando, piede a terra da fermi, piega in curva con un tetto, salire e scendere senza scatti, geometria in comune mai buttata) | `bici.test.mjs` |
| case vere e ruota panoramica vera (materiali fisici e riflessi, finestre con la stanza: stessi numeri nei 4 vertici e seme intero; case di tutte le misure dentro l'ingombro all'altezza delle persone, porta libera, poche mesh; ruota: 8 cabine, panca alla stessa altezza di prima, cabine fra gli anelli, parte che gira lontana dai cavalletti, InstancedMesh, pedana e biglietteria nei loro ingombri, LED accesi solo di sera; tetti di triangoli) | `case-ruota-vere.test.mjs` |
| tasti spostabili e Impostazioni (tasti a schermo salvati per gioco e orientamento, mai fuori schermo, grandezza e trasparenza, anteprima; tastiera rimappabile, scambio dei tasti, chat che blocca i tasti dei giochi). Nel browser vero, PC e telefono: `node strumenti/prova-tasti.cjs [cartella-foto]` | `tasti-spostabili.test.mjs`, `impostazioni.test.mjs` |
| grafica del Fronte della Cometa (terreno, cielo, edifici, coperture: ingombri uguali alle regole, tetto di chiamate di disegno e triangoli, memoria liberata all'uscita) | `fronte-grafica.test.mjs` |
| mappe coi piani del Fronte (scale, scalette, tetti, solai; bot che arrivano davvero sui tetti e agli obiettivi; nessun posto senza ritorno) | `fronte-mappe.test.mjs` |
| agenti (prima `cd agenti && npm ci`) | `agenti`, `giochi-agenti`, `vita`, `registro`, `terreni`, `interni`, `banca` |
| server Nakama | `server/test/stanza.test.mjs`, `bash server/test/produzione.test.sh` |

La CI (`.github/workflows/controlla.yml`) esegue `--controlla` e quasi tutte queste prove a ogni push.

## Provare il gioco nel browser (Playwright)
- `python3 -m http.server` nella radice, poi Chromium headless su `http://localhost:8000/`. In headless il gioco va a 2-10 fps: avanza i timer a mano o stubba `B3.app.renderer.render`.
- Dopo il login togli `#tut` e chiama `B3.app.entraStanza('piazza')` (si nasce in casa). I nick demo (Bea, Dario, Luna...) sono rifiutati: usa per esempio `Prova_A`.
- Agenti in locale: `AGENTI_FINTI=1 AGENTI_FILE=<cartella temporanea>/stato.json node agenti/locale/avvia.mjs`, poi il gioco con `?agenti=http://localhost:8787`.
- Online fra due giocatori: PeerServer locale (`require('peer').PeerServer({port:9000,path:'/',host:'127.0.0.1'})`) e `?amici=X&peerserver=127.0.0.1:9000`.
- Screenshot da mostrare a Boris: nella cartella del progetto `/mnt/project-files/the-borg/...`, non nel repo.

## Pubblicazione
- **Gioco**: GitHub Pages da `main` (radice) di `the-borg-copia`. Il container non raggiunge github.io: Boris verifica dal telefono.
- **Agenti**: Cloudflare Workers Builds da `main` quando cambia `agenti/` (vedi `docs/AGENTI.md`).
- `MESSA-ONLINE.md` e `server/` (Nakama, dominio, VPS) sono piani **sospesi**: niente spese senza il via di Boris.

## Se arriva un index.html fatto fuori
`node strumenti/scomponi.mjs file.html /tmp/x` e poi `diff -r src /tmp/x/src`. Mai sovrascrivere `index.html` con quello esterno.
