/* =====================================================================
   IL GUFO DI RONDA (4/12/2026, Boris: "che giri come un poliziotto a controllare
   e se qualcuno fa qualcosa che non va arriva di corsa").
   Solo la logica dei movimenti, senza grafica: la usa src/borgo/gufo.js e la provano
   i test (test/gufo-ronda.test.mjs).
   - palo:      sta sul trespolo vicino alla Fontana (all'inizio, e quando dorme)
   - salta:     scende dal palo (o ci risale) con un saltello
   - ronda:     cammina verso un punto della piazza (a volte vicino a un giocatore)
   - guarda:    si ferma e si guarda intorno qualche secondo
   - corre:     qualcuno ha fatto qualcosa che non va: arriva di corsa
   - rimprovera: davanti a chi ha sbagliato, parla per qualche secondo
   - ascolta:   qualcuno lo ha toccato (pannello aperto): si ferma e lo guarda
   - torna:     ha finito l'energia del giorno: torna al palo a dormire
   ===================================================================== */
(function (radice) {
  'use strict';
  const R = {
    VEL_PASSO: 1.3, VEL_CORSA: 4.8,   // metri al secondo
    VICINO: 1.7,                      // a questa distanza si ferma davanti a qualcuno
    SALTO: 0.55,                      // secondi del saltello giu' (o su) dal palo
    RIMPROVERO: 6,                    // secondi che resta davanti a chi ha sbagliato
    PRIMA_DI_SCENDERE: 4,             // secondi sul palo appena arriva in piazza
    INSEGUI_MAX: 25                   // secondi al massimo di corsa (poi lascia perdere)
  };
  const ang = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  // posto: { x, z, yaw } del palo; piede: dove atterra scendendo (davanti al palo)
  function crea(posto) {
    const yaw = posto.yaw || 0;
    const piede = posto.piede || { x: posto.x + Math.sin(yaw) * 0.9, z: posto.z + Math.cos(yaw) * 0.9 };
    return { x: posto.x, z: posto.z, yaw, alto: 1, stato: 'palo', timer: R.PRIMA_DI_SCENDERE, posto: { x: posto.x, z: posto.z, yaw }, piede,
      meta: null, bersaglio: null, motivo: '', dopo: null, vel: 0, anim: 'riposo', fermo: 0, appena: null };
  }

  // qualcuno ha fatto qualcosa che non va: bersaglio() -> { x, z } (o null se se n'e' andato)
  function insegui(r, bersaglio, motivo) {
    r.bersaglio = bersaglio; r.motivo = motivo || ''; r.corsaDa = 0;
    if (r.stato === 'palo' || (r.stato === 'salta' && r.su)) return scendi(r, 'corre');
    if (r.stato === 'salta') { r.dopo = 'corre'; return; }
    r.stato = 'corre'; r.fermo = 0;
  }
  function scendi(r, poi) { r.stato = 'salta'; r.su = false; r.timer = R.SALTO; r.da = { x: r.x, z: r.z, alto: r.alto }; r.a = { x: r.piede.x, z: r.piede.z, alto: 0 }; r.dopo = poi || 'guarda'; if (poi === 'guarda') r.attesa = 1; }
  function sali(r) { r.stato = 'salta'; r.su = true; r.timer = R.SALTO; r.da = { x: r.x, z: r.z, alto: 0 }; r.a = { x: r.posto.x, z: r.posto.z, alto: 1 }; r.dopo = 'palo'; }

  // un passo verso (tx, tz): restituisce la distanza che resta. m.muovi(r, dx, dz) sposta r.x/r.z rispettando gli ostacoli.
  function cammina(r, tx, tz, vel, dt, m) {
    const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { r.vel = 0; return d; }
    const s = Math.min(d, vel * dt), x0 = r.x, z0 = r.z;
    m.muovi(r, dx / d * s, dz / d * s);
    const fatto = Math.hypot(r.x - x0, r.z - z0);
    r.vel = dt > 0 ? fatto / dt : 0;
    r.fermo = fatto < s * 0.3 ? r.fermo + dt : 0;   // contro un muro: dopo un po' si cambia strada
    r.yaw += ang(r.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
    return Math.hypot(tx - r.x, tz - r.z);
  }
  function guardaVerso(r, x, z, dt) { r.yaw += ang(r.yaw, Math.atan2(x - r.x, z - r.z)) * Math.min(1, dt * 6); }

  // nuova meta della ronda: un punto libero della piazza; una volta su tre vicino a un giocatore ("controlla")
  function nuovaMeta(r, m) {
    const g = m.giocatori ? m.giocatori() : [];
    for (let k = 0; k < 12; k++) {
      let p;
      if (g.length && m.rnd() < 0.35) { const q = g[Math.floor(m.rnd() * g.length)], a = m.rnd() * Math.PI * 2; p = { x: q.x + Math.sin(a) * 2.6, z: q.z + Math.cos(a) * 2.6 }; }
      else p = m.puntoLibero();
      if (p && m.libero(p.x, p.z) && Math.hypot(p.x - r.x, p.z - r.z) > 3) return p;
    }
    return m.puntoLibero() || { x: r.piede.x, z: r.piede.z };
  }

  // m: { muovi, libero, puntoLibero, giocatori, rnd, dorme, ascolta: { x, z } | null }
  function passo(r, dt, m) {
    r.appena = null;
    const dorme = !!m.dorme;
    // toccato (pannello aperto): si ferma e guarda chi gli parla
    if (m.ascolta && r.stato !== 'palo' && r.stato !== 'salta' && r.stato !== 'corre') {
      if (r.stato !== 'ascolta') { r.prima = r.stato === 'torna' ? 'torna' : 'guarda'; r.stato = 'ascolta'; }
      guardaVerso(r, m.ascolta.x, m.ascolta.z, dt); r.vel = 0; r.anim = 'riposo'; return r;
    }
    if (r.stato === 'ascolta') { r.stato = r.prima || 'guarda'; r.timer = 1.5; }
    // energia finita: torna al palo (se sta correndo, prima finisce il rimprovero)
    if (dorme && (r.stato === 'ronda' || r.stato === 'guarda')) { r.stato = 'torna'; r.fermo = 0; }

    switch (r.stato) {
      case 'palo':
        r.vel = 0; r.alto = 1; r.x = r.posto.x; r.z = r.posto.z; r.yaw += ang(r.yaw, r.posto.yaw) * Math.min(1, dt * 3);
        r.anim = dorme ? 'dorme' : 'riposo';
        if (!dorme && (r.timer -= dt) <= 0) scendi(r, 'guarda');
        break;
      case 'salta': {
        r.timer -= dt; const k = Math.min(1, 1 - r.timer / R.SALTO);
        r.x = r.da.x + (r.a.x - r.da.x) * k; r.z = r.da.z + (r.a.z - r.da.z) * k;
        r.alto = r.da.alto + (r.a.alto - r.da.alto) * k; r.salto = Math.sin(k * Math.PI) * 0.35;
        r.vel = 0; r.anim = 'cammina';
        if (r.timer <= 0) {
          r.salto = 0; r.alto = r.a.alto;
          if (r.dopo === 'palo') { r.stato = 'palo'; r.timer = 2; if (r.bersaglio) scendi(r, 'corre'); }
          else { r.stato = r.dopo; r.timer = r.attesa || 1; r.attesa = 0; r.fermo = 0; }
        }
        break;
      }
      case 'guarda':
        r.vel = 0; r.anim = 'riposo'; r.guardaT = (r.guardaT || 0) + dt;
        r.yaw += Math.sin(r.guardaT * 1.1) * dt * 0.9;   // si gira a destra e a sinistra
        if ((r.timer -= dt) <= 0) { r.meta = nuovaMeta(r, m); r.stato = 'ronda'; r.fermo = 0; }
        break;
      case 'ronda': {
        if (!r.meta) r.meta = nuovaMeta(r, m);
        const d = cammina(r, r.meta.x, r.meta.z, R.VEL_PASSO, dt, m); r.anim = 'cammina';
        if (d < 0.4 || r.fermo > 1.2) { r.stato = 'guarda'; r.timer = 2 + m.rnd() * 3; r.meta = null; }
        break;
      }
      case 'corre': {
        const b = r.bersaglio && r.bersaglio(); r.corsaDa = (r.corsaDa || 0) + dt;
        if (!b || r.corsaDa > R.INSEGUI_MAX) { r.bersaglio = null; r.stato = 'guarda'; r.timer = 2; break; }
        const d = Math.hypot(b.x - r.x, b.z - r.z);
        if (d <= R.VICINO) { r.stato = 'rimprovera'; r.timer = R.RIMPROVERO; r.appena = 'arrivato'; r.vel = 0; r.anim = 'parla'; break; }
        // si ferma a VICINO metri da chi ha sbagliato
        const tx = b.x - (b.x - r.x) / d * (R.VICINO - 0.2), tz = b.z - (b.z - r.z) / d * (R.VICINO - 0.2);
        cammina(r, tx, tz, R.VEL_CORSA, dt, m); r.anim = 'corre';
        break;
      }
      case 'rimprovera': {
        const b = r.bersaglio && r.bersaglio();
        if (b) guardaVerso(r, b.x, b.z, dt);
        r.vel = 0; r.anim = 'parla';
        if ((r.timer -= dt) <= 0) { r.bersaglio = null; r.motivo = ''; r.stato = dorme ? 'torna' : 'guarda'; r.timer = 1.5; }
        break;
      }
      case 'torna': {
        const d = cammina(r, r.piede.x, r.piede.z, R.VEL_PASSO, dt, m); r.anim = 'cammina';
        if (d < 0.3 || r.fermo > 3) { r.x = r.piede.x; r.z = r.piede.z; sali(r); }
        break;
      }
    }
    return r;
  }

  const api = { R, crea, passo, insegui };
  if (radice.B3) radice.B3.GufoRonda = api;
  radice.GufoRonda = api;
})(typeof window !== 'undefined' ? window : globalThis);
