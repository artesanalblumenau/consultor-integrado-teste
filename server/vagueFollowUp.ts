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
  const shown = shownNowIds(req);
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
// Mais jeitos de dizer "desses de cima" em qualquer parte da frase (conversa do dono, 08/12 10h12:
// "exato de cada um deles" não era entendido e a IA falou de outros perfumes).
const ANSWER_SHOWN_ANYWHERE =
  /\b(deles|delas|desses|dessas|destes|destas|esses|essas|estes|estas|cada um|cada uma|exato|exata|exatamente|isso mesmo|isso ai|esses ai|me mostrou|mostrou|apareceram|os tres|as tres|os 3|as 3|dos 3|das 3|dos tres|das tres|opcoes|os de cima|as de cima|de cima)\b/;

// "quero outras opções", "quero perfume feminino": pedido novo, não é resposta sobre os de cima.
const NEW_REQUEST_HINT = /\b(outro|outra|outros|outras|mais opcoes|novas?|novos?|diferentes?)\b|\b(quero|procuro|busco|gostaria)\b.*\bperfumes?\b/;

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
  if (ANSWER_SHOWN.test(norm) || (ANSWER_SHOWN_ANYWHERE.test(norm) && !NEW_REQUEST_HINT.test(norm))) {
    const codes = shownCodes(req);
    const list = codes.length > 1 ? `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}` : codes[0] ?? '';
    return { scope: 'shown', message: `Como é ${topic} dos perfumes ${list} que você me mostrou? Explique a fixação de cada um.` };
  }
  return null;
}

function codeList(codes: string[]): string {
  return codes.length > 1 ? `${codes.slice(0, -1).join(', ')} e ${codes[codes.length - 1]}` : codes[0] ?? '';
}

/**
 * Perfumes que estão na tela agora: os da ÚLTIMA resposta com cards (a tela manda em shownNowIds).
 * "lastRecommendedIds" guarda todos os da conversa (para não repetir) e misturava femininos e
 * masculinos (Luciano 15/12 19h59). Página antiga, sem shownNowIds → usa a lista grande, como antes.
 */
export function shownNowIds(req: ChatApiRequest): string[] {
  const agora = (req.shownNowIds ?? []).filter(Boolean);
  return agora.length > 0 ? agora : req.lastRecommendedIds ?? [];
}

function shownCodes(req: ChatApiRequest): string[] {
  return shownNowIds(req).map((id) => id.toUpperCase());
}

/**
 * Resposta à pergunta "das opções ou em geral?" que a lista de palavras não reconheceu (ex.: "aqueles lá").
 * Em vez de mandar a frase solta para a IA (que não sabia quais perfumes estavam na tela e escolhia
 * outros), manda a frase JUNTO com os perfumes da tela, para a IA entender. Pedido novo, código ou
 * nome de perfume → null (segue o fluxo normal).
 */
export function resolveUnclearVagueAnswer(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot
): { message: string; scope: 'unclear'; topic: string } | null {
  const history = req.history ?? [];
  const lastAbIndex = history.map((turn) => turn.sender).lastIndexOf('ab');
  const lastAb = history[lastAbIndex];
  if (!lastAb || lastAbIndex !== history.length - 1 || !VAGUE_QUESTION_SIGNATURE.test(lastAb.text)) return null;
  const codes = shownCodes(req);
  if (codes.length === 0) return null;
  const norm = normalized(req.message);
  if (!norm || norm.split(/\s+/).length > 12) return null;
  if (isRecommendationRequest(req.message) || /\b(quero|procuro|busco|gostaria|preciso)\b/.test(norm)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(norm)) return null;
  // Nome de outro perfume ("e o sauvage?") → segue normal. Palavras de 1-2 letras ficam de fora da busca
  // ("aqueles lá" não é o La Belle).
  const withoutTinyWords = req.message.split(/\s+/).filter((word) => word.replace(/[^\p{L}\d]/gu, '').length > 2).join(' ');
  if (withoutTinyWords && findRealCatalogMatches(withoutTinyWords, catalog.products, 1).length > 0) return null;
  const topicMatch = lastAb.text.match(/saber (.+?) (?:das \d+ opções|da opção) que te mostrei/);
  const topic = topicMatch ? topicMatch[1] : 'a fixação';
  const list = codeList(codes);
  return {
    scope: 'unclear',
    topic,
    message:
      `Perguntei se o cliente queria saber ${topic} dos perfumes ${list} que mostrei ou ${topic} dos perfumes em geral, ` +
      `e ele respondeu: "${req.message.trim()}". Se for sobre esses perfumes, explique ${topic} de cada um: ${list}. ` +
      `Se for em geral, explique em geral. Não cite nenhum outro perfume.`,
  };
}

