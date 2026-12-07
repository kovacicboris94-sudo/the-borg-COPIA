#!/usr/bin/env python3
# Prepara l'avatar "chibi" (modelli/avatar-chibi.glb) partendo dal modello 3D mandato da Boris (Meshy: una mesh sola da
# 890 mila triangoli, texture 2048, niente scheletro). Serve solo quando arriva un modello nuovo: il gioco usa il .glb gia' fatto.
#
#   pip install numpy scipy pillow xatlas        npm install @gltf-transform/cli
#   python3 -I strumenti/prepara-avatar-chibi.py salda  originale.glb  /tmp/saldato.glb
#   npx gltf-transform simplify /tmp/saldato.glb /tmp/leggero.glb --ratio 0.0169 --error 0.02      (circa 15 mila triangoli)
#   python3 -I strumenti/prepara-avatar-chibi.py fai  originale.glb  /tmp/leggero.glb  modelli/avatar-chibi.glb
#
# Cosa fa "fai":
#   1. apre la mesh leggera (solo forma), le stende una mappa nuova (xatlas) e ci RIDIPINGE sopra i colori dell'originale:
#      ogni punto della texture nuova prende il colore del punto piu' vicino sulla superficie originale (viso, felpa, scarpe
#      restano uguali; la mappa di rilievo e quella del metallo non servono: il gioco usa la luce a toni);
#   2. normali ammorbidite (con la luce a toni non si vedono le ammaccature della semplificazione);
#   3. scheletro di 11 ossa (bacino, busto, testa, braccia con gomito, gambe con ginocchio) e pesi della pelle calcolati
#      dalla posizione dei vertici, sfumati lungo la superficie;
#   4. scrive il .glb: una mesh con la pelle, piedi a terra (y = 0), guarda verso +z, una texture JPEG 1024.
# Le misure dello scheletro (spalle, anche, collo...) sono quelle di QUESTO pupazzetto: per un modello diverso vanno riviste.
import sys, json, struct, io
import numpy as np

LATO_TEX = 1024
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def leggi(p):
    d = open(p, 'rb').read(); assert d[:4] == b'glTF'
    o = 12; l, _ = struct.unpack('<II', d[o:o + 8]); js = json.loads(d[o + 8:o + 8 + l]); o += 8 + l
    l, _ = struct.unpack('<II', d[o:o + 8]); return js, d[o + 8:o + 8 + l]
def acc(js, b, i):
    a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', 0)
    if st and st != dt.itemsize * n:
        return np.frombuffer(b, np.uint8, st * a['count'], off).reshape(a['count'], st)[:, :dt.itemsize * n].copy().view(dt).reshape(a['count'], n)
    return np.frombuffer(b, dt, a['count'] * n, off).reshape(a['count'], n).copy()
def immagine(js, b, i):
    bv = js['bufferViews'][js['images'][i]['bufferView']]; return b[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]

