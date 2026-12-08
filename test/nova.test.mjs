// Prove di Zona Nova, il battle royale futuristico (src/minigiochi/fronte/nova.js sopra regole.js del Fronte):
// mappa Colonia Nova, pedane, teleferiche, bottino, anello che si stringe, nave, squadre, scudi, armi originali, premio.
//   node test/nova.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const ctx = { window: {}, Math, JSON, console, Uint8Array, Float32Array, Int32Array, WeakMap, Infinity };
vm.runInNewContext(readFileSync(new URL('../src/minigiochi/fronte/regole.js', import.meta.url), 'utf8'), ctx);
const RG = ctx.window.B3.FronteRegole, ARMI0 = Object.keys(RG.ARMI).length, BOTT0 = JSON.stringify(RG.ARMI_BOTTINO || null);
vm.runInNewContext(readFileSync(new URL('../src/minigiochi/fronte/nova.js', import.meta.url), 'utf8'), ctx);
const NV = ctx.window.B3.FronteNova;
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.equal(JSON.stringify(a), JSON.stringify(b), m); n++; };

// --- armi: 8 principali + 2 pistole, nomi inventati, tutte diverse, non cambiano il Fronte ---
eq(NV.PRIMARIE.length, 8, '8 armi principali'); eq(NV.SECONDARIE.length, 2, '2 pistole');
eq(Object.keys(RG.ARMI).length, ARMI0 + 10, 'le armi di Zona Nova si aggiungono a quelle del Fronte');
eq(JSON.stringify(RG.ARMI_BOTTINO || null), BOTT0, 'il bottino di Ultima Luce resta com\'era');
ok(RG.MODALITA.nova && !RG.ORDINE.includes('nova'), 'Zona Nova non compare tra le modalita\' del Fronte');
// niente nomi di altri giochi (armi, personaggi, mappe)
const VIETATI = /r-?301|r-?99|flatline|hemlok|havoc|devotion|spitfire|l-star|wingman|mozambique|p2020|re-45|kraber|longbow|sentinel|triple take|charge rifle|peacekeeper|mastiff|eva-?8|prowler|alternator|volt|car smg|rampage|nemesis|bocek|g7|scout|apex|legend|wraith|bangalore|lifeline|pathfinder|bloodhound|gibraltar|caustic|mirage|octane|kings canyon|olympus|world'?s edge|storm point|m4a1|akm|ak-?47|call of duty|destiny/i;
NV.TUTTE.forEach(id => {
  const a = RG.ARMI[id]; ok(a && a.nova && a.nome && !VIETATI.test(a.nome) && !VIETATI.test(a.tipo), id + ': nome originale');
  ok(a.cap > 0 && a.cd > 0 && a.tRic > 0 && a.scheda && a.scheda.colpi === a.cap, id + ': caricatore, cadenza, ricarica e scheda');
  ok(RG.danno(id, 1, false) >= RG.danno(id, 500, false) && RG.danno(id, 5, true) > RG.danno(id, 5, false) && RG.danno(id, 5, false, 3) > RG.danno(id, 5, false, 0), id + ': danno sensato');
  const st = RG.statistiche(id); ['danno', 'gittata', 'cadenza', 'precisione', 'mobilita', 'controllo'].forEach(k => ok(st[k] >= 0 && st[k] <= 100, id + ': barra ' + k));
});
eq(new Set(NV.TUTTE.map(id => JSON.stringify(RG.statistiche(id)))).size, 10, 'ogni arma ha statistiche diverse');
eq(new Set(NV.TUTTE.map(id => RG.ARMI[id].nome)).size, 10, 'ogni arma ha un nome diverso');
const ttk = (k, d) => (RG.colpiPer(NV.ID(k), d) - 1) * RG.ARMI[NV.ID(k)].cd;
ok(ttk('sciame', 2) < ttk('lancia', 2) && ttk('sciame', 45) > ttk('lancia', 45), 'mitraglietta vince da vicino, fucile da lontano');
ok(ttk('maglio', 2) > ttk('lancia', 2), 'la mitragliatrice pesante non batte il fucile da vicino');
ok(RG.colpiPer(NV.ID('frattura'), 1) === 2 && RG.colpiPer(NV.ID('frattura'), 30) === Infinity, 'il fucile al plasma: due colpi pieni da vicino, niente da lontano');
ok(RG.danno(NV.ID('rotaia'), 60, false) >= 100, 'il fucile a rotaia spegne uno senza scudo con un colpo');

