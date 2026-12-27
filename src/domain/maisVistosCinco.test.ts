import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Auditoria 27/12: um perfume escondido (ABF107) entre os 5 do ranking deixava só 4 em "Os mais vistos".
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const bloco = html.slice(html.indexOf('<script id="ab-top5-integration">'), html.indexOf('</script>', html.indexOf('<script id="ab-top5-integration">')));

test('"Os mais vistos": pede mais do que 5 e só corta em 5 depois de tirar quem não está no site', () => {
  assert.match(bloco, /acao=top&n=15&/);
  assert.match(bloco, /filter\(Boolean\)\.slice\(0,15\)/);
  const desenha = bloco.slice(bloco.indexOf('function draw'));
  assert.ok(desenha.indexOf('return products[code]') < desenha.indexOf('valid.slice(0,5)') && desenha.indexOf('return products[code]') > 0);
});
