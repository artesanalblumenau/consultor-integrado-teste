import test from 'node:test';
import assert from 'node:assert/strict';
import { detectConversationGender, GENDER_CLARIFICATION_TEXT, shouldAskGenderClarification } from './genderClarification.ts';

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });

test('plural e feminino/masculino no feminino da palavra são reconhecidos', () => {
  assert.equal(detectConversationGender('quero femininos', []), 'feminino');
  assert.equal(detectConversationGender('masculinos', []), 'masculino');
  assert.equal(detectConversationGender('uma fragrância feminina', []), 'feminino');
  assert.equal(detectConversationGender('algo masculina', []), 'masculino');
  assert.equal(detectConversationGender('unissexs', []), 'compartilhavel');
});

test('feminino + unissex na mesma frase → feminino (a regra já traz 2 femininos + 1 unissex)', () => {
  assert.equal(detectConversationGender('femininos e unissex', []), 'feminino');
  assert.equal(detectConversationGender('quero unissex ou feminino', []), 'feminino');
  assert.equal(detectConversationGender('masculino e unissex', []), 'masculino');
});

test('masculino + feminino na mesma frase → em aberto (sem filtro de gênero)', () => {
  assert.equal(detectConversationGender('pode ser masculino ou feminino', []), null);
});

test('reclamação "só me apresentou unissex" não conta como escolher unissex: vale o pedido anterior', () => {
  const history = [v('quero perfumes citricos'), ab(GENDER_CLARIFICATION_TEXT), v('femininos e unissex'), ab('Separei 3 opções...')];
  assert.equal(detectConversationGender('voce so me apresentou unissex', history), 'feminino');
  assert.equal(detectConversationGender('não quero unissex', history), 'feminino');
  assert.equal(detectConversationGender('só mostrou unissex, cadê os femininos?', history), 'feminino');
});

test('a conversa do dono (04/12): "você não tem femininos cítricos?" depois da reclamação → feminino', () => {
  const history = [
    v('quero perfumes citricos'), ab(GENDER_CLARIFICATION_TEXT),
    v('femininos e unissex'), ab('Separei 3 opções...'),
    v('voce so me apresentou unissex'), ab('Separei 3 opções do nosso catálogo...'),
  ];
  assert.equal(detectConversationGender('voce nao tem femininos citricos?', history), 'feminino');
});

test('o que já funcionava continua igual', () => {
  assert.equal(detectConversationGender('quero perfume unissex doce', []), 'compartilhavel');
  assert.equal(detectConversationGender('quero perfume doce masculino', []), 'masculino');
  assert.equal(detectConversationGender('feminino', [v('quero perfume doce'), ab(GENDER_CLARIFICATION_TEXT)]), 'feminino');
  assert.equal(detectConversationGender('femenino', []), 'feminino');
  assert.equal(detectConversationGender('quero perfume cítrico', []), null);
  assert.equal(detectConversationGender('presente para minha mulher', []), 'feminino');
});

test('quem já disse "masculino ou feminino" no pedido não recebe a pergunta de gênero', () => {
  const pedido = (message: string) => ({ message, history: [], profile: undefined as never });
  assert.equal(shouldAskGenderClarification(pedido('quero perfume doce masculino ou feminino')), false);
  assert.equal(shouldAskGenderClarification(pedido('quero perfumes cítricos femininos')), false);
  assert.equal(shouldAskGenderClarification(pedido('quero perfume cítrico')), true);
});
