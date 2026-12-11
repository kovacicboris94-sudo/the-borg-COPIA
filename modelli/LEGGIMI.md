# Modelli 3D esterni

File `.glb` che il gioco scarica solo quando servono (come le carte in `img/`).
Li carica `src/borgo/modelli-glb.js`; se un file manca o non arriva, il gioco usa al suo posto le forme disegnate da codice.

| File | Contenuto | Autore | Licenza |
|---|---|---|---|
| `mercato-kaykit.glb` | casse, botti, sacchi, secchio del mercatino (9 modelli, 115 KB) | Kay Lousberg, KayKit Medieval Hexagon Pack 1.0 | CC0 (uso commerciale libero, vedi `LICENZA-KayKit.txt`) |
| `gufo-pirata.glb` | il Gufo, guardiano del borgo (3 pezzi, ~19.000 triangoli, texture 2048, 1,2 MB) | fatto per The Borg in Blender (sorgente in project files `the-borg/blender-prove/leggero/`) | del progetto |
| `avatar-chibi.glb` | avatar del giocatore, campione (una mesh con la pelle, 11 ossa, ~15.000 triangoli, texture 1024, 0,8 MB) | modello generato da Boris con Meshy AI, alleggerito e dotato di scheletro con `strumenti/prepara-avatar-chibi.py`, poi reso personalizzabile con `strumenti/personalizza-avatar-chibi.py` (testa senza capelli, texture neutra, maschera delle zone, cappuccio a morph, capelli originali a parte; 1,2 MB) | del progetto (da verificare le condizioni del piano Meshy usato prima degli store) |
| `avatar/F/CORPO-F.glb`, `avatar/M/CORPO-M.glb` (+ `-maschere.png`) | i due avatar base ufficiali, femminile e maschile (10.000 triangoli, 24 ossa, texture 1024, ~0,6 MB l'uno), con zone del corpo e punti di aggancio; non ancora accesi nel gioco | generati da Boris con Meshy AI (originali da 26-27 MB in project files `the-borg/avatar-standard/originali/`), preparati con `strumenti/avatar-kit/prepara-corpi.mjs` | del progetto (da verificare le condizioni del piano Meshy prima degli store) |
| `avatar/animazioni.glb` | libreria delle animazioni dei due avatar (15 clip, solo rotazioni + bacino) | dagli stessi file Meshy, `strumenti/avatar-kit/prepara-animazioni.mjs` | come sopra |
| `avatar/F/F-SCA-01.glb` | Tacchi F05: il paio, solo per il corpo femminile (8.000 triangoli, texture 1024, 0,5 MB), legati a Foot e ToeBase dello scheletro originale, con la posa da tacco del piede | scarpa destra generata da Boris con Meshy AI (58 MB, in project files `the-borg/avatar-standard/capi/F-SCA-01/`), sinistra = copia allo specchio, fatte con `strumenti/avatar-kit/adatta-scarpe.mjs` | come sopra |
| `avatar/F/F-CAP-01.glb`, `avatar/F/F-CAP-02.glb`, `avatar/M/M-CAP-01.glb`, `avatar/M/M-CAP-02.glb` | capelli di prova: lisci con la riga in mezzo, caschetto con la frangia (femminili); sfumato con ciuffo mosso, riga di lato con il ciuffo (maschili). 4.000-8.500 triangoli, texture neutra 1024, 0,4-0,6 MB l'uno, rigidi con l'osso Head, colore a scelta (`tingiCapelli`); solo kit e `prova-avatar.html`, non ancora accesi nel gioco | costruiti da codice sulla testa del loro corpo con `strumenti/avatar-kit/crea-capelli.mjs` (nessun modello o texture esterni) | del progetto |

Per aggiungere modelli: solo licenze che permettono l'uso commerciale (meglio CC0), formato glTF/GLB, pochi triangoli.
Per unire tanti modelli in un file solo: `node strumenti/impacchetta-glb.mjs modelli/nome.glb modello1.gltf modello2.gltf ...`
