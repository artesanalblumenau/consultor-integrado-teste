// Mensagem de quem completou 10 perfumes, com 30 dias corridos para retirar (Luciano 25/12/2026).
// O prazo conta do dia da mensagem; vencido NÃO some: a planilha avisa e o Luciano decide.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const codigo = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8');
const excel = fs.readFileSync(new URL('../fidelidade/fidelidade-excel.bas', import.meta.url), 'utf8');
const j = (v: any) => JSON.parse(JSON.stringify(v));

/** Google de mentira: abas são tabelas (linhas e colunas), com relógio que o teste controla. */
function google(hoje = '2026-12-25') {
  const abas: Record<string, any[][]> = {};
  const relogio = { hoje };
  const emails: string[] = [];
  const props: Record<string, string> = {};
  const folha = (nome: string): any => {
    const t = () => abas[nome];
    const por = (l: number, c: number, v: any) => { while (t().length < l) t().push([]); t()[l - 1][c - 1] = typeof v === 'string' ? v.replace(/^'/, '') : v; };
    const faixa = (l: number, c: number, nl = 1, nc = 1): any => {
      const f: any = new Proxy({}, { get: (_x, k) => {
        if (k === 'getDisplayValue' || k === 'getValue') return () => String(t()[l - 1]?.[c - 1] ?? '');
        if (k === 'getDisplayValues' || k === 'getValues') return () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, k2) => String(t()[l - 1 + i]?.[c - 1 + k2] ?? '')));
        if (k === 'setValue' || k === 'setFormula') return (v: any) => { por(l, c, v); return f; };
        if (k === 'setValues') return (m: any[][]) => { m.forEach((r, i) => r.forEach((v, k2) => por(l + i, c + k2, v))); return f; };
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
  const ctx: any = {
    SpreadsheetApp: { getActiveSpreadsheet: () => planilha, getUi: () => cadeia, newDataValidation: () => cadeia },
    Utilities: { formatDate: (_d: any, _f: string, m: string) => m === 'yyyy-MM-dd' ? relogio.hoje : relogio.hoje.split('-').reverse().join('/') + ' 09:00' },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: (s: string) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; } }) },
    MailApp: { sendEmail: (...a: string[]) => emails.push(a.join('\n')) }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) },
    Logger: { log() {} },
  };
  vm.createContext(ctx); vm.runInContext(codigo, ctx);
  const post = (corpo: string): string[] => ctx.doPost({ postData: { contents: corpo } }).s.split('\n');
  const salvar = (...v: [number, string, string?, string?, string?][]) => // qtd, data, situação, número, nome
    post('\n' + v.map(([q, d, s = 'Pago', n = '47999990001', nome = 'Maria Souza'], i) => [i + 2, q, 'Perfume Feminino', 60, n, s, d, nome].join('\t')).join('\n'));
  const site = (numero = '47999990001') => JSON.parse(ctx.doGet({ parameter: { numero } }).s);
  return { ctx, abas, relogio, emails, post, salvar, site, planilha };
}
const brindes = (r: string[]) => r.filter(l => l.startsWith('BRINDE\t')).map(l => l.split('\t'));
const textoDe = (c: string[]) => decodeURIComponent(c[3].split('?text=')[1]);

test('10 perfumes: ao completar, o Excel recebe a mensagem pronta com a data de 30 dias corridos', () => {
  const g = google();
  assert.deepEqual(brindes(g.salvar([9, '2026-12-01'])), []);
  const [c] = brindes(g.salvar([9, '2026-12-01'], [1, '2026-12-25']));
  assert.deepEqual([c[1], c[2], c[4], c[5]], ['47999990001', 'Maria Souza — (47) 99999-0001', '1', '2027-01-24']);
  assert.match(c[3], /^https:\/\/wa\.me\/5547999990001\?text=/);
  assert.equal(textoDe(c), 'Oi, Maria! Parabéns, você completou 10 perfumes na Artesanal Blumenau e ganhou um perfume de 60 ml de presente!\n\n' +
    'Você tem 30 dias corridos, até o dia 24/01/2027, para retirar ou combinar a retirada. É só responder esta mensagem.');
});

test('10 perfumes: "Não" pergunta de novo com a data do novo dia; "Sim" guarda o prazo e não pergunta mais', () => {
  const g = google(), v: any = [10, '2026-12-25'];
  g.salvar(v);
  g.relogio.hoje = '2026-12-28';
  const [c] = brindes(g.salvar(v));
  assert.equal(c[5], '2027-01-27');
  assert.deepEqual(g.post(`\n#BRINDE\t${c[1]}\tEnviada\t${c[4]}\t${c[5]}`), ['OK anotado']);
  assert.equal(g.abas.Vendas.length, 2, 'a marcação não apaga as vendas');
  assert.deepEqual(brindes(g.salvar(v)), []);
  assert.deepEqual(g.abas.Brindes[1], ['(47) 99999-0001', 'Maria Souza', '28/12/2026 09:00', 'Enviada', '27/01/2027', 1, 'Falta retirar']);
});

test('10 perfumes: "Cancelar" não manda, não põe prazo e não pergunta mais', () => {
  const g = google(), v: any = [10, '2026-12-25'];
  g.salvar(v);
  g.post('\n#BRINDE\t47999990001\tNão mandar\t1\t2027-01-24');
  assert.deepEqual(brindes(g.salvar(v)), []);
  assert.equal(g.abas.Brindes[1][4], '');
  g.abas.Config[1][1] = 'ATIVO';
  assert.equal(g.site().prazoRetirada, null);
});

