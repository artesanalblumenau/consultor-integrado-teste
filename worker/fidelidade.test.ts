import test from 'node:test';
import assert from 'node:assert/strict';
import { saldoSeguro as saldoDoPrazo } from './fidelidade';
import fs from 'node:fs';
import vm from 'node:vm';
import worker, { type Env } from './index.ts';
import { normalizarWhatsapp, resetFidelidadeLimiter } from './fidelidade.ts';

// Programa de fidelidade (Luciano, 10/12/2026): o site pergunta o saldo de UM número ao script do Google.
const GOOGLE = 'https://script.google.com/macros/s/EXEMPLO/exec';
const base: Env = { ASSETS: { fetch: async () => new Response('ok') }, FIDELIDADE_URL: GOOGLE };

// O liga/desliga (aba Config, B2) é perguntado ao Google com ?status=1; nestes testes ele está ATIVO,
// a não ser que o teste diga outra coisa. "chamadas" lista só as consultas de saldo.
async function consultar(numero: string, env: Env, google: () => Promise<Response>, ip = '1.2.3.4', status: () => Promise<Response> = async () => Response.json({ ok: true, ativo: true })) {
  const realFetch = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('status=1')) return status();
    chamadas.push(url);
    return google();
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev/api/fidelidade?numero=${encodeURIComponent(numero)}`, { headers: { 'CF-Connecting-IP': ip } }), env);
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, chamadas, cache: res.headers.get('Cache-Control') };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('fidelidade (site): número com DDD → pergunta ao Google só aquele número e devolve a contagem', async () => {
  resetFidelidadeLimiter();
  const r = await consultar('(47) 99999-1234', base, async () =>
    Response.json({ ok: true, encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2027-12-01', quantidade: 4 } }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2027-12-01', quantidade: 4 } });
  assert.deepEqual(r.chamadas, [`${GOOGLE}?numero=47999991234`]);
  assert.equal(r.cache, 'no-store');
});

// Regra mudada de propósito pelo Luciano (13/12): a página mostra o PRIMEIRO nome ("Bruno, você tem 3 de 10").
// Continua verificado: sobrenome, telefone, o que comprou e qualquer outra coisa que o Google mande não chegam ao cliente.
test('fidelidade (site): do Google só passa o PRIMEIRO nome; sobrenome, telefone e compras nunca chegam ao cliente', async () => {
  resetFidelidadeLimiter();
  const r = await consultar('47999991234', base, async () =>
    Response.json({ ok: true, encontrado: true, saldo: 3, brindesDisponiveis: 0, progresso: 3, faltam: 7, proximoVencimento: null, nome: 'Bruno Garcia - 47 9251 1733', compras: ['Vibrato'] }));
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.body).sort(), ['brindesDisponiveis', 'encontrado', 'faltam', 'nome', 'progresso', 'proximoVencimento', 'saldo']);
  assert.equal(r.body.nome, 'Bruno');
  assert.doesNotMatch(JSON.stringify(r.body), /Garcia|9251|1733|Vibrato/);
});

test('fidelidade (site): nome estranho do Google (número, código, muito comprido) → sem nome, só a contagem', async () => {
  for (const nome of ['47 99999-1234', '<script>alert(1)</script>', 'A', 'Abcdefghijklmnopqrstuvwxyz', '', 123]) {
    resetFidelidadeLimiter();
    const r = await consultar('47999991234', base, async () =>
      Response.json({ ok: true, encontrado: true, saldo: 3, brindesDisponiveis: 0, progresso: 3, faltam: 7, proximoVencimento: null, nome }));
    assert.equal(r.body.nome, undefined, String(nome));
    assert.doesNotMatch(JSON.stringify(r.body), /script|99999/);
  }
  resetFidelidadeLimiter();
  const acento = await consultar('47999991234', base, async () =>
    Response.json({ ok: true, encontrado: true, saldo: 1, brindesDisponiveis: 0, progresso: 1, faltam: 9, proximoVencimento: null, nome: 'joão pedro' }));
  assert.equal(acento.body.nome, 'João');
});

test('fidelidade (site): número não encontrado → "encontrado: false" (sem erro)', async () => {
  resetFidelidadeLimiter();
  const r = await consultar('47999991234', base, async () => Response.json({ ok: true, encontrado: false }));
  assert.deepEqual(r.body, { encontrado: false });
});

test('fidelidade (site): número sem DDD ou incompleto → pede o DDD e nem pergunta ao Google', async () => {
  resetFidelidadeLimiter();
  for (const n of ['99999-1234', '', 'abc', '123456']) {
    const r = await consultar(n, base, async () => Response.json({ ok: true, encontrado: false }));
    assert.equal(r.status, 400, n);
    assert.equal(r.body.code, 'NUMERO_INVALIDO');
    assert.deepEqual(r.chamadas, []);
  }
});

test('fidelidade (site): limite de 8 consultas por pessoa a cada 10 minutos (ninguém fica testando números)', async () => {
  resetFidelidadeLimiter();
  const ok = async () => Response.json({ ok: true, encontrado: false });
  for (let i = 0; i < 8; i++) assert.equal((await consultar(`4799999${String(1000 + i)}`, base, ok, '9.9.9.9')).status, 200);
  const nona = await consultar('47999992000', base, ok, '9.9.9.9');
  assert.equal(nona.status, 429);
  assert.deepEqual(nona.chamadas, []);
  assert.equal((await consultar('47999992000', base, ok, '8.8.8.8')).status, 200, 'outra pessoa continua consultando');
});

test('fidelidade (site): Google fora do ar, demorando ou resposta estranha → "tente mais tarde" (503), sem derrubar nada', async () => {
  for (const google of [
    async () => new Response('erro', { status: 500 }),
    async () => { throw new Error('timeout'); },
    async () => new Response('<html>login</html>', { headers: { 'Content-Type': 'text/html' } }),
    async () => Response.json({ ok: false, erro: 'numero-invalido' }),
  ]) {
    resetFidelidadeLimiter();
    const r = await consultar('47999991234', base, google);
    assert.equal(r.status, 503);
    assert.equal(r.body.code, 'FIDELIDADE_INDISPONIVEL');
  }
});

test('fidelidade (site): sem o endereço do Google configurado → "em breve"', async () => {
  resetFidelidadeLimiter();
  const r = await consultar('47999991234', { ...base, FIDELIDADE_URL: undefined }, async () => Response.json({}));
  assert.equal(r.status, 503);
  assert.deepEqual(r.chamadas, []);
});

test('fidelidade: o site e o script do Google entendem o WhatsApp do mesmo jeito', () => {
  const ctx: Record<string, unknown> = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8'), ctx);
  const doGoogle = ctx.normalizarWhatsapp as (v: unknown) => string | null;
  for (const v of ['(47) 99999-1234', '+55 47 99999-1234', '4799991234', '(47) 3333-4444', '99999-1234', '', 'x', '554733334444', '5547999991234']) {
    assert.equal(normalizarWhatsapp(v), doGoogle(v), v);
  }
});

// Regra mudada de propósito pelo Luciano (10/12, 22h): o nome do comprador (coluna AA) vai para a planilha Google dele.
// Continua verificado: nenhuma coluna de valores/custos sai do Excel, e o site nunca recebe o nome (testes acima).
test('fidelidade: o Excel manda só Qtd, Tipo, Ml, Comprador, WhatsApp, Situação e Data (nunca valores ou custos)', () => {
  const macro = fs.readFileSync(new URL('../fidelidade/fidelidade-excel.bas', import.meta.url), 'utf8');
  const colunas = [...macro.matchAll(/ws\.Cells\(r, "([A-Z]+)"\)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(colunas)].sort(), ['A', 'AA', 'AB', 'AC', 'AD', 'B', 'D']);
  assert.match(macro, /Workbook_AfterSave/);
});

test('fidelidade: o endereço do script do Google está configurado no site de teste (wrangler.jsonc)', () => {
  const config = fs.readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(config, /"FIDELIDADE_URL": "https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec"/);
});

test('fidelidade: o Excel só manda linhas de Perfume Masculino, Feminino ou Unissex (o resto fica no computador)', () => {
  const macro = fs.readFileSync(new URL('../fidelidade/fidelidade-excel.bas', import.meta.url), 'utf8');
  assert.match(macro, /If Limpo\(ws\.Cells\(r, "AB"\)\.Value\) <> "" And EhPerfume\(ws\.Cells\(r, "B"\)\.Value\) Then/);
  assert.match(macro, /t = "perfume masculino" Or t = "perfume feminino" Or t = "perfume unissex"/);
});

async function status(env: Env, google: () => Promise<Response>) {
  const realFetch = globalThis.fetch;
  const chamadas: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    chamadas.push(String(input instanceof Request ? input.url : input));
    return google();
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request('https://x.dev/api/fidelidade/status'), env);
    return { body: (await res.json()) as { ativa: boolean }, chamadas };
  } finally {
    globalThis.fetch = realFetch;
  }
}

test('fidelidade (liga/desliga): Config B2 = ATIVO → menu aparece; DESATIVADO, vazio ou erro → escondido', async () => {
  resetFidelidadeLimiter();
  const ligada = await status(base, async () => Response.json({ ok: true, ativo: true }));
  assert.deepEqual(ligada.body, { ativa: true });
  assert.deepEqual(ligada.chamadas, [`${GOOGLE}?status=1`]);
  for (const google of [
    async () => Response.json({ ok: true, ativo: false }),
    async () => Response.json({ ok: true }),
    async () => new Response('erro', { status: 500 }),
    async () => { throw new Error('timeout'); },
    async () => new Response('<html>login</html>'),
  ]) {
    resetFidelidadeLimiter();
    assert.deepEqual((await status(base, google)).body, { ativa: false });
  }
  resetFidelidadeLimiter();
  assert.deepEqual((await status({ ...base, FIDELIDADE_URL: undefined }, async () => Response.json({ ok: true, ativo: true }))).body, { ativa: false });
});

test('fidelidade (liga/desliga): lido no máximo 1 vez por minuto (não pesa no Google)', async () => {
  resetFidelidadeLimiter();
  const primeira = await status(base, async () => Response.json({ ok: true, ativo: true }));
  const segunda = await status(base, async () => Response.json({ ok: true, ativo: false }));
  assert.equal(primeira.chamadas.length, 1);
  assert.equal(segunda.chamadas.length, 0, 'usa o valor guardado');
  assert.deepEqual(segunda.body, { ativa: true });
});

test('fidelidade (liga/desliga): DESATIVADO → a consulta pelo site não responde a contagem', async () => {
  resetFidelidadeLimiter();
  const r = await consultar('47999991234', base, async () => Response.json({ ok: true, encontrado: true, saldo: 3, brindesDisponiveis: 0, progresso: 3, faltam: 7 }), '1.2.3.4',
    async () => Response.json({ ok: true, ativo: false }));
  assert.equal(r.status, 503);
  assert.equal(r.body.code, 'FIDELIDADE_DESATIVADA');
  assert.deepEqual(r.chamadas, [], 'nem pergunta o saldo ao Google');
});

test('fidelidade (data de início): o status leva a data da aba Config (B1) só quando está ligada e a data é válida', async () => {
  resetFidelidadeLimiter();
  assert.deepEqual((await status(base, async () => Response.json({ ok: true, ativo: true, inicio: '2027-01-01' }))).body, { ativa: true, inicio: '2027-01-01' });
  resetFidelidadeLimiter();
  assert.deepEqual((await status(base, async () => Response.json({ ok: true, ativo: false, inicio: '2027-01-01' }))).body, { ativa: false });
  resetFidelidadeLimiter();
  assert.deepEqual((await status(base, async () => Response.json({ ok: true, ativo: true, inicio: 'amanhã<script>' }))).body, { ativa: true });
});

test('fidelidade (site): o prazo para retirar o brinde só passa se for uma data', () => {
  const r = { ok: true, encontrado: true, saldo: 0, brindesDisponiveis: 1, progresso: 0, faltam: 10 };
  assert.equal(saldoDoPrazo({ ...r, prazoRetirada: '2027-01-24' })?.prazoRetirada, '2027-01-24');
  for (const prazoRetirada of [null, 'Maria', '24/01/2027', 5]) assert.equal('prazoRetirada' in (saldoDoPrazo({ ...r, prazoRetirada }) ?? {}), false);
});

// Config B2 = ENCERRANDO (Luciano, 01/01/2027): sai do menu, mas a consulta continua para quem participa.
test('fidelidade (site) encerrando: a consulta funciona e diz que está encerrando; DESATIVADO continua fechado', async () => {
  const status = async () => Response.json({ ok: true, ativo: false, encerrando: true });
  resetFidelidadeLimiter();
  const r = await consultar('47999991234', base, async () => Response.json({ ok: true, encontrado: true, encerrando: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: null }), '1.2.3.4', status);
  assert.deepEqual([r.status, r.body.encerrando, r.body.progresso], [200, true, 7]);
  resetFidelidadeLimiter();
  assert.deepEqual((await consultar('47999991234', base, async () => Response.json({ ok: true, encontrado: false, encerrando: true }), '1.2.3.4', status)).body, { encontrado: false, encerrando: true });
  resetFidelidadeLimiter();
  const fechado = await consultar('47999991234', base, async () => Response.json({ ok: true, encontrado: false }), '1.2.3.4', async () => Response.json({ ok: true, ativo: false }));
  assert.deepEqual([fechado.status, fechado.body.code, fechado.chamadas.length], [503, 'FIDELIDADE_DESATIVADA', 0]);
  resetFidelidadeLimiter();
  const real = globalThis.fetch; globalThis.fetch = status as typeof fetch;
  try { assert.deepEqual(await (await worker.fetch(new Request('https://x.dev/api/fidelidade/status'), base)).json(), { ativa: false, encerrando: true }); } finally { globalThis.fetch = real; resetFidelidadeLimiter(); }
});
