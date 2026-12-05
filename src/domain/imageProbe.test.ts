import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { findFirstLoadable } from './imageProbe.ts';
import { resolveRealPerfumeImageUrl } from './realCatalog.ts';

// Procura da imagem de perfume novo: várias tentativas AO MESMO TEMPO (em lotes), escolhendo sempre
// a primeira da lista que existe — e não uma por uma, que deixava a foto piscando e demorando.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const pageFn = html.match(/function encontrarPrimeiraImagem\([\s\S]*?\n    \}\n/)?.[0];
const sandbox: Record<string, unknown> = {};
vm.createContext(sandbox);
if (pageFn) vm.runInContext(pageFn + 'this.pagina = encontrarPrimeiraImagem;', sandbox);
const pagina = sandbox.pagina as typeof findFirstLoadable | undefined;

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
function testador(existentes: Set<string>, atrasos: Record<string, number> = {}) {
  const pedidos: string[] = [];
  let simultaneos = 0, maximo = 0;
  const testar = async (url: string) => {
    pedidos.push(url); simultaneos++; maximo = Math.max(maximo, simultaneos);
    await espera(atrasos[url] ?? 5);
    simultaneos--;
    return existentes.has(url);
  };
  return { testar, pedidos, maximo: () => maximo };
}

for (const [nome, fn] of [['cards do chat', findFirstLoadable], ['página do catálogo', pagina]] as const) {
  test(`${nome}: escolhe a PRIMEIRA da lista que existe, mesmo que outra responda antes`, async () => {
    assert.ok(fn, 'função encontrarPrimeiraImagem não encontrada na página');
    const lista = ['a', 'b', 'c', 'd', 'e'];
    const t = testador(new Set(['c', 'e']), { c: 40, e: 1 });
    assert.equal(await fn!(lista, 0, t.testar, 8), 2);
  });

  test(`${nome}: testa várias ao mesmo tempo (em lotes), não uma por uma`, async () => {
    const lista = Array.from({ length: 30 }, (_, i) => `img${i}`);
    const t = testador(new Set(['img25']));
    const inicio = Date.now();
    assert.equal(await fn!(lista, 0, t.testar, 8), 25);
    assert.ok(t.maximo() >= 8, `máximo simultâneo: ${t.maximo()}`);
    assert.ok(Date.now() - inicio < 30 * 5, 'deveria ser bem mais rápido que uma por uma');
  });

  test(`${nome}: nenhuma existe → -1; começa do índice pedido`, async () => {
    const t = testador(new Set(['a']));
    assert.equal(await fn!(['a', 'b', 'c'], 1, t.testar, 8), -1);
    assert.ok(!t.pedidos.includes('a'));
  });
}

test('o nome exatamente como está na Inspiração vem antes das outras grafias (página e cards)', () => {
  const cards = resolveRealPerfumeImageUrl('ABF950', 'Teste imagem', 'Feminino', { byCode: {}, unisexByName: {} }).candidates.map(decodeURIComponent);
  assert.deepEqual(cards.slice(0, 3), [
    '/site/imagens/femininos/Teste imagem.webp',
    '/site/imagens/femininos/Teste imagem.png',
    '/site/imagens/femininos/Teste imagem.jpg',
  ]);
});

test('a página esconde a foto até ela carregar de verdade (sem pisca-pisca)', () => {
  assert.match(html, /img\[data-image-candidates\]\{opacity:0/);
  assert.match(html, /img\[data-image-candidates\]\[data-image-ok="1"\]\{opacity:1\}/);
});
