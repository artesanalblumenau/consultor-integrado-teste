import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from '../worker/index.ts';
import { resetFidelidadeLimiter } from '../worker/fidelidade.ts';
import { isLoyaltyQuestion, buildLoyaltyReplyText } from './fidelidadeChat.ts';

// Pedido do Luciano (13/12, 17h15, celular): "Me fala sobre a fidelidade" numa conversa nova e a IA
// respondeu sobre FIXAÇÃO ("4 a 12 horas..."). Agora a pergunta sobre o programa tem resposta pronta,
// sem IA, com a data de início (Config B1) só quando estiver preenchida. Programa desligado (B2) → não usa.

const TEXTO_BASE =
  'Nosso Programa de Fidelidade funciona assim: a cada 10 perfumes de 60 ml ou 100 ml comprados em um ano, você ganha 1 perfume de 60 ml. ' +
  'O ano começa a contar na sua primeira compra. Se você recebeu nossa mensagem de boas-vindas pelo WhatsApp, já está participando. ' +
  'Também dá para ver quantos você já tem pelo seu WhatsApp, na página Fidelidade do site.';

test('fidelidade no chat: reconhece as perguntas sobre o programa', () => {
  for (const frase of [
    'Me fala sobre a fidelidade',
    'como funciona a fidelidade?',
    'vocês tem programa de fidelidade?',
    'tem cartão fidelidade?',
    'como funciona o programa de pontos?',
    'como ganho um perfume grátis?',
    'como faço pra ganhar o brinde?',
    'FIDELIDADE',
  ]) {
    assert.equal(isLoyaltyQuestion(frase), true, frase);
  }
});

test('fidelidade no chat: NÃO confunde com fixação nem com pedido de perfume (problemas antigos)', () => {
  for (const frase of [
    'como é a fixação?',
    'e sobre a fixação?',
    'fixa bem?',
    'quanto tempo dura na pele?',
    'quero perfume doce',
    'quanto custa o ABM060?',
    'quero perfume com notas de oceano',
  ]) {
    assert.equal(isLoyaltyQuestion(frase), false, frase);
  }
});

test('fidelidade no chat: texto aprovado pelo Luciano; data só quando B1 está preenchida', () => {
  assert.equal(buildLoyaltyReplyText(null), TEXTO_BASE);
  assert.equal(buildLoyaltyReplyText('2027-01-05'), `${TEXTO_BASE} Válido para compras a partir de 05/01/2027.`);
  assert.doesNotMatch(buildLoyaltyReplyText(null), /fixa|horas|\*\*/i);
  // Luciano (13/12, 17h34): "Me fale sobre a fidelidade" → "Temos sim!" não combina com a pergunta.
  assert.doesNotMatch(buildLoyaltyReplyText(null), /temos sim/i);
});

// ---- Caminho de verdade: /api/chat do Worker ----
const GOOGLE = 'https://script.google.com/macros/s/EXEMPLO/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, FIDELIDADE_URL: GOOGLE, GEMINI_API_KEY_NEW: 'k' };

async function perguntar(message: string, status: Record<string, unknown>) {
  const realFetch = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    chamadas.push(url);
    if (url.startsWith(GOOGLE) && url.includes('status=1')) return Response.json(status);
    return new Response('fora do ar', { status: 503 });
  }) as typeof fetch;
  resetFidelidadeLimiter();
  try {
    const res = await worker.fetch(
      new Request('https://x.dev/api/chat', { method: 'POST', body: JSON.stringify({ message, history: [] }) }),
      env
    );
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, chamadas };
  } finally {
    globalThis.fetch = realFetch;
    resetFidelidadeLimiter();
  }
}

test('chat (Worker): "Me fala sobre a fidelidade" com programa ATIVO e B1 em branco → resposta pronta, sem data e sem IA', async () => {
  const r = await perguntar('Me fala sobre a fidelidade', { ok: true, ativo: true, inicio: '' });
  assert.equal(r.status, 200);
  assert.equal(r.body.model, 'backend-fidelidade');
  assert.equal(r.body.replyText, TEXTO_BASE);
  assert.deepEqual(r.body.recommendations, []);
  assert.equal(r.chamadas.some((url) => url.includes('generativelanguage')), false, 'não pode chamar a IA');
});

test('chat (Worker): com data na B1 → a mensagem assume a data da planilha', async () => {
  const r = await perguntar('como funciona o programa de fidelidade?', { ok: true, ativo: true, inicio: '2027-01-05' });
  assert.equal(r.body.model, 'backend-fidelidade');
  assert.equal(r.body.replyText, `${TEXTO_BASE} Válido para compras a partir de 05/01/2027.`);
});

test('chat (Worker): programa DESATIVADO (B2) → não usa a resposta pronta', async () => {
  const r = await perguntar('Me fala sobre a fidelidade', { ok: true, ativo: false, inicio: '2027-01-05' });
  assert.notEqual(r.body.model, 'backend-fidelidade');
  assert.doesNotMatch(String(r.body.replyText ?? r.body.error ?? ''), /Programa de Fidelidade/);
});

test('chat (Worker): pergunta que não é da fidelidade nem consulta a planilha da fidelidade', async () => {
  const r = await perguntar('como é a fixação?', { ok: true, ativo: true, inicio: null });
  assert.notEqual(r.body.model, 'backend-fidelidade');
  assert.equal(r.chamadas.some((url) => url.startsWith(GOOGLE)), false);
});

// Regra 2 (Luciano, 13/12): assunto que a IA não conhece → diz que não tem a informação e indica o
// WhatsApp; nunca troca por um assunto parecido. Vale para qualquer assunto, não só a fidelidade.
import { buildABSystemInstruction } from '../src/domain/geminiConsultant.ts';
test('instruções da IA: assunto desconhecido nunca vira assunto parecido (fidelidade ≠ fixação)', () => {
  const instrucao = buildABSystemInstruction({ availableProducts: [], unavailableProducts: [] } as never);
  assert.match(instrucao, /NUNCA responda sobre outro assunto parecido \(ex\.: fidelidade não é fixação\)/);
  assert.match(instrucao, /diga que não tem essa informação e indique o WhatsApp/);
});

test('chat (Worker): programa ENCERRANDO (B2) → não convida ninguém e tranquiliza quem já participa (Luciano, 01/01/2027)', async () => {
  const r = await perguntar('Me fala sobre a fidelidade', { ok: true, ativo: false, encerrando: true, inicio: '2027-01-05' });
  assert.equal(r.body.model, 'backend-fidelidade');
  assert.match(String(r.body.replyText), /encerrado para novos participantes\. Mas, se você já participava, o seu continua valendo/);
  assert.doesNotMatch(String(r.body.replyText), /05\/01\/2027/);
});
