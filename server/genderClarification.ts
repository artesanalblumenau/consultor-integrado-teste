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
  // Cliente deixou em aberto (pedido reescrito com o aviso): não volta para um gênero antigo.
  if (message.includes(OPEN_GENDER_NOTE)) return null;
  const first = genderInText(message);
  if (first === 'aberto') return null;
  if (first) return first;
  const visitorTurns = history
    .map((turn, index) => ({ turn, index }))
    .filter(({ turn }) => turn.sender === 'visitor')
    .slice(-4)
    .reverse();
  for (const { turn, index } of visitorTurns) {
    const found = genderInText(turn.text);
    if (found === 'aberto') return null;
    if (found) return found;
    // "em aberto" respondendo à pergunta de gênero: daí para trás não vale gênero antigo.
    if (isOpenAnswerToGenderQuestion(history, index)) return null;
  }
  return null;
}

/**
 * Gênero que vale para escolher perfumes. "em aberto" (agora ou como a última escolha de gênero da conversa)
 * tira o filtro e NÃO volta para o gênero guardado no perfil (Luciano 15/12 21h02: depois de "em aberto" a
 * busca de cheiro de mar voltava para "feminino" do começo da conversa). Sem gênero e sem "em aberto" nas
 * últimas mensagens → o gênero do perfil, como antes.
 */
export function effectiveConversationGender(req: ChatApiRequest): ConversationGender | null {
  if (req.message.includes(OPEN_GENDER_NOTE)) return null;
  const now = genderInText(req.message);
  if (now === 'aberto') return null;
  const history = req.history ?? [];
  // Resposta "em aberto" à pergunta de gênero que acabou de ser feita.
  const lastTurn = history[history.length - 1];
  if (lastTurn?.sender === 'ab' && isGenderQuestionText(lastTurn.text) && OPEN_ANSWER.test(correctKeywordTypos(normalizeSearchableText(req.message)))) return null;
  const found = detectConversationGender(req.message, history);
  if (found) return found;
  const recentVisitor = history
    .map((turn, index) => ({ turn, index }))
    .filter(({ turn }) => turn.sender === 'visitor')
    .slice(-4);
  const leftOpen = recentVisitor.some(
    ({ turn, index }) => genderInText(turn.text) === 'aberto' || turn.text.includes(OPEN_GENDER_NOTE) || isOpenAnswerToGenderQuestion(history, index)
  );
  if (leftOpen) return null;
  return req.profile?.genderHint ?? null;
}

