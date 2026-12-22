import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import worker from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig } from './freteConfig.ts';

// Luciano 21/12 21h20: apareceram 9 opções no carrinho. Só podem vir estas 5; Loggi Coleta e Buslog NUNCA.
const P = 'https://script.google.com/planilha-teste/exec';
const CINCO = ['Jadlog Package Centralizado', 'Loggi Express', 'J&T Standard', 'Correios PAC', 'Correios SEDEX'].sort();
const s = (empresa: string, name: string, price: string) => ({ name, price, company: { name: empresa } });
const MELHOR_ENVIO = [
  s('Correios', 'PAC', '26.70'), s('Correios', 'SEDEX', '30.64'), s('Jadlog', '.Package', '20.67'), s('Jadlog', '.Com', '20.88'),
  s('Jadlog', '.Package Centralizado', '20.31'), s('Loggi', 'Express', '19.67'), s('Loggi', 'Loggi Ponto', '19.46'),
  s('Loggi', 'Coleta', '42.60'), s('JeT', 'Standard', '21.49'), s('Buslog', 'Rodoviário', '27.15'),
];
const LISTA = 'PAC, SEDEX, Package Centralizado, Loggi Express, J&T Standard';

async function opcoes(planilha: unknown): Promise<string[]> {
  resetFrete();
  resetFreteConfig();
  const original = globalThis.fetch;
  globalThis.fetch = (async (i: unknown) =>
    Response.json(String((i as Request).url ?? i).startsWith(P) ? planilha : MELHOR_ENVIO)) as typeof fetch;
  try {
    const env = { ASSETS: { fetch: async () => new Response('') }, MELHOR_ENVIO_TOKEN: 'x', MENSAGENS_SITE_URL: P } as never;
    const res = await worker.fetch(new Request('https://x.dev/api/frete?cep=88054020&f60=2&f100=0&valor=184'), env);
    const b = (await res.json()) as { opcoes?: { transportadora: string; servico: string }[] };
    return (b.opcoes ?? []).map((o) => `${o.transportadora} ${o.servico}`).sort();
  } finally {
    globalThis.fetch = original;
  }
}

beforeEach(() => { resetFrete(); resetFreteConfig(); });

test('com a lista do Luciano na planilha vêm só os 5', async () => {
  assert.deepEqual(await opcoes({ statusFrete: 'ativo', freteServicos: LISTA }), CINCO);
});

test('planilha respondeu sem a lista de serviços (vazia ou sem o campo): vêm os mesmos 5, nunca a lista grande', async () => {
  assert.deepEqual(await opcoes({ statusFrete: 'ativo', freteServicos: '' }), CINCO);
  assert.deepEqual(await opcoes({ statusFrete: 'ativo' }), CINCO);
});

test('Loggi Coleta e Buslog não aparecem nem se a planilha disser "Loggi" ou "Buslog"', async () => {
  const r = await opcoes({ statusFrete: 'ativo', freteServicos: 'PAC, Loggi, Buslog, Loggi Coleta' });
  assert.ok(r.includes('Correios PAC') && r.includes('Loggi Express'));
  assert.ok(!r.some((n) => /coleta|buslog/i.test(n)), r.join(', '));
});
