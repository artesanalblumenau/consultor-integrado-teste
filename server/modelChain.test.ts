import test from 'node:test';
import assert from 'node:assert/strict';
import { runModelChain, type ChainTier } from './modelChain.ts';
import { CircuitBreaker } from './circuitBreaker.ts';

// Tempos curtos só para o teste: "corrida" começa o reserva aos 40 ms e a Gemma aos 80 ms; limite total 300 ms.
const OPCOES = { hedgeDelaysMs: [40, 80], deadlineMs: 300 };
const OK = (quem: string) => JSON.stringify({ replyText: `resposta do ${quem}` });
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); });
  });

interface Roteiro { demoraMs: number; resultado: string | Error }
function montarTiers(roteiro: Record<string, Roteiro>, chamadas: string[], cancelados: string[] = []): ChainTier[] {
  return ['primary', 'secondary', 'edge'].map((id) => ({
    id,
    model: `modelo-${id}`,
    timeoutMs: 1_000,
    invoke: async (_model, _system, _contents, _timeoutMs, signal) => {
      chamadas.push(id);
      signal?.addEventListener('abort', () => cancelados.push(id));
      const passo = roteiro[id];
      await sleep(passo.demoraMs, signal);
      if (passo.resultado instanceof Error) throw passo.resultado;
      return passo.resultado;
    },
  }));
}
const erro = (status: number, message = 'falhou') => Object.assign(new Error(message), { status });
const silencio = () => {};

test('principal rápido: só ele é chamado e responde', async () => {
  const chamadas: string[] = [];
  const tiers = montarTiers({ primary: { demoraMs: 5, resultado: OK('principal') }, secondary: { demoraMs: 5, resultado: OK('reserva') }, edge: { demoraMs: 5, resultado: OK('gemma') } }, chamadas);
  const r = await runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio });
  assert.equal(r.tier.id, 'primary');
  assert.deepEqual(chamadas, ['primary']);
});

test('principal lento: o reserva entra na corrida sem esperar o principal desistir, e quem responder primeiro vence', async () => {
  const chamadas: string[] = [];
  const cancelados: string[] = [];
  const tiers = montarTiers({ primary: { demoraMs: 250, resultado: OK('principal') }, secondary: { demoraMs: 20, resultado: OK('reserva') }, edge: { demoraMs: 5, resultado: OK('gemma') } }, chamadas, cancelados);
  const inicio = Date.now();
  const r = await runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio });
  const tempo = Date.now() - inicio;
  assert.equal(r.tier.id, 'secondary');
  assert.ok(tempo < 150, `respondeu em ${tempo} ms; não pode esperar o principal (250 ms)`);
  assert.deepEqual(chamadas, ['primary', 'secondary']);
  assert.ok(cancelados.includes('primary'), 'a chamada lenta do principal é cancelada depois que o reserva respondeu');
});

test('principal falha rápido: o reserva é chamado na hora, sem esperar o tempo da corrida', async () => {
  const chamadas: string[] = [];
  const tiers = montarTiers({ primary: { demoraMs: 2, resultado: erro(503) }, secondary: { demoraMs: 5, resultado: OK('reserva') }, edge: { demoraMs: 5, resultado: OK('gemma') } }, chamadas);
  const inicio = Date.now();
  const r = await runModelChain(tiers, 'sys', [], { hedgeDelaysMs: [200, 250], deadlineMs: 400, breaker: new CircuitBreaker(), log: silencio });
  assert.equal(r.tier.id, 'secondary');
  assert.ok(Date.now() - inicio < 100);
});

test('os dois Gemini lentos: a Gemma entra na corrida e salva a resposta', async () => {
  const chamadas: string[] = [];
  const tiers = montarTiers({ primary: { demoraMs: 280, resultado: OK('principal') }, secondary: { demoraMs: 280, resultado: OK('reserva') }, edge: { demoraMs: 20, resultado: OK('gemma') } }, chamadas);
  const r = await runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio });
  assert.equal(r.tier.id, 'edge');
  assert.deepEqual(chamadas, ['primary', 'secondary', 'edge']);
});

test('ninguém responde: desiste no limite total de tempo, sem passar dele', async () => {
  const tiers = montarTiers({ primary: { demoraMs: 2_000, resultado: OK('p') }, secondary: { demoraMs: 2_000, resultado: OK('s') }, edge: { demoraMs: 2_000, resultado: OK('e') } }, []);
  const inicio = Date.now();
  await assert.rejects(runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio }), (e: unknown) => (e as Error).name === 'TimeoutError');
  const tempo = Date.now() - inicio;
  assert.ok(tempo >= 290 && tempo < 450, `desistiu em ${tempo} ms`);
});

