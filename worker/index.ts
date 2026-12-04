import {
  mapGeminiErrorToFriendlyResponse,
  validateChatApiRequest,
} from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import { getRealCatalogSnapshot } from '../server/catalogService.ts';
import { generateABConsultantReply, tryFastBackendReply } from '../server/geminiService.ts';
import { ChatRateLimiter } from '../server/rateLimiter.ts';
import { createGeminiRestCall } from './gemini.ts';
import { CircuitBreaker } from '../server/circuitBreaker.ts';
import {
  GEMINI_PRIMARY_MODEL, GEMINI_SECONDARY_MODEL, PRIMARY_TIMEOUT_MS,
  PRIMARY_RETRY_BACKOFF_MS, PRIMARY_RETRY_ONLY_IF_FAILED_WITHIN_MS,
  PRIMARY_RETRY_TIMEOUT_MS, SECONDARY_TIMEOUT_MS, WORKERS_AI_MODEL,
  WORKERS_AI_LABEL, WORKERS_AI_TIMEOUT_MS
} from '../server/chainConfig.ts';
import { type AiBinding, createWorkersAiCall, GEMMA_FORMAT_INSTRUCTION } from './workersai.ts';
import { enforceCatalogFacts, auditCatalogFacts, hasInstructionLeak, SAFE_CATALOG_FALLBACK_TEXT } from '../server/catalogGuard.ts';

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
  return new Response(JSON.stringify(body), {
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

const CATALOG_ERROR = {
  code: 'CATALOG_UNAVAILABLE',
  error: 'Não foi possível consultar o catálogo atualizado da Artesanal Blumenau neste momento.',
};

async function handleCatalog(url: URL): Promise<Response> {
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
      products: items,
      stats: snapshot.stats,
      catalogUrl: snapshot.catalogUrl,
      fetchedAt: snapshot.fetchedAt,
    });
  } catch (error) {
    console.error('[/api/catalog]', error instanceof Error ? error.message : String(error));
    return json(CATALOG_ERROR, 503);
  }
}

