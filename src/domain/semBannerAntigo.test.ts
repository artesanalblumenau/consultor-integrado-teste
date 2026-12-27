// Luciano 26/12/2026: "percebi resquício de banner no caso do 5... em nenhum pode ter esses resquícios, nem no mobile".
// Medido no site: na 1ª visita o banner antigo do 3 ficava até 2,8 s na tela, até a planilha responder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bannerList, prepararPaginaDosBanners } from './bannerNames';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const html = ler('public/site/index.html');
const versao = (f: string) => 'v' + f.length;
const preparar = (files: string[]) => prepararPaginaDosBanners(html, files, versao);
const slides = (h: string) => [...h.matchAll(/<div class="ab-banner-slide[^"]*" data-slide="(\d)"/g)].map((m) => Number(m[1]) + 1);
const bolinhas = (h: string) => [...h.matchAll(/data-go-slide="(\d)"/g)].map((m) => Number(m[1]) + 1);
const CINCO = [1, 2, 3, 4, 5].flatMap((n) => [`${n}.webp`, `${n}-mobile.webp`]);
const bloco = (id: string) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))![1];

test('publicação: número com banner novo ou sem o de sempre sai da página, com a bolinha; os outros ficam na hora', () => {
  const { html: h, lista } = preparar([...CINCO.filter((f) => !f.startsWith('5')), 'temporario-tres.webp', 'temporario-tres-mobile.webp', 'temporario-cinco.webp', 'LEIA-ME.txt']);
  assert.deepEqual([slides(h), bolinhas(h)], [[1, 2, 4], [1, 2, 4]]);
  assert.doesNotMatch(h, /banners\/(3|5)(-mobile)?\.webp/, 'o antigo nem é baixado');
  assert.deepEqual(lista.espera, { 3: { pc: '3.webp', celular: '3-mobile.webp' } }, 'o 5 não tem mais o de sempre');
  assert.deepEqual(lista.temporarios![5], { pc: 'temporario-cinco.webp', celular: 'temporario-cinco.webp' });
});

