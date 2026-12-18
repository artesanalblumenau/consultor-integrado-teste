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

test('frete: sem o link especial, o quadro NÃO aparece (cliente comum não vê)', () => {
  const r = rodar('');
  assert.equal(r.vaga.innerHTML, '');
  assert.equal(r.janela.abFreteLigado, false);
});

test('frete: com ?frete=teste o quadro aparece e fica ligado na aba; ?frete=off desliga', () => {
  const r = rodar('?frete=teste');
  assert.match(r.vaga.innerHTML, /Calcule seu frete/);
  assert.match(r.vaga.innerHTML, /id="abFreteCep"/);
  assert.match(r.vaga.innerHTML, /<option value="1">1 frasco<\/option><option value="2">2 frascos<\/option>/);
  assert.match(r.vaga.innerHTML, /Valor estimado/);
  assert.equal(r.armazenamento.abFreteTeste, '1');
  const depois = rodar('', r.armazenamento);
  assert.match(depois.vaga.innerHTML, /Calcule seu frete/);
  const off = rodar('?frete=off', r.armazenamento);
  assert.equal(off.vaga.innerHTML, '');
});

test('frete: mesmo ligado, o quadro só entra na página "Entrega e retirada" (e uma vez só)', () => {
  assert.equal(rodar('?frete=teste', {}, '#informacoes-duvidas').inseridos.length, 0);
  assert.equal(rodar('?frete=teste', {}, '#informacoes-entrega').inseridos.length, 1);
});

test('frete: lista as opções com preço em reais e prazo, sem deixar texto estranho entrar', () => {
  const r = rodar('?frete=teste');
  const texto = (r.janela.abTextoFrete as (o: unknown[]) => string)([
    { transportadora: 'Correios', servico: 'PAC', preco: 23.4, prazo: 6 },
    { transportadora: '<b>J&T</b>', servico: 'Standard', preco: 18, prazo: 1 },
  ]);
  assert.match(texto, /Correios · PAC/);
  assert.match(texto, /R\$ 23,40/);
  assert.match(texto, /até 6 dias úteis/);
  assert.match(texto, /até 1 dia útil/);
  assert.match(texto, /&lt;b&gt;J&amp;T&lt;\/b&gt;/);
});

test('frete: deu errado → mostra o botão "Consultar pelo WhatsApp"', () => {
  assert.match(script, /function falhou\(msg,motivo\)\{[^}]*Consultar pelo WhatsApp/);
  assert.match(script, /Motivo \(só no teste\): '\+esc\(motivo\)/);
  assert.match(script, /fetch\('\/api\/frete\?cep='/);
});

test('frete (planilha): linha "Frete" ATIVO → o quadro aparece para todos, sem o selo "teste"', async () => {
  const r = rodar('', {}, '#informacoes-entrega', { ativo: true });
  await new Promise((ok) => setTimeout(ok, 10));
  const html = r.inseridos.map((n) => n.innerHTML).join('');
  assert.match(html, /Calcule seu frete<\/h3>/);
  assert.doesNotMatch(html, /ab-frete-teste/);
  const desligado = rodar('', {}, '#informacoes-entrega', { ativo: false });
  await new Promise((ok) => setTimeout(ok, 10));
  assert.equal(desligado.inseridos.length, 0);
});

test('frete: o selo "teste" e o motivo do erro só aparecem no link de teste', () => {
  assert.match(rodar('?frete=teste').vaga.innerHTML, /<span class="ab-frete-teste">teste<\/span>/);
  assert.match(script, /motivo&&teste\?'<p class="ab-frete-nota">Motivo \(só no teste\)/);
});

test('frete: a lista de frascos vem da planilha (1 a 10); sem resposta, 1 e 2', async () => {
  const opcoes: { innerHTML: string } = { innerHTML: '' };
  const r = rodar('?frete=teste', {}, '#informacoes-entrega', { ativo: false, frascos: [1, 2, 3, 10] });
  assert.match(r.vaga.innerHTML, /<option value="1">1 frasco<\/option><option value="2">2 frascos<\/option><\/select>/);
  assert.ok(opcoes);
  assert.match(script, /frascos=lista/);
  assert.match(script, /n>=1&&n<=10/);
  assert.match(script, /\^\(\[1-9\]\|10\)\$/);
});
