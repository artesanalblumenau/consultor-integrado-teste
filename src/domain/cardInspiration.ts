import { CatalogProduct } from './catalog';

/**
 * Linha do card do consultor com o nome da inspiração, igual ao catálogo ("Inspirado no Black Phantom").
 * Pedido do Luciano (13/12). Sem inspiração cadastrada (ou igual ao código): null — o card mostra só o código.
 */
export function cardInspirationLine(perfume: Pick<CatalogProduct, 'code' | 'id' | 'inspirationName'>): string | null {
  const nome = String(perfume.inspirationName ?? '').trim();
  const codigo = String(perfume.code ?? perfume.id ?? '').trim();
  if (!nome || nome.toUpperCase() === codigo.toUpperCase()) return null;
  return `Inspirado no ${nome}`;
}