// Pergunta que deixa claro que é sobre os perfumes de cima, no plural ("qual a fixação deles?").
const CLEARLY_SHOWN_PLURAL =
  /\b(deles|delas|desses|dessas|destes|destas|esses|essas|estes|estas|eles|elas|os 3|as 3|dos 3|das 3|os tres|as tres|dos tres|das tres|cada um|cada uma|que voce mostrou|que mostrou|mostrados|mostradas|acima|indicados|indicadas|sugeridos|sugeridas)\b/;

/**
 * Pergunta clara sobre fixação/duração/projeção/intensidade dos perfumes de cima ("qual a fixação deles?").
 * A IA recebe a pergunta junto com os códigos da tela (antes recebia só "deles" e podia falar de outros).
 */
export function resolveClearShownQuestion(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot
): { message: string; scope: 'shown'; topic: string } | null {
  const codes = shownCodes(req);
  if (codes.length === 0) return null;
  const norm = normalized(req.message);
  if (!norm || norm.split(/\s+/).length > 14) return null;
  const topic = topicOf(norm);
  if (!topic || !isFixationInquiry(req.message) && !/\b(rastro|intensidade|intenso|forte|fraco)\b/.test(norm)) return null;
  if (isRecommendationRequest(req.message) || /\b(quero|procuro|busco|gostaria|preciso)\b/.test(norm)) return null;
  if (isFixationAsDesire(req.message)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(norm)) return null;
  if (!CLEARLY_SHOWN_PLURAL.test(norm)) return null;
  if (findRealCatalogMatches(req.message, catalog.products, 1).length > 0) return null;
  const list = codeList(codes);
  return {
    scope: 'shown',
    topic,
    message: `${req.message.trim()} (pergunta sobre os perfumes ${list} que você me mostrou; responda sobre cada um deles e não cite nenhum outro perfume)`,
  };
}

