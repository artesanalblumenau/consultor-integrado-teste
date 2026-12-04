import { normalizeSearchableText } from './realCatalog.ts';
import { correctKeywordTypos } from './keywordTypos.ts';
import { isRecommendationRequest } from './geminiConsultant.ts';

/**
 * Reconhece "pedido de perfume" mesmo sem "quero"/"procuro" (ex.: "Perfume masculino para sair à noite").
 * Usado pelo plano C (sem IA). Junta sinais de 4 tipos; com 2 tipos diferentes, é pedido.
 * As famílias e notas vêm da PRÓPRIA planilha (buildCatalogVocabulary): nota nova cadastrada passa a valer sozinha.
 */

// 1) Fala de perfume. ("essência" fica de fora: "onde compram as essências?" é pergunta confidencial, não pedido.)
const PRODUCT_WORDS = new Set([
  'perfume', 'perfumes', 'fragrancia', 'fragrancias', 'cheiro', 'cheiros', 'cheiroso', 'cheirosa',
  'aroma', 'aromas', 'colonia', 'colonias',
]);
// 2) Para quem é.
const GENDER_WORDS = new Set([
  'masculino', 'masculina', 'masculinos', 'masculinas', 'feminino', 'feminina', 'femininos', 'femininas',
  'unissex', 'unisex', 'homem', 'homens', 'mulher', 'mulheres', 'marido', 'esposa', 'namorado', 'namorada',
  'noivo', 'noiva', 'pai', 'mae', 'filho', 'filha', 'ele', 'ela',
]);
// 3) Ocasião e estilo (palavras comuns de quem descreve o perfume que quer).
const STYLE_WORDS = new Set([
  'noite', 'dia', 'dias', 'trabalho', 'trabalhar', 'academia', 'presente', 'presentear', 'verao', 'inverno',
  'festa', 'balada', 'encontro', 'casamento', 'formatura', 'doce', 'doces', 'fresco', 'fresca', 'leve',
  'intenso', 'intensa', 'marcante', 'suave', 'amadeirado', 'amadeirada', 'floral', 'florais', 'citrico',
  'citrica', 'frutado', 'frutada', 'oriental', 'gourmand', 'aquatico', 'marinho', 'especiarias', 'elegante',
  'sofisticado', 'sofisticada', 'delicado', 'delicada', 'versatil', 'fixacao', 'presenca', 'encorpado',
  'quente', 'quentes', 'refrescante',
]);
// Palavras de estrutura da coluna de notas que não dizem nada sobre o perfume.
const VOCAB_STOPWORDS = new Set([
  'notas', 'nota', 'topo', 'coracao', 'fundo', 'saida', 'base', 'corpo', 'acorde', 'acordes', 'sobre',
  'tambem', 'como', 'para', 'entre', 'com', 'sem', 'mais', 'muito', 'pouco',
]);

/** Famílias e notas do catálogo (planilha), normalizadas, para reconhecer pedidos. */
export function buildCatalogVocabulary(
  products: Array<{ familyLabel?: string | null; notesText?: string | null }>
): Set<string> {
  const vocab = new Set<string>();
  for (const product of products) {
    const text = normalizeSearchableText(`${product.familyLabel ?? ''} ${product.notesText ?? ''}`);
    for (const word of text.split(/[\s-]+/)) {
      if (word.length >= 4 && !VOCAB_STOPWORDS.has(word) && !/\d/.test(word)) vocab.add(word);
    }
  }
  return vocab;
}

export function looksLikePerfumeRequest(text: string, catalogVocabulary: Set<string>): boolean {
  if (isRecommendationRequest(text)) return true;
  const words = correctKeywordTypos(normalizeSearchableText(text)).split(/[\s-]+/).filter(Boolean);
  const kinds = new Set<string>();
  for (const word of words) {
    if (PRODUCT_WORDS.has(word)) kinds.add('produto');
    if (GENDER_WORDS.has(word)) kinds.add('genero');
    if (STYLE_WORDS.has(word)) kinds.add('estilo');
    if (catalogVocabulary.has(word)) kinds.add('catalogo');
  }
  // "estilo" e "catálogo" muitas vezes são a mesma palavra (ex.: floral); contam como um tipo só.
  if (kinds.has('estilo') && kinds.has('catalogo')) kinds.delete('catalogo');
  return kinds.size >= 2;
}
