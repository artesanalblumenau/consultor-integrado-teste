import { palavrasDaMarca, perfumesDaMarca, perfumesDoNome, soPalavraGenerica } from './nomeCerto.ts';
import { arrumarFraseCurta } from './fraseCurta.ts';
import { buildQualOMaisReply } from './qualOMais.ts';
import { aplicarTravaDoEstilo } from './travaEstilo.ts';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { buildBottleDescriptionReply } from './bottleDescription.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import { buildCatalogVocabulary, looksLikePerfumeRequest } from '../src/domain/perfumeRequestSignals.ts';
import { enforceRecommendationComposition } from './recommendationComposition.ts';
import { escolherParaPedido, pedidoEspecifico, textoPedidoEspecifico } from './pedidoEspecifico.ts';
import { PLAN_C_AFTER_MS } from './chainConfig.ts';
import { buildScentReply } from './scentSearch.ts';
import {
  GENDER_CLARIFICATION_TEXT,
  detectConversationGender,
  effectiveConversationGender,
  resolveGenderClarificationAnswer,
  shouldAskGenderClarification,
  buildGenderReconfirmationText,
  genderToReconfirm,
  genderForSafetyNet,
  isQuestionAboutShown,
} from './genderClarification.ts';
import {
  CONFIDENTIAL_REFUSAL_MESSAGE,
  buildCommercialOnlyReply,
  buildDeliveryOptionsReply,
  classifyCommercialIntent,
  isDeliveryOptionsInquiry,
  containsConfidentialOutputLeak,
  detectConfidentialInfoAttempt,
  resolveDirectCodeInspirationQuery,
} from '../src/domain/consultantGuard.ts';
import {
  type ChatApiRequest,
  type ChatApiResponse,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  buildABSystemInstruction,
  buildGeminiConversationContents,
  buildPerfumeHintContext,
  isRecommendationRequest,
  isOlfactoryProfileInquiry,
  isDailyQuotaExhaustedError,
  isPerMinuteRateLimitError,
  isPriceInquiry,
  parseAndSanitizeGeminiResponse,
  fixationBrandProducts,
} from '../src/domain/geminiConsultant.ts';
import { formatBRL } from '../src/domain/catalog.ts';
import {
  buildShownReconfirmationText,
  buildVagueClarificationText,
  detectVagueAttributeQuestion,
  resolveClearShownQuestion,
  resolveComparisonAboutShown,
  buildShownComparisonFromCatalog,
  mentionsShown,
  shownNowIds,
  resolveUnclearVagueAnswer,
  resolveVagueClarificationAnswer,
  strayFromShown,
} from './vagueFollowUp.ts';
import {
  type RealCatalogSnapshot,
  buildProtectedOlfactorySummary,
  findOlfactoryCatalogAlternatives,
  normalizeSearchableText,
  selectRelevantCatalogSubset,
  findRealCatalogMatches,
} from '../src/domain/realCatalog.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

export const GEMINI_API_KEY_ENV_VAR = 'GEMINI_API_KEY_NEW';

/**
 * 3-stage aligned timeout budget strictly below the browser client timeout (36s):
 * - Stage 1 (primary gemini-3.1-flash-lite): 12s
 * - Stage 2 (controlled primary retry on transient 5xx/timeout): 0.9s backoff + 10s
 * - Stage 3 (fallback gemini-4-hydrogen, skipped if in daily-quota cooldown): 0.6s backoff + 8s
 * - Worst-case server total: 31.5s (< 36s browser timeout; 22.9s when fallback cooldown is active)
 */
export const PRIMARY_ATTEMPT_TIMEOUT_MS = 12_000;
export const PRIMARY_RETRY_BACKOFF_MS = 900;
export const PRIMARY_RETRY_TIMEOUT_MS = 10_000;
export const FALLBACK_BACKOFF_MS = 600;
export const FALLBACK_ATTEMPT_TIMEOUT_MS = 8_000;
export const RETRY_ATTEMPT_TIMEOUT_MS = PRIMARY_RETRY_TIMEOUT_MS;
export const TRANSIENT_RETRY_BACKOFF_MS = PRIMARY_RETRY_BACKOFF_MS;

/**
 * In-memory cooldown when the fallback model (gemini-4-hydrogen) reports daily quota
 * exhaustion, avoiding wasted attempts against an already-exhausted fallback while
 * allowing automatic recovery after the cooldown window passes.
 */
export const FALLBACK_DAILY_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;

let fallbackDailyQuotaCooldownUntilMs = 0;

export function isFallbackDailyQuotaInCooldown(now: number = Date.now()): boolean {
  return now < fallbackDailyQuotaCooldownUntilMs;
}

export function resetFallbackDailyQuotaCooldown(): void {
  fallbackDailyQuotaCooldownUntilMs = 0;
}

function markFallbackDailyQuotaExhausted(now: number = Date.now()): void {
  fallbackDailyQuotaCooldownUntilMs = now + FALLBACK_DAILY_QUOTA_COOLDOWN_MS;
}

/**
 * Deterministic safety net for recommendation turns: if Gemini returns prose but
 * omits structured product IDs, select only real, available catalog products.
 * Masculine/feminine requests return up to two matching products plus one genuinely
 * compatible shared fragrance; shared-only requests never mix in gendered products.
 */
type FallbackProfile = {
  preferredFamily?: import('../src/domain/catalog.ts').OlfactoryFamily | null;
  preferredIntensity?: import('../src/domain/catalog.ts').IntensityLevel | null;
  occasionTag?: import('../src/domain/catalog.ts').OccasionTag | null;
};

/** Candidatos reais e disponíveis, em ordem de afinidade, para completar a regra 2+1 dos cards. */
export function findCompositionCandidates(
  queryText: string,
  availableProducts: CatalogProduct[],
  genderHint: 'feminino' | 'masculino' | 'compartilhavel',
  excludedIds: string[] = [],
  profile?: FallbackProfile
): CatalogProduct[] {
  const hints = {
    genderHint,
    preferredFamily: profile?.preferredFamily,
    preferredIntensity: profile?.preferredIntensity,
    occasionTag: profile?.occasionTag,
  };
  const ranked = findOlfactoryCatalogAlternatives(queryText, availableProducts, excludedIds, 40, hints).map((hit) => hit.product);
  if (genderHint === 'compartilhavel' || ranked.some((product) => product.genderProfile === 'compartilhavel')) return ranked;
  // Regra 2+1 (roteiro de 10/12): num pedido masculino/feminino os 40 mais parecidos podem não ter nenhum
  // unissex, e a regra ficava sem o que colocar (saíam 3 do mesmo gênero). Junta os unissex mais parecidos no fim.
  const shared = findOlfactoryCatalogAlternatives(
    queryText,
    availableProducts.filter((product) => product.genderProfile === 'compartilhavel'),
    excludedIds,
    10,
    hints
  ).map((hit) => hit.product);
  return [...ranked, ...shared];
}

export function selectFallbackRecommendationProducts(
  queryText: string,
  availableProducts: CatalogProduct[],
  genderHint: 'feminino' | 'masculino' | 'compartilhavel' | null,
  excludedIds: string[] = [],
  profile?: FallbackProfile
): CatalogProduct[] {
  if (!genderHint) return [];

  const hits = findOlfactoryCatalogAlternatives(
    queryText,
    availableProducts,
    excludedIds,
    40,
    {
      genderHint,
      preferredFamily: profile?.preferredFamily,
      preferredIntensity: profile?.preferredIntensity,
      occasionTag: profile?.occasionTag,
    }
  ).map((hit) => hit.product);

  if (genderHint === 'compartilhavel') {
    return hits.filter((product) => product.genderProfile === 'compartilhavel').slice(0, 3);
  }

  const specific = hits
    .filter((product) => product.genderProfile === genderHint)
    .slice(0, 2);
  const shared = hits
    .filter((product) => product.genderProfile === 'compartilhavel')
    .slice(0, 1);

  return specific.length > 0
    ? [...specific, ...shared].slice(0, 3)
    : hits.filter((product) => product.genderProfile === 'compartilhavel').slice(0, 3);
}

/** Vocabulário de famílias e notas da planilha, calculado uma vez por catálogo carregado. */
const catalogVocabularyCache = new WeakMap<RealCatalogSnapshot, Set<string>>();
function catalogVocabularyFor(catalog: RealCatalogSnapshot): Set<string> {
  let vocab = catalogVocabularyCache.get(catalog);
  if (!vocab) {
    vocab = buildCatalogVocabulary(catalog.products);
    catalogVocabularyCache.set(catalog, vocab);
  }
  return vocab;
}

const PROMISE_OF_OPTIONS =
  /\b(?:separei|selecionei|escolhi|reuni|trouxe|trago|seguem|aqui estao|aqui vao|confira)\b[^.!?]{0,80}\b(?:opcao|opcoes|sugestao|sugestoes|perfumes?|fragrancias?|alternativas?)\b/;

