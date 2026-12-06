import type { CatalogProduct } from './catalog';
import type { ChatApiResponse } from './geminiConsultant';

/**
 * Cards que a tela mostra para uma resposta: os que vieram do servidor; se não vier nenhum, os
 * perfumes cujos códigos aparecem no texto. Com suppressCodeCards (ex.: resposta sobre a fixação
 * dos perfumes já mostrados), não repete cards pelos códigos do texto.
 */
export function cardsFromReply(
  apiResponse: Pick<ChatApiResponse, 'replyText' | 'recommendations' | 'suppressCodeCards'>,
  catalogProducts: CatalogProduct[]
): CatalogProduct[] | undefined {
  if (apiResponse.recommendations.length > 0) return apiResponse.recommendations;
  if (apiResponse.suppressCodeCards) return undefined;
  const mentionedCodes = new Set(
    (apiResponse.replyText.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((code) => code.toUpperCase())
  );
  if (mentionedCodes.size === 0) return undefined;
  const products = catalogProducts.filter((product) =>
    !product.isDemo && (
      mentionedCodes.has((product.code ?? product.id).trim().toUpperCase()) ||
      mentionedCodes.has(product.id.trim().toUpperCase())
    )
  );
  return products.length > 0 ? products.slice(0, 4) : undefined;
}
