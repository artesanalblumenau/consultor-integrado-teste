import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Luciano 01/01/2027: "é mais só para ter; se começar a ter reclamação, eu vou lá e tiro". Chave na MENSAGENS DO SITE, sem contar uso.
const ler = (p: string) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const GS = ler('mensagens-do-site/mensagens-do-site.gs'), JS = ler('public/site/parecidos.js'), CSS = ler('public/site/parecidos.css'), PAGINA = ler('public/site/index.html');

function planilha(dados: string[][]) {
  const caixas: number[] = [];
  const aba: any = {
    getName: () => 'Página1', getLastRow: () => dados.length,
    getDataRange: () => aba.getRange(1, 1, dados.length, 5),
    insertRowAfter: (l: number) => dados.splice(l, 0, ['', '', '', '', '']),
    getRange: (l: number, c: number, nl = 1, nc = 1) => ({
      getDisplayValues: () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => dados[l - 1 + i]?.[c - 1 + j] ?? '')),
      setValues: (v: string[][]) => v.forEach((li, i) => li.forEach((x, j) => { dados[l - 1 + i][c - 1 + j] = x; })),
      setValue: (v: string) => { dados[l - 1][c - 1] = v; }, setDataValidation: () => caixas.push(l),
    }),
  };
  const regra: any = new Proxy({}, { get: () => () => regra }), menu: any = new Proxy({}, { get: () => () => menu });
  const ctx: any = {
    SpreadsheetApp: { newDataValidation: () => regra, getUi: () => ({ createMenu: () => menu }), getActiveSpreadsheet: () => ({ getSheets: () => [aba], getSheetByName: () => null, toast() {} }) },
    ContentService: { MimeType: { JSON: 'j' }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
  };
  vm.createContext(ctx); vm.runInContext(GS, ctx);
  return { ctx, dados, caixas, le: () => JSON.parse(ctx.doGet()) };
}
const base = () => [['Letreiro', 'oi', '', 'ATIVO', ''], ['Consultor', '', '', 'ATIVO', ''], ['Frete', '', '', 'ATIVO', '']];

test('ao abrir a planilha a linha nasce sozinha, em ATIVO, embaixo do Consultor e com a caixa; não repete nem religa', () => {
  const p = planilha(base());
  assert.equal(p.le().statusParecidos, '', 'antes de existir = ligado');
  p.ctx.onOpen();
  assert.deepEqual(p.dados.map((l) => l[0]), ['Letreiro', 'Consultor', 'Ver parecidos', 'Frete']);
  assert.equal(p.dados[2][3], 'ATIVO'); assert.ok(p.caixas.includes(3));
  p.dados[2][3] = 'DESATIVADO'; p.ctx.onOpen();
  assert.equal(p.dados.length, 4); assert.equal(p.dados[2][3], 'DESATIVADO');
  const r = p.le();
  assert.deepEqual([r.statusParecidos, r.statusFrete, r.statusConsultor], ['desativado', 'ativo', 'ativo'], 'os outros não mudam');
  p.dados[2][3] = 'ATIVO'; assert.equal(p.le().statusParecidos, 'ativo');
});

function pagina(guardado: Record<string, string> = {}, jaLida?: unknown) {
  const classes = new Set<string>(), ouvintes: Record<string, (e: unknown) => void> = {};
  const ctx: any = {
    document: { documentElement: { classList: { toggle: (c: string, v: boolean) => { if (v) classes.add(c); else classes.delete(c); } } }, getElementById: () => null },
    localStorage: { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => { guardado[k] = v; }, removeItem: (k: string) => { delete guardado[k]; } },
    addEventListener: (n: string, f: (e: unknown) => void) => { ouvintes[n] = f; }, abPlanilha: jaLida,
  };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(JS, ctx);
  return { escondido: () => classes.has('abp2-desligado'), chegou: (d: unknown) => ouvintes['ab-planilha']({ detail: d }), guardado };
}

test('site: só DESATIVADO esconde; sem a linha ou script antigo = aparece; ATIVO traz de volta', () => {
  const p = pagina();
  assert.equal(p.escondido(), false);
  p.chegou({}); assert.equal(p.escondido(), false);
  p.chegou({ statusParecidos: 'desativado' }); assert.equal(p.escondido(), true);
  assert.equal(pagina(p.guardado).escondido(), true, 'na próxima visita já abre escondido, mesmo com a planilha fora');
  p.chegou({ statusParecidos: 'ativo' }); assert.equal(p.escondido(), false); assert.deepEqual(p.guardado, {});
  assert.equal(pagina({}, { statusParecidos: 'desativado' }).escondido(), true, 'planilha que respondeu antes do arquivo');
});

test('o botão do card e o da janela somem juntos, e não conta quem usou', () => {
  assert.match(CSS, /\.abp2-desligado \.abp2-botao,\.abp2-desligado \.abp2-no-card\{display:none!important\}/);
  assert.match(PAGINA, /guardar\(dados\);window\.abPlanilha=dados;/);
  assert.doesNotMatch(JS, /abRegistrar|fetch\(/);
});
