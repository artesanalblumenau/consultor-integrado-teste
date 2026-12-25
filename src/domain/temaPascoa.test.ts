// Tema de Páscoa, refeito em 22/12/2026 com FOTO DE FUNDO (Luciano: "para tirar o preto"): Osterbaum (árvore com ovos
// pintados) embaixo do banner, ovos balançando, mascote correndo atrás do coelhinho NO GRAMADO da foto, fundo e cards
// verdes, ovinho nos cards, ovinhos no "Adicionar", mascote com a cesta no rodapé; cada item com a sua caixinha.
// Mudou de propósito: antes eles corriam na linha do banner, caíam ovinhos pelo site todo e havia um coelho no rodapé.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-pascoa">';
const ini = html.indexOf(abre);
const PASCOA = html.slice(ini + abre.length, html.indexOf('</script>', ini));
const pasta = new URL('../../public/site/imagens/temas/pascoa/', import.meta.url);

test('Páscoa: o bloco existe, espera o motor e só liga com ligado("pascoa") === true', () => {
  assert.ok(ini > 0);
  assert.match(PASCOA, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(PASCOA, /if \(!window\.abTemas \|\| window\.abTemas\.ligado\("pascoa"\) !== true\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(PASCOA, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
});

test('Páscoa: imagens existem, são leves e as antigas (sem uso) saíram', () => {
  const max: Record<string, number> = { 'osterbaum.webp': 260_000, 'ovos.webp': 60_000, 'gramado.webp': 30_000, 'corre-mascote.webp': 70_000, 'corre-coelho.webp': 60_000, 'mascote-rodape.webp': 120_000, 'yellowtail.woff2': 60_000 };
  for (const [nome, limite] of Object.entries(max)) {
    const arq = new URL(nome, pasta);
    assert.ok(fs.existsSync(arq), `falta ${nome}`);
    assert.ok(fs.statSync(arq).size < limite, `${nome} pesado demais`);
    assert.ok(PASCOA.includes(nome), `a página não usa ${nome}`);
  }
  assert.deepEqual(fs.readdirSync(pasta).sort(), Object.keys(max).sort());
  assert.match(PASCOA, /var PASTA = "\/site\/imagens\/temas\/pascoa\/";/);
});

test('Páscoa: a foto entra logo abaixo do banner só depois de abrir, e some junto com ele', () => {
  const i = PASCOA.indexOf('foto.onload = function');
  assert.ok(i > 0 && i < PASCOA.indexOf('classList.add("abo-cenario-on")'));
  assert.match(PASCOA, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
  assert.match(PASCOA, /body\.ab-search-active #abo-cena,body\.ab-info-view-active #abo-cena,#abo-cena\.abo-sem-banner\{display:none\}/);
  assert.match(PASCOA, /body\.abo-cenario-on\{background:#122614 url/);
  // Nada pela tela toda: tudo dentro da foto, e o clique passa através.
  assert.match(PASCOA, /\.abo-corte\{[^}]*overflow:hidden;z-index:-1;pointer-events:none/);
  assert.doesNotMatch(PASCOA, /iniciarOvinhos|<canvas|createElement\("canvas"\)/);
});

test('Páscoa: Osterbaum bem enfeitada: 8 ovos grandes + 16 menores nos outros galhos, presos pelo nó da fita', () => {
  const lista = (nome: string) => JSON.parse(PASCOA.match(new RegExp(`var ${nome} = (\\[[\\s\\S]*?\\]);`))![1]) as number[][];
  assert.equal(lista('OVOS').length, 8);
  assert.equal(lista('MAIS_OVOS').length, 16);
  for (const o of lista('MAIS_OVOS')) assert.ok(o[4] >= 0 && o[4] <= 7 && o[5] < 0.7 && o[7] <= 0, String(o));
  assert.match(PASCOA, /\.abo-ovo\{[^}]*transform-origin:50% \.5%;animation:abo-ovo/);
});

test('Páscoa: mascote corre atrás do coelhinho NO GRAMADO, começa e termina fora da tela; o coelho pula de verdade', () => {
  assert.match(PASCOA, /@keyframes abo-corrida\{0%\{transform:translateX\(-110%\)\}63%,100%\{transform:translateX\(102vw\)\}\}/);
  assert.match(PASCOA, /\.abo-corrida\{--h:calc\(var\(--w\)\*\.0800\);position:absolute;left:0;top:calc\(var\(--l\) - var\(--h\)\)/);
  assert.match(PASCOA, /@keyframes abo-pulo\{/);
  assert.match(PASCOA, /60%\{transform:translate\(2%,-26%\)/);
  assert.match(PASCOA, /abo-passos \.5s steps\(4\) infinite/);
  assert.match(PASCOA, /LIGADO\.perseguicao \?/);
});

test('Páscoa: fora da tela tudo para; menos movimento = parado e sem corrida', () => {
  assert.match(PASCOA, /#abo-cena\.abo-parada \*\{animation-play-state:paused!important\}/);
  assert.match(PASCOA, /new IntersectionObserver/);
  assert.match(PASCOA, /prefers-reduced-motion:reduce\)\{#abo-cena \*\{animation:none!important\}#abo-cena \.abo-corrida\{display:none\}\}/);
  assert.ok(PASCOA.indexOf('montarRodape();') < PASCOA.indexOf('if (reduzMovimento ||'));
  assert.ok(PASCOA.indexOf('if (reduzMovimento ||') < PASCOA.indexOf('closest("[data-cart-add]")'));
});

test('Páscoa: faixa, frases e mascote com a cesta no canto direito do rodapé', () => {
  assert.match(PASCOA, /faixa: "✦ Feliz Páscoa ✦ Perfumes para presentear com carinho ✦"/);
  assert.match(PASCOA, /faixaCelular: "✦ Feliz Páscoa ✦"/);
  assert.match(PASCOA, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  assert.match(PASCOA, /\.abo-rodape-mascote\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(PASCOA, /rod\.parentNode\.insertBefore\(f, rod\);/);
  assert.match(PASCOA, /body\.ab-info-view-active #abo-faixa-rodape\{display:none\}/);
});

test('Páscoa: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Páscoa", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'cenario', 'ovos', 'perseguicao', 'ovinho-cards', 'ovinhos-adicionar', 'mascote-rodape']);
  for (const id of ids) assert.ok(PASCOA.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "oktoberfest", "halloween", "natal", "tema-livre", "ano-novo"\];/);
});

test('Páscoa: entre celular e tablet a foto cobre a tela até a beirada direita (22/12: sobrava uma tirinha escura)', () => {
  const m = PASCOA.match(/max-width:699px\)\{#abo-cena\{--w:max\(850px,(\d+)vw\)[^"]*margin-left:calc\(var\(--w\)\*-(\.\d+)\)/)!;
  // A parte da foto à direita do meio da tela tem de ter pelo menos meia tela.
  assert.ok((1 - Number(m[2])) * Number(m[1]) >= 50, `direita cobre só ${(1 - Number(m[2])) * Number(m[1])}vw de 50vw`);
});
