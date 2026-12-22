import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { codigoDaConversa, quemRespondeu } from '../server/caderno.ts';

// Aba "Conversas" no Caderno de Perguntas AB (pedido do Luciano, 14/12/2026): TODA pergunta de cliente vai para a
// planilha com o que o consultor respondeu, para o Luciano ver o que as pessoas perguntam e mandar para o Caderno
// (caixinha). Sem nome/telefone/e-mail; testes ficam fora; nunca atrasa nem quebra o chat.

const HEADERS = [
  'Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas',
  'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel',
];
const ROWS = [
  HEADERS,
  ['ABF101', 'Casa', 'Inspiracao', 'Feminino', '', 'Floral Suave', 'As notas de topo são: Peônia.', 'SIM', '', '92', '', '', '', ''],
];
const CADERNO = 'https://script.google.com/macros/s/caderno-teste/exec';
const SESSAO = '3f9c2a7be1d04c58a6b2e9f17c3d5a80';

const ia = (replyText: string) => JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify({
    replyText, flow: 'idle', step: 'welcome', awaitingPerfumeConfirmation: false, recommendedSlotIds: [],
  }) }] } }],
});

async function conversar(message: string, opcoes: { sessao?: string; extra?: Record<string, string>; resposta?: string; cadernoUrl?: string | undefined } = {}) {
  const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste', CADERNO_URL: 'cadernoUrl' in opcoes ? opcoes.cadernoUrl : CADERNO };
  const conversas: URL[] = [];
  const registros: URL[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) return new Response(ia(opcoes.resposta ?? 'Os perfumes duram bastante na pele.'), { status: 200 });
    if (url.startsWith(CADERNO)) {
      if (url.includes('acao=conversa')) conversas.push(new URL(url));
      if (url.includes('acao=registrar')) registros.push(new URL(url));
      return new Response(JSON.stringify({ respostas: [] }), { status: 200 });
    }
    if (url.includes('script.google')) return new Response(JSON.stringify(ROWS), { status: 200 });
    return new Response('x', { status: 404 });
  }) as typeof fetch;
  try {
    const esperas: Promise<unknown>[] = [];
    const req = new Request('https://exemplo.dev/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9', 'X-AB-Session-ID': opcoes.sessao ?? SESSAO, ...(opcoes.extra ?? {}) },
      body: JSON.stringify({ message, history: [], flow: 'idle', step: 'welcome' }),
    });
    const res = await worker.fetch(req, env, { waitUntil: (p) => { esperas.push(p); } });
    assert.equal(res.status, 200);
    await Promise.all(esperas);
    return { conversas, registros, corpo: await res.json() as { replyText?: string } };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('pergunta que o consultor SOUBE responder também vai para a aba Conversas, com a resposta', async () => {
  const { conversas, registros } = await conversar('esse perfume dura muito?');
  assert.equal(conversas.length, 1);
  assert.equal(registros.length, 0, 'o Caderno (perguntas sem resposta) continua só com o que ele não soube');
  const p = conversas[0].searchParams;
  assert.equal(p.get('pergunta'), 'esse perfume dura muito?');
  assert.equal(p.get('resposta'), 'Os perfumes duram bastante na pele.');
  assert.equal(p.get('quem'), 'IA (Gemini 3.1)'); // 16/12: "Quem respondeu" passou a dizer qual IA (antes: 'IA')
  assert.match(p.get('conversa') ?? '', /^C-[0-9A-Z]{5}$/);
  assert.ok(!(p.get('conversa') ?? '').toLowerCase().includes(SESSAO.slice(0, 6)), 'o código da sessão não vai inteiro para a planilha');
});

// 21/12 (Luciano, tarefa 47): antes ia sozinha para as duas; agora só Conversas, e ele decide pela caixinha.
test('pergunta que o consultor NÃO soube vai SÓ para Conversas, marcada "Não soube"; o Luciano decide se vai para o Caderno', async () => {
  const { conversas, registros } = await conversar('o dono torce para qual time?', { resposta: 'Não tenho essa informação no momento. Fale com a gente no WhatsApp.' });
  assert.equal(conversas.length, 1);
  assert.equal(registros.length, 0, 'nada vai sozinho para o Caderno');
  assert.equal(conversas[0].searchParams.get('quem'), 'Não soube (IA Gemini 3.1)');
});

