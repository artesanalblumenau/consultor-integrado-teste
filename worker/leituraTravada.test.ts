import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetSheetSwitchCache, sheetSaysConsultantOff } from './consultorSheetSwitch.ts';
import { loadApprovedSeaNotes, resetApprovedNotesCache } from './approvedNotes.ts';

// Erro de 08/12 00h19 (celular do Luciano): todas as mensagens davam "falha técnica" e /api/config dava
// "Error 1101 – Worker threw exception", só no servidor da Cloudflare do Brasil (pelos EUA funcionava).
// Causa: a leitura da planilha (chave liga/desliga e notas aprovadas) era COMPARTILHADA entre clientes:
// o 2º cliente esperava a leitura começada pelo 1º. Na Cloudflare, se o pedido do 1º é cortado no meio,
// essa leitura nunca termina e todo cliente seguinte naquele servidor fica preso nela → erro 1101.
// Agora cada pedido faz a sua própria leitura (o resultado pronto continua guardado por 1 / 10 minutos).

const URL_PLANILHA = 'https://planilha.exemplo/exec';
const URL_NOTAS = 'https://notas.exemplo/exec';

function semResposta<T>(): Promise<T> {
  return new Promise<T>(() => {});
}

/** Simula o pedido de um cliente cortado no meio: a planilha não responde e o relógio dele para. */
async function comLeituraCortada(fn: () => Promise<void>): Promise<void> {
  const realFetch = globalThis.fetch;
  const realSetTimeout = globalThis.setTimeout;
  try {
    globalThis.fetch = (() => semResposta<Response>()) as typeof fetch;
    globalThis.setTimeout = ((() => 0) as unknown) as typeof setTimeout;
    await fn();
  } finally {
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realSetTimeout;
  }
}

async function antesDe<T>(promessa: Promise<T>, ms: number, oque: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${oque} ficou preso esperando a leitura de outro cliente`)), ms);
  });
  try { return await Promise.race([promessa, limite]); } finally { clearTimeout(timer); }
}

test('chave da planilha: leitura cortada de um cliente não prende o próximo', async () => {
  resetSheetSwitchCache();
  await comLeituraCortada(async () => { void sheetSaysConsultantOff(URL_PLANILHA); });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ statusConsultor: 'ativo' })) as typeof fetch;
  try {
    assert.equal(await antesDe(sheetSaysConsultantOff(URL_PLANILHA), 500, 'próximo cliente'), false);
  } finally {
    globalThis.fetch = realFetch;
    resetSheetSwitchCache();
  }
});

test('chave da planilha: DESATIVADO continua desligando depois de uma leitura cortada', async () => {
  resetSheetSwitchCache();
  await comLeituraCortada(async () => { void sheetSaysConsultantOff(URL_PLANILHA); });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ statusConsultor: 'desativado' })) as typeof fetch;
  try {
    assert.equal(await antesDe(sheetSaysConsultantOff(URL_PLANILHA), 500, 'próximo cliente'), true);
  } finally {
    globalThis.fetch = realFetch;
    resetSheetSwitchCache();
  }
});

test('/api/config responde para o próximo cliente mesmo depois de uma leitura cortada', async () => {
  resetSheetSwitchCache();
  const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'k', MENSAGENS_SITE_URL: URL_PLANILHA };
  await comLeituraCortada(async () => { void worker.fetch(new Request('https://x.dev/api/config'), env); });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ statusConsultor: 'ativo' })) as typeof fetch;
  try {
    const res = await antesDe(worker.fetch(new Request('https://x.dev/api/config'), env), 500, '/api/config');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { consultantEnabled: true });
  } finally {
    globalThis.fetch = realFetch;
    resetSheetSwitchCache();
  }
});

test('notas aprovadas: leitura cortada de um cliente não prende o próximo', async () => {
  resetApprovedNotesCache();
  await comLeituraCortada(async () => { void loadApprovedSeaNotes(URL_NOTAS); });
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ grupos: { mar: ['Alga Marinha'] } })) as typeof fetch;
  try {
    assert.deepEqual(await antesDe(loadApprovedSeaNotes(URL_NOTAS), 500, 'próximo cliente'), ['Alga Marinha']);
  } finally {
    globalThis.fetch = realFetch;
    resetApprovedNotesCache();
  }
});

test('resultado pronto continua guardado: não lê a planilha a cada mensagem', async () => {
  resetSheetSwitchCache();
  const realFetch = globalThis.fetch;
  let leituras = 0;
  globalThis.fetch = (async () => { leituras++; return Response.json({ statusConsultor: 'ativo' }); }) as typeof fetch;
  try {
    await sheetSaysConsultantOff(URL_PLANILHA);
    await sheetSaysConsultantOff(URL_PLANILHA);
    await sheetSaysConsultantOff(URL_PLANILHA);
    assert.equal(leituras, 1);
  } finally {
    globalThis.fetch = realFetch;
    resetSheetSwitchCache();
  }
});

test('qualquer erro inesperado ao conferir a chave → consultor segue ligado (nunca erro 1101)', async () => {
  resetSheetSwitchCache();
  const env = {
    ASSETS: { fetch: async () => new Response('ok') },
    GEMINI_API_KEY_NEW: 'k',
    get MENSAGENS_SITE_URL(): string { throw new Error('falha inesperada'); },
  } as unknown as Env;
  const res = await worker.fetch(new Request('https://x.dev/api/config'), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { consultantEnabled: true });
});
