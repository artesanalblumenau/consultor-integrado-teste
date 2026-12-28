#!/usr/bin/env python3
"""Refaz public/site/icones.css: só os símbolos (Font Awesome Free 6.4.0) que a loja usa, guardados no nosso site (Luciano 28/12).
Símbolo novo na página -> python3 estilo-loja/icones.py  (precisa de internet para o npm, e de: pip install fonttools brotli)
"""
import base64, io, os, re, subprocess, sys, tempfile
from fontTools import subset
from fontTools.ttLib import TTFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pagina = open(f'{RAIZ}/public/site/index.html', encoding='utf8').read()
usados = sorted(set(re.findall(r'\bfa-[a-z0-9-]+', pagina)) - {'fa-solid', 'fa-brands', 'fa-spin'})
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['npm', 'pack', '--silent', '@fortawesome/fontawesome-free@6.4.0'], cwd=t, check=True, stdout=subprocess.DEVNULL)
    subprocess.run('tar xzf *.tgz', cwd=t, shell=True, check=True)
    css = open(f'{t}/package/css/all.css', encoding='utf8').read()
    fontes = {'solid': open(f'{t}/package/webfonts/fa-solid-900.ttf', 'rb').read(), 'brands': open(f'{t}/package/webfonts/fa-brands-400.ttf', 'rb').read()}
regras, letras, faltam = [], {'solid': set(), 'brands': set()}, []
tabela = {k: TTFont(io.BytesIO(v)).getBestCmap() for k, v in fontes.items()}
for nome in usados:
    m = re.search(r'\.' + nome + r'::?before\s*(?:,[^{]*)?\{\s*content:\s*"\\([0-9a-f]+)"', css)
    if not m:
        faltam.append(nome); continue
    tipo = 'brands' if re.search(r'fa-brands ' + nome + r'\b', pagina) else 'solid'
    cod = int(m.group(1), 16)
    assert cod in tabela[tipo], nome
    letras[tipo].add(cod); regras.append(f'.{nome}::before{{content:"\\{m.group(1)}"}}')

def fonte(tipo):
    f = TTFont(io.BytesIO(fontes[tipo])); o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; o.name_IDs = []; o.notdef_outline = False
    s = subset.Subsetter(o); s.populate(unicodes=letras[tipo]); s.subset(f); f.flavor = 'woff2'; b = io.BytesIO(); f.save(b)
    return base64.b64encode(b.getvalue()).decode()

saida = f'''/* Feito por estilo-loja/icones.py: não mexer à mão. Só os símbolos que a loja usa, tirados do Font Awesome Free 6.4.0
   (https://fontawesome.com/license/free: símbolos CC BY 4.0, fonte SIL OFL 1.1, código MIT. Copyright 2023 Fonticons, Inc.) */
@font-face{{font-family:"AB Simbolos";font-style:normal;font-weight:900;font-display:block;src:url(data:font/woff2;base64,{fonte('solid')}) format("woff2")}}
@font-face{{font-family:"AB Marcas";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,{fonte('brands')}) format("woff2")}}
.fa-solid,.fa-brands{{-moz-osx-font-smoothing:grayscale;-webkit-font-smoothing:antialiased;display:inline-block;font-style:normal;font-variant:normal;line-height:1;text-rendering:auto}}
.fa-solid{{font-family:"AB Simbolos";font-weight:900}}
.fa-brands{{font-family:"AB Marcas";font-weight:400}}
.fa-spin{{animation:fa-spin 2s linear infinite}}
@keyframes fa-spin{{0%{{transform:rotate(0deg)}}100%{{transform:rotate(360deg)}}}}
@media(prefers-reduced-motion:reduce){{.fa-spin{{animation-delay:-1ms;animation-duration:1ms;animation-iteration-count:1}}}}
{chr(10).join(regras)}
'''
open(f'{RAIZ}/public/site/icones.css', 'w', encoding='utf8').write(saida)
print(len(regras), 'símbolos,', round(len(saida) / 1024, 1), 'KB. Não existem na versão grátis:', faltam)
