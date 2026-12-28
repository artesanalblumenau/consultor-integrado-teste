import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12: menu 18 (limites, com Tranquilo / Atenção / Muita atenção / URGENTE) e menu 19 (limpar cópias antigas com segurança).
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
type Ramo = { nome: string; sha: string };
const TOPO = 'a'.repeat(40);
const AGORA = Date.parse('2026-12-28T14:00:00Z');

function adm(o: { ramos?: Ramo[]; historico?: string[]; tamanho?: number; arquivos?: { path: string; size: number }[]; sim?: boolean; falha?: RegExp; noAr?: string } = {}) {
  const ramos = [...(o.ramos ?? [{ nome: 'consultor-integrado-teste', sha: 's0' }])], historico = o.historico ?? ['s0', 's1'];
  const pedidos: string[] = [], avisos: string[] = [], perguntas: string[] = [], props: Record<string, string> = { GITHUB_TOKEN: 'x' }, anotado: any[][] = [], ordem: string[] = [];
  let linhas: any[][] = [];
  const faixa = (nome: string) => (l: number): any => { const f: any = new Proxy({}, { get: (_t, k) => (...a: any[]) => { if (k === 'setValues' && l === 2) { if (nome === 'Limites') linhas = a[0]; if (nome === 'Cópias limpas') { anotado.push(...a[0]); ordem.push('anotou'); } } return f; } }); return f; };
  const abas: Record<string, any> = {};
  const aba = (nome: string) => abas[nome] ??= { getRange: faixa(nome), clear() {}, getMaxColumns: () => 26, setFrozenRows() {}, getName: () => nome, setColumnWidth() {}, insertRowsAfter() {}, insertRowAfter() {}, getLastRow: () => 1 };
  class D extends Date { constructor(x?: any) { super(x ?? AGORA); } static now() { return AGORA; } }
  const ctx: any = {
    Date: D,
    Utilities: { sleep() {}, formatDate: (d: Date, _f: string, m: string) => { const i = d.toISOString(); return m === 'yyyy-MM' ? i.slice(0, 7) : m === 'yyyyMMdd' ? i.slice(0, 10).replace(/-/g, '') : i; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; }, deleteProperty: (k: string) => { delete props[k]; } }) },
    SpreadsheetApp: { flush() {}, getActive: () => ({ toast() {}, getSheetByName: aba, setActiveSheet() {} }), getUi: () => ({ ButtonSet: { YES_NO: 1 }, Button: { YES: 'sim' }, alert: (...a: any[]) => { if (a.length === 1) { avisos.push(a[0]); return; } perguntas.push(a[1]); return o.sim ? 'sim' : 'nao'; } }) },
    UrlFetchApp: { fetch: (u: string, op: any = {}) => {
      const c = u.replace('https://api.github.com/repos/artesanalblumenau/consultor-integrado-teste', ''); if (op.method) pedidos.push(op.method + ' ' + c);
      const resp = (codigo: number, corpo?: unknown) => ({ getResponseCode: () => codigo, getContentText: () => (corpo === undefined ? '' : JSON.stringify(corpo)) });
      if (o.falha?.test(op.method + ' ' + c)) return resp(500);
      const pag = Number(c.match(/[?&]page=(\d+)/)?.[1] ?? 1), corte = <T>(l: T[]) => l.slice((pag - 1) * 100, pag * 100);
      if (op.method === 'delete') { ordem.push('apagou'); const n = c.replace('/git/refs/heads/', ''), i = ramos.findIndex((r) => r.nome === n); assert.ok(i >= 0); ramos.splice(i, 1); return resp(204); }
      if (c === '') return resp(200, { size: o.tamanho ?? 80000 });
      if (c.startsWith('/branches?')) return resp(200, corte(ramos).map((r) => ({ name: r.nome, commit: { sha: r.sha } })));
      if (c.startsWith('/git/trees/')) return resp(200, { tree: (o.arquivos ?? [{ path: 'public/a.webp', size: 2e6 }]).map((a) => ({ ...a, type: 'blob' })) });
      if (c.includes('/check-runs')) return resp(200, { check_runs: [{ name: 'Workers Builds: catalogo', started_at: '2026-12-28T10:00:00Z', completed_at: '2026-12-28T10:00:30Z' }, { name: 'outro', started_at: '2026-12-28T10:00:00Z', completed_at: '2026-12-28T10:09:00Z' }] });
      if (u.includes('/site/versao.json')) return resp(200, { versao: o.noAr ?? '' });
      if (c === '/commits/consultor-integrado-teste') return resp(200, { sha: TOPO, commit: { message: 'x', committer: { date: '2026-12-28T10:00:00Z' } } });
      if (c.startsWith('/commits?')) return resp(200, corte(historico).map((sha) => ({ sha })));
      throw new Error('pedido inesperado ' + c);
    } },
  };
  vm.createContext(ctx); vm.runInContext(gs, ctx);
  return { ctx, ramos, pedidos, avisos, perguntas, props, anotado, ordem, linhas: () => linhas, nomes: () => ramos.map((r) => r.nome) };
}
const muitos = (n: number, f = (i: number) => ({ nome: 'x' + i, sha: 'z' + i })) => Array.from({ length: n }, (_, i) => f(i));

