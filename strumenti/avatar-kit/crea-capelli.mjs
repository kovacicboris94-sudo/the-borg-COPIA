/* THE BORG - KIT AVATAR: CAPELLI. Li costruisce da zero, direttamente sulla testa vera del corpo (nessun modello esterno).
   Uso: node strumenti/avatar-kit/crea-capelli.mjs [codice...]      (senza codici: tutti quelli in capi/<S>-CAP-NN/scheda.json)

   Le due regole di Boris, rese misurabili:
   1. MAI DEFORMARSI: ogni vertice e' legato al 100% all'osso Head. I capelli sono rigidi con la testa.
   2. MAI MISCHIARSI con testa e corpo: a riposo ogni vertice sta fuori dalla pelle (distanza esatta dal triangolo piu' vicino);
      in animazione sta fuori dal "campo spazzato" (capelli-campo.mjs): lo spazio dove collo, spalle e schiena passano in tutte
      le clip del sistema. Siccome i capelli non si piegano, la lunghezza massima la decide il campo: dove non c'e' posto, si accorcia.

   Come sono fatti (tecnica dei giochi per telefono fatti bene):
   - CUFFIA: una pelle di capelli a 1-3 mm dal cuoio capelluto, fino all'attaccatura (fronte, tempie, basette, giro
     dell'orecchio, nuca). Garantisce che non si veda mai la pelle fra le ciocche. I fili partono dalla rosa (il vortice in cima).
   - FOGLI: strati di capelli che seguono la direzione vera di crescita: partono dalla riga o dalla rosa, scendono appoggiati
     alla testa a qualche millimetro (volume), poi cadono dritti. Ogni filo e' "pettinato" passo per passo: gravita' + pettine.
   - CIOCCHE: strisce strette sopra i fogli, con i bordi sfrangiati e la punta, a quote diverse: danno spessore e rompono il bordo.
   - Texture neutra (capelli-texture.mjs) + direzione del filo in ogni vertice (_DIR): il gioco ci fa il riflesso lungo il capello
     e il colore (tingiCapelli). _OMBRA = quanto e' in ombra lo strato + una variazione di tono per ciocca.
   Stessi dati = stesso file, byte per byte (numeri a caso con seme fisso, niente date). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prune, dedup, quantize } from '@gltf-transform/functions';
import { io, datiCorpo, V, ZONE, BUDGET, CODICE, nomeOsso } from './comune.mjs';
import { campoSpazzato } from './capelli-campo.mjs';
import { leggiTesta, dirDa, azPol } from './capelli-testa.mjs';
import { creaTexture, casuale, FASCE } from './capelli-texture.mjs';

const QUI = path.dirname(fileURLToPath(import.meta.url)), RADICE = path.resolve(QUI, '../..');
const G = Math.PI / 180;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const mixV = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const SPECCHIO = p => [-p[0], p[1], p[2]];
/* distanze di sicurezza (metri) */
const SIC = { riposo: 0.0015, mosso: 0.0048 };

