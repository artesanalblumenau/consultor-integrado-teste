import { loadApprovedSeaNotes } from './approvedNotes.ts';
import { sheetSaysConsultantOff, trocarWhatsapp } from './consultorSheetSwitch.ts';
import {
  mapGeminiErrorToFriendlyResponse,
  validateChatApiRequest,
} from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import { getRealCatalogSnapshot, usarReservaDoSite } from '../server/catalogService.ts';
import { lerReserva } from '../src/domain/listaReserva.ts';
import { generateABConsultantReply, tryFastBackendReply } from '../server/geminiService.ts';
import { ChatRateLimiter } from '../server/rateLimiter.ts';
import { repassarParaPlanilha } from './carrinho.ts';
import { fidelidadeStatus, handleFidelidade, handleFidelidadeStatus } from './fidelidade.ts';
import { buildLoyaltyReply, isLoyaltyQuestion } from '../server/fidelidadeChat.ts';
import { buildCadernoReply, codigoDaConversa, ehConversaDeTeste, limparPergunta, quemRespondeu } from '../server/caderno.ts';
import { loadCadernoRespostas, registrarConversa } from './caderno.ts';
import { createGeminiRestCall } from './gemini.ts';
import { CircuitBreaker } from '../server/circuitBreaker.ts';
import {
  GEMINI_PRIMARY_MODEL, GEMINI_SECONDARY_MODEL, PRIMARY_TIMEOUT_MS,
  WORKERS_AI_MODEL, WORKERS_AI_LABEL,
  HEDGE_SECONDARY_AFTER_MS, HEDGE_EDGE_AFTER_MS, CHAIN_DEADLINE_MS, CHAIN_TIER_TIMEOUT_MS
} from '../server/chainConfig.ts';
import { runModelChain, type ChainTier } from '../server/modelChain.ts';
import { type AiBinding, createWorkersAiCall, GEMMA_FORMAT_INSTRUCTION } from './workersai.ts';
import { enforceCatalogFacts, auditCatalogFacts, hasInstructionLeak, SAFE_CATALOG_FALLBACK_TEXT } from '../server/catalogGuard.ts';
import { handleFrete, handleFreteChave, handleFreteStatus } from './frete.ts';
import vitrine from '../administrativo/vitrine.json';
import reservaPrivada from '../server/reservaPrivada.json';
import { CABECALHO_PREVIA, buscaPeloNome, INSTRUCAO_SEM_NOMES, linhasSemNome, produtoSemNome, respostaSemNomes } from '../src/domain/vitrineAb.ts';
import { handleFrasco } from './frasco.ts';
import { type Candidata, nomeDaCandidata, PERGUNTAS_DO_TESTE, podeTestar, resultadoDoTeste, situacaoDasIas } from './ia.ts';

/**
 * Cloudflare Worker do Consultor AB.
 * - /api/*  -> lógica do consultor (mesmas regras do server.ts, sem Express)
 * - o resto -> arquivos do site (pasta dist) servidos pelo Cloudflare, de graça e sem limite
 */
export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GEMINI_API_KEY_NEW?: string;
  APPS_SCRIPT_CATALOG_URL?: string;
  CATALOG_BASE_URL?: string;
  CONSULTOR_ATIVO?: string;
  /** Apps Script da planilha MENSAGENS DO SITE (definido no wrangler.jsonc). Sem ele, vale só CONSULTOR_ATIVO. */
  MENSAGENS_SITE_URL?: string;
  /** Script "Rotinas de Notas" (aba "Notas" da planilha Avaliacoes): notas aprovadas no grupo Mar. */
  NOTAS_APROVADAS_URL?: string;
  /** Script da planilha Google "Fidelidade AB" (programa de fidelidade). Sem ele, a consulta diz "em breve". */
  FIDELIDADE_URL?: string;
  /** Planilha "Caderno de Perguntas AB": perguntas que o consultor não soube + respostas aprovadas pelo Luciano. */
  CADERNO_URL?: string;
  /** Melhor Envio (frete): segredos colocados pelo Luciano na Cloudflare. O real vale antes do sandbox. */
  MELHOR_ENVIO_TOKEN?: string;
  MELHOR_ENVIO_TOKEN_SANDBOX?: string;
  AI?: AiBinding;
  ESPIAO_TOKEN?: string;
}