test('menu 18: os quatro níveis dele, nas porcentagens combinadas', () => {
  assert.match(gs, /addItem\('18\. Ver limites e espaço', 'verLimites'\)/);
  const { ctx } = adm(), n = (p: number) => ctx.nivelDoLimite_(p).nome;
  assert.deepEqual([0, 0.49, 0.5, 0.69, 0.7, 0.89, 0.9, 3].map(n), ['🟢 Tranquilo', '🟢 Tranquilo', '🟡 Atenção', '🟡 Atenção', '🟠 Muita atenção', '🟠 Muita atenção', '🔴 URGENTE', '🔴 URGENTE']);
});

test('menu 18: com o uso de hoje está tudo tranquilo, sem recado, e só lê', () => {
  const g = adm({ ramos: muitos(509), historico: muitos(528).map((r) => r.sha) }); g.ctx.verLimites();
  const t = g.linhas().map((l) => l.join(' | ')).join('\n');
  assert.match(t, /GitHub: espaço \| 🟢 Tranquilo \| 78,1 MB/); assert.match(t, /cópias guardadas \| 🟢 Tranquilo \| 509 \(10%\) \| 5\.000/);
  assert.match(t, /minutos de publicação no mês \| 🟢 Tranquilo \| uns 264 min \(9%\)/); assert.match(t, /acessos no dia \| 👀 Ver no painel/);
  assert.match(g.avisos[0], /^🟢 Tudo o que consegui medir está tranquilo/); assert.equal(g.props.LIMITES_AVISO, undefined);
  assert.ok(g.pedidos.every((p) => p.startsWith('get ')));
});

test('menu 18: passou de 70% deixa recado e diz o que fazer; quando baixa, o recado some', () => {
  const g = adm({ ramos: muitos(4600) }); g.ctx.verLimites();
  assert.match(g.avisos[0], /^🔴 URGENTE: GitHub: cópias guardadas está em 92%/); assert.match(g.linhas()[1][5], /menu 19/); assert.match(g.props.LIMITES_AVISO, /URGENTE/);
  g.ramos.length = 1; g.ctx.verLimites(); assert.equal(g.props.LIMITES_AVISO, undefined);
});

test('menu 18: uma medida que falha não vira "tranquilo" nem derruba as outras', () => {
  const g = adm({ falha: /git\/trees/ }); g.ctx.verLimites();
  const t = g.linhas(); assert.equal(t.length, 6); assert.equal(t.filter((l) => l[1] === '⚪ Não consegui ver').length, 2);
  assert.match(g.avisos[0], /Alguma medida não veio/);
  const h = adm({ falha: /./ }); h.props.LIMITES_AVISO = 'antigo'; h.ctx.verLimites();
  assert.match(h.avisos[0], /Não consegui medir nada/); assert.equal(h.props.LIMITES_AVISO, 'antigo');
});