def scrivi(percorso, P, I, extra=None, nodi=None, skin=None, jpg=None, ibm=None):
    pezzi, viste, accs = [], [], []
    def agg(dati, target=None):
        off = sum(len(p) for p in pezzi); raw = dati if isinstance(dati, bytes) else dati.tobytes()
        pezzi.append(raw + b'\0' * ((-len(raw)) % 4)); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)}
        if target: v['target'] = target
        viste.append(v); return len(viste) - 1
    def ac(dati, tipo, ct, target=34962, norm=False, mm=False):
        a = {'bufferView': agg(dati, target), 'componentType': ct, 'count': len(dati), 'type': tipo}
        if norm: a['normalized'] = True
        if mm: a['min'] = dati.min(0).tolist(); a['max'] = dati.max(0).tolist()
        accs.append(a); return len(accs) - 1
    att = {'POSITION': ac(P.astype(np.float32), 'VEC3', 5126, mm=True)}
    for nome, (dati, tipo, ct, norm) in (extra or {}).items(): att[nome] = ac(dati, tipo, ct, norm=norm)
    corto = len(P) < 65536
    ind = ac(I.astype(np.uint16 if corto else np.uint32).reshape(-1, 1), 'SCALAR', 5123 if corto else 5125, target=34963)
    prim = {'attributes': att, 'indices': ind}
    g = {'asset': {'version': '2.0', 'generator': 'the-borg strumenti/prepara-avatar-chibi.py'}, 'scene': 0, 'meshes': [{'name': 'avatar-chibi', 'primitives': [prim]}]}
    if nodi is None: g['nodes'] = [{'mesh': 0}]; g['scenes'] = [{'nodes': [0]}]
    else:
        g['nodes'] = nodi + [{'name': 'avatar-chibi', 'mesh': 0, 'skin': 0}]; g['scenes'] = [{'nodes': [0, len(nodi)]}]
        g['skins'] = [{'joints': list(range(len(nodi))), 'inverseBindMatrices': ac(ibm, 'MAT4', 5126, target=None), 'skeleton': 0}]
    if jpg is not None:
        prim['material'] = 0
        g['materials'] = [{'name': 'chibi', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': 1}}]
        g['textures'] = [{'source': 0, 'sampler': 0}]; g['samplers'] = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}]
        g['images'] = [{'bufferView': agg(jpg), 'mimeType': 'image/jpeg'}]
    g['accessors'] = accs; g['bufferViews'] = viste
    binario = b''.join(pezzi); g['buffers'] = [{'byteLength': len(binario)}]
    testo = json.dumps(g, separators=(',', ':')).encode(); testo += b' ' * ((-len(testo)) % 4)
    with open(percorso, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(testo) + 8 + len(binario))); f.write(struct.pack('<II', len(testo), 0x4E4F534A)); f.write(testo)
        f.write(struct.pack('<II', len(binario), 0x004E4942)); f.write(binario)
    print(percorso, 28 + len(testo) + len(binario), 'byte')

def originale(p):
    js, b = leggi(p); pr = js['meshes'][0]['primitives'][0]
    return js, b, pr, acc(js, b, pr['attributes']['POSITION']).astype(np.float64), acc(js, b, pr['indices']).reshape(-1, 3).astype(np.int64)

def salda(orig, uscita):
    # solo la forma, coi vertici uguali uniti: cosi' la semplificazione non e' frenata dalle cuciture della texture
    _, _, _, P, I = originale(orig)
    U, inv = np.unique(P, axis=0, return_inverse=True); I2 = inv.ravel()[I]
    I2 = I2[(I2[:, 0] != I2[:, 1]) & (I2[:, 1] != I2[:, 2]) & (I2[:, 0] != I2[:, 2])]
    print('vertici', len(P), '->', len(U), 'triangoli', len(I2)); scrivi(uscita, U, I2)

