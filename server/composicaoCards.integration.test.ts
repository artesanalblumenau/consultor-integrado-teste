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

// ---------------------------------------------------------------------------
// Plano C: quando NENHUM modelo responde (ocupado, demora, cota), o próprio sistema
// escolhe os cards (regra 2+1) e responde com texto padrão. Cliente nunca fica sem resposta.
// ---------------------------------------------------------------------------
const modelosOcupados = (erro: Error & { status?: number; name?: string }) => ({
  callModel: async () => { throw erro; },
});
const ocupado503 = Object.assign(new Error('This model is currently experiencing high demand'), { status: 503 });
const demorou = Object.assign(new Error('Nenhum modelo respondeu em 22000ms'), { name: 'TimeoutError', code: 'TIMEOUT' });
const cotaDiaria = Object.assign(new Error('Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier'), { status: 429 });

test('plano C: modelos ocupados (503) num pedido com gênero → cards 2+1 escolhidos pelo sistema, sem erro', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.equal(result.model, 'backend-plano-c');
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
  assert.ok(result.replyText.length > 20);
  assert.doesNotMatch(result.replyText, /dificuldade técnica/i);
});

test('plano C: ninguém respondeu a tempo depois da pergunta de gênero → cards 2+1 do gênero respondido', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'feminino',
      history: [
        { sender: 'visitor', text: 'quero perfume doce' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    modelosOcupados(demorou)
  );
  assert.equal(result.model, 'backend-plano-c');
  assert.deepEqual(genders(result), ['feminino', 'feminino', 'compartilhavel']);
});

test('plano C: unissex → 3 unissex; "em aberto" → um de cada gênero', async () => {
  resetFallbackDailyQuotaCooldown();
  const unissex = await generateABConsultantReply(
    { message: 'quero perfume unissex doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.deepEqual(genders(unissex), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
  const aberto = await generateABConsultantReply(
    {
      message: 'em aberto',
      history: [
        { sender: 'visitor', text: 'quero perfume doce' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.equal(aberto.model, 'backend-plano-c');
  assert.deepEqual([...genders(aberto)].sort(), ['compartilhavel', 'feminino', 'masculino']);
});

test('plano C: cota diária do Google acabou num pedido de perfume → cards do sistema, não mensagem de cota', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'me indica um perfume masculino amadeirado', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    modelosOcupados(cotaDiaria)
  );
  assert.equal(result.model, 'backend-plano-c');
  assert.equal(result.recommendations.length, 3);
});

test('plano C: não inventa resposta para pergunta que não é pedido de perfume (continua a mensagem educada de erro)', async () => {
  resetFallbackDailyQuotaCooldown();
  await assert.rejects(
    generateABConsultantReply(
      { message: 'qual a diferença entre perfume e colônia?', history: [], profile: createEmptyProfile() },
      SNAPSHOT,
      modelosOcupados(ocupado503)
    )
  );
});

test('plano C: não repete os perfumes que o cliente acabou de ver', async () => {
  resetFallbackDailyQuotaCooldown();
  const primeiro = await generateABConsultantReply(
    { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  const vistos = primeiro.recommendations.map((p) => p.id);
  const segundo = await generateABConsultantReply(
    { message: 'quero outras opções de perfume masculino doce', history: [], profile: createEmptyProfile(), lastRecommendedIds: vistos },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  for (const id of segundo.recommendations.map((p) => p.id)) assert.ok(!vistos.includes(id), `repetiu ${id}`);
});

test('plano C: cliente fechou a página → não responde nada (cancelamento continua cancelamento)', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    generateABConsultantReply(
      { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
      SNAPSHOT,
      { signal: controller.signal, callModel: async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); } }
    ),
    (e: unknown) => (e as Error).name === 'AbortError'
  );
});

test('plano C: reconhece pedido sem "quero/procuro" ("Perfume masculino para sair à noite")', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'Perfume masculino para sair à noite.', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.equal(result.model, 'backend-plano-c');
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
});

test('plano C: quando não age, o registro diz o motivo', async () => {
  resetFallbackDailyQuotaCooldown();
  const linhas: string[] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => { linhas.push(args.map(String).join(' ')); };
  try {
    await assert.rejects(
      generateABConsultantReply(
        { message: 'qual a diferença entre perfume e colônia?', history: [], profile: createEmptyProfile() },
        SNAPSHOT,
        modelosOcupados(ocupado503)
      )
    );
  } finally {
    console.warn = original;
  }
  assert.ok(linhas.some((l) => l.includes('[planoC] não aplicado') && l.includes('não é pedido de perfume')), linhas.join(' | '));
});

// ---------------------------------------------------------------------------
// Plano C mais cedo: num pedido de perfume, se a IA ainda não respondeu em ~12 s,
// o sistema já entrega os cards (o cliente não fica 20 s esperando). Perguntas que
// não são pedido de perfume continuam esperando a IA, porque o plano C não as responde.
// ---------------------------------------------------------------------------
const espera = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function geminiLento(ms: number, ids: string[], texto = 'Separei opções para você.') {
  return async () => {
    await espera(ms);
    return JSON.stringify({ replyText: texto, recommendedSlotIds: ids, awaitingPerfumeConfirmation: false });
  };
}

test('plano C mais cedo: IA demorando num pedido de perfume → cards do sistema sem esperar a IA terminar', async () => {
  resetFallbackDailyQuotaCooldown();
  const inicio = Date.now();
  const result = await generateABConsultantReply(
    { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: geminiLento(1_500, ['ABM101', 'ABM102', 'ABU301']), planCAfterMs: 60 }
  );
  assert.equal(result.model, 'backend-plano-c');
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
  assert.ok(Date.now() - inicio < 1_000, `demorou ${Date.now() - inicio} ms`);
});

test('plano C mais cedo: IA que responde antes do prazo continua sendo a resposta', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: geminiLento(20, ['ABM101', 'ABM102', 'ABU301']), planCAfterMs: 600 }
  );
  assert.notEqual(result.model, 'backend-plano-c');
  assert.deepEqual(genders(result), ['masculino', 'masculino', 'compartilhavel']);
});

