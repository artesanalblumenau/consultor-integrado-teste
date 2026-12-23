import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText, type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { effectiveConversationGender, resolveGenderClarificationAnswer } from './genderClarification.ts';

/**
 * Trava do estilo (Luciano 23/12, tarefa 35): quem pede cítrico, doce ou amadeirado não recebe perfume sem nada disso
 * (o site mostrou African Leather, que é couro, num pedido de cítrico). Quem decide é a planilha: família ou notas.
 * Só troca o card que não combina; os outros ficam como a IA (ou o plano C) escolheu.
 */
interface Estilo {
  pedido: RegExp;
  familia: RegExp;
  /** Uma nota destas já basta. */
  certeira: RegExp | null;
  /** Destas precisa de `minimo`: uma bergamota ou um sândalo soltos quase todo perfume tem. */
  comum: RegExp;
  minimo: number;
}

const ESTILOS: Estilo[] = [
  {
    pedido: /\bcitric[oa]s?\b/,
    familia: /citric/,
    certeira: null,
    comum: /^(?!flor)(?!.*\bflor\b).*(limao|bergamota|laranja|mandarina|tangerina|toranja|grapefruit|citric|yuzu|cidra|neroli|petitgrain|verbena|\blima\b)/,
    minimo: 2,
  },
  {
    pedido: /\b(doces?|docinh[oa]s?|adocicad[oa]s?)\b/,
    familia: /(gourmand|baunilha|doce)/,
    certeira: /(caramelo|praline|\bmel\b|chocolate|cacau|castanha|algodao doce|doce de leite|acucar|marshmallow|s mores|baunilha)/,
    comum: /(fava tonka|benjoim|amendoa|coco|leite|licor|\brum\b|cafe|cereja|framboesa|morango|ameixa|pessego|alcacuz)/,
    minimo: 2,
  },
  {
    pedido: /\bamadeirad[oa]s?\b/,
    familia: /amadeirad/,
    certeira: null,
    comum: /(cedro|sandalo|vetiver|madeira|patchouli|\boud\b|agarwood|guaiac|cashmeran|musgo de carvalho|pau rosa|cipreste|pinheiro|akigalawood)/,
    minimo: 3,
  },
];

const limpo = (texto: unknown) => normalizeSearchableText(texto).replace(/[^a-z0-9]+/g, ' ').trim();
const NEGADO = /\b(nao|sem|nada|menos|evitar?|odeio|detesto|enjoativo)\b/;
const REFERENCIA = /\b(ab[mfu] ?\d{2,4}|parecid[oa]s?|similar|semelhante|inspirad[oa]|igual|lembra)\b/;
const CONTINUA = /\b(mais opcoes|outras?|outros?|mais algum|mais alguma)\b/;

function notasDe(produto: CatalogProduct): string[] {
  const p = produto.pyramid;
  return [...(p?.top ?? []), ...(p?.heart ?? []), ...(p?.base ?? [])].map(limpo).filter(Boolean);
}

/** Força do estilo no perfume; 0 = não tem nada a ver. */
function forca(produto: CatalogProduct, estilo: Estilo): number {
  const notas = notasDe(produto);
  const certas = estilo.certeira ? notas.filter((n) => estilo.certeira!.test(n)).length : 0;
  const comuns = notas.filter((n) => estilo.comum.test(n) && !estilo.certeira?.test(n)).length;
  const daFamilia = estilo.familia.test(limpo(produto.familyLabel));
  if (!daFamilia && certas === 0 && comuns < estilo.minimo) return 0;
  return (daFamilia ? 5 : 0) + certas * 2 + comuns;
}

/** Estilos pedidos nesta mensagem ("outras opções" herda o último pedido do cliente). */
function estilosPedidos(req: ChatApiRequest): Estilo[] {
  const agora = limpo(resolveGenderClarificationAnswer(req) ?? req.message);
  const em = (texto: string) => (NEGADO.test(texto) || REFERENCIA.test(texto) ? [] : ESTILOS.filter((e) => e.pedido.test(texto)));
  const achados = em(agora);
  if (achados.length || !CONTINUA.test(agora)) return achados;
  const antes = [...(req.history ?? [])].reverse().find((t) => t.sender === 'visitor' && ESTILOS.some((e) => e.pedido.test(limpo(t.text))));
  return antes ? em(limpo(antes.text)) : [];
}

