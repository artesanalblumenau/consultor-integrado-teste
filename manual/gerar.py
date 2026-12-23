#!/usr/bin/env python3
"""Refaz a capa e o indice do manual e gera o PDF que o menu 8 da ADM AB entrega.

Uso (dentro do ramo "tarefas"):  python3 manual/gerar.py
1. Mude SO o texto das partes no manual.html (depois de <!--/INDICE-->). Titulo de parte = <h2>N. ...</h2>, assunto = <h3>.
2. Rode este arquivo: ele numera as ancoras, refaz a capa/indice com as paginas certas e grava manual.pdf (menos de 1 MB).
Precisa de: Google Chrome, playwright e pypdf.
"""
import base64, datetime, html, io, os, re, sys
from playwright.sync_api import sync_playwright
from pypdf import PdfReader

AQUI = os.path.dirname(os.path.abspath(__file__))
HTML, PDF = os.path.join(AQUI, 'manual.html'), os.path.join(AQUI, 'manual.pdf')
ent = lambda t: t.encode('ascii', 'xmlcharrefreplace').decode()
limpo = lambda t: html.unescape(re.sub(r'<[^>]+>', '', t)).strip()

s = open(HTML, encoding='utf-8').read()
s = re.sub(r'<!--INDICE-->.*?<!--/INDICE-->\n?', '', s, flags=re.S)
s = re.sub(r'<p class="volta">.*?</p>\n?', '', s)
s = re.sub(r'<(h[23]) id="[^"]*">', r'<\1>', s)

# ancoras: parte-3, parte-3-1...
itens, parte, sub = [], 0, 0
def marca(m):
    global parte, sub
    tag, dentro = m.group(1), m.group(2)
    if tag == 'h2':
        parte, sub = parte + 1, 0
        assert limpo(dentro).startswith(f'{parte}. '), f'parte fora de ordem: {limpo(dentro)}'
        ident = f'parte-{parte}'
        itens.append((ident, 2, dentro))
        return f'<h2 id="{ident}">{dentro}</h2>\n<p class="volta"><a href="#indice">' + ent('Voltar ao índice') + '</a></p>'
    sub += 1
    ident = f'parte-{parte}-{sub}'
    itens.append((ident, 3, dentro))
    return f'<h3 id="{ident}">{dentro}</h3>'
s = re.sub(r'<(h[23])>(.*?)</\1>', marca, s, flags=re.S)
# "parte 7" no meio do texto tambem leva ate la
s = re.sub(r'<a class="ir" href="#parte-\d+">(.*?)</a>', r'\1', s)
s = re.sub(r'\b([Pp]arte) (?:<b>)?(\d{1,2})(?:</b>)?(?![\d.])', lambda m: f'<a class="ir" href="#parte-{m.group(2)}">{m.group(1)} {m.group(2)}</a>', s)

foto = base64.b64encode(open(os.path.join(AQUI, 'mascote-capa.jpg'), 'rb').read()).decode()
hoje = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=-3))).strftime('%d/%m/%Y')

def frente(paginas):
    linhas = ''.join(
        f'<tr class="n{nivel}"><td><a href="#{i}">{t}</a></td><td class="pg"><a href="#{i}">{paginas.get(i, "")}</a></td></tr>\n'
        for i, nivel, t in itens)
    return ent('<!--INDICE-->\n<div class="capa"><p><img src="data:image/jpeg;base64,' + foto + '" width="250" alt=""></p>'
        '<h1>Manual do site</h1><p class="loja">Artesanal Blumenau</p><p>Feito para o Luciano</p>'
        f'<p class="sub">Atualizado em {hoje}</p>'
        '<p class="sub">Para ter sempre o mais novo: planilha ADM AB, menu Administrativo AB, 8. Baixar o manual.</p></div>\n'
        '<div class="indice" id="indice"><h1>Índice</h1><p class="sub">Clique no assunto para ir direto à página.</p>\n<table class="ind">\n'
        + linhas + '</table></div>\n<!--/INDICE-->\n')

def pdf(pagina, texto):
    pagina.set_content(texto, wait_until='load')
    return pagina.pdf(prefer_css_page_size=True, print_background=True, outline=True, tagged=True, display_header_footer=True,
        header_template='<span></span>',
        footer_template='<div style="width:100%;font:8px Arial;color:#888;text-align:center">' + ent('Manual do site · Artesanal Blumenau · página ') + '<span class="pageNumber"></span></div>')

def destinos(dados):
    r = PdfReader(io.BytesIO(dados))
    d = {k.lstrip('/'): r.get_destination_page_number(v) + 1 for k, v in r.named_destinations.items()}
    return r, d

corpo = s.index('<body>') + len('<body>')
monta = lambda paginas: s[:corpo] + '\n' + frente(paginas) + s[corpo:].lstrip('\n')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page()
    _, d = destinos(pdf(pg, monta({})))
    final = monta(d)
    dados = pdf(pg, final)
    r, d2 = destinos(dados)
    b.close()
faltam = [i for i, _, _ in itens if i not in d2]
assert not faltam, f'sem destino: {faltam}'
assert all(d[i] == d2[i] for i, _, _ in itens), 'as paginas mudaram na segunda volta'
assert len(dados) < 1_000_000, 'PDF passou de 1 MB: o menu 8 nao consegue ler'
open(HTML, 'w', encoding='utf-8').write(final)
open(PDF, 'wb').write(dados)
print(len(r.pages), 'paginas,', len(dados) // 1024, 'KB')
for i, n, t in itens: print(' ' * (n - 2) * 2, d2[i], limpo(t))
