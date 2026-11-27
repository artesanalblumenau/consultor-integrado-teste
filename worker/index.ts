import {
  mapGeminiErrorToFriendlyResponse,
  validateChatApiRequest,
} from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import { getRealCatalogSnapshot } from '../server/catalogService.ts';
import { generateABConsultantReply, tryFastBackendReply } from '../server/geminiService.ts';
import { ChatRateLimiter } from '../server/rateLimiter.ts';
import { createGeminiRestCall } from './gemini.ts';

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
}

const SAFE_CODE_PARAM = /^[A-Za-z0-9_-]{2,32}$/;
const MAX_BODY_CHARS = 1_000_000;

// Memória por instância do Worker (não é compartilhada entre todas as instâncias da Cloudflare).
const chatRateLimiter = new ChatRateLimiter();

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

  const guard = chatRateLimiter.tryAcquire(clientIp(request), validation.data.message);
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
    const result = await generateABConsultantReply(validation.data, catalog, {
      signal: request.signal,
      callModel: createGeminiRestCall(env.GEMINI_API_KEY_NEW?.trim() ?? '') as never,
    });
    return json(result);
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
