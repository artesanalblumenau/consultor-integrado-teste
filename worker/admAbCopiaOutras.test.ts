import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 (tarefa 153): cópia das outras planilhas "sem encher o Google Drive" → ADM AB, menu 12.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const NOMES = ['MENSAGENS DO SITE', 'Caderno de Perguntas AB', 'Fidelidade AB', '5 MAIS VISTOS', 'Avaliacoes', 'Enquete'];
const PLANILHA = 'application/vnd.google-apps.spreadsheet', GB = 1024 ** 3;
type Arq = { id: string; nome: string; tipo: string; lixo: boolean; pasta: boolean };

function google(o: { drive?: string[]; links?: Record<string, string>; copias?: string[]; usado?: number; resposta?: string; quebra?: string; gatilhos?: number } = {}) {
  const arqs: Arq[] = [];
  const novo = (nome: string, pasta = false, id = 'id-' + 'x'.repeat(20) + arqs.length) => { const a = { id, nome, tipo: PLANILHA, lixo: false, pasta }; arqs.push(a); return a; };
  (o.drive ?? NOMES).forEach((n) => novo(n)); (o.copias ?? []).forEach((n) => novo(n, true));
  const props: Record<string, string> = {}; let gatilhos = o.gatilhos ?? 1;
  const criador: any = new Proxy({}, { get: (_t, k) => () => { if (k === 'create') gatilhos++; return criador; } });
  const linhas = Object.entries(o.links ?? {}), avisos: string[] = [], historico: string[][] = [];
  const casca = (a: Arq): any => ({ getName: () => a.nome, getMimeType: () => a.tipo, isTrashed: () => a.lixo, getSize: () => 1048576, setTrashed: () => { assert.ok(a.pasta, 'original nunca vai para a lixeira'); a.lixo = true; },
    makeCopy: (nome: string) => { if (a.nome === o.quebra) throw new Error('Google fora'); return casca(novo(nome, true)); } });
  const iter = (l: Arq[]) => { let i = 0; return { hasNext: () => i < l.length, next: () => casca(l[i++]) }; };
  const ctx: Record<string, any> = {
    SpreadsheetApp: { getUi: () => ({ ButtonSet: { YES_NO: 0 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { avisos.push(a.slice(0, 2).join('\n')); return o.resposta; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; }, deleteProperty: () => {} }) },
    ScriptApp: { WeekDay: {}, newTrigger: () => criador, getProjectTriggers: () => Array.from({ length: gatilhos }, () => ({ getHandlerFunction: () => 'copiaSemanalPefumes' })) },
    DriveApp: { getStorageUsed: () => (o.usado ?? 3) * GB, getStorageLimit: () => 15 * GB, getFoldersByName: () => ({ hasNext: () => true, next: () => ({ getFiles: () => iter(arqs.filter((a) => a.pasta && !a.lixo)) }) }),
      getFilesByName: (n: string) => iter(arqs.filter((a) => a.nome === n)), getFileById: (id: string) => { const a = arqs.find((x) => x.id === id); if (!a) throw new Error('não abriu'); return casca(a); } },
    Utilities: { formatDate: () => '2027-01-04 04h00' },
    __h: (...x: string[]) => historico.push(x),
    __aba: () => ({ getLastRow: () => linhas.length, getRange: (l: number, c: number) => (c === 1 ? { getValues: () => (linhas.length ? linhas.map((x) => [x[0]]) : [['']]) } : { getValue: () => linhas[l - 1][1], getRichTextValue: () => null }) }),
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\nhistorico_ = function (a, r, d) { __h(a, r, d); }; aba_ = function () { return __aba(); };', ctx);
  return { ctx, props, gatilhos: () => gatilhos, arqs, novo, avisos, historico, vivas: (n: string) => arqs.filter((a) => a.pasta && !a.lixo && a.nome.startsWith('COPIA ' + n)).map((a) => a.nome) };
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
  segunda(s);
  s.ctx.copiaSemanalPefumes();
  assert.equal(s.arqs.filter((a) => a.pasta).length, 0);
  assert.match(s.historico.map((h) => h[1]).join(), /Drive quase cheio/);
});

/** Deixa a rotina de segunda-feira pronta para rodar, sem a PEFUMES de verdade. */
function segunda(g: ReturnType<typeof google>) { vm.runInContext('contarPerfumes_ = function () { return 197; }; fazerCopiaPefumes_ = function () { return { nome: "x" }; };', g.ctx); }

// Luciano 24/12 10h53: "deveria ter alguma coisa no 12 para mim ativar ou desativar".
test('desligar só a cópia das outras: a da PEFUMES continua, o menu 12 continua, e dá para ligar de novo', () => {
  const g = google({ resposta: 'sim' }); segunda(g);
  g.ctx.copiaAutomaticaOutras();
  assert.match(g.avisos[0], /LIGADA[^]*Quer DESLIGAR[^]*3,0 GB usados/);
  assert.equal(g.gatilhos(), 1, 'as rotinas continuam');
  g.ctx.copiaSemanalPefumes();
  assert.equal(g.arqs.filter((a) => a.pasta).length, 0);
  assert.ok(g.historico.some((h) => /Cópia da PEFUMES/.test(h[0]) && h[1] === 'Feita'));
  g.ctx.copiarOutras();
  assert.equal(g.arqs.filter((a) => a.pasta).length, 6);
  assert.match(g.avisos.at(-1)!, /automática de segunda-feira: DESLIGADA/);
  g.ctx.copiaAutomaticaOutras();
  assert.equal(g.props.COPIA_OUTRAS, 'LIGADA');
});

test('ligar com as rotinas desligadas avisa e liga junto; responder "não" não muda nada', () => {
  const g = google({ resposta: 'sim', gatilhos: 0 }); g.ctx.copiaAutomaticaOutras();
  assert.match(g.avisos[0], /DESLIGADA[^]*Liga junto a cópia da PEFUMES/);
  assert.equal(g.gatilhos(), 1);
  const n = google({ resposta: 'nao' }); n.ctx.copiaAutomaticaOutras();
  assert.deepEqual(n.props, {});
});
