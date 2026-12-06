import test from 'node:test';
import assert from 'node:assert/strict';
import { isBottleDescription, buildBottleDescriptionReply, BOTTLE_DESCRIPTION_REPLY } from './bottleDescription.ts';
import { removeBottleDescriptionInvite, buildABSystemInstruction } from '../src/domain/geminiConsultant.ts';

// Pedido do dono (06/12, 18h08): tirar a opção de achar o perfume pela descrição do frasco.
// Teste dele às 17h38: "frasco com duas pernas pro ar" (é Jean Paul Gaultier) → a IA respondeu Good Girl
// (Carolina Herrera). A planilha não tem como é o frasco; a IA adivinhava pelo perfume original.

test('descrição de frasco → resposta fixa, sem IA, pedindo o nome ou como é o cheiro', () => {
  for (const m of [
    'frasco com duas pernas pro ar',
    'é um frasco em formato de sapato',
    'o frasco parece um corpo de mulher',
    'aquele vidro azul com tampa dourada',
    'garrafa redonda roxa',
  ]) {
    assert.equal(isBottleDescription(m), true, m);
    const reply = buildBottleDescriptionReply({ message: m, history: [], lastRecommendedIds: [] } as never);
    assert.ok(reply, m);
    assert.equal(reply!.replyText, BOTTLE_DESCRIPTION_REPLY);
    assert.equal(reply!.model, 'backend-sem-frasco');
    assert.deepEqual(reply!.recommendations, []);
  }
  assert.match(BOTTLE_DESCRIPTION_REPLY, /não consigo identificar o perfume com segurança/);
  assert.match(BOTTLE_DESCRIPTION_REPLY, /lembra o nome/);
  assert.match(BOTTLE_DESCRIPTION_REPLY, /como é o cheiro/);
});

test('"frasco" de tamanho, preço, código ou dos frascos da loja NÃO cai na resposta do frasco', () => {
  for (const m of [
    'O ABM060 tem frasco de 100ml?',
    'Qual o preço e o tamanho dos frascos em estoque?',
    'vocês vendem o frasco vazio?',
    'quais são os frascos de vocês?',
    'tem frasco de 60 ml?',
    'o frasco do ABF056 é bonito?',
    'quero ver os nossos frascos',
    'quero perfume doce feminino',
  ]) {
    assert.equal(isBottleDescription(m), false, m);
  }
});

test('servidor apaga da resposta da IA qualquer frase sugerindo descrever o frasco', () => {
  const texto =
    'Como a linha Good Girl possui variações, você se refere à versão tradicional ou a outra? Se não tiver certeza, pode descrever o frasco ou o aroma que costuma sentir. Assim te oriento melhor.';
  assert.equal(
    removeBottleDescriptionInvite(texto),
    'Como a linha Good Girl possui variações, você se refere à versão tradicional ou a outra? Assim te oriento melhor.'
  );
  const outro = 'Me conte mais detalhes do frasco ou da marca para eu encontrar.';
  assert.equal(removeBottleDescriptionInvite(outro), '');
  const semFrasco = 'O ABM060 está disponível em 60 ml por R$ 92,00.';
  assert.equal(removeBottleDescriptionInvite(semFrasco), semFrasco);
  const tamanho = 'O ABM060 tem frasco de 60 ml. Quer saber mais?';
  assert.equal(removeBottleDescriptionInvite(tamanho), tamanho);
});

test('instruções da IA não pedem mais para descrever o frasco', () => {
  const instruction = buildABSystemInstruction({ availableProducts: [], unavailableProducts: [] });
  assert.doesNotMatch(instruction, /descrever frasco|descrever o frasco|pistas do frasco|detalhes do frasco/);
  assert.match(instruction, /nunca peça o frasco/);
});