test('10 perfumes: prazo vencido NÃO some com o brinde; a planilha avisa e dá para mudar a data', () => {
  const g = google(), v: any = [10, '2026-12-25'];
  g.salvar(v); g.abas.Config[1][1] = 'ATIVO';
  g.post('\n#BRINDE\t47999990001\tEnviada\t1\t2027-01-24');
  assert.equal(g.site().prazoRetirada, '2027-01-24');
  g.relogio.hoje = '2027-01-24'; g.salvar(v);
  assert.equal(g.abas.Brindes[1][6], 'Falta retirar', 'o último dia ainda vale');
  g.relogio.hoje = '2027-01-25'; g.ctx.onOpen(); // só abrir a planilha já atualiza
  assert.match(g.abas.Brindes[1][6], /^PRAZO VENCIDO/);
  assert.equal(g.site().brindesDisponiveis, 1);
  g.abas.Brindes[1][4] = '10/02/2027'; g.salvar(v); // o Luciano deu mais prazo
  assert.equal(g.abas.Brindes[1][6], 'Falta retirar');
  assert.equal(g.site().prazoRetirada, '2027-02-10');
});

test('10 perfumes: retirado vira "Retirado" e sai do site; o brinde seguinte ganha mensagem e prazo próprios', () => {
  const g = google(), v: any[] = [[10, '2026-12-25']];
  g.salvar(...v as [any]); g.abas.Config[1][1] = 'ATIVO';
  g.post('\n#BRINDE\t47999990001\tEnviada\t1\t2027-01-24');
  v.push([1, '2026-12-26', 'Brinde']); g.salvar(...v as [any]);
  assert.equal(g.abas.Brindes[1][6], 'Retirado');
  assert.equal(g.site().prazoRetirada, null);
  g.relogio.hoje = '2027-03-01'; v.push([10, '2027-03-01']);
  const [c] = brindes(g.salvar(...v as [any]));
  assert.deepEqual([c[4], c[5]], ['2', '2027-03-31']);
  g.post(`\n#BRINDE\t47999990001\tEnviada\t2\t${c[5]}`);
  assert.equal(g.site().prazoRetirada, '2027-03-31');
});

test('10 perfumes: entregue na hora (brinde já lançado) não pergunta; 20 de uma vez = uma mensagem só, com 2 perfumes', () => {
  assert.deepEqual(brindes(google().salvar([10, '2026-12-25'], [1, '2026-12-25', 'Brinde'])), []);
  const r = brindes(google().salvar([20, '2026-12-25']));
  assert.equal(r.length, 1);
  assert.equal(r[0][4], '2');
  assert.match(textoDe(r[0]), /ganhou 2 perfumes de 60 ml de presente/);
});

test('10 perfumes: liga/desliga na Config B4 (começa ATIVO), sem mexer nas boas-vindas', () => {
  const g = google();
  g.salvar([1, '2026-12-25']);
  assert.equal(g.abas.Config[3][1], 'ATIVO');
  g.abas.Config[3][1] = 'DESATIVADO';
  const r = g.salvar([1, '2026-12-25'], [10, '2026-12-25', 'Pago', '47999990002', 'João']);
  assert.deepEqual(brindes(r), []);
  assert.ok(r.some(l => l.startsWith('BOASVINDAS\t47999990002')));
});

test('10 perfumes: o texto fica à vista na mesma aba e o que o Luciano escreveu é o que vai', () => {
  const g = google();
  g.abas['Texto da mensagem'] = [[], [], ['Texto (pode mudar)', 'Meu texto NOME LINK']]; // aba criada pelo código anterior
  g.ctx.onOpen();
  const a = g.abas['Texto da mensagem'];
  assert.equal(a[2][1], 'Meu texto NOME LINK', 'a boas-vindas não é tocada');
  assert.match(a[10][1], /^Oi, NOME! Parabéns[^]*PRESENTE[^]*DATA/);
  assert.equal(a[14][1], a[10][1]);
  assert.match(a[12][1], /falta a palavra DATA/);
  a[10][1] = 'NOME, venha buscar PRESENTE até DATA!'; g.ctx.onOpen();
  assert.equal(textoDe(brindes(g.salvar([10, '2026-12-25']))[0]), 'Maria, venha buscar um perfume de 60 ml até 24/01/2027!');
  a[10][1] = ''; assert.match(textoDe(brindes(g.salvar([10, '2026-12-25']))[0]), /^Oi, Maria! Parabéns/);
  a[10][1] = ''; assert.match(textoDe(brindes(g.salvar([10, '2026-12-25', 'Pago', '47999990001', '']))[0]), /^Oi! Parabéns/);
});

test('10 perfumes: erro na aba Brindes nunca atrapalha a contagem nem a consulta do site', () => {
  const g = google();
  g.salvar([10, '2026-12-25']); g.abas.Config[1][1] = 'ATIVO';
  g.ctx.registrosBrinde_ = () => { throw new Error('x'); };
  assert.match(g.salvar([10, '2026-12-25'])[0], /^OK 1 vendas/);
  assert.equal(g.site().brindesDisponiveis, 1);
});

test('10 perfumes no Excel: janelinha própria e devolve número, escolha, nº do brinde e prazo; a boas-vindas não muda', () => {
  assert.match(excel, /If c\(0\) = "BRINDE" And UBound\(c\) >= 5 Then/);
  assert.match(excel, /"#BRINDE" & vbTab & c\(1\) & vbTab & "Enviada" & vbTab & c\(4\) & vbTab & c\(5\)/);
  assert.match(excel, /"#BRINDE" & vbTab & c\(1\) & vbTab & "Não mandar" & vbTab & c\(4\) & vbTab & c\(5\)/);
  assert.match(excel, /"#BOASVINDAS" & vbTab & numero & vbTab & status/);
  assert.equal(j(google().ctx.lerMarcacaoBrinde('\n#BOASVINDAS\t47999990001\tEnviada')), null);
});
