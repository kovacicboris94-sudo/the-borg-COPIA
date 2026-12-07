// Prove della bicicletta (src/borgo/bici.js, B.Bici, dicembre 2026) e di chi la guida (avatar chibi e avatar di codice).
// Senza browser: three.js e i file del borgo girano in un contesto finto, come in test/avatar-chibi.test.mjs.
//   node test/bici.test.mjs
// Controlla che: la bici si costruisca con numeri veri, in poche chiamate di disegno e pochi triangoli, con geometria e materiali
// in comune; le ruote girino per la strada fatta davvero (non slittano) e la guarnitura col rapporto fisso; i piedi restino sui
// pedali (meno di 1,5 cm) per tutto il giro a ogni velocita', senza stirare la gamba; le mani stiano sulle manopole; rallentando
// non si pedali; da fermi un piede scenda a terra e la bici si appoggi da quel lato; in curva si pieghi verso l'interno senza
// esagerare; salire e scendere non facciano scatti; chi butta via un avatar non butti via la geometria in comune.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- contesto finto ---------- */
function contesto() {
  const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4 * 512 * 512) : nulla(), apply: () => nulla(), set: () => true });
  const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => nulla(), addEventListener() { }, toDataURL: () => '' });
  const mondo = {
    console: { log() { }, warn() { }, error: console.error }, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
    document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
    navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }
  };
  mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
  vm.createContext(mondo);
  const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
  ['src/librerie/three.js', 'src/borgo/configurazione.js', 'src/borgo/base.js', 'src/borgo/avatar.js', 'src/borgo/modelli-glb.js', 'src/borgo/avatar-chibi.js', 'src/borgo/bici.js'].forEach(carica);
  return mondo;
}
const M = contesto(), B = M.B3, T = M.THREE, PI = Math.PI, Bi = B.Bici;

/* il modello chibi, letto a mano dal .glb (come in avatar-chibi.test.mjs) */
{
  const dati = readFileSync('modelli/avatar-chibi.glb'), lj = dati.readUInt32LE(12), js = JSON.parse(dati.subarray(20, 20 + lj).toString('utf8')), bin = dati.subarray(20 + lj + 8);
  const TIPI = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = i => { const a = js.accessors[i], v = js.bufferViews[a.bufferView], C = TIPI[a.componentType], n = a.count * NUM[a.type], da = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0); return new C(bin.buffer.slice(da, da + n * C.BYTES_PER_ELEMENT)); };
  const prim = js.meshes[0].primitives[0], att = prim.attributes, g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(acc(att.POSITION), 3)); g.setAttribute('normal', new T.BufferAttribute(acc(att.NORMAL), 3)); g.setAttribute('uv', new T.BufferAttribute(acc(att.TEXCOORD_0), 2));
  g.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(acc(att.JOINTS_0)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(acc(att.WEIGHTS_0), 4, true)); g.setIndex(new T.BufferAttribute(acc(prim.indices), 1));
  const gi = js.skins[0].joints, genitore = i => gi.findIndex(j => (js.nodes[j].children || []).includes(gi[i]));
  const ass = i => { const p = genitore(i), t = js.nodes[gi[i]].translation || [0, 0, 0], q = p < 0 ? [0, 0, 0] : ass(p); return [t[0] + q[0], t[1] + q[1], t[2] + q[2]]; };
  B.AvatarChibi.prepara({ geometria: g, ossa: gi.map((j, i) => ({ nome: js.nodes[j].name, genitore: genitore(i), pos: ass(i) })), map: new T.Texture() });
}
const KS = B.AvatarChibi.base.scala;
const nuovoAv = chi => chi === 'chibi' ? B.AvatarChibi.crea({}) : B.unisciAvatar(B.creaAvatar({}));
const CHI = ['chibi', 'codice'];

