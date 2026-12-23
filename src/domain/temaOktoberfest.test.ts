// Tema da Oktoberfest (Luciano 22/12/2026): a Vila acendendo as luzes e o mascote de Fritz brindando com quem abre o site.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-oktoberfest">';
const ini = html.indexOf(abre);
const OKT = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/oktoberfest/', import.meta.url);

test('Oktoberfest: só liga com o tema "oktoberfest"; fora dele não mexe em nada', () => {
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  assert.match(OKT, /if \(!window\.abTemas \|\| window\.abTemas\.ligado\("oktoberfest"\) !== true\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    vm.runInNewContext(OKT, { window: { abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta } }, document: documento, Math });
    assert.equal(mexeu, false);
  }
  assert.equal(html.slice(0, ini).includes('temas/oktoberfest/'), false, 'nenhuma imagem do tema fora do bloco');
});

test('Oktoberfest: imagens existem e não pesam (celular baixa só as dele)', () => {
  const t = (n: string) => fs.statSync(new URL(n, pasta)).size;
  assert.ok(t('fritz.webp') + t('barril.webp') < 700_000);
  assert.ok(t('fritz-mobile.webp') + t('barril.webp') < 400_000);
  assert.ok(t('barris.webp') < 90_000);
  assert.ok(t('vila.webp') + t('vila-apagada.webp') + t('luzes.webp') < 260_000);
  assert.ok(t('vila-mobile.webp') + t('vila-apagada-mobile.webp') + t('luzes-mobile.webp') < 260_000);
  assert.ok(t('chapeu.webp') < 12_000);
});

// Roda só a parte das poses, com a tabela de verdade.
const parte = OKT.slice(OKT.indexOf('var SOBE'), OKT.indexOf('/* ====================== a cena'));
const ctx: any = { PASTA: '/p/', window: { abTemas: { cssDaCor: () => '' } } };
vm.runInNewContext(`${parte}; saida = { POSES, VOLTA, T1, T2, T3, T4, CORPO, css: css.join('') };`, ctx);
const POSES: [number, number][] = JSON.parse(JSON.stringify(ctx.saida.POSES));

test('Oktoberfest: o brinde sobe e desce sem pular quadro (Luciano no Halloween: "ele corta muito")', () => {
  const q = POSES.map((p) => p[1]);
  const i = q.indexOf(3), j = q.lastIndexOf(3), sobe = Array.from({ length: 14 }, (_, n) => n + 3);
  assert.deepEqual(q.slice(i, j + 1), [...sobe, 17, 18, 19, 18, 17, ...[...sobe].reverse()]);
  assert.equal(q[i - 1], 0);
  assert.equal(q[j + 1], 0);
  assert.equal(q[0], 0);
  assert.equal(q[q.length - 1], 0); // a volta recomeça sem tranco
  assert.ok(Math.max(...q) === 19 && Math.min(...q) === 0);
  for (const [s, n] of POSES) if (n >= 3 && n <= 16) assert.ok(s <= 0.08, 'o braço desliza: nenhuma pose do caminho fica parada');
  assert.ok(ctx.saida.VOLTA > 10 && ctx.saida.VOLTA < 18);
});

test('Oktoberfest: o corpo acompanha o brinde atrás do barril parado (Luciano: "melhorar um pouco os movimentos")', () => {
  const C: number[][] = JSON.parse(JSON.stringify(ctx.saida.CORPO));
  for (let n = 1; n < C.length; n++) assert.ok(C[n][0] > C[n - 1][0], 'tempos em ordem');
  assert.deepEqual(C[0].slice(1), C[C.length - 1].slice(1)); // emenda sem tranco
  for (const c of C) assert.ok(Math.abs(c[1]) <= 3 && Math.abs(c[2] - 1) <= 0.025, 'movimento leve');
  assert.match(OKT, /<\/div><img class="abk-barril"/); // o barril fica por cima e fora do que se mexe
});

test('Oktoberfest: "Ein Prosit!" só aparece com a caneca no alto', () => {
  let t = 0, sobe = 0, desce = 0;
  for (const [s, q] of POSES) { if (q === 17 && !sobe) sobe = t; t += s; if (q === 17) desce = t; }
  assert.ok(Math.abs(ctx.saida.T2 - sobe) < 1e-6 && Math.abs(ctx.saida.T3 - desce) < 1e-6);
  const p = OKT.slice(OKT.indexOf('"@keyframes abk-prosit{'), OKT.indexOf('"#abk-cena.abk-parada'));
  assert.match(p, /0%," \+ pc\(T2 - \.05\) \+ "\{opacity:0/);
  assert.match(p, /pc\(T3 \+ \.15\) \+ ",100%\{opacity:0/);
});

test('Oktoberfest: a cena só entra com todas as fotos abertas e some junto com o banner', () => {
  assert.match(OKT, /im\.onload = function \(\) \{ if \(--faltam === 0\) entrar\(\); \};/);
  assert.match(OKT, /body\.ab-search-active #abk-cena,body\.ab-info-view-active #abk-cena,#abk-cena\.abk-sem-banner\{display:none\}/);
  assert.match(OKT, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
});

test('Oktoberfest: movimento só com transform e opacity, para fora da tela e respeita "menos movimento"', () => {
  const css: string = ctx.saida.css; // o CSS pronto, como a página monta
  const quadros = [...css.matchAll(/@keyframes [a-z0-9-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.ok(quadros.length === 5);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(OKT, /#abk-cena\.abk-parada \*\{animation-play-state:paused!important\}/);
  assert.match(OKT, /prefers-reduced-motion:reduce\)\{#abk-cena \*\{animation:none!important\}\}/);
  assert.match(OKT, /\.abk-acende \.abk-apagada\{animation:abk-acende 5s linear \.3s both\}/); // acende uma vez só
});

test('Oktoberfest: textos do Luciano, cor da listinha e caixinhas iguais às da planilha', () => {
  assert.match(OKT, /titulo: "É tempo de festa!"/);
  assert.match(OKT, /frase: "Escolha seu perfume e venha brindar"/);
  assert.match(OKT, /cssDaCor\("azul-marinho", "\.abk-cenario-on"\)/);
  const ids = [...GS.matchAll(/\["Oktoberfest", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, [...OKT.matchAll(/tem\("([a-z-]+)"\)/g)].map((m) => m[1]));
  assert.ok(ids.length === 7);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \[[^\]]*"oktoberfest"/);
});
