import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bannerList, bannerTargetName } from './bannerNames';

/**
 * Banners programados por data (pedido do Luciano 22/12/2026): até 10 banners normais (número) e um banner para
 * cada data comemorativa (nome: pais, maes, natal...), que SÓ aparece dentro da data da aba "Temas" da planilha,
 * sempre depois dos normais. Fora da data a imagem nem é baixada. O 4º banner não tem mais texto de reserva.
 */
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const bloco = (id: string) => {
  const m = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));
  assert.ok(m, `bloco ${id} não encontrado`);
  return m[1];
};

type Temas = { noPeriodo: (d: unknown, hoje: Date, link: string) => string[] };
function motor(): Temas {
  const w: Record<string, unknown> = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.runInNewContext(bloco('ab-temas-motor'), { window: w, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, fetch: undefined, console });
  return w.abTemas as Temas;
}
const linha = (tema: string, inicio: string, fim: string, situacao = 'ATIVO') => ({ tema, inicio, fim, situacao });
const periodo = (dados: unknown, dia: string, link = '') => [...motor().noPeriodo(dados, new Date(`${dia}T12:00:00`), link)];

test('banner da data: só dentro do período da planilha (primeiro e último dia contam)', () => {
  const d = { temaControle: 'AUTOMÁTICO', temas: [linha('Dia dos Pais', '25/07/2027', '08/08/2027')] };
  assert.deepEqual(periodo(d, '2027-07-24'), []);
  assert.deepEqual(periodo(d, '2027-07-25'), ['dia-dos-pais']);
  assert.deepEqual(periodo(d, '2027-08-08'), ['dia-dos-pais']);
  assert.deepEqual(periodo(d, '2027-08-09'), []);
});

test('banner da data: sem data, DESATIVADO, controle DESLIGADO ou planilha fora = não aparece', () => {
  assert.deepEqual(periodo({ temas: [linha('Dia dos Pais', '', '')] }, '2027-08-01'), []);
  assert.deepEqual(periodo({ temas: [linha('Dia dos Pais', '25/07/2027', '08/08/2027', 'DESATIVADO')] }, '2027-08-01'), []);
  assert.deepEqual(periodo({ temaControle: 'DESLIGADO', temas: [linha('Dia dos Pais', '25/07/2027', '08/08/2027')] }, '2027-08-01'), []);
  assert.deepEqual(periodo(null, '2027-08-01'), []);
});

test('duas datas ao mesmo tempo: as duas aparecem, a que começou antes vem primeiro (6º e 7º)', () => {
  const d = { temas: [linha('Black Friday', '20/11/2027', '28/11/2027'), linha('Natal', '03/11/2027', '04/01/2028')] };
  assert.deepEqual(periodo(d, '2027-11-25'), ['natal', 'black-friday']);
  assert.deepEqual(periodo(d, '2027-12-10'), ['natal']);
});

test('tema escolhido à mão e prévia pelo link mostram só o banner daquele tema; ?tema=off nenhum', () => {
  const d = { temaControle: 'Páscoa', temas: [linha('Natal', '03/11/2027', '04/01/2028'), linha('Páscoa', '', '')] };
  assert.deepEqual(periodo(d, '2027-12-10'), ['pascoa']);
  assert.deepEqual(periodo(d, '2027-12-10', 'pais'), ['pais']);
  assert.deepEqual(periodo(d, '2027-12-10', 'off'), []);
});

test('nome do arquivo que o Luciano sobe: a data vira o nome certo, com acento, ano ou "dia dos"', () => {
  const alvo = (n: string) => bannerTargetName(n)?.target ?? null;
  assert.equal(alvo('pais.png'), 'pais.webp');
  assert.equal(alvo('pais-mobile.png'), 'pais-mobile.webp');
  assert.equal(alvo('Dia dos Pais celular.jpg'), 'pais-mobile.webp');
  assert.equal(alvo('Dia das Mães.png'), 'maes.webp');
  assert.equal(alvo('páscoa.webp'), 'pascoa.webp');
  assert.equal(alvo('Black Friday mobile.png'), 'blackfriday-mobile.webp');
  assert.equal(alvo('blackfriday.png'), 'blackfriday.webp');
  assert.equal(alvo('natal 2027.png'), 'natal.webp');
  for (const n of ['carnaval', 'namorados', 'oktoberfest', 'halloween']) assert.equal(alvo(`${n}.png`), `${n}.webp`);
});

