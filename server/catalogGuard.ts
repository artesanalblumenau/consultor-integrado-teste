import type { CatalogProduct } from '../src/domain/catalog.ts';
import { OFFICIAL_WHATSAPP_PLAIN_URL } from '../src/domain/consultantGuard.ts';
import type { ChatApiResponse } from '../src/domain/geminiConsultant.ts';

const CODE_PATTERN = /\bAB[A-Z]\s?-?\d{2,4}\b/gi;
const PRICE_PATTERN = /R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?/g;
function normalizeCode(raw: string): string { return raw.replace(/[\s-]/g, '').toUpperCase(); }
export function priceTextToCents(text: string): number | null {
  const digits = text.replace(/R\$\s?/i, '').trim();
  if (!digits) return null;
  const value = Number(digits.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}
export function extractMentionedCodes(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(CODE_PATTERN)) found.add(normalizeCode(match[0]));
  return [...found];
}
const INSTRUCTION_LEAK_PATTERN = /recommendedSlotIds|recommendationReasons|awaitingPerfumeConfirmation|profileUpdates|systemInstruction|FORMATO DE SAÍDA OBRIGATÓRIO|REGRAS DE SEGURANÇA DESTE MODO/i;
export function hasInstructionLeak(text: string): boolean { return INSTRUCTION_LEAK_PATTERN.test(String(text ?? '')); }
export interface CatalogGuardResult { ok: boolean; reasons: string[]; }
export function checkReplyAgainstCatalog(replyText: string, products: CatalogProduct[], contextCodes: string[] = []): CatalogGuardResult {
  const reasons: string[] = [];
  const byCode = new Map<string, CatalogProduct>();
  for (const product of products) {
    if (product.isDemo) continue;
    if (product.code) byCode.set(normalizeCode(product.code), product);
    byCode.set(normalizeCode(product.id), product);
  }
  const mentioned = extractMentionedCodes(replyText);
  for (const code of mentioned) if (!byCode.has(code)) reasons.push(`codigo_inexistente:${code}`);
  const asked = new Set(contextCodes.map(normalizeCode));
  for (const code of mentioned) {
    const product = byCode.get(code);
    if (product && product.availabilityStatus && product.availabilityStatus !== 'disponivel' && !asked.has(code)) reasons.push(`indisponivel_citado:${code}`);
  }
  const prices = [...replyText.matchAll(PRICE_PATTERN)].map(match => priceTextToCents(match[0]));
  if (prices.length) {
    const focus = new Set([...mentioned, ...contextCodes.map(normalizeCode)]);
    const allowed = new Set<number>();
    for (const code of focus) for (const volume of byCode.get(code)?.volumes ?? []) {
      if (typeof volume.price === 'number') allowed.add(Math.round(volume.price * 100));
    }
    for (const cents of prices) if (cents === null || !allowed.has(cents)) reasons.push(`preco_nao_confere:${cents === null ? '?' : (cents / 100).toFixed(2)}`);
  }
  return { ok: reasons.length === 0, reasons };
}
export const SAFE_CATALOG_FALLBACK_TEXT =
  `Para te passar essa informação com total segurança (valores, tamanhos e disponibilidade), prefiro deixar com a nossa equipe: fale com a Artesanal Blumenau pelo WhatsApp (${OFFICIAL_WHATSAPP_PLAIN_URL}). Se quiser, posso continuar ajudando você por aqui a escolher uma fragrância do catálogo.`;
export function enforceCatalogFacts(response: ChatApiResponse, products: CatalogProduct[], visitorMessage: string): { response: ChatApiResponse; violations: string[] } {
  const contextCodes = [...extractMentionedCodes(visitorMessage), ...(response.recommendations ?? []).map(product => product.code ?? product.id).filter((code): code is string => Boolean(code))];
  const check = checkReplyAgainstCatalog(response.replyText, products, contextCodes);
  if (check.ok) return { response, violations: [] };
  return { response: { ...response, replyText: SAFE_CATALOG_FALLBACK_TEXT, recommendations: [], recommendationReasons: {}, showWhatsAppCta: true }, violations: check.reasons };
}
export function auditCatalogFacts(response: ChatApiResponse, products: CatalogProduct[], visitorMessage: string): string[] {
  const contextCodes = [...extractMentionedCodes(visitorMessage), ...(response.recommendations ?? []).map(product => product.code ?? product.id).filter((code): code is string => Boolean(code))];
  return checkReplyAgainstCatalog(response.replyText, products, contextCodes).reasons;
}