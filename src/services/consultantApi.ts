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
      headers: { Accept: 'application/json' },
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

export async function sendMessageToAB(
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
    if (error instanceof ConsultantApiError) {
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
    throw new ConsultantApiError(DEFAULT_UNAVAILABLE_MESSAGE, 'NETWORK_ERROR', 0, {
      showWhatsAppCta: true,
    });
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
