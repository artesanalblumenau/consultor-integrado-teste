# Poe no figuras.js as letras a escolher (todas de uso livre, licenca OFL). Rodar por ultimo: figuras.py, cenas.py, fontes.py.
# Antes: npm i @fontsource/{cormorant-garamond,cinzel,montserrat,great-vibes,dancing-script,bebas-neue,abril-fatface,lora}
# Uso: python3 fontes.py PASTA/node_modules/@fontsource
import sys,base64,re
R=sys.argv[1];L=[('Cormorant','cormorant-garamond',(600,700)),('Cinzel','cinzel',(600,700)),('Montserrat','montserrat',(500,700)),('Vibes','great-vibes',(400,)),('Dancing','dancing-script',(700,)),('Bebas','bebas-neue',(400,)),('Abril','abril-fatface',(400,)),('Lora','lora',(500,700))]
s=open('figuras.js').read();s=re.sub(r' maisLetras:\[.*?\n \],\n','',s,flags=re.S)
o=' maisLetras:[\n'+''.join(f'  ["{n}","{p}","data:font/woff2;base64,{base64.b64encode(open(f"{R}/{d}/files/{d}-latin-{p}-normal.woff2","rb").read()).decode()}"],\n' for n,d,ps in L for p in ps)+' ],\n'
i=s.index(' letras:[');open('figuras.js','w').write(s[:i]+o+s[i:])
