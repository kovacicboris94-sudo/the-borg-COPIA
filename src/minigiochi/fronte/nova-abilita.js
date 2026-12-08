/* =====================================================================
   THE BORG - ZONA NOVA: le abilita' in gioco, le segnalazioni alla squadra e
   le informazioni di combattimento (dicembre 2026).
   - le sei classi di nova-classi.js prendono vita: muri e cupole di energia che
     fermano i colpi, la nube che toglie la vista, la pedana, il drone medico,
     la cassa di rifornimento, la carica, la pioggia dal cielo, l'impulso radar;
   - i bot usano le loro abilita' da soli, quando servono;
   - segnalazioni (ping): "nemico", "bottino", "andiamo qui" (T, tasto centrale
     del mouse o il tasto a schermo); i compagni bot le seguono e segnalano a loro volta;
   - numeri di danno colorati come lo scudo colpito, icona dello scudo rotto,
     barra di scudo e vita del nemico colpito, pannello delle abilita'.
   Il motore (gioco.js) chiama: prepara, agg, usa, blocca, nascosto, danno,
   colpo, ping, metaPing, libera. Tutto quello che si vede si crea qui e si
   libera qui.
   ===================================================================== */
(function () {
  'use strict';
  const B = window.B3 = window.B3 || {}, T = B.T, NK = B.NovaClassi;
  if (!T || !NK) return;
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), N = NK.N;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  let css = false;
  function stile() {
    if (css) return; css = true;
    const st = document.createElement('style');
    st.textContent = `
.nk{position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif}
.nk .nk-seg>div{position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;gap:2px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.9);white-space:nowrap;will-change:transform}
.nk .nk-seg>div i{width:16px;height:16px;transform:rotate(45deg);border:2px solid currentColor;background:rgba(10,12,20,.45);box-shadow:0 0 8px currentColor}
.nk .nk-seg>div.nemico{color:#ff4d5e}.nk .nk-seg>div.segnato{color:#ff4d5e}.nk .nk-seg>div.segnato i{width:11px;height:11px;border-width:2px;background:rgba(255,77,94,.35)}
.nk .nk-seg>div.qui{color:#7fe9ff}.nk .nk-seg>div.bottino{color:#ffd24a}
.nk .nk-seg>div b{font:800 10px/1.2 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;background:rgba(8,10,20,.72);padding:1px 5px;border-left:2px solid currentColor}
.nk .nk-seg>div small{font:700 9px/1 system-ui,sans-serif;opacity:.9}
.nk .nk-num>span{position:absolute;left:0;top:0;font:900 21px/1 system-ui,sans-serif;color:#fff;-webkit-text-stroke:.8px rgba(0,0,0,.55);text-shadow:0 1px 3px rgba(0,0,0,.85);will-change:transform,opacity;font-variant-numeric:tabular-nums}
.nk .nk-num>span.testa{font-size:26px}
.nk .nk-bar{position:absolute;left:0;top:0;width:86px;transform:translate(-50%,-100%);display:none;will-change:transform}
.nk .nk-bar .sc{display:flex;gap:2px;height:5px;margin-bottom:2px}.nk .nk-bar .sc i{flex:1;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1px rgba(0,0,0,.4)}
.nk .nk-bar .vi{height:4px;background:rgba(0,0,0,.55);box-shadow:0 0 0 1px rgba(0,0,0,.5)}.nk .nk-bar .vi u{display:block;height:100%;background:#f2f2f2}
.nk .nk-bar em{display:block;font:800 9px/1.3 system-ui,sans-serif;color:#ffd0d4;text-align:center;text-shadow:0 1px 2px #000;font-style:normal;letter-spacing:.06em;text-transform:uppercase}
.nk .nk-rotto{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px;opacity:0;color:#7fd2ff;filter:drop-shadow(0 0 4px rgba(127,210,255,.9));transition:opacity .25s}
.nk .nk-rotto.on{opacity:1;animation:nkrotto .45s ease-out}@keyframes nkrotto{from{transform:scale(1.8)}}
.nk .nk-abil{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;gap:10px;align-items:flex-end}
.nk .nk-ab{position:relative;width:50px;height:50px;display:flex;align-items:center;justify-content:center;color:#eef6ff;background:rgba(8,12,22,.72);clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%)}
.nk .nk-ab.fin{width:60px;height:60px}
.nk .nk-ab svg{width:46%;height:46%;position:relative;z-index:1}
.nk .nk-ab .cd{position:absolute;inset:0;background:conic-gradient(rgba(0,0,0,.66) var(--k,0%),transparent 0)}
.nk .nk-ab .orlo{position:absolute;inset:0;background:var(--c,#41e6ff);clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%,6% 50%,28% 92%,72% 92%,94% 50%,72% 8%,28% 8%,6% 50%,0 50%);opacity:.9}
.nk .nk-ab.pronta{color:#fff;filter:drop-shadow(0 0 6px var(--c,#41e6ff))}
.nk .nk-ab b{position:absolute;z-index:2;font:900 13px/1 system-ui,sans-serif;text-shadow:0 1px 2px #000;font-variant-numeric:tabular-nums}
.nk .nk-abw{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px}.nk .nk-abw kbd{font:800 9px/1 system-ui,sans-serif;background:#eef6ff;color:#0b1020;padding:2px 4px;border-radius:2px}
.nk .nk-ab.attesa svg{opacity:.35}
.nk .nk-zaino{display:flex;flex-direction:column;gap:3px;font:800 11px/1 system-ui,sans-serif;color:#eef6ff;text-shadow:0 1px 2px #000;padding:0 0 4px 4px}
.nk .nk-zaino span{display:flex;align-items:center;gap:5px;background:rgba(8,12,22,.66);padding:3px 7px 3px 5px;border-left:2px solid #41e6ff}
.nk .nk-zaino span.k{border-color:#ff6a7a}.nk .nk-zaino kbd{font:800 9px/1 system-ui,sans-serif;background:#eef6ff;color:#0b1020;padding:2px 4px;border-radius:2px;margin-left:2px}
body:not(.pc) .nk .nk-abil{display:none}
.nk .nk-cura{position:absolute;left:50%;top:60%;transform:translateX(-50%);width:150px;display:none;text-align:center;font:800 11px/1 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#eef6ff;text-shadow:0 1px 2px #000}
.nk .nk-cura i{display:block;height:4px;margin-top:5px;background:rgba(255,255,255,.2)}.nk .nk-cura i u{display:block;height:100%;width:0;background:#41e6ff}
.nk .nk-velo{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(140,100,255,.45));transition:opacity .3s}
.nk .nk-nube{position:absolute;inset:0;opacity:0;background:rgba(150,140,170,.92);transition:opacity .25s}
.nk .nk-gruppo{position:absolute;left:50%;top:13%;transform:translateX(-50%);display:none;gap:10px;pointer-events:none}
.nk .nk-gruppo>div{width:150px;background:linear-gradient(180deg,rgba(14,18,32,.9),rgba(8,10,20,.82));border-top:3px solid var(--c);padding:10px 10px 9px;color:#eef6ff;animation:nkentra .5s both}
.nk .nk-gruppo>div:nth-child(2){animation-delay:.12s}.nk .nk-gruppo>div:nth-child(3){animation-delay:.24s}.nk .nk-gruppo>div:nth-child(4){animation-delay:.36s}
.nk .nk-gruppo svg{width:30px;height:30px;color:var(--c);filter:drop-shadow(0 0 6px var(--c))}
.nk .nk-gruppo b{display:block;font:900 15px/1.2 system-ui,sans-serif;margin-top:4px}.nk .nk-gruppo small{display:block;font:700 9px/1.3 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--c)}
.nk .nk-gruppo em{display:block;font:600 10px/1.2 system-ui,sans-serif;font-style:normal;opacity:.7;margin-top:3px}
@keyframes nkentra{from{opacity:0;transform:translateY(14px)}}
@media (max-height:430px){.nk .nk-gruppo>div{width:118px;padding:7px}.nk .nk-gruppo b{font-size:13px}.nk .nk-gruppo svg{width:24px;height:24px}.nk .nk-seg>div b{font-size:9px}}
`;
    document.head.appendChild(st);
  }

  // texture a celle esagonali per muri e cupole (una volta sola)
  let texEsa = null, texFumo = null;
  function esagoni() {
    if (texEsa) return texEsa;
    const [cv, x] = B.tela(256, 256); x.clearRect(0, 0, 256, 256);
    const r = 16, h = r * Math.sqrt(3);
    x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1.6;
    for (let j = -1; j < 256 / h + 1; j++) for (let i = -1; i < 256 / (r * 1.5) + 1; i++) {
      const cx = i * r * 1.5, cy = j * h + (i % 2 ? h / 2 : 0); x.beginPath();
      for (let k = 0; k < 6; k++) { const a = k * PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); x.stroke();
      x.fillStyle = 'rgba(255,255,255,' + (0.05 + ((i * 7 + j * 13) % 5) * 0.025) + ')'; x.fill();
    }
    texEsa = B.tex(cv); texEsa.wrapS = texEsa.wrapT = T.RepeatWrapping; return texEsa;
  }
  function fumo() {
    if (texFumo) return texFumo;
    const [cv, x] = B.tela(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); texFumo = B.tex(cv); return texFumo;
  }

  function crea(A) {
    stile();
    const scena = A.scena, mp = A.mp, RG = A.RG, NV = A.NV, SN = A.SN, sol = A.soldati, tG = A.tGara;
    const el = document.createElement('div'); el.className = 'nk';
    el.innerHTML = '<div class="nk-nube"></div><div class="nk-velo"></div><div class="nk-seg"></div><div class="nk-num"></div><div class="nk-bar"><em></em><div class="sc"></div><div class="vi"><u></u></div></div>' +
      '<div class="nk-rotto">' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5z"/><path d="M13 5l-3 6h4l-3 6"/></svg>' + '</div>' +
      '<div class="nk-cura"><span></span><i><u></u></i></div><div class="nk-gruppo"></div>' +
      '<div class="nk-abil"><div class="nk-abw"><div class="nk-ab tat"><div class="orlo"></div><div class="cd"></div><b></b></div><kbd>F</kbd></div><div class="nk-abw"><div class="nk-ab fin"><div class="orlo"></div><div class="cd"></div><b></b></div><kbd>X</kbd></div><div class="nk-zaino"><span class="c">Celle <i>0</i></span><span class="k">Kit <i>0</i><kbd>H</kbd></span></div></div>';
    A.hud.appendChild(el);
    const q = s => el.querySelector(s), ui = { seg: q('.nk-seg'), num: q('.nk-num'), bar: q('.nk-bar'), rotto: q('.nk-rotto'), cura: q('.nk-cura'), velo: q('.nk-velo'), nube: q('.nk-nube'), gruppo: q('.nk-gruppo'), tat: q('.nk-ab.tat'), fin: q('.nk-ab.fin'), zc: q('.nk-zaino .c i'), zk: q('.nk-zaino .k i') };
    const mio = [];                      // geometrie e materiali da liberare
    const muri = [], cupole = [], nubi = [], rampe = [], droni = [], piogge = [], casse = [], onde = [], fantasmi = new Map();
    const segni = [];                    // segnalazioni: { tipo, x, y, z, fine, chi, e (nemico), o (bottino), testo }
    const numeri = [];                   // numeri di danno a schermo
    let barra = null, tRotto = 0, tBot = 0;
    const V = new T.Vector3();
    const W = () => A.hud.clientWidth || window.innerWidth, H = () => A.hud.clientHeight || window.innerHeight;
    // punto 3D -> schermo (null se dietro la camera)
    function schermo(x, y, z) { const c = A.cam(); if (!c) return null; V.set(x, y, z).project(c); if (V.z > 1 || V.z < -1) return null; return { x: (V.x * 0.5 + 0.5) * W(), y: (-V.y * 0.5 + 0.5) * H() }; }

    /* ---------- materiali ---------- */
    const matEnergia = (col, op) => { const m = new T.MeshBasicMaterial({ color: new T.Color(col), map: esagoni(), transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); mio.push(m); return m; };
    const geo = g => { mio.push(g); return g; };

    /* ---------- chi vede chi: squadra di io ---------- */
    const io = () => A.io();
    const segnatoPer = (e, team) => e.segnatoPer && (e.segnatoPer[team] || 0) > tG();
    function segna(e, team, dura) { (e.segnatoPer || (e.segnatoPer = {}))[team] = Math.max(e.segnatoPer[team] || 0, tG() + dura); }

    /* ---------- le abilita' ---------- */
    // dove si mira: il primo ostacolo lungo lo sguardo (o il suolo), al massimo a dist metri
    function mira(s, dist) {
      const o = { x: s.x, y: s.y + (s.occhi || 1.55), z: s.z }, d = RG.direzione(s.yaw, s.pitch || 0);
      let t = RG.ostacolo(A.lista, o, d, dist); if (d.y < -0.01) t = Math.min(t, (o.y - 0.05) / -d.y);
      t = Math.max(1, t - 0.4); const x = clamp(o.x + d.x * t, -mp.AX + 2, mp.AX - 2), z = clamp(o.z + d.z * t, -mp.AZ + 2, mp.AZ - 2);
      return { x, z, y: RG.suolo(A.lista, x, z, o.y + d.y * t + 0.3) };
    }
    const avversari = s => sol().filter(e => e.vivo && A.nemici(s, e));
    const compagni = s => sol().filter(e => e.vivo && e.team === s.team);

    function usa(s, quale) {
      if (!s.vivo || !s.classe_n || s.nave || s.cade || s.fune || !NK.pronta(s, quale)) return false;
      const c = NK.classe(s.classe_n), id = quale === 'finale' ? c.finale.id : c.tattica.id, fatto = FARE[id] && FARE[id](s, c);
      if (!fatto) return false;
      NK.usata(s, quale);
      if (s.io) { SN.abilita && SN.abilita(quale === 'finale'); A.annuncio((quale === 'finale' ? 'Finale: ' : '') + (quale === 'finale' ? c.finale.nome : c.tattica.nome), 'buono'); }
      else if (io() && Math.hypot(s.x - io().x, s.z - io().z) < 40 && SN.abilita) SN.abilita(quale === 'finale');
      return true;
    }
    const FARE = {
      impulso(s) {
        const p = N.impulso; let n = 0;
        avversari(s).forEach(e => { if (NK.nelCono(s, e, p.r, p.cono)) { segna(e, s.team, p.dura); n++; } });
        onda(s, p.r, p.cono, '#ffd24a'); if (s.io || s.team === (io() && io().team)) { SN.onda && SN.onda(); if (s.io) A.annuncio(n ? n + (n === 1 ? ' nemico segnato' : ' nemici segnati') : 'Nessun nemico davanti', n ? 'buono' : 'neutro'); }
        return true;
      },
      occhio(s) {
        const p = N.occhio; let n = 0;
        avversari(s).forEach(e => { if (Math.hypot(e.x - s.x, e.z - s.z) < p.r) { segna(e, s.team, p.dura); n++; } });
        onda(s, p.r, PI, '#ffd24a', true); if (s.team === (io() && io().team)) { SN.onda && SN.onda(); A.annuncio('Occhio orbitale: ' + n + (n === 1 ? ' nemico' : ' nemici') + ' entro 90 m', 'buono'); }
        return true;
      },
      scatto(s) {
        let dx = s.io ? (s.mvL > 0.05 ? s.mvX : Math.sin(s.yaw)) : Math.sin(s.yaw + (s.scattoLato || 0)), dz = s.io ? (s.mvL > 0.05 ? s.mvZ : Math.cos(s.yaw)) : Math.cos(s.yaw + (s.scattoLato || 0));
        const L = Math.hypot(dx, dz) || 1; s.scatto = { vx: dx / L * N.scatto.d / N.scatto.t, vz: dz / L * N.scatto.d / N.scatto.t, t: N.scatto.t };
        if (s.io) { SN.scatto && SN.scatto(); A.scossa(0.12); }
        A.fx.scintille(s.x, s.y + 0.9, s.z, 10, '#41e6ff'); return true;
      },
      rampa(s) {
        const d = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) }; let x = s.x + d.x * 2.2, z = s.z + d.z * 2.2;
        if (!RG.liberoIn(A.lista, mp.AX, mp.AZ, x, z, 1.1, s.y) || Math.abs(RG.suolo(A.lista, x, z, s.y + 0.3) - s.y) > 0.3) { x = s.x; z = s.z; }
        const y = RG.suolo(A.lista, x, z, s.y + 0.3);
        if (y > 0.3) { if (s.io) A.annuncio('La rampa va messa a terra', 'neutro'); return false; }
        const p = { x: +x.toFixed(2), z: +z.toFixed(2), verso: s.yaw, tmp: true }; mp.pads.push(p);
        const g = new T.Group(); g.position.set(x, 0.02, z);
        const disco = new T.Mesh(geo(new T.CylinderGeometry(1.15, 1.25, 0.14, 28)), A.mat('#1d2433')); disco.position.y = 0.07; g.add(disco);
        const anello = new T.Mesh(geo(new T.RingGeometry(0.7, 1.05, 32)), matEnergia('#41e6ff', 0.9)); anello.rotation.x = -PI / 2; anello.position.y = 0.16; g.add(anello);
        const raggio = new T.Mesh(geo(new T.CylinderGeometry(0.9, 0.9, 7, 24, 1, true)), new T.MeshBasicMaterial({ color: 0x41e6ff, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); mio.push(raggio.material); raggio.position.y = 3.6; g.add(raggio);
        scena.add(g); rampe.push({ p, g, anello, raggio, fine: tG() + N.rampa.dura, t: 0 }); return true;
      },
      barriera(s, c) {
        const m = NK.muro(s.x, s.z, s.y, s.yaw);
        if (!RG.liberoIn(A.lista, mp.AX, mp.AZ, m.x, m.z, 0.3, s.y + 0.3, 1)) { m.x = s.x + m.nx * 1.2; m.z = s.z + m.nz * 1.2; }
        const g = new T.Mesh(geo(new T.PlaneGeometry(m.w, m.h)), matEnergia(c.colore, 0.55)); g.position.set(m.x, m.y0 + m.h / 2, m.z); g.rotation.y = Math.atan2(m.nx, m.nz); g.scale.y = 0.05;
        const base = new T.Mesh(geo(new T.BoxGeometry(m.w, 0.12, 0.22)), A.mat('#2a3140')); base.position.set(m.x, m.y0 + 0.06, m.z); base.rotation.y = g.rotation.y;
        scena.add(g); scena.add(base); muri.push(Object.assign(m, { g, base, fine: tG() + N.barriera.dura, colpo: 0, chi: s })); return true;
      },
      cupola(s, c) {
        const g = new T.Mesh(geo(new T.SphereGeometry(N.cupola.r, 36, 18, 0, 2 * PI, 0, PI / 2)), matEnergia(c.colore, 0.32)); g.position.set(s.x, s.y, s.z); g.scale.setScalar(0.05);
        g.material.map = esagoni().clone(); g.material.map.repeat.set(6, 3); g.material.map.needsUpdate = true; mio.push(g.material.map);
        scena.add(g); cupole.push({ x: s.x, y: s.y, z: s.z, r: N.cupola.r, g, fine: tG() + N.cupola.dura, colpo: 0, t: 0 }); return true;
      },
      drone(s, c) {
        const g = new T.Group(), corpo = new T.Mesh(geo(new T.SphereGeometry(0.22, 16, 12)), A.mat('#e9edf2')), occhio = new T.Mesh(geo(new T.SphereGeometry(0.1, 10, 8)), new T.MeshBasicMaterial({ color: new T.Color(c.colore) }));
        mio.push(occhio.material); occhio.position.z = 0.17; g.add(corpo); g.add(occhio);
        const an = new T.Mesh(geo(new T.TorusGeometry(0.38, 0.035, 6, 24)), new T.MeshBasicMaterial({ color: new T.Color(c.colore), transparent: true, opacity: 0.9, blending: T.AdditiveBlending })); mio.push(an.material); an.rotation.x = PI / 2; g.add(an);
        const area = new T.Mesh(geo(new T.RingGeometry(N.drone.r - 0.25, N.drone.r, 48)), matEnergia(c.colore, 0.35)); area.rotation.x = -PI / 2;
        g.position.set(s.x, s.y + 2.4, s.z); scena.add(g); scena.add(area); droni.push({ s, g, an, area, fine: tG() + N.drone.dura, t: 0 }); return true;
      },
      rifornimento(s) {
        const p = mira(s, 14); p.x = clamp(p.x, s.x - N.rifornimento.lontano * 3, s.x + N.rifornimento.lontano * 3); p.z = clamp(p.z, s.z - 12, s.z + 12);
        const y = RG.suolo(A.lista, p.x, p.z, s.y + 3); if (Math.abs(y - s.y) > 3) { p.x = s.x + Math.sin(s.yaw) * 2; p.z = s.z + Math.cos(s.yaw) * 2; }
        const g = new T.Group(), cassa = new T.Mesh(geo(new T.BoxGeometry(1.1, 0.8, 0.8)), A.mat('#d9dee6')); cassa.position.y = 0.4; g.add(cassa);
        const fascia = new T.Mesh(geo(new T.BoxGeometry(1.12, 0.12, 0.82)), new T.MeshBasicMaterial({ color: 0xff6aa0 })); mio.push(fascia.material); fascia.position.y = 0.55; g.add(fascia);
        g.position.set(p.x, 45, p.z); scena.add(g); casse.push({ g, x: p.x, z: p.z, y: RG.suolo(A.lista, p.x, p.z, s.y + 3), t: 0, s, aperta: false, fine: tG() + 40 }); return true;
      },
      carica(s, c) { A.granata(s, { miccia: N.carica.miccia, r: N.carica.r, danno: N.carica.danno, arma: 'carica', vel: N.carica.vel, col: c.colore }); return true; },
      pioggia(s) {
        const p = mira(s, N.pioggia.lontano), dd = Math.hypot(p.x - s.x, p.z - s.z), minimo = N.pioggia.r + N.pioggia.raggio + 2;
        if (dd < minimo) { const k = minimo / Math.max(dd, 0.01), ux = dd > 0.01 ? (p.x - s.x) : Math.sin(s.yaw), uz = dd > 0.01 ? (p.z - s.z) : Math.cos(s.yaw); p.x = s.x + ux * (dd > 0.01 ? k : minimo); p.z = s.z + uz * (dd > 0.01 ? k : minimo); }   // mai sulla propria testa
        const punti = NK.puntiPioggia(p.x, p.z, Math.floor(tG() * 1000) + (s.idx || 0) * 77);
        const avvisi = punti.map(q => { const m = new T.Mesh(geo(new T.RingGeometry(N.pioggia.raggio - 0.3, N.pioggia.raggio, 32)), new T.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide })); mio.push(m.material); m.rotation.x = -PI / 2; m.position.set(q.x, RG.suolo(A.lista, q.x, q.z, 30) + 0.08, q.z); scena.add(m); return m; });
        piogge.push({ s, punti, avvisi, t: -0.8, fatti: 0 }); return true;
      },
      velo(s) { s.velo = N.velo.dura; if (s.io) A.annuncio('Velo: da lontano non ti vedono', 'buono'); return true; },
      nube(s) {
        const p = mira(s, N.nube.lontano), n = 70, pos = new Float32Array(n * 3), base = [];
        for (let i = 0; i < n; i++) { const a = Math.random() * 2 * PI, e = Math.random() * PI * 0.5, r = Math.cbrt(Math.random()) * N.nube.r * 0.85; base.push([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r * 0.8 + 1, Math.sin(a) * Math.cos(e) * r, Math.random() * 6]); }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); mio.push(g);
        const m = new T.PointsMaterial({ map: fumo(), color: 0xb7aecb, size: 7.5, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false }); mio.push(m);
        const pt = new T.Points(g, m); pt.position.set(p.x, p.y, p.z); pt.frustumCulled = false; scena.add(pt);
        nubi.push({ x: p.x, y: p.y + 1.5, z: p.z, r: N.nube.r, pt, base, fine: tG() + N.nube.dura, t: 0 }); SN.nebbia && SN.nebbia(); return true;
      }
    };
    // onda a terra che si allarga (impulso: uno spicchio; occhio: tutto il cerchio)
    function onda(s, r, cono, col, tutto) {
      const g = new T.Mesh(geo(new T.RingGeometry(0.85, 1, 64, 1, -cono, cono * 2)), new T.MeshBasicMaterial({ color: new T.Color(col), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      mio.push(g.material); g.rotation.set(-PI / 2, 0, tutto ? 0 : PI / 2 - s.yaw); g.position.set(s.x, s.y + 0.15, s.z); scena.add(g); onde.push({ g, r, t: 0 });
    }

    /* ---------- colpi contro muri e cupole: il primo che il raggio tocca ---------- */
    function blocca(o, d, tMax) {
      let best = null;
      muri.forEach(m => { if (m.hp <= 0) return; const t = NK.rayMuro(o, d, best ? best.t : tMax, m); if (t !== null) best = { t, m }; });
      cupole.forEach(c => { const t = NK.rayCupola(o, d, best ? best.t : tMax, c); if (t !== null) best = { t, c }; });
      if (!best) return null;
      return { t: best.t, colpisci(dmg) { if (best.m) { best.m.hp -= dmg; best.m.colpo = 0.12; } else best.c.colpo = 0.12; } };
    }
    // la nube toglie la vista a chi ci guarda attraverso; il velo nasconde oltre 8 m
    function nascosto(a, b) {
      if (b.velo > 0 && Math.hypot(a.x - b.x, a.z - b.z) > N.velo.vicino) return true;
      if (!nubi.length) return false; const pa = { x: a.x, y: a.y + 1.5, z: a.z }, pb = { x: b.x, y: b.y + 1.1, z: b.z };
      return nubi.some(n => n.t > 0.6 && NK.dentroNube(pa, pb, n));
    }
    // passive sul danno ricevuto (Bastione) e Istinto (Lince: chi la colpisce resta segnato)
    function danno(v, dmg, testa, da) {
      if (v.classe_n === 'lince' && da && da !== v && A.nemici(v, da)) segna(da, v.team, N.istinto);
      return NK.dannoPreso(v, dmg, testa);
    }

    /* ---------- numeri di danno, scudo rotto, barra del nemico ---------- */
    const COL_SCUDO = ['#f2f2f2', '#f2f2f2', '#3fa9ff', '#b25cff', '#ffcf3a'];
    function colpo(v, dScudo, dVita, testa, rotto, ucciso) {
      const n = Math.round(dScudo + dVita); if (n <= 0) return;
      const col = dScudo > dVita ? (NV.LIVELLI_B[v.scudoLiv || 0] || {}).colore || '#3fa9ff' : '#f2f2f2';
      const ult = numeri.find(q => q.v === v && q.t < 0.45);
      if (ult) { ult.n += n; ult.t = 0; ult.col = col; ult.testa = ult.testa || testa; ult.el.textContent = ult.n; ult.el.style.color = col; ult.el.classList.toggle('testa', ult.testa); }
      else {
        const sp = document.createElement('span'); sp.textContent = n; sp.style.color = col; if (testa) sp.className = 'testa'; ui.num.appendChild(sp);
        numeri.push({ v, n, t: 0, col, testa, el: sp, ox: 34 + Math.random() * 30, y0: v.y + (v.alt || 1.8) * 0.95 });
        while (numeri.length > 8) { const q = numeri.shift(); q.el.remove(); }
      }
      if (rotto) { tRotto = 0.55; ui.rotto.classList.remove('on'); void ui.rotto.offsetWidth; ui.rotto.classList.add('on'); }
      barra = ucciso ? null : { v, t: 2.4 };
    }

    /* ---------- segnalazioni ---------- */
    function ping(s, forza) {
      const me = io(); if (!me) return;
      const dir = RG.direzione(s.yaw, s.pitch || 0), o = { x: s.x, y: s.y + (s.occhi || 1.55), z: s.z };
      let tipo = 'qui', e = null, ob = null, x, y, z, testo;
      if (forza && forza.e) { e = forza.e; tipo = 'nemico'; }
      else {
        // un nemico vicino alla linea di mira e visibile?
        let best = 0.05; avversari(s).forEach(q => { const dx = q.x - o.x, dy = q.y + 1 - o.y, dz = q.z - o.z, d = Math.hypot(dx, dy, dz); if (d > 150) return; const c = (dx * dir.x + dy * dir.y + dz * dir.z) / d, ang = Math.acos(clamp(c, -1, 1)); if (ang < best && RG.vista(A.lista, o, { x: q.x, y: q.y + 1.1, z: q.z })) { best = ang; e = q; } });
        if (e) tipo = 'nemico';
        else {
          const p = mira(s, 160); x = p.x; y = p.y; z = p.z;
          const vic = A.bottinoVicino(x, z, 2.2).filter(q => !q.preso).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
          if (vic) { tipo = 'bottino'; ob = vic; x = vic.x; z = vic.z; y = vic.y || 0; testo = A.nomeOggetto(vic); }
        }
      }
      if (e) { x = e.x; y = e.y; z = e.z; testo = 'Nemico'; }
      // una sola segnalazione per tipo e per persona
      for (let i = segni.length - 1; i >= 0; i--) if (segni[i].chi === s && (segni[i].tipo === tipo || tipo === 'qui' && segni[i].tipo === 'qui')) { segni[i].el.remove(); segni.splice(i, 1); }
      const g = { tipo, chi: s, e, ob, x, y: y + (tipo === 'nemico' ? 2.2 : 0.6), z, fine: tG() + (tipo === 'nemico' ? 6 : tipo === 'bottino' ? 20 : 25), testo: testo || 'Andiamo qui' };
      g.el = document.createElement('div'); g.el.className = tipo; g.el.innerHTML = '<b>' + esc(g.testo) + '</b><small></small><i></i>'; g.sm = g.el.querySelector('small'); ui.seg.appendChild(g.el); segni.push(g);
      SN.ping && SN.ping(tipo === 'nemico');
      const nome = s.io ? 'Tu' : s.nome;
      A.annuncio(nome + ': ' + (tipo === 'nemico' ? 'nemico avvistato' : tipo === 'bottino' ? g.testo.toLowerCase() + ' qui' : 'andiamo qui'), tipo === 'nemico' ? 'cattivo' : 'buono');
      // i compagni bot rispondono: vanno dove ho indicato
      if (s.io && tipo === 'qui') compagni(s).forEach(b => { if (b.bot) b.pingMeta = { x, z, y, fine: tG() + 25 }; });
      if (s.io && tipo === 'nemico') compagni(s).forEach(b => { if (b.bot) b.sentito = { x: e.x, z: e.z, y: e.y, t: tG() }; });
    }
    function metaPing(b) { const p = b.pingMeta; if (!p) return null; if (p.fine < tG() || Math.hypot(p.x - b.x, p.z - b.z) < 3) { b.pingMeta = null; return null; } return p; }
    // un compagno bot vede un nemico per primo: lo segnala (al massimo ogni 8 s)
    function avvista(b, e) { const me = io(); if (!me || b.team !== me.team || !b.bot || !e) return; if ((b.tPing || 0) > tG()) return; b.tPing = tG() + 8; ping(b, { e }); }

    /* ---------- i bot usano le abilita' ---------- */
    function pensaBot(b) {
      if (!b.vivo || b.nave || b.cade || b.fune || !b.classe_n) return;
      const c = NK.classe(b.classe_n), e = b.bers && b.bers.vivo ? b.bers : null, d = e ? Math.hypot(e.x - b.x, e.z - b.z) : 999, vita = b.hp + b.scudo;
      const mira_e = () => { if (!e) return; b.yaw = Math.atan2(e.x - b.x, e.z - b.z); b.pitch = Math.atan2(e.y + 1 - (b.y + 1.5), d) + (c.id === 'brace' ? 0.18 + d / 90 : 0); };
      const tPronta = NK.pronta(b, 'tattica'), fPronta = NK.pronta(b, 'finale'), r = Math.random();
      switch (c.id) {
        case 'lince': if (tPronta && !e && r < 0.12) usa(b, 'tattica'); if (fPronta && tG() - (b.tTerra || 0) > 60 && r < 0.08) usa(b, 'finale'); break;
        case 'saetta':
          if (tPronta && e && vita < 60 && d > 5) { b.scattoLato = PI + (Math.random() - 0.5); usa(b, 'tattica'); }
          else if (tPronta && !e && b.via && r < 0.1) { b.scattoLato = 0; usa(b, 'tattica'); }
          if (fPronta && !e && r < 0.05) usa(b, 'finale'); break;
        case 'bastione': if (tPronta && e && d > 8 && d < 40) { mira_e(); usa(b, 'tattica'); } if (fPronta && e && vita < 80 && d < 30) usa(b, 'finale'); break;
        case 'linfa': if (tPronta && (vita < 70 || compagni(b).some(q => q !== b && q.hp < 70 && Math.hypot(q.x - b.x, q.z - b.z) < 6))) usa(b, 'tattica'); if (fPronta && !e && r < 0.06) usa(b, 'finale'); break;
        case 'brace': if (tPronta && e && d > 6 && d < 22) { mira_e(); usa(b, 'tattica'); } if (fPronta && e && d > 14 && d < 60) { mira_e(); usa(b, 'finale'); } break;
        case 'ombra': if (tPronta && e && vita < 60) usa(b, 'tattica'); if (fPronta && e && vita < 75 && d < 35) { mira_e(); usa(b, 'finale'); } break;
      }
    }

    /* ---------- ogni frame ---------- */
    function agg(dt) {
      const t = tG(), me = io(), ss = sol();
      ss.forEach(s => {
        if (!s.vivo) { s.velo = 0; s.scatto = null; return; }
        NK.avanza(s, dt);
        if (s.velo > 0) s.velo = Math.max(0, s.velo - dt);
        if (s.scatto) { const k = s.scatto; A.muovi(s, k.vx * dt, k.vz * dt); k.t -= dt; if (k.t <= 0) s.scatto = null; }
        if (s.classe_n === 'brace') s.armi.forEach(a => { if (!a._pronte) { a._pronte = 1; a.arma.def.tRic *= NK.ricarica(s); } });
        // la Lince e i suoi compagni sanno dove sono i nemici segnati
        if (s.bot && !s.bers) { let best = null, bd = 70; ss.forEach(e => { if (e.vivo && A.nemici(s, e) && segnatoPer(e, s.team)) { const dd = Math.hypot(e.x - s.x, e.z - s.z); if (dd < bd) { bd = dd; best = e; } } }); if (best) s.sentito = { x: best.x, z: best.z, y: best.y, t }; }
      });
      if ((tBot -= dt) <= 0) { tBot = 0.4; ss.forEach(b => { if (b.bot && Math.random() < 0.5) pensaBot(b); }); }
      // abilita' pronte: un suono per me
      if (me && me.vivo) { const tp = NK.pronta(me, 'tattica'), fp = NK.pronta(me, 'finale'); if (fp && !me._fp) { SN.pronta && SN.pronta(); A.annuncio('Abilità finale pronta', 'buono'); } me._fp = fp; me._tp = tp; }
      // muri
      for (let i = muri.length - 1; i >= 0; i--) {
        const m = muri[i]; m.g.scale.y = Math.min(1, m.g.scale.y + dt * 5); m.colpo = Math.max(0, m.colpo - dt);
        m.g.material.opacity = 0.45 + m.colpo * 3 + Math.sin(t * 6 + i) * 0.04; m.g.material.map.offset.y = t * 0.05;
        if (m.hp <= 0 || t > m.fine) { m.g.scale.y -= dt * 8; if (m.hp <= 0 && !m.rotto) { m.rotto = true; A.fx.scintille(m.x, m.y0 + 1, m.z, 16, '#8fe36a'); } if (m.g.scale.y <= 0.05 || t > m.fine + 0.4) { scena.remove(m.g); scena.remove(m.base); muri.splice(i, 1); } }
      }
      for (let i = cupole.length - 1; i >= 0; i--) {
        const c = cupole[i]; c.t += dt; c.colpo = Math.max(0, c.colpo - dt); const k = t > c.fine ? Math.max(0, 1 - (t - c.fine) * 3) : Math.min(1, c.t * 3);
        c.g.scale.setScalar(Math.max(0.05, k)); c.g.material.opacity = (0.26 + c.colpo * 2 + Math.sin(t * 3) * 0.03) * Math.min(1, k * 1.5); c.g.material.map.offset.x = t * 0.02;
        if (t > c.fine + 0.35) { scena.remove(c.g); cupole.splice(i, 1); }
      }
      for (let i = nubi.length - 1; i >= 0; i--) {
        const n = nubi[i]; n.t += dt; const k = t > n.fine ? Math.max(0, 1 - (t - n.fine) / 1.5) : Math.min(1, n.t / 0.8);
        const pos = n.pt.geometry.attributes.position; n.base.forEach((b, j) => { const s = 0.4 + 0.6 * Math.min(1, n.t / 0.8); pos.setXYZ(j, b[0] * s + Math.sin(t * 0.3 + b[3]) * 0.6, b[1] * s + Math.sin(t * 0.2 + b[3] * 2) * 0.3, b[2] * s + Math.cos(t * 0.25 + b[3]) * 0.6); }); pos.needsUpdate = true;
        n.pt.material.opacity = 0.85 * k; n.attiva = k > 0.5;
        if (k <= 0 && t > n.fine) { scena.remove(n.pt); nubi.splice(i, 1); }
      }
      for (let i = rampe.length - 1; i >= 0; i--) {
        const r = rampe[i]; r.t += dt; r.anello.rotation.z = t * 2; r.raggio.material.opacity = 0.12 + Math.sin(t * 4) * 0.04;
        if (t > r.fine) { scena.remove(r.g); const k = mp.pads.indexOf(r.p); if (k >= 0) mp.pads.splice(k, 1); rampe.splice(i, 1); }
      }
      for (let i = droni.length - 1; i >= 0; i--) {
        const d = droni[i], s = d.s; d.t += dt;
        d.g.position.x += (s.x + 0.6 - d.g.position.x) * Math.min(1, dt * 4); d.g.position.z += (s.z + 0.6 - d.g.position.z) * Math.min(1, dt * 4); d.g.position.y += (s.y + 2.4 + Math.sin(t * 3) * 0.12 - d.g.position.y) * Math.min(1, dt * 4);
        d.an.rotation.z = t * 5; d.area.position.set(d.g.position.x, s.y + 0.05, d.g.position.z);
        compagni(s).forEach(q => { if (Math.hypot(q.x - d.g.position.x, q.z - d.g.position.z) < N.drone.r) q.hp = Math.min(NV.NOVA.vitaTot, q.hp + N.drone.cura * dt); });
        if (Math.random() < dt * 4) A.fx.scintille(d.g.position.x, d.g.position.y - 0.4, d.g.position.z, 2, '#ff6aa0');
        if (t > d.fine || !s.vivo) { scena.remove(d.g); scena.remove(d.area); droni.splice(i, 1); }
      }
      for (let i = casse.length - 1; i >= 0; i--) {
        const c = casse[i]; c.t += dt;
        if (!c.aperta) {
          const y = Math.max(c.y, 45 - c.t * c.t * 14); c.g.position.y = y; c.g.rotation.y += dt * 2;
          if (y <= c.y) { c.aperta = true; A.esplosioneFinta(c.x, c.y, c.z); const liv = Math.min(3, (c.s.scudoLiv || 0) + 1);
            A.lasciaOggetti(c.x, c.z, c.y, [{ tipo: 'cella' }, { tipo: 'cella' }, { tipo: 'kit' }, { tipo: 'kit' }, { tipo: 'scudo', liv }]); }
        }
        if (t > c.fine) { scena.remove(c.g); casse.splice(i, 1); }
      }
      for (let i = piogge.length - 1; i >= 0; i--) {
        const p = piogge[i]; p.t += dt;
        p.punti.forEach((q, j) => { if (q.fatto || p.t < q.t) return; q.fatto = true; const y = RG.suolo(A.lista, q.x, q.z, 30); A.fx.scia(q.x + 6, 70, q.z - 4, q.x, y, q.z, true, [1, 0.45, 0.2]); A.esplodi(q.x, y, q.z, N.pioggia.raggio, N.pioggia.danno, p.s, 'pioggia', true); scena.remove(p.avvisi[j]); });
        p.avvisi.forEach((m, j) => { if (!p.punti[j].fatto) m.material.opacity = 0.45 + Math.sin(t * 14) * 0.3; });
        if (p.punti.every(q => q.fatto)) piogge.splice(i, 1);
      }
      for (let i = onde.length - 1; i >= 0; i--) { const o = onde[i]; o.t += dt; const k = o.t / 0.9; o.g.scale.setScalar(Math.max(0.5, o.r * Math.min(1, k))); o.g.material.opacity = 0.85 * (1 - k); if (k >= 1) { scena.remove(o.g); onde.splice(i, 1); } }
      // Velo: chi lo usa diventa un'ombra trasparente
      ss.forEach(s => {
        let f = fantasmi.get(s);
        if (s.velo > 0 && s.vivo && !s.io) {
          if (!f) { f = new T.Mesh(geo(new T.CapsuleGeometry ? new T.CapsuleGeometry(0.32, 1.0, 4, 10) : new T.CylinderGeometry(0.32, 0.32, 1.6, 10)), new T.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false })); mio.push(f.material); scena.add(f); fantasmi.set(s, f); }
          f.visible = true; f.position.set(s.x, s.y + 0.85, s.z); f.material.opacity = 0.08 + Math.random() * 0.06;
        } else if (f) f.visible = false;
      });
      hud(dt);
    }

    /* ---------- a schermo ---------- */
    let tHud = 0, ultTat = '', ultFin = '';
    function hud(dt) {
      const me = io(), t = tG();
      if (ui.gruppo._dura) { if (!ui.gruppo._fine) ui.gruppo._fine = t + ui.gruppo._dura; else if (t > ui.gruppo._fine) { ui.gruppo._dura = 0; ui.gruppo.style.display = 'none'; } }
      // segnalazioni e nemici segnati
      for (let i = segni.length - 1; i >= 0; i--) { const g = segni[i]; if (t > g.fine || (g.e && !g.e.vivo) || (g.ob && g.ob.preso)) { g.el.remove(); segni.splice(i, 1); } }
      segni.forEach(g => {
        if (g.e) { g.x = g.e.x; g.y = g.e.y + 2.2; g.z = g.e.z; }
        const p = schermo(g.x, g.y, g.z); if (!p || !me) { g.el.style.display = 'none'; return; }
        g.el.style.display = ''; g.el.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)';
        const d = Math.round(Math.hypot(g.x - me.x, g.z - me.z)) + ' m'; if (g.sm._d !== d) { g.sm._d = d; g.sm.textContent = d; }
      });
      // nemici segnati dalla mia squadra: un rombo rosso sopra la testa (anche dietro i muri)
      if (me) {
        const vis = sol().filter(e => e.vivo && A.nemici(me, e) && segnatoPer(e, me.team));
        while (ui.seg.querySelectorAll('.segnato').length > vis.length) ui.seg.querySelector('.segnato').remove();
        while (ui.seg.querySelectorAll('.segnato').length < vis.length) { const d = document.createElement('div'); d.className = 'segnato'; d.innerHTML = '<i></i>'; ui.seg.appendChild(d); }
        const els = ui.seg.querySelectorAll('.segnato');
        vis.forEach((e, k) => { const p = schermo(e.x, e.y + 2.15, e.z), d = els[k]; if (!p) { d.style.display = 'none'; return; } d.style.display = ''; d.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)'; });
      }
      // numeri di danno: salgono e svaniscono
      for (let i = numeri.length - 1; i >= 0; i--) {
        const q = numeri[i]; q.t += dt; const p = schermo(q.v.x, q.y0, q.v.z);
        if (q.t > 0.95 || !p) { if (q.t > 0.95) { q.el.remove(); numeri.splice(i, 1); } else q.el.style.opacity = 0; continue; }
        q.el.style.opacity = q.t < 0.6 ? 1 : 1 - (q.t - 0.6) / 0.35; q.el.style.transform = 'translate(' + Math.round(p.x + q.ox) + 'px,' + Math.round(p.y - 18 - q.t * 46) + 'px) translate(-50%,-50%) scale(' + (q.t < 0.08 ? 1.35 : 1) + ')';
      }
      // barra del nemico colpito
      if (barra && (barra.t -= dt) > 0 && barra.v.vivo) {
        const v = barra.v, p = schermo(v.x, v.y + (v.alt || 1.8) + 0.55, v.z);
        if (p) {
          ui.bar.style.display = 'block'; ui.bar.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)';
          const segs = Math.round((v.scudoMax || 0) / 25), pieni = (v.scudo || 0) / 25, col = (NV.LIVELLI_B[v.scudoLiv || 0] || {}).colore || '#fff', k = segs + '|' + Math.ceil(pieni * 4) + '|' + Math.round(v.hp) + '|' + col;
          if (ui.bar._k !== k) {
            ui.bar._k = k; let h = ''; for (let i = 0; i < segs; i++) h += '<i style="' + (i < pieni ? 'background:' + col + ';opacity:' + (i + 1 <= pieni ? 1 : 0.55) : '') + '"></i>';
            ui.bar.querySelector('.sc').innerHTML = h; ui.bar.querySelector('.vi u').style.width = clamp(v.hp, 0, 100) + '%'; ui.bar.querySelector('em').textContent = v.nome || '';
          }
        } else ui.bar.style.display = 'none';
      } else { barra = null; ui.bar.style.display = 'none'; }
      if (tRotto > 0 && (tRotto -= dt) <= 0) ui.rotto.classList.remove('on');
      // le mie cure, il velo, la nube intorno a me
      if (me) {
        const c = me.cura; if (c) { ui.cura.style.display = 'block'; const tt = (c.tipo === 'cella' ? 'Cella' : 'Kit medico') + ' · ' + Math.max(0, c.T - c.t).toFixed(1) + ' s'; if (ui.cura._t !== tt) { ui.cura._t = tt; ui.cura.querySelector('span').textContent = tt; } ui.cura.querySelector('u').style.width = Math.round(c.t / c.T * 100) + '%'; } else ui.cura.style.display = 'none';
        ui.velo.style.opacity = me.velo > 0 ? 1 : 0;
        const cam = A.cam(), dentro = cam && nubi.some(n => n.attiva && Math.hypot(cam.position.x - n.x, cam.position.y - n.y, cam.position.z - n.z) < n.r * 0.8);
        ui.nube.style.opacity = dentro ? 1 : 0;
      }
      // pannello abilita' (PC) e tasti a schermo (telefono)
      if ((tHud -= dt) > 0 || !me || !me.classe_n) return; tHud = 0.1;
      const c = NK.classe(me.classe_n), tat = Math.ceil(me.cdT || 0), fin = Math.floor((me.carica || 0) * 100);
      const kT = tat + '|' + c.id, kF = fin + '|' + c.id;
      if (ultTat !== kT) { ultTat = kT; ui.tat.style.setProperty('--c', c.colore); ui.tat.style.setProperty('--k', Math.round((me.cdT || 0) / c.tattica.cd * 100) + '%'); ui.tat.querySelector('b').textContent = tat > 0 ? tat : ''; ui.tat.classList.toggle('pronta', tat <= 0); ui.tat.classList.toggle('attesa', tat > 0); }
      if (ultFin !== kF) { ultFin = kF; ui.fin.style.setProperty('--c', c.colore); ui.fin.style.setProperty('--k', (100 - fin) + '%'); ui.fin.querySelector('b').textContent = fin < 100 ? fin + '%' : ''; ui.fin.classList.toggle('pronta', fin >= 100); ui.fin.classList.toggle('attesa', fin < 100); }
      const z = NV.zaino(me); if (ui.zc._n !== z.cella) { ui.zc._n = z.cella; ui.zc.textContent = z.cella; } if (ui.zk._n !== z.kit) { ui.zk._n = z.kit; ui.zk.textContent = z.kit; }
      if (A.C) A.C.hud({ abilita: { attesa: (me.cdT || 0) / c.tattica.cd }, ultimate: { attesa: 1 - (me.carica || 0) }, cura: { attesa: me.cura ? 1 - me.cura.t / me.cura.T : 0, n: z.cella + z.kit } });
    }
    // le icone giuste sui tasti e nel pannello (una volta, quando si sa la classe)
    function icone(me) {
      if (!me || !me.classe_n) return; const c = NK.classe(me.classe_n);
      ui.tat.insertAdjacentHTML('afterbegin', ''); ui.tat.querySelectorAll('svg').forEach(x => x.remove()); ui.tat.insertAdjacentHTML('beforeend', NK.svg(c.tattica.id));
      ui.fin.querySelectorAll('svg').forEach(x => x.remove()); ui.fin.insertAdjacentHTML('beforeend', NK.svg(c.finale.id));
      ['abilita', 'ultimate'].forEach(k => { const b = A.tasto(k); if (!b) return; const s = b.querySelector('svg'); if (s) s.outerHTML = NK.svg(k === 'abilita' ? c.tattica.id : c.finale.id); b.style.borderColor = c.colore; b.style.color = c.colore; });
      ultTat = ultFin = '';
    }
    // all'inizio: la mia squadra, chi e' e cosa fa (come la presentazione prima del lancio)
    function presenta(me, dura) {
      if (!me) return; const sq = sol().filter(s => s.team === me.team);
      ui.gruppo.innerHTML = sq.map(s => { const c = NK.classe(s.classe_n); return '<div style="--c:' + c.colore + '">' + NK.svg(c.id) + '<small>' + esc(c.ruolo) + '</small><b>' + esc(s.io ? 'Tu' : s.nome) + '</b><em>' + esc(c.nome) + '</em></div>'; }).join('');
      ui.gruppo.style.display = 'flex'; ui.gruppo._dura = dura || 5; ui.gruppo._fine = 0;   // si nasconde col tempo di gioco (in pausa resta)
    }

    function libera() {
      [muri.map(m => m.g), muri.map(m => m.base), cupole.map(c => c.g), nubi.map(n => n.pt), rampe.map(r => r.g), droni.map(d => d.g), droni.map(d => d.area), casse.map(c => c.g), onde.map(o => o.g), [...fantasmi.values()]].flat().forEach(o => scena.remove(o));
      piogge.forEach(p => p.avvisi.forEach(m => scena.remove(m)));
      rampe.forEach(r => { const k = mp.pads.indexOf(r.p); if (k >= 0) mp.pads.splice(k, 1); });
      mio.forEach(x => x.dispose && x.dispose()); el.remove();
    }
    return { usa, agg, blocca, nascosto, danno, colpo, ping, metaPing, avvista, icone, presenta, libera, segnatoPer, _stato: () => ({ muri, cupole, nubi, rampe, droni, casse, piogge, segni, numeri }) };
  }

  B.NovaAbilita = { crea };
})();
