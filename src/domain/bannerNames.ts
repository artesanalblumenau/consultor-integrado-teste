// Regras dos banners (scripts/organizar-banners.ts = ajudante automático; vite.config.ts = lista da publicação).
// O Luciano sobe na pasta public/site/banners uma imagem com:
//  - o NÚMERO do banner (1 a 10) no nome = banner normal, aparece sempre; ou
//  - "temporario" e o NÚMERO (1 a 10) = entra no lugar daquele banner nas datas da aba Banners, sem data = sempre (25/12/2026); ou
//  - o nome de uma DATA (pais, maes, natal...) = banner programado, só aparece nas datas da planilha (22/12/2026).
// "mobile" ou "celular" no nome = versão do celular. O ajudante grava como N.webp / N-mobile.webp ou pais.webp / pais-mobile.webp.

export interface BannerTarget {
  slot: number; // 0 quando é banner de data
  mobile: boolean;
  target: string;
  data?: string;
  temporario?: boolean;
}

export const BANNER_SLOTS = 10;
/** Os 5 primeiros já estão escritos na página; do 6 em diante entram pela lista da publicação. */
export const BANNERS_NA_PAGINA = 5;
/** Nome curto da data → palavras aceitas no nome do arquivo. */
export const BANNER_DATAS: Record<string, readonly string[]> = {
  carnaval: ['carnaval'],
  pascoa: ['pascoa'],
  maes: ['mae', 'maes'],
  namorados: ['namorado', 'namorados'],
  pais: ['pai', 'pais'],
  oktoberfest: ['oktoberfest', 'oktober'],
  halloween: ['halloween', 'bruxas'],
  blackfriday: ['blackfriday'],
  natal: ['natal'],
  anonovo: ['anonovo', 'reveillon'], // Ano Novo (24/12)
  livre: ['livre'], // Tema livre (22/12): livre.webp / livre-mobile.webp, nas datas da linha "Tema livre"
};
/** Banner temporário (Luciano 25/12): o lugar vai por extenso (temporario-tres.webp), sem número, para uma versão antiga
 *  do site (menu 11 da ADM AB) nunca confundir com o banner normal 3 e gravar por cima dele. */
export const LUGARES_TEMPORARIOS = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'] as const;
export const BANNER_IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'] as const;
export const BANNER_STANDARD = {
  desktop: { width: 2048, height: 576, label: 'computador' },
  mobile: { width: 1080, height: 1200, label: 'celular' },
} as const;

export function bannerTargetName(fileName: string): BannerTarget | null {
  const match = fileName.match(/^(.*)\.([a-z0-9]+)$/i);
  if (!match) return null;
  const [, stem, ext] = match;
  if (!(BANNER_IMAGE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())) return null;
  const mobile = /mobile|celular|\bcel\b/i.test(stem);
  // A data vale antes do número: "6-natal.png" é banner de Natal (nunca aparece fora da data).
  const palavras: string[] = stem.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/black[^a-z0-9]*friday/g, 'blackfriday').replace(/ano[^a-z0-9]*novo/g, 'anonovo').match(/[a-z]+/g) ?? [];
  if (palavras.some((p) => /^temporari[oa]$/.test(p))) {
    const lugares = new Set([...(stem.match(/\d+/g) ?? []).map(Number), ...LUGARES_TEMPORARIOS.flatMap((l, i) => (palavras.includes(l) ? [i + 1] : []))]);
    const [lugar] = lugares;
    if (lugares.size !== 1 || !(lugar >= 1 && lugar <= LUGARES_TEMPORARIOS.length)) return null;
    return { slot: lugar, mobile, target: `temporario-${LUGARES_TEMPORARIOS[lugar - 1]}${mobile ? '-mobile' : ''}.webp`, temporario: true };
  }
  const datas = Object.keys(BANNER_DATAS).filter((d) => BANNER_DATAS[d].some((p) => palavras.includes(p)));
  if (datas.length > 1) return null;
  if (datas.length === 1) return { slot: 0, mobile, target: `${datas[0]}${mobile ? '-mobile' : ''}.webp`, data: datas[0] };
  const numbers = stem.match(/\d+/g) ?? [];
  if (numbers.length !== 1) return null;
  const slot = Number(numbers[0]);
  if (!Number.isInteger(slot) || slot < 1 || slot > BANNER_SLOTS) return null;
  return { slot, mobile, target: `${slot}${mobile ? '-mobile' : ''}.webp` };
}

interface BannerArquivos { pc: string; celular: string }
export interface BannerList { normais: Record<string, BannerArquivos>; datas: Record<string, BannerArquivos>; temporarios?: Record<string, BannerArquivos> }

