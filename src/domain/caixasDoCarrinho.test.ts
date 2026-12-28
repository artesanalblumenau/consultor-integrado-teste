import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Auditoria 27/12: no Safari as caixas de pagamento e envio do carrinho saíam brancas com letra branca.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const estilo = html.match(/#abCartPayment,#abCartDelivery\{([^}]*)\}/)?.[1] ?? '';

test('carrinho: as duas caixas não usam o desenho do aparelho; fundo escuro, letra branca e seta própria', () => {
  for (const regra of ['-webkit-appearance:none', ';appearance:none', 'background-color:#202631', ';color:#fff', '-webkit-text-fill-color:#fff', 'padding-right:1.9rem', 'background-repeat:no-repeat']) assert.ok(estilo.includes(regra), regra);
  assert.match(estilo, /background-image:url\("data:image\/svg\+xml,/);
  assert.match(html, /#abCartPayment option,#abCartDelivery option\{background-color:#202631;color:#fff\}/);
});

test('todas as caixas de escolher da loja têm desenho próprio (caixa nova também precisa)', () => {
  for (const [caixa] of html.matchAll(/<select id="[^"]*"[^>]*>/g)) {
    const id = caixa.match(/id="([^"]*)"/)![1];
    assert.ok(/appearance-none/.test(caixa) || estilo && html.includes(`#${id},`) || html.includes(`,#${id}{-webkit-appearance:none`), id);
  }
});
