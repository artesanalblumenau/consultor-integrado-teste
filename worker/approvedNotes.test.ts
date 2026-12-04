import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadApprovedSeaNotes, resetApprovedNotesCache } from './approvedNotes.ts';

const URL_ABA = 'https://notas.exemplo/exec';
async function comResposta<T>(resposta: () => Promise<Response>, fn: (chamadas: string[]) => Promise<T>): Promise<T> {
  const realFetch = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => { chamadas.push(String(input)); return resposta(); }) as typeof fetch;
  resetApprovedNotesCache();
  try { return await fn(chamadas); } finally { globalThis.fetch = realFetch; resetApprovedNotesCache(); }
}

test('lê as notas aprovadas no grupo Mar da aba "Notas"', async () => {
  await comResposta(async () => Response.json({ grupos: { mar: ['Notas Salinas', 'Zimbro'] } }), async () => {
    assert.deepEqual(await loadApprovedSeaNotes(URL_ABA), ['Notas Salinas', 'Zimbro']);
  });
});

test('planilha fora do ar, com erro, resposta estranha ou demorando → lista vazia (consultor segue como hoje)', async () => {
  for (const falha of [
    async () => { throw new Error('rede'); },
    async () => new Response('erro', { status: 500 }),
    async () => new Response('<html>', { status: 200 }),
    async () => Response.json({ grupos: { mar: 'nao-e-lista' } }),
  ]) {
    await comResposta(falha, async () => assert.deepEqual(await loadApprovedSeaNotes(URL_ABA), []));
  }
  await comResposta(() => new Promise<Response>(() => {}), async () => {
    const inicio = Date.now();
    assert.deepEqual(await loadApprovedSeaNotes(URL_ABA), []);
    assert.ok(Date.now() - inicio < 4_500);
  });
});

test('sem endereço configurado → lista vazia, sem chamar nada', async () => {
  await comResposta(async () => Response.json({}), async (chamadas) => {
    assert.deepEqual(await loadApprovedSeaNotes(undefined), []);
    assert.equal(chamadas.length, 0);
  });
});

test('a aba é lida no máximo 1 vez a cada 10 minutos (não a cada mensagem)', async () => {
  await comResposta(async () => Response.json({ grupos: { mar: ['Sal'] } }), async (chamadas) => {
    await loadApprovedSeaNotes(URL_ABA); await loadApprovedSeaNotes(URL_ABA); await loadApprovedSeaNotes(URL_ABA);
    assert.equal(chamadas.length, 1);
  });
});

test('o endereço da aba "Notas" está configurado no wrangler.jsonc', () => {
  const wrangler = JSON.parse(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.match(wrangler.vars?.NOTAS_APROVADAS_URL ?? '', /^https:\/\/script\.google\.com\/macros\/s\/AKfycbxstZpkwl7Wd1cWHPoKNDeK0Lj3EwNeh8sbN0z6U5HR6xKIO882cqRICfM0DPowzWJ_PQ\/exec$/);
});
