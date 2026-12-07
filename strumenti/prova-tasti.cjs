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
  await page.evaluate(() => document.querySelector('#btn-sposta-tasti').scrollIntoView());
  await foto(page, '02-profilo-pulsante');
  await page.click('#btn-sposta-tasti'); await pausa(500);
  prova(await page.evaluate(() => B3.Tasti.aperto() === 'piazza' && !!document.querySelector('#tasti-mod')), 'piazza: dal Profilo si apre l\'editor');
  prova(await page.evaluate(() => !document.querySelector('.pagina:not([hidden])')), 'piazza: il Profilo si chiude e si vede il mondo');
  const n = await page.$$eval('#tasti-mod .tm-t', l => l.map(e => e.dataset.k));
  prova(['joy', 'contesto', 'musica', 'emote', 'casa'].every(k => n.includes(k)), 'piazza: si possono prendere joystick, Azione, Casa e i tasti a sinistra (' + n.join(', ') + ')');
  await foto(page, '03-piazza-editor');
  const j0 = await centro(page, '#joy');
  await trascina(page, 'joy', -170, -120);
  const j1 = await centro(page, '#joy');
  prova(vicino(j1[0] - j0[0], -170) && vicino(j1[1] - j0[1], -120), 'piazza: il joystick segue il dito');
  await trascina(page, 'emote', 250, 300);
  await page.$eval('#tasti-mod input[type=range]', r => { r.value = 150; r.dispatchEvent(new Event('input')); });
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
  await page.click('[data-vai="profilo"]'); await pausa(400); await page.click('#btn-sposta-tasti'); await pausa(400);
  await page.click('#tasti-mod .tm-rip'); await pausa(200); await page.click('#tasti-mod .tm-ok'); await pausa(300);
  const j3 = await centro(page, '#joy');
  prova(vicino(j3[0], j0[0], 4) && vicino(j3[1], j0[1], 4) && !B3Salvati(await page.evaluate(() => B3.Tasti.salvati()), 'piazza|v'), 'piazza: Ripristina rimette tutto come prima');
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

  const err = [...new Set(errori)];
  prova(!err.length, 'nessun errore nella pagina' + (err.length ? ':\n' + err.slice(0, 8).join('\n') : ''));
  console.log('\n' + nok + ' ok, ' + nko + ' NO');
  await browser.close();
  process.exit(nko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

function B3Salvati(d, k) { return !!(d && d[k] && Object.keys(d[k]).length); }
function B3ok(l, k) { return l.includes(k) && l.includes('esci'); }
