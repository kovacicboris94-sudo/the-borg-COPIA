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
['src/librerie/three.js', 'src/borgo/base.js', 'src/minigiochi/fronte/regole.js', 'src/minigiochi/fronte/texture.js', 'src/minigiochi/fronte/scenario.js'].forEach(carica);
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

/* ---------- le mappe intere ---------- */
console.log('Mappe');
const TETTO = { borgo: { mesh: 30, tri: 70000 }, cava: { mesh: 30, tri: 45000 }, ultima: { mesh: 170, tri: 190000 } };
const mappe = [['borgo', RG.MAPPE.borgo], ['cava', RG.MAPPE.cava], ['ultima', RG.mappaUltima(4242)], ['ultima', RG.mappaUltima(987654321)]];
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
      if (!lista.some(s => { const t = TOLL[s.tipo].fuori + 0.05; return x > s.x0 - t && x < s.x1 + t && z > s.z0 - t && z < s.z1 + t; })) { abusivi++; if (process.env.DOVE && abusivi < 6) console.log('     ', m.name, x.toFixed(1), y.toFixed(2), z.toFixed(1)); }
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

console.log('\n' + ok + ' prove riuscite, ' + ko + ' fallite');
if (ko) process.exit(1);