/** A resposta da IA fala de perfume que NÃO estava na tela? (código no texto ou nos cards) */
export function strayFromShown(
  reply: { replyText: string; recommendations?: Array<{ id?: string; code?: string | null }> },
  shownIds: string[]
): boolean {
  const shown = new Set(shownIds.map((id) => id.toUpperCase()));
  const textCodes = (reply.replyText.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((code) => code.toUpperCase());
  const cardCodes = (reply.recommendations ?? []).map((item) => String(item.code ?? item.id ?? '').toUpperCase());
  return [...textCodes, ...cardCodes].some((code) => code && !shown.has(code));
}

/** Quando a IA se perde: pergunta de novo, citando os perfumes de cima (a tela não monta cards por eles). */
export function buildShownReconfirmationText(topic: string, shownIds: string[]): string {
  const codes = shownIds.map((id) => id.toUpperCase());
  return `Só para confirmar (${codeList(codes)}, acima): ${buildVagueClarificationText(topic, codes.length).replace(/^Só para eu entender: v/, 'v')}`;
}

// Pergunta que compara ou avalia os perfumes de cima (Luciano 15/12: "qual a diferença entre eles?",
// "compara esses", "qual dessas é mais suave?", "esses são bons para o dia?").
const ABOUT_SHOWN_COMPARISON =
  /\b(eles|elas|deles|delas|esses|essas|estes|estas|desses|dessas|destes|destas|nesses|nessas|entre os|entre as|os tres|as tres|os 3|as 3|dos 3|das 3|cada um|cada uma|diferenca|diferencas|compara|comparar|comparando|comparacao)\b/;
// Pedido novo ("quero outros", "tem outras opções?", "quero perfume masculino"): não é sobre os de cima.
const COMPARISON_NEW_REQUEST = /\b(outro|outra|outros|outras|mais opcoes|novas?|novos?)\b/;
const COMPARISON_WANTS = /\b(quero|procuro|busco|gostaria|preciso|queria)\b(?!\s+(de\s+)?(saber|entender|comparar|uma comparacao))/;

/**
 * Pergunta que compara/avalia os perfumes da tela. A IA recebe a pergunta JUNTO com os códigos
 * (antes recebia só "eles" e comparava outros perfumes). Fixação/duração/projeção ficam com
 * resolveClearShownQuestion e a pergunta "das opções ou em geral?". Null = não é o caso.
 */
export function resolveComparisonAboutShown(
  req: ChatApiRequest,
  catalog: RealCatalogSnapshot
): { message: string; scope: 'comparison'; topic: string } | null {
  const codes = shownCodes(req);
  if (codes.length === 0) return null;
  const norm = normalized(req.message);
  if (!norm || norm.split(/\s+/).length > 14) return null;
  if (!ABOUT_SHOWN_COMPARISON.test(norm)) return null;
  if (topicOf(norm)) return null;
  if (COMPARISON_NEW_REQUEST.test(norm) || COMPARISON_WANTS.test(norm) || isRecommendationRequest(req.message)) return null;
  if (/\bab[mfu]\s?\d{2,4}\b/.test(norm)) return null;
  const withoutTinyWords = req.message.split(/\s+/).filter((word) => word.replace(/[^\p{L}\d]/gu, '').length > 2).join(' ');
  if (withoutTinyWords && findRealCatalogMatches(withoutTinyWords, catalog.products, 1).length > 0) return null;
  const list = codeList(codes);
  return {
    scope: 'comparison',
    topic: 'a diferença',
    message: `${req.message.trim()} (pergunta sobre os perfumes ${list} que você me mostrou; responda só sobre esses, citando o código de cada um, e não cite nenhum outro perfume)`,
  };
}

/** A resposta da IA fala de pelo menos um dos perfumes mostrados (código ou nome)? */
export function mentionsShown(replyText: string, shownIds: string[], catalog: RealCatalogSnapshot): boolean {
  const text = normalizeSearchableText(replyText);
  return shownIds.some((id) => {
    const code = id.toUpperCase();
    if (new RegExp(`\\b${code}\\b`, 'i').test(replyText)) return true;
    const product = catalog.products.find((p) => String(p.code ?? p.id).toUpperCase() === code);
    const name = normalizeSearchableText(product?.inspirationName?.trim() || '');
    return name.length >= 3 && text.includes(name);
  });
}

function joinPt(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}` : items[0] ?? '';
}

/**
 * Comparação pela planilha, sem IA: família, intensidade e as primeiras notas de cada nível de cada
 * perfume da tela. Usada quando a IA se perde ou está fora do ar. Código desconhecido → null.
 */
export function buildShownComparisonFromCatalog(shownIds: string[], catalog: RealCatalogSnapshot): string | null {
  const lines: string[] = [];
  for (const id of shownIds) {
    const code = id.toUpperCase();
    const product = catalog.products.find((p) => String(p.code ?? p.id).toUpperCase() === code);
    if (!product) continue;
    const label = `${code} — ${product.inspirationName?.trim() || product.name}`;
    const facts: string[] = [];
    if (product.familyLabel) facts.push(`família ${product.familyLabel}`);
    if (product.intensity) facts.push(`intensidade ${product.intensity}`);
    const pyramid = product.pyramid ?? { top: [], heart: [], base: [] };
    const pick = (notes: string[] | undefined) => joinPt((notes ?? []).slice(0, 3).map((n) => n.trim().toLocaleLowerCase('pt-BR')).filter(Boolean));
    const parts: string[] = [];
    if (pyramid.top?.length) parts.push(`saída com ${pick(pyramid.top)}`);
    if (pyramid.heart?.length) parts.push(`coração com ${pick(pyramid.heart)}`);
    if (pyramid.base?.length) parts.push(`fundo com ${pick(pyramid.base)}`);
    const notes = parts.length ? `. ${parts.join('; ').replace(/^s/, 'S').replace(/^c/, 'C').replace(/^f/, 'F')}` : '';
    lines.push(`${label}: ${facts.join(', ')}${notes}.`);
  }
  if (lines.length === 0) return null;
  return [
    'Veja como eles se diferenciam, pelo nosso catálogo:',
    ...lines,
    'Me conte o que mais importa para você (mais doce, mais fresco, para o dia ou para a noite) que eu ajudo a escolher entre eles.',
  ].join('\n\n');
}
