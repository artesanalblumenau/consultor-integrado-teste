// Tema do Dia dos Pais (Luciano 22/12/2026): o primeiro que muda a CARA do site. Logo abaixo do banner, a foto do pai e do
// filho pescando ao amanhecer; o fundo do site vira a água do lago; os cards continuam escuros. Os outros elementos são do
// Dia dos Pais, não de pescaria ("tem que voltar pro tema Dia dos Pais"): faixa, gravatinha nos cards, corações dourados no
// "Adicionar" e um presente com gravata no rodapé. Nada cai nem corre pela tela.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-pais">';
const ini = html.indexOf(abre);
const PAIS = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/dia-dos-pais/', import.meta.url);

test('Pais: o bloco existe, espera o motor e só liga com o tema "dia-dos-pais" (ou o link ?tema=pais)', () => {
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'), 'falta o bloco <script id="ab-pais">');
  assert.match(PAIS, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(PAIS, /if \(!NOME\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(PAIS, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
});

test('Pais: as imagens existem e são leves (a cena inteira pesa menos que um banner)', () => {
  const tamanho = (n: string) => fs.statSync(new URL(n, pasta)).size;
  assert.ok(['lago.webp', 'barco.webp', 'reflexo.webp', 'agua.webp'].reduce((s, n) => s + tamanho(n), 0) < 160_000);
  assert.ok(tamanho('gravata.webp') < 15_000);
  assert.ok(tamanho('presente.webp') < 60_000);
  assert.ok(tamanho('yellowtail.woff2') < 30_000);
  assert.match(PAIS, /var PASTA = "\/site\/imagens\/temas\/dia-dos-pais\/";/);
});

test('Pais: o fundo e as cores só mudam com o tema ligado; nada disso vale fora dele', () => {
  assert.match(PAIS, /body\.abp-cenario-on\{background:/);
  assert.match(PAIS, /\.abp-cenario-on #perfumesListContainer \.bg-brand-surface\{background:linear-gradient/); // cards escuros
  const css = PAIS.slice(PAIS.indexOf('var css = ['), PAIS.indexOf('/* ====================== a cena'));
  for (const alvo of ['>header{', '>footer{', '.filter-btn.bg-brand-surface', '#perfumeSortSelect', '.ab-top5-section']) {
    assert.ok(css.includes(`.abp-cenario-on${alvo.startsWith('>') ? '' : ' '}${alvo}`), `${alvo} precisa estar preso à classe do tema`);
  }
  assert.equal(html.slice(0, ini).includes('dia-dos-pais/'), false, 'nenhuma imagem do tema fora do bloco');
});

test('Pais: a cena entra logo abaixo do banner, só depois que a foto abriu, e some junto com o banner', () => {
  assert.match(PAIS, /foto\.onload = function \(\) \{\s*document\.body\.classList\.add\("abp-cenario-on"\);/);
  assert.match(PAIS, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
  assert.match(PAIS, /body\.ab-search-active #abp-cena,body\.ab-info-view-active #abp-cena,#abp-cena\.abp-sem-banner\{display:none\}/);
  assert.match(PAIS, /z-index:-1;pointer-events:none/); // passa por trás de "Os mais vistos" e do título
});

test('Pais: movimento só com transform e opacity, para fora da tela e respeita "menos movimento"', () => {
  const quadros = [...PAIS.matchAll(/@keyframes [a-z0-9-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.ok(quadros.length >= 10);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(PAIS, /#abp-cena\.abp-parada \*\{animation-play-state:paused!important\}/);
  assert.match(PAIS, /@media\(prefers-reduced-motion:reduce\)\{#abp-cena \*\{animation:none!important\}\}/);
  assert.ok(PAIS.indexOf('if (reduzMovimento ||') < PAIS.indexOf('closest("[data-cart-add]")'));
});

test('Pais: pouca coisa e nada de pescaria fora da cena (Luciano: "menos, não tão poluído")', () => {
  assert.doesNotMatch(PAIS, /<canvas|createElement\("canvas"\)|setInterval|peixe\.|trapiche\.|chapeu\./);
  assert.match(PAIS, /gravata\.webp\) center\/contain no-repeat/);
  assert.match(PAIS, /\+ "presente\.webp"/);
  assert.match(PAIS, /titulo: "Feliz Dia dos Pais"/);
  assert.match(PAIS, /frase: "Os melhores momentos são ao lado dele"/);
  assert.match(PAIS, /faixaCelular: "✦ Feliz Dia dos Pais ✦"/);
});

test('Pais: cada item obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Dia dos Pais", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'cenario', 'boias', 'amanhecer', 'brilho', 'passaros', 'gravata-cards', 'coracoes-adicionar', 'presente-rodape']);
  for (const id of ids) assert.ok(PAIS.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(PAIS, /window\.abTemas\.enfeite\("dia-dos-pais", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \[[^\]]*"dia-dos-pais"/);
});

// Efeitos pedidos pelo Luciano em 22/12 14h17 ("assim como o Dia das Mães"), todos DENTRO da foto.
test('Pais: o dia amanhece uma vez só e, com "menos movimento", a foto já começa clara com o título', () => {
  assert.match(PAIS, /\.abp-noite\{inset:0;opacity:0;[^}]*animation:abp-noite 6\.5s cubic-bezier\([^)]*\) both\}/); // sem "infinite"
  assert.match(PAIS, /@keyframes abp-noite\{0%,6%\{opacity:\.8\}100%\{opacity:0\}\}/);
  assert.match(PAIS, /\.abp-amanhece \.abp-titulo\{animation:abp-titulo/);
  assert.match(PAIS, /if \(LIGADO\.amanhecer\) cena\.className = "abp-amanhece";/); // caixinha desmarcada: título normal
  assert.match(PAIS, /@media\(prefers-reduced-motion:reduce\)\{#abp-cena \*\{animation:none!important\}\}/);
});

test('Pais: sol, luz na água e pássaros ficam dentro da foto; pássaros começam e terminam invisíveis ou fora da tela', () => {
  const montagem = PAIS.slice(PAIS.indexOf('class="abp-foto"'), PAIS.indexOf('<p class="abp-titulo">'));
  for (const parte of ['abp-sol', 'luzes()', 'bando()', 'abp-noite']) assert.ok(montagem.includes(parte), parte);
  const pc = PAIS.match(/@keyframes abp-bando\{0%\{transform:translate\(([\d.]+)%,[\d.]+%\);opacity:0\}/);
  assert.ok(pc && Number(pc[1]) >= 40, 'no computador saem de trás do morro, à direita do título');
  assert.match(PAIS, /@keyframes abp-bando-cel\{/);
  assert.equal([...PAIS.matchAll(/@keyframes abp-bando(?:-cel)?\{.*100%\{[^}]*opacity:0\}\}/g)].length, 2);
  assert.match(PAIS, /\.abp-bando\{animation-name:abp-bando-cel;/);
});
