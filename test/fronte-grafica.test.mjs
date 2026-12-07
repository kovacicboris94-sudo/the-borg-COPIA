// Prove della grafica del Fronte della Cometa (terreno, cielo, edifici, coperture).
// Senza browser: three.js e i file del Fronte girano in un contesto finto (niente WebGL, tela 2D che non disegna).
//   node test/fronte-grafica.test.mjs
// Controlla che ogni mappa si costruisca, che quello che si vede stia dentro l'ingombro delle regole
// (stessa pianta, stessa altezza: la grafica non cambia dove si sbatte e dove passano i colpi),
// che chiamate di disegno e triangoli restino sotto un tetto (i telefoni) e che all'uscita si liberi la memoria.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let ok = 0, ko = 0;
const prova = (nome, v) => { if (v) { ok++; console.log('  ok  ' + nome); } else { ko++; console.log('  NO  ' + nome); } };

/* ---------- il contesto finto ---------- */
const nulla = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : nulla(), apply: () => nulla(), set: () => true });
const dati = (w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w | 0) * Math.max(1, h | 0) * 4), width: w, height: h });
const pennello = () => new Proxy({ createImageData: dati, getImageData: (x, y, w, h) => dati(w, h), putImageData() { }, createRadialGradient: () => ({ addColorStop() { } }), createLinearGradient: () => ({ addColorStop() { } }) },
  { get: (t, k) => k in t ? t[k] : typeof k === 'symbol' ? undefined : function () { }, set: () => true });
const tela = () => ({ width: 1, height: 1, style: {}, getContext: () => pennello(), addEventListener() { }, toDataURL: () => '' });
const mondo = {
  console, Math, performance: { now: () => 0 }, setTimeout, clearTimeout, devicePixelRatio: 2,
  document: { createElement: () => tela(), createElementNS: () => tela(), addEventListener() { }, querySelector: () => null },
  navigator: { userAgent: 'prova' }, requestAnimationFrame() { }, addEventListener() { }
};
mondo.window = mondo; mondo.self = mondo; mondo.globalThis = mondo;
vm.createContext(mondo);
const carica = f => vm.runInContext(readFileSync(f, 'utf8'), mondo, { filename: f });
['src/librerie/three.js', 'src/borgo/base.js', 'src/minigiochi/fronte/regole.js', 'src/minigiochi/fronte/mappe.js', 'src/minigiochi/fronte/texture.js', 'src/minigiochi/fronte/scenario.js', 'src/minigiochi/fronte/scenario-piani.js', 'src/minigiochi/fronte/armi.js', 'src/minigiochi/fronte/effetti.js', 'src/minigiochi/fronte/soldato.js'].forEach(carica);
const B = mondo.B3, T = mondo.THREE, RG = B.FronteRegole, SC = B.FronteScenario, TX = B.FronteTex;

/* ---------- attrezzi ---------- */
function numeriVeri(radice) {
  let buoni = true;
  radice.traverse(o => { const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return; for (const n of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[n]; if (a) for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) { buoni = false; break; } } });
  return buoni;
}
const triangoli = o => { const g = o.geometry; return g && g.attributes.position ? (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1) : 0; };
const copia = l => JSON.stringify(l.map(s => [s.t, s.tipo, s.x, s.z, s.w, s.d, s.r, s.h, s.x0, s.x1, s.z0, s.z1]));
// impronta delle strutture: se cambia, qualcuno ha toccato le regole (dove si sbatte)
const impronta = l => { let a = 0; l.forEach((s, i) => { a += (i + 1) * (s.x * 3 + s.z * 7 + (s.w || s.r) * 11 + (s.d || s.r) * 13 + s.h * 17); }); return Math.round(a * 100) / 100; };

/* ---------- le superfici ---------- */
console.log('Superfici');
prova('ci sono tutte le texture che servono', ['terra', 'asfalto', 'selciato', 'ghiaia', 'erba', 'intonaco', 'mattoni', 'cemento', 'legno', 'lamiera', 'metallo', 'tegole', 'sacco', 'roccia', 'foglie', 'foglio'].every(n => TX.NOMI.includes(n)));
prova('ogni texture si disegna senza errori e si riusa', TX.NOMI.every(n => { const t = TX.prendi(n); return t && t.isTexture && TX.prendi(n) === t; }));
prova('i ritagli del foglio stanno dentro il foglio', Object.keys(TX.RITAGLI).length >= 20 && Object.values(TX.RITAGLI).every(r => r[0] >= 0 && r[1] >= 0 && r[2] <= 1 && r[3] <= 1 && r[0] < r[2] && r[1] < r[3]));
prova('i ritagli non si sovrappongono', (() => { const l = Object.values(TX.RITAGLI); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) return false; } return true; })());

