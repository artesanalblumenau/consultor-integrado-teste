import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Dono (06/12, 23h36): no card, o código "ABU011" aparecia como "ABUo11", com o 1 parecendo "I"
// (números em estilo antigo da fonte Cormorant Garamond). Regra: a fonte dos títulos usa números normais.
test('fonte dos títulos (font-display) usa números normais (lining-nums)', () => {
  const css = fs.readFileSync(new URL('../index.css', import.meta.url), 'utf8');
  assert.match(css, /\.font-display\s*\{[^}]*font-variant-numeric:\s*lining-nums/);
  assert.match(css, /\.font-display\s*\{[^}]*"lnum" 1/);
  const card = fs.readFileSync(new URL('../components/PerfumeCard.tsx', import.meta.url), 'utf8');
  assert.match(card, /font-display/, 'o título do card continua usando a fonte dos títulos');
});
