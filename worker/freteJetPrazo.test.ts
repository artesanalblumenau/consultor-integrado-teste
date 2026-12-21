// Frete: J&T e prazo em faixa (Luciano 18/12/2026, diagnóstico das 11h20).
// (1) O Melhor Envio chama a J&T de "JeT" ("JeT · Standard"); a planilha diz "J&T Standard" → era jogada fora.
//     Agora "J&T" e "JeT" são a mesma transportadora (na planilha e na lista padrão).
// (2) O painel do Melhor Envio mostra o começo da faixa de prazo (PAC 4); o site mostrava ~o fim (6).
//     Escolha do Luciano (opção A): mostrar a faixa toda → "4 a 7 dias úteis" (prazoMin + prazo = máximo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { opcoesSeguras, servicoEscolhido, transportadoraPermitida } from './frete.ts';

const LISTA_LUCIANO = ['PAC', 'SEDEX', 'Package Centralizado', 'Loggi Express', 'J&T Standard'];

// Resposta real do Melhor Envio de 18/12 (CEP 88054-020, 1 frasco de 100 ml), só os campos que importam.
const REAL = [
  { name: 'PAC', price: '24.39', custom_price: '24.39', delivery_time: 6, custom_delivery_time: 6, delivery_range: { min: 4, max: 7 }, custom_delivery_range: { min: 4, max: 7 }, company: { name: 'Correios' } },
  { name: 'SEDEX', price: '27.30', custom_price: '27.30', delivery_time: 2, custom_delivery_time: 2, delivery_range: { min: 1, max: 3 }, custom_delivery_range: { min: 1, max: 3 }, company: { name: 'Correios' } },
  { name: '.Package Centralizado', price: '18.16', custom_price: '18.16', delivery_time: 5, custom_delivery_time: 5, delivery_range: { min: 3, max: 6 }, custom_delivery_range: { min: 3, max: 6 }, company: { name: 'Jadlog' } },
  { name: 'Express', price: '18.00', custom_price: '18.00', delivery_time: 3, custom_delivery_time: 3, delivery_range: { min: 2, max: 4 }, custom_delivery_range: { min: 2, max: 4 }, company: { name: 'Loggi' } },
  { name: 'Coleta', price: '40.37', custom_price: '40.37', delivery_time: 8, custom_delivery_time: 8, delivery_range: { min: 7, max: 9 }, company: { name: 'Loggi' } },
  { name: 'Standard', price: '19.41', custom_price: '19.41', delivery_time: 5, custom_delivery_time: 5, delivery_range: { min: 3, max: 6 }, custom_delivery_range: { min: 3, max: 6 }, company: { name: 'JeT' } },
  { name: 'Rodoviário', price: '26.86', custom_price: '26.86', delivery_time: 2, custom_delivery_time: 2, delivery_range: { min: 1, max: 3 }, company: { name: 'Buslog' } },
  { name: 'Standard', price: '15.52', custom_price: '15.52', delivery_time: 7, custom_delivery_time: 7, delivery_range: { min: 5, max: 9 }, company: { name: 'Total Express' } },
];

test('frete J&T: "J&T Standard" da planilha casa com "JeT · Standard" do Melhor Envio', () => {
  assert.equal(servicoEscolhido('JeT', 'Standard', LISTA_LUCIANO), true);
  assert.equal(servicoEscolhido('J&T Express', 'Standard', LISTA_LUCIANO), true, 'o nome antigo continua valendo');
  assert.equal(servicoEscolhido('JeT', 'Standard', ['JeT']), true);
  assert.equal(servicoEscolhido('J&T Express', 'Standard', ['JeT Standard']), true);
  // "Standard" sozinho da Total Express NÃO entra (não é J&T).
  assert.equal(servicoEscolhido('Total Express', 'Standard', LISTA_LUCIANO), false);
});

test('frete J&T: sem a linha da planilha, a lista padrão também aceita "JeT"', () => {
  assert.equal(transportadoraPermitida('JeT'), true);
  assert.equal(transportadoraPermitida('J&T Express'), true);
  assert.equal(transportadoraPermitida('Total Express'), false);
});

test('frete: com a lista do Luciano, vêm exatamente os 5 serviços dele (com a J&T), do mais barato ao mais caro', () => {
  const o = opcoesSeguras(REAL, LISTA_LUCIANO);
  assert.deepEqual(o.map((x) => `${x.transportadora} · ${x.servico}`), [
    'Loggi · Express',
    'Jadlog · Package Centralizado',
    'J&T · Standard', // Luciano 21/12: o cliente vê "J&T", não "JeT"
    'Correios · PAC',
    'Correios · SEDEX',
  ]);
});

test('frete prazo (opção A): faixa do Melhor Envio → prazoMin e prazo (máximo), igual ao começo do painel', () => {
  const o = opcoesSeguras(REAL, LISTA_LUCIANO);
  const por = (s: string) => o.find((x) => x.servico === s)!;
  assert.equal(por('PAC').prazoMin, 4);
  assert.equal(por('PAC').prazo, 7);
  assert.equal(por('SEDEX').prazoMin, 1);
  assert.equal(por('SEDEX').prazo, 3);
  assert.equal(por('Express').prazoMin, 2);
  assert.equal(por('Express').prazo, 4);
});

test('frete: o ponto da frente do nome sai (".Package Centralizado" → "Package Centralizado"); o serviço continua vindo', () => {
  const o = opcoesSeguras(REAL, LISTA_LUCIANO);
  const jadlog = o.find((x) => x.transportadora === 'Jadlog');
  assert.ok(jadlog, 'a Jadlog Package Centralizado continua aparecendo');
  assert.equal(jadlog.servico, 'Package Centralizado');
  assert.equal(jadlog.preco, 18.16);
});

test('frete prazo: sem faixa (ou faixa de um número só) → continua só o prazo, como antes', () => {
  const [semFaixa] = opcoesSeguras([{ name: 'PAC', price: '20', delivery_time: 6, company: { name: 'Correios' } }]);
  assert.equal(semFaixa.prazo, 6);
  assert.equal('prazoMin' in semFaixa, false);
  const [igual] = opcoesSeguras([{ name: 'PAC', price: '20', delivery_time: 3, delivery_range: { min: 3, max: 3 }, company: { name: 'Correios' } }]);
  assert.equal(igual.prazo, 3);
  assert.equal('prazoMin' in igual, false);
});
