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
