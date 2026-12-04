import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from './catalog';
import { createEmptyProfile } from './consultantEngine';
import { buildCommercialOnlyReply, detectConfidentialInfoAttempt } from './consultantGuard';
import {
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  MAX_RECOMMENDATIONS_PER_TURN,
  buildABSystemInstruction,
  buildChatHistoryFromMessages,
  buildGeminiConversationContents,
  buildPerfumeHintContext,
  isBottleSizeInquiry,
  isFixationInquiry,
  isObjectiveAttributeOnlyQuery,
  isOlfactoryProfileInquiry,
  isPriceInquiry,
  isRecommendationRequest,
  mapGeminiErrorToFriendlyResponse,
  parseAndSanitizeGeminiResponse,
  sanitizeRecommendationReason,
  sanitizeReplyTextInspirations,
  validateChatApiRequest,
} from './geminiConsultant';
import { selectRelevantCatalogSubset } from './realCatalog';

const REAL_AVAILABLE_PRODUCTS: CatalogProduct[] = [
  {
    id: 'ABM023',
    isDemo: false,
    code: 'ABM023',
    name: 'Sauvage',
    referenceBrand: 'Dior',
    subtitle: 'Ref. Dior · Masculino',
    family: 'aromatico',
    familyLabel: 'Aromático Fougère',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: 'Disponível',
    availabilityStatus: 'disponivel',
    isNew: false,
    isArabic: false,
    genderProfile: 'masculino',
    genderLabel: 'Masculino',
    volumes: [{ volumeLabel: '60 ml', price: 92 }],
    image: `${OFFICIAL_CATALOG_URL}imagens/masculinos/ABM023_Sauvage.webp`,
    imageAlt: 'Sauvage',
    description: 'Aromático Fougère.',
    consultantGuidance: 'Inspirado no perfil de Sauvage (Dior).',
    notesText: 'As notas de topo são: Bergamota.',
    pyramid: { top: ['Bergamota'], heart: [], base: [] },
    occasions: ['dia_a_dia', 'trabalho'],
    occasionSummary: 'Rotina · Uso versátil',
    productUrl: OFFICIAL_CATALOG_URL,
  },
  {
    id: 'ABF048',
    isDemo: false,
    code: 'ABF048',
    name: '212 NYC',
    referenceBrand: 'Carolina Herrera',
    subtitle: 'Ref. Carolina Herrera · Feminino',
    family: 'floral',
    familyLabel: 'Floral Amadeirado Almiscarado',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: 'Disponível',
    availabilityStatus: 'disponivel',
    isNew: false,
    isArabic: false,
    genderProfile: 'feminino',
    genderLabel: 'Feminino',
    volumes: [{ volumeLabel: '60 ml', price: null }],
    image: `${OFFICIAL_CATALOG_URL}imagens/femininos/ABF048_212_NYC.webp`,
    imageAlt: '212 NYC',
    description: 'Floral Amadeirado Almiscarado.',
    consultantGuidance: 'Inspirado no perfil de 212 NYC (Carolina Herrera).',
    notesText: 'As notas de topo são: Flor de Laranjeira.',
    pyramid: { top: ['Flor de Laranjeira'], heart: [], base: [] },
    occasions: ['dia_a_dia'],
    occasionSummary: 'Dia elegante',
    productUrl: OFFICIAL_CATALOG_URL,
  },
];

const REAL_UNAVAILABLE_PRODUCTS: CatalogProduct[] = [
  {
    ...REAL_AVAILABLE_PRODUCTS[0],
    id: 'ABM900',
    code: 'ABM900',
    name: 'Perfume Em Falta Teste',
    availability: 'Em Falta',
    availabilityStatus: 'em_falta',
  },
];

test('commercial handoff explains delivery options and keeps other commercial questions on WhatsApp', () => {
  for (const question of [
    'Como faço para retirar meu pedido?',
    'Vocês enviam pelos Correios?',
    'Qual o prazo de entrega?',
  ]) {
    const reply = buildCommercialOnlyReply(question);
    assert.match(reply, /Temos estas opções de entrega:/);
    assert.match(reply, /Retirada no local/);
    assert.match(reply, /Correios ou transportadora/);
    assert.doesNotMatch(reply, /wa\\.me|https?:|\\d{8,}|atendimento humano/i);
  }
  const paymentReply = buildCommercialOnlyReply('Posso pagar por Pix?');
  assert.equal(paymentReply, 'Para tratar disso, entre em contato com nosso atendimento pelo botão WhatsApp aqui da loja.');
  assert.doesNotMatch(paymentReply, /wa\\.me|https?:|\\d{8,}|atendimento humano/i);
});

test('system instruction connects to real catalog, enforces open-ended conversation, Consultar valor, and excludes unavailable items', () => {
  const instruction = buildABSystemInstruction({
    availableProducts: REAL_AVAILABLE_PRODUCTS,
    unavailableProducts: REAL_UNAVAILABLE_PRODUCTS,
  });
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(GEMINI_FALLBACK_MODEL, 'gemini-4-hydrogen');
  assert.match(instruction, /Artesanal Blumenau/);
  assert.match(instruction, /APENAS UMA pergunta por vez/i);
  assert.match(instruction, /múltipla escolha/i);
  assert.match(instruction, /Consultar valor/);
  assert.match(instruction, /PROIBIDO recomendar espontaneamente/);
  assert.match(instruction, /ABM023/);
  assert.match(instruction, /ABF048/);
  assert.match(instruction, /ABM900.*Status REAL: Em Falta/);
  assert.doesNotMatch(instruction, /DEMO_RECOMMENDATION_SLOTS|demo-citrico-fresco/);
});

