/* =====================================================================
   THE BORG - LA BICICLETTA (dicembre 2026, B.Bici)
   Boris: "anche la bici" (dopo la camminata coi piedi piantati): bici vera e pedalata vera.
   - Il modello: una bici da citta' compatta in stile moderno (telaio bianco perla, forcella e cerchi viola, manubrio rialzato
     con traversa, ruote a raggi con le gomme, corona, catena, pedali, sella, manopole, fanalino che si accende la sera).
     UNA mesh sola con 7 ossa rigide (telaio, sterzo, ruota davanti, ruota dietro, guarnitura, due pedali) + il vetro del
     fanalino: 2 chiamate di disegno, ~3 mila triangoli. Geometria e materiali sono in comune fra tutte le bici.
   - Su misura: le misure della bici (sella, pedivelle, manubrio) si calcolano da quelle di chi la guida (calcola(m)), cosi'
     il piede arriva al pedale in basso senza stirarsi e le mani arrivano alle manopole. Due taglie: avatar chibi (modello 3D)
     e avatar di codice (abitanti, Ada e Teo, amici online).
   - Il movimento (aggiorna(av, dt, vel), lo chiama av.aggiorna): le ruote girano per la strada fatta DAVVERO da root
     (angolo = strada / raggio: non slittano), la guarnitura gira con rapporto fisso (RAPPORTO giri di ruota per giro di
     pedali), i pedali restano piani; quando si rallenta non si pedala (ruota libera, pedivelle in piano); da fermi un piede
     scende a terra e la bici si appoggia da quel lato; in curva bici e ciclista piegano verso l'interno (piu' veloce e
     piu' stretta = piu' piega, con un tetto) e il manubrio gira; pedalando forte la bici dondola.
   - Chi guida legge lo stato (av.bs): dove stanno caviglie (caviglia()), manopole (mL, mR), bacino (cx, cy, cz, rz) e busto.
     I piedi li porta la cinematica inversa dell'avatar (coscia + stinco), non una posa fissa.
   - monta(av) / smonta(av): la bici esce e rientra "in tasca" crescendo e rimpicciolendo mentre l'avatar sale e scende.
   Prova: test/bici.test.mjs
   ===================================================================== */
