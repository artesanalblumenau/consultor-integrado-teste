import test from 'node:test';
import assert from 'node:assert/strict';
import { correctKeywordTypos } from './keywordTypos.ts';
import { isRecommendationRequest } from './geminiConsultant.ts';

test('corrige palavras-chave com 1 letra errada, trocada, faltando ou sobrando', () => {
  const cases: Array<[string, string]> = [
    ['quero eprfume citrico', 'quero perfume citrico'],
    ['quero perfme doce', 'quero perfume doce'],
    ['qero perfume', 'quero perfume'],
    ['femenino', 'feminino'],
    ['masculimo', 'masculino'],
    ['unisex', 'unissex'],
    ['deixa em abeto', 'deixa em aberto'],
    ['mascluino', 'masculino'],
  ];
  for (const [input, expected] of cases) {
    assert.equal(correctKeywordTypos(input), expected, input);
  }
});

test('não mexe em palavras certas nem em palavras parecidas que significam outra coisa', () => {
  for (const text of [
    'qual o melhor horario',
    'quero perfume citrico',
    'perfil doce',
    'gosto de notas de baunilha',
    'tem frete',
    'sim',
  ]) {
    assert.equal(correctKeywordTypos(text), text, text);
  }
});

test('pedido de perfume com erro de digitação é reconhecido como pedido de recomendação', () => {
  for (const message of ['quero eprfume citrico', 'quero perfme doce', 'qero perfume amadeirado', 'procuro pefume floral']) {
    assert.equal(isRecommendationRequest(message), true, message);
  }
  assert.equal(isRecommendationRequest('qual o melhor horario para passar perfume'), false);
});