/* ---------- strumenti di misura ---------- */
const veri = o => { let b = true; o.traverse(q => { for (const v of [q.position.x, q.position.y, q.position.z, q.quaternion.x, q.quaternion.y, q.quaternion.z, q.quaternion.w, q.scale.x]) if (!Number.isFinite(v)) b = false; }); return b; };
const mondoDi = (o, x, y, z) => new T.Vector3(x, y, z).applyMatrix4(o.matrixWorld);
// il punto della suola che deve stare sul pedale, e il centro del piano del pedale
function piedi(av) {
  const m = av.bs.F.m, O = av.bk.userData.ossa; av.root.updateMatrixWorld(true);
  return [['pedL', 'L'], ['pedR', 'R']].map(([n, l]) => {
    const ped = mondoDi(O[n], 0, Bi.PED, 0), osso = av.chibi ? av.ossa['pie' + l] : av.parti['g' + l].userData.gin;
    const suola = av.chibi ? mondoDi(osso, 0, -m.ha / KS, m.zb / KS) : mondoDi(osso, 0, -m.L2 - m.ha, m.zb);
    const punta = av.chibi ? mondoDi(osso, 0, -m.ha / KS, m.zt / KS) : suola;      // la punta della scarpa (per il piede a terra)
    return { err: suola.distanceTo(ped), suola, punta, ped };
  });
}
// centro della mano e centro della manopola
function mani(av) {
  const F = av.bs.F, U = av.bk.userData; av.root.updateMatrixWorld(true);
  return [[1, 'bL'], [-1, 'bR']].map(([s, n]) => {
    const go = av.parti[n].userData.go, mm = B.AvatarChibi.base.mano, mano = av.chibi ? mondoDi(go, mm[0] * s, mm[1], mm[2]) : mondoDi(go, 0, -0.145, 0);
    const sz = U.ossa.sterzo.position.z, sy = U.ossa.sterzo.position.y, manopola = mondoDi(U.ossa.sterzo, s * F.gx, F.manY - sy, F.manZ - sz);
    return mano.distanceTo(manopola);
  });
}
// distanza anca-caviglia rispetto alla gamba distesa (solo chibi: ha le ossa)
function gambe(av) { av.root.updateMatrixWorld(true); return ['L', 'R'].map(l => mondoDi(av.ossa['g' + l], 0, 0, 0).distanceTo(mondoDi(av.ossa['pie' + l], 0, 0, 0)) / av.bs.F.L); }
/* una corsa: f(t) = { v, w } velocita' e giro (rad/s). Muove root davvero, come fa il gioco. ogni(av, t, i) a ogni fotogramma */
function corsa(av, f, dur, dt, ogni, st) {
  st = st || { t: 0, v: 0 }; dt = dt || 1 / 60; const n = Math.round(dur / dt), r = av.root;
  for (let i = 0; i < n; i++) { st.t += dt; const c = f(st.t), v = c.v; st.v = v; r.rotation.y += (c.w || 0) * dt; r.position.x += Math.sin(r.rotation.y) * v * dt; r.position.z += Math.cos(r.rotation.y) * v * dt; av.aggiorna(dt, v, st.t); if (ogni) ogni(av, st.t, i); }
  return st;
}
const inSella = chi => { const av = nuovoAv(chi); Bi.monta(av, true); return av; };

