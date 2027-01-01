import { CatalogProduct } from '../domain/catalog';
import {
  ChatApiErrorResponse,
  ChatApiRequest,
  ChatApiResponse,
} from '../domain/geminiConsultant';
import { RealCatalogStats } from '../domain/realCatalog';

export interface RealCatalogApiResponse {
  products: CatalogProduct[];
  stats: RealCatalogStats;
  catalogUrl: string;
  fetchedAt: string;
}

export class ConsultantApiError extends Error {
  readonly code: ChatApiErrorResponse['code'] | 'NETWORK_ERROR' | 'TIMEOUT';
  readonly status: number;
  readonly retryAfterSeconds?: number;
  readonly showWhatsAppCta: boolean;

  constructor(
    message: string,
    code: ChatApiErrorResponse['code'] | 'NETWORK_ERROR' | 'TIMEOUT' = 'UPSTREAM_UNAVAILABLE',
    status = 503,
    options?: {
      retryAfterSeconds?: number;
      showWhatsAppCta?: boolean;
    }
  ) {
    super(message);
    this.name = 'ConsultantApiError';
    this.code = code;
    this.status = status;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.showWhatsAppCta = options?.showWhatsAppCta ?? true;
  }
}

const DEFAULT_UNAVAILABLE_MESSAGE =
  'Desculpe, ocorreu uma falha técnica temporária no Consultor AB. Você pode tentar novamente em alguns instantes ou continuar seu atendimento pelo WhatsApp da Artesanal Blumenau.';

/**
 * Browser timeout (36s) is intentionally slightly above the server's maximum
 * aligned Gemini budget (~31.2s: 16s primary + 1.2s backoff + 14s transient retry),
 * preventing premature client timeouts while ensuring prompt cleanup.
 */
const CHAT_REQUEST_TIMEOUT_MS = 36000;

// One stable anonymous identifier per browser profile; no account or personal data is collected.
let cachedAbSessionId: string | null = null;
function getAbSessionId(): string {
  if (cachedAbSessionId) return cachedAbSessionId;
  const storageKey = 'ab_consultor_session_id';
  try {
    const existing = window.localStorage.getItem(storageKey);
    if (existing && /^[a-zA-Z0-9_-]{20,100}$/.test(existing)) {
      cachedAbSessionId = existing;
      return existing;
    }
    const generated = typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID().replace(/-/g, '')
      : Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(storageKey, generated);
    cachedAbSessionId = generated;
    return generated;
  } catch {
    // Private browsing/storage restrictions: retain a per-page anonymous ID.
    cachedAbSessionId = Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
    return cachedAbSessionId;
  }
}

/** Prévia do plano B (?vitrine=previa na loja): a mesma aba guarda a escolha, e o chat pede igual. */
function previaDaVitrine(): Record<string, string> {
  try {
    return window.sessionStorage.getItem('abVitrine') === 'previa' ? { 'X-AB-Vitrine': 'previa' } : {};
  } catch {
    return {};
  }
}

