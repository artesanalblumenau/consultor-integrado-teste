/** Configuração única da cadeia do Consultor Olfativo AB. */
import escolha from '../administrativo/ia.json';

/** As IAs de sempre. Valem quando a escolha da ADM AB (menu 14, administrativo/ia.json) está vazia ou escrita errado. */
export const IA_PRINCIPAL_PADRAO = 'gemini-3.1-flash-lite';
export const IA_RESERVA_PADRAO = 'gemini-3.5-flash-lite';

export const nomeDeIaValido = (nome: unknown): nome is string => typeof nome === 'string' && /^gemini-\d[a-z0-9.-]{2,50}$/.test(nome);

/** Principal e reserva nunca são a mesma: a reserva existe para quando a principal falha. */
export function escolherIas(e: { principal?: unknown; reserva?: unknown } | null | undefined): { principal: string; reserva: string } {
  const principal = nomeDeIaValido(e?.principal) ? e.principal : IA_PRINCIPAL_PADRAO;
  const reserva = nomeDeIaValido(e?.reserva) ? e.reserva : IA_RESERVA_PADRAO;
  if (reserva !== principal) return { principal, reserva };
  return { principal, reserva: principal === IA_RESERVA_PADRAO ? IA_PRINCIPAL_PADRAO : IA_RESERVA_PADRAO };
}

const ias = escolherIas(escolha);
export const GEMINI_PRIMARY_MODEL = ias.principal;
export const GEMINI_SECONDARY_MODEL = ias.reserva;

export const PRIMARY_TIMEOUT_MS = 12_000;
export const PRIMARY_RETRY_BACKOFF_MS = 900;
export const PRIMARY_RETRY_ONLY_IF_FAILED_WITHIN_MS = 6_000;
export const PRIMARY_RETRY_TIMEOUT_MS = 10_000;
export const SECONDARY_TIMEOUT_MS = 8_000;

export const WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const WORKERS_AI_LABEL = 'Workers AI · Gemma 4 26B';
export const WORKERS_AI_TIMEOUT_MS = 10_000;

/**
 * "Corrida" entre os modelos (server/modelChain.ts), para nenhum cliente ficar sem resposta.
 * Resposta normal do principal: 2 a 5 s. Se não respondeu em 5 s, o reserva entra junto;
 * se ninguém respondeu em 10 s, a Gemma entra junto. Limite total: 22 s (a tela espera até 36 s).
 */
export const HEDGE_SECONDARY_AFTER_MS = 5_000;
export const HEDGE_EDGE_AFTER_MS = 10_000;
export const CHAIN_DEADLINE_MS = 22_000;
/**
 * Pedido de perfume: se nenhum modelo respondeu em 12 s, o plano C (sem IA) já entrega os cards
 * (server/geminiService.ts). Outras perguntas continuam esperando a IA até CHAIN_DEADLINE_MS,
 * porque o plano C não sabe respondê-las.
 */
export const PLAN_C_AFTER_MS = 12_000;
/** Tempo máximo de cada modelo dentro da corrida (limitado também pelo tempo que sobra). */
export const CHAIN_TIER_TIMEOUT_MS = 12_000;
