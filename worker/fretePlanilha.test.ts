// Frete pela planilha MENSAGENS DO SITE (Luciano, 17/12/2026, 22h38): liga/desliga, peso e caixa
// ("Peso 0,30 | A 9 | L 14 | C 18": A altura, L largura, C comprimento) e serviços ("PAC, SEDEX, J&T, Loggi").
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { resetFrete } from './frete.ts';
import { resetFreteConfig, lerCaixa, lerServicos, configDaPlanilha, CAIXAS_PADRAO } from './freteConfig.ts';

const PLANILHA = 'https://script.google.com/macros/s/MENSAGENS/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave', MENSAGENS_SITE_URL: PLANILHA };
const ME = [
  { name: 'PAC', price: '16.11', delivery_time: 6, company: { name: 'Correios' } },
  { name: 'SEDEX', price: '19.41', delivery_time: 2, company: { name: 'Correios' } },
  { name: '.Package', price: '15.00', delivery_time: 5, company: { name: 'Jadlog' } },
  { name: 'Standard', price: '14.00', delivery_time: 7, company: { name: 'J&T Express' } },
  { name: 'Loggi Ponto', price: '17.00', delivery_time: 4, company: { name: 'Loggi' } },
];

async function chamar(caminho: string, planilha: unknown) {
  resetFreteConfig();
  const real = globalThis.fetch;
  const corpos: Record<string, unknown>[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(PLANILHA)) {
      if (planilha instanceof Error) throw planilha;
      return Response.json(planilha);
    }
    corpos.push(JSON.parse(String(init?.body)));
    return Response.json(ME);
  }) as typeof fetch;
  try {
    const res = await worker.fetch(new Request(`https://x.dev${caminho}`, { headers: { 'CF-Connecting-IP': '5.5.5.5' } }), env);
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, corpos };
  } finally {
    globalThis.fetch = real;
  }
}

test('planilha: caixa escrita do jeito combinado (Peso | A | L | C), com vírgula ou ponto, com ou sem palavra inteira', () => {
  assert.deepEqual(lerCaixa('Peso 0,30 | A 9 | L 14 | C 18'), { weight: 0.3, height: 9, width: 14, length: 18 });
  assert.deepEqual(lerCaixa('peso: 0.2; altura 9; largura 14; comprimento 18'), { weight: 0.2, height: 9, width: 14, length: 18 });
  assert.deepEqual(lerCaixa('Peso 0,30 kg | A 9 cm | L 14 cm | C 18 cm'), { weight: 0.3, height: 9, width: 14, length: 18 });
  for (const errado of ['', '0,30 9 14 18', 'Peso 0,30 | A 9 | L 14', 'Peso 50 | A 9 | L 14 | C 18', 'Peso 0,3 | A 0 | L 14 | C 18']) {
    assert.equal(lerCaixa(errado), null, errado);
  }
});

test('planilha: padrão (sem linha ou escrito errado) = caixa 9 × 14 × 18; 1 frasco 0,30 kg e 2 frascos 0,60 kg (Luciano 23h18); frete DESLIGADO', () => {
  assert.deepEqual(CAIXAS_PADRAO[1], { weight: 0.3, height: 9, width: 14, length: 18 });
  assert.deepEqual(CAIXAS_PADRAO[2], { weight: 0.6, height: 9, width: 14, length: 18 });
  const c = configDaPlanilha({ statusConsultor: 'ativo', frete1Frasco: 'qualquer coisa' });
  assert.equal(c.ativo, false);
  assert.deepEqual(c.caixas, CAIXAS_PADRAO);
  assert.deepEqual(c.servicos, []);
  assert.deepEqual(lerServicos('PAC, SEDEX ; J&T\nLoggi'), ['PAC', 'SEDEX', 'J&T', 'Loggi']);
});

test('planilha: /api/frete/status diz ATIVO só com a linha "Frete" em ATIVO; planilha fora → desligado', async () => {
  assert.deepEqual((await chamar('/api/frete/status', { statusFrete: 'ativo' })).body, { ativo: true, frascos: [1, 2] });
  assert.deepEqual((await chamar('/api/frete/status', { statusFrete: 'desativado' })).body, { ativo: false, frascos: [1, 2] });
  assert.deepEqual((await chamar('/api/frete/status', {})).body, { ativo: false, frascos: [1, 2] });
  assert.deepEqual((await chamar('/api/frete/status', new Error('fora do ar'))).body, { ativo: false, frascos: [1, 2], tentarDeNovo: true }); // 27/12: a página pergunta de novo
});

