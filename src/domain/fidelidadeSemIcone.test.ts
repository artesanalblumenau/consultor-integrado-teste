// Pedido do Luciano (17/12, 20h52): no menu de cima do computador, "Fidelidade" fica só com o texto,
// sem o ícone de presente. Dentro do menu Informações (celular) o ícone continua, como os outros itens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

const botaoDoTopo = () => {
  const m = html.match(/<button type="button" data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)" class="hidden sm:inline-flex[^"]*">([\s\S]*?)<\/button>/);
  assert.ok(m, 'o botão "Fidelidade" do menu de cima continua existindo');
  return m[1];
};

test('fidelidade sem ícone: o botão do menu de cima mostra só "Fidelidade"', () => {
  const dentro = botaoDoTopo();
  assert.doesNotMatch(dentro, /<i\b/, 'sem ícone no botão do topo');
  assert.doesNotMatch(dentro, /fa-gift/, 'sem o presente no botão do topo');
  assert.equal(dentro.replace(/<[^>]+>/g, '').trim(), 'Fidelidade');
});

test('fidelidade sem ícone: no menu Informações (celular) o ícone continua, igual aos outros itens', () => {
  assert.match(html, /role="menuitem" data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)"><i class="fa-solid fa-gift"><\/i>Fidelidade<\/button>/);
});
