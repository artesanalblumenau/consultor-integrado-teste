import test from 'node:test';
import assert from 'node:assert/strict';
import { type RealCatalogSnapshot, parseSheetRowsToCatalog } from '../src/domain/realCatalog.ts';
import { buildPriceByCodeReply } from './geminiService.ts';

// "Em breve" (07/12): perguntar o preço de um perfume que ainda não chegou → preço real + "Ele chega em breve."
// (antes saía "No momento ele está em breve.").
const header = [
  'Código', 'Casa', 'Inspiração', 'Gênero', 'Novidade', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml',
  'Preço 60ml', 'Preço 100ml', 'Árabe', 'Disponibilidade', 'Visível',
];
const rows = [
  header,
  ['ABU090', 'Sospiro', 'Il Padrino', 'Unissex', 'sim', 'Oriental', 'As notas de topo são: Rum.', 'SIM', '', '92', '', '', 'Em breve', ''],
  ['ABU092', 'Lattafa', 'Khamrah', 'Unissex', '', 'Oriental', 'As notas de topo são: Canela.', 'SIM', '', '92', '', '', 'Em testes', ''],
];
const catalog = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} }) as RealCatalogSnapshot;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ask = (message: string) => buildPriceByCodeReply({ message, history: [] } as any, catalog);

test('em breve: preço por código diz o valor real e que chega em breve, sem IA', () => {
  const reply = ask('quanto custa o ABU090?');
  assert.ok(reply);
  assert.equal(reply.model, 'catalog-price-lookup');
  assert.match(reply.replyText, /R\$\s?92,00/);
  assert.match(reply.replyText, /Ele chega em breve\./);
  assert.doesNotMatch(reply.replyText, /está em breve/);
});

test('em breve: os outros status continuam com a frase de antes', () => {
  assert.match(ask('quanto custa o ABU092?')?.replyText ?? '', /No momento ele está em testes\./);
});