const SAFE_CODE_PARAM = /^[A-Za-z0-9_-]{2,32}$/;
const MAX_BODY_CHARS = 1_000_000;
type EspiaoSimulation =
  | 'primario-fora' | 'primario-504' | 'primario-429-minuto' | 'primario-429-diario'
  | 'primario-modelo-inexistente' | 'primario-sem-permissao' | 'google-fora'
  | 'google-timeout' | 'tudo-fora' | 'gemma-alucina';
const ESPIAO_SIMULATIONS: EspiaoSimulation[] = [
  'primario-fora','primario-504','primario-429-minuto','primario-429-diario',
  'primario-modelo-inexistente','primario-sem-permissao','google-fora',
  'google-timeout','tudo-fora','gemma-alucina'
];
function readEspiaoSimulation(request: Request, env: Env): EspiaoSimulation | null {
  const token = env.ESPIAO_TOKEN?.trim();
  if (!token || request.headers.get('x-espiao-token') !== token) return null;
  const value = request.headers.get('x-espiao-simular') as EspiaoSimulation | null;
  return value && ESPIAO_SIMULATIONS.includes(value) ? value : null;
}
function simulatedGoogleFailure(simulation: EspiaoSimulation | null, model: string): Error | null {
  const error = (status: number, body: string) => Object.assign(new Error(body), { status });
  const quota = 'type.googleapis.com/google.rpc.QuotaFailure';
  if (simulation === 'primario-504') return error(504, JSON.stringify({ error: { code: 504, status: 'DEADLINE_EXCEEDED', message: 'Simulated deadline exceeded.' } }));
  if (simulation === 'primario-429-minuto') return error(429, JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'retry in 23s', details: [{ '@type': quota, violations: [{ quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] }] } }));
  if (simulation === 'primario-429-diario') return error(429, JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'daily quota', details: [{ '@type': quota, violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } }));
  if (simulation === 'primario-modelo-inexistente') return error(404, JSON.stringify({ error: { code: 404, status: 'NOT_FOUND', message: `models/${model} not found` } }));
  if (simulation === 'primario-sem-permissao') return error(403, JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Simulated permission denied.' } }));
  return null;
}

