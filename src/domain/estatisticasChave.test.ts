import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Chave das estatísticas do consultor (pedido do Luciano, 14/12):
// planilha "5 MAIS VISTOS", aba CHAVE, B1 = ATIVADO / DESATIVADO (menu de seleção).
// - Catálogo oficial (não manda "origem"): conta sempre, como antes.
// - Consultor (manda origem=consultor): só conta com a chave ATIVADO, em qualquer endereço.
// - Chave vazia, aba faltando ou erro ao ler: o consultor NÃO conta (não suja os números).
// - O Top 5 (leitura) funciona sempre.

const gs = fs.readFileSync(new URL('../../estatisticas/cinco-mais-vistos.gs', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

type Chamadas = { evento: number; carrinho: number; clique: number; top: number };

function carregar(chave: unknown | 'sem-aba' | 'erro') {
  const chamadas: Chamadas = { evento: 0, carrinho: 0, clique: 0, top: 0 };
  const aba = chave === 'sem-aba'
    ? null
    : {
        getRange() {
          return {
            getValue() {
              if (chave === 'erro') throw new Error('falha ao ler');
              return chave;
            },
          };
        },
      };
  const ctx: Record<string, unknown> = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (n === 'CHAVE' ? aba : null) }) },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (s: string) => ({ setMimeType: () => ({ texto: s }) }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  const ok = (k: keyof Chamadas) => () => {
    chamadas[k]++;
    return { texto: '{"ok":true}' };
  };
  ctx.registrarEvento_ = ok('evento');
  ctx.registrarCarrinho_ = ok('carrinho');
  ctx.registrar_ = ok('clique');
  ctx.top_ = ok('top');
  const doGet = ctx.doGet as (e: unknown) => { texto: string };
  return { chamadas, doGet };
}

const pedidos = [
  { acao: 'evento', tipo: 'visita', dispositivo: 'PC' },
  { acao: 'carrinho', dados: '{}' },
  { acao: 'clique', codigo: 'ABM060', nome: 'Teste' },
];

function enviarTodos(doGet: (e: unknown) => unknown, extra: Record<string, string>) {
  for (const p of pedidos) doGet({ parameter: { ...p, ...extra } });
}

test('catálogo oficial (sem origem) continua contando sempre, mesmo com a chave DESATIVADO', () => {
  for (const chave of ['DESATIVADO', '', 'sem-aba', 'erro'] as const) {
    const { chamadas, doGet } = carregar(chave);
    enviarTodos(doGet, {});
    assert.deepEqual(chamadas, { evento: 1, carrinho: 1, clique: 1, top: 0 }, `chave=${chave}`);
  }
});

test('consultor com a chave DESATIVADO (ou vazia, sem aba, erro): não conta nada e responde ok', () => {
  for (const chave of ['DESATIVADO', 'desativado', '', 'sem-aba', 'erro', false, 'ATIVADOX'] as const) {
    const { chamadas, doGet } = carregar(chave);
    for (const p of pedidos) {
      const r = doGet({ parameter: { ...p, origem: 'consultor' } });
      assert.equal(JSON.parse(r.texto).ok, true);
    }
    assert.deepEqual(chamadas, { evento: 0, carrinho: 0, clique: 0, top: 0 }, `chave=${String(chave)}`);
  }
});

test('consultor com a chave ATIVADO conta visitas, carrinhos e cliques', () => {
  for (const chave of ['ATIVADO', ' ativado ', 'Ativado', true] as const) {
    const { chamadas, doGet } = carregar(chave);
    enviarTodos(doGet, { origem: 'consultor' });
    assert.deepEqual(chamadas, { evento: 1, carrinho: 1, clique: 1, top: 0 }, `chave=${String(chave)}`);
  }
});

test('Top 5 (leitura) funciona sempre, com qualquer chave', () => {
  const { chamadas, doGet } = carregar('DESATIVADO');
  doGet({ parameter: { acao: 'top', n: '5', origem: 'consultor' } });
  doGet({ parameter: { acao: 'top', n: '5' } });
  assert.equal(chamadas.top, 2);
});

test('configurarChave cria a aba CHAVE com menu ATIVADO/DESATIVADO e começa DESATIVADO', () => {
  const celulas: Record<string, unknown> = {};
  let regra: { lista: string[]; invalido: boolean } | null = null;
  let abaCriada = '';
  const aba = {
    getRange(ref: string) {
      return {
        getValue: () => celulas[ref] ?? '',
        setValue(v: unknown) { celulas[ref] = v; return this; },
        setDataValidation(r: { lista: string[]; invalido: boolean }) { if (ref === 'B1') regra = r; return this; },
        setFontWeight() { return this; },
      };
    },
    autoResizeColumn() { return this; },
  };
  const builder = () => {
    const r = { lista: [] as string[], invalido: true };
    const b = {
      requireValueInList(l: string[]) { r.lista = l; return b; },
      setAllowInvalid(v: boolean) { r.invalido = v; return b; },
      build: () => r,
    };
    return b;
  };
  const ctx: Record<string, unknown> = {
    SpreadsheetApp: {
      newDataValidation: builder,
      getActiveSpreadsheet: () => ({
        getSheetByName: () => (abaCriada ? aba : null),
        insertSheet: (n: string) => { abaCriada = n; return aba; },
      }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(gs, ctx);
  (ctx.configurarChave as () => void)();
  assert.equal(abaCriada, 'CHAVE');
  assert.equal(celulas.A1, 'Contar o consultor');
  assert.equal(celulas.B1, 'DESATIVADO');
  // (a lista vem de dentro do script; copia para comparar só os valores)
  assert.deepEqual(JSON.parse(JSON.stringify(regra)), { lista: ['ATIVADO', 'DESATIVADO'], invalido: false });

  // Rodar de novo com ATIVADO não desliga.
  celulas.B1 = 'ATIVADO';
  (ctx.configurarChave as () => void)();
  assert.equal(celulas.B1, 'ATIVADO');
});

test('site do consultor: envia origem=consultor e não depende mais do endereço do catálogo', () => {
  assert.doesNotMatch(site, /hostname\s*!==\s*'catalogo\.artesanalblumenau\.workers\.dev'/);
  const evento = site.slice(site.indexOf('window.abRegistrarEvento=function'), site.indexOf('window.abNovoIdCarrinho'));
  const carrinho = site.slice(site.indexOf('window.abRegistrarCarrinho=function'), site.indexOf("window.abRegistrarEvento('visita','')"));
  const clique = site.slice(site.indexOf("acao=clique"), site.indexOf("acao=clique") + 200);
  for (const [nome, trecho] of [['evento', evento], ['carrinho', carrinho], ['clique', clique]]) {
    assert.ok(trecho.length > 0, `trecho ${nome} não encontrado`);
    assert.match(trecho, /origem=consultor/, `${nome} sem origem=consultor`);
  }
});
