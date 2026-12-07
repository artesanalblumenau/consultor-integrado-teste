import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Carrinho flutuante (análise visual do dono, 07/12, item M1): a barra "Meu carrinho" tampava o PEDIR,
// o ADICIONAR e o texto dos cards, no celular e no computador. Agora é um botão redondo com ícone +
// número no canto esquerdo. A seta de voltar ao topo continua no meio da tela (o dono achou mais intuitivo).
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function block(): string {
  const m = html.match(/\/\*ab-botoes-celular:inicio\*\/([\s\S]*?)\/\*ab-botoes-celular:fim\*\//);
  assert.ok(m, 'bloco ab-botoes-celular não encontrado');
  return m[1];
}

test('carrinho: botão redondo com ícone e número, sem o texto "Meu carrinho" (celular e computador)', () => {
  const css = block();
  assert.match(css, /\.ab-cart-fab\{left:18px;bottom:24px;width:56px;height:56px;[^}]*border-radius:50%/);
  assert.match(css, /\.ab-cart-fab \.ab-cart-label\{[^}]*display:none/);
  assert.match(css, /\.ab-cart-count\{[^}]*position:absolute/);
  assert.match(css, /@media \(min-width:640px\)\{\.ab-cart-fab\{left:20px;bottom:24px;width:60px;height:60px\}\}/);
  // O nome continua para leitor de tela.
  assert.match(html, /id="abCartOpen" aria-label="Abrir carrinho de compras"/);
  assert.match(html, /<span class="ab-cart-label">Meu carrinho<\/span>/);
});

test('seta de voltar ao topo: continua no meio da tela, como antes (o bloco do carrinho não mexe nela)', () => {
  assert.doesNotMatch(block(), /abVoltarTopo/);
  assert.match(html, /#abVoltarTopo\{position:fixed;left:50%;right:auto;bottom:88px;/);
  assert.match(html, /@media\(max-width:639px\)\{#abVoltarTopo\{left:50%;right:auto;bottom:82px;width:46px;height:46px\}\}/);
});
