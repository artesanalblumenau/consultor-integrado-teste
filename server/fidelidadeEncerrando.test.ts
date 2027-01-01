// Encerrar a fidelidade sem prejudicar quem já está no meio (Luciano 01/01/2027).
// "É como se tivesse uma caixinha": encerrou → ninguém novo entra; quem já estava vai até fechar 10 e a sobra morre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const codigo = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8');

/** Google de mentira: abas são tabelas; o teste controla o dia de hoje. */
function google(hoje: string) {
  const abas: Record<string, any[][]> = {};
  const relogio = { hoje };
  const caixas: Record<string, string[]> = {};
  const folha = (nome: string): any => {
    const t = () => abas[nome];
    const por = (l: number, c: number, v: any) => { while (t().length < l) t().push([]); t()[l - 1][c - 1] = typeof v === 'string' ? v.replace(/^'/, '') : v; };
    const faixa = (l: number, c: number, nl = 1, nc = 1): any => {
      const ler = () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, k) => String(t()[l - 1 + i]?.[c - 1 + k] ?? '')));
      const f: any = new Proxy({}, { get: (_x, k) => {
        if (k === 'getDisplayValue' || k === 'getValue') return () => ler()[0][0];
        if (k === 'getDisplayValues' || k === 'getValues') return ler;
        if (k === 'getRow') return () => l;
        if (k === 'getColumn') return () => c;
        if (k === 'getSheet') return () => folha(nome);
        if (k === 'setValue' || k === 'setFormula') return (v: any) => { por(l, c, v); return f; };
        if (k === 'setDataValidation') return (r: any) => { caixas[`${nome}!${l},${c}`] = r; return f; };
        if (k === 'setValues') return (m: any[][]) => {
          assert.ok(m.length === nl && m.every((r) => r.length === nc), `setValues do tamanho errado em ${nome}`);
          m.forEach((r, i) => r.forEach((v, k2) => por(l + i, c + k2, v))); return f;
        };
        return () => f;
      } });
      return f;
    };
    return {
      getName: () => nome,
      getRange: (a: any, c?: number, nl?: number, nc?: number) => typeof a === 'string' ? faixa(+a.replace(/^[A-Z]+(\d+).*/, '$1'), a.charCodeAt(0) - 64) : faixa(a, c!, nl, nc),
      getLastRow: () => t().length, clear: () => { abas[nome] = []; }, clearContents: () => { abas[nome] = []; },
      appendRow: (r: any[]) => { const l = t().length + 1; r.forEach((v, i) => por(l, i + 1, v)); }, setColumnWidth() {}, setFrozenRows() {},
    };
  };
  const planilha: any = {
    getSheetByName: (n: string) => (abas[n] ? folha(n) : null), getSheets: () => Object.keys(abas),
    insertSheet: (n: string) => { abas[n] = []; return folha(n); }, getActiveSheet: () => null, setActiveSheet() {},
  };
  const cadeia: any = new Proxy({}, { get: () => () => cadeia });
  const validacao = () => { let lista: string[] = []; const v: any = { requireValueInList: (l: string[]) => { lista = [...l]; return v; }, setAllowInvalid: () => v, build: () => lista }; return v; };
  const ctx: any = {
    SpreadsheetApp: { getActiveSpreadsheet: () => planilha, getUi: () => cadeia, newDataValidation: validacao },
    Utilities: { formatDate: (_d: any, _f: string, m: string) => m === 'yyyy-MM-dd' ? relogio.hoje : relogio.hoje.split('-').reverse().join('/') + ' 09:00' },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: (s: string) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) },
    MailApp: { sendEmail() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) }, Logger: { log() {} },
  };
  vm.createContext(ctx); vm.runInContext(codigo, ctx);
  const vendas: any[][] = [];
  const salvar = (): string[] => ctx.doPost({ postData: { contents: '\n' + vendas.map(([n, q, d, s = 'Pago'], i) =>
    [i + 2, q, 'Perfume Feminino', 60, `4799999000${n}`, s, d, NOMES[n]].join('\t')).join('\n') } }).s.split('\n');
  const comprar = (n: number, q: number, d: string, s?: string) => { relogio.hoje = d; vendas.push([n, q, d, s]); return salvar(); };
  const b2 = (v: string, dia = relogio.hoje) => { relogio.hoje = dia; abas.Config[1][1] = v; ctx.onEdit({ range: folha('Config').getRange(2, 2) }); return salvar(); };
  const site = (n: number) => JSON.parse(ctx.doGet({ parameter: { numero: `4799999000${n}` } }).s);
  const status = () => JSON.parse(ctx.doGet({ parameter: { status: '1' } }).s);
  return { ctx, abas, relogio, caixas, vendas, salvar, comprar, b2, site, status, saldos: () => abas.Saldos.slice(1).map((l) => [l[0], l[1], l[2], l[5]]) };
}
const NOMES = ['', 'Maria', 'João', 'Ana', 'Pedro', 'Bia'];
const [MARIA, JOAO, ANA, PEDRO, BIA] = [1, 2, 3, 4, 5];
const para = (r: string[], tipo: string) => r.filter((l) => l.startsWith(tipo + '\t')).map((l) => Number(l.split('\t')[1].slice(-1)));

