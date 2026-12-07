import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseOlfactoryPyramidFromNotes } from './realCatalog';

// Dono (07/12, 00h05): a planilha está certa — com uma nota só, escreve "A nota de fundo é: Vetiver".
// O consultor só entendia "As notas de fundo são: ...", e perdia a parte no singular.
// 28 dos 195 perfumes da planilha (cópia de 04/12) têm alguma parte no singular.

test('singular ("A nota de topo é:") é entendido igual ao plural', () => {
  assert.deepEqual(
    parseOlfactoryPyramidFromNotes('A nota de topo é: Ameixa Mirabelle. A nota de coração é: Castanha. A nota de fundo é: Sândalo.'),
    { top: ['Ameixa Mirabelle'], heart: ['Castanha'], base: ['Sândalo'] }
  );
  assert.deepEqual(
    parseOlfactoryPyramidFromNotes('As notas de topo são: Mandarina e Sálvia Esclaréia. As notas de coração são: Caramelo e Fava Tonka. A nota de fundo é: Vetiver.'),
    { top: ['Mandarina', 'Sálvia Esclaréia'], heart: ['Caramelo', 'Fava Tonka'], base: ['Vetiver'] }
  );
  // Sem acento, como às vezes se digita.
  assert.deepEqual(parseOlfactoryPyramidFromNotes('A nota de fundo e: Vetiver.'), { top: [], heart: [], base: ['Vetiver'] });
  // Plural continua igual.
  assert.deepEqual(
    parseOlfactoryPyramidFromNotes('As notas de topo são: Lavanda e Pimenta Rosa. As notas de coração são: Cacau. As notas de fundo são: Baunilha e Âmbar.'),
    { top: ['Lavanda', 'Pimenta Rosa'], heart: ['Cacau'], base: ['Baunilha', 'Âmbar'] }
  );
});

test('os 28 perfumes reais com nota no singular: nenhuma parte escrita na planilha se perde', () => {
  const rows: { code: string; notesText: string }[] = JSON.parse(
    fs.readFileSync(new URL('../../server/fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8')
  );
  const singular = rows.filter((r) => /A nota de (topo|sa[ií]da|cora[çc][aã]o|fundo)/i.test(r.notesText ?? ''));
  assert.equal(singular.length, 28);
  for (const r of singular) {
    const p = parseOlfactoryPyramidFromNotes(r.notesText);
    assert.ok(p, r.code);
    if (/de (topo|sa[ií]da)/i.test(r.notesText)) assert.ok(p!.top.length > 0, `${r.code} topo`);
    if (/de cora[çc][aã]o/i.test(r.notesText)) assert.ok(p!.heart.length > 0, `${r.code} coração`);
    if (/de fundo/i.test(r.notesText)) assert.ok(p!.base.length > 0, `${r.code} fundo`);
  }
});
