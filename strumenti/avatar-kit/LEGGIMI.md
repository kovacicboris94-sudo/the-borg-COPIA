# Kit avatar F e M

Regole decise con Boris il 10/12/2026 (report completo in project files `the-borg/avatar-standard/STANDARD-AVATAR.md`).

- **Due sistemi indipendenti.** `F` = corpo femminile, `M` = corpo maschile. Ogni capo si fa solo sul suo corpo e resta legato al suo scheletro originale. Lo stesso capo per tutti e due = due versioni (`gemello` nella scheda).
- **Scheletro**: le 24 ossa Mixamo dei file Meshy, mai cambiate (né nomi, né lunghezze, né pose). Gli strumenti cambiano solo l'unità: da centimetri con l'Armature a scala 0,01 a metri con scala 1.
- **Animazioni**: libreria unica `modelli/avatar/animazioni.glb`, che contiene solo le rotazioni e la posizione del bacino (divisa per l'altezza del bacino d'origine). Il gioco la moltiplica per il bacino di chi la usa.
- **Codici**: `F-CAP-01`, `M-FEL-02`… Categorie: CAP capelli, TOP, FEL, MAG, GIA, PAN, JEA, GON, LEG, SCA, ACC, UNG, COS. `XXX-00` è riservato alle prove.
- **Originali**: in project files `the-borg/avatar-standard/originali/`, mai modificati.

## Installazione (una volta)
```
cd strumenti/avatar-kit && npm ci
```
(gltf-transform, sharp e meshoptimizer servono solo a questi strumenti: il gioco e le prove in `test/` non li usano).

## Rifare corpi e animazioni
```
node strumenti/avatar-kit/prepara-corpi.mjs      <originale-F.glb> <originale-M.glb>
node strumenti/avatar-kit/prepara-animazioni.mjs <originale-F.glb> <originale-M.glb> [F:altre.glb M:altre.glb]
```
Il risultato è sempre identico byte per byte: si può rifare in qualsiasi momento.

Per aggiungere nuove animazioni di Meshy basta passarle in coda. Per escludere una clip rotta si usa `ESCLUSE`: per esempio `Breakdance_1990` maschile, che ha il bacino 18 cm sotto il pavimento già nell'originale.

## Un capo nuovo (catena completa, senza ritocchi a mano)
1. **Meshy**: Image to 3D partendo da `riferimento-<S>-manichino-*.png` (o `-pelle-`) con il capo disegnato sopra. Il capo deve essere da solo, senza corpo, senza rig e senza animazioni. Forme morbide, colori pieni, niente loghi né scritte.
2. Cartella `<S>-XXX-NN/` con `sorgente-meshy.glb` (intatto) e `scheda.json`:
   ```json
   { "codice": "F-FEL-01", "nome": "Felpa", "sistema": "F", "slot": "busto-2", "strato": "spesso",
     "zone": ["petto", "pancia", "braccio-alto", "braccio", "avambraccio"], "sorgente": "sorgente-meshy.glb",
     "allinea": "zone", "pesiMorbidi": 0, "gemello": "M-FEL-01" }
   ```
   - Strati: `pelle` 0, `aderente` 2 mm, `normale` 6 mm, `spesso` 12 mm, `esterno` 20 mm.
   - Slot: `capelli testa viso collo busto-1 busto-2 busto-3 gambe piedi mani schiena polsi unghie cosplay`.
   - Gonne e cappotti: `"pesiMorbidi": 30`.
   - Cosplay: `"slot": "cosplay"`, più `"spegne": [slot…]`.
   - Oggetti rigidi (occhiali, orecchini): `"aggancio": "occhi"` e `"larghezza": 0.14`.
3. `node strumenti/avatar-kit/adatta-capo.mjs <cartella>/scheda.json`. Fa queste cose:
   - allinea il capo al corpo (ICP con scala);
   - lo riduce al budget di triangoli;
   - lo spinge fuori dalla pelle fino allo spessore del suo strato;
   - copia pesi e zone dal corpo;
   - scrive `oggetto.glb` + `adattamento.json`.
