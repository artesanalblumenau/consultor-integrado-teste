import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 (tarefa 154): conferir os perfumes sozinho → ADM AB, menu 13. Conferir só mostra; corrigir só com o "Sim" (Luciano 24/12 10h57).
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
  let ruim = { 'Família': 'Amadeirad' }, titulo = 'Corrigir';
  const faixa = (l: number, c: number, nl = 1) => { const f: any = new Proxy({}, { get: (_t, k) => k === 'getValues' ? () => abaGravada.map((x) => [...x]) : k === 'setValues' ? (v: any[][]) => { if (l === 3 && c === 1) abaGravada.splice(0, abaGravada.length, ...v); return f; } : k === 'getValue' ? () => titulo : () => f }); return f; };
  const aba: any = new Proxy({}, { get: (_t, k) => k === 'getRange' ? faixa : k === 'getLastRow' ? () => 2 + abaGravada.length : () => 100 });
  const c: Record<string, any> = { __linhas: () => [TITULOS, ...boas, linha(50, ruim)], __aba: aba };
  const regra: any = new Proxy({}, { get: () => () => regra });
  c.SpreadsheetApp = { newDataValidation: () => regra };
  vm.createContext(c);
  vm.runInContext(gs + '\nabaPefumes_ = function () { return { getDataRange: function () { return { getDisplayValues: __linhas }; } }; }; mapasDoSite_ = function () { return { porCodigo: {}, porNome: {} }; }; arquivosDoSite_ = function () { var l = []; for (var i = 100; i < 200; i++) l.push({ path: "public/site/imagens/femininos/ABF" + i + ".webp" }); return l; }; aba_ = function () { return __aba; }; historico_ = dataBr_ = function () { return ""; };', c);
  assert.equal(c.conferirPerfumes_().faltam, 1);
  abaGravada[0][5] = true;
  assert.equal(c.conferirPerfumes_().faltam, 0);
  assert.equal(abaGravada[0][5], true, 'continua marcado');
  ruim = { 'Família': 'Amadeirdo' };
  assert.equal(c.conferirPerfumes_().faltam, 1);
  // aba da 1ª versão (chave na coluna G, sem "Corrigir"): o que ele tinha marcado continua valendo
  titulo = '';
  const l = abaGravada[0]; abaGravada.splice(0, 1, [...l.slice(0, 5), true, l[7], '']);
  assert.equal(c.conferirPerfumes_().faltam, 0);
});

const corrigir = (escolha: (x: any) => string, ...ruins: Record<string, string>[]) => {
  const linhas = [TITULOS, ...boas, ...ruins.map((r, i) => linha(50 + i, r))];
  const escolhas = Array.from(ctx.acharProblemas_(linhas, () => false).problemas as any[]).filter((x) => x.corrigir).map((x) => ({ chave: x.chave, escolha: escolha(x) }));
  return { linhas, plano: ctx.planoDasCorrecoes_(linhas, escolhas) as any[] };
};
const este = (x: any) => ctx.opcoesDeCorrecao_(x)[0], outros = (x: any) => ctx.opcoesDeCorrecao_(x)[1];

test('corrigir: muda só este, ou os outros para a escrita deste (caso Lancôme do Luciano)', () => {
  const a = corrigir(este, { 'Casa da Fragrância': 'Chânel' });
  assert.deepEqual(Array.from(a.plano, (m) => [m.linha, m.coluna, m.antes, m.depois]), [[14, 2, 'Chânel', 'Chanel']]);
  const b = corrigir(outros, { 'Casa da Fragrância': 'Chânel' });
  assert.equal(b.plano.length, 12);
  assert.ok(b.plano.every((m) => m.depois === 'Chânel' && m.linha !== 14));
  assert.match(b.plano[0].itens[0], /^Linha 2 \(ABF100\), Casa: Chanel → Chânel$/);
});

test('corrigir: família, nota e espaço mudam só a palavra certa e o resto do texto fica igual', () => {
  const nota = NOTAS.replace('Bergamota', 'Bergamóta').replace('Rosa', 'Bergamóta de Maio');
  assert.deepEqual(Array.from(corrigir(este, { 'Notas': nota }).plano, (m) => m.depois), [nota.replace('Limão e Bergamóta', 'Limão e Bergamota')]);
  assert.deepEqual(Array.from(corrigir(este, { 'Família': 'Floral, Amadeirad' }).plano, (m) => m.depois), ['Floral, Amadeirado']);
  assert.deepEqual(Array.from(corrigir(este, { 'Inspiração': 'Light  Blue' }).plano, (m) => m.depois), ['Light Blue']);
  const semDoisPontos = 'As notas de topo são Limão e Bergamóta.As notas de coração são Rosa.';
  assert.match(corrigir(este, { 'Notas': semDoisPontos }).plano[0].depois, /^As notas de topo são Limão e Bergamota\.As notas/);
});

test('corrigir: preço, código, gênero, foto e falta de dado nunca têm opção; escolha velha ou estranha não faz nada', () => {
  const p = achar({ 'Código': 'ABF777', 'Preço 60ml': '', 'Gênero': '', 'Família': '', 'Notas': '' }, { 'Código': 'ABM300', 'Preço 60ml': 'x1' });
  assert.ok(p.length > 5 && p.every((x) => ctx.opcoesDeCorrecao_(x).length === 0));
  assert.equal(corrigir(() => 'outra coisa', { 'Família': 'Amadeirad' }).plano.length, 0);
  assert.equal(ctx.planoDasCorrecoes_([TITULOS, ...boas], [{ chave: 'ABF150|familia|Amadeirad', escolha: 'Mudar este para "Amadeirado"' }]).length, 0);
});