/* ---------- misure del sistema: testa, campo spazzato, attaccatura ---------- */
const sistemi = {};
export async function sistema(S) {
  if (sistemi[S]) return sistemi[S];
  const IO = await io(), fileCorpo = path.join(RADICE, `modelli/avatar/${S}/CORPO-${S}.glb`), fileLib = path.join(RADICE, 'modelli/avatar/animazioni.glb');
  const c = datiCorpo(await IO.read(fileCorpo)), lib = await IO.read(fileLib), T = leggiTesta(c), campo = campoSpazzato(c, lib, S, fileCorpo, fileLib);
  // punti di riferimento del viso (misurati sul corpo: sopracciglia dal colore della texture, orecchie dalla forma)
  const m = S === 'F' ? { ciglia: 1.528, orAlto: 1.479, orBasso: 1.409 } : { ciglia: 1.578, orAlto: 1.519, orBasso: 1.432 };
  m.cima = T.mx[1]; m.fronte = m.ciglia + 0.62 * (m.cima - m.ciglia);
  /* attaccatura: altezza (y) della linea dei capelli per ogni direzione attorno alla testa (az in gradi, 0 davanti, 180 dietro) */
  const basetta = (m.orAlto + m.orBasso) / 2 + 0.008, sopra = m.orAlto + 0.013, nuca = m.orBasso - 0.022;
  const linea = [[0, m.fronte], [16, m.fronte + 0.003], [32, m.fronte + 0.004], [46, m.fronte - 0.004], [57, m.fronte - 0.016], [63.5, m.fronte - 0.04], [66.5, mix(m.fronte, basetta, 0.55)], [69, basetta + 0.028], [71.5, basetta + 0.006], [76, basetta],
    [80.5, basetta + 0.012], [83, sopra - 0.003], [88, sopra], [99, sopra], [104, sopra - 0.012], [110, sopra - 0.04], [120, mix(sopra, nuca, 0.8)], [135, nuca + 0.006], [155, nuca], [180, nuca]];
  const attaccatura = az => { const a = Math.abs(az) / G; let k = 0; while (k < linea.length - 2 && linea[k + 1][0] < a) k++; const p0 = linea[Math.max(0, k - 1)], p1 = linea[k], p2 = linea[k + 1], p3 = linea[Math.min(linea.length - 1, k + 2)];
    const t = Math.max(0, Math.min(1, (a - p1[0]) / (p2[0] - p1[0]))), m1 = (p2[1] - p0[1]) / Math.max(1e-6, p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / Math.max(1e-6, p3[0] - p1[0]) * (p2[0] - p1[0]);
    const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2; };
  return (sistemi[S] = { S, c, T, campo, m, attaccatura, fileCorpo, basetta, sopra, nuca });
}

/* un punto e' buono per un capello? fuori dalla pelle a riposo e fuori dal campo spazzato (anche allo specchio se il taglio e' simmetrico) */
function controlla(K, p, simm) {
  let rip = K.T.distanza(p), mos = K.campo.mosso(p), lib = K.campo.libero(p);
  if (simm) { const q = SPECCHIO(p); rip = Math.min(rip, K.T.distanza(q)); mos = Math.min(mos, K.campo.mosso(q)); lib = lib && K.campo.libero(q); }
  return { rip, mos, lib, ok: rip >= SIC.riposo && mos >= SIC.mosso && lib };
}
/* direzione "in fuori" di un punto: dal centro della testa; sotto il centro, dall'asse verticale */
const fuori = (K, p) => V.norm([p[0] - K.T.C[0], Math.max(0, p[1] - K.T.C[1]), p[2] - K.T.C[2]]);
const azDi = (K, p) => Math.atan2(p[0] - K.T.C[0], p[2] - K.T.C[2]);

/* ---------- il pettine: un filo, passo per passo ----------
   o = { da: punto di partenza sulla testa (direzione dal centro), verso: direzione iniziale, lung: lunghezza massima,
         alza(s): quanto sta sopra la testa dopo s metri, mappa: 'liscio' | 'largo' | 'tenda' (scavalcano le orecchie) o un numero 0..1 (da liscio a tenda),
         cede: quanto in fretta il filo si arrende (1/m) alla direzione voluta, voglia(p, s, d): direzione voluta (default: giu'),
         aderente: vero = capelli corti, sempre appoggiati alla testa (alla quota 'alza'),
         orlo(p): altezza sotto cui il filo viene tagliato, viso(y): angolo minimo dal davanti (il filo non va sul viso), simm }
   Restituisce i punti { p, s } fitti (ogni 4 mm) e perche' si e' fermato. */
function pettina(K, o) {
  const T = K.T, C = T.C, ds = 0.004, pts = [];
  let p = T.punto(o.da, o.alza(0), o.mappa), d = V.norm(o.verso), s = 0, fine = 'lunghezza';
  { const n = fuori(K, p), k = V.dot(d, n); d = V.norm(V.sub(d, V.mul(n, k))); }
  pts.push({ p, s });
  const giu = [0, -1, 0];
  while (s < o.lung) {
    const tg = o.voglia ? o.voglia(p, s, d) : giu, k = Math.min(1, (typeof o.cede === 'function' ? o.cede(s) : o.cede) * ds);
    d = V.norm(V.add(V.mul(d, 1 - k), V.mul(V.norm(tg), k)));
    let q = V.add(p, V.mul(d, ds));
    // appoggiato alla testa: mai sotto (pelle + volume)
    const proietta = () => { const v = V.sub(q, C), r = V.len(v), u = V.mul(v, 1 / r), pol = Math.acos(Math.max(-1, Math.min(1, u[1]))) / G; if (pol > 132) return;
      const rm = (typeof o.mappa === 'number' ? mix(T.raggio(u), T.raggioTenda(u), o.mappa) : o.mappa === 'tenda' ? T.raggioTenda(u) : o.mappa === 'largo' ? T.raggioLargo(u) : T.raggio(u)) + o.alza(s + ds) * (1 - sm(122, 132, pol)), rr = pol > 122 ? mix(rm, Math.min(rm, r), sm(122, 132, pol)) : rm; if (r < rr || (pol < 120 && (typeof o.aderente === 'function' ? o.aderente(q) : o.aderente))) q = V.add(C, V.mul(u, rr)); };
    proietta();
    if (o.viso) { const lim = o.viso(q[1]), az = azDi(K, q); if (Math.abs(az) < lim) { const r = Math.hypot(q[0] - C[0], q[2] - C[2]), a = (az >= 0 ? 1 : -1) * lim; q = [C[0] + r * Math.sin(a), q[1], C[2] + r * Math.cos(a)]; proietta(); } }
    // fuori dalla pelle vera e dal campo spazzato: prima si prova a scostarsi, se no il filo finisce qui
    let st = controlla(K, q, o.simm), giri = 0;
    while (!st.ok && giri < 14) { const f = q[1] > C[1] ? fuori(K, q) : V.norm([q[0] - C[0], 0, q[2] - C[2]]); q = V.add(q, V.mul(f, 0.001)); st = controlla(K, q, o.simm); giri++; }
    if (!st.ok) { fine = 'corpo'; break; }
    const passo = V.len(V.sub(q, p)); if (passo < 1e-5) { fine = 'fermo'; break; }
    if (o.orlo) { const yo = o.orlo(q); if (q[1] < yo) { const t = (p[1] - yo) / Math.max(1e-6, p[1] - q[1]); if (t > 0.02) { q = mixV(p, q, Math.min(1, t)); pts.push({ p: q, s: s + passo * t }); } fine = 'orlo'; break; } }
    d = V.mul(V.sub(q, p), 1 / passo); p = q; s += passo; pts.push({ p, s });
  }
  return { pts, lung: pts[pts.length - 1].s, fine };
}
/* punto e direzione a s metri lungo un filo */
function lungo(f, s) { const P = f.pts; if (s <= 0) return { p: P[0].p, d: V.norm(V.sub(P[1].p, P[0].p)) }; if (s >= f.lung) { const n = P.length; return { p: P[n - 1].p, d: V.norm(V.sub(P[n - 1].p, P[n - 2].p)) }; }
  let a = 0, b = P.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m].s <= s) a = m; else b = m; }
  const t = (s - P[a].s) / Math.max(1e-9, P[b].s - P[a].s), i0 = Math.max(0, a - 1), i1 = Math.min(P.length - 1, b + 1);
  return { p: mixV(P[a].p, P[b].p, t), d: V.norm(mixV(V.sub(P[b].p, P[i0].p), V.sub(P[i1].p, P[a].p), t)) }; }

