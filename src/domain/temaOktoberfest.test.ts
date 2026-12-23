// Tema da Oktoberfest (Luciano 22/12/2026): foto PARADA de um casal de Fritz e Frida na praça da Vila; o mascote de Fritz fica no rodapé.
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
  assert.ok(t('vila.webp') < 260_000);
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

test('Oktoberfest: a foto do casal é parada, sem efeito nenhum (Luciano 22/12 23h49: o brinde se inclinando "ficou estranho")', () => {
  const css: string = ctx.saida;
  for (const [, seletor, regra] of css.matchAll(/(?:^|[{}])([^{}@]+)\{([^{}]*)\}/g)) {
    if (/abk-(cena|corte|foto|sombra|titulo)/.test(seletor)) assert.doesNotMatch(regra, /animation|transition/, seletor);
  }
  const montar = OKT.slice(OKT.indexOf('function montarCena'), OKT.indexOf('acima do rodapé: barris e Fritz (cada'));
  assert.equal((montar.match(/<img/g) || []).length, 1, 'uma foto só');
  assert.doesNotMatch(OKT, /Ein Prosit|abk-(ela|ele|tim|prosit|apagada|luzes|noite)\b/);
});

test('Oktoberfest: a cena só entra depois que a foto abriu e some junto com o banner', () => {
  assert.match(OKT, /im\.onload = entrar;\s+im\.src = PASTA \+ "vila\.webp";/);
  assert.match(OKT, /body\.ab-search-active #abk-cena,body\.ab-info-view-active #abk-cena,#abk-cena\.abk-sem-banner\{display:none\}/);
  assert.match(OKT, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
});

test('Oktoberfest: o único movimento é a piscadinha do Fritz no rodapé, só com opacity, e respeita "menos movimento"', () => {
  const css: string = ctx.saida;
  const quadros = [...css.matchAll(/@keyframes [a-z0-9-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.ok(quadros.length === 1);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(OKT, /prefers-reduced-motion:reduce\)\{#abk-faixa-rodape \*\{animation:none!important\}/);
});

test('Oktoberfest: textos do Luciano, cor da listinha e caixinhas iguais às da planilha', () => {
  assert.match(OKT, /titulo: "É tempo de festa!"/);
  assert.match(OKT, /frase: "Escolha seu perfume e venha brindar"/);
  assert.match(OKT, /cssDaCor\("azul-marinho", "\.abk-cenario-on"\)/);
  const ids = [...GS.matchAll(/\["Oktoberfest", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, [...OKT.matchAll(/tem\("([a-z-]+)"\)/g)].map((m) => m[1]));
  assert.ok(ids.length === 6);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \[[^\]]*"oktoberfest"/);
});
