import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 20/12: "CATÁLOGO" no menu de cima tem de parar mostrando a fileira de botões
// (TODOS, MASCULINO, FEMININO...), com TODOS marcado — igual o Árabes, que mostra o submenu.
// Femininos, Masculinos e Unissex continuam indo direto aos perfumes.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function rodarMenu(gender: string, largura: number) {
  const inicio = html.indexOf('function setFilterAndShowResults(gender)');
  const fim = html.indexOf('function setFilter(gender)', inicio);
  const fonte = html.slice(inicio, fim);
  const rolados: string[] = [];
  const elemento = (id: string) => ({ id, style: {} as Record<string, string>, scrollIntoView() { rolados.push(id); } });
  const els: Record<string, ReturnType<typeof elemento>> = {};
  const documento = {
    getElementById: (id: string) => (els[id] ??= elemento(id)),
    querySelector: (sel: string) => (sel === 'header' ? { getBoundingClientRect: () => ({ height: 146 }) } : null),
  };
  const janela = {
    matchMedia: (q: string) => {
      const min = /min-width:\s*(\d+)/.exec(q);
      const max = /max-width:\s*(\d+)/.exec(q);
      return { matches: (min ? largura >= Number(min[1]) : true) && (max ? largura <= Number(max[1]) : true) };
    },
  };
  const filtros: string[] = [];
  new Function('document', 'window', 'requestAnimationFrame', 'setFilter', `${fonte}; setFilterAndShowResults(${JSON.stringify(gender)});`)(
    documento, janela, (fn: () => void) => fn(), (g: string) => filtros.push(g),
  );
  return { rolados, filtros, els };
}

test('CATÁLOGO no computador: marca TODOS e para na fileira de botões', () => {
  for (const largura of [640, 1024, 1366, 1920]) {
    const r = rodarMenu('todos', largura);
    assert.deepEqual(r.filtros, ['todos']);
    assert.deepEqual(r.rolados, ['genderFiltersToolbar'], `largura ${largura}`);
    assert.ok(parseInt(r.els.genderFiltersToolbar.style.scrollMarginTop, 10) > 146, 'a fileira fica abaixo do cabeçalho');
  }
});

test('Femininos, Masculinos, Unissex e Novidades continuam indo direto aos perfumes', () => {
  for (const g of ['feminino', 'masculino', 'unissex', 'novidades']) {
    assert.deepEqual(rodarMenu(g, 1366).rolados, ['perfumesListContainer'], g);
  }
});

test('Árabes no computador continua parando no submenu dos árabes', () => {
  assert.deepEqual(rodarMenu('arabes', 1366).rolados, ['arabicGenderFilters']);
});

test('o link CATÁLOGO do menu de cima chama a função com "todos"', () => {
  assert.match(html, /<a data-nav-filter="todos"[^>]*onclick="setFilterAndShowResults\('todos'\)"/);
});