/* ---------- il modello ---------- */
console.log('Modello');
const taglia = { chibi: Bi.calcola(nuovoAv('chibi').misure), codice: Bi.calcola() };
for (const chi of CHI) {
  const F = taglia[chi], bk = Bi.crea(F), mesh = []; bk.traverse(o => { if (o.isMesh && o.visible) mesh.push(o); });
  const tri = mesh.reduce((s, o) => s + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0), pelle = bk.userData.mesh, g = pelle.geometry;
  let nan = false; for (const a of ['position', 'normal', 'color']) for (const v of g.attributes[a].array) if (!Number.isFinite(v)) nan = true;
  prova(chi + ': la bici si costruisce con numeri veri (' + g.attributes.position.count + ' vertici)', !nan && veri(bk) && g.attributes.position.count > 1500);
  prova(chi + ': ' + mesh.length + ' chiamate di disegno (al massimo 4) e ' + Math.round(tri) + ' triangoli (al massimo 6000)', mesh.length <= 4 && tri <= 6000 && tri > 1500);
  prova(chi + ': una mesh sola con 7 ossa rigide (telaio, sterzo, due ruote, guarnitura, due pedali)', pelle.isSkinnedMesh && pelle.skeleton.bones.length === 7 && ['telaio', 'sterzo', 'ruotaA', 'ruotaP', 'guarnitura', 'pedL', 'pedR'].every(n => bk.userData.ossa[n] && bk.userData.ossa[n].isBone));
  prova(chi + ': materiale a toni del gioco (stessa sfumatura di B.M), colori nei vertici, niente contorni neri', pelle.material.isMeshToonMaterial && pelle.material.gradientMap === B.M('#fff').gradientMap && pelle.material.vertexColors === true && pelle.children.length === 0 && mesh.every(o => o.material.side !== T.BackSide));
  const bk2 = Bi.crea(F);
  prova(chi + ': due bici della stessa taglia hanno geometria e materiali in comune', bk2.userData.mesh.geometry === g && bk2.userData.mesh.material === pelle.material && bk2.userData.faro.material === bk.userData.faro.material && bk2.userData.faro.geometry === bk.userData.faro.geometry);
  g.computeBoundingBox(); const bb = g.boundingBox;
  prova(chi + ': le ruote toccano terra (y = 0) e la bici e\' lunga fra 1,1 e 1,7 (' + (bb.max.z - bb.min.z).toFixed(2) + ')', Math.abs(bb.min.y) < 0.004 && bb.max.z - bb.min.z > 1.1 && bb.max.z - bb.min.z < 1.7 && bb.max.x < 0.4 && bb.max.y < 1.1);
  // su misura: gamba quasi distesa col pedale in basso, ancora piegabile col pedale in alto; il pedale non tocca terra nemmeno piegati
  const m = F.m, basso = Math.hypot(F.hipY - (F.bby - F.r + Bi.PED + m.ha), F.hipZ - (F.bbz - m.zb)) / F.L, alto = Math.hypot(F.hipY - (F.bby + F.r + Bi.PED + m.ha), F.hipZ - (F.bbz - m.zb)) / F.L;
  prova(chi + ': su misura: gamba distesa al ' + Math.round(basso * 100) + '% col pedale in basso, al ' + Math.round(alto * 100) + '% in alto; pedivella ' + F.r.toFixed(3) + ', sella a ' + F.selY.toFixed(2), basso > 0.8 && basso < 0.97 && alto > 0.4 && F.bby - F.r > 0.07 && F.selY > F.bby && F.manY > F.selY);
  prova(chi + ': la ruota dietro non tocca il tubo della sella e quella davanti non tocca i piedi', F.zr + F.rr < F.bbz - 0.02 && F.zf - F.rr > F.bbz + F.r);
}
prova('due taglie diverse non si pestano i piedi (geometrie distinte), B.BICI resta per chi lo usava', Bi.crea(taglia.chibi).userData.mesh.geometry !== Bi.crea(taglia.codice).userData.mesh.geometry && B.BICI === taglia.codice);
prova('il vetro del fanalino si accende la sera con le finestre del borgo (B.finestreMat)', B.finestreMat.indexOf(Bi.faro) >= 0 && Bi.faro.emissive.getHex() !== 0);

