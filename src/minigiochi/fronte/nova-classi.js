/* =====================================================================
   THE BORG - ZONA NOVA: le classi (dicembre 2026).
   Boris: "migliora tutto, giocabilita', classi, menu: deve essere ai livelli dei
   battle royale migliori". Sei personaggi nostri, ognuno con una passiva sempre
   attiva, un'abilita' tattica (si ricarica in pochi secondi) e un'abilita' finale
   (si carica col tempo e con le eliminazioni). Nomi, poteri e disegni sono nostri:
   niente personaggi o poteri copiati da altri giochi.
   Qui ci sono solo i numeri e i conti puri (provati in test/nova.test.mjs);
   quello che si vede e il gioco vero sono in nova-abilita.js.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {};
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // icone (SVG 24x24, tratto): una per classe e una per ogni abilita'
  const ICONE = {
    lince: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.6"/><path d="M12 3v2M12 19v2"/>',
    saetta: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    bastione: '<path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z"/><path d="M12 7v10M8 11h8"/>',
    linfa: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/><path d="M12 9v6M9 12h6"/>',
    brace: '<path d="M12 22c4 0 7-2.8 7-6.6 0-3.5-2.6-5.6-3.6-8.4-.6 2-1.8 3-2.9 3.4C12.8 7.6 11.4 4.4 8.6 2c.3 3.2-1.4 5.4-2.8 7.4C4.6 11 5 13 5 15.4 5 19.2 8 22 12 22z"/>',
    ombra: '<path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/>',
    impulso: '<path d="M5 12a7 7 0 0 1 14 0M8 12a4 4 0 0 1 8 0"/><circle cx="12" cy="12" r="1.4"/><path d="M12 13v8"/>',
    occhio: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/>',
    scatto: '<path d="M3 8h9M5 12h11M3 16h9"/><path d="M14 6l6 6-6 6"/>',
    rampa: '<ellipse cx="12" cy="17" rx="8" ry="3"/><path d="M12 14V3M8 7l4-4 4 4"/>',
    barriera: '<rect x="4" y="5" width="16" height="13" rx="1"/><path d="M4 11.5h16M9 5v13M15 5v13"/>',
    cupola: '<path d="M3 19a9 9 0 0 1 18 0z"/><path d="M8 19a4 7 0 0 1 8 0M3 19h18"/>',
    drone: '<circle cx="12" cy="11" r="3.4"/><path d="M5 6h4M15 6h4M7 6v2.5M17 6v2.5M10 17l2 4 2-4M12 9.6v2.8M10.6 11h2.8"/>',
    rifornimento: '<path d="M3 8 12 3l9 5v9l-9 4-9-4z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    carica: '<circle cx="11" cy="14" r="6"/><path d="M14 9l3-3M18 3l1.5 1.5M16 4l1 1M19 7l1 1"/>',
    pioggia: '<path d="M7 3 5 9M13 3l-2 6M19 3l-2 6"/><circle cx="6" cy="17" r="3"/><circle cx="14" cy="18" r="3"/>',
    velo: '<path d="M12 3c-4 0-6 3-6 7v10l2-2 2 2 2-2 2 2 2-2 2 2V10c0-4-2-7-6-7z"/><circle cx="9.5" cy="10" r="1"/><circle cx="14.5" cy="10" r="1"/>',
    nube: '<path d="M6.5 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.6 1.4A3.3 3.3 0 0 1 17.5 18z"/>',
    istinto: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    passo: '<path d="M7 20c-1.5 0-2.5-1.2-2.2-3l1-6c.3-1.6 2.7-1.6 3 0l.4 3.3"/><path d="M15 4l-3 7h5l-3 9"/>',
    corazza: '<path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z"/><path d="M8 9h8M8 13h8"/>',
    mani: '<path d="M12 7v10M7 12h10"/><circle cx="12" cy="12" r="9"/><path d="M17 3l2 2-2 2"/>',
    pronte: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    felpato: '<path d="M8 15c-2 0-3 1.5-3 3s1 2 3 2 3-1 3-2-1-3-3-3zM16 11c-2 0-3 1.5-3 3s1 2 3 2 3-1 3-2-1-3-3-3z"/><path d="M6 9h.01M9 7h.01M14 5h.01M17 6h.01"/>'
  };
  const svg = (k, cl) => '<svg class="' + (cl || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONE[k] || '') + '</svg>';

  /* ---------- i sei personaggi ----------
     cd = secondi per ricaricare la tattica; carica = secondi per caricare la finale (le eliminazioni la accelerano) */
  const CLASSI = [
    { id: 'lince', nome: 'Lince', ruolo: 'Ricognizione', colore: '#ffd24a', motto: 'Vede prima di essere vista.',
      passiva: { id: 'istinto', nome: 'Istinto', testo: 'Chi ti colpisce resta segnato per 4 s, anche dietro i muri.' },
      tattica: { id: 'impulso', nome: 'Impulso', testo: 'Un\'onda davanti a te (55 m) segna i nemici per 5 s, per tutta la squadra.', cd: 22 },
      finale: { id: 'occhio', nome: 'Occhio orbitale', testo: 'Segna ogni nemico entro 90 m per 7 s, per tutta la squadra.', carica: 150 } },
    { id: 'saetta', nome: 'Saetta', ruolo: 'Movimento', colore: '#41e6ff', motto: 'Arriva prima e se ne va prima.',
      passiva: { id: 'passo', nome: 'Passo leggero', testo: 'Corri e scivoli l\'8% piu\' veloce.' },
      tattica: { id: 'scatto', nome: 'Scatto', testo: 'Un balzo di 8 m nella direzione in cui ti muovi.', cd: 9 },
      finale: { id: 'rampa', nome: 'Rampa di lancio', testo: 'Una pedana che lancia in alto e avanti chiunque ci salga, per 60 s.', carica: 110 } },
    { id: 'bastione', nome: 'Bastione', ruolo: 'Difesa', colore: '#8fe36a', motto: 'Dove si ferma lui, si ferma la battaglia.',
      passiva: { id: 'corazza', nome: 'Corazza', testo: 'Prendi il 15% di danno in meno al corpo.' },
      tattica: { id: 'barriera', nome: 'Barriera', testo: 'Un muro di energia (3,4 m) che ferma i colpi: 350 punti, 15 s.', cd: 24 },
      finale: { id: 'cupola', nome: 'Cupola', testo: 'Una cupola di 5 m che ferma tutti i colpi, dentro e fuori, per 12 s.', carica: 150 } },
    { id: 'linfa', nome: 'Linfa', ruolo: 'Supporto', colore: '#ff6aa0', motto: 'Nessuno resta indietro.',
      passiva: { id: 'mani', nome: 'Mani svelte', testo: 'Celle e kit ti servono il 40% piu\' in fretta.' },
      tattica: { id: 'drone', nome: 'Drone medico', testo: 'Cura 6 punti al secondo per 7 s te e i compagni entro 7 m.', cd: 30 },
      finale: { id: 'rifornimento', nome: 'Rifornimento', testo: 'Fa scendere una cassa con 2 celle, 2 kit e uno scudo migliore.', carica: 170 } },
    { id: 'brace', nome: 'Brace', ruolo: 'Assalto', colore: '#ff8a3a', motto: 'Il fuoco apre ogni porta.',
      passiva: { id: 'pronte', nome: 'Mani pronte', testo: 'Ricarichi le armi il 20% piu\' in fretta.' },
      tattica: { id: 'carica', nome: 'Carica a impulsi', testo: 'Lancia una carica che esplode dopo 1,2 s: 40 danni in 4,5 m.', cd: 18 },
      finale: { id: 'pioggia', nome: 'Pioggia stellare', testo: 'Otto colpi dal cielo dove miri (fino a 70 m), in 2,5 s.', carica: 140 } },
    { id: 'ombra', nome: 'Ombra', ruolo: 'Infiltrazione', colore: '#b48cff', motto: 'Non c\'era. Poi c\'era.',
      passiva: { id: 'felpato', nome: 'Passo felpato', testo: 'I nemici ti notano solo da piu\' vicino (70% della distanza).' },
      tattica: { id: 'velo', nome: 'Velo', testo: 'Per 4 s quasi invisibile e piu\' veloce del 25%: da piu\' di 8 m non ti vedono.', cd: 25 },
      finale: { id: 'nube', nome: 'Nube', testo: 'Una nube di 8 m dove miri (fino a 40 m): nessuno vede attraverso per 15 s.', carica: 120 } }
  ];
  const PER_ID = {}; CLASSI.forEach(c => { PER_ID[c.id] = c; });
  const classe = id => PER_ID[id] || CLASSI[0];

  /* ---------- numeri delle abilita' ---------- */
  const N = {
    istinto: 4, impulso: { r: 55, cono: 0.62, dura: 5 }, occhio: { r: 90, dura: 7 },
    passo: 1.08, scatto: { d: 8, t: 0.22 }, rampa: { dura: 60, lontano: 14 },
    corazza: 0.85, barriera: { w: 3.4, h: 2.2, hp: 350, dura: 15, avanti: 2.2 }, cupola: { r: 5, dura: 12 },
    mani: 0.6, drone: { r: 7, cura: 6, dura: 7 }, rifornimento: { lontano: 4 },
    pronte: 0.8, carica: { miccia: 1.2, r: 4.5, danno: 40, vel: 16 }, pioggia: { n: 8, r: 9, raggio: 4, danno: 30, dura: 2.5, lontano: 70 },
    felpato: 0.7, velo: { dura: 4, vel: 1.25, vicino: 8 }, nube: { r: 8, dura: 15, lontano: 40 },
    perEliminazione: 0.08   // quanto si carica la finale per ogni eliminazione
  };

  /* ---------- scelta per i bot: in una squadra classi tutte diverse ---------- */
  function scegliBot(usate, R) {
    const liberi = CLASSI.filter(c => !usate.includes(c.id)), l = liberi.length ? liberi : CLASSI;
    return l[Math.floor((R || Math.random)() * l.length)].id;
  }

  /* ---------- stato delle abilita' di un soldato ---------- */
  function prepara(s, id) { s.classe_n = classe(id).id; s.cdT = 0; s.carica = 0; s.segnato = 0; s.velo = 0; s.scatto = null; }
  // avanza il tempo: la tattica si ricarica, la finale si carica (piu' piano in aria, sulla nave non si carica)
  function avanza(s, dt) {
    const c = classe(s.classe_n);
    if (s.cdT > 0) s.cdT = Math.max(0, s.cdT - dt);
    if (!s.nave) s.carica = Math.min(1, (s.carica || 0) + dt / c.finale.carica);
  }
  const pronta = (s, quale) => quale === 'finale' ? (s.carica || 0) >= 1 : (s.cdT || 0) <= 0;
  function usata(s, quale) { s.usi = (s.usi || 0) + 1; if (quale === 'finale') s.carica = 0; else s.cdT = classe(s.classe_n).tattica.cd; }
  function eliminazione(s) { s.carica = Math.min(1, (s.carica || 0) + N.perEliminazione); }

  /* ---------- passive ---------- */
  // danno che arriva a v (dopo lo scudo no: la corazza vale su tutto il colpo al corpo)
  const dannoPreso = (v, dmg, testa) => v.classe_n === 'bastione' && !testa ? dmg * N.corazza : dmg;
  const velocita = s => (s.classe_n === 'saetta' ? N.passo : 1) * (s.velo > 0 ? N.velo.vel : 1);
  const tempoCura = (s, T) => s.classe_n === 'linfa' ? T * N.mani : T;
  const ricarica = s => s.classe_n === 'brace' ? N.pronte : 1;
  // fin dove un nemico nota s (Ombra: piu' da vicino; col Velo solo entro 8 m)
  const notato = (s, d) => s.velo > 0 ? N.velo.vicino : s.classe_n === 'ombra' ? d * N.felpato : d;

  /* ---------- conti di geometria (colpi contro muri e cupole, vista attraverso la nube) ---------- */
  // il muro: un rettangolo verticale largo w e alto h, centrato in (x, z), che guarda verso (nx, nz)
  function muro(x, z, y0, yaw) {
    const b = N.barriera, nx = Math.sin(yaw), nz = Math.cos(yaw);
    return { x: x + nx * b.avanti, z: z + nz * b.avanti, y0, nx, nz, w: b.w, h: b.h, hp: b.hp };
  }
  // dove un raggio (o + d*t, d unitario) attraversa il muro, null se non lo tocca prima di tMax
  function rayMuro(o, d, tMax, m) {
    const den = d.x * m.nx + d.z * m.nz; if (Math.abs(den) < 1e-6) return null;
    const t = ((m.x - o.x) * m.nx + (m.z - o.z) * m.nz) / den; if (t <= 0.05 || t > tMax) return null;
    const px = o.x + d.x * t, py = o.y + d.y * t, pz = o.z + d.z * t, lato = (px - m.x) * -m.nz + (pz - m.z) * m.nx;
    return Math.abs(lato) <= m.w / 2 && py >= m.y0 && py <= m.y0 + m.h ? t : null;
  }
  // dove un raggio attraversa la superficie di una cupola (meta' sfera sopra c.y), entrando o uscendo
  function rayCupola(o, d, tMax, c) {
    const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, bb = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - c.r * c.r, D = bb * bb - cc;
    if (D < 0) return null; const q = Math.sqrt(D);
    for (const t of [-bb - q, -bb + q]) if (t > 0.05 && t <= tMax && oy + d.y * t >= 0) return t;
    return null;
  }
  // il segmento a-b passa dentro una sfera (la nube)? anche se a o b ci sono dentro
  function dentroNube(a, b, c) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1;
    const t = clamp(((c.x - a.x) * dx + (c.y - a.y) * dy + (c.z - a.z) * dz) / L2, 0, 1);
    return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y, a.z + dz * t - c.z) < c.r;
  }
  // l'onda dell'Impulso: il nemico e' nel cono davanti (angolo e distanza)?
  function nelCono(s, e, r, cono) {
    const dx = e.x - s.x, dz = e.z - s.z, d = Math.hypot(dx, dz); if (d > r) return false; if (d < 2) return true;
    const a = Math.atan2(dx, dz) - s.yaw, da = Math.abs(((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); return da <= cono;
  }
  // i punti della Pioggia stellare: n punti sparsi in un disco, sempre gli stessi per lo stesso seme
  function puntiPioggia(x, z, seme) {
    const p = N.pioggia, out = []; let r = (seme >>> 0) || 1; const R = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < p.n; i++) { const a = R() * 2 * PI, d = Math.sqrt(R()) * p.r; out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, t: (i / p.n) * p.dura + R() * 0.15 }); }
    return out;
  }

  B.NovaClassi = { CLASSI, N, ICONE, svg, classe, scegliBot, prepara, avanza, pronta, usata, eliminazione, dannoPreso, velocita, tempoCura, ricarica, notato,
    muro, rayMuro, rayCupola, dentroNube, nelCono, puntiPioggia };
})();
