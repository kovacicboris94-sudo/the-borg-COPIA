/* =====================================================================
   THE BORG - KIT AVATAR (B3.AvatarKit): i due avatar ufficiali di Meshy e i loro capi.
   DUE SISTEMI INDIPENDENTI (decisione di Boris, 10/12/2026):
   - 'F' = corpo femminile (modelli/avatar/F/CORPO-F.glb), capi F-XXX-NN fatti solo su di lei;
   - 'M' = corpo maschile  (modelli/avatar/M/CORPO-M.glb), capi M-XXX-NN fatti solo su di lui.
   Ogni sistema usa il SUO scheletro originale. In comune c'e' solo la libreria delle animazioni pulite
   (modelli/avatar/animazioni.glb: solo rotazioni + bacino, riscalato qui sull'altezza del bacino di chi la usa).
   Un capo di un sistema non si mette sull'altro: indossa() lo rifiuta.

   Come si evitano le compenetrazioni: ogni vertice (corpo e capi) ha la sua zona (_ZONA). Ogni capo dichiara le zone
   che copre: quelle zone del corpo, e dei capi di strato piu' basso, non si disegnano (discard nello shader).
   Pelle e unghie: maschera (R pelle, G unghie) letta dallo shader, colori con tingiPelle() e unghie().
   Punti di aggancio: nodi 'aggancio-<nome>' figli delle ossa (aggancia()).

   Nel gioco lo usa avatar-nuovo.js (B.AvatarNuovo, B.CFG.avatarModello = 'kit'); lo usano anche le prove e prova-avatar.html.
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3 = window.B3 || {};
  const BASE = 'modelli/avatar/';
  const SISTEMI = ['F', 'M'];
  const ZONE = ['testa', 'collo', 'petto', 'pancia', 'bacino', 'coscia-alta', 'coscia', 'polpaccio', 'caviglia', 'piede',
    'braccio-alto', 'braccio', 'avambraccio', 'mano'];
  const STRATI = { pelle: 0, aderente: 1, normale: 2, spesso: 3, esterno: 4 };
  const cache = {};                  // url -> Promise(gltf)
  const clipPronte = {};             // sistema -> nome -> AnimationClip col bacino riscalato
  let loader = null;

  function scarica(url) {
    if (cache[url]) return cache[url];
    loader = loader || new T.GLTFLoader();
    return (cache[url] = new Promise((ok, ko) => loader.load(url, ok, undefined, ko)));
  }
  const texLoader = () => new T.TextureLoader();
  const maschere = {};
  function caricaMaschera(sistema, file) {
    if (maschere[sistema]) return maschere[sistema];
    return (maschere[sistema] = new Promise(ok => texLoader().load(BASE + sistema + '/' + file, t => { t.flipY = false; ok(t); }, undefined, () => ok(null))));
  }

  /* bit delle zone: numero intero (14 zone stanno comode in un float) */
  const bit = nomi => (nomi || []).reduce((s, n) => { const i = ZONE.indexOf(n); return i < 0 ? s : s | (1 << i); }, 0);

  /* shader comune: zone nascoste (+ per il corpo: pelle e unghie dalla maschera; + per i capelli: vedi shaderCapelli) */
  function preparaMateriale(m, corpo, capelli) {
    m = m.clone();
    const u = { uNascoste: { value: 0 }, uMaschera: { value: null }, uPelle: { value: new T.Color(1, 1, 1) }, uUnghie: { value: new T.Color(1, 1, 1) },
      uUnghieOn: { value: 0 }, uUnghieRug: { value: 0.25 }, uRovescio: { value: 0 } };
    if (capelli) {
      u.uCapelli = { value: new T.Color(0.23, 0.15, 0.09) }; u.uCapRiflesso = { value: 1 };
      // la texture dei capelli e' un dato (chiaro/scuro dei fili + trasparenza), non un colore: niente conversione sRGB
      if (m.map && m.map.encoding !== T.LinearEncoding) { m.map.encoding = T.LinearEncoding; m.map.anisotropy = 8; m.map.needsUpdate = true; }
      m.side = T.DoubleSide; m.transparent = false; m.alphaTest = 0; m.alphaToCoverage = true; if (m.color) m.color.setRGB(1, 1, 1);
      if ('roughness' in m) { m.roughness = 1; m.metalness = 0; }
      m.extensions = Object.assign({}, m.extensions, { derivatives: true });
    }
    m.userData.kit = u;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute float _zona;\nuniform float uNascoste;\nvarying float vNasc;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vNasc = mod(floor((uNascoste + 0.5) / exp2(floor(_zona + 0.5))), 2.0);');
      let f = 'varying float vNasc;\nuniform float uRovescio;\n' + sh.fragmentShader;
      f = f.replace('#include <clipping_planes_fragment>', 'if (vNasc > 0.5) discard;\n#include <clipping_planes_fragment>');
      if (corpo) {
        f = 'uniform sampler2D uMaschera;\nuniform vec3 uPelle;\nuniform vec3 uUnghie;\nuniform float uUnghieOn;\nuniform float uUnghieRug;\n' + f;
        f = f.replace('#include <map_fragment>', `#include <map_fragment>
  vec3 kitM = texture2D(uMaschera, vUv).rgb;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uPelle, kitM.r);
  float kitL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
  diffuseColor.rgb = mix(diffuseColor.rgb, uUnghie * (0.75 + 0.35 * kitL), kitM.g * uUnghieOn);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, uUnghieRug, kitM.g * uUnghieOn);');
      }
      // prova dei buchi: l'interno del corpo (facce di dietro) in magenta
      f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (uRovescio > 0.5 && !gl_FrontFacing) gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);');
      sh.fragmentShader = f;
      if (capelli) shaderCapelli(sh);
    };
    m.customProgramCacheKey = () => 'kit' + (corpo ? 'C' : capelli ? 'H' : 'O');
    return m;
  }

  /* CAPELLI (slot 'capelli', fatti da strumenti/avatar-kit/crea-capelli.mjs). Lo shader sta tutto qui e non dipende dal tipo di
     materiale (PBR nella pagina di prova, "a scalini" nel gioco) ne' dall'uscita del renderer (sRGB o lineare):
     - la texture e' neutra: rosso = chiaro/scuro dei fili, alfa = dove c'e' il capello. Il colore e' uCapelli (tingiCapelli);
     - _dir = direzione del filo in ogni vertice: il riflesso corre di traverso ai fili e si sposta con lo sguardo
       (Kajiya-Kay, due riflessi: uno stretto e chiaro, uno largo del colore del capello);
     - _ombra = (ombra dello strato, tono della ciocca);
     - bordi: niente trasparenza mescolata (niente problemi d'ordine): il filo c'e' o non c'e', ammorbidito dall'antialias
       (alpha to coverage) dove c'e'. */
  function shaderCapelli(sh) {
    sh.vertexShader = 'attribute vec3 _dir;\nattribute vec2 _ombra;\nvarying vec3 vCapDir;\nvarying vec2 vCapOmbra;\nvarying vec2 vCapUv;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  vec3 capDir = _dir;
  #ifdef USE_SKINNING
    capDir = (bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix * vec4(capDir, 0.0)).xyz;
  #endif
  vCapDir = normalize((modelViewMatrix * vec4(capDir, 0.0)).xyz);
  vCapOmbra = _ombra; vCapUv = uv;`);
    let f = 'uniform vec3 uCapelli;\nuniform float uCapRiflesso;\nvarying vec3 vCapDir;\nvarying vec2 vCapOmbra;\nvarying vec2 vCapUv;\nfloat capA = 1.0;\nfloat capLum = 0.7;\nfloat capMorbido = 0.6;\n' + sh.fragmentShader;
    f = f.replace('#include <map_fragment>', `#ifdef USE_MAP
    vec4 capTex = texture2D(map, vCapUv);
    capLum = capTex.r; capA = capTex.a; capMorbido = texture2D(map, vCapUv, 2.5).r;
  #endif
  {
    float capTono = (vCapOmbra.y - 0.5) * 0.22 + (capMorbido - 0.6) * 0.45;
    vec3 capCol = uCapelli * (0.40 + 0.80 * capLum) * (1.0 + capTono);
    capCol = mix(capCol, capCol * vec3(1.16, 1.08, 0.98), clamp(capTono * 2.5, 0.0, 1.0));
    diffuseColor = vec4(capCol * (0.25 + 0.75 * vCapOmbra.x), 1.0);
  }
  capA = clamp((capA - 0.5) / max(fwidth(capA), 0.0001) + 0.5, 0.0, 1.0);
  if (capA < 0.03) discard;`);
    f = f.replace('#include <tonemapping_fragment>', `{
    vec3 capN = normalize(normal), capV = normalize(vViewPosition), capT = normalize(vCapDir);
    vec3 capL = normalize(mat3(viewMatrix) * vec3(0.15, 1.0, 0.25) + vec3(0.0, 0.0, 0.55));
    vec3 capH = normalize(capL + capV);
    float capS = (capMorbido - 0.6) * 0.5 + (vCapOmbra.y - 0.5) * 0.22;
    float capD1 = dot(normalize(capT + capN * (capS - 0.10)), capH), capD2 = dot(normalize(capT + capN * (capS + 0.24)), capH);
    float capR1 = pow(max(0.0, 1.0 - capD1 * capD1), 70.0), capR2 = pow(max(0.0, 1.0 - capD2 * capD2), 10.0);
    float capLato = smoothstep(-0.3, 0.3, dot(capN, capL));
    vec3 capLuce = min((reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.004)), vec3(1.6));
    vec3 capRif = vec3(0.34) * capR1 * capLum * capLum + (uCapelli * 1.1 + 0.05) * capR2 * 0.5 * (0.3 + 0.9 * capLum);
    gl_FragColor.rgb += capRif * capLuce * capLato * (0.25 + 0.75 * vCapOmbra.x) * uCapRiflesso;
    gl_FragColor.a = capA;
  }
  #include <tonemapping_fragment>`);
    sh.fragmentShader = f;
  }

  /* copia di una scena con la pelle (SkeletonUtils.clone non c'e' nel nostro three r150 a script) */
  function clona(radice) {
    const copia = radice.clone(true), sorg = {}, dest = {};
    radice.traverse(o => { sorg[o.uuid] = o; }); const coppie = [];
    (function giu(a, b) { coppie.push([a, b]); a.children.forEach((c, i) => giu(c, b.children[i])); })(radice, copia);
    const mappa = new Map(coppie);
    coppie.forEach(([a, b]) => {
      if (!a.isSkinnedMesh) return;
      const ossa = a.skeleton.bones.map(o => mappa.get(o));
      b.bind(new T.Skeleton(ossa, a.skeleton.boneInverses), a.bindMatrix);
    });
    return copia;
  }

  /* clip della libreria pronta per un sistema: bacino * altezza del suo bacino */
  function clip(sistema, nome, libreria, anca) {
    clipPronte[sistema] = clipPronte[sistema] || {};
    if (clipPronte[sistema][nome]) return clipPronte[sistema][nome];
    const src = libreria.animations.find(a => a.name === nome); if (!src) return null;
    const c = src.clone();
    c.tracks.forEach(t => { if (/Hips\.position$/.test(t.name)) for (let i = 0; i < t.values.length; i++) t.values[i] *= anca; });
    c.userData = { giro: comeRipetere(c) };
    return (clipPronte[sistema][nome] = c);
  }

  /* Come si ripete una clip, cosi' non scatta mai: le transizioni (alzarsi, sedersi) una volta sola e ferme alla fine;
     le clip che finiscono in una posa diversa da quella d'inizio (giuntura > 6 gradi o 2 cm) avanti e indietro;
     le altre (camminata, corsa, balli fatti per ripetersi) normali. */
  function comeRipetere(c) {
    if (/Transition/i.test(c.name)) return 'una';
    let giuntura = 0;
    for (const t of c.tracks) {
      const v = t.values, n = t.getValueSize(), a = v.slice(0, n), b = v.slice(v.length - n);
      if (n === 4) { const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); giuntura = Math.max(giuntura, 2 * Math.acos(Math.min(1, d)) / 0.105); }
      else giuntura = Math.max(giuntura, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.02);
    }
    return giuntura > 1 ? 'avanti-indietro' : 'ripeti';
  }

  async function carica(sistema) {
    if (!SISTEMI.includes(sistema)) throw new Error('sistema sconosciuto: ' + sistema);
    const [g, lib] = await Promise.all([scarica(BASE + sistema + '/CORPO-' + sistema + '.glb'), scarica(BASE + 'animazioni.glb')]);
    const meta = g.scene.userData.borg;
    const masc = await caricaMaschera(sistema, meta.maschere);
    return { g, lib, meta, masc };
  }

  /* Crea un avatar. Restituisce { root, sistema, meta, pelle, ossa, mixer, indossa, togli, anima, aggiorna, aggancia, tingiPelle, tingiCapelli, unghie, spoglia } */
  async function crea(sistema) { return creaDa(sistema, await carica(sistema)); }
  /* stessa cosa ma subito, coi file gia' arrivati (dati = risultato di carica(sistema)): serve al gioco, che crea avatar a ogni passo */
  function creaDa(sistema, dati) {
    const { g, lib, meta, masc } = dati;
    const root = clona(g.scene); let pelle = null; const ossa = {};
    root.traverse(o => { if (o.isSkinnedMesh) pelle = o; if (o.isBone) ossa[o.name.replace('mixamorig', '')] = o; });
    pelle.material = preparaMateriale(pelle.material, true); pelle.material.userData.kit.uMaschera.value = masc;
    pelle.frustumCulled = false;
    const mixer = new T.AnimationMixer(root);
    const capi = {};                 // slot -> { mesh, meta }
    let coloreCapelli = null;        // colore scelto per i capelli (null = quello naturale del taglio, extras.borg.colori[0])
    let azione = null;

    /* Posa che un capo aggiunge a ogni animazione (meta.posa), per ora le scarpe col tacco: piede in punta (rotazione in piu'
       dell'osso Foot, nello spazio dell'osso), dita piatte (ToeBase all'indietro) e bacino alzato. Lo scheletro non cambia.
       Il mixer non riscrive un osso se la sua animazione da' lo stesso valore di prima (o se non c'e' animazione): per non
       sommare la posa due volte si ricorda il valore prima (pre) e dopo (post) e, se l'osso e' rimasto com'era, si riparte da pre. */
    const extra = { '#bacino': { h: 0 } };   // nome osso -> { pre, post, q } ; '#bacino' -> { pre, post, h }
    const qT = new T.Quaternion();
    let bacinoCapi = 0;                        // quanto alzano il corpo i capi (tacchi)
    const app = { meta: 0, ora: 0 };           // appoggio: quanto alzare/abbassare il corpo perche' i piedi tocchino terra nella clip
    function applicaPosa(dt) {
      app.ora += (app.meta - app.ora) * (dt === undefined ? 1 : Math.min(1, dt * 6));
      extra['#bacino'].h = bacinoCapi + app.ora;
      for (const nome in extra) {
        const e = extra[nome];
        if (nome === '#bacino') { const p = ossa.Hips.position; if (e.post && p.equals(e.post)) p.copy(e.pre); e.pre = (e.pre || new T.Vector3()).copy(p); p.y += e.h; e.post = (e.post || new T.Vector3()).copy(p); continue; }
        const o = ossa[nome]; if (!o) continue;
        if (e.post && o.quaternion.equals(e.post)) o.quaternion.copy(e.pre);
        e.pre = (e.pre || new T.Quaternion()).copy(o.quaternion); o.quaternion.multiply(qT.fromArray(e.q)); e.post = (e.post || new T.Quaternion()).copy(o.quaternion);
      }
    }
    function rifaiPosa() {
      for (const nome in extra) { // torna come prima (senza la posa vecchia)
        const e = extra[nome]; if (!e.pre) continue;
        if (nome === '#bacino') { if (ossa.Hips.position.equals(e.post)) ossa.Hips.position.copy(e.pre); e.pre = e.post = null; continue; }
        if (ossa[nome] && ossa[nome].quaternion.equals(e.post)) ossa[nome].quaternion.copy(e.pre);
        delete extra[nome];
      }
      bacinoCapi = 0;
      Object.values(capi).forEach(c => {
        const ps = c.meta.posa; if (!ps) return;
        Object.entries(ps.ossa || {}).forEach(([n, q]) => { extra[n] = { q }; });
        bacinoCapi += ps.bacino || 0;
      });
      if (azione) app.meta = app.ora = appoggio(azione.getClip());
      applicaPosa();
    }

    /* Punti che toccano terra: a piedi nudi tallone, pianta e punta di ogni piede (presi dalla pianta del corpo a riposo);
       con le scarpe i punti che la scarpa dichiara (meta.contatti: punta del tacco e suola davanti). Nello spazio dell'osso. */
    root.updateMatrixWorld(true);
    const nudi = (() => {
      const P = pelle.geometry.attributes.position, Z = pelle.geometry.attributes._zona, zp = ZONE.indexOf('piede'), r = {};
      for (const [lato, sg] of [['Left', 1], ['Right', -1]]) {
        let tal = null, pun = null; const v = new T.Vector3();
        for (let i = 0; i < P.count; i++) { if (Math.round(Z.getX(i)) !== zp) continue; v.fromBufferAttribute(P, i); if (v.x * sg <= 0 || v.y > 0.02) continue;
          if (!tal || v.z < tal.z) tal = v.clone(); if (!pun || v.z > pun.z) pun = v.clone(); }
        const F = ossa[lato + 'Foot'], Tb = ossa[lato + 'ToeBase'], tb = Tb.getWorldPosition(new T.Vector3());
        r[lato] = [[F, F.worldToLocal(new T.Vector3(tal.x, 0, tal.z))], [Tb, Tb.worldToLocal(new T.Vector3(tb.x, 0, tb.z))], [Tb, Tb.worldToLocal(new T.Vector3(pun.x, 0, pun.z))]];
      }
      return r;
    })();
    function puntiAppoggio() {
      const sc = Object.values(capi).find(c => c.meta.contatti);
      if (!sc) return [...nudi.Left, ...nudi.Right];
      const r = []; for (const lato of ['Left', 'Right']) { const k = sc.meta.contatti[lato]; r.push([ossa[lato + 'Foot'], new T.Vector3().fromArray(k.tacco)], [ossa[lato + 'ToeBase'], new T.Vector3().fromArray(k.punta)]); }
      return r;
    }
    /* Di quanto spostare il corpo in su (o in giu') perche' nella clip il punto piu' basso dei piedi tocchi il pavimento.
       Si prova la clip in 24 istanti (con la posa dei capi), poi si rimettono le ossa com'erano. */
    const cacheApp = {};
    function campioni(c) {
      if (c.userData.campioni) return c.userData.campioni;
      return (c.userData.campioni = c.tracks.map(t => { const pt = T.PropertyBinding.parseTrackName(t.name); return { nome: pt.nodeName.replace('mixamorig', ''), prop: pt.propertyName, f: t.createInterpolant() }; })
        .filter(x => x.prop === 'quaternion' || (x.prop === 'position' && x.nome === 'Hips')));
    }
    function appoggio(c) {
      const sc = Object.values(capi).find(x => x.meta.contatti), k = c.uuid + '|' + (sc ? sc.meta.codice : '');
      if (cacheApp[k] !== undefined) return cacheApp[k];
      const tutte = Object.values(ossa), qs = tutte.map(o => o.quaternion.clone()), hp = ossa.Hips.position.clone(), cs = campioni(c), punti = puntiAppoggio(), v = new T.Vector3();
      let min = 1e9;
      for (let i = 0; i < 24; i++) {
        const t = c.duration * i / 23;
        cs.forEach(x => { const o = ossa[x.nome]; if (!o) return; const val = x.f.evaluate(t); if (x.prop === 'quaternion') o.quaternion.fromArray(val); else o.position.fromArray(val); });
        for (const nome in extra) { if (nome !== '#bacino' && ossa[nome]) ossa[nome].quaternion.multiply(qT.fromArray(extra[nome].q)); }
        ossa.Hips.position.y += bacinoCapi;
        root.updateMatrixWorld(true);
        const inv = new T.Matrix4().copy(root.matrixWorld).invert();
        punti.forEach(([o, p]) => { v.copy(p).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.y < min) min = v.y; });
      }
      tutte.forEach((o, i) => o.quaternion.copy(qs[i])); ossa.Hips.position.copy(hp); root.updateMatrixWorld(true);
      return (cacheApp[k] = /Transition/i.test(c.name) ? 0 : -min);
    }

    function aggiornaZone() {
      const lista = Object.values(capi), coperte = lista.reduce((s, c) => s | bit(c.meta.zone), 0);
      pelle.material.userData.kit.uNascoste.value = coperte;
      lista.forEach(c => { // un capo nasconde le sue zone coperte da capi di strato piu' alto
        const sopra = lista.filter(d => d !== c && (STRATI[d.meta.strato] || 0) > (STRATI[c.meta.strato] || 0)).reduce((s, d) => s | bit(d.meta.zone), 0);
        c.mesh.traverse(o => { if (o.material && o.material.userData.kit) o.material.userData.kit.uNascoste.value = sopra; });
      });
      // cosplay: spegne gli slot che dichiara
      const cos = lista.find(c => c.meta.slot === 'cosplay'), spenti = new Set(cos ? cos.meta.spegne || [] : []);
      lista.forEach(c => { c.mesh.visible = !spenti.has(c.meta.slot); });
    }

    async function indossa(url) {
      const gi = await scarica(url), m = gi.scene.userData.borg;
      if (!m || m.tipo !== 'oggetto') throw new Error('non e\' un oggetto del kit: ' + url);
      if (m.sistema !== sistema) throw new Error(`${m.codice} e' del sistema ${m.sistema}, questo avatar e' ${sistema}`);
      togli(m.slot);
      let mesh;
      if (m.aggancio) { // oggetto rigido su un punto di aggancio
        mesh = gi.scene.clone(true); const p = aggancia(m.aggancio, mesh); if (!p) throw new Error('aggancio mancante: ' + m.aggancio);
      } else {
        mesh = new T.Group(); mesh.name = m.codice;
        gi.scene.traverse(o => {
          if (!o.isSkinnedMesh) return;
          const sk = new T.Skeleton(o.skeleton.bones.map(b => root.getObjectByName(b.name)), o.skeleton.boneInverses);
          const cap = m.slot === 'capelli', mat = preparaMateriale(o.material, false, cap);
          const s = new T.SkinnedMesh(o.geometry, mat); s.frustumCulled = false;
          if (cap) { // il colore scelto si porta nello spazio colore di chi disegna (pagina di prova: sRGB; gioco: lineare)
            mat.userData.kit.uCapRiflesso.value = m.capelli && m.capelli.riflesso !== undefined ? m.capelli.riflesso : 1;
            s.onBeforeRender = ren => { const c = mat.userData.kit.uCapelli.value.set(coloreCapelli || (m.colori && m.colori[0]) || '#3a2618'); if (ren.outputEncoding === T.sRGBEncoding) c.convertSRGBToLinear(); };
          }
          s.bind(sk, pelle.bindMatrix); mesh.add(s);
        });
        root.add(mesh);
      }
      capi[m.slot] = { mesh, meta: m };
      aggiornaZone(); rifaiPosa();
      return m;
    }
    function togli(slot) {
      const c = capi[slot]; if (!c) return;
      c.mesh.parent && c.mesh.parent.remove(c.mesh);
      c.mesh.traverse(o => { if (o.material && o.material.userData.kit) o.material.dispose(); });
      delete capi[slot]; aggiornaZone(); rifaiPosa();
    }
    function aggancia(nome, oggetto) {
      const p = root.getObjectByName('aggancio-' + nome); if (!p) return null;
      p.add(oggetto); return p;
    }
    function anima(nome, o) {
      o = o || {};
      const c = clip(sistema, nome, lib, meta.anca); if (!c) return null;
      const giro = o.unaVolta ? 'una' : c.userData.giro, a = mixer.clipAction(c); a.reset();
      a.setLoop(giro === 'una' ? T.LoopOnce : giro === 'avanti-indietro' ? T.LoopPingPong : T.LoopRepeat); a.clampWhenFinished = giro === 'una';
      if (azione && azione !== a && o.dissolvenza !== 0) a.crossFadeFrom(azione, o.dissolvenza || 0.25, false);
      a.play(); azione = a; app.meta = appoggio(c); if (o.dissolvenza === 0) app.ora = app.meta; return a;
    }
    const av = {
      root, sistema, meta, pelle, ossa, mixer, capi, indossa, togli, aggancia, anima,
      clip: nome => clip(sistema, nome, lib, meta.anca),
      animazioni: () => lib.animations.map(a => a.name),
      aggiorna(dt) { mixer.update(dt); applicaPosa(dt); },
      applicaPosa,                    // per chi muove le ossa da se' (il gioco): da chiamare dopo aver messo la posa delle animazioni
      appoggio,                       // (clip) -> di quanto alzare il corpo perche' i piedi (o le scarpe) tocchino terra
      get bacinoCapi() { return bacinoCapi; },
      get posaExtra() { return extra; },
      tingiPelle(colore) { const base = new T.Color().setRGB(meta.pelleBase[0] / 255, meta.pelleBase[1] / 255, meta.pelleBase[2] / 255), c = new T.Color(colore);
        pelle.material.userData.kit.uPelle.value.setRGB(c.r / Math.max(0.05, base.r), c.g / Math.max(0.05, base.g), c.b / Math.max(0.05, base.b)); },
      unghie(colore, lucide) { const k = pelle.material.userData.kit; if (colore == null) { k.uUnghieOn.value = 0; return; }
        k.uUnghie.value.set(colore); k.uUnghieOn.value = 1; k.uUnghieRug.value = lucide === false ? 0.7 : 0.18; },
      tingiCapelli(colore) { coloreCapelli = colore == null ? null : new T.Color(colore); },   // null = colore naturale del taglio
      get coloreCapelli() { return coloreCapelli; },
      rovescio(si) { pelle.material.userData.kit.uRovescio.value = si ? 1 : 0; },   // prova dei buchi: interno del corpo in magenta
      spoglia() { Object.keys(capi).forEach(togli); mixer.stopAllAction(); pelle.material.dispose(); },
    };
    return av;
  }

  B.AvatarKit = { SISTEMI, ZONE, STRATI, BASE, carica, crea, creaDa, bit, clona, scarica };
})();
