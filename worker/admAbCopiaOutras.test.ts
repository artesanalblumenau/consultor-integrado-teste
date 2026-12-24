import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 (tarefa 153): cópia das outras planilhas "sem encher o Google Drive" → ADM AB, menu 12.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const NOMES = ['MENSAGENS DO SITE', 'Caderno de Perguntas AB', 'Fidelidade AB', '5 MAIS VISTOS', 'Avaliacoes', 'Enquete'];
const PLANILHA = 'application/vnd.google-apps.spreadsheet', GB = 1024 ** 3;
type Arq = { id: string; nome: string; tipo: string; lixo: boolean; pasta: boolean };

function google(o: { drive?: string[]; links?: Record<string, string>; copias?: string[]; usado?: number; resposta?: string; quebra?: string } = {}) {
  const arqs: Arq[] = [];
  const novo = (nome: string, pasta = false, id = 'id-' + 'x'.repeat(20) + arqs.length) => { const a = { id, nome, tipo: PLANILHA, lixo: false, pasta }; arqs.push(a); return a; };
  (o.drive ?? NOMES).forEach((n) => novo(n)); (o.copias ?? []).forEach((n) => novo(n, true));
  const linhas = Object.entries(o.links ?? {}), avisos: string[] = [], historico: string[][] = [];
  const casca = (a: Arq): any => ({ getName: () => a.nome, getMimeType: () => a.tipo, isTrashed: () => a.lixo, getSize: () => 1048576, setTrashed: () => { assert.ok(a.pasta, 'original nunca vai para a lixeira'); a.lixo = true; },
    makeCopy: (nome: string) => { if (a.nome === o.quebra) throw new Error('Google fora'); return casca(novo(nome, true)); } });
  const iter = (l: Arq[]) => { let i = 0; return { hasNext: () => i < l.length, next: () => casca(l[i++]) }; };
  const ctx: Record<string, any> = {
    SpreadsheetApp: { getUi: () => ({ ButtonSet: { YES_NO: 0 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { avisos.push(a.slice(0, 2).join('\n')); return o.resposta; } }) },
    DriveApp: { getStorageUsed: () => (o.usado ?? 3) * GB, getStorageLimit: () => 15 * GB, getFoldersByName: () => ({ hasNext: () => true, next: () => ({ getFiles: () => iter(arqs.filter((a) => a.pasta && !a.lixo)) }) }),
      getFilesByName: (n: string) => iter(arqs.filter((a) => a.nome === n)), getFileById: (id: string) => { const a = arqs.find((x) => x.id === id); if (!a) throw new Error('não abriu'); return casca(a); } },
    Utilities: { formatDate: () => '2027-01-04 04h00' },
    __h: (...x: string[]) => historico.push(x),
    __aba: () => ({ getLastRow: () => linhas.length, getRange: (l: number, c: number) => (c === 1 ? { getValues: () => (linhas.length ? linhas.map((x) => [x[0]]) : [['']]) } : { getValue: () => linhas[l - 1][1], getRichTextValue: () => null }) }),
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\nhistorico_ = function (a, r, d) { __h(a, r, d); }; aba_ = function () { return __aba(); };', ctx);
  return { ctx, arqs, novo, avisos, historico, vivas: (n: string) => arqs.filter((a) => a.pasta && !a.lixo && a.nome.startsWith('COPIA ' + n)).map((a) => a.nome) };
}

test('menu 12: copia as 6 planilhas e mostra o espaço usado', () => {
  assert.match(gs, /addItem\('12\. Fazer cópia das outras planilhas', 'copiarOutras'\)/);
  const g = google(); g.ctx.copiarOutras();
  for (const n of NOMES) assert.deepEqual(g.vivas(n), [`COPIA ${n} 2027-01-04 04h00`]);
  assert.match(g.avisos[0], /3,0 GB usados de 15,0 GB \(20%\)/);
  assert.match(g.avisos[0], /ocupam 6,0 MB/);
});

test('guarda 4 de cada, uma por dia, e não mexe em outro arquivo da pasta', () => {
  const dias = ['01', '08', '15', '22', '29'].map((d) => `COPIA Enquete 2026-12-${d} 04h00`);
  const g = google({ copias: [...dias, 'COPIA Enquete 2027-01-04 03h00', 'COPIA Enquete minha', 'foto', 'COPIA PEFUMES 2020-01-01 04h00'] });
  g.ctx.copiarOutras();
  assert.deepEqual(g.vivas('Enquete').sort(), ['COPIA Enquete 2026-12-15 04h00', 'COPIA Enquete 2026-12-22 04h00', 'COPIA Enquete 2026-12-29 04h00', 'COPIA Enquete 2027-01-04 04h00', 'COPIA Enquete minha']);
  assert.ok(g.arqs.filter((a) => ['foto', 'COPIA PEFUMES 2020-01-01 04h00'].includes(a.nome)).every((a) => !a.lixo));
});

test('uma falhou: as outras saem, as cópias antigas dela ficam e ele é avisado', () => {
  const antigas = ['01', '02', '03', '04', '05', '06'].map((d) => `COPIA Fidelidade AB 2026-12-${d} 04h00`);
  const g = google({ copias: antigas, quebra: 'Fidelidade AB' }); g.ctx.copiarOutras();
  assert.equal(g.vivas('Fidelidade AB').length, 6);
  assert.equal(g.vivas('Enquete').length, 1);
  assert.match(g.avisos[0], /Não consegui copiar:\n- Fidelidade AB: Google fora/);
});

test('acha pelo link da aba Início; sem link, pelo nome só se houver uma', () => {
  const g = google({ drive: ['Enquete', 'Enquete', 'Avaliacoes'], links: { 'Planilha Fidelidade AB': 'https://docs.google.com/spreadsheets/d/' + 'f'.repeat(30) + '/edit' } });
  g.novo('Outro nome', false, 'f'.repeat(30));
  g.ctx.copiarOutras();
  assert.equal(g.vivas('Fidelidade AB').length, 1);
  assert.equal(g.vivas('Avaliacoes').length, 1);
  assert.equal(g.vivas('Enquete').length, 0);
  assert.match(g.avisos[0], /Enquete: há 2 com este nome no Drive\. Cole o link/);
});

test('Drive quase cheio: a manual pergunta e a de segunda-feira não copia', () => {
  const g = google({ usado: 14, resposta: 'nao' }); g.ctx.copiarOutras();
  assert.equal(g.arqs.filter((a) => a.pasta).length, 0);
  const s = google({ usado: 14 });
  Object.assign(s.ctx, { __nada: () => {} });
  vm.runInContext('contarPerfumes_ = function () { return 197; }; PropertiesService = { getScriptProperties: function () { return { getProperty: function () { return null; } }; } }; fazerCopiaPefumes_ = function () { return { nome: "x" }; };', s.ctx);
  s.ctx.copiaSemanalPefumes();
  assert.equal(s.arqs.filter((a) => a.pasta).length, 0);
  assert.match(s.historico.map((h) => h[1]).join(), /Drive quase cheio/);
});