/* ---------- le regole non sono cambiate ---------- */
console.log('Ingombri delle regole');
prova('Borgo Vecchio: 43 strutture, impronta invariata', RG.strutture(RG.MAPPE.borgo).length === 43 && impronta(RG.strutture(RG.MAPPE.borgo)) === IMPRONTA_BORGO());
prova('Cava della Cometa: 33 strutture, impronta invariata', RG.strutture(RG.MAPPE.cava).length === 33 && impronta(RG.strutture(RG.MAPPE.cava)) === IMPRONTA_CAVA());
function IMPRONTA_BORGO() { return 81566.08; }
function IMPRONTA_CAVA() { return 45721.9; }

/* ---------- ogni tipo di struttura: quello che si vede sta nell'ingombro ---------- */
console.log('Ogni pezzo sta nel suo ingombro');
// quanto puo' uscire dalla pianta (metri) e quanto puo' stare sopra o sotto l'altezza delle regole
const TOLL = {
  casa: { fuori: 0.75, su: 3.2, giu: 0.05 }, torre: { fuori: 0.75, su: 3.6, giu: 0.05 }, capanno: { fuori: 0.6, su: 0.75, giu: 0.05 }, silo: { fuori: 0.25, su: 1.4, giu: 0.05 },
  muro: { fuori: 0.12, su: 0.5, giu: 0.4 }, muretto: { fuori: 0.12, su: 0.12, giu: 0.1 }, sacchi: { fuori: 0.12, su: 0.12, giu: 0.1 }, impalcatura: { fuori: 0.05, su: 0.1, giu: 0.05 },
  cassa: { fuori: 0.16, su: 0.05, giu: 0.05 }, casse: { fuori: 0.16, su: 0.05, giu: 0.05 }, botte: { fuori: 0.05, su: 0.05, giu: 0.12 }, carro: { fuori: 0.12, su: 0.05, giu: 0.15 }, bancarella: { fuori: 0.05, su: 0.05, giu: 0.05 },
  carrello: { fuori: 0.12, su: 0.12, giu: 0.1 }, lampione: { fuori: 0.9, su: 0.1, giu: 0.4 }, roccia: { fuori: 0.9, su: 0.25, giu: 0.3 }, cristallo: { fuori: 0.6, su: 0.3, giu: 0.6 }, frammento: { fuori: 2.6, su: 1.4, giu: 0.1 },
  albero: { fuori: 3.6, su: 1.6, giu: 1.2 }
};
const tutte = [...RG.strutture(RG.MAPPE.borgo), ...RG.strutture(RG.MAPPE.cava), ...RG.strutture(RG.mappaUltima(4242))];
const tipi = [...new Set(tutte.map(s => s.tipo))];
prova('c\'e\' un disegno per ogni tipo di struttura delle regole (' + tipi.length + ' tipi)', tipi.every(t => typeof SC.RICETTE[t] === 'function' && TOLL[t]));
TX.prendi('foglio');
for (const tipo of tipi) {
  let dentro = true, alti = true, veri = true, n = 0, peggio = '';
  for (const s of tutte.filter(q => q.tipo === tipo).slice(0, 40)) {
    const C = SC.cantiere(0), sc = new T.Scene(); SC.RICETTE[tipo](C, s, { id: 'prova' }); C.chiudi(sc, () => new T.MeshBasicMaterial());
    const b = new T.Box3().setFromObject(sc), t = TOLL[tipo]; n++;
    veri = veri && numeriVeri(sc) && sc.children.length > 0;
    const esce = Math.max(s.x0 - b.min.x, b.max.x - s.x1, s.z0 - b.min.z, b.max.z - s.z1);
    if (esce > t.fuori + 1e-6) { dentro = false; peggio = ' esce di ' + esce.toFixed(2) + ' m'; }
    if (b.max.y > s.h + t.su + 1e-6 || b.max.y < s.h - t.giu - 1e-6 || b.min.y < -0.45) { alti = false; peggio = ' alto ' + b.max.y.toFixed(2) + ' invece di ' + s.h; }
    // il pezzo copre davvero la sua pianta (non e' piu' piccolo dell'ingombro: niente muri invisibili)
    const copre = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) >= Math.min(s.x1 - s.x0, s.z1 - s.z0) * (tipo === 'albero' || tipo === 'lampione' ? 0.5 : 0.8);
    if (!copre) { dentro = false; peggio = ' piu\' piccolo dell\'ingombro'; }
  }
  prova(tipo + ': pianta e altezza come nelle regole (' + n + ' pezzi)' + peggio, dentro && alti && veri);
}