// --- la mappa: tre semi diversi ---
for (const seme of [7, 20261207, 99991]) {
  const mp = NV.mappaNova(seme), L = RG.strutture(mp), A = mp.AX, tag = 'seme ' + seme + ': ';
  ok(mp.piani && mp.grande && L.length > 120, tag + 'colonia piena (' + L.length + ' pezzi)');
  ok(L.every(s => s.x0 >= -A && s.x1 <= A && s.z0 >= -A && s.z1 <= A), tag + 'tutto dentro i confini');
  const nZ = 1 + NV.NOVA.anelli.reduce((a, an) => a + an.n, 0); eq(mp.zone.length, nZ, tag + 'reattore e ' + (nZ - 1) + ' zone'); eq(new Set(mp.zone.map(z => z.nome)).size, nZ, tag + 'nomi delle zone diversi');
  ok(NV.POI.every(p => mp.zone.some(z => z.tipo === p.tipo)), tag + 'ogni tipo di zona c\'e\' almeno una volta');
  mp.zone.forEach((a, i) => mp.zone.forEach((b, j) => { if (i < j) ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 4, tag + a.nome + ' e ' + b.nome + ' non si toccano'); }));
  ok(mp.zone.every(z => Math.abs(z.x) + z.r < A - 2 && Math.abs(z.z) + z.r < A - 2), tag + 'zone dentro la colonia');
  // strade di servizio, navetta, rover e lampioni (grafica di dicembre 2026)
  eq(mp.strade.length, nZ - 1, tag + 'una strada verso ogni zona');
  const dStr = (x, z) => Math.min(...mp.strade.map(st => { const ex = st.b.x - st.a.x, ez = st.b.z - st.a.z, t = Math.max(0, Math.min(1, ((x - st.a.x) * ex + (z - st.a.z) * ez) / (ex * ex + ez * ez))); return Math.hypot(st.a.x + ex * t - x, st.a.z + ez * t - z) - st.w / 2; }));
  ok(L.filter(s => ['roccia', 'barriera', 'cassa_n', 'lampione', 'rover'].includes(s.tipo) && mp.zone.every(c => Math.hypot(c.x - s.x, c.z - s.z) > c.r)).every(s => dStr(s.x, s.z) > 0.3), tag + 'le strade restano libere fuori dalle zone');
  const guglie = L.filter(s => s.tipo === 'roccia' && s.r > 3.3 && s.h >= 7);
  ok(guglie.length >= 8 && guglie.every(s => mp.zone.every(c => Math.hypot(c.x - s.x, c.z - s.z) > c.r + 15) && dStr(s.x, s.z) > 5), tag + 'formazioni di roccia in campo aperto, lontane da zone e strade (' + guglie.length + ')');
  ok(L.filter(s => s.tipo === 'lampione').length >= 10, tag + 'lampioni lungo le strade');
  const nv = L.filter(s => s.tipo === 'navetta'); ok(nv.length <= mp.zone.filter(z => z.tipo === 'spazioporto').length && nv.every(s => s.h >= 4 && Math.max(s.w, s.d) === 12 && (s.verso % 2 === 0) === (s.d > s.w)), tag + 'navetta parcheggiata col muso lungo il suo ingombro');
  ok(mp.pads.length >= 8, tag + 'pedane (' + mp.pads.length + ')'); ok(mp.zip.length >= 6, tag + 'teleferiche (' + mp.zip.length + ')');
  mp.pads.forEach((p, i) => ok(RG.liberoIn(L, A, A, p.x, p.z, NV.NOVA.pedana.r, 0) && RG.suolo(L, p.x, p.z, 0.05) === 0, tag + 'pedana ' + i + ' libera a terra'));
  mp.zip.forEach((f, i) => {
    ok(f.b.y > 2 && Math.abs(RG.suolo(L, f.b.x, f.b.z, f.b.y + 0.05) - f.b.y) < 1e-6, tag + 'teleferica ' + i + ': arriva su un tetto vero');
    ok(RG.liberoIn(L, A, A, f.a.x, f.a.z, 0.5, 0) && f.a.y === 0, tag + 'teleferica ' + i + ': la partenza a terra e\' libera');
    // si scorre davvero da un capo all'altro (anche al contrario)
    const s = { x: f.a.x, y: 0, z: f.a.z }, v = { f, da: 'a', k: 0 }; let k = 0; while (!NV.passoFune(v, s, 1 / 60) && k < 3000) k++;
    ok(Math.hypot(s.x - f.b.x, s.y - f.b.y, s.z - f.b.z) < 1e-6 && k < 60 * NV.lunghezzaFune(f) / NV.NOVA.teleferica.vel + 3, tag + 'teleferica ' + i + ': si arriva in cima alla velocita\' giusta');
    const s2 = { x: f.b.x, y: f.b.y, z: f.b.z }, v2 = { f, da: 'b', k: 0 }; while (!NV.passoFune(v2, s2, 0.05)); ok(Math.hypot(s2.x - f.a.x, s2.z - f.a.z) < 1e-6 && s2.y === 0, tag + 'teleferica ' + i + ': e si torna giu\'');
    eq(NV.funeVicina(mp, { x: f.a.x + 0.5, y: 0, z: f.a.z }).f, f, tag + 'teleferica ' + i + ': ci si aggancia vicino alla base');
  });
  ok(NV.pedanaSotto(mp, { x: mp.pads[0].x + 0.3, y: 0, z: mp.pads[0].z }) === mp.pads[0] && !NV.pedanaSotto(mp, { x: mp.pads[0].x, y: 2, z: mp.pads[0].z }), tag + 'la pedana spinge solo chi ci sta sopra');
  // la pedana arriva sopra le piattaforme alte delle serre (5,4 m)
  ok((NV.NOVA.pedana.vy ** 2) / (2 * RG.FIS.grav) > 5.4 + 0.5, tag + 'la pedana fa salire sopra le piattaforme');
  // bottino: tanto, appoggiato su un piano vero, piu' ricco nelle zone
  const bo = NV.bottino(mp);
  ok(bo.length > 120, tag + 'bottino (' + bo.length + ')'); ok(bo.every(o => RG.suolo(L, o.x, o.z, (o.y || 0) + 0.05) === (o.y || 0)), tag + 'ogni oggetto sta su un piano');
  ok(['arma', 'scudo', 'cella', 'kit', 'granata'].every(t => bo.some(o => o.tipo === t)), tag + 'tutti i tipi di oggetti');
  ok(bo.filter(o => o.tipo === 'arma').every(o => NV.TUTTE.includes(o.arma) && o.rar >= 0 && o.rar <= 3), tag + 'armi solo di Zona Nova, livello 0-3');
  ok(bo.some(o => o.y > 2), tag + 'qualcosa sui tetti (premio per chi sale)');
  const nelleZone = o => mp.zone.some(z => Math.hypot(z.x - o.x, z.z - o.z) < z.r), alte = o => o.tipo === 'arma' && o.rar >= 2, fuori = o => !o.y && !nelleZone(o);
  ok(bo.filter(o => nelleZone(o) && alte(o)).length / Math.max(1, bo.filter(nelleZone).length) > bo.filter(o => fuori(o) && alte(o)).length / Math.max(1, bo.filter(fuori).length), tag + 'armi migliori nelle zone');
  // i bot arrivano al bottino a terra partendo dal reattore
  const g = RG.griglia(mp, mp.passoGriglia, 0.45), cz = mp.zone[0], vis = RG.raggiungibili(g, [RG.postoVicino(g, { x: cz.x + 6, z: cz.z + 6, y: 0 })]);
  const terra = bo.filter(o => !o.y), presi = terra.filter(o => { const k = RG.postoVicino(g, { x: o.x, z: o.z, y: 0 }, 2); return k >= 0 && vis[k]; });
  ok(presi.length / terra.length > 0.95, tag + 'quasi tutto il bottino a terra si raggiunge a piedi (' + presi.length + '/' + terra.length + ')');
  // l'anello: cerchi uno dentro l'altro, sempre dentro la colonia, il tempo lo stringe senza salti
  const cc = NV.cerchi(mp); eq(cc.length, NV.NOVA.fasi.length + 1, tag + 'un cerchio per fase');
  for (let i = 1; i < cc.length; i++) ok(Math.hypot(cc[i].x - cc[i - 1].x, cc[i].z - cc[i - 1].z) + cc[i].r <= cc[i - 1].r + 1e-6, tag + 'cerchio ' + i + ' dentro il precedente');
  let r0 = Infinity, x0 = null; for (let t = 0; t < NV.durataAnello() + 30; t += 0.25) { const z = NV.zona(cc, t); ok(z.r <= r0 + 1e-9, tag + 'l\'anello non si allarga mai'); if (x0) ok(Math.hypot(z.x - x0.x, z.z - x0.z) < 2, tag + 'l\'anello si muove senza salti'); r0 = z.r; x0 = z; }
  eq(NV.zona(cc, 1e6).r, 0, tag + 'alla fine l\'anello si chiude del tutto');
  // la nave passa sopra la colonia abbastanza a lungo
  const rt = NV.rotta(seme); let sopra = 0; for (let t = 0; t <= rt.durata; t += 0.1) { const p = NV.naveA(rt, t); if (Math.abs(p.x) < A - 4 && Math.abs(p.z) < A - 4) sopra += 0.1; }
  ok(sopra > 5, tag + 'la nave resta sopra la colonia ' + sopra.toFixed(1) + ' s');
  mp.zone.forEach(z => { const p = NV.naveA(rt, NV.tempoVicino(rt, z.x, z.z)); ok(Math.hypot(p.x - z.x, p.z - z.z) < (NV.NOVA.nave.y / NV.NOVA.caduta.lenta) * NV.NOVA.caduta.plana, tag + 'si puo\' planare fino a ' + z.nome); });
}
eq(JSON.stringify(NV.mappaNova(5)), JSON.stringify(NV.mappaNova(5)), 'stesso seme, stessa colonia');

