import type { CatalogProduct } from './catalog';
import coresDasFotos from './coresDosRotulos.json';
import coresNovas from './coresNovas.json';

/**
 * Plano B da vitrine (Luciano 01/01/2027, tarefa 167), chave em administrativo/vitrine.json (ADM AB, menu 20), nasce DESLIGADA.
 * Ligada: no lugar da foto entra o frasco AB com o código, e nenhum nome de perfume ou de marca aparece na tela.
 * A busca e o consultor continuam achando pelo nome: o nome fica só no servidor e a página recebe só o código.
 */
export const CABECALHO_PREVIA = 'x-ab-vitrine';

export const CORES_ROTULO: Record<string, string> = {
  'azul-petroleo': '#0d4a59', dourado: '#d9b048', vinho: '#6d0f3f', rosa: '#f3a6bd', preto: '#1a1a1a',
  branco: '#f7f3ea', verde: '#1f5a3c', marrom: '#7a4a26', roxo: '#4c2a78', vermelho: '#a81c24',
};

const semAcento = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const chave = (v: unknown) => semAcento(v).replace(/[^a-z0-9]/g, '');

/** A família que vem primeiro no nome manda ("Oriental Floral" = oriental). */
const FAMILIAS: [RegExp, string][] = [
  [/citric/, 'dourado'], [/aquatic|marinh/, 'azul-petroleo'], [/couro/, 'preto'], [/aromatic|fougere/, 'verde'], [/chipre/, 'roxo'],
  [/floral/, 'rosa'], [/oriental|ambar/, 'vinho'], [/amadeirad/, 'marrom'],
];
export function corDaFamilia(familia: unknown): string {
  const f = semAcento(familia);
  return FAMILIAS.map(([re, cor]) => ({ cor, em: f.search(re) })).filter((x) => x.em >= 0).sort((a, b) => a.em - b.em)[0]?.cor ?? 'azul-petroleo';
}
/**
 * Cor de cada rótulo, parecida com a do frasco original (Luciano 01/01/2027). coresDosRotulos.json = tirada das fotos e conferida;
 * coresNovas.json = vazio no git, a publicação preenche com os perfumes novos que já têm foto (vite.config.ts).
 */
export const CORES_DAS_FOTOS: Record<string, string> = { ...coresNovas, ...coresDasFotos };
/** Ordem: coluna opcional "Cor do rótulo" da PEFUMES, cor da foto do original, cor da família. */
export function corDoRotulo(escolhida: unknown, familia: unknown, codigo?: unknown): string {
  const cor = semAcento(escolhida).replace(/\s+/g, '-'), cod = String(codigo ?? '').trim().toUpperCase();
  if (Object.hasOwn(CORES_ROTULO, cor)) return cor;
  return Object.hasOwn(CORES_DAS_FOTOS, cod) ? CORES_DAS_FOTOS[cod] : corDaFamilia(familia);
}
export const fotoDoFrasco = (codigo: string, cor: string) => `/api/frasco/${encodeURIComponent(codigo.toUpperCase())}.svg?cor=${cor}`;

// ------------------------------------------------------------------ lista da planilha
const coluna = (titulos: unknown[], ...partes: string[]) => titulos.findIndex((t) => partes.some((p) => chave(t).includes(p)));
function colunas(linhas: unknown[][]) {
  const t = linhas[0] ?? [];
  return {
    codigo: coluna(t, 'codigo'), casa: coluna(t, 'casadafragrancia', 'marca', 'casaperfumista'), nome: coluna(t, 'inspiracao'),
    genero: coluna(t, 'genero'), familia: coluna(t, 'familia'), notas: coluna(t, 'nota'), imagem: coluna(t, 'imagem', 'foto'),
    cor: coluna(t, 'cordorotulo'), visivel: coluna(t, 'visivel'),
  };
}
const escondida = (v: unknown) => ['nao', 'false', '0', 'oculto', 'oculta', 'nao visivel'].includes(semAcento(v));