test('banner com o nome de uma data NUNCA vira banner normal, mesmo com número junto', () => {
  assert.equal(bannerTargetName('6-natal.png')?.target, 'natal.webp');
  assert.equal(bannerTargetName('1 pais mobile.png')?.target, 'pais-mobile.webp');
  assert.equal(bannerTargetName('natal e pascoa.png'), null); // duas datas: não adivinha
});

test('até 10 banners normais; do 11 em diante é ignorado', () => {
  assert.equal(bannerTargetName('6.png')?.target, '6.webp');
  assert.equal(bannerTargetName('10-mobile.jpg')?.target, '10-mobile.webp');
  assert.equal(bannerTargetName('11.png'), null);
  assert.equal(bannerTargetName('0.png'), null);
});

test('lista de banners da publicação: separa normais 6 a 10 das datas; o que falta num tamanho usa o outro', () => {
  assert.deepEqual(bannerList(['1.webp', '1-mobile.webp', '7.webp', '7-mobile.webp', 'pais.webp', 'natal-mobile.webp', 'LEIA-ME.txt']), {
    normais: { 7: { pc: '7.webp', celular: '7-mobile.webp' } },
    datas: { pais: { pc: 'pais.webp', celular: 'pais.webp' }, natal: { pc: 'natal-mobile.webp', celular: 'natal-mobile.webp' } },
  });
  // Recém-enviado (.png) e versão antiga (.webp) juntos: vale o .webp até o ajudante converter.
  assert.equal(bannerList(['pais.png', 'pais.webp']).datas.pais.pc, 'pais.webp');
});

test('a publicação grava a lista e a página só baixa o banner de data quando a data está valendo', () => {
  assert.match(fs.readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8'), /lista\.json'\), JSON\.stringify\(bannerList\(/);
  const js = bloco('ab-banners-programados');
  const escolher = js.match(/\/\*ab-banners-escolher:inicio\*\/([\s\S]*?)\/\*ab-banners-escolher:fim\*\//);
  assert.ok(escolher);
  const f = new Function(`${escolher[1]}; return escolher;`)() as (l: unknown, t: string[]) => { ordem: number; pc: string }[];
  const lista = bannerList(['7.webp', '6.webp', 'pais.webp', 'maes.webp', 'natal.webp', 'blackfriday.webp', 'halloween.webp']);
  const nomes = (t: string[]) => f(lista, t).sort((a, b) => a.ordem - b.ordem).map((b) => b.pc);
  assert.deepEqual(nomes([]), ['6.webp', '7.webp']);
  assert.deepEqual(nomes(['dia-dos-pais']), ['6.webp', '7.webp', 'pais.webp']);
  assert.deepEqual(nomes(['pais']), ['6.webp', '7.webp', 'pais.webp']);
  assert.deepEqual(nomes(['dia-das-maes']), ['6.webp', '7.webp', 'maes.webp']);
  assert.deepEqual(nomes(['natal', 'black-friday']), ['6.webp', '7.webp', 'natal.webp', 'blackfriday.webp']);
  assert.deepEqual(nomes(['dia-dos-namorados']), ['6.webp', '7.webp']); // data valendo, mas sem imagem: nada em branco
  assert.deepEqual(f(null, ['natal']), []);
});

test('nenhum banner de data escrito direto na página, e o texto de reserva do 4º banner saiu', () => {
  assert.doesNotMatch(html, /<img[^>]*src="\/site\/banners\/[a-z]/);
  assert.doesNotMatch(html, /ab-banner-fallback|image-failed|ab-tip-|NOVIDADES NO CATÁLOGO/);
});
