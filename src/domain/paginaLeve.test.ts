import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Auditoria 21/12/2026: a página inicial pesava ~616 KB (compactada) por visita; ~500 KB eram 3 figuras do Natal
// embutidas no HTML. Agora são arquivos separados, que o aparelho guarda. E o link no WhatsApp ganhou imagem.

const raiz = new URL('../../public', import.meta.url);
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('página leve: nenhuma figura grande embutida no HTML e menos de 600 KB no total', () => {
  for (const m of html.matchAll(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g)) assert.ok(m[0].length < 20_000, 'figura grande embutida');
  assert.ok(html.length < 600_000, `HTML com ${html.length} letras`);
});

test('Natal: trenó, chaminé e presentes existem como arquivos .webp', () => {
  for (const nome of ['treno', 'chamine', 'presentes']) {
    const m = html.match(new RegExp(`${nome}: "(/site/imagens/temas/natal/${nome}\\.webp)"`));
    assert.ok(m, nome);
    assert.equal(fs.readFileSync(raiz.pathname + m![1]).subarray(8, 12).toString(), 'WEBP');
  }
});

test('prévia do link: imagem 1200 × 630 com endereço completo, leve para o WhatsApp', () => {
  const m = html.match(/<meta property="og:image" content="https:\/\/catalogo\.artesanalblumenau\.workers\.dev(\/[^"]+)">/);
  assert.ok(m, 'falta og:image');
  const img = fs.readFileSync(raiz.pathname + m![1]);
  assert.ok(img.length < 300_000);
  assert.equal(img.readUInt16BE(0), 0xffd8); // jpg
  assert.match(html, /og:image:width" content="1200"/);
  assert.match(html, /og:image:height" content="630"/);
});