test('perfume hint context combines fuzzy recognition with real catalog lookups including unavailable status warning', () => {
  const acqua = buildPerfumeHintContext('Gosto do Acqua di Gioo.');
  assert.match(acqua.summary, /Acqua di Giò, da Giorgio Armani/);
  assert.match(acqua.summary, /confirme primeiro/i);

  const malbec = buildPerfumeHintContext('Uso o Malbec');
  assert.match(malbec.summary, /Múltiplas versões/i);
  assert.match(malbec.summary, /NÃO despeje uma lista de múltipla escolha/i);

  const unavailableQuery = buildPerfumeHintContext(
    'Vocês têm o Perfume Em Falta Teste?',
    'welcome',
    null,
    [...REAL_AVAILABLE_PRODUCTS, ...REAL_UNAVAILABLE_PRODUCTS]
  );
  assert.match(unavailableQuery.summary, /ABM900/);
  assert.match(unavailableQuery.summary, /Em Falta/);
  assert.match(unavailableQuery.summary, /NÃO coloque código indisponível/);
});

test('validateChatApiRequest validates input bounds and accepts real catalog product codes in lastRecommendedIds', () => {
  const empty = validateChatApiRequest({ message: '   ' });
  assert.equal(empty.ok, false);

  const tooLong = validateChatApiRequest({ message: 'a'.repeat(2005) });
  assert.equal(tooLong.ok, false);

  const valid = validateChatApiRequest({
    message: 'Quero um perfume fresco',
    history: [{ sender: 'ab', text: 'Olá!' }],
    profile: { ...createEmptyProfile(), preferredFamily: 'citrico' },
    lastRecommendedIds: ['ABM023', 'invalid code with spaces!'],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.data.lastRecommendedIds, ['ABM023']);
    assert.equal(valid.data.profile.preferredFamily, 'citrico');
  }
});

test('parseAndSanitizeGeminiResponse whitelists exclusively available real catalog codes and blocks unavailable or demo IDs', () => {
  const initialProfile = createEmptyProfile();

  // Confirmation step MUST NOT show recommendation cards even if model emits them
  const confirmRaw = JSON.stringify({
    replyText: 'Você está falando do Acqua di Giò, da Giorgio Armani? É esse mesmo?',
    flow: 'similar',
    step: 'similar_confirm_perfume',
    awaitingPerfumeConfirmation: true,
    recommendedSlotIds: ['ABM023'],
  });
  const confirmParsed = parseAndSanitizeGeminiResponse(
    confirmRaw,
    initialProfile,
    'idle',
    'welcome',
    [],
    'Gosto do Acqua di Gioo.',
    REAL_AVAILABLE_PRODUCTS
  );
  assert.equal(confirmParsed.recommendations.length, 0);
  assert.equal(confirmParsed.step, 'similar_confirm_perfume');

  // Confirmed response strips unavailable codes, invented codes, and demo slots; keeps ONLY real available codes
  const recRaw =
    '```json\n' +
    JSON.stringify({
      replyText: 'Separei duas opções reais disponíveis no catálogo da Artesanal Blumenau.',
      flow: 'discover',
      step: 'recommended',
      awaitingPerfumeConfirmation: false,
      recommendedSlotIds: ['ABM900', 'demo-citrico-fresco', 'abm023', 'ABF048'],
      recommendationReasons: [
        { slotId: 'ABM023', reason: 'Frescor aromático marcante para a rotina.' },
        { slotId: 'ABM900', reason: 'Deve ser bloqueado por estar Em Falta.' },
      ],
      profileUpdates: {
        goalLabel: 'Descobrir meu perfume',
        preferredFamily: 'aromatico',
      },
    }) +
    '\n```';

  const recParsed = parseAndSanitizeGeminiResponse(
    recRaw,
    initialProfile,
    'discover',
    'discover_intensity',
    [],
    null,
    [...REAL_AVAILABLE_PRODUCTS, ...REAL_UNAVAILABLE_PRODUCTS]
  );
  assert.deepEqual(
    recParsed.recommendations.map((r) => r.id),
    ['ABM023', 'ABF048']
  );
  assert.equal(recParsed.recommendations.every((r) => r.isDemo === false), true);
  assert.equal(recParsed.recommendationReasons['ABM900'], undefined);
  assert.equal(
    recParsed.recommendationReasons['ABM023'],
    'Frescor aromático marcante para a rotina.'
  );
});