// Memória por instância do Worker (não é compartilhada entre todas as instâncias da Cloudflare).
// Limites principais por sessão de navegador, com proteção secundária mais ampla por IP.
const sessionRateLimiter = new ChatRateLimiter({
  maxRequestsPerMinutePerIp: 15,
  maxConcurrentPerIp: 20,
  maxGlobalConcurrent: Number.MAX_SAFE_INTEGER,
  maxIdenticalMessagesInWindow: 3,
});
const ipAbuseLimiter = new ChatRateLimiter({
  maxRequestsPerMinutePerIp: 600,
  maxConcurrentPerIp: Number.MAX_SAFE_INTEGER,
  maxGlobalConcurrent: Number.MAX_SAFE_INTEGER,
  maxIdenticalMessagesInWindow: Number.MAX_SAFE_INTEGER,
});
const modelBreaker = new CircuitBreaker();

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(trocarWhatsapp(JSON.stringify(body)), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

function clientIp(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP')?.trim() ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/**
 * Plano B (administrativo/vitrine.json, ADM AB menu 20): frasco AB e código no lugar da foto e do nome.
 * Desligado, só a prévia do Luciano (?vitrine=previa) pede assim; o cliente não vê diferença nenhuma.
 */
const vitrineLigada = (request: Request, url: URL) =>
  vitrine.frascoAB === true || url.searchParams.get('vitrine') === 'previa' || request.headers.get(CABECALHO_PREVIA) === 'previa';

async function handleVitrine(url: URL, busca: boolean): Promise<Response> {
  try {
    const { linhas = [], fetchedAt } = await getRealCatalogSnapshot();
    return json(busca ? buscaPeloNome(linhas, url.searchParams.get('q')) : { linhas: linhasSemNome(linhas), quando: fetchedAt });
  } catch (error) {
    console.error('[/api/vitrine]', error instanceof Error ? error.message : String(error));
    return json(CATALOG_ERROR, 503);
  }
}

/** A resposta do consultor sai sem nome de perfume e de marca (a planilha Conversas continua com o texto completo). */
async function semNomes(resposta: Response): Promise<Response> {
  if (!resposta.ok) return resposta;
  const { products } = await getRealCatalogSnapshot().catch(() => ({ products: [] }));
  return new Response(JSON.stringify(respostaSemNomes(await resposta.json(), products)), { status: resposta.status, headers: resposta.headers });
}

const CATALOG_ERROR = {
  code: 'CATALOG_UNAVAILABLE',
  error: 'Não foi possível consultar o catálogo atualizado da Artesanal Blumenau neste momento.',
};

async function handleCatalog(url: URL, semNome = false): Promise<Response> {
  try {
    const snapshot = await getRealCatalogSnapshot();
    const availableOnly = (url.searchParams.get('availableOnly') ?? '').toLowerCase() === 'true';
    const family = (url.searchParams.get('family') ?? '').trim().toLowerCase();
    const gender = (url.searchParams.get('gender') ?? '').trim().toLowerCase();
    const q = normalizeSearchableText((url.searchParams.get('q') ?? '').slice(0, 120));

    let items = availableOnly ? snapshot.availableProducts : snapshot.products;
    if (family && family !== 'todos') items = items.filter((item) => item.family === family);
    if (gender && gender !== 'todos') {
      items = items.filter(
        (item) => item.genderProfile === gender || normalizeSearchableText(item.genderLabel) === gender
      );
    }
    if (q) {
      items = items.filter((item) =>
        normalizeSearchableText(
          `${item.code ?? ''} ${item.name} ${item.referenceBrand ?? ''} ${item.familyLabel} ${item.notesText ?? ''}`
        ).includes(q)
      );
    }
    return json({
      products: semNome ? items.map(produtoSemNome) : items,
      stats: snapshot.stats,
      catalogUrl: snapshot.catalogUrl,
      fetchedAt: snapshot.fetchedAt,
    });
  } catch (error) {
    console.error('[/api/catalog]', error instanceof Error ? error.message : String(error));
    return json(CATALOG_ERROR, 503);
  }
}

async function handleCatalogItem(rawCode: string, semNome = false): Promise<Response> {
  const code = rawCode.trim();
  if (!SAFE_CODE_PARAM.test(code)) return json({ error: 'Código de perfume inválido.' }, 400);
  try {
    const snapshot = await getRealCatalogSnapshot();
    const upper = code.toUpperCase();
    const found = snapshot.products.find(
      (item) => item.id.toUpperCase() === upper || item.code?.toUpperCase() === upper
    );
    if (!found) return json({ error: 'Perfume não encontrado no catálogo.' }, 404);
    return json({ product: semNome ? produtoSemNome(found) : found, catalogUrl: snapshot.catalogUrl, fetchedAt: snapshot.fetchedAt });
  } catch (error) {
    console.error('[/api/catalog/:codigo]', error instanceof Error ? error.message : String(error));
    return json(CATALOG_ERROR, 503);
  }
}

/** Consultor ligado? Desliga se o painel da Cloudflare (CONSULTOR_ATIVO=false) OU a planilha disser DESATIVADO. */
async function consultantEnabled(env: Env): Promise<boolean> {
  if ((env.CONSULTOR_ATIVO ?? 'true').trim().toLowerCase() === 'false') return false;
  try {
    const sheetUrl = env.MENSAGENS_SITE_URL?.trim();
    if (!sheetUrl) return true;
    return !(await sheetSaysConsultantOff(sheetUrl));
  } catch (error) {
    // Erro inesperado ao conferir a planilha: segue ligado (nunca derrubar o atendimento com erro 1101).
    console.warn('[consultor] erro ao conferir a chave da planilha (segue ligado):', error instanceof Error ? error.message : String(error));
    return true;
  }
}

/** `candidata`: teste da ADM AB (menu 14). Responde só com essa IA, sem Caderno, sem reserva e sem mexer no disjuntor do site. */
async function handleChat(request: Request, env: Env, candidata?: Candidata, semNome = false): Promise<Response> {
  // Primeiro confere o pedido (sem internet): pedido que vai ser recusado não lê planilha nenhuma (16/12).
  const panelOff = (env.CONSULTOR_ATIVO ?? 'true').trim().toLowerCase() === 'false';
  let bodyError: Response | null = null;
  let rawBody: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) bodyError = json({ error: 'Mensagem muito grande.' }, 413);
    else rawBody = JSON.parse(text);
  } catch {
    bodyError = json({ error: 'Corpo da requisição inválido.' }, 400);
  }
  const validation = bodyError ? null : validateChatApiRequest(rawBody);
  if (panelOff || !validation?.ok) {
    if (!(await consultantEnabled(env))) {
      return json({ code: 'CONSULTANT_DISABLED', error: 'O atendimento automático está temporariamente indisponível. Você pode continuar pelo WhatsApp da Artesanal Blumenau.' }, 503);
    }
    if (bodyError) return bodyError;
    if (validation && !validation.ok) return json(validation.error, 400);
  }
  if (!validation?.ok) return json({ error: 'Corpo da requisição inválido.' }, 400);

  // Planilhas do Google lidas AO MESMO TEMPO (teste de carga de 16/12: uma atrás da outra somavam ~8 s antes
  // de responder; o Caderno às vezes trava no Google). Cada leitura tem guarda própria e cache.
  const enabledPromise = consultantEnabled(env);
  const cadernoPromise = loadCadernoRespostas(env.CADERNO_URL);
  const catalogPromise = getRealCatalogSnapshot();
  catalogPromise.catch(() => {}); // o erro é tratado onde o catálogo é usado
  const seaNotesPromise = loadApprovedSeaNotes(env.NOTAS_APROVADAS_URL);
  if (!(await enabledPromise)) {
    return json({ code: 'CONSULTANT_DISABLED', error: 'O atendimento automático está temporariamente indisponível. Você pode continuar pelo WhatsApp da Artesanal Blumenau.' }, 503);
  }

  const espiaoToken = env.ESPIAO_TOKEN?.trim();
  const espiaoAuthorized = Boolean(espiaoToken && request.headers.get('x-espiao-token') === espiaoToken);
  const simulation = readEspiaoSimulation(request, env);
  const ip = clientIp(request);
  const rawSessionId = request.headers.get('x-ab-session-id')?.trim() ?? '';
  // Session IDs are generated by the storefront; reject malformed values rather than trusting arbitrary headers.
  const sessionId = /^[a-zA-Z0-9_-]{20,100}$/.test(rawSessionId) ? rawSessionId : '';
  const sessionGuard = espiaoAuthorized
    ? { ok: true as const, release: () => {} }
    : sessionRateLimiter.tryAcquire(sessionId ? `session:${sessionId}` : `ip-fallback:${ip}`, validation.data.message);
  const ipGuard = !sessionGuard.ok || espiaoAuthorized || !sessionId
    ? { ok: true as const, release: () => {} }
    : ipAbuseLimiter.tryAcquire(ip, '');
  if (sessionGuard.ok && !ipGuard.ok) sessionGuard.release();
  const guard = !sessionGuard.ok ? sessionGuard : !ipGuard.ok ? ipGuard : {
    ok: true as const,
    release: () => { sessionGuard.release(); ipGuard.release(); },
  };
  if (!guard.ok) {
    // Diagnóstico temporário: registra apenas a categoria do bloqueio, sem IP ou conteúdo da mensagem.
    console.warn('[rate-limit] Chat request blocked', {
      reason: guard.reason,
      retryAfterSeconds: guard.retryAfterSeconds,
      route: '/api/chat',
    });
    const mapped = mapGeminiErrorToFriendlyResponse(
      Object.assign(new Error(`INTERNAL_RATE_LIMITED (${guard.reason})`), {
        code: 'INTERNAL_RATE_LIMITED',
        status: 429,
        retryAfterSeconds: guard.retryAfterSeconds,
      })
    );
    return json(mapped.body, mapped.status, { 'Retry-After': String(guard.retryAfterSeconds) });
  }

  try {
    // Caderno de perguntas (Luciano, 13/12): resposta APROVADA por ele na planilha vem primeiro, sem IA.
    const cadernoReply = candidata ? null : buildCadernoReply(validation.data, await cadernoPromise);
    if (cadernoReply) return json(cadernoReply);

    const fastReply = tryFastBackendReply(validation.data);
    if (fastReply) return json(fastReply);

    // Pergunta sobre o Programa de Fidelidade (Luciano, 13/12): resposta pronta, sem IA, só com o
    // programa ATIVO (Config B2); a data de início (B1) entra só quando preenchida. Desligado → segue para a IA.
    if (isLoyaltyQuestion(validation.data.message)) {
      const fidelidade = await fidelidadeStatus(env.FIDELIDADE_URL);
      if (fidelidade.ativa || fidelidade.encerrando) return json(buildLoyaltyReply(validation.data, fidelidade.inicio, fidelidade.encerrando));
    }

    const catalog = await catalogPromise;
    const baseGoogleCall = createGeminiRestCall(env.GEMINI_API_KEY_NEW?.trim() ?? '');
    const googleCall = async (...args: Parameters<typeof baseGoogleCall>): Promise<string> => {
      const [model, systemInstruction, contents, timeoutMs, signal] = args;
      const isPrimary = model === GEMINI_PRIMARY_MODEL;
      if (simulation === 'primario-fora' && isPrimary) {
        throw Object.assign(new Error('Simulated primary model unavailable.'), { status: 503 });
      }
      if (isPrimary) {
        const simulated = simulatedGoogleFailure(simulation, model);
        if (simulated) throw simulated;
      }
      if (simulation === 'google-fora' || simulation === 'tudo-fora' || simulation === 'gemma-alucina') {
        throw Object.assign(new Error('Simulated Google provider unavailable.'), { status: 503 });
      }
      if (simulation === 'google-timeout') {
        throw Object.assign(new Error('Simulated Google timeout.'), { name: 'TimeoutError', status: 504 });
      }
      return baseGoogleCall(model, systemInstruction, contents, timeoutMs, signal);
    };
    const tiers = candidata ? [{
      id: 'primary', model: candidata.modelo, timeoutMs: CHAIN_TIER_TIMEOUT_MS,
      invoke: (...args: Parameters<typeof baseGoogleCall>) => baseGoogleCall(...args).catch((erro) => { candidata.erro = erro; throw erro; }),
    }] satisfies ChainTier[] : [
      {
        id: 'primary', model: GEMINI_PRIMARY_MODEL, timeoutMs: PRIMARY_TIMEOUT_MS,
        invoke: googleCall,
      },
      {
        id: 'secondary', model: GEMINI_SECONDARY_MODEL, timeoutMs: CHAIN_TIER_TIMEOUT_MS,
        invoke: googleCall,
      },
      ...(env.AI ? [{
        id: 'edge', model: WORKERS_AI_MODEL, label: WORKERS_AI_LABEL,
        timeoutMs: CHAIN_TIER_TIMEOUT_MS, extraInstruction: GEMMA_FORMAT_INSTRUCTION,
        invoke: async (model: string, prompt: string, contents: unknown, timeout: number, signal?: AbortSignal) => {
          if (simulation === 'tudo-fora') throw Object.assign(new Error('Simulated Workers AI 503'), { status: 503 });
          if (simulation === 'gemma-alucina') return JSON.stringify({ replyText: 'O ABM056 custa R$ 10,00 e o ABX999 é uma ótima escolha.', flow: 'idle', step: 'welcome', awaitingPerfumeConfirmation: false, recommendedSlotIds: ['ABX999'] });
          return createWorkersAiCall(env.AI!)(model, prompt, contents, timeout, signal);
        },
      }] : []),
    ] satisfies ChainTier[];
    let successfulTier: ChainTier | undefined;
    let chainPromise: Promise<string> | undefined;
    const invokeChain = async (
      _legacyModel: string, systemInstruction: string, contents: unknown,
      _legacyTimeout: number, signal?: AbortSignal
    ): Promise<string> => {
      if (!chainPromise) {
        // Corrida entre os modelos (server/modelChain.ts): quem responder primeiro vence.
        chainPromise = runModelChain(tiers, semNome ? systemInstruction + INSTRUCAO_SEM_NOMES : systemInstruction, contents, {
          hedgeDelaysMs: [HEDGE_SECONDARY_AFTER_MS, HEDGE_EDGE_AFTER_MS],
          deadlineMs: CHAIN_DEADLINE_MS,
          signal,
          breaker: candidata ? new CircuitBreaker() : modelBreaker,
        }).then(({ output, tier }) => {
          successfulTier = tier;
          return output;
        });
      }
      return chainPromise;
    };
    const approvedSeaNotes = await seaNotesPromise;
    const result = await generateABConsultantReply(validation.data, catalog, {
      signal: request.signal,
      callModel: invokeChain as never,
      approvedSeaNotes,
    });
    // Plano C venceu (a IA demorou): a resposta é do sistema, mesmo que um modelo termine depois.
    if (result.model === 'backend-plano-c') return json(result);
    if (successfulTier?.id === 'edge') {
      if (hasInstructionLeak(result.replyText)) {
        result.replyText = SAFE_CATALOG_FALLBACK_TEXT;
        result.recommendations = [];
        result.recommendationReasons = {};
        result.showWhatsAppCta = true;
      } else {
        const guarded = enforceCatalogFacts(result, catalog.products, validation.data.message);
        if (guarded.violations.length) console.warn('[chain] Trava do catálogo acionada no Gemma:', guarded.violations.join(', '));
        return json({ ...guarded.response, model: successfulTier.label });
      }
    } else if (successfulTier) {
      const audit = auditCatalogFacts(result, catalog.products, validation.data.message);
      if (audit.length) console.warn('[chain] Auditoria de catálogo:', audit.join(', '));
    }
    // O Log do consultor mostra o modelo que respondeu de verdade (principal, reserva ou Gemma).
    return json({ ...result, ...(successfulTier ? { model: successfulTier.label ?? successfulTier.model } : {}) });
  } catch (error) {
    const mapped = mapGeminiErrorToFriendlyResponse(error);
    const upstream = typeof (error as { status?: unknown })?.status === 'number' ? (error as { status: number }).status : 'unknown';
    console.error(
      `[/api/chat] falhou (code=${mapped.body.code}, upstreamStatus=${upstream}):`,
      error instanceof Error ? error.message.slice(0, 300) : String(error)
    );
    const headers: Record<string, string> = {};
    if (mapped.body.retryAfterSeconds) headers['Retry-After'] = String(mapped.body.retryAfterSeconds);
    return json(mapped.body, mapped.status, headers);
  } finally {
    guard.release();
  }
}

