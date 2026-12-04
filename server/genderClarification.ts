import type { ChatApiRequest } from '../src/domain/geminiConsultant.ts';
import { isRecommendationRequest } from '../src/domain/geminiConsultant.ts';
import { classifyCommercialIntent } from '../src/domain/consultantGuard.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import { correctKeywordTypos } from '../src/domain/keywordTypos.ts';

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
// Reclamação ("só me mostrou unissex", "não quero unissex") não é escolher unissex: é tirada do texto.
const UNISSEX_COMPLAINT =
  /(^|[^a-z])((so|apenas|somente)\s+(me\s+)?(apresentou|apresentaram|mostrou|mostraram|mandou|mandaram|indicou|indicaram|trouxe|enviou|recomendou|passou|deu)(\s+\w+)?\s+unissex\w*|nao\s+quero(\s+\w+)?\s+unissex\w*|chega\s+de\s+unissex\w*)/g;
const HAS_UNISSEX = /(^|[^a-z])(unissex|unissexs|unissexes|compartilhavel|compartilhaveis)([^a-z]|$)/;
const HAS_MASC = /(^|[^a-z])(masc|masculinos?|masculinas?|homem|homens)([^a-z]|$)/;
const HAS_FEM = /(^|[^a-z])(fem|femininos?|femininas?|mulher|mulheres)([^a-z]|$)/;

/**
 * Gênero escolhido numa frase: aceita plural ("femininos") e combinações.
 * feminino + unissex → feminino (a regra já traz 2 femininos + 1 unissex); masculino + unissex → masculino;
 * masculino + feminino → em aberto (sem filtro). Sem gênero na frase → null.
 */
function genderInText(value: string): ConversationGender | 'aberto' | null {
  const normalized = correctKeywordTypos(normalizeSearchableText(value)).replace(UNISSEX_COMPLAINT, '$1');
  const masc = HAS_MASC.test(normalized);
  const fem = HAS_FEM.test(normalized);
  if (masc && fem) return 'aberto';
  if (masc) return 'masculino';
  if (fem) return 'feminino';
  if (HAS_UNISSEX.test(normalized)) return 'compartilhavel';
  return null;
}

export function detectConversationGender(
  message: string,
  history: ChatApiRequest['history'] = []
): ConversationGender | null {
  const texts = [
    message,
    ...history.slice(-4).reverse().filter((turn) => turn.sender === 'visitor').map((turn) => turn.text),
  ];
  for (const text of texts) {
    const found = genderInText(text);
    if (found === 'aberto') return null;
    if (found) return found;
  }
  return null;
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
  if (genderInText(req.message) !== null) return false; // inclui "masculino ou feminino" (em aberto)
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
  if (req.message.length > 120) return null;
  const original = findOriginalRequest(history, lastIndex - 1);
  if (!original) return null;

  const normalized = correctKeywordTypos(normalizeSearchableText(req.message));
  const gender = detectConversationGender(req.message, []);
  if (gender) return `${original} ${req.message}`.trim();
  if (OPEN_ANSWER.test(normalized)) return `${original} ${OPEN_GENDER_NOTE}`;
  return null;
}

/** Aviso enviado ao Gemini junto com o pedido quando o cliente deixa o gênero em aberto (sem citar gêneros, para não virar filtro). */
export const OPEN_GENDER_NOTE = '(gênero em aberto: o cliente pediu opções de qualquer gênero; não pergunte o gênero de novo)';

/**
 * Pedido original do cliente, antes da pergunta de gênero. Se a mensagem anterior já era uma resposta
 * à pergunta de gênero (ex.: o consultor perguntou duas vezes), volta mais uma pergunta para achar o pedido.
 */
function findOriginalRequest(history: ChatApiRequest['history'], index: number): string | null {
  const turn = history[index];
  if (!turn || turn.sender !== 'visitor') return null;
  const previousQuestion = history[index - 1];
  const isEarlierAnswer =
    previousQuestion?.sender === 'ab' &&
    isGenderQuestionText(previousQuestion.text) &&
    turn.text.length <= 120 &&
    OPEN_ANSWER.test(correctKeywordTypos(normalizeSearchableText(turn.text)));
  if (isEarlierAnswer) return findOriginalRequest(history, index - 2) ?? turn.text;
  return turn.text;
}
