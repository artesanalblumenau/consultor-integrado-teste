import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 31/12: no painel, dar baixa numa tarefa e anotar outra "sem eu ter que abrir a planilha". GitHub e planilha DE MENTIRA.
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const adm = ler('administrativo/adm-ab.gs'), painel = ler('administrativo/painel.gs');
function rodar(o: { ativo?: string; ocupado?: boolean; abaFalha?: boolean } = {}) {
  const estado = { tarefas: [{ n: 7, tarefa: 'Medir a caixa', situacao: 'falta', data: '' }, { n: 9, tarefa: 'Pronta', situacao: 'feito', data: '20/12/2026' }] as any[], gravou: 0, aba: 0, preso: false };
  const ctx: any = {
    Session: { getActiveUser: () => ({ getEmail: () => o.ativo ?? 'loja@x.com' }), getEffectiveUser: () => ({ getEmail: () => 'loja@x.com' }) },
    Utilities: { formatDate: () => '31/12/2026', sleep() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !o.ocupado && (estado.preso = true), releaseLock: () => { estado.preso = false; } }) }, // num App da Web o getDocumentLock não existe
    __ler: () => ({ sha: 1, dados: JSON.parse(JSON.stringify({ tarefas: estado.tarefas })) }), __gravar: (d: any) => { estado.gravou++; estado.tarefas = JSON.parse(JSON.stringify(d.tarefas)); },
    __aba: () => { estado.aba++; if (o.abaFalha) throw new Error('planilha fora'); },
  };
  vm.createContext(ctx); vm.runInContext(adm + '\n' + painel + '\nlerTarefas_ = __ler; gravarTarefas_ = __gravar; sincronizarTarefas_ = __aba;', ctx);
  return { ctx, estado, t: (n: number) => estado.tarefas.find((x) => x.n === n) };
}

test('painel: "Já resolvi" dá baixa com a data de hoje e atualiza a aba da planilha', () => {
  const r = rodar(); assert.equal(r.ctx.painelTarefa('resolver', 7), 'Tarefa 7 resolvida.');
  assert.deepEqual([r.t(7).situacao, r.t(7).data], ['feito', '31/12/2026']); assert.equal(r.estado.aba, 1); assert.equal(r.estado.preso, false);
  r.ctx.painelTarefa('resolver', 7); assert.equal(r.estado.gravou, 1, 'tocar duas vezes não grava de novo');
  r.ctx.painelTarefa('resolver', 9); assert.equal(r.t(9).data, '20/12/2026'); assert.throws(() => r.ctx.painelTarefa('resolver', 99), /Não achei/);
});

test('painel: anotar cria a tarefa com o próximo número; repetida ou vazia não entra', () => {
  const r = rodar(); assert.equal(r.ctx.painelTarefa('anotar', '  Trocar a foto   do banner \n'), 'Guardada: tarefa 10.');
  assert.deepEqual(r.t(10), { n: 10, tarefa: 'Trocar a foto do banner', quem: 'Luciano', quando: '', situacao: 'falta', data: '' });
  assert.equal(r.ctx.painelTarefa('anotar', 'Trocar a foto do banner'), 'Guardada: tarefa 10.'); assert.equal(r.estado.tarefas.length, 3);
  assert.throws(() => r.ctx.painelTarefa('anotar', '  '), /Escreva a tarefa/); assert.throws(() => r.ctx.painelTarefa('anotar', 'x'.repeat(601)), /comprido/); assert.equal(r.estado.tarefas.length, 3);
});

test('painel: outra conta não grava nada; ação desconhecida e gravação em andamento avisam', () => {
  const x = rodar({ ativo: 'outra@x.com' }); assert.throws(() => x.ctx.painelTarefa('resolver', 7), /só abre com a conta/); assert.equal(x.estado.gravou, 0);
  assert.throws(() => rodar().ctx.painelTarefa('apagar', 7), /desconhecida/); assert.throws(() => rodar({ ocupado: true }).ctx.painelTarefa('resolver', 7), /Ainda estou gravando/);
  const f = rodar({ abaFalha: true }); assert.equal(f.ctx.painelTarefa('resolver', 7), 'Tarefa 7 resolvida.'); assert.equal(f.t(7).situacao, 'feito');
});