/** Menu 13 inteiro, com uma PEFUMES de mentira que guarda as células de verdade. */
function menu13(o: { resposta: string; mexeu?: boolean; formula?: boolean; antes?: string }) {
  const dados = [TITULOS, ...boas, linha(50, { 'Família': 'Amadeirad' })].map((l) => [...l]), ordem: string[] = [], avisos: string[] = [];
  const regra: any = new Proxy({}, { get: () => () => regra });
  const copias = ['1', '2', '3', '4'].map((n) => 'ANTES DE CORRIGIR PEFUMES 2026-12-0' + n + ' 10h00').concat('COPIA PEFUMES 2026-01-01 04h00');
  const c: Record<string, any> = {
    SpreadsheetApp: { flush: () => {}, newDataValidation: () => regra, getActive: () => regra, getUi: () => ({ ButtonSet: { YES_NO: 0 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { if (a.length > 1) { avisos.push(a[1]); if (o.mexeu) dados[13][5] = 'Outra'; return o.resposta; } avisos.push(a[0]); } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => o.antes ?? null, deleteProperty: () => {} }) },
    Utilities: { formatDate: () => '2026-12-24 11h00' },
    DriveApp: { getFileById: () => ({ makeCopy: (n: string) => { ordem.push('copia'); copias.push(n); } }), getFoldersByName: () => ({ hasNext: () => true, next: () => ({ getFiles: () => { const v = [...copias]; return { hasNext: () => v.length > 0, next: () => { const n = v.shift()!; return { getName: () => n, getId: () => n, setTrashed: () => copias.splice(copias.indexOf(n), 1) }; } }; } }) }) },
    __pef: { getDataRange: () => ({ getDisplayValues: () => dados.map((l) => [...l]) }), getRange: (l: number, col: number) => ({ getFormula: () => (o.formula ? '=A1' : ''), getDisplayValue: () => dados[l - 1][col - 1], setValue: (v: string) => { ordem.push('escreve'); dados[l - 1][col - 1] = v; } }) },
    __nada: regra,
  };
  vm.createContext(c);
  vm.runInContext(gs + '\nabaPefumes_ = function () { return __pef; }; aba_ = function () { return __nada; }; historico_ = function () {}; escolhasDeCorrecao_ = function () { return [{ chave: "ABF150|familia|Amadeirad", escolha: "Mudar este para \\"Amadeirado\\"" }]; }; conferirPerfumes_ = function () { return { faltam: 0, total: 13 }; };', c);
  return { rodar: () => c.conferirPerfumes(), dados, ordem, avisos, copias };
}

test('menu 13: mostra o de → para, copia ANTES, muda só aquela célula e guarda as 3 últimas cópias', () => {
  const g = menu13({ resposta: 'sim' }), antes = g.dados.map((l) => [...l]);
  g.rodar();
  assert.match(g.avisos[0], /Linha 14 \(ABF150\), Família: Amadeirad → Amadeirado/);
  assert.deepEqual(g.ordem, ['copia', 'escreve']);
  antes[13][5] = 'Amadeirado';
  assert.deepEqual(g.dados, antes);
  assert.deepEqual(g.copias, ['ANTES DE CORRIGIR PEFUMES 2026-12-03 10h00', 'ANTES DE CORRIGIR PEFUMES 2026-12-04 10h00', 'COPIA PEFUMES 2026-01-01 04h00', 'ANTES DE CORRIGIR PEFUMES 2026-12-24 11h00']);
});

test('menu 13: sem o "Sim", com a célula mudada no meio, com fórmula ou planilha encolhida, não escreve', () => {
  const nao = menu13({ resposta: 'nao' }); nao.rodar(); assert.deepEqual(nao.ordem, []);
  for (const o of [{ mexeu: true }, { formula: true }]) { const g = menu13({ resposta: 'sim', ...o }); g.rodar(); assert.deepEqual(g.ordem, ['copia']); assert.match(g.avisos.at(-1)!, /Não consegui mudar: linha 14/); }
  const e = menu13({ resposta: 'sim', antes: '197' }); assert.throws(() => e.rodar(), /menos perfumes/); assert.deepEqual(e.ordem, []);
});

test('a PEFUMES só é escrita em corrigirNaPefumes_, e a rotina de segunda-feira nunca corrige', () => {
  const corpo = (n: string) => gs.slice(gs.indexOf('function ' + n + '('), gs.indexOf('\n}\n', gs.indexOf('function ' + n + '(')));
  assert.equal((gs.match(/corrigirNaPefumes_\(/g) || []).length, 3, 'a função e duas chamadas: menu 13 e, desde 27/12, menu 16 (caixas seletoras)');
  assert.ok(corpo('caixasPefumes').includes('corrigirNaPefumes_('));
  assert.doesNotMatch(corpo('copiaSemanalPefumes'), /caixasPefumes/);
  assert.ok(corpo('conferirPerfumes').includes('corrigirNaPefumes_('));
  assert.doesNotMatch(corpo('copiaSemanalPefumes'), /conferirPerfumes\(|corrigir/);
  assert.doesNotMatch(gs, /abaPefumes_\(\)\.(?!getDataRange)/);
});