test('publicação: sem banner novo a página fica como sempre foi, com os 5', () => {
  const { html: h, lista } = preparar(CINCO);
  assert.deepEqual([slides(h), bolinhas(h), lista.espera], [[1, 2, 3, 4, 5], [1, 2, 3, 4, 5], {}]);
  assert.equal(h.replace(/<script>window\.abListaDosBanners=.*?<\/script>\n  /, '').replace(/\?v=v\d+"/g, '"'), html);
});

test('publicação: os 5 podem ter banner novo ao mesmo tempo, e do 6 ao 10 também esperam a planilha', () => {
  const { html: h, lista } = preparar([...CINCO, '7.webp', ...['um', 'dois', 'tres', 'quatro', 'cinco', 'sete'].map((l) => `temporario-${l}.webp`)]);
  assert.deepEqual([slides(h), bolinhas(h)], [[], []]);
  assert.deepEqual(Object.keys(lista.espera), ['1', '2', '3', '4', '5', '7']);
  assert.equal(lista.espera[7].celular, '7.webp', 'sem o do celular, usa o do computador');
});

test('publicação: cada imagem leva a sua versão, para a antiga guardada no navegador nunca aparecer', () => {
  const { html: h, lista } = preparar([...CINCO, 'temporario-tres.webp']);
  assert.match(h, /src="\/site\/banners\/1\.webp\?v=v6"/);
  assert.match(h, /srcset="\/site\/banners\/1-mobile\.webp\?v=v13"/);
  assert.equal(lista.v['temporario-tres.webp'], 'v20');
  assert.match(html, /arquivoDoBanner = nome => [^\n]*'\?v='/);
  assert.match(h, /<script>window\.abListaDosBanners=\{[^\n]*<\/script>\s*<section class="ab-banner-carousel"/, 'a lista vem antes do carrossel');
});

test('publicação: a lista.json continua igual (página antiga ainda aberta)', () => {
  const files = [...CINCO, 'temporario-tres.webp', 'natal.webp'];
  const { normais, datas, temporarios } = preparar(files).lista;
  assert.deepEqual({ normais, datas, temporarios }, bannerList(files));
  assert.match(ler('vite.config.ts'), /prepararPaginaDosBanners\(fs\.readFileSync\(pagina, 'utf8'\), arquivos, versao\)\.html/);
});

// ---- a página, com carrossel e planilha de mentira
type Cena = { lista: any; hoje: number[]; vazios?: number[]; semPlanilha?: boolean; falha?: number[]; tarde?: { lugares: number[]; vazios?: number[] } | null; falhou?: boolean };
async function abrir(c: Cena) {
  const entrou: string[] = [], relogios: Array<() => void> = [], ouvintes: Record<string, (e: any) => void> = {};
  let decidir = () => {}, primeiro = 0;
  const por = (tipo: string) => async (b: any) => { if (tipo === 'novo' && c.falha?.includes(b.ordem)) return false; entrou.push(`${b.ordem}:${b.pc}`); return true; };
  const w: any = {
    abListaDosBanners: c.lista, abPlanilhaFalhou: c.falhou, abBannerAdicionar: por('sempre'), abBannerTrocar: por('novo'), abBannerTirar() {}, abBannerPrimeiro: () => { primeiro++; },
    addEventListener: (n: string, f: any) => { ouvintes[n] = f; },
    abTemas: { segundosDosBanners: () => 6, segundosPorBanner: () => ({}), datasDeHoje: () => [], quandoDecidir: (f: any) => { decidir = f; }, decidiuSemPlanilha: () => !!c.semPlanilha,
      lugaresDeHoje: () => c.hoje, vaziosDeHoje: () => c.vazios ?? [], lugaresTemporarios: (d: any) => d.lugares, lugaresVazios: (d: any) => d.vazios ?? [] },
  };
  new Function('window', 'fetch', 'setTimeout', bloco('ab-banners-programados'))(w, () => { throw new Error('a lista já vem na página'); }, (f: any) => { relogios.push(f); });
  const passar = () => new Promise((r) => setImmediate(r));
  decidir(); await passar(); await passar();
  const antes = [...entrou].sort();
  if (c.tarde) { ouvintes['ab-planilha']({ detail: c.tarde }); await passar(); await passar(); }
  const depois = [...entrou].sort();
  for (const f of relogios) f();
  await passar(); await passar();
  return { antes, depois, fim: [...entrou].sort(), primeiro };
}
const L = preparar([...CINCO.filter((f) => !f.startsWith('5')), 'temporario-tres.webp', 'temporario-cinco.webp', 'temporario-seis.webp']).lista;

test('página: entra só o banner certo do dia; o de sempre aparece quando é a vez dele', async () => {
  assert.deepEqual((await abrir({ lista: L, hoje: [3, 5] })).fim, ['3:temporario-tres.webp', '5:temporario-cinco.webp']);
  assert.deepEqual((await abrir({ lista: L, hoje: [5, 6] })).fim, ['3:3.webp', '5:temporario-cinco.webp', '6:temporario-seis.webp']);
  assert.deepEqual((await abrir({ lista: L, hoje: [], vazios: [3] })).fim, [], '"Não aparece" = o número some');
});

test('página: imagem do novo falhou → entra o de sempre daquele número', async () => {
  assert.deepEqual((await abrir({ lista: L, hoje: [3], falha: [3] })).fim, ['3:3.webp']);
});

test('página: planilha lenta → não mostra o antigo enquanto espera; quando ela responde, entra o certo, uma vez só', async () => {
  const r = await abrir({ lista: L, hoje: [], semPlanilha: true, tarde: { lugares: [3, 5] } });
  assert.deepEqual([r.antes, r.depois, r.fim], [[], ['3:temporario-tres.webp', '5:temporario-cinco.webp'], ['3:temporario-tres.webp', '5:temporario-cinco.webp']]);
  assert.deepEqual((await abrir({ lista: L, hoje: [], semPlanilha: true, tarde: { lugares: [] } })).depois, ['3:3.webp']);
});

test('página: planilha fora do ar → depois da espera entra o de sempre, e o carrossel não fica preso', async () => {
  const r = await abrir({ lista: L, hoje: [], semPlanilha: true });
  assert.deepEqual([r.antes, r.fim], [[], ['3:3.webp']]);
  assert.ok(r.primeiro >= 1);
  assert.deepEqual((await abrir({ lista: L, hoje: [], semPlanilha: true, falhou: true })).antes, ['3:3.webp'], 'falhou de vez: não espera à toa');
  assert.match(bloco('ab-temas-motor'), /abPlanilhaFalhou = true;[\s\S]{0,120}fechar\(guardado\(\)\);[\s\S]{0,80}ab-planilha-falhou/);
});

test('carrossel: começa mesmo sem nenhum banner escrito e espera o 1 no máximo 4 segundos', () => {
  assert.match(html, /if \(!slides\.length\) \{ active = 0; return; \}/);
  assert.match(html, /if \(esperandoPrimeiro\) setTimeout\(function semPrimeiro\(\)\{ if \(!slides\.length\) setTimeout\(semPrimeiro, 500\); else window\.abBannerPrimeiro\(\); \}, 4000\);/);
  assert.match(html, /pista\.insertBefore\(slide, slides\[i\] \|\| null\)/);
  assert.match(html, /if \(slides\.length === 2 && !document\.hidden\) start\(\);/);
});