export function combinaComEstilo(produto: CatalogProduct, pedido: string): boolean {
  const estilos = ESTILOS.filter((e) => e.pedido.test(limpo(pedido)));
  return estilos.length === 0 || estilos.some((e) => forca(produto, e) > 0);
}

/** A trava só melhora a escolha: se algo nela falhar, o cliente recebe a resposta de antes. */
export function aplicarTravaDoEstilo(
  req: ChatApiRequest,
  resposta: ChatApiResponse,
  catalogo: RealCatalogSnapshot,
  motivo: (produto: CatalogProduct) => string
): ChatApiResponse {
  try {
    return trocarForaDoEstilo(req, resposta, catalogo, motivo);
  } catch (erro) {
    console.warn(`[trava-estilo] não aplicada: ${(erro as Error)?.message ?? erro}`);
    return resposta;
  }
}

function trocarForaDoEstilo(
  req: ChatApiRequest,
  resposta: ChatApiResponse,
  catalogo: RealCatalogSnapshot,
  motivo: (produto: CatalogProduct) => string
): ChatApiResponse {
  const cards = resposta.recommendations ?? [];
  const model = String(resposta.model ?? '');
  // Só quando a escolha foi da IA ou do plano C: ficha, código, nome e busca por cheiro já vêm da planilha.
  if (!cards.length || (model !== 'backend-plano-c' && /^(backend|catalog)-/.test(model))) return resposta;
  const estilos = estilosPedidos(req);
  if (!estilos.length) return resposta;
  const pontos = (p: CatalogProduct) => Math.max(...estilos.map((e) => forca(p, e)));
  const texto = limpo(req.message);
  const citado = (p: CatalogProduct) => {
    const nome = limpo(p.inspirationName);
    return nome.length > 3 && texto.includes(nome);
  };
  const fora = cards.filter((p) => pontos(p) === 0 && !citado(p));
  if (!fora.length) return resposta;

  const vistos = new Set([...(req.lastRecommendedIds ?? []), ...cards.map((p) => p.id)]);
  const genero = effectiveConversationGender(req);
  const ml = texto.match(/\b(\d{2,3}) ?ml\b/)?.[1];
  const candidatos = catalogo.availableProducts
    .filter((p) => !vistos.has(p.id))
    .filter((p) => !genero || p.genderProfile === genero || p.genderProfile === 'compartilhavel')
    .filter((p) => !ml || (p.volumes ?? []).some((v) => limpo(v.volumeLabel).startsWith(ml)))
    .map((p) => ({ p, n: pontos(p) }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((c) => c.p);

  const usados = new Set<string>();
  const novos: CatalogProduct[] = [];
  for (const card of cards) {
    if (!fora.includes(card)) {
      novos.push(card);
      continue;
    }
    const livres = candidatos.filter((p) => !usados.has(p.id));
    // No lugar de um unissex entra um unissex (regra 2+1); sem unissex que combine, vai um do gênero pedido.
    const troca = livres.find((p) => p.genderProfile === card.genderProfile) ?? livres[0];
    if (!troca) continue;
    usados.add(troca.id);
    novos.push(troca);
  }
  // Nada do catálogo combina: melhor a escolha de antes do que nenhum perfume.
  if (!novos.length) return resposta;
  const ordenados = genero && genero !== 'compartilhavel'
    ? [...novos.filter((p) => p.genderProfile !== 'compartilhavel'), ...novos.filter((p) => p.genderProfile === 'compartilhavel')]
    : novos;
  const saiu = new Set(fora.map((p) => p.id));
  console.warn(`[trava-estilo] saiu ${fora.map((p) => p.code).join(', ')}; ficou ${ordenados.map((p) => p.code).join(', ')}`);
  return {
    ...resposta,
    replyText: ordenados.length === cards.length
      ? resposta.replyText
      : resposta.replyText.replace(/\b\d+ opções\b/, ordenados.length === 1 ? '1 opção' : `${ordenados.length} opções`),
    recommendations: ordenados,
    recommendationReasons: {
      ...Object.fromEntries(Object.entries(resposta.recommendationReasons ?? {}).filter(([id]) => !saiu.has(id))),
      ...Object.fromEntries(ordenados.filter((p) => usados.has(p.id)).map((p) => [p.id, motivo(p)])),
    },
    lastRecommendedIds: Array.from(
      new Set([
        ...(resposta.lastRecommendedIds ?? []).filter((id) => !saiu.has(id) || (req.lastRecommendedIds ?? []).includes(id)),
        ...ordenados.map((p) => p.id),
      ])
    ).slice(-24),
  };
}