/* ---------- la maglia ---------- */
function maglia() { return { P: [], N: [], UV: [], D: [], O: [], I: [], parti: {} }; }
function vertice(M, p, n, uv, d, o) { M.P.push(p[0], p[1], p[2]); M.N.push(n[0], n[1], n[2]); M.UV.push(uv[0], uv[1]); M.D.push(d[0], d[1], d[2]); M.O.push(o[0], o[1]); return M.P.length / 3 - 1; }
function triangolo(M, a, b, c, parte) { // il verso segue le normali dei vertici
  const p = i => [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]], n = i => [M.N[i * 3], M.N[i * 3 + 1], M.N[i * 3 + 2]], g = V.cross(V.sub(p(b), p(a)), V.sub(p(c), p(a)));
  if (V.len(g) < 1e-12) return; if (V.dot(g, V.add(V.add(n(a), n(b)), n(c))) < 0) M.I.push(a, c, b); else M.I.push(a, b, c); M.parti[parte] = (M.parti[parte] || 0) + 1; }
/* griglia di punti g[i][j] = { p, d } (i = fra i fili, j = lungo il filo) -> triangoli. uv(i, j), ombra(i, j) */
function griglia(K, M, g, o) {
  const ni = g.length, nj = g[0].length, id = [];
  for (let i = 0; i < ni; i++) { id.push([]); for (let j = 0; j < nj; j++) {
    const a = g[o.chiusa ? (i + ni - 1) % ni : Math.max(0, i - 1)][j].p, b = g[o.chiusa ? (i + 1) % ni : Math.min(ni - 1, i + 1)][j].p, c0 = g[i][Math.max(0, j - 1)].p, c1 = g[i][Math.min(nj - 1, j + 1)].p;
    let n = V.cross(V.sub(b, a), V.sub(c1, c0)); const f = fuori(K, g[i][j].p); if (V.len(n) < 1e-10) n = f; n = V.norm(n); if (V.dot(n, f) < 0) n = V.mul(n, -1);
    g[i][j].n = n; id[i].push(vertice(M, g[i][j].p, n, o.uv(i, j), g[i][j].d, o.ombra(i, j))); } }
  for (let i = 0; i < ni - 1; i++) for (let j = 0; j < nj - 1; j++) { triangolo(M, id[i][j], id[i + 1][j], id[i + 1][j + 1], o.parte); triangolo(M, id[i][j], id[i + 1][j + 1], id[i][j + 1], o.parte); }
}
/* v della fascia MANTO per un punto a s metri di un filo lungo L: il corpo del filo sta nella parte piena, gli ultimi
   'punte' metri nella parte dove i fili finiscono */
