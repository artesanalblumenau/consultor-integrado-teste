import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { CINCO_MAIS_VISTOS_URL, enderecoComNome, repassarParaPlanilha } from './carrinho.ts';
import worker from './index.ts';

// Luciano 01/01/2027: com o plano B ligado, a aba CARRINHOS mostrava "ABU006 - ABU006". Na planilha dele o nome tem de aparecer.
const PAGINA = fs.readFileSync(new URL('../public/site/index.html', import.meta.url), 'utf8');
const NOMES = new Map([['ABU006', 'Nome Seis'], ['ABM060', 'Nome Sessenta']]);
const pedido = (itens: unknown, mais = {}) => new URLSearchParams({ acao: 'carrinho', dados: JSON.stringify({ id: 'abcart_teste1', itens, ...mais }) });
const dadosDe = (u: string | null) => JSON.parse(new URL(u!).searchParams.get('dados')!);

test('carrinho: o código repetido vira o nome; vela, CEP, frete, quantidade e preço continuam iguais', () => {
  const itens = [{ codigo: 'ABU006', nome: 'ABU006', tamanho: '60', quantidade: 2, preco: 92 }, { codigo: 'ABV008', nome: 'Vela Lavanda (90 g)', tamanho: '', quantidade: 1, preco: 30 }, { codigo: 'ABX999', nome: 'ABX999', quantidade: 1 }];
  const u = enderecoComNome(pedido(itens, { cep: '89010000', frete: 'PAC', freteValor: 20 }), NOMES);
  const d = dadosDe(u);
  assert.deepEqual(d.itens, [{ ...itens[0], nome: 'Nome Seis' }, itens[1], itens[2]], 'sem nome na lista, vai o código mesmo');
  assert.deepEqual([d.id, d.cep, d.frete, d.freteValor], ['abcart_teste1', '89010000', 'PAC', 20]);
  assert.ok(u!.startsWith(CINCO_MAIS_VISTOS_URL + '?'));
  assert.equal(new URL(u!).searchParams.get('origem'), 'consultor', 'a aba CHAVE continua mandando');
});

test('clique na foto: também leva o nome; pedido estranho não vai para a planilha', () => {
  const u = new URL(enderecoComNome(new URLSearchParams('acao=clique&codigo=abm060&nome=ABM060'), NOMES)!);
  assert.deepEqual([u.searchParams.get('codigo'), u.searchParams.get('nome')], ['ABM060', 'Nome Sessenta']);
  for (const ruim of ['', 'acao=top', 'acao=evento&tipo=visita', 'acao=clique&codigo=<b>', 'acao=carrinho', 'acao=carrinho&dados={', 'acao=carrinho&dados=null', 'acao=carrinho&dados={"id":"x","itens":[]}']) assert.equal(enderecoComNome(new URLSearchParams(ruim), NOMES), null, ruim);
  assert.equal(enderecoComNome(pedido(Array.from({ length: 51 }, () => ({}))), NOMES), null);
});

test('PEFUMES fora: o carrinho vai com o código, nunca se perde', async () => {
  const antes = globalThis.fetch; const idas: string[] = [];
  globalThis.fetch = (async (u: string) => { idas.push(String(u)); return new Response('{}'); }) as typeof fetch;
  try { await repassarParaPlanilha(pedido([{ codigo: 'ABU006', nome: 'ABU006' }]), async () => { throw new Error('fora'); }); } finally { globalThis.fetch = antes; }
  assert.equal(idas.length, 1);
  assert.equal(dadosDe(idas[0]).itens[0].nome, 'ABU006');
});

test('o navegador recebe só ok, na hora, sem esperar a planilha e sem nome nenhum', async () => {
  const antes = globalThis.fetch; const depois: Promise<unknown>[] = [];
  globalThis.fetch = (async () => new Response('{}')) as typeof fetch;
  try {
    const r = await worker.fetch(new Request('https://x.test/api/carrinho?' + pedido([{ codigo: 'ABU006', nome: 'ABU006' }])), { ASSETS: { fetch: async () => new Response('{}') } } as never, { waitUntil: (p) => { depois.push(p); } });
    assert.equal(await r.text(), '{"ok":true}');
    assert.equal(depois.length, 1);
    await Promise.all(depois);
  } finally { globalThis.fetch = antes; }
});

test('a página só passa pelo servidor com o plano B ligado; desligado, vai direto para a planilha como sempre', () => {
  assert.equal(PAGINA.split("(window.abPlanoB?'/api/carrinho':API)+'?acao=").length, 3, 'carrinho e clique');
  assert.ok(PAGINA.includes(`var API='${CINCO_MAIS_VISTOS_URL}'`), 'mesmo endereço');
  assert.match(PAGINA, /if \(window\.abPlanoB\) cart\.forEach/, 'o carrinho e o WhatsApp continuam só com o código (Luciano 01/01)');
});
