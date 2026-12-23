import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { type Env } from './index.ts';
import { quemRespondeu } from '../server/caderno.ts';

// "Log" na aba Conversas (Luciano 16/12 21h24): o que o botão Log mostrava passa a ir para a planilha,
// para investigar resposta errada de cliente sem repetir a pergunta. Depois disso o Log sai do chat.
// - "Quem respondeu" com o detalhe (qual IA, qual resposta pronta, qual erro), até 40 letras
//   (o script antigo do Caderno corta em 40 — continua funcionando mesmo antes de colar o novo).
// - "Tempo (s)": quanto o cliente esperou. "Mensagem nº": a posição da pergunta na conversa.

test('quem respondeu: diz QUAL IA respondeu', () => {
  assert.equal(quemRespondeu({ model: 'gemini-3.1-flash-lite' }), 'IA (Gemini 3.1)');
  assert.equal(quemRespondeu({ model: 'gemini-3.5-flash-lite' }), 'IA (Gemini 3.5)');
  assert.equal(quemRespondeu({ model: '@cf/google/gemma-4-26b-a4b-it' }), 'IA (Gemma)');
  assert.equal(quemRespondeu({ model: 'Gemma 4 (Cloudflare)' }), 'IA (Gemma)');
});

test('quem respondeu: diz QUAL resposta pronta (sem IA)', () => {
  const casos: Record<string, string> = {
    'backend-busca-cheiro': 'Resposta pronta (busca por cheiro)',
    'backend-gender-clarification': 'Resposta pronta (pergunta o gênero)',
    'backend-gender-reconfirmation': 'Resposta pronta (confirma o gênero)',
    'catalog-price-lookup': 'Resposta pronta (preço da planilha)',
    'backend-comparacao-planilha': 'Resposta pronta (comparação planilha)',
    'backend-fidelidade': 'Resposta pronta (fidelidade)',
    'backend-tem-perfume': 'Resposta pronta (tem o perfume)',
    'backend-commercial-handoff': 'Resposta pronta (WhatsApp comercial)',
    'backend-guard': 'Resposta pronta (proteção)',
  };
  for (const [model, esperado] of Object.entries(casos)) assert.equal(quemRespondeu({ model }), esperado, model);
  assert.equal(quemRespondeu({ model: 'backend-algo-novo' }), 'Resposta pronta (algo-novo)', 'tipo novo: mostra o nome técnico');
});

test('quem respondeu: plano C e Caderno como antes; erro diz o motivo', () => {
  assert.equal(quemRespondeu({ model: 'backend-plano-c' }), 'Plano C (IA lenta)');
  assert.equal(quemRespondeu({ model: 'backend-caderno' }), 'Caderno (resposta aprovada)');
  assert.equal(quemRespondeu({}), 'Erro (sem resposta)');
  assert.equal(quemRespondeu({ code: 'QUOTA_EXCEEDED' }), 'Erro (QUOTA_EXCEEDED)');
});

test('quem respondeu: sempre até 40 letras e começa como antes (cores da planilha: "Erro", "Plano C")', () => {
  const modelos = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', '@cf/google/gemma-4-26b-a4b-it', 'backend-plano-c', 'backend-caderno',
    'backend-busca-cheiro', 'backend-commercial-handoff', 'backend-comparacao-planilha', 'backend-fidelidade', 'backend-gender-clarification',
    'backend-gender-reconfirmation', 'backend-guard', 'backend-institutional-info', 'backend-sem-frasco', 'backend-shown-reconfirmation',
    'backend-tem-perfume', 'backend-vague-clarification', 'catalog-accepted-card-offer', 'catalog-explicit-product-view',
    'catalog-inspiration-lookup', 'catalog-offer-verification-needed', 'catalog-price-lookup', 'backend-um-nome-tecnico-bem-comprido-demais'];
  for (const model of modelos) {
    const q = quemRespondeu({ model });
    assert.ok(q.length <= 40, `${model} → "${q}" (${q.length})`);
    assert.match(q, /^(IA|Resposta pronta|Plano C|Caderno)/);
  }
  assert.ok(quemRespondeu({ code: 'UM_CODIGO_DE_ERRO_MUITO_COMPRIDO_DEMAIS_X' }).length <= 40);
});

const CADERNO = 'https://script.google.com/macros/s/caderno-teste/exec';
const env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste', CADERNO_URL: CADERNO } as Env;
const ROWS = [
  ['CÓDIGO', 'Inspiração', 'Gênero', 'Família Olfativa', 'Notas', 'Disponibilidade', '60 ml', 'Preço 60 ml', '100 ml', 'Preço 100 ml'],
  ['ABM060', 'Sauvage', 'Masculino', 'Aromático Fougère', 'Bergamota, Pimenta, Ambroxan', 'Disponível', 'Sim', 'R$ 92,00', 'Sim', 'R$ 130,00'],
];

