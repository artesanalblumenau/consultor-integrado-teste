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
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow\{width:64px;height:64px;[^}]*border:1\.5px solid rgba\(229,189,103,\.85\)/);
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::after\{[^}]*border-top:3\.5px solid #e5bd67;border-right:3\.5px solid #e5bd67;/, 'seta dourada');
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::before\{content:'';position:absolute;inset:-10px;border-radius:50%\}/, 'área de clique 10 px maior em volta');
  assert.match(html, /@media \(max-width:768px\)\{\.ab-carousel-arrow\.ab-carousel-arrow\{width:44px;height:44px;/);
  // Só com mouse de verdade (no celular Samsung o toque deixava a seta acesa em dourado, 12/12).
  assert.match(html, /@media \(hover:hover\) and \(pointer:fine\)\{\.ab-carousel-arrow\.ab-carousel-arrow:hover\{background:#e5bd67;[^}]*\}\.ab-carousel-arrow\.ab-carousel-arrow:hover::after\{border-color:#14110d\}/);
  // O bloco novo vem depois das regras antigas (senão as antigas de 30/34 px ganhariam).
  assert.ok(html.indexOf('.ab-carousel-arrow.ab-carousel-arrow{width:64px') > html.lastIndexOf('.ab-carousel-arrow{width:34px'));
});

test('setas do banner no celular: o símbolo antigo ‹ › não aparece por baixo e a seta fica no centro (foto do Luciano no Samsung, 12/12)', () => {
  // O Samsung Internet tem tamanho mínimo de letra: font-size:0 não some com o "‹". Texto transparente some sempre.
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow\{width:64px;[^}]*color:transparent;/);
  // A seta desenhada fica presa no centro do círculo, sem ser empurrada pelo texto.
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::after\{content:'';position:absolute;left:50%;top:50%;/);
  assert.match(html, /\.ab-carousel-prev\.ab-carousel-prev::after\{transform:translate\(calc\(-50% \+ 3px\),-50%\) rotate\(-135deg\)\}/);
  assert.match(html, /\.ab-carousel-next\.ab-carousel-next::after\{transform:translate\(calc\(-50% - 3px\),-50%\) rotate\(45deg\)\}/);
  assert.doesNotMatch(html, /@media \(hover:hover\)\{\.ab-carousel-arrow/, 'hover sem pointer:fine acende no toque do celular');
});

test('setas do banner no celular: só dois lados do quadradinho formam a seta, nunca um losango (foto do Luciano 12/12 09h50)', () => {
  // O Tailwind (que o site carrega da internet) deixa todas as bordas "sólidas". Se o celular mudar a grossura
  // das 4 bordas de uma vez (border-width), o quadradinho inteiro aparece e vira um losango.
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::after\{[^}]*border-left:0;border-bottom:0;/);
  assert.match(html, /\.ab-carousel-arrow\.ab-carousel-arrow::after\{width:13px;height:13px;border-top-width:2\.5px;border-right-width:2\.5px\}/);
  assert.doesNotMatch(html, /\.ab-carousel-arrow\.ab-carousel-arrow::after\{[^}]*border-width:/);
});
