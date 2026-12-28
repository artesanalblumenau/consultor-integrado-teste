// Tema de Natal de volta (Luciano 18/12/2026 23h33): igual ao do catálogo antigo, liga sozinho de 03/11/2026 a 26/12/2026 (até 27/12 era 04/01/2027)
// e depois some sozinho. Testar fora da época: ?tema=natal; desligar num teste: ?tema=off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const ini = html.indexOf('TEMA DE NATAL (versão 2)');
const bloco = html.slice(html.lastIndexOf('<script', ini), html.indexOf('</script>', ini));

test('tema de Natal: o bloco roda (não está travado como texto)', () => {
  assert.ok(ini > 0, 'bloco do tema de Natal não encontrado');
  assert.doesNotMatch(bloco.slice(0, 80), /type="text\/plain"/);
  assert.match(bloco.slice(0, 80), /^<script id="ab-natal">/);
});

test('tema de Natal: datas 03/11/2026 a 26/12/2026 e chaves de teste ?tema=natal / ?tema=off', () => {
  assert.match(bloco, /inicio: \{ ano: 2026, mes: 11, dia: 3 \}/);
  assert.match(bloco, /fim: \{ ano: 2026, mes: 12, dia: 26 \}/);
  assert.match(bloco, /if \(p === "natal"\) return true;/);
  assert.match(bloco, /if \(p === "off"\) return false;/);
});
