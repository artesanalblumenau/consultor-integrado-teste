import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Ordem do menu de cima (pedido do dono, 04/12): ... Unissex, Árabes, Novidades, Nossos frascos, Informações.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('menu de cima: Árabes vem antes de Novidades', () => {
  const ordem = [...html.matchAll(/<button data-nav-filter="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ordem, ['feminino', 'masculino', 'unissex', 'arabes', 'novidades']);
});

test('botões de filtro do catálogo: mesma ordem do menu de cima (Árabes antes de Novidades)', () => {
  const ordem = [...html.matchAll(/id="filter-(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ordem, ['todos', 'masculino', 'feminino', 'unissex', 'arabes', 'novidades']);
});
