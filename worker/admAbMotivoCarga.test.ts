import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 17/12: a ADM AB escreveu só "2+1 ERRADA" no teste de carga das 14h16 e ele não sabia o motivo.
// Na verdade a 2ª mensagem deu erro (catálogo do Google não respondeu) e não havia cards para conferir.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(gs + '\nthis.explicarConversa_ = explicarConversa_; this.jsonDaLinha_ = jsonDaLinha_;', ctx);
const explicar = ctx.explicarConversa_ as (c: unknown, q: unknown) => string;
const jsonDaLinha = ctx.jsonDaLinha_ as (t: string, m: string) => unknown;

// Registro real do GitHub do teste de 17/12 14h16 (as duas linhas que importam).
const LOG_14H16 = [
  '2026-12-17T17:17:58.0755180Z {"total":1,"perguntouGenero":1,"responderamComCards":0,"regra2mais1Ok":0,"resumoSegundaMensagem":{"nome":"conversas (2ª mensagem)","total":1,"ok":0,"falhas":{"503 consultor CATALOG_UNAVAILABLE":1},"porModelo":{},"tempoMs":{"min":null,"mediana":null,"p95":null,"max":null}}}',
  '2026-12-17T17:17:58.0758700Z REGRA 2+1 QUEBRADA: {"pedido":"quero perfume cítrico","genero":"feminino","primeira":{"model":"backend-gender-clarification","texto":"..."},"segunda":{"status":503,"model":null,"cards":[],"texto":"No momento houve uma dificuldade técnica"}}',
].join('\n');

test('ADM AB: teste de 14h16 explica que a 2ª mensagem deu erro por causa do catálogo (não "2+1 ERRADA")', () => {
  const texto = explicar(jsonDaLinha(LOG_14H16, '"perguntouGenero"'), jsonDaLinha(LOG_14H16, 'REGRA 2+1 QUEBRADA'));
  assert.equal(texto, 'perguntou o gênero; 2+1 não conferida: a 2ª mensagem deu erro (o catálogo do Google não respondeu)');
});

test('ADM AB: conversa certa continua "perguntou o gênero; 2+1 certa"', () => {
  const c = { total: 1, perguntouGenero: 1, responderamComCards: 1, regra2mais1Ok: 1, resumoSegundaMensagem: { total: 1, ok: 1, falhas: {} } };
  assert.equal(explicar(c, null), 'perguntou o gênero; 2+1 certa');
});

test('ADM AB: cards na combinação errada dizem o que veio', () => {
  const c = { total: 1, perguntouGenero: 1, responderamComCards: 1, regra2mais1Ok: 0, resumoSegundaMensagem: { total: 1, ok: 1, falhas: {} } };
  const q = { genero: 'feminino', segunda: { cards: ['ABF001:feminino', 'ABF002:feminino', 'ABF003:feminino'] } };
  assert.equal(explicar(c, q), 'perguntou o gênero; 2+1 ERRADA: pediu feminino e vieram feminino + feminino + feminino');
  const q2 = { genero: 'masculino', segunda: { cards: ['ABM001:masculino', 'ABU001:compartilhavel', 'ABU002:compartilhavel'] } };
  assert.match(explicar(c, q2), /vieram masculino \+ unissex \+ unissex$/);
});

test('ADM AB: sem cards, outros erros e gênero não perguntado têm texto próprio', () => {
  const base = { total: 1, perguntouGenero: 1, regra2mais1Ok: 0 };
  assert.match(explicar({ ...base, responderamComCards: 0, resumoSegundaMensagem: { ok: 1, falhas: {} } }, null), /2\+1 não conferida: a 2ª mensagem veio sem cards$/);
  assert.match(explicar({ ...base, responderamComCards: 0, resumoSegundaMensagem: { ok: 0, falhas: { 'sem resposta timeout': 1 } } }, null), /o site demorou demais e não respondeu\)$/);
  assert.match(explicar({ ...base, responderamComCards: 0, resumoSegundaMensagem: { ok: 0, falhas: { '503 consultor CONSULTANT_DISABLED': 2 } } }, null), /o consultor estava desligado \(2 vezes\)\)$/);
  assert.match(explicar({ ...base, perguntouGenero: 0, responderamComCards: 1, regra2mais1Ok: 1, resumoSegundaMensagem: { ok: 1 } }, null), /^NÃO perguntou o gênero/);
  assert.equal(explicar(null, null), '-');
});

test('ADM AB: a linha do teste usa a explicação nova e pinta de vermelho a conversa com problema', () => {
  assert.match(gs, /const conv = explicarConversa_\(conversa, jsonDaLinha_\(log, 'REGRA 2\+1 QUEBRADA'\)\);/);
  assert.doesNotMatch(gs, /'2\+1 certa' : '2\+1 ERRADA'/);
  assert.match(gs, /conv\.indexOf\('2\+1 certa'\) < 0\) aba\.getRange\(2, 11\)\.setBackground\('#fde2e1'\)/);
  assert.match(gs, /versao conferida pelo Luciano/);
});
