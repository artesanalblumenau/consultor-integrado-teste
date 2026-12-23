import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 23/12 (tarefa 43): "botar dentro do administrativo, baixar o manual. Ali fica atualizando sempre".
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');

function google(html: string, naPasta: string[] = []) {
  const arquivos = naPasta.map((nome, i) => ({ nome, id: 'v' + i, lixo: false }));
  const pedidos: string[] = [], telas: string[] = [];
  let convertido = '';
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
      base64Decode: (t: string) => Buffer.from(t, 'base64'),
      newBlob: (d: Buffer | string) => ({
        getDataAsString: () => d.toString('utf8'),
        getAs: (tipo: string) => { assert.equal(tipo, 'application/pdf'); convertido = String(d); return { setName: (nome: string) => ({ nome }) }; },
      }),
    },
    __gh: (m: string, c: string) => { pedidos.push(`${m} ${c}`); return { content: Buffer.from(html, 'utf8').toString('base64').replace(/(.{60})/g, '$1\n') }; },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_ = function (m, c) { return __gh(m, c); }; historico_ = function () {};', ctx);
  return { ctx, arquivos, pedidos, telas, convertido: () => convertido };
}
const MANUAL = '<html><body>Fidelidade: não apagar a aba Mensagens</body></html>';

test('menu 8 baixa o manual mais novo do ramo que não publica o site', () => {
  assert.match(gs, /addItem\('8\. Baixar o manual', 'baixarManual'\)/);
  const g = google(MANUAL);
  g.ctx.baixarManual();
  assert.deepEqual(g.pedidos, ['GET /contents/manual/manual.html?ref=tarefas'], 'só lê, nunca grava');
  assert.equal(g.convertido(), MANUAL, 'com os acentos certos');
  assert.match(g.telas[0], /export=download&id=novo/);
});

test('fica um manual só na pasta e os outros arquivos ficam quietos', () => {
  const g = google(MANUAL, ['Manual do site - Artesanal Blumenau.pdf', 'minhas anotacoes.pdf']);
  g.ctx.baixarManual();
  assert.deepEqual(g.arquivos.filter((a) => !a.lixo).map((a) => a.id), ['v1', 'novo']);
});

test('manual vazio ou cortado: avisa e não troca o que já existe', () => {
  const g = google('<html><body>metade', ['Manual do site - Artesanal Blumenau.pdf']);
  assert.throws(() => g.ctx.baixarManual(), /vazio ou cortado/);
  assert.equal(g.arquivos.filter((a) => !a.lixo).length, 1);
});
