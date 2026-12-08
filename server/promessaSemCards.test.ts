import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from '../src/domain/catalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Erro de 07/12 00h20 e 08/12 00h52 (celular do Luciano): "Quero perfume unissex" → "Fresca" → a IA
// (gemini-3.5) respondeu "separei 3 opções compartilháveis..." mas NÃO mandou nenhum perfume
// (Log: serverRecommendationCount 0). Agora, se a resposta promete opções e não traz nenhum perfume
// (nem nos cards nem código no texto), num pedido de perfume, o sistema escolhe os cards (plano C, 2+1).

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


function iaRespondendo(replyText: string, ids: string[] = []) {
  return async () => JSON.stringify({ replyText, recommendedSlotIds: ids, awaitingPerfumeConfirmation: false });
}

const PERGUNTA_ESTILO = 'Temos excelentes opções unissex no nosso catálogo. Para que eu possa te indicar as que mais combinam com o seu gosto, você prefere fragrâncias mais frescas, adocicadas, amadeiradas ou marcantes?';
const PROMESSA_VAZIA = 'Para quem prefere um toque fresco e revigorante, separei 3 opções compartilháveis que trazem essa leveza no perfil olfativo. Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.';

async function conversa(message: string, resposta: () => Promise<string>, history = [
  { sender: 'visitor' as const, text: 'Quero perfume unissex' },
  { sender: 'ab' as const, text: PERGUNTA_ESTILO },
]) {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply({ message, history, profile: createEmptyProfile() }, SNAPSHOT, { callModel: resposta });
}

test('caso real: "Quero perfume unissex" → "Fresca" e a IA promete 3 opções sem mandar nenhuma → 3 unissex', async () => {
  const r = await conversa('Fresca', iaRespondendo(PROMESSA_VAZIA, []));
  assert.deepEqual(r.recommendations.map((p) => p.genderProfile), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
  assert.match(r.replyText, /Separei 3 opções/);
});

test('"Fresca": seja qual for a resposta da IA (perfumes, código no texto, pergunta), o cliente vê 3 unissex', async () => {
  for (const [texto, ids] of [
    [PROMESSA_VAZIA, ['ABU301', 'ABU302', 'ABU303']],
    ['Separei o ABU301 para você, fresco e leve.', []],
    ['Você prefere algo mais cítrico ou mais aromático?', []],
  ] as [string, string[]][]) {
    const r = await conversa('Fresca', iaRespondendo(texto, ids));
    assert.deepEqual(r.recommendations.map((p) => p.genderProfile), ['compartilhavel', 'compartilhavel', 'compartilhavel'], texto);
  }
});

test('rede de segurança: pedido sem estilo e a IA promete sem mandar perfumes → sistema escolhe 2 masculinos + 1 unissex', async () => {
  const r = await conversa('quero perfume masculino', iaRespondendo('Separei 3 opções masculinas especiais para você.', []), []);
  assert.equal(r.model, 'backend-plano-c');
  assert.deepEqual(r.recommendations.map((p) => p.genderProfile), ['masculino', 'masculino', 'compartilhavel']);
});

test('variações da promessa também são cobertas ("escolhi", "aqui estão", "seguem", "selecionei")', async () => {
  for (const texto of ['Escolhi três perfumes que combinam com você.', 'Aqui estão algumas sugestões especiais.', 'Seguem as opções que mais combinam.', 'Selecionei algumas fragrâncias marcantes.']) {
    const r = await conversa('quero perfume masculino', iaRespondendo(texto, []), []);
    assert.equal(r.recommendations.length, 3, texto);
  }
});

test('pedido sem estilo: IA que manda os perfumes ou cita código não é trocada pelo sistema', async () => {
  const comCards = await conversa('quero perfume masculino', iaRespondendo('Separei 3 opções para você.', ['ABM101', 'ABM102', 'ABU301']), []);
  assert.notEqual(comCards.model, 'backend-plano-c');
  const comCodigo = await conversa('quero perfume masculino', iaRespondendo('Separei o ABM101 para você.', []), []);
  assert.notEqual(comCodigo.model, 'backend-plano-c');
});

test('pedido sem estilo: IA só pergunta, sem prometer → não inventa cards', async () => {
  const texto = 'Você prefere algo mais doce, fresco ou amadeirado?';
  const r = await conversa('quero perfume masculino', iaRespondendo(texto, []), []);
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.replyText, texto);
});

test('conversa que não é pedido de perfume → não mostra cards mesmo com "opções" no texto', async () => {
  const texto = 'Separei as opções de entrega: retirada na loja ou envio pelos Correios.';
  const r = await conversa('qual o prazo de entrega?', iaRespondendo(texto, []), []);
  assert.equal(r.recommendations.length, 0);
});

test('estilo no feminino e no plural é entendido (antes só "fresco", "doce"...)', async () => {
  const { isOlfactoryProfileInquiry } = await import('../src/domain/geminiConsultant.ts');
  for (const t of ['Fresca', 'frescas', 'fresco', 'Doce', 'doces', 'adocicada', 'adocicados', 'amadeirada', 'amadeirados', 'cítrica', 'citricos', 'florais', 'aromática', 'marcantes', 'intensa', 'suaves', 'orientais']) {
    assert.equal(isOlfactoryProfileInquiry(t), true, t);
  }
  for (const t of ['oi', 'qual o prazo de entrega?', 'quanto custa?', 'obrigado']) {
    assert.equal(isOlfactoryProfileInquiry(t), false, t);
  }
});

test('caso de 07/12: "Quais perfumes masculinos mais doces vc tem?" com promessa vazia → 2 masculinos + 1 unissex', async () => {
  const r = await conversa(
    'Quais perfumes masculinos mais doces vc tem?',
    iaRespondendo('Para quem aprecia fragrâncias masculinas mais adocicadas e marcantes, selecionei algumas opções especiais no nosso catálogo.', []),
    []
  );
  assert.deepEqual(r.recommendations.map((p) => p.genderProfile), ['masculino', 'masculino', 'compartilhavel']);
});