async function anotarConversa(pedido: Request, resposta: Response, url: string | undefined, tempoMs = 0): Promise<void> {
  try {
    // Testes (carga, roteiro, vigias, diagnóstico, Espião) não sujam o caderno.
    if (ehConversaDeTeste(pedido.headers)) return;
    const entrada = (await pedido.json()) as { message?: unknown; history?: unknown };
    const corpo = (await resposta.json()) as { model?: unknown; replyText?: unknown; code?: unknown; message?: unknown; recommendations?: unknown };
    const pergunta = typeof entrada?.message === 'string' ? limparPergunta(entrada.message) : '';
    if (!pergunta) return;
    const texto = typeof corpo.replyText === 'string' ? corpo.replyText : typeof corpo.message === 'string' ? corpo.message : '';
    // Aba "Conversas" (Luciano, 14/12): toda pergunta de cliente, com o que o consultor respondeu.
    const perfumes = Array.isArray(corpo.recommendations)
      ? corpo.recommendations.map((p) => String((p as { code?: unknown; id?: unknown })?.code ?? (p as { id?: unknown })?.id ?? '')).filter(Boolean).join(', ')
      : '';
    const conversa = codigoDaConversa(pedido.headers.get('x-ab-session-id') ?? '');
    // 21/12 (Luciano, tarefa 47): nada vai sozinho para a aba Caderno; ele escolhe pela caixinha "Mandar para o Caderno".
    await registrarConversa(url, {
      conversa, pergunta, resposta: texto.replace(/\s+/g, ' ').trim(), perfumes, quem: quemRespondeu(corpo),
      // O que antes só o botão Log mostrava (Luciano 16/12): quanto esperou e a posição da pergunta na conversa.
      tempo: (Math.max(0, tempoMs) / 1000).toFixed(1).replace('.', ','),
      mensagem: String(mensagemNaConversa(entrada?.history)),
    });
  } catch (error) {
    console.warn('[caderno] não anotou:', error instanceof Error ? error.message : String(error));
  }
}

