// Datas da aba "Temas" digitadas só com números (Luciano 22/12/2026: "sempre tenho que ficar botando barra").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const EPOCA = Date.UTC(1899, 11, 30);
const serie = (a: number, m: number, d: number) => (Date.UTC(a, m - 1, d) - EPOCA) / 86400000;
const br = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/** Imita a célula com formato de data: número digitado fica guardado como número (os zeros da frente somem). */
function editar(celulas: Record<string, number | string>, linha: number, coluna: number, nl = 1, nc = 1, nomeAba = 'Temas') {
  const ctx: any = { Date, SpreadsheetApp: {}, console };
  vm.runInNewContext(GS, ctx);
  ctx.conferidas = 0;
  vm.runInContext('conferirTemas = function () { conferidas++; }', ctx);
  const gravadas: Record<string, string> = {};
  const formatos: Record<string, string> = {};
  const aba = {
    getName: () => nomeAba, getIndex: () => 2,
    getRange: (l: number, c: number) => {
      const k = `${l},${c}`;
      const cel: any = {
        setNumberFormat: (f: string) => { formatos[k] = f; return cel; },
        getDisplayValue: () => { assert.equal(formatos[k], '0'); return String(celulas[k] ?? ''); },
        setValue: (v: Date) => { gravadas[k] = br(v); return cel; },
      };
      return cel;
    },
  };
  ctx.onEdit({ range: { getSheet: () => aba, getRow: () => linha, getColumn: () => coluna, getNumRows: () => nl, getNumColumns: () => nc } });
  return { gravadas, formatos, conferidas: ctx.conferidas };
}
const digitar = (v: number | string) => editar({ '10,2': v }, 10, 2).gravadas['10,2'];

test('8 números viram dia/mês/ano, mesmo quando o Google come o zero da frente', () => {
  assert.equal(digitar(22122026), '22/12/2026');
  assert.equal(digitar(8082027), '08/08/2027');
  assert.equal(digitar('08082027'), '08/08/2027');
});

test('6 números (ano com 2) também', () => {
  assert.equal(digitar(221226), '22/12/2026');
  assert.equal(digitar(80827), '08/08/2027');
  assert.equal(digitar(50127), '05/01/2027');
});

test('data de verdade (com barra ou pelo calendário) não é mexida, de 2020 a 2036', () => {
  for (let s = serie(2020, 1, 1); s <= serie(2036, 12, 31); s++) assert.equal(digitar(s), undefined, String(s));
  assert.equal(digitar('13/02/2027'), undefined);
  assert.equal(digitar(''), undefined);
});

test('número que não é data fica como está (nunca inventa)', () => {
  for (const v of [31022027, 22132026, 32012027, 2212, 8, 12345678901]) assert.equal(digitar(v), undefined, String(v));
});

test('só mexe nas colunas Início e Fim, da linha dos temas para baixo, e o formato volta a ser data', () => {
  const r = editar({ '10,2': 1082027, '10,3': 8082027 }, 10, 2, 1, 2);
  assert.deepEqual(r.gravadas, { '10,2': '01/08/2027', '10,3': '08/08/2027' });
  assert.equal(r.formatos['10,2'], 'dd/mm/yyyy');
  assert.equal(r.formatos['10,3'], 'dd/mm/yyyy');
  assert.equal(r.conferidas, 1);
  assert.deepEqual(editar({ '10,5': 8082027 }, 10, 5).gravadas, {});
  assert.deepEqual(editar({ '5,2': 8082027 }, 5, 2).gravadas, {});
  assert.deepEqual(editar({ '10,4': 'ATIVO' }, 10, 4).formatos, {});
});