/** A resposta promete perfumes ("separei 3 opções") mas não traz nenhum: nem card, nem código ABx no texto. */
export function promisesOptionsWithoutProducts(reply: ChatApiResponse): boolean {
  if ((reply.recommendations ?? []).length > 0) return false;
  if (/\bAB[MFU]\d{2,4}\b/i.test(reply.replyText ?? '')) return false;
  return PROMISE_OF_OPTIONS.test(normalizeSearchableText(reply.replyText ?? ''));
}

/** Texto padrão do plano C (sem IA). Sem prometer nada além dos cards mostrados. */
export function planCReplyText(count: number): string {
  const opcoes = count === 1 ? '1 opção' : `${count} opções`;
  return `Separei ${opcoes} do nosso catálogo que combinam com o que você procura. Se quiser, posso mostrar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.`;
}

const PLAN_C_NAME_STOPWORDS = new Set(['de', 'do', 'da', 'des', 'du', 'la', 'le', 'les', 'el', 'the', 'for', 'pour', 'by', 'and', 'et', 'eau', 'men', 'man', 'homme', 'femme', 'woman', 'women', 'parfum', 'perfume', 'edp', 'edt', 'intense', 'ou', 'e', 'o', 'a']);

/**
 * Perfume citado PELO NOME, para o plano C (pedido do Luciano, 11/12 12h08). Conversa real no pico do Google:
 * "tem o angel?" caiu no plano C e mostrou 3 unissex quaisquer. Só vale nome achado de verdade: pelo menos uma
 * palavra própria do nome (Inspiração) está na frase do cliente (a busca solta acha o "Bleu de Chanel" em
 * "notas de oceano" por causa do "de"). Escrita diferente ("sovage" → Sauvage) só quando não há acerto exato.
 */
export function planCNamedProducts(
  message: string,
  catalog: RealCatalogSnapshot
): { products: CatalogProduct[]; approximate: boolean } {
  // Auditoria 13/12: outro produto ("tem body splash?", "creme") não é perfume do catálogo.
  if (PLAN_C_OTHER_PRODUCTS.test(normalizeSearchableText(message))) return { products: [], approximate: false };
  const certos = perfumesDoNome(message, catalog.availableProducts ?? catalog.products);
  if (certos.length) return { products: certos.slice(0, 3), approximate: false };
  const hits = findRealCatalogMatches(message, catalog.availableProducts ?? catalog.products, 6);
  if (!hits.length) return { products: [], approximate: false };
  const words = new Set(normalizeSearchableText(message).split(' ').filter(Boolean));
  const ownWords = (product: CatalogProduct) =>
    normalizeSearchableText(product.inspirationName?.trim() || '')
      .split(' ')
      .filter((word) => word.length >= 3 && !PLAN_C_NAME_STOPWORDS.has(word));
  const exact = hits
    .filter((hit) => !hit.approximate && ownWords(hit.product).some((word) => words.has(word)) && !soPalavraGenerica(message, hit.product))
    .map((hit) => hit.product);
  if (exact.length) return { products: exact.slice(0, 3), approximate: false };
  // Escrita diferente só vale se uma palavra do cliente parece MESMO uma palavra do nome (auditoria 13/12:
  // "posso" virava Polo Black, "site" → White, "clube" → Club, "vale" → Le Male).
  const daMarca = palavrasDaMarca(message, catalog.availableProducts ?? catalog.products);
  const messageWords = [...words].filter((word) => word.length >= 4 && !PLAN_C_COMMON_WORDS.has(word) && !daMarca.has(word));
  const approx = hits
    .filter((hit) => hit.approximate && ownWords(hit.product).some((own) => messageWords.some((word) => looksLikeNameWord(word, own))))
    .map((hit) => hit.product);
  return { products: approx.slice(0, 2), approximate: approx.length > 0 };
}

const PLAN_C_OTHER_PRODUCTS = /\b(splash|body splash|creme|cremes|hidratante|hidratantes|locao|vela|velas|sabonete|sabonetes|oleo|desodorante|difusor|home spray|aromatizador|sache)\b/;

/** Palavras comuns que nunca são nome de perfume escrito errado (auditoria 13/12). */
const PLAN_C_COMMON_WORDS = new Set([
  'posso', 'pode', 'podem', 'site', 'clube', 'vale', 'voces', 'tenho', 'temos', 'quero', 'queria', 'usar', 'gravida', 'alergia',
  'criar', 'proprio', 'propria', 'retirar', 'presente', 'assinatura', 'quanto', 'custa', 'valor', 'preco', 'perfume', 'perfumes',
  'tambem', 'algum', 'alguma', 'aqui', 'onde', 'como', 'qual', 'quais', 'quando', 'muito', 'mais', 'menos', 'bom', 'boa',
  'obrigado', 'obrigada', 'favor', 'gostaria', 'saber', 'sobre', 'esse', 'essa', 'este', 'esta', 'isso', 'agora', 'hoje',
]);