test('planilha: o cálculo usa o peso e a caixa da planilha (A = altura, L = largura, C = comprimento)', async () => {
  resetFrete();
  const r = await chamar('/api/frete?cep=88504020&frascos=2', { frete2Frascos: 'Peso 0,45 | A 10 | L 15 | C 20' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.corpos[0].package, { weight: 0.45, height: 10, width: 15, length: 20 });
  resetFrete();
  // Desde 21/12 planilha fora não calcula mais (worker/fretePlanilhaLenta.test.ts); o padrão vale para a linha que falta.
  const padrao = await chamar('/api/frete?cep=88504020&frascos=1', { statusFrete: 'ativo' });
  assert.deepEqual(padrao.corpos[0].package, CAIXAS_PADRAO[1]);
});

test('planilha: "Frete serviços" escolhe as modalidades (PAC não puxa o .Package da Jadlog)', async () => {
  resetFrete();
  const r = await chamar('/api/frete?cep=88504020', { freteServicos: 'PAC, J&T' });
  assert.deepEqual((r.body.opcoes as { servico: string }[]).map((o) => o.servico), ['Standard', 'PAC']);
  resetFrete();
  const ponto = await chamar('/api/frete?cep=88504020', { freteServicos: 'PAC, SEDEX, Package Centralizado' });
  assert.deepEqual((ponto.body.opcoes as { servico: string }[]).map((o) => o.servico), ['PAC', 'SEDEX'], '.Package simples não é o Centralizado');
  resetFrete();
  const vazio = await chamar('/api/frete?cep=88504020', { freteServicos: '' });
  assert.deepEqual((vazio.body.opcoes as { transportadora: string }[]).map((o) => o.transportadora), ['J&T Express', 'Correios', 'Correios'], 'vazio = os 5 do Luciano (21/12), sem .Package e Loggi Ponto');
});

test('planilha: mudou a caixa na planilha → não usa a conta guardada da caixa antiga', async () => {
  resetFrete();
  const a = await chamar('/api/frete?cep=88504020&frascos=2', { frete2Frascos: 'Peso 0,30 | A 9 | L 14 | C 18' });
  const b = await chamar('/api/frete?cep=88504020&frascos=2', { frete2Frascos: 'Peso 0,50 | A 9 | L 14 | C 18' });
  assert.equal(a.corpos.length, 1);
  assert.equal(b.corpos.length, 1);
  assert.equal(b.corpos[0].package && (b.corpos[0].package as { weight: number }).weight, 0.5);
});

test('planilha: linhas "Frete N frascos" de 1 a 10 viram opções; sem linha, a quantidade não existe', async () => {
  const planilha = {
    statusFrete: 'ativo',
    freteCaixas: { '1': 'Peso 0,20 | A 9 | L 14 | C 18', '3': 'Peso 0,45 | A 9 | L 14 | C 18', '10': 'Peso 1,5 | A 20 | L 20 | C 30', '11': 'Peso 2 | A 20 | L 20 | C 30', '5': 'escrito errado' },
  };
  assert.deepEqual((await chamar('/api/frete/status', planilha)).body, { ativo: true, frascos: [1, 2, 3, 10] });
  resetFrete();
  const tres = await chamar('/api/frete?cep=88504020&frascos=3', planilha);
  assert.equal(tres.status, 200);
  assert.deepEqual(tres.corpos[0].package, { weight: 0.45, height: 9, width: 14, length: 18 });
  const dez = await chamar('/api/frete?cep=88504020&frascos=10', planilha);
  assert.deepEqual(dez.corpos[0].package, { weight: 1.5, height: 20, width: 20, length: 30 });
  for (const q of ['5', '11', '0', 'abc', '2.5']) {
    const r = await chamar(`/api/frete?cep=88504020&frascos=${q}`, planilha);
    assert.equal(r.status, 400, q);
    assert.equal(r.body.code, 'FRASCOS_INVALIDO');
    assert.equal(r.corpos.length, 0);
  }
});

test('planilha: "Seguro 92" na linha da quantidade → calcula com seguro de R$ 92; sem "Seguro", sem seguro', async () => {
  assert.deepEqual(lerCaixa('Peso 0,30 | A 9 | L 14 | C 18 | Seguro 92'), { weight: 0.3, height: 9, width: 14, length: 18, seguro: 92 });
  assert.deepEqual(lerCaixa('Peso 0,30 | A 9 | L 14 | C 18 | Seguro R$ 184,50'), { weight: 0.3, height: 9, width: 14, length: 18, seguro: 184.5 });
  resetFrete();
  const com = await chamar('/api/frete?cep=88504020&frascos=1', { freteCaixas: { '1': 'Peso 0,30 | A 9 | L 14 | C 18 | Seguro 92' } });
  assert.deepEqual(com.corpos[0].package, { weight: 0.3, height: 9, width: 14, length: 18 });
  assert.deepEqual(com.corpos[0].options, { receipt: false, own_hand: false, insurance_value: 92 });
  resetFrete();
  const sem = await chamar('/api/frete?cep=88504020&frascos=1', { freteCaixas: { '1': 'Peso 0,30 | A 9 | L 14 | C 18' } });
  assert.deepEqual(sem.corpos[0].options, { receipt: false, own_hand: false });
});
