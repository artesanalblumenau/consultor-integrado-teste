import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 28/12: a loja baixava 250 KB de símbolos da internet para usar uns 25. Agora são só esses, guardados no site (e não somem se a internet de fora cair).
const ler = (f: string) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const html = ler('public/site/index.html');

test('símbolos: vêm do nosso site, leves, antes do loja.css', () => {
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com|font-awesome/i);
  const a = html.indexOf('<link rel="stylesheet" href="/site/icones.css">'), b = html.indexOf('href="/site/loja.css"');
  assert.ok(a > 0 && a < b);
  assert.ok(ler('public/site/icones.css').length < 16_000);
});

test('símbolos: todo símbolo da página tem desenho (novo → python3 estilo-loja/icones.py)', () => {
  const css = ler('public/site/icones.css');
  const nomes = new Set([...html.matchAll(/\bfa-[a-z0-9-]+/g)].map((m) => m[0]));
  assert.ok(nomes.size > 20);
  // "fa-sparkles" nunca apareceu: não existe na versão grátis (já era assim).
  for (const n of nomes) if (n !== 'fa-sparkles') assert.match(css, new RegExp(`\\.${n}(::before|,|\\{)`), n);
  assert.doesNotMatch(html, /class="(?:[^"]* )?(?:fas|fab|far|fa-regular)[ "]/);
});