/* ---------- ruote, guarnitura, pedali ---------- */
console.log('Ruote e pedali');
for (const chi of CHI) {
  let peggio = 0, peggioG = 0, piani = true, veriT = true;
  for (const [v, dt] of [[2, 1 / 60], [3.9, 1 / 60], [7, 1 / 60], [11.5, 1 / 60], [7, 1 / 30], [11.5, 1 / 24]]) {
    const av = inSella(chi), F = av.bs ? av.bs.F : Bi.tagliaDi(av); av.aggiorna(0, 0, 0);
    corsa(av, () => ({ v }), 2, dt); const S = av.bs, r0 = S.ruota, s0 = S.strada, z0 = av.root.position.z; let th = S.th, giri = 0;
    corsa(av, () => ({ v }), 4, dt, a => { giri += (a.bs.th - th + 2 * PI) % (2 * PI); th = a.bs.th; a.root.updateMatrixWorld(true); const q = new T.Quaternion(); a.bk.userData.ossa.pedL.getWorldQuaternion(q); const e = new T.Euler().setFromQuaternion(q); if (Math.abs(e.x) > 0.25 || Math.abs(e.z) > 0.1) piani = false; });
    const strada = av.root.position.z - z0; peggio = Math.max(peggio, Math.abs((S.ruota - r0) * F.rr - strada) / strada, Math.abs(S.strada - s0 - strada) / strada);
    peggioG = Math.max(peggioG, Math.abs(giri * Bi.RAPPORTO - (S.ruota - r0)) / (S.ruota - r0)); if (!veri(av.root)) veriT = false;
    if (Math.abs(av.bk.userData.ossa.ruotaP.rotation.x - S.ruota % (2 * PI)) > 1e-6 || av.bk.userData.ossa.ruotaA.rotation.x !== av.bk.userData.ossa.ruotaP.rotation.x) peggio = 9;
  }
  prova(chi + ': le ruote girano per la strada fatta (angolo x raggio = strada, errore ' + (peggio * 100).toFixed(2) + '%) a 2, 3,9, 7 e 11,5 unita\'/s, anche a 24-30 fps', veriT && peggio < 0.005);
  prova(chi + ': la guarnitura gira col rapporto fisso (' + Bi.RAPPORTO + ' giri di ruota per giro di pedali, errore ' + (peggioG * 100).toFixed(2) + '%)', peggioG < 0.01);
  prova(chi + ': i pedali restano piani mentre la guarnitura gira', piani);
}
prova('in curva la ruota segue la strada percorsa lungo l\'arco', (() => { const av = inSella('chibi'); corsa(av, () => ({ v: 6 }), 1); const S = av.bs, r0 = S.ruota; corsa(av, () => ({ v: 6, w: 1.2 }), 4); return Math.abs((S.ruota - r0) * S.F.rr - 24) / 24 < 0.01; })());
prova('contro un muro (velocita\' chiesta ma nessuno spostamento) le ruote e i pedali stanno fermi', (() => { const av = inSella('chibi'); av.aggiorna(1 / 60, 0, 0); const S = av.bs, r0 = S.ruota, t0 = S.th; let t = 0; for (let i = 0; i < 90; i++) { t += 1 / 60; av.aggiorna(1 / 60, 6, t); } return S.ruota === r0 && Math.abs(S.th - t0) < 0.2 && S.giu > 0.9; })());
prova('un salto di posto (cambio stanza) non fa girare le ruote', (() => { const av = inSella('chibi'); const st = corsa(av, () => ({ v: 6 }), 1); const r0 = av.bs.ruota; av.root.position.x += 30; av.aggiorna(1 / 60, 6, st.t + 1 / 60); return Math.abs(av.bs.ruota - r0) < 0.5 && veri(av.root); })());
prova('con av.tappeto = true pedala sul posto (anteprime)', (() => { const av = inSella('chibi'); av.tappeto = true; let t = 0; for (let i = 0; i < 120; i++) { t += 1 / 60; av.aggiorna(1 / 60, 5, t); } return av.root.position.z === 0 && Math.abs(av.bs.ruota * av.bs.F.rr - 10) < 0.3 && av.bs.ped > 0.9; })());

