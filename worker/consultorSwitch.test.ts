import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { type Env } from './index.ts';

// A chave liga/desliga do consultor (CONSULTOR_ATIVO) é controlada SÓ pelo painel da Cloudflare.
// Se ela estivesse no wrangler.jsonc, cada publicação sobrescreveria o que o dono escolheu no painel.
function lerWranglerConfig(): Record<string, unknown> {
  const texto = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const semComentarios = texto.replace(/^\s*\/\/.*$/gm, '');
  return JSON.parse(semComentarios);
}

test('a chave CONSULTOR_ATIVO não fica no arquivo de configuração (o painel da Cloudflare manda)', () => {
  const config = lerWranglerConfig();
  const vars = (config.vars ?? {}) as Record<string, unknown>;
  assert.equal('CONSULTOR_ATIVO' in vars, false);
});

test('publicações mantêm as variáveis configuradas no painel (keep_vars)', () => {
  assert.equal(lerWranglerConfig().keep_vars, true);
});

test('sem a chave no painel, o consultor fica LIGADO (como hoje)', async () => {
  const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'k' };
  const res = await worker.fetch(new Request('https://exemplo.dev/api/config'), env);
  assert.deepEqual(await res.json(), { consultantEnabled: true });
});

test('chave no painel com "false" (com espaço ou maiúscula) desliga; "true" liga', async () => {
  const base: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'k' };
  for (const [valor, esperado] of [[' FALSE ', false], ['false', false], ['true', true], ['True', true]] as const) {
    const res = await worker.fetch(new Request('https://exemplo.dev/api/config'), { ...base, CONSULTOR_ATIVO: valor });
    assert.deepEqual(await res.json(), { consultantEnabled: esperado }, valor);
  }
});