test('plano C mais cedo: pergunta que não é pedido de perfume continua esperando a IA (não vira erro)', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    { message: 'qual a diferença entre perfume e colônia?', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: geminiLento(250, [], 'A colônia é mais leve que o perfume.'), planCAfterMs: 40 }
  );
  assert.notEqual(result.model, 'backend-plano-c');
  assert.match(result.replyText, /colônia é mais leve/);
});

test('plano C mais cedo: cliente que saiu da conversa não recebe cards do sistema', async () => {
  resetFallbackDailyQuotaCooldown();
  const controle = new AbortController();
  setTimeout(() => controle.abort(), 20);
  await assert.rejects(
    generateABConsultantReply(
      { message: 'quero um perfume masculino doce', history: [], profile: createEmptyProfile() },
      SNAPSHOT,
      {
        signal: controle.signal,
        planCAfterMs: 60,
        callModel: async (_m, _s, _c, _t, sinal) => {
          await new Promise((_, rejeita) => sinal?.addEventListener('abort', () => rejeita(Object.assign(new Error('abort'), { name: 'AbortError' }))));
          return '';
        },
      }
    )
  );
});

test('conversa do dono (04/12): "femininos e unissex" → 2 femininos + 1 unissex (não 3 unissex)', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'femininos e unissex',
      history: [
        { sender: 'visitor', text: 'quero perfumes citricos' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.deepEqual(genders(result), ['feminino', 'feminino', 'compartilhavel']);
});

test('conversa do dono (04/12): reclamação "você só me apresentou unissex" → traz femininos', async () => {
  resetFallbackDailyQuotaCooldown();
  const result = await generateABConsultantReply(
    {
      message: 'voce so me apresentou unissex',
      history: [
        { sender: 'visitor', text: 'quero perfumes citricos' },
        { sender: 'ab', text: GENDER_CLARIFICATION_TEXT },
        { sender: 'visitor', text: 'femininos e unissex' },
        { sender: 'ab', text: 'Separei 3 opções que combinam com o que você procura.' },
      ],
      profile: createEmptyProfile(),
    },
    SNAPSHOT,
    modelosOcupados(ocupado503)
  );
  assert.deepEqual(genders(result), ['feminino', 'feminino', 'compartilhavel']);
});
