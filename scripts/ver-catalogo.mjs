// Só LÊ a página do catálogo oficial e confere se a correção das setas do banner (Alteração 40 CORRIGIDA) está lá.
const U = 'https://catalogo.artesanalblumenau.workers.dev/';
const res = await fetch(U, { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131' } });
const html = await res.text();
console.log('status', res.status, 'tamanho', html.length);
const marcas = {
  'bloco "Setas do banner maiores e douradas"': /Setas do banner maiores e douradas/i.test(html),
  'border-left:0 nas setas': /border-left\s*:\s*0/i.test(html),
  'border-top-width no celular (versao CORRIGIDA)': /border-top-width/i.test(html),
  'border-width no celular (1a versao, losango)': /@media[^{]*\{[^}]*border-width\s*:/i.test(html),
  'color:transparent no botao': /color\s*:\s*transparent/i.test(html),
  'hover so com mouse (hover:hover)': /hover\s*:\s*hover/i.test(html),
  '64px': /64px/.test(html),
  '44px': /44px/.test(html),
};
for (const [k, v] of Object.entries(marcas)) console.log(v ? 'SIM ' : 'NAO ', k);
const alt = [...html.matchAll(/Altera[cç][aã]o\s*(\d{2})/gi)].map((m) => m[1]);
console.log('Alteracoes citadas na pagina:', [...new Set(alt)].join(', ') || 'nenhuma');
const i = html.search(/Setas do banner/i);
if (i >= 0) console.log('TRECHO:', html.slice(i, i + 900).replace(/\s+/g, ' '));
