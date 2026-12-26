# Junta index.html + figuras.js num arquivo so, que abre no computador sem conta e sem internet.
# Uso: python3 juntar.py  ->  "Montador de banners AB.html"
s=open('index.html',encoding='utf-8').read(); f=open('figuras.js',encoding='utf-8').read()
def t(a,b):
    global s
    assert s.count(a)==1,a; s=s.replace(a,b)
t('<script src="figuras.js"></script>','<script>'+f+'</script>')
t("if(!baixa){a.textContent='Clique com o botão direito na imagem e escolha \"Salvar imagem como\".';return}",
  "if(!baixa){const l=document.createElement('a'),u=URL.createObjectURL(d);l.href=u;l.download=`${slug(S.titulo+' '+S.ouro)}-${n}.png`;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),9000);a.textContent=`Pronto: imagem de ${n} baixada. Veja na pasta Downloads.`;return}")
open('Montador de banners AB.html','w',encoding='utf-8').write(s); print(len(s)//1024,'KB')
