import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { type Env } from './index.ts';
import { resetSheetSwitchCache } from './consultorSheetSwitch.ts';

// Chave do consultor também pela planilha "MENSAGENS DO SITE": linha "Consultor", coluna STATUS.
// Se a planilha falhar ou demorar, o consultor segue ligado (uma falha do Google não desliga as vendas).
const URL_PLANILHA = 'https://planilha.exemplo/exec';
const base: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'k', MENSAGENS_SITE_URL: URL_PLANILHA };

async function comPlanilha<T>(resposta: () => Promise<Response>, fn: (chamadas: string[]) => Promise<T>): Promise<T> {
  const realFetch = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    chamadas.push(String(input instanceof Request ? input.url : input));
    return resposta();
  }) as typeof fetch;
  resetSheetSwitchCache();
  try { return await fn(chamadas); } finally { globalThis.fetch = realFetch; resetSheetSwitchCache(); }
}
const config = async (env: Env) => (await (await worker.fetch(new Request('https://x.dev/api/config'), env)).json()) as { consultantEnabled: boolean };
const chat = (env: Env) => worker.fetch(new Request('https://x.dev/api/chat', { method: 'POST', body: JSON.stringify({ message: 'oi', history: [] }) }), env);

test('planilha com o consultor DESATIVADO → botão some e o atendimento responde CONSULTANT_DISABLED', async () => {
  await comPlanilha(async () => Response.json({ statusConsultor: 'desativado' }), async () => {
    assert.deepEqual(await config(base), { consultantEnabled: false });
    const res = await chat(base);
    assert.equal(res.status, 503);
    assert.equal(((await res.json()) as { code: string }).code, 'CONSULTANT_DISABLED');
  });
});

test('planilha com ATIVO, ou sem a linha "Consultor" → consultor ligado', async () => {
  for (const corpo of [{ statusConsultor: 'ativo' }, { statusConsultor: '' }, { letreiro: 'x' }]) {
    await comPlanilha(async () => Response.json(corpo), async () => {
      assert.deepEqual(await config(base), { consultantEnabled: true }, JSON.stringify(corpo));
    });
  }
});

test('planilha fora do ar, com erro ou resposta estranha → consultor continua ligado', async () => {
  const falhas = [
    async () => { throw new Error('rede caiu'); },
    async () => new Response('erro', { status: 500 }),
    async () => new Response('<html>login</html>', { status: 200 }),
  ];
  for (const falha of falhas) {
    await comPlanilha(falha, async () => assert.deepEqual(await config(base), { consultantEnabled: true }));
  }
});

test('planilha que demora mais de 3 s não segura o cliente: consultor ligado', async () => {
  await comPlanilha(() => new Promise<Response>(() => {}), async () => {
    const inicio = Date.now();
    assert.deepEqual(await config(base), { consultantEnabled: true });
    assert.ok(Date.now() - inicio < 4_500, `demorou ${Date.now() - inicio} ms`);
  });
});

test('a planilha é lida no máximo 1 vez por minuto (não a cada mensagem)', async () => {
  await comPlanilha(async () => Response.json({ statusConsultor: 'ativo' }), async (chamadas) => {
    await config(base); await config(base); await config(base);
    assert.equal(chamadas.length, 1);
  });
});

test('a chave da Cloudflare continua valendo: "false" no painel desliga mesmo com a planilha ATIVO', async () => {
  await comPlanilha(async () => Response.json({ statusConsultor: 'ativo' }), async () => {
    assert.deepEqual(await config({ ...base, CONSULTOR_ATIVO: 'false' }), { consultantEnabled: false });
  });
});

test('o endereço da planilha do consultor é o mesmo que a página usa para letreiro e rodapé', () => {
  const wrangler = JSON.parse(fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  const html = fs.readFileSync(new URL('../public/site/index.html', import.meta.url), 'utf8');
  const daPagina = html.match(/MENSAGENS_SITE_URL = "([^"]+)"/)?.[1];
  assert.ok(daPagina);
  assert.equal(wrangler.vars?.MENSAGENS_SITE_URL, daPagina);
});