/** Mesma letra inicial e no máximo 1 letra diferente (2 em palavras de 6 letras ou mais). */
function looksLikeNameWord(word: string, own: string): boolean {
  if (word[0] !== own[0]) return false;
  const limit = Math.min(word.length, own.length) >= 6 ? 2 : 1;
  if (Math.abs(word.length - own.length) > limit) return false;
  let prev = Array.from({ length: own.length + 1 }, (_, i) => i);
  for (let i = 1; i <= word.length; i++) {
    const row = [i];
    for (let j = 1; j <= own.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (word[i - 1] === own[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[own.length] <= limit;
}

/**
 * O nome do perfume foi citado DE VERDADE? Pelo menos uma palavra própria do nome (coluna Inspiração) está na frase.
 * A busca de nomes acha o "Bleu de Chanel" em "notas de oceano" ou "presente de natal" por causa do "de" (11/12).
 */
export function nameReallyCited(message: string, product: CatalogProduct): boolean {
  const words = new Set(normalizeSearchableText(message).split(' ').filter(Boolean));
  return normalizeSearchableText(product.inspirationName?.trim() || '')
    .split(' ')
    .some((word) => word.length >= 3 && !PLAN_C_NAME_STOPWORDS.has(word) && words.has(word));
}

function planCNameLabel(product: CatalogProduct): string {
  return `${product.code ?? product.id} — ${product.inspirationName?.trim() || product.name}`;
}

/**
 * Plano C: escolhe os cards sem IA, quando nenhum modelo respondeu.
 * Só age em pedido de perfume; segue a regra 2+1 (unissex → 3 unissex; gênero em aberto → um de cada).
 */
export function buildPlanCReply(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot,
  genderHint: 'feminino' | 'masculino' | 'compartilhavel' | null,
  recentVisitorHistory: string[]
): ChatApiResponse | null {
  // Perfume pedido pelo nome ("tem o angel?"): mostra esse perfume, de qualquer gênero, mesmo se já foi mostrado.
  const named = planCNamedProducts(req.message, catalog);
  if (named.products.length) {
    const lista = named.products.map(planCNameLabel).join(', ');
    return {
      replyText: named.approximate
        ? `Você quis dizer o ${planCNameLabel(named.products[0])}? Confira nos cards.`
        : `Temos sim! Do nosso catálogo: ${lista}. Confira nos cards.`,
      flow: 'discover',
      step: 'recommended',
      profile: req.profile,
      recommendations: named.products,
      recommendationReasons: {},
      lastRecommendedIds: named.products.map((product) => product.id),
      pendingQueryText: null,
      model: 'backend-plano-c',
    };
  }
  const visitorText = [...recentVisitorHistory.slice(-4), req.message].join(' ');
  if (!looksLikePerfumeRequest(visitorText, catalogVocabularyFor(catalog))) {
    console.warn('[planoC] não aplicado: não é pedido de perfume');
    return null;
  }
  const query = [
    visitorText,
    req.profile?.familyLabel ?? '',
    req.profile?.intensityLabel ?? '',
    req.profile?.occasionLabel ?? '',
  ].filter(Boolean).join(' ');
  const excluded = new Set(req.lastRecommendedIds ?? []);
  const available = catalog.availableProducts.filter((product) => !excluded.has(product.id));
  const byGender = (gender: 'feminino' | 'masculino' | 'compartilhavel', count: number, chosen: CatalogProduct[]) => {
    const taken = new Set(chosen.map((product) => product.id));
    const ranked = findCompositionCandidates(query, available, gender, [...excluded], req.profile)
      .filter((product) => product.genderProfile === gender && !taken.has(product.id));
    // Se a busca por perfil não achar o suficiente, completa com outros do mesmo gênero (nunca fica sem cards).
    const rest = available.filter(
      (product) => product.genderProfile === gender && !taken.has(product.id) && !ranked.some((r) => r.id === product.id)
    );
    return [...ranked, ...rest].slice(0, count);
  };

  // Pedido específico (tamanho / quantidade de um gênero, Luciano 15/12): mesma escolha do caminho com IA.
  const especifico = pedidoEspecifico(req.message, genderHint);
  if (especifico) {
    const ranked = genderHint ? findCompositionCandidates(query, available, genderHint, [...excluded], req.profile) : [];
    const escolha = escolherParaPedido(especifico, genderHint, [], ranked, available, [...excluded]);
    if (!escolha.products.length) console.warn('[planoC] pedido específico sem perfume que caiba (tamanho/gênero)');
    return {
      replyText: textoPedidoEspecifico(escolha.products.length, genderHint, especifico, escolha.semUnissexNoTamanho),
      flow: 'discover',
      step: 'recommended',
      profile: req.profile,
      recommendations: escolha.products,
      recommendationReasons: {},
      lastRecommendedIds: escolha.products.map((product) => product.id),
      pendingQueryText: null,
      model: 'backend-plano-c',
    };
  }

  const chosen: CatalogProduct[] = [];
  if (genderHint === 'masculino' || genderHint === 'feminino') {
    chosen.push(...byGender(genderHint, 2, chosen));
    chosen.push(...byGender('compartilhavel', 1, chosen));
  } else if (genderHint === 'compartilhavel') {
    chosen.push(...byGender('compartilhavel', 3, chosen));
  } else {
    for (const gender of ['feminino', 'masculino', 'compartilhavel'] as const) chosen.push(...byGender(gender, 1, chosen));
  }
  if (!chosen.length) {
    console.warn('[planoC] não aplicado: nenhum perfume disponível para esse pedido');
    return null;
  }

  return {
    replyText: planCReplyText(chosen.length),
    flow: 'discover',
    step: 'recommended',
    profile: req.profile,
    recommendations: chosen,
    recommendationReasons: {},
    lastRecommendedIds: chosen.map((product) => product.id),
    pendingQueryText: null,
    model: 'backend-plano-c',
  };
}

export function isGeminiKeyConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env[GEMINI_API_KEY_ENV_VAR]?.trim());
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env[GEMINI_API_KEY_ENV_VAR]?.trim();
  if (!apiKey) {
    const err = new Error('API_KEY_MISSING: Gemini API key is not configured on the server.');
    (err as Error & { code?: string }).code = 'API_KEY_MISSING';
    throw err;
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}

export const AB_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replyText: {
      type: Type.STRING,
      description:
        'Resposta natural, breve e acolhedora do Consultor AB em português brasileiro (apenas uma pergunta por vez).',
    },
    flow: {
      type: Type.STRING,
      description: 'Um entre: idle, discover, similar, gift.',
    },
    step: {
      type: Type.STRING,
      description:
        'Estado atual da consultoria: welcome, discover_occasion, discover_family, discover_intensity, similar_ask_reference, similar_confirm_perfume, similar_choose_candidate, similar_clarify_unknown, gift_ask_recipient, gift_ask_style, recommended.',
    },
    awaitingPerfumeConfirmation: {
      type: Type.BOOLEAN,
      description:
        'Verdadeiro quando o AB ainda está aguardando o cliente confirmar um perfume ou escolher uma versão (neste caso recommendedSlotIds deve ficar vazio).',
    },
    recommendedSlotIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Lista ordenada da melhor opção (maior compatibilidade) para a menos compatível, com 0 a 3 códigos reais da lista de PERFUMES DISPONÍVEIS do catálogo da Artesanal Blumenau. Em pedidos de recomendação, inclua todos os códigos recomendados para alimentar a seleção interativa por caixas de marcação; isso não abre fichas nem fotos automaticamente. NUNCA inclua itens Em Falta, Em Testes ou Em Produção. Mantenha vazio em dúvidas informativas sem pedido de recomendação, respostas exclusivamente comerciais ou recusas de informações internas.',
    },
    recommendationReasons: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          slotId: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['slotId', 'reason'],
      },
      description:
        'Motivo olfativo breve (1 frase sobre família, notas e sensação) para cada código AB recomendado.',
    },
    profileUpdates: {
      type: Type.OBJECT,
      properties: {
        goalLabel: { type: Type.STRING },
        occasionLabel: { type: Type.STRING },
        familyLabel: { type: Type.STRING },
        intensityLabel: { type: Type.STRING },
        recipientLabel: { type: Type.STRING },
        referenceNote: { type: Type.STRING },
        occasionTag: { type: Type.STRING },
        preferredFamily: { type: Type.STRING },
        preferredIntensity: { type: Type.STRING },
        genderHint: { type: Type.STRING },
      },
      description:
        'Campos do Caderno de Consultoria claramente informados pelo cliente (omita campos ainda não informados).',
    },
  },
  required: [
    'replyText',
    'flow',
    'step',
    'awaitingPerfumeConfirmation',
    'recommendedSlotIds',
  ],
};

/**
 * Only transient technical failures are retried automatically.
 * NEVER retries:
 * - client abort / cancellation
 * - daily quota exhaustion
 * - per-minute HTTP 429 rate limits (avoids amplifying rate-limit pressure)
 * - auth / 400 / 401 / 403 errors
 */
export function isTransientRetryableError(error: unknown, requestSignal?: AbortSignal): boolean {
  if (requestSignal?.aborted) return false;
  if (isDailyQuotaExhaustedError(error)) return false;
  if (isPerMinuteRateLimitError(error)) return false;

  const errObj = error as { status?: number; code?: string | number; name?: string; message?: string } | null;
  if (errObj?.name === 'AbortError') return false;
  if (errObj?.name === 'TimeoutError') return true;
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;
  if (status === 408 || (status >= 500 && status < 600)) return true;
  const msg = String(errObj?.message ?? '');
  return /ECONNRESET|ETIMEDOUT|TimeoutError|fetch failed|UNAVAILABLE|high demand|temporarily unavailable/i.test(
    msg
  );
}

function isModelNotFoundError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string } | null;
  return errObj?.status === 404 || /NOT_FOUND|model.*not found/i.test(String(errObj?.message ?? ''));
}

function createAbortError(): Error {
  const err = new Error('Client request aborted');
  err.name = 'AbortError';
  return err;
}

export async function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw createAbortError();
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function callGeminiModel(
  ai: GoogleGenAI,
  model: string,
  systemInstruction: string,
  contents: ReturnType<typeof buildGeminiConversationContents>,
  timeoutMs: number,
  requestSignal?: AbortSignal
): Promise<string> {
  if (requestSignal?.aborted) {
    throw createAbortError();
  }

  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combinedSignal = requestSignal
    ? AbortSignal.any([requestSignal, timeoutSignal])
    : timeoutSignal;

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: AB_RESPONSE_SCHEMA,
        abortSignal: combinedSignal,
        ...(model === GEMINI_FALLBACK_MODEL
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });
    return response.text ?? '';
  } catch (error) {
    // @google/genai wraps AbortSignal.timeout() rejections as AbortError ("This operation was aborted").
    // Distinguish a server-side per-attempt timeout from a genuine client disconnect so fallback still runs.
    if (timeoutSignal.aborted && !requestSignal?.aborted) {
      const timeoutErr = new Error(`Gemini model "${model}" timed out after ${timeoutMs}ms`);
      timeoutErr.name = 'TimeoutError';
      (timeoutErr as Error & { code?: string }).code = 'TIMEOUT';
      throw timeoutErr;
    }
    throw error;
  }
}

export interface GenerateConsultantOptions {
  signal?: AbortSignal;
  /** Em pedido de perfume, depois deste tempo sem resposta da IA o plano C entrega os cards (padrão: PLAN_C_AFTER_MS). */
  planCAfterMs?: number;
  /** Notas aprovadas pelo dono no grupo "Mar" (aba "Notas" da planilha Avaliacoes). */
  approvedSeaNotes?: string[];
  /** Uso interno: a mensagem já é a pergunta clara montada a partir da resposta ao esclarecimento. */
  vagueAnswerResolved?: boolean;
  /** Optional clock injection for deterministic cooldown testing. */
  now?: () => number;
  /** Optional dependency injection for unit testing retries/cancellation without network calls. */
  callModel?: (
    model: string,
    systemInstruction: string,
    contents: ReturnType<typeof buildGeminiConversationContents>,
    timeoutMs: number,
    signal?: AbortSignal
  ) => Promise<string>;
}

/**
 * Handles requests that do NOT require the catalog or Gemini (confidential trade-secret
 * refusals and exclusively commercial WhatsApp handoffs). Called in server.ts BEFORE
 * loading the catalog so these replies never fail if Apps Script is slow/cold.
 */
