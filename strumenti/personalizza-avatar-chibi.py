#!/usr/bin/env python3
# Rende personalizzabile l'avatar "chibi" (dicembre 2026): da modelli/avatar-chibi.glb (fatto da prepara-avatar-chibi.py) e dal modello
# originale di Boris (Meshy, 890 mila triangoli) scrive un nuovo modelli/avatar-chibi.glb con:
#   - la testa SENZA capelli (i capelli si stringono sul cranio liscio, fronte e tempie lisciate; le pettinature le fa il gioco),
#     sopracciglia rifatte uguali (una era sotto il ciuffo), tempia destra copiata dalla sinistra;
#   - texture "neutra": i vestiti e la pelle diventano grigi chiari, il viso resta dipinto; i colori li mette il gioco;
#   - maschera delle zone (PNG 1024x512, due riquadri: pelle/maglia/pantaloni e scarpe/dettagli), nel posto della emissiveTexture;
#   - attributo _ARTO (coordinata lungo braccia e gambe: maniche e pantaloni corti);
#   - morph target 0 "senza-cappuccio" (il cappuccio della felpa si stringe in un colletto);
#   - i capelli originali come mesh a parte ("capelli-ribelle", la pettinatura 0).
#   pip install numpy scipy pillow
#   python3 -I strumenti/personalizza-avatar-chibi.py  originale-meshy.glb  base-senza-personalizzazione.glb  modelli/avatar-chibi.glb  [cartella di lavoro]
# La "base" e' il .glb uscito da prepara-avatar-chibi.py (una copia e' in project files: the-borg/avatar-personalizzato/sorgenti/).
# Lavora a fasi (A: colori dell'originale su ogni punto della texture; B: zone; C: testa liscia; D: texture, maschera e file).
import sys, os, json, struct, io
import numpy as np
from PIL import Image
from scipy import ndimage, sparse
from scipy.spatial import cKDTree
QUI = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(QUI, 'prepara-avatar-chibi.py')).read().split("if __name__")[0], 'prepara', 'exec'))
ORIG, BASE, USCITA = [os.path.abspath(a) for a in sys.argv[1:4]]
LAV = os.path.abspath(sys.argv[4]) if len(sys.argv) > 4 else '/tmp/chibi-lavoro'
os.makedirs(LAV, exist_ok=True); os.chdir(LAV)
TEX0 = os.path.join(LAV, 'orig_tex0.png')

