import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Auditoria de 21/12/2026: no celular a bolinha do mascote ficava por cima do carrinho aberto e tampava
// o preço do frete (PAC) e a ponta do "Enviar pedido". Com o carrinho aberto, ela some; fechou, volta.

const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('abrir o carrinho marca a página e fechar desmarca', () => {
  const trecho = site.match(/function open\(\)\{\s*ajustarOpcaoCorreios\(\);[\s\S]*?function close\(\)\{[^\n]*\}/);
  assert.ok(trecho, 'open/close do carrinho não encontrados');
  const classes = new Set<string>();
  const ctx: Record<string, unknown> = {
    ajustarOpcaoCorreios() {}, render() {}, registrarFotografiaCarrinho() {},
    overlay: { hidden: true },
    document: { body: { style: {}, classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } } },
  };
  vm.createContext(ctx);
  vm.runInContext(trecho![0] + '\nthis.abrir=open;this.fechar=close;', ctx);
  (ctx.abrir as () => void)();
  assert.ok(classes.has('ab-carrinho-aberto'));
  (ctx.fechar as () => void)();
  assert.equal(classes.has('ab-carrinho-aberto'), false);
});

test('com o carrinho aberto a bolinha e o menu de atendimento somem', () => {
  assert.match(site, /body\.ab-carrinho-aberto #ab-consultor-launcher,\s*body\.ab-carrinho-aberto #ab-atendimento-menu\{visibility:hidden!important;pointer-events:none!important\}/);
});

test('com o carrinho aberto a setinha de voltar ao topo some (Luciano 27/12: "se clica nela, o site por baixo trabalha")', () => {
  assert.match(site, /body\.ab-carrinho-aberto #abVoltarTopo\{visibility:hidden!important;pointer-events:none!important\}/);
});