test('painel: plano B liga e desliga a mesma chave do menu 20; já estando assim, outra conta ou valor estranho não grava', () => {
  const r = rodar(), gravou: any[] = []; let ligado = false;
  r.ctx.planoBGravado_ = () => ({ ligado, sha: 'abc' }); r.ctx.gravarPlanoB_ = (l: boolean, sha: string) => { gravou.push([l, sha]); ligado = l; };
  assert.match(r.ctx.painelPlanoB(true), /LIGADO/); assert.match(r.ctx.painelPlanoB(true), /já estava LIGADO/); assert.match(r.ctx.painelPlanoB(false), /DESLIGADO/);
  assert.deepEqual(gravou, [[true, 'abc'], [false, 'abc']]); assert.equal(r.estado.preso, false);
  assert.throws(() => r.ctx.painelPlanoB('sim'), /desconhecida/); assert.throws(() => r.ctx.painelPlanoB(undefined), /desconhecida/);
  const x = rodar({ ativo: 'outra@x.com' }); x.ctx.planoBGravado_ = r.ctx.planoBGravado_; x.ctx.gravarPlanoB_ = r.ctx.gravarPlanoB_;
  assert.throws(() => x.ctx.painelPlanoB(true), /só abre com a conta/); assert.equal(gravou.length, 2);
  assert.match(painel, /Ligar agora, para TODOS os clientes\?/);
});

test('painel: o backup é o do menu 1, só da versão que está no ar e que ele viu na tela', () => {
  const H = 3600000, nova = (o: { msg?: string; noAr?: string; ha?: number; semVersao?: boolean; falha?: boolean; ativo?: string } = {}) => {
    const r = rodar({ ativo: o.ativo }), fez: string[] = [], topo = { sha: 'a'.repeat(40), commit: { message: o.msg ?? 'Plano B', committer: { date: new Date(Date.now() - (o.ha ?? H)).toISOString() } } };
    r.ctx.gh_ = (m: string, c: string) => { assert.equal(m, 'GET'); return topo; };
    r.ctx.versaoNoAr_ = () => (o.semVersao ? '' : o.noAr ?? topo.sha);
    r.ctx.marcaSemMudanca_ = (b: string, m: string) => { fez.push(b, m); return 'b'.repeat(40); };
    r.ctx.criarBackup_ = (n: string, sha: string) => { if (o.falha) throw new Error('x'); fez.push(n, sha); };
    return { r, fez, ir: (sha = topo.sha) => r.ctx.painelBackup(sha) };
  };
  const ok = nova(); assert.match(ok.ir(), /^Backup de segurança feito/);
  assert.equal(ok.fez[0], 'consultor-integrado-teste'); assert.match(ok.fez[1], /^BACKUP DE SEGURANCA OK - .* - versao conferida pelo Luciano$/); assert.match(ok.fez[2], /^backup-seguranca-ok-/); assert.equal(ok.fez[3], 'b'.repeat(40)); assert.equal(ok.r.estado.preso, false);
  const naoFaz = (x: ReturnType<typeof nova>, erro: RegExp, sha?: string) => { assert.throws(() => x.ir(sha), erro); assert.deepEqual(x.fez, []); assert.equal(x.r.estado.preso, false); };
  naoFaz(nova(), /mudou depois/, 'c'.repeat(40)); naoFaz(nova(), /mudou depois/, '');
  naoFaz(nova({ noAr: 'd'.repeat(40), ha: 60000 }), /ainda está entrando/); naoFaz(nova({ noAr: 'd'.repeat(40) }), /não entrou no site/); naoFaz(nova({ semVersao: true }), /Não consegui conferir/);
  naoFaz(nova({ ativo: 'outra@x.com' }), /só abre com a conta/);
  const ja = nova({ msg: 'BACKUP DE SEGURANCA OK - 01/01' }); assert.match(ja.ir(), /já tem backup/); assert.deepEqual(ja.fez, []);
  assert.throws(() => nova({ falha: true }).ir(), /pela metade/);
});

test('painel: tarefas, chave do plano B e backup de segurança são as ÚNICAS coisas que ele grava', () => {
  for (const f of ['marcaSemMudanca_', 'criarBackup_']) assert.equal(painel.split(f + '(').length - 1, 1, f);
  assert.equal((painel.match(/gravarPlanoB_\(/g) ?? []).length, 1);
  assert.equal((painel.match(/gravarMudancas_\(/g) ?? []).length, 1); assert.doesNotMatch(painel, /gravarTarefas_\(|gravarEnvio|gravarIA_|corrigirNaPefumes_|gh_\('(PUT|POST|PATCH|DELETE)/);
  const tela = painel.slice(painel.indexOf('const PAINEL_TELA')); assert.doesNotMatch(tela, /innerHTML/); assert.equal(tela.includes('\\'), false);
});
