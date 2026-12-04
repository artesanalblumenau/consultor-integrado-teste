import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import { enforceRecommendationComposition } from './recommendationComposition.ts';

type Gender = 'masculino' | 'feminino' | 'compartilhavel';

function product(code: string, genderProfile: Gender): CatalogProduct {
  return {
    id: code,
    code,
    name: code,
    genderProfile,
    genderLabel: genderProfile === 'compartilhavel' ? 'Unissex' : genderProfile === 'masculino' ? 'Masculino' : 'Feminino',
  } as unknown as CatalogProduct;
}

const ids = (items: CatalogProduct[]) => items.map((item) => item.id);

const catalog = [
  product('ABM1', 'masculino'),
  product('ABM2', 'masculino'),
  product('ABM3', 'masculino'),
  product('ABF1', 'feminino'),
  product('ABF2', 'feminino'),
  product('ABF3', 'feminino'),
  product('ABU1', 'compartilhavel'),
  product('ABU2', 'compartilhavel'),
  product('ABU3', 'compartilhavel'),
];
const byId = (...codes: string[]) => codes.map((code) => catalog.find((item) => item.id === code)!);

test('masculino: Gemini devolveu 3 masculinos -> vira 2 masculinos + 1 unissex', () => {
  const result = enforceRecommendationComposition(byId('ABM1', 'ABM2', 'ABM3'), catalog, 'masculino');
  assert.deepEqual(ids(result.products), ['ABM1', 'ABM2', 'ABU1']);
  assert.deepEqual(ids(result.dropped), ['ABM3']);
  assert.deepEqual(ids(result.added), ['ABU1']);
});

test('masculino: Gemini devolveu 1 masculino + 2 unissex -> completa o segundo masculino e limita a 1 unissex', () => {
  const result = enforceRecommendationComposition(byId('ABM1', 'ABU1', 'ABU2'), catalog, 'masculino');
  assert.deepEqual(ids(result.products), ['ABM1', 'ABM2', 'ABU1']);
  assert.deepEqual(ids(result.dropped), ['ABU2']);
});

test('feminino: Gemini devolveu 2 femininos + 1 unissex -> mantém exatamente', () => {
  const result = enforceRecommendationComposition(byId('ABF2', 'ABF1', 'ABU2'), catalog, 'feminino');
  assert.deepEqual(ids(result.products), ['ABF2', 'ABF1', 'ABU2']);
  assert.equal(result.dropped.length, 0);
  assert.equal(result.added.length, 0);
});

test('feminino: gênero oposto nunca aparece, mesmo que o Gemini o devolva', () => {
  const result = enforceRecommendationComposition(byId('ABM1', 'ABF1', 'ABU1'), catalog, 'feminino');
  assert.deepEqual(ids(result.products), ['ABF1', 'ABF2', 'ABU1']);
  assert.deepEqual(ids(result.dropped), ['ABM1']);
  assert.ok(result.products.every((item) => item.genderProfile !== 'masculino'));
});

test('feminino: Gemini devolveu só 1 feminino -> completa com 1 feminino e 1 unissex do catálogo', () => {
  const result = enforceRecommendationComposition(byId('ABF3'), catalog, 'feminino');
  assert.deepEqual(ids(result.products), ['ABF3', 'ABF1', 'ABU1']);
});

test('unissex: devolve somente unissex (até 3), sem misturar gêneros', () => {
  const result = enforceRecommendationComposition(byId('ABU2', 'ABM1', 'ABF1'), catalog, 'compartilhavel');
  assert.deepEqual(ids(result.products), ['ABU2', 'ABU1', 'ABU3']);
  assert.deepEqual(ids(result.dropped).sort(), ['ABF1', 'ABM1']);
});

test('não repete perfumes já mostrados antes (excludedIds) ao completar', () => {
  const result = enforceRecommendationComposition(byId('ABM1'), catalog, 'masculino', ['ABM2', 'ABU1']);
  assert.deepEqual(ids(result.products), ['ABM1', 'ABM3', 'ABU2']);
});

test('sem repetição interna quando o Gemini devolve o mesmo código duas vezes', () => {
  const result = enforceRecommendationComposition(byId('ABM1', 'ABM1', 'ABU1'), catalog, 'masculino');
  assert.deepEqual(ids(result.products), ['ABM1', 'ABM2', 'ABU1']);
});

test('catálogo com poucos perfumes do gênero: completa com unissex em vez de deixar vazio', () => {
  const small = [product('ABM1', 'masculino'), product('ABU1', 'compartilhavel'), product('ABU2', 'compartilhavel'), product('ABF1', 'feminino')];
  const result = enforceRecommendationComposition([small[0]], small, 'masculino');
  assert.deepEqual(ids(result.products), ['ABM1', 'ABU1', 'ABU2']);
});

test('sem gênero identificado: não altera os cards escolhidos pelo Gemini (só limita a 3)', () => {
  const mixed = byId('ABF1', 'ABM1', 'ABU1', 'ABM2');
  const result = enforceRecommendationComposition(mixed, catalog, null);
  assert.deepEqual(ids(result.products), ['ABF1', 'ABM1', 'ABU1']);
  assert.equal(result.added.length, 0);
});
