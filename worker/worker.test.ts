import test from 'node:test';
import { GENDER_CLARIFICATION_TEXT } from '../server/genderClarification.ts';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { createGeminiRestCall } from './gemini.ts';

const HEADERS = [
  'Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas',
  'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel',
];

function buildRows(): unknown[][] {
  const rows: unknown[][] = [HEADERS];
  for (let i = 1; i <= 195; i += 1) {
    rows.push([
      `ABF${100 + i}`, `Casa ${i}`, `Inspiracao ${i}`, 'Feminino', '', 'Floral Suave',
      'As notas de topo são: Peônia e Pera. As notas de coração são: Rosa e Jasmim. As notas de fundo são: Almíscar Branco.',
      'SIM', 'SIM', '92', '', '', '', '',
    ]);
  }
  return rows;
}

const assets = { fetch: async () => new Response('<html>site</html>', { status: 200 }) };
const env: Env = { ASSETS: assets, GEMINI_API_KEY_NEW: 'chave-de-teste' };

function chatRequest(
  message: string,
  ip = '203.0.113.7',
  history: Array<{ sender: 'ab' | 'visitor'; text: string }> = []
): Request {
  return new Request('https://exemplo.dev/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ message, history, flow: 'idle', step: 'welcome' }),
  });
}

test('rotas básicas: health, site estático e rota inexistente', async () => {
  const health = await worker.fetch(new Request('https://exemplo.dev/api/health'), env);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { ok: true, status: 'healthy' });

  const site = await worker.fetch(new Request('https://exemplo.dev/'), env);
  assert.equal(await site.text(), '<html>site</html>');

  const missing = await worker.fetch(new Request('https://exemplo.dev/api/nada'), env);
  assert.equal(missing.status, 404);
});

test('configuração CONSULTOR_ATIVO controla o consultor e preserva WhatsApp', async () => {
  const enabled = await worker.fetch(new Request('https://exemplo.dev/api/config'), env);
  assert.deepEqual(await enabled.json(), { consultantEnabled: true });

  const disabledEnv: Env = { ...env, CONSULTOR_ATIVO: 'false' };
  const disabledConfig = await worker.fetch(new Request('https://exemplo.dev/api/config'), disabledEnv);
  assert.deepEqual(await disabledConfig.json(), { consultantEnabled: false });

  const disabledChat = await worker.fetch(chatRequest('quero um perfume masculino', '192.0.2.99'), disabledEnv);
  assert.equal(disabledChat.status, 503);
  assert.equal((await disabledChat.json() as { code: string }).code, 'CONSULTANT_DISABLED');
});

test('chat: corpo inválido e mensagem vazia retornam 400', async () => {
  const bad = await worker.fetch(
    new Request('https://exemplo.dev/api/chat', { method: 'POST', body: 'isso nao e json', headers: { 'CF-Connecting-IP': '198.51.100.1' } }),
    env
  );
  assert.equal(bad.status, 400);
  const empty = await worker.fetch(chatRequest('   ', '198.51.100.2'), env);
  assert.equal(empty.status, 400);
});

test('chat de ponta a ponta com catálogo e Gemini simulados (fetch mockado)', async () => {
  const realFetch = globalThis.fetch;
  const geminiCalls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) {
      geminiCalls.push(url);
      assert.equal((init?.headers as Record<string, string>)['x-goog-api-key'], 'chave-de-teste');
      const sent = JSON.parse(String(init?.body));
      assert.equal(sent.generationConfig.responseMimeType, 'application/json');
      assert.equal(sent.generationConfig.responseSchema.type, 'OBJECT');
      const reply = {
        replyText: 'Que tal este floral suave?',
        flow: 'discover',
        step: 'recommended',
        awaitingPerfumeConfirmation: false,
        recommendedSlotIds: ['ABF101'],
        recommendationReasons: [{ slotId: 'ABF101', reason: 'Floral suave com peônia.' }],
      };
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }), { status: 200 });
    }
    if (url.includes('script.google.com') || url.includes('script.googleusercontent.com')) {
      return new Response(JSON.stringify(buildRows()), { status: 200 });
    }
    return new Response('not found', { status: 404 });
  }) as typeof fetch;

  try {
    const t0 = performance.now();
    const res = await worker.fetch(chatRequest('em aberto', '192.0.2.10', [
        { sender: 'visitor', text: 'quero um perfume floral suave para o dia a dia' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
      ]), env);
    const body = (await res.json()) as { replyText: string; recommendations: Array<{ id?: string; code?: string }> };
    assert.equal(res.status, 200, JSON.stringify(body));
    assert.match(body.replyText, /floral/i);
    assert.match(body.replyText, /outras opções|outras fragrâncias/i);
    assert.doesNotMatch(body.replyText, /ABF101|212|Que tal este floral/i, 'the intro must not repeat product codes, names, or the model wording');
    assert.equal(body.recommendations.length, 1, 'recommendation request must return a product for the recommendation card');
    assert.equal(body.recommendations[0]?.code, 'ABF101');
    assert.equal(geminiCalls.length, 1);
    assert.ok(geminiCalls[0].includes('/gemini-'), 'deve chamar um modelo gemini');
    console.log(`  (tempo total simulado: ${(performance.now() - t0).toFixed(1)} ms, inclui carregar o catálogo)`);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Gemini: cota diária e por minuto viram mensagens amigáveis (429), sem repetir tentativa', async () => {
  const realFetch = globalThis.fetch;
  let geminiCalls = 0;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) {
      geminiCalls += 1;
      return new Response(
        JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier' } }),
        { status: 429 }
      );
    }
    if (url.includes('script.google.com') || url.includes('script.googleusercontent.com')) {
      return new Response(JSON.stringify(buildRows()), { status: 200 });
    }
    return new Response('x', { status: 404 });
  }) as typeof fetch;
  try {
    const res = await worker.fetch(chatRequest('me indica um perfume masculino amadeirado', '192.0.2.20'), env);
    assert.equal(res.status, 429);
    assert.equal(geminiCalls, 1, 'não pode insistir quando a cota acabou');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('rate limit por IP: bloqueia o mesmo IP em rajada, sem afetar outro IP', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('x', { status: 404 })) as typeof fetch;
  try {
    let blocked = 0;
    for (let i = 0; i < 25; i += 1) {
      // mensagens comerciais curtas são respondidas sem catálogo nem Gemini
      const res = await worker.fetch(chatRequest(`qual o preço do frete ${i}`, '192.0.2.30'), env);
      if (res.status === 429) blocked += 1;
    }
    assert.ok(blocked > 0, 'esperava ao menos um 429 na rajada');
    const other = await worker.fetch(chatRequest('qual o preço do frete', '192.0.2.31'), env);
    assert.notEqual(other.status, 429);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('REST Gemini: timeout vira TimeoutError e cancelamento do cliente vira AbortError', async () => {
  const slowFetch = ((_u: unknown, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    })) as typeof fetch;
  const call = createGeminiRestCall('k', slowFetch);
  await assert.rejects(call('m', 's', [], 20), (e: Error) => e.name === 'TimeoutError');
  const ctrl = new AbortController();
  const p = call('m', 's', [], 5000, ctrl.signal);
  ctrl.abort();
  await assert.rejects(p, (e: Error) => e.name === 'AbortError');
});


test('código de perfume com URL malformada retorna 400 sem derrubar o Worker', async () => {
  const response = await worker.fetch(
    new Request('https://exemplo.dev/api/catalog/%E0%A4%A'),
    env
  );
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Código de perfume inválido.' });
});
