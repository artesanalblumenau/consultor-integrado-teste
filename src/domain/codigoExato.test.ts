import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from './catalog';
import { findRealCatalogMatches } from './realCatalog';
import { buildPerfumeHintContext } from './geminiConsultant';

// Teste do dono no celular (06/12, 23h33): "Como é a fixação do abu011" → a IA recomendou 3 perfumes
// em vez de responder. A busca devolvia o ABU011 e mais 4 "parecidos" só porque o CÓDIGO tinha 1 letra
// de diferença (abu016, abu017, abm001...). Código tem que bater exato.
const rows = JSON.parse(fs.readFileSync(new URL('../../server/fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const P = rows.map((r: { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; inspirationName: string }) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, genderLabel: r.genderProfile,
  familyLabel: r.familyLabel, notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base },
  availabilityStatus: r.availabilityStatus, availability: 'Disponível', inspirationName: r.inspirationName,
  volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '', description: '', subtitle: '',
})) as unknown as CatalogProduct[];

test('código citado → só aquele perfume (maiúsculo ou minúsculo, com ou sem espaço)', () => {
  for (const m of ['Como é a fixação do abu011', 'Como é a fixação do ABU011', 'como e o abu 011', 'quanto custa o ABU011?']) {
    const codes = findRealCatalogMatches(m, P, 5).map((h) => h.product.code);
    assert.deepEqual(codes, ['ABU011'], m);
  }
  assert.deepEqual(findRealCatalogMatches('compare o ABM083 e o ABM044', P, 5).map((h) => h.product.code).sort(), ['ABM044', 'ABM083']);
});

test('pista da fixação do abu011 fala só do ABU011', () => {
  const hint = buildPerfumeHintContext('Como é a fixação do abu011', 'recommended', null, P, ['ABF005', 'ABF011', 'ABU011']).summary;
  assert.match(hint, /Pista de fixação — perfume específico/);
  for (const outro of ['ABM001', 'ABU016', 'ABU017', 'ABU022']) assert.doesNotMatch(hint, new RegExp(outro), outro);
});

test('código parecido que não existe não puxa outro perfume por aproximação', () => {
  const hits = findRealCatalogMatches('quero o abu999', P, 5);
  assert.deepEqual(hits.filter((h) => h.approximate).map((h) => h.product.code), []);
});
