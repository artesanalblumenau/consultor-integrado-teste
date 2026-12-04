import { damerauLevenshtein } from './perfumeMatcher.ts';

/**
 * Palavras-chave que o código procura antes de chamar o Gemini (pedido de perfume, gênero,
 * resposta "em aberto"). Só estas são corrigidas; o resto do texto fica como o cliente escreveu.
 */
const KEYWORDS = [
  'perfume', 'perfumes', 'quero', 'procuro', 'busco', 'gostaria',
  'recomende', 'recomenda', 'indique', 'indica', 'sugira', 'sugere', 'sugestao', 'sugestoes',
  'opcao', 'opcoes', 'alternativas', 'fragrancia', 'fragrancias',
  'masculino', 'masculina', 'masculinos', 'feminino', 'feminina', 'femininos',
  'unissex', 'compartilhavel', 'homem', 'mulher',
  'aberto', 'qualquer', 'indiferente',
];
const KEYWORD_SET = new Set(KEYWORDS);

/**
 * Palavras comuns que ficam a 1 letra de uma palavra-chave mas querem dizer outra coisa.
 * Nunca são "corrigidas".
 */
const PROTECTED_WORDS = new Set([
  'melhor', 'quer', 'quem', 'home', 'homens', 'mulheres', 'busca', 'buscar', 'indico', 'indicar',
  'aberta', 'abertos', 'certo', 'perto', 'perfil', 'perfumado', 'perfumada',
]);

/** Até quantas letras erradas aceitar: 1 em palavras curtas, 2 só em palavras longas (9+ letras). */
function maxDistanceFor(keyword: string): number {
  return keyword.length >= 9 ? 2 : 1;
}

function correctWord(word: string): string {
  if (word.length < 4 || KEYWORD_SET.has(word) || PROTECTED_WORDS.has(word) || /\d/.test(word)) return word;
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const keyword of KEYWORDS) {
    if (keyword.length < 5 || Math.abs(keyword.length - word.length) > maxDistanceFor(keyword)) continue;
    const distance = damerauLevenshtein(word, keyword);
    if (distance <= maxDistanceFor(keyword) && distance < bestDistance) {
      best = keyword;
      bestDistance = distance;
    }
  }
  return best ?? word;
}

/**
 * Recebe texto já normalizado (minúsculas, sem acento) e corrige só as palavras-chave
 * escritas com erro de digitação: "quero eprfume" -> "quero perfume", "femenino" -> "feminino",
 * "unisex" -> "unissex", "em abeto" -> "em aberto".
 */
export function correctKeywordTypos(normalizedText: string): string {
  return normalizedText.replace(/[a-z]+/g, (word) => correctWord(word));
}