/* ---------- chi guida ---------- */
console.log('Chi guida');
const errMax = {};
for (const chi of CHI) {
  let peggio = 0, peggioM = 0, stesa = 0, corta = 9, ginSu = 9, ginGiu = -9, veriT = true, giriMin = 9, sella = 0;
  for (const [v, dt, w] of [[2, 1 / 60, 0], [3.9, 1 / 60, 0], [7, 1 / 60, 0], [11.5, 1 / 60, 0], [7, 1 / 30, 0], [6, 1 / 60, 1.2], [9, 1 / 60, -0.8]]) {
    const av = inSella(chi); corsa(av, () => ({ v, w }), 2.5, dt); let th = av.bs.th, giri = 0; const durata = Math.max(2, 2.4 * 2 * PI * av.bs.F.rr * Bi.RAPPORTO / v);
    corsa(av, () => ({ v, w }), durata, dt, a => {
      giri += (a.bs.th - th + 2 * PI) % (2 * PI); th = a.bs.th;
      for (const p of piedi(a)) peggio = Math.max(peggio, p.err); for (const e of mani(a)) peggioM = Math.max(peggioM, e);
      if (a.chibi) { for (const g of gambe(a)) { stesa = Math.max(stesa, g); corta = Math.min(corta, g); } const y = mondoDi(a.ossa.ginL, 0, 0, 0).y; ginSu = Math.min(ginSu, y); ginGiu = Math.max(ginGiu, y);
        const anca = mondoDi(a.ossa.gL, 0, 0, 0).add(mondoDi(a.ossa.gR, 0, 0, 0)).multiplyScalar(0.5), F = a.bs.F, c = Math.cos(a.bs.rz), s = Math.sin(a.bs.rz), loc = anca.sub(a.root.position).applyAxisAngle(new T.Vector3(0, 1, 0), -a.root.rotation.y), yb = -loc.x * s + loc.y * c;
        sella = Math.max(sella, Math.abs(yb - F.hipY), Math.abs(loc.z - F.hipZ)); }
      if (!veri(a.root)) veriT = false;
    });
    giriMin = Math.min(giriMin, giri / 2 / PI);
  }
  errMax[chi] = peggio;
  prova(chi + ': i piedi restano sui pedali per tutto il giro (errore massimo ' + (peggio * 100).toFixed(2) + ' cm, tetto 1,5) a 2, 3,9, 7, 11,5 unita\'/s, a 30 fps e in curva', veriT && giriMin >= 2 && peggio < 0.015);
  prova(chi + ': le mani stanno sulle manopole (errore massimo ' + (peggioM * 100).toFixed(2) + ' cm), anche col manubrio girato', peggioM < (chi === 'chibi' ? 0.02 : 0.03));
  if (chi === 'chibi') {
    prova('chibi: la gamba non si stira mai (al massimo ' + Math.round(stesa * 100) + '% della lunghezza) e si piega fino al ' + Math.round(corta * 100) + '%', stesa < 0.985 && corta > 0.4 && corta < 0.75);
    prova('chibi: il ginocchio sale e scende col pedale (' + ((ginGiu - ginSu) * 100).toFixed(1) + ' cm)', ginGiu - ginSu > 0.05);
    prova('chibi: il bacino resta sulla sella (scarto massimo ' + (sella * 100).toFixed(2) + ' cm)', sella < 0.012);
  }
}
prova('pedalando la gamba e\' la cinematica dell\'avatar, non una posa: il piede sinistro e il destro sono sfasati di mezzo giro', (() => { const av = inSella('chibi'); corsa(av, () => ({ v: 5 }), 2); let su = 0, n = 0; corsa(av, () => ({ v: 5 }), 3, 1 / 60, a => { const p = piedi(a); n++; const yc = a.bs.F.bby + Bi.PED; if ((p[0].ped.y > yc) !== (p[1].ped.y > yc) && Math.abs(p[0].ped.y + p[1].ped.y - 2 * yc) < 0.004) su++; }); return su / n > 0.95; })());
prova('il busto si piega in avanti di piu\' quando si va forte', (() => { const a = inSella('chibi'), b = inSella('chibi'); corsa(a, () => ({ v: 2 }), 3); corsa(b, () => ({ v: 11 }), 3); return b.bs.piega > a.bs.piega + 0.05 && b.ossa.busto.rotation.x > a.ossa.busto.rotation.x + 0.05 && b.bs.piega < 0.6; })());

