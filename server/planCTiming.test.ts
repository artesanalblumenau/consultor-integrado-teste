import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_C_AFTER_MS, HEDGE_SECONDARY_AFTER_MS, CHAIN_DEADLINE_MS } from './chainConfig.ts';

test('plano C entra em até 12 s num pedido de perfume, depois de o reserva ter tido chance', () => {
  assert.ok(PLAN_C_AFTER_MS <= 12_000, `PLAN_C_AFTER_MS=${PLAN_C_AFTER_MS}`);
  assert.ok(PLAN_C_AFTER_MS >= HEDGE_SECONDARY_AFTER_MS + 5_000, 'o reserva precisa de pelo menos 5 s');
  assert.ok(PLAN_C_AFTER_MS < CHAIN_DEADLINE_MS);
});
