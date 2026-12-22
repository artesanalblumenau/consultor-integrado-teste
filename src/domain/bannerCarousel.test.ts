import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Banners: na troca entre um banner e outro não pode aparecer "resto" do layout antigo
// (fundo e texto do projeto sem imagem) nem espaço vazio por imagem ainda não carregada.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const bannerImgs = html.match(/<img[^>]*class="[^"]*ab-banner-file[^"]*"[^>]*>/g) ?? [];

test('os 5 banners existem e todos carregam logo que a página abre (nenhum "só quando aparecer")', () => {
  assert.equal(bannerImgs.length, 5);
  for (const img of bannerImgs) assert.doesNotMatch(img, /loading="lazy"/, img);
});

test('não existe mais layout antigo de reserva: banner sem imagem sai do carrossel (Luciano 22/12)', () => {
  assert.doesNotMatch(html, /ab-banner-fallback|image-failed|ab-tip-/);
  assert.match(html, /function abBannerFailed\(img\)\{[^}]*abBannerRemove\(slide\);\s*\}/);
});
