import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 20/12/2026: na aba CARRINHOS da planilha 5 MAIS VISTOS, além dos perfumes,
// aparecer o CEP que a pessoa digitou no carrinho, o frete que ela escolheu e o total.
// A coluna D (ID INTERNO, escondida) continua no lugar: a planilha antiga não pode ser apagada.

const gs = fs.readFileSync(new URL('../../estatisticas/cinco-mais-vistos.gs', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

type Celulas = Map<string, unknown>;

// Planilha de mentira: guarda os valores por "linha,coluna" e aceita qualquer formatação.
function planilhaFalsa(linhasIniciais: unknown[][]) {
  let linhas: unknown[][] = linhasIniciais.map((l) => [...l]);
  let limpou = false;
  const faixa = (lin: number, col: number, nLin = 1, nCol = 1) => {
    const r: Record<string, unknown> = {
      getValue: () => linhas[lin - 1]?.[col - 1] ?? '',
      getValues: () => Array.from({ length: nLin }, (_, i) => Array.from({ length: nCol }, (_, j) => linhas[lin - 1 + i]?.[col - 1 + j] ?? '')),
      setValues: (v: unknown[][]) => {
        v.forEach((linha, i) => linha.forEach((x, j) => {
          while (linhas.length < lin + i) linhas.push([]);
          linhas[lin - 1 + i][col - 1 + j] = x;
        }));
        return px;
      },
      createFilter: () => px,
    };
    const px: Record<string, unknown> = new Proxy(r, { get: (alvo, p: string) => (p in alvo ? alvo[p] : () => px) });
    return px;
  };
  const aba = {
    getLastRow: () => linhas.length,
    getRange: (a: number | string, b?: number, c?: number, d?: number) => (typeof a === 'number' ? faixa(a, b ?? 1, c ?? 1, d ?? 1) : faixa(1, 1)),
    insertRowAfter: (n: number) => { linhas.splice(n, 0, []); },
    deleteRow: (n: number) => { linhas.splice(n - 1, 1); },
    clear: () => { limpou = true; linhas = []; },
    getFilter: () => null,
    setFrozenRows() {}, setColumnWidth() {}, setRowHeight() {}, setRowHeights() {}, hideColumns() {},
  };
  return { aba, linhas: () => linhas, limpou: () => limpou };
}

function rodar(dados: unknown, linhasIniciais: unknown[][]) {
  const p = planilhaFalsa(linhasIniciais);
  const ctx: Record<string, unknown> = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => p.aba, insertSheet: () => p.aba }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s: string) => ({ setMimeType: () => JSON.parse(s) }) },
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  const resposta = (ctx.registrarCarrinho_ as (t: string) => { ok: boolean })(JSON.stringify(dados));
  return { resposta, linhas: p.linhas(), limpou: p.limpou() };
}

const planilhaAntiga = [
  ['DATA E HORA', 'CARRINHO', 'PRODUTOS', 'ID INTERNO'],
  ['20/12/2026 09:29:11', 'C012', 'ABM001 - FIERCE | 60 ml | Qtd: 1 | R$ 92,00', 'abcart_antigo123'],
];
const itens = [
  { codigo: 'ABF037', nome: '212 SEXY', tamanho: '60', quantidade: 2, preco: 92 },
  { codigo: 'ABM082', nome: 'THE MOST WANTED', tamanho: '100', quantidade: 1, preco: 150 },
];

test('planilha antiga: não apaga nada, ganha os títulos CEP, FRETE e TOTAL e o carrinho antigo continua', () => {
  const r = rodar({ id: 'abcart_novo12345', itens }, planilhaAntiga);
  assert.equal(r.resposta.ok, true);
  assert.equal(r.limpou, false, 'não pode limpar a aba');
  assert.deepEqual(r.linhas[0], ['DATA E HORA', 'CARRINHO', 'PRODUTOS', 'ID INTERNO', 'CEP', 'FRETE', 'TOTAL']);
  assert.equal(r.linhas[2][1], 'C012', 'o carrinho antigo continua embaixo');
  assert.equal(r.linhas[1][1], 'C013', 'o novo entra em cima');
});

test('frete escolhido: CEP formatado, transportadora com valor e total = perfumes + frete', () => {
  const r = rodar({ id: 'abcart_novo12345', itens, entrega: 'Correios/transportadora (calcular frete)', cep: '89042020', frete: 'J&T Standard', freteValor: 21.4 }, planilhaAntiga);
  const [, , , id, cep, frete, total] = r.linhas[1];
  assert.equal(id, 'abcart_novo12345');
  assert.equal(cep, '89042-020');
  assert.equal(frete, 'J&T Standard - R$ 21,40');
  assert.equal(total, 92 * 2 + 150 + 21.4);
});

