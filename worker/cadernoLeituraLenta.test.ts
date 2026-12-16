import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCadernoRespostas, resetCadernoCache } from './caderno.ts';

// Teste do Luciano no site (15/12, 21h33): "posso trocar se não gostar?", "aceita pix?" e "os perfumes são
// EDP ou EDT?" não usaram as respostas APROVADAS do Caderno (vieram respostas genéricas). Às 21h37, pelo
// GitHub, as mesmas 3 vieram do Caderno. Causa: a planilha do Google leva de 1,2 a 3,3 s para responder; o
// site esperava só 3 s e, quando passava, ficava 2 minutos SEM Caderno (lista vazia).
// Regras: sem lista na memória, espera até 5 s (era 7 s; 16/12: lida junto com as outras planilhas); leitura que falha não apaga a última lista boa; depois de
// uma falha tenta de novo em 30 s.

const URL_CADERNO = 'https://script.google.com/macros/s/teste/exec';
const LISTA = [{ pergunta: 'posso trocar se não gostar?', palavras: 'posso trocar', resposta: 'Resposta de troca' }];
const original = globalThis.fetch;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
function trocarFetch(fn: () => Promise<Response>) {
  globalThis.fetch = (() => fn()) as typeof fetch;
}
test.afterEach(() => { globalThis.fetch = original; resetCadernoCache(); });

test('planilha lenta (3,5 s) na primeira leitura → espera e usa o Caderno (antes: desistia aos 3 s)', async () => {
  trocarFetch(async () => { await esperar(3_500); return new Response(JSON.stringify({ respostas: LISTA })); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO), LISTA);
});

test('leitura que falha depois de 10 min NÃO apaga a última lista boa', async () => {
  const t0 = 1_000_000;
  trocarFetch(async () => new Response(JSON.stringify({ respostas: LISTA })));
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO, t0), LISTA);
  trocarFetch(async () => { throw new Error('caderno demorou'); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO, t0 + 11 * 60_000), LISTA, 'continua com a lista boa');
});

test('sem nenhuma lista boa e a planilha falha → tenta de novo em 30 s (antes: 2 minutos sem Caderno)', async () => {
  const t0 = 2_000_000;
  let leituras = 0;
  trocarFetch(async () => { leituras++; throw new Error('fora'); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO, t0), []);
  await loadCadernoRespostas(URL_CADERNO, t0 + 10_000);
  assert.equal(leituras, 1, 'não lê a cada mensagem');
  trocarFetch(async () => { leituras++; return new Response(JSON.stringify({ respostas: LISTA })); });
  assert.deepEqual(await loadCadernoRespostas(URL_CADERNO, t0 + 31_000), LISTA);
  assert.equal(leituras, 2);
});
