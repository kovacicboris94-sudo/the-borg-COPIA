/* =====================================================================
   BORGO LUME 3D - IL MONDO: la piazza (edifici, fontana, alberi, lampioni,
   belvedere con scale, dettagli). Tutto e' costruito da codice con forme 3D,
   materiali "cartone animato" e contorni scuri.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3, T = B.T, M = B.M, mesh = B.mesh, rnd = B.rnd, CFG = B.CFG;
  const PI = Math.PI;

  /* ---------- collisioni (invisibili): scatole e cerchi sul piano ---------- */
  const ostacoli = [];
  const ostBox = (cx, cz, w, d) => ostacoli.push({ t: 'b', x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 });
  const ostCer = (x, z, r) => ostacoli.push({ t: 'c', x, z, r });

  /* belvedere (secondo livello): altezza e scale */
  const DZ = 26.8;   // il gruppo centrale (fontana, panchine, lampioni...) e' spostato al centro della piazza
  const BEL = { h: 1.1, x0: -7, x1: 7, z0: 24.5 + DZ, z1: 29.7 + DZ, sx: 1.6, passi: 5, prof: 0.5 };
  // altezza del suolo in un punto (per far salire l'avatar sulle scale)
  function altezza(x, z) {
    if (B.Attivita) { const h = B.Attivita.alt(x, z); if (typeof h === 'number') return h; }   // pontile del laghetto
    if (z >= BEL.z0 && z <= BEL.z1 && x >= BEL.x0 && x <= BEL.x1) return BEL.h;
    const zs = BEL.z0 - BEL.passi * BEL.prof;
    if (Math.abs(x) <= BEL.sx + 0.1 && z > zs && z < BEL.z0) { const i = Math.min(BEL.passi - 1, Math.floor((z - zs) / BEL.prof)); return BEL.h * (i + 1) / BEL.passi; }
    return 0;
  }

  /* ---------- panchina del borgo: fianchi di ferro battuto con bracciolo a ricciolo, doghe di legno, schienale inclinato con la cimasa ad arco ----------
     Solo il modello (un gruppo con il centro a terra, schienale verso -z). Misure che contano per chi si siede:
     piano della seduta a 0,585 (come prima), larga 2 m, schienale dietro z = -0,3. Posti e collisioni li mette panchina() piu' sotto. */
  let pezziPanchina = null;
  function modelloPanchina() {
    if (!pezziPanchina) {
      const arco = new T.Shape(); arco.moveTo(-0.9, 0); arco.lineTo(0.9, 0); arco.lineTo(0.9, 0.1); arco.quadraticCurveTo(0, 0.3, -0.9, 0.1); arco.lineTo(-0.9, 0);
      const cimasa = new T.ExtrudeGeometry(arco, { depth: 0.055, bevelEnabled: false, curveSegments: 8 }); cimasa.translate(0, 0, -0.0275);
      pezziPanchina = {
        doga: new T.BoxGeometry(1.92, 0.055, 0.145), asse: new T.BoxGeometry(1.8, 0.19, 0.05), cimasa,
        gambaDavanti: new T.BoxGeometry(0.07, 0.84, 0.07), montante: new T.BoxGeometry(0.07, 1.34, 0.07), longherone: new T.BoxGeometry(0.06, 0.07, 0.6),
        bracciolo: new T.BoxGeometry(0.1, 0.055, 0.7), ricciolo: new T.TorusGeometry(0.07, 0.026, 5, 9), piede: new T.BoxGeometry(0.13, 0.05, 0.13),
        traversa: new T.BoxGeometry(1.86, 0.05, 0.05), borchia: new T.CylinderGeometry(0.06, 0.06, 0.03, 8), pomo: new T.SphereGeometry(0.055, 6, 4)
      };
    }
    const P = pezziPanchina, g = new T.Group(), fer = M('#2c2431'), leg = M('#8a5a35'), leg2 = leg, oro = M('#e3a63a');   // (un solo legno: un materiale in piu' vorrebbe dire un disegno in piu' per ogni zona della piazza)
    const INCL = -0.105;   // lo schienale pende un po' all'indietro
    const zSch = y => -0.3 + y * Math.tan(INCL);
    // seduta: quattro doghe, quella davanti arrotondata in giu'
    [-0.24, -0.08, 0.08, 0.24].forEach((z, i) => { const d = mesh(P.doga, i % 2 ? leg2 : leg, { y: i === 3 ? 0.55 : 0.5575, z, lb: 0.012 }); if (i === 3) d.rotation.x = 0.16; g.add(d); });
    // schienale: due assi e la cimasa ad arco con la borchia d'oro
    [0.86, 1.08].forEach((y, i) => { const a = mesh(P.asse, i ? leg : leg2, { y, z: zSch(y) + 0.005, lb: 0.012 }); a.rotation.x = INCL; g.add(a); });
    { const c = mesh(P.cimasa, leg, { y: 1.2, z: zSch(1.26) + 0.005, l: 0.012 }); c.rotation.x = INCL; g.add(c); const b = mesh(P.borchia, oro, { y: 1.29, z: zSch(1.29) + 0.04 }); b.rotation.x = PI / 2 + INCL; g.add(b); }
    // fianchi di ferro
    [-1, 1].forEach(s => {
      const x = s * 0.94;
      g.add(mesh(P.gambaDavanti, fer, { x, y: 0.42, z: 0.27, lb: 0.012 }));
      const m = mesh(P.montante, fer, { x, y: 0.67, z: zSch(0.67) - 0.045, lb: 0.012 }); m.rotation.x = INCL; g.add(m);
      g.add(mesh(P.pomo, fer, { x, y: 1.37, z: zSch(1.37) - 0.045 }));
      g.add(mesh(P.longherone, fer, { x: s * 0.92, y: 0.495, z: -0.03 }));
      g.add(mesh(P.bracciolo, leg2, { x, y: 0.865, z: -0.04, lb: 0.012 }));
      const r = mesh(P.ricciolo, fer, { x, y: 0.745, z: 0.375 }); r.rotation.y = PI / 2; g.add(r);
      g.add(mesh(P.piede, fer, { x, y: 0.025, z: 0.27, lb: 0.01 })); g.add(mesh(P.piede, fer, { x, y: 0.025, z: -0.345, lb: 0.01 }));
    });
    g.add(mesh(P.traversa, fer, { y: 0.3, z: -0.03 }));
    return g;
  }
  B.modelloPanchina = modelloPanchina;

  function costruisci(scene, radice) {
    const sedili = [], luci = [], anim = [], fadeVoci = [], fiori = [], porte = [], toccabili = [], aloni = [], mats = { acqua: [] };
    const blob = (r, col, o) => mesh(new T.IcosahedronGeometry(r, 2), M(col), Object.assign({ l: 0.03 }, o || {}));
    const legno = '#5c3822', legnoChiaro = '#8a5a35', pietra = '#b3a29b', pietraScura = '#7d6f78';
    const gm = M('#fff').gradientMap;
    const PZ = CFG.plaza;

    /* ---------- suolo: il selciato della piazza (sotto l'isola e attorno c'e' il cosmo, js/mura-cosmo.js) ---------- */
    const W = PZ.w, D = PZ.d, CZ = PZ.cz;
    // pietre irregolari con rilievo e macchie di colore (B3.PM, piazza-modelli.js)
    const suolo = B.PM.suolo(W, D, [W / 6, D / 6]); suolo.position.z = CZ; scene.add(suolo);
    // disco a mosaico attorno alla fontana
    const mo = B.PM.discoAnelli(6.3); mo.position.set(0, 0.02, 3.2 + DZ); scene.add(mo);   // anelli di pietra e stella della cometa

    /* ---------- edificio generico ---------- */
    function trave(g, w, h, x, y, z, rz) { const b = mesh(new T.BoxGeometry(w, h, 0.1), M(legno), { x, y, z, lb: 0.012 }); if (rz) b.rotation.z = rz; g.add(b); }
    function finestra(g, x, y, w, h, zf, o) {
      o = o || {};
      g.add(mesh(new T.BoxGeometry(w + 0.2, h + 0.2, 0.1), M(legno), { x, y, z: zf, lb: 0.015 }));
      const v = new T.Mesh(new T.PlaneGeometry(w, h), B.Mluce('#ffc060', 0.95)); v.position.set(x, y, zf + 0.056); g.add(v);
      g.add(mesh(new T.BoxGeometry(0.06, h, 0.04), M(legno), { x, y, z: zf + 0.07 })); g.add(mesh(new T.BoxGeometry(w, 0.06, 0.04), M(legno), { x, y, z: zf + 0.07 }));
      g.add(mesh(new T.BoxGeometry(w + 0.4, 0.09, 0.26), M(pietra), { x, y: y - h / 2 - 0.1, z: zf + 0.1, lb: 0.012 }));
      if (o.persiane) [-1, 1].forEach(s => g.add(mesh(new T.BoxGeometry(w * 0.45, h + 0.12, 0.06), M(o.persiane), { x: x + s * (w / 2 + w * 0.3), y, z: zf + 0.02, lb: 0.012 })));
      if (o.fiori) {
        g.add(mesh(new T.BoxGeometry(w + 0.1, 0.22, 0.28), M('#6a4a30'), { x, y: y - h / 2 - 0.28, z: zf + 0.2, lb: 0.012 }));
        for (let i = 0; i < 8; i++) fiori.push([g.position.x + x - w / 2 + 0.1 + i * (w / 7), y - h / 2 - 0.1, g.position.z + zf + 0.2 + rnd(-0.06, 0.06), 'f']);
      }
    }
    // ruota attorno a (cx,cz) i fiori generati dopo l'indice f0 (la rotazione di un gruppo non li sposta)
    function ruotaFiori(f0, cx, cz, th) {
      const s = Math.sin(th), c = Math.cos(th);
      for (let i = f0; i < fiori.length; i++) { const f = fiori[i], dx = f[0] - cx, dz = f[2] - cz; f[0] = cx + dx * c + dz * s; f[2] = cz - dx * s + dz * c; }
    }

    // insegna al neon della Sala Giochi
    B.texInsegnaGiochi = B.texInsegnaGiochi || function (w, h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a1040'); g.addColorStop(1, '#0c0722');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      const neon = (col, lw, inset) => { x.strokeStyle = col; x.lineWidth = lw; x.shadowColor = col; x.shadowBlur = 22; x.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset); };
      neon('#ff3fb4', 10, 14); neon('#39e6ff', 5, 30); x.shadowBlur = 0;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '900 ' + Math.round(h * 0.52) + 'px "Arial Black",Impact,sans-serif';
      x.shadowColor = '#ffe14a'; x.shadowBlur = 30; x.fillStyle = '#fff6c0'; x.fillText('SALA GIOCHI', w * 0.5, h * 0.46);
      x.shadowColor = '#39e6ff'; x.shadowBlur = 18; x.fillStyle = '#39e6ff'; x.font = '800 ' + Math.round(h * 0.17) + 'px Arial,sans-serif';
      x.fillText('GO-KART  \u2022  PAINTBALL', w * 0.5, h * 0.8); x.shadowBlur = 0;
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
    };
    // ombra finta alla base e luce calda davanti alla facciata: gli edifici della piazza finiscono in due sole mesh, quelli costruiti dopo ne hanno una loro
    let baseEdifici = [];
    const luciTerra = [B.PM.matLuceTerra()];
    function edificio(o) {
      // colori meno "pastello": intonaci, legni e tende portati a tinte piu' vere (le definizioni restano quelle scelte)
      const nat = B.naturale;
      o = Object.assign({}, o, { muro: nat(o.muro, 1), muroSopra: nat(o.muroSopra || o.muro, 0.9), persiane: o.persiane ? nat(o.persiane, 0.7) : o.persiane, tendaA: nat(o.tendaA || '#e8dcc8', 0.8), tendaB: nat(o.tendaB || '#d9534f', 0.75) });
      const w = o.w, d = o.d, h1 = 2.7, h2 = 2.0, H = h1 + h2, g = new T.Group(); g.position.set(o.x, 0, o.z); scene.add(g); const f0 = fiori.length;
      // collisione, rotazione e fiori: uguali per tutti gli edifici
      const fine = () => {
        const q90 = Math.abs(Math.sin(o.rot || 0)) > 0.5;
        ostBox(o.x, o.z, (q90 ? d : w) + 0.2, (q90 ? w : d) + 0.2);
        if (o.rot) { g.rotation.y = o.rot; ruotaFiori(f0, o.x, o.z, o.rot); }
        const voce = { x: o.x, z: o.z, w: q90 ? d : w, d: q90 ? w : d, rot: o.rot || 0, wf: w, df: d };
        if (baseEdifici) baseEdifici.push(voce);
        else { scene.add(B.PM.ombreBase([voce])); scene.add(B.PM.luciFacciata([{ x: voce.x, z: voce.z, rot: voce.rot, w: voce.wf, d: voce.df }])); }
        g.userData.edificio = true; return g;
      };
      // le abitazioni (casa del giocatore, case di Ada e Teo, case e ville dei lotti) sono case medievali (src/borgo/case-medievali.js)
      if (o.abitazione && B.casaMedievale) { B.casaMedievale(g, o); return fine(); }
      // stile moderno (src/borgo/stile-moderno.js): palazzo con vetrina, insegna illuminata e luci viola
      if (B.Moderno) {
        const IW = o.insegnaGiochi ? 5.7 : o.insegnaLtc ? 5.4 : o.insegnaScacchi ? 5.0 : 3.0, IH = o.insegnaGiochi ? 1.5 : o.insegnaLtc ? 0.98 : o.insegnaScacchi ? 1.0 : 0.72;
        const mat = new T.MeshBasicMaterial({ map: o.insegnaGiochi ? B.texInsegnaGiochi(1024, 270) : o.insegnaLtc ? B.texInsegnaLTC(1024, 186) : o.insegnaScacchi && B.texInsegnaScacchi ? B.texInsegnaScacchi(1024, 205) : (o.insegnaTex || B.texInsegna(o.senzaNome ? '' : o.nome, 512, 123, o.insegnaStile)), transparent: true });
        B.Moderno.negozio(g, o, { mat, IW: Math.min(IW, o.w - 0.2), IH: IH * Math.min(1, (o.w - 0.2) / IW) });
        return fine();
      }
      const zb = d / 2, zu = (d + 0.5) / 2;
      B.PM.basamento(g, w, d, 0.5);
      // muri a intonaco di calce (chiazze, crepe sottili), con il piede un po' piu' scuro
      const intonaco = c => B.texIntonaco ? B.PM.matSuperficie('int' + c, () => B.texIntonaco(c)) : M(c);
      g.add(mesh(B.PM.scatolaUV(w, h1 - 0.5, d, 2.6, 0.22), intonaco(o.muro), { y: 0.5 + (h1 - 0.5) / 2, lb: 0.03 }));
      B.PM.cantonali(g, w, d, 0.5, h1 - 0.1);
      g.add(mesh(B.PM.scatolaUV(w + 0.5, h2, d + 0.5, 2.6, 0.1), intonaco(o.muroSopra || o.muro), { y: h1 + h2 / 2, lb: 0.03 }));
      B.PM.mensole(g, w + 0.3, zb + 0.25, h1, legno);
      B.PM.traviLati(g, w + 0.5, d + 0.5, h1, h2, legno);
      // travi di legno (piano alto e angoli)
      const WU = w + 0.5, zt = zu + 0.045;
      trave(g, WU + 0.1, 0.16, 0, h1 + 0.08, zt); trave(g, WU + 0.1, 0.16, 0, H - 0.08, zt);
      [-1, 1].forEach(s => { trave(g, 0.18, h2, s * (WU / 2 - 0.05), h1 + h2 / 2, zt); trave(g, 0.18, h1 - 0.5, s * (w / 2 - 0.05), 0.5 + (h1 - 0.5) / 2, zb + 0.045); });
      trave(g, 0.12, h2, 0, h1 + h2 / 2, zt); [-1, 1].forEach(s => trave(g, 0.1, h2 * 1.15, s * WU * 0.25, h1 + h2 / 2, zt, s * 0.75));
      // finestre del piano alto (senza fioriere: finivano davanti all'insegna)
      [-1, 1].forEach(s => finestra(g, s * WU * 0.3, h1 + 1.2, 0.85, 0.95, zt, { persiane: o.persiane || '#2f6a78' }));
      // porta ad arco con luce
      const px = o.porta || 0;
      g.add(mesh(new T.BoxGeometry(1.5, 1.8, 0.14), M(pietra), { x: px, y: 0.9 + 0.3, z: zb + 0.03, lb: 0.012 }));
      const arcoP = mesh(new T.CylinderGeometry(0.75, 0.75, 0.14, 18, 1, false, PI / 2, PI), M(pietra), { x: px, y: 2.1, z: zb + 0.03, lb: 0.012 }); arcoP.rotation.x = PI / 2; g.add(arcoP);
      g.add(mesh(new T.BoxGeometry(1.1, 1.7, 0.12), M('#6b3f27'), { x: px, y: 0.85 + 0.3, z: zb + 0.09, lb: 0.012 }));
      const arcoD = mesh(new T.CylinderGeometry(0.55, 0.55, 0.12, 16, 1, false, PI / 2, PI), M('#6b3f27'), { x: px, y: 2.0, z: zb + 0.09 }); arcoD.rotation.x = PI / 2; g.add(arcoD);
      const luceP = new T.Mesh(new T.PlaneGeometry(0.5, 0.7), B.Mluce('#ffc060', 0.9)); luceP.position.set(px, 1.5, zb + 0.16); g.add(luceP);
      g.add(mesh(new T.SphereGeometry(0.05, 8, 6), M('#e3a63a'), { x: px + 0.35, y: 1.0, z: zb + 0.17 }));
      // lanterne ai lati della porta e vasi di piante (sotto la tenda, non danno fastidio al passaggio)
      [-1, 1].forEach(sl => B.PM.lanterna(g, px + sl * 0.98, 1.95, zb));
      if (w >= 5) [-1, 1].forEach(sl => B.PM.vaso(g, px + sl * 3.0, zb + 0.35));
      // vetrine del piano terra
      [-1, 1].forEach(s => finestra(g, px + s * 2.05, 1.5, 1.35, 1.2, zb + 0.04, { fiori: true, persiane: null }));
      // tenda a righe
      const aw = Math.min(w - 0.4, o.tendaLarg || 5), tilt = 0.5, L = 1.25;
      const t1 = B.texRighe(o.tendaA || '#e8dcc8', o.tendaB || '#d9534f', 8); t1.repeat.set(aw / 0.3 / 8, 1);
      const ten = new T.Mesh(new T.PlaneGeometry(aw, L), new T.MeshToonMaterial({ map: t1, side: T.DoubleSide, gradientMap: M('#fff').gradientMap }));
      ten.position.set(px, 2.28, zb + 0.55); ten.rotation.x = -(PI / 2 - tilt); ten.castShadow = true; g.add(ten);
      const t2 = B.texFestone(o.tendaA || '#e8dcc8', o.tendaB || '#d9534f', 8); t2.wrapS = T.RepeatWrapping; t2.repeat.set(aw / 0.3 / 8, 1);
      const val = new T.Mesh(new T.PlaneGeometry(aw, 0.3), new T.MeshToonMaterial({ map: t2, transparent: true, alphaTest: 0.5, side: T.DoubleSide, gradientMap: M('#fff').gradientMap }));
      val.position.set(px, 1.82, zb + 0.55 + L * Math.cos(tilt) / 2 + 0.02); val.castShadow = true; g.add(val);
      // insegna
      const IW = o.insegnaGiochi ? 5.7 : o.insegnaLtc ? 5.4 : o.insegnaScacchi ? 5.0 : 3.0, IH = o.insegnaGiochi ? 1.5 : o.insegnaLtc ? 0.98 : o.insegnaScacchi ? 1.0 : 0.72;
      const ins = new T.Mesh(new T.PlaneGeometry(IW, IH), new T.MeshBasicMaterial({ map: o.insegnaGiochi ? B.texInsegnaGiochi(1024, 270) : o.insegnaLtc ? B.texInsegnaLTC(1024, 186) : o.insegnaScacchi && B.texInsegnaScacchi ? B.texInsegnaScacchi(1024, 205) : (o.insegnaTex || B.texInsegna(o.senzaNome ? '' : o.nome, 512, 123, o.insegnaStile)), transparent: true }));
      ins.position.set(px, h1 + 0.5, zt + 0.27); g.add(ins);   // davanti ai davanzali delle finestre di sopra
      if (o.insegnaGiochi) { // alone luminoso dietro l'insegna
        const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d');
        const rg = cx.createRadialGradient(128, 64, 8, 128, 64, 128); rg.addColorStop(0, 'rgba(255,90,200,.75)'); rg.addColorStop(.5, 'rgba(110,80,255,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        cx.fillStyle = rg; cx.fillRect(0, 0, 256, 128);
        const hl = new T.Mesh(new T.PlaneGeometry(IW * 1.7, IH * 2.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
        hl.position.set(px, h1 + 0.5, zt + 0.02); g.add(hl);
      }
      g.add(mesh(new T.BoxGeometry(IW + 0.14, IH + 0.12, 0.05), M('#3a2216'), { x: px, y: h1 + 0.5, z: zt + 0.235, lb: 0.01 }));
      // tetto: due falde con tegole, colmo, timpani
      const s = (d + 0.5) / 2 + 0.45, rh = 1.45, beta = Math.atan2(rh, s), Ls = Math.hypot(s, rh) + 0.1, WR = w + 0.5 + 0.9;
      // tetto a file di tegole sovrapposte, colmo e tavole di bordo (B3.PM.tettoTegole)
      B.PM.tettoTegole(g, { WR, s, rh, H, colore: o.tetto || '#2f3f8f' }); void beta; void Ls;
      const wsd = (d + 0.5) / 2;
      [-1, 1].forEach(sx => {
        const sh = new T.Shape(); sh.moveTo(-wsd, 0); sh.lineTo(wsd, 0); sh.lineTo(0, rh * wsd / s); sh.lineTo(-wsd, 0);
        const ge = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); ge.rotateY(PI / 2);
        const tm = mesh(ge, M(o.muroSopra || o.muro)); tm.position.set(sx * (w + 0.5) / 2 - 0.05, H, 0); g.add(tm);
      });
      // abbaino illuminato
      if (o.abbaino) {
        const zf = 0.58 * s, yb = H + rh * (1 - 0.58) + 0.02, ax = o.abbaino;
        g.add(mesh(new T.BoxGeometry(1.15, 1.0, 0.9), M(o.muroSopra || o.muro), { x: ax, y: yb + 0.4, z: zf - 0.28, lb: 0.02 }));
        const ab = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), B.Mluce('#ffc060', 0.95)); ab.position.set(ax, yb + 0.45, zf + 0.19); g.add(ab);
        g.add(mesh(new T.BoxGeometry(0.78, 0.78, 0.06), M(legno), { x: ax, y: yb + 0.45, z: zf + 0.17 }));
        B.PM.tettoPadiglione(g, { a: 0.7, az: 0.6, h: 0.62, x: ax, y: yb + 0.86, z: zf - 0.28, colore: o.tetto || '#2f3f8f', passo: 0.26, r: 0.07 });
      }
      // camino
      g.add(mesh(new T.BoxGeometry(0.75, 1.9, 0.75), M('#9a8a85'), { x: w * 0.3, y: H + rh * 0.55 + 0.5, z: -s * 0.45, lb: 0.03 }));
      g.add(mesh(new T.BoxGeometry(0.95, 0.15, 0.95), M('#6f6068'), { x: w * 0.3, y: H + rh * 0.55 + 1.5, z: -s * 0.45, lb: 0.02 }));
      // edera sull'angolo sinistro + fiori
      for (let i = 0; i < 14; i++) {
        const b = blob(rnd(0.16, 0.3), ['#4f8a3a', '#5fa045', '#3f7a35', '#6bb04e'][i % 4], { l: 0 });
        b.position.set(-w / 2 - 0.02 + rnd(-0.12, 0.3), 0.4 + i * 0.33 + rnd(-0.1, 0.1), zb + rnd(0.0, 0.25)); g.add(b);
        if (i % 2 === 0) fiori.push([g.position.x + b.position.x + 0.15, g.position.y + b.position.y, g.position.z + b.position.z + 0.15, 'r']);
      }
      return fine();
    }
    /* ---------- torre dell'orologio (con l'ora vera) ---------- */
    const lancette = [];
    anim.push(() => {
      const d = new Date(), mi = d.getMinutes() + d.getSeconds() / 60, ore = (d.getHours() % 12) + mi / 60;
      lancette.forEach(l => { l.m.rotation.z = -mi / 60 * 2 * PI; l.o.rotation.z = -ore / 12 * 2 * PI; });
    });

    /* ---------- gli edifici della fila nord ---------- */
    const edifici = [];
    function aggiungi(def, g, nome, verso, colore) {
      const d = def.d, w = def.w, th = def.rot || 0, lx = def.porta || 0, lz = d / 2 + 0.9, q90 = Math.abs(Math.sin(th)) > 0.5;
      edifici.push({ g, x: def.x, z: def.z, w: q90 ? d : w, d: q90 ? w : d, nome });
      porte.push({ id: 'porta-' + nome, nome: def.senzaNome ? '' : nome, x: def.x + lx * Math.cos(th) + lz * Math.sin(th), z: def.z - lx * Math.sin(th) + lz * Math.cos(th), r: 1.35, verso: verso || null });
    }
    const defs = [
      { x: 44, z: -9.1, rot: 0, w: 3.2, d: 5, muro: '#c98a62', muroSopra: '#ebd3a8', tetto: '#4a3a86', nome: 'Forno', interno: 'forno', tendaA: '#f6e8cc', tendaB: '#c8553d', porta: 0, persiane: '#7a3f6a', tendaLarg: 2.6 },
      { x: -12, z: -9.1, rot: 0, w: 6.2, d: 5, muro: '#d98b6a', muroSopra: '#e6c9a0', tetto: '#2e3d8c', nome: 'Negozio TCG', senzaNome: true, tendaA: '#f1e6d0', tendaB: '#d9534f', porta: 0, persiane: '#2f4aa3', tendaLarg: 4.6 },
      { x: 18, z: -9.1, rot: 0, w: 7.0, d: 5, muro: '#e8d6b6', muroSopra: '#f1e3c8', tetto: '#2a3a85', nome: 'Caffetteria', interno: 'caffetteria', tendaA: '#f4ead6', tendaB: '#e0675c', porta: 0.3, abbaino: -1.9, persiane: '#2f6a78', tendaLarg: 5.2 },
      { x: -22, z: -9.1, rot: 0, w: 6.2, d: 5, muro: '#c98a62', muroSopra: '#ebd3a8', tetto: '#38307a', nome: 'Sala Giochi', insegnaGiochi: true, tendaA: '#f6e8cc', tendaB: '#c8553d', porta: -0.2, persiane: '#7a3f6a', tendaLarg: 4.6 },
      { x: -32, z: -9.1, rot: 0, w: 3.4, d: 4.4, muro: '#cdb08a', muroSopra: '#e9d6b0', tetto: '#4a3a86', nome: 'Casa', abitazione: 'casa', tendaA: '#f6e8cc', tendaB: '#4f8ab8', porta: 0, persiane: '#2f6a78', tendaLarg: 2.6 },
      { x: -27.7, z: -9.1, rot: 0, w: 3.2, d: 4.7, muro: '#bfc9d8', muroSopra: '#e3e8f0', tetto: '#2f5a4a', nome: 'Biblioteca', tendaA: '#f4ead6', tendaB: '#3f7a6a', porta: 0, persiane: '#4a3a6a', tendaLarg: 2.8 },
      { x: 51.1, z: 50, rot: -PI / 2, w: 3.8, d: 4.6, muro: '#d8b4a0', muroSopra: '#f0dcc4', tetto: '#7a3a4a', nome: 'Fioraio', interno: 'fioraio', tendaA: '#f6e8cc', tendaB: '#e0675c', porta: 0, persiane: '#4f8a3a', tendaLarg: 3.0 },
      { x: -51.1, z: 4, rot: PI / 2, w: 4.6, d: 5, muro: '#c9a77c', muroSopra: '#ecd9b4', tetto: '#6a3d2a', nome: 'Arredamenti', interno: 'arredamenti', tendaA: '#f4ead6', tendaB: '#b0703c', porta: 0, persiane: '#3f6a8a', tendaLarg: 3.6 },
      // la Casa degli Scacchi (src/borgo/casa-scacchi.js): bianca e nera, al centro della fila nord
      // l'Ambulatorio del Borgo (22/11/2026): la dottoressa, la sala d'attesa, il segretario (src/borgo/interni.js)
      { x: 31, z: -9.1, rot: 0, w: 6.2, d: 5, muro: '#eef4f6', muroSopra: '#ffffff', tetto: '#3f6a7a', nome: 'Ambulatorio', interno: 'ambulatorio', tendaA: '#ffffff', tendaB: '#3f8a9a', porta: 0, persiane: '#3f8a9a', tendaLarg: 4.6 },
      { x: 3, z: -9.1, rot: 0, w: 6.2, d: 5, muro: '#ece4d4', muroSopra: '#f6f0e4', tetto: '#24222c', nome: 'Casa degli Scacchi', insegnaScacchi: true, tendaA: '#f6f0e4', tendaB: '#2a2733', porta: 0, persiane: '#2a2733', tendaLarg: 4.6 },
      // le casette degli abitanti IA (src/borgo/casette-agenti.js), sul lato sud: la porta guarda la fontana
      ...Object.entries(B.CASETTE_AGENTI || {}).map(([id, c]) => ({ x: c.x, z: c.z, rot: Math.PI, w: 4.6, d: 5, muro: c.muro, muroSopra: c.muroSopra, tetto: c.tetto, nome: 'Casa di ' + c.chi, casetta: id, abitazione: 'casa', tendaA: '#f6e8cc', tendaB: c.tendaB, porta: 0, persiane: c.persiane, tendaLarg: 3.0 })),
      { x: -40, z: -9.1, rot: 0, w: 7.6, d: 5, muro: '#3b2f5c', muroSopra: '#51427a', tetto: '#1d1a3a', nome: 'Laugh Tale Collectibles', tendaA: '#f4ead6', tendaB: '#7a2fd6', porta: 0, persiane: '#e0b040', tendaLarg: 6.4, insegnaLtc: true }
    ];
    defs.forEach(d => aggiungi(d, edificio(d), d.nome, d.nome === 'Casa' ? 'casa' : d.nome === 'Negozio TCG' ? 'negozio' : d.nome === 'Sala Giochi' ? 'sala' : d.insegnaLtc ? 'collectibles' : d.nome === 'Biblioteca' ? 'biblioteca' : d.insegnaScacchi ? 'scacchi' : d.casetta || d.interno || null));
    // i negozi con l'interno (src/borgo/interni.js): si entra davvero, il bancone e' dentro
    porte.forEach(p => { const d = B.INTERNI && B.INTERNI[p.verso]; if (d) { p.arrivo = { x: 0, z: (d.d || 10) / 2 - 1.4, yaw: PI }; p.testo = 'Entra: ' + d.nome; } });
    porte.forEach(p => { if (p.verso === 'sala') p.arrivo = { x: 0, z: 12.6, yaw: PI }; if (p.verso === 'negozio') p.arrivo = { x: 0, z: 6.2, yaw: PI }; if (p.verso === 'collectibles') p.arrivo = { x: 0, z: 13.5, yaw: PI }; if (p.verso === 'biblioteca') p.arrivo = { x: 0, z: 6.0, yaw: PI }; if (p.verso === 'scacchi') { p.arrivo = { x: 0, z: 7.0, yaw: PI }; p.testo = 'Entra nella Casa degli Scacchi'; } if (B.CASETTE_AGENTI && B.CASETTE_AGENTI[p.verso]) { p.arrivo = { x: 0, z: 2.4, yaw: PI }; p.testo = 'Entra nella casa di ' + B.CASETTE_AGENTI[p.verso].chi; } });
    // per i terreni del borgo (src/borgo/terreni.js): le case e i negozi costruiti dopo usano lo stesso edificio
    // gli edifici costruiti fin qui: una mesh per le ombre alla base e una per la luce delle facciate (quelli dei terreni arrivano dopo, uno alla volta)
    { const l = baseEdifici; baseEdifici = null; scene.add(B.PM.ombreBase(l)); scene.add(B.PM.luciFacciata(l.map(e => ({ x: e.x, z: e.z, rot: e.rot, w: e.wf, d: e.df })))); }
    B.edificioPiazza = o => { const n = ostacoli.length, g = edificio(o); return { g, ost: ostacoli.slice(n) }; };
    if (B.CasaScacchi) B.CasaScacchi.decoraPiazza(scene, { ostCer });
    // la Torre della Cometa, al posto della Torre dell'Orologio: piani da esplorare e il telescopio in cima (js/torre.js)
    if (B.costruisciTorreEsterna) B.costruisciTorreEsterna(scene, { anim, lancette, ostacoli, porte, edifici });
    // le mura con le torri e la Porta del Borgo, e attorno il cosmo (js/mura-cosmo.js)
    if (B.costruisciMuraCosmo) B.costruisciMuraCosmo({ scene, ostacoli, anim, fadeVoci, edifici });

    /* ---------- fontana con statua ---------- */
    (function fontana(x, z) {
      // fontana a tre vasche con la statua alata che solleva una Starlight (B3.PM.fontana, piazza-modelli.js)
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      B.PM.fontana(g, anim);
      ostCer(x, z, 2.85);   // la vasca nuova e' un filo piu' larga (2,86 m): cosi' l'avatar non ci entra dentro
    })(0, 3.2 + DZ);

    /* ---------- alberi di ciliegio ---------- */
    let nAlberi = 0;
    function ciliegio(x, z, s, tipo) {
      const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
      // vicino al portale della Cripta gli alberi sono morti: rami neri e storti, niente fiori
      const PC = B.PORTALE_CRIPTA;
      if (PC && Math.hypot(x - PC.x, z - PC.z) < 13) {
        const al = B.PM.albero('morto', nAlberi++); al.rotation.y = rnd(0, PI * 2); g.add(al);
        ostCer(x, z, 0.5 * s); return;
      }
      // tronco curvo con radici e chioma piena (B3.PM.albero): ciliegi al centro, alberi verdi lungo i bordi
      const al = B.PM.albero(tipo || 'ciliegio', nAlberi++); al.rotation.y = rnd(0, PI * 2); g.add(al);
      ostCer(x, z, 0.5 * s);
    }
    [[-25, 2.5, 0.55], [-25, 20, 0.55], [25, 9, 0.55], [25, 24, 0.55], [-11, 27.6, 0.55], [11, 27.6, 0.55], [-19.5, -3, 0.55]].forEach(c => ciliegio(c[0], c[1] + DZ, c[2]));
    // zone nuove della piazza ampliata: filari di ciliegi ai bordi
    [-50, -40, 40, 50].forEach((x, i) => [16, 32, 48, 66].forEach((z, j) => { if (!(x === 40 && z === 32) && !(x === -50 && z === 32)) ciliegio(x, z, 0.55, (i + j) % 3 === 1 ? 'ciliegio' : 'verde'); }));   // (40,32) e' nel laghetto
    [-30, -15, 15, 30].forEach((x, i) => ciliegio(x, 67, 0.55, i % 2 ? 'ciliegio' : 'verde'));

    /* ---------- lampioni (con alone luminoso) ---------- */
    const lampade = [], pozze = [];
    function lampione(x, z, conLuce, y0) {
      y0 = y0 || 0;
      const g = new T.Group(); g.position.set(x, y0, z); scene.add(g);
      g.add(B.Moderno ? B.Moderno.lampione() : modelloLampione());
      const alone = new T.Sprite(new T.SpriteMaterial({ map: B.texAlone(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 }));
      alone.scale.set(3.4, 3.4, 1); alone.position.y = 2.86; alone.renderOrder = 5; g.add(alone); aloni.push(alone);
      if (conLuce) { lampade.push({ x, y: y0 + 2.9, z }); }
      pozze.push({ x, z, y0 });
      ostCer(x, z, 0.24);
      return { x, y: y0 + 2.86, z };
    }
    const lamps = {};
    [[-4.8, -5.6, 1], [2.6, -5.6, 1], [9.4, -5.6, 0], [-12, -5.6, 1], [-17.2, -5.6, 0], [15.6, -5.6, 0], [-3.4, 3.2, 1], [3.4, 3.2, 1], [-8.5, 10.0, 0], [8.5, 10.0, 0], [-16.5, 8, 0], [16.5, 8, 0], [-22.4, -5.6, 1], [22.2, -5.6, 1], [-23, 7, 0], [23, 9, 0], [-20, 15, 1], [20, 16, 1], [-8.5, 20, 0], [8.5, 20, 0], [0, 21, 1], [-14, 25, 0], [14, 25, 0], [-23, 22, 0], [23, 22, 0]]
      .forEach(l => { lamps[l[0] + ',' + l[1]] = lampione(l[0], l[1] + DZ, l[2]); });
    // luci puntiformi reali: solo qualcuna (le altre hanno l'alone)
    const NLUCI = 6;
    for (let i = 0; i < NLUCI; i++) { const L = new T.PointLight(0xffb45c, 0, 11, 1.6); (radice || scene).add(L); luci.push(L); }
    luci.forEach((L, i) => { const q = lampade[i]; if (q) L.position.set(q.x, q.y, q.z); });
    luci.posizioni = lampade.slice(0, NLUCI).map(q => ({ x: q.x, y: q.y, z: q.z }));
    // ghirlande di lanterne tra i lampioni
    // ghirlande di lanternine di carta tra i lampioni: tre colori, ognuna appesa alla corda col suo cappuccio e la nappina
    const carta = B.Moderno ? [B.Mluce('#ffd79a', 1.3), B.Mluce('#ffe6bd', 1.3), B.Mluce('#c9a8ff', 1.3)] : [B.Mluce('#ffb347', 1), B.Mluce('#ff7fa8', 1), B.Mluce('#58d6bd', 1)], matCorda = M('#2c2431');
    const geoCarta = new T.SphereGeometry(B.Moderno ? 0.06 : 0.105, 8, 5); geoCarta.scale(1, 1.18, 1);
    const geoTappo = new T.CylinderGeometry(0.04, 0.055, 0.035, 6), geoFilo = new T.CylinderGeometry(0.008, 0.008, 0.1, 4), geoNappa = new T.ConeGeometry(0.022, 0.09, 5);
    function ghirlanda(a, b) {
      const pa = lamps[a], pb = lamps[b]; if (!pa || !pb) return;
      const n = 10, pts = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new T.Vector3(pa.x + (pb.x - pa.x) * u, pa.y - 0.1 + (pb.y - pa.y) * u - Math.sin(u * PI) * 0.7, pa.z + (pb.z - pa.z) * u)); }
      const corda = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.018, 4), matCorda); scene.add(corda);
      for (let i = 1; i < n; i++) {
        const u = i / n, x = pa.x + (pb.x - pa.x) * u, y = pa.y - 0.1 + (pb.y - pa.y) * u - Math.sin(u * PI) * 0.7, z = pa.z + (pb.z - pa.z) * u;
        const bu = new T.Mesh(geoCarta, carta[i % 3]); bu.position.set(x, y - (B.Moderno ? 0.12 : 0.24), z); scene.add(bu);
        if (B.Moderno) continue;   // lampadine: niente cappuccio e nappina
        scene.add(mesh(geoFilo, matCorda, { x, y: y - 0.05, z }));
        scene.add(mesh(geoTappo, matCorda, { x, y: y - 0.115, z }));
        const np = mesh(geoNappa, M('#e3a63a'), { x, y: y - 0.41, z }); np.rotation.x = PI; scene.add(np);
      }
    }
    ghirlanda('-12,-5.6', '-4.8,-5.6'); ghirlanda('-4.8,-5.6', '2.6,-5.6'); ghirlanda('2.6,-5.6', '9.4,-5.6'); ghirlanda('9.4,-5.6', '15.6,-5.6');
    ghirlanda('-3.4,3.2', '3.4,3.2'); ghirlanda('-17.2,-5.6', '-12,-5.6'); ghirlanda('-22.4,-5.6', '-17.2,-5.6'); ghirlanda('15.6,-5.6', '22.2,-5.6'); ghirlanda('-8.5,20', '0,21'); ghirlanda('0,21', '8.5,20'); ghirlanda('-20,15', '-8.5,20'); ghirlanda('8.5,20', '20,16');

    /* ---------- panchine, tavolini, botti, aiuole, stendardo ---------- */
    // (le pozze di luce si creano dopo il belvedere, che aggiunge altri due lampioni)
    function panchina(x, z, rot, y0) {
      const g = new T.Group(); g.position.set(x, y0 || 0, z); g.rotation.y = rot; scene.add(g);
      g.add(B.Moderno ? B.Moderno.panchina() : modelloPanchina());
      const q = Math.abs(Math.sin(rot)) > 0.5; ostBox(x, z, q ? 0.9 : 2.1, q ? 2.1 : 0.9);
      // due posti a sedere per panchina (x locale -0.5 e +0.5)
      [-0.5, 0.5].forEach(lx => { const lz = 0.12, sx = x + lx * Math.cos(rot) + lz * Math.sin(rot), sz = z - lx * Math.sin(rot) + lz * Math.cos(rot); const st = { x: sx, z: sz, y: (y0 || 0) + 0.45, yt: y0 || 0, yaw: rot }; st.azione = { sedile: st, nome: 'Siediti' }; sedili.push(st); });
    }
    panchina(-2.4, 8.4 + DZ, 0); panchina(7.4, 8.2 + DZ, 0); panchina(-9.2, 8.0 + DZ, 0.0); panchina(-17.6, 1.4 + DZ, PI / 2); panchina(17.6, 5.4 + DZ, -PI / 2); panchina(-6.0, -1.2 + DZ, PI); panchina(6.0, -1.2 + DZ, PI); panchina(-21.5, 4.6 + DZ, PI / 2); panchina(-21.5, 13.5 + DZ, PI / 2); panchina(21.5, 11.5 + DZ, -PI / 2); panchina(21.5, 18.5 + DZ, -PI / 2); panchina(-4.5, 18.4 + DZ, 0); panchina(4.5, 18.4 + DZ, 0); panchina(-4.5, 22.6 + DZ, PI); panchina(4.5, 22.6 + DZ, PI); panchina(-16, 21.5 + DZ, PI / 2); panchina(16, 21.5 + DZ, -PI / 2); panchina(-12, 12.2 + DZ, 0); panchina(12, 12.2 + DZ, 0);

    function tavolino(x, z, tendaCol) {
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      g.add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.07, 16), M('#8a5a35'), { y: 0.95, lb: 0 }));
      g.add(mesh(new T.CylinderGeometry(0.06, 0.1, 0.95, 8), M('#2c2431'), { y: 0.47 }));
      g.add(mesh(new T.CylinderGeometry(0.28, 0.3, 0.06, 12), M('#2c2431'), { y: 0.03 }));
      g.add(mesh(new T.CylinderGeometry(0.1, 0.1, 0.12, 10), M('#f4ead6'), { y: 1.04, x: 0.15, z: 0.05 }));
      [[-1.0, 0.0, PI / 2], [1.0, 0.1, -PI / 2]].forEach(c => {
        const ch = new T.Group(); ch.position.set(c[0], 0, c[1]); ch.rotation.y = c[2]; g.add(ch);
        ch.add(mesh(new T.BoxGeometry(0.55, 0.07, 0.55), M('#9a6a3d'), { y: 0.6, lb: 0.012 }));
        ch.add(mesh(new T.BoxGeometry(0.55, 0.65, 0.07), M('#9a6a3d'), { y: 0.95, z: -0.26, lb: 0.012 }));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(l => ch.add(mesh(new T.CylinderGeometry(0.035, 0.035, 0.6, 6), M('#5c3822'), { x: l[0] * 0.23, y: 0.3, z: l[1] * 0.23 })));
      });
      const tr = B.texRighe('#f4ead6', tendaCol || '#e0675c', 8); tr.repeat.set(1, 1);
      const om = new T.Mesh(new T.ConeGeometry(1.5, 0.7, 16, 1, true), new T.MeshToonMaterial({ map: tr, side: T.DoubleSide, gradientMap: M('#fff').gradientMap }));
      om.position.y = 2.7; om.castShadow = true; g.add(om);
      g.add(mesh(new T.CylinderGeometry(0.04, 0.04, 1.9, 6), M('#2c2431'), { y: 1.85 }));
      ostCer(x, z, 0.75); ostCer(x - 1.0, z, 0.3); ostCer(x + 1.0, z + 0.1, 0.3);
    }

    function botte(x, z) {
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      g.add(mesh(new T.CylinderGeometry(0.38, 0.34, 0.85, 14), M('#9a6a3d'), { y: 0.43, l: 0.025 }));
      [0.2, 0.65].forEach(y => g.add(mesh(new T.CylinderGeometry(0.385, 0.385, 0.05, 14), M('#3a2d44'), { y })));
      ostCer(x, z, 0.4);
    }

    function aiuola(x, z, w, d) {
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      // terra scura con il prato sopra, e un bordo di conci di pietra uno diverso dall'altro (prima erano quattro travi lisce)
      g.add(mesh(new T.BoxGeometry(w, 0.26, d), M('#5b4032'), { y: 0.13, cast: false }));
      g.add(mesh(new T.BoxGeometry(w - 0.06, 0.06, d - 0.06), M('#6aa043'), { y: 0.28, cast: false }));
      const conci = (L, fx) => { const n = Math.max(2, Math.round(L / 0.52)), l = L / n; for (let i = 0; i < n; i++) { const h = 0.38 + ((i * 7 + n) % 3) * 0.035, q = fx((i + 0.5) * l - L / 2); g.add(mesh(new T.BoxGeometry(q[2] ? 0.3 : l - 0.03, h, q[2] ? l - 0.03 : 0.3), M((i + (q[2] ? 1 : 0)) % 2 ? pietra : '#a3948e'), { x: q[0], y: h / 2, z: q[1], lb: 0.02 })); } };
      conci(w + 0.3, u => [u, -d / 2, 0]); conci(w + 0.3, u => [u, d / 2, 0]); conci(d - 0.3, u => [-w / 2, u, 1]); conci(d - 0.3, u => [w / 2, u, 1]);
      // cespugli pieni (chioma condivisa, B3.PM.cespuglio) invece di 3 palline
      const nb = Math.max(2, Math.round(w * d * 0.85));
      for (let i = 0; i < nb; i++) { const b = B.PM.cespuglio(i + Math.round(x * 3)); b.position.set(-w / 2 + 0.35 + (i + 0.5) / nb * (w - 0.7) + rnd(-0.1, 0.1), 0.28, rnd(-d / 2 + 0.35, d / 2 - 0.35)); b.rotation.y = rnd(0, 6.28); const k = rnd(0.8, 1.1); b.scale.set(k, k, k); g.add(b); }
      for (let i = 0; i < Math.round(w * d * 5); i++) fiori.push([x + rnd(-w / 2 + 0.2, w / 2 - 0.2), 0.5 + rnd(0, 0.3), z + rnd(-d / 2 + 0.2, d / 2 - 0.2), 'a']);
      ostBox(x, z, w + 0.3, d + 0.3);
    }
    aiuola(-10.5, 7.2 + DZ, 2.2, 1.2); aiuola(10.0, 8.4 + DZ, 2.4, 1.2); aiuola(8.4, 1.4 + DZ, 1.6, 1.6); aiuola(-8.0, 1.0 + DZ, 1.8, 1.4); aiuola(-16.2, 6.4 + DZ, 2.2, 1.2); aiuola(16.4, 6.8 + DZ, 2.2, 1.2); aiuola(-24, 5.4 + DZ, 2.4, 1.4); aiuola(23, 7.2 + DZ, 2.4, 1.4); aiuola(-8, 15.2 + DZ, 3.0, 1.4); aiuola(8, 15.2 + DZ, 3.0, 1.4); aiuola(-19, 20 + DZ, 2.6, 1.4); aiuola(19, 19.5 + DZ, 2.6, 1.4); aiuola(-6, 26 + DZ, 2.2, 1.2); aiuola(6, 26 + DZ, 2.2, 1.2); aiuola(-24, 12.5 + DZ, 1.6, 2.4); aiuola(24, 16.5 + DZ, 1.6, 2.4); aiuola(-13, 16.5 + DZ, 2.2, 1.2); aiuola(13, 16.5 + DZ, 2.2, 1.2);

    function stendardo(x, z) {
      const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
      g.add(mesh(new T.CylinderGeometry(0.06, 0.08, 3.9, 8), M('#2c2431'), { y: 1.95, l: 0.02 }));
      g.add(mesh(new T.BoxGeometry(1.1, 0.06, 0.06), M('#2c2431'), { x: 0.55, y: 3.7 }));
      const st = new T.Mesh(new T.PlaneGeometry(0.95, 1.9, 1, 8), B.Moderno ? B.Moderno.matStendardo() : new T.MeshToonMaterial({ map: B.texStendardo(), side: T.DoubleSide, gradientMap: M('#fff').gradientMap }));
      st.position.set(0.55, 2.7, 0); st.castShadow = true; g.add(st);
      anim.push(t => { st.rotation.y = Math.sin(t * 1.3) * 0.12; });
      ostCer(x, z, 0.2);
    }
    stendardo(-5.6, -6.4 + DZ); stendardo(9.0, -6.4 + DZ); stendardo(-14.8, -6.4 + DZ); stendardo(14.2, -6.4 + DZ); stendardo(-19.6, -6.4 + DZ); stendardo(18.8, -6.4 + DZ); stendardo(-10, 23.2 + DZ); stendardo(10, 23.2 + DZ);

    /* ---------- belvedere: secondo livello con scale, balaustra e gazebo ---------- */
    function balaustra(xa, za, xb, zb, y0) {
      const L = Math.hypot(xb - xa, zb - za), a = Math.atan2(xb - xa, zb - za), n = Math.max(1, Math.round(L / 0.8));
      const r = mesh(new T.BoxGeometry(0.22, 0.12, L + 0.2), M('#e0d2c8'), { lb: 0.015 }); r.position.set((xa + xb) / 2, y0 + 0.72, (za + zb) / 2); r.rotation.y = a; scene.add(r);
      for (let i = 0; i <= n; i++) {
        const u = i / n, p = mesh(new T.CylinderGeometry(0.075, 0.1, 0.66, 8), M('#d6c8be'), { l: 0.014 });
        p.position.set(xa + (xb - xa) * u, y0 + 0.33, za + (zb - za) * u); scene.add(p);
      }
      if (Math.abs(xb - xa) > Math.abs(zb - za)) ostBox((xa + xb) / 2, (za + zb) / 2, L + 0.3, 0.4); else ostBox((xa + xb) / 2, (za + zb) / 2, 0.4, L + 0.3);
    }
    (function belvedere() {
      const h = BEL.h, Wb = BEL.x1 - BEL.x0, Db = BEL.z1 - BEL.z0, zc = (BEL.z0 + BEL.z1) / 2;
      const tp = B.Moderno ? B.Moderno.lastre() : B.PM.texSelciatoPietra('piazza'); tp.map.repeat.set(Wb / 6, Db / 6); tp.normal.repeat.set(Wb / 6, Db / 6);
      const top = new T.Mesh(new T.PlaneGeometry(Wb, Db), new T.MeshToonMaterial({ map: tp.map, normalMap: tp.normal, gradientMap: gm })); top.rotation.x = -PI / 2; top.position.set(0, h + 0.006, zc); top.receiveShadow = true; scene.add(top);
      scene.add(mesh(new T.BoxGeometry(Wb, h, Db), M('#c9b8ad'), { y: h / 2, z: zc, lb: 0.03 }));
      scene.add(mesh(new T.BoxGeometry(Wb + 0.2, 0.16, 0.3), M('#e0d2c8'), { y: h - 0.08, z: BEL.z0 - 0.05, lb: 0.015 }));
      // mattoni sul fronte (strisce)
      for (let i = 1; i < 4; i++) scene.add(mesh(new T.BoxGeometry(Wb + 0.02, 0.03, 0.02), M('#a89a8c'), { y: i * h / 4, z: BEL.z0 + 0.01 }));
      // scale: 5 gradini + guance laterali
      const zs = BEL.z0 - BEL.passi * BEL.prof;
      for (let i = 0; i < BEL.passi; i++) {
        const hh = h * (i + 1) / BEL.passi;
        scene.add(mesh(new T.BoxGeometry(BEL.sx * 2 + 0.1, hh, BEL.prof), M(i % 2 ? '#e8d9cc' : '#ddcdc0'), { x: 0, y: hh / 2, z: zs + BEL.prof * (i + 0.5), lb: 0.012 }));
      }
      [-1, 1].forEach(s => {
        const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(BEL.passi * BEL.prof, 0); sh.lineTo(BEL.passi * BEL.prof, h + 0.55); sh.lineTo(0, 0.55); sh.lineTo(0, 0);
        const ge = new T.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: false }); ge.rotateY(-PI / 2);
        const ch = mesh(ge, M('#cdbdb2'), { l: 0.0 }); ch.position.set(s * (BEL.sx + 0.1) + (s > 0 ? 0.36 : 0), 0, zs); scene.add(ch);
        ostBox(s * (BEL.sx + 0.28), zs + (BEL.passi * BEL.prof) / 2, 0.4, BEL.passi * BEL.prof);
      });
      // balaustre
      const ax = BEL.sx + 0.3;
      balaustra(BEL.x0, BEL.z0, -ax, BEL.z0, h); balaustra(ax, BEL.z0, BEL.x1, BEL.z0, h);
      balaustra(BEL.x1, BEL.z0, BEL.x1, BEL.z1 - 0.2, h); balaustra(BEL.x0, BEL.z0, BEL.x0, BEL.z1 - 0.2, h); balaustra(BEL.x0, BEL.z1 - 0.2, BEL.x1, BEL.z1 - 0.2, h);
      lampione(-ax - 0.6, BEL.z0 + 0.7, 0, h); lampione(ax + 0.6, BEL.z0 + 0.7, 0, h);
      lamps['-b'] = { x: -ax - 0.6, y: h + 2.86, z: BEL.z0 + 0.7 }; lamps['b'] = { x: ax + 0.6, y: h + 2.86, z: BEL.z0 + 0.7 };
      // gazebo
      const cz = zc + 0.1, gz = new T.Group(); gz.position.set(0, h, cz); scene.add(gz);
      gz.add(mesh(new T.CylinderGeometry(3.3, 3.4, 0.2, 24), M('#e0d2c8'), { y: 0.1, l: 0.02 }));
      const NP = 6, RP = 2.85;
      for (let i = 0; i < NP; i++) {
        const a = i / NP * 2 * PI + PI / 6, px = Math.sin(a) * RP, pz = Math.cos(a) * RP;
        gz.add(mesh(new T.CylinderGeometry(0.13, 0.16, 3.0, 10), M('#f1e7dc'), { x: px, y: 1.7, z: pz, l: 0.02 }));
        gz.add(mesh(new T.BoxGeometry(0.4, 0.14, 0.4), M('#d6c8be'), { x: px, y: 3.25, z: pz, lb: 0.012 }));
        gz.add(mesh(new T.BoxGeometry(0.34, 0.14, 0.34), M('#d6c8be'), { x: px, y: 0.27, z: pz, lb: 0.012 }));
        ostCer(px, cz + pz, 0.28);
        const fr = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), B.Mluce('#ffd27a', 1)); fr.position.set(Math.sin(a + PI / 6) * RP, 3.0, Math.cos(a + PI / 6) * RP); gz.add(fr);
      }
      const arch = mesh(new T.TorusGeometry(RP, 0.09, 8, 36), M('#d6c8be'), { y: 3.2, l: 0.015 }); arch.rotation.x = PI / 2; gz.add(arch);
      // niente tetto: il soppalco resta aperto
      // lanterna sospesa
      gz.add(mesh(new T.CylinderGeometry(0.012, 0.012, 0.9, 4), M('#2c2431'), { y: 3.3 }));
      const lt = new T.Mesh(new T.SphereGeometry(0.25, 12, 10), B.Mluce('#ffc062', 1)); lt.position.y = 2.65; gz.add(lt);
      const al = new T.Sprite(new T.SpriteMaterial({ map: B.texAlone(), transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })); al.scale.set(3.6, 3.6, 1); al.position.y = 2.65; al.renderOrder = 5; gz.add(al); aloni.push(al);
      // panchine dentro e vasi
      panchina(-1.2, cz + 0.2, PI / 2, h); panchina(1.2, cz + 0.2, -PI / 2, h);
      [[-5.6, 25.4 + DZ], [5.6, 25.4 + DZ], [-5.6, 28.9 + DZ], [5.6, 28.9 + DZ]].forEach(v => {
        const g = new T.Group(); g.position.set(v[0], h, v[1]); scene.add(g);
        g.add(mesh(new T.CylinderGeometry(0.42, 0.3, 0.55, 12), M('#c8704f'), { y: 0.28, l: 0.02 }));
        for (let k = 0; k < 4; k++) { const b = blob(rnd(0.22, 0.34), ['#4f8a3a', '#5fa045', '#f58fb4', '#ffd45e'][k], { l: 0.015 }); b.position.set(rnd(-0.2, 0.2), 0.7 + rnd(0, 0.25), rnd(-0.2, 0.2)); g.add(b); }
        ostCer(v[0], v[1], 0.45);
      });
      // telescopio
      const te = new T.Group(); te.position.set(5.0, h, 26.2 + DZ); te.rotation.y = -0.6; scene.add(te);
      for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI, l = mesh(new T.CylinderGeometry(0.03, 0.04, 1.3, 6), M('#5c3822'), { x: Math.sin(a) * 0.28, y: 0.62, z: Math.cos(a) * 0.28 }); l.rotation.set(Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22); te.add(l); }
      const tu = mesh(new T.CylinderGeometry(0.1, 0.14, 1.1, 12), M('#b8873a'), { y: 1.4, l: 0.016 }); tu.rotation.x = 1.0; te.add(tu);
      const lenti = mesh(new T.CylinderGeometry(0.16, 0.16, 0.12, 12), M('#e3a63a'), { y: 1.82, z: 0.46, l: 0.012 }); lenti.rotation.x = 1.0; te.add(lenti);
      ostCer(5.0, 26.2 + DZ, 0.5);
      const pr = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 2.2, 8), new T.MeshBasicMaterial()); pr.position.set(5.0, h + 1.1, 26.2 + DZ); pr.visible = false; scene.add(pr);
      toccabili.push({ obj: pr, tipo: 'azione', testo: 'Telescopio: presto potrai guardare il borgo dall\'alto (dimostrativo)' });
    })();

    // pozze di luce a terra di tutti i lampioni: una sola mesh, si accende la sera come gli aloni
    { const pl = B.PM.pozzeDiLuce(pozze, 2.3); scene.add(pl); aloni.push(pl); }

    /* ---------- bacheca degli annunci ---------- */
    (function bacheca() {
      const g = new T.Group(); g.position.set(8.9, 0, -2.6 + DZ); g.rotation.y = PI / 4; scene.add(g);
      [-0.85, 0.85].forEach(x => g.add(mesh(new T.CylinderGeometry(0.07, 0.09, 2.3, 8), M('#5c3822'), { x, y: 1.15, l: 0.02 })));
      g.add(mesh(new T.BoxGeometry(2.1, 1.45, 0.12), M('#8a5a35'), { y: 1.6, lb: 0.02 }));
      const pl = new T.Mesh(new T.PlaneGeometry(1.9, 1.3), new T.MeshToonMaterial({ map: B.texBacheca(), gradientMap: gm })); pl.position.set(0, 1.6, 0.07); g.add(pl);
      const tt = mesh(new T.BoxGeometry(2.5, 0.12, 0.5), M('#39415a'), { y: 2.45, lb: 0.02 }); tt.rotation.x = 0.0; g.add(tt);
      const tp = mesh(new T.ConeGeometry(1.45, 0.45, 4), M('#3d4660'), { y: 2.75, l: 0.02 }); tp.rotation.y = PI / 4; tp.scale.set(1, 1, 0.38); g.add(tp);
      ostCer(8.9, -2.6 + DZ, 0.9);
      const pr = new T.Mesh(new T.BoxGeometry(2.4, 2.6, 0.8), new T.MeshBasicMaterial()); pr.position.set(0, 1.3, 0); pr.visible = false; g.add(pr);
      toccabili.push({ obj: pr, tipo: 'azione', testo: 'Bacheca: qui compariranno gli annunci del borgo (dimostrativo)' });
    })();

    /* ---------- carrello dei fiori e cartello ---------- */
    (function carrello(x, z) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = 0.5; scene.add(g);
      g.add(mesh(new T.BoxGeometry(1.8, 0.14, 0.9), M('#8a5a35'), { y: 0.7, lb: 0.015 }));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(c => g.add(mesh(new T.BoxGeometry(0.08, 0.5, 0.08), M('#5c3822'), { x: c[0] * 0.85, y: 0.95, z: c[1] * 0.42 })));
      g.add(mesh(new T.BoxGeometry(1.8, 0.35, 0.06), M('#a06a40'), { y: 0.95, z: 0.44, lb: 0.012 })); g.add(mesh(new T.BoxGeometry(1.8, 0.35, 0.06), M('#a06a40'), { y: 0.95, z: -0.44, lb: 0.012 }));
      [-1, 1].forEach(s => { const w = mesh(new T.CylinderGeometry(0.4, 0.4, 0.08, 14), M('#5c3822'), { x: s * 0.2, y: 0.4, z: 0.55 * 0 + s * 0.0, l: 0.02 }); w.rotation.x = PI / 2; w.position.z = 0.55; g.add(w); const w2 = w.clone(); w2.position.z = -0.55; g.add(w2); });
      const cols = ['#f58fb4', '#ffd45e', '#ff7a7a', '#c9a6ff', '#ffffff', '#ffb35c'];
      for (let i = 0; i < 6; i++) {
        const sec = mesh(new T.CylinderGeometry(0.2, 0.17, 0.3, 10), M(['#c8704f', '#4f8ab8', '#e0675c'][i % 3]), { x: -0.65 + i * 0.26, y: 0.9 + 0.0, z: (i % 2 ? 0.15 : -0.15), l: 0.012 }); g.add(sec);
        for (let k = 0; k < 5; k++) { const f = blob(0.09, cols[(i + k) % cols.length], { l: 0.01 }); f.position.set(sec.position.x + rnd(-0.12, 0.12), 1.12 + rnd(0, 0.15), sec.position.z + rnd(-0.12, 0.12)); g.add(f); }
      }
      const tl = new T.Mesh(new T.PlaneGeometry(1.7, 0.7), new T.MeshToonMaterial({ map: B.texRighe('#f4ead6', '#e0675c', 8), side: T.DoubleSide, gradientMap: gm })); tl.position.set(0, 1.95, 0.25); tl.rotation.x = -0.5; tl.castShadow = true; g.add(tl);
      ostBox(x, z, 2.2, 1.6);
    })(-14.8, -1.4 + DZ);
    (function cartello(x, z) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = 0.6; scene.add(g);
      const mod = !!B.Moderno;   // stile moderno: palo di metallo scuro e frecce scure con la scritta chiara e il bordo viola
      g.add(mesh(new T.CylinderGeometry(mod ? 0.05 : 0.07, mod ? 0.06 : 0.09, 2.6, 8), M(mod ? '#2a2630' : '#5c3822'), { y: 1.3, l: 0.02 }));
      [['Caffetteria', 2.2, -1], ['Casa', 1.75, 1], ['Belvedere', 1.3, -1]].forEach(a => {
        const [cv, ctx] = B.tela(256, 64);
        if (mod) { ctx.fillStyle = '#1d1826'; ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(226, 4); ctx.lineTo(252, 32); ctx.lineTo(226, 60); ctx.lineTo(4, 60); ctx.closePath(); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#9b74ff'; ctx.stroke(); ctx.font = '700 30px "Montserrat","Segoe UI",Arial,sans-serif'; ctx.fillStyle = '#f2ecff'; }
        else { ctx.fillStyle = '#b8873a'; B.rr(ctx, 2, 2, 252, 60, 10); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#3a2216'; ctx.stroke(); ctx.font = 'bold 32px Georgia, serif'; ctx.fillStyle = '#2b180f'; }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(a[0], mod ? 118 : 128, 34);
        const t = B.tex(cv), mp = new T.MeshToonMaterial({ map: t, gradientMap: gm });
        if (mod) { mp.emissive = new T.Color('#ffffff'); mp.emissiveMap = t; mp.emissiveIntensity = 0.4; B.finestreMat.push(mp); }
        [0, 1].forEach(q => { const p = new T.Mesh(new T.PlaneGeometry(1.3, 0.34), mp); p.position.set(a[2] * 0.5, a[1], q ? -0.03 : 0.03); p.rotation.y = a[2] * 0.15 + (q ? PI : 0); g.add(p); });
      });
      ostCer(x, z, 0.25);
    })(-4.0, 6.6 + DZ);



    /* ---------- piccioni (scappano se ti avvicini) ---------- */
    const piccioni = [];
    function piccione(x, z) {
      const g = new T.Group(); scene.add(g);
      const c = mesh(new T.SphereGeometry(0.17, 10, 8), M('#b9b5c8'), { l: 0.02, y: 0.2 }); c.scale.set(1, 0.85, 1.35); g.add(c);
      const te = new T.Group(); te.position.set(0, 0.3, 0.2); g.add(te);
      te.add(mesh(new T.SphereGeometry(0.095, 10, 8), M('#7d7894'), { l: 0.016 }));
      const be = mesh(new T.ConeGeometry(0.03, 0.09, 6), M('#e8a24a'), { z: 0.1 }); be.rotation.x = PI / 2; te.add(be);
      te.add(mesh(new T.SphereGeometry(0.014, 6, 4), M('#2a1a2e'), { x: 0.055, y: 0.03, z: 0.05 })); te.add(mesh(new T.SphereGeometry(0.014, 6, 4), M('#2a1a2e'), { x: -0.055, y: 0.03, z: 0.05 }));
      const co = mesh(new T.ConeGeometry(0.07, 0.24, 6), M('#8a86a0'), { y: 0.2, z: -0.28, l: 0.012 }); co.rotation.x = -PI / 2 - 0.2; g.add(co);
      const ali = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * 0.14, 0.26, 0); g.add(a); const m = mesh(new T.SphereGeometry(0.13, 8, 6), M('#a9a5bd'), { x: s * 0.1, l: 0.012 }); m.scale.set(0.9, 0.25, 1.4); a.add(m); return a; });
      const p = { g, te, ali, x, z, y: 0, yaw: rnd(0, 6.28), stato: 'terra', t: rnd(0, 5), sx: x, sz: z, tx: x, tz: z, u: 0 };
      piccioni.push(p); return p;
    }
    [[2, 7.4], [-2.5, 6.4], [4, 5.4], [-5, 8.6], [6.2, 9], [-15, 14], [14, 16], [-20, 4], [20, 20]].forEach(q => piccione(q[0], q[1] + DZ));
    anim.push((t, dt) => {
      const pos = B.pos || { x: 99, z: 99 };
      piccioni.forEach(p => {
        const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, dz);
        if (p.stato === 'terra') {
          p.t -= dt; p.te.rotation.x = Math.max(0, Math.sin(t * 9 + p.sx * 7)) * 0.7 * (Math.sin(t * 0.7 + p.sz) > 0.2 ? 1 : 0);
          p.ali.forEach(a => { a.rotation.z = 0; });
          if (d < 2.6) {
            p.stato = 'volo'; p.u = 0; p.sx = p.x; p.sz = p.z;
            const ang = Math.atan2(dz, dx) + rnd(-0.9, 0.9), dist = rnd(6, 9);
            p.tx = Math.max(-24, Math.min(24, p.x + Math.cos(ang) * dist)); p.tz = Math.max(-3 + DZ, Math.min(22 + DZ, p.z + Math.sin(ang) * dist));
            p.yaw = Math.atan2(p.tx - p.x, p.tz - p.z);
          } else if (p.t <= 0) { p.t = rnd(2, 5); p.tx = p.x + rnd(-0.6, 0.6); p.tz = p.z + rnd(-0.6, 0.6); p.yaw = Math.atan2(p.tx - p.x, p.tz - p.z); p.cam = 0.5; }
          if (p.cam > 0) { p.cam -= dt; p.x += (p.tx - p.x) * Math.min(1, dt * 2); p.z += (p.tz - p.z) * Math.min(1, dt * 2); }
          p.y = 0;
        } else {
          p.u += dt / 1.5; const u = Math.min(1, p.u);
          p.x = p.sx + (p.tx - p.sx) * u; p.z = p.sz + (p.tz - p.sz) * u; p.y = Math.sin(u * PI) * 2.0;
          p.ali.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * Math.sin(t * 38) * 0.9; });
          p.te.rotation.x = 0;
          if (u >= 1) { p.stato = 'terra'; p.t = rnd(4, 8); }
        }
        p.g.position.set(p.x, p.y, p.z); p.g.rotation.y = p.yaw;
      });
    });

    /* ---------- fiori (tutti insieme, con una sola istanza) ---------- */
    const cols = { f: ['#f58fb4', '#ffd45e', '#ffffff', '#ff7a7a'], r: ['#f58fb4', '#f8bcd4'], a: ['#f58fb4', '#ffd45e', '#ff7a7a', '#c9a6ff', '#ffffff', '#ffb35c'] };
    const IM = new T.InstancedMesh(new T.SphereGeometry(0.075, 7, 5), M('#fff'), fiori.length), mt = new T.Matrix4(), cc = new T.Color();
    fiori.forEach((f, i) => { mt.makeTranslation(f[0], f[1], f[2]); IM.setMatrixAt(i, mt); const l = cols[f[3]]; cc.set(l[(Math.random() * l.length) | 0]); IM.setColorAt(i, cc); });
    IM.castShadow = false; scene.add(IM);

    /* ---------- petali che volano ---------- */
    const NPT = 260, pp = new Float32Array(NPT * 3), pv = [];
    for (let i = 0; i < NPT; i++) { pp[i * 3] = rnd(-27, 27); pp[i * 3 + 1] = rnd(0.2, 9); pp[i * 3 + 2] = rnd(-13 + DZ, 29 + DZ); pv.push([rnd(0.2, 0.6), rnd(0.25, 0.6), rnd(0.2, 0.5)]); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    const petali = new T.Points(pg, new T.PointsMaterial({ size: 0.2, map: B.texCerchio('#ffb3d1'), transparent: true, depthWrite: false, color: 0xffffff }));
    petali.frustumCulled = false; scene.add(petali);
    anim.push((t, dt) => {
      for (let i = 0; i < NPT; i++) {
        pp[i * 3] += (pv[i][0] + Math.sin(t * 0.8 + i) * 0.3) * dt; pp[i * 3 + 1] -= pv[i][1] * dt; pp[i * 3 + 2] += pv[i][2] * 0.4 * dt * Math.cos(t * 0.6 + i);
        if (pp[i * 3 + 1] < 0.05 || pp[i * 3] > 28) { pp[i * 3] = rnd(-28, 20); pp[i * 3 + 1] = rnd(7, 10); pp[i * 3 + 2] = rnd(-13 + DZ, 29 + DZ); }
      }
      pg.attributes.position.needsUpdate = true;
    });

    /* ---------- trasparenza di edifici e tetti che coprono la vista ---------- */
    const fadeItems = edifici.map(e => ({ g: e.g, x: e.x, z: e.z, w: e.w, d: e.d, tipo: 'edificio', alto: e.alto })).concat(fadeVoci.map(v => Object.assign({ w: 0, d: 0 }, v)));
    const finestre0 = new Set(B.finestreMat);
    fadeItems.forEach(it => {
      it.mats = []; it.lines = []; it.q = 1; it.ap = 1;
      const copie = new Map();     // una copia per materiale (non per pezzo): cosi' i pezzi uguali dell'edificio si possono unire
      it.g.traverse(c => {
        if (!c.isMesh) return;
        const m = c.material;
        if (m.isShaderMaterial || (m.isMeshBasicMaterial && m.side === T.BackSide)) { it.lines.push(c); return; }
        let nuovo = copie.get(m);
        if (!nuovo) { nuovo = m.clone(); copie.set(m, nuovo); it.mats.push(nuovo); if (finestre0.has(m)) B.finestreMat.push(nuovo); }
        c.material = nuovo;
      });
    });
    function dissolvi(px, pz, cdx, cdz, dt) {
      fadeItems.forEach(it => {
        let target = 1;
        if (it.tipo === 'vicino') {
          const rx = it.x - px, rz = it.z - pz, lungo = rx * cdx + rz * cdz, lato = Math.abs(rx * cdz - rz * cdx);
          if (Math.hypot(rx, rz) < it.r || (lungo > 0 && lungo < 9 && lato < it.r * 0.9)) target = 0.18;
        }
        else if (it.tipo === 'chioma') {
          const rx = it.x - px, rz = it.z - pz, lungo = rx * cdx + rz * cdz, lato = Math.abs(rx * cdz - rz * cdx);
          if (Math.hypot(rx, rz) < 8.5 || (lungo > -1.0 && lungo < 16 && lato < it.r + 3.0)) target = 0.25;
        }
        else {
          const rx = it.x - px, rz = it.z - pz, lungo = rx * cdx + rz * cdz, lato = Math.abs(rx * cdz - rz * cdx);
          if (lungo > 1.0 && lato < Math.max(it.w, it.d) / 2 + 2.2 && Math.hypot(rx, rz) < (it.alto ? 75 : 20)) target = 0.18;   // il grattacielo copre anche da lontano
        }
        it.q += (target - it.q) * Math.min(1, dt * 8);
        const q = Math.abs(it.q - target) < 0.02 ? target : it.q;
        if (q === it.ap) return; it.ap = q;
        it.mats.forEach(m => { const tr = q < 0.99; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = q; m.depthWrite = !tr; });
        it.lines.forEach(l => { l.visible = q >= 0.99; });
      });
    }

    /* ---------- laghetto, ruota panoramica e mercatino (js/piazza-attivita.js) ---------- */
    if (B.costruisciAttivita) B.costruisciAttivita({ scene, edifici, ostacoli, porte, sedili, anim, toccabili, lampione, panchina });
    // il portale della Cripta del Re, nell'angolo sud-ovest vicino al Cratere (js/portale-cripta.js)
    if (B.costruisciPortaleCripta) B.costruisciPortaleCripta({ scene, edifici, ostacoli, porte, anim, toccabili });

    /* ---------- i pezzi fermi uniti in poche mesh: stessa piazza, molto meno lavoro per il telefono (js/ottimizza.js) ---------- */
    // tutta la piazza con colori meno "pastello" (base.js): si fa qui, prima di unire i pezzi
    B.naturalizza(scene, 0.7);
    if (B.unisciStatici) { const r = B.unisciStatici(scene, { anim, fade: fadeItems, protetti: toccabili.map(t => t.obj) }); B.statPiazza = r; }

    return { sedili, luci, anim, ostacoli, dissolvi, edifici, porte, toccabili, aloni, luciTerra, altezza, bel: BEL };
  }

  /* ---------- lampione del borgo: zoccolo di pietra, palo tornito con gli anelli, lanterna a sei facce col tetto a pagoda,
     riccioli di ferro e la mezzaluna d'oro appesa. Solo il modello (gruppo con il piede a terra): il centro della lanterna
     e' a 2,86 come prima, cosi' alone, luce e ghirlande restano al loro posto. Tutti i lampioni condividono forme e vetro acceso. */
  let pezziLampione = null;
  function modelloLampione() {
    if (!pezziLampione) {
      // piu' scatole unite in una geometria sola (le sbarre della lanterna)
      const unisci = lista => {
        const pos = [], nor = [], idx = [];
        lista.forEach(ge => { const o = pos.length / 3; pos.push(...ge.attributes.position.array); nor.push(...ge.attributes.normal.array); idx.push(...Array.from(ge.index.array, i => i + o)); ge.dispose(); });
        const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setIndex(idx); out.computeBoundingSphere(); return out;
      };
      const sbarre = [];
      for (let k = 0; k < 6; k++) { const ge = new T.BoxGeometry(0.032, 0.5, 0.032); ge.rotateX(0.13); ge.translate(0, 0, 0.183); ge.rotateY(k * PI / 3); sbarre.push(ge); }
      const palo = new T.LatheGeometry([[0, 0.14], [0.27, 0.14], [0.27, 0.2], [0.21, 0.25], [0.17, 0.42], [0.105, 0.52], [0.08, 0.6], [0.072, 1.2], [0.1, 1.22], [0.1, 1.28], [0.068, 1.31], [0.058, 2.28], [0.09, 2.31], [0.09, 2.37], [0.05, 2.4], [0.05, 2.52], [0.2, 2.56], [0.2, 2.61], [0, 2.61]].map(q => new T.Vector2(q[0], q[1])), 8);
      pezziLampione = {
        zoccolo: new T.BoxGeometry(0.66, 0.14, 0.66), palo, vetro: new T.CylinderGeometry(0.21, 0.15, 0.46, 6), gabbia: unisci(sbarre),
        orlo: new T.CylinderGeometry(0.255, 0.225, 0.05, 6), tetto: new T.ConeGeometry(0.36, 0.2, 6), tettino: new T.ConeGeometry(0.17, 0.2, 6), punta: new T.ConeGeometry(0.028, 0.16, 6),
        pomo: new T.SphereGeometry(0.055, 6, 4), ricciolo: new T.TorusGeometry(0.1, 0.02, 5, 8, PI * 1.35), braccio: new T.BoxGeometry(0.3, 0.035, 0.035), filo: new T.BoxGeometry(0.014, 0.12, 0.014),
        luna: new T.TorusGeometry(0.085, 0.024, 5, 10, 4.4), matVetro: B.Mluce('#ffc062', 1.0), matOro: M('#e3a63a', { emissive: new T.Color('#e3a63a'), emissiveIntensity: 0.4 })
      };
    }
    const P = pezziLampione, g = new T.Group(), fer = M('#2c2431'), oro = M('#e3a63a');
    g.add(mesh(P.zoccolo, M('#b3a29b'), { y: 0.07, lb: 0.02 }));
    g.add(mesh(P.palo, fer, { l: 0.022 }));
    // riccioli sotto la lanterna e braccio con la mezzaluna
    [-1, 1].forEach(s => { const r = mesh(P.ricciolo, fer, { x: s * 0.13, y: 2.36 }); r.rotation.z = s > 0 ? -PI * 0.85 : PI * 0.5; g.add(r); });
    g.add(mesh(P.braccio, fer, { x: 0.19, y: 2.05 })); g.add(mesh(P.filo, fer, { x: 0.31, y: 1.98 }));
    const mz = new T.Mesh(P.luna, P.matOro); mz.position.set(0.31, 1.84, 0); mz.rotation.z = 0.9; g.add(mz);
    // lanterna
    const lan = new T.Mesh(P.vetro, P.matVetro); lan.position.y = 2.86; g.add(lan);
    g.add(mesh(P.gabbia, fer, { y: 2.86 }));
    g.add(mesh(P.orlo, fer, { y: 3.11, l: 0.014 }));
    g.add(mesh(P.tetto, fer, { y: 3.235, l: 0.018 })); g.add(mesh(P.tettino, fer, { y: 3.38, l: 0.014 }));
    g.add(mesh(P.pomo, oro, { y: 3.5 })); g.add(mesh(P.punta, oro, { y: 3.62 }));
    return g;
  }
  B.modelloLampione = modelloLampione;

  B.costruisciMondo = costruisci; B.ostacoli = ostacoli; B.altezzaPiazza = altezza; B.BEL = BEL;
})();