/** O que existe na pasta (menos os 5 que já estão na página). Faltou um tamanho → usa o outro. */
export function bannerList(files: string[]): BannerList {
  const porAlvo = new Map<string, string>();
  const achados = new Map<string, BannerTarget>();
  for (const file of [...files].sort()) {
    const t = bannerTargetName(file);
    if (!t || (!t.data && !t.temporario && t.slot <= BANNERS_NA_PAGINA)) continue;
    if (!porAlvo.has(t.target) || file === t.target) porAlvo.set(t.target, file);
    achados.set(t.target.replace(/(-mobile)?\.webp$/, ''), t);
  }
  const lista: BannerList = { normais: {}, datas: {} };
  for (const [chave, t] of achados) {
    const pc = porAlvo.get(`${chave}.webp`);
    const celular = porAlvo.get(`${chave}-mobile.webp`);
    const arquivos = { pc: (pc ?? celular)!, celular: (celular ?? pc)! };
    if (t.temporario) (lista.temporarios ??= {})[t.slot] = arquivos;
    else lista[t.data ? 'datas' : 'normais'][chave] = arquivos;
  }
  return lista;
}

/** O que vai escrito DENTRO da página publicada: a lista, a versão de cada arquivo (imagem trocada nunca vem a antiga guardada
 *  no navegador) e "espera" = números que têm o banner de sempre E um novo: só a planilha diz qual vale. */
export interface BannersDaPagina extends BannerList { v: Record<string, string>; espera: Record<string, BannerArquivos> }

/**
 * Sem resquício do banner antigo (Luciano 26/12/2026: "em nenhum pode ter esse resquício, nem no mobile"). A página trazia os
 * 5 antigos escritos e só trocava quando a planilha respondia: na 1ª visita o antigo ficava até 2,8 s na tela.
 * Na publicação, sai da página o número (1 a 5) que tem banner novo ou que ficou sem o de sempre; ele entra depois,
 * já com o banner certo (bloco ab-banners-programados). Os outros continuam aparecendo na hora.
 */
export function prepararPaginaDosBanners(html: string, files: string[], versao: (file: string) => string): { html: string; lista: BannersDaPagina } {
  const lista: BannersDaPagina = { ...bannerList(files), v: {}, espera: {} };
  const sempre = new Map<number, BannerArquivos>();
  for (const mobile of [false, true]) for (const file of [...files].sort()) {
    const t = bannerTargetName(file);
    if (!t || t.data || t.temporario || t.mobile !== mobile) continue;
    const atual = sempre.get(t.slot), lado = mobile ? 'celular' : 'pc';
    if (!atual) sempre.set(t.slot, { pc: file, celular: file });
    else if (mobile && (atual.celular === atual.pc || file === t.target)) atual.celular = file;
    else if (!mobile && file === t.target) { atual[lado] = file; atual.celular = file; }
  }
  for (const file of files) if (bannerTargetName(file)) lista.v[file] = versao(file);
  for (const n of Object.keys(lista.temporarios ?? {})) { const s = sempre.get(Number(n)); if (s) lista.espera[n] = s; }

  let pagina = html;
  for (let n = 1; n <= BANNERS_NA_PAGINA; n++) {
    if (sempre.has(n) && !lista.temporarios?.[n]) continue;
    pagina = pagina
      .replace(new RegExp(`[ \\t]*<div class="ab-banner-slide[^"]*" data-slide="${n - 1}"[^>]*>[\\s\\S]*?</div>\\n?`), '')
      .replace(new RegExp(`[ \\t]*<button type="button"[^>]*data-go-slide="${n - 1}"[^>]*></button>\\n?`), '');
  }
  pagina = pagina.replace(/\/site\/banners\/([\w-]+\.webp)"/g, (tudo, file: string) => (lista.v[file] ? `/site/banners/${file}?v=${lista.v[file]}"` : tudo));
  const dados = `<script>window.abListaDosBanners=${JSON.stringify(lista).replace(/</g, '\\u003c')};</script>\n  `;
  return { html: pagina.replace('<section class="ab-banner-carousel"', () => dados + '<section class="ab-banner-carousel"'), lista };
}

/** Aviso em português quando a imagem foge do formato padrão (tolerância de 3%). Null = está certo. */
export function bannerShapeWarning(width: number, height: number, mobile: boolean): string | null {
  const standard = mobile ? BANNER_STANDARD.mobile : BANNER_STANDARD.desktop;
  if (!width || !height) return `Não consegui ler o tamanho da imagem do ${standard.label}.`;
  const ratio = width / height;
  const expected = standard.width / standard.height;
  if (Math.abs(ratio - expected) / expected <= 0.03) return null;
  return `A imagem do ${standard.label} tem ${width} × ${height}; o padrão é ${standard.width} × ${standard.height}. Ela vai aparecer inteira, mas com faixas escuras nos lados ou em cima e embaixo.`;
}
