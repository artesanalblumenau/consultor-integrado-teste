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

/**
 * Códigos dos cards da ÚLTIMA resposta do consultor que mostrou cards (o que está na tela).
 * Vai para o servidor como shownNowIds: "qual a diferença entre eles?" é sobre estes, não sobre
 * todos os perfumes da conversa (Luciano 15/12 19h59).
 */
export function ultimosCardsNaTela(
  messages: ReadonlyArray<{ sender: string; recommendations?: ReadonlyArray<{ id?: string; code?: string | null }> }>
): string[] {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.sender !== 'ab' || !message.recommendations?.length) continue;
    return message.recommendations
      .slice(0, 3)
      .map((product) => String(product.code ?? product.id ?? '').trim())
      .filter(Boolean);
  }
  return [];
}
