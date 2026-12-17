import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

/**
 * Opção EXCLUIR no Status do Caderno (pedido do Luciano 14/12/2026): escolher EXCLUIR apaga a linha de vez
 * e refaz os avisos de palavra repetida (o vermelho da outra linha some). Se a pergunta vier de novo, volta como NOVO.
 * Planilha de mentirinha imitando o Google, só com o que o código usa.
 */
const gs = fs.readFileSync(new URL('../caderno/caderno-perguntas.gs', import.meta.url), 'utf8');

type Celula = unknown;
class FakeRange {
  constructor(private aba: FakeSheet, private r: number, private c: number, private nr = 1, private nc = 1) {}
  getSheet() { return this.aba; }
  getRow() { return this.r; }
  getColumn() { return this.c; }
  getNumRows() { return this.nr; }
  getNumColumns() { return this.nc; }
  getValue() { return this.aba.celula(this.r, this.c); }
  getValues() {
    return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.aba.celula(this.r + i, this.c + j)));
  }
  setValue(v: Celula) { this.aba.escrever(this.r, this.c, v); return this; }
  setValues(m: Celula[][]) { m.forEach((l, i) => l.forEach((v, j) => this.aba.escrever(this.r + i, this.c + j, v))); return this; }
  setDataValidation(v: { lista: string[] }) { this.aba.validacoes.push({ linha: this.r, coluna: this.c, linhas: this.nr, lista: v.lista }); return this; }
  setFontWeight() { return this; }
  setBackground() { return this; }
  setFontColor() { return this; }
  setWrap() { return this; }
  setVerticalAlignment() { return this; }
}
class FakeSheet {
  validacoes: { linha: number; coluna: number; linhas: number; lista: string[] }[] = [];
  constructor(private nome: string, public linhas: Celula[][]) {}
  getName() { return this.nome; }
  getLastRow() { return this.linhas.length; }
  getMaxRows() { return 1000; }
  celula(r: number, c: number) { return this.linhas[r - 1]?.[c - 1] ?? ''; }
  escrever(r: number, c: number, v: Celula) {
    while (this.linhas.length < r) this.linhas.push([]);
    this.linhas[r - 1][c - 1] = v;
  }
  getRange(r: number, c: number, nr = 1, nc = 1) { return new FakeRange(this, r, c, nr, nc); }
  deleteRow(r: number) { this.linhas.splice(r - 1, 1); }
  setColumnWidth() {}
}

function carregar(aba: FakeSheet) {
  const menu = { addItem() { return menu; }, addToUi() { return menu; } };
  const ctx: Record<string, unknown> = {
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (n === aba.getName() ? aba : null) }),
      newDataValidation: () => {
        const b = { lista: [] as string[], requireValueInList(l: string[]) { b.lista = l; return b; }, build() { return { lista: b.lista }; } };
        return b;
      },
      getUi: () => ({ createMenu: () => menu }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  return ctx as Record<string, (...a: unknown[]) => unknown>;
}

const TITULOS = ['Data', 'Pergunta do cliente', 'O que o consultor respondeu', 'Tipo', 'Vezes', 'Palavras que o cliente usa', 'Resposta aprovada', 'Status', 'Atenção'];
const linha = (pergunta: string, palavras: string, status: string) => [new Date(), pergunta, '', '', 1, palavras, 'Resposta.', status];

test('EXCLUIR apaga a linha de vez e o aviso vermelho da outra linha some', () => {
  const aba = new FakeSheet('Caderno', [TITULOS, linha('Validade nova', 'validade', 'APROVADO'), linha('Validade antiga', 'validade, vence', 'APROVADO')]);
  const gsCtx = carregar(aba);
  gsCtx.atualizarAvisos_(aba);
  assert.match(String(aba.celula(2, 9)), /linha 3/); // antes: aviso de palavra repetida
  aba.escrever(3, 8, 'EXCLUIR');
  gsCtx.onEdit({ range: aba.getRange(3, 8) });
  assert.equal(aba.getLastRow(), 2);
  assert.equal(aba.celula(2, 2), 'Validade nova');
  assert.equal(aba.celula(2, 9), ''); // o aviso sumiu
  assert.ok(!aba.linhas.some((l) => l[1] === 'Validade antiga'));
});

test('EXCLUIR em várias linhas de uma vez (colar/arrastar) apaga todas, sem pular nenhuma', () => {
  const aba = new FakeSheet('Caderno', [TITULOS, linha('A', 'kit', 'EXCLUIR'), linha('B', 'vela', 'APROVADO'), linha('C', 'amostra', 'EXCLUIR'), linha('D', 'robo', 'EXCLUIR')]);
  const gsCtx = carregar(aba);
  gsCtx.onEdit({ range: aba.getRange(2, 8, 3, 1) });
  assert.deepEqual(aba.linhas.slice(1).map((l) => l[1]), ['B', 'D']); // D estava fora da faixa editada: fica
});

test('outros Status (APROVADO, IGNORAR, NOVO) não apagam nada', () => {
  for (const status of ['APROVADO', 'IGNORAR', 'NOVO', 'SUGESTÃO']) {
    const aba = new FakeSheet('Caderno', [TITULOS, linha('A', 'kit', status)]);
    carregar(aba).onEdit({ range: aba.getRange(2, 8) });
    assert.equal(aba.getLastRow(), 2, status);
  }
});

test('EXCLUIR escrito em outra coluna (ex.: na resposta) não apaga a linha', () => {
  const aba = new FakeSheet('Caderno', [TITULOS, [new Date(), 'A', '', '', 1, 'kit', 'EXCLUIR', 'APROVADO']]);
  carregar(aba).onEdit({ range: aba.getRange(2, 7) });
  assert.equal(aba.getLastRow(), 2);
});

test('a linha dos títulos nunca é apagada', () => {
  const aba = new FakeSheet('Caderno', [[...TITULOS.slice(0, 7), 'EXCLUIR'], linha('A', 'kit', 'APROVADO')]);
  carregar(aba).onEdit({ range: aba.getRange(1, 8) });
  assert.equal(aba.getLastRow(), 2);
});

test('a caixinha de Status tem EXCLUIR, e ao abrir a planilha as linhas antigas ganham a opção nova', () => {
  const aba = new FakeSheet('Caderno', [TITULOS, linha('A', 'kit', 'APROVADO')]);
  carregar(aba).onOpen();
  const v = aba.validacoes.find((x) => x.coluna === 8);
  assert.ok(v, 'sem caixinha na coluna H');
  assert.equal(v.linha, 2);
  assert.deepEqual([...v.lista], ['NOVO', 'SUGESTÃO', 'APROVADO', 'IGNORAR', 'EXCLUIR']);
  // nenhuma lista antiga sem EXCLUIR sobrou no código
  assert.equal((gs.match(/'IGNORAR'/g) ?? []).length, 1);
});
