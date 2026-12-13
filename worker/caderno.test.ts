import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCadernoRespostas, registrarNoCaderno, resetCadernoCache } from './caderno.ts';

const URL_CADERNO = 'https://script.google.com/macros/s/teste/exec';
const original = globalThis.fetch;
function trocarFetch(fn: (url: string) => Promise<Response>) {
  globalThis.fetch = ((input: RequestInfo | URL) => fn(String(input))) as typeof fetch;
}
test.afterEach(() => { globalThis.fetch = original; resetCadernoCache(); });

test('lê as respostas aprovadas da planilha e guarda por 10 minutos (não lê a cada mensagem)', async () => {
  let leituras = 0;
  trocarFetch(async () => { leituras++; return new Response(JSON.stringify({ respostas: [{ pergunta: 'p', palavras: 'amostra', resposta: 'R' }] })); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO), [{ pergunta: 'p', palavras: 'amostra', resposta: 'R' }]);
  await loadCadernoRespostas(URL_CADERNO);
  assert.equal(leituras, 1);
});

test('planilha fora do ar, com erro ou resposta estranha → lista vazia (o consultor segue normal)', async () => {
  trocarFetch(async () => { throw new Error('fora do ar'); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO), []);
  resetCadernoCache();
  trocarFetch(async () => new Response('erro', { status: 500 }));
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO), []);
  resetCadernoCache();
  trocarFetch(async () => new Response('<html>login</html>'));
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO), []);
});

test('sem CADERNO_URL → não lê nada', async () => {
  trocarFetch(async () => { throw new Error('não deveria ler'); });
  assert.deepEqual(await loadCadernoRespostas(undefined), []);
});

test('registrar manda pergunta, resposta e tipo; falha da planilha nunca quebra o chat', async () => {
  let chamado = '';
  trocarFetch(async (url) => { chamado = url; return new Response('{"ok":true}'); });
  await registrarNoCaderno(URL_CADERNO, { pergunta: 'tem amostra?', resposta: 'Não sei', tipo: 'Consultor não sabia' });
  const u = new URL(chamado);
  assert.equal(u.searchParams.get('acao'), 'registrar');
  assert.equal(u.searchParams.get('pergunta'), 'tem amostra?');
  assert.equal(u.searchParams.get('tipo'), 'Consultor não sabia');
  trocarFetch(async () => { throw new Error('fora do ar'); });
  await registrarNoCaderno(URL_CADERNO, { pergunta: 'x', resposta: 'y', tipo: 'z' });
});
