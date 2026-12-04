import type { CatalogProduct } from '../src/domain/catalog.ts';

export type CompositionGender = 'feminino' | 'masculino' | 'compartilhavel';

export const MAX_COMPOSED_CARDS = 3;

export interface CompositionResult {
  products: CatalogProduct[];
  /** Produtos que vieram do Gemini mas foram retirados da lista (gênero errado ou excesso). */
  dropped: CatalogProduct[];
  /** Produtos colocados no lugar, vindos do catálogo real. */
  added: CatalogProduct[];
}

/**
 * Regra comercial dos cards quando o cliente deixa claro o gênero:
 * - masculino ou feminino: até 2 do gênero pedido + 1 unissex (compartilhável);
 * - unissex: somente unissex (até 3).
 * Nunca aparece o gênero oposto. Quando o gênero não foi identificado
 * (genderHint nulo), esta função não altera nada.
 *
 * `current` são os cards que o Gemini escolheu (já validados contra o catálogo).
 * `candidates` são produtos reais e disponíveis do catálogo, em ordem de afinidade,
 * usados apenas para completar o que faltar. Nenhum produto é repetido.
 */
export function enforceRecommendationComposition(
  current: CatalogProduct[],
  candidates: CatalogProduct[],
  genderHint: CompositionGender | null,
  excludedIds: string[] = []
): CompositionResult {
  if (!genderHint) {
    return { products: current.slice(0, MAX_COMPOSED_CARDS), dropped: current.slice(MAX_COMPOSED_CARDS), added: [] };
  }

  const excluded = new Set(excludedIds);
  const accepted = (product: CatalogProduct) =>
    genderHint === 'compartilhavel'
      ? product.genderProfile === 'compartilhavel'
      : product.genderProfile === genderHint || product.genderProfile === 'compartilhavel';
  const isShared = (product: CatalogProduct) => product.genderProfile === 'compartilhavel';
  const isSpecific = (product: CatalogProduct) => !isShared(product) && accepted(product);

  const currentIds = new Set<string>();
  const uniqueCurrent = current.filter((product) => {
    if (currentIds.has(product.id)) return false;
    currentIds.add(product.id);
    return true;
  });
  const pool = candidates.filter(
    (product) => accepted(product) && !excluded.has(product.id) && !currentIds.has(product.id)
  );
  const fromModel = uniqueCurrent.filter(accepted);

  const picked: CatalogProduct[] = [];
  const pickedIds = new Set<string>();
  const take = (product: CatalogProduct | undefined) => {
    if (!product || pickedIds.has(product.id) || picked.length >= MAX_COMPOSED_CARDS) return false;
    picked.push(product);
    pickedIds.add(product.id);
    return true;
  };

  if (genderHint === 'compartilhavel') {
    for (const product of [...fromModel, ...pool]) take(product);
  } else {
    const specificWanted = 2;
    const sharedWanted = 1;
    const specificPool = [...fromModel.filter(isSpecific), ...pool.filter(isSpecific)];
    const sharedPool = [...fromModel.filter(isShared), ...pool.filter(isShared)];

    specificPool.slice(0, specificWanted).forEach(take);
    sharedPool.slice(0, sharedWanted).forEach(take);

    // Se faltar perfume de um dos grupos, completa até 3 com o que sobrar de qualquer grupo aceito,
    // dando preferência ao gênero pedido.
    for (const product of [...specificPool, ...sharedPool]) take(product);
  }

  // Ordem de exibição: gênero pedido primeiro, unissex depois (mantendo a ordem de afinidade).
  const ordered =
    genderHint === 'compartilhavel'
      ? picked
      : [...picked.filter(isSpecific), ...picked.filter(isShared)];

  const modelIds = new Set(uniqueCurrent.map((product) => product.id));
  return {
    products: ordered,
    dropped: uniqueCurrent.filter((product) => !pickedIds.has(product.id)),
    added: ordered.filter((product) => !modelIds.has(product.id)),
  };
}