/* ---------- ruota libera e piede a terra ---------- */
console.log('Rallentare e fermarsi');
for (const chi of CHI) {
  const av = inSella(chi), st = corsa(av, () => ({ v: 8 }), 2.5); let v = 8, libera = 0, pedalaAncora = 0, t0 = st.t;
  const S = av.bs, r0 = S.ruota, th0 = S.th; let th = S.th, giri = 0;
  corsa(av, () => { v *= Math.exp(-3.2 / 60); return { v: v < 0.01 ? 0 : v }; }, 0.8, 1 / 60, a => { giri += Math.abs(((a.bs.th - th + 3 * PI) % (2 * PI)) - PI); th = a.bs.th; if (st.t - t0 > 0.35 && a.bs.sp > 1.5) { if (a.bs.ped < 0.15) libera++; else pedalaAncora++; } }, st);
  prova(chi + ': rallentando non si pedala (ruota libera): le ruote girano ancora, la guarnitura quasi niente', libera > 10 && pedalaAncora === 0 && (S.ruota - r0) > 6 && giri < (S.ruota - r0) / Bi.RAPPORTO * 0.6);
  corsa(av, () => { v *= Math.exp(-3.2 / 60); return { v: v < 0.01 ? 0 : v }; }, 3.5, 1 / 60, null, st);
  const p = piedi(av), giu = S.lato > 0 ? 0 : 1, su = 1 - giu, U = av.bk.userData, cima = mondoDi(av.bk, 0, 1, 0).sub(mondoDi(av.bk, 0, 0, 0)), lato = cima.x * Math.cos(av.root.rotation.y) - cima.z * Math.sin(av.root.rotation.y);
  prova(chi + ': da fermo un piede scende a terra (la punta a ' + (p[giu].punta.y * 100).toFixed(2) + ' cm da terra), l\'altro resta sul pedale (' + (p[su].err * 100).toFixed(2) + ' cm)', S.giu > 0.98 && Math.abs(p[giu].punta.y) < 0.015 && p[su].err < 0.015 && p[giu].err > 0.08 && veri(av.root));
  prova(chi + ': e la bici si appoggia dalla parte del piede a terra (' + (Math.abs(S.rz) * 180 / PI).toFixed(1) + ' gradi), con le pedivelle in piano', lato * S.lato > 0.05 && Math.abs(S.rz) > 0.05 && Math.abs(S.rz) < 0.2 && Math.abs(Math.cos(S.th)) < 0.05 && Math.sin(S.th) * S.lato < 0 && Math.abs(U.ossa.guarnitura.rotation.x - S.th) < 1e-9);
  if (chi === 'chibi') prova('chibi: il piede a terra non stira la gamba (' + Math.round(gambe(av)[giu] * 100) + '%) e sta di fianco alla bici, fuori dal pedale', gambe(av)[giu] < 0.985 && Math.abs(p[giu].suola.x - av.root.position.x) > av.bs.F.px);
  const r1 = S.ruota; corsa(av, () => ({ v: 0 }), 1, 1 / 60, null, st);
  prova(chi + ': da fermo le ruote non girano', S.ruota === r1);
  let salto = 0, prima = null; corsa(av, t => ({ v: Math.min(6, (t - st.t0) * 5) }), 2, 1 / 60, a => { const q = piedi(a)[giu].suola.sub(a.root.position); if (prima) salto = Math.max(salto, q.distanceTo(prima)); prima = q; }, Object.assign(st, { t0: st.t }));
  prova(chi + ': ripartendo il piede torna sul pedale senza scatti (' + (piedi(av)[giu].err * 100).toFixed(2) + ' cm, passo massimo ' + (salto * 100).toFixed(1) + ' cm a fotogramma)', S.giu < 0.02 && piedi(av)[giu].err < 0.015 && salto < 0.06 && S.ped > 0.9);
}