test('buildGeminiConversationContents normalizes role alternation, trims history, merges consecutive roles, and attaches context', () => {
  const longHistory = Array.from({ length: 12 }, (_, idx) => ({
    sender: (idx % 2 === 0 ? 'ab' : 'visitor') as 'ab' | 'visitor',
    text: `Mensagem ${idx + 1}`,
  }));
  const contents = buildGeminiConversationContents(
    {
      message: 'Gosto do Acqua di Gioo.',
      history: longHistory,
      profile: createEmptyProfile(),
      flow: 'idle',
      step: 'welcome',
    },
    '[Pista] Acqua di Giò'
  );
  assert.equal(contents[0].role, 'user');
  assert.equal(contents[0].parts[0].text, 'Mensagem 6');
  assert.equal(contents[contents.length - 1].role, 'user');
  for (let i = 1; i < contents.length; i += 1) {
    assert.notEqual(contents[i].role, contents[i - 1].role);
  }

  const cleanedHistory = buildChatHistoryFromMessages([
    { id: 'ab-welcome', sender: 'ab', text: 'Olá!', timestamp: '10:00' },
    { id: 'visitor-1', sender: 'visitor', text: 'Oi', timestamp: '10:01' },
    { id: 'ab-error-2', sender: 'ab', text: 'Indisponível', timestamp: '10:01' },
  ]);
  assert.equal(cleanedHistory.length, 2);
  assert.equal(cleanedHistory.some((m) => m.text === 'Indisponível'), false);
});

test('mapGeminiErrorToFriendlyResponse differentiates minute 429, daily quota exhaustion, and technical errors without leaking secrets', () => {
  const catalogErr = Object.assign(new Error('CATALOG_UNAVAILABLE'), { code: 'CATALOG_UNAVAILABLE' });
  const catalogMapped = mapGeminiErrorToFriendlyResponse(catalogErr);
  assert.equal(catalogMapped.status, 503);
  assert.equal(catalogMapped.body.code, 'CATALOG_UNAVAILABLE');
  assert.equal(catalogMapped.body.showWhatsAppCta, true);

  const missingKeyErr = Object.assign(new Error('API_KEY_MISSING'), { code: 'API_KEY_MISSING' });
  const missingMapped = mapGeminiErrorToFriendlyResponse(missingKeyErr);
  assert.equal(missingMapped.status, 503);
  assert.equal(missingMapped.body.code, 'API_KEY_MISSING');
  assert.doesNotMatch(missingMapped.body.error, /GEMINI_API_KEY/i);

  // Case A: Temporary per-minute 429 rate limit
  const minuteRateLimitMapped = mapGeminiErrorToFriendlyResponse({
    status: 429,
    message: 'RESOURCE_EXHAUSTED: Quota exceeded for requests per minute (RPM)',
  });
  assert.equal(minuteRateLimitMapped.status, 429);
  assert.equal(minuteRateLimitMapped.body.code, 'RATE_LIMITED_MINUTE');
  assert.ok((minuteRateLimitMapped.body.retryAfterSeconds ?? 0) >= 10);
  assert.equal(minuteRateLimitMapped.body.showWhatsAppCta, true);
  assert.doesNotMatch(minuteRateLimitMapped.body.error, /cota diária/i);

  // Case B: Confirmed daily quota exhaustion (RPD)
  const dailyQuotaMapped = mapGeminiErrorToFriendlyResponse({
    status: 429,
    message: 'RESOURCE_EXHAUSTED: GenerateRequestsPerDayPerProjectPerModel-FreeTier exceeded',
  });
  assert.equal(dailyQuotaMapped.status, 429);
  assert.equal(dailyQuotaMapped.body.code, 'DAILY_QUOTA_EXHAUSTED');
  assert.equal(dailyQuotaMapped.body.retryAfterSeconds, undefined);
  assert.equal(dailyQuotaMapped.body.showWhatsAppCta, true);
  assert.match(dailyQuotaMapped.body.error, /limite diário/i);
  assert.doesNotMatch(dailyQuotaMapped.body.error, /alguns segundos|poucos segundos/i);

  // Case C: Technical failure / timeout
  const techErr = Object.assign(new Error('Service Unavailable'), { status: 503 });
  const techMapped = mapGeminiErrorToFriendlyResponse(techErr);
  assert.equal(techMapped.status, 503);
  assert.equal(techMapped.body.code, 'UPSTREAM_UNAVAILABLE');
  assert.equal(techMapped.body.showWhatsAppCta, true);
  assert.doesNotMatch(techMapped.body.error, /limite diário|cota diária/i);
});

