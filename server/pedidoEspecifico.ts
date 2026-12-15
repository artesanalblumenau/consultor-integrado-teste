// Pedido específico do cliente (Luciano 15/12 20h03): quando o cliente PEDE, não é sugestão.
// - Tamanho ("100 ml", "60ml"): todos os cards têm esse tamanho. Sem unissex nesse tamanho → não põe unissex
//   (completa com o gênero pedido) e avisa.
// - Quantidade de um gênero ("3 opções de perfumes masculinos"): mostra só esse gênero (sem o unissex da
//   regra 2+1) e oferece mais opções do gênero e também unissex.
// Fora disso, a regra 2+1 continua igual (server/recommendationComposition.ts).
import type { CatalogProduct } from '../src/domain/catalog.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

export type Volume = '60 ml' | '100 ml';
type Genero = 'feminino' | 'masculino' | 'compartilhavel';

/** Tamanho pedido na frase ("100ml", "100 ml", "de 60 ml"). Os dois tamanhos juntos → nenhum. */
export function volumePedido(message: string): Volume | null {
  const norm = normalizeSearchableText(message);
  const tem100 = /\b100\s*ml\b/.test(norm);
  const tem60 = /\b60\s*ml\b/.test(norm);
  if (tem100 === tem60) return null;
  return tem100 ? '100 ml' : '60 ml';
}

export function temVolume(product: CatalogProduct, volume: Volume | null): boolean {
  return !volume || Boolean(product.volumes?.some((v) => v.volumeLabel === volume));
}

const QUANTIDADE =
  /\b(2|3|4|5|dois|duas|tres|quatro|cinco)\s+(opcoes|opcao|perfumes?|fragrancias?|sugestoes|masculin[oa]s?|feminin[oa]s?)\b/;

/** "3 opções de perfumes masculinos", "quero 3 masculinos", "três perfumes femininos". */
export function pedeQuantidadeDoGenero(message: string, genero: Genero | null): boolean {
  if (genero !== 'masculino' && genero !== 'feminino') return false;
  const norm = normalizeSearchableText(message);
  if (/\b(unissex|compartilhave(l|is)|neutros?)\b/.test(norm)) return false;
  const palavraDoGenero = genero === 'masculino' ? /\bmasculin[oa]s?\b/ : /\bfeminin[oa]s?\b/;
  return palavraDoGenero.test(norm) && QUANTIDADE.test(norm);
}

export interface PedidoEspecifico {
  volume: Volume | null;
  soDoGenero: boolean;
}

/** Null = pedido comum (regra 2+1 de sempre). */
export function pedidoEspecifico(message: string, genero: Genero | null): PedidoEspecifico | null {
  const volume = volumePedido(message);
  const soDoGenero = pedeQuantidadeDoGenero(message, genero);
  return volume || soDoGenero ? { volume, soDoGenero } : null;
}

/**
 * Escolhe os 3 cards de um pedido específico. Mantém primeiro os que a IA (ou a busca) escolheu e que
 * cabem no pedido; completa com `ranked` (mais parecidos) e depois com qualquer disponível que caiba.
 * Nunca repete os já mostrados (`excluded`), a não ser os que a IA escolheu agora.
 */
export function escolherParaPedido(
  pedido: PedidoEspecifico,
  genero: Genero | null,
  escolhidos: CatalogProduct[],
  ranked: CatalogProduct[],
  disponiveis: CatalogProduct[],
  excluded: string[] = []
): { products: CatalogProduct[]; semUnissexNoTamanho: boolean } {
  const fora = new Set(excluded.map((id) => id.toUpperCase()));
  const cabe = (p: CatalogProduct) => temVolume(p, pedido.volume);
  const doGenero = (p: CatalogProduct) => (genero ? p.genderProfile === genero : true);
  const unissex = (p: CatalogProduct) => p.genderProfile === 'compartilhavel';
  const novos = (lista: CatalogProduct[]) => lista.filter((p) => !fora.has(String(p.id).toUpperCase()));
  const ordem = [...escolhidos, ...novos(ranked), ...novos(disponiveis)].filter(cabe);

  const picked: CatalogProduct[] = [];
  const take = (p: CatalogProduct | undefined) => {
    if (p && picked.length < 3 && !picked.some((x) => x.id === p.id)) picked.push(p);
  };

  let semUnissexNoTamanho = false;
  if (genero === 'masculino' || genero === 'feminino') {
    if (pedido.soDoGenero) {
      ordem.filter(doGenero).forEach(take);
    } else {
      ordem.filter(doGenero).slice(0, 2).forEach(take);
      const shared = ordem.filter(unissex);
      semUnissexNoTamanho = shared.length === 0 && Boolean(pedido.volume);
      shared.slice(0, 1).forEach(take);
      ordem.filter(doGenero).forEach(take);
    }
  } else if (genero === 'compartilhavel') {
    ordem.filter(unissex).forEach(take);
  } else {
    ordem.forEach(take);
  }

  const especificos = picked.filter((p) => !unissex(p));
  return { products: [...especificos, ...picked.filter(unissex)], semUnissexNoTamanho };
}

const PLURAL: Record<Genero, string> = { masculino: 'masculinas', feminino: 'femininas', compartilhavel: 'unissex' };

/** Texto acima dos cards de um pedido específico. */
export function textoPedidoEspecifico(
  quantos: number,
  genero: Genero | null,
  pedido: PedidoEspecifico,
  semUnissexNoTamanho: boolean
): string {
  if (quantos === 0) {
    const qual = genero ? ` ${PLURAL[genero]}` : '';
    return `No momento não temos opções${qual}${pedido.volume ? ` em ${pedido.volume}` : ''} para esse pedido. Se quiser, posso mostrar outras opções ou outro tamanho.`;
  }
  const opcoes = quantos === 1 ? '1 opção' : `${quantos} opções`;
  const tipo = genero && (pedido.soDoGenero || semUnissexNoTamanho || genero === 'compartilhavel') ? ` ${quantos === 1 ? PLURAL[genero].replace(/s$/, '') : PLURAL[genero]}` : '';
  const tamanho = pedido.volume ? ` de ${pedido.volume}` : '';
  const inicio = `Separei ${opcoes}${tipo}${tamanho} que combinam com o que você procura.`;
  if (genero && genero !== 'compartilhavel' && pedido.soDoGenero) {
    return `${inicio} Se quiser, posso mostrar mais opções ${PLURAL[genero]} ou também opções unissex.`;
  }
  if (genero && genero !== 'compartilhavel' && semUnissexNoTamanho) {
    return `${inicio} Não temos opção unissex em ${pedido.volume}. Se quiser, posso mostrar mais opções ${PLURAL[genero]}.`;
  }
  return `${inicio} Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.`;
}
