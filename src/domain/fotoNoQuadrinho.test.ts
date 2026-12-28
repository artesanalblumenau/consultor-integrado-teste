import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 28/12: "a prévia do card, ele extrapola". Quatro perfumes tinham um aumento escrito no estilo, para fotos antigas com sobra;
// ao trocar a foto pela ADM AB, o aumento continuava e o frasco saía do quadrinho.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('card: nenhuma foto é aumentada ou empurrada no estilo; toda foto cabe inteira no quadrinho', () => {
  const regras = [...html.matchAll(/([^{}]*\.perfume-image-trigger[^{}]*)\{([^{}]*)\}/g)].filter((m) => /\bimg\b/.test(m[1]));
  assert.ok(regras.length >= 3, 'as regras da foto do card sumiram?');
  for (const [, seletor, corpo] of regras) assert.doesNotMatch(corpo, /(^|[;\s])(transform|scale|zoom)\s*:/, seletor.trim());
  assert.match(html, /<img src="\$\{getPerfumeImage\(p\)\}"[^>]*class="[^"]*object-contain/);
});

test('card: o quadrinho é igual para todos, sem tratar um código diferente do outro', () => {
  const botao = html.match(/<button type="button" class="perfume-image-trigger[^>]*>/)![0];
  assert.doesNotMatch(botao.slice(0, botao.indexOf('data-image-src')), /codigo|ABU\d/);
});