def tex0():
    jo, bo = leggi(ORIG); pr = jo['meshes'][0]['primitives'][0]; it = jo['textures'][jo['materials'][pr['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    Image.open(io.BytesIO(immagine(jo, bo, it))).convert('RGB').save(TEX0)

# ================= fase A =================
def faseA():
    # stage A: per-texel surface point of the low-poly + nearest original colour (cached)
    import sys, json, struct, io, numpy as np
    from PIL import Image
    from scipy import ndimage
    from scipy.spatial import cKDTree
    js,b=leggi(BASE); pr=js['meshes'][0]['primitives'][0]; at=pr['attributes']
    P=acc(js,b,at['POSITION']).astype(np.float64); N=acc(js,b,at['NORMAL']).astype(np.float64); UV=acc(js,b,at['TEXCOORD_0']).astype(np.float64)
    J=acc(js,b,at['JOINTS_0']); W=acc(js,b,at['WEIGHTS_0']); I=acc(js,b,pr['indices']).reshape(-1,3).astype(np.int64)
    print(P.shape,I.shape,P.min(0),P.max(0),UV.min(0),UV.max(0))
    jo,bo,pro,Po,Io=originale(ORIG); Po=Po.copy(); Po[:,1]-=Po[:,1].min()
    UVo=acc(jo,bo,pro['attributes']['TEXCOORD_0']).astype(np.float64)
    tex0=np.asarray(Image.open(TEX0).convert('RGB')).astype(np.float32); L0=tex0.shape[0]
    masc=np.zeros((L0,L0),bool); tri=UVo[Io]*L0; lato=(tri.max(1)-tri.min(1)).max(1)
    for nmax in (1,2,4,8,16,32,64,128,1e9):
        gr=tri[(lato<=nmax)&(lato>nmax/2 if nmax>1 else True)]
        if not len(gr): continue
        m=int(min(nmax,256))*2+1
        for i in range(m+1):
            for j in range(m+1-i):
                q=gr[:,0]*(i/m)+gr[:,1]*(j/m)+gr[:,2]*((m-i-j)/m)
                masc[np.clip(q[:,1].astype(int),0,L0-1),np.clip(q[:,0].astype(int),0,L0-1)]=True
    _,idx=ndimage.distance_transform_edt(~masc,return_indices=True); tex0=tex0[idx[0],idx[1]]
    albero=cKDTree(Po[Io].mean(1))
    A,Bv,C=Po[Io[:,0]],Po[Io[:,1]],Po[Io[:,2]]; No=np.cross(Bv-A,C-A); No/=np.linalg.norm(No,axis=1)[:,None]+1e-20
    L=2048
    triPix=np.full((L,L),-1,np.int64); bar=np.zeros((L,L,3),np.float32); uvp=UV*L
    for t in range(len(I)):
        p0,p1,p2=uvp[I[t]]; x0,x1=int(np.floor(min(p0[0],p1[0],p2[0])-1)),int(np.ceil(max(p0[0],p1[0],p2[0])+1)); y0,y1=int(np.floor(min(p0[1],p1[1],p2[1])-1)),int(np.ceil(max(p0[1],p1[1],p2[1])+1))
        x0,y0,x1,y1=max(x0,0),max(y0,0),min(x1,L-1),min(y1,L-1)
        if x1<x0 or y1<y0: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
        den=(p1[1]-p2[1])*(p0[0]-p2[0])+(p2[0]-p1[0])*(p0[1]-p2[1])
        if abs(den)<1e-12: continue
        w0=((p1[1]-p2[1])*(gx-p2[0])+(p2[0]-p1[0])*(gy-p2[1]))/den; w1=((p2[1]-p0[1])*(gx-p2[0])+(p0[0]-p2[0])*(gy-p2[1]))/den; w2=1-w0-w1
        eps=1.0/max(1.0,np.sqrt(abs(den)))
        dentro=(w0>=-eps)&(w1>=-eps)&(w2>=-eps); pieno=(w0>=0)&(w1>=0)&(w2>=0)
        sub=triPix[y0:y1+1,x0:x1+1]; metti=pieno|(dentro&(sub<0)); sub[metti]=t
        bar[y0:y1+1,x0:x1+1][metti]=np.stack([w0,w1,w2],-1)[metti]
    py,px=np.nonzero(triPix>=0); tt=triPix[py,px]; ww=bar[py,px].astype(np.float64)
    pt=(P[I[tt]]*ww[:,:,None]).sum(1)
    nl=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); nl/=np.linalg.norm(nl,axis=1)[:,None]+1e-20; npt=nl[tt]
    col=np.zeros((len(pt),3),np.float32); K=8; CH=400000
    for s in range(0,len(pt),CH):
        p=pt[s:s+CH]; _,tc=albero.query(p,k=K,workers=-1)
        a,e1,e2=A[tc],Bv[tc]-A[tc],C[tc]-A[tc]; v=p[:,None,:]-a
        d00,d01,d11,d20,d21=(e1*e1).sum(-1),(e1*e2).sum(-1),(e2*e2).sum(-1),(v*e1).sum(-1),(v*e2).sum(-1); dn=d00*d11-d01*d01+1e-30
        b1=np.clip((d11*d20-d01*d21)/dn,0,1); b2=np.clip((d00*d21-d01*d20)/dn,0,1); b0=np.clip(1-b1-b2,0,1); sm=b0+b1+b2; b0,b1,b2=b0/sm,b1/sm,b2/sm
        dist=np.linalg.norm(v-e1*b1[...,None]-e2*b2[...,None],axis=-1)
        dist=dist+np.where((No[tc]*npt[s:s+CH][:,None,:]).sum(-1)>0.1,0,0.02)
        r=np.arange(len(p)); j=dist.argmin(1); ti=Io[tc[r,j]]; b0,b1,b2=b0[r,j],b1[r,j],b2[r,j]
        uv=UVo[ti[:,0]]*b0[:,None]+UVo[ti[:,1]]*b1[:,None]+UVo[ti[:,2]]*b2[:,None]
        fx=np.clip(uv[:,0]*L0-0.5,0,L0-1.001); fy=np.clip(uv[:,1]*L0-0.5,0,L0-1.001); ix,iy=fx.astype(int),fy.astype(int); ax,ay=(fx-ix)[:,None],(fy-iy)[:,None]
        col[s:s+CH]=tex0[iy,ix]*(1-ax)*(1-ay)+tex0[iy,ix+1]*ax*(1-ay)+tex0[iy+1,ix]*(1-ax)*ay+tex0[iy+1,ix+1]*ax*ay
    np.savez('A.npz',P=P,N=N,UV=UV,J=J,W=W,I=I,py=py,px=px,tt=tt,ww=ww.astype(np.float32),pt=pt.astype(np.float32),col=col,L=L)
    # colore per vertice (media dei texel vicini): piu' semplice dal punto piu' vicino dell'originale
    _,tc=albero.query(P,k=1); ti=Io[tc]; uv=UVo[ti].mean(1); vc=tex0[np.clip((uv[:,1]*L0).astype(int),0,L0-1),np.clip((uv[:,0]*L0).astype(int),0,L0-1)]
    np.save('vcol.npy',vc)
    print('ok',len(pt))


# ================= fase B =================
def faseB():
    from scipy import ndimage
    d=np.load('A.npz'); pt=d['pt'].astype(np.float64); col=d['col']; P=d['P']; J=d['J']; W=d['W'].astype(np.float64)/255; I=d['I']; tt=d['tt']; ww=d['ww']; py=d['py']; px=d['px']; L=int(d['L'])
    lum=col.mean(1); warm=col[:,0]-col[:,2]
    # pesi per osso interpolati sui texel
    WB=np.zeros((len(P),11)); 
    for k in range(4): np.add.at(WB,(np.arange(len(P)),J[:,k]),W[:,k])
    wb=(WB[I[tt]]*ww[:,:,None]).sum(1)
    arm=wb[:,3:7].sum(1); head=wb[:,2]; leg=wb[:,7:11].sum(1)
    x,y,z=pt[:,0],pt[:,1],pt[:,2]
    skin=(col[:,0]>150)&(warm>45)
    white=(lum>110)&~skin
    dark=lum<=110
    # --- tratti del viso: scuri, sulla faccia, vicini alla superficie liscia del viso
    faccia=(z>0.15)&(np.abs(x)<0.25)&(y>1.2)&(y<1.6)
    fs=faccia&skin
    # superficie del viso: polinomio in (x,y) sui punti di pelle
    def base(x,y): 
        X=x/0.25; Y=(y-1.4)/0.2
        return np.stack([np.ones_like(X),X*X,Y,Y*Y,X*X*Y,X**4,Y**3,X*X*Y*Y,Y**4],1)
    A=base(x[fs][::5],y[fs][::5]); co,*_=np.linalg.lstsq(A,z[fs][::5],rcond=None)
    zf=base(x,y)@co
    print('face fit resid',np.abs(z[fs]-zf[fs]).mean(), np.percentile(z[fs]-zf[fs],[1,99]))
    occhi=( ((np.abs(x)-0.085)/0.05)**2+((y-1.405)/0.075)**2<1 )
    sopr=(np.abs(x)>0.03)&(np.abs(x)<0.19)&(y>1.42)&(y<1.535)
    tratto=faccia&~skin&((occhi&(z-zf<0.02))|(sopr&dark&(z-zf<float(__import__('os').environ.get('SOPR','0.009')))))
    bocca=faccia&(y<1.33)&~skin
    tratto|=bocca
    capelli=dark&~tratto&(y>1.13)&((y>1.27)|(warm>4.5))&(head>0.3)
    np.savez('B_cls.npz',skin=skin,white=white,tratto=tratto,capelli=capelli,arm=arm.astype(np.float32),head=head.astype(np.float32),leg=leg.astype(np.float32))


# ================= fase C =================
def faseC():
    from scipy import ndimage, sparse
    d=np.load('A.npz'); pt=d['pt'].astype(np.float64); col=d['col']; P=d['P'].copy(); N0=d['N']; UV=d['UV']; J=d['J']; W=d['W']; I=d['I']; tt=d['tt']; ww=d['ww']; py=d['py']; px=d['px']; L=int(d['L'])
    c=np.load('B_cls.npz'); skin=c['skin']; white=c['white']; tratto=c['tratto']; capelli=c['capelli']; armT=c['arm']; headT=c['head']; legT=c['leg']
    nv=len(P)
    # ---- classe "capelli" per vertice (frazione dei texel dei triangoli attorno)
    num=np.zeros(nv); den=np.zeros(nv)
    for k in range(3):
        np.add.at(num,I[tt,k],ww[:,k]*capelli); np.add.at(den,I[tt,k],ww[:,k])
    fr=num/np.maximum(den,1e-9)
    # vertici saldati
    U,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); nu=len(U)
    frU=np.zeros(nu); cnt=np.zeros(nu); np.add.at(frU,inv,fr); np.add.at(cnt,inv,1); frU/=cnt
    hairU=frU>0.5
    Iu=inv[I]
    E=np.concatenate([Iu[:,[0,1]],Iu[:,[1,2]],Iu[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]])
    Adj=sparse.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(nu,nu)).tocsr(); Adj.data[:]=1
    deg=np.asarray(Adj.sum(1)).ravel(); Dinv=sparse.diags(1/np.maximum(deg,1))
    # toglie isolette (vertici capelli isolati / buchi)
    for _ in range(2):
        f=Dinv@(Adj@hairU.astype(float)); hairU=np.where(f>0.7,True,np.where(f<0.3,False,hairU))
    print('vertici capelli',hairU.sum(),'di',nu)
    triH=hairU[Iu].sum(1)
    # ---- pettinatura originale (Ribelle): triangoli con almeno 2 vertici di capelli
    selH=triH>=2; Ih=Iu[selH]; usati=np.unique(Ih); rim=np.full(nu,-1); rim[usati]=np.arange(len(usati)); 
    Ph=U[usati]; Ih=rim[Ih]
    print('capelli originali: vertici',len(Ph),'triangoli',len(Ih))
    # ---- cranio
    C=np.array([0,1.44,0.02]); 
    def cranio(u):
        ax=0.30; ay=np.where(u[:,1]>0,0.33,0.30); az=np.where(u[:,2]>0,0.305,0.31); n=2.3
        r=(np.abs(u[:,0]/ax)**n+np.abs(u[:,1]/ay)**n+np.abs(u[:,2]/az)**n)**(-1/n)
        return r*(1-0.08*np.where(u[:,1]<0,u[:,1]**2,0))
    def proj(p):
        v=p-C; l=np.linalg.norm(v,axis=1)+1e-12; u=v/l[:,None]; return C+u*cranio(u)[:,None]
    def normc(p):
        e=1e-4; v=p-C; l=np.linalg.norm(v,axis=1); u=v/l[:,None]
        # gradiente numerico della funzione implicita f = |v| / rho(u)
        g=np.zeros_like(p)
        for k in range(3):
            dp=np.zeros(3); dp[k]=e
            def F(q): w=q-C; ll=np.linalg.norm(w,axis=1); return ll/cranio(w/ll[:,None])
            g[:,k]=(F(p+dp)-F(p-dp))/(2*e)
        return g/np.linalg.norm(g,axis=1)[:,None]
    # distanza (in anelli) dal bordo dei capelli
    dist=np.where(hairU,99,0).astype(float)
    for it in range(12):
        nb=Adj@sparse.diags(np.ones(nu)); 
        m=np.full(nu,99.0)
        # min dei vicini
        co=Adj.tocoo(); np.minimum.at(m,co.row,dist[co.col]); dist=np.where(hairU,np.minimum(dist,m+1),0)
    band=np.clip((dist-1)/6,0,1); band=band*band*(3-2*band)
    Q=U.copy(); Q[hairU]=proj(U[hairU])
    r1=(Adj@hairU.astype(float))>0; r2=(Adj@r1.astype(float))>0; orlo=r2&~hairU&(U[:,1]>1.3)
    for it in range(80):
        avg=Dinv@(Adj@Q); Qn=Q.copy(); Qn[hairU]=avg[hairU]; pr=proj(Qn)
        Qn[hairU]=(Qn+(pr-Qn)*np.maximum(band,0.6)[:,None])[hairU]
        if it<60: Qn[orlo]=(Q*0.5+avg*0.5)[orlo]
        Q=Qn
    # fronte e tempie: la pelle sotto i capelli aveva i solchi delle ciocche: si liscia (i tratti del viso stanno nella texture)
    zonaF=~hairU&(U[:,1]>1.49)
    for it in range(40):
        avg=Dinv@(Adj@Q); Q[zonaF]=avg[zonaF]
    # normali: geometriche (pesate per area) lisciate, poi verso quelle del cranio
    fn=np.cross(Q[Iu[:,1]]-Q[Iu[:,0]],Q[Iu[:,2]]-Q[Iu[:,0]])
    ng=np.zeros((nu,3)); 
    an=normc(Q)
    # i triangoli girati al contrario (pieghe) non contano
    ctr=Q[Iu].mean(1); good=(fn*(ctr-C)).sum(1)>0; headTri=hairU[Iu].any(1)
    fw=np.where(headTri&~good,0,1)[:,None]*fn
    for k in range(3): np.add.at(ng,Iu[:,k],fw)
    ng/=np.linalg.norm(ng,axis=1)[:,None]+1e-12
    for it in range(4):
        s=Dinv@(Adj@ng); s/=np.linalg.norm(s,axis=1)[:,None]+1e-12; ng[hairU]=s[hairU]
    bandF=np.where(zonaF,0.0,band)
    nn=ng*(1-bandF[:,None])+an*bandF[:,None]; nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-12
    P2=Q[inv]; N2=N0.copy(); hv=hairU[inv]; 
    # anche i vertici di pelle attaccati ai capelli prendono la normale nuova (bordo morbido)
    vicino=(Adj@hairU.astype(float))>0
    sel=hv|vicino[inv]|zonaF[inv]
    N2[sel]=nn[inv][sel]
    # normali dei capelli originali
    fnh=np.cross(Ph[Ih[:,1]]-Ph[Ih[:,0]],Ph[Ih[:,2]]-Ph[Ih[:,0]]); Nh=np.zeros_like(Ph)
    for k in range(3): np.add.at(Nh,Ih[:,k],fnh)
    Nh/=np.linalg.norm(Nh,axis=1)[:,None]+1e-12
    np.savez('C_geo.npz',P2=P2,N2=N2,Ph=Ph,Nh=Nh,Ih=Ih,hairV=hv,inv=inv)
    print('testa: y max',P2[:,1].max())
    # controllo: punti dei texel sulla nuova forma


