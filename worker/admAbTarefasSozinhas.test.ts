import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 31/12: "botou na planilha, já atualiza sozinho. Sempre tem que ir lá atualizar, às vezes eu vou esquecer."
// Google e GitHub DE MENTIRA.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
type T = { n: number; tarefa: string; quem?: string; quando?: string; situacao: string; data?: string };
const LISTA = (): T[] => [
  { n: 1, tarefa: 'Antiga', quem: '', quando: '', situacao: 'feito', data: '20/12/2026' },
  { n: 7, tarefa: 'Medir a caixa', quem: 'Luciano', quando: 'janeiro', situacao: 'falta', data: '' },
];
function ambiente(o: { lista?: T[]; conflitos?: number; fora?: boolean; gatilhos?: string[]; aoGravar?: () => void; aoLerCommit?: () => void } = {}) {
  const git = { tarefas: o.lista ?? LISTA(), sha: 1, gravacoes: 0 }; let conflitos = o.conflitos ?? 0;
  const celulas: string[][] = [], fundo: Record<string, string | null> = {}, avisos: string[] = [], toasts: string[] = [], gatilhos = [...(o.gatilhos ?? [])], ramos: string[] = [];
  let desenhos = 0, travado = false;
  const cel = (l: number, c: number) => celulas[l - 1]?.[c - 1] ?? '';
  const por = (l: number, c: number, v: unknown) => { while (celulas.length < l) celulas.push([]); while (celulas[l - 1].length < c) celulas[l - 1].push(''); celulas[l - 1][c - 1] = String(v ?? ''); };
  const faixa = (l: number, c: number, nl = 1, nc = 1): any => {
    const f: any = new Proxy({}, { get: (_t, k) => {
      if (k === 'getDisplayValues') return () => Array.from({ length: nl }, (_x, i) => Array.from({ length: nc }, (_y, j) => cel(l + i, c + j)));
      if (k === 'getDisplayValue') return () => cel(l, c);
      if (k === 'setValue') return (v: unknown) => { por(l, c, v); return f; };
      if (k === 'setValues') return (v: unknown[][]) => { v.forEach((x, i) => x.forEach((y, j) => por(l + i, c + j, y))); return f; };
      if (k === 'setBackground') return (v: string | null) => { for (let i = 0; i < nl; i++) fundo[l + i] = v; return f; };
      if (k === 'getSheet') return () => aba; if (k === 'getRow') return () => l; if (k === 'getColumn') return () => c; if (k === 'getNumRows') return () => nl; if (k === 'getNumColumns') return () => nc;
      return () => f;
    } });
    return f;
  };
  const aba: any = new Proxy({}, { get: (_t, k) => {
    if (k === 'getName') return () => 'Tarefas'; if (k === 'clear') return () => { desenhos++; celulas.length = 0; };
    if (k === 'getLastRow') return () => { let n = celulas.length; while (n && !celulas[n - 1].some((x) => x)) n--; return n; };
    if (k === 'getMaxRows') return () => 1000; if (k === 'getMaxColumns') return () => 26; if (k === 'getRange') return faixa; return () => aba;
  } });
  const ss = { toast: (t: string) => toasts.push(t), getSheetByName: () => aba, setActiveSheet() {} };
  const validacao: any = { requireValueInList: () => validacao, setAllowInvalid: () => validacao, build: () => ({}) };
  const ctx: any = {
    SpreadsheetApp: { getActive: () => ss, getUi: () => ({ alert: (t: string) => avisos.push(t) }), newDataValidation: () => validacao },
    Utilities: { formatDate: (_d: Date, _f: string, p: string) => (p === 'dd/MM/yyyy' ? '31/12/2026' : 'agora'), sleep() {}, Charset: { UTF_8: 'u' }, base64Encode: (t: string) => Buffer.from(t).toString('base64'), base64Decode: (t: string) => Buffer.from(t, 'base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString('utf8') }) },
    LockService: { getDocumentLock: () => ({ tryLock: () => (travado ? false : (travado = true)), releaseLock: () => { travado = false; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'chave' }) },
    ScriptApp: { getProjectTriggers: () => gatilhos.map((g) => ({ getHandlerFunction: () => g })), newTrigger: (f: string) => ({ forSpreadsheet: () => ({ onOpen: () => ({ create: () => gatilhos.push(f) }), onEdit: () => ({ create: () => gatilhos.push(f) }) }) }) },
    UrlFetchApp: { fetch: (u: string, op: any) => {
      const resp = (c: number, x: unknown) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(x) });
      if (o.fora) return resp(500, {});
      if (u.includes('/commits/')) { o.aoLerCommit?.(); return resp(200, { commit: { message: 'BACKUP DE SEGURANCA OK' } }); }
      if (op.method === 'put') {
        const p = JSON.parse(op.payload); ramos.push(p.branch);
        if (conflitos-- > 0) { git.tarefas.push({ n: 50, tarefa: 'Do Claude no meio', situacao: 'falta' }); git.sha++; return resp(409, {}); }
        if (p.sha !== git.sha) return resp(409, {});
        git.tarefas = JSON.parse(Buffer.from(p.content, 'base64').toString('utf8')).tarefas; git.sha++; git.gravacoes++; o.aoGravar?.(); return resp(200, {});
      }
      return resp(200, { sha: git.sha, content: Buffer.from(JSON.stringify({ tarefas: git.tarefas })).toString('base64') });
    } },
  };
  vm.createContext(ctx); vm.runInContext(gs + '\nhistorico_ = function(){}; aba_ = function(){ return __aba; };', Object.assign(ctx, { __aba: aba }));
  return { ctx, git, cel, por, fundo, avisos, toasts, gatilhos, ramos, desenhos: () => desenhos, travado: () => travado, mudar: (l: number, c: number, v: string) => { por(l, c, v); ctx.tarefasAoMudar({ range: faixa(l, c) }); }, faixa, aba, tarefa: (n: number) => git.tarefas.find((t) => t.n === n) };
}

test('tarefas sozinhas: o menu 6 liga os dois gatilhos uma vez só', () => {
  const a = ambiente({ gatilhos: ['copiaSemanalPefumes'] });
  a.ctx.atualizarTarefas(); assert.deepEqual(a.gatilhos, ['copiaSemanalPefumes', 'tarefasAoAbrir', 'tarefasAoMudar']); assert.match(a.avisos[0], /se atualiza sozinha/);
  a.ctx.atualizarTarefas(); assert.equal(a.gatilhos.length, 3); assert.doesNotMatch(a.avisos[1], /sozinha/);
  assert.equal(a.cel(3, 1), '7'); assert.match(a.cel(1, 1), /^Faltam 1 tarefa/);
});

test('tarefas sozinhas: escreveu uma tarefa nova → ganha número e grava, sem redesenhar a aba embaixo dele', () => {
  const a = ambiente(); a.ctx.atualizarTarefas(); const d = a.desenhos();
  a.mudar(9, 2, 'Trocar a foto do banner');
  assert.equal(a.tarefa(8)?.tarefa, 'Trocar a foto do banner'); assert.equal(a.tarefa(8)?.situacao, 'falta');
  assert.equal(a.cel(9, 1), '8'); assert.equal(a.cel(9, 5), '⏳ Falta'); assert.equal(a.cel(9, 7), 'falta'); assert.match(a.cel(1, 1), /^Faltam 2/); assert.equal(a.desenhos(), d);
  a.mudar(9, 3, 'Luciano'); a.mudar(9, 4, 'amanhã'); assert.equal(a.tarefa(8)?.quem, 'Luciano'); assert.equal(a.tarefa(8)?.quando, 'amanhã');
  a.mudar(9, 2, 'Trocar a foto do banner 3'); assert.equal(a.tarefa(8)?.tarefa, 'Trocar a foto do banner 3'); assert.equal(a.git.tarefas.length, 3);
  a.mudar(9, 2, ''); assert.equal(a.tarefa(8)?.tarefa, 'Trocar a foto do banner 3', 'apagar o texto não apaga a tarefa');
  assert.deepEqual([...new Set(a.ramos)], ['tarefas']); assert.equal(a.travado(), false);
});

test('tarefas sozinhas: marcou Feito → grava com a data, fica verde e a conta diminui; dá para voltar', () => {
  const a = ambiente(); a.ctx.atualizarTarefas();
  a.mudar(3, 5, '✅ Feito'); assert.deepEqual([a.tarefa(7)?.situacao, a.tarefa(7)?.data], ['feito', '31/12/2026']); assert.equal(a.cel(3, 6), '31/12/2026'); assert.equal(a.fundo[3], '#d9ead3'); assert.match(a.cel(1, 1), /^Faltam 0/);
  a.mudar(3, 5, '⏳ Falta'); assert.deepEqual([a.tarefa(7)?.situacao, a.tarefa(7)?.data], ['falta', '']); assert.equal(a.fundo[3], null);
});

test('tarefas sozinhas: abrir a planilha traz o que o Claude mudou; sem novidade não redesenha', () => {
  const a = ambiente(); a.ctx.atualizarTarefas(); const d = a.desenhos();
  a.ctx.tarefasAoAbrir(); assert.equal(a.desenhos(), d);
  a.git.tarefas.push({ n: 8, tarefa: 'Do Claude', situacao: 'falta' }); a.git.sha++;
  a.ctx.tarefasAoAbrir(); assert.equal(a.desenhos(), d + 1); assert.equal(a.cel(4, 2), 'Do Claude'); assert.equal(a.git.gravacoes, 0);
});

test('tarefas sozinhas: começou a escrever enquanto a planilha abria → nada é apagado', () => {
  let escrever = () => {}; const a = ambiente({ aoLerCommit: () => escrever() }); a.ctx.atualizarTarefas(); const d = a.desenhos();
  a.git.tarefas.push({ n: 8, tarefa: 'Do Claude', situacao: 'falta' }); escrever = () => a.por(9, 2, 'Escrevendo agora');
  a.ctx.tarefasAoAbrir(); assert.equal(a.desenhos(), d); assert.equal(a.cel(9, 2), 'Escrevendo agora');
});

test('tarefas sozinhas: gravação do Claude no meio → tenta de novo e não perde nenhuma das duas', () => {
  const a = ambiente(); a.ctx.atualizarTarefas(); const b = ambiente({ conflitos: 1 }); b.ctx.atualizarTarefas();
  b.mudar(9, 2, 'Minha'); assert.ok(b.git.tarefas.some((t) => t.tarefa === 'Do Claude no meio')); assert.ok(b.git.tarefas.some((t) => t.tarefa === 'Minha')); assert.equal(new Set(b.git.tarefas.map((t) => t.n)).size, b.git.tarefas.length);
});

test('tarefas sozinhas: linha que ficou sem o número não vira tarefa repetida', () => {
  const a = ambiente(); a.ctx.atualizarTarefas(); a.mudar(9, 2, 'Só uma vez'); a.por(9, 1, ''); a.ctx.tarefasAoAbrir();
  assert.equal(a.git.tarefas.filter((t) => t.tarefa === 'Só uma vez').length, 1);
});

test('tarefas sozinhas: GitHub fora → avisa, não apaga nada, e outra aba ou o título não fazem nada', () => {
  const a = ambiente({ fora: true }); a.por(3, 2, 'Sem internet'); a.ctx.tarefasAoMudar({ range: a.faixa(3, 2) });
  assert.match(a.toasts[0], /menu 6/); assert.equal(a.cel(3, 2), 'Sem internet'); a.ctx.tarefasAoAbrir(); assert.equal(a.desenhos(), 0); assert.equal(a.travado(), false);
  const b = ambiente(); b.mudar(1, 1, 'x'); b.mudar(2, 2, 'x'); b.mudar(3, 6, 'x'); assert.equal(b.git.gravacoes, 0);
  b.ctx.tarefasAoMudar({ range: new Proxy({}, { get: () => () => ({ getName: () => 'Início' }) }) }); b.ctx.tarefasAoMudar(undefined); assert.equal(b.git.gravacoes, 0);
});
