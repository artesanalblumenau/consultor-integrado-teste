# Tira frasco, textos e selo do banner 5 do Luciano (ABU034) e guarda so o cenario: cena-pe.webp e cena-pc.webp.
# Uso (dentro da pasta montador, depois do figuras.py): python3 cenas.py ; as duas entram no figuras.js.
import cv2,numpy as np,base64,re
B=lambda i,s:cv2.GaussianBlur(i,(0,0),s)
def mistura(a,b,m,s):
    f=B(m.astype(np.float32),s)[...,None];return (a*(1-f)+b*f).astype(np.uint8)
def vazio(i,cx,base,alt,col):
    """tira o frasco pelo contorno dele e poe no lugar o fundo desfocado e a mesa, tirados de um pedaco limpo da foto (col)"""
    f=cv2.imdecode(np.frombuffer(base64.b64decode(re.search(r'frasco:"data:image/webp;base64,([^"]*)',open('figuras.js').read())[1]),np.uint8),cv2.IMREAD_UNCHANGED)[...,3]
    lg=int(alt*f.shape[1]/f.shape[0]);f=cv2.resize(f,(lg,alt));z=np.zeros(i.shape[:2],np.uint8);x0=int(cx-lg/2);y0=base-alt;z[y0:base,x0:x0+lg]=(f>60)*255
    z=cv2.dilate(z,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23)));z[base+4:]=0
    p=B(np.median(i[:,col[0]:col[1]],1,keepdims=True).astype(np.float32),9).reshape(-1,1,3);o=np.repeat(p,i.shape[1],1)
    x=np.arange(i.shape[1]);luz=.85+.15*np.exp(-((x-cx)/(lg*.45))**2);o=np.clip(o*luz[None,:,None],0,255).astype(np.uint8)
    return mistura(i,o,z>0,5)
# ---- em pe
i=cv2.imread('fontes/banner5-mobile.webp');h,w=i.shape[:2];g=cv2.cvtColor(i,cv2.COLOR_BGR2GRAY)
t=np.zeros((h,w),np.uint8);r=g[28:290,308:775]
t[28:290,308:775]=((r.astype(int)-B(cv2.erode(r,np.ones((61,61))),25))>26)*255;t[262:300,300:345]=0;t[240:300,700:800]=0
t=cv2.dilate(t,np.ones((17,17),np.uint8));t[296:]=0
p=cv2.inpaint(i,t,9,cv2.INPAINT_TELEA);z=cv2.dilate(t,np.ones((9,9),np.uint8))/255.;z[296:]=0;i=mistura(p,B(p,16),z,6)
# selo NOVO: repete para cima a cor logo abaixo da faixa
o=i.copy()
for x in range(0,372):
    y=int(max(0,262*(1-x/333.))+34);c=i[y:y+4,x].mean(0);o[:y,x]=c
z=np.zeros((h,w));cv2.fillPoly(z,[np.array([[0,0],[372,0],[0,292]])],1);i=mistura(i,B(o,12),z,4)
i=vazio(i,540,882,572,(1005,1075))
# estica para cima (fundo desfocado) e para baixo (mesa escurecendo): serve do 4:5 ao Stories
C,D=250,1410;a=np.zeros((C+D,w,3),np.uint8);a[C:C+975]=i[:975]
topo=np.repeat(B(i,14)[6:7],C,0);k=np.linspace(.55,1,C)[:,None,None];a[:C]=topo*k
esp=B(i[540:975][::-1],34);esp=cv2.resize(esp,(w,D-975));k=np.linspace(.85,.18,D-975)[:,None,None];a[C+975:]=esp*k
z=np.zeros(a.shape[:2]);z[C-20:C+14]=1;z[C+955:C+995]=1;a=mistura(a,B(a,12),z,9)
cv2.imwrite('cena-pe.webp',a,[cv2.IMWRITE_WEBP_QUALITY,84])
# ---- computador
i=cv2.imread('fontes/banner5.webp');h,w=i.shape[:2];o=i.copy()
g=cv2.cvtColor(i,cv2.COLOR_BGR2GRAY)
z=np.zeros((h,w),np.uint8);cv2.fillPoly(z,[np.array([[0,0],[335,0],[0,262]])],255);z[20:322,300:870]=255;z[334:534,110:928]=255
L=np.repeat(B(i,20)[:,945:946],w,1)                          # coluna limpa entre o texto e a taca
R=B(i,20)
o=np.where(z[...,None]>0,(L*.9).astype(np.uint8),i)
o=mistura(i,o,(z>0)*1.,1);o2=B(o,60);m=np.zeros((h,w));m[:,:905]=1
o=mistura(o,o2,m,30)
k=np.interp(np.arange(w),[0,780,1010],[.42,.5,1])[None,:,None];o=(o*k).astype(np.uint8)
o=vazio(o,1381,520,500,(1880,2040))
cv2.imwrite('cena-pc.webp',o,[cv2.IMWRITE_WEBP_QUALITY,84])
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
s=open('figuras.js').read();s=re.sub(r' cena(Pe|Pc):"[^"]*",\n','',s)
s=s.replace(' letras:[',f' cenaPe:"data:image/webp;base64,{b("cena-pe.webp")}",\n cenaPc:"data:image/webp;base64,{b("cena-pc.webp")}",\n letras:[',1)
open('figuras.js','w').write(s);print(len(s)//1024,'KB')