test('parseAndSanitizeGeminiResponse supports up to 3 ordered recommendations, accumulates lastRecommendedIds, allows inspiration disclosure, and blocks confidential leaks', () => {
  assert.equal(MAX_RECOMMENDATIONS_PER_TURN, 3);

  const extraProducts: CatalogProduct[] = [
    ...REAL_AVAILABLE_PRODUCTS,
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM060',
      code: 'ABM060',
      name: 'Acqua di Giò Parfum',
      inspirationName: 'Acqua di Giò Parfum',
      referenceBrand: 'Giorgio Armani',
      familyLabel: 'Cítrico Aromático',
      notesText: 'As notas de topo são: Bergamota e Notas Marinhas.',
    },
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM072',
      code: 'ABM072',
      name: 'Bleu de Chanel',
      inspirationName: 'Bleu de Chanel',
      referenceBrand: 'Chanel',
      familyLabel: 'Amadeirado Aromático',
      notesText: 'As notas de topo são: Toranja e Hortelã.',
    },
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM088',
      code: 'ABM088',
      name: 'Allure Homme Sport',
      inspirationName: 'Allure Homme Sport',
      referenceBrand: 'Chanel',
      familyLabel: 'Cítrico Fresco',
      notesText: 'As notas de topo são: Laranja e Notas Marinhas.',
    },
  ];

  // Caps at 3 while preserving ranking order & accumulates previous lastRecommendedIds
  const rawFive = JSON.stringify({
    replyText:
      'O ABM060 (inspirado em Acqua di Giò Parfum) abre nossa seleção. Também destaquei ABM072, ABM023 e ABM088.',
    flow: 'discover',
    step: 'recommended',
    awaitingPerfumeConfirmation: false,
    recommendedSlotIds: ['ABM060', 'ABM072', 'ABM023', 'ABM088', 'ABF048'],
    recommendationReasons: [
      {
        slotId: 'ABM060',
        reason: 'Frescor cítrico limpo com notas marinhas para o trabalho.',
      },
      {
        slotId: 'ABM072',
        reason: 'Equilíbrio amadeirado aromático elegante para o escritório.',
      },
    ],
  });

  const parsed = parseAndSanitizeGeminiResponse(
    rawFive,
    createEmptyProfile(),
    'discover',
    'recommended',
    ['ABF048'],
    null,
    extraProducts,
    'gemini-3.1-flash-lite',
    'Quero um perfume masculino fresco e elegante para o trabalho.'
  );

  // Ordered top 3 only
  assert.deepEqual(
    parsed.recommendations.map((p) => p.code),
    ['ABM060', 'ABM072', 'ABM023']
  );

  // Accumulates prior + new recommended codes so follow-ups do not repeat
  assert.deepEqual(parsed.lastRecommendedIds, [
    'ABF048',
    'ABM060',
    'ABM072',
    'ABM023',
  ]);

  // Inspiration name is now ALLOWED when present (Section 2 rule)
  assert.match(parsed.replyText, /Acqua di Giò Parfum/i);
  assert.equal(
    parsed.recommendationReasons['ABM072'],
    'Equilíbrio amadeirado aromático elegante para o escritório.'
  );

  // Direct sanitizer preserves legitimate inspiration mentions...
  const inspirationReply =
    'O ABM072 é um contratipo inspirado em Bleu de Chanel, com perfil amadeirado aromático.';
  assert.match(
    sanitizeReplyTextInspirations(inspirationReply, extraProducts, 'O ABM072 é inspirado em qual perfume?'),
    /Bleu de Chanel/i
  );

  // ...while STILL blocking confidential internal info leaks (supplier, percentages, maceration)
  const leakedReply =
    'Nosso fornecedor se chama LabX e usamos 22% de essência com maceração de 15 dias.';
  const sanitizedLeak = sanitizeReplyTextInspirations(leakedReply, extraProducts, 'Como é feito?');
  assert.doesNotMatch(sanitizedLeak, /LabX|22%|15 dias/i);
  assert.match(sanitizedLeak, /informações internas da Artesanal Blumenau/i);

  const leakedReason = sanitizeRecommendationReason(
    'Feito com 25% de essência comprada da empresa secreta.',
    extraProducts[3]
  );
  assert.doesNotMatch(leakedReason, /25%/i);
  assert.match(leakedReason, /Amadeirado Aromático/i);

  // Server-side non-repetition guard blocks previously shown codes on follow-up requests
  const repeatedFollowUp = parseAndSanitizeGeminiResponse(
    JSON.stringify({
      replyText: 'Aqui estão mais sugestões.',
      flow: 'discover',
      step: 'recommended',
      awaitingPerfumeConfirmation: false,
      recommendedSlotIds: ['ABM060', 'ABM072', 'ABM088'],
    }),
    createEmptyProfile(),
    'discover',
    'recommended',
    ['ABM060', 'ABM072'],
    null,
    extraProducts,
    'gemini-3.1-flash-lite',
    'Pode me mostrar mais opções?'
  );
  assert.deepEqual(
    repeatedFollowUp.recommendations.map((p) => p.code),
    ['ABM088']
  );
});

