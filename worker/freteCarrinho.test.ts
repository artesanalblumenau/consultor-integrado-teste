// Frete no CARRINHO (Luciano, 18/12/2026): o site conta os frascos do carrinho (60 ml e 100 ml) e manda
// GET /api/frete?cep=...&f60=2&f100=1. O peso é somado pelos pesos da planilha MENSAGENS DO SITE:
//   "Frete peso 60 ml" (B = 0,15) · "Frete peso 100 ml" (B = 0,22) · "Frete peso caixa" (B = 0,08)
// Medidas da caixa e seguro continuam nas linhas "Frete N frascos" (N = total de frascos).
// Sem os 3 pesos válidos → vale o peso da linha "Frete N frascos" (jeito de antes).
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig, configDaPlanilha, lerPeso } from './freteConfig.ts';

const PLANILHA = 'https://script.google.com/macros/s/MENSAGENS/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave', MENSAGENS_SITE_URL: PLANILHA };
const ME = [{ name: 'PAC', price: '16.11', delivery_time: 6, company: { name: 'Correios' } }];
const PESOS = { '60': '0,15', '100': '0,22', caixa: '0,08' };
const CAIXA3 = 'Peso 0,90 | A 10 | L 15 | C 20 | Seguro 300';

async function chamar(caminho: string, planilha: unknown) {
  resetFreteConfig();
  resetFrete();
  const real = globalThis.fetch;
  const corpos: Record<string, any>[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(PLANILHA)) return Response.json(planilha);
    corpos.push(JSON.parse(String(init?.body)));
    return Response.json(ME);
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev${caminho}`, { headers: { 'CF-Connecting-IP': '7.7.7.7' } }), env);
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, corpos };
  } finally {
    globalThis.fetch = real;
  }
}

test('carrinho: pesos da planilha lidos com vírgula ou ponto; escrito errado → não vale', () => {
  assert.equal(lerPeso('0,15'), 0.15);
  assert.equal(lerPeso('0.22 kg'), 0.22);
  assert.equal(lerPeso('Peso 0,08'), 0.08);
  for (const errado of ['', 'abc', '0', '50', '-1']) assert.equal(lerPeso(errado), null, errado);
  assert.deepEqual(configDaPlanilha({ fretePesos: PESOS }).pesos, { f60: 0.15, f100: 0.22, caixa: 0.08 });
  assert.equal(configDaPlanilha({ fretePesos: { '60': '0,15', '100': 'x', caixa: '0,08' } }).pesos, undefined);
  assert.equal(configDaPlanilha({}).pesos, undefined);
});

test('carrinho: 2 de 60 + 1 de 100 → peso = 2×0,15 + 0,22 + 0,08 da caixa = 0,60 kg; medidas e seguro da linha "Frete 3 frascos"', async () => {
  const r = await chamar('/api/frete?cep=01310100&f60=2&f100=1', { fretePesos: PESOS, freteCaixas: { '3': CAIXA3 } });
  assert.equal(r.status, 200);
  assert.equal(r.corpos.length, 1);
  assert.deepEqual(r.corpos[0].package, { weight: 0.6, height: 10, width: 15, length: 20 });
  assert.equal(r.corpos[0].options.insurance_value, 300);
});

test('carrinho: só 1 de 100 → 0,22 + 0,08 = 0,30 kg na caixa padrão de 1 frasco (9 × 14 × 18)', async () => {
  const r = await chamar('/api/frete?cep=01310100&f60=0&f100=1', { fretePesos: PESOS });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpos[0].package, { weight: 0.3, height: 9, width: 14, length: 18 });
});

test('carrinho: sem os pesos na planilha → vale o peso da linha "Frete N frascos" (jeito de antes)', async () => {
  const r = await chamar('/api/frete?cep=01310100&f60=2&f100=1', { freteCaixas: { '3': CAIXA3 } });
  assert.equal(r.status, 200);
  assert.equal(r.corpos[0].package.weight, 0.9);
});

test('carrinho: COM os 3 pesos, quantidade sem linha usa a caixa da maior linha que existe (Luciano 18/12: "a caixa é a mesma"), peso somado', async () => {
  const r = await chamar('/api/frete?cep=01310100&f60=4&f100=3', { fretePesos: PESOS });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpos[0].package, { weight: 1.34, height: 9, width: 14, length: 18 });
  const status = await chamar('/api/frete/status', { statusFrete: 'ativo', fretePesos: PESOS });
  assert.deepEqual(status.body.frascos, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // com linha própria, vale a linha (caixa maior)
  const r5 = await chamar('/api/frete?cep=01310100&f60=5&f100=0', { fretePesos: PESOS, freteCaixas: { '5': 'Peso 2 | A 12 | L 20 | C 25' } });
  assert.deepEqual(r5.corpos[0].package, { weight: 0.83, height: 12, width: 20, length: 25 });
  // 6 a 10 usam a de 5 (a maior abaixo)
  const r7 = await chamar('/api/frete?cep=01310100&f60=7&f100=0', { fretePesos: PESOS, freteCaixas: { '5': 'Peso 2 | A 12 | L 20 | C 25' } });
  assert.deepEqual(r7.corpos[0].package, { weight: 1.13, height: 12, width: 20, length: 25 });
});

test('carrinho: SEM os pesos, quantidade sem linha não calcula; mais de 10, zero ou escrito errado → consultar pelo WhatsApp', async () => {
  const casos: [string, unknown][] = [['f60=3&f100=0', {}], ['f60=8&f100=5', { fretePesos: PESOS }], ['f60=0&f100=0', { fretePesos: PESOS }], ['f60=-1&f100=2', { fretePesos: PESOS }], ['f60=abc&f100=1', { fretePesos: PESOS }]];
  for (const [q, planilha] of casos) {
    const r = await chamar(`/api/frete?cep=01310100&${q}`, planilha);
    assert.equal(r.status, 400, q);
    assert.equal(r.body.code, 'FRASCOS_INVALIDO', q);
    assert.match(String(r.body.error), /WhatsApp/, q);
    assert.equal(r.corpos.length, 0, q);
  }
});

test('carrinho: o jeito antigo (?frascos=2, quadro da página Entrega) continua igual', async () => {
  const r = await chamar('/api/frete?cep=01310100&frascos=2', { fretePesos: PESOS });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpos[0].package, { weight: 0.6, height: 9, width: 14, length: 18 });
});
