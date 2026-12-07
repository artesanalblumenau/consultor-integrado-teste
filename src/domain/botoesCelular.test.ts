import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Botões flutuantes no celular (análise visual do dono, 07/12, item M1): "Meu carrinho", a seta de
// voltar ao topo e o mascote ficavam juntos embaixo e tampavam o PEDIR e o texto dos cards.
// No celular: carrinho vira botão redondo com ícone + número; a seta sai do meio e fica pequena,
// ao lado do carrinho, na mesma linha de baixo. No computador nada muda.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function mobileBlock(): string {
  const m = html.match(/\/\*ab-botoes-celular:inicio\*\/([\s\S]*?)\/\*ab-botoes-celular:fim\*\//);
  assert.ok(m, 'bloco ab-botoes-celular não encontrado');
  return m[1];
}

test('celular: o carrinho vira botão redondo (56 px) com ícone e número, sem o texto "Meu carrinho"', () => {
  const css = mobileBlock();
  assert.match(css, /@media\s*\(max-width:\s*639px\)/);
  assert.match(css, /\.ab-cart-fab\{[^}]*width:56px[^}]*height:56px[^}]*border-radius:50%/);
  assert.match(css, /\.ab-cart-fab \.ab-cart-label\{[^}]*display:none/);
  assert.match(css, /\.ab-cart-count\{[^}]*position:absolute/);
  // O nome continua para leitor de tela.
  assert.match(html, /id="abCartOpen" aria-label="Abrir carrinho de compras"/);
  assert.match(html, /<span class="ab-cart-label">Meu carrinho<\/span>/);
});

test('celular: a seta de voltar ao topo sai do meio da tela e fica pequena, ao lado do carrinho (mesma linha de baixo)', () => {
  const css = mobileBlock();
  assert.match(css, /#abVoltarTopo\{[^}]*left:86px[^}]*bottom:31px[^}]*width:42px[^}]*height:42px[^}]*transform:translate\(0,8px\)/);
  assert.match(css, /#abVoltarTopo\.ab-visible\{[^}]*transform:translate\(0,0\)/);
});

test('computador: carrinho com texto e seta no meio continuam como antes', () => {
  assert.match(html, /\.ab-cart-fab\{position:fixed;left:18px;bottom:24px;z-index:55;display:flex;align-items:center;gap:9px;padding:13px 15px;/);
  assert.match(html, /#abVoltarTopo\{position:fixed;left:50%;right:auto;bottom:88px;/);
});
