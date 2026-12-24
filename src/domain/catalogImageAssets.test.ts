import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCAL_CATALOG_IMAGE_MAPS } from './localCatalogImageMaps';
import { extractCatalogImageMapsFromHtml, resolveRealPerfumeImageUrl } from './realCatalog';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const siteRoot = resolve(projectRoot, 'public/site');

function extractInlineMap(html: string, name: string): Record<string, string> {
  const declaration = `const ${name} = `;
  const start = html.indexOf(declaration);
  assert.notEqual(start, -1, `Missing ${name} in public/site/index.html`);
  const objectStart = html.indexOf('{', start);
  const objectEnd = html.indexOf(';', objectStart);
  assert.ok(objectStart >= 0 && objectEnd > objectStart, `Invalid ${name} declaration`);
  return JSON.parse(html.slice(objectStart, objectEnd)) as Record<string, string>;
}

test('local image map stays identical to public/site/index.html and every mapped file exists', () => {
  const html = readFileSync(resolve(siteRoot, 'index.html'), 'utf8');
  const sourceMaps = extractCatalogImageMapsFromHtml(html);

  assert.deepEqual(LOCAL_CATALOG_IMAGE_MAPS, sourceMaps);
  assert.equal(Object.keys(LOCAL_CATALOG_IMAGE_MAPS.byCode).length, 197);
  assert.equal(Object.keys(LOCAL_CATALOG_IMAGE_MAPS.unisexByName).length, 35);

  const allEntries = [
    ...Object.entries(LOCAL_CATALOG_IMAGE_MAPS.byCode),
    ...Object.entries(LOCAL_CATALOG_IMAGE_MAPS.unisexByName),
  ];
  // Só pode faltar a foto que o Luciano tirou de propósito pelo menu 10 da ADM AB (que não deixa tirar foto em uso, 24/12).
  const removed = new Set<string>(
    JSON.parse(readFileSync(resolve(projectRoot, 'administrativo/fotos-removidas.json'), 'utf8')).removidas.map((r: { caminho: string }) => r.caminho),
  );
  const missing = allEntries
    .filter(([, assetPath]) => !existsSync(resolve(siteRoot, assetPath)) && !removed.has(`public/site/${assetPath}`))
    .map(([key, assetPath]) => `${key} -> ${assetPath}`);

  assert.deepEqual(missing, [], 'Every code/name in the local image map must point to a real file');

  for (const [code, assetPath] of Object.entries(LOCAL_CATALOG_IMAGE_MAPS.byCode)) {
    const resolved = resolveRealPerfumeImageUrl(code, '', '', LOCAL_CATALOG_IMAGE_MAPS);
    assert.equal(resolved.url, `/site/${assetPath.split('/').map(encodeURIComponent).join('/')}`, code);
    assert.equal(resolved.candidates.length, 1, code);
    assert.equal(resolved.matchedFromMap, true, code);
  }

  for (const [name, assetPath] of Object.entries(LOCAL_CATALOG_IMAGE_MAPS.unisexByName)) {
    const resolved = resolveRealPerfumeImageUrl('ABU_TEST', name, 'Unissex', LOCAL_CATALOG_IMAGE_MAPS);
    assert.equal(resolved.url, `/site/${assetPath.split('/').map(encodeURIComponent).join('/')}`, name);
    assert.equal(resolved.candidates.length, 1, name);
    assert.equal(resolved.matchedFromMap, true, name);
  }
});

test('unisex image map is available locally without an external catalog request', () => {
  const html = readFileSync(resolve(siteRoot, 'index.html'), 'utf8');
  const sourceNames = extractInlineMap(html, 'unisexImageByName');
  assert.deepEqual(LOCAL_CATALOG_IMAGE_MAPS.unisexByName, sourceNames);
  assert.equal(LOCAL_CATALOG_IMAGE_MAPS.unisexByName.ckone, 'imagens/unissex/CK One.webp');
});