async function handleCatalogItem(rawCode: string): Promise<Response> {
  const code = rawCode.trim();
  if (!SAFE_CODE_PARAM.test(code)) return json({ error: 'Código de perfume inválido.' }, 400);
  try {
    const snapshot = await getRealCatalogSnapshot();
    const upper = code.toUpperCase();
    const found = snapshot.products.find(
      (item) => item.id.toUpperCase() === upper || item.code?.toUpperCase() === upper
    );
    if (!found) return json({ error: 'Perfume não encontrado no catálogo.' }, 404);
    return json({ product: found, catalogUrl: snapshot.catalogUrl, fetchedAt: snapshot.fetchedAt });
  } catch (error) {
    console.error('[/api/catalog/:codigo]', error instanceof Error ? error.message : String(error));
    return json(CATALOG_ERROR, 503);
  }
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  if ((env.CONSULTOR_ATIVO ?? 'true').trim().toLowerCase() === 'false') {
    return json({ code: 'CONSULTANT_DISABLED', error: 'O atendimento automático está temporariamente indisponível. Você pode continuar pelo WhatsApp da Artesanal Blumenau.' }, 503);
  }
  let rawBody: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return json({ error: 'Mensagem muito grande.' }, 413);
    rawBody = JSON.parse(text);
  } catch {
    return json({ error: 'Corpo da requisição inválido.' }, 400);
  }

  const validation = validateChatApiRequest(rawBody);
  if (!validation.ok) return json(validation.error, 400);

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
    const fastReply = tryFastBackendReply(validation.data);
    if (fastReply) return json(fastReply);

    const catalog = await getRealCatalogSnapshot();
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
    const tiers = [
      {
        id: 'primary', model: GEMINI_PRIMARY_MODEL, timeoutMs: PRIMARY_TIMEOUT_MS,
        retry: true, invoke: googleCall,
      },
      {
        id: 'secondary', model: GEMINI_SECONDARY_MODEL, timeoutMs: SECONDARY_TIMEOUT_MS,
        retry: false, invoke: googleCall,
      },
      ...(env.AI ? [{
        id: 'edge', model: WORKERS_AI_MODEL, label: WORKERS_AI_LABEL,
        timeoutMs: WORKERS_AI_TIMEOUT_MS, retry: false,
        invoke: async (model, prompt, contents, timeout, signal) => {
          if (simulation === 'tudo-fora') throw Object.assign(new Error('Simulated Workers AI 503'), { status: 503 });
          if (simulation === 'gemma-alucina') return JSON.stringify({ replyText: 'O ABM056 custa R$ 10,00 e o ABX999 é uma ótima escolha.', flow: 'idle', step: 'welcome', awaitingPerfumeConfirmation: false, recommendedSlotIds: ['ABX999'] });
          return createWorkersAiCall(env.AI!)(model, prompt, contents, timeout, signal);
        },
      }] : []),
    ];
    let successfulTier: (typeof tiers)[number] | undefined;
    let chainPromise: Promise<string> | undefined;
    const invokeChain = async (
      _legacyModel: string, systemInstruction: string, contents: unknown,
      _legacyTimeout: number, signal?: AbortSignal
    ): Promise<string> => {
      if (!chainPromise) {
        chainPromise = (async () => {
          const eligible = tiers.filter(tier => modelBreaker.canTry(tier.id));
          const ordered = eligible.length ? eligible : tiers;
          const errors: unknown[] = [];
          for (const tier of ordered) {
            const attempts = tier.retry ? 2 : 1;
            let lastFailure: unknown;
            for (let attempt = 0; attempt < attempts; attempt++) {
              if (signal?.aborted) throw Object.assign(new Error('Client request aborted'), { name: 'AbortError' });
              if (attempt > 0) await new Promise(resolve => setTimeout(resolve, PRIMARY_RETRY_BACKOFF_MS));
              const started = Date.now();
              try {
                const output = await tier.invoke(
                  tier.model,
                  tier.id === 'edge' ? systemInstruction + '\n\n' + GEMMA_FORMAT_INSTRUCTION : systemInstruction,
                  contents,
                  attempt > 0 ? PRIMARY_RETRY_TIMEOUT_MS : tier.timeoutMs,
                  signal
                );
                const parsed = JSON.parse(output);
                if (!parsed || typeof parsed !== 'object' || typeof parsed.replyText !== 'string') {
                  throw Object.assign(new Error('Resposta JSON inválida do modelo.'), { status: 502 });
                }
                successfulTier = tier;
                modelBreaker.recordSuccess(tier.id);
                return output;
              } catch (error) {
                lastFailure = error;
                errors.push(error);
                const e = error as { status?: number; name?: string; message?: string };
                // Registro para o painel da Cloudflare: qual modelo falhou e por quê (nunca a chave).
                console.warn(
                  `[chain] ${tier.id} (${tier.model}) falhou na tentativa ${attempt + 1}: status=${e?.status ?? e?.name ?? 'desconhecido'} ` +
                  String(e?.message ?? '').replace(/\s+/g, ' ').slice(0, 200)
                );
                const daily = /PerDay|RequestsPerDay|daily quota/i.test(String(e?.message ?? ''));
                const minute = e?.status === 429 && !daily;
                if (daily) modelBreaker.openFor(tier.id, 'daily_quota');
                else if (minute) modelBreaker.openFor(tier.id, 'rate_limit');
                else if (e?.status === 401 || e?.status === 403 || e?.status === 404) modelBreaker.openFor(tier.id, 'config');
                else modelBreaker.recordFailure(tier.id);
                const transient = e?.name === 'TimeoutError' || e?.status === 408 || (typeof e?.status === 'number' && e.status >= 500);
                if (!(attempt === 0 && tier.retry && transient && Date.now() - started <= PRIMARY_RETRY_ONLY_IF_FAILED_WITHIN_MS)) break;
              }
            }
            // A daily quota exhaustion is a project/model stop condition for this request:
            // do not spend another request on the secondary Google model.
            if (errors.some(error => {
              const e = error as { status?: number; message?: string };
              return e?.status === 429 && /PerDay|RequestsPerDay|daily quota/i.test(String(e?.message ?? ''));
            })) break;
            if (!lastFailure) continue;
          }
          const nonQuota = errors.find(error => {
            const e = error as { status?: number; message?: string };
            return !(e?.status === 429 || /PerDay|RequestsPerDay|daily quota/i.test(String(e?.message ?? '')));
          });
          throw nonQuota ?? errors[0] ?? new Error('Nenhum modelo da cadeia respondeu.');
        })();
      }
      return chainPromise;
    };
    const result = await generateABConsultantReply(validation.data, catalog, {
      signal: request.signal,
      callModel: invokeChain as never,
    });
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path.startsWith('/api/')) {
      if (path === '/api/config' && request.method === 'GET') {
        return json({ consultantEnabled: (env.CONSULTOR_ATIVO ?? 'true').trim().toLowerCase() !== 'false' });
      }
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true, status: 'healthy' });
      }
      if (path === '/api/catalog' && request.method === 'GET') return handleCatalog(url);
      if (path.startsWith('/api/catalog/') && request.method === 'GET') {
        try {
          return handleCatalogItem(decodeURIComponent(path.slice('/api/catalog/'.length)));
        } catch {
          return json({ error: 'Código de perfume inválido.' }, 400);
        }
      }
      if (path === '/api/chat' && request.method === 'POST') return handleChat(request, env);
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