/* ---------- mappe coi piani (dicembre 2026): ogni pezzo sta tra la sua y di partenza e la sua cima ---------- */
console.log('Mappe coi piani: ogni pezzo sta nel suo ingombro');
// fuori = quanto esce dalla pianta; su = quanto sta sopra la cima (corrimano, piante, testiere); giu = quanto scende sotto la base (travi)
const TOLL2 = { albero: { fuori: 3.2, su: 0.3, giu: 0.3 }, lampione: { fuori: 0.9, su: 0.1, giu: 0.4 }, scala_ferro: { fuori: 0.05, su: 1.1, giu: 0.05 }, aiuola: { fuori: 0.1, su: 0.8, giu: 0.05 },
  letto: { fuori: 0.05, su: 0.6, giu: 0.05 }, tetto_fab: { fuori: 0.05, su: 0.05, giu: 1.0 }, passerella: { fuori: 0.05, su: 0.05, giu: 0.3 }, muletto: { fuori: 0.2, su: 0.05, giu: 0.05 }, carro: { fuori: 0.12, su: 0.05, giu: 0.2 } };
const PIANI = ['hotel', 'neon', 'porto', 'fabbrica'], tuttePiani = []; PIANI.forEach(id => RG.strutture(RG.MAPPE[id]).forEach(s => tuttePiani.push([id, s])));
const tipiPiani = [...new Set(tuttePiani.map(q => q[1].tipo))];
prova('mappe coi piani: c\'e\' un disegno per ogni tipo (' + tipiPiani.length + ' tipi)', tipiPiani.every(t => typeof SC.RICETTE[t] === 'function'));
for (const tipo of tipiPiani) {
  const t = TOLL2[tipo] || { fuori: 0.16, su: 0.15, giu: 0.05 }; let buono = true, n = 0, peggio = '';
  for (const [id, s] of tuttePiani.filter(q => q[1].tipo === tipo).slice(0, 40)) {
    const C = SC.cantiere(0), sc = new T.Scene(); SC.RICETTE[tipo](C, s, RG.MAPPE[id]); C.chiudi(sc, () => new T.MeshBasicMaterial()); n++;
    if (!sc.children.length || !numeriVeri(sc)) { buono = false; peggio = ' vuoto o numeri rotti'; continue; }
    const b = new T.Box3().setFromObject(sc), esce = Math.max(s.x0 - b.min.x, b.max.x - s.x1, s.z0 - b.min.z, b.max.z - s.z1);
    if (esce > t.fuori + 1e-6) { buono = false; peggio = ' esce di ' + esce.toFixed(2) + ' m'; }
    if (b.max.y > s.y1 + t.su + 1e-6 || b.min.y < s.y0 - t.giu - 1e-6) { buono = false; peggio = ' da ' + b.min.y.toFixed(2) + ' a ' + b.max.y.toFixed(2) + ' invece di ' + s.y0 + '-' + s.y1; }
    if (Math.min(b.max.x - b.min.x, b.max.z - b.min.z) < Math.min(s.x1 - s.x0, s.z1 - s.z0) * 0.8) { buono = false; peggio = ' piu\' piccolo dell\'ingombro'; }
  }
  prova(tipo + ': pianta e altezze come nelle regole (' + n + ' pezzi)' + peggio, buono);
}
prova('le scalette a pioli si disegnano attaccate al muro', PIANI.every(id => { const mp = RG.MAPPE[id], C = SC.cantiere(0), sc = new T.Scene(); SC.scalette(C, mp); C.chiudi(sc, () => new T.MeshBasicMaterial()); const b = new T.Box3().setFromObject(sc); return sc.children.length > 0 && numeriVeri(sc) && RG.scalette(mp).every(L => b.max.y >= L.y1 + 0.5); }));

