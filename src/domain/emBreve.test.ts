import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildRealCatalogManifest, parseAvailabilityStatus, parseSheetRowsToCatalog } from './realCatalog';

// "Em breve" na disponibilidade (pedido do dono, 07/12, Il Padrino em Novidades): antes, qualquer
// palavra fora de Em Testes / Em Produção / Em Falta virava DISPONÍVEL — o catálogo mostrava os botões
// de compra e o consultor podia recomendar um perfume que ainda não chegou.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('em breve: a planilha com "Em breve" (com ou sem acento/maiúscula) vira o status Em Breve', () => {
  for (const raw of ['Em breve', 'EM BREVE', 'em  breve', 'Embreve', 'Breve', 'Chega em breve']) {
    assert.deepEqual(parseAvailabilityStatus(raw), { status: 'em_breve', label: 'Em Breve' }, raw);
  }
});

test('em breve: os status antigos continuam iguais', () => {
  assert.equal(parseAvailabilityStatus('Em testes').status, 'em_testes');
  assert.equal(parseAvailabilityStatus('Em produção').status, 'em_producao');
  assert.equal(parseAvailabilityStatus('Em falta').status, 'em_falta');
  assert.equal(parseAvailabilityStatus('').status, 'disponivel');
  assert.equal(parseAvailabilityStatus('Disponível').status, 'disponivel');
});

test('em breve: o consultor não recomenda, mas sabe responder o status se o cliente perguntar', () => {
  const header = [
    'Código', 'Casa', 'Inspiração', 'Gênero', 'Novidade', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml',
    'Preço 60ml', 'Preço 100ml', 'Árabe', 'Disponibilidade', 'Visível',
  ];
  const row = (code: string, insp: string, disp: string) => [
    code, 'Sospiro', insp, 'Unissex', 'sim', 'Oriental Amadeirado', 'As notas de topo são: Rum.', 'SIM', '', '92', '', '', disp, '',
  ];
  const snapshot = parseSheetRowsToCatalog([header, row('ABU090', 'Il Padrino', 'Em breve'), row('ABU091', 'Outro', '')], { byCode: {}, unisexByName: {} });
  assert.deepEqual(snapshot.availableProducts.map((p) => p.code), ['ABU091']);
  assert.deepEqual(snapshot.unavailableProducts.map((p) => p.code), ['ABU090']);
  const manifest = buildRealCatalogManifest(snapshot.availableProducts, snapshot.unavailableProducts);
  assert.match(manifest, /ABU090 \| Inspiração: Il Padrino \(Sospiro\) \| Unissex \| Status REAL: Em Breve/);
});

test('em breve: a página do catálogo reconhece "Em breve" e mostra o selo EM BREVE no lugar dos botões de compra', () => {
  assert.match(html, /const emBreve = \[[^\]]*'em breve'[^\]]*\]\.includes\(rawDisponibilidade[^)]*\)/);
  assert.match(html, /emBreve: emBreve,/);
  assert.match(html, /p\.emBreve \? `[\s\S]*?>EM BREVE<\/div>[\s\S]*?Chega em breve/);
});
