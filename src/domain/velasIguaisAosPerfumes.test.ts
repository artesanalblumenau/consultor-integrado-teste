import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/** Luciano 29/12/2026: "a tela tem que acompanhar tudo que é do site de perfume, só vai mudar o produto"; letra dos títulos igual. */
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../../public/site/velas.css', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../../public/site/velas.js', import.meta.url), 'utf8');

test('velas: sem fundo próprio (aparece o do site ou do tema) e na mesma largura dos perfumes', () => {
  assert.match(css, /body\.ab-velas-tela #abInfoView\{background:transparent/);
  assert.match(css, /body\.ab-velas-tela \.ab-info-inner\{max-width:1232px\}/);
});

test('velas: títulos com a letra dos perfumes (Cinzel) e nome dourado', () => {
  assert.match(css, /\.ab-velas-tela \.ab-info-title,\.abw-nome\{font-family:'?Cinzel/);
  assert.doesNotMatch(css, /font-family:Georgia/);
  assert.match(js, /abw-nome gold-gradient-text/);
});

test('velas: toda cor e todo tema que pinta o card do perfume pinta também o da vela', () => {
  const perfumes = html.match(/.*#perfumesListContainer \.bg-brand-surface\{background:linear-gradient/g) || [];
  assert.ok(perfumes.length >= 5);
  for (const regra of perfumes) assert.ok(regra.includes('.abw-card'), regra);
});
