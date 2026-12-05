import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarVigia } from './vigia.mjs';

const ok = () => ({
  health: { status: 200 }, site: { status: 200, temCarrossel: true },
  config: { status: 200, body: { consultantEnabled: true } },
  catalogo: { status: 200, body: { products: Array.from({ length: 195 }, () => ({})) } },
  chat: { status: 200, body: { model: 'gemini-3.1-flash-lite', recommendations: [{ genderProfile: 'masculino' }, { genderProfile: 'masculino' }, { genderProfile: 'compartilhavel' }] } },
  preco: { status: 200, body: { replyText: 'O ABM060 custa R$ 92,00 no frasco de 60 ml.' } },
});

test('tudo funcionando → nenhum problema, nenhum aviso (não manda notificação)', () => {
  assert.deepEqual(avaliarVigia(ok()), { problemas: [], avisos: [] });
});
test('site fora do ar → problema', () => {
  const r = ok(); r.health = { status: 0 }; r.site = { status: 0 };
  assert.equal(avaliarVigia(r).problemas.length, 2);
});
test('cota do Google acabou → problema explicado', () => {
  const r = ok(); r.chat = { status: 503, body: { code: 'DAILY_QUOTA_EXHAUSTED' } };
  assert.match(avaliarVigia(r).problemas.join(' '), /cota grátis do Google acabou/);
});
test('chat sem cards ou com feminino num pedido masculino → problema', () => {
  const r = ok(); r.chat.body.recommendations = [];
  assert.match(avaliarVigia(r).problemas.join(' '), /sem cards/);
  const r2 = ok(); r2.chat.body.recommendations[0].genderProfile = 'feminino';
  assert.match(avaliarVigia(r2).problemas.join(' '), /feminino num pedido masculino/);
});
test('plano C atendeu → só aviso', () => {
  const r = ok(); r.chat.body.model = 'backend-plano-c';
  const a = avaliarVigia(r);
  assert.equal(a.problemas.length, 0);
  assert.match(a.avisos.join(' '), /plano C/);
});
test('catálogo vazio → problema; catálogo pequeno → aviso', () => {
  const r = ok(); r.catalogo.body.products = [];
  assert.match(avaliarVigia(r).problemas.join(' '), /catálogo não carregou/);
  const r2 = ok(); r2.catalogo.body.products = [{}, {}];
  assert.match(avaliarVigia(r2).avisos.join(' '), /só 2 perfumes/);
});
test('consultor desligado → aviso (e não acusa o chat)', () => {
  const r = ok(); r.config.body.consultantEnabled = false; r.chat = { status: 503, body: { code: 'CONSULTANT_DISABLED' } }; r.preco = null;
  const a = avaliarVigia(r);
  assert.equal(a.problemas.length, 0);
  assert.match(a.avisos.join(' '), /DESLIGADO/);
});
test('preço do ABM060 não veio → problema', () => {
  const r = ok(); r.preco.body.replyText = 'Não sei.';
  assert.match(avaliarVigia(r).problemas.join(' '), /ABM060/);
});
