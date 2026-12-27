// Luciano 26/12/2026: "é fácil fazer com que eu altere a ordem dos banners?" → coluna "Posição" na aba Banners.
// Ele escreve 1 no banner que quer na frente; os outros vêm na sequência, e a linha da planilha não muda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const html = ler('public/site/index.html'), GS = ler('mensagens-do-site/mensagens-do-site.gs');
const bloco = (id: string) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))![1];
const ordenar = new Function(html.match(/\/\*ab-banner-ordem:inicio\*\/([\s\S]*?)\/\*ab-banner-ordem:fim\*\//)![1] + '; return abBannerOrdenar;')();
const CINCO = [1, 2, 3, 4, 5];

test('site: um banner na posição 1 vai para a frente e os outros andam uma casa', () => {
  assert.deepEqual(ordenar(CINCO, { 3: 1 }), [3, 1, 2, 4, 5]);
  assert.deepEqual(ordenar(CINCO, { 3: 1, 5: 2 }), [3, 5, 1, 2, 4]);
  assert.deepEqual(ordenar(CINCO, { 3: 1, 1: 3 }), [3, 2, 1, 4, 5], 'trocar um pelo outro');
  assert.deepEqual(ordenar(CINCO, { 1: 5 }), [2, 3, 4, 5, 1]);
});

test('site: sem posição nenhuma a ordem é a do número, como sempre foi; banner de data continua no fim', () => {
  assert.deepEqual(ordenar([101, 4, 2, 100, 1], {}), [1, 2, 4, 100, 101]);
  assert.deepEqual(ordenar([1, 2, 7, 100], { 7: 10 }), [1, 2, 7, 100]);
  assert.deepEqual(ordenar([1, 2, 100], { 2: 1 }), [2, 1, 100]);
});

test('site: posição repetida, maior que a quantidade ou de banner fora do ar nunca some com ninguém', () => {
  assert.deepEqual(ordenar(CINCO, { 4: 1, 2: 1 }), [2, 4, 1, 3, 5], 'repetida: o número menor antes');
  assert.deepEqual(ordenar(CINCO, { 2: 9, 1: 10 }), [3, 4, 5, 2, 1]);
  assert.deepEqual(ordenar(CINCO, { 7: 1 }), CINCO, 'o 7 ainda não entrou');
  assert.deepEqual(ordenar([], { 1: 1 }), []);
  for (let i = 0; i < 300; i++) {
    const p: Record<number, number> = {};
    for (let n = 1; n <= 10; n++) if ((i * n * 7) % 3 === 0) p[n] = 1 + ((i * 3 + n * n) % 10);
    assert.deepEqual([...ordenar([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], p)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  }
});

test('site: lê a posição da planilha; em branco, errada ou planilha antiga = nenhuma', () => {
  const w: any = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.runInNewContext(bloco('ab-temas-motor'), { window: w, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, console });
  const p = (banners: unknown) => JSON.parse(JSON.stringify(w.abTemas.posicoesDosBanners({ banners })));
  assert.deepEqual(p([{ lugar: 3, posicao: 1 }, { lugar: 5, posicao: '2' }, { lugar: 1 }, { lugar: 2, posicao: '' }, { lugar: 4, posicao: 0 }, { lugar: 6, posicao: 11 }, { lugar: 7, posicao: 1.5 }, { lugar: 8, posicao: 'x' }, { lugar: 11, posicao: 1 }, null]), { 3: 1, 5: 2 });
  assert.deepEqual([p(undefined), p('x')], [{}, {}]);
});

test('carrossel: planilha fora não desfaz a ordem guardada; a próxima visita já começa pelo certo; o clique da pessoa manda', () => {
  const js = bloco('ab-banners-programados');
  assert.match(js, /abBannerOrdem && !window\.abTemas\.decidiuSemPlanilha\(\)\) window\.abBannerOrdem\(window\.abTemas\.posicoesDeHoje\(\)\)/);
  assert.match(js, /abBannerOrdem\(window\.abTemas\.posicoesDosBanners\(planilhaTarde\)\)/);
  assert.match(html, /esperandoPrimeiro = !!\(\(daPublicacao\.temporarios \|\| \{\}\)\[primeiroDaVez\]\)/);
  assert.equal([...html.matchAll(/=>\{pessoaMexeu\(\);show\(/g)].length, 3);
});

function planilha(posicoes: Record<number, any>, titulo = 'Posição') {
  const c: Record<string, any> = { '3,7': 'Fora das datas', '3,8': 'Segundos', '3,9': titulo };
  for (let n = 1; n <= 10; n++) { c[`${n + 4},1`] = n; c[`${n + 4},6`] = 'ATIVO'; if (posicoes[n] !== undefined) c[`${n + 4},9`] = posicoes[n]; }
  const aba = { getRange: (l: number, k: number, nl = 1, nk = 1) => ({ getDisplayValue: () => String(c[`${l},${k}`] ?? ''), getValues: () => Array.from({ length: nl }, (_, i) => Array.from({ length: nk }, (_, j) => c[`${l + i},${k + j}`] ?? '')) }) };
  const ctx: any = { SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => aba }) } };
  vm.runInNewContext(GS, ctx);
  return ctx;
}

test('planilha: o aviso confirma, acusa posição repetida e número errado; antes de "Preparar", o Aviso antigo da coluna I não vira posição', () => {
  const ctx = planilha({ 3: 1, 5: 2, 7: 2, 8: 20, 9: 'x' }), b = ctx.lerAbaBanners_(), aviso = (n: number) => ctx.avisoDaPosicao_(b[n - 1], b);
  assert.equal(aviso(1), '');
  assert.equal(aviso(3), ' Posição 1 no site (o primeiro).');
  assert.match(aviso(5), /ATENÇÃO: a posição 2 também está no banner 7\. Aparece antes o de número menor/);
  for (const n of [8, 9]) assert.match(aviso(n), /escreva de 1 a 10; enquanto isso segue a ordem do número/);
  assert.ok(planilha({ 3: 1 }, 'Aviso').lerAbaBanners_().every((x: any) => x.posicao === 0 && x.posicaoEscrita === ''));
});
