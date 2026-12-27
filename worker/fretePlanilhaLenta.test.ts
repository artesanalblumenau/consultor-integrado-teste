// Achado de 21/12/2026: a planilha do Google passou de 3 s, o site usou a lista padrão e o cliente viu 9 serviços
// (Loggi Ponto, Loggi Coleta, .Package...) em vez dos 5 do Luciano, com o peso padrão. Agora: tenta 2 vezes, usa a
// última leitura boa e, sem nenhuma leitura boa, manda para o WhatsApp (nunca calcula com regra que não é a dele).
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig, freteConfig } from './freteConfig.ts';

const PLANILHA = 'https://script.google.com/macros/s/MENSAGENS/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave', MENSAGENS_SITE_URL: PLANILHA };
const BOA = { statusFrete: 'ativo', freteServicos: 'PAC, J&T Standard', fretePesos: { 60: '0,15', 100: '0,25', caixa: '0,47' }, freteCaixasAte: { 4: 'A 9 | L 14 | C 18' } };
const ME = [
  { name: 'PAC', price: '16', company: { name: 'Correios' } },
  { name: 'Standard', price: '14', company: { name: 'JeT' } },
  { name: 'Coleta', price: '40', company: { name: 'Loggi' } },
];

/** respostas da planilha, na ordem; acabou a lista = fora do ar. */
async function comPlanilha<T>(respostas: unknown[], fn: (n: { planilha: number; cotacoes: Record<string, any>[] }) => Promise<T>): Promise<T> {
  const real = globalThis.fetch;
  const n = { planilha: 0, cotacoes: [] as Record<string, any>[] };
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(PLANILHA)) {
      const r = respostas[n.planilha++];
      if (!r) throw new Error('timeout');
      return Response.json(r);
    }
    n.cotacoes.push(JSON.parse(String(init?.body)));
    return Response.json(ME);
  }) as typeof fetch;
  try { return await fn(n); } finally { globalThis.fetch = real; }
}
const pedir = (c: string) => worker.fetch(new Request(`https://x.dev${c}`, { headers: { 'CF-Connecting-IP': '7.7.7.7' } }), env);
const FRETE = '/api/frete?cep=88054020&f60=1&f100=1&valor=242';

test('frete: planilha falhou na 1ª e respondeu na 2ª → vale a lista do Luciano', async () => {
  resetFrete(); resetFreteConfig();
  await comPlanilha([null, BOA], async (n) => {
    const b = (await (await pedir(FRETE)).json()) as any;
    assert.deepEqual(b.opcoes.map((o: any) => `${o.transportadora} ${o.servico}`), ['J&T Standard', 'Correios PAC']);
    assert.equal(n.cotacoes[0].package.weight, 0.87);
  });
});

test('frete: planilha fora sem nenhuma leitura boa → WhatsApp, sem cotar com a lista padrão', async () => {
  resetFrete(); resetFreteConfig();
  await comPlanilha([], async (n) => {
    const r = await pedir(FRETE);
    assert.equal(r.status, 503);
    assert.match(((await r.json()) as any).error, /WhatsApp/);
    assert.equal(n.cotacoes.length, 0);
  });
});

test('frete: já leu uma vez e agora a planilha caiu → continua com a última leitura boa (ligado, 4 frascos, serviços dele)', async () => {
  resetFrete(); resetFreteConfig();
  await comPlanilha([BOA], async () => {
    const agora = Date.now();
    await freteConfig(PLANILHA, agora);
    const depois = await freteConfig(PLANILHA, agora + 120_000);
    assert.equal(depois.ativo, true);
    assert.deepEqual(depois.servicos, ['PAC', 'J&T Standard']);
    assert.deepEqual(Object.keys(depois.caixas), ['1', '2', '3', '4']);
  });
});

test('frete/status: sem conseguir ler a planilha pede para a página tentar de novo; leitura boa (ligado ou DESATIVADO) não pede', async () => {
  const status = async (r: unknown[]) => { resetFrete(); resetFreteConfig(); return comPlanilha(r, async () => (await pedir('/api/frete/status')).json() as Promise<any>); };
  const lenta = await status([]);
  assert.deepEqual([lenta.ativo, lenta.tentarDeNovo], [false, true]);
  assert.deepEqual(await status([BOA]), { ativo: true, frascos: [1, 2, 3, 4] });
  assert.deepEqual(await status([{ ...BOA, statusFrete: 'desativado' }]), { ativo: false, frascos: [1, 2, 3, 4] });
});
