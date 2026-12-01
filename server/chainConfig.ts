/** Configuração única da cadeia do Consultor Olfativo AB. */
export const GEMINI_PRIMARY_MODEL = 'gemini-3.1-flash-lite';
export const GEMINI_SECONDARY_MODEL = 'gemini-3.5-flash-lite';

export const PRIMARY_TIMEOUT_MS = 12_000;
export const PRIMARY_RETRY_BACKOFF_MS = 900;
export const PRIMARY_RETRY_ONLY_IF_FAILED_WITHIN_MS = 6_000;
export const PRIMARY_RETRY_TIMEOUT_MS = 10_000;
export const SECONDARY_TIMEOUT_MS = 8_000;

export const WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const WORKERS_AI_LABEL = 'Workers AI · Gemma 4 26B';
export const WORKERS_AI_TIMEOUT_MS = 10_000;