test('Proposal B: dynamic subset keeps the 195-item catalog context within a 24k-character safety budget while preserving all rules and reference hints', () => {
  // Construct 189 available + 6 unavailable realistic products
  const largeAvailable: CatalogProduct[] = Array.from({ length: 189 }, (_, i) => ({
    ...REAL_AVAILABLE_PRODUCTS[i % 2],
    id: i % 2 === 0 ? `ABM${String(100 + i)}` : `ABF${String(100 + i)}`,
    code: i % 2 === 0 ? `ABM${String(100 + i)}` : `ABF${String(100 + i)}`,
    name: `Inspiracao Catalogo ${i + 1}`,
    inspirationName: `Inspiracao Catalogo ${i + 1}`,
    notesText:
      i % 2 === 0
        ? 'As notas de topo são: Bergamota, Limão e Toranja. As notas de coração são: Sálvia e Lavanda. As notas de fundo são: Cedro e Vetiver.'
        : 'As notas de topo são: Peônia, Pera e Lichia. As notas de coração são: Rosa e Jasmim. As notas de fundo são: Almíscar Branco e Sândalo.',
    pyramid:
      i % 2 === 0
        ? { top: ['Bergamota', 'Limão', 'Toranja'], heart: ['Sálvia', 'Lavanda'], base: ['Cedro', 'Vetiver'] }
        : { top: ['Peônia', 'Pera', 'Lichia'], heart: ['Rosa', 'Jasmim'], base: ['Almíscar Branco', 'Sândalo'] },
  }));
  const largeUnavailable: CatalogProduct[] = Array.from({ length: 6 }, (_, i) => ({
    ...REAL_UNAVAILABLE_PRODUCTS[0],
    id: `ABX00${i + 1}`,
    code: `ABX00${i + 1}`,
    name: `Indisponivel ${i + 1}`,
    inspirationName: `Indisponivel ${i + 1}`,
  }));

  const fullInstruction = buildABSystemInstruction({
    availableProducts: largeAvailable,
    unavailableProducts: largeUnavailable,
  });

  const subset = selectRelevantCatalogSubset(
    {
      products: [...largeAvailable, ...largeUnavailable],
      availableProducts: largeAvailable,
      unavailableProducts: largeUnavailable,
    },
    { message: 'Quero um perfume cítrico amadeirado masculino', maxAvailable: 10 }
  );
  const reducedInstruction = buildABSystemInstruction(subset);

  // The 24k-character ceiling is a CI regression guard, not a Gemini API context limit.
  assert.ok(fullInstruction.length > 45_000, `Expected full prompt > 45k, got ${fullInstruction.length}`);
  assert.ok(
    reducedInstruction.length >= 12_500 && reducedInstruction.length <= 24_000,
    `Expected reduced prompt in target range, got ${reducedInstruction.length}`
  );

  // Verify ALL critical rules remain 100% preserved in the reduced instruction
  assert.match(reducedInstruction, /PROTEÇÃO DAS INFORMAÇÕES INTERNAS E CONFIDENCIAIS/);
  assert.match(reducedInstruction, /INFORMAÇÕES SOBRE A INSPIRAÇÃO DOS PERFUMES/);
  assert.match(reducedInstruction, /ENCAMINHAMENTO DE ASSUNTOS COMERCIAIS/);
  assert.match(reducedInstruction, /botão clicável de WhatsApp/);
  assert.match(reducedInstruction, /NUNCA escreva, copie ou exponha o número de telefone nem a URL wa\.me/);
  assert.match(reducedInstruction, /ATÉ 3 PRODUTOS/);
  assert.match(reducedInstruction, /Consultar valor/);
  assert.match(reducedInstruction, /NUNCA invente códigos, notas, famílias ou preços fora desta lista/);
  assert.match(reducedInstruction, /10 itens mais relevantes selecionados de 189 disponíveis/);
  assert.match(reducedInstruction, /PERFUMES INDISPONÍVEIS NO MOMENTO/);

  // Verify buildPerfumeHintContext exposes matchedReferenceSummary for absent commercial fragrances
  const hint = buildPerfumeHintContext(
    'Quero algo parecido com Acqua di Gioo',
    'welcome',
    null,
    [...largeAvailable, ...largeUnavailable]
  );
  assert.ok(hint.matchedReferenceSummary && /Acqua di Giò/i.test(hint.matchedReferenceSummary));
});

