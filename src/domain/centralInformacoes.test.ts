// Central de Informações (pedido do Luciano, 17/12 21h): NO COMPUTADOR o botão "Informações" abre uma tela com cards
// (borda dourada, ícone 3D, título, frase e seta), no lugar da listinha. Cada card abre a página que já existia; no
// computador a página não mostra o ícone grande (ele já está no card). Nossos frascos e Fidelidade ficam fora (botões do topo).
// CELULAR NÃO MUDA (por enquanto): continua a listinha com os símbolos e o ícone dentro de cada página.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const CARDS: [string, string, string][] = [
  ['agendamento', 'icone-agendamento.webp', 'Agendamento presencial'],
  ['comprar', 'icone-como-comprar.webp', 'Como comprar'],
  ['entrega', 'icone-entrega-van.webp', 'Entrega e retirada'],
  ['duvidas', 'icone-duvidas.webp', 'Dúvidas frequentes'],
  ['sobre-loja', 'icone-sobre-loja.webp', 'Sobre loja'],
];

test('central: o botão "Informações" abre a Central no computador (640 px ou mais) e a listinha no celular', () => {
  assert.match(html, /id="abInfoToggle"[^>]*onclick="abInfoClique\(\)"/);
  assert.match(html, /window\.abInfoClique=function\(\)\{if\(window\.matchMedia&&window\.matchMedia\('\(min-width:640px\)'\)\.matches\)window\.openInfoHub\(\);else window\.toggleInfoMenu\(\);\};/);
  assert.match(html, /fa-chevron-down text-brand-gold text-\[9px\] sm:hidden/, 'a setinha para baixo só no celular');
});

test('central: 5 cards, nesta ordem, com o ícone e o título certos; sem Nossos frascos e sem Fidelidade', () => {
  const lista = html.match(/const hubCards=\[([\s\S]*?)\n  \];/)?.[1] ?? '';
  const achados = [...lista.matchAll(/\['([^']+)','([^']+)','([^']+)'/g)].map((m) => [m[1], m[2], m[3]]);
  assert.deepEqual(achados, CARDS);
  for (const [, arquivo] of CARDS) {
    const bytes = fs.readFileSync(new URL(`../../public/site/imagens/informacoes/${arquivo}`, import.meta.url));
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP', arquivo);
    assert.ok(bytes.length < 120 * 1024, `${arquivo} pesado demais: ${bytes.length}`);
  }
  assert.match(html, /<h1 class="ab-info-title">Central de Informações<\/h1>/);
});

test('central: card abre a página e o voltar leva de volta à Central; pelo botão do topo, volta ao catálogo', () => {
  assert.match(html, /window\.abAbrirDaCentral=function\(key\)\{abrindoDaCentral=true;try\{window\.openInfoTopic\(key\);\}finally\{abrindoDaCentral=false;\}\};/);
  assert.match(html, /window\.abInfoVoltar=function\(\)\{if\(veioDaCentral\)window\.openInfoHub\(\);else window\.closeInfoTopic\(\);\};/);
  assert.match(html, /veioDaCentral=abrindoDaCentral;if\(backText\)backText\.textContent=veioDaCentral\?'Voltar às Informações':'Voltar ao catálogo';/);
  assert.match(html, /onclick="abInfoVoltar\(\)"/);
});

test('central: no computador a página não mostra o ícone grande; no celular continua', () => {
  assert.match(html, /@media \(min-width:640px\)\{\.ab-info-panel\.ab-info-has-icon\{display:block\}\.ab-info-has-icon>\.ab-info-icon\{display:none\}\}/);
  // O ícone continua no HTML de cada página (é o celular que mostra).
  for (const arquivo of ['icone-agendamento.webp', 'icone-como-comprar.webp', 'icone-entrega.webp', 'icone-duvidas.webp', 'icone-sobre-loja.webp']) {
    assert.match(html, new RegExp(`<img class="ab-info-icon" src="/site/imagens/informacoes/${arquivo.replace('.', '\\.')}"`));
  }
});

test('celular não muda: a listinha das Informações continua com os 7 itens e os símbolos', () => {
  const menu = html.match(/<div id="abInfoMenu" class="ab-info-menu hidden"[\s\S]*?<\/div>/)?.[0] ?? '';
  const itens = [...menu.matchAll(/<i class="[^"]+"><\/i>([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.deepEqual(itens, ['Agendamento', 'Como comprar', 'Entrega e retirada', 'Nossos frascos', 'Fidelidade', 'Dúvidas frequentes', 'Sobre loja']);
});
