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
  // Auditoria 13/12: brinde de empresa/casamento é pedido comercial (WhatsApp), não o programa.
  if (/\b(?:lembrancinhas?|corporativ[oa]s?|brindes? (?:para|pra|de) (?:empresa|empresas|evento|eventos|casamento|festa|festas|funcionarios))\b/.test(norm)) return false;
  return (
    /\b(?:fidelidade|fidelizacao|programa de pontos|cartao de pontos|acumular pontos|acumula pontos|brinde|brindes|perfume (?:gratis|de graca)|cashback)\b/.test(norm) ||
    // Auditoria 13/12: "quantos pontos eu tenho?", "compro sempre, tenho algum benefício?" iam para a IA.
    /\b(?:meus pontos|quantos pontos|ver (?:os )?(?:meus )?pontos|minha pontuacao)\b/.test(norm) ||
    /\b(?:beneficio|beneficios|vantagem|vantagens|ganho alguma coisa|ganha alguma coisa)\b.*\b(?:compr\w*|cliente)\b/.test(norm) ||
    /\b(?:compr\w*|cliente)\b.*\b(?:beneficio|beneficios|vantagem|vantagens)\b/.test(norm)
  );
}

const TEXTO_FIDELIDADE =
  'Nosso Programa de Fidelidade funciona assim: a cada 10 perfumes de 60 ml ou 100 ml comprados em um ano, você ganha 1 perfume de 60 ml. ' +
  'O ano começa a contar na sua primeira compra. Se você recebeu nossa mensagem de boas-vindas pelo WhatsApp, já está participando. ' +
  'Também dá para ver quantos você já tem pelo seu WhatsApp, na página Fidelidade do site.';

/** Config B2 = ENCERRANDO (Luciano 01/01/2027): não convida ninguém novo e tranquiliza quem já participa. */
const TEXTO_ENCERRANDO =
  'Nosso Programa de Fidelidade está encerrado para novos participantes. Mas, se você já participava, o seu continua valendo ' +
  'até completar os 10 perfumes, dentro do prazo de um ano da sua primeira compra. ' +
  'Para ver quantos você já tem, use o link que enviamos no seu WhatsApp.';

/** inicio = "AAAA-MM-DD" da Config B1, ou null quando está em branco. */
export function buildLoyaltyReplyText(inicio: string | null, encerrando = false): string {
  if (encerrando) return TEXTO_ENCERRANDO;
  const data = inicio && /^(\d{4})-(\d{2})-(\d{2})$/.exec(inicio);
  return data ? `${TEXTO_FIDELIDADE} Válido para compras a partir de ${data[3]}/${data[2]}/${data[1]}.` : TEXTO_FIDELIDADE;
}

export function buildLoyaltyReply(req: ChatApiRequest, inicio: string | null, encerrando = false): ChatApiResponse {
  return {
    replyText: buildLoyaltyReplyText(inicio, encerrando),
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
