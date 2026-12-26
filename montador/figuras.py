import cv2,numpy as np,base64,io
from PIL import Image
R='/home/claude/consultor-integrado-teste/public/site/imagens/'
a=np.array(Image.open(R+'informacoes/frasco-60ml-medidas.png').convert('RGB'))[230:1290,380:950]
bg=cv2.GaussianBlur(a,(0,0),1).astype(int)
d=np.abs(bg-np.array([249,242,236])).max(2)
m=(d>26).astype(np.uint8)*255
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
c=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)
m=np.zeros_like(m);cv2.drawContours(m,[c],-1,255,-1)
m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((25,25),np.uint8))
m=cv2.erode(m,np.ones((5,5),np.uint8));m=cv2.GaussianBlur(m,(0,0),1.2)
m[1049:]=0
x,y,w,h=cv2.boundingRect((m>20).astype(np.uint8));print('caixa',x,y,w,h)
Image.fromarray(np.dstack([a,m])[y:y+h,x:x+w]).save('frasco.webp',quality=90)
L=a[495:592,40:520].min(2).astype(float);L=a[495:592,40:520].max(2).astype(float)
s=np.clip((150-L)/85,0,1)*255
Image.fromarray(np.dstack([np.zeros((*s.shape,3)),s]).astype(np.uint8)).save('assinatura.webp',lossless=True)
Image.open(R+'mascote-ab-bracos-cruzados-mobile.png').save('consultor.webp',quality=92)
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
N='node_modules/@fontsource/'
fs=[('Playfair','700',N+'playfair-display/files/playfair-display-latin-700-normal.woff2')]+[('Poppins',p,N+f'poppins/files/poppins-latin-{p}-normal.woff2') for p in('400','500','600')]+[('Nunito','800',N+'nunito/files/nunito-latin-800-normal.woff2')]
o='// Figuras e letras do montador (geradas por figuras.py). Recorte do frasco na foto original: x,y,w,h\nwindow.FIG={\n recorte:[%d,%d,%d,%d],\n'%(x,y,w,h)
for n in('frasco','assinatura','consultor'):o+=f' {n}:"data:image/webp;base64,{b(n+".webp")}",\n'
o+=f' logo:"data:image/webp;base64,{b("logo.webp")}",\n'  # logo.webp: feita uma vez do logo-ab.svg do site
o+=' letras:[\n'+''.join(f'  ["{n}","{p}","data:font/woff2;base64,{b(f)}"],\n' for n,p,f in fs)+' ]\n};\n'
open('figuras.js','w').write(o);print(len(o))
t=Image.new('RGB',(1200,1080),(15,69,77));i=Image.open('frasco.webp');t.paste(i,(20,10),i);i=Image.open('assinatura.webp');w_=Image.new('RGBA',i.size,(255,255,255,0));w_=Image.composite(Image.new('RGBA',i.size,'white'),w_,i.split()[3]);t.paste(w_,(620,100),w_);t.save('/tmp/t.png')
