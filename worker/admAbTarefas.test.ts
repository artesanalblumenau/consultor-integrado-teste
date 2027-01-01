import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 19/12: "estamos correndo atrás do rabo e a lista nunca diminui". A lista de tarefas passa a morar
// em tarefas/tarefas.json (ramo "tarefas", que não publica o site) e a ADM AB (menu 6) grava o que ele marca
// e mostra o que falta em cima e o feito em verde embaixo.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(gs + '\nthis.mesclar = mesclarTarefas_; this.montar = montarTabelaTarefas_; this.SIT = SITUACOES; this.BT = BRANCH_TAREFAS; this.BS = BRANCH_SITE; this.BP = BRANCHES_PERMITIDAS; this.ARQ = ARQUIVO_TAREFAS;', ctx);
type T = { n: number; tarefa: string; quem: string; quando: string; situacao: string; data: string };
type D = { tarefas: T[] };
// O código roda dentro do vm: copiar o resultado para comparar com deepEqual.
const copia = <X>(x: X): X => JSON.parse(JSON.stringify(x));
const mesclar = (d: D, l: string[][], hoje: string) => copia((ctx.mesclar as (d: D, l: string[][], h: string) => { dados: D; mudancas: string[] })(d, l, hoje));
const montar = (d: D, b: boolean) => copia((ctx.montar as (d: D, b: boolean) => { linhas: unknown[][]; faltam: number; primeiroFeito: number })(d, b));

const base = (): D => ({
  tarefas: [
    { n: 8, tarefa: 'Trocar endereço do catálogo', quem: 'Claude', quando: 'Dia calmo', situacao: 'falta', data: '' },
    { n: 31, tarefa: 'Medir caixas', quem: 'Luciano', quando: '', situacao: 'falta', data: '' },
    { n: 120, tarefa: 'Temas por planilha', quem: 'Luciano decide', quando: '', situacao: 'ideia', data: '' },
    { n: 70, tarefa: 'Frete no carrinho', quem: '', quando: '', situacao: 'feito', data: '18/12/2026' },
    { n: 99, tarefa: 'WhatsApp no padrão', quem: '', quando: '', situacao: 'feito', data: '15/12/2026' },
    { n: 30, tarefa: 'Fidelidade B1/B2', quem: 'Luciano', quando: '', situacao: 'tirada', data: '19/12/2026' },
  ],
});

// O arquivo mora só no ramo "tarefas" (não publica o site); lá este teste confere o arquivo.
const ARQ_LISTA = new URL('../tarefas/tarefas.json', import.meta.url);
test('Tarefas: o arquivo da lista (ramo tarefas) é JSON válido e cada número aparece uma vez só', { skip: !fs.existsSync(ARQ_LISTA) && 'só no ramo tarefas' }, () => {
  const doc = JSON.parse(fs.readFileSync(ARQ_LISTA, 'utf8')) as D;
  const ns = doc.tarefas.map((t) => t.n);
  assert.equal(new Set(ns).size, ns.length);
  const validas = Object.keys(ctx.SIT as object);
  for (const t of doc.tarefas) assert.ok(validas.includes(t.situacao), `situação inválida no Nº ${t.n}`);
});

test('Tarefas: marcar Feito na aba grava feito com a data de hoje e a lista diminui', () => {
  const r = mesclar(base(), [['31', 'Medir caixas', 'Luciano', '', '✅ Feito', '', 'falta']], '19/12/2026');
  const t = r.dados.tarefas.find((x) => x.n === 31)!;
  assert.equal(t.situacao, 'feito');
  assert.equal(t.data, '19/12/2026');
  assert.deepEqual(r.mudancas, ['Nº 31 → ✅ Feito']);
  assert.equal(montar(base(), false).faltam, 2);
  assert.equal(montar(r.dados, false).faltam, 1);
});

test('Tarefas: linha sem mudança não grava nada; o original não é alterado', () => {
  const orig = base();
  const r = mesclar(orig, [['8', 'Trocar endereço do catálogo', 'Claude', 'Dia calmo', '⏳ Falta', '', 'falta']], '19/12/2026');
  assert.deepEqual(r.mudancas, []);
  const r2 = mesclar(orig, [['8', 'x', '', '', '✅ Feito', '', 'falta']], '19/12/2026');
  assert.equal(r2.dados.tarefas[0].situacao, 'feito');
  assert.equal(orig.tarefas[0].situacao, 'falta');
});

