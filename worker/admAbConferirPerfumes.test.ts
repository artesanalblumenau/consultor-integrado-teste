import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 (tarefa 154): conferir os perfumes sozinho → ADM AB, menu 13. Só mostra; nunca escreve na PEFUMES.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const real = JSON.parse(fs.readFileSync(new URL('../server/fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8')) as any[];
const ctx: Record<string, any> = {};
vm.createContext(ctx); vm.runInContext(gs, ctx);
const TITULOS = ['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml', 'Preço 60ml', 'Preço 100ml', 'Novidade', 'Disponibilidade', 'Visível'];
const NOTAS = 'As notas de topo são: Limão e Bergamota. A nota de coração é: Rosa. A nota de fundo é: Vetiver.';
const linha = (n: number, o: Record<string, string> = {}) => TITULOS.map((t) => o[t] ?? ({ 'Código': 'ABF' + (100 + n), 'Casa da Fragrância': 'Chanel', 'Inspiração': 'Perfume ' + n, 'Gênero': 'Feminino', 'Família': 'Floral Amadeirado', 'Notas': NOTAS, 'Tem 60ml': 'Sim', 'Tem 100ml': 'Sim', 'Preço 60ml': 'R$ 92,00', 'Preço 100ml': 'R$ 150,00', 'Disponibilidade': 'Disponível', 'Visível': 'Sim' } as Record<string, string>)[t] ?? '');
const boas = Array.from({ length: 12 }, (_, i) => linha(i));
const achar = (...ruins: Record<string, string>[]) => ctx.acharProblemas_([TITULOS, ...boas, ...ruins.map((r, i) => linha(50 + i, r))], (p: any) => p.codigo === 'ABF777').problemas as any[];
const textos = (...r: Record<string, string>[]) => Array.from(achar(...r), (x) => x.achei as string);

test('tudo certo: não inventa problema', () => {
  assert.match(gs, /addItem\('13\. Conferir os perfumes', 'conferirPerfumes'\)/);
  assert.deepEqual(textos({}), []);
});

test('acha cada problema, um por um', () => {
  const casos: [Record<string, string>, RegExp][] = [
    [{ 'Código': '' }, /sem código/], [{ 'Código': 'ABF 300' }, /fora do padrão/], [{ 'Código': 'ABF777' }, /sem foto/], [{ 'Inspiração': '' }, /sem o nome/],
    [{ 'Gênero': '' }, /sem gênero/], [{ 'Gênero': 'Femenino' }, /não conhece/], [{ 'Código': 'ABM300' }, /não combina com o gênero/],
    [{ 'Preço 60ml': '' }, /sem o preço de 60/], [{ 'Preço 100ml': 'R$ -' }, /sem o preço de 100/], [{ 'Preço 60ml': 'consultar' }, /não dá para ler/], [{ 'Preço 60ml': '', 'Preço 100ml': '', 'Tem 60ml': '', 'Tem 100ml': '' }, /^Está sem preço$/],
    [{ 'Preço 60ml': 'R$ 150,00', 'Preço 100ml': 'R$ 92,00' }, /não está mais barato/], [{ 'Preço 60ml': 'R$ 9,20' }, /muito diferente/],
    [{ 'Família': '' }, /sem família/], [{ 'Família': 'Amadeirad' }, /Família escrita diferente: Amadeirad/], [{ 'Casa da Fragrância': 'Chanell' }, /Casa escrita diferente/],
    [{ 'Notas': '' }, /sem as notas/], [{ 'Notas': 'As notas de topo são: Limão. A nota de fundo é: Vetiver.' }, /não achou as notas de coração/], [{ 'Notas': NOTAS.replace('Bergamota', 'Bergamot') }, /Nota escrita diferente: Bergamot/],
    [{ 'Inspiração': 'Light  Blue' }, /Espaço sobrando/],
  ];
  for (const [ruim, erro] of casos) { const t = textos(ruim); assert.equal(t.length, 1, JSON.stringify([ruim, t])); assert.match(t[0], erro); }
  assert.equal(textos({ 'Inspiração': 'Perfume 3' }).filter((t) => /tem este nome/.test(t)).length, 2, 'aparece nas duas linhas');
  assert.deepEqual(textos({ 'Inspiração': 'Perfume 3', 'Visível': 'Não' }), []);
  assert.equal(textos({ 'Código': 'ABF400' }, { 'Código': 'abf400' }).filter((t) => /está em 2 linhas/.test(t)).length, 2);
});

test('perfume escondido não incomoda; "Em breve" pode ficar sem preço', () => {
  assert.deepEqual(textos({ 'Visível': 'Não', 'Notas': '', 'Preço 60ml': '' }), []);
  assert.deepEqual(textos({ 'Disponibilidade': 'Em breve', 'Preço 60ml': '', 'Preço 100ml': '' }), []);
});

test('planilha vazia ou sem as colunas: para e avisa, nunca diz "tudo certo"', () => {
  assert.throws(() => ctx.acharProblemas_([TITULOS], () => false), /vazia/);
  assert.throws(() => ctx.acharProblemas_([['A', 'B'], ['ABF001', 'x']], () => false), /colunas/);
});

test('planilha de verdade (04/12): acha os erros que o Luciano arrumou em 21/12 e quase nada além deles', () => {
  const l = real.map((x) => [x.code, '', x.inspirationName, x.genderProfile === 'compartilhavel' ? 'Unissex' : x.genderProfile, '', x.familyLabel, x.notesText, 'Sim', 'Sim', '92', '150', '', '', '']);
  const p = Array.from(ctx.acharProblemas_([TITULOS, ...l], () => false).problemas as any[], (x) => x.codigo + ' ' + x.achei);
  for (const e of [/ABF100 .*Almiscarad$/, /ABM041 .*Amadeirad$/, /ABU020 .*Almísca$/, /ABF068 Espaço/]) assert.ok(p.some((x) => e.test(x)), String(e));
  assert.ok(p.length <= 15, p.join('\n'));
});

test('"Deixar assim" é lembrado e volta a avisar só se o dado mudar; o que ele marcou não conta', () => {
  const abaGravada: any[][] = [];
  let ruim = { 'Família': 'Amadeirad' };
  const faixa = (l: number, c: number, nl = 1) => { const f: any = new Proxy({}, { get: (_t, k) => k === 'getValues' ? () => abaGravada.map((x) => [...x]) : k === 'setValues' ? (v: any[][]) => { if (l === 3 && c === 1) abaGravada.splice(0, abaGravada.length, ...v); return f; } : () => f }); return f; };
  const aba: any = new Proxy({}, { get: (_t, k) => k === 'getRange' ? faixa : k === 'getLastRow' ? () => 2 + abaGravada.length : () => 100 });
  const c: Record<string, any> = { __linhas: () => [TITULOS, ...boas, linha(50, ruim)], __aba: aba };
  vm.createContext(c);
  vm.runInContext(gs + '\nabaPefumes_ = function () { return { getDataRange: function () { return { getDisplayValues: __linhas }; } }; }; mapasDoSite_ = function () { return { porCodigo: {}, porNome: {} }; }; arquivosDoSite_ = function () { var l = []; for (var i = 100; i < 200; i++) l.push({ path: "public/site/imagens/femininos/ABF" + i + ".webp" }); return l; }; aba_ = function () { return __aba; }; historico_ = dataBr_ = function () { return ""; };', c);
  assert.equal(c.conferirPerfumes_().faltam, 1);
  abaGravada[0][5] = true;
  assert.equal(c.conferirPerfumes_().faltam, 0);
  assert.equal(abaGravada[0][5], true, 'continua marcado');
  ruim = { 'Família': 'Amadeirdo' };
  assert.equal(c.conferirPerfumes_().faltam, 1);
});
