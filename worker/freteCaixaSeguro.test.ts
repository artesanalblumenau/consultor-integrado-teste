// Luciano 18/12 10h06: (1) seguro AUTOMÁTICO = valor dos perfumes do carrinho (antes só com "| Seguro" escrito na linha;
// sem ele o site dava R$ 0,66 a menos que o painel do Melhor Envio); (2) caixas por faixa, só medidas:
// "Frete caixa até 3 frascos" = "A 9 | L 14 | C 18"; "Frete caixa até 10 frascos" = caixa maior. O peso vem das 3 linhas de peso.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig, configDaPlanilha, lerMedidas } from './freteConfig.ts';

const PLANILHA = 'https://script.google.com/macros/s/MENSAGENS/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave', MENSAGENS_SITE_URL: PLANILHA };
const PESOS = { '60': '0,15', '100': '0,22', caixa: '0,08' };
const FAIXAS = { '3': 'A 9 | L 14 | C 18', '10': 'A 12 | L 20 | C 25' };

async function chamar(caminho: string, planilha: unknown) {
  resetFreteConfig();
  resetFrete();
  const real = globalThis.fetch;
  const corpos: Record<string, any>[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(PLANILHA)) return Response.json(planilha);
    corpos.push(JSON.parse(String(init?.body)));
    return Response.json([{ name: 'PAC', price: '16.11', delivery_time: 6, company: { name: 'Correios' } }]);
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev${caminho}`, { headers: { 'CF-Connecting-IP': '8.8.8.8' } }), env);
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, corpos };
  } finally {
    globalThis.fetch = real;
  }
}

test('seguro: o valor dos perfumes do carrinho vai como seguro (insurance_value), sem precisar escrever na planilha', async () => {
  const r = await chamar('/api/frete?cep=01310100&f60=1&f100=1&valor=242', { fretePesos: PESOS });
  assert.equal(r.status, 200);
  assert.equal(r.corpos[0].options.insurance_value, 242);
});

test('seguro: o valor do carrinho vale mais que o "Seguro" escrito na linha; valor estranho é ignorado', async () => {
  const comLinha = await chamar('/api/frete?cep=01310100&frascos=1&valor=130.5', { frete1Frasco: 'Peso 0,3 | A 9 | L 14 | C 18 | Seguro 92' });
  assert.equal(comLinha.corpos[0].options.insurance_value, 130.5);
  for (const v of ['abc', '-5', '0', '999999']) {
    const r = await chamar(`/api/frete?cep=01310100&frascos=1&valor=${v}`, {});
    assert.equal(r.status, 200, v);
    assert.equal(r.corpos[0].options.insurance_value, undefined, v);
  }
});

test('caixa por faixa: linha só com medidas ("A 9 | L 14 | C 18"), sem peso', () => {
  assert.deepEqual(lerMedidas('A 9 | L 14 | C 18'), { height: 9, width: 14, length: 18 });
  assert.deepEqual(lerMedidas('altura 12; largura 20; comprimento 25'), { height: 12, width: 20, length: 25 });
  assert.equal(lerMedidas('A 9 | L 14'), null);
});

test('caixa por faixa: 1 a 3 frascos na pequena, 4 a 10 na grande; peso somado pelas 3 linhas de peso', async () => {
  const c = configDaPlanilha({ fretePesos: PESOS, freteCaixasAte: FAIXAS });
  assert.deepEqual(c.caixas[3], { weight: 0.74, height: 9, width: 14, length: 18 });
  assert.deepEqual(c.caixas[4], { weight: 0.96, height: 12, width: 20, length: 25 });
  const tres = await chamar('/api/frete?cep=01310100&f60=2&f100=1&valor=300', { fretePesos: PESOS, freteCaixasAte: FAIXAS });
  assert.deepEqual(tres.corpos[0].package, { weight: 0.6, height: 9, width: 14, length: 18 });
  const cinco = await chamar('/api/frete?cep=01310100&f60=3&f100=2&valor=500', { fretePesos: PESOS, freteCaixasAte: FAIXAS });
  assert.deepEqual(cinco.corpos[0].package, { weight: 0.97, height: 12, width: 20, length: 25 });
});

test('caixa por faixa: as linhas novas valem mais que as antigas "Frete N frascos"; acima da maior faixa → WhatsApp', async () => {
  const c = configDaPlanilha({ fretePesos: PESOS, freteCaixasAte: { '5': 'A 9 | L 14 | C 18' }, frete1Frasco: 'Peso 1 | A 50 | L 50 | C 50' });
  assert.deepEqual(c.caixas[1], { weight: 0.3, height: 9, width: 14, length: 18 });
  assert.equal(c.caixas[6], undefined);
  const status = await chamar('/api/frete/status', { statusFrete: 'ativo', fretePesos: PESOS, freteCaixasAte: { '5': 'A 9 | L 14 | C 18' } });
  assert.deepEqual(status.body.frascos, [1, 2, 3, 4, 5]);
  const r = await chamar('/api/frete?cep=01310100&f60=6&f100=0', { fretePesos: PESOS, freteCaixasAte: { '5': 'A 9 | L 14 | C 18' } });
  assert.equal(r.status, 400);
});

test('caixa por faixa: sem os pesos, o peso é 0,30 kg por frasco (padrão)', () => {
  const c = configDaPlanilha({ freteCaixasAte: { '3': 'A 9 | L 14 | C 18' } });
  assert.deepEqual(c.caixas[2], { weight: 0.6, height: 9, width: 14, length: 18 });
});
