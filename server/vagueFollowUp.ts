// Pergunta vaga depois dos cards (regra do dono, 05/12): depois de mostrar perfumes, uma pergunta
// vaga como "Como é a fixação" NÃO pode ser adivinhada. Só é sobre os perfumes mostrados se a frase
// deixar claro ("deles", "desses 3", código, nome). Vaga → o consultor pergunta: das opções
// mostradas ou dos perfumes em geral? Sem IA. A resposta do cliente vira uma pergunta clara.
import type { ChatApiRequest } from '../src/domain/geminiConsultant.ts';
import { isFixationAsDesire, isFixationInquiry, isRecommendationRequest } from '../src/domain/geminiConsultant.ts';
import { correctKeywordTypos } from '../src/domain/keywordTypos.ts';
import { findRealCatalogMatches, normalizeSearchableText, type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

/** Trecho fixo da pergunta de esclarecimento (para reconhecer a resposta do cliente). */
export const VAGUE_QUESTION_SIGNATURE = /que te mostrei ou .* em geral\?/;

// Tópicos com resposta "em geral" pronta nas instruções do consultor.
const TOPICS: Array<{ test: RegExp; label: string }> = [
  { test: /\b(projecao|projeta|rastro|deixa rastro)\b/, label: 'a projeção (rastro)' },
  { test: /\b(intensidade|intenso|intensos|forte|fortes|fraco|fracos)\b/, label: 'a intensidade' },
  { test: /\b(duracao|dura|duram|durabilidade|quanto tempo|quantas horas)\b/, label: 'a duração (fixação)' },
  { test: /\b(fixacao|fixa|fixam|fixar)\b/, label: 'a fixação' },
];

// A frase deixa claro que fala dos perfumes mostrados (ou de um específico).
const CLEARLY_SHOWN =
  /\b(dele|dela|deles|delas|desse|dessa|desses|dessas|deste|desta|destes|destas|esse|essa|esses|essas|este|esta|estes|estas|eles|elas|os 3|as 3|dos 3|das 3|os tres|as tres|dos tres|das tres|primeiro|segundo|terceiro|ultimo|que voce mostrou|que mostrou|mostrados|mostradas|acima|indicados|indicadas|sugeridos|sugeridas)\b/;
// A frase deixa claro que é em geral.
const CLEARLY_GENERAL = /\b(em geral|no geral|geral|normalmente|de voces|da loja|do catalogo|todos os perfumes|de todos|perfumes artesanais|contratipos?)\b/;

function normalized(text: string): string {
  return correctKeywordTypos(normalizeSearchableText(text));
}

function topicOf(norm: string): string | null {
  for (const topic of TOPICS) if (topic.test.test(norm)) return topic.label;
  return null;
}

export function buildVagueClarificationText(topic: string, shownCount: number): string {
  const opcoes = shownCount === 1 ? 'da opção' : `das ${shownCount} opções`;
  return `Só para eu entender: você quer saber ${topic} ${opcoes} que te mostrei ou ${topic} dos nossos perfumes em geral?`;
}

/** Pergunta vaga sobre fixação/duração/projeção/intensidade logo depois de cards. Null = não é o caso. */
export function detectVagueAttributeQuestion(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot
): { topic: string; shown: string[] } | null {
  const shown = req.lastRecommendedIds ?? [];
  if (shown.length === 0) return null;
  const norm = normalized(req.message);
  if (!norm || norm.split(/\s+/).length > 14) return null;
  const topic = topicOf(norm);
  if (!topic || !isFixationInquiry(req.message) && !/\b(rastro|intensidade|intenso|forte|fraco)\b/.test(norm)) return null;
  if (isRecommendationRequest(req.message) || /\b(quero|procuro|busco|gostaria|preciso)\b/.test(norm)) return null;
  // "mais doce com fixação": fixação como qualidade desejada = pedido, não pergunta vaga (dono, 06/12 22h56).
  if (isFixationAsDesire(req.message)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(norm)) return null;
  if (CLEARLY_SHOWN.test(norm) || CLEARLY_GENERAL.test(norm)) return null;
  if (findRealCatalogMatches(req.message, catalog.products, 1).length > 0) return null;
  const lastAb = [...(req.history ?? [])].reverse().find((turn) => turn.sender === 'ab');
  if (lastAb && VAGUE_QUESTION_SIGNATURE.test(lastAb.text)) return null;
  return { topic, shown };
}

const ANSWER_GENERAL = /\b(em geral|no geral|geral|normalmente|de voces|da loja|do catalogo|todos os perfumes|de todos|de todos os perfumes|perfumes em geral)\b/;
const ANSWER_SHOWN =
  /^(sim|s|isso|esses|essas|desses|dessas|deles|delas|eles|elas|os 3|as 3|dos 3|das 3|os tres|das tres|dos tres|todos|todas|os mostrados|das opcoes|dos perfumes|desses perfumes|dessas opcoes)\b|\b(que voce mostrou|que mostrou|mostrados|mostradas|acima|das opcoes|dessas opcoes|desses perfumes|indicados|sugeridos)\b/;

/** Resposta à pergunta de esclarecimento → pergunta clara para a IA. Null = não é resposta a ela. */
export function resolveVagueClarificationAnswer(
  req: ChatApiRequest
): { message: string; scope: 'shown' | 'general' } | null {
  const history = req.history ?? [];
  const lastAbIndex = history.map((turn) => turn.sender).lastIndexOf('ab');
  const lastAb = history[lastAbIndex];
  if (!lastAb || lastAbIndex !== history.length - 1 || !VAGUE_QUESTION_SIGNATURE.test(lastAb.text)) return null;
  const topicMatch = lastAb.text.match(/saber (.+?) (?:das \d+ opções|da opção) que te mostrei/);
  const topic = topicMatch ? topicMatch[1] : 'a fixação';
  const norm = normalized(req.message);
  if (!norm || norm.split(/\s+/).length > 12) return null;
  if (ANSWER_GENERAL.test(norm)) {
    const generalTopic = topic === 'a duração (fixação)' ? 'a fixação' : topic;
    return { scope: 'general', message: `Como funciona ${generalTopic} dos perfumes em geral?` };
  }
  if (ANSWER_SHOWN.test(norm)) {
    const codes = (req.lastRecommendedIds ?? []).map((id) => id.toUpperCase());
    const list = codes.length > 1 ? `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}` : codes[0] ?? '';
    return { scope: 'shown', message: `Como é ${topic} dos perfumes ${list} que você me mostrou? Explique a fixação de cada um.` };
  }
  return null;
}
