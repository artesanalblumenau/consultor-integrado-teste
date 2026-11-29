import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommercialOnlyReply, buildDeliveryOptionsReply, classifyCommercialIntent, isDeliveryOptionsInquiry } from './consultantGuard.ts';

test('perguntas sobre frete apresentam as três modalidades antes do contato', () => {
  const reply = buildCommercialOnlyReply('Vocês entregam? Qual o frete?');
  assert.match(reply, /Retirada no local: sem custo, com horário agendado/);
  assert.match(reply, /Entrega por motoboy: com taxa de entrega/);
  assert.match(reply, /Correios ou transportadora/);
  assert.match(reply, /valor da entrega ou do frete é confirmado conforme o endereço/);
  assert.match(reply, /botão abaixo/);
});

test('perguntas sobre retirada também apresentam as modalidades', () => {
  const reply = buildCommercialOnlyReply('Posso fazer retirada?');
  assert.match(reply, /Retirada no local: sem custo/);
  assert.match(reply, /Entrega por motoboy/);
});

test('perguntas comerciais que não são sobre entrega mantêm o encaminhamento anterior', () => {
  assert.equal(
    buildCommercialOnlyReply('Quais formas de pagamento vocês aceitam?'),
    'Para tratar disso, entre em contato com nosso atendimento pelo botão WhatsApp aqui da loja.'
  );
});

test('pedido misto de recomendação e frete continua classificado como misto', () => {
  const mixedMessage = 'Quero um perfume floral e saber o valor do frete.';
  assert.equal(classifyCommercialIntent(mixedMessage), 'mixed');
  assert.equal(isDeliveryOptionsInquiry(mixedMessage), true);
  assert.match(buildDeliveryOptionsReply(), /Retirada no local/);
});
