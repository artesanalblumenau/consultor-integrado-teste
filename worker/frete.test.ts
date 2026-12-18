// Frete pelo Melhor Envio (Luciano, 17/12/2026): GET /api/frete?cep=...&frascos=1|2
// Só cotação; chave só na Cloudflare; só Correios, Jadlog (Luciano 23h08), J&T e Loggi; CEP do Luciano 89042-020; falhou → WhatsApp.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete, CEP_ORIGEM, opcoesSeguras } from './frete.ts';
import { resetFreteConfig, CAIXAS_PADRAO as CAIXAS } from './freteConfig.ts';

const assets = { fetch: async () => new Response('ok') };
const sandbox: Env = { ASSETS: assets, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave-de-teste' };

const RESPOSTA_ME = [
  { id: 1, name: 'PAC', price: '23.40', custom_price: '23.40', delivery_time: 6, custom_delivery_time: 6, company: { id: 1, name: 'Correios' } },
  { id: 2, name: 'SEDEX', price: '41.10', custom_price: '41.10', delivery_time: 2, custom_delivery_time: 2, company: { id: 1, name: 'Correios' } },
  { id: 3, name: '.Package', price: '19.00', delivery_time: 5, company: { id: 2, name: 'Jadlog' } },
  { id: 33, name: 'Standard', price: '18.75', custom_price: '18.75', delivery_time: 7, custom_delivery_time: 7, company: { id: 14, name: 'J&T Express' } },
  { id: 31, name: 'Loggi Ponto', price: '20.10', custom_price: '20.10', delivery_time: 4, custom_delivery_time: 4, company: { id: 9, name: 'Loggi' } },
  { id: 17, name: 'Mini Envios', error: 'Dimensões excedem o limite', company: { id: 1, name: 'Correios' } },
  { id: 12, name: 'Azul Amanhã', price: '15.00', delivery_time: 1, company: { id: 6, name: 'Azul Cargo Express' } },
];

async function pedir(query: string, env: Env, me: (url: string, init?: RequestInit) => Promise<Response>, ip = '1.2.3.4') {
  resetFreteConfig();
  const realFetch = globalThis.fetch;
  const chamadas: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    chamadas.push({ url, init });
    return me(url, init);
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev/api/frete?${query}`, { headers: { 'CF-Connecting-IP': ip } }), env);
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, chamadas, cache: res.headers.get('Cache-Control') };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('frete: CEP válido → pergunta ao SANDBOX do Melhor Envio, do CEP do Luciano, com a caixa de 1 frasco', async () => {
  resetFrete();
  const r = await pedir('cep=01310-100&frascos=1', sandbox, async () => Response.json(RESPOSTA_ME));
  assert.equal(r.status, 200);
  assert.equal(r.cache, 'no-store');
  assert.equal(r.chamadas.length, 1);
  assert.equal(r.chamadas[0].url, 'https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate');
  assert.equal(r.chamadas[0].init?.method, 'POST');
  const headers = r.chamadas[0].init?.headers as Record<string, string>;
  assert.equal(headers.Authorization, 'Bearer chave-de-teste');
  assert.match(headers['User-Agent'], /Artesanal Blumenau/);
  const corpo = JSON.parse(String(r.chamadas[0].init?.body));
  assert.equal(CEP_ORIGEM, '89042020');
  assert.deepEqual(corpo.from, { postal_code: '89042020' });
  assert.deepEqual(corpo.to, { postal_code: '01310100' });
  assert.deepEqual(corpo.package, CAIXAS[1]);
});

test('frete: 2 frascos → caixa de 2 frascos com 0,60 kg (padrão; Luciano 23h18)', async () => {
  resetFrete();
  const r = await pedir('cep=01310100&frascos=2', sandbox, async () => Response.json(RESPOSTA_ME));
  const corpo = JSON.parse(String(r.chamadas[0].init?.body));
  assert.equal(corpo.package.weight, 0.6);
  assert.deepEqual(corpo.package, CAIXAS[2]);
});

test('frete: só Correios, Jadlog, J&T Express e Loggi (Azul fora); sem as que deram erro; do mais barato para o mais caro', async () => {
  resetFrete();
  const r = await pedir('cep=01310100', sandbox, async () => Response.json(RESPOSTA_ME));
  assert.deepEqual(r.body, {
    estimado: true,
    opcoes: [
      { transportadora: 'J&T Express', servico: 'Standard', preco: 18.75, prazo: 7 },
      { transportadora: 'Jadlog', servico: '.Package', preco: 19, prazo: 5 },
      { transportadora: 'Loggi', servico: 'Loggi Ponto', preco: 20.1, prazo: 4 },
      { transportadora: 'Correios', servico: 'PAC', preco: 23.4, prazo: 6 },
      { transportadora: 'Correios', servico: 'SEDEX', preco: 41.1, prazo: 2 },
    ],
  });
});

test('frete: CEP inválido → avisa sem chamar o Melhor Envio', async () => {
  resetFrete();
  for (const cep of ['123', '0000000000', '', '00000-000', 'abcdefgh']) {
    const r = await pedir(`cep=${encodeURIComponent(cep)}`, sandbox, async () => Response.json(RESPOSTA_ME));
    assert.equal(r.status, 400, cep);
    assert.equal(r.body.code, 'CEP_INVALIDO');
    assert.equal(r.chamadas.length, 0);
  }
});

test('frete: sem chave na Cloudflare → "consulte pelo WhatsApp", sem chamar ninguém', async () => {
  resetFrete();
  const r = await pedir('cep=01310100', { ASSETS: assets }, async () => Response.json(RESPOSTA_ME));
  assert.equal(r.status, 503);
  assert.equal(r.body.code, 'FRETE_INDISPONIVEL');
  assert.match(String(r.body.error), /WhatsApp/);
  assert.equal(r.chamadas.length, 0);
});

test('frete: Melhor Envio fora, com erro ou resposta estranha → "consulte pelo WhatsApp" (nunca inventa valor)', async () => {
  for (const me of [
    async () => new Response('erro', { status: 500 }),
    async () => new Response('não autorizado', { status: 401 }),
    async () => { throw new Error('tempo esgotado'); },
    async () => new Response('isso não é json'),
    async () => Response.json({ message: 'Unauthenticated.' }),
  ]) {
    resetFrete();
    const r = await pedir('cep=01310100', sandbox, me);
    assert.ok(r.status === 503 || r.status === 404, String(r.status));
    assert.match(String(r.body.error), /WhatsApp/);
    assert.equal(r.body.opcoes, undefined);
  }
});

test('frete: nenhuma das transportadoras escolhidas atende → sem opção, encaminha ao WhatsApp', async () => {
  resetFrete();
  const r = await pedir('cep=01310100', sandbox, async () => Response.json([RESPOSTA_ME[6]]));
  assert.equal(r.status, 404);
  assert.equal(r.body.code, 'FRETE_SEM_OPCAO');
});

test('frete: o mesmo CEP de novo usa a resposta guardada (não chama o Melhor Envio outra vez)', async () => {
  resetFrete();
  await pedir('cep=01310100&frascos=1', sandbox, async () => Response.json(RESPOSTA_ME));
  const r = await pedir('cep=01310-100&frascos=1', sandbox, async () => Response.json(RESPOSTA_ME));
  assert.equal(r.status, 200);
  assert.equal(r.chamadas.length, 0);
  const outro = await pedir('cep=01310100&frascos=2', sandbox, async () => Response.json(RESPOSTA_ME));
  assert.equal(outro.chamadas.length, 1, '2 frascos é outra conta');
});

test('frete: limite de 10 consultas por pessoa a cada 10 minutos', async () => {
  resetFrete();
  for (let i = 0; i < 10; i++) {
    const r = await pedir(`cep=0131010${i}`, sandbox, async () => Response.json(RESPOSTA_ME), '9.9.9.9');
    assert.equal(r.status, 200);
  }
  const bloqueado = await pedir('cep=89010000', sandbox, async () => Response.json(RESPOSTA_ME), '9.9.9.9');
  assert.equal(bloqueado.status, 429);
  assert.equal(bloqueado.chamadas.length, 0);
  const outraPessoa = await pedir('cep=89010000', sandbox, async () => Response.json(RESPOSTA_ME), '8.8.8.8');
  assert.equal(outraPessoa.status, 200);
});

test('frete: com a chave de VERDADE na Cloudflare, ela vale antes da do sandbox', async () => {
  resetFrete();
  const r = await pedir('cep=01310100', { ...sandbox, MELHOR_ENVIO_TOKEN: 'chave-real' }, async () => Response.json(RESPOSTA_ME));
  assert.equal(r.chamadas[0].url, 'https://melhorenvio.com.br/api/v2/me/shipment/calculate');
  assert.equal((r.chamadas[0].init?.headers as Record<string, string>).Authorization, 'Bearer chave-real');
});

test('frete: a resposta ao site só tem transportadora, serviço, preço e prazo (nada da conta do Melhor Envio)', () => {
  const [o] = opcoesSeguras([{ ...RESPOSTA_ME[0], company: { name: 'Correios', picture: 'x', segredo: 1 }, packages: [{ a: 1 }] }]);
  assert.deepEqual(Object.keys(o).sort(), ['prazo', 'preco', 'servico', 'transportadora']);
});

test('frete: nada mudou nas outras rotas (chat, fidelidade, catálogo continuam respondendo)', async () => {
  const r = await worker.fetch(new Request('https://x.dev/api/rota-que-nao-existe'), sandbox);
  assert.equal(r.status, 404);
  const saude = await worker.fetch(new Request('https://x.dev/api/health'), sandbox);
  assert.equal(saude.status, 200);
});

test('frete (modo teste): a falha diz o motivo curto, sem chave e sem CEP', async () => {
  resetFrete();
  const semChave = await pedir('cep=01310100', { ASSETS: assets }, async () => Response.json(RESPOSTA_ME));
  assert.match(String(semChave.body.motivo), /chave não encontrada/);
  const casos: [() => Promise<Response>, RegExp][] = [
    [async () => new Response('x', { status: 401 }), /recusou a chave \(401\)/],
    [async () => new Response('x', { status: 403 }), /bloqueou o pedido \(403\)/],
    [async () => new Response('x', { status: 500 }), /respondeu 500/],
    [async () => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); }, /demorou/],
    [async () => Response.json({ message: 'Unauthenticated.' }), /não é a lista/],
  ];
  for (const [me, esperado] of casos) {
    resetFrete();
    const r = await pedir('cep=01310100', sandbox, me);
    assert.match(String(r.body.motivo), esperado);
    assert.doesNotMatch(String(r.body.motivo), /chave-de-teste|01310100/);
  }
});
