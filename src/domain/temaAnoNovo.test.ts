// Tema de Ano Novo (Luciano 24/12/2026, "a virada de verdade"): casal olhando o céu, contagem, o ano velho vira o novo e fogos dentro da foto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-ano-novo">';
const ini = html.indexOf(abre);
const ANO = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/ano-novo/', import.meta.url);
const ctx: any = { PASTA: '/p/', estrela: '', encodeURIComponent, window: { abTemas: { cssDaCor: () => '' } } };
vm.runInNewContext(`${ANO.slice(ANO.indexOf('/*abr-datas:inicio*/'), ANO.indexOf('/*abr-datas:fim*/'))}; ${ANO.slice(ANO.indexOf('var css = ['), ANO.indexOf('/* ====================== os fogos'))}; saida = css.join('');`, ctx);

test('Ano Novo: só liga com o tema "ano-novo"; fora dele não mexe em nada', () => {
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    vm.runInNewContext(ANO, { window: { abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta } }, document: documento, Math });
    assert.equal(mexeu, false);
  }
  assert.equal(html.slice(0, ini).includes('temas/ano-novo/'), false, 'nenhuma imagem do tema fora do bloco');
});

test('Ano Novo: o ano sai da data, serve para todo ano (Luciano: "só mudo o ano" na planilha)', () => {
  const anos = (...d: [number, number, number, number?, number?, number?]) => { const r = ctx.anosDe(new Date(...(d as [number, number, number]))); return [r.velho, r.novo, r.virada]; };
  assert.deepEqual(anos(2026, 11, 27), [2026, 2027, new Date(2027, 0, 1).getTime()]);
  assert.deepEqual(anos(2026, 11, 31, 23, 59, 59), [2026, 2027, new Date(2027, 0, 1).getTime()]);
  assert.deepEqual(anos(2027, 0, 1), [2026, 2027, new Date(2027, 0, 1).getTime()]);
  assert.deepEqual(anos(2027, 0, 4), [2026, 2027, new Date(2027, 0, 1).getTime()]);
  assert.deepEqual(anos(2031, 11, 30).slice(0, 2), [2031, 2032]);
  const codigo = ANO.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(codigo, /\b20[2-9]\d\b/, 'nenhum ano escrito no código');
});

test('Ano Novo: a contagem fecha a conta até a meia-noite', () => {
  const p = (ms: number) => [...ctx.partes(ms)];
  assert.deepEqual(p(((4 * 24 + 3) * 3600 + 2 * 60 + 1) * 1000), [4, 3, 2, 1]);
  assert.deepEqual(p(400), [0, 0, 0, 1]);
  assert.deepEqual(p(-5000), [0, 0, 0, 0]);
  assert.match(ANO, /if \(falta <= 0\) \{ virar\(\); return; \}/);
});

test('Ano Novo: período que passa de um ano para o outro e vence o Natal, que não volta depois', () => {
  const motor = html.slice(html.indexOf('<script id="ab-temas-motor">') + 28, html.indexOf('</script>', html.indexOf('<script id="ab-temas-motor">')));
  const w: any = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, dispatchEvent() {} };
  vm.runInNewContext(motor, { window: w, document: {}, setTimeout: () => 0, clearTimeout() {}, URLSearchParams, Date, CustomEvent: class {} });
  const linha = (tema: string, inicio: string, fim: string) => ({ tema, inicio, fim, situacao: 'ATIVO' });
  const dados = { temaControle: 'AUTOMÁTICO', temas: [linha('Natal', '03/11/2026', '04/01/2027'), linha('Ano Novo', '27/12/2026', '04/01/2027')] };
  const dia = (a: number, m: number, d: number) => w.abTemas.decidir(dados, new Date(a, m, d), '').tema;
  assert.deepEqual([dia(2026, 11, 26), dia(2026, 11, 27), dia(2026, 11, 31), dia(2027, 0, 1), dia(2027, 0, 4), dia(2027, 0, 5)], ['natal', 'ano-novo', 'ano-novo', 'ano-novo', 'ano-novo', '']);
});

test('Ano Novo: imagens existem e são leves; a cena só entra com a foto aberta e some junto com o banner', () => {
  const t = (n: string) => fs.statSync(new URL(n, pasta)).size;
  assert.ok(t('noite.webp') < 160_000 && t('noite-mobile.webp') < 90_000 && t('casal.webp') < 80_000);
  assert.match(ANO, /im\.onload = entrar;\s+im\.src = PASTA \+ foto;/);
  assert.match(ANO, /body\.ab-search-active #abr-cena,body\.ab-info-view-active #abr-cena,#abr-cena\.abr-sem-banner\{display:none\}/);
});

test('Ano Novo: fogos só dentro da foto, atrás do casal, e param fora da tela ou com a aba escondida', () => {
  assert.match(ctx.saida, /\.abr-corte\{[^}]*overflow:hidden;z-index:-1;pointer-events:none/);
  assert.doesNotMatch(ctx.saida, /position:fixed/);
  const cena = ANO.slice(ANO.indexOf('cena.innerHTML'), ANO.indexOf('banner.parentNode.insertBefore(cena'));
  assert.ok(cena.indexOf('abr-ceu') < cena.indexOf('abr-casal'), 'o casal fica por cima dos fogos');
  assert.match(ANO, /var deve = visivel && !document\.hidden;/);
  assert.match(ANO, /if \(!deve\) rodando = false;/);
});

test('Ano Novo: "menos movimento" = sem fogos nem animação, mas com o ano certo', () => {
  assert.match(ANO, /LIGADO\.fogos && movimento \? '<canvas/);
  assert.match(ctx.saida, /prefers-reduced-motion:reduce\)\{#abr-cena \*\{animation:none!important\}/);
  assert.match(ctx.saida, /\.abr-virou \.abr-novo\{opacity:1;transform:none\}/);
});

test('Ano Novo: "Feliz" só entra junto com o ano novo; a prévia da virada só vale pelo link', () => {
  assert.match(ANO, /setTimeout\(function \(\) \{ oi\.textContent = titulo; \}, movimento \? 850 : 0\);/);
  assert.match(ANO, /if \(window\.abTemas\.resultado\(\)\.fonte === "link"\) pedido = /);
});

test('Ano Novo: textos, cor e caixinhas iguais às da planilha', () => {
  assert.match(ANO, /frase: "Comece o ano com um perfume novo"/);
  assert.match(ANO, /cssDaCor\("azul-marinho", "\.abr-cenario-on"\)/);
  const ids = [...GS.matchAll(/\["Ano Novo", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, [...ANO.matchAll(/tem\("([a-z-]+)"\)/g)].map((m) => m[1]));
  assert.equal(ids.length, 6);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \[[^\]]*"ano-novo"/);
});
