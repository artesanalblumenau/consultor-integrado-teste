import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { buildCadernoReply, classificarParaCaderno, limparPergunta, type CadernoResposta } from './caderno.ts';

// Caderno de perguntas (Luciano, 13/12/2026): as perguntas que o consultor não soube responder vão para uma
// planilha Google. O Luciano escreve a resposta, marca APROVADO e o consultor passa a responder com o
// texto dele, sem IA e sem publicar nada.

const pedido = (message: string, history: { sender: 'visitor' | 'ab'; text: string }[] = []) =>
  ({ message, history, profile: createEmptyProfile(), lastRecommendedIds: [] as string[] });
const APROVADAS: CadernoResposta[] = [
  { pergunta: 'vocês têm amostra?', palavras: 'amostra, decant, tamanho menor', resposta: 'Trabalhamos com frascos de 60 ml e 100 ml.' },
  { pergunta: 'é original?', palavras: 'é original; são originais', resposta: 'Nossos perfumes são artesanais.' },
  { pergunta: 'tem perfume pra criança?', palavras: '', resposta: 'Não temos linha infantil.' },
  { pergunta: 'x', palavras: 'perfume, quero, tem, a', resposta: 'NUNCA DEVE APARECER' },
];

test('resposta aprovada: palavra do cliente na pergunta → texto do Luciano, sem IA', () => {
  const r = buildCadernoReply(pedido('vocês tem decant?'), APROVADAS);
  assert.equal(r?.replyText, 'Trabalhamos com frascos de 60 ml e 100 ml.');
  assert.equal(r?.model, 'backend-caderno');
  assert.deepEqual(r?.recommendations, []);
});

test('palavras com acento, maiúscula, plural e várias palavras ("tamanho menor") também valem', () => {
  assert.ok(buildCadernoReply(pedido('Tem AMOSTRAS?'), APROVADAS));
  assert.ok(buildCadernoReply(pedido('tem um tamanho menor?'), APROVADAS));
  assert.ok(buildCadernoReply(pedido('esse perfume é original?'), APROVADAS));
});

test('sem palavras na planilha: vale a mesma pergunta escrita igual', () => {
  assert.equal(buildCadernoReply(pedido('Tem perfume pra criança'), APROVADAS)?.replyText, 'Não temos linha infantil.');
  assert.equal(buildCadernoReply(pedido('tem perfume pra criança de 8 anos?'), APROVADAS), null);
});

test('palavra comum ("perfume", "quero", "tem") nunca dispara resposta do caderno', () => {
  for (const msg of ['quero perfume doce', 'tem perfume masculino?', 'a']) {
    assert.notEqual(buildCadernoReply(pedido(msg), APROVADAS)?.replyText, 'NUNCA DEVE APARECER', msg);
  }
});

test('palavra dentro de outra não conta ("original" não pega "qual o original do ABM060")', () => {
  assert.equal(buildCadernoReply(pedido('qual o original do ABM060?'), APROVADAS), null);
});

test('pergunta de informação confidencial continua com a recusa padrão (o caderno não passa por cima)', () => {
  const lista = [{ pergunta: '', palavras: 'essencia, fornecedor', resposta: 'texto qualquer' }];
  assert.equal(buildCadernoReply(pedido('quem é o fornecedor da essência?'), lista), null);
});

test('lista vazia ou planilha fora do ar → segue o consultor normal', () => {
  assert.equal(buildCadernoReply(pedido('tem amostra?'), []), null);
});

// O que vai para o caderno
test('vai para o caderno: plano C, erro, "não tenho essa informação" e encaminhamento genérico ao WhatsApp', () => {
  assert.equal(classificarParaCaderno({ model: 'backend-plano-c', replyText: 'Separei 3 opções' }), 'Plano C (IA lenta)');
  assert.equal(classificarParaCaderno({ code: 'RATE_LIMITED', message: 'Muitos pedidos' }), 'Sem resposta (erro)');
  assert.equal(classificarParaCaderno({ model: 'gemini', replyText: 'Não tenho essa informação no momento. Fale no WhatsApp.' }), 'Consultor não sabia');
  assert.equal(classificarParaCaderno({ model: 'backend-commercial-handoff', replyText: 'Para tratar disso, entre em contato com nosso atendimento pelo botão WhatsApp aqui da loja.' }), 'Mandado ao WhatsApp');
});

test('não vai para o caderno: respostas normais, respostas do próprio caderno, entrega, fidelidade, gênero', () => {
  for (const body of [
    { model: 'gemini', replyText: 'Separei 3 opções cítricas para você.' },
    { model: 'backend-caderno', replyText: 'Não tenho essa informação' },
    { model: 'backend-commercial-handoff', replyText: 'Temos estas opções de entrega: ...' },
    { model: 'backend-fidelidade', replyText: 'Nosso Programa de Fidelidade funciona assim' },
    { model: 'backend-gender-clarification', replyText: 'Para eu acertar nas opções...' },
  ]) assert.equal(classificarParaCaderno(body), null, body.model);
});

test('a pergunta vai sem telefone e sem e-mail, e com no máximo 300 letras', () => {
  const p = limparPergunta('meu zap é (47) 99932-1202 e email luciano@teste.com, tem amostra?');
  assert.doesNotMatch(p, /9993|1202|@/);
  assert.match(p, /tem amostra\?/);
  assert.ok(limparPergunta('a'.repeat(900)).length <= 300);
});

// Sugestões do item D (caderno/caderno-perguntas.gs): cada uma pega a própria pergunta e nunca um pedido comum de perfume.
const gs = fs.readFileSync(new URL('../caderno/caderno-perguntas.gs', import.meta.url), 'utf8');
const SUGESTOES = [...gs.matchAll(/^\s*\['([^']+)', '([^']+)', '([^']+)'\],?$/gm)].map((m) => ({ pergunta: m[1], palavras: m[2], resposta: m[3] }));

test('item D: a planilha começa com 12 sugestões, e cada uma reconhece a própria pergunta', () => {
  assert.equal(SUGESTOES.length, 12);
  for (const s of SUGESTOES) assert.equal(buildCadernoReply(pedido(s.pergunta), [s])?.replyText, s.resposta, s.pergunta);
});

test('item D: sugestões aprovadas não pegam pedidos normais de perfume', () => {
  for (const msg of ['quero perfume doce masculino', 'qual o original do ABM060?', 'tem o 212?', 'quanto custa o ABM060?', 'quero perfume com notas de oceano', 'perfume para presente de natal', 'qual a fixação do sauvage?', 'tem em 100 ml?', 'me fala sobre a fidelidade', 'qual o endereço de vocês?']) {
    assert.equal(buildCadernoReply(pedido(msg), SUGESTOES), null, msg);
  }
});
