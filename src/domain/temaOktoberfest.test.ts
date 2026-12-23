// Tema da Oktoberfest (Luciano 22/12/2026): um casal de Fritz e Frida (foto) brindando na praça da Vila; o mascote de Fritz fica no rodapé.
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
  assert.ok(t('fritz.webp') + t('fritz-olho.webp') < 90_000);
  assert.ok(t('barris.webp') < 90_000);
  assert.ok(['vila', 'vila-apagada', 'luzes', 'ela', 'ele'].reduce((n, f) => n + t(`${f}.webp`), 0) < 260_000);
  assert.ok(t('chapeu.webp') < 12_000);
});

// O CSS pronto, como a página monta.
const ctx: any = { PASTA: '/p/', window: { abTemas: { cssDaCor: () => '' } } };
vm.runInNewContext(`${OKT.slice(OKT.indexOf('var css = ['), OKT.indexOf('/* ====================== a cena'))}; saida = css.join('');`, ctx);

test('Oktoberfest: o Fritz fica parado; só os olhos piscam (Luciano: o braço e o corpo mexendo ficaram "deformados")', () => {
  const css: string = ctx.saida;
  assert.match(css, /\.abk-fritz \.abk-olho\{opacity:0;animation:abk-pisca 7s step-end infinite\}/);
  const doFritz = [...css.matchAll(/\.abk-(?:fritz|corpo|olho)[^{]*\{[^}]*animation:([a-z-]+)/g)].map((m) => m[1]);
  assert.deepEqual(doFritz, ['abk-pisca']);
  assert.match(css, /@keyframes abk-pisca\{0%,88%\{opacity:0\}89%\{opacity:1\}97%,100%\{opacity:0\}\}/);
  assert.doesNotMatch(OKT, /POSES|CORPO|abk-poses|abk-corpo/);
});

test('Oktoberfest: cada pessoa do casal se inclina inteira e bem de leve (nada de braço solto), e as canecas se encontram', () => {
  const css: string = ctx.saida;
  const giros = (n: string) => [...css.match(new RegExp(`@keyframes ${n}\\{((?:[^{}]+\\{[^{}]*\\})+)\\}`))![1].matchAll(/([\d.,%]+)\{transform:rotate\((-?[\d.]+)deg\)\}/g)].map((m) => [m[1], Number(m[2])] as const);
  const ela = giros('abk-ela'), ele = giros('abk-ele');
  assert.ok(ela.length >= 6);
  assert.deepEqual(ele.map(([q, g]) => [q, -g]), ela.map(([q, g]) => [q, g]), 'os dois se movem em espelho');
  for (const [, g] of ela) assert.ok(Math.abs(g) <= 2);
  assert.ok(ela.find(([q]) => q === '14%')![1] > 0.8, 'aos 14% as canecas se encostam');
  assert.match(css, /@keyframes abk-claro\{0%,13\.6%\{opacity:0/); // o brilho só no encontro
  assert.match(OKT, /var precisa = \["vila", "ela", "ele"\]/);
});

test('Oktoberfest: a cena só entra com todas as fotos abertas e some junto com o banner', () => {
  assert.match(OKT, /im\.onload = function \(\) \{ if \(--faltam === 0\) entrar\(\); \};/);
  assert.match(OKT, /body\.ab-search-active #abk-cena,body\.ab-info-view-active #abk-cena,#abk-cena\.abk-sem-banner\{display:none\}/);
  assert.match(OKT, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
});

test('Oktoberfest: movimento só com transform e opacity, para fora da tela e respeita "menos movimento"', () => {
  const css: string = ctx.saida;
  const quadros = [...css.matchAll(/@keyframes [a-z0-9-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.ok(quadros.length === 9);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(OKT, /#abk-cena\.abk-parada \*\{animation-play-state:paused!important\}/);
  assert.match(OKT, /prefers-reduced-motion:reduce\)\{#abk-cena \*,#abk-faixa-rodape \*\{animation:none!important\}/);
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