const vManto = (s, L, punte, radice) => { const f = FASCE.manto, corpo = Math.max(1e-6, L - punte), v0 = mix(f.v0, f.punte, radice === undefined ? 0 : radice);
  return s <= corpo ? mix(v0, f.punte, Math.pow(s / corpo, 0.85)) : mix(f.punte, f.v1, (s - corpo) / Math.max(1e-6, punte)); };

/* foglio: fili vicini uniti in una superficie. fili[i] dal pettine; righe = quante file di punti lungo il filo */
function foglio(K, M, fili, o) {
  const righe = o.righe, fin = f => o.fino ? o.fino(f) : f.lung, g = fili.map((f, i) => { const r = []; for (let j = 0; j <= righe; j++) { const t = j / righe, s = (o.da || 0) + (fin(f) - (o.da || 0)) * Math.pow(t, o.esp || 1), q = lungo(f, s);
    r.push({ p: o.sposta ? o.sposta(q.p, s, f, i) : q.p, d: q.d, s }); } return r; });
  // larghezza media a meta' lunghezza -> passo in u (i fili della texture restano della stessa finezza)
  const jm = Math.round(righe * 0.55), u = [o.u0 || 0]; for (let i = 1; i < g.length; i++) u.push(u[i - 1] + Math.max(0.002, V.len(V.sub(g[i][jm].p, g[i - 1][jm].p))) / (o.larghezza || 0.17) * (o.verso || 1));
  griglia(K, M, g, { parte: o.parte, chiusa: false,
    uv: (i, j) => [u[i], vManto(g[i][j].s - (o.da || 0), fin(fili[i]) - (o.da || 0), o.punte === undefined ? 0.025 : o.punte, o.radice)],
    ombra: (i, j) => [o.ombra(g[i][j].s, fili[i], i), o.tono ? o.tono(i) : 0.5] });
  return g;
}