test('todos falham: devolve o erro (não de cota) para virar a mensagem amigável', async () => {
  const tiers = montarTiers({ primary: { demoraMs: 2, resultado: erro(503, 'principal fora') }, secondary: { demoraMs: 2, resultado: erro(500, 'reserva fora') }, edge: { demoraMs: 2, resultado: erro(502, 'gemma fora') } }, []);
  await assert.rejects(runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio }), /principal fora/);
});

test('cota DIÁRIA do Google acabou: não insiste no outro Gemini, mas a Gemma (Cloudflare) ainda responde', async () => {
  const chamadas: string[] = [];
  const diaria = erro(429, 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier');
  const tiers = montarTiers({ primary: { demoraMs: 2, resultado: diaria }, secondary: { demoraMs: 2, resultado: OK('reserva') }, edge: { demoraMs: 5, resultado: OK('gemma') } }, chamadas);
  const r = await runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio });
  assert.equal(r.tier.id, 'edge');
  assert.deepEqual(chamadas, ['primary', 'edge']);
});

test('cota diária do Google acabou e não há Gemma: devolve o erro de cota (vira a mensagem de cota esgotada)', async () => {
  const chamadas: string[] = [];
  const diaria = erro(429, 'Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier');
  const tiers = montarTiers({ primary: { demoraMs: 2, resultado: diaria }, secondary: { demoraMs: 2, resultado: OK('reserva') }, edge: { demoraMs: 2, resultado: OK('gemma') } }, chamadas).slice(0, 2);
  await assert.rejects(runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio }), /PerDay/);
  assert.deepEqual(chamadas, ['primary']);
});

test('resposta em formato inválido conta como falha e passa para o próximo', async () => {
  const tiers = montarTiers({ primary: { demoraMs: 2, resultado: 'isso não é JSON' }, secondary: { demoraMs: 5, resultado: OK('reserva') }, edge: { demoraMs: 5, resultado: OK('gemma') } }, []);
  const r = await runModelChain(tiers, 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: silencio });
  assert.equal(r.tier.id, 'secondary');
});

test('cliente fechou a página: a corrida é cancelada', async () => {
  const controller = new AbortController();
  const tiers = montarTiers({ primary: { demoraMs: 500, resultado: OK('p') }, secondary: { demoraMs: 500, resultado: OK('s') }, edge: { demoraMs: 500, resultado: OK('e') } }, []);
  setTimeout(() => controller.abort(), 20);
  await assert.rejects(runModelChain(tiers, 'sys', [], { ...OPCOES, signal: controller.signal, breaker: new CircuitBreaker(), log: silencio }), (e: unknown) => (e as Error).name === 'AbortError');
});

test('modelo bloqueado pelo "disjuntor" (ex.: sem permissão) é pulado nas próximas perguntas', async () => {
  const breaker = new CircuitBreaker();
  const chamadas1: string[] = [];
  await runModelChain(montarTiers({ primary: { demoraMs: 2, resultado: erro(403) }, secondary: { demoraMs: 2, resultado: OK('reserva') }, edge: { demoraMs: 2, resultado: OK('g') } }, chamadas1), 'sys', [], { ...OPCOES, breaker, log: silencio });
  const chamadas2: string[] = [];
  const r = await runModelChain(montarTiers({ primary: { demoraMs: 2, resultado: OK('p') }, secondary: { demoraMs: 2, resultado: OK('reserva') }, edge: { demoraMs: 2, resultado: OK('g') } }, chamadas2), 'sys', [], { ...OPCOES, breaker, log: silencio });
  assert.equal(r.tier.id, 'secondary');
  assert.deepEqual(chamadas2, ['secondary']);
});

test('registra no painel da Cloudflare cada falha, com o modelo e o motivo', async () => {
  const linhas: string[] = [];
  await runModelChain(montarTiers({ primary: { demoraMs: 2, resultado: erro(503, 'fora do ar') }, secondary: { demoraMs: 2, resultado: OK('reserva') }, edge: { demoraMs: 2, resultado: OK('g') } }, []), 'sys', [], { ...OPCOES, breaker: new CircuitBreaker(), log: (l) => linhas.push(l) });
  assert.ok(linhas.some((l) => l.includes('[chain] primary (modelo-primary)') && l.includes('503')), linhas.join(' | '));
});
