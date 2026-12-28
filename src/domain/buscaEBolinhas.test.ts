import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

// Frase aprovada pelo Luciano em 27/12, no lugar de "Tente buscar com outro termo...".
test('busca sem resultado: pede para conferir o nome e lembra do consultor (só com ele ligado)', () => {
  const tela = html.slice(html.indexOf('id="noResultsAlert"'), html.indexOf('Ver Todas as Fragrâncias'));
  const texto = tela.slice(tela.indexOf('<p')).replace(/<button[^]*/, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  assert.equal(texto, 'Confira se o nome está escrito certo ou pergunte ao nosso consultor.');
  assert.match(tela, /certo<span id="abBuscaConsultor"> ou pergunte ao nosso consultor<\/span>\./);
  assert.match(html, /consultantEnabled === false && consultant\)\{[^}]*abBuscaConsultor[^}]*buscaConsultor\.hidden=true;/);
});

test('celular: bolinhas embaixo do banner; computador: em cima da imagem, como sempre', () => {
  const celular = html.slice(html.indexOf('/* No celular: área vertical exclusiva para leitura'), html.indexOf('/* Ajuste exclusivo para celular: dar mais destaque'));
  assert.match(celular, /@media \(max-width: 768px\)/);
  assert.match(celular, /\.ab-carousel-dots\{position:static;transform:none;justify-content:center/);
  assert.match(html, /\.ab-carousel-dots\{position:absolute;z-index:4;bottom:14px;left:50%/);
});