/* ciocca: striscia stretta (3 punti di larghezza, a tegola) lungo una guida { p, d }[]. Fascia CIOCCHE, una delle 8. */
function ciocca(K, M, guida, o) {
  const f = FASCE.ciocche, n = guida.length - 1, slot = o.slot % f.n, uc = (slot + 0.5) / f.n, um = 0.5 / f.n - 0.004, ids = [];
  for (let j = 0; j <= n; j++) { const t = j / n, q = guida[j], nn = o.normale ? o.normale(q, t) : fuori(K, q.p), lato = V.norm(V.cross(q.d, nn)), no = V.norm(V.cross(lato, q.d));
    const hw = (o.larg / 2) * (o.forma ? o.forma(t) : 1), su = o.alza(t), c = V.add(q.p, V.mul(no, su)), v = mix(f.v0 + (o.v0 || 0) * (f.v1 - f.v0), f.v0 + (o.v1 === undefined ? 1 : o.v1) * (f.v1 - f.v0), t), om = [o.ombra(t), o.tono];
    const gira = o.specchia ? -1 : 1;
    ids.push([vertice(M, V.add(V.sub(c, V.mul(lato, hw)), V.mul(no, -(o.tegola || 0.0012))), V.norm(V.sub(no, V.mul(lato, 0.25))), [uc - um * gira, v], q.d, om),
      vertice(M, c, no, [uc, v], q.d, om),
      vertice(M, V.add(V.add(c, V.mul(lato, hw)), V.mul(no, -(o.tegola || 0.0012))), V.norm(V.add(no, V.mul(lato, 0.25))), [uc + um * gira, v], q.d, om)]); }
  for (let j = 0; j < n; j++) for (let k = 0; k < 2; k++) { triangolo(M, ids[j][k], ids[j][k + 1], ids[j + 1][k + 1], o.parte || 'ciocche'); triangolo(M, ids[j][k], ids[j + 1][k + 1], ids[j + 1][k], o.parte || 'ciocche'); }
}
/* guida per una ciocca presa fra due fili vicini di un foglio: dal metro s0 al metro s1 */
function guidaTra(fa, fb, fr, s0, s1, n, devia) { const g = []; for (let j = 0; j <= n; j++) { const t = j / n, s = mix(s0, s1, t), a = lungo(fa, Math.min(s, fa.lung)), b = lungo(fb, Math.min(s, fb.lung));
  let p = mixV(a.p, b.p, fr); const d = V.norm(mixV(a.d, b.d, fr)); if (devia) { const l = V.norm(V.sub(b.p, a.p)); p = V.add(p, V.mul(l, devia(t))); } g.push({ p, d }); } return g; }

/* ---------- la cuffia: pelle di capelli sul cuoio capelluto, dalla rosa fino all'attaccatura ----------
   o = { rosa: direzione del vortice, meridiani, passo (m fra le file), inizio (m dalla rosa da cui parte: sopra c'e' altro), alza(t, az, y), margine(az): quanto si ferma prima (+) o
         dopo (-) l'attaccatura, fascia: 'manto' | 'rasato', sfuma(az): metri di sfumatura in fondo (rasato), ombra, giri: ripetizioni della texture } */