/* ---------- piega in curva ---------- */
console.log('Curve');
for (const chi of CHI) {
  const av = inSella(chi); corsa(av, () => ({ v: 7 }), 2); const dritto = Math.abs(av.bs.rz);
  let mx = 0; corsa(av, () => ({ v: 7, w: 1.5 }), 2.5, 1 / 60, a => { mx = Math.max(mx, Math.abs(a.bs.rz)); });
  // il centro della curva sta dalla parte verso cui la direzione gira: la cima della bici deve andare da quella parte
  const r = av.root; r.updateMatrixWorld(true); const cima = mondoDi(av.bk, 0, 1, 0).sub(mondoDi(av.bk, 0, 0, 0)), versoCentro = cima.x * Math.cos(r.rotation.y) - cima.z * Math.sin(r.rotation.y);
  prova(chi + ': dritto non piega (' + dritto.toFixed(3) + '), in curva piega verso l\'interno (' + (mx * 180 / PI).toFixed(1) + ' gradi) e chi guida piega con la bici', dritto < 0.05 && versoCentro > 0.1 && mx > 0.15 && Math.abs(av.corpo.rotation.z - av.bk.rotation.z) < 1e-6 && av.bk.rotation.z === av.bs.rz);
  prova(chi + ': il manubrio gira dalla parte della curva', av.bs.sterzo > 0.05 && av.bs.sterzo <= 0.5);
  let mx2 = 0, mxS = 0; corsa(av, t => ({ v: 11.5, w: Math.sin(t * 9) > 0 ? 9 : -9 }), 3, 1 / 60, a => { mx2 = Math.max(mx2, Math.abs(a.bs.rz)); mxS = Math.max(mxS, Math.abs(a.bs.sterzo)); });
  prova(chi + ': anche girando di colpo a tutta velocita\' la piega ha un tetto (' + (mx2 * 180 / PI).toFixed(1) + ' gradi, massimo 24) e i numeri restano veri', mx2 < 0.42 && mxS <= 0.56 && veri(av.root));
  corsa(av, () => ({ v: 7 }), 2);
  prova(chi + ': tornando dritto si raddrizza', Math.abs(av.bs.rz) < 0.05 && Math.abs(av.bs.sterzo) < 0.05);
}

/* ---------- salire e scendere ---------- */
console.log('Salire e scendere');
// punti del corpo rispetto a root: caviglie (o suole), mani, testa
function punti(av) { av.root.updateMatrixWorld(true); const o = av.chibi ? [av.ossa.pieL, av.ossa.pieR, av.ossa.goL, av.ossa.goR, av.ossa.testa] : [av.parti.gL.userData.gin, av.parti.gR.userData.gin, av.parti.bL.userData.go, av.parti.bR.userData.go, av.testa]; return o.map(q => mondoDi(q, 0, av.chibi ? 0 : -0.14, 0).sub(av.root.position)); }
for (const chi of CHI) {
  for (const v of [0, 4.6]) {
    const av = nuovoAv(chi), st = corsa(av, () => ({ v }), 1.5); let salto = 0, prima = punti(av), scala0 = null, scalaSalto = 0, aPiedi = 0;
    corsa(av, () => ({ v }), 1, 1 / 60, a => { const p = punti(a); p.forEach((q, i) => { aPiedi = Math.max(aPiedi, q.distanceTo(prima[i])); }); prima = p; }, st);   // quanto si muove gia' camminando
    const segui = a => { const p = punti(a); p.forEach((q, i) => { salto = Math.max(salto, q.distanceTo(prima[i])); }); prima = p; if (a.bk) { if (scala0 !== null) scalaSalto = Math.max(scalaSalto, Math.abs(a.bk.scale.x - scala0)); scala0 = a.bk.scale.x; } };
    Bi.monta(av); const subito = av.bic; corsa(av, () => ({ v }), 1.5, 1 / 60, segui, st);
    const inSellaOk = av.bic > 0.99 && av.bk && av.bk.parent === av.root && av.bk.scale.x > 0.99 && av.bk.visible && (v === 0 ? av.bs.giu > 0.95 : piedi(av).every(p => p.err < 0.015));
    Bi.smonta(av); const ancora = !!av.bk; corsa(av, () => ({ v }), 1.5, 1 / 60, segui, st);
    prova(chi + ' a ' + v + ': si sale e si scende senza scatti (passo massimo ' + (salto * 100).toFixed(1) + ' cm a fotogramma, camminando ' + (aPiedi * 100).toFixed(1) + '): la bici compare, e sparisce quando si e\' di nuovo in piedi', subito < 0.05 && inSellaOk && ancora && salto < Math.max(0.075, aPiedi * 1.25) && scalaSalto < 0.12 && !av.bk && !av.root.getObjectByName('bici') && av.bic < 0.01 && veri(av.root));
    prova(chi + ' a ' + v + ': sceso, torna come prima (corpo dritto e al centro)', Math.abs(av.corpo.rotation.z) < 1e-3 && Math.abs(av.corpo.position.x) < 1e-3 && Math.abs(av.corpo.position.z) < 1e-3 && (av.chibi ? av.passo.G.wik > 0.99 : true));
  }
}
prova('risalire mentre la bici sta sparendo riusa la stessa bici', (() => { const av = inSella('chibi'); corsa(av, () => ({ v: 3 }), 1); const bk = av.bk; Bi.smonta(av); const st = corsa(av, () => ({ v: 3 }), 0.1); Bi.monta(av); corsa(av, () => ({ v: 3 }), 1, 1 / 60, null, st); return av.bk === bk && bk.parent === av.root && av.bic > 0.98; })());
prova('monta(av, true) e smonta(av, true) sono immediati', (() => { const av = nuovoAv('codice'); Bi.monta(av, true); const a = av.bic === 1 && !!av.bk; Bi.smonta(av, true); return a && av.bic === 0 && !av.bk && av.root.children.every(c => c.name !== 'bici'); })());
prova('con dt = 0 e senza bici montata (solo av.bicT) i numeri restano veri', (() => { const av = nuovoAv('chibi'); av.bicT = 1; let t = 0; av.aggiorna(0, 0, 0); for (let i = 0; i < 60; i++) { t += 1 / 60; av.root.position.z += 0.05; av.aggiorna(1 / 60, 3, t); } av.aggiorna(0, 3, t); return veri(av.root) && av.bic > 0.9 && !av.bk && av.bs && av.bs.ruota > 0; })());