async function conversar(message: string, history: unknown[]) {
  const conversas: URL[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ replyText: 'Os perfumes duram bastante na pele.', recommendations: [] }) }] } }] }), { status: 200 });
    }
    if (url.startsWith(CADERNO)) {
      if (url.includes('acao=conversa')) conversas.push(new URL(url));
      return new Response(JSON.stringify({ respostas: [] }), { status: 200 });
    }
    if (url.includes('script.google')) return new Response(JSON.stringify(ROWS), { status: 200 });
    return new Response('x', { status: 404 });
  }) as typeof fetch;
  try {
    const esperas: Promise<unknown>[] = [];
    const req = new Request('https://exemplo.dev/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.77', 'X-AB-Session-ID': '1a2b3c4d5e6f708192a3b4c5d6e7f809' },
      body: JSON.stringify({ message, history, flow: 'idle', step: 'welcome' }),
    });
    const res = await worker.fetch(req, env, { waitUntil: (p) => { esperas.push(p); } });
    await Promise.all(esperas);
    return conversas;
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('a aba Conversas recebe o tempo de espera e o nº da mensagem na conversa', async () => {
  const primeira = await conversar('quanto custa o ABM060?', []);
  assert.equal(primeira.length, 1);
  assert.match(primeira[0].searchParams.get('tempo') ?? '', /^\d+,\d$/, 'segundos com 1 casa, no jeito brasileiro (ex.: 12,3)');
  assert.equal(primeira[0].searchParams.get('mensagem'), '1');
  assert.equal(primeira[0].searchParams.get('quem'), 'Resposta pronta (preço da planilha)');
  const terceira = await conversar('e o de 100 ml?', [
    { role: 'user', text: 'oi' }, { role: 'assistant', text: 'Olá!' },
    { role: 'user', text: 'quanto custa o ABM060?' }, { role: 'assistant', text: 'R$ 92,00' },
  ]);
  assert.equal(terceira[0].searchParams.get('mensagem'), '3');
});

// 23/12: na planilha saía sempre 1. A página manda { sender: 'visitor' }, não { role: 'user' } como o teste de cima.
test('o nº da mensagem conta do jeito que a página manda a conversa (sender: visitor)', async () => {
  const terceira = await conversar('e o de 100 ml?', [
    { sender: 'ab', text: 'Olá!' }, { sender: 'visitor', text: 'oi' }, { sender: 'ab', text: 'Oi!' },
    { sender: 'visitor', text: 'quanto custa o ABM060?' }, { sender: 'ab', text: 'R$ 92,00' },
  ]);
  assert.equal(terceira[0].searchParams.get('mensagem'), '3');
});

test('script do Caderno: aba Conversas ganha "Tempo (s)" e "Mensagem nº" NO FIM (a caixinha continua na coluna G)', () => {
  const gs = fs.readFileSync(new URL('../caderno/caderno-perguntas.gs', import.meta.url), 'utf8');
  const titulos = gs.match(/var TITULOS_CONVERSAS = \[([^\]]*)\]/);
  assert.ok(titulos);
  const lista = titulos[1].split(',').map((t) => t.trim().replace(/^'|'$/g, ''));
  assert.deepEqual(lista.slice(0, 8), ['Data e hora', 'Conversa', 'O cliente perguntou', 'O consultor respondeu', 'Perfumes mostrados', 'Quem respondeu', 'Mandar para o Caderno', 'Situação']);
  assert.deepEqual(lista.slice(8), ['Tempo (s)', 'Mensagem nº']);
  assert.match(gs, /texto_\(p\.tempo, ?10\)/);
  assert.match(gs, /texto_\(p\.mensagem, ?5\)/);
  assert.match(gs, /e\.range\.getColumn\(\) !== 7/, 'a caixinha "Mandar para o Caderno" continua na coluna G');
});

test('script do Caderno: títulos bege clarinho com letra preta (sem o preto com dourado) e menu para arrumar os antigos', () => {
  const gs = fs.readFileSync(new URL('../caderno/caderno-perguntas.gs', import.meta.url), 'utf8');
  assert.doesNotMatch(gs, /#1f1f1f|#d4af37/i, 'Luciano 16/12: o preto com dourado cansava a vista');
  assert.match(gs, /var COR_TITULO = '#f5efe3'/);
  assert.match(gs, /addItem\('Arrumar cores dos títulos', 'arrumarCoresTitulos'\)/);
  assert.match(gs, /function arrumarCoresTitulos\(\)/);
});
