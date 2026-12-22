import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { ehConversaDeTeste } from '../server/caderno.ts';

// Caderno de perguntas sem os testes (pedido do Luciano, 14/12/2026): teste de carga, roteiro, vigias,
// diagnósticos e o Espião NUNCA anotam no Caderno de Perguntas AB. Cliente de verdade continua anotando.

const HEADERS = [
  'Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas',
  'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel',
];
const ROWS = [
  HEADERS,
  ['ABF101', 'Casa', 'Inspiracao', 'Feminino', '', 'Floral Suave', 'As notas de topo são: Peônia.', 'SIM', '', '92', '', '', '', ''],
];
const CADERNO = 'https://script.google.com/macros/s/caderno-teste/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste', CADERNO_URL: CADERNO };

// A IA responde "não tenho essa informação" → numa conversa de cliente isso vai para o caderno.
const NAO_SABE = JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify({
    replyText: 'Não tenho essa informação no momento. Fale com a gente no WhatsApp.', flow: 'idle', step: 'welcome',
    awaitingPerfumeConfirmation: false, recommendedSlotIds: [],
  }) }] } }],
});

function rodar(sessao: string, extra: Record<string, string> = {}) {
  return async () => {
    const anotacoes: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('generativelanguage.googleapis.com')) return new Response(NAO_SABE, { status: 200 });
      if (url.startsWith(CADERNO)) {
        if (url.includes('acao=')) anotacoes.push(url); // 21/12: a anotação agora é só na aba Conversas; aqui conta qualquer uma
        return new Response(JSON.stringify({ respostas: [] }), { status: 200 });
      }
      if (url.includes('script.google')) return new Response(JSON.stringify(ROWS), { status: 200 });
      return new Response('x', { status: 404 });
    }) as typeof fetch;
    try {
      const esperas: Promise<unknown>[] = [];
      const req = new Request('https://exemplo.dev/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', 'X-AB-Session-ID': sessao, ...extra },
        body: JSON.stringify({ message: 'o dono da loja torce para qual time de futebol?', history: [], flow: 'idle', step: 'welcome' }),
      });
      const res = await worker.fetch(req, env, { waitUntil: (p) => { esperas.push(p); } });
      assert.equal(res.status, 200);
      await Promise.all(esperas);
      return anotacoes.length;
    } finally {
      globalThis.fetch = realFetch;
    }
  };
}

test('cliente de verdade (sessão do site) continua anotando na planilha (aba Conversas)', async () => {
  assert.equal(await rodar('3f9c2a7be1d04c58a6b2e9f17c3d5a80')(), 1);
});

test('teste de carga, roteiro, carga, Gemma, vigias e diagnóstico NÃO anotam no caderno', async () => {
  for (const sessao of [
    'teste-carga-0123456789abcdef0123456789',
    'ab-1765720000000-roteiro',
    'ab-1765720000000-f2-17-carga',
    'ab-1765720000000-gemma',
    'vigiam4x2k9a8b7c6d5e4f3',
    'vigiagooglem4x2k9a8b7c6d5e4',
    'diagnostico-chave-consultor',
  ]) {
    assert.equal(await rodar(sessao)(), 0, sessao);
  }
});

test('pedido com o cabeçalho do Espião (teste de falha de propósito) NÃO anota no caderno', async () => {
  assert.equal(await rodar('3f9c2a7be1d04c58a6b2e9f17c3d5a80', { 'x-espiao-token': 'qualquer' })(), 0);
});

test('ehConversaDeTeste: só os nomes de teste; sessão normal do site não', () => {
  const h = (sessao: string, extra: Record<string, string> = {}) => new Headers({ 'X-AB-Session-ID': sessao, ...extra });
  assert.equal(ehConversaDeTeste(h('teste-carga-abc')), true);
  assert.equal(ehConversaDeTeste(h('ab-1765720000000-roteiro')), true);
  assert.equal(ehConversaDeTeste(h('3f9c2a7be1d04c58a6b2e9f17c3d5a80')), false);
  assert.equal(ehConversaDeTeste(h('ab-1765720000000-carlos-roteirista')), false);
  assert.equal(ehConversaDeTeste(new Headers()), false);
});
