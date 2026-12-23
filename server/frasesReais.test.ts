import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from '../src/domain/catalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { type ChatApiRequest } from '../src/domain/geminiConsultant.ts';
import { type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { arrumarFraseCurta } from './fraseCurta.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Conversa real de cliente (aba Conversas, 17/12 00h31; tarefa 33, Luciano 23/12):
// "Queria perfume docs" → "Fem" → a IA perguntou a ocasião e não mostrou perfume; depois dos cards,
// "Mais" → perguntou o gênero de novo.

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


const V = (text: string) => ({ sender: 'visitor' as const, text });
const AB = (text: string) => ({ sender: 'ab' as const, text });
const SEPAREI = 'Separei 3 opções que combinam com o que você procura. Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.';
const PERGUNTA_DA_IA = 'Para ajudarmos você a encontrar o doce ideal, me conte: que tipo de ocasião ou estilo de momento você tem em mente para usar essa fragrância?';

async function conversa(message: string, history: ChatApiRequest['history'], texto: string, ids: string[] = [], shown: string[] = []) {
  resetFallbackDailyQuotaCooldown();
  let chamadas = 0;
  const r = await generateABConsultantReply(
    { message, history, profile: createEmptyProfile(), lastRecommendedIds: shown }, SNAPSHOT,
    { callModel: async () => { chamadas += 1; return JSON.stringify({ replyText: texto, recommendedSlotIds: ids, awaitingPerfumeConfirmation: false }); } }
  );
  return { r, chamadas };
}
const generos = (r: { recommendations: CatalogProduct[] }) => r.recommendations.map((p) => p.genderProfile);

test('"Queria perfume docs" é pedido de perfume: pergunta o gênero na hora, sem IA', async () => {
  for (const frase of ['Queria perfume docs', 'queria um perfume doce', 'queria perfume']) {
    const { r, chamadas } = await conversa(frase, [], PERGUNTA_DA_IA);
    assert.match(r.replyText, /Para eu acertar nas opções/, frase);
    assert.equal(chamadas, 0, frase);
  }
});

test('caso real: "Queria perfume docs" → "Fem" → 2 femininos + 1 unissex, mesmo se a IA só fizer outra pergunta', async () => {
  for (const pergunta of [
    'Para começarmos, você prefere uma fragrância masculina, feminina ou unissex?',
    'Para eu acertar nas opções: você prefere perfumes masculinos, femininos ou unissex? Se preferir, posso deixar em aberto e mostrar de tudo um pouco.',
  ]) {
    const { r } = await conversa('Fem', [V('Queria perfume docs'), AB(pergunta)], PERGUNTA_DA_IA);
    assert.deepEqual(generos(r), ['feminino', 'feminino', 'compartilhavel'], pergunta);
  }
});

test('caso real: "Mais" depois dos cards mostra outras opções do mesmo gênero, sem perguntar de novo', async () => {
  for (const frase of ['Mais', 'mais!', 'tem mais?', 'quero mais', 'mostra mais']) {
    const { r } = await conversa(
      frase,
      [V('Quero perfume doce feminino'), AB(SEPAREI)],
      'Separei mais opções.', ['ABF202', 'ABF203', 'ABU302'], ['ABF201', 'ABU301']
    );
    assert.doesNotMatch(r.replyText, /quer continuar com/, frase);
    assert.deepEqual(generos(r), ['feminino', 'feminino', 'compartilhavel'], frase);
    assert.ok(!r.recommendations.some((p) => ['ABF201', 'ABU301'].includes(p.id)), 'não repete os já mostrados');
  }
});

test('"mais" só vira "mais opções" logo depois dos cards; o resto da frase do cliente não muda', () => {
  const pedido = (message: string, history: ChatApiRequest['history'], shown: string[] = []) =>
    arrumarFraseCurta({ message, history, profile: createEmptyProfile(), lastRecommendedIds: shown } as ChatApiRequest).message;
  assert.equal(pedido('mais', [V('quero perfume feminino'), AB(SEPAREI)], ['ABF201']), 'mais opções');
  assert.equal(pedido('mais', [], []), 'mais');
  assert.equal(pedido('mais', [AB(SEPAREI), V('por que o cheiro some?'), AB('É a fadiga olfativa.')], ['ABF201']), 'mais');
  for (const frase of ['mais barato', 'mais doce', 'qual dura mais?', 'mais informações', 'quanto custa o ABM060?', 'e o mais forte?']) {
    assert.equal(pedido(frase, [AB(SEPAREI)], ['ABF201']), frase);
  }
  assert.equal(pedido('Queria perfume docs', []), 'Queria perfume doce');
});

test('"queria saber/entender..." continua sendo pergunta, não pedido de perfume', async () => {
  for (const frase of ['queria saber se o perfume mancha a roupa', 'queria entender como guardar o perfume']) {
    const { r, chamadas } = await conversa(frase, [], 'Guarde longe da luz.');
    assert.equal(chamadas, 1, frase);
    assert.equal(r.recommendations.length, 0, frase);
  }
});
