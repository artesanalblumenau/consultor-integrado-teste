import {
  type CatalogImageMaps,
  DEFAULT_APPS_SCRIPT_CATALOG_URL,
  DEFAULT_CATALOG_BASE_URL,
  type RealCatalogSnapshot,
  extractCatalogImageMapsFromHtml,
  parseSheetRowsToCatalog,
} from '../src/domain/realCatalog.ts';

/**
 * Cache TTL reduced from 10 min to 2.5 min (150s) so catalog price/availability
 * updates appear promptly while in-flight deduplication guarantees at most 1
 * Apps Script request every 2.5 minutes per instance.
 */
export const CATALOG_CACHE_TTL_MS = 150_000; // 2.5 minutes
export const CATALOG_STALE_RETRY_COOLDOWN_MS = 30_000; // 30s backoff when Apps Script fails while stale cache exists
const UPSTREAM_TIMEOUT_MS = 10_000;

const ALLOWED_CATALOG_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
  'catalogo.artesanalblumenau.workers.dev',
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

async function fetchCatalogImageMapsReadOnly(catalogBaseUrl: string): Promise<CatalogImageMaps> {
  const base = catalogBaseUrl.endsWith('/') ? catalogBaseUrl : `${catalogBaseUrl}/`;
  const candidates = [base, new URL('index.html', base).toString(), new URL('site/index.html', base).toString()];
  let lastStatus = 'no response';

  for (const url of candidates) {
    try {
      const response = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'aistudio-build',
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      if (!response.ok) {
        lastStatus = `HTTP ${response.status} at ${url}`;
        continue;
      }

      const html = await response.text();
      const maps = extractCatalogImageMapsFromHtml(html);
      if (Object.keys(maps.byCode).length > 0 || Object.keys(maps.unisexByName).length > 0) {
        return maps;
      }
      lastStatus = `HTML without image maps at ${url}`;
    } catch (error) {
      lastStatus = `${url}: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  console.warn(
    `[catalogService] Could not load official catalog image maps (${lastStatus}); using path convention fallback.`
  );
  return { byCode: {}, unisexByName: {} };
}

export interface CatalogServiceDeps {
  fetchRows?: (appsScriptUrl: string) => Promise<unknown[][]>;
  fetchImageMaps?: (catalogBaseUrl: string) => Promise<CatalogImageMaps>;
  now?: () => number;
  cacheTtlMs?: number;
  staleRetryCooldownMs?: number;
}

export function createCatalogService(deps: CatalogServiceDeps = {}) {
  const fetchRows = deps.fetchRows ?? fetchSheetRowsReadOnly;
  const fetchImageMaps = deps.fetchImageMaps ?? fetchCatalogImageMapsReadOnly;
  const nowFn = deps.now ?? (() => Date.now());
  const cacheTtlMs = deps.cacheTtlMs ?? CATALOG_CACHE_TTL_MS;
  const staleRetryCooldownMs = deps.staleRetryCooldownMs ?? CATALOG_STALE_RETRY_COOLDOWN_MS;

  let cachedSnapshot: RealCatalogSnapshot | null = null;
  let cachedAtMs = 0;
  let lastFailedRefreshAtMs = 0;
  let inFlightFetch: Promise<RealCatalogSnapshot> | null = null;

  async function loadFreshCatalogSnapshot(): Promise<RealCatalogSnapshot> {
    const appsScriptUrl = resolveAllowedUrl(
      process.env.APPS_SCRIPT_CATALOG_URL,
      DEFAULT_APPS_SCRIPT_CATALOG_URL
    );
    const catalogBaseUrl = resolveAllowedUrl(
      process.env.CATALOG_BASE_URL,
      DEFAULT_CATALOG_BASE_URL
    );

    const [rows, imageMaps] = await Promise.all([
      fetchRows(appsScriptUrl),
      fetchImageMaps(catalogBaseUrl),
    ]);

    const snapshot = parseSheetRowsToCatalog(rows, imageMaps, catalogBaseUrl);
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

    if (!inFlightFetch) {
      inFlightFetch = loadFreshCatalogSnapshot().finally(() => {
        inFlightFetch = null;
      });
    }

    try {
      return await inFlightFetch;
    } catch (error) {
      if (cachedSnapshot) {
        lastFailedRefreshAtMs = nowFn();
        console.warn(
          '[catalogService] Live refresh failed, serving last valid cached catalog snapshot:',
          error instanceof Error ? error.message : String(error)
        );
        return cachedSnapshot;
      }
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

const defaultCatalogService = createCatalogService();

export async function getRealCatalogSnapshot(options?: {
  forceRefresh?: boolean;
}): Promise<RealCatalogSnapshot> {
  return defaultCatalogService.getSnapshot(options);
}