test('"Não soube" aparece quando a IA não tem a informação ou só manda para o WhatsApp; plano C e erro continuam com a cor deles', () => {
  const sem = 'Não tenho essa informação no momento.';
  assert.equal(quemRespondeu({ model: 'gemini-3.5-flash-lite', replyText: sem }), 'Não soube (IA Gemini 3.5)');
  assert.equal(quemRespondeu({ model: '@cf/google/gemma-4-26b-a4b-it', replyText: sem }), 'Não soube (IA Gemma)');
  assert.equal(quemRespondeu({ model: 'backend-commercial-handoff', replyText: 'Para tratar disso, entre em contato com nosso atendimento.' }), 'Não soube (mandou ao WhatsApp)');
  assert.equal(quemRespondeu({ model: 'backend-commercial-handoff', replyText: 'Entregamos em Blumenau.' }), 'Resposta pronta (WhatsApp comercial)');
  assert.equal(quemRespondeu({ model: 'gemini-3.1-flash-lite', replyText: 'Dura bastante.' }), 'IA (Gemini 3.1)');
  assert.equal(quemRespondeu({ model: 'backend-caderno', replyText: sem }), 'Caderno (resposta aprovada)');
  assert.equal(quemRespondeu({ model: 'backend-plano-c', replyText: 'Separei 3 opções' }), 'Plano C (IA lenta)');
  assert.equal(quemRespondeu({ code: 'RATE_LIMITED' }), 'Erro (RATE_LIMITED)');
  assert.ok(quemRespondeu({ model: 'um-modelo-com-nome-tecnico-bem-comprido-demais', replyText: sem }).length <= 40);
});

test('telefone e e-mail digitados pelo cliente não chegam à planilha', async () => {
  const { conversas } = await conversar('meu zap é (47) 99932-1202 e meu email maria@gmail.com, vocês entregam?');
  const pergunta = conversas[0].searchParams.get('pergunta') ?? '';
  assert.doesNotMatch(pergunta, /99932|maria@gmail/);
  assert.match(pergunta, /\[número\]/);
});

test('a mesma conversa tem sempre o mesmo código; conversas diferentes, códigos diferentes', () => {
  assert.equal(codigoDaConversa(SESSAO), codigoDaConversa(SESSAO));
  assert.notEqual(codigoDaConversa(SESSAO), codigoDaConversa('9a8b7c6d5e4f30112233445566778899'));
  assert.equal(codigoDaConversa(''), 'C-?????'.replace(/\?/g, '0'));
});

test('quem respondeu: IA, resposta pronta, plano C, Caderno ou erro', () => {
  // 16/12 (Luciano: o Log vai para a planilha): agora com o detalhe; antes 'IA' e 'Resposta pronta' sozinhos.
  assert.equal(quemRespondeu({ model: 'gemini-3.1-flash-lite' }), 'IA (Gemini 3.1)');
  assert.equal(quemRespondeu({ model: 'backend-tem-perfume' }), 'Resposta pronta (tem o perfume)');
  assert.equal(quemRespondeu({ model: 'catalog-price-lookup' }), 'Resposta pronta (preço da planilha)');
  assert.equal(quemRespondeu({ model: 'backend-plano-c' }), 'Plano C (IA lenta)');
  assert.equal(quemRespondeu({ model: 'backend-caderno' }), 'Caderno (resposta aprovada)');
  assert.equal(quemRespondeu({ code: 'MODEL_UNAVAILABLE' }), 'Erro (MODEL_UNAVAILABLE)'); // 16/12: diz o motivo
  assert.equal(quemRespondeu({}), 'Erro (sem resposta)');
});

test('testes (carga, roteiro, vigia, diagnóstico, Espião) NÃO vão para a aba Conversas', async () => {
  for (const sessao of ['teste-carga-0123456789abcdef0123456789', 'ab-1765720000000-roteiro', 'vigiam4x2k9a8b7c6d5e4f3', 'diagnostico-x']) {
    assert.equal((await conversar('esse perfume dura muito?', { sessao })).conversas.length, 0, sessao);
  }
  assert.equal((await conversar('esse perfume dura muito?', { extra: { 'x-espiao-token': 'x' } })).conversas.length, 0);
});

test('sem a planilha configurada, o chat funciona normal e não tenta anotar', async () => {
  const { conversas, corpo } = await conversar('esse perfume dura muito?', { cadernoUrl: undefined });
  assert.equal(conversas.length, 0);
  assert.equal(corpo.replyText, 'Os perfumes duram bastante na pele.');
});
