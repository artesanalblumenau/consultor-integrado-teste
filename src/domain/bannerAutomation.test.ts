import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bannerShapeWarning, bannerTargetName } from './bannerNames';

// Banners à prova de erro (pedido do dono, 05/12): aceita .webp/.png/.jpg, celular usa a do
// computador se faltar (e vice-versa), banner sem imagem nenhuma é pulado, e o ajudante do
// GitHub converte o que o dono sobe para o nome certo em .webp.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function candidatesFn(): (base: string, slot: number, mobile: boolean) => string[] {
  const m = html.match(/\/\*ab-banner-candidates:inicio\*\/([\s\S]*?)\/\*ab-banner-candidates:fim\*\//);
  assert.ok(m, 'função abBannerCandidates não encontrada no index.html');
  return new Function(`${m[1]}; return abBannerCandidates;`)();
}

test('banners: cada um dos 5 da página sabe o seu número (data-banner-slot 1 a 5, em ordem)', () => {
  const slots = [...html.matchAll(/<img[^>]*class="[^"]*ab-banner-file[^"]*"[^>]*data-banner-slot="(\d)"/g)].map((m) => m[1]);
  assert.deepEqual(slots, ['1', '2', '3', '4', '5']);
});

test('banners: celular procura .webp, .png, .jpg, .jpeg e depois usa a imagem do computador', () => {
  assert.deepEqual(candidatesFn()('/site/banners/', 1, true), [
    '/site/banners/1-mobile.webp', '/site/banners/1-mobile.png', '/site/banners/1-mobile.jpg', '/site/banners/1-mobile.jpeg',
    '/site/banners/1.webp', '/site/banners/1.png', '/site/banners/1.jpg', '/site/banners/1.jpeg',
  ]);
});

test('banners: computador procura .webp, .png, .jpg, .jpeg e depois usa a imagem do celular', () => {
  assert.deepEqual(candidatesFn()('banners/', 3, false), [
    'banners/3.webp', 'banners/3.png', 'banners/3.jpg', 'banners/3.jpeg',
    'banners/3-mobile.webp', 'banners/3-mobile.png', 'banners/3-mobile.jpg', 'banners/3-mobile.jpeg',
  ]);
});

test('banners: sem imagem nenhuma, o banner sai do carrossel com a bolinha (o 4º também, desde 22/12)', () => {
  assert.match(html, /function abBannerRemove\(/);
  assert.match(html, /slides\.splice\(/);
  assert.match(html, /dots\.splice\(/);
  assert.match(html, /function abBannerFailed\(img\)\{[^}]*abBannerRemove\(slide\);\s*\}/);
  // A bolinha clicada leva ao banner certo mesmo depois de algum sair.
  assert.match(html, /show\(dots\.indexOf\(dot\)\)/);
});

test('banners: o caminho padrão (.webp) continua sendo o primeiro, sem pedidos extras quando está tudo certo', () => {
  const imgs = html.match(/<picture><source media="\(max-width: 768px\)" srcset="\/site\/banners\/(\d)-mobile\.webp"><img[^>]*src="\/site\/banners\/\1\.webp"/g) ?? [];
  assert.equal(imgs.length, 5);
});

test('ajudante dos banners: nomes que o dono pode subir viram o nome certo em .webp', () => {
  assert.deepEqual(bannerTargetName('1.png'), { slot: 1, mobile: false, target: '1.webp' });
  assert.deepEqual(bannerTargetName('1-mobile.jpg'), { slot: 1, mobile: true, target: '1-mobile.webp' });
  assert.deepEqual(bannerTargetName('2 mobile.PNG'), { slot: 2, mobile: true, target: '2-mobile.webp' });
  assert.deepEqual(bannerTargetName('3-Mobile.jpeg'), { slot: 3, mobile: true, target: '3-mobile.webp' });
  assert.deepEqual(bannerTargetName('banner 4 celular.png'), { slot: 4, mobile: true, target: '4-mobile.webp' });
  assert.deepEqual(bannerTargetName('Banner 5 PC.jpg'), { slot: 5, mobile: false, target: '5.webp' });
  assert.deepEqual(bannerTargetName('5.webp'), { slot: 5, mobile: false, target: '5.webp' });
});

test('ajudante dos banners: ignora o que não é banner (número de 1 a 10 ou data)', () => {
  assert.equal(bannerTargetName('LEIA-ME.txt'), null);
  assert.equal(bannerTargetName('11.png'), null);
  assert.equal(bannerTargetName('12.png'), null);
  assert.equal(bannerTargetName('foto.png'), null);
});

test('ajudante dos banners: avisa quando o formato foge do padrão (computador 2048×576, celular 1080×1200)', () => {
  assert.equal(bannerShapeWarning(2048, 576, false), null);
  assert.equal(bannerShapeWarning(4096, 1152, false), null);
  assert.equal(bannerShapeWarning(1080, 1200, true), null);
  assert.equal(bannerShapeWarning(1189, 1323, true), null);
  assert.match(bannerShapeWarning(1080, 1080, true) ?? '', /celular.*1080 × 1200/);
  assert.match(bannerShapeWarning(1920, 1080, false) ?? '', /computador.*2048 × 576/);
});
