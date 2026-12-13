import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { cardInspirationLine } from './cardInspiration';

// Pedido do Luciano (13/12): o card do consultor mostra o nome da inspiração embaixo do código,
// igual ao catálogo ("Inspirado no Black Phantom"). Antes o card mostrava só o código.
const p = (inspirationName: string | null | undefined, code = 'ABU019') =>
  ({ id: code, code, name: inspirationName || code, inspirationName }) as never;

test('card: linha "Inspirado no ..." com o nome da coluna Inspiração da planilha', () => {
  assert.equal(cardInspirationLine(p('Black Phantom')), 'Inspirado no Black Phantom');
  assert.equal(cardInspirationLine(p('  Ani ')), 'Inspirado no Ani');
});

test('card: sem inspiração cadastrada (ou igual ao código) → sem a linha, só o código como antes', () => {
  assert.equal(cardInspirationLine(p(null)), null);
  assert.equal(cardInspirationLine(p('')), null);
  assert.equal(cardInspirationLine(p(undefined)), null);
  assert.equal(cardInspirationLine(p('abu019')), null);
});

test('card: o componente mostra a linha embaixo do código', () => {
  const card = fs.readFileSync(new URL('../components/PerfumeCard.tsx', import.meta.url), 'utf8');
  assert.match(card, /import \{ cardInspirationLine \} from '\.\.\/domain\/cardInspiration';/);
  const codigo = card.indexOf('<span>{displayCode}</span>');
  const linha = card.indexOf('data-testid="perfume-card-inspiration"');
  assert.ok(codigo > 0 && linha > codigo, 'a linha vem depois do código');
  assert.match(card, /\{inspirationLine && \(/);
});