/** O exemplo que o Luciano aprovou: encerra em 01/07/2027 com Maria 7, João 8 e Ana 5. */
function exemplo() {
  const g = google('2027-02-01');
  g.comprar(MARIA, 7, '2027-02-01'); g.abas.Config[1][1] = 'ATIVO';
  g.comprar(JOAO, 8, '2027-03-15'); g.comprar(ANA, 5, '2027-04-10');
  g.b2('ENCERRANDO', '2027-07-01');
  return g;
}

test('encerrando: a data é anotada sozinha, some do menu (ativo false) e quem participa continua vendo o saldo', () => {
  const g = exemplo();
  assert.equal(g.abas.Config[7][0], '01/07/2027');
  assert.deepEqual(g.status(), { ok: true, ativo: false, inicio: null, encerrando: true });
  const m = g.site(MARIA);
  assert.deepEqual([m.encontrado, m.encerrando, m.progresso, m.proximoVencimento.data, m.nome], [true, true, 7, '2028-02-01', 'Maria']);
  g.relogio.hoje = '2027-07-20'; g.salvar();
  assert.deepEqual(g.saldos().map((l) => [l[1], l[3]]), [[8, 'Sim, até fechar 10'], [7, 'Sim, até fechar 10'], [5, 'Sim, até fechar 10']]);
  assert.equal(g.abas.Config.filter((l) => l?.[0] === '01/07/2027').length, 1, 'salvar de novo não repete a data');
});

test('encerrando: Maria (7) fecha 10, ganha o brinde com a mensagem e acaba ali', () => {
  const g = exemplo();
  assert.deepEqual(para(g.comprar(MARIA, 3, '2027-08-05'), 'BRINDE'), [MARIA]);
  const m = g.site(MARIA);
  assert.deepEqual([m.brindesDisponiveis, m.progresso, m.proximoVencimento], [1, 0, null]);
  g.comprar(MARIA, 4, '2027-08-20');
  assert.equal(g.site(MARIA).progresso, 0, 'não começa outra contagem');
  assert.equal(g.saldos().find((l) => String(l[0]).endsWith('0001'))![3], 'Terminou (falta retirar o brinde)');
  g.comprar(MARIA, 1, '2027-08-21', 'Brinde');
  assert.deepEqual(g.site(MARIA), { ok: true, encontrado: false, encerrando: true }, 'retirou: terminou');
  assert.ok(!g.saldos().some((l) => String(l[0]).endsWith('0001')));
});

test('encerrando: João (8) compra 4, ganha 1 e a sobra morre; compra enorme também dá só 1', () => {
  const g = exemplo();
  g.comprar(JOAO, 4, '2027-08-05');
  assert.deepEqual([g.site(JOAO).brindesDisponiveis, g.site(JOAO).progresso], [1, 0]);
  assert.ok(g.abas['Histórico'].some((l) => l[2] === 'Programa encerrado: a sobra (2) não conta'));
  g.comprar(ANA, 25, '2027-08-06');
  assert.deepEqual([g.site(ANA).brindesDisponiveis, g.site(ANA).progresso], [1, 0]);
});

test('encerrando: Ana não completa no ano dela → a contagem morre e a próxima compra não abre outro ano', () => {
  const g = exemplo();
  g.relogio.hoje = '2028-04-10'; g.salvar();
  assert.equal(g.site(ANA).progresso, 5, 'o último dia ainda vale');
  g.comprar(ANA, 2, '2028-04-11');
  assert.deepEqual(g.site(ANA), { ok: true, encontrado: false, encerrando: true });
});

test('encerrando: cliente novo (Pedro) não entra, não recebe boas-vindas e não aparece na Saldos; no último dia ainda entra', () => {
  const g = exemplo();
  assert.deepEqual(para(g.comprar(BIA, 1, '2027-07-01'), 'BOASVINDAS'), [JOAO, ANA, BIA]);
  assert.deepEqual(para(g.comprar(PEDRO, 9, '2027-07-10'), 'BOASVINDAS'), [JOAO, ANA, BIA]);
  assert.deepEqual(g.site(PEDRO), { ok: true, encontrado: false, encerrando: true });
  assert.ok(!g.saldos().some((l) => String(l[0]).endsWith('0004')));
});

