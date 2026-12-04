import type { ChatApiRequest } from '../src/domain/geminiConsultant.ts';
import { isRecommendationRequest } from '../src/domain/geminiConsultant.ts';
import { classifyCommercialIntent } from '../src/domain/consultantGuard.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

export type ConversationGender = 'feminino' | 'masculino' | 'compartilhavel';

/** Trecho fixo que identifica, no histórico, que o consultor já fez esta pergunta. */
export const GENDER_CLARIFICATION_SIGNATURE = 'Para eu acertar nas opções';

export const GENDER_CLARIFICATION_TEXT =
  `${GENDER_CLARIFICATION_SIGNATURE}: você prefere perfumes masculinos, femininos ou unissex? ` +
  'Se preferir, posso deixar em aberto e mostrar de tudo um pouco.';

/**
 * Gênero citado na conversa: mensagem atual primeiro, depois as últimas mensagens do visitante.
 * Mesma regra usada pelo consultor para filtrar o catálogo.
 */
export function detectConversationGender(
  message: string,
  history: ChatApiRequest['history'] = []
): ConversationGender | null {
  const texts = [
    message,
    ...history.slice(-4).reverse().filter((turn) => turn.sender === 'visitor').map((turn) => turn.text),
  ];
  return (
    texts
      .map((value) => {
        const normalized = normalizeSearchableText(value);
        if (/(^|[^a-z])(unissex|compartilhavel)([^a-z]|$)/.test(normalized)) return 'compartilhavel' as const;
        if (/(^|[^a-z])(masc|masculino|homem)([^a-z]|$)/.test(normalized)) return 'masculino' as const;
        if (/(^|[^a-z])(fem|feminino|mulher)([^a-z]|$)/.test(normalized)) return 'feminino' as const;
        return null;
      })
      .find((value) => value !== null) ?? null
  );
}

/** Pergunta de gênero do consultor: a frase fixa ou qualquer pergunta que cite masculino e feminino/unissex. */
export function isGenderQuestionText(text: string): boolean {
  if (text.includes(GENDER_CLARIFICATION_SIGNATURE)) return true;
  if (!text.includes('?')) return false;
  const normalized = normalizeSearchableText(text);
  return /\bmasculin\w*/.test(normalized) && /\b(feminin\w*|unissex)\b/.test(normalized);
}

function wasClarificationAsked(history: ChatApiRequest['history'], lastTurns: number): boolean {
  return history
    .slice(-lastTurns)
    .some((turn) => turn.sender === 'ab' && isGenderQuestionText(turn.text));
}

/**
 * Pedido de recomendação SEM gênero (ex.: "quero perfume cítrico"): antes de mostrar cards,
 * o consultor pergunta se o cliente quer masculino, feminino, unissex ou em aberto.
 * Só pergunta uma vez, e nunca quando já há gênero, cards já mostrados, código de perfume,
 * perfume de referência ("parecido com..."), pedido de ver um produto ou pergunta comercial.
 */
export function shouldAskGenderClarification(req: ChatApiRequest): boolean {
  const history = req.history ?? [];
  const normalized = normalizeSearchableText(req.message);
  if (!isRecommendationRequest(req.message)) return false;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(normalized)) return false;
  if (/\b(parecido|parecida|similar|semelhante|tipo|inspirado|inspirada|igual|como o|como a|lembra|referencia)\b/.test(normalized)) return false;
  if (/\b(quero ver|mostre|me mostra|mostrar|exiba|exibir)\b/.test(normalized)) return false;
  if (classifyCommercialIntent(req.message) !== 'none') return false;
  if (detectConversationGender(req.message, history) !== null) return false;
  if (req.profile?.genderHint) return false;
  if ((req.lastRecommendedIds ?? []).length > 0) return false;
  if (wasClarificationAsked(history, 4)) return false;
  return true;
}

const OPEN_ANSWER =
  /\b(em aberto|aberto|tanto faz|qualquer|qualquer um|todos|todas|de tudo|sem preferencia|indiferente|nao importa|pode ser todos|mostra tudo|mostre tudo)\b/;

/**
 * Se a mensagem atual responde à pergunta de gênero, devolve a mensagem reescrita
 * ("quero perfume cítrico" + "masculino" -> "quero perfume cítrico masculino"; "em aberto" -> pedido original),
 * para o restante do fluxo tratar como o pedido completo. Caso contrário, devolve null.
 */
export function resolveGenderClarificationAnswer(req: ChatApiRequest): string | null {
  const history = req.history ?? [];
  const lastIndex = history.length - 1;
  const lastTurn = history[lastIndex];
  if (!lastTurn || lastTurn.sender !== 'ab' || !isGenderQuestionText(lastTurn.text)) return null;
  const original = history[lastIndex - 1];
  if (!original || original.sender !== 'visitor') return null;
  if (req.message.length > 120) return null;

  const normalized = normalizeSearchableText(req.message);
  const gender = detectConversationGender(req.message, []);
  if (gender) return `${original.text} ${req.message}`.trim();
  if (OPEN_ANSWER.test(normalized)) return original.text;
  return null;
}