export function tryFastBackendReply(req: ChatApiRequest): ChatApiResponse | null {
  // Institutional questions are answered deterministically: they must not trigger an unnecessary WhatsApp handoff.
  const institutionalQuestion = normalizeSearchableText(req.message);
  // Auditoria 13/12 (Luciano): "endereço de ENTREGA" é entrega, e "onde fica a nota de topo?" não é a loja.
  const isDeliveryAddress = /\b(entrega|entregam|entregar|envio|enviam|meu endereco|nesse endereco|neste endereco)\b/.test(institutionalQuestion);
  const ondeFicaLoja =
    /\bonde (?:voces )?ficam?\b/.test(institutionalQuestion) &&
    (/\b(loja|voces|atelie|empresa|artesanal|ai|endereco)\b/.test(institutionalQuestion) || /^onde (?:voces )?ficam?$/.test(institutionalQuestion.trim()));
  if (
    !isDeliveryAddress &&
    (ondeFicaLoja || /\b(loja fisica|tem loja|possui loja|endereco|localizacao|visitar|visita|atendimento presencial|atende presencialmente|posso ir|posso conhecer)\b/.test(institutionalQuestion))
  ) {
    const asksAboutPhysicalStore = /\b(loja fisica|tem loja|possui loja|loja aberta|loja de voces)\b/.test(institutionalQuestion);
    const asksAddress = /\b(endereco|onde fica|localizacao|localizacao de voces|qual o endereco)\b/.test(institutionalQuestion);
    const asksInPerson = /\b(visitar|visita|atendimento presencial|atende presencialmente|posso ir|posso conhecer)\b/.test(institutionalQuestion);
    const details = 'A Artesanal Blumenau não possui loja física aberta ao público. O atendimento presencial é somente com hora marcada, no endereço Rua dos Pioneiros, 233, Edifício Vesúvio, bairro Água Verde, Blumenau — SC.';
    const replyText = asksAboutPhysicalStore
      ? details
      : asksAddress
      ? 'Nosso endereço para atendimento presencial com hora marcada é Rua dos Pioneiros, 233, Edifício Vesúvio, bairro Água Verde, Blumenau — SC. Não temos loja física aberta ao público.'
      : asksInPerson
      ? details + ' Para combinar o horário, você pode solicitar o agendamento pelo WhatsApp da loja.'
      : details;
    return {
      replyText,
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-institutional-info',
      ...(asksInPerson ? { showWhatsAppCta: true } : {}),
    };
  }

  const recentVisitorHistory = (req.history ?? [])
    .filter((turn) => turn.sender === 'visitor')
    .map((turn) => turn.text);

  // 1. Server-side Confidential Information Protection (direct, indirect, multi-turn, injection & impersonation)
  const confidentialCheck = detectConfidentialInfoAttempt(req.message, recentVisitorHistory);
  if (confidentialCheck.blocked) {
    return {
      replyText: CONFIDENTIAL_REFUSAL_MESSAGE,
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-guard',
    };
  }

  // 2. Server-side Direct Commercial Routing (no catalog needed, no Gemini call spent, zero cards, WhatsApp CTA enabled)
  const commercialIntent = classifyCommercialIntent(req.message);
  if (commercialIntent === 'commercial_only') {
    return {
      replyText: buildCommercialOnlyReply(req.message),
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-commercial-handoff',
      showWhatsAppCta: true,
    };
  }

  // "Qual é o mais doce?" é percepção: WhatsApp, sem IA e sem cards (Luciano 23/12, tarefa 35).
  const qualOMais = buildQualOMaisReply(req);
  if (qualOMais) return qualOMais;

  // 3. Pedido de recomendação sem gênero: pergunta antes de mostrar cards (sem gastar Gemini).
  if (shouldAskGenderClarification(req)) {
    return {
      replyText: GENDER_CLARIFICATION_TEXT,
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-gender-clarification',
    };
  }

  // 4. Pedido NOVO sem gênero depois de cards de um gênero: confirma se continua na mesma linha
  // (pedido do dono, 05/12: não presumir o gênero do pedido anterior).
  const previousGender = genderToReconfirm(req);
  if (previousGender) {
    return {
      replyText: buildGenderReconfirmationText(previousGender),
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-gender-reconfirmation',
    };
  }

  return null;
}

/** Resposta direta da planilha para "quanto custa o ABx...?" (um código só). Null = não é esse caso. */
/**
 * "tem o X?" com nome de perfume (teste do Luciano 14/12, 16h43): resposta pronta, sem IA, com os cards de todas as
 * versões que temos — a mesma regra que já valia para o Olympea. Antes, em "tem o sovage?" a IA perguntava "versão
 * tradicional ou mais intenso?" sem mostrar nada. Só para a pergunta de ter o perfume: fixação, preço, volume,
 * notas e "parecido com" continuam com a IA.
 */
const HAVE_QUESTION = /^(?:(?:oi|ola|bom dia|boa tarde|boa noite)\s+)?(?:(?:voces|vcs|vc|voce)\s+)?(?:tem|tem ai|teria|tens|possui|possuem|vende|vendem|trabalha com|trabalham com)\b/;
const HAVE_OTHER_TOPIC = /\b(ml|fixa|fixacao|dura|duracao|projecao|rastro|nota|notas|cheiro|preco|valor|custa|quanto|parecido|parecida|semelhante|similar|igual|tipo|estilo|frasco|entrega|frete|pronta|estoque)\b/;

/** "tem algo da marca Dior?": só os perfumes dela (Luciano 01/01/2027: vinham perfumes de outras marcas). Os 3 primeiros viram cards. */
function marcaReply(req: ChatApiRequest, m: { produtos: CatalogProduct[]; marca: string; resto: boolean }): ChatApiResponse {
  const total = m.produtos.length, lista = m.produtos.slice(0, 8).map(planCNameLabel).join(', ');
  const inicio = total > 8 ? `Temos ${total} perfumes da marca ${m.marca}, entre eles: ${lista}.` : `Da marca ${m.marca} temos: ${lista}.`;
  return {
    replyText: `${inicio}${m.resto ? ' O outro nome que você citou eu não encontrei no nosso catálogo.' : ''}${total > 3 ? ' Nos cards estão 3 deles. Para ver todos, escreva a marca na busca da loja.' : ' Confira nos cards.'}`,
    flow: 'discover',
    step: 'recommended',
    profile: req.profile,
    recommendations: m.produtos.slice(0, 3),
    recommendationReasons: {},
    lastRecommendedIds: Array.from(new Set([...(req.lastRecommendedIds ?? []), ...m.produtos.slice(0, 3).map((product) => product.id)])).slice(-24),
    pendingQueryText: null,
    model: 'backend-tem-marca',
  };
}

export function buildHavePerfumeByNameReply(req: ChatApiRequest, catalog: RealCatalogSnapshot): ChatApiResponse | null {
  const text = normalizeSearchableText(req.message).trim();
  if (!HAVE_QUESTION.test(text) || HAVE_OTHER_TOPIC.test(text) || text.split(' ').length > 9) return null;
  const marca = PLAN_C_OTHER_PRODUCTS.test(text) ? null : perfumesDaMarca(req.message, catalog.availableProducts ?? catalog.products);
  if (marca && !perfumesDoNome(req.message, catalog.availableProducts ?? catalog.products).length) return marcaReply(req, marca);
  const named = planCNamedProducts(req.message, catalog);
  if (!named.products.length) return null;
  const lista = named.products.map(planCNameLabel).join(', ');
  return {
    replyText: named.approximate
      ? `Você quis dizer o ${planCNameLabel(named.products[0])}? Confira nos cards.`
      : `Temos sim! Do nosso catálogo: ${lista}. Confira nos cards.`,
    flow: 'discover',
    step: 'recommended',
    profile: req.profile,
    recommendations: named.products,
    recommendationReasons: {},
    lastRecommendedIds: Array.from(new Set([...(req.lastRecommendedIds ?? []), ...named.products.map((product) => product.id)])).slice(-24),
    pendingQueryText: null,
    model: 'backend-tem-perfume',
  };
}

