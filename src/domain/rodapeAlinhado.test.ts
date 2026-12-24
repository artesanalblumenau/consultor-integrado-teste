import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync('public/site/index.html', 'utf8');

// Luciano 24/12: no computador o Instagram do rodapé ficava colado no texto ("meio fora").
test('rodapé do computador: texto no centro da página, Instagram e © no meio dos espaços iguais dos lados', () => {
  const css = html.match(/<style id="ab-rodape-alinhado">([\s\S]*?)<\/style>/)?.[1] ?? '';
  assert.match(css, /^\s*@media \(min-width: 768px\)/, 'o celular não muda');
  assert.match(css, /grid-template-columns: minmax\((\d+)px, 1fr\) minmax\(0, \d+px\) minmax\(\1px, 1fr\)/, 'os dois lados têm a mesma largura');
  assert.match(css, /justify-items: center/);
  assert.match(css, /text-align: center/);
  // Rodapé desligado na planilha: o © continua no lado dele.
  assert.match(css, /#abRodape > div > :nth-child\(3\) \{ grid-column: 3;[^}]*\}/);
  assert.match(html, /<footer id="abRodape"[^>]*>\s*<div [^>]*>\s*<div [^>]*>\s*<a href="https:\/\/www\.instagram\.com\/artesanalblu\/"/);
});
