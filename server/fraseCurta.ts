import type { ChatApiRequest } from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

/**
 * Frases curtas de clientes de verdade (aba Conversas, 17/12; tarefa 33, Luciano 23/12):
 * - "docs" é "doce" digitado com pressa;
 * - "Mais" (sozinho) logo depois dos cards é "mais opções", na mesma linha, sem perguntar o gênero de novo.
 * Só muda o que o sistema entende; a aba Conversas continua mostrando o que o cliente escreveu.
 */
const SO_MAIS = /^(?:e )?(?:(?:tem|quero|queria|mostra|mostre|me mostra|manda|ver|quero ver) )?mais(?: (?:por favor|pf|pfv))?$/;
const TROUXE_CARDS = /\b(?:separei|encontrei) \d+ op/;

const semDocs = (texto: string) => texto.replace(/\bdocs\b/gi, 'doce');

export function arrumarFraseCurta(req: ChatApiRequest): ChatApiRequest {
  const history = (req.history ?? []).map((turn) => (turn.sender === 'visitor' ? { ...turn, text: semDocs(turn.text) } : turn));
  let message = semDocs(req.message);
  const ultima = history[history.length - 1];
  const limpa = normalizeSearchableText(message).replace(/[^a-z0-9]+/g, ' ').trim();
  if (
    (req.lastRecommendedIds ?? []).length > 0 &&
    ultima?.sender === 'ab' &&
    TROUXE_CARDS.test(normalizeSearchableText(ultima.text)) &&
    SO_MAIS.test(limpa)
  ) {
    message = 'mais opções';
  }
  return { ...req, message, history };
}
