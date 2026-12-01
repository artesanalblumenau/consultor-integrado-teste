import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitBreaker } from './circuitBreaker.ts';

test('CircuitBreaker: limita por minuto por 30 segundos e recupera automaticamente', () => {
  const breaker = new CircuitBreaker();
  breaker.openFor('primary', 'rate_limit', 1_000);
  assert.equal(breaker.canTry('primary', 30_999), false);
  assert.equal(breaker.canTry('primary', 31_000), true);
  assert.equal(breaker.snapshot(31_000).primary.open, false);
});

test('CircuitBreaker: cota diária pausa por 15 minutos', () => {
  const breaker = new CircuitBreaker();
  breaker.openFor('primary', 'daily_quota', 5_000);
  assert.equal(breaker.canTry('primary', 904_999), false);
  assert.equal(breaker.canTry('primary', 905_000), true);
});

test('CircuitBreaker: erro de configuração pausa por 10 minutos', () => {
  const breaker = new CircuitBreaker();
  breaker.openFor('secondary', 'config', 0);
  assert.equal(breaker.canTry('secondary', 599_999), false);
  assert.equal(breaker.canTry('secondary', 600_000), true);
});

test('CircuitBreaker: sucesso limpa o estado e reset limpa todos os modelos', () => {
  const breaker = new CircuitBreaker();
  breaker.openFor('primary', 'rate_limit', 0);
  breaker.recordSuccess('primary');
  assert.equal(breaker.canTry('primary', 1), true);
  breaker.openFor('primary', 'daily_quota', 0);
  breaker.openFor('secondary', 'config', 0);
  breaker.reset();
  assert.deepEqual(breaker.snapshot(1), {});
});