test('encerrando: quem tinha acabado de fechar os 10 certinhos já terminou; quem tinha sobra de antes continua', () => {
  const g = google('2027-02-01');
  g.comprar(MARIA, 10, '2027-02-01'); g.abas.Config[1][1] = 'ATIVO'; g.comprar(JOAO, 12, '2027-02-02');
  g.b2('ENCERRANDO', '2027-07-01');
  g.comprar(MARIA, 3, '2027-07-05'); g.comprar(JOAO, 3, '2027-07-05');
  assert.deepEqual([g.site(MARIA).brindesDisponiveis, g.site(MARIA).progresso], [1, 0]);
  assert.deepEqual([g.site(JOAO).brindesDisponiveis, g.site(JOAO).progresso], [1, 5]);
});

test('voltou o programa: quem estava no meio segue, o resto começa do zero e nada do período fechado entra', () => {
  const g = exemplo();
  g.comprar(JOAO, 4, '2027-08-05'); g.comprar(PEDRO, 6, '2027-08-10');
  g.b2('ATIVO', '2027-10-01');
  assert.deepEqual(g.abas.Config[7], ['01/07/2027', '01/10/2027']);
  assert.equal(g.site(MARIA).progresso, 7);
  assert.equal(g.site(JOAO).progresso, 0, 'a sobra não volta');
  assert.equal(g.site(PEDRO).encontrado, false);
  assert.deepEqual(para(g.comprar(PEDRO, 1, '2027-10-02'), 'BOASVINDAS'), [JOAO, ANA, PEDRO]);
  assert.deepEqual([g.site(PEDRO).progresso, g.site(PEDRO).proximoVencimento.data], [1, '2028-10-02']);
  g.comprar(JOAO, 2, '2027-10-03');
  assert.deepEqual([g.site(JOAO).progresso, g.site(JOAO).proximoVencimento.data], [2, '2028-10-03'], 'ano novo, do zero');
  g.comprar(MARIA, 5, '2027-10-04');
  assert.deepEqual([g.site(MARIA).brindesDisponiveis, g.site(MARIA).progresso], [1, 2], 'com o programa no ar a sobra volta a valer');
  // Encerrar pela 2ª vez não apaga a 1ª.
  g.b2('ENCERRANDO', '2027-12-01');
  assert.deepEqual([g.abas.Config[7], g.abas.Config[8][0]], [['01/07/2027', '01/10/2027'], '01/12/2027']);
  assert.deepEqual([g.site(JOAO).progresso, g.site(PEDRO).progresso], [2, 1]);
});

test('encerrou por engano e voltou no mesmo dia: a linha some e ninguém perde nada', () => {
  const g = exemplo();
  g.b2('ATIVO');
  assert.deepEqual(g.abas.Config[7], ['', '']);
  g.comprar(JOAO, 4, '2027-08-05');
  assert.deepEqual([g.site(JOAO).brindesDisponiveis, g.site(JOAO).progresso, g.site(JOAO).encerrando], [1, 2, undefined]);
});

test('encerrando → DESATIVADO: a consulta fecha, mas a data guardada continua valendo na conta', () => {
  const g = exemplo();
  g.b2('DESATIVADO', '2028-08-01');
  assert.deepEqual(g.site(MARIA), { ok: false, erro: 'desativado' });
  assert.deepEqual(g.status(), { ok: true, ativo: false, inicio: null });
  assert.equal(g.abas.Config[7][0], '01/07/2027');
});

test('sem encerramento nada muda: DESATIVADO continua DESATIVADO, sem linhas novas na Config; a B2 ganha a 3ª opção e B3/B4 não', () => {
  const g = google('2027-01-01');
  g.comprar(MARIA, 12, '2027-01-01');
  assert.equal(g.abas.Config[1][1], 'DESATIVADO');
  assert.equal(g.abas.Config.length, 4);
  assert.deepEqual(g.caixas['Config!2,2'], ['ATIVO', 'ENCERRANDO', 'DESATIVADO']);
  for (const c of ['3,2', '4,2']) assert.deepEqual(g.caixas[`Config!${c}`], ['ATIVO', 'DESATIVADO']);
  assert.deepEqual(g.saldos(), [['(47) 99999-0001', 2, 1, 'Sim']]);
  g.abas.Config[1][0] = 'Fidelidade no site (ATIVO ou DESATIVADO)'; g.ctx.onOpen(); // só abrir a planilha já arruma
  assert.match(g.abas.Config[1][0], /ENCERRANDO/);
  assert.equal(g.abas.Config[1][1], 'DESATIVADO');
});
