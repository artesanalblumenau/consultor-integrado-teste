// Tema de Ano Novo (Luciano 24/12/2026, a virada de verdade): relógio com a hora do aparelho e contagem; na virada, as taças, o ano novo e os fogos atrás delas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bannerList, bannerTargetName } from './bannerNames.ts';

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
});

test('Ano Novo: o relógio marca a hora de verdade do aparelho (Luciano: "ele tem que trabalhar real")', () => {
  const a = (h: number, m: number, s: number) => [...ctx.angulos(new Date(2026, 11, 29, h, m, s))].map((x) => Math.round(x * 100) / 100);
  assert.deepEqual(a(0, 0, 0), [0, 0, 0]);
  assert.deepEqual(a(15, 0, 0), [90, 0, 0]);
  assert.deepEqual(a(21, 30, 0), [285, 180, 0]);
  assert.deepEqual(a(6, 45, 20), [202.67, 272, 120]);
  assert.match(ANO, /acertar\(pedido === "teste" \? new Date\(anos\.virada - falta\) : new Date\(\)\);/);
  assert.match(ANO, /relogio = setInterval\(andar, 250\);/);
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
  assert.ok(t('relogio.webp') < 170_000 && t('relogio-mobile.webp') < 110_000 && t('tacas.webp') < 100_000 && t('tacas-mobile.webp') < 90_000 && t('tacas-frente.webp') < 80_000 && t('tacas-mobile-frente.webp') < 80_000);
  assert.match(ANO, /im\.onload = entrar;\s+im\.src = PASTA \+ \(jaVirou \? "tacas" : "relogio"\) \+ foto;/);
  assert.match(ANO, /body\.ab-search-active #abr-cena,body\.ab-info-view-active #abr-cena,#abr-cena\.abr-sem-banner\{display:none\}/);
});

test('Ano Novo: fogos só dentro da foto, atrás das taças, e param fora da tela ou com a aba escondida', () => {
  assert.match(ctx.saida, /\.abr-corte\{[^}]*overflow:hidden;z-index:-1;pointer-events:none/);
  assert.doesNotMatch(ctx.saida, /position:fixed/);
  const cena = ANO.slice(ANO.indexOf('cena.innerHTML'), ANO.indexOf('banner.parentNode.insertBefore(cena'));
  assert.ok(cena.indexOf('abr-ceu') > 0 && cena.indexOf('abr-ceu') < cena.indexOf('abr-frente'), 'as taças ficam por cima dos fogos');
  // A parte vazia do vidro é transparente (os fogos aparecem através dela) e fogo grande não passa por cima do ano nem da frase.
  const webp = fs.readFileSync(new URL('tacas-frente.webp', pasta));
  assert.equal(webp.toString('latin1', 12, 16), 'VP8X');
  assert.ok(webp[20] & 0x10, 'o recorte das taças tem transparência');
  assert.match(ANO, /x = frota % 3 \? rnd\(\.54, \.78\) : rnd\(\.8, \.93\)/);
  assert.match(ANO, /var deve = ligado && visivel && !document\.hidden;/);
  assert.match(ANO, /if \(!deve\) rodando = false;/);
});

test('Ano Novo: "menos movimento" = sem fogos nem animação, mas com o ano certo', () => {
  assert.match(ANO, /var comFogos = LIGADO\.fogos && movimento, /);
  assert.match(ctx.saida, /prefers-reduced-motion:reduce\)\{#abr-cena \*\{animation:none!important\}/);
  assert.match(ctx.saida, /\.abr-virou \.abr-novo\{opacity:1;transform:none\}/);
});

test('Ano Novo: "Feliz" só entra junto com o ano novo; a prévia da virada só vale pelo link', () => {
  assert.match(ANO, /setTimeout\(function \(\) \{ oi\.textContent = titulo; \}, movimento \? 850 : 0\);/);
  assert.match(ANO, /if \(window\.abTemas\.resultado\(\)\.fonte === "link"\) pedido = /);
});

test('Ano Novo: textos, cor e caixinhas iguais às da planilha', () => {
  assert.match(ANO, /frase: "Novos sonhos, novos desafios, novas histórias e novos aromas"/);
  assert.match(ANO, /cssDaCor\("azul-marinho", "\.abr-cenario-on"\)/);
  const ids = [...GS.matchAll(/\["Ano Novo", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, [...ANO.matchAll(/tem\("([a-z-]+)"\)/g)].map((m) => m[1]));
  assert.equal(ids.length, 6);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \[[^\]]*"ano-novo"/);
});

test('Ano Novo: banner programado (ano-novo.png) aparece só nas datas da linha Ano Novo', () => {
  for (const n of ['ano-novo.png', 'Ano Novo.jpg', 'anonovo.webp', 'reveillon.png']) assert.equal(bannerTargetName(n)?.target, 'anonovo.webp', n);
  assert.equal(bannerTargetName('ano-novo-celular.png')?.target, 'anonovo-mobile.webp');
  const c: any = {};
  vm.runInNewContext(html.slice(html.indexOf('/*ab-banners-escolher:inicio*/'), html.indexOf('/*ab-banners-escolher:fim*/')) + ';saida = escolher;', c);
  const lista = bannerList(['anonovo.webp']);
  assert.equal(c.saida(lista, ['ano-novo']).length, 1);
  assert.equal(c.saida(lista, ['natal']).length, 0);
});

// Luciano 28/12 10h41: "está sem ponteiro, só os números; dou um F5 e volta". A cena montada escondida (Informações ou busca abertas) media largura 0
// e os ponteiros ficavam do tamanho zero até recarregar.
test('ponteiros: cena montada escondida não fica sem ponteiros quando aparece', () => {
  const ini = html.indexOf('function medirPalco()'), fim = html.indexOf('oi.textContent = CONFIG.antes', ini);
  const props: Record<string, string> = {}, ouvintes: Record<string, () => void> = {};
  let aoMudar: () => void = () => assert.fail('ninguém está olhando o tamanho da cena');
  const palco = { clientWidth: 0 }, cena = { style: { setProperty: (k: string, v: number) => { props[k] = String(v); } } };
  class RO { constructor(f: () => void) { aoMudar = f; } observe(e: unknown) { assert.equal(e, palco); } }
  new Function('palco', 'cena', 'window', 'ResizeObserver', html.slice(ini, fim))(palco, cena, { innerWidth: 1500, addEventListener: (e: string, f: () => void) => { ouvintes[e] = f; } }, RO);
  assert.notEqual(props['--k'], '0', 'nunca grava tamanho zero');
  palco.clientWidth = 1500; aoMudar(); assert.equal(Number(props['--k']).toFixed(3), (1500 / 1774).toFixed(3));
  palco.clientWidth = 0; ouvintes.resize(); assert.notEqual(props['--k'], '0');
});
