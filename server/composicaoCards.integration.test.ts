import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from '../src/domain/catalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

type Gender = 'masculino' | 'feminino' | 'compartilhavel';

function product(code: string, genderProfile: Gender): CatalogProduct {
  const label = genderProfile === 'compartilhavel' ? 'Unissex' : genderProfile === 'masculino' ? 'Masculino' : 'Feminino';
  return {
    id: code,
    isDemo: false,
    code,
    name: code,
    inspirationName: null,
    referenceBrand: null,
    subtitle: `${label} · Oriental Adocicado`,
    family: 'oriental',
    familyLabel: 'Oriental Adocicado',
    concentration: null,
    intensity: 'marcante',
    intensityLabel: 'Marcante',
    fixationInfo: null,
    projectionInfo: null,
    availability: 'Disponível',
    availabilityStatus: 'disponivel',
    isNew: false,
    isArabic: false,
    genderProfile,
    genderLabel: label,
    volumes: [{ volumeLabel: '60 ml', price: 92 }],
    image: `${OFFICIAL_CATALOG_URL}imagens/${code}.webp`,
    imageAlt: `Perfume ${code}`,
    description: 'Doce e envolvente.',
    consultantGuidance: 'Doce, baunilha e âmbar.',
    notesText: 'As notas de topo são: Baunilha. Coração: Caramelo. Fundo: Âmbar.',
    pyramid: { top: ['Baunilha'], heart: ['Caramelo'], base: ['Âmbar'] },
    occasions: ['noite'],
    occasionSummary: 'Noite',
    productUrl: OFFICIAL_CATALOG_URL,
  } as unknown as CatalogProduct;
}

const PRODUCTS = [
  product('ABM101', 'masculino'),
  product('ABM102', 'masculino'),
  product('ABM103', 'masculino'),
  product('ABM104', 'masculino'),
  product('ABF201', 'feminino'),
  product('ABF202', 'feminino'),
  product('ABF203', 'feminino'),
  product('ABU301', 'compartilhavel'),
  product('ABU302', 'compartilhavel'),
  product('ABU303', 'compartilhavel'),
];

const SNAPSHOT = {
  products: PRODUCTS,
  availableProducts: PRODUCTS,
  unavailableProducts: [],
  fetchedAt: new Date().toISOString(),
  catalogUrl: OFFICIAL_CATALOG_URL,
  stats: {
    totalRows: PRODUCTS.length,
    visibleCount: PRODUCTS.length,
    hiddenCount: 0,
    availableCount: PRODUCTS.length,
    outOfStockCount: 0,
    inTestingCount: 0,
    inProductionCount: 0,
    newCount: 0,
    arabicCount: 0,
    mappedImageCount: PRODUCTS.length,
    emptyPriceVolumeCount: 0,
  },
} as unknown as RealCatalogSnapshot;

function geminiAnswering(ids: string[]) {
  return async () =>
    JSON.stringify({
      replyText: 'Separei opções para você.',
      recommendedSlotIds: ids,
      awaitingPerfumeConfirmation: false,
    });
}

async function ask(message: string, ids: string[]) {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(
    { message, history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: geminiAnswering(ids) }
  );
}

const genders = (result: Awaited<ReturnType<typeof ask>>) =>
  result.recommendations.map((item) => item.genderProfile);

test('fluxo completo: pedido masculino e o Gemini devolve 3 masculinos -> cards 2 masculinos + 1 unissex', async () => {
  const result = await ask('quero um perfume masculino doce e marcante', ['ABM101', 'ABM102', 'ABM103']);
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
});

test('fluxo completo: pedido feminino e o Gemini devolve masculino misturado -> nenhum masculino e proporção 2+1', async () => {
  const result = await ask('quero um perfume feminino doce e marcante', ['ABM101', 'ABF201', 'ABU301']);
  assert.deepEqual(genders(result), ['feminino', 'feminino', 'compartilhavel']);
  assert.ok(!result.recommendations.some((item) => item.genderProfile === 'masculino'));
});

test('fluxo completo: pedido unissex e o Gemini devolve gêneros misturados -> 3 unissex', async () => {
  const result = await ask('quero um perfume unissex doce e marcante', ['ABU301', 'ABM101', 'ABF201']);
  assert.deepEqual(genders(result), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
});

test('fluxo completo: sem gênero no pedido, os cards do Gemini não são alterados', async () => {
  const result = await ask('quero um perfume doce com baunilha e âmbar', ['ABF201', 'ABM101', 'ABU301']);
  assert.deepEqual(result.recommendations.map((item) => item.id), ['ABF201', 'ABM101', 'ABU301']);
});
