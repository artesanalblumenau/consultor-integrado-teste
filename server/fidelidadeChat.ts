import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';

/**
 * Pergunta sobre o Programa de Fidelidade no chat (Luciano, 13/12/2026).
 * Antes, a IA não sabia do programa e respondia sobre FIXAÇÃO. Agora a resposta é pronta, sem IA,
 * e só quando o programa está ATIVO (planilha "Fidelidade AB", Config B2). A data de início
 * (Config B1) entra no final só quando estiver preenchida.
 */
export function isLoyaltyQuestion(message: string): boolean {
  const norm = normalizeSearchableText(message);
  if (!norm) return false;
  return /\b(?:fidelidade|fidelizacao|programa de pontos|cartao de pontos|acumular pontos|acumula pontos|brinde|brindes|perfume (?:gratis|de graca))\b/.test(norm);
}

const TEXTO_FIDELIDADE =
  'Nosso Programa de Fidelidade funciona assim: a cada 10 perfumes de 60 ml ou 100 ml comprados em um ano, você ganha 1 perfume de 60 ml. ' +
  'O ano começa a contar na sua primeira compra. Se você recebeu nossa mensagem de boas-vindas pelo WhatsApp, já está participando. ' +
  'Também dá para ver quantos você já tem pelo seu WhatsApp, na página Fidelidade do site.';

/** inicio = "AAAA-MM-DD" da Config B1, ou null quando está em branco. */
export function buildLoyaltyReplyText(inicio: string | null): string {
  const data = inicio && /^(\d{4})-(\d{2})-(\d{2})$/.exec(inicio);
  return data ? `${TEXTO_FIDELIDADE} Válido para compras a partir de ${data[3]}/${data[2]}/${data[1]}.` : TEXTO_FIDELIDADE;
}

export function buildLoyaltyReply(req: ChatApiRequest, inicio: string | null): ChatApiResponse {
  return {
    replyText: buildLoyaltyReplyText(inicio),
    flow: req.flow ?? 'idle',
    step: req.step ?? 'welcome',
    profile: req.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'backend-fidelidade',
    suppressCodeCards: true,
  };
}
