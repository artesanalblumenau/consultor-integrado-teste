import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildABSystemInstruction } from './geminiConsultant';

// Pedido do dono (06/12, 16h51): a resposta terminava com "Gostaria de ver a ficha completa com a foto
// deste perfume?", mas a tela JÁ mostra o card do perfume citado logo embaixo. Não oferecer mais.
const P = {
  id: 'ABM060', code: 'ABM060', name: 'ABM060', isDemo: false, inspirationName: 'X',
  genderProfile: 'masculino', genderLabel: 'Masculino', familyLabel: 'Cítrico Aromático', family: 'citrico',
  availability: 'Disponível', availabilityStatus: 'disponivel', volumes: [{ volumeLabel: '60 ml', price: 92 }],
  notesText: 'Topo: Toranja. Coração: Alecrim. Fundo: Almíscar.',
  pyramid: { top: ['Toranja'], heart: ['Alecrim'], base: ['Almíscar'] },
  occasions: [], occasionSummary: '', description: '', subtitle: '',
} as unknown as CatalogProduct;

test('instruções da IA: não oferecer ver a ficha/foto de um perfume específico (o card já aparece)', () => {
  const instruction = buildABSystemInstruction({ availableProducts: [P], unavailableProducts: [] });
  assert.doesNotMatch(instruction, /pode encerrar com uma pergunta curta oferecendo mostrar a ficha completa/);
  assert.match(instruction, /NÃO ofereça mostrar a ficha, foto ou cartão: a tela já mostra o card do perfume citado/);
});

// Site em 06/12 17h00: mesmo com a instrução nova, a IA terminou com "Gostaria de conhecer a ficha
// técnica completa deste perfume?". O servidor apaga essa pergunta final quando a resposta cita um
// código (a tela já mostra o card dele). O resto da resposta fica igual.
import { removeCardOfferWhenCardShown, sanitizeReplyTextInspirations } from './geminiConsultant';

test('servidor apaga o convite final de ver ficha/foto quando a resposta cita um código', () => {
  const corpo = 'No total, a estimativa é de 4 a 8 horas na pele. A fixação é individual.';
  for (const convite of [
    'Gostaria de conhecer a ficha técnica completa deste perfume?',
    'Gostaria de ver a ficha completa com a foto deste perfume?',
    'Deseja que eu mostre a ficha completa deste perfume para você conferir mais detalhes?',
    'Quer ver a foto e a ficha dele?',
    'Posso te mostrar o cartão deste perfume?',
  ]) {
    const texto = `O ABM060 tem saída de Toranja. ${corpo} ${convite}`;
    assert.equal(removeCardOfferWhenCardShown(texto), `O ABM060 tem saída de Toranja. ${corpo}`, convite);
    assert.equal(sanitizeReplyTextInspirations(texto), `O ABM060 tem saída de Toranja. ${corpo}`, convite);
  }
});

test('convite fica quando não há código citado, e outras perguntas finais não são apagadas', () => {
  const semCodigo = 'Temos várias opções cítricas. Gostaria de ver a ficha de alguma delas?';
  assert.equal(removeCardOfferWhenCardShown(semCodigo), semCodigo);
  const outraPergunta = 'O ABM060 custa R$ 92,00. Prefere algo mais doce ou mais fresco?';
  assert.equal(removeCardOfferWhenCardShown(outraPergunta), outraPergunta);
  const fichaNoMeio = 'A ficha do ABM060 mostra notas de Toranja. Ele dura de 4 a 8 horas.';
  assert.equal(removeCardOfferWhenCardShown(fichaNoMeio), fichaNoMeio);
});