/** Nº da pergunta na conversa: perguntas do cliente já feitas (no histórico) + esta. */
function mensagemNaConversa(history: unknown): number {
  if (!Array.isArray(history)) return 1;
  // A página manda { sender: 'visitor' } (23/12: só olhava "role" e a planilha mostrava sempre 1).
  return history.filter((m) => {
    const turno = m as { role?: unknown; sender?: unknown } | null;
    return turno?.sender === 'visitor' || turno?.role === 'user';
  }).length + 1;
}

export default {
  async fetch(request: Request, env: Env, ctx?: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path.startsWith('/api/')) {
      // Google fora: os perfumes vêm da lista guardada no próprio site (gerador, Luciano 27/12).
      usarReservaDoSite(async () => lerReserva(reservaPrivada) ?? lerReserva(await (await env.ASSETS.fetch(new Request(new URL('/site/reserva/perfumes.json', url)))).json()));
      if (path === '/api/config' && request.method === 'GET') {
        return json({ consultantEnabled: await consultantEnabled(env) });
      }
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true, status: 'healthy' });
      }
      if (path === '/api/catalog' && request.method === 'GET') return handleCatalog(url, vitrineLigada(request, url));
      if (path === '/api/vitrine' && request.method === 'GET') return handleVitrine(url, false);
      if (path === '/api/vitrine/busca' && request.method === 'GET') return handleVitrine(url, true);
      if (path === '/api/carrinho' && request.method === 'GET') {
        // Plano B: o nome do perfume entra aqui, a caminho da planilha 5 MAIS VISTOS; nunca volta para o navegador.
        const anotar = repassarParaPlanilha(url.searchParams, async () => (await getRealCatalogSnapshot()).products);
        if (ctx) ctx.waitUntil(anotar); else await anotar;
        return json({ ok: true });
      }
      if (path.startsWith('/api/frasco/') && request.method === 'GET') return handleFrasco(path, url);
      if (path.startsWith('/api/catalog/') && request.method === 'GET') {
        try {
          return handleCatalogItem(decodeURIComponent(path.slice('/api/catalog/'.length)), vitrineLigada(request, url));
        } catch {
          return json({ error: 'Código de perfume inválido.' }, 400);
        }
      }
      if (path === '/api/chat' && request.method === 'POST') {
        const copia = env.CADERNO_URL ? request.clone() : null;
        const inicio = Date.now();
        const semNome = vitrineLigada(request, url);
        const resposta = await handleChat(request, env, undefined, semNome);
        const tempoMs = Date.now() - inicio;
        // Aba Conversas: a pergunta vai para a planilha depois da resposta, sem atrasar o cliente.
        if (copia) {
          const anotar = anotarConversa(copia, resposta.clone(), env.CADERNO_URL, tempoMs);
          if (ctx) ctx.waitUntil(anotar); else void anotar;
        }
        return semNome ? semNomes(resposta) : resposta;
      }
      if (path === '/api/fidelidade/status' && request.method === 'GET') return handleFidelidadeStatus(env.FIDELIDADE_URL);
      if (path === '/api/fidelidade' && request.method === 'GET') return handleFidelidade(url, clientIp(request), env.FIDELIDADE_URL);
      if (path === '/api/frete/status' && request.method === 'GET') return handleFreteStatus(env);
      if (path === '/api/frete/chave' && request.method === 'GET') return handleFreteChave(env);
      if (path === '/api/frete' && request.method === 'GET') {
        // Diagnóstico (Luciano 18/12): só com a senha do Espião + diag=1 (teste do GitHub); cliente nunca vê.
        const senha = env.ESPIAO_TOKEN?.trim();
        const diag = Boolean(senha && request.headers.get('x-espiao-token') === senha && url.searchParams.get('diag') === '1');
        return handleFrete(url, clientIp(request), env, Date.now(), diag);
      }
      if (path === '/api/ia' && request.method === 'GET') return json(await situacaoDasIas(env.GEMINI_API_KEY_NEW?.trim()));
      if (path === '/api/ia/testar' && request.method === 'GET') {
        const pedido = nomeDaCandidata(url);
        if (!pedido) return json({ ok: false, motivo: 'o nome desta IA não é do Google Gemini' }, 400);
        if (!podeTestar()) return json({ ok: false, motivo: 'muitos testes seguidos. Espere 10 minutos' }, 429);
        const candidata: Candidata = { modelo: pedido.modelo }, inicio = Date.now();
        const pergunta = new Request(new URL('/api/chat', url), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': clientIp(request), 'X-AB-Session-ID': `vigia-ia-${crypto.randomUUID()}` },
          body: JSON.stringify({ message: PERGUNTAS_DO_TESTE[pedido.indice].pergunta, history: [], flow: 'idle', step: 'welcome' }),
        });
        return json(await resultadoDoTeste(await handleChat(pergunta, env, candidata), candidata, pedido.indice, Date.now() - inicio));
      }
      return json({ error: 'Rota não encontrada.' }, 404);
    }

    // A raiz do Worker entrega o HTML da loja original. As URLs /site/* são servidas diretamente pelos assets.
    if (path === '/') {
      const storeUrl = new URL('/site/index.html', url.origin);
      const storeRequest = new Request(storeUrl, {
        method: 'GET',
        headers: request.headers,
      });
      const storeResponse = await env.ASSETS.fetch(storeRequest);
      if (!storeResponse.ok) return storeResponse;
      const headers = new Headers(storeResponse.headers);
      headers.set('Cache-Control', 'no-store');
      headers.set('Content-Type', 'text/html; charset=utf-8');
      return new Response(storeResponse.body, { status: storeResponse.status, headers });
    }

    return env.ASSETS.fetch(request);
  },
};