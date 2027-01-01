/**
 * Plano B ligado (Luciano 01/01/2027): a página só conhece o código, então a aba CARRINHOS da 5 MAIS VISTOS mostrava
 * "ABU006 - ABU006". Com ele ligado, a página manda o carrinho para cá; o servidor põe o nome (que só ele sabe) e repassa
 * para a planilha (o clique na foto, aba "cliques", vai pelo mesmo caminho). O navegador recebe só { ok }: o nome nunca volta para o cliente. Sem a lista, vai com o código mesmo.
 */
import type { CatalogProduct } from '../src/domain/catalog.ts';

/** O mesmo endereço do bloco "ab-site-analytics" do public/site/index.html (o teste compara). */
export const CINCO_MAIS_VISTOS_URL = 'https://script.google.com/macros/s/AKfycbx0EDxHbT0VENFpekARspByDpAChWlYzIIQAaZUPs6p7p6jNgHJ2nOz1JORrD98fpPzTg/exec';
const MAXIMO_DE_LETRAS = 12_000;

/** Devolve os dados prontos para a planilha, ou null se não for um carrinho. */
export function carrinhoComNomes(texto: string | null, nomes: ReadonlyMap<string, string>): string | null {
  if (!texto || texto.length > MAXIMO_DE_LETRAS) return null;
  let dados: { id?: unknown; itens?: unknown };
  try { dados = JSON.parse(texto); } catch { return null; }
  if (!dados || typeof dados !== 'object' || !/^abcart_[a-z0-9_-]{5,75}$/i.test(String(dados.id ?? '')) || !Array.isArray(dados.itens) || dados.itens.length > 50) return null;
  const itens = dados.itens.filter((i) => i && typeof i === 'object').map((item: Record<string, unknown>) => {
    const codigo = String(item.codigo ?? '').trim().toUpperCase(), nome = String(item.nome ?? '').trim();
    return { ...item, nome: !nome || nome.toUpperCase() === codigo ? nomes.get(codigo) || codigo : nome }; // vela já vem com o nome
  });
  return JSON.stringify({ ...dados, itens });
}

/** O endereço da planilha com o nome no lugar do código repetido, ou null se o pedido não for carrinho nem clique. */
export function enderecoComNome(pedido: URLSearchParams, nomes: ReadonlyMap<string, string>): string | null {
  const acao = pedido.get('acao'), vai = new URLSearchParams({ acao: String(acao), origem: 'consultor' });
  if (acao === 'carrinho') {
    const dados = carrinhoComNomes(pedido.get('dados'), nomes);
    if (!dados) return null;
    vai.set('dados', dados);
  } else if (acao === 'clique') {
    const codigo = String(pedido.get('codigo') ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,20}$/.test(codigo)) return null;
    vai.set('codigo', codigo);
    vai.set('nome', nomes.get(codigo) || codigo);
  } else return null;
  return `${CINCO_MAIS_VISTOS_URL}?${vai}`;
}

export async function repassarParaPlanilha(pedido: URLSearchParams, produtos: () => Promise<readonly CatalogProduct[]>): Promise<void> {
  const lista = await produtos().catch(() => []);
  const nomes = new Map(lista.map((p) => [String(p.code ?? '').toUpperCase(), String(p.inspirationName ?? '').trim()]));
  const alvo = enderecoComNome(pedido, nomes);
  if (!alvo) return;
  await fetch(alvo, { signal: AbortSignal.timeout(20_000) }).catch((e) => console.warn('[carrinho] planilha não respondeu:', e instanceof Error ? e.message : String(e)));
}
