import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano, 29/12/2026 18h29: a fileira "Vistos por você" saiu ("é muita coisa até chegar no perfume").
const pasta = new URL('../../public/site/', import.meta.url);
const site = fs.readFileSync(new URL('index.html', pasta), 'utf8');

test('a fileira "Vistos por você" não existe mais na loja, nem sobra dela', () => {
  assert.doesNotMatch(site, /vistos por voc|abVistos|vistos\.(js|css)/i);
  for (const f of ['vistos.js', 'vistos.css']) assert.equal(fs.existsSync(new URL(f, pasta)), false, f);
});

test('"Os mais vistos" e o "Ver parecidos" continuam', () => {
  assert.ok(site.indexOf('id="abTopMaisProcurados"') > 0 && site.indexOf('id="abTopMaisProcurados"') < site.indexOf('id="catalogo"'));
  assert.match(site, /parecidos\.js\?v=\d+/);
  assert.match(site, /abParecidos\.abriu\(product, trigger\)/);
});