/** A mesma planilha, sem casa, sem inspiração (fica o código) e sem nome de arquivo; a cor do rótulo já vai decidida. */
export function linhasSemNome(linhas: unknown[][]): string[][] {
  if (!linhas.length) return [];
  const c = colunas(linhas), titulos = linhas[0].map((v) => String(v ?? ''));
  const corEm = c.cor >= 0 ? c.cor : titulos.length;
  const saida = [[...titulos]];
  saida[0][corEm] = 'Cor do rótulo';
  for (const l of linhas.slice(1)) {
    const codigo = String(l[c.codigo] ?? '').trim();
    if (!codigo || escondida(l[c.visivel])) continue;
    const nova = titulos.map((_, i) => String(l[i] ?? ''));
    nova[c.codigo] = codigo;
    if (c.casa >= 0) nova[c.casa] = '';
    if (c.imagem >= 0) nova[c.imagem] = '';
    if (c.nome >= 0) nova[c.nome] = codigo.toUpperCase();
    nova[corEm] = corDoRotulo(c.cor >= 0 ? l[c.cor] : '', l[c.familia], codigo);
    saida.push(nova);
  }
  return saida;
}

/**
 * Busca da loja pelo nome, feita aqui. Como a tela só mostra código, não pode vir perfume errado (Luciano 01/01/2027): nome escrito inteiro =
 * ele e os que têm esse nome inteiro dentro (Good Girl, Good Girl Légère, Very Good Girl; "angel" não traz o Angels Share), só esses (`exato`);
 * só um pedaço do nome, ou a marca = o trecho igual, como a loja faz hoje.
 */
const paraBusca = (v: unknown) => semAcento(v).replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
export function buscaPeloNome(linhas: unknown[][], procurado: unknown): { codigos: string[]; exato: boolean } {
  const termo = paraBusca(String(procurado ?? '').slice(0, 80)).trim();
  if (termo.length < 2 || !linhas.length) return { codigos: [], exato: false };
  const c = colunas(linhas);
  const lista = linhas.slice(1).map((l) => ({ codigo: String(l[c.codigo] ?? '').trim().toUpperCase(), nome: paraBusca(l[c.nome]).trim(), casa: paraBusca(l[c.casa]).trim(), fora: escondida(l[c.visivel]) })).filter((p) => p.codigo && !p.fora);
  const exato = lista.some((p) => p.nome === termo);
  const serve = (p: { nome: string; casa: string }) => exato ? ` ${p.nome} `.includes(` ${termo} `) || p.casa === termo
    : p.nome.includes(termo) || p.casa.includes(termo) || `${p.nome} ${p.casa}`.includes(termo);
  return { codigos: [...new Set(lista.filter(serve).map((p) => p.codigo))], exato };
}
export const codigosDaBusca = (linhas: unknown[][], procurado: unknown): string[] => buscaPeloNome(linhas, procurado).codigos;

// ------------------------------------------------------------------ perfume que vai para o chat
export function produtoSemNome(p: CatalogProduct): CatalogProduct {
  const codigo = String(p.code ?? '').trim().toUpperCase() || 'AB';
  const foto = fotoDoFrasco(codigo, corDoRotulo(p.labelColor, p.familyLabel, codigo));
  const { labelColor: _cor, ...resto } = p;
  return { ...resto, name: codigo, inspirationName: null, referenceBrand: null, image: foto, imageCandidates: [foto], imageAlt: `Frasco do perfume ${codigo}` };
}

