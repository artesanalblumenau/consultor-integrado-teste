import test from 'node:test';
import assert from 'node:assert/strict';
import { type CatalogProduct, OFFICIAL_CATALOG_URL } from '../src/domain/catalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { GENDER_CLARIFICATION_TEXT } from './genderClarification.ts';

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

test('fluxo completo: sem gênero no pedido, o consultor pergunta antes de mostrar cards (sem chamar o Gemini)', async () => {
  let geminiCalls = 0;
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'quero perfume citrico', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: async () => { geminiCalls += 1; return '{}'; } }
  );
  assert.equal(geminiCalls, 0);
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.model, 'backend-gender-clarification');
  assert.match(result.replyText, /masculinos, femininos ou unissex/);
  assert.match(result.replyText, /em aberto/);
});

async function answerQuestion(answer: string, ids: string[]) {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(
    {
      message: answer,
      history: [
        { sender: 'visitor', text: 'quero perfume doce' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    { callModel: geminiAnswering(ids) }
  );
}

test('fluxo completo: cliente responde "masculino" -> cards 2 masculinos + 1 unissex', async () => {
  const result = await answerQuestion('masculino', ['ABM101', 'ABM102', 'ABM103']);
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
});

test('fluxo completo: cliente responde "feminino" -> cards 2 femininos + 1 unissex', async () => {
  const result = await answerQuestion('feminino', ['ABF201', 'ABF202', 'ABF203']);
  assert.deepEqual(genders(result), ['feminino', 'feminino', 'compartilhavel']);
});

test('fluxo completo: cliente responde "unissex" -> 3 unissex', async () => {
  const result = await answerQuestion('unissex', ['ABU301', 'ABM101', 'ABF201']);
  assert.deepEqual(genders(result), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
});

test('fluxo completo: cliente responde "em aberto" -> cards do Gemini sem filtro de gênero, e não pergunta de novo', async () => {
  const result = await answerQuestion('pode deixar em aberto', ['ABF201', 'ABM101', 'ABU301']);
  assert.notEqual(result.model, 'backend-gender-clarification');
  assert.deepEqual(result.recommendations.map((item) => item.id), ['ABF201', 'ABM101', 'ABU301']);
});

test('"em aberto": o Gemini recebe o pedido original junto com o aviso de gênero em aberto (para não perguntar de novo)', async () => {
  for (const answer of ['deixe em aberto', 'pode deixar em aberto', 'tanto faz']) {
    resetFallbackDailyQuotaCooldown();
    let sentToModel = '';
    await generateABConsultantReply(
      {
        message: answer,
        history: [
          { sender: 'visitor', text: 'quero perfume cítrico' },
          { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
        ],
        profile: createEmptyProfile(),
      },
      SNAPSHOT,
      {
        callModel: async (_model, _instruction, contents) => {
          sentToModel = JSON.stringify(contents);
          return JSON.stringify({ replyText: 'Separei opções para você.', recommendedSlotIds: ['ABF201', 'ABM101', 'ABU301'], awaitingPerfumeConfirmation: false });
        },
      }
    );
    assert.match(sentToModel, /quero perfume cítrico/, answer);
    assert.match(sentToModel, /gênero em aberto/, answer);
  }
});

test('"em aberto" depois de uma segunda pergunta de gênero: retoma o pedido original, não a resposta anterior', async () => {
  resetFallbackDailyQuotaCooldown();
  let sentToModel = '';
  await generateABConsultantReply(
    {
      message: 'em aberto',
      history: [
        { sender: 'visitor', text: 'quero perfume cítrico' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
        { sender: 'visitor', text: 'deixe em aberto' },
        { sender: 'ab', text: 'Entendido. Para eu buscar as melhores opções cítricas, prefere um perfume masculino, feminino ou unissex?' },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    {
      callModel: async (_model, _instruction, contents) => {
        sentToModel = JSON.stringify(contents.at(-1));
        return JSON.stringify({ replyText: 'Separei opções para você.', recommendedSlotIds: ['ABF201', 'ABM101', 'ABU301'], awaitingPerfumeConfirmation: false });
      },
    }
  );
  assert.match(sentToModel, /quero perfume cítrico/);
  assert.match(sentToModel, /gênero em aberto/);
});

test('respostas de gênero escritas com erro são entendidas como a palavra certa', async () => {
  const femenino = await answerQuestion('femenino', ['ABF201', 'ABF202', 'ABF203']);
  assert.deepEqual(genders(femenino), ['feminino', 'feminino', 'compartilhavel']);
  const masculimo = await answerQuestion('masculimo', ['ABM101', 'ABM102', 'ABM103']);
  assert.deepEqual(genders(masculimo), ['masculino', 'masculino', 'compartilhavel']);
  const unisex = await answerQuestion('unisex', ['ABU301', 'ABM101', 'ABF201']);
  assert.deepEqual(genders(unisex), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
  const aberto = await answerQuestion('deixa em abeto', ['ABF201', 'ABM101', 'ABU301']);
  assert.notEqual(aberto.model, 'backend-gender-clarification');
  assert.deepEqual(aberto.recommendations.map((item) => item.id), ['ABF201', 'ABM101', 'ABU301']);
});

test('pedido com "perfume" escrito errado: pergunta o gênero como no pedido escrito certo', async () => {
  const result = await ask('quero eprfume citrico', ['ABM101']);
  assert.equal(result.model, 'backend-gender-clarification');
});

test('pedido com "perfume" escrito errado depois de cards já mostrados: o Gemini escolhe e os cards aparecem', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'quero eprfume citrico',
      history: [
        { sender: 'visitor', text: 'quero perfume citrico' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
        { sender: 'visitor', text: 'em aberto' },
        { sender: 'ab', text: 'Separei 3 opções que combinam com o que você procura.' },
      ],
      profile: createEmptyProfile(),
      lastRecommendedIds: ['ABM104', 'ABF203', 'ABU303'],
    },
    SNAPSHOT,
    { callModel: geminiAnswering(['ABF201', 'ABM101', 'ABU301']) }
  );
  assert.deepEqual(result.recommendations.map((item) => item.id), ['ABF201', 'ABM101', 'ABU301']);
});

test('fluxo completo: com gênero já dito no pedido, não pergunta', async () => {
  const result = await ask('quero perfume doce masculino', ['ABM101', 'ABM102', 'ABU301']);
  assert.notEqual(result.model, 'backend-gender-clarification');
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
});

test('fluxo completo: já pediu gênero uma vez e o cliente mudou de assunto -> não pergunta de novo', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'quero outro perfume citrico',
      history: [
        { sender: 'visitor', text: 'quero perfume citrico' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
        { sender: 'visitor', text: 'como faço para pagar?' },
        { sender: 'ab', text: 'Para tratar disso, fale com o atendimento.' },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    { callModel: geminiAnswering(['ABM101']) }
  );
  assert.notEqual(result.model, 'backend-gender-clarification');
});

test('não pergunta quando cita código ou perfume de referência', async () => {
  for (const message of ['quero um perfume parecido com o Light Blue', 'me indica algo como o ABM060']) {
    const result = await ask(message, ['ABM101']);
    assert.notEqual(result.model, 'backend-gender-clarification', message);
  }
});

test('reconhece a resposta mesmo quando a pergunta de gênero foi escrita com outras palavras (ex.: pelo próprio Gemini)', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'masculino',
      history: [
        { sender: 'visitor', text: 'quero perfume doce' },
        { sender: 'ab', text: 'Claro! Você procura algo masculino, feminino ou unissex?' },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    { callModel: geminiAnswering(['ABM101', 'ABM102', 'ABM103']) }
  );
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
  assert.match(result.replyText, /^Separei 3 opções/);
});

test('cards presentes: o texto da resposta é curto e não descreve cada perfume', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    {
      callModel: async () =>
        JSON.stringify({
          replyText:
            'Perfeito! Aqui estão 3 sugestões: o ABM101 tem um doce intenso, o ABM102 é envolvente e o ABM103 é marcante. Separei essas 3 opções.',
          recommendedSlotIds: ['ABM101', 'ABM102', 'ABU301'],
          awaitingPerfumeConfirmation: false,
        }),
    }
  );
  assert.ok(result.replyText.length < 220, result.replyText);
  assert.doesNotMatch(result.replyText, /ABM10\d/);
});
