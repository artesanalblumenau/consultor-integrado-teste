import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCardNoteGroups } from './cardNotes.ts';

const ABU012 = {
  top: ['Lavanda', 'Notas Verdes', 'Bergamota', 'Hortelã', 'Zimbro', 'Mandarina'],
  heart: ['Grama Verde', 'Jasmim', 'Pêssego', 'Frésia', 'Magnólia', 'Orquídea'],
  base: ['Almíscar', 'Sândalo', 'Cedro', 'Âmbar', 'Baunilha', 'Opoponax'],
};

test('o card mostra TODAS as notas (não corta na 3ª)', () => {
  const grupos = buildCardNoteGroups(ABU012, null, []);
  assert.deepEqual(grupos.map((g) => g.label), ['Topo', 'Coração', 'Fundo']);
  assert.deepEqual(grupos[0].notes.map((n) => n.name), ABU012.top);
  assert.equal(grupos[2].notes.length, 6);
});

test('as notas encontradas na busca ficam destacadas (mesmo escritas diferente)', () => {
  const grupos = buildCardNoteGroups(ABU012, null, ['zimbro', 'BAUNILHA']);
  const destacadas = grupos.flatMap((g) => g.notes.filter((n) => n.highlighted).map((n) => n.name));
  assert.deepEqual(destacadas, ['Zimbro', 'Baunilha']);
});

test('sem pirâmide, usa o texto de notas da planilha (sem destaque)', () => {
  assert.deepEqual(buildCardNoteGroups(null, 'Notas florais', ['zimbro']), [{ label: '', notes: [{ name: 'Notas florais', highlighted: false }] }]);
  assert.deepEqual(buildCardNoteGroups(null, '', []), []);
});