/* ---------- memoria ---------- */
console.log('Memoria');
prova('buttare via un avatar con la bici montata non butta via geometria e materiali in comune', (() => {
  let buttati = 0; const conta = () => { buttati++; }, F = taglia.codice, g = Bi.crea(F).userData.mesh.geometry; g.addEventListener('dispose', conta); Bi.materiale.addEventListener('dispose', conta); Bi.faro.addEventListener('dispose', conta);
  const a = nuovoAv('codice'); Bi.monta(a, true); corsa(a, () => ({ v: 3 }), 0.5); B.liberaAvatar(a);
  const c = nuovoAv('chibi'); Bi.monta(c, true); corsa(c, () => ({ v: 3 }), 0.5); B.liberaAvatar(c);
  return buttati === 0 && !a.bk && !c.bk && Bi.crea(F).userData.mesh.geometry === g && !!g.attributes.position;
})());

/* ---------- il gioco ---------- */
console.log('Nel gioco');
const leggi = f => readFileSync(f, 'utf8'), pp = leggi('src/borgo/programma-principale.js'), am = leggi('src/online/amici.js'), ag = leggi('src/borgo/agenti-ia.js'), pag = leggi('src/pagina.html');
prova('la pagina carica bici.js dopo gli avatar e prima del programma principale', (() => { const a = pag.indexOf('avatar-chibi.js'), b = pag.indexOf('src/borgo/bici.js'), c = pag.indexOf('programma-principale.js'); return a > 0 && b > a && c > b; })());
prova('il giocatore sale e scende con B.Bici (pulsante #btn-bici) e B.app.creaBici resta', /B\.Bici\.monta\(io\.av/.test(pp) && /B\.Bici\.smonta\(io\.av\)/.test(pp) && /setBici, creaBici/.test(pp) && /id="btn-bici"/.test(pag));
prova('nessuno fa piu\' girare le ruote a mano con la velocita\' (lo fa B.Bici con la strada fatta)', !/ruote\.forEach/.test(pp) && !/ruote\.forEach/.test(am) && !/geometry\.dispose\(\); q\.material\.dispose/.test(am));
prova('amici online e Ada e Teo usano la stessa bici (monta / smonta)', /B\.Bici\.monta\(a\.av\)/.test(am) && /B\.Bici\.smonta\(a\.av/.test(am) && /B\.Bici\.monta\(e\.av\)/.test(ag) && /B\.Bici\.smonta\(e\.av\)/.test(ag));

console.log('\nErrore massimo piede-pedale: chibi ' + (errMax.chibi * 100).toFixed(2) + ' cm, avatar di codice ' + (errMax.codice * 100).toFixed(2) + ' cm');
console.log(ok + ' prove riuscite, ' + ko + ' fallite');
if (ko) process.exit(1);
