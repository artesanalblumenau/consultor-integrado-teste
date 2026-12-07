import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Estrelas mais limpas (análise visual do dono, 07/12, item M5): todos os cards mostravam
// "☆☆☆☆☆ Avaliar este perfume", passando a impressão de que ninguém avaliou.
// Agora: sem avaliação → só "☆ Avaliar" (pequeno); com avaliação → estrelas + média + quantidade (ex.: ★★★★★ 5,0 (1)).
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('card sem avaliação começa limpo: uma estrela vazia e "Avaliar"', () => {
  assert.match(html, /class="catalog-review-link[^"]*"[^>]*><span class="review-stars" aria-hidden="true">☆<\/span> <span class="text-stone-400">Avaliar<\/span><\/button>/);
  assert.doesNotMatch(html, /☆☆☆☆☆<\/span> <span class="text-stone-400">Avaliar este perfume/);
});

test('ao carregar as avaliações: sem avaliação continua "☆ Avaliar"; com avaliação mostra estrelas e média', () => {
  const m = html.match(/function updateCatalogReviewBadges\(\) \{([\s\S]*?)\n      \}\n      window\.updateCatalogReviewBadges/);
  assert.ok(m, 'função updateCatalogReviewBadges não encontrada');
  const body = m[1];
  assert.match(body, /if \(!reviews\.length\) \{[\s\S]*?'☆'[\s\S]*?'Avaliar'[\s\S]*?return;/);
  assert.doesNotMatch(body, /'☆☆☆☆☆'/);
  // Com avaliação: igual a antes (estrelas cheias pela média + "5,0 (1)").
  assert.match(body, /const nextStars = starsFor\(average\);/);
  assert.match(body, /minimumFractionDigits: 1, maximumFractionDigits: 1 \}\) \+ ' \(' \+ reviews\.length \+ '\)'/);
});
