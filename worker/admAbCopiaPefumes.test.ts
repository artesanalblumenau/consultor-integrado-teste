import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 23/12 (tarefa 45): cópia de segurança da planilha dos perfumes pelo menu da ADM AB.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const catalogo = fs.readFileSync(new URL('../catalogo/catalogo-api.gs', import.meta.url), 'utf8');
const PADRAO = /^COPIA PEFUMES \d{4}-\d\d-\d\d \d\dh\d\d$/;

type Arq = { nome: string; id: string; lixo: boolean };
function google(o: { perfumes: number; antes?: number; nomes?: string[]; respostas?: string[]; gatilhos?: string[] }) {
  const arquivos: Arq[] = (o.nomes ?? []).map((nome, i) => ({ nome, id: 'a' + i, lixo: false }));
  const props: Record<string, string> = o.antes ? { PEFUMES_QTD: String(o.antes) } : {};
  const avisos: string[] = [], historico: string[][] = [];
  let gatilhos = (o.gatilhos ?? []).map((f) => ({ getHandlerFunction: () => f }));
  const respostas = [...(o.respostas ?? [])];
  const casca = (a: Arq) => ({ getName: () => a.nome, getId: () => a.id, getUrl: () => 'https://drive/' + a.id, setTrashed: () => { a.lixo = true; } });
  const pasta = { getFiles: () => { let i = 0; const v = arquivos.filter((a) => !a.lixo); return { hasNext: () => i < v.length, next: () => casca(v[i++]) }; } };
  // A PEFUMES de mentira só tem leitura: qualquer escrita daria erro no teste.
  const linhas = [['Código', 'Nome'], ...Array.from({ length: o.perfumes }, (_, i) => ['ABM' + String(i + 1).padStart(3, '0'), 'x'])];
  const criador = { timeBased: () => criador, onWeekDay: () => criador, atHour: () => criador, inTimezone: () => criador, create: () => { gatilhos.push({ getHandlerFunction: () => 'copiaSemanalPefumes' }); } };
  const ctx: Record<string, any> = {
    SpreadsheetApp: { getUi: () => ({ ButtonSet: { YES_NO: 0 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { avisos.push(a.slice(0, 2).join('\n')); return a.length > 1 ? respostas.shift() ?? 'nao' : undefined; } }), openById: () => ({ getSheetById: () => ({ getDataRange: () => ({ getDisplayValues: () => linhas }) }) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; } }) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => pasta }), getFileById: () => ({ makeCopy: (nome: string) => { const a = { nome, id: 'nova', lixo: false }; arquivos.push(a); return casca(a); } }) },
    ScriptApp: { WeekDay: { MONDAY: 1 }, getProjectTriggers: () => gatilhos, newTrigger: () => criador, deleteTrigger: (g: unknown) => { gatilhos = gatilhos.filter((x) => x !== g); } },
    Utilities: { formatDate: () => '2027-01-04 04h00' },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\nhistorico_ = function (a, r, d) { __h(a, r, d); };', Object.assign(ctx, { __h: (...x: string[]) => historico.push(x) }));
  return { ctx, arquivos, props, avisos, historico, gatilhos: () => gatilhos.length };
}
const antigas = (n: number) => Array.from({ length: n }, (_, i) => `COPIA PEFUMES 2026-${String(i + 1).padStart(2, '0')}-01 04h00`);

test('Cópia da PEFUMES: é a mesma planilha e a mesma aba que o site lê, e a original nunca é escrita', () => {
  const id = gs.match(/PEFUMES_ID = '([^']+)'/)![1], aba = gs.match(/PEFUMES_ABA = (\d+)/)![1];
  assert.ok(catalogo.includes(id) && catalogo.includes(`getSheetById(${aba})`));
  assert.equal((gs.match(/openById\(/g) || []).length, 1);
  assert.match(gs, /addItem\('7\. Fazer cópia de segurança da PEFUMES', 'copiarPefumes'\)/);
});

test('Cópia da PEFUMES: guarda as 12 mais novas e não mexe em outros arquivos da pasta', () => {
  const g = google({ perfumes: 197, antes: 197, nomes: [...antigas(12), 'minha planilha'], gatilhos: ['copiaSemanalPefumes'] });
  g.ctx.copiarPefumes();
  assert.deepEqual(g.arquivos.filter((a) => a.lixo).map((a) => a.nome), ['COPIA PEFUMES 2026-01-01 04h00']);
  assert.equal(g.arquivos.filter((a) => !a.lixo && PADRAO.test(a.nome)).length, 12);
  assert.match(g.avisos.join(), /197 perfumes/);
});

test('Cópia da PEFUMES: planilha vazia para tudo; não copia e não apaga', () => {
  const g = google({ perfumes: 0, antes: 197, nomes: antigas(12) });
  assert.throws(() => g.ctx.copiarPefumes(), /nenhum perfume/);
  assert.throws(() => g.ctx.copiaSemanalPefumes(), /nenhum perfume/);
  assert.equal(g.arquivos.length, 12);
  assert.ok(g.arquivos.every((a) => !a.lixo));
});

test('Cópia da PEFUMES: se encolheu, a manual pergunta e a automática avisa sem apagar as antigas', () => {
  const m = google({ perfumes: 100, antes: 197, nomes: antigas(12), respostas: ['nao'] });
  m.ctx.copiarPefumes();
  assert.equal(m.arquivos.length, 12);
  assert.equal(m.props.PEFUMES_QTD, '197');
  const a = google({ perfumes: 100, antes: 197, nomes: antigas(12) });
  a.ctx.copiaSemanalPefumes();
  assert.equal(a.arquivos.length, 13);
  assert.ok(a.arquivos.every((x) => !x.lixo));
  assert.match(a.historico[0][1], /ATENÇÃO/);
});

test('Cópia da PEFUMES: a automática só liga com o Sim e o mesmo menu desliga', () => {
  const g = google({ perfumes: 197, respostas: ['nao', 'sim', 'sim'] });
  g.ctx.copiarPefumes();
  assert.equal(g.gatilhos(), 0);
  g.ctx.copiaAutomaticaPefumes();
  assert.equal(g.gatilhos(), 1);
  g.ctx.copiaAutomaticaPefumes();
  assert.equal(g.gatilhos(), 0);
});
