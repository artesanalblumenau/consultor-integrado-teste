// Central de Informações (pedido do Luciano, 17/12): o botão "Informações" abre uma tela com cards (borda dourada,
// ícone 3D, título, frase e seta), no lugar da listinha. Cada card abre a página que já existia, sem o ícone grande
// (ele já está no card).
// Computador (21h): 5 cards, 2 por linha; Nossos frascos e Fidelidade ficam fora (botões do topo).
// Celular (21h32, mesmo sistema): 1 por linha, com Nossos frascos (imagem do Luciano) e Fidelidade a mais, porque no
// celular eles não têm botão no topo. A listinha antiga com os símbolos saiu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const CARDS: [string, string, string, boolean][] = [
  ['agendamento', 'icone-agendamento.webp', 'Agendamento presencial', false],
  ['comprar', 'icone-como-comprar.webp', 'Como comprar', false],
  ['entrega', 'icone-entrega-van.webp', 'Entrega e retirada', false],
  ['frascos', 'icone-frascos.webp', 'Nossos frascos', true],
  ['fidelidade', 'icone-fidelidade.webp', 'Fidelidade', true],
  ['duvidas', 'icone-duvidas.webp', 'Dúvidas frequentes', false],
  ['sobre-loja', 'icone-sobre-loja.webp', 'Sobre loja', false],
];

test('central: o botão "Informações" abre a Central (computador e celular), sem a listinha antiga', () => {
  assert.match(html, /id="abInfoToggle" onclick="abInfoClique\(\)"[^>]*><span>Informações<\/span><\/button>/);
  assert.match(html, /window\.abInfoClique=function\(\)\{window\.openInfoHub\(\);\};/);
  assert.doesNotMatch(html, /id="abInfoMenu"/, 'a listinha com os símbolos saiu');
  assert.match(html, /window\.toggleInfoMenu=window\.openInfoHub;/, 'quem chamar a função antiga cai na Central');
});

test('central: 7 cards nesta ordem; Nossos frascos e Fidelidade só no celular; Fidelidade some com o programa desligado', () => {
  const lista = html.match(/const hubCards=\[([\s\S]*?)\n  \];/)?.[1] ?? '';
  const linhas = lista.split('\n').filter((l) => l.includes("['"));
  assert.equal(linhas.length, CARDS.length);
  CARDS.forEach(([chave, arquivo, titulo, soCelular], i) => {
    assert.ok(linhas[i].startsWith(`    ['${chave}','${arquivo}','${titulo}',`), linhas[i]);
    assert.equal(linhas[i].includes('ab-hub-so-celular'), soCelular, chave);
    const bytes = fs.readFileSync(new URL(`../../public/site/imagens/informacoes/${arquivo}`, import.meta.url));
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', arquivo);
    assert.ok(bytes.length < 120 * 1024, `${arquivo} pesado demais: ${bytes.length}`);
  });
  assert.match(linhas[4], /' ab-hub-so-celular" data-fidelidade-menu="'\]/);
  assert.match(html, /\.ab-hub-so-celular\{display:none!important\}/, 'computador: escondidos');
  assert.match(html, /@media \(max-width:639px\)\{\.ab-hub-grid\{grid-template-columns:minmax\(0,1fr\);[^\n]*\.ab-hub-so-celular\{display:flex!important\}body:not\(\.ab-fidelidade-on\) \.ab-hub-so-celular\[data-fidelidade-menu\]\{display:none!important\}/, 'celular: 1 por linha, com os dois; Fidelidade só ATIVA');
  assert.match(html, /class="ab-hub-card'\+\(c\[4\]\|\|''\)\+'"/);
  assert.match(html, /<h1 class="ab-info-title">Central de Informações<\/h1>/);
});

test('central: card abre a página e o voltar leva de volta à Central; pelo botão do topo, volta ao catálogo', () => {
  assert.match(html, /window\.abAbrirDaCentral=function\(key\)\{abrindoDaCentral=true;try\{window\.openInfoTopic\(key\);\}finally\{abrindoDaCentral=false;\}\};/);
  assert.match(html, /window\.abInfoVoltar=function\(\)\{if\(veioDaCentral\)window\.openInfoHub\(\);else window\.closeInfoTopic\(\);\};/);
  assert.match(html, /veioDaCentral=abrindoDaCentral;if\(backText\)backText\.textContent=veioDaCentral\?'Voltar às Informações':'Voltar ao catálogo';/);
  assert.match(html, /onclick="abInfoVoltar\(\)"/);
  assert.match(html, /else if\(location\.hash==='#informacoes'\)window\.openInfoHub\(\);/, 'o endereço #informacoes abre a Central');
});

test('central: as páginas não mostram o ícone grande (está no card); a Fidelidade só no celular perde o ícone', () => {
  assert.match(html, /\.ab-info-panel\.ab-info-has-icon\{display:block\}\.ab-info-has-icon>\.ab-info-icon\{display:none!important\}/);
  assert.match(html, /\.ab-fidelidade \.ab-fid-icone\{display:none\}\}/);
  // O ícone continua no HTML de cada página (arquivo guardado; não apagar).
  for (const arquivo of ['icone-agendamento.webp', 'icone-como-comprar.webp', 'icone-entrega.webp', 'icone-duvidas.webp', 'icone-sobre-loja.webp']) {
    assert.match(html, new RegExp(`<img class="ab-info-icon" src="/site/imagens/informacoes/${arquivo.replace('.', '\\.')}"`));
  }
});
