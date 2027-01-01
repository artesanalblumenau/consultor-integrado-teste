import {
  DEFAULT_APPS_SCRIPT_CATALOG_URL,
  DEFAULT_CATALOG_BASE_URL,
  type RealCatalogSnapshot,
  parseSheetRowsToCatalog,
} from '../src/domain/realCatalog.ts';
import { LOCAL_CATALOG_IMAGE_MAPS } from '../src/domain/localCatalogImageMaps.ts';

/**
 * Cache TTL reduced from 10 min to 2.5 min (150s) so catalog price/availability
 * updates appear promptly while in-flight deduplication guarantees at most 1
 * Apps Script request every 2.5 minutes per instance.
 */
export const CATALOG_CACHE_TTL_MS = 150_000; // 2.5 minutes
export const CATALOG_STALE_RETRY_COOLDOWN_MS = 30_000; // 30s backoff when Apps Script fails while stale cache exists
const UPSTREAM_TIMEOUT_MS = 10_000;
/** Sem cópia guardada, uma falha da planilha é tentada de novo após estas esperas (3 tentativas no total). */
export const CATALOG_RETRY_DELAYS_MS = [400, 1_200];
/** Só tenta de novo se ainda sobrar tempo: o cliente não fica esperando mais que isso por causa das novas tentativas. */
const CATALOG_RETRY_BUDGET_MS = 12_000;

const ALLOWED_CATALOG_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
  'catalogo.artesanalblumenau.workers.dev',
  'www.artesanalblumenau.com.br',
]);

function resolveAllowedUrl(envValue: string | undefined, fallbackUrl: string): string {
  const candidate = envValue?.trim() || fallbackUrl;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return fallbackUrl;
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_CATALOG_HOSTS.has(parsed.hostname)) {
    return fallbackUrl;
  }
  return parsed.toString();
}