// --- squadre, scudi, celle, kit ---
eq([1, 2, 3, 4].map(NV.giocatoriPer), [100, 100, 99, 100], '100 giocatori (99 con le squadre da tre)');
eq(NV.squadre(18, 3), [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5]); eq(new Set(NV.squadre(18, 2)).size, 9); eq(new Set(NV.squadre(18, 1)).size, 18);
{ const l = NV.squadre(9, 3).map((t, i) => ({ team: t, vivo: i !== 0 && i !== 1 && i !== 2 })); eq(NV.squadreVive(l), 2); eq(NV.postoSquadra(l), 3); }
{
  const s = { hp: 100, scudo: 0, scudoMax: 0 };
  ok(NV.prendiScudo(s, 2) && s.scudo === 75 && s.scudoMax === 75, 'scudo raro: 75 punti');
  ok(!NV.prendiScudo(s, 1), 'uno scudo peggiore non si prende'); ok(NV.prendiScudo(s, 3) && s.scudoMax === 100, 'scudo leggendario: 100');
  // celle e kit vanno nello zaino (4 per tipo) e si usano dopo, con calma: prima lo scudo, poi la vita
  for (let i = 0; i < 4; i++) ok(NV.prendiCella(s) && NV.prendiKit(s), 'nello zaino ' + (i + 1));
  ok(!NV.prendiCella(s) && !NV.prendiKit(s), 'lo zaino tiene 4 celle e 4 kit'); eq(NV.zaino(s), { cella: 4, kit: 4 });
  eq(NV.curaGiusta(s), null, 'tutto pieno: niente da curare');
  s.scudo = 20; s.hp = 40; eq(NV.curaGiusta(s), 'cella', 'prima lo scudo');
  ok(NV.finisciCura(s, 'cella') && s.scudo === 20 + NV.NOVA.cella && NV.zaino(s).cella === 3, 'la cella ricarica lo scudo e si consuma');
  s.scudo = 100; eq(NV.curaGiusta(s), 'kit', 'poi la vita'); ok(NV.finisciCura(s, 'kit') && s.hp === Math.min(100, 40 + NV.NOVA.kit), 'il kit cura');
  ok(NV.NOVA.tempoCura.cella > 1 && NV.NOVA.tempoCura.kit > NV.NOVA.tempoCura.cella, 'curarsi richiede tempo (il kit di piu\')');
}
// --- premio in monete: come gli altri giochi (moltiplicatore tra 0,6 e 2) ---
ok(NV.premio({ squadre: 6, posto: 1, elim: 4 }) > NV.premio({ squadre: 6, posto: 2, elim: 4 }) && NV.premio({ squadre: 6, posto: 2 }) > NV.premio({ squadre: 6, posto: 6 }), 'vincere paga di piu\'');
ok(NV.premio({ squadre: 6, posto: 1, elim: 99 }) <= 2 && NV.premio({ squadre: 6, posto: 6 }) >= 0.6, 'premio dentro i limiti');