// ------------------------------------------------------------------ texto do consultor
/** Nome que também é palavra do dia a dia: só vale escrito com maiúscula e fora do começo da frase. */
const PALAVRAS_COMUNS = new Set(['chance', 'laguna', 'venus', 'malbec', 'diesel', 'boticario', 'renaissance']);
const liso = (t: string) => Array.from(t, (ch) => {
  const s = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.length === ch.length ? s : ch;
}).join('').replace(/[’`´]/g, "'");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
/** Sem diferenciar maiúscula ("Angels" também acha "Angel's"), sem ligar o "i" na expressão inteira (os nomes curtos precisam dela). */
const qualquerCaixa = (s: string) => s.split(/\s+/).map((palavra) => Array.from(palavra, (l) => (/[a-z]/i.test(l) ? `[${l.toLowerCase()}${l.toUpperCase()}]` : esc(l))).join('').replace(/\[sS\]$/, "'?[sS]")).join('\\s+');

type Produto = Pick<CatalogProduct, 'code' | 'inspirationName' | 'referenceBrand'>;
type Regras = { codigos: Map<string, string[]>; passos: [RegExp, (...m: string[]) => string][] };
const prontas = new WeakMap<object, Regras | null>();

function montarRegras(produtos: readonly Produto[]): Regras | null {
  const codigos = new Map<string, string[]>(), marcas = new Set<string>();
  for (const p of produtos) {
    const nome = liso(String(p.inspirationName ?? '').trim()).replace(/\s+/g, ' '), marca = liso(String(p.referenceBrand ?? '').trim());
    if (nome.length > 1) codigos.set(nome.toLowerCase(), [...new Set([...(codigos.get(nome.toLowerCase()) ?? []), String(p.code ?? '').toUpperCase()])].filter(Boolean));
    if (marca.length > 2) marcas.add(marca);
  }
  const nomes = [...new Set(produtos.map((p) => liso(String(p.inspirationName ?? '').trim()).replace(/\s+/g, ' ')).filter((n) => n.length > 1))];
  if (!nomes.length) return null;
  const forma = (n: string) => {
    const comum = PALAVRAS_COMUNS.has(n.toLowerCase());
    if (!comum && n.length > 3) return qualquerCaixa(n);
    const maiuscula = `(?:${esc(n[0].toUpperCase() + n.slice(1))}|${esc(n.toUpperCase())})`;
    return comum ? `(?<=[\\p{L}\\d,;:("“—–-]\\s?)${maiuscula}` : maiuscula;
  };
  const juntar = (l: string[]) => `(?<![\\p{L}\\d])(?:${l.sort((a, b) => b.length - a.length).map(forma).join('|')})(?![\\p{L}\\d])`;
  const marca = marcas.size ? juntar([...marcas]) : '(?!)';
  const aspas = '["“”]?';
  const nome = `${aspas}(${juntar(nomes)})${aspas}(?:,?\\s+(?:d[aeo]\\s+)?${marca})?`;
  const cod = '(AB[A-Z]\\d{2,4})';
  const unico = (n: string) => { const c = codigos.get(n.replace(/\s+/g, ' ').toLowerCase()) ?? []; return c.length <= 3 ? c.join('/') : ''; };
  const com: Record<string, string> = { o: 'esse perfume', a: 'esse perfume', do: 'desse perfume', da: 'desse perfume', de: 'desse perfume', no: 'nesse perfume', na: 'nesse perfume', em: 'nesse perfume', ao: 'a esse perfume' };
  const passos: Regras['passos'] = [
    [new RegExp(`\\b${cod}\\s*(?:[—–:-]\\s*|\\(\\s*|\\s)${nome}(?:\\s*\\))?`, 'gu'), (_m, c) => c],
    [new RegExp(`${nome}\\s*(?:[—–:-]\\s*|\\(\\s*|\\s)${cod}(?:\\s*\\))?`, 'gu'), (_m, _n, c) => c],
    [new RegExp(`\\s*\\((?:[Ii]nspira[cç]ao|[Rr]eferencia)s?:?\\s+${nome}\\s*\\)`, 'gu'), () => ''],
    [new RegExp(`([Ii])nspirad[oa]s?\\s+(?:n[oa]s?|em|pel[oa])\\s+(?:(?:perfume|fragrancia)\\s+)?${nome}`, 'gu'), (_m, i) => (i === 'I' ? 'Da nossa linha' : 'da nossa linha')],
    [new RegExp(`\\b((?:[Pp]erfumes?|[Ff]ragrancias?|[Nn]oss[oa]|[Ss]eu))\\s+${nome}`, 'gu'), (_m, antes, n) => (unico(n) ? `${antes} ${unico(n)}` : /^(noss|seu)/i.test(antes) ? `${antes} perfume` : antes)],
    [new RegExp(`(?:(?<![\\p{L}\\d])([Oo]|[Aa]|[Dd][oae]|[Nn][oa]|[Ee]m|[Aa]o)\\s+)?${nome}`, 'gu'), (_m, artigo, n) => {
      if (unico(n)) return `${artigo ? `${artigo} ` : ''}${unico(n)}`;
      const t = artigo ? com[artigo.toLowerCase()] : 'esse perfume';
      return artigo && artigo[0] === artigo[0].toUpperCase() ? t[0].toUpperCase() + t.slice(1) : t;
    }],
    [new RegExp(`\\s+(?:d[aeo]s?|by)\\s+(?:marca\\s+)?${aspas}${marca}${aspas}`, 'gu'), () => ''],
    [new RegExp(`\\b([Mm]arca|[Gg]rife|[Cc]asa)\\s+${aspas}${marca}${aspas}`, 'gu'), (_m, m) => m],
    [new RegExp(`(?:(?<![\\p{L}\\d])[aAoO]\\s+)?${aspas}${marca}${aspas}`, 'gu'), () => 'essa marca'],
    [/esse perfume(?:(?:,| e| ou)\s+esse perfume)+/gu, () => 'esses perfumes'],
  ];
  return { codigos, passos };
}

/** Tira do texto os nomes de perfume e de marca do catálogo; no lugar do nome entra o código (ou os códigos, até 3). */
export function esconderNomes(texto: string, produtos: readonly Produto[]): string {
  if (!texto) return texto;
  if (!prontas.has(produtos)) prontas.set(produtos, montarRegras(produtos));
  const regras = prontas.get(produtos);
  if (!regras) return texto;
  let t = texto;
  for (const [re, troca] of regras.passos) {
    // Procura no texto sem acento (mesmo tamanho, letra por letra) e troca no texto de verdade: o resto continua com acento.
    const base = liso(t);
    if (base.length !== t.length) continue;
    let saida = '', ate = 0;
    for (const m of base.matchAll(re)) {
      const pedaco = troca(...(m as unknown as string[]));
      saida += t.slice(ate, m.index) + pedaco;
      ate = m.index + m[0].length;
    }
    t = saida + t.slice(ate);
  }
  return t;
}

/** Aviso a mais para a IA (fora do pedido normal, que é contado letra por letra). */
export const INSTRUCAO_SEM_NOMES = '\n\nREGRA DA VITRINE: nunca escreva nome de perfume nem de marca, nem para dizer que um perfume é inspirado em outro. Cite só o código (ex.: ABF031), a família e as notas. Se o cliente escrever um nome, entenda qual é e responda com o código.';

/** Resposta do chat sem nomes. O que o cliente escreveu (pendingQueryText, profile) fica como está. */
export function respostaSemNomes<T>(corpo: T, produtos: readonly Produto[]): T {
  const r = corpo as { replyText?: unknown; recommendations?: unknown; recommendationReasons?: unknown } | null;
  if (!r || typeof r !== 'object') return corpo;
  const novo: Record<string, unknown> = { ...(r as Record<string, unknown>) };
  if (typeof r.replyText === 'string') novo.replyText = esconderNomes(r.replyText, produtos);
  if (Array.isArray(r.recommendations)) novo.recommendations = (r.recommendations as CatalogProduct[]).map(produtoSemNome);
  if (r.recommendationReasons && typeof r.recommendationReasons === 'object') {
    novo.recommendationReasons = Object.fromEntries(Object.entries(r.recommendationReasons as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' ? esconderNomes(v, produtos) : v]));
  }
  return novo as T;
}

// ------------------------------------------------------------------ publicação
/** Rodapé do plano B, aprovado pelo Luciano em 01/01/2027; a frase da planilha fala das marcas e não entra. A mesma frase está na página. */
export const RODAPE_PLANO_B = 'Artesanal Blumenau: perfumaria artesanal e independente. Trabalhamos com contratipos e não temos vínculo com outras marcas.';

/** Com a chave ligada, a página publicada sai sem os nomes que estão escritos dentro dela e sem o endereço da planilha. */
export function prepararPaginaDaVitrine(html: string, ligada: boolean): string {
  if (!ligada) return html;
  const trocar = (de: RegExp, para: string) => {
    if (!de.test(html)) throw new Error(`[vitrine] não achei na página: ${de}`);
    html = html.replace(de, () => para);
  };
  trocar(/\/\*ab-vitrine-chave\*\/false/, '/*ab-vitrine-chave*/true');
  trocar(/const perfumeImageByCode = \{[^\n]*\};/, 'const perfumeImageByCode = {};');
  trocar(/const unisexImageByName = \{[^\n]*\};/, 'const unisexImageByName = {};');
  trocar(/const APPS_SCRIPT_URL = "[^"]*";/, 'const APPS_SCRIPT_URL = "";');
  trocar(/const SHEET_ID = "[^"]*";/, 'const SHEET_ID = "";');
  trocar(/(?<=<div id="ab-rodape-mensagem"[^>]*>)[^<]*(?=<\/div>)/, RODAPE_PLANO_B);
  // Nome trocado à mão para um código (ABM017): com a chave ligada não é usado.
  return html.replace(/'212 VIP BLACK'/g, "''");
}