function cuffia(K, M, o) {
  const T = K.T, W = V.norm(o.rosa), e1 = V.norm(V.cross([1, 0, 0], W)), e2 = V.cross(W, e1), nm = o.meridiani, cols = [];
  const dir = (be, al) => V.norm(V.add(V.mul(W, Math.cos(al)), V.mul(V.add(V.mul(e1, Math.cos(be)), V.mul(e2, Math.sin(be))), Math.sin(al))));
  const dentro = (be, al) => { const d = dir(be, al), p = T.punto(d, 0, 'liscio'), az = azDi(K, p); return p[1] - K.attaccatura(az) - (o.margine ? o.margine(az) : 0) / Math.max(0.25, Math.sqrt(1 - d[1] * d[1])); };
  let nr = 0;
  for (let k = 0; k <= nm; k++) { const be = (o.meta ? Math.PI : 2 * Math.PI) * k / nm + (o.meta ? -Math.PI / 2 : 0); let al = 0; while (al < 165 * G && dentro(be, al + G) > 0) al += G;
    let a = al, b = al + G; for (let it = 0; it < 12; it++) { const m = (a + b) / 2; if (dentro(be, m) > 0) a = m; else b = m; }
    cols.push({ be, fine: a, lung: a * T.raggio(dir(be, a * 0.6)) }); nr = Math.max(nr, Math.ceil((cols[k].lung - (o.inizio || 0)) / o.passo)); }
  const g = cols.map(c => { const r = [], t0 = Math.min(0.9, (o.inizio || 0) / Math.max(0.01, c.lung)); for (let j = 0; j <= nr; j++) { const t = t0 + (1 - t0) * j / nr, al = c.fine * t, d = dir(c.be, al), d2 = dir(c.be, al + 0.01), p0 = T.punto(d, 0, 'liscio'), az = azDi(K, p0);
    let p = T.punto(d, o.alza(t, az, p0[1], (1 - t) * c.lung), 'liscio'), st = controlla(K, p, o.simm), giri = 0; while (!st.ok && giri < 10) { p = V.add(p, V.mul(d, 0.0008)); st = controlla(K, p, o.simm); giri++; }
    r.push({ p, d: V.norm(V.sub(T.punto(d2, 0, 'liscio'), p0)), s: t * c.lung, resto: (1 - t) * c.lung, az, col: c, male: !st.ok }); } return r; });
  const giri = o.giri || 6, fr = FASCE.rasato;
  griglia(K, M, g, { parte: o.parte || 'cuffia', chiusa: false,
    uv: (i, j) => { const q = g[i][j], u = q.col.be / (2 * Math.PI) * giri;
      if (o.fascia === 'rasato') { const sf = o.sfuma ? o.sfuma(q.az) : 0; if (sf > 0 && q.resto < sf) return [u, mix(fr.v1, fr.pieno, q.resto / sf)];
        const k = Math.round((q.resto - sf) / o.passo); return [u, (k % 2) ? fr.v0 + 0.004 : fr.pieno - 0.002]; }
      return [u, vManto(q.s, q.col.lung, o.punte === undefined ? 0.012 : o.punte, o.radice === undefined ? 0.3 : o.radice)]; },
    ombra: (i, j) => [o.ombra(g[i][j]), 0.5] });
  return g;
}

