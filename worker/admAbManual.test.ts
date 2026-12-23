import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 23/12 17h34: "faz uma capa e um índice clicável". O PDF já vem pronto do ramo tarefas (manual/gerar.py): a conversão
// do Google podia perder os cliques. Por isso o menu entrega o arquivo byte por byte, sem converter.
// Luciano 23/12 (tarefa 43): "botar dentro do administrativo, baixar o manual. Ali fica atualizando sempre".
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');

function google(arquivo: string, naPasta: string[] = []) {
  const arquivos = naPasta.map((nome, i) => ({ nome, id: 'v' + i, lixo: false }));
  const pedidos: string[] = [], telas: string[] = [];
  let entregue = '';
  const casca = (a: { nome: string; id: string; lixo: boolean }) => ({ getId: () => a.id, setTrashed: () => { a.lixo = true; } });
  const pasta = {
    getFilesByName: (n: string) => { const v = arquivos.filter((a) => a.nome === n && !a.lixo); let i = 0; return { hasNext: () => i < v.length, next: () => casca(v[i++]) }; },
    createFile: (b: { nome: string }) => { const a = { nome: b.nome, id: 'novo', lixo: false }; arquivos.push(a); return casca(a); },
  };
  const ctx: Record<string, any> = {
    SpreadsheetApp: { getUi: () => ({ showModalDialog: (t: string) => telas.push(t) }) },
    DriveApp: { getFoldersByName: () => ({ hasNext: () => true, next: () => pasta }) },
    HtmlService: { createHtmlOutput: (t: string) => ({ setWidth: () => ({ setHeight: () => t }) }) },
    Utilities: {
      base64Decode: (t: string) => Array.from(new Int8Array(Buffer.from(t, 'base64'))),
      newBlob: (d: number[], tipo: string, nome: string) => { assert.equal(tipo, 'application/pdf'); entregue = Buffer.from(d).toString('latin1'); return { nome }; },
    },
    __gh: (m: string, c: string) => { pedidos.push(`${m} ${c}`); return { content: Buffer.from(arquivo, 'latin1').toString('base64').replace(/(.{60})/g, '$1\n') }; },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_ = function (m, c) { return __gh(m, c); }; historico_ = function () {};', ctx);
  return { ctx, arquivos, pedidos, telas, entregue: () => entregue };
}
const MANUAL = '%PDF-1.4 \xe3\x80\xff fidelidade: n\xe3o apagar a aba Mensagens\n%%EOF\n';

test('menu 8 baixa o manual mais novo do ramo que não publica o site', () => {
  assert.match(gs, /addItem\('8\. Baixar o manual', 'baixarManual'\)/);
  const g = google(MANUAL);
  g.ctx.baixarManual();
  assert.deepEqual(g.pedidos, ['GET /contents/manual/manual.pdf?ref=tarefas'], 'só lê, nunca grava');
  assert.equal(g.entregue(), MANUAL, 'o mesmo arquivo, byte por byte');
  assert.match(g.telas[0], /export=download&id=novo/);
});

test('fica um manual só na pasta e os outros arquivos ficam quietos', () => {
  const g = google(MANUAL, ['Manual do site - Artesanal Blumenau.pdf', 'minhas anotacoes.pdf']);
  g.ctx.baixarManual();
  assert.deepEqual(g.arquivos.filter((a) => !a.lixo).map((a) => a.id), ['v1', 'novo']);
});

test('manual vazio ou cortado: avisa e não troca o que já existe', () => {
  for (const ruim of ['', '%PDF-1.4 metade', '<html><body>pagina de erro</body></html>']) {
    const g = google(ruim, ['Manual do site - Artesanal Blumenau.pdf']);
    assert.throws(() => g.ctx.baixarManual(), /vazio ou cortado/, ruim);
    assert.equal(g.arquivos.filter((a) => !a.lixo).length, 1);
  }
});

// Luciano 23/12 17h27: "ele disse que não tem nada feito, talvez deu erro ali" (o backup estava feito).
test('menu 1 com o backup já feito diz que está tudo certo, não "Nada foi feito"', () => {
  assert.doesNotMatch(gs, /Nada foi feito\.'/);
  assert.match(gs, /Está tudo certo: a versão que está no ar já tem backup de segurança/);
});