async function fetchSheetRowsReadOnly(appsScriptUrl: string): Promise<unknown[][]> {
  const response = await fetch(appsScriptUrl, {
    method: 'GET',
    redirect: 'follow',
    headers: {
      Accept: 'application/json, text/plain, */*',
      'User-Agent': 'aistudio-build',
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Apps Script catalog endpoint returned HTTP ${response.status}`);
  }

  const rawText = await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // Graceful fallback if Apps Script ever returns JSONP wrapper
    const jsonpMatch = rawText.trim().match(/^[a-zA-Z0-9_$]+\(([\s\S]*)\)\s*;?\s*$/);
    if (!jsonpMatch) {
      throw new Error('Apps Script response is neither valid JSON nor JSONP');
    }
    parsed = JSON.parse(jsonpMatch[1]);
  }

  if (Array.isArray(parsed)) {
    return parsed as unknown[][];
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as { rows?: unknown; data?: unknown };
    if (Array.isArray(obj.rows)) return obj.rows as unknown[][];
    if (Array.isArray(obj.data)) return obj.data as unknown[][];
  }
  throw new Error('Unexpected catalog payload format from Apps Script');
}


export interface CatalogServiceDeps {
  fetchRows?: (appsScriptUrl: string) => Promise<unknown[][]>;
  now?: () => number;
  cacheTtlMs?: number;
  staleRetryCooldownMs?: number;
  sleep?: (ms: number) => Promise<void>;
  /** "Gerador" (Luciano 27/12): última lista boa guardada no site, usada só quando a planilha falha e não há cópia na memória. */
  loadReserve?: () => Promise<unknown[][] | null>;
}

export function createCatalogService(deps: CatalogServiceDeps = {}) {
  const fetchRows = deps.fetchRows ?? fetchSheetRowsReadOnly;
  const nowFn = deps.now ?? (() => Date.now());
  const cacheTtlMs = deps.cacheTtlMs ?? CATALOG_CACHE_TTL_MS;
  const staleRetryCooldownMs = deps.staleRetryCooldownMs ?? CATALOG_STALE_RETRY_COOLDOWN_MS;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  let cachedSnapshot: RealCatalogSnapshot | null = null;
  let cachedAtMs = 0;
  let lastFailedRefreshAtMs = 0;
  let inFlightFetch: Promise<RealCatalogSnapshot> | null = null;

  /**
   * Sem cópia guardada (servidor recém-ligado), uma falha passageira da planilha virava erro para o cliente.
   * Agora tenta de novo até 3 vezes. Com cópia guardada não precisa: a cópia é usada na hora.
   */
  async function fetchRowsWithRetry(appsScriptUrl: string): Promise<unknown[][]> {
    if (cachedSnapshot) return fetchRows(appsScriptUrl);
    const startedAt = Date.now();
    let lastError: unknown;
    for (let attempt = 0; attempt <= CATALOG_RETRY_DELAYS_MS.length; attempt++) {
      try {
        return await fetchRows(appsScriptUrl);
      } catch (error) {
        lastError = error;
        const delay = CATALOG_RETRY_DELAYS_MS[attempt];
        if (delay === undefined || Date.now() - startedAt + delay > CATALOG_RETRY_BUDGET_MS) break;
        await sleep(delay);
      }
    }
    throw lastError;
  }

  async function loadFreshCatalogSnapshot(): Promise<RealCatalogSnapshot> {
    const appsScriptUrl = resolveAllowedUrl(
      process.env.APPS_SCRIPT_CATALOG_URL,
      DEFAULT_APPS_SCRIPT_CATALOG_URL
    );
    const catalogBaseUrl = resolveAllowedUrl(
      process.env.CATALOG_BASE_URL,
      DEFAULT_CATALOG_BASE_URL
    );

    const rows = await fetchRowsWithRetry(appsScriptUrl);

    // Images are resolved from the map bundled from public/site/index.html.
    // No request is made to the retired external catalog host for image maps.
    const snapshot = parseSheetRowsToCatalog(rows, LOCAL_CATALOG_IMAGE_MAPS, catalogBaseUrl);
    snapshot.linhas = rows;
    if (snapshot.products.length === 0) {
      throw new Error('Catalog endpoint returned 0 visible perfumes');
    }

    cachedSnapshot = snapshot;
    cachedAtMs = nowFn();
    lastFailedRefreshAtMs = 0;
    return snapshot;
  }

  async function getSnapshot(options?: {
    forceRefresh?: boolean;
    /** Uso interno: já é a nova tentativa de quem pegou carona numa leitura que falhou (não repete de novo). */
    retryAfterSharedFailure?: boolean;
  }): Promise<RealCatalogSnapshot> {
    const now = nowFn();
    if (!options?.forceRefresh && cachedSnapshot) {
      if (now - cachedAtMs < cacheTtlMs) {
        return cachedSnapshot;
      }
      if (lastFailedRefreshAtMs > 0 && now - lastFailedRefreshAtMs < staleRetryCooldownMs) {
        return cachedSnapshot;
      }
    }

    const startedHere = !inFlightFetch;
    if (!inFlightFetch) {
      inFlightFetch = loadFreshCatalogSnapshot().finally(() => {
        inFlightFetch = null;
      });
    }

    try {
      return await inFlightFetch;
    } catch (error) {
      // Teste de carga 17/12 14h16: este pedido pegou carona numa leitura de OUTRO pedido, que falhou logo
      // depois; antes o cliente recebia o erro sem o site tentar. Agora tenta mais uma rodada sozinho
      // (só uma, para não ficar preso), a não ser que já exista cópia guardada (aí usa a cópia abaixo).
      if (!startedHere && !cachedSnapshot && !options?.retryAfterSharedFailure) {
        return getSnapshot({ ...options, retryAfterSharedFailure: true });
      }
      if (cachedSnapshot) {
        lastFailedRefreshAtMs = nowFn();
        console.warn(
          '[catalogService] Live refresh failed, serving last valid cached catalog snapshot:',
          error instanceof Error ? error.message : String(error)
        );
        return cachedSnapshot;
      }
      const reserva = await deps.loadReserve?.().catch(() => null);
      if (reserva && !cachedSnapshot) {
        const snapshot = parseSheetRowsToCatalog(reserva, LOCAL_CATALOG_IMAGE_MAPS, resolveAllowedUrl(process.env.CATALOG_BASE_URL, DEFAULT_CATALOG_BASE_URL));
        snapshot.linhas = reserva;
        if (snapshot.products.length > 0) {
          // Fica como cópia vencida: a planilha é tentada de novo depois da pausa curta e, voltando, assume sozinha.
          cachedSnapshot = snapshot;
          cachedAtMs = -Infinity;
          lastFailedRefreshAtMs = nowFn();
          console.warn('[catalogService] GERADOR: planilha fora, usando a lista guardada no site:', error instanceof Error ? error.message : String(error));
        }
      }
      if (cachedSnapshot) return cachedSnapshot;
      const err = new Error(
        `CATALOG_UNAVAILABLE: ${error instanceof Error ? error.message : String(error)}`
      );
      (err as Error & { code?: string }).code = 'CATALOG_UNAVAILABLE';
      throw err;
    }
  }

  function clearCache(): void {
    cachedSnapshot = null;
    cachedAtMs = 0;
    lastFailedRefreshAtMs = 0;
    inFlightFetch = null;
  }

  return {
    getSnapshot,
    clearCache,
  };
}

let reservaDoSite: (() => Promise<unknown[][] | null>) | null = null;
/** O Worker diz onde está a lista guardada (arquivo do próprio site). */
export function usarReservaDoSite(ler: () => Promise<unknown[][] | null>): void { reservaDoSite = ler; }

const defaultCatalogService = createCatalogService({ loadReserve: async () => (reservaDoSite ? reservaDoSite() : null) });

export async function getRealCatalogSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<RealCatalogSnapshot> {
  return defaultCatalogService.getSnapshot(options);
}
