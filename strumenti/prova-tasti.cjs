/* Prova nel browser vero dei tasti spostabili (src/borgo/tasti-spostabili.js) + foto.
   node strumenti/prova-tasti.cjs [cartella-foto]
   Telefono finto (touch) con Chromium di Playwright: piazza dal Profilo, trascina, grandezza, Fatto, ricarica la pagina
   (resta salvato), Ripristina; poi go-kart, nascondino e corsa in barca dal loro menu, anche col telefono in verticale
   (l'app ruotata di 90 gradi: il tasto deve seguire il dito). Esce con 1 se qualcosa non va. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..'), OUT = process.argv[2] ? path.resolve(process.argv[2]) : '';
const TIPI = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml' };
const pausa = ms => new Promise(r => setTimeout(r, ms));
let nok = 0, nko = 0; const prova = (v, m) => { if (v) { nok++; console.log('  ok  ' + m); } else { nko++; console.log('  NO  ' + m); } };
const foto = async (page, n) => { if (OUT) await page.screenshot({ path: path.join(OUT, n + '.png') }); };

async function apri(ctx, errori) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errori.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/net::|ERR_|Failed to load/.test(m.text())) errori.push(m.text()); });
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'borgo.test') return route.abort();
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    const f = path.join(REPO, p);
    if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TIPI[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.goto('http://borgo.test/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.B3 && window.B3.app, null, { timeout: 120000 });
  await pausa(800);
  if (await page.$('#btn-entra:visible')) {
    const b = await page.$('#inizio-editor .corpo-ed button'); if (b) await b.click();
    await page.fill('#nick', 'Prova_A'); await page.click('#btn-entra'); await pausa(1500);
  }
  await page.evaluate(() => { const t = document.querySelector('#tut'); if (t) t.remove(); B3.app.entraStanza('piazza'); B3.app.atmosfera && B3.app.atmosfera('notte'); });
  await pausa(4000);
  return page;
}
const centro = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height] : null; }, sel);
// trascina la maniglia del tasto k nell'editor di (dx, dy) pixel dello schermo
async function trascina(page, k, dx, dy) {
  const c = await centro(page, '#tasti-mod .tm-t[data-k="' + k + '"]'); if (!c) return false;
  await page.mouse.move(c[0], c[1]); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(c[0] + dx * i / 8, c[1] + dy * i / 8); await pausa(20); }
  await page.mouse.up(); await pausa(100); return true;
}
const vicino = (a, b, t = 3) => Math.abs(a - b) <= t;

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(); const errori = [];
  const tel = (w, h) => browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: OUT ? 2 : 1, isMobile: true, hasTouch: true });

  /* ---------- piazza, telefono in verticale ---------- */
  let ctx = await tel(390, 844);
  await ctx.addInitScript(() => { try { localStorage.setItem('borg_tutorial_v2', '1'); } catch (e) { } });
  let page = await apri(ctx, errori);
  await foto(page, '01-piazza-prima');
  await page.click('[data-vai="profilo"]'); await pausa(600);
  await page.evaluate(() => document.querySelector('#btn-impostazioni').scrollIntoView());
  await foto(page, '02-profilo-pulsante');
  await page.click('#btn-impostazioni'); await pausa(500);
  prova(await page.evaluate(() => B3.Impostazioni.aperto()), 'dal Profilo si aprono le Impostazioni');
  await foto(page, '02b-impostazioni-telefono');
  await page.click('#impostazioni [data-sposta="piazza"]'); await pausa(500);
  prova(await page.evaluate(() => B3.Tasti.aperto() === 'piazza' && !!document.querySelector('#tasti-mod')), 'piazza: dalle Impostazioni si apre l\'editor');
  prova(await page.evaluate(() => !document.querySelector('.pagina:not([hidden])')), 'piazza: il Profilo si chiude e si vede il mondo');
  const n = await page.$$eval('#tasti-mod .tm-t', l => l.map(e => e.dataset.k));
  prova(['joy', 'contesto', 'musica', 'emote', 'casa', 'mappa'].every(k => n.includes(k)), 'piazza: si possono prendere joystick, Azione, Casa e i tasti a sinistra (' + n.join(', ') + ')');
  await foto(page, '03-piazza-editor');
  const j0 = await centro(page, '#joy');
  await trascina(page, 'joy', -170, -120);
  const j1 = await centro(page, '#joy');
  prova(vicino(j1[0] - j0[0], -170) && vicino(j1[1] - j0[1], -120), 'piazza: il joystick segue il dito');
  await trascina(page, 'emote', 250, 300);
  await page.$eval('#tasti-mod .tm-s', r => { r.value = 150; r.dispatchEvent(new Event('input')); });
  await page.$eval('#tasti-mod .tm-o', r => { r.value = 50; r.dispatchEvent(new Event('input')); });
  prova(await page.evaluate(() => document.querySelector('#btn-emote').style.filter === 'opacity(0.5)'), 'piazza: il cursore Visibile rende il tasto trasparente');
  await trascina(page, 'mappa', -150, 250);
  const mp = await centro(page, '#minimappa-box');
  prova(mp && mp[1] > 250, 'piazza: anche la minimappa si sposta');
  const em = await centro(page, '#btn-emote');
  prova(em[2] > 50, 'piazza: il cursore ingrandisce il tasto scelto (Emote ' + Math.round(em[2]) + ' px)');
  await trascina(page, 'contesto', 2000, 0);
  const cx = await page.evaluate(() => { const r = document.querySelector('#btn-contesto').getBoundingClientRect(); return r.right; });
  prova(cx <= 390, 'piazza: un tasto spinto oltre il bordo resta dentro lo schermo');
  await foto(page, '04-piazza-spostati');
  await page.click('#tasti-mod .tm-ok'); await pausa(300);
  prova(await page.evaluate(() => !B3.Tasti.aperto() && !document.querySelector('#tasti-mod') && document.querySelector('#btn-contesto').hidden), 'piazza: Fatto chiude l\'editor e il finto tasto Azione sparisce');
  await page.click('#btn-emote'); await pausa(300);
  const me = await page.evaluate(() => { const a = document.querySelector('#btn-emote').getBoundingClientRect(), m = document.querySelector('#menu-emote').getBoundingClientRect(); return { a: [a.left, a.top, a.right, a.bottom], m: [m.left, m.top, m.right, m.bottom], W: innerWidth, H: innerHeight }; });
  prova(me.m[2] > me.m[0] && me.m[0] >= 0 && me.m[1] >= 0 && me.m[2] <= me.W && me.m[3] <= me.H && !(me.m[0] < me.a[2] && me.m[2] > me.a[0] && me.m[1] < me.a[3] && me.m[3] > me.a[1]) && Math.min(Math.abs(me.m[0] - me.a[2]), Math.abs(me.a[0] - me.m[2])) < 70, 'piazza: il menu delle emote si apre accanto al tasto spostato, dentro lo schermo');
  await page.click('#btn-emote'); await pausa(200);
  await foto(page, '05-piazza-dopo');
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.B3 && window.B3.app); await pausa(800);
  page.close && null;
  await page.evaluate(() => { const b = document.querySelector('#btn-entra'); if (b && b.offsetParent) { document.querySelector('#nick').value = 'Prova_A'; b.click(); } });
  await pausa(1500); await page.evaluate(() => { const t = document.querySelector('#tut'); if (t) t.remove(); B3.app.entraStanza('piazza'); }); await pausa(2500);
  const j2 = await centro(page, '#joy');
  prova(j2 && vicino(j2[0], j1[0], 4) && vicino(j2[1], j1[1], 4), 'piazza: ricaricando la pagina i tasti restano dove li hai messi');
  await page.evaluate(() => B3.Tasti.modifica('piazza')); await pausa(400);
  await page.click('#tasti-mod .tm-rip'); await pausa(200); await page.click('#tasti-mod .tm-ok'); await pausa(300);
  const j3 = await centro(page, '#joy');
  prova(vicino(j3[0], j0[0], 4) && vicino(j3[1], j0[1], 4) && !B3Salvati(await page.evaluate(() => B3.Tasti.salvati()), 'piazza|v'), 'piazza: Ripristina rimette tutto come prima');
  // anteprima del go-kart dalle Impostazioni, senza aprire il gioco
  await page.evaluate(() => B3.Impostazioni.apri()); await pausa(300);
  await page.click('#impostazioni [data-sposta="kart"]'); await pausa(900);
  prova(await page.evaluate(() => B3.Tasti.aperto() === 'kart' && !B3.Kart.attivo && !!document.querySelector('#tasti-fondo')), 'anteprima go-kart: si apre senza far partire il gioco, su un fondo d\'esempio');
  const tk = await page.$$eval('#tasti-mod .tm-t', l => l.map(e => e.dataset.k));
  prova(['gas', 'fr', 'sx', 'dx', 'mappa'].every(k => tk.includes(k)), 'anteprima go-kart: tasti e minimappa come in gioco (' + tk.join(', ') + ')');
  prova(await page.evaluate(() => B3.rot.on), 'anteprima go-kart: in orizzontale come in gioco');
  const g0 = await centro(page, '#k-bt [data-b=gas]');
  await trascina(page, 'gas', 0, -180);
  await page.$eval('#tasti-mod .tm-s', r => { r.value = 70; r.dispatchEvent(new Event('input')); });
  const g1 = await centro(page, '#k-bt [data-b=gas]');
  await foto(page, '07-anteprima-kart');
  await page.click('#tasti-mod .tm-ok'); await pausa(500);
  prova(await page.evaluate(() => !document.body.classList.contains('kart-attivo') && !document.querySelector('#tasti-fondo') && !B3.rot.on), 'anteprima go-kart: Fatto torna alla piazza com\'era');
  await page.evaluate(() => B3.Kart.avvia()); await pausa(3000);
  await page.evaluate(() => document.querySelector('#kart-hud').classList.remove('scelta')); await pausa(100);   // in gara
  const g2 = await centro(page, '#k-bt [data-b=gas]');
  prova(g2 && vicino(g2[0], g1[0], 4) && vicino(g2[1], g1[1], 4) && g1[2] < g0[2], 'go-kart vero: il tasto Gas e\' dove e grande come nell\'anteprima');
  await page.evaluate(() => B3.Kart.esci()); await pausa(800);
  // anteprima sparatutto
  await page.evaluate(() => B3.Impostazioni.apri()); await pausa(300);
  await page.click('#impostazioni [data-sposta="fps"]'); await pausa(700);
  prova(await page.evaluate(() => !!document.querySelector('#tasti-fondo .cf.modifica')), 'anteprima sparatutto: tasti di Cripta/Fronte/Paintball da spostare');
  await foto(page, '08-anteprima-sparatutto');
  await page.click('.cf-barra [data-a=ok]'); await pausa(400);
  prova(await page.evaluate(() => !document.querySelector('#tasti-fondo')), 'anteprima sparatutto: Fatto la chiude');
  // pesca al laghetto: il pannello si sposta tutto insieme
  await page.evaluate(() => B3.Pesca.inizia(0)); await pausa(1500);
  const bp = await page.$('#pesca-pan .pesca-tasti');
  prova(!!bp && await bp.isVisible(), 'pesca: nel pannello c\'e\' il tasto per spostarlo');
  if (bp) {
    await bp.click(); await pausa(400);
    const p0 = await centro(page, '#pesca-pan'); await trascina(page, 'pan', 60, -250); const p1 = await centro(page, '#pesca-pan');
    prova(vicino(p1[0] - p0[0], 60) && vicino(p1[1] - p0[1], -250), 'pesca: il pannello segue il dito');
    await foto(page, '06-pesca-editor');
    await page.click('#tasti-mod .tm-ok'); await pausa(200);
  }
  await page.evaluate(() => B3.Pesca.fine()); await pausa(300);
  await ctx.close();

  /* ---------- minigiochi, telefono in orizzontale ---------- */
  ctx = await tel(844, 390);
  await ctx.addInitScript(() => { try { localStorage.setItem('borg_tutorial_v2', '1'); } catch (e) { } });
  page = await apri(ctx, errori);
  for (const [G, id, btn, k, menuCls] of [['Kart', 'kart', '.k-tasti', 'gas', 'scelta'], ['Nascondino', 'nascondino', '.nc-tasti', 'az', 'scelta'], ['Barca', 'barca', '#bc-menu .tasti-btn', 'tb', 'menu']]) {
    await page.evaluate(g => B3[g].avvia(), G); await pausa(4500);
    const hud = { kart: '#kart-hud', nascondino: '#nc-hud', barca: '#bc-hud' }[id];
    const b = await page.$(btn);
    prova(!!b && await b.isVisible(), id + ': nel menu c\'e\' "Sposta i tasti"');
    if (!b) continue;
    await foto(page, '1' + ['kart', 'nascondino', 'barca'].indexOf(id) + '-' + id + '-menu');
    await b.click(); await pausa(500);
    const tasti = await page.$$eval('#tasti-mod .tm-t', l => l.map(e => e.dataset.k));
    prova(B3ok(tasti, k), id + ': l\'editor mostra i tasti del gioco (' + tasti.join(', ') + ')');
    const a = await centro(page, '#tasti-mod .tm-t[data-k="' + k + '"]');
    await trascina(page, k, -260, -60);
    const c = await centro(page, '#tasti-mod .tm-t[data-k="' + k + '"]');
    prova(a && c && vicino(c[0] - a[0], -260) && vicino(c[1] - a[1], -60), id + ': il tasto segue il dito');
    prova(await page.evaluate(k => { const a = document.querySelector('#tasti-mod .tm-t[data-k="' + k + '"]').getBoundingClientRect(), b = document.querySelector('#tasti-mod .tm-barra').getBoundingClientRect(); return !(a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top); }, k), id + ': la barra si sposta e non copre il tasto scelto');
    await foto(page, '1' + ['kart', 'nascondino', 'barca'].indexOf(id) + '-' + id + '-editor');
    await page.click('#tasti-mod .tm-ok'); await pausa(300);
    prova(await page.evaluate(([h, m]) => document.querySelector(h).classList.contains(m), [hud, menuCls]), id + ': chiuso l\'editor torna il menu del gioco');
    prova(B3Salvati(await page.evaluate(() => B3.Tasti.salvati()), id + '|o'), id + ': salvato per questo gioco in orizzontale');
    await page.evaluate(g => B3[g].esci(), G); await pausa(1200);
  }
  await ctx.close();

  /* ---------- go-kart col telefono in verticale: l'app e' ruotata ---------- */
  ctx = await tel(390, 844);
  await ctx.addInitScript(() => { try { localStorage.setItem('borg_tutorial_v2', '1'); } catch (e) { } });
  page = await apri(ctx, errori);
  await page.evaluate(() => B3.Kart.avvia()); await pausa(4500);
  prova(await page.evaluate(() => B3.rot && B3.rot.on), 'kart in verticale: l\'app e\' ruotata');
  await page.click('.k-tasti'); await pausa(500);
  const r0 = await centro(page, '#k-bt [data-b=gas]');
  await trascina(page, 'gas', 80, -200);
  const r1 = await centro(page, '#k-bt [data-b=gas]');
  prova(vicino(r1[0] - r0[0], 80) && vicino(r1[1] - r0[1], -200), 'kart in verticale: anche con l\'app ruotata il tasto segue il dito');
  await foto(page, '20-kart-ruotato-editor');
  await page.click('#tasti-mod .tm-ok'); await pausa(300);
  await ctx.close();

  /* ---------- computer: tastiera, chat, schermo intero ---------- */
  ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('borg_tutorial_v2', '1'); localStorage.setItem('theborg.regole.v1', '1'); } catch (e) { } });
  page = await apri(ctx, errori);
  await page.evaluate(() => { B3.app.renderer.render = () => { }; });
  await page.evaluate(() => B3.Impostazioni.apri({ profilo: 'piazza' })); await pausa(300);
  await foto(page, '30-pc-impostazioni');
  await page.click('#impostazioni kbd[data-az="su"]'); await page.keyboard.press('i'); await pausa(200);
  prova(await page.evaluate(() => B3.Tastiera.tasto('piazza', 'su') === 'i'), 'PC: Avanti spostato sulla I');
  await page.click('#impostazioni kbd[data-az="giu"]'); await page.keyboard.press('i'); await pausa(200);
  prova(await page.evaluate(() => B3.Tastiera.tasto('piazza', 'giu') === 'i' && B3.Tastiera.tasto('piazza', 'su') === 's'), 'PC: la I su Indietro scambia i due tasti');
  prova(/scambiati/.test(await page.$eval('#impostazioni .im-avviso', e => e.textContent)), 'PC: un avviso dice che si sono scambiati');
  await foto(page, '31-pc-tastiera-cambiata');
  await page.click('#impostazioni #im-rip-tast'); await pausa(200);
  await page.click('#impostazioni kbd[data-az="su"]'); await page.keyboard.press('i'); await pausa(200);
  await page.click('#impostazioni .im-x'); await pausa(300);
  const pos = () => page.evaluate(() => [B3.app.io.x, B3.app.io.z]);
  const tieni = async (k, ms) => { await page.keyboard.down(k); await pausa(ms); await page.keyboard.up(k); await pausa(200); };
  let a0 = await pos(); await tieni('i', 900); let a1 = await pos();
  prova(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) > 0.5, 'PC: tenendo I l\'avatar cammina');
  a0 = await pos(); await tieni('w', 900); a1 = await pos();
  prova(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) < 0.05, 'PC: W non fa piu\' camminare');
  // chat
  await page.evaluate(() => { const c = document.querySelector('#chat'); if (c) { c.hidden = false; c.classList.remove('compatta'); } });
  await page.focus('#chat-input'); await pausa(100);
  a0 = await pos(); const az0 = await page.evaluate(() => B3.app.C.azT);
  await page.keyboard.type('ciao a tutti qe', { delay: 30 }); await tieni('i', 600); await tieni('a', 400); await tieni('q', 100);
  a1 = await pos(); const az1 = await page.evaluate(() => B3.app.C.azT);
  prova(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) < 0.05 && az0 === az1, 'PC: scrivendo in chat l\'avatar non si muove e la visuale non gira');
  prova((await page.$eval('#chat-input', e => e.value)).startsWith('ciao a tutti qe'), 'PC: in chat le lettere si scrivono normalmente');
  await page.evaluate(() => { const i = document.querySelector('#chat-input'); i.value = ''; i.blur(); const r = document.querySelector('#regole'); if (r) r.hidden = true; });
  await page.keyboard.down('i'); await pausa(300); await page.focus('#chat-input'); await pausa(400);
  a0 = await pos(); await pausa(600); a1 = await pos(); await page.keyboard.up('i');
  prova(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) < 0.05, 'PC: tenendo premuto un tasto e aprendo la chat l\'avatar si ferma');
  await page.evaluate(() => document.querySelector('#chat-input').blur());
  // schermo intero
  prova(await page.evaluate(() => B3.SchermoIntero.possibile() && B3.SchermoIntero.cambia(true) !== false), 'PC: schermo intero si chiede senza errori');
  // pulsante del gioco sul PC
  await page.evaluate(() => B3.Kart.avvia()); await pausa(3000);
  const tx = await page.$eval('.k-tasti', e => e.textContent);
  await page.click('.k-tasti'); await pausa(400);
  prova(tx.includes('Tasti') && await page.evaluate(() => B3.Impostazioni.aperto() && document.querySelector('#impostazioni [data-tab=kart].on') !== null), 'PC: nel go-kart "Tasti" apre le Impostazioni sul go-kart');
  await foto(page, '32-pc-kart-impostazioni');
  await page.click('#impostazioni [data-sposta="kart"]'); await pausa(600);
  prova(await page.evaluate(() => document.querySelectorAll('#tasti-mod .tm-t').length >= 5), 'PC: anche dal computer si vedono e si spostano i tasti del telefono');
  await page.click('#tasti-mod .tm-ok'); await pausa(300);
  await page.evaluate(() => B3.Kart.esci()); await ctx.close();

  const err = [...new Set(errori)];
  prova(!err.length, 'nessun errore nella pagina' + (err.length ? ':\n' + err.slice(0, 8).join('\n') : ''));
  console.log('\n' + nok + ' ok, ' + nko + ' NO');
  await browser.close();
  process.exit(nko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

function B3Salvati(d, k) { return !!(d && d[k] && Object.keys(d[k]).length); }
function B3ok(l, k) { return l.includes(k) && l.includes('esci'); }