test('Improvements 1, 2 & 3: system instruction and hints enforce individual bottle sizes, didactic fixation explanation, and individualized fixation basis without fixed family tables', () => {
  const catalogWithVariants: CatalogProduct[] = [
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM039',
      code: 'ABM039',
      name: 'Sauvage',
      inspirationName: 'Sauvage',
      volumes: [
        { volumeLabel: '60 ml', price: 92 },
        { volumeLabel: '100 ml', price: 150 },
      ],
      notesText:
        'As notas de topo são: Bergamota da Calábria e Pimenta. As notas de coração são: Lavanda e Gerânio. As notas de fundo são: Ambroxan e Cedro.',
      pyramid: {
        top: ['Bergamota da Calábria', 'Pimenta'],
        heart: ['Lavanda', 'Gerânio'],
        base: ['Ambroxan', 'Cedro'],
      },
    },
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM060',
      code: 'ABM060',
      name: 'Acqua di Giò',
      inspirationName: 'Acqua di Giò',
      volumes: [{ volumeLabel: '60 ml', price: 92 }],
      notesText:
        'As notas de topo são: Lima e Limão. As notas de coração são: Notas Oceânicas. As notas de fundo são: Cedro e Almíscar.',
      pyramid: {
        top: ['Lima', 'Limão'],
        heart: ['Notas Oceânicas'],
        base: ['Cedro', 'Almíscar'],
      },
    },
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM068',
      code: 'ABM068',
      name: 'Aqva Pour Homme',
      inspirationName: 'Aqva Pour Homme',
      familyLabel: 'Amadeirado Aquático',
      volumes: [{ volumeLabel: '60 ml', price: 92 }],
      notesText: 'Amadeirado Aquático',
      pyramid: null,
    },
  ];

  // 1. Prompt enforces individual bottle sizes, didactic fixation factors, follow-up question, and forbids fixed family duration tables
  const instruction = buildABSystemInstruction({
    availableProducts: catalogWithVariants,
    unavailableProducts: [],
    catalogVolumeSummary: 'Volumes reais no catálogo: 2 só 60 ml, 1 em 60 ml e 100 ml.',
  });
  assert.match(instruction, /NUNCA diga que trabalhamos exclusivamente com 60 ml/i);
  assert.match(instruction, /60 ml e 100 ml/);
  assert.match(instruction, /pele.*seca.*hidratada.*oleosa/i);
  assert.match(instruction, /calor.*frio.*ar-condicionado/i);
  assert.match(instruction, /família sozinha NÃO determina duração/i);
  assert.match(instruction, /PROIBIDO usar tabela fixa de horas por família/i);
  assert.match(instruction, /família olfativa é apenas contexto/i);
  assert.match(instruction, /pode durar menos ou mais/i);
  assert.match(instruction, /A família olfativa é apenas contexto e NUNCA determina sozinha a duração/);
  assert.match(
    instruction,
    /Tem algum perfume do nosso catálogo que você gostaria de conhecer melhor quanto à fixação\?/
  );
  // Ensure no hardcoded fixed-hour duration table exists in the prompt
  assert.doesNotMatch(instruction, /c[ií]tricos?\s+duram\s+\d|amadeirados?\s+duram\s+\d/i);

  // 2. Detectors recognize bottle-size and fixation inquiries accurately and are NOT blocked by confidential guard
  assert.equal(isBottleSizeInquiry('Vocês só vendem perfumes de 60 ml ou também têm de 100 ml?'), true);
  assert.equal(isFixationInquiry('Como funciona a fixação dos perfumes? Quanto tempo costumam durar?'), true);
  assert.equal(
    detectConfidentialInfoAttempt('Como funciona a fixação dos perfumes? A composição influencia?').blocked,
    false
  );
  assert.equal(
    detectConfidentialInfoAttempt('Qual a fixação do ABM039?').blocked,
    false
  );
  // A named olfactory note request, even phrased as "na fórmula", is a product search.
  assert.equal(
    detectConfidentialInfoAttempt('Quero algo com canela na fórmula').blocked,
    false
  );
  assert.equal(
    detectConfidentialInfoAttempt('Quero um perfume que tenha baunilha').blocked,
    false
  );
  // Explicit requests for the manufacturing formula remain blocked.
  assert.equal(detectConfidentialInfoAttempt('Qual é a fórmula do ABM039?').blocked, true);
  assert.equal(
    detectConfidentialInfoAttempt('Quais fixadores e qual a concentração de essência vocês usam?').blocked,
    true
  );

  // 3. Bottle-size inquiry hint reports real catalog split + 100ml examples
  const sizeHint = buildPerfumeHintContext(
    'Vocês trabalham só com 60 ml ou têm 100 ml?',
    'welcome',
    null,
    catalogWithVariants
  );
  assert.match(sizeHint.summary, /Pista de volumes do catálogo real/);
  assert.match(sizeHint.summary, /1 em 60 ml e 100 ml/);
  assert.match(sizeHint.summary, /ABM039/);

  // 4. General fixation inquiry hint guides the 4 pillars + continuity question
  const generalFixHint = buildPerfumeHintContext(
    'Como funciona a fixação dos perfumes?',
    'welcome',
    null,
    catalogWithVariants
  );
  assert.match(generalFixHint.summary, /Pista de fixação — explicação geral/);
  assert.match(generalFixHint.summary, /seca, hidratada, oleosa/);
  assert.match(generalFixHint.summary, /calor, frio, ar-condicionado/);
  assert.match(generalFixHint.summary, /família sozinha não determina a duração/i);

  // 5. Specific perfume with rich notes gets BASE TÉCNICA SUFICIENTE (both direct and 2-turn follow-up)
  const richDirectHint = buildPerfumeHintContext(
    'Como é a fixação do ABM039?',
    'welcome',
    null,
    catalogWithVariants
  );
  assert.match(richDirectHint.summary, /Pista de fixação — perfume específico/);
  assert.match(richDirectHint.summary, /ABM039.*BASE TÉCNICA SUFICIENTE/);
  assert.match(richDirectHint.summary, /60 ml: R\$\s*92,00 · 100 ml: R\$\s*150,00/);

  const richFollowUpHint = buildPerfumeHintContext(
    'Quero saber sobre o ABM039',
    'welcome',
    null,
    catalogWithVariants,
    [],
    [
      { sender: 'visitor', text: 'Como funciona a fixação dos perfumes?' },
      {
        sender: 'ab',
        text: 'A fixação varia conforme pele, clima e estrutura. Tem algum perfume do nosso catálogo que você gostaria de conhecer melhor quanto à fixação?',
      },
    ]
  );
  assert.match(richFollowUpHint.summary, /Pista de fixação — perfume específico/);
  assert.match(richFollowUpHint.summary, /ABM039.*BASE TÉCNICA SUFICIENTE/);

  const pronounFollowUpHint = buildPerfumeHintContext(
    'E a fixação dele?',
    'welcome',
    null,
    [
      {
        ...catalogWithVariants[0],
        id: 'ABM083',
        code: 'ABM083',
        name: 'Althair',
        inspirationName: 'Althair',
        familyLabel: 'Oriental Baunilha',
        notesText:
          'As notas de topo são: Canela e Cardamomo. As notas de coração são: Baunilha e Pralinê. As notas de fundo são: Madeira Guaiac e Almíscar.',
        pyramid: {
          top: ['Canela', 'Cardamomo'],
          heart: ['Baunilha', 'Pralinê'],
          base: ['Madeira Guaiac', 'Almíscar'],
        },
      },
    ],
    [],
    [
      { sender: 'visitor', text: 'Quero conhecer o Althair.' },
      { sender: 'ab', text: 'Temos o ABM083, inspirado no Althair, com perfil oriental baunilha.' },
    ]
  );
  assert.match(pronounFollowUpHint.summary, /Pista de fixação — perfume específico/);
  assert.match(pronounFollowUpHint.summary, /ABM083.*BASE TÉCNICA SUFICIENTE/);
  assert.doesNotMatch(pronounFollowUpHint.summary, /Pista de fixação — explicação geral/);

  // 6. Specific perfume with generic/insufficient notes gets DADOS TÉCNICOS INSUFICIENTES
  const insufficientHint = buildPerfumeHintContext(
    'Quantas horas fixa o ABM068?',
    'welcome',
    null,
    catalogWithVariants
  );
  assert.match(insufficientHint.summary, /Pista de fixação — perfume específico/);
  assert.match(insufficientHint.summary, /ABM068.*DADOS TÉCNICOS INSUFICIENTES/);
  assert.match(insufficientHint.summary, /NÃO invente faixa de horas/);
});

