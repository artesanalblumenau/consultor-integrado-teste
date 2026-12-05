import test from 'node:test';
import assert from 'node:assert/strict';

// Nova tentativa automática (05/12): se a resposta do chat voltar com erro que NÃO veio do consultor
// (erro da Cloudflare sem o JSON do consultor, ou queda de conexão), a tela reenvia sozinha 1 vez.
// Erro explicado pelo próprio consultor (cota, desligado, excesso de mensagens) não é repetido.
// No teste de 04/12 16h02, 4 de 50 clientes receberam esse erro da Cloudflare.

const g = globalThis as unknown as Record<string, unknown>;
g.window = {
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  localStorage: { getItem: () => 'sessao_de_teste_1234567890abcd', setItem: () => {} },
  crypto: globalThis.crypto,
};

const { sendMessageToAB, CHAT_RETRY_DELAY_MS } = await import('../services/consultantApi.ts');

type Step = Response | Error;
function fakeFetch(steps: Step[]) {
  const calls: number[] = [];
  g.fetch = async () => {
    calls.push(Date.now());
    const next = steps.shift();
    if (!next) throw new Error('fetch chamado mais vezes que o esperado');
    if (next instanceof Error) throw next;
    return next;
  };
  return calls;
}
const cloudflare503 = () => new Response('<html>error code: 503</html>', { status: 503, headers: { 'content-type': 'text/html' } });
const ok = () => new Response(JSON.stringify({ replyText: 'Olá!', recommendations: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
const consultorErro = (status: number, code: string) =>
  new Response(JSON.stringify({ error: 'Mensagem do consultor.', code }), { status, headers: { 'content-type': 'application/json' } });
const payload = { message: 'quero perfume cítrico', history: [] } as never;

test('erro da Cloudflare (503 sem a resposta do consultor) → tenta de novo 1 vez e o cliente recebe a resposta', async () => {
  const calls = fakeFetch([cloudflare503(), ok()]);
  const result = await sendMessageToAB(payload);
  assert.equal(result.replyText, 'Olá!');
  assert.equal(calls.length, 2);
  assert.ok(calls[1] - calls[0] >= CHAT_RETRY_DELAY_MS - 50, 'espera um pouco antes de tentar de novo');
});

test('queda de conexão → tenta de novo 1 vez', async () => {
  const calls = fakeFetch([new TypeError('Failed to fetch'), ok()]);
  const result = await sendMessageToAB(payload);
  assert.equal(result.replyText, 'Olá!');
  assert.equal(calls.length, 2);
});

test('Cloudflare falha duas vezes → só 2 tentativas e mostra a mensagem de falha de sempre', async () => {
  const calls = fakeFetch([cloudflare503(), cloudflare503()]);
  await assert.rejects(sendMessageToAB(payload), (error: Error & { code?: string }) => {
    assert.match(error.message, /falha técnica temporária/);
    assert.equal((error as unknown as { status: number }).status, 503, 'o Log mostra que foi 503 da Cloudflare');
    return true;
  });
  assert.equal(calls.length, 2);
});

test('erro explicado pelo consultor (cota, desligado, excesso) → não repete', async () => {
  for (const [status, code] of [[503, 'DAILY_QUOTA_EXHAUSTED'], [503, 'CONSULTANT_DISABLED'], [429, 'RATE_LIMITED'], [503, 'UPSTREAM_UNAVAILABLE']] as const) {
    const calls = fakeFetch([consultorErro(status, code)]);
    await assert.rejects(sendMessageToAB(payload));
    assert.equal(calls.length, 1, `${status} ${code}`);
  }
});

test('cliente cancelou (fechou o chat) → não repete', async () => {
  const controller = new AbortController();
  controller.abort();
  const calls = fakeFetch([Object.assign(new DOMException('cancelado', 'AbortError'))]);
  await assert.rejects(sendMessageToAB(payload, controller.signal));
  assert.equal(calls.length, 1);
});

test('resposta certa na primeira vez → uma chamada só', async () => {
  const calls = fakeFetch([ok()]);
  await sendMessageToAB(payload);
  assert.equal(calls.length, 1);
});
