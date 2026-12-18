// Frete pelo Melhor Envio (Luciano, 17/12/2026): quadro "Calcule seu frete" no topo da página "Entrega e retirada".
// EM TESTE: só aparece com o link especial ?frete=teste. Cliente comum vê a página igual a antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const linhaEntrega = html.match(/\n\s*entrega:\{title:[^\n]*/)?.[0] ?? '';
const script = html.match(/<script id="ab-frete-script">([\s\S]*?)<\/script>/)?.[1] ?? '';

test('entrega: o texto da página não muda (o quadro entra pelo script, antes do 1º quadro)', () => {
  assert.match(linhaEntrega, /html:'<div class="ab-info-panel ab-info-has-icon"><img class="ab-info-icon"/);
  assert.match(linhaEntrega, /title:'Entrega e retirada'/);
  assert.match(linhaEntrega, /Retirada no local:/);
  assert.match(linhaEntrega, /Consultar pelo WhatsApp/);
  assert.doesNotMatch(linhaEntrega, /abFrete/);
});

// Roda o script do quadro num "navegador de mentira" para ver se ele aparece ou não.
function rodar(search: string, guardado: Record<string, string> = {}, hash = '#informacoes-entrega', status?: unknown) {
  const inseridos: { id: string; innerHTML: string }[] = [];
  const painel = { parentNode: { insertBefore: (n: { id: string; innerHTML: string }) => { inseridos.push(n); } } };
  const area = { querySelector: (sel: string) => (sel === '.ab-info-panel' ? painel : null) };
  const armazenamento = { ...guardado };
  const janela: Record<string, unknown> = {};
  const ctx = {
    window: janela,
    location: { search, hash },
    URLSearchParams,
    sessionStorage: {
      getItem: (k: string) => armazenamento[k] ?? null,
      setItem: (k: string, v: string) => { armazenamento[k] = v; },
      removeItem: (k: string) => { delete armazenamento[k]; },
    },
    document: {
      getElementById: (id: string) => (id === 'abInfoTopicContent' ? area : inseridos.find((n) => n.id === id) ?? null),
      createElement: () => ({ id: '', innerHTML: '' }),
      querySelector: () => null,
    },
    encodeURIComponent,
    ...(status === undefined ? {} : { fetch: async () => ({ ok: true, json: async () => status }) }),
  };
  vm.runInNewContext(script, ctx);
  const vaga = { innerHTML: inseridos.map((n) => n.innerHTML).join('') };
  return { vaga, armazenamento, janela, inseridos };
}

// 18/12 (Luciano, de propósito): "tira lá de Informações, fica só no carrinho". O quadro da página
// "Entrega e retirada" SAIU. O script continua decidindo se o frete está ligado (link de teste ou planilha ATIVO),
// e o carrinho (src/domain/freteCarrinho.test.ts) usa isso.

test('frete: sem o link especial e com a planilha desligada, o frete fica DESLIGADO (cliente comum não vê)', async () => {
  const r = rodar('', {}, '#informacoes-entrega', { ativo: false });
  await new Promise((ok) => setTimeout(ok, 10));
  assert.equal(r.janela.abFreteLigado, false);
  assert.equal(r.inseridos.length, 0);
});

test('frete: ?frete=teste liga e fica ligado na aba; ?frete=off desliga', () => {
  const r = rodar('?frete=teste');
  assert.equal(r.janela.abFreteLigado, true);
  assert.equal(r.janela.abFreteTeste, true);
  assert.equal(r.armazenamento.abFreteTeste, '1');
  assert.equal(rodar('', r.armazenamento).janela.abFreteLigado, true);
  const off = rodar('?frete=off', r.armazenamento);
  assert.equal(off.janela.abFreteLigado, false);
});

test('frete (planilha): linha "Frete" ATIVO → ligado para todos', async () => {
  const r = rodar('', {}, '#informacoes-entrega', { ativo: true });
  await new Promise((ok) => setTimeout(ok, 10));
  assert.equal(r.janela.abFreteLigado, true);
  assert.equal(r.janela.abFreteTeste, false);
});

test('frete: o quadro "Calcule seu frete" NÃO entra mais na página Entrega e retirada (nem no teste, nem ATIVO)', async () => {
  for (const [search, status] of [['?frete=teste', { ativo: false }], ['', { ativo: true }]] as const) {
    const r = rodar(search, {}, '#informacoes-entrega', status);
    await new Promise((ok) => setTimeout(ok, 10));
    assert.equal(r.inseridos.length, 0, search);
  }
  assert.doesNotMatch(script, /Calcule seu frete/);
  assert.doesNotMatch(script, /insertBefore/);
});

test('frete: a lista de frascos vem da planilha (1 a 10) e vai para o carrinho', async () => {
  const r = rodar('?frete=teste', {}, '#informacoes-entrega', { ativo: false, frascos: [1, 2, 3, 10, 11, 2.5] });
  await new Promise((ok) => setTimeout(ok, 10));
  assert.deepEqual([...(r.janela.abFreteFrascos as number[])], [1, 2, 3, 10]);
});