test('Objectivity rule: volume or price inquiries stay strictly scoped and never inject fixation, olfactory notes, or unsolicited recommendations — even after a prior fixation turn', () => {
  const catalogWithVariants: CatalogProduct[] = [
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM039',
      code: 'ABM039',
      name: 'Invictus',
      inspirationName: 'Invictus',
      volumes: [
        { volumeLabel: '60 ml', price: 92 },
        { volumeLabel: '100 ml', price: 150 },
      ],
      notesText:
        'As notas de topo são: Notas Oceânicas, Toranja e Mandarina. As notas de coração são: Louro e Jasmim. As notas de fundo são: Âmbar Cinzento e Madeira Guaiac.',
      pyramid: {
        top: ['Notas Oceânicas', 'Toranja', 'Mandarina'],
        heart: ['Louro', 'Jasmim'],
        base: ['Âmbar Cinzento', 'Madeira Guaiac'],
      },
    },
    {
      ...REAL_AVAILABLE_PRODUCTS[0],
      id: 'ABM060',
      code: 'ABM060',
      name: 'Light Blue Pour Homme',
      inspirationName: 'Light Blue Pour Homme',
      familyLabel: 'Cítrico Aromático',
      volumes: [{ volumeLabel: '60 ml', price: 92 }],
      notesText:
        'As notas de topo são: Toranja, Bergamota e Mandarina. As notas de coração são: Pimenta e Alecrim. As notas de fundo são: Almíscar e Incenso.',
      pyramid: {
        top: ['Toranja', 'Bergamota', 'Mandarina'],
        heart: ['Pimenta', 'Alecrim'],
        base: ['Almíscar', 'Incenso'],
      },
    },
  ];

  // 1. Prompt explicitly instructs answering ONLY what was asked for volume, price, fixation, and scent
  const instruction = buildABSystemInstruction({
    availableProducts: catalogWithVariants,
    unavailableProducts: [],
  });
  assert.match(instruction, /OBJETIVIDADE — RESPONDA SOMENTE AO QUE FOI PERGUNTADO/);
  assert.match(instruction, /CÓDIGO AB \+ NOME COMERCIAL/);
  assert.match(instruction, /Nunca mostre apenas o código quando o nome comercial estiver disponível/);
  assert.match(instruction, /apresente AMBAS com código AB \+ nome comercial/);
  assert.match(instruction, /Não omita a primeira variante nem destaque apenas uma/);
  assert.match(instruction, /Não\. O ABM060 está disponível somente em 60 ml, por R\$ 92,00\./);
  assert.match(instruction, /Temos o ABM039 em 60 ml por R\$ 92,00 e em 100 ml por R\$ 150,00\./);
  assert.match(instruction, /NÃO acrescente notas, família olfativa, fixação ou sugestões/i);
  assert.match(instruction, /Não ofereça outros perfumes automaticamente após pergunta objetiva/i);

  // 2. Pure intent classifiers distinguish volume-only, price-only, fixation, scent, and multi-intent queries
  assert.equal(isObjectiveAttributeOnlyQuery('ABM060 vc tem em 100ml?'), true);
  assert.equal(isObjectiveAttributeOnlyQuery('Quanto custa o ABM039?'), true);
  assert.equal(isPriceInquiry('Quanto custa o ABM039?'), true);
  assert.equal(isOlfactoryProfileInquiry('Como é o cheiro do ABM060?'), true);
  assert.equal(isObjectiveAttributeOnlyQuery('Como é o cheiro do ABM060?'), false);
  assert.equal(isObjectiveAttributeOnlyQuery('ABM060 tem em 100ml e qual a fixação dele?'), false);
  assert.equal(isRecommendationRequest('Me indique outros perfumes parecidos em 100 ml'), true);
  assert.equal(isRecommendationRequest('quero perfumes doces e amadeirados masculinos'), true);
  assert.equal(isRecommendationRequest('quero perfume doce e amadeirado masculino'), true);
  assert.equal(isRecommendationRequest('gostaria de perfume masculino doce'), true);
  assert.equal(isRecommendationRequest('gostaria de um perfume masculino doce'), true);
  assert.equal(isRecommendationRequest('queropp perfume masculino doce'), true);
  assert.equal(isRecommendationRequest('Tem algum perfume masculino com perfil aquático ou marinho?'), true);
  assert.equal(isOlfactoryProfileInquiry('Tem algum perfume masculino com perfil aquático ou marinho?'), true);
  assert.equal(isOlfactoryProfileInquiry('Quero algo com acorde oceânico'), true);
  assert.equal(isRecommendationRequest('Explique o que é um perfume amadeirado'), false);
  assert.equal(isObjectiveAttributeOnlyQuery('Me indique outros perfumes parecidos em 100 ml'), false);

  // 3. Volume question "ABM060 vc tem em 100ml?" right after a fixation discussion MUST NOT inject fixation or olfactory suggestions
  const priorFixationHistory = [
    { sender: 'visitor' as const, text: 'Como funciona a fixação dos perfumes?' },
    {
      sender: 'ab' as const,
      text: 'A fixação varia conforme pele, clima e estrutura. Tem algum perfume do nosso catálogo que você gostaria de conhecer melhor quanto à fixação?',
    },
  ];
  const volumeHintAfterFixation = buildPerfumeHintContext(
    'ABM060 vc tem em 100ml?',
    'welcome',
    null,
    catalogWithVariants,
    [],
    priorFixationHistory
  );
  assert.match(volumeHintAfterFixation.summary, /\[Pista de objetividade\]/);
  assert.match(volumeHintAfterFixation.summary, /NÃO acrescente família olfativa, notas, fixação, sugestões/);
  assert.match(volumeHintAfterFixation.summary, /ABM060.*só 60 ml: R\$\s*92,00/);
  assert.doesNotMatch(volumeHintAfterFixation.summary, /\[Pista de fixação/);
  assert.doesNotMatch(volumeHintAfterFixation.summary, /\[Pista olfativa interna\]/);
  assert.doesNotMatch(volumeHintAfterFixation.summary, /Exemplos com 60 ml e 100 ml/);

  // 4. Price-only question "Quanto custa o ABM039?" also stays strictly scoped without fixation or suggestions
  const priceHint = buildPerfumeHintContext(
    'Quanto custa o ABM039?',
    'welcome',
    null,
    catalogWithVariants,
    [],
    priorFixationHistory
  );
  assert.match(priceHint.summary, /\[Pista de objetividade\]/);
  assert.match(priceHint.summary, /ABM039.*60 ml: R\$\s*92,00 · 100 ml: R\$\s*150,00/);
  assert.doesNotMatch(priceHint.summary, /\[Pista de fixação/);
  assert.doesNotMatch(priceHint.summary, /\[Pista olfativa interna\]/);

  // 5. Combined multi-question ("ABM060 tem em 100ml e qual a fixação?") DOES allow fixation analysis so both questions get answered
  const multiQuestionHint = buildPerfumeHintContext(
    'ABM060 tem em 100ml e qual a fixação dele?',
    'welcome',
    null,
    catalogWithVariants
  );
  assert.match(multiQuestionHint.summary, /\[Pista de fixação — perfume específico\]/);
  assert.doesNotMatch(multiQuestionHint.summary, /\[Pista de objetividade\]/);

  // 6. Specific scent description ("Como é o cheiro do ABM060?") does NOT trigger unsolicited recommendations or fixation leak
  const scentHint = buildPerfumeHintContext(
    'Como é o cheiro do ABM060?',
    'welcome',
    null,
    catalogWithVariants,
    [],
    priorFixationHistory
  );
  assert.match(scentHint.summary, /ABM060/);
  assert.doesNotMatch(scentHint.summary, /\[Pista de fixação/);
  assert.doesNotMatch(scentHint.summary, /\[Pista olfativa interna\]/);
});

test('remove marcas de negrito (**) e crases do texto dos cards e da resposta, sem apagar o conteúdo', () => {
  const product = { id: 'ABM085', code: 'ABM085', name: 'ABM085', genderProfile: 'masculino', familyLabel: 'Cítrico Aromático', notesText: 'Cidra' } as unknown as CatalogProduct;
  const reason = sanitizeRecommendationReason('O **ABM085 — Imagination** é um cítrico aromático com `toque` sofisticado.', product);
  assert.equal(reason, 'O ABM085 — Imagination é um cítrico aromático com toque sofisticado.');
  assert.doesNotMatch(reason, /\*|`/);

  const reply = sanitizeReplyTextInspirations('Veja o **ABM060** e o __ABU011__.', []);
  assert.equal(reply, 'Veja o ABM060 e o ABU011.');
});