/* ---------- le mappe intere ---------- */
console.log('Mappe');
const TETTO = { borgo: { mesh: 30, tri: 70000 }, cava: { mesh: 30, tri: 45000 }, ultima: { mesh: 170, tri: 190000 }, hotel: { mesh: 26, tri: 45000 }, neon: { mesh: 26, tri: 45000 }, porto: { mesh: 26, tri: 45000 }, fabbrica: { mesh: 26, tri: 45000 } };
const mappe = [['borgo', RG.MAPPE.borgo], ['cava', RG.MAPPE.cava], ['ultima', RG.mappaUltima(4242)], ['ultima', RG.mappaUltima(987654321)], ...PIANI.map(id => [id, RG.MAPPE[id]])];
for (const [id, mp] of mappe) {
  const prima = copia(RG.strutture(mp)), scena = new T.Scene(); let sc = null, errore = '';
  try { sc = SC.costruisci(scena, mp); } catch (e) { errore = ' (' + e.message + ')'; }
  const nome = mp.nome + (mp.seme ? ' seme ' + mp.seme : '');
  prova(nome + ': si costruisce' + errore, !!sc);
  if (!sc) continue;
  let mesh = 0, tri = 0, ombre = 0, toon = 0, luci = 0, grandi = 0;
  scena.traverse(o => { if (o.isLight) luci++; if (o.isMesh || o.isPoints) { mesh++; tri += triangoli(o); if (o.castShadow || o.receiveShadow) ombre++; if (o.material && o.material.isMeshToonMaterial) toon++; if (triangoli(o) > 70000) grandi++; } });
  prova(nome + ': numeri veri in tutte le forme', numeriVeri(scena));
  prova(nome + ': al massimo ' + TETTO[id].mesh + ' chiamate di disegno (ne fa ' + mesh + ')', mesh <= TETTO[id].mesh);
  prova(nome + ': al massimo ' + TETTO[id].tri + ' triangoli (ne ha ' + Math.round(tri) + ')', tri <= TETTO[id].tri);
  prova(nome + ': niente ombre calcolate, niente materiali a tinta piatta, due sole luci', ombre === 0 && toon === 0 && luci === 2);
  prova(nome + ': nebbia e cielo sono della scena del Fronte (non del borgo)', scena.fog && scena.fog.isFog && scena.fog.far > 100 && !!scena.getObjectByName('fronte:cielo') && !!scena.getObjectByName('fronte:terreno'));
  prova(nome + ': le strutture delle regole non sono state toccate', copia(RG.strutture(mp)) === prima);
  // dentro il campo, sopra l'altezza di un soldato accovacciato, c'e' solo quello che le regole conoscono:
  // ogni vertice alto piu' di 60 cm deve stare sopra (o a un passo da) una struttura delle regole
  const lista = RG.strutture(mp); let abusivi = 0, visti = 0;
  sc.mesh.forEach(m => {
    if (/lontano/.test(m.name)) return; const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0.62 || Math.abs(x) > mp.AX - 0.3 || Math.abs(z) > mp.AZ - 0.3) continue; visti++;
      if (!lista.some(s => { const t = ((mp.piani && TOLL2[s.tipo]) || TOLL[s.tipo] || { fuori: 0.16 }).fuori + 0.05; return x > s.x0 - t && x < s.x1 + t && z > s.z0 - t && z < s.z1 + t; })) { abusivi++; if (process.env.DOVE && abusivi % 40 === 1) console.log('     ', m.name, x.toFixed(1), y.toFixed(2), z.toFixed(1)); }
    }
  });
  prova(nome + ': nessun ostacolo finto in mezzo al campo (' + visti + ' punti guardati)', abusivi === 0 && visti > 500);
  // il terreno: lo shader su misura si aggancia ai pezzi giusti di three.js
  const terra = scena.getObjectByName('fronte:terreno').material, sh = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  terra.onBeforeCompile(sh);
  prova(nome + ': il terreno mescola tre superfici con la mappa delle ombre', /vPosM = /.test(sh.vertexShader) && /tMaschera/.test(sh.fragmentShader) && !/#include <map_fragment>/.test(sh.fragmentShader) && sh.uniforms.tTinta.value.isTexture && sh.uniforms.tB.value.isTexture);
  // animazione: cielo e polvere seguono la camera senza numeri impossibili
  const cam = new T.PerspectiveCamera(); cam.position.set(12, 1.6, -7); sc.anim(3.2, 0.016, cam); sc.anim(900.5, 0.016, cam);
  const cielo = scena.getObjectByName('fronte:cielo'), polvere = scena.getObjectByName('fronte:polvere');
  prova(nome + ': il cielo segue chi guarda e la polvere gli resta intorno', cielo.position.x === 12 && cielo.position.z === -7 && numeriVeri(scena) && (() => { const a = polvere.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - 12) > 12.01 || Math.abs(a.getZ(i) + 7) > 12.01) return false; return true; })());
  // uscita: come fa il gioco (butta forme e materiali, poi libera le texture della mappa)
  const tex = new Set(), buttate = new Set();
  scena.traverse(o => { const m = o.material; if (!m) return; if (m.map) tex.add(m.map); const u = m.userData && m.userData.uniformi; if (u) Object.values(u).forEach(q => { if (q.value && q.value.isTexture) tex.add(q.value); }); });
  tex.forEach(t => t.addEventListener('dispose', () => buttate.add(t)));
  let forme = 0, formeButtate = 0; scena.traverse(o => { if (o.geometry) { forme++; o.geometry.addEventListener('dispose', () => formeButtate++); o.geometry.dispose(); } if (o.material) o.material.dispose(); });
  sc.libera();
  prova(nome + ': all\'uscita si liberano tutte le forme (' + forme + ') e tutte le texture (' + tex.size + ')', formeButtate === forme && buttate.size === tex.size && tex.size >= 8);
  prova(nome + ': dopo l\'uscita la mappa si ricostruisce', (() => { try { const s2 = SC.costruisci(new T.Scene(), mp); s2.libera(); return true; } catch (e) { return false; } })());
}
prova('la minimappa si disegna', (() => { const m = SC.minimappa(RG.MAPPE.borgo, 256); return m.k > 0 && m.ox === 128; })());