# ================= fase D =================
def faseD():
    import numpy as np; from PIL import Image
    from scipy import ndimage
    d=np.load('A.npz'); pt=d['pt'].astype(np.float64); col=d['col']; P=d['P']; UV=d['UV']; J=d['J']; W=d['W']; I=d['I']; tt=d['tt']; ww=d['ww']; py=d['py']; px=d['px']; L=int(d['L'])
    c=np.load('B_cls.npz'); skin=c['skin']; tratto=c['tratto']; capelli=c['capelli']; armT=c['arm']; headT=c['head']
    g=np.load('C_geo.npz'); P2=g['P2']; N2=g['N2']; Ph=g['Ph']; Nh=g['Nh']; Ih=g['Ih']
    lum=col.mean(1); warm=col[:,0]-col[:,2]; y=pt[:,1]; dark=lum<=110
    ORLO=0.645
    SKIN,TOP,PANT,SHOE,DET,NONE=0,1,2,3,4,5
    cl=np.full(len(pt),NONE)
    testa=(headT>0.5)
    braccio=armT>0.5
    cl[testa]=SKIN
    cl[testa&dark&~capelli&(y<1.27)]=TOP                      # cappuccio
    cl[~testa&skin]=SKIN
    su=~testa&~skin&(braccio|(y>ORLO))
    cl[su&dark]=TOP; cl[su&~dark]=DET
    giu=~testa&~skin&~braccio&(y<=ORLO)
    cl[giu]=PANT; scarpa=giu&(y<0.23)&(lum>62); cl[scarpa]=SHOE; cl[giu&(y<0.04)&(lum>62)]=NONE
    cl[tratto]=NONE
    hT=g['hairV'][I].sum(1)>=2
    inH=hT[tt]&(cl==NONE)&(np.abs(pt[:,1]-1.405)>0.08); cl[inH]=SKIN
    from scipy.spatial import cKDTree
    # fronte e sopracciglia: la meta' destra (coperta dal ciuffo nel modello) copiata a specchio dalla sinistra
    pt2=(P2[I[tt]]*ww[:,:,None]).sum(1)
    # sopracciglia: la forma di quella sinistra (visibile) presa su una griglia (x, y) e rimessa a specchio su tutte e due
    zona=(pt2[:,1]>1.43)&(pt2[:,1]<1.6)&(pt2[:,2]>0.12)&testa
    vero=zona&~hT[tt]
    occ3=((np.abs(pt2[:,0])-0.085)/0.06)**2+((pt2[:,1]-1.405)/0.08)**2<1
    src_=vero&(pt2[:,0]>0.02)&tratto&(np.abs(pt[:,1]-1.405)>0.06)&~occ3
    R=0.003; gx=np.round(pt2[src_,0]/R).astype(int); gy=np.round((pt2[src_,1]-1.4)/R).astype(int)
    grid=np.zeros((200,120),bool); grid[gx,gy]=True; grid=ndimage.binary_closing(grid,iterations=2)
    cel=lambda q:(np.clip(np.round(np.abs(q[:,0])/R).astype(int),0,199),np.clip(np.round((q[:,1]-1.4)/R).astype(int),0,119))
    brow=zona&grid[cel(pt2)]&(np.abs(pt[:,1]-1.405)>0.06)&~occ3
    pulisci=zona&(np.abs(pt[:,1]-1.405)>0.06)&(cl==NONE)&~brow
    cl[pulisci]=SKIN; skin[pulisci]=True; col[pulisci]=rif0=np.median(col[testa&skin&(pt[:,1]>1.5)&(pt[:,2]>0.2)],axis=0)
    bc=np.median(col[src_],axis=0); cl[brow]=NONE; col[brow]=bc; print('sopracciglia',src_.sum(),brow.sum())
    fr=skin&testa&(y>1.5)&(y<1.62)&(np.abs(pt[:,0])<0.15)&(pt[:,2]>0.2); rif=np.median(col[fr],axis=0); print('pelle di riferimento',rif)
    T=np.zeros((len(pt),3),np.float32)
    T[cl==NONE]=col[cl==NONE]/255
    s=cl==SKIN; T[s]=np.where((skin[s]&~hT[tt][s])[:,None],np.clip(col[s]/rif*0.92,0,1),0.92)
    # fronte e tempie pulite: sopra le sopracciglia pelle uniforme; la tempia destra (sotto il ciuffo nel modello) copiata dalla sinistra
    s=(cl==SKIN)&testa; T[s&(pt2[:,1]>1.47)&~brow]=np.median(T[s&(pt2[:,1]>1.47)&(pt2[:,2]>0.2)],axis=0)
    vis=testa&~hT[tt]&((cl==SKIN)|(cl==NONE))
    occ2=((np.abs(pt2[:,0])-0.085)/0.065)**2+((pt2[:,1]-1.405)/0.09)**2<1
    dst=vis&(pt2[:,0]<-0.1)&(pt2[:,1]>1.28)&(pt2[:,1]<=1.5)&~brow&~((np.abs(pt2[:,0])<0.21)&(pt2[:,1]>1.43)&~occ2); src_=vis&(pt2[:,0]>0.1)&(pt2[:,1]>1.25)&(pt2[:,1]<=1.53)
    _,j=cKDTree(pt2[src_]).query(pt2[dst]*[-1,1,1]); jj=np.nonzero(src_)[0][j]; cl[dst]=cl[jj]; col[dst]=col[jj]
    T[dst]=np.where((cl[dst]==SKIN)[:,None],T[jj],col[jj]/255)
    occ3=((np.abs(pt2[:,0])-0.085)/0.06)**2+((pt2[:,1]-1.405)/0.08)**2<1
    ref=testa&(cl==NONE)&(pt2[:,0]>0.03)&(np.abs(pt2[:,1]-1.41)<0.05)&~brow; xm=np.percentile(pt2[ref,0],99.5); print('occhio fino a x',xm)
    fuori=testa&(cl==NONE)&(pt2[:,0]<-xm-0.004)&(np.abs(pt2[:,1]-1.41)<0.07)&~brow; cl[fuori]=SKIN; T[fuori]=T[(cl==SKIN)&testa&(np.abs(pt2[:,1]-1.41)<0.05)&(pt2[:,0]<-0.15)&(pt2[:,2]>0.1)].mean(0); print('segni tolti',fuori.sum())
    via=testa&~hT[tt]&(cl==NONE)&(pt2[:,1]>1.44)&~brow&~occ3; cl[via]=SKIN; T[via]=np.median(T[(cl==SKIN)&testa&(pt2[:,1]>1.47)&(pt2[:,2]>0.2)],axis=0); print('puliti',via.sum())
    for k,ref in ((TOP,35.0),(PANT,35.0)):
        s=cl==k; T[s]=np.clip(0.9*(0.7+0.3*lum[s]/ref),0.75,1.0)[:,None]
    s=cl==SHOE; T[s]=np.clip(lum[s]/240,0.45,1)[:,None]
    s=cl==DET; T[s]=np.clip(lum[s]/235,0.3,1)[:,None]
    # tratti del viso (occhi, bocca, sopracciglia): i punti di bordo sono un misto di linea scura e pelle; la parte di pelle segue
    # il colore di pelle scelto (niente alone chiaro attorno agli occhi sulla pelle scura)
    M=np.zeros((len(pt),6),np.float32); M[np.arange(len(pt)),cl]=1
    f_=testa&(cl==NONE); c_=col[f_].astype(np.float64); Lc=np.array([38.,26.,26.]); R=rif.astype(np.float64)
    d_=R-Lc; s_=np.clip(((c_-Lc)@d_)/(d_@d_),0,1); res=np.linalg.norm(c_-(Lc+s_[:,None]*d_),axis=1); s_=np.where(res<40,s_,0)
    M[np.nonzero(f_)[0],0]=s_; T[f_]=(c_/255)/(s_[:,None]*(R/255)+(1-s_[:,None]))
    print('bordi dei tratti misti', (s_>0.05).sum())
    def stendi(v):
        a=np.zeros((L,L)+v.shape[1:],np.float32); a[py,px]=v; vuoto=np.ones((L,L),bool); vuoto[py,px]=False
        _,idx=ndimage.distance_transform_edt(vuoto,return_indices=True); return a[idx[0],idx[1]]
    tex=stendi(T)
    mk=stendi(M[:,:5])
    texI=Image.fromarray(np.clip(tex*255+0.5,0,255).astype(np.uint8)).resize((1024,1024),Image.LANCZOS)
    def cella(a): return Image.fromarray(np.clip(a*255+0.5,0,255).astype(np.uint8)).resize((512,512),Image.BOX)
    mA=cella(mk[:,:,:3]); mB=cella(np.concatenate([mk[:,:,3:5],np.zeros((L,L,1),np.float32)],2))
    mask=Image.new('RGB',(1024,512)); mask.paste(mA,(0,0)); mask.paste(mB,(512,0))
    b1=io.BytesIO(); texI.save(b1,'JPEG',quality=90,optimize=True,subsampling=0); b2=io.BytesIO(); mask.save(b2,'PNG',optimize=True)
    texI.save('tex.png'); mask.save('mask.png'); print('texture',len(b1.getvalue()),'maschera',len(b2.getvalue()))
    # ---- coordinate lungo gli arti
    WB=np.zeros((len(P),11)); 
    for k in range(4): np.add.at(WB,(np.arange(len(P)),J[:,k]),W[:,k]/255)
    aw=WB[:,3:7].sum(1); lw=WB[:,7:11].sum(1)
    x=P[:,0]; sx=np.sign(x)
    dirb=np.array([0.19721,-0.18441]); lb=np.linalg.norm(dirb); dirb/=lb
    ta=((np.abs(x)-0.235)*dirb[0]+(P[:,1]-1.01153)*dirb[1])/(2*lb)
    arto=np.zeros((len(P),2),np.float32); arto[:,0]=np.where(aw>0.5,np.clip(ta,0,1.5),-1); arto[:,1]=np.where((lw>0.5),np.clip((0.4515-P[:,1])/(0.4515-0.12),0,1.5),-1)
    np.savez('D.npz',arto=arto)
    # ---- variante senza cappuccio (morph target 0): il cappuccio si stringe attorno al collo e diventa un colletto
    vT=np.zeros(len(P)); vD=np.zeros(len(P))
    np.add.at(vT,I[tt,0],(cl==TOP)*ww[:,0]); np.add.at(vD,I[tt,0],ww[:,0])
    np.add.at(vT,I[tt,1],(cl==TOP)*ww[:,1]); np.add.at(vD,I[tt,1],ww[:,1]); np.add.at(vT,I[tt,2],(cl==TOP)*ww[:,2]); np.add.at(vD,I[tt,2],ww[:,2])
    topV=vT/np.maximum(vD,1e-9)>0.3
    WBv=np.zeros((len(P),11))
    for k in range(4): np.add.at(WBv,(np.arange(len(P)),J[:,k]),W[:,k]/255)
    cz=0.0; yy=P2[:,1]; r=np.hypot(P2[:,0],P2[:,2]-cz)
    rmax=np.interp(yy,[0.9,0.97,1.03,1.09,1.15,1.25],[0.4,0.215,0.15,0.118,0.105,0.1])
    k=np.clip((yy-0.9)/0.05,0,1)*(WBv[:,3:7].sum(1)<0.6)*(WBv[:,2]<0.7)*topV
    rn=np.where(r>rmax,rmax+(r-rmax)*0.15,r); f=np.where(r>1e-6,rn/np.maximum(r,1e-6),1)
    dP=np.zeros_like(P2); dP[:,0]=(P2[:,0]*f-P2[:,0])*k; dP[:,2]=((P2[:,2]-cz)*f-(P2[:,2]-cz))*k
    dP[:,1]=-np.clip(yy-1.08,0,None)*0.5*k
    print('vertici del cappuccio mossi',(np.abs(dP).sum(1)>1e-4).sum())
    # ---- scrive il glb
    js,b=leggi(BASE); nodi=js['nodes'][:11]; ibm=acc(js,b,js['skins'][0]['inverseBindMatrices'])
    pezzi=[];viste=[];accs=[]
    def agg(dati,target=None):
        off=sum(len(p) for p in pezzi); raw=dati if isinstance(dati,bytes) else dati.tobytes(); pezzi.append(raw+b'\0'*((-len(raw))%4)); v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
        if target: v['target']=target
        viste.append(v); return len(viste)-1
    def ac(dati,tipo,ct,target=34962,norm=False,mm=False):
        a={'bufferView':agg(dati,target),'componentType':ct,'count':len(dati),'type':tipo}
        if norm: a['normalized']=True
        if mm: a['min']=dati.min(0).tolist(); a['max']=dati.max(0).tolist()
        accs.append(a); return len(accs)-1
    f32=np.float32
    att={'POSITION':ac(P2.astype(f32),'VEC3',5126,mm=True),'NORMAL':ac(N2.astype(f32),'VEC3',5126),'TEXCOORD_0':ac(UV.astype(f32),'VEC2',5126),'JOINTS_0':ac(J.astype(np.uint8),'VEC4',5121),'WEIGHTS_0':ac(W.astype(np.uint8),'VEC4',5121,norm=True),'_ARTO':ac(arto,'VEC2',5126)}
    prim={'attributes':att,'indices':ac(I.astype(np.uint16).reshape(-1,1),'SCALAR',5123,target=34963),'material':0,'targets':[{'POSITION':ac(dP.astype(f32),'VEC3',5126,mm=True)}]}
    attH={'POSITION':ac(Ph.astype(f32),'VEC3',5126,mm=True),'NORMAL':ac(Nh.astype(f32),'VEC3',5126)}
    primH={'attributes':attH,'indices':ac(Ih.astype(np.uint16).reshape(-1,1),'SCALAR',5123,target=34963)}
    G={'asset':{'version':'2.0','generator':'the-borg strumenti/personalizza-avatar-chibi.py'},'scene':0,
     'meshes':[{'name':'avatar-chibi','primitives':[prim],'weights':[0],'extras':{'targetNames':['senza-cappuccio']}},{'name':'capelli-ribelle','primitives':[primH]}],
     'nodes':nodi+[{'name':'avatar-chibi','mesh':0,'skin':0},{'name':'capelli-ribelle','mesh':1}],'scenes':[{'nodes':[0,11,12]}],
     'skins':[{'joints':list(range(11)),'inverseBindMatrices':ac(ibm.astype(f32),'MAT4',5126,target=None),'skeleton':0}],
     'materials':[{'name':'chibi','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1},'emissiveTexture':{'index':1},'emissiveFactor':[0,0,0]}],
     'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071},{'magFilter':9729,'minFilter':9729,'wrapS':33071,'wrapT':33071}],
     'textures':[{'source':0,'sampler':0},{'source':1,'sampler':1}],
     'images':[{'bufferView':agg(b1.getvalue()),'mimeType':'image/jpeg'},{'bufferView':agg(b2.getvalue()),'mimeType':'image/png'}]}
    G['accessors']=accs; G['bufferViews']=viste; binb=b''.join(pezzi); G['buffers']=[{'byteLength':len(binb)}]
    jb=json.dumps(G,separators=(',',':')).encode(); jb+=b' '*((-len(jb))%4)
    out=USCITA
    open(out,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(jb)+8+len(binb))+struct.pack('<I',len(jb))+b'JSON'+jb+struct.pack('<I',len(binb))+b'BIN\0'+binb)
    print('scritto',out,12+16+len(jb)+len(binb))

if __name__ == '__main__':
    tex0(); faseA(); faseB(); faseC(); faseD()