4. `node strumenti/avatar-kit/collauda.mjs <cartella>` prova tutte le animazioni della libreria. Il capo passa se, in ogni fotogramma, meno dell'1% dei punti entra nella pelle nelle zone scoperte. Risultato in `collaudo.json`.
5. `node strumenti/avatar-kit/collauda-foto.cjs <cartella-foto> <cartella-capo>` fa:
   - il foglio di 10 pose per Boris;
   - la prova dei buchi: l'interno del corpo è disegnato in magenta e il conteggio va in `buchi.json`.

Boris guarda il foglio e decide sì o no.

## Scarpe (`adatta-scarpe.mjs`): il primo capo vero è F-SCA-01, i tacchi F05

Regole di Boris: corpo, scheletro e proporzioni non si toccano; la scarpa si sposta, si ruota e si scala in modo uniforme (niente deformazioni, stesso design e colori); destra e sinistra simmetriche.

- Meshy di solito dà **una scarpa sola**. L'altra è la sua copia allo specchio (`"lato"` dice quale c'è nel file, `"avanti"` dove punta la punta).
- **Scarpe col tacco** (scelta di Boris: "piede in posa da tacco"). Il piede si mette in punta come una persona vera: l'osso Foot gira di `"piede"` radianti, l'osso ToeBase gira all'indietro dello stesso angolo (dita piatte) e il bacino sale finché la suola tocca terra. Lo scheletro non cambia. Il file porta la posa in `extras.borg.posa` e `B3.AvatarKit` la aggiunge a ogni animazione. Le inverse bind matrix del piede nel file sono quelle della posa da tacco.
- **Pesi**: dietro la pianta va su Foot, davanti su ToeBase (le dita), con 3,5 cm sfumati in mezzo.
- **Piedi a terra**: `extras.borg.contatti` dice quali punti toccano terra (punta del tacco, suola davanti). Il kit li usa per alzare o abbassare il corpo in ogni clip (`appoggio`): vale anche a piedi nudi (la camminata originale galleggiava di 3 cm).
- **Misure**: `scala`, `piede` e `appoggio` si trovano provando nel browser. I piedi degli avatar sono grossi (27 × 12 cm, stile giocattolo), quindi le scarpe vanno più grandi del "vero" perché il cinturino davanti passi sopra le dita e non dentro. Per F05: scala 0,17, piede 45,8°, bacino +6,7 cm.
- **Collaudo**: `node strumenti/avatar-kit/collauda-scarpe.cjs <cartella-foto> modelli/avatar/F/F-SCA-01.glb [sorgente-leggera.glb]`. Fa le foto da ferma e in 10 pose, e scrive `collaudo-scarpe.json` con l'altezza della suola dal pavimento (mm) e `piantaSulVuoto` (%: l'arco del piede sopra il vuoto, ~8% è normale nei sandali col tacco).

```
node strumenti/avatar-kit/adatta-scarpe.mjs strumenti/avatar-kit/capi/F-SCA-01/scheda.json
```

## Zone del corpo (`_ZONA`)
`testa collo petto pancia bacino coscia-alta coscia polpaccio caviglia piede braccio-alto braccio avambraccio mano`

Un capo dichiara le zone che copre. Il gioco non disegna quelle zone del corpo, né quelle dei capi di strato più basso.

## Punti di aggancio (nodi `aggancio-<nome>` figli delle ossa, orientati come il mondo a riposo)
`testa-cima fronte occhi orecchio-sx orecchio-dx collo petto schiena vita polso-sx polso-dx mano-sx mano-dx caviglia-sx caviglia-dx`

`sx` = sinistra del personaggio (+X, guarda verso +Z).

## Maschere (`CORPO-<S>-maschere.png`)
- R = pelle (si tinge con `tingiPelle`)
- G = unghie (`unghie(colore, lucide)`)
- B = intimo dipinto

Vengono ricavate dal colore della texture e dalle zone. Le unghie sono riconosciute dal loro colore più chiaro, poi allargate di 2 pixel.

## Prove
- `node test/avatar-kit.test.mjs` (in CI)
- Foto del kit: `node strumenti/avatar-kit/collauda-foto.cjs <cartella>`
- Foto di riferimento per Meshy: `node strumenti/avatar-kit/riferimenti-meshy.cjs <cartella>`