/* ---------- controllo finale e file ---------- */
function specchia(M, parti) { // copia allo specchio (x -> -x); la texture scorre al contrario e spostata, cosi' i due lati non sono gemelli
  const n = M.P.length / 3, ni = M.I.length;
  for (let v = 0; v < n; v++) vertice(M, [-M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]], [-M.N[v * 3], M.N[v * 3 + 1], M.N[v * 3 + 2]], [0.413 - M.UV[v * 2], M.UV[v * 2 + 1]], [-M.D[v * 3], M.D[v * 3 + 1], M.D[v * 3 + 2]], [M.O[v * 2], M.O[v * 2 + 1]]);
  for (let t = 0; t < ni; t += 3) M.I.push(M.I[t] + n, M.I[t + 2] + n, M.I[t + 1] + n);
  for (const k of Object.keys(M.parti)) M.parti[k] *= 2;
}
function verifica(K, M) {
  const n = M.P.length / 3, cattivi = new Uint8Array(n); let minRip = 1e9, minMos = 1e9, nc = 0;
  for (let v = 0; v < n; v++) { const p = [M.P[v * 3], M.P[v * 3 + 1], M.P[v * 3 + 2]], st = controlla(K, p, false); minRip = Math.min(minRip, st.rip); minMos = Math.min(minMos, st.mos);
    if (st.rip < 0.0008 || st.mos < 0.0035 || !st.lib) { cattivi[v] = 1; nc++; } }
  if (nc) { const I = []; for (let t = 0; t < M.I.length; t += 3) if (!cattivi[M.I[t]] && !cattivi[M.I[t + 1]] && !cattivi[M.I[t + 2]]) I.push(M.I[t], M.I[t + 1], M.I[t + 2]); M.I = I; }
  return { vertici: n, tolti: nc, riposoMin: +(minRip * 1000).toFixed(2), mossoMin: +(minMos * 1000).toFixed(2) };
}
function compatta(M) { // toglie i vertici che non servono piu'
  const n = M.P.length / 3, nuovo = new Int32Array(n).fill(-1), R = maglia(); R.parti = M.parti;
  for (const i of M.I) { if (nuovo[i] < 0) nuovo[i] = vertice(R, [M.P[i * 3], M.P[i * 3 + 1], M.P[i * 3 + 2]], [M.N[i * 3], M.N[i * 3 + 1], M.N[i * 3 + 2]], [M.UV[i * 2], M.UV[i * 2 + 1]], [M.D[i * 3], M.D[i * 3 + 1], M.D[i * 3 + 2]], [M.O[i * 2], M.O[i * 2 + 1]]); R.I.push(nuovo[i]); }
  return R;
}

async function scrivi(K, s, M, cartella, rapporto) {
  const IO = await io(), out = await IO.read(K.fileCorpo), oR = out.getRoot(), c = K.c;
  const oNodo = oR.listNodes().find(nn => nn.getMesh() && nn.getSkin()), oSkin = oNodo.getSkin();
  oNodo.getMesh().listPrimitives().forEach(p => p.dispose());
  oR.listMaterials().forEach(m => m.dispose()); oR.listTextures().forEach(t => t.dispose());
  oR.listNodes().filter(nn => /^aggancio-/.test(nn.getName())).forEach(nn => nn.dispose());
  const giunti = oSkin.listJoints().map(j => nomeOsso(j.getName()));
  if (giunti.join() !== c.ossa.map(o => o.nome).join()) throw new Error('ordine delle ossa diverso fra corpo e copia');
  const buf = oR.listBuffers()[0], n = M.P.length / 3, jH = c.indice.Head;
  const tex = await creaTexture(s.seme || 1, s.texture || 1024, s.qualitaTexture || 78);
  const mO = out.createMaterial(s.codice).setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(1).setMetallicFactor(0).setDoubleSided(true).setAlphaMode('MASK').setAlphaCutoff(0.5)
    .setBaseColorTexture(out.createTexture('capelli').setImage(tex).setMimeType('image/webp'));
  // regola 1: tutto sull'osso Head, peso 1
  const J = new Uint8Array(n * 4), Wt = new Float32Array(n * 4); for (let v = 0; v < n; v++) { J[v * 4] = jH; Wt[v * 4] = 1; }
  const D8 = new Int8Array(n * 3), O8 = new Uint8Array(n * 2); for (let i = 0; i < n * 3; i++) D8[i] = Math.round(Math.max(-1, Math.min(1, M.D[i])) * 127); for (let i = 0; i < n * 2; i++) O8[i] = Math.round(Math.max(0, Math.min(1, M.O[i])) * 255);
  const acc = (tipo, arr, norm) => { const a = out.createAccessor().setType(tipo).setArray(arr).setBuffer(buf); if (norm) a.setNormalized(true); return a; };
  const pr = out.createPrimitive().setMaterial(mO).setIndices(acc('SCALAR', n > 65535 ? new Uint32Array(M.I) : new Uint16Array(M.I)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(M.P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(M.N))).setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(M.UV)))
    .setAttribute('JOINTS_0', acc('VEC4', J)).setAttribute('WEIGHTS_0', acc('VEC4', Wt)).setAttribute('_ZONA', acc('SCALAR', new Float32Array(n).fill(ZONE.indexOf('testa'))))
    .setAttribute('_DIR', acc('VEC3', D8, true)).setAttribute('_OMBRA', acc('VEC2', O8, true));
  oNodo.getMesh().addPrimitive(pr); oNodo.setName(s.codice); oNodo.getMesh().setName(s.codice);
  const extras = { borg: { tipo: 'oggetto', versione: 1, codice: s.codice, nome: s.nome || s.codice, sistema: s.sistema, slot: 'capelli', strato: s.strato || 'esterno',
    zone: [], spegne: [], incompatibili: s.incompatibili || [], gemello: s.gemello || null, aggancio: null, colori: s.colori || ['#3a2618'], stato: s.stato || 'prova',
    capelli: { taglio: s.taglio, simmetrico: !!s.simmetrico, riflesso: s.riflesso === undefined ? 1 : s.riflesso } } };
  oR.listScenes()[0].setName(s.codice).setExtras(extras);
  await out.transform(prune({ keepLeaves: true }), dedup(), quantize({ pattern: /^(NORMAL|TEXCOORD_0|WEIGHTS_0)$/, quantizeTexcoord: 14 }));
  const fileOut = path.join(cartella, 'oggetto.glb'); await IO.write(fileOut, out);
  if (s.uscita) { const dest = path.resolve(RADICE, s.uscita); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(fileOut, dest); rapporto.uscita = s.uscita; }
  rapporto.kb = Math.round(fs.statSync(fileOut).size / 1024); rapporto.kbTexture = Math.round(tex.length / 1024);
}