const RAMOS = [
  { nome: 'consultor-integrado-teste', sha: 's0' }, { nome: 'main', sha: 's1' }, { nome: 'tarefas', sha: 's1' }, { nome: 'teste-carga-20261204', sha: 's1' },
  { nome: 'backup-seguranca-ok-20261203-1000', sha: 's1' }, { nome: 'backup-antes-voltar-20261203-1000', sha: 's1' }, { nome: 'backup-antes-voltar-20261203', sha: 's1' }, { nome: 'backup-estado-2026-12-02-antes', sha: 's1' },
  { nome: 'fix-so-aqui-20261204', sha: 'fora' }, { nome: 'fix-nova-20261220', sha: 's1' }, { nome: 'fix-sem-data', sha: 's1' },
  { nome: 'fix-velha-20261204', sha: 's1' }, { nome: 'backup-antes-velha-20261205', sha: 's0' },
];

test('menu 19: só sai a cópia velha que já está inteira no histórico; o resto fica', () => {
  assert.match(gs, /addItem\('19\. Limpar cópias antigas do GitHub', 'limparCopias'\)/);
  const g = adm({ ramos: RAMOS, sim: true }); g.ctx.limparCopias();
  assert.deepEqual(g.nomes(), RAMOS.slice(0, 11).map((r) => r.nome));
  assert.match(g.perguntas[0], /2 têm mais de 15 dias/); assert.match(g.perguntas[0], /1 cópias antigas que têm alguma coisa só delas/);
  assert.deepEqual(JSON.parse(JSON.stringify(g.anotado.map((l) => l.slice(1)))), [['fix-velha-20261204', 's1'], ['backup-antes-velha-20261205', 's0']]);
  assert.deepEqual(g.ordem, ['anotou', 'apagou', 'apagou'], 'anota antes de apagar');
});

test('menu 19: sem o "Sim", nada sai; e a rotina de segunda-feira nunca limpa', () => {
  const g = adm({ ramos: RAMOS }); g.ctx.limparCopias();
  assert.equal(g.ramos.length, RAMOS.length); assert.ok(g.pedidos.every((p) => p.startsWith('get ')));
  const rotina = gs.slice(gs.indexOf('function copiaSemanalPefumes'), gs.indexOf('function copiaAutomaticaPefumes'));
  assert.match(rotina, /medirLimites_/); assert.doesNotMatch(rotina, /limpar(Copias|_)|apagarRamo_/);
});

test('menu 19: histórico que não veio inteiro ou site que mudou agora → não apaga nada', () => {
  const g = adm({ ramos: RAMOS, historico: ['s1'], sim: true }); assert.throws(() => g.ctx.limparCopias(), /Nada foi apagado/); assert.equal(g.ramos.length, RAMOS.length);
});

test('menu 19: a trava recusa o site, o manual, a main e os backups de segurança', () => {
  const g = adm({ ramos: RAMOS });
  for (const r of RAMOS.slice(0, 8)) assert.throws(() => g.ctx.apagarRamo_(r.nome), /Trava/, r.nome);
  assert.equal(gs.match(/gh_\('DELETE'/g)!.length, 1, 'um único lugar apaga');
});

// 28/12 à tarde: de 150 passou para 40 por vez, de propósito (blindagem depois que a Cloudflare perdeu a ligação com o GitHub).
test('menu 19: muitas cópias saem de 40 em 40; erro no meio para e avisa', () => {
  const r = [RAMOS[0], ...muitos(200, (i) => ({ nome: `fix-n${i}-20261205`, sha: 's1' }))];
  const g = adm({ ramos: r, sim: true }); g.ctx.limparCopias(); assert.equal(g.ramos.length, 161); assert.match(g.avisos[0], /Ainda dá para tirar 160/);
  const h = adm({ ramos: r, sim: true, falha: /delete .*n3-/ }); h.ctx.limparCopias(); assert.equal(h.ramos.length, 198); assert.match(h.avisos[0], /Parou no meio/);
});