function isOpenAnswerToGenderQuestion(history: ChatApiRequest['history'], index: number): boolean {
  const turn = history[index];
  const previous = history[index - 1];
  return Boolean(
    turn && previous && previous.sender === 'ab' && isGenderQuestionText(previous.text) &&
    turn.text.length <= 120 && OPEN_ANSWER.test(correctKeywordTypos(normalizeSearchableText(turn.text)))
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
  if (genderInText(req.message) !== null) return false; // inclui "masculino ou feminino" (em aberto)
  if (detectConversationGender(req.message, history) !== null) return false;
  if (req.profile?.genderHint) return false;
  if ((req.lastRecommendedIds ?? []).length > 0) return false;
  if (wasClarificationAsked(history, 4)) return false;
  return true;
}

/** Trecho fixo da pergunta de confirmação (pedido novo depois de cards de um gênero). */
export const GENDER_RECONFIRM_SIGNATURE = 'como antes';

const GENDER_PLURAL: Record<ConversationGender, string> = {
  masculino: 'masculinos',
  feminino: 'femininos',
  compartilhavel: 'unissex',
};

export function buildGenderReconfirmationText(previous: ConversationGender): string {
  const others = (['masculino', 'feminino', 'compartilhavel'] as ConversationGender[])
    .filter((gender) => gender !== previous)
    .map((gender) => GENDER_PLURAL[gender]);
  return `${GENDER_CLARIFICATION_SIGNATURE}: quer continuar com perfumes ${GENDER_PLURAL[previous]}, ${GENDER_RECONFIRM_SIGNATURE}, ou prefere ${others.join(', ')} ou em aberto?`;
}

// Continuação da mesma busca: segue o gênero que já estava, sem perguntar.
// Pergunta SOBRE os perfumes já mostrados (Luciano 15/12: "qual a diferença entre eles?").
const ABOUT_SHOWN =
  /\b(eles|elas|esses|essas|estes|estas|desses|dessas|destes|destas|nesses|nessas|entre os|entre as|os tres|as tres|os 3|as 3|diferenca|diferencas|compara|comparar|comparando|comparacao)\b/;

/** Mensagem que pergunta sobre os perfumes já mostrados (não é pedido novo). */
export function isQuestionAboutShown(message: string): boolean {
  return ABOUT_SHOWN.test(correctKeywordTypos(normalizeSearchableText(message)));
}

const FOLLOW_UP =
  /\b(outras opcoes|outros perfumes|mais opcoes|alternativas|outro|outra|outros|outras|mais um|mais uma|desse|dessa|deste|desta)\b/;

// Pedido novo sem "quero" (dono, 06/12 22h26: "E perfume cítrico" depois de cards masculinos):
// um estilo (cítrico, doce, amadeirado...) + uma palavra de pedido (perfume, algo, um, uma, opção).
// "é doce?" / "e doce?" (sem palavra de pedido) fica de fora: é pergunta sobre o que já foi mostrado.
const NEW_STYLE_WORDS =
  /\b(citrico|citrica|citricos|doce|doces|fresco|fresca|frescos|amadeirado|amadeirada|amadeirados|floral|florais|frutado|frutada|oriental|orientais|gourmand|aquatico|aquatica|marinho|especiado|especiada|intenso|intensa|marcante|leve|suave|aromatico|aromatica|baunilha|couro|almiscarado|atalcado|verde|noite|dia|verao|inverno|trabalho|festa|academia|presente)\b/;
const REQUEST_WORDS = /\b(perfume|perfumes|fragrancia|fragrancias|colonia|algo|um|uma|opcao|opcoes)\b/;

function isShortNewStyleRequest(normalized: string): boolean {
  if (normalized.split(/\s+/).filter(Boolean).length > 10) return false;
  return NEW_STYLE_WORDS.test(normalized) && REQUEST_WORDS.test(normalized);
}

/**
 * Pedido NOVO de perfume sem gênero depois de cards de um gênero (ex.: "unissex doce" e depois
 * "quero perfume com notas de oceano"): em vez de presumir, pergunta se continua na mesma linha.
 * Devolve o gênero anterior quando deve perguntar; null quando não deve.
 */
export function genderToReconfirm(req: ChatApiRequest): ConversationGender | null {
  const history = req.history ?? [];
  const normalized = correctKeywordTypos(normalizeSearchableText(req.message));
  if ((req.lastRecommendedIds ?? []).length === 0) return null;
  if (!isRecommendationRequest(req.message) && !isShortNewStyleRequest(normalized)) return null;
  if (FOLLOW_UP.test(normalized)) return null;
  if (/\b(esse|essa|este|esta|dele|dela|deles|delas|qual deles|qual delas|algum deles|alguma delas)\b/.test(normalized)) return null;
  if (ABOUT_SHOWN.test(normalized)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(normalized)) return null;
  if (/\b(parecido|parecida|similar|semelhante|tipo|inspirado|inspirada|igual|como o|como a|lembra|referencia)\b/.test(normalized)) return null;
  if (/\b(quero ver|mostre|me mostra|mostrar|exiba|exibir)\b/.test(normalized)) return null;
  if (classifyCommercialIntent(req.message) !== 'none') return null;
  if (genderInText(req.message) !== null) return null;
  if (wasClarificationAsked(history, 2)) return null;
  return detectConversationGender('', history);
}

export function shouldReconfirmGender(req: ChatApiRequest): boolean {
  return genderToReconfirm(req) !== null;
}

// Resposta à pergunta de confirmação que mantém o gênero anterior.
const CONTINUE_ANSWER =
  /^(sim|s|pode|pode ser|isso|claro|ok|mesma linha|na mesma linha|mesma|mesmo|o mesmo|a mesma|continua|continuar|continue|mantem|manter|mantenha|igual|como antes)\b/;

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
  // "sim" / "mesma linha" na pergunta de confirmação: mantém o gênero de antes do pedido novo.
  if (lastTurn.text.includes(GENDER_RECONFIRM_SIGNATURE) && CONTINUE_ANSWER.test(normalized.trim())) {
    const previous = detectConversationGender('', history.slice(0, lastIndex - 1));
    if (previous) return `${original} ${GENDER_PLURAL[previous]}`;
  }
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

/**
 * Rede de segurança do gênero (dono, 06/12 22h32: não depender de frases como "quero"/"procuro").
 * Parte da MENSAGEM: devolve o gênero da conversa quando o cliente NÃO disse gênero agora e a mensagem
 * não é continuação, resposta à pergunta de gênero, "em aberto", código ou pedido comercial.
 * Quem decide se vão aparecer perfumes NOVOS é applyGenderSafetyNet (server/geminiService.ts).
 */
export function genderForSafetyNet(req: ChatApiRequest): ConversationGender | null {
  const history = req.history ?? [];
  if ((req.lastRecommendedIds ?? []).length === 0) return null;
  if (req.message.includes(OPEN_GENDER_NOTE)) return null;
  if (genderInText(req.message) !== null) return null;
  const normalized = correctKeywordTypos(normalizeSearchableText(req.message));
  if (FOLLOW_UP.test(normalized)) return null;
  if (/\b(mesmo estilo|mesma linha|parecido|parecida|similar|semelhante|igual|desse estilo)\b/.test(normalized)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(normalized)) return null;
  if (classifyCommercialIntent(req.message) !== 'none') return null;
  const lastTurn = history[history.length - 1];
  if (lastTurn?.sender === 'ab' && isGenderQuestionText(lastTurn.text)) return null;
  return detectConversationGender('', history);
}
