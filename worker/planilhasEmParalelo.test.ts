import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';

// Teste de carga de 16/12 11h30 (pico): 50/50 atendidos, mas espera típica de 23 s (ontem 9–13 s) e nenhuma
// resposta abaixo de 19,5 s. Causa: antes de responder, o site lia as planilhas do Google UMA DEPOIS DA OUTRA
// (chave liga/desliga → Caderno → catálogo → notas aprovadas). Medido no mesmo dia pelo GitHub: cada uma leva
// 1,3–2,7 s, e o Caderno às vezes trava (36 s; 79 s com 30 pedidos juntos, fila do Google).
// Regra: as planilhas são lidas AO MESMO TEMPO; o atraso é o da mais lenta, não a soma.

const HEADERS = [
  'Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas',
  'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel',
];
const ROWS = [HEADERS, ['ABF101', 'Casa', 'Inspiracao', 'Feminino', '', 'Floral Suave', 'As notas de topo são: Peônia.', 'SIM', '', '92', '', '', '', '']];
const CHAVE = 'https://script.google.com/macros/s/chave-teste/exec';
const CADERNO = 'https://script.google.com/macros/s/caderno-teste/exec';
const NOTAS = 'https://script.google.com/macros/s/notas-teste/exec';
const DEMORA = 800;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

const ia = JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify({
    replyText: 'Os perfumes duram bastante na pele.', flow: 'idle', step: 'welcome', awaitingPerfumeConfirmation: false, recommendedSlotIds: [],
  }) }] } }],
});

// 16/12 13h33: a 1ª versão já disparava as planilhas ANTES de saber se o pedido valia. Consultor desligado no painel,
// mensagem vazia ou corpo inválido também liam o catálogo — no GitHub (com internet) isso puxou o catálogo REAL
// para dentro de outro teste e a verificação da publicação falhou. (Fica ANTES do outro teste: depois dele as
// planilhas já estão na memória e o teste não enxergaria a leitura.) Regra: pedido que vai ser recusado não lê planilha.
test('pedido recusado (consultor desligado no painel, mensagem vazia, corpo inválido) não lê planilha nenhuma', async () => {
  const realFetch = globalThis.fetch;
  const leituras: string[] = [];
  // Só LEITURAS contam; anotações na aba Conversas (acao=...) são outro assunto e já existiam antes.
  globalThis.fetch = (async (input: RequestInfo | URL) => { const u = String(input); if (!u.includes('acao=')) leituras.push(u); return new Response('x', { status: 404 }); }) as typeof fetch;
  const base = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste', CADERNO_URL: CADERNO, NOTAS_APROVADAS_URL: NOTAS } as Env;
  const pedido = (body: string, ip: string) => new Request('https://exemplo.dev/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body,
  });
  try {
    const desligado = await worker.fetch(pedido(JSON.stringify({ message: 'quero perfume', history: [] }), '203.0.113.20'), { ...base, CONSULTOR_ATIVO: 'false' } as Env, { waitUntil: () => {} });
    assert.equal(desligado.status, 503);
    const vazio = await worker.fetch(pedido(JSON.stringify({ message: '   ', history: [] }), '203.0.113.21'), base, { waitUntil: () => {} });
    assert.equal(vazio.status, 400);
    const invalido = await worker.fetch(pedido('isso nao e json', '203.0.113.22'), base, { waitUntil: () => {} });
    assert.equal(invalido.status, 400);
    await esperar(20);
    assert.deepEqual(leituras, [], 'nenhuma planilha pode ser lida para um pedido recusado');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('as 4 planilhas são lidas ao mesmo tempo: com 0,8 s cada, a resposta sai bem antes de 4 × 0,8 s', async () => {
  const env: Env = {
    ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste',
    MENSAGENS_SITE_URL: CHAVE, CADERNO_URL: CADERNO, NOTAS_APROVADAS_URL: NOTAS,
  } as Env;
  const realFetch = globalThis.fetch;
  const leituras: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) return new Response(ia, { status: 200 });
    if (url.startsWith(CHAVE)) { leituras.push('chave'); await esperar(DEMORA); return new Response(JSON.stringify({ statusConsultor: 'ATIVO' })); }
    if (url.startsWith(CADERNO)) {
      if (url.includes('acao=')) return new Response('{}');
      leituras.push('caderno'); await esperar(DEMORA); return new Response(JSON.stringify({ respostas: [] }));
    }
    if (url.startsWith(NOTAS)) { leituras.push('notas'); await esperar(DEMORA); return new Response(JSON.stringify({ notas: [] })); }
    if (url.includes('script.google')) { leituras.push('catalogo'); await esperar(DEMORA); return new Response(JSON.stringify(ROWS)); }
    return new Response('x', { status: 404 });
  }) as typeof fetch;
  try {
    const t0 = Date.now();
    const res = await worker.fetch(new Request('https://exemplo.dev/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', 'X-AB-Session-ID': '3f9c2a7be1d04c58a6b2e9f17c3d5a80' },
      body: JSON.stringify({ message: 'esse perfume dura muito?', history: [], flow: 'idle', step: 'welcome' }),
    }), env, { waitUntil: () => {} });
    const ms = Date.now() - t0;
    assert.equal(res.status, 200);
    for (const p of ['chave', 'caderno', 'catalogo', 'notas']) assert.ok(leituras.includes(p), `leu ${p}`);
    assert.ok(ms < 2 * DEMORA, `planilhas em paralelo: esperado menos de ${2 * DEMORA} ms, levou ${ms} ms (uma atrás da outra seria ~${4 * DEMORA} ms)`);
  } finally {
    globalThis.fetch = realFetch;
  }
});