(function () {
  'use strict';
  const T = window.THREE, B = window.B3, PI = Math.PI;
  const RR = 0.25;                 // raggio delle ruote (con la gomma)
  const RAPPORTO = 4;              // giri di ruota per un giro di pedali (corona 44, pignone 11)
  const TESTA = 72 * PI / 180;     // angolo dello sterzo
  const PED = 0.012;               // mezzo spessore del pedale
  const ALZ = 0.13;                // quanto sale il manubrio dall'attacco alle manopole
  const GRAV = 13;                 // per la piega in curva: tan(piega) = velocita' * giro / GRAV
  const PIEGA_MAX = 0.36, STERZO_MAX = 0.5;
  const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), lim = (v, a, b) => v < a ? a : v > b ? b : v;
  const ang = d => { d = (d + PI) % (2 * PI); if (d < 0) d += 2 * PI; return d - PI; };

  /* misure dell'avatar disegnato da codice (avatar.js): anca a 0,55, coscia 0,24, scarpa attaccata allo stinco */
  const CODICE = { tipo: 'codice', hx: 0.15, anca: 0.55, L1: 0.24, L2: 0.14, ha: 0.125, zb: 0.07, zt: 0.23, zh: 0.14, lw: 0.12, sa: 0.13, spX: 0.3, spY: 0.47, buY: 0, br: 0.315, lean: 0.22, libero: false };

  /* ---------- la bici su misura ----------
     m = misure di chi guida: hx, anca (anca: meta' larghezza e altezza da terra), L1, L2 (coscia, stinco fino alla caviglia),
     ha (caviglia da terra), zb (dalla caviglia al punto del piede che sta sul pedale), zt, zh (punta e tallone), lw (mezza
     larghezza della scarpa), sa (dall'anca al piano della sella), spX, spY (spalla: di lato e sopra l'anca), buY (perno del
     busto sopra l'anca), br (braccio fino al centro della mano), lean (busto in avanti), libero (il piede ha la sua caviglia). */
  const taglie = new Map();
  function calcola(m) {
    m = m || CODICE;
    const chiave = m.tipo || JSON.stringify(m); if (taglie.has(chiave)) return taglie.get(chiave);
    const L = m.L1 + m.L2, r = Math.round(0.21 * L * 1000) / 1000, bby = r + 0.095;
    // anca: col pedale in basso la gamba e' distesa al 92%, un filo dietro la caviglia
    const est = 0.92, dietro = 0.08;
    const hipY = bby - r + PED + m.ha + est * L * Math.cos(dietro), hipZ = -0.05, bbz = hipZ + m.zb + est * L * Math.sin(dietro);
    const zr = bbz - (RR + 0.15), zf = bbz + r + (m.zt - m.zb) + RR - 0.02;
    const px = Math.max(m.hx + 0.02, m.lw + 0.07);              // pedali: la scarpa non deve toccare la pedivella
    const selY = hipY - m.sa, selZ = hipZ - 0.02;
    const assZ = y => zf - 0.03 - (y - RR) / Math.tan(TESTA);   // l'asse dello sterzo all'altezza y
    const ht1 = 2 * RR + 0.035, ht2 = ht1 + 0.11, gx = m.spX - 0.03;
    // manubrio: il busto si piega il meno possibile, le braccia restano un po' piegate (82% della lunghezza)
    let man = null;
    for (let lean = m.lean; lean <= m.lean + 0.3001 && !man; lean += 0.02) {
      const sy = hipY + m.buY + (m.spY - m.buY) * Math.cos(lean), sz = hipZ + (m.spY - m.buY) * Math.sin(lean); let meglio = null;
      for (let y = sy - 0.8 * m.br; y <= sy - 0.25 * m.br; y += 0.005) {
        if (y - ALZ < ht2 + 0.03) continue;
        const z = assZ(y - ALZ) + 0.02, d = Math.hypot(z - sz, sy - y, m.spX - gx), e = Math.abs(d - 0.82 * m.br);
        if (!meglio || e < meglio.e) meglio = { e, d, manY: y, manZ: z, lean };
      }
      if (meglio && (meglio.d <= 0.85 * m.br || lean + 0.02 > m.lean + 0.3)) man = meglio;
    }
    // da fermi: un piede a terra. Il bacino scivola avanti e un po' giu' dalla sella, la bici si inclina, il piede (se puo') sta in punta
    const zg = bbz - r + 0.045 + m.zh, AV = 0.1; let stop = null;
    const prova = (giu, rho, th) => {
      const y0 = hipY - giu, c = Math.cos(rho), s = Math.sin(rho), hxp = m.hx * c + y0 * s, hyp = -m.hx * s + y0 * c, xg = hxp + 0.05;
      const ct = Math.cos(th), st = Math.sin(th), d = Math.hypot(xg - hxp, hyp - (m.ha * ct + m.zt * st), zg + m.zt * (1 - ct) + m.ha * st - (hipZ + AV));
      return { giu, rho, th, xg, zg, av: AV, d };
    };
    for (const giu of [0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14]) { if (stop) break; for (const rho of [0.08, 0.1, 0.12, 0.14]) { if (stop) break; for (const th of (m.libero ? [0, 0.1, 0.2, 0.3, 0.4] : [0])) { const p = prova(giu, rho, th); if (p.d <= 0.97 * L) { stop = p; break; } } } }
    if (!stop) stop = prova(0.14, 0.14, m.libero ? 0.4 : 0);
    const F = { chiave, m, L, r, bby, bbz, rr: RR, zr, zf, px, hipY, hipZ, selY, selZ, ht1, ht2, sz: assZ(ht2), gx, manY: man.manY, manZ: man.manZ, lean: man.lean, stop, rapporto: RAPPORTO };
    taglie.set(chiave, F); return F;
  }
  const tagliaDi = av => av._bf || (av._bf = calcola(av.misure || CODICE));

  /* ---------- il modello ---------- */
  const COL = { telaio: '#f1eef6', viola: '#8f63f5', cromo: '#cfd3de', gomma: '#2b2733', sella: '#3a3346', manopola: '#4fd0ff', catena: '#6c6772', rosso: '#e84a5a', pedale: '#3b3546' };
  const OSSA = ['telaio', 'sterzo', 'ruotaA', 'ruotaP', 'guarnitura', 'pedL', 'pedR'];
  const geoCache = new Map(); let matBici = null, matFaro = null, geoFaro = null;
  function materiali() {
    if (!matBici) {
      matBici = new T.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: B.M('#fff').gradientMap }); matBici.userData.bici = true;
      // il vetro del fanalino: si accende la sera con le finestre del borgo
      const accese = B.finestreMat && B.finestreMat.length ? B.finestreMat[0].emissiveIntensity : 0;
      matFaro = B.Mluce ? B.Mluce('#fff1c4', 1) : new T.MeshToonMaterial({ color: 0xfff1c4 }); matFaro.emissiveIntensity = accese; matFaro.userData.bici = true;
      geoFaro = new T.CylinderGeometry(0.022, 0.022, 0.008, 12); geoFaro.rotateX(PI / 2);
    }
  }
  function geometria(F) {
    if (geoCache.has(F.chiave)) return geoCache.get(F.chiave);
    const P = [], N = [], C = [], I = [], col = new T.Color(), v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3(), m4 = new T.Matrix4(), q = new T.Quaternion(), UNO = new T.Vector3(1, 1, 1), SU = new T.Vector3(0, 1, 0), d = new T.Vector3();
    const agg = (geo, colore, osso, mat) => {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, nn = g.attributes.normal; col.set(colore); if (mat) nm.getNormalMatrix(mat);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i); n.fromBufferAttribute(nn, i); if (mat) { v.applyMatrix4(mat); n.applyMatrix3(nm).normalize(); }
        P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(col.r, col.g, col.b); I.push(osso);
      }
      if (g !== geo) g.dispose(); geo.dispose();
    };
    // tubo da a a b (r1 in a, r2 in b)
    const tubo = (a, b, r1, r2, colore, osso, seg, tappi) => {
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = d.length(); q.setFromUnitVectors(SU, d.normalize());
      m4.compose(v.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, UNO);
      agg(new T.CylinderGeometry(r2, r1, len, seg || 8, 1, !tappi), colore, osso, m4.clone());
    };
    const messo = (geo, colore, osso, x, y, z, rx, ry, rz, sx, sy, sz) => { m4.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1)); agg(geo, colore, osso, m4.clone()); };
    const { r, bby, bbz, rr, zr, zf, px, selY, selZ, ht1, ht2, gx, manY, manZ } = F, assZ = y => zf - 0.03 - (y - rr) / Math.tan(TESTA);

    /* telaio (osso 0) */
    const BBp = [0, bby, bbz], SEL = [0, selY - 0.03, selZ + 0.01], dirS = [SEL[1] - bby, SEL[2] - bbz], lS = Math.hypot(dirS[0], dirS[1]);
    const suS = t => [0, bby + dirS[0] * t, bbz + dirS[1] * t], NODO = suS(Math.max(0.45, 1 - 0.1 / lS)), H1 = [0, ht1, assZ(ht1)], H2 = [0, ht2, assZ(ht2)];
    messo(new T.CylinderGeometry(0.03, 0.03, 0.075, 12), COL.telaio, 0, 0, bby, bbz, 0, 0, PI / 2);                    // scatola del movimento
    tubo(BBp, NODO, 0.019, 0.017, COL.telaio, 0, 8);                                                                   // tubo sella
    tubo(NODO, SEL, 0.011, 0.011, COL.cromo, 0, 6);                                                                    // reggisella
    tubo([0, bby + 0.012, bbz + 0.012], [0, ht1 + 0.022, assZ(ht1 + 0.022) - 0.008], 0.023, 0.021, COL.telaio, 0, 8);  // tubo obliquo
    tubo(suS(Math.max(0.3, 1 - 0.18 / lS)), [0, ht2 - 0.02, assZ(ht2 - 0.02) - 0.01], 0.016, 0.017, COL.telaio, 0, 8); // tubo orizzontale (in salita verso lo sterzo)
    tubo([0, ht1 - 0.006, assZ(ht1 - 0.006)], [0, ht2 + 0.006, assZ(ht2 + 0.006)], 0.026, 0.026, COL.telaio, 0, 10, true); // tubo di sterzo
    [1, -1].forEach(s => {
      tubo([s * 0.026, bby, bbz - 0.012], [s * 0.052, rr, zr], 0.012, 0.01, COL.telaio, 0, 6);                         // foderi bassi
      tubo([s * 0.016, NODO[1] - 0.012, NODO[2] - 0.006], [s * 0.052, rr, zr], 0.01, 0.009, COL.telaio, 0, 6);         // foderi alti
      messo(new T.CylinderGeometry(0.017, 0.017, 0.008, 8), COL.cromo, 0, s * 0.052, rr, zr, 0, 0, PI / 2);            // forcellini
    });
    { // sella: una goccia con la punta stretta
      const g = new T.SphereGeometry(1, 12, 8), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i), k = z > 0 ? 1 - 0.62 * z : 1; p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 0.75 : y * 0.5, z); }
      g.computeVertexNormals(); messo(g, COL.sella, 0, 0, selY - 0.016, selZ + 0.01, -0.04, 0, 0, 0.072, 0.026, 0.118);
      messo(new T.BoxGeometry(0.04, 0.012, 0.06), COL.cromo, 0, 0, selY - 0.034, selZ + 0.01);                         // morsetto
      messo(new T.BoxGeometry(0.05, 0.022, 0.008), COL.rosso, 0, 0, selY - 0.036, selZ - 0.1);                         // catarifrangente rosso
    }
    // fanalino: il corpo sul tubo di sterzo (il vetro e' una mesh a parte, che si accende)
    const fy = (ht1 + ht2) / 2, fz = assZ(fy) + 0.026;
    messo(new T.CylinderGeometry(0.026, 0.018, 0.04, 10), COL.viola, 0, 0, fy, fz + 0.02, PI / 2, 0, 0);
    // catena e corona stanno a destra (x negativo)
    const xc = -0.047, rc = 0.062, rp = rc / RAPPORTO * 1.15;
    tubo([xc, bby + rc, bbz], [xc, rr + rp, zr], 0.005, 0.005, COL.catena, 0, 4); tubo([xc, bby - rc, bbz], [xc, rr - rp, zr], 0.005, 0.005, COL.catena, 0, 4);

    /* sterzo (osso 1): forcella, attacco, manubrio rialzato con la traversa, manopole, campanello */
    const TC = [0, ht1 - 0.022, assZ(ht1 - 0.022)], yA = manY - ALZ, AT = [0, yA, assZ(yA)], zA = AT[2] + 0.02;
    tubo(TC, AT, 0.014, 0.014, COL.cromo, 1, 8, true);                                                                  // cannotto
    messo(new T.BoxGeometry(0.13, 0.028, 0.04), COL.viola, 1, 0, TC[1], TC[2], PI / 2 - TESTA, 0, 0);                   // testa della forcella
    [1, -1].forEach(s => { tubo([s * 0.052, TC[1], TC[2]], [s * 0.052, rr, zf], 0.014, 0.01, COL.viola, 1, 6); });      // steli
    messo(new T.BoxGeometry(0.04, 0.03, 0.045), COL.cromo, 1, 0, yA, AT[2] + 0.01);                                     // attacco
    {
      const w = gx + 0.055, pts = [[-w, manY, manZ], [-gx * 0.62, manY, manZ], [-0.07, yA + 0.012, zA], [0, yA, zA], [0.07, yA + 0.012, zA], [gx * 0.62, manY, manZ], [w, manY, manZ]].map(a => new T.Vector3(a[0], a[1], a[2]));
      agg(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.12), 28, 0.0125, 6, false), COL.cromo, 1);
      tubo([-gx * 0.5, yA + ALZ * 0.62, (zA + manZ) / 2], [gx * 0.5, yA + ALZ * 0.62, (zA + manZ) / 2], 0.009, 0.009, COL.cromo, 1, 6);   // traversa
      [1, -1].forEach(s => { tubo([s * (gx - 0.05), manY, manZ], [s * (gx + 0.058), manY, manZ], 0.019, 0.019, COL.manopola, 1, 8, true); });
      messo(new T.SphereGeometry(0.02, 8, 5, 0, PI * 2, 0, PI / 2), COL.cromo, 1, gx * 0.45, manY + 0.008, manZ);       // campanello
    }

    /* ruote (ossa 2 e 3): gomma, cerchio, mozzo, 14 raggi incrociati */
    [[2, zf], [3, zr]].forEach(([osso, z]) => {
      const tg = 0.027, R = rr - tg;
      messo(new T.TorusGeometry(R, tg, 8, 28), COL.gomma, osso, 0, rr, z, 0, PI / 2, 0, 1, 1, 0.9);
      const prof = [[R - 0.034, -0.013], [R - 0.012, -0.017], [R - 0.012, 0.017], [R - 0.034, 0.013], [R - 0.034, -0.013]].map(a => new T.Vector2(a[0], a[1]));
      messo(new T.LatheGeometry(prof, 28), COL.viola, osso, 0, rr, z, 0, 0, PI / 2);
      messo(new T.CylinderGeometry(0.014, 0.014, 0.1, 8), COL.cromo, osso, 0, rr, z, 0, 0, PI / 2);
      [1, -1].forEach(s => messo(new T.CylinderGeometry(0.026, 0.026, 0.006, 10), COL.cromo, osso, s * 0.034, rr, z, 0, 0, PI / 2));
      for (let i = 0; i < 14; i++) {
        const s = i % 2 ? 1 : -1, a = i / 14 * PI * 2, b = a + s * 0.55;
        tubo([s * 0.034, rr + Math.cos(b) * 0.024, z + Math.sin(b) * 0.024], [0, rr + Math.cos(a) * (R - 0.03), z + Math.sin(a) * (R - 0.03)], 0.0035, 0.0035, COL.cromo, osso, 3);
      }
      if (osso === 3) messo(new T.CylinderGeometry(rp, rp, 0.008, 12), COL.catena, osso, xc, rr, z, 0, 0, PI / 2);      // pignone
    });

    /* guarnitura (osso 4): perno, corona, pedivelle. Con l'angolo a zero il pedale sinistro e' in alto */
    const xa = px - 0.062;
    messo(new T.CylinderGeometry(0.012, 0.012, 2 * xa + 0.02, 8), COL.cromo, 4, 0, bby, bbz, 0, 0, PI / 2);
    messo(new T.CylinderGeometry(rc, rc, 0.007, 22), COL.cromo, 4, xc, bby, bbz, 0, 0, PI / 2);
    messo(new T.CylinderGeometry(rc * 0.62, rc * 0.62, 0.011, 16), COL.viola, 4, xc, bby, bbz, 0, 0, PI / 2);
    [[1, 5], [-1, 6]].forEach(([s, osso]) => {
      const y = bby + s * r;
      messo(new T.BoxGeometry(0.014, r + 0.03, 0.026), COL.cromo, 4, s * xa, bby + s * r / 2, bbz);
      messo(new T.CylinderGeometry(0.007, 0.007, px - xa + 0.01, 6), COL.cromo, osso, s * (px + xa) / 2, y, bbz, 0, 0, PI / 2);
      messo(new T.BoxGeometry(0.105, PED * 2, 0.075), COL.pedale, osso, s * px, y, bbz);
      [1, -1].forEach(k => messo(new T.BoxGeometry(0.105, PED * 2 + 0.004, 0.012), COL.viola, osso, s * px, y, bbz + k * 0.034));
    });

    const geo = new T.BufferGeometry(), nv = I.length, si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4);
    for (let i = 0; i < nv; i++) { si[i * 4] = I[i]; sw[i * 4] = 1; }
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(C), 3));
    geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.15;
    const dati = { geo, faro: [0, fy, fz + 0.044], perni: [[0, 0, 0], [0, ht2, assZ(ht2)], [0, rr, zf], [0, rr, zr], [0, bby, bbz], [px, bby + r, bbz], [-px, bby - r, bbz]], genitori: [-1, 0, 1, 0, 0, 4, 4] };
    geoCache.set(F.chiave, dati); return dati;
  }

  /* una bici (m = misure di chi la guida, oppure niente = avatar di codice) */
  function crea(m) {
    const F = m && m.chiave ? m : calcola(m), D = geometria(F); materiali();
    const g = new T.Group(); g.name = 'bici';
    const ossa = D.perni.map((p, i) => { const b = new T.Bone(); b.name = OSSA[i]; return b; }), inv = [];
    D.perni.forEach((p, i) => { const gen = D.genitori[i], pg = gen >= 0 ? D.perni[gen] : [0, 0, 0]; ossa[i].position.set(p[0] - pg[0], p[1] - pg[1], p[2] - pg[2]); (gen >= 0 ? ossa[gen] : g).add(ossa[i]); inv.push(new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); });
    const mesh = new T.SkinnedMesh(D.geo, matBici); mesh.name = 'bici-mesh'; mesh.castShadow = true; mesh.receiveShadow = false; g.add(mesh);
    const schel = new T.Skeleton(ossa, inv); mesh.bind(schel, new T.Matrix4());
    const faro = new T.Mesh(geoFaro, matFaro); faro.name = 'bici-faro'; faro.position.set(D.faro[0], D.faro[1], D.faro[2]); g.add(faro);
    const O = {}; ossa.forEach(b => { O[b.name] = b; });
    g.userData = { bici: true, F, ossa: O, ruote: [O.ruotaP, O.ruotaA], pedali: O.guarnitura, mesh, faro, schel, asse: new T.Vector3(0, Math.sin(TESTA), -Math.cos(TESTA)) };
    return g;
  }
  function libera(bk) { if (bk && bk.userData.schel) bk.userData.schel.dispose(); }   // geometria e materiali sono in comune: restano

  /* si sale: la bici compare sotto l'avatar (subito = senza il passaggio morbido) */
  function monta(av, subito) {
    if (av.bk) av.bk.userData.via = false;
    else { av.bk = crea(tagliaDi(av)); av.root.add(av.bk); if (av.bic < 0.05) av.bs = null; }
    av.bicT = 1; if (subito) av.bic = 1;
    posa(av.bk, av); return av.bk;
  }
  /* si scende: la bici rimpicciolisce e sparisce quando l'avatar e' di nuovo in piedi */
  function smonta(av, subito) {
    av.bicT = 0; const bk = av.bk; if (!bk) return;
    if (subito) { av.bic = 0; stacca(av); } else bk.userData.via = true;
  }
  function stacca(av) { const bk = av.bk; if (!bk) return; if (bk.parent) bk.parent.remove(bk); libera(bk); av.bk = null; }

  /* ---------- lo stato di una pedalata ---------- */
  const piede = lato => ({ lato, px: 0, py: 0, pz: 0, th: 0, g: 0, x: 0, y: 0, z: 0, rz: 0, dy: 0 });
  const nuovo = () => ({ ok: false, ux: 0, uz: 0, uyaw: 0, sp: 0, acc: 0, gira: 0, ruota: 0, strada: 0, th: PI / 2, spinge: false, ped: 0, giu: 1, lato: -1, roll: 0, dond: 0, sterzo: 0, piega: 0, sforzo: 0,
    rz: 0, cx: 0, cy: 0, cz: 0, by: 0, bz: 0, ty: 0, tz: 0, L: piede(1), R: piede(-1), mL: { x: 0, y: 0, z: 0 }, mR: { x: 0, y: 0, z: 0 }, F: null });
  const qS = new T.Quaternion(), v0 = new T.Vector3();

  /* dove va la caviglia del piede f (spazio di root) se la scarpa e' inclinata di th (punta in giu' = positivo):
     sul pedale, oppure a terra per il piede sceso (f.g = quanto e' sceso), con un arco in mezzo. Risultato in f.x, f.y, f.z */
  function caviglia(S, f, th) {
    const F = S.F, m = F.m, c = Math.cos(th), s = Math.sin(th), cr = Math.cos(S.rz), sr = Math.sin(S.rz);
    const bx = f.px, by = f.py + m.ha * c + m.zb * s, bz = f.pz + m.ha * s - m.zb * c;
    let x = bx * cr - by * sr, y = bx * sr + by * cr, z = bz;
    if (f.g > 0) {
      const g = f.g, st = F.stop, gy = (th > 0 ? m.zt * s : -m.zh * s) + m.ha * c, gz = st.zg + (th > 0 ? m.zt * (1 - c) : -m.zh * (1 - c)) + m.ha * s, arco = Math.sin(PI * g);
      x += (f.lato * st.xg - x) * g + f.lato * 0.03 * arco; y += (gy - y) * g + 0.05 * arco; z += (gz - z) * g;
    }
    f.x = x; f.y = y; f.z = z; f.rz = S.rz * (1 - f.g); f.dy = f.lato * 0.2 * f.g; return f;
  }

  /* per chi ha la scarpa attaccata allo stinco (avatar di codice): dove va il punto della suola che sta sul pedale (o a terra) */
  function suola(S, f) {
    const F = S.F, cr = Math.cos(S.rz), sr = Math.sin(S.rz);
    let x = f.px * cr - f.py * sr, y = f.px * sr + f.py * cr, z = f.pz;
    if (f.g > 0) { const g = f.g, st = F.stop, arco = Math.sin(PI * g); x += (f.lato * st.xg - x) * g + f.lato * 0.03 * arco; y += (0 - y) * g + 0.05 * arco; z += (st.zg + F.m.zb - z) * g; }
    f.x = x; f.y = y; f.z = z; return f;
  }

  /* un fotogramma: av.root e' gia' al suo posto. Restituisce lo stato (av.bs), o null se la bici non c'entra */
  function aggiorna(av, dt, vel) {
    const bk = av.bk || null;
    if (!(av.bic > 0.002 || av.bicT > 0 || bk)) { av.bs = null; return null; }
    const F = tagliaDi(av), m = F.m, root = av.root, rp = root.position, yaw = root.rotation.y, sc = root.scale.x || 1;
    let S = av.bs; if (!S) { S = av.bs = nuovo(); S.F = F; S.piega = F.lean; }
    /* strada fatta davvero */
    let dx = rp.x - S.ux, dz = rp.z - S.uz, dyaw = ang(yaw - S.uyaw); S.ux = rp.x; S.uz = rp.z; S.uyaw = yaw;
    const salto = (0.7 + vel * dt * 3) * sc;
    if (!S.ok || dx * dx + dz * dz > salto * salto) { S.ok = true; dx = dz = 0; dyaw = 0; }
    let ds = Math.hypot(dx, dz);
    if (ds > 1e-9) { const cs = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / ds; ds *= lim(cs * 2, -1, 1); }        // di traverso le ruote non girano
    if (av.tappeto && vel > 0.05) ds = vel * dt * sc;                                                              // anteprime: il terreno scorre sotto
    ds /= sc;
    if (dt > 0) {
      const sp0 = S.sp; S.sp += (Math.abs(ds) / dt - S.sp) * Math.min(1, dt * 10); S.acc += ((S.sp - sp0) / dt - S.acc) * Math.min(1, dt * 8);
      S.gira += (lim(dyaw / dt, -5, 5) - S.gira) * Math.min(1, dt * 7);
    }
    S.ruota += ds / F.rr; S.strada += Math.abs(ds);
    /* si pedala finche' si tiene o si aumenta la velocita'; rallentando la ruota gira libera e le pedivelle tornano in piano */
    if (S.spinge) { if (S.sp < 0.25 || S.acc < -1 - 0.12 * S.sp) S.spinge = false; } else if (S.sp > 0.4 && S.acc > -0.3 - 0.03 * S.sp) S.spinge = true;
    S.ped += ((S.spinge && ds > 0 ? 1 : 0) - S.ped) * Math.min(1, dt * 9);
    const fermo = S.sp < 0.3 && av.bicT > 0.5;
    if (S.giu < 0.03) S.lato = Math.sin(S.th) < 0 ? 1 : -1;                                                        // scende il piede che ha il pedale dietro
    S.giu += ((fermo ? 1 : 0) - S.giu) * Math.min(1, dt * (fermo ? 6 : 8));
    const g = sm(S.giu), piano = S.giu > 0.03 ? (S.lato > 0 ? 1.5 * PI : PI / 2) : (Math.sin(S.th) < 0 ? 1.5 * PI : PI / 2);
    S.th += S.ped * (ds > 0 ? ds / F.rr / RAPPORTO : 0) + (1 - S.ped) * lim(ang(piano - S.th) * Math.min(1, dt * 5), -4 * dt, 4 * dt);
    S.th %= 2 * PI; if (S.th < 0) S.th += 2 * PI;
    /* piega: verso l'interno della curva; da fermi verso il piede a terra; pedalando forte la bici dondola */
    S.sforzo += (S.ped * lim((S.sp - 3.5) / 6 + Math.max(0, S.acc) * 0.04, 0, 1) - S.sforzo) * Math.min(1, dt * 5);
    const curva = lim(Math.atan(S.sp * S.gira / GRAV) * 0.9, -PIEGA_MAX, PIEGA_MAX), daFermo = S.lato * F.stop.rho * g;
    S.roll += (curva * (1 - g) + daFermo - S.roll) * Math.min(1, dt * 8);
    S.dond = -Math.sin(S.th) * 0.035 * S.sforzo;
    S.rz = -(S.roll + S.dond);                                                                                     // rotazione attorno all'asse avanti: positivo = verso x negativo
    const passo = F.zf - F.zr, stT = lim(Math.atan2(passo * S.gira, Math.max(S.sp, 1.2)), -STERZO_MAX, STERZO_MAX) * (1 - g) + S.lato * 0.2 * g + Math.sin(S.th) * 0.03 * S.ped * (1 - sm(S.sp / 6));
    S.sterzo += (stT - S.sterzo) * Math.min(1, dt * 10);
    S.piega += (F.lean + Math.min(0.12, 0.011 * S.sp) + 0.05 * S.sforzo - S.piega) * Math.min(1, dt * 5);
    /* chi guida: bacino sulla sella (da fermo scivola un po' avanti e giu'), busto e testa */
    const cr = Math.cos(S.rz), sr = Math.sin(S.rz), cyy = F.hipY - m.anca - F.stop.giu * g - 0.004 * S.ped * Math.cos(2 * S.th);
    S.cx = -sr * cyy; S.cy = cr * cyy; S.cz = F.hipZ + F.stop.av * g;
    S.bz = daFermo * 0.85 + S.dond * 1.5; S.by = -Math.sin(S.th) * 0.05 * S.sforzo; S.tz = daFermo * 0.1 + (S.roll - daFermo) * 0.45 - S.dond * 0.5; S.ty = lim(S.sterzo * 0.5, -0.3, 0.3) * (1 - g);
    /* pedali e piedi */
    for (let i = 0; i < 2; i++) {
      const f = i ? S.R : S.L, a = S.th + (i ? PI : 0);
      f.px = f.lato * F.px; f.py = F.bby + F.r * Math.cos(a) + PED; f.pz = F.bbz + F.r * Math.sin(a);
      f.g = f.lato === S.lato ? g : 0;
      f.th = m.libero ? -0.17 * Math.cos(a - 0.45) * (1 - f.g) + F.stop.th * f.g : 0;                                 // tallone giu' in alto, punta giu' in basso
      if (m.libero) caviglia(S, f, f.th); else suola(S, f);
    }
    /* manopole (seguono lo sterzo e la piega) */
    const asse = v0.set(0, Math.sin(TESTA), -Math.cos(TESTA)); qS.setFromAxisAngle(asse, S.sterzo);
    for (let i = 0; i < 2; i++) {
      const o = i ? S.mR : S.mL, p = v0.set((i ? -1 : 1) * F.gx, F.manY - F.ht2, F.manZ - F.sz).applyQuaternion(qS); p.y += F.ht2; p.z += F.sz;
      o.x = p.x * cr - p.y * sr; o.y = p.x * sr + p.y * cr; o.z = p.z;
    }
    av.fb = S.th;
    if (bk) posa(bk, av);
    return S;
  }
  /* mette la bici nella posa dello stato; quando l'avatar e' sceso del tutto la toglie */
  function posa(bk, av) {
    const U = bk.userData, O = U.ossa, S = av.bs, p = sm(av.bic * 1.3);
    if (U.via && av.bic < 0.04) { stacca(av); return; }
    bk.visible = av.bic > 0.015; bk.scale.setScalar(0.25 + 0.75 * p);
    if (!S) return;
    bk.rotation.z = S.rz;
    O.ruotaA.rotation.x = O.ruotaP.rotation.x = S.ruota % (2 * PI);
    O.sterzo.quaternion.setFromAxisAngle(U.asse, S.sterzo);
    O.guarnitura.rotation.x = S.th;
    O.pedL.rotation.x = -S.th + S.L.th * (1 - S.L.g); O.pedR.rotation.x = -S.th + S.R.th * (1 - S.R.g);
  }

  B.BICI = calcola(CODICE);        // (nome di prima) le misure della bici dell'avatar di codice
  B.Bici = { RAPPORTO, RR, PED, CODICE, COL, calcola, tagliaDi, crea, libera, monta, smonta, aggiorna, caviglia, suola, get materiale() { materiali(); return matBici; }, get faro() { materiali(); return matFaro; } };
})();
