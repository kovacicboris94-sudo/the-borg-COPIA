/* =====================================================================
   BORGO LUME 3D - ACQUA VERA (B3.Acqua)
   Un solo materiale per tutta l'acqua ferma del borgo (laghetto e vasche della fontana):
   - onde fatte da due mappe di normali che scorrono in direzioni diverse + increspature a cerchio
   - riflesso: il laghetto si specchia davvero (seconda camera sotto l'acqua, poca risoluzione,
     un fotogramma si' e uno no); la fontana usa una "foto a 360 gradi" del posto, rifatta solo
     quando cambia l'ora del giorno (non costa niente mentre si gioca)
   - Fresnel: guardando di taglio l'acqua specchia, guardando dall'alto si vede il fondo
   - colore che passa da basso (chiaro, si vede la sabbia con le caustiche) a profondo
   - scintille del sole (o della luna) sulle onde, schiuma lungo la riva
   Velo d'acqua che cade (fontana): strisce che scendono, riflessi e schiuma dove tocca la vasca.
   Grafica "leggera": niente specchio vero, solo la foto a 360 gradi.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T;

  /* ---------- mappa di normali delle onde (si ripete senza giunture) ---------- */
  let mappaOnde = null;
  function normaliOnde() {
    if (mappaOnde) return mappaOnde;
    const S = 256, h = new Float32Array(S * S);
    // somma di onde con frequenze intere (cosi' il bordo combacia) in direzioni sparse + un po' di rumore liscio
    let seme = 7; const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
    const onde = [];
    for (let i = 0; i < 26; i++) {
      const kx = Math.round((caso() - 0.5) * 2 * (2 + i * 0.55)), ky = Math.round((caso() - 0.5) * 2 * (2 + i * 0.55));
      if (!kx && !ky) continue;
      onde.push([kx, ky, 1 / Math.pow(Math.hypot(kx, ky), 1.15), caso() * Math.PI * 2]);
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0; const u = x / S * Math.PI * 2, w = y / S * Math.PI * 2;
      for (const o of onde) { const s = Math.sin(o[0] * u + o[1] * w + o[3]); v += o[2] * (1 - Math.abs(s)) * (1 - Math.abs(s)); }   // creste un po' a punta
      h[y * S + x] = v;
    }
    const dati = new Uint8Array(S * S * 4), F = 3.2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const hx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)], hy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
      let nx = -hx * F, ny = -hy * F, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * S + x) * 4; dati[i] = (nx * 0.5 + 0.5) * 255; dati[i + 1] = (ny * 0.5 + 0.5) * 255; dati[i + 2] = (nz * 0.5 + 0.5) * 255; dati[i + 3] = 255;
    }
    mappaOnde = new T.DataTexture(dati, S, S, T.RGBAFormat);
    mappaOnde.wrapS = mappaOnde.wrapT = T.RepeatWrapping;
    mappaOnde.magFilter = T.LinearFilter; mappaOnde.minFilter = T.LinearMipmapLinearFilter; mappaOnde.generateMipmaps = true;
    mappaOnde.needsUpdate = true;
    return mappaOnde;
  }

  /* ---------- luce del momento (la cambia l'atmosfera) ---------- */
  const luce = {
    sole: new T.Vector3(-7.5, 15, 10.4).normalize(), soleCol: new T.Color(0xffe8be), amb: new T.Color(0xffffff),
    notte: 0, versione: 0
  };
  const materiali = [];
  function atmosfera(nome) {
    const a = B.CFG.atmosfere[nome]; if (!a) return;
    const d = a.soleDir || [-10, 15, -5]; luce.sole.set(d[0], d[1], d[2]).normalize();
    luce.soleCol.setHex(a.sole).multiplyScalar(a.soleInt * 1.25);
    luce.amb.setHex(a.hemiCielo).multiplyScalar(a.hemi * 1.25).add(new T.Color(a.sole).multiplyScalar(a.soleInt * 0.55));
    luce.notte = nome === 'notte' ? 1 : 0;
    luce.versione++;
    materiali.forEach(m => { m.uniforms.uSole.value.copy(luce.sole); m.uniforms.uSoleCol.value.copy(luce.soleCol); m.uniforms.uAmb.value.copy(luce.amb); m.uniforms.uNotte.value = luce.notte; });
  }

  const graficaLeggera = () => { const G = window.Gioco; return !!(G && G.stato && G.stato.grafica === 'leggera'); };

  /* ---------- shader dell'acqua ferma ---------- */
  const VERT = `
    uniform mat4 uMatRifl; uniform vec2 uCentro;
    varying vec3 vMondo; varying vec2 vLoc; varying vec4 vRifl; varying float vDist;
    void main() {
      vec4 m = modelMatrix * vec4(position, 1.0); vMondo = m.xyz;
      vLoc = m.xz - uCentro;          // coordinate in metri rispetto al centro della vasca
      vRifl = uMatRifl * vec4(position, 1.0);
      vec4 mv = viewMatrix * m; vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;
  const FRAG = `
    uniform float uRiflK, uT, uScala, uForza, uUsaRifl, uNotte, uAlfa, uSchiuma, uImpatto, uLati, uRot, uCaust;
    uniform vec2 uForma;            // forma: semiassi dell'ellisse (lati = 0) o apotema del poligono (lati > 0)
    uniform vec3 uSole, uSoleCol, uAmb, uBasso, uProfondo, uSabbia;
    uniform sampler2D uOnde, uRifl; uniform samplerCube uEnv;
    uniform vec4 uCerchi[6];        // increspature: x, z (locali), eta' (s), forza
    varying vec3 vMondo; varying vec2 vLoc; varying vec4 vRifl; varying float vDist;

    // 0 al centro, 1 sul bordo
    float bordo(vec2 p) {
      if (uLati < 0.5) return length(p / uForma);
      float a = atan(p.y, p.x) - uRot, s = 6.2831853 / uLati;
      a = mod(a + s * 0.5, s) - s * 0.5;
      return length(p) * cos(a) / uForma.x;
    }
    void main() {
      vec2 p = vMondo.xz;
      // onde: due strati che scorrono in direzioni diverse, il secondo piu' fine
      vec2 uv1 = p * uScala + vec2(uT * 0.021, uT * 0.013);
      vec2 uv2 = p * uScala * 2.37 + vec2(-uT * 0.017, uT * 0.029);
      vec2 uv3 = p * uScala * 0.43 + vec2(uT * 0.006, -uT * 0.009);
      vec3 n1 = texture2D(uOnde, uv1).xyz * 2.0 - 1.0, n2 = texture2D(uOnde, uv2).xyz * 2.0 - 1.0, n3 = texture2D(uOnde, uv3).xyz * 2.0 - 1.0;
      vec2 pend = (n1.xy * 0.5 + n2.xy * 0.22 + n3.xy * 0.6) * uForza;
      // cerchi nell'acqua (gocce, galleggiante, pesci)
      float spuma = 0.0;
      for (int i = 0; i < 6; i++) {
        vec4 c = uCerchi[i]; if (c.w <= 0.0) continue;
        vec2 d = vLoc - c.xy; float r = length(d), fronte = c.z * 1.35;
        float x = r - fronte, inv = exp(-x * x * 9.0) * exp(-c.z * 1.4) * c.w;
        pend += normalize(d + 1e-4) * sin(x * 22.0) * inv * 0.55;
        spuma += inv * 0.25 * smoothstep(0.08, 0.0, abs(x));
      }
      // velo della fontana che cade nella vasca: onde che partono dall'anello d'impatto
      float e = bordo(vLoc);
      if (uImpatto > 0.0) {
        float r = length(vLoc), x = r - uImpatto;
        float k = exp(-abs(x) * 2.2);
        pend += normalize(vLoc + 1e-4) * sin(x * 16.0 - uT * 9.0) * k * 0.35;
        spuma += smoothstep(0.32, 0.0, abs(x)) * (0.55 + 0.45 * n2.x);
      }
      vec3 N = normalize(vec3(pend.x, 1.0, pend.y));
      vec3 V = normalize(cameraPosition - vMondo);
      float nv = max(dot(N, V), 0.0);
      float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
      fres = clamp(fres * 1.1 + 0.16, 0.0, 0.94);    // un po' piu' specchio del vero: sul telefono si legge meglio

      // riflesso: specchio vero (laghetto) o foto a 360 gradi (fontana)
      vec3 R = reflect(-V, N);
      vec3 rifl = textureCube(uEnv, vec3(R.x, max(R.y, 0.02), R.z)).rgb;
      if (uUsaRifl > 0.5) {
        vec4 q = vRifl; q.xy += pend * 0.045 * q.w;
        rifl = texture2DProj(uRifl, q).rgb;
      }

      // corpo dell'acqua: basso e chiaro sul bordo (si vede la sabbia), profondo al centro
      float prof = smoothstep(1.0, 0.25, e);
      vec3 fondo = uSabbia * (1.0 - prof * 0.5);
      // caustiche sul fondo dove l'acqua e' bassa
      vec2 cp = p * uCaust + n3.xy * 0.9;
      float ca = abs(sin(cp.x * 2.1 + sin(cp.y * 1.3 + uT * 0.6) * 1.7 + uT * 0.5) * sin(cp.y * 2.3 + sin(cp.x * 1.1 - uT * 0.5) * 1.7 - uT * 0.4));
      ca = pow(1.0 - ca, 9.0) * (1.0 - prof) * (1.0 - uNotte * 0.8) * 0.45;
      vec3 corpo = mix(mix(fondo, uBasso, 0.55 + prof * 0.2), uProfondo, prof * 0.9) + ca * vec3(0.6, 0.7, 0.6);
      corpo *= uAmb;
      // luce che passa sotto le creste (verde-azzurro)
      corpo += uBasso * uAmb * max(0.0, n3.x + n1.y * 0.5) * 0.15;

      vec3 col = mix(corpo, rifl, fres * uRiflK);
      // sole o luna sull'acqua: un riflesso stretto e le scintille sulle creste
      vec3 H = normalize(uSole + V);
      float nh = max(dot(N, H), 0.0);
      float spec = pow(nh, 260.0) * 2.4 + pow(nh, 1800.0) * 9.0 + pow(nh, 40.0) * 0.08;
      float scint = step(0.9965, nh) * (0.5 + 0.5 * sin(uT * 7.0 + p.x * 40.0 + p.y * 33.0));
      col += uSoleCol * (spec + scint * 3.0) * (1.0 - uNotte * 0.35);
      // schiuma lungo la riva e dove cade l'acqua
      float riva = smoothstep(0.86, 1.0, e) * (0.55 + 0.45 * sin(e * 60.0 - uT * 1.6 + n1.y * 3.0));
      float sch = clamp(riva * uSchiuma + spuma, 0.0, 1.0) * smoothstep(-0.25, 0.4, n1.x + n2.x + 0.2);
      col = mix(col, uAmb * vec3(0.95, 0.98, 1.0), sch * 0.75);

      float a = mix(uAlfa * 0.62, uAlfa, prof);
      a = clamp(max(a, fres * 1.1) + sch * 0.4 + spec * 0.2, 0.0, 1.0);
      a *= smoothstep(1.03, 0.97, e);   // bordo morbido sulla riva
      gl_FragColor = vec4(col, a);
    }`;

  /* materiale dell'acqua ferma. o: { forma: [rx, rz] o { lati, apotema, rot }, scala, forza, basso, profondo, sabbia, alfa, schiuma, impatto, caust } */
  function materiale(o) {
    o = o || {};
    const poli = o.forma && o.forma.lati;
    const m = new T.ShaderMaterial({
      uniforms: {
        uCentro: { value: new T.Vector2() }, uRiflK: { value: o.riflesso || 1 }, uT: { value: 0 }, uScala: { value: o.scala || 0.22 }, uForza: { value: o.forza || 0.55 },
        uUsaRifl: { value: 0 }, uNotte: { value: luce.notte }, uAlfa: { value: o.alfa || 0.94 }, uSchiuma: { value: o.schiuma === undefined ? 0.6 : o.schiuma },
        uImpatto: { value: o.impatto || 0 }, uCaust: { value: o.caust || 1.6 },
        uLati: { value: poli ? o.forma.lati : 0 }, uRot: { value: poli ? (o.forma.rot || 0) : 0 },
        uForma: { value: poli ? new T.Vector2(o.forma.apotema, o.forma.apotema) : new T.Vector2(o.forma ? o.forma[0] : 1, o.forma ? o.forma[1] : 1) },
        uSole: { value: luce.sole.clone() }, uSoleCol: { value: luce.soleCol.clone() }, uAmb: { value: luce.amb.clone() },
        uBasso: { value: new T.Color(o.basso || '#3f9e9c') }, uProfondo: { value: new T.Color(o.profondo || '#0e4258') }, uSabbia: { value: new T.Color(o.sabbia || '#c8b48a') },
        uOnde: { value: normaliOnde() }, uRifl: { value: null }, uEnv: { value: null }, uMatRifl: { value: new T.Matrix4() },
        uCerchi: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 0, 0, 0)) }
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false
    });
    materiali.push(m);
    return m;
  }

  /* ---------- foto a 360 gradi del posto (riflesso economico) ---------- */
  function fotoAmbiente(pos, dim) {
    const rt = new T.WebGLCubeRenderTarget(dim || 128, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    const cc = new T.CubeCamera(0.3, 900, rt); cc.position.copy(pos);
    return { rt, cc, versione: -1 };
  }

  /* ---------- specchio vero sotto l'acqua (adattato da three.js Reflector, licenza MIT) ---------- */
  function specchio() {
    const rt = new T.WebGLRenderTarget(256, 256, { samples: 0 });
    rt.texture.generateMipmaps = false;
    return { rt, cam: new T.PerspectiveCamera(), n: 0, piano: new T.Plane(), clip: new T.Vector4(), q: new T.Vector4(), pronto: false };
  }
  const _p = new T.Vector3(), _c = new T.Vector3(), _n = new T.Vector3(), _v = new T.Vector3(), _look = new T.Vector3(), _t = new T.Vector3(), _rot = new T.Matrix4();
  let dentro = false;   // niente specchi dentro gli specchi
  function aggiornaSpecchio(S, acque, mesh, renderer, scene, camera, uniforms) {
    _p.setFromMatrixPosition(mesh.matrixWorld); _c.setFromMatrixPosition(camera.matrixWorld);
    _rot.extractRotation(mesh.matrixWorld); _n.set(0, 0, 1).applyMatrix4(_rot);
    _v.subVectors(_p, _c); if (_v.dot(_n) > 0) return false;
    _v.reflect(_n).negate().add(_p);
    _rot.extractRotation(camera.matrixWorld); _look.set(0, 0, -1).applyMatrix4(_rot).add(_c);
    _t.subVectors(_p, _look).reflect(_n).negate().add(_p);
    const vc = S.cam;
    vc.position.copy(_v); vc.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_n); vc.lookAt(_t);
    vc.far = camera.far; vc.updateMatrixWorld();   // (il cielo e' lo sfondo: arriva comunque) vc.projectionMatrix.copy(camera.projectionMatrix);
    const M = uniforms.uMatRifl.value;
    M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    M.multiply(vc.projectionMatrix); M.multiply(vc.matrixWorldInverse); M.multiply(mesh.matrixWorld);
    S.piano.setFromNormalAndCoplanarPoint(_n, _p); S.piano.applyMatrix4(vc.matrixWorldInverse);
    const cl = S.clip.set(S.piano.normal.x, S.piano.normal.y, S.piano.normal.z, S.piano.constant), P = vc.projectionMatrix.elements, q = S.q;
    q.x = (Math.sign(cl.x) + P[8]) / P[0]; q.y = (Math.sign(cl.y) + P[9]) / P[5]; q.z = -1; q.w = (1 + P[10]) / P[14];
    cl.multiplyScalar(2 / cl.dot(q));
    P[2] = cl.x; P[6] = cl.y; P[10] = cl.z + 1 - 0.003; P[14] = cl.w;
    // risoluzione bassa (un terzo dello schermo): il riflesso e' mosso dalle onde, non serve di piu'
    const tela = renderer.domElement, w = Math.max(64, Math.min(640, Math.round(tela.width * 0.38))), h = Math.max(64, Math.min(640, Math.round(tela.height * 0.38)));
    if (S.rt.width !== w || S.rt.height !== h) S.rt.setSize(w, h);
    const vis = acque.map(a => a.visible); acque.forEach(a => { a.visible = false; });
    const rtPrima = renderer.getRenderTarget(), ombre = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled;
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    dentro = true;
    try {
      renderer.setRenderTarget(S.rt); renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, vc);
    } finally {
      dentro = false;
      renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = ombre; renderer.setRenderTarget(rtPrima);
      if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
      acque.forEach((a, i) => { a.visible = vis[i]; });
    }
    return true;
  }

  /* collega una o piu' superfici d'acqua a riflessi e tempo.
     o: { specchio: true (specchio vero, solo per acqua grande e piatta), centro: Vector3 (dove si scatta la foto a 360 gradi),
          nascondi: [oggetti da nascondere nella foto], anim: lista anim della stanza } */
  function collega(acque, o) {
    acque = [].concat(acque);
    const mats = acque.map(a => a.material);
    const foto = fotoAmbiente(o.centro, o.dimFoto || 128);
    const S = o.specchio ? specchio() : null;
    mats.forEach(m => { m.uniforms.uEnv.value = foto.rt.texture; });
    if (S) mats.forEach(m => { m.uniforms.uRifl.value = S.rt.texture; });
    const extra = o.extra || [];   // altri materiali (veli) che usano la stessa foto
    extra.forEach(m => { if (m.uniforms.uEnv) m.uniforms.uEnv.value = foto.rt.texture; });
    const prima = acque[0];
    acque.forEach(a => { a.onBeforeRender = function () { this.material.uniforms.uCentro.value.set(this.matrixWorld.elements[12], this.matrixWorld.elements[14]); }; });
    const centro = prima.onBeforeRender;
    prima.onBeforeRender = function (renderer, scene, camera) {
      centro.call(this);
      if (dentro || renderer.getRenderTarget() !== null) return;
      // foto a 360 gradi: alla prima occhiata e quando cambia la luce (6 viste in un colpo solo, poi niente)
      if (foto.versione !== luce.versione) {
        foto.versione = luce.versione;
        const nasc = acque.concat(o.nascondi || []), vis = nasc.map(a => a.visible); nasc.forEach(a => { a.visible = false; });
        dentro = true;
        try { foto.cc.update(renderer, scene); } finally { dentro = false; nasc.forEach((a, i) => { a.visible = vis[i]; }); }
      }
      if (S) {
        // specchio vero solo da vicino (da lontano basta la foto a 360 gradi) e mai con la grafica leggera
        const dx = camera.matrixWorld.elements[12] - this.matrixWorld.elements[12], dz = camera.matrixWorld.elements[14] - this.matrixWorld.elements[14];
        const usa = !graficaLeggera() && dx * dx + dz * dz < (o.vicino || 48) * (o.vicino || 48);
        if (usa && (S.n++ % 2 === 0 || !S.pronto)) S.pronto = aggiornaSpecchio(S, acque, prima, renderer, scene, camera, prima.material.uniforms) || S.pronto;
        const u = usa && S.pronto ? 1 : 0;
        mats.forEach(m => { m.uniforms.uUsaRifl.value = u; });
      }
    };
    acque.forEach(a => { a.userData.vivo = true; a.frustumCulled = true; });
    if (o.anim) o.anim.push(t => { mats.concat(extra).forEach(m => { m.uniforms.uT.value = t; }); });
    return { foto, specchio: S };
  }

  /* ---------- velo d'acqua che cade (cilindro aperto) ---------- */
  const VERT_VELO = `
    varying vec2 vUv; varying vec3 vMondo; varying vec3 vNor;
    void main() { vUv = uv; vec4 m = modelMatrix * vec4(position, 1.0); vMondo = m.xyz; vNor = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * m; }`;
  const FRAG_VELO = `
    uniform float uT, uRip, uVel; uniform vec3 uAmb, uSole, uSoleCol; uniform sampler2D uOnde; uniform samplerCube uEnv;
    varying vec2 vUv; varying vec3 vMondo; varying vec3 vNor;
    void main() {
      // fili d'acqua lunghi e verticali (la mappa delle onde stirata in altezza) che scorrono verso il basso
      vec2 uv = vec2(vUv.x * uRip, vUv.y * 0.12 + uT * uVel * 0.25);
      vec3 n = texture2D(uOnde, uv).xyz * 2.0 - 1.0, n2 = texture2D(uOnde, vec2(vUv.x * uRip * 2.7 + 0.37, vUv.y * 0.2 + uT * uVel * 0.32)).xyz * 2.0 - 1.0;
      float fili = smoothstep(0.35, 0.9, abs(n.x * 1.2 + n2.x * 0.7));
      vec3 V = normalize(cameraPosition - vMondo), N = normalize(vNor + vec3(n.x, 0.0, n.y) * 0.5);
      float nv = abs(dot(N, V)), fres = 0.12 + 0.88 * pow(1.0 - nv, 3.0);
      vec3 env = textureCube(uEnv, reflect(-V, N)).rgb;
      float giu = 1.0 - vUv.y;                       // 0 in alto, 1 in basso
      float schiuma = smoothstep(0.8, 1.0, giu) * (0.5 + 0.5 * n2.y);
      vec3 col = mix(uAmb * vec3(0.72, 0.86, 0.9), env, fres * 0.8) + uSoleCol * pow(max(dot(reflect(-uSole, N), V), 0.0), 30.0) * 0.6;
      col = mix(col, uAmb * vec3(1.0, 1.0, 1.02), max(fili * 0.45, schiuma * 0.8));
      float a = (0.07 + fili * 0.38 + fres * 0.3) * smoothstep(0.0, 0.08, vUv.y) + schiuma * 0.3;
      gl_FragColor = vec4(col, clamp(a, 0.0, 0.8));
    }`;
  function materialeVelo(rip, vel) {
    const m = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uRip: { value: rip || 3 }, uVel: { value: vel || 0.9 }, uAmb: { value: luce.amb.clone() }, uSole: { value: luce.sole.clone() }, uSoleCol: { value: luce.soleCol.clone() }, uNotte: { value: 0 }, uOnde: { value: normaliOnde() }, uEnv: { value: null } },
      vertexShader: VERT_VELO, fragmentShader: FRAG_VELO, transparent: true, depthWrite: false, side: T.DoubleSide
    });
    materiali.push(m);
    return m;
  }

  /* increspature a cerchio (fino a 6 alla volta) per un materiale d'acqua: tocca(x, z in metri dal centro, forza), passa(dt) */
  function cerchi(mat) {
    const C = mat.uniforms.uCerchi.value;
    return {
      tocca(x, z, f) { let v = C[0]; C.forEach(c => { if (c.w <= 0 || c.z > v.z) v = c; }); v.set(x, z, 0, f || 1); },
      passa(dt) { C.forEach(c => { if (c.w > 0) { c.z += dt; if (c.z > 3) c.w = 0; } }); }
    };
  }

  B.Acqua = { materiale, materialeVelo, collega, cerchi, atmosfera, normaliOnde, luce };
})();