/* ---------- i tagli ---------- */
import { TAGLI } from './capelli-tagli.mjs';

export async function crea(fileScheda) {
  const s = JSON.parse(fs.readFileSync(fileScheda, 'utf8')), cartella = path.dirname(fileScheda);
  if (!CODICE.test(s.codice) || !/-CAP-/.test(s.codice)) throw new Error('codice non valido per i capelli: ' + s.codice);
  if (s.codice[0] !== s.sistema) throw new Error('il codice non corrisponde al sistema');
  const taglio = TAGLI[s.taglio]; if (!taglio) throw new Error('taglio sconosciuto: ' + s.taglio + ' (ci sono: ' + Object.keys(TAGLI).join(', ') + ')');
  const K = { ...(await sistema(s.sistema)), r: casuale(s.seme || 1), scheda: s }, attrezzi = { K, V, G, sm, mix, mixV, pettina, lungo, foglio, ciocca, guidaTra, cuffia, griglia, vertice, triangolo, maglia, specchia, controlla, fuori, azDi, dirDa, azPol, vManto, FASCE, SIC };
  let M = maglia(); const note = taglio(attrezzi, M, s) || {};
  const ver = verifica(K, M); M = compatta(M);
  const tri = M.I.length / 3, rapporto = { codice: s.codice, nome: s.nome, taglio: s.taglio, sistema: s.sistema, triangoli: tri, vertici: M.P.length / 3, parti: M.parti, ...ver, ...note };
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < M.P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], M.P[i]); mx[i % 3] = Math.max(mx[i % 3], M.P[i]); }
  rapporto.ingombro = { min: mn.map(v => +v.toFixed(3)), max: mx.map(v => +v.toFixed(3)) };
  if (tri > BUDGET.capelli[0]) throw new Error(`${s.codice}: ${tri} triangoli, oltre il budget dei capelli (${BUDGET.capelli[0]})`);
  await scrivi(K, s, M, cartella, rapporto);
  fs.writeFileSync(path.join(cartella, 'creazione.json'), JSON.stringify(rapporto, null, 1));
  return rapporto;
}

if (process.argv[1] && process.argv[1].endsWith('crea-capelli.mjs')) {
  const dir = path.join(QUI, 'capi'), codici = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter(d => /^[FM]-CAP-\d+$/.test(d)).sort();
  for (const cod of codici) { const r = await crea(path.join(dir, cod, 'scheda.json')); console.log(JSON.stringify(r)); }
}
