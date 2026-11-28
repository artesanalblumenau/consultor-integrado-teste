import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import { selectFallbackRecommendationProducts } from './geminiService.ts';

function product(
  code: string,
  genderProfile: 'masculino' | 'feminino' | 'compartilhavel',
  family: 'oriental' | 'amadeirado' | 'floral' = 'oriental'
): CatalogProduct {
  return {
    id: code,
    code,
    name: code,
    isDemo: false,
    availabilityStatus: 'disponivel',
    genderProfile,
    genderLabel: genderProfile === 'compartilhavel'
      ? 'Unissex'
      : genderProfile === 'masculino'
        ? 'Masculino'
        : 'Feminino',
    family,
    familyLabel: family === 'oriental' ? 'Oriental Adocicado' : family === 'amadeirado' ? 'Amadeirado' : 'Floral',
    intensity: 'marcante',
    intensityLabel: 'Marcante',
    occasions: [],
    occasionSummary: '',
    notesText: 'Baunilha, âmbar e madeiras',
    description: '',
    consultantGuidance: '',
    image: '',
    imageAlt: '',
    volumes: [],
  } as unknown as CatalogProduct;
}

test('fallback determinístico retorna duas opções masculinas e uma unissex amadeirada com notas doces para pedido masculino doce', () => {
  const products = [
    product('ABM101', 'masculino'),
    product('ABM102', 'masculino'),
    product('ABM103', 'masculino', 'amadeirado'),
    product('ABU201', 'compartilhavel', 'amadeirado'),
    product('ABF301', 'feminino'),
  ];

  const result = selectFallbackRecommendationProducts(
    'quero perfume masculino doce',
    products,
    'masculino'
  );

  assert.deepEqual(result.map((item) => item.code), ['ABM101', 'ABM102', 'ABU201']);
});

test('fallback não força terceira opção unissex sem compatibilidade e respeita itens já recomendados', () => {
  const products = [
    product('ABM101', 'masculino'),
    product('ABM102', 'masculino'),
  ];

  const result = selectFallbackRecommendationProducts(
    'quero perfume masculino doce',
    products,
    'masculino',
    ['ABM101']
  );

  assert.deepEqual(result.map((item) => item.code), ['ABM102']);
});

test('fallback para pedido unissex nunca inclui masculino ou feminino', () => {
  const products = [
    product('ABM101', 'masculino'),
    product('ABU201', 'compartilhavel'),
    product('ABF301', 'feminino'),
    product('ABU202', 'compartilhavel'),
  ];

  const result = selectFallbackRecommendationProducts(
    'quero perfume unissex doce',
    products,
    'compartilhavel'
  );

  assert.deepEqual(result.map((item) => item.code), ['ABU201', 'ABU202']);
});


test('fallback mantém exatamente dois perfumes masculinos e inclui o unissex compatível por notas doces mesmo com família principal amadeirada', () => {
  const products = [
    product('ABM401', 'masculino'),
    product('ABM402', 'masculino', 'amadeirado'),
    product('ABU403', 'compartilhavel', 'amadeirado'),
    product('ABF404', 'feminino'),
  ];

  const result = selectFallbackRecommendationProducts(
    'quero perfume masculino doce',
    products,
    'masculino'
  );

  assert.deepEqual(result.map((item) => item.code), ['ABM401', 'ABM402', 'ABU403']);
});