def fai(orig, leggero, uscita, debug=None):
    import xatlas
    from PIL import Image
    from scipy import ndimage, sparse
    from scipy.spatial import cKDTree
    js, b = leggi(leggero); pr = js['meshes'][0]['primitives'][0]
    Pl = acc(js, b, pr['attributes']['POSITION']).astype(np.float64); Il = acc(js, b, pr['indices']).reshape(-1, 3).astype(np.int64)
    nu = len(Pl); print('mesh leggera: vertici', nu, 'triangoli', len(Il))

    # ---- 1a. mappa nuova
    atl = xatlas.Atlas(); atl.add_mesh(Pl.astype(np.float32), Il.astype(np.uint32))
    co = xatlas.ChartOptions(); co.max_iterations = 2
    po = xatlas.PackOptions(); po.resolution = LATO_TEX; po.padding = 3; po.bilinear = True; po.blockAlign = False
    atl.generate(chart_options=co, pack_options=po); inv, I, UV = atl[0]; inv = inv.astype(np.int64); I = I.astype(np.int64).reshape(-1, 3); UV = UV.astype(np.float64)
    P = Pl[inv]; n = len(P); print('con la mappa nuova: vertici', n, 'isole', atl.chart_count, 'atlante', atl.width, atl.height)

    # ---- 1b. ridipinge: per ogni punto della texture nuova, il colore del punto piu' vicino dell'originale
    jo, bo, pro, Po, Io = originale(orig)
    UVo = acc(jo, bo, pro['attributes']['TEXCOORD_0']).astype(np.float64)
    mo = jo['materials'][pro['material']]; it = jo['textures'][mo['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    img = Image.open(io.BytesIO(immagine(jo, bo, it))).convert('RGB'); L0 = img.size[0]; tex0 = np.asarray(img).astype(np.float32)
    # il fondo dell'atlante originale prende il colore dell'isola piu' vicina (niente puntini chiari sui bordi)
    masc = np.zeros((L0, L0), bool); tri = UVo[Io] * L0; lato = (tri.max(1) - tri.min(1)).max(1)      # quanto e' grande ogni triangolo, in punti
    for nmax in (1, 2, 4, 8, 16, 32, 64, 128, 1e9):
        gr = tri[(lato <= nmax) & (lato > nmax / 2 if nmax > 1 else True)]
        if not len(gr): continue
        m = int(min(nmax, 256)) * 2 + 1
        for i in range(m + 1):
            for j in range(m + 1 - i):
                q = gr[:, 0] * (i / m) + gr[:, 1] * (j / m) + gr[:, 2] * ((m - i - j) / m)
                masc[np.clip(q[:, 1].astype(int), 0, L0 - 1), np.clip(q[:, 0].astype(int), 0, L0 - 1)] = True
    print('atlante originale coperto: %.0f%%' % (masc.mean() * 100))
    _, idx = ndimage.distance_transform_edt(~masc, return_indices=True); tex0 = tex0[idx[0], idx[1]]
    # campioni della superficie originale: il centro di ogni triangolo (sono minuscoli: 2-3 millimetri)
    albero = cKDTree(Po[Io].mean(1))
    A, Bv, C = Po[Io[:, 0]], Po[Io[:, 1]], Po[Io[:, 2]]; No = np.cross(Bv - A, C - A); No /= np.linalg.norm(No, axis=1)[:, None] + 1e-20
    SS = 2; L = LATO_TEX * SS                          # si dipinge al doppio e poi si rimpicciolisce
    triPix = np.full((L, L), -1, np.int64); bar = np.zeros((L, L, 3), np.float32); uvp = UV * L
    for t in range(len(I)):
        p0, p1, p2 = uvp[I[t]]; x0, x1 = int(np.floor(min(p0[0], p1[0], p2[0]) - 1)), int(np.ceil(max(p0[0], p1[0], p2[0]) + 1)); y0, y1 = int(np.floor(min(p0[1], p1[1], p2[1]) - 1)), int(np.ceil(max(p0[1], p1[1], p2[1]) + 1))
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, L - 1), min(y1, L - 1)
        if x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        den = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1])
        if abs(den) < 1e-12: continue
        w0 = ((p1[1] - p2[1]) * (gx - p2[0]) + (p2[0] - p1[0]) * (gy - p2[1])) / den; w1 = ((p2[1] - p0[1]) * (gx - p2[0]) + (p0[0] - p2[0]) * (gy - p2[1])) / den; w2 = 1 - w0 - w1
        eps = 1.0 / max(1.0, np.sqrt(abs(den)))          # un pelo oltre il bordo, per non lasciare buchi fra triangoli vicini
        dentro = (w0 >= -eps) & (w1 >= -eps) & (w2 >= -eps); pieno = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
        sub = triPix[y0:y1 + 1, x0:x1 + 1]; metti = pieno | (dentro & (sub < 0)); sub[metti] = t
        bar[y0:y1 + 1, x0:x1 + 1][metti] = np.stack([w0, w1, w2], -1)[metti]
    py, px = np.nonzero(triPix >= 0); tt = triPix[py, px]; ww = bar[py, px].astype(np.float64)
    pt = (P[I[tt]] * ww[:, :, None]).sum(1)
    nl = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); nl /= np.linalg.norm(nl, axis=1)[:, None] + 1e-20; npt = nl[tt]
    print('punti da dipingere:', len(pt)); col = np.zeros((len(pt), 3), np.float32); K = 8; CH = 400000
    for s in range(0, len(pt), CH):
        p = pt[s:s + CH]; _, tc = albero.query(p, k=K, workers=-1)
        # per ognuno degli 8 triangoli vicini: il punto del triangolo piu' vicino (mai fuori dal triangolo), poi si tiene il migliore
        a, e1, e2 = A[tc], Bv[tc] - A[tc], C[tc] - A[tc]; v = p[:, None, :] - a
        d00, d01, d11, d20, d21 = (e1 * e1).sum(-1), (e1 * e2).sum(-1), (e2 * e2).sum(-1), (v * e1).sum(-1), (v * e2).sum(-1); dn = d00 * d11 - d01 * d01 + 1e-30
        b1 = np.clip((d11 * d20 - d01 * d21) / dn, 0, 1); b2 = np.clip((d00 * d21 - d01 * d20) / dn, 0, 1); b0 = np.clip(1 - b1 - b2, 0, 1); sm = b0 + b1 + b2; b0, b1, b2 = b0 / sm, b1 / sm, b2 / sm
        dist = np.linalg.norm(v - e1 * b1[..., None] - e2 * b2[..., None], axis=-1)
        dist = dist + np.where((No[tc] * npt[s:s + CH][:, None, :]).sum(-1) > 0.1, 0, 0.02)      # meglio una faccia girata come la nostra
        r = np.arange(len(p)); j = dist.argmin(1); ti = Io[tc[r, j]]; b0, b1, b2 = b0[r, j], b1[r, j], b2[r, j]
        uv = UVo[ti[:, 0]] * b0[:, None] + UVo[ti[:, 1]] * b1[:, None] + UVo[ti[:, 2]] * b2[:, None]
        fx = np.clip(uv[:, 0] * L0 - 0.5, 0, L0 - 1.001); fy = np.clip(uv[:, 1] * L0 - 0.5, 0, L0 - 1.001); ix, iy = fx.astype(int), fy.astype(int); ax, ay = (fx - ix)[:, None], (fy - iy)[:, None]
        col[s:s + CH] = tex0[iy, ix] * (1 - ax) * (1 - ay) + tex0[iy, ix + 1] * ax * (1 - ay) + tex0[iy + 1, ix] * (1 - ax) * ay + tex0[iy + 1, ix + 1] * ax * ay
    nuova = np.zeros((L, L, 3), np.float32); nuova[py, px] = col
    _, idx = ndimage.distance_transform_edt(triPix < 0, return_indices=True); nuova = nuova[idx[0], idx[1]]
    img2 = Image.fromarray(np.clip(nuova + 0.5, 0, 255).astype(np.uint8)).resize((LATO_TEX, LATO_TEX), Image.LANCZOS)
    buf = io.BytesIO(); img2.save(buf, 'JPEG', quality=88, optimize=True, subsampling=0); jpg = buf.getvalue(); print('texture', img2.size, len(jpg), 'byte')

    # ---- piedi a terra
    y0 = P[:, 1].min(); P[:, 1] -= y0; Pu = Pl.copy(); Pu[:, 1] -= y0
    print('altezza %.3f' % P[:, 1].max())
    # ---- grafo dei vertici (senza le cuciture della mappa)
    E = np.concatenate([Il[:, [0, 1]], Il[:, [1, 2]], Il[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]])
    G = sparse.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), shape=(nu, nu)).tocsr(); G.data[:] = 1
    grado = np.asarray(G.sum(1)).ravel(); grado[grado == 0] = 1
    def liscia(v, giri, k=0.5):
        for _ in range(giri): v = v * (1 - k) + k * (G @ v) / grado[:, None]
        return v
    # ---- 2. normali morbide
    Fn = np.cross(Pu[Il[:, 1]] - Pu[Il[:, 0]], Pu[Il[:, 2]] - Pu[Il[:, 0]]); Ns = np.zeros((nu, 3))
    for k in range(3): np.add.at(Ns, Il[:, k], Fn)
    Ns /= np.linalg.norm(Ns, axis=1)[:, None] + 1e-12; Ns = liscia(Ns, 4, 0.6); Ns /= np.linalg.norm(Ns, axis=1)[:, None] + 1e-12

    # ---- 3. scheletro (piedi a terra; guarda verso +z; L = +x come nel gioco) e pesi
    Y = lambda v: v - y0
    SPALLA = np.array([0.235, Y(0.06)]); MANO = np.array([0.62, Y(-0.30)]); dB = MANO - SPALLA; dB /= np.linalg.norm(dB); GOMITO_T = 0.27
    gom = SPALLA + dB * GOMITO_T
    OSSA = [('bacino', -1, (0, Y(-0.45), 0)), ('busto', 0, (0, Y(-0.40), 0)), ('testa', 1, (0, Y(0.27), 0)),
            ('bL', 1, (SPALLA[0], SPALLA[1], 0)), ('goL', 3, (gom[0], gom[1], 0)), ('bR', 1, (-SPALLA[0], SPALLA[1], 0)), ('goR', 5, (-gom[0], gom[1], 0)),
            ('gL', 0, (0.13, Y(-0.50), 0)), ('ginL', 7, (0.13, Y(-0.72), 0)), ('gR', 0, (-0.13, Y(-0.50), 0)), ('ginR', 9, (-0.13, Y(-0.72), 0))]
    def ss(a, c, x): t = np.clip((x - a) / (c - a), 0, 1); return t * t * (3 - 2 * t)
    x, y = Pu[:, 0], Pu[:, 1]; ax = np.abs(x); lato = x >= 0; W = np.zeros((nu, len(OSSA)))
    wT = ss(Y(0.235), Y(0.295), y)                                             # testa: sopra il collo
    asc = np.array([0.245, Y(-0.07)])                                          # ascella: di qui passa la linea fra busto e braccio
    sep = np.where(y < asc[1], asc[0] + 0.5 * (asc[1] - y), asc[0] - 0.17 * (y - asc[1]))
    wB = ss(-0.035, 0.045, ax - sep) * (1 - ss(Y(0.2), Y(0.27), y)) * (1 - wT)
    wGo = ss(GOMITO_T - 0.05, GOMITO_T + 0.05, (ax - SPALLA[0]) * dB[0] + (y - SPALLA[1]) * dB[1]) * wB
    wG = ss(Y(-0.43), Y(-0.55), y) * (1 - wB); wGin = ss(Y(-0.68), Y(-0.76), y) * wG; wLx = ss(-0.02, 0.02, x)
    W[:, 2] = wT
    for ib, ig, s in ((3, 4, lato), (5, 6, ~lato)): W[:, ib] = (wB - wGo) * s; W[:, ig] = wGo * s
    for ic, ign, s in ((7, 8, wLx), (9, 10, 1 - wLx)): W[:, ic] = (wG - wGin) * s; W[:, ign] = wGin * s
    resto = np.clip(1 - W.sum(1), 0, 1); kb = ss(Y(-0.36), Y(-0.48), y); W[:, 0] = resto * kb; W[:, 1] = resto * (1 - kb)
    W = liscia(W, 3, 0.5); W /= W.sum(1)[:, None]
    ordine = np.argsort(-W, axis=1)[:, :4]; w4 = np.take_along_axis(W, ordine, 1); w4[w4 < 0.02] = 0; w4 /= w4.sum(1)[:, None]
    q = np.floor(w4 * 255 + 0.5).astype(np.int64); q[:, 0] += 255 - q.sum(1); ordine = np.where(q > 0, ordine, 0)

    # ---- 4. scrive
    pos = np.array([o[2] for o in OSSA], np.float64); nodi = []
    for i, (nome, gen, _) in enumerate(OSSA): nodi.append({'name': nome, 'translation': [round(float(v), 5) for v in (pos[i] - (pos[gen] if gen >= 0 else 0))]})
    for i, (nome, gen, _) in enumerate(OSSA):
        if gen >= 0: nodi[gen].setdefault('children', []).append(i)
    ibm = np.tile(np.eye(4, dtype=np.float32), (len(OSSA), 1, 1)); ibm[:, 3, :3] = -pos; ibm = ibm.reshape(-1, 16)
    extra = {'NORMAL': (Ns[inv].astype(np.float32), 'VEC3', 5126, False), 'TEXCOORD_0': (UV.astype(np.float32), 'VEC2', 5126, False),
             'JOINTS_0': (ordine[inv].astype(np.uint8), 'VEC4', 5121, False), 'WEIGHTS_0': (q[inv].astype(np.uint8), 'VEC4', 5121, True)}
    scrivi(uscita, P, I, extra, nodi, True, jpg, ibm)
    if debug:
        TINTE = np.array([[.5, .5, .5], [.2, .2, .9], [1, .9, .2], [1, .2, .2], [1, .6, .6], [.2, 1, .2], [.6, 1, .6], [1, .2, 1], [1, .7, 1], [.2, 1, 1], [.7, 1, 1]])
        extra['COLOR_0'] = ((W @ TINTE)[inv].astype(np.float32), 'VEC3', 5126, False); scrivi(debug, P, I, extra, nodi, True, jpg, ibm)

if __name__ == '__main__':
    if len(sys.argv) >= 4 and sys.argv[1] == 'salda': salda(sys.argv[2], sys.argv[3])
    elif len(sys.argv) >= 5 and sys.argv[1] == 'fai': fai(*sys.argv[2:6])
    else: print(__doc__ or 'uso: salda <originale> <uscita> | fai <originale> <leggero> <uscita> [debug]'); sys.exit(1)