export async function fetchRealCatalog(
  signal?: AbortSignal
): Promise<RealCatalogApiResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch('/api/catalog', {
      method: 'GET',
      headers: { Accept: 'application/json', ...previaDaVitrine() },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ConsultantApiError(
        'Não foi possível carregar o catálogo atualizado da Artesanal Blumenau.',
        'CATALOG_UNAVAILABLE',
        response.status
      );
    }

    return (await response.json()) as RealCatalogApiResponse;
  } catch (error) {
    if (error instanceof ConsultantApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError' && signal?.aborted) {
      throw error;
    }
    throw new ConsultantApiError(
      'Não foi possível carregar o catálogo atualizado da Artesanal Blumenau.',
      'CATALOG_UNAVAILABLE',
      503
    );
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

/** Espera antes da nova tentativa automática (erro da Cloudflare ou queda de conexão). */
export const CHAT_RETRY_DELAY_MS = 1500;
/** Se a 1ª tentativa já demorou mais que isso, não repete (o cliente já esperou demais). */
const CHAT_RETRY_MAX_ELAPSED_MS = 12000;

/** Erro que não veio do consultor: a Cloudflare respondeu sem o JSON do consultor, ou a conexão caiu. */
class TransientChatFailure extends Error {
  constructor(message: string, readonly status = 0) {
    super(message);
  }
}

export async function sendMessageToAB(
  payload: ChatApiRequest,
  signal?: AbortSignal
): Promise<ChatApiResponse> {
  const startedAt = Date.now();
  try {
    return await postChatOnce(payload, signal);
  } catch (error) {
    if (!(error instanceof TransientChatFailure)) throw error;
    if (signal?.aborted || Date.now() - startedAt > CHAT_RETRY_MAX_ELAPSED_MS) throw toUnavailableError(error);
    // Nova tentativa automática, 1 vez só (pedido do dono, 05/12).
    await new Promise((resolve) => window.setTimeout(resolve, CHAT_RETRY_DELAY_MS));
    if (signal?.aborted) throw toUnavailableError(error);
    try {
      return await postChatOnce(payload, signal);
    } catch (retryError) {
      if (retryError instanceof TransientChatFailure) throw toUnavailableError(retryError);
      throw retryError;
    }
  }
}

function toUnavailableError(failure: TransientChatFailure): ConsultantApiError {
  // O Log mostra o código real (ex.: 503 da Cloudflare) ou 0 quando foi queda de conexão.
  return new ConsultantApiError(DEFAULT_UNAVAILABLE_MESSAGE, failure.status ? 'UPSTREAM_UNAVAILABLE' : 'NETWORK_ERROR', failure.status, {
    showWhatsAppCta: true,
  });
}

async function postChatOnce(
  payload: ChatApiRequest,
  signal?: AbortSignal
): Promise<ChatApiResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CHAT_REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AB-Session-ID': getAbSessionId(),
        ...previaDaVitrine(),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      const errData = data as Partial<ChatApiErrorResponse> | null;
      // Sem o JSON do consultor (ex.: página de erro 502/503/504 da Cloudflare): pode tentar de novo.
      if (!errData || typeof errData !== 'object' || (!errData.code && !errData.error)) {
        throw new TransientChatFailure(`HTTP ${response.status} sem resposta do consultor`, response.status);
      }
      const retryHeader = response.headers.get('Retry-After');
      const parsedHeaderRetry =
        retryHeader && /^\d+$/.test(retryHeader.trim())
          ? Number.parseInt(retryHeader.trim(), 10)
          : undefined;
      const retryAfterSeconds =
        typeof errData?.retryAfterSeconds === 'number' && errData.retryAfterSeconds > 0
          ? errData.retryAfterSeconds
          : parsedHeaderRetry;

      throw new ConsultantApiError(
        typeof errData?.error === 'string' && errData.error.trim()
          ? errData.error
          : DEFAULT_UNAVAILABLE_MESSAGE,
        errData?.code ?? 'UPSTREAM_UNAVAILABLE',
        response.status,
        {
          retryAfterSeconds,
          showWhatsAppCta: errData?.showWhatsAppCta ?? true,
        }
      );
    }

    return data as ChatApiResponse;
  } catch (error) {
    if (error instanceof ConsultantApiError || error instanceof TransientChatFailure) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      if (signal?.aborted) {
        throw error;
      }
      throw new ConsultantApiError(
        'O Consultor AB demorou mais que o esperado para responder devido a uma instabilidade técnica. Você pode tentar novamente ou continuar o atendimento pelo WhatsApp.',
        'TIMEOUT',
        504,
        { showWhatsAppCta: true }
      );
    }
    // Queda de conexão (fetch falhou antes de chegar resposta): pode tentar de novo.
    throw new TransientChatFailure(error instanceof Error ? error.message : 'falha de conexão');
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
