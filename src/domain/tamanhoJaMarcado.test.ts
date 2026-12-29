import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Tamanho já marcado (Luciano 29/12/2026): 178 dos 197 perfumes só têm 60 ml, e mesmo assim o cliente tinha de clicar
 * em "60ML" para acender o PEDIR e o ADICIONAR. Com um tamanho só, ele já vem marcado; com dois, o cliente escolhe.
 */
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const trecho = html.slice(html.indexOf('/*ab-tamanho:inicio*/'), html.indexOf('/*ab-tamanho:fim*/'));

function botao(size = '') {
  const attrs: Record<string, string> = { 'aria-pressed': 'false' };
  const classes = new Set(['opacity-60', 'cursor-not-allowed', 'bg-emerald-800/50', 'text-white/60']);
  return { dataset: { size, wa: size ? `link${size}` : '' } as any, disabled: true, title: '', textContent: 'Selecione o tamanho', attrs, classes,
    setAttribute: (k: string, v: string) => { attrs[k] = v; }, classList: { add: (...c: string[]) => c.forEach((x) => classes.add(x)), remove: (...c: string[]) => c.forEach((x) => classes.delete(x)) } } as any;
}
function painel(...tamanhos: string[]) {
  const sizes = tamanhos.map(botao), pedir = botao(), add = botao(), dica = botao();
  const p: any = { querySelectorAll: () => sizes, querySelector: (s: string) => (s === '[data-order-button]' ? pedir : s === '[data-cart-add]' ? add : s === '[data-size-hint]' ? dica : null) };
  sizes.forEach((b) => { b.closest = () => p; });
  return { p, sizes, pedir, add, dica };
}
const { marcarTamanho, marcarTamanhoUnico } = new Function(`${trecho}; return { marcarTamanho, marcarTamanhoUnico };`)();
const lista = (...ps: any[]) => ({ querySelectorAll: () => ps.map((x) => x.p) });

test('só 60 ml (ou só 100 ml): já vem marcado, com PEDIR e ADICIONAR prontos', () => {
  for (const t of ['60', '100']) {
    const c = painel(t); marcarTamanhoUnico(lista(c));
    assert.equal(c.sizes[0].attrs['aria-pressed'], 'true'); assert.equal(c.pedir.dataset.wa, `link${t}`);
    assert.equal(c.add.disabled, false); assert.ok(c.pedir.classes.has('bg-emerald-700')); assert.ok(!c.pedir.classes.has('opacity-60'));
    assert.equal(c.dica.textContent, `Tamanho selecionado: ${t} ml`);
  }
});

test('60 e 100 ml: nada vem marcado, o cliente escolhe; e só um fica marcado', () => {
  const c = painel('60', '100'); marcarTamanhoUnico(lista(c));
  assert.deepEqual(c.sizes.map((b) => b.attrs['aria-pressed']), ['false', 'false']);
  assert.equal(c.add.disabled, true); assert.equal(c.pedir.dataset.wa, '');
  marcarTamanho(c.sizes[0]); marcarTamanho(c.sizes[1]);
  assert.deepEqual(c.sizes.map((b) => b.attrs['aria-pressed']), ['false', 'true']); assert.equal(c.pedir.dataset.wa, 'link100');
});

test('sem tamanho (em testes, em falta): nada muda e não dá erro', () => { const c = painel(); marcarTamanhoUnico(lista(c)); assert.equal(c.add.disabled, true); });

test('a lista marca o tamanho único toda vez que é desenhada', () => {
  const i = html.indexOf('container.innerHTML = visibleProducts.map('), j = html.indexOf('function showMorePerfumes()');
  assert.match(html.slice(i, j), /marcarTamanhoUnico\(container\);/);
});
