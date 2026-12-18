// Diagnóstico do frete (Luciano 18/12/2026): a J&T Standard aparece no painel do Melhor Envio (R$ 21,05)
// e não no site. Para descobrir por quê, a consulta mostra a resposta CRUA do Melhor Envio (nome, erro, preços
// e prazos de cada serviço), mas SÓ para quem manda a senha do Espião (teste do GitHub). Cliente nunca vê.
// Nunca mostra a chave do Melhor Envio. Sem a senha, a resposta é exatamente igual a antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig } from './freteConfig.ts';

const assets = { fetch: async () => new Response('ok') };
const env: Env = { ASSETS: assets, MELHOR_ENVIO_TOKEN: 'chave-real-secreta', ESPIAO_TOKEN: 'senha-espiao' };

const RESPOSTA_ME = [
  { id: 1, name: 'PAC', price: '25.61', custom_price: '25.61', delivery_time: 4, custom_delivery_time: 6, delivery_range: { min: 3, max: 4 }, custom_delivery_range: { min: 5, max: 6 }, company: { id: 1, name: 'Correios' } },
  { id: 33, name: 'Standard', error: 'Transportadora não atende este trecho.', company: { id: 14, name: 'J&T Express' } },
];

async function pedir(query: string, headers: Record<string, string> = {}) {
  resetFrete();
  resetFreteConfig();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => Response.json(RESPOSTA_ME)) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev/api/frete?${query}`, { headers: { 'CF-Connecting-IP': '9.9.9.9', ...headers } }), env);
    const texto = await res.text();
    return { status: res.status, texto, body: JSON.parse(texto) as Record<string, unknown> };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('frete diagnóstico: com a senha do Espião e diag=1 → mostra cada serviço cru (inclusive o com erro)', async () => {
  const r = await pedir('cep=88054020&f60=0&f100=1&valor=120&diag=1', { 'x-espiao-token': 'senha-espiao' });
  assert.equal(r.status, 200);
  const diag = r.body.diagnostico as Record<string, unknown>[];
  assert.ok(Array.isArray(diag));
  assert.equal(diag.length, 2);
  const jt = diag.find((d) => d.empresa === 'J&T Express');
  assert.ok(jt);
  assert.equal(jt.servico, 'Standard');
  assert.equal(jt.erro, 'Transportadora não atende este trecho.');
  const pac = diag.find((d) => d.servico === 'PAC');
  assert.equal(pac?.delivery_time, 4);
  assert.equal(pac?.custom_delivery_time, 6);
  assert.deepEqual(pac?.delivery_range, { min: 3, max: 4 });
  // As opções que o cliente vê continuam iguais.
  assert.equal((r.body.opcoes as unknown[]).length, 1);
  assert.doesNotMatch(r.texto, /chave-real-secreta/);
});

test('frete diagnóstico: sem a senha (ou senha errada) → resposta igual a antes, sem diagnóstico', async () => {
  const casos: Record<string, string>[] = [{}, { 'x-espiao-token': 'errada' }];
  for (const headers of casos) {
    const r = await pedir('cep=88054020&f60=0&f100=1&valor=120&diag=1', headers);
    assert.equal(r.status, 200);
    assert.equal(r.body.diagnostico, undefined);
    assert.deepEqual(Object.keys(r.body).sort(), ['estimado', 'opcoes']);
  }
});

test('frete diagnóstico: com a senha mas sem diag=1 → resposta normal', async () => {
  const r = await pedir('cep=88054020&f60=0&f100=1&valor=120', { 'x-espiao-token': 'senha-espiao' });
  assert.equal(r.body.diagnostico, undefined);
});