export function buildPriceByCodeReply(req: ChatApiRequest, catalog: RealCatalogSnapshot): ChatApiResponse | null {
  const codes = [...new Set((req.message.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((code) => code.toUpperCase()))];
  if (codes.length !== 1 || !isPriceInquiry(req.message)) return null;
  const product = catalog.products.find((item) => (item.code ?? item.id).toUpperCase() === codes[0] || item.id.toUpperCase() === codes[0]);
  if (!product) return null;
  const code = product.code ?? product.id;
  const inspiration = product.inspirationName ? ` (inspiração: ${product.inspirationName})` : '';
  const priced = (product.volumes ?? []).filter((volume) => typeof volume.price === 'number' && volume.price > 0);
  const prices = priced.map((volume, i) => `${formatBRL(volume.price as number)} ${i === 0 ? 'no frasco de' : 'no de'} ${volume.volumeLabel}`);
  let replyText = prices.length > 0
    ? `O ${code}${inspiration} custa ${prices.length > 1 ? `${prices.slice(0, -1).join(', ')} e ${prices[prices.length - 1]}` : prices[0]}.`
    : `O valor do ${code}${inspiration} não está cadastrado no momento. Para consultar, fale com a nossa equipe pelo WhatsApp.`;
  if (product.availabilityStatus === 'em_breve') {
    replyText += ' Ele chega em breve.';
  } else if (product.availabilityStatus && product.availabilityStatus !== 'disponivel') {
    replyText += ` No momento ele está ${(product.availability ?? 'indisponível').toLowerCase()}.`;
  }
  return {
    replyText,
    flow: req.flow ?? 'idle',
    step: req.step ?? 'welcome',
    profile: req.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'catalog-price-lookup',
  };
}

/**
 * Rede de segurança do gênero (dono, 06/12 22h32). Olha a SAÍDA, não as palavras do cliente:
 * conversa com gênero + resposta que mostraria perfumes NOVOS (nos cards ou citados no texto, que a tela
 * transforma em cards) + cliente não disse o gênero agora → em vez de mostrar, pergunta se continua no gênero.
 */
export function applyGenderSafetyNet(
  req: ChatApiRequest,
  result: ChatApiResponse,
  catalog: RealCatalogSnapshot
): ChatApiResponse {
  const gender = genderForSafetyNet(req);
  if (!gender) return result;
  // Perfume citado pelo nome ("e o sauvage?"): é aquele perfume, seja qual for o gênero.
  if (
    findRealCatalogMatches(req.message, catalog.availableProducts ?? catalog.products, 3).some(
      (hit) => hit.approximate || nameReallyCited(req.message, hit.product)
    )
  ) return result;
  // Só a marca ("perfumes da Carolina Herrera"): o consultor lista os da marca e pergunta qual.
  if (fixationBrandProducts(req.message, catalog.availableProducts ?? catalog.products).length > 0) return result;
  // Já mostrados + os que o consultor citou na última resposta ("qual versão?" → "o tradicional").
  const lastAbText = [...(req.history ?? [])].reverse().find((turn) => turn.sender === 'ab')?.text ?? '';
  const shown = new Set(
    [...(req.lastRecommendedIds ?? []), ...(lastAbText.match(/\bAB[MFU]\d{2,4}\b/gi) ?? [])].map((id) => id.toUpperCase())
  );
  const cardCodes = (result.recommendations ?? []).map((item) => String(item.code ?? item.id).toUpperCase());
  const textCodes = (result.replyText.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((code) => code.toUpperCase());
  const newCodes = [...cardCodes, ...textCodes].filter((code) => !shown.has(code));
  if (newCodes.length === 0) return result;
  // Pergunta sobre os perfumes mostrados ("qual a diferença entre eles?", Luciano 15/12): responde,
  // mas perfume novo citado ali não vira card (nem pelo código no texto) e não pergunta o gênero.
  if (isQuestionAboutShown(req.message)) {
    return {
      ...result,
      recommendations: (result.recommendations ?? []).filter((item) => shown.has(String(item.code ?? item.id).toUpperCase())),
      suppressCodeCards: true,
    } as ChatApiResponse;
  }
  return {
    replyText: buildGenderReconfirmationText(gender),
    flow: req.flow ?? result.flow ?? 'idle',
    step: req.step ?? result.step ?? 'welcome',
    profile: req.profile ?? result.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'backend-gender-reconfirmation',
  } as ChatApiResponse;
}

export async function generateABConsultantReply(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot,
  options: GenerateConsultantOptions = {}
): Promise<ChatApiResponse> {
  // "docs" = "doce"; "Mais" logo depois dos cards = "mais opções" (conversa real de 17/12).
  req = arrumarFraseCurta(req);
  const escolhida = await generateABConsultantReplyCore(req, catalog, options);
  // Pediu cítrico, doce ou amadeirado: card que não tem nada disso é trocado (Luciano 23/12, tarefa 35).
  return applyGenderSafetyNet(req, aplicarTravaDoEstilo(req, escolhida, catalog, buildProtectedOlfactorySummary), catalog);
}

async function generateABConsultantReplyCore(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot,
  options: GenerateConsultantOptions = {}
): Promise<ChatApiResponse> {
  const { signal } = options;
  if (signal?.aborted) {
    throw createAbortError();
  }

  // Pergunta sobre os perfumes de cima (regra do dono, 05/12 e 08/12): resposta ao "das opções ou em geral?"
  // ("dessas", "exato de cada um deles", "em geral"), ou pergunta clara ("qual a fixação deles?").
  // A IA recebe a pergunta JUNTO com os códigos da tela e a resposta não mostra cards.
  const shownFollowUp = options.vagueAnswerResolved
    ? null
    : resolveVagueClarificationAnswer(req) ?? resolveUnclearVagueAnswer(req, catalog) ?? resolveClearShownQuestion(req, catalog) ??
      resolveComparisonAboutShown(req, catalog);
  if (shownFollowUp) {
    // Perfumes da última resposta com cards (Luciano 15/12 19h59); a lista grande segue na resposta.
    const shownIds = shownNowIds(req);
    // Comparação dos perfumes de cima (Luciano 15/12): se a IA falha, se perde ou não fala de nenhum
    // deles, responde pela planilha (família, intensidade, notas) — nunca sem resposta, nunca outros perfumes.
    const catalogComparison = shownFollowUp.scope === 'comparison' ? buildShownComparisonFromCatalog(shownIds, catalog) : null;
    const comparisonFromCatalog = (model: string): ChatApiResponse => ({
      replyText: catalogComparison!,
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model,
      suppressCodeCards: true,
    } as ChatApiResponse);
    // Direto no núcleo: a rede do gênero não pode trocar a explicação por "quer continuar com masculinos?"
    // quando a IA está fora e o plano C escolheu cards (site, 08/12 11h). A rede ainda vale na resposta final.
    let answered: ChatApiResponse;
    try {
      answered = await generateABConsultantReplyCore(
        { ...req, message: shownFollowUp.message },
        catalog,
        { ...options, vagueAnswerResolved: true }
      );
    } catch (error) {
      if (!catalogComparison || signal?.aborted) throw error;
      console.warn(`[comparar-mostrados] IA falhou; comparando pela planilha (${(error as Error)?.message ?? error})`);
      return comparisonFromCatalog('backend-comparacao-planilha');
    }
    if (
      catalogComparison &&
      (answered.model === 'backend-plano-c' ||
        answered.model === 'backend-gender-reconfirmation' ||
        strayFromShown(answered as Parameters<typeof strayFromShown>[0], shownIds) ||
        !mentionsShown(answered.replyText, shownIds, catalog))
    ) {
      console.warn(`[comparar-mostrados] resposta não falava dos perfumes da tela; comparando pela planilha (modelo ${answered.model})`);
      return comparisonFromCatalog('backend-comparacao-planilha');
    }
    const base = {
      ...answered,
      // Plano C (IA fora do ar) escolhe cards; aqui não faz sentido: avisa com educação.
      replyText: answered.model === 'backend-plano-c'
        ? 'Não consegui buscar essa informação agora. Pode perguntar de novo em instantes ou falar com a nossa equipe pelo WhatsApp.'
        : answered.replyText,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      suppressCodeCards: true,
    };
    // Trava (dono, 08/12): pergunta sobre os de cima nunca responde com OUTROS perfumes. Se a IA se
    // perdeu (ou o sistema trocou o assunto), o cliente não vê isso: o consultor pergunta de novo.
    const lost =
      shownFollowUp.scope !== 'general' &&
      answered.model !== 'backend-plano-c' &&
      (strayFromShown(answered, shownIds) || answered.model === 'backend-gender-reconfirmation');
    if (lost) {
      const topic = 'topic' in shownFollowUp ? shownFollowUp.topic : 'a fixação';
      console.warn(`[trava-mostrados] resposta falava de outros perfumes; perguntando de novo (modelo ${answered.model})`);
      return {
        ...base,
        replyText: buildShownReconfirmationText(topic, shownIds),
        pendingQueryText: null,
        model: 'backend-shown-reconfirmation',
      };
    }
    return base;
  }

  // Resposta à pergunta de gênero ("masculino", "em aberto"...): retoma o pedido original completo.
  const answeredRequest = resolveGenderClarificationAnswer(req);
  if (answeredRequest) {
    req = { ...req, message: answeredRequest };
  }

  const fastReply = tryFastBackendReply(req);
  if (fastReply) {
    return fastReply;
  }

  // Pergunta vaga logo depois dos cards ("Como é a fixação"): não adivinha; pergunta se é sobre os
  // perfumes mostrados ou em geral (sem IA, sem cards).
  const vague = options.vagueAnswerResolved ? null : detectVagueAttributeQuestion(req, catalog);
  if (vague) {
    return {
      replyText: buildVagueClarificationText(vague.topic, vague.shown.length),
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'backend-vague-clarification',
      suppressCodeCards: true,
    };
  }

  // Descrição de frasco ("frasco com duas pernas pro ar"): não adivinha o perfume (dono, 06/12 18h08).
  const bottleReply = buildBottleDescriptionReply(req);
  if (bottleReply) {
    return bottleReply;
  }

  // Busca por cheiro ("notas de oceano", "cheiro de baunilha"): a planilha decide se existe (família, depois notas).
  const scentReply = buildScentReply(req, catalog, options.approvedSeaNotes ?? []);
  if (scentReply) {
    return scentReply;
  }

  // Preço por código ("quanto custa o ABM060?"): a planilha responde, sem IA e sem depender do
  // gênero da conversa (antes, depois de um pedido unissex, a IA não via o masculino e dizia "não consta").
  const priceByCode = buildPriceByCodeReply(req, catalog);
  if (priceByCode) {
    return priceByCode;
  }

  // "tem o sovage?" / "tem o sauvage?": mostra todas as versões que temos, sem IA (regra do Olympea, 14/12).
  const havePerfume = buildHavePerfumeByNameReply(req, catalog);
  if (havePerfume) {
    return havePerfume;
  }

  const recentVisitorHistory = (req.history ?? [])
    .filter((turn) => turn.sender === 'visitor')
    .map((turn) => turn.text);
  const commercialIntent = classifyCommercialIntent(req.message);

  // Accept a clear "yes" to the immediately preceding offer to show product cards.
  // Resolve products deterministically from the assistant's previous message and the live catalog,
  // rather than asking Gemini to reconstruct codes that were already presented.
  const normalizedCurrentMessage = normalizeSearchableText(req.message);
  const explicitViewRequest = /\b(quero ver|mostre|me mostra|mostrar|exiba|exibir|ver o|ver a|quero conhecer visualmente)\b/.test(normalizedCurrentMessage);
  const explicitCodeMatches = req.message.match(/\bAB[MFU]\d{2,4}\b/gi) ?? [];
  const latestAssistantMessage = [...(req.history ?? [])].reverse().find((turn) => turn.sender === 'ab');
  const affirmativeCardAcceptance =
    /^(sim|quero|pode|pode mostrar|claro|isso|pode sim|manda|mostra|quero ver|sim quero|gostaria|gostaria sim|eu gostaria|quero sim|pode ser|quero (?:ver|conhecer) (?:os |as )?(?:\d+|dois|duas|tres|tr[eê]s|todos|todas|ambos|ambas)|quero (?:ver|conhecer) tudo|quero os dois|quero as duas)$/i.test(normalizedCurrentMessage.trim());
  const offeredCodes = latestAssistantMessage?.text.match(/\bAB[MFU]\d{2,4}\b/gi) ?? [];
  const latestAssistantOfferedProducts =
    Boolean(latestAssistantMessage && offeredCodes.length > 0 &&
      /\b(conhecer|ver|mostrar|mostre|opcoes?|separei|recomendo|sugiro)\b/.test(
        normalizeSearchableText(latestAssistantMessage.text)
      ));

  // A resposta afirmativa retoma os códigos efetivamente oferecidos pelo AB.
  // A busca é feita no catálogo completo; disponibilidade é avaliada separadamente.
  if (affirmativeCardAcceptance && latestAssistantMessage && latestAssistantOfferedProducts) {
    const offeredCodeSet = new Set(offeredCodes.map((code) => code.toUpperCase()));
    const offeredProducts = catalog.products.filter((product) =>
      offeredCodeSet.has((product.code ?? product.id).toUpperCase()) ||
      offeredCodeSet.has(product.id.toUpperCase())
    );
    // A planilha define a existência do produto no catálogo. Não descartar códigos
    // apenas porque o status comercial não está em "disponível".
    const acceptedProducts = offeredProducts;
    const unavailableProducts: CatalogProduct[] = [];

    if (offeredProducts.length === 0) {
      return {
        replyText: 'Quero confirmar os códigos que mencionei antes de te passar as fichas. Vou consultar o catálogo novamente para não te informar nada incorreto.',
        flow: req.flow ?? 'idle',
        step: req.step ?? 'welcome',
        profile: req.profile,
        recommendations: [],
        recommendationReasons: {},
        lastRecommendedIds: req.lastRecommendedIds ?? [],
        pendingQueryText: null,
        model: 'catalog-offer-verification-needed',
      };
    }

    const unavailableNote = unavailableProducts.length > 0
      ? ` ${unavailableProducts.map((product) => `${product.code ?? product.id}: consta no catálogo como ${product.availability || 'indisponível no momento'}.`).join(' ')}`
      : '';
    const availableReply = acceptedProducts.length === 1
      ? `Claro! Aqui está a ficha do ${acceptedProducts[0].code ?? acceptedProducts[0].id} — ${acceptedProducts[0].name}.`
      : acceptedProducts.length > 1
        ? 'Claro! Separei as fichas dos perfumes que acabei de recomendar.'
        : 'Encontrei os códigos que mencionei no catálogo, mas eles não estão marcados como disponíveis neste momento.';
    const shownProducts = acceptedProducts.slice(0, 3);

    return {
      replyText: availableReply + unavailableNote,
      flow: req.flow ?? 'idle',
      step: shownProducts.length > 0 ? 'recommended' : (req.step ?? 'welcome'),
      profile: req.profile,
      recommendations: shownProducts,
      recommendationReasons: Object.fromEntries(shownProducts.map((product) => [
        product.id,
        'Perfume recomendado anteriormente nesta conversa.'
      ])),
      lastRecommendedIds: Array.from(new Set([...(req.lastRecommendedIds ?? []), ...shownProducts.map((product) => product.id)])).slice(-24),
      pendingQueryText: null,
      model: 'catalog-accepted-card-offer',
    };
  }
  if (explicitViewRequest && explicitCodeMatches.length === 1) {
    const requestedCode = explicitCodeMatches[0].toUpperCase();
    const requestedProduct = catalog.products.find((product) =>
      (product.code ?? product.id).toUpperCase() === requestedCode || product.id.toUpperCase() === requestedCode
    );
    if (requestedProduct) {
      return {
        replyText: `Aqui está o ${requestedProduct.code ?? requestedProduct.id} — ${requestedProduct.name}.`,
        flow: req.flow ?? 'idle',
        step: 'recommended',
        profile: req.profile,
        recommendations: [requestedProduct],
        recommendationReasons: { [requestedProduct.id]: 'Produto solicitado diretamente por você.' },
        lastRecommendedIds: Array.from(new Set([...(req.lastRecommendedIds ?? []), requestedProduct.id])).slice(-24),
        pendingQueryText: null,
        model: 'catalog-explicit-product-view',
      };
    }
  }

  // 3. Server-side Exact Inspiration Lookup for direct code questions (Section 2: 100% faithful to sheet column)
  const directInspiration = resolveDirectCodeInspirationQuery(req.message, catalog.products);
  if (directInspiration?.handled) {
    return {
      replyText: directInspiration.replyText,
      flow: req.flow ?? 'idle',
      step: req.step ?? 'welcome',
      profile: req.profile,
      recommendations: [],
      recommendationReasons: {},
      lastRecommendedIds: req.lastRecommendedIds ?? [],
      pendingQueryText: null,
      model: 'catalog-inspiration-lookup',
    };
  }

  const invokeModel =
    options.callModel ??
    ((model, systemInstruction, contents, timeoutMs, reqSignal) =>
      callGeminiModel(
        getGeminiClient(),
        model,
        systemInstruction,
        contents,
        timeoutMs,
        reqSignal
      ));

  const recentGenderTexts = [
    req.message,
    ...(req.history ?? []).slice(-4).reverse().filter((turn) => turn.sender === 'visitor').map((turn) => turn.text),
  ];
  const genderFromConversation = detectConversationGender(req.message, req.history ?? []);
  // "em aberto" não volta para o gênero guardado no perfil (Luciano 15/12 21h02).
  const effectiveGenderHint = genderFromConversation ?? effectiveConversationGender(req);
  const genderScopedProducts = effectiveGenderHint === 'masculino' || effectiveGenderHint === 'feminino'
    ? catalog.products.filter((product) =>
        product.genderProfile === effectiveGenderHint || product.genderProfile === 'compartilhavel'
      )
    : effectiveGenderHint === 'compartilhavel'
      ? catalog.products.filter((product) => product.genderProfile === 'compartilhavel')
      : catalog.products;
  // Perfume citado PELO NOME é aquele perfume, seja qual for o gênero da conversa (igual ao código citado).
  // Conversa real (10/12): depois de 3 unissex, "tem Angel?" → a lista só tinha unissex e a IA disse
  // "não temos" (o Angel é feminino e masculino). Só procura quando há filtro de gênero, e só nome achado de
  // verdade (palpite por aproximação, como "rosas" → Roses des Vents, não puxa perfume de outro gênero).
  const namedOutOfGender = genderScopedProducts === catalog.products
    ? []
    : findRealCatalogMatches(req.message, catalog.products, 5)
        .filter((hit) => !hit.approximate && nameReallyCited(req.message, hit.product))
        .map(({ product }) => product)
        .filter((product) => !genderScopedProducts.includes(product));

  const hint = buildPerfumeHintContext(
    req.message,
    req.step,
    req.pendingQueryText,
    namedOutOfGender.length > 0 ? [...genderScopedProducts, ...namedOutOfGender] : genderScopedProducts,
    req.lastRecommendedIds ?? [],
    (req.history ?? []).slice(-4)
  );
  const selectedCatalog = selectRelevantCatalogSubset(catalog, {
    message: req.message,
    historyVisitorTexts: recentVisitorHistory,
    pendingQueryText: req.pendingQueryText,
    referenceOlfactoryText: hint.matchedReferenceSummary,
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    profile: { ...(req.profile ?? {}), genderHint: effectiveGenderHint },
    // Keep the full catalog snapshot intact while sending a compact 10-item subset to Gemini.
    maxAvailable: 10,
  });
  if (effectiveGenderHint) {
    const isAcceptedGender = (genderProfile: string) =>
      effectiveGenderHint === 'masculino' || effectiveGenderHint === 'feminino'
        ? genderProfile === effectiveGenderHint || genderProfile === 'compartilhavel'
        : genderProfile === 'compartilhavel';
    selectedCatalog.availableProducts = selectedCatalog.availableProducts.filter(
      (product) => isAcceptedGender(product.genderProfile)
    );
    selectedCatalog.unavailableProducts = selectedCatalog.unavailableProducts.filter(
      (product) => isAcceptedGender(product.genderProfile)
    );
    selectedCatalog.totalAvailableCount = selectedCatalog.availableProducts.length;
    selectedCatalog.totalUnavailableCount = selectedCatalog.unavailableProducts.length;
  }
  // Código (ou nome) citado pelo cliente sempre entra na lista enviada à IA, qualquer que seja o gênero da conversa.
  const citedCodes = [
    ...(req.message.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []),
    ...namedOutOfGender.map((product) => product.code ?? product.id),
  ];
  for (const code of new Set(citedCodes.map((c) => c.toUpperCase()))) {
    const cited = catalog.products.find((product) => (product.code ?? product.id).toUpperCase() === code || product.id.toUpperCase() === code);
    if (!cited) continue;
    const alreadyListed = [...selectedCatalog.availableProducts, ...selectedCatalog.unavailableProducts].some((product) => product.id === cited.id);
    if (alreadyListed) continue;
    if (catalog.availableProducts.some((product) => product.id === cited.id)) {
      selectedCatalog.availableProducts = [cited, ...selectedCatalog.availableProducts];
      selectedCatalog.totalAvailableCount = selectedCatalog.availableProducts.length;
    } else {
      selectedCatalog.unavailableProducts = [cited, ...selectedCatalog.unavailableProducts];
      selectedCatalog.totalUnavailableCount = selectedCatalog.unavailableProducts.length;
    }
  }
  const systemInstruction = buildABSystemInstruction(selectedCatalog);
  const contents = buildGeminiConversationContents(req, hint.summary);
  const visitorConversationText = [...recentVisitorHistory, req.message].join(' ');

  const nowFn = options.now ?? Date.now;

  /**
   * 3-stage aligned recovery budget (31.5s max, strictly under 36s frontend timeout):
   * 1. Primary model (gemini-3.1-flash-lite): 12s timeout
   * 2. Controlled primary retry (gemini-3.1-flash-lite): 0.9s backoff + 10s timeout (ONLY on 503/5xx/TimeoutError)
   * 3. Fallback model (gemini-4-hydrogen): 0.6s backoff + 8s timeout (ONLY if stages 1 & 2 failed transiently
   *    or primary returned 404, AND fallback is not in daily-quota cooldown)
   *
   * Rate-limit rules:
   * - Daily quota exhaustion or per-minute 429 on the PRIMARY model stops immediately (0 retries, 0 fallback).
   * - If the FALLBACK model fails with 429 (daily or per-minute), the original primary error is preserved
   *   so the user is never told daily quota ran out while gemini-3.1-flash-lite still has quota.
   */
  const runModelAttempts = async (): Promise<ChatApiResponse> => {
    const modelAttempts = [
      {
        model: GEMINI_MODEL,
        backoffMs: 0,
        timeoutMs: PRIMARY_ATTEMPT_TIMEOUT_MS,
        kind: 'primary' as const,
      },
      {
        model: GEMINI_MODEL,
        backoffMs: PRIMARY_RETRY_BACKOFF_MS,
        timeoutMs: PRIMARY_RETRY_TIMEOUT_MS,
        kind: 'primary_retry' as const,
      },
      {
        model: GEMINI_FALLBACK_MODEL,
        backoffMs: FALLBACK_BACKOFF_MS,
        timeoutMs: FALLBACK_ATTEMPT_TIMEOUT_MS,
        kind: 'fallback_model' as const,
      },
    ];

    let lastError: unknown;
    let primaryError: unknown = null;
    let primaryNotFound = false;

    for (const attempt of modelAttempts) {
      if (signal?.aborted) {
        throw createAbortError();
      }

      if (attempt.kind === 'primary_retry' && primaryNotFound) {
        continue;
      }

      if (attempt.kind === 'fallback_model' && isFallbackDailyQuotaInCooldown(nowFn())) {
        console.warn(
          `[geminiService] Skipping fallback model (${GEMINI_FALLBACK_MODEL}) while in daily-quota cooldown; preserving original primary error.`
        );
        continue;
      }

      const effectiveBackoffMs =
        attempt.kind === 'fallback_model' && primaryNotFound ? 300 : attempt.backoffMs;
      if (effectiveBackoffMs > 0) {
        await sleepWithAbort(effectiveBackoffMs, signal);
      }

      const startedAt = Date.now();
      try {
        const rawText = await invokeModel(
          attempt.model,
          systemInstruction,
          contents,
          attempt.timeoutMs,
          signal
        );
        const parsed = parseAndSanitizeGeminiResponse(
          rawText,
          req.profile,
          req.flow ?? 'idle',
          req.step ?? 'welcome',
          req.lastRecommendedIds ?? [],
          hint.nextPendingQueryText,
          catalog.availableProducts,
          attempt.model,
          visitorConversationText
        );

        // Post-Gemini confidential output leak protection (second layer)
        if (containsConfidentialOutputLeak(parsed.replyText)) {
          return {
            ...parsed,
            replyText: CONFIDENTIAL_REFUSAL_MESSAGE,
            recommendations: [],
            recommendationReasons: {},
          };
        }

        // Recommendation intent is not discarded merely because the same message also
        // contains a commercial question; preserve the options and keep the WhatsApp handoff.
        const hasPendingRecommendationFollowUp =
          isOlfactoryProfileInquiry(req.message) &&
          isRecommendationRequest([...recentVisitorHistory.slice(-4), req.message].join(' ')) &&
          Boolean(effectiveGenderHint);
        // Pergunta sobre os perfumes de cima ("qual a fixação deles?"): é explicação, não escolha de perfumes.
        // Sem isso, o sistema escolhia outros cards e trocava a explicação da IA por "Separei 3 opções...".
        const answeringAboutShown = Boolean(options.vagueAnswerResolved);
        const shouldRenderRecommendationSelection =
          !answeringAboutShown &&
          commercialIntent !== 'mixed' &&
          (isRecommendationRequest(req.message) || hasPendingRecommendationFollowUp);
        if (answeringAboutShown || (!explicitViewRequest && !shouldRenderRecommendationSelection)) {
          parsed.recommendations = [];
          parsed.recommendationReasons = {};
        }

        const hasOlfactoryDirection =
          isOlfactoryProfileInquiry(visitorConversationText) ||
          Boolean(req.profile?.preferredFamily || req.profile?.preferredIntensity);
        if (
          shouldRenderRecommendationSelection &&
          hasOlfactoryDirection &&
          effectiveGenderHint &&
          parsed.recommendations.length < 3
        ) {
          const fallbackQuery = [
            ...recentGenderTexts.slice(-4),
            req.message,
            req.profile?.familyLabel ?? '',
            req.profile?.intensityLabel ?? '',
            req.profile?.occasionLabel ?? '',
          ].filter(Boolean).join(' ');

          const fallbackProducts = selectFallbackRecommendationProducts(
            fallbackQuery,
            catalog.availableProducts,
            effectiveGenderHint,
            req.lastRecommendedIds ?? [],
            req.profile
          );
          const existingIds = new Set(parsed.recommendations.map((product) => product.id));
          const additions = fallbackProducts.filter((product) => !existingIds.has(product.id));
          const combined = [...parsed.recommendations, ...additions].slice(0, 3);

          if (combined.length > parsed.recommendations.length) {
            parsed.recommendations = combined;
            parsed.recommendationReasons = {
              ...parsed.recommendationReasons,
              ...Object.fromEntries(
                additions.map((product) => [
                  product.id,
                  buildProtectedOlfactorySummary(product),
                ])
              ),
            };
            parsed.lastRecommendedIds = Array.from(
              new Set([...parsed.lastRecommendedIds, ...additions.map((product) => product.id)])
            ).slice(-24);
            parsed.step = 'recommended';
          }
        }

        // Regra comercial dos cards: quando o gênero foi identificado, 2 do gênero + 1 unissex
        // (ou 3 unissex). Aplicada no código, não só no prompt, sobre o que o Gemini escolheu.
        if (
          shouldRenderRecommendationSelection &&
          !explicitViewRequest &&
          effectiveGenderHint &&
          parsed.recommendations.length > 0
        ) {
          const compositionQuery = [
            ...recentGenderTexts.slice(-4),
            req.message,
            req.profile?.familyLabel ?? '',
            req.profile?.intensityLabel ?? '',
            req.profile?.occasionLabel ?? '',
          ].filter(Boolean).join(' ');
          const alreadyShownIds = req.lastRecommendedIds ?? [];
          const composition = enforceRecommendationComposition(
            parsed.recommendations,
            findCompositionCandidates(
              compositionQuery,
              catalog.availableProducts,
              effectiveGenderHint,
              alreadyShownIds,
              req.profile
            ),
            effectiveGenderHint,
            alreadyShownIds
          );
          if (composition.dropped.length > 0 || composition.added.length > 0) {
            const droppedIds = new Set(composition.dropped.map((product) => product.id));
            parsed.recommendations = composition.products;
            parsed.recommendationReasons = {
              ...Object.fromEntries(
                Object.entries(parsed.recommendationReasons ?? {}).filter(([id]) => !droppedIds.has(id))
              ),
              ...Object.fromEntries(
                composition.added.map((product) => [product.id, buildProtectedOlfactorySummary(product)])
              ),
            };
            parsed.lastRecommendedIds = Array.from(
              new Set([
                ...parsed.lastRecommendedIds.filter((id) => !droppedIds.has(id) || alreadyShownIds.includes(id)),
                ...composition.added.map((product) => product.id),
              ])
            ).slice(-24);
            parsed.step = 'recommended';
          }
        }

        // Pedido específico (Luciano 15/12 20h03): tamanho ("100 ml") e/ou quantidade de um gênero
        // ("3 opções de perfumes masculinos"). É pedido, não sugestão: todos no tamanho, e só o gênero pedido
        // quando ele pede a quantidade. Pedido comum segue a regra 2+1 de cima.
        const especifico = pedidoEspecifico(req.message, effectiveGenderHint);
        const aplicaPedidoEspecifico =
          Boolean(especifico) && !answeringAboutShown && (shouldRenderRecommendationSelection || explicitViewRequest);
        if (especifico && aplicaPedidoEspecifico) {
          const alreadyShownIds = req.lastRecommendedIds ?? [];
          const query = [
            ...recentGenderTexts.slice(-4),
            req.message,
            req.profile?.familyLabel ?? '',
            req.profile?.intensityLabel ?? '',
            req.profile?.occasionLabel ?? '',
          ].filter(Boolean).join(' ');
          const ranked = effectiveGenderHint
            ? findCompositionCandidates(query, catalog.availableProducts, effectiveGenderHint, alreadyShownIds, req.profile)
            : [];
          const escolha = escolherParaPedido(
            especifico,
            effectiveGenderHint,
            parsed.recommendations,
            ranked,
            catalog.availableProducts,
            alreadyShownIds
          );
          const novos = new Set(escolha.products.map((product) => product.id));
          parsed.recommendations = escolha.products;
          parsed.recommendationReasons = Object.fromEntries(
            escolha.products.map((product) => [
              product.id,
              parsed.recommendationReasons?.[product.id] ?? buildProtectedOlfactorySummary(product),
            ])
          );
          parsed.lastRecommendedIds = Array.from(
            new Set([
              ...parsed.lastRecommendedIds.filter((id) => novos.has(id) || alreadyShownIds.includes(id)),
              ...escolha.products.map((product) => product.id),
            ])
          ).slice(-24);
          parsed.step = 'recommended';
          parsed.replyText = textoPedidoEspecifico(
            escolha.products.length,
            effectiveGenderHint,
            especifico,
            escolha.semUnissexNoTamanho
          );
        }

        if (parsed.recommendations.length > 0 && !aplicaPedidoEspecifico) {
          const count = parsed.recommendations.length;
          const singleFamily = count === 1 ? parsed.recommendations[0]?.familyLabel?.toLowerCase() : '';
          parsed.replyText = count === 1
            ? `Separei 1 opção com perfil ${singleFamily || 'olfativo'} que combina com o que você procura. Se quiser, posso apresentar outras opções ou explorar fragrâncias diferentes.`
            : `Separei ${count} opções que combinam com o que você procura. Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.`;
        }

        if (commercialIntent === 'mixed') {
          // Preserve olfactory recommendations while adding the same deterministic
          // delivery options and address-based quote guidance used by direct questions.
          if (isDeliveryOptionsInquiry(req.message)) {
            parsed.replyText = `${parsed.replyText.trim()}\n\n${buildDeliveryOptionsReply()}`;
          }
          return {
            ...parsed,
            showWhatsAppCta: true,
          };
        }

        return parsed;
      } catch (error) {
        lastError = error;
        if (attempt.model === GEMINI_MODEL) {
          primaryError = error;
        }

        if (signal?.aborted) {
          throw createAbortError();
        }

        const errObj = error as { status?: number; name?: string; message?: string } | null;
        console.warn(
          `[geminiService] Attempt failed (model=${attempt.model}, kind=${attempt.kind}, status=${errObj?.status ?? 'unknown'}, name=${errObj?.name ?? 'Error'}, elapsedMs=${Date.now() - startedAt})`
        );

        if (attempt.model === GEMINI_MODEL) {
          // Never retry or fall back on daily quota exhaustion or temporary per-minute 429 on primary
          if (isDailyQuotaExhaustedError(error) || isPerMinuteRateLimitError(error)) {
            throw error;
          }

          if (isModelNotFoundError(error)) {
            primaryNotFound = true;
            continue;
          }

          if (!isTransientRetryableError(error, signal)) {
            throw error;
          }
        } else {
          // Fallback attempt failed: if fallback hit daily/minute 429, activate cooldown (for daily)
          // and preserve the original primary model error instead of masking it as primary quota exhaustion.
          if (isDailyQuotaExhaustedError(error)) {
            markFallbackDailyQuotaExhausted(nowFn());
            console.warn(
              `[geminiService] Fallback model (${GEMINI_FALLBACK_MODEL}) hit daily quota; cooldown active for ${Math.round(FALLBACK_DAILY_QUOTA_COOLDOWN_MS / 60000)}m.`
            );
            throw primaryError ?? error;
          }

          if (isPerMinuteRateLimitError(error)) {
            throw primaryError ?? error;
          }

          throw error;
        }
      }
    }

    throw primaryError ?? lastError;
  };

  // Plano C mais cedo: num pedido de perfume, se a IA ainda não respondeu em PLAN_C_AFTER_MS,
  // o sistema já entrega os cards (o cliente não fica ~20 s esperando). Se não for pedido de
  // perfume, o plano C não age e a conversa continua esperando a IA até o limite da corrida.
  const planCAfterMs = options.planCAfterMs ?? PLAN_C_AFTER_MS;
  const modelReply = runModelAttempts();
  modelReply.catch(() => undefined); // se o plano C vencer, a resposta atrasada da IA é ignorada
  let earlyPlanCTimer: ReturnType<typeof setTimeout> | undefined;
  const earlyPlanC = new Promise<ChatApiResponse>((resolve) => {
    earlyPlanCTimer = setTimeout(() => {
      if (signal?.aborted) return;
      const planC = buildPlanCReply(req, catalog, effectiveGenderHint, recentVisitorHistory);
      if (!planC) return;
      console.warn(`[planoC] a IA não respondeu em ${planCAfterMs} ms; cards escolhidos pelo sistema: ${planC.recommendations.map((p) => p.code).join(', ')}`);
      resolve(planC);
    }, planCAfterMs);
  });

  try {
    const reply = await Promise.race([modelReply, earlyPlanC]);
    // Promessa vazia (08/12): a resposta diz "separei 3 opções" mas não traz nenhum perfume (nem card nem
    // código no texto). Num pedido de perfume, o sistema escolhe os cards (plano C) em vez da promessa vazia.
    if (reply.model !== 'backend-plano-c' && promisesOptionsWithoutProducts(reply)) {
      const planC = buildPlanCReply(req, catalog, effectiveGenderHint, recentVisitorHistory);
      if (planC) {
        console.warn(`[planoC] a resposta prometeu opções sem perfumes; cards escolhidos pelo sistema: ${planC.recommendations.map((p) => p.code).join(', ')}`);
        return planC;
      }
    }
    return reply;
  } catch (error) {
    // Plano C: nenhum modelo respondeu (ocupado, demora, cota). Se é pedido de perfume,
    // o próprio sistema escolhe os cards (regra 2+1) para o cliente nunca ficar sem resposta.
    const clientGone = signal?.aborted || (error as { name?: string } | null)?.name === 'AbortError';
    if (clientGone) console.warn('[planoC] não aplicado: o cliente saiu da conversa');
    const planC = clientGone ? null : buildPlanCReply(req, catalog, effectiveGenderHint, recentVisitorHistory);
    if (planC) {
      const e = error as { status?: number; name?: string; code?: string } | null;
      console.warn(`[planoC] modelos indisponíveis (${e?.code ?? e?.status ?? e?.name ?? 'erro'}); cards escolhidos pelo sistema: ${planC.recommendations.map((p) => p.code).join(', ')}`);
      return planC;
    }
    throw error;
  } finally {
    clearTimeout(earlyPlanCTimer);
  }
}
