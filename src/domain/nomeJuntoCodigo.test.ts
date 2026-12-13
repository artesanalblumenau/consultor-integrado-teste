import test from 'node:test';
import assert from 'node:assert/strict';
import { addMissingCatalogNames, parseAndSanitizeGeminiResponse } from './geminiConsultant';
import { createEmptyProfile } from './consultantEngine';

// Teste do Luciano no celular (13/12): na explicação da fixação de 3 unissex, a IA escreveu
// "ABU019 Black Phantom" e "ABU0xx Nome", mas o ABU029 saiu só com o código. O servidor completa o nome.
const prod = (code: string, inspirationName: string | null) =>
  ({ id: code, code, name: inspirationName || code, inspirationName, isDemo: false, availabilityStatus: 'disponivel' }) as never;
const catalogo = [prod('ABU019', 'Black Phantom'), prod('ABU029', 'Ani'), prod('ABU004', 'Tobacco Vanille'), prod('ABM001', null)];

test('nome junto do código: código sem o nome ganha "(Nome)"; os que já têm nome ficam iguais', () => {
  const texto = 'ABU019 Black Phantom: fixação de 8 a 10 horas. ABU029: de 6 a 8 horas. Tobacco Vanille (ABU004): 10 horas.';
  assert.equal(addMissingCatalogNames(texto, catalogo),
    'ABU019 Black Phantom: fixação de 8 a 10 horas. ABU029 (Ani): de 6 a 8 horas. Tobacco Vanille (ABU004): 10 horas.');
});

test('nome junto do código: o mesmo código citado várias vezes ganha o nome só na 1ª vez', () => {
  assert.equal(addMissingCatalogNames('O ABU029 é marcante. O ABU029 fixa bem.', catalogo), 'O ABU029 (Ani) é marcante. O ABU029 fixa bem.');
});

test('nome junto do código: nome curto não é confundido com pedaço de outra palavra ("Ani" ≠ "animal")', () => {
  assert.equal(addMissingCatalogNames('ABU029 tem um fundo animal e quente.', catalogo), 'ABU029 (Ani) tem um fundo animal e quente.');
  assert.equal(addMissingCatalogNames('O Ani (ABU029) é quente.', catalogo), 'O Ani (ABU029) é quente.');
  assert.equal(addMissingCatalogNames('ABU019 BLACK PHANTOM é intenso.', catalogo), 'ABU019 BLACK PHANTOM é intenso.', 'maiúscula/minúscula não importa');
});

test('nome junto do código: sem nome cadastrado ou código fora do catálogo → não mexe', () => {
  assert.equal(addMissingCatalogNames('O ABM001 é fresco.', catalogo), 'O ABM001 é fresco.');
  assert.equal(addMissingCatalogNames('O ABF999 é doce.', catalogo), 'O ABF999 é doce.');
  assert.equal(addMissingCatalogNames('', catalogo), '');
});

test('nome junto do código: vale para a resposta da IA inteira (parseAndSanitizeGeminiResponse)', () => {
  const bruto = JSON.stringify({ replyText: 'Sobre a fixação: ABU019 Black Phantom dura 8 a 10 horas e ABU029 dura 6 a 8 horas.', recommendedSlotIds: [] });
  const r = parseAndSanitizeGeminiResponse(bruto, createEmptyProfile(), 'idle', 'welcome', [], null, catalogo);
  assert.match(r.replyText, /ABU029 \(Ani\) dura 6 a 8 horas/);
  assert.match(r.replyText, /ABU019 Black Phantom dura/);
  assert.doesNotMatch(r.replyText, /ABU019 \(Black Phantom\)/);
});