/* ---------- il resto del gioco non viene toccato ---------- */
console.log('Niente di condiviso viene cambiato');
const sorgScen = readFileSync('src/minigiochi/fronte/scenario.js', 'utf8') + readFileSync('src/minigiochi/fronte/texture.js', 'utf8'), sorgGioco = readFileSync('src/minigiochi/fronte/gioco.js', 'utf8');
prova('scenario e texture non toccano il renderer del gioco (toni, ombre, colori)', !/renderer|toneMapping|outputEncoding|shadowMap|ColorManagement/.test(sorgScen));
prova('scenario e texture non usano Math.random (stessa mappa per tutti i giocatori)', !/Math\.random/.test(sorgScen));
prova('il gioco libera la scena e le texture della mappa quando si cambia mappa', /function liberaScena\(\) \{[\s\S]{0,400}butta\(scena\)[\s\S]{0,200}scen\.libera\(\)/.test(sorgGioco));
prova('uscendo dal Fronte si butta anche la scena del menu', /F\.esci = function \(\) \{[\s\S]{0,500}liberaScena\(\)[\s\S]{0,200}butta\(menuScena\)/.test(sorgGioco));
prova('cielo e polvere si muovono a ogni fotogramma, prima di disegnare', /scen\.anim\(t, dt, camFps\)[\s\S]{0,120}renderer\.render\(scena, camFps\)/.test(sorgGioco));
prova('la pagina carica le texture prima dello scenario', (() => { const p = readFileSync('src/pagina.html', 'utf8'); return p.indexOf('fronte/texture.js') > p.indexOf('fronte/regole.js') && p.indexOf('fronte/texture.js') < p.indexOf('fronte/scenario.js'); })());

/* ---------- fase 2: armi in mano, effetti, soldati, bottino, schermo di gioco ---------- */
console.log('Armi in mano');
const AR = B.FronteArmi, FX = B.FronteEffetti, FS = B.FronteSoldato;
const maglie = r => { const l = []; r.traverse(o => { if (o.isMesh) l.push(o); }); return l; };
const triDi = l => l.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
// le quindici armi vere: dieci primarie e cinque secondarie (gli id sono quelli delle regole)
const ARMI_VERE = ['akm', 'm4a1', 'm16a4', 'famas', 'mp5', 'uzi', 'm1014', 'svd', 'm24', 'm249', 'm1911', 'm9', 'makarov', 'skorpion', 'nagant'];
prova('ci sono tutte e 15 le armi, ognuna con il suo disegno e la sua posa', ARMI_VERE.every(id => typeof AR.MODELLI[id] === 'function' && AR.POSA[id]) && Object.keys(AR.MODELLI).length === 15 && Object.keys(AR.POSA).length === 15);
prova('le armi delle regole hanno tutte un disegno (o quello di riserva)', Object.keys(RG.ARMI).every(id => { try { return !!AR.inMano(id, {}).root; } catch (e) { return false; } }));
prova('ogni arma ha il suo rumore, e il rumore esiste', ARMI_VERE.every(id => typeof AR.SPARI[AR.SUONO[id]] === 'function') && ['leggero', 'medio', 'pesante', 'pompa', 'cecchino', 'revolver'].every(n => typeof AR.SPARI[n] === 'function'));
prova('niente decorazioni di fantasia: via oro, azzurro e giallo dalle armi', !/'oro'|'azz'|'giallo'/.test(readFileSync('src/minigiochi/fronte/armi.js', 'utf8')));
for (const id of ARMI_VERE) {
  const m = AR.inMano(id, { braccia: { mano: '#ff0000', avamb: '#00ff00', polso: '#0000ff', manica: '#ffff00' } }), l = maglie(m.root), arma = l.filter(o => o.name === 'fronte:arma'), br = l.filter(o => o.name === 'fronte:braccio');
  prova(id + ': al massimo 9 pezzi da disegnare, contorni compresi (' + l.length + ') e 5100 triangoli (' + Math.round(triDi(l)) + ')', l.length >= 2 && l.length <= 9 && triDi(l) <= 5100);
  // stile moderno (dicembre 2026): gli abitanti non hanno piu' il contorno scuro, e nemmeno le braccia (B.CFG.contorni)
  prova(id + ': due braccia da pupazzo, con il materiale degli abitanti (e il contorno scuro solo se gli abitanti lo hanno)', br.length === 2 && br.every(o => o.material.isMeshToonMaterial && o.material.vertexColors && (B.CFG.contorni ? o.children.length === 1 && o.children[0].material.isShaderMaterial : o.children.length === 0)));
  prova(id + ': manina, avambraccio, polsino e manica hanno i colori di chi gioca', br.every(o => { const c = o.geometry.attributes.color, v = new Set(); for (let i = 0; i < c.count; i++) v.add(c.getX(i) + '' + c.getY(i) + c.getZ(i)); return ['100', '010', '001', '110'].every(k => v.has(k)) && v.size === 4; }));
  prova(id + ': trama, riflesso e colori su ogni punto, numeri validi', arma.length >= 2 && arma.every(o => o.geometry.attributes.peso && o.geometry.attributes.lucido && o.geometry.attributes.color && o.geometry.attributes.peso.count === o.geometry.attributes.position.count) && numeriVeri(m.root));
  m.anim(1, 0.016, { colpo: true, ric: 0.4 }); m.anim(1.1, 0.016, { colpo: false, ric: 0 }); m.root.updateMatrixWorld(true);
  prova(id + ': bocca davanti, posa per la mira, i pezzi si muovono senza rompersi', m.bocca < 0 && m.posa && m.posa.mira > 0 && m.root.children.every(c => Number.isFinite(c.position.y + c.rotation.x)));
  const gs = AR.geoSagoma(id);
  prova(id + ': in mano agli altri e a terra e\' una maglia sola e leggera (' + gs.attributes.position.count / 3 + ' triangoli)', gs.attributes.position.count / 3 <= 1000 && AR.geoSagoma(id) === gs && maglie(AR.sagoma(id)).length === 1);
}
prova('le braccia non hanno piu\' guanti e maniche finti: solo i pezzi del pupazzo', !/guanto|nocca|manoGuanto/.test(readFileSync('src/minigiochi/fronte/armi.js', 'utf8')));

console.log('Effetti');
{
  const sc = new T.Scene(), fx = FX.crea(sc), cam = new T.PerspectiveCamera(75, 2, 0.05, 400); cam.position.set(0, 1.6, 0);
  prova('tutti gli effetti stanno in una maglia sola', sc.children.length === 1 && sc.children[0].name === 'fronte:effetti' && sc.children[0].material.depthWrite === false);
  for (let i = 0; i < 300; i++) { fx.scia(0, 1.5, 0, 20, 1.5, i % 9, i % 2); fx.impatto(5, 1 + (i % 5) * 0.2, i % 7, -1, 0, 0, Object.keys(FX.SUP)[i % 10]); fx.bossolo(0, 1.4, 0, 2, 2, 0); fx.lampo(3, 1.5, 3, 0, 0, 1); if (i % 30 === 0) fx.botto(8, 0.5, 2, 3.3); fx.scintille(4, 0, 4, 3, '#ff5a4a'); }
  prova('i posti si riusano: mai piu\' particelle dei posti (' + fx.conta() + '/' + fx.posti + ')', fx.conta() <= fx.posti && fx.conta() > 300);
  let vivi = 0; for (let i = 0; i < 20; i++) vivi = fx.aggiorna(0.05, cam);
  prova('dopo un secondo restano fumo e segni, numeri validi', vivi > 20 && numeriVeri(sc));
  for (let i = 0; i < 700; i++) vivi = fx.aggiorna(0.05, cam);
  prova('dopo mezzo minuto non resta niente', vivi === 0 && fx.conta() === 0);
  const lista = RG.strutture(RG.MAPPE.borgo), casa = lista.find(q => q.tipo === 'casa'), su = FX.superficie(lista, RG.MAPPE.borgo, casa.x0, 1.5, casa.z, 1, 0, 0), giu = FX.superficie(lista, RG.MAPPE.borgo, 0, 0.02, 0, 0, -1, 0);
  prova('il colpo sul muro sa da che parte guarda il muro e di cosa e\' fatto', su.nx === -1 && su.nz === 0 && su.sup === 'calce' && giu.ny === 1 && giu.sup === 'terra');
  prova('ogni tipo di struttura ha la sua superficie', lista.every(q => FX.DI[q.tipo] && FX.SUP[FX.DI[q.tipo]]) && RG.strutture(RG.MAPPE.cava).every(q => FX.DI[q.tipo]));
  const fl = fx.lampoArma(); prova('la fiammata della mia arma e\' una maglia sola a strati', fl.isMesh && fl.geometry.attributes.position.count === 24 && fl.visible === false);
  fx.libera(); prova('gli effetti si tolgono dalla scena', sc.children.length === 0);
}

console.log('Personaggi in campo: gli abitanti del borgo (i soldati "veri" restano spenti)');
prova('in campo ci sono gli abitanti cosi\' come sono, con i vestiti di chi gioca', /if \(F\.soldatiVeri\) \{/.test(sorgGioco) && /B\.unisciAvatar\(B\.creaAvatar\(s\.look \|\| \{\}\)\)/.test(sorgGioco) && !/giacca: tm\.giacca/.test(sorgGioco));
prova('elmetto con fascia e giubbetto sono due maglie sole, l\'ombra a terra resta', (sorgGioco.match(/AR\.fondi\(/g) || []).length >= 3 && /ombre\.metti\(/.test(sorgGioco));
{
  const av = FS.crea({ look: {}, squadra: RG.SQUADRE[0], arma: 'm4a1' }), l = maglie(av.root);
  prova('un soldato sono 5 pezzi (corpo, braccia, due gambe, arma): ' + l.length + ', ' + Math.round(triDi(l)) + ' triangoli', l.length === 5 && triDi(l) <= 3600);
  prova('alto come la sagoma delle regole (1,8 m)', (() => { av.root.updateMatrixWorld(true); const b = new T.Box3().setFromObject(av.root); return b.max.y > 1.7 && b.max.y < 1.9 && b.min.y > -0.05 && b.max.x - b.min.x < 0.8; })());
  prova('porta il colore della squadra (fascia e toppa)', (() => { const c = new T.Color(RG.SQUADRE[0].colore), g = l.find(o => /braccia/.test(o.name)).geometry.attributes.color; for (let i = 0; i < g.count; i++) if (Math.abs(g.getX(i) - c.r) + Math.abs(g.getY(i) - c.g) + Math.abs(g.getZ(i) - c.b) < 0.01) return true; return false; })());
  let buono = true; for (const alt of [1.8, 1.3, 0.6]) { av.root.rotation.set(0, 0, 0); av.root.position.set(0, 0, 0); av.aggiorna(0.016, { vel: 4, alt, pitch: 0.3 }, 2); av.root.updateMatrixWorld(true); buono = buono && numeriVeri(av.root) && Number.isFinite(av.parti.sopra.rotation.x + av.parti.gambaD.rotation.x + av.root.position.y); }
  prova('in piedi, accovacciato e a terra si muove senza rompersi', buono);
  av.arma('svd'); prova('cambiando arma resta un solo fucile in mano', maglie(av.root).length === 5);
  const sc = new T.Scene(), om = FS.ombre(sc, 24); om.metti(0, 1, 2, 1); om.fine(1);
  prova('le ombre di tutti i soldati sono un colpo solo', sc.children.length === 1 && sc.children[0].isInstancedMesh && sc.children[0].count === 1);
}

console.log('Gioco: bottino a gruppi, schermo, niente nomi di altri giochi');
{
  const sorgTutto = ['gioco', 'armi', 'effetti', 'soldato', 'scenario', 'texture'].map(f => readFileSync('src/minigiochi/fronte/' + f + '.js', 'utf8')).join('\n'), pag = readFileSync('src/pagina.html', 'utf8');
  prova('il bottino di Ultima Luce si disegna a gruppi', /function gruppiBottino\(\)[\s\S]{0,600}InstancedMesh/.test(sorgGioco) && !/o\.g\.visible/.test(sorgGioco));
  prova('gli effetti si aggiornano a ogni fotogramma e si liberano con la scena', /fx\.aggiorna\(dt, camFps\)/.test(sorgGioco) && /fx\.libera\(\)/.test(sorgGioco));
  prova('lo schermo di gioco ha ancora tutti i suoi pezzi', ['fr-top', 'fr-radar', 'fr-feed', 'fr-btn', 'fr-mir', 'fr-hit', 'fr-nome', 'fr-dirs', 'fr-anns', 'fr-punti', 'fr-grande', 'fr-morte', 'fr-vita', 'fr-azione', 'fr-scope', 'fr-serie', 'fr-rosso', 'fr-menu', 'fr-fine', 'fr-pausa', 'fr-imp'].every(c => sorgGioco.includes('class="' + c) || sorgGioco.includes(' ' + c + '"') || sorgGioco.includes('pann ' + c)));
  prova('i tasti condivisi con la Cripta si ritoccano solo dentro il Fronte', !/\n\.cf[ .{]/.test(sorgGioco) && /#fr-hud \.cf \.cf-t/.test(sorgGioco));
  prova('la pagina carica armi, effetti e soldati prima del gioco', pag.indexOf('fronte/armi.js') < pag.indexOf('fronte/effetti.js') && pag.indexOf('fronte/effetti.js') < pag.indexOf('fronte/soldato.js') && pag.indexOf('fronte/soldato.js') < pag.indexOf('fronte/gioco.js'));
  // le armi vere (AKM, M4A1...) si possono nominare: vietati i nomi inventati dagli altri giochi, le loro mappe e i loro titoli
  prova('nessun nome di altri sparatutto nel Fronte', !/call of duty|\bcod\b|warzone|nuketown|modern warfare|black ops|destiny|kilo ?141|\bgrau\b|fennec|\bkrig\b|man-o-war|dl ?q33|\bhs2126\b|\bqq9\b|\bmsmc\b|\bfr ?\.?556\b|\basm10\b|\bpeacekeeper\b|\bicr-1\b|\bswordfish\b|\bkn-44\b|\boden\b|\bhvk\b|\barctic ?\.?50\b|\blocus\b|\bkoshka\b|\bnatter\b/i.test(sorgTutto));
}

console.log('\n' + ok + ' prove riuscite, ' + ko + ' fallite');
if (ko) process.exit(1);
