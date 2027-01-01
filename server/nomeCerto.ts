import type { CatalogProduct } from '../src/domain/catalog.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

/**
 * Qual perfume o cliente citou, sem trazer parente de uma palavra só (Luciano 01/01/2027: "não pode vir coisas que não, ainda mais que é
 * código"). "tem good girl?" = Good Girl, Légère e Very Good Girl (os 3 estão certos, ele confirmou 10h42); "Black Opium", que não temos, não vira Black XS.
 */
const CONVERSA = new Set(('tem tens teria tinha possui possuem vende vendem trabalha trabalham voce voces vc vcs oi ola bom boa dia tarde noite ai aqui algo algum alguma ' +
  'alguns algumas um uma uns umas o a os as e ou de do da dos das no na com por pra para perfume perfumes fragrancia fragrancias marca marcas grife casa linha inspirado inspirada ' +
  'inspirados contratipo original quero queria gostaria saber se ver disponivel feminino feminina femininos masculino masculina masculinos unissex me mostra mostrar favor qual quais sobre').split(' '));
const IGUAIS: Record<string, string> = { '1': 'one', uan: 'one', agua: 'acqua', aqua: 'acqua' };
/** Palavras que aparecem em muitos nomes: sozinhas, no meio de outro nome, não dizem qual é o perfume. */
const GENERICAS = new Set('black blue white red green gold rose pink night noir one pure love sport club elixir extreme intense absolu absolute forever victory rouge royal wild very girl boy man men homme femme'.split(' '));

const pronto = new WeakMap<CatalogProduct, { nome: string; palavras: string[]; marca: string }>();
function dados(p: CatalogProduct) {
  let d = pronto.get(p);
  if (!d) {
    const nome = normalizeSearchableText(p.inspirationName?.trim() || '').trim();
    d = { nome, palavras: nome.split(' ').filter(Boolean), marca: normalizeSearchableText(p.referenceBrand?.trim() || '').trim() };
    pronto.set(p, d);
  }
  return d;
}
const palavrasDe = (frase: string) => normalizeSearchableText(frase).trim().split(' ').filter(Boolean);
const limpar = (frase: string) => palavrasDe(frase).filter((p) => !CONVERSA.has(p)).map((p) => IGUAIS[p] ?? p);

/** Perfumes do nome citado, o mais certo primeiro. Vazio = nenhum nome reconhecido com certeza. */
export function perfumesDoNome(frase: string, produtos: readonly CatalogProduct[]): CatalogProduct[] {
  const pedido = limpar(frase);
  if (!pedido.length) return [];
  const marcas = new Set(produtos.map((p) => dados(p).marca).filter(Boolean));
  const so = pedido.join(' ');
  const certos = produtos.map((p) => {
    const d = dados(p), marca = d.marca.split(' ');
    const doNome = pedido.filter((x) => d.palavras.includes(x));
    if (!doNome.length || !pedido.every((x) => d.palavras.includes(x) || (x.length > 3 && marca.includes(x)))) return null;
    const limpo = d.palavras.filter((x) => !CONVERSA.has(x)).map((x) => IGUAIS[x] ?? x).join(' '), termo = doNome.join(' ');
    return { p, grau: limpo === so || limpo === termo ? 3 : limpo.startsWith(`${termo} `) ? 2 : ` ${limpo} `.includes(` ${termo} `) ? 1 : 0 };
  }).filter((x): x is { p: CatalogProduct; grau: number } => !!x).sort((a, b) => b.grau - a.grau);
  // "tem algo da Dior?" é a marca, não o Miss Dior; "tem chloe?" é o perfume (o nome é igual).
  if (certos.length) return marcas.has(so) && certos[0].grau < 3 ? [] : (certos[0].grau === 3 ? certos.filter((x) => x.grau > 0) : certos).map((x) => x.p);
  // Frase maior ("tem o angel pra minha esposa?"): vale o nome escrito inteiro; o nome maior ganha do que está dentro dele.
  const texto = ` ${palavrasDe(frase).map((p) => IGUAIS[p] ?? p).join(' ')} `;
  const inteiros = produtos.filter((p) => {
    const n = dados(p).palavras.map((x) => IGUAIS[x] ?? x);
    return n.some((x) => x.length >= 3 && !CONVERSA.has(x)) && texto.includes(` ${n.join(' ')} `);
  });
  return inteiros.filter((p) => !inteiros.some((q) => dados(q).nome !== dados(p).nome && ` ${dados(q).nome} `.includes(` ${dados(p).nome} `)));
}

/** A única palavra em comum é genérica ("black") e o resto do nome não bate: não é o perfume. */
export function soPalavraGenerica(frase: string, p: CatalogProduct): boolean {
  const pedido = new Set(palavrasDe(frase));
  return dados(p).palavras.filter((x) => x.length >= 3 && !CONVERSA.has(x) && pedido.has(x)).every((x) => GENERICAS.has(x)) && !` ${[...pedido].join(' ')} `.includes(` ${dados(p).nome} `);
}

const TRACOS = /^(?:doces?|floral|florais|citric[oa]s?|amadeirad[oa]s?|fresc[oa]s?|fortes?|suaves?|leves?|intens[oa]s?|orienta(?:l|is)|frutad[oa]s?|barat[oa]s?|car[oa]s?|mais|menos|melhor|arabes?|novidades?)$/;

/** Palavras da marca escrita inteira na frase: não são um nome de perfume escrito errado ("Dior" não é "Miss Dior"). */
export function palavrasDaMarca(frase: string, produtos: readonly CatalogProduct[]): Set<string> {
  const texto = ` ${palavrasDe(frase).join(' ')} `;
  return new Set(produtos.map((p) => dados(p).marca).filter((m) => m.length > 2 && texto.includes(` ${m} `)).flatMap((m) => m.split(' ')));
}

/** Marca escrita inteira na frase: os perfumes dela; `resto` = sobrou outro nome, que o catálogo não tem. */
export function perfumesDaMarca(frase: string, produtos: readonly CatalogProduct[]): { produtos: CatalogProduct[]; marca: string; resto: boolean } | null {
  const texto = ` ${palavrasDe(frase).join(' ')} `;
  const marca = [...new Set(produtos.map((p) => dados(p).marca))].filter((m) => m.length > 2 && texto.includes(` ${m} `)).sort((a, b) => b.length - a.length)[0];
  if (!marca) return null;
  const genero = /\bfeminin[oa]s?\b/.test(texto) ? 'feminino' : /\bmasculin[oa]s?\b/.test(texto) ? 'masculino' : /\bunissex\b/.test(texto) ? 'compartilhavel' : null;
  const lista = produtos.filter((p) => dados(p).marca === marca && (!genero || p.genderProfile === genero));
  if (!lista.length) return null;
  const daMarca = marca.split(' ');
  const sobra = limpar(frase).filter((x) => !daMarca.includes(x));
  // "floral da Dior", "da Dior mais barato": não é outro nome, é outro tipo de pergunta; fica com a IA.
  if (sobra.length && (!/[?,;]\s*\S|\s(?:e|ou)\s/i.test(frase.trim()) || sobra.some((x) => TRACOS.test(x)))) return null;
  return { produtos: lista, marca: lista[0].referenceBrand?.trim() || '', resto: sobra.length > 0 };
}
