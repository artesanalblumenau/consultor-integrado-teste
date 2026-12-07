import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Botões flutuantes (análise visual do dono, 07/12, item M1): "Meu carrinho", a seta de voltar ao topo
// e o mascote tampavam o PEDIR, o ADICIONAR e o texto dos cards (no celular e também no computador).
// Agora: carrinho redondo com ícone + número em todos os tamanhos; no celular a seta fica ao lado do
// carrinho, na linha de baixo; no computador fica no canto esquerdo, fora dos cards, em cima do carrinho.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function block(): string {
  const m = html.match(/\/\*ab-botoes-celular:inicio\*\/([\s\S]*?)\/\*ab-botoes-celular:fim\*\//);
  assert.ok(m, 'bloco ab-botoes-celular não encontrado');
  return m[1];
}

test('carrinho: botão redondo com ícone e número, sem o texto "Meu carrinho" (celular e computador)', () => {
  const css = block();
  assert.match(css, /^\s*(\/\*[\s\S]*?\*\/\s*)?\.ab-cart-fab\{[^}]*width:56px[^}]*height:56px[^}]*border-radius:50%/);
  assert.match(css, /\.ab-cart-fab \.ab-cart-label\{[^}]*display:none/);
  assert.match(css, /\.ab-cart-count\{[^}]*position:absolute/);
  // O nome continua para leitor de tela.
  assert.match(html, /id="abCartOpen" aria-label="Abrir carrinho de compras"/);
  assert.match(html, /<span class="ab-cart-label">Meu carrinho<\/span>/);
});

test('celular: a seta de voltar ao topo sai do meio e fica pequena, ao lado do carrinho (mesma linha de baixo)', () => {
  const m = block().match(/@media \(max-width:639px\)\{([\s\S]*?)\n    \}/);
  assert.ok(m);
  assert.match(m[1], /#abVoltarTopo\{[^}]*left:86px[^}]*bottom:31px[^}]*width:42px[^}]*height:42px[^}]*transform:translate\(0,8px\)/);
  assert.match(m[1], /#abVoltarTopo\.ab-visible\{[^}]*transform:translate\(0,0\)/);
});

test('computador: carrinho redondo no canto esquerdo e seta em cima dele, fora do meio da tela', () => {
  const m = block().match(/@media \(min-width:640px\)\{([\s\S]*?)\n    \}/);
  assert.ok(m);
  assert.match(m[1], /\.ab-cart-fab\{[^}]*left:20px[^}]*width:60px[^}]*height:60px/);
  assert.match(m[1], /#abVoltarTopo\{[^}]*left:29px[^}]*bottom:98px[^}]*transform:translate\(0,8px\)/);
  assert.match(m[1], /#abVoltarTopo\.ab-visible\{[^}]*transform:translate\(0,0\)/);
});
