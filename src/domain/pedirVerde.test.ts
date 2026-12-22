import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Botão PEDIR verde (Luciano 22/12/2026): ao escolher 60 ou 100 ml, o código tirava o verde apagado do botão e não punha
 * cor nenhuma; ele ficava transparente justo na hora da compra. Agora fica verde cheio, com letra branca.
 */
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../../public/site/loja.css', import.meta.url), 'utf8');

test('escolheu o tamanho: o PEDIR ganha verde cheio e letra branca (não fica transparente)', () => {
  const i = html.indexOf("orderButton.classList.remove('opacity-60','cursor-not-allowed','bg-emerald-800/50','text-white/60');");
  assert.ok(i > 0);
  assert.match(html.slice(i, i + 400), /orderButton\.classList\.add\('bg-emerald-700','hover:bg-emerald-600','text-white'\);/);
});

test('as cores do PEDIR existem no estilo guardado da loja', () => {
  assert.match(css, /\.bg-emerald-700\{[^}]*background-color:rgb\(4 120 87/);
  assert.match(css, /\.hover\\:bg-emerald-600:hover\{[^}]*background-color:rgb\(5 150 105/);
  assert.match(css, /\.text-white\{/);
});