// --- i pezzi modellati in Blender (modelli/nova-pezzi.glb): ci sono tutti, leggeri, coi colori nei vertici ---
{
  const buf = readFileSync(new URL('../modelli/nova-pezzi.glb', import.meta.url)), lj = buf.readUInt32LE(12), js = JSON.parse(buf.slice(20, 20 + lj).toString('utf8'));
  ok(buf.readUInt32LE(0) === 0x46546c67 && buf.length < 700 * 1024, 'nova-pezzi.glb valido e leggero (' + Math.round(buf.length / 1024) + ' KB)');
  const nomi = js.nodes.map(n => n.name);
  ['roccia_0', 'roccia_1', 'roccia_2', 'roccia_3', 'sasso_0', 'sasso_1', 'cristallo_0', 'cristallo_1', 'cristallo_2', 'navetta', 'rover', 'lampione', 'pianta_0', 'pianta_1', 'pianta_2'].forEach(k => ok(nomi.includes(k), 'pezzo ' + k));
  ok(js.meshes.every(m => m.primitives.every(p => p.attributes.COLOR_0 !== undefined && p.attributes.NORMAL !== undefined)), 'ogni pezzo ha colori e normali');
  const noti = ['liscio', 'metallo', 'vetro', 'luce', 'roccia', 'cristallo', 'opaco'];
  ok(js.materials.every(m => noti.includes(m.name.replace(/\.\d+$/, ''))), 'materiali con nomi che il gioco conosce');
  const vista = readFileSync(new URL('../src/minigiochi/fronte/vista-nova.js', import.meta.url), 'utf8');
  noti.forEach(k => ok(new RegExp('\\b' + k + ": '").test(vista), 'vista-nova sa usare il materiale ' + k));
}

console.log('nova: ' + n + ' prove superate');