test('calculou o CEP mas não escolheu: CEP aparece e o TOTAL fica em branco', () => {
  const r = rodar({ id: 'abcart_novo12345', itens, entrega: 'Correios/transportadora (calcular frete)', cep: '89042-020' }, planilhaAntiga);
  assert.deepEqual(r.linhas[1].slice(4), ['89042-020', 'Calculou, mas não escolheu o frete', '']);
});

test('motoboy e retirada aparecem no FRETE (intenção de entrega), sem CEP nem TOTAL', () => {
  assert.deepEqual(rodar({ id: 'abcart_novo12345', itens, entrega: 'Motoboy (consultar taxa)' }, planilhaAntiga).linhas[1].slice(4), ['', 'Motoboy (taxa pelo WhatsApp)', '']);
  assert.deepEqual(rodar({ id: 'abcart_novo12345', itens, entrega: 'Retirada no local' }, planilhaAntiga).linhas[1].slice(4), ['', 'Retirada (sem frete)', '']);
});

test('não escolheu entrega nem simulou: CEP, FRETE e TOTAL em branco, como hoje', () => {
  assert.deepEqual(rodar({ id: 'abcart_novo12345', itens }, planilhaAntiga).linhas[1].slice(4), ['', '', '']);
});

test('CEP errado não vai para a planilha; frete com valor absurdo é ignorado', () => {
  const r = rodar({ id: 'abcart_novo12345', itens, entrega: 'Correios/transportadora (calcular frete)', cep: '8904', frete: 'PAC', freteValor: 999999 }, planilhaAntiga);
  assert.deepEqual(r.linhas[1].slice(4), ['', 'Correios/transportadora (não calculou o frete)', '']);
});

test('mesmo carrinho atualizado: continua uma linha só, com o mesmo código, agora com o frete', () => {
  const r1 = rodar({ id: 'abcart_antigo123', itens, entrega: 'Correios/transportadora (calcular frete)', cep: '89042020', frete: 'Correios PAC', freteValor: 18 }, planilhaAntiga);
  assert.equal(r1.linhas.length, 2);
  assert.equal(r1.linhas[1][1], 'C012');
  assert.equal(r1.linhas[1][5], 'Correios PAC - R$ 18,00');
});

// ---------- Site ----------

function registrarNoSite(itensSite: unknown[], extra?: unknown) {
  const inicio = site.indexOf('<script id="ab-site-analytics">');
  const codigo = site.slice(site.indexOf('>', inicio) + 1, site.indexOf('</script>', inicio));
  const urls: string[] = [];
  const guardado: Record<string, string> = {};
  const ctx: Record<string, unknown> = {
    navigator: { userAgent: 'PC' },
    document: {}, // a página pergunta document.prerendering antes de contar a visita (01/01/2027)
    localStorage: { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => { guardado[k] = v; } },
    fetch: (u: string) => { urls.push(u); return { catch() {} }; },
    encodeURIComponent, Date, Math, Number, String, Array, JSON, isFinite,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(codigo, ctx);
  (ctx.abRegistrarCarrinho as (i: unknown[], e?: unknown) => boolean)(itensSite, extra);
  const url = urls.find((u) => u.includes('acao=carrinho')) ?? '';
  return JSON.parse(decodeURIComponent(/dados=([^&]+)/.exec(url)?.[1] ?? '%7B%7D'));
}

const itensSite = [{ code: 'ABF037', name: '212 SEXY', size: '60', qty: 1, price: 92 }];

test('site: manda entrega, CEP e frete escolhido junto do carrinho (sem nome nem telefone)', () => {
  const dados = registrarNoSite(itensSite, { entrega: 'Correios/transportadora (calcular frete)', cep: '89042-020', frete: 'J&T Standard', freteValor: 21.4 });
  assert.equal(dados.cep, '89042020');
  assert.equal(dados.entrega, 'Correios/transportadora (calcular frete)');
  assert.equal(dados.frete, 'J&T Standard');
  assert.equal(dados.freteValor, 21.4);
  assert.deepEqual(Object.keys(dados).sort(), ['cep', 'entrega', 'frete', 'freteValor', 'id', 'itens']);
});

test('site: sem nada a mais, o carrinho vai igual a antes', () => {
  const dados = registrarNoSite(itensSite);
  assert.deepEqual(Object.keys(dados).sort(), ['id', 'itens']);
});

test('site: o carrinho é registrado de novo ao calcular o frete, ao escolher a opção e ao trocar a entrega', () => {
  assert.match(site, /freteCalculando=false; atualizarFrete\(\); registrarFotografiaCarrinho\(\);/);
  assert.match(site, /freteEscolhido=Number\(op\.dataset\.cfOpcao\); atualizarFrete\(\); registrarFotografiaCarrinho\(\);/);
  assert.match(site, /envioNode\.addEventListener\('change',\(\)=>\{[^}]*registrarFotografiaCarrinho\(\);/);
  assert.match(site, /window\.abRegistrarCarrinho\(cart,extraCarrinho\(\)\)/);
});
