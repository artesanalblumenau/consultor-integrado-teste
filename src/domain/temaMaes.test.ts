// Tema do Dia das Mães, refeito em 22/12/2026 com FOTO DE FUNDO, como o Dia dos Pais (Luciano: "ficou mais clean"): mãe e
// filha no balanço embaixo do ipê-rosa; o fundo do site vira um chão vinho com pétalas; cards escuros. Pétalas e beija-flor
// SÓ dentro da foto (antes passavam por cima dos textos). Fora dela: faixa, rosinha nos cards, pétalas no "Adicionar" e
// um presente no rodapé. A cena antiga (beija-flor na linha do banner oferecendo a rosa) saiu de propósito.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-maes">';
const ini = html.indexOf(abre);
const MAES = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/dia-das-maes/', import.meta.url);

test('Mães: o bloco existe, espera o motor e só liga com o tema "dia-das-maes" (ou o link ?tema=maes)', () => {
  assert.ok(ini > 0, 'falta o bloco <script id="ab-maes">');
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  assert.match(MAES, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(MAES, /var NOME = window\.abTemas && \(window\.abTemas\.ligado\("dia-das-maes"\) === true \|\| window\.abTemas\.ligado\("maes"\) === true\)/);
  assert.match(MAES, /if \(!NOME\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(MAES, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
});

test('Mães: as imagens existem e são leves; as da cena antiga não ficam sobrando', () => {
  const tamanho = (n: string) => fs.statSync(new URL(n, pasta)).size;
  assert.ok(tamanho('jardim.webp') < 220_000);
  assert.ok(tamanho('balanco.webp') < 60_000);
  assert.ok(tamanho('beijaflor-voo.webp') < 80_000);
  assert.ok(tamanho('petalas-chao.webp') < 30_000);
  assert.ok(tamanho('presente-rodape.webp') < 120_000);
  assert.match(MAES, /var PASTA = "\/site\/imagens\/temas\/dia-das-maes\/";/);
  for (const n of fs.readdirSync(pasta)) assert.ok(MAES.includes(n) || /^petala-[123]\.webp$/.test(n), `${n} não é usada`);
  assert.ok(fs.existsSync(new URL('../dia-dos-pais/yellowtail.woff2', pasta)));
});

test('Mães: o fundo e as cores só mudam com o tema ligado; cards continuam escuros', () => {
  assert.match(MAES, /body\.abm-cenario-on\{background:/);
  assert.match(MAES, /\.abm-cenario-on #perfumesListContainer \.bg-brand-surface\{background:linear-gradient/);
  for (const alvo of ['>header{', '>footer{', ' .filter-btn.bg-brand-surface', ' #perfumeSortSelect', ' .ab-top5-section'])
    assert.ok(MAES.includes(`.abm-cenario-on${alvo}`), `${alvo} precisa estar preso à classe do tema`);
  assert.equal(html.slice(0, ini).includes('dia-das-maes/'), false, 'nenhuma imagem do tema fora do bloco');
});

test('Mães: a cena entra logo abaixo do banner, só depois que a foto abriu, e some junto com o banner', () => {
  assert.match(MAES, /foto\.onload = function \(\) \{\s*document\.body\.classList\.add\("abm-cenario-on"\);/);
  assert.match(MAES, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
  assert.match(MAES, /body\.ab-search-active #abm-cena,body\.ab-info-view-active #abm-cena,#abm-cena\.abm-sem-banner\{display:none\}/);
  assert.match(MAES, /overflow:hidden;z-index:-1;pointer-events:none/);
});

test('Mães: pétalas e beija-flor só dentro da foto, nunca por cima dos textos do site', () => {
  assert.doesNotMatch(MAES, /position:fixed|createElement\("canvas"\)|setInterval|abm-pista/);
  assert.match(MAES, /class="abm-foto">[\s\S]*petalas\(\)[\s\S]*class="abm-voo"[\s\S]*<\/div><\/div>/);
});

test('Mães: movimento só com transform e opacity, para fora da tela e respeita "menos movimento"', () => {
  const quadros = [...MAES.replace(/",\s*"/g, '').matchAll(/@keyframes [a-z0-9-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.equal(quadros.length, 6);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(MAES, /#abm-cena\.abm-parada \*\{animation-play-state:paused!important\}/);
  assert.match(MAES, /@media\(prefers-reduced-motion:reduce\)\{#abm-cena \*\{animation:none!important\}#abm-cena \.abm-cai,#abm-cena \.abm-voo\{display:none\}\}/);
  assert.ok(MAES.indexOf('if (reduzMovimento ||') < MAES.indexOf('closest("[data-cart-add]")'));
});

test('Mães: rodapé só com o presente, à direita; some nas Informações', () => {
  assert.match(MAES, /\.abm-rodape-presente\{position:absolute;right:4%;bottom:0/);
  assert.match(MAES, /rod\.parentNode\.insertBefore\(f, rod\);/);
  assert.match(MAES, /body\.ab-info-view-active #abm-faixa-rodape\{display:none\}/);
  assert.ok(MAES.indexOf('montarRodape();') < MAES.indexOf('if (reduzMovimento ||'));
});

test('Mães: faixa e frases', () => {
  assert.match(MAES, /faixa: "✦ Feliz Dia das Mães ✦ Perfume é carinho que fica ✦"/);
  assert.match(MAES, /faixaCelular: "✦ Feliz Dia das Mães ✦"/);
  assert.match(MAES, /titulo: "Feliz Dia das Mães"/);
  assert.match(MAES, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
});

test('Mães: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Dia das Mães", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'cenario', 'petalas', 'beijaflor', 'rosa-cards', 'petalas-adicionar', 'presente-rodape']);
  for (const id of ids) assert.ok(MAES.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(MAES, /window\.abTemas\.enfeite\("dia-das-maes", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "oktoberfest", "halloween", "natal", "tema-livre", "ano-novo"\];/);
});

test('Mães: a rosinha do canto dos cards é a rosa de verdade (imagem), não o desenho que parecia pirulito', () => {
  // Luciano 19/12 19h17: "essa rosa nos cards ficou estranha" (o desenho em SVG parecia um pirulito).
  const arq = new URL('rosa-card.webp', pasta);
  assert.ok(fs.existsSync(arq), 'falta rosa-card.webp');
  assert.ok(fs.statSync(arq).size < 15_000, 'rosa-card.webp pesada demais');
  assert.match(MAES, /var rosaCard = PASTA \+ "rosa-card\.webp";/);
  assert.doesNotMatch(MAES, /var rosaCard = "data:image\/svg\+xml/);
  assert.match(MAES, /\.abm-cards-on #perfumesListContainer>\*::after\{content:'';position:absolute;top:-14px;right:18px;width:36px;height:36px;/);
});

test('Mães: no computador o beija-flor já entra voando de fora da tela (não aparece do nada) e sai por fora', () => {
  // Luciano 22/12 14h20: "aparece do nada, pum... tem que já vir voando desde lá do início". No celular já estava certo.
  const voo = MAES.match(/@keyframes abm-voo\{0%\{transform:translate\((-?[\d.]+)%,([\d.]+)%\)\}/);
  assert.ok(voo, 'o voo do computador precisa começar no 0%');
  const larguraDele = Number(MAES.match(/\.abm-asas\{position:absolute;left:0;top:0;width:([\d.]+)%/)![1]);
  assert.ok(Number(voo[1]) <= -larguraDele, 'começa inteiro para fora, à esquerda');
  assert.ok(Number(voo[2]) >= 32, 'passa por baixo do título');
  assert.match(MAES, /100%\{transform:translate\(10[1-9]%,/);
  assert.match(MAES, /@media\(max-width:699px\)[\s\S]*\.abm-voo\{animation:abm-voo-cel 24s ease-in-out infinite\}/);
});
