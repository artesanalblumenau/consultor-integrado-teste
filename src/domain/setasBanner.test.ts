import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Pedido do Luciano (12/12): as setas do banner eram pequenas (42 px no computador, 30 no celular), difíceis de acertar.
// Agora: 64 px no computador e 44 px no celular, borda e seta douradas, área de clique maior que o desenho,
// acendem em dourado com o mouse em cima. Os botões continuam os mesmos (o carrossel não muda).
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('setas do banner: os mesmos botões, com nome para leitor de tela', () => {
  assert.match(html, /<button class="ab-carousel-arrow ab-carousel-prev" type="button" aria-label="Banner anterior">/);
  assert.match(html, /<button class="ab-carousel-arrow ab-carousel-next" type="button" aria-label="Próximo banner">/);
});

test('setas do banner: maiores (64 px computador, 44 px celular; o Luciano pediu maior no computador, 12/12 09h13), douradas e com área de clique extra', () => {
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow\{width:64px;height:64px;[^}]*color:#e5bd67;[^}]*border:1\.5px solid rgba\(229,189,103,\.85\)/);
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::before\{content:'';position:absolute;inset:-10px;border-radius:50%\}/, 'área de clique 10 px maior em volta');
  assert.match(html, /@media \(max-width:768px\)\{\.ab-carousel-arrow\.ab-carousel-arrow\{width:44px;height:44px;/);
  assert.match(html, /@media \(hover:hover\)\{\.ab-carousel-arrow\.ab-carousel-arrow:hover\{background:#e5bd67;color:#14110d;/);
  // O bloco novo vem depois das regras antigas (senão as antigas de 30/34 px ganhariam).
  assert.ok(html.indexOf('.ab-carousel-arrow.ab-carousel-arrow{width:64px') > html.lastIndexOf('.ab-carousel-arrow{width:34px'));
});