test('Tarefas: tarefa nova escrita sem número ganha o próximo número e entra como Falta', () => {
  const r = mesclar(base(), [['', 'Trocar foto do banner 3', 'Luciano', 'Semana que vem', '', '']], '19/12/2026');
  const nova = r.dados.tarefas.find((t) => t.tarefa === 'Trocar foto do banner 3')!;
  assert.equal(nova.n, 121);
  assert.equal(nova.situacao, 'falta');
  assert.match(r.mudancas[0], /^nova Nº 121/);
});

test('Tarefas: ordem da aba = falta em cima, ideias, feito embaixo (mais novo primeiro); tiradas somem', () => {
  const t = montar(base(), false);
  assert.deepEqual(t.linhas.map((l) => l[0]), [8, 31, 120, 70, 99]);
  assert.equal(t.primeiroFeito, 3);
});

test('Tarefas: backup de segurança faltando aparece sozinho em cima e é ignorado ao gravar', () => {
  const t = montar(base(), true);
  assert.equal(t.linhas[0][0], 'auto');
  assert.equal(t.faltam, 3);
  assert.equal(montar(base(), false).linhas.some((l) => l[0] === 'auto'), false);
  assert.deepEqual(mesclar(base(), [['auto', 'Backup', '', '', '✅ Feito', '', 'falta']], '19/12/2026').mudancas, []);
});

test('Tarefas: só grava no ramo "tarefas", nunca no ramo que publica o site', () => {
  assert.equal(ctx.BT, 'tarefas');
  assert.equal(ctx.ARQ, 'tarefas/tarefas.json');
  assert.notEqual(ctx.BT, ctx.BS);
  assert.equal((ctx.BP as string[]).includes(ctx.BT as string), false);
  // Só quatro gravações de arquivo na ADM AB: a de tarefas (ramo fixo), a de imagens (menu 9, sempre pela trava do destino,
  // worker/admAbEnviarImagem.test.ts) e, desde 24/12 (menu 14, tarefa 156), a da IA, só no arquivo dela (worker/trocarIa.test.ts),
  // e, desde 01/01/2027 (menu 20, tarefa 167), a chave do plano B, também só no arquivo dela (worker/planoB.test.ts).
  const puts = gs.match(/gh_\('PUT'[^)]*/g) || [];
  assert.equal(puts.length, 4);
  assert.equal(puts.filter((p) => p.includes('ARQUIVO_PLANO_B')).length, 1);
  assert.match(gs, /const ARQUIVO_PLANO_B = 'administrativo\/vitrine\.json';/);
  assert.equal(puts.filter((p) => p.includes('ARQUIVO_IA')).length, 1);
  assert.match(gs, /const ARQUIVO_IA = 'administrativo\/ia\.json';/);
  assert.equal(puts.filter((p) => p.includes('ARQUIVO_TAREFAS')).length, 1);
  assert.match(gs, /function gravarEnvio\([^]*?prepararEnvio\(pedido\)[^]*?gh_\('PUT'/);
  assert.match(gs, /function prepararEnvio\([^]*?travaDoDestino_\(d\.caminho\)/);
  assert.match(gs, /branch: BRANCH_TAREFAS/);
});

test('Tarefas: aba antiga não desfaz o que o Claude marcou depois (achado do Luciano 19/12, tarefa 22)', () => {
  // A aba foi desenhada com a 8 em Falta; depois o Claude marcou a 8 como feita no arquivo.
  const d = base();
  d.tarefas[0].situacao = 'feito';
  d.tarefas[0].data = '19/12/2026';
  const r = mesclar(d, [['8', 'Trocar endereço do catálogo', 'Claude', 'Dia calmo', '⏳ Falta', '', 'falta']], '19/12/2026');
  assert.deepEqual(r.mudancas, []);
  assert.equal(r.dados.tarefas[0].situacao, 'feito');
  // Aba do formato antigo (sem a coluna G): nada é tratado como mudança
  const r2 = mesclar(d, [['8', 'Trocar endereço do catálogo', 'Claude', 'Dia calmo', '⏳ Falta', '']], '19/12/2026');
  assert.deepEqual(r2.mudancas, []);
  assert.equal(r2.dados.tarefas[0].situacao, 'feito');
});

test('Tarefas: a aba guarda na coluna G (escondida) a Situação como foi desenhada', () => {
  const t = montar(base(), true);
  for (const l of t.linhas) assert.equal(l.length, 7);
  assert.equal(t.linhas[0][6], 'falta');
  assert.equal(t.linhas.find((l) => l[0] === 70)![6], 'feito');
});
