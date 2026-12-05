import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from '../src/domain/catalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Conversa real do dono (05/12, 18h13): depois de "quero perfume unissex doce" (cards unissex),
// "quanto custa o ABM060?" respondeu "não consta no catálogo" e a tela mostrou o card do ABM060.
// Causa: o gênero da conversa (unissex) tirava o masculino da lista enviada à IA.
// Regra: código citado pelo cliente sempre é encontrado; preço por código vem da planilha, sem IA.

type Gender = 'masculino' | 'feminino' | 'compartilhavel';

function product(code: string, genderProfile: Gender, extra: Partial<CatalogProduct> = {}): CatalogProduct {
  const label = genderProfile === 'compartilhavel' ? 'Unissex' : genderProfile === 'masculino' ? 'Masculino' : 'Feminino';
  return {
    id: code,
    isDemo: false,
    code,
    name: code,
    inspirationName: null,
    referenceBrand: null,
    subtitle: `${label} · Cítrico Aromático`,
    family: 'citrico',
    familyLabel: 'Cítrico Aromático',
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
    volumes: [
      { volumeLabel: '60 ml', price: 92 },
      { volumeLabel: '100 ml', price: 150 },
    ],
    image: `${OFFICIAL_CATALOG_URL}imagens/${code}.webp`,
    imageAlt: `Perfume ${code}`,
    description: 'Cítrico e aromático.',
    consultantGuidance: 'Toranja e bergamota.',
    notesText: 'As notas de topo são: Toranja. Coração: Alecrim. Fundo: Almíscar.',
    pyramid: { top: ['Toranja'], heart: ['Alecrim'], base: ['Almíscar'] },
    occasions: ['dia'],
    occasionSummary: 'Dia',
    productUrl: OFFICIAL_CATALOG_URL,
    ...extra,
  } as unknown as CatalogProduct;
}

const PRODUCTS = [
  product('ABM060', 'masculino'),
  product('ABM061', 'masculino', { volumes: [{ volumeLabel: '60 ml', price: null }] } as Partial<CatalogProduct>),
  product('ABM062', 'masculino', { availability: 'Em falta', availabilityStatus: 'em_falta' } as Partial<CatalogProduct>),
  product('ABF201', 'feminino'),
  product('ABU301', 'compartilhavel'),
  product('ABU302', 'compartilhavel'),
  product('ABU303', 'compartilhavel'),
];

const SNAPSHOT = {
  products: PRODUCTS,
  availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: PRODUCTS.filter((p) => p.availabilityStatus !== 'disponivel'),
  fetchedAt: new Date().toISOString(),
  catalogUrl: OFFICIAL_CATALOG_URL,
  stats: {
    totalRows: PRODUCTS.length, visibleCount: PRODUCTS.length, hiddenCount: 0, availableCount: 6, outOfStockCount: 1,
    inTestingCount: 0, inProductionCount: 0, newCount: 0, arabicCount: 0, mappedImageCount: PRODUCTS.length, emptyPriceVolumeCount: 1,
  },
} as unknown as RealCatalogSnapshot;

// A conversa do dono: pediu unissex doce e recebeu cards unissex.
const HISTORY_UNISSEX = [
  { sender: 'visitor' as const, text: 'quero perfume unissex doce' },
  { sender: 'ab' as const, text: 'Separei três opções unissex para você: ABU301, ABU302 e ABU303.' },
];

async function ask(message: string) {
  resetFallbackDailyQuotaCooldown();
  const calls: string[] = [];
  const result = await generateABConsultantReply(
    { message, history: HISTORY_UNISSEX, profile: createEmptyProfile(), lastRecommendedIds: ['ABU301', 'ABU302', 'ABU303'] },
    SNAPSHOT,
    {
      callModel: async (_model: string, systemInstruction: string) => {
        calls.push(systemInstruction);
        return JSON.stringify({ replyText: 'Resposta da IA.', recommendedSlotIds: [], awaitingPerfumeConfirmation: false });
      },
    }
  );
  return { result, calls };
}

test('conversa do dono: depois de "unissex doce", "quanto custa o ABM060?" responde preço e volumes reais (sem IA)', async () => {
  const { result, calls } = await ask('quanto custa o ABM060?');
  assert.equal(calls.length, 0, 'preço por código vem da planilha, sem chamar a IA');
  assert.match(result.replyText, /ABM060/);
  assert.match(result.replyText, /R\$\s?92,00/);
  assert.match(result.replyText, /60 ml/);
  assert.match(result.replyText, /R\$\s?150,00/);
  assert.match(result.replyText, /100 ml/);
  assert.doesNotMatch(result.replyText, /n[ãa]o consta|n[ãa]o temos|n[ãa]o encontr/i);
});

test('preço por código: outras formas de perguntar ("qual o valor do", "preço do")', async () => {
  for (const q of ['qual o valor do ABM060', 'preço do abm060?', 'ABM060 quanto custa?']) {
    const { result, calls } = await ask(q);
    assert.equal(calls.length, 0, q);
    assert.match(result.replyText, /R\$\s?92,00/, q);
  }
});

test('preço por código: sem preço na planilha não inventa valor (encaminha para consultar)', async () => {
  const { result } = await ask('quanto custa o ABM061?');
  assert.doesNotMatch(result.replyText, /R\$/);
  assert.match(result.replyText, /consult/i);
});

test('preço por código: perfume em falta informa o preço e avisa que está em falta', async () => {
  const { result } = await ask('quanto custa o ABM062?');
  assert.match(result.replyText, /R\$\s?92,00/);
  assert.match(result.replyText, /em falta/i);
});

test('código citado fora do gênero da conversa entra na lista enviada à IA', async () => {
  const { calls } = await ask('me fala mais do ABM060, ele é fresco?');
  assert.ok(calls.length > 0, 'pergunta que não é de preço continua com a IA');
  // Olha a linha do perfume na lista do catálogo ("ABM060 | Inspiração: ..."), não os exemplos fixos das instruções.
  assert.ok(calls.every((instruction) => /\nABM060 \| /.test(instruction)), 'ABM060 precisa estar na lista de perfumes enviada à IA');
});
