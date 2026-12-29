// Luciano 28/12/2026: na aba do navegador aparecia a logo da Loja Integrada; agora é a bolinha preta com o AB branco do adesivo dele, com os respingos (21h34, "o A").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const raiz = new URL('../../', import.meta.url);
test('Ícone da aba: AB na loja e na página do chat, com os três arquivos leves', () => {
  for (const f of ['public/site/index.html', 'index.html']) {
    const h = fs.readFileSync(new URL(f, raiz), 'utf8');
    assert.match(h, /<link rel="icon" href="\/favicon\.ico\?v=2"/, f); assert.match(h, /<link rel="icon" href="\/site\/imagens\/icone-ab\.svg\?v=2" type="image\/svg\+xml">/, f);
    assert.match(h, /<link rel="apple-touch-icon" href="\/site\/imagens\/icone-ab-180\.png\?v=2">/, f);
  }
  const ico = fs.readFileSync(new URL('public/favicon.ico', raiz));
  assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 3, 0]); assert.ok(ico.length < 20_000);
  assert.ok(fs.statSync(new URL('public/site/imagens/icone-ab-180.png', raiz)).size < 20_000);
});

test('Ícone da aba: bolinha preta com o MESMO desenho do AB da logo, em branco', () => {
  const s = fs.readFileSync(new URL('public/site/imagens/icone-ab.svg', raiz), 'utf8');
  const ab = fs.readFileSync(new URL('public/site/imagens/logo-ab.svg', raiz), 'utf8').match(/ d="([^"]+)"/)![1];
  assert.match(s, /<circle [^>]*fill="#181818"/); assert.match(s, /<path fill="#fff"/); assert.ok(s.includes(ab)); assert.ok(s.length < 40_000);
});
