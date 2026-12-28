import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Luciano 28/12: ao clicar, "a imagem tem que estar grande, não pode estar pequena"; por fora, "o tamanho tem que ser igual para todos".
const raiz = fileURLToPath(new URL('../../public/site/', import.meta.url));
const html = fs.readFileSync(raiz + 'index.html', 'utf8');

test('por dentro: a foto pequena cresce até a altura padrão, em todo aparelho', () => {
  assert.match(html, /\.ab-janela-foto img\[style\*="--foto-r"\] \{ width: min\(100%, calc\(var\(--foto-h\) \* var\(--foto-r\)\)\); height: auto; \}/);
  assert.match(html, /id="perfumeImageModalImg"[^>]*onload="[^"]*setProperty\('--foto-r', this\.naturalWidth \/ this\.naturalHeight\)/);
  // a altura padrão é a mesma que já limitava as fotos grandes, para todas ficarem iguais
  for (const [tela, alto] of [['min-width: 1200px', 'min(76vh, 640px)'], ['max-width: 639px', 'min(26vh, 230px)']]) {
    const bloco = html.slice(html.indexOf(`@media (${tela}) {\n      #perfumeModalPanel {`)).split('\n    }')[0];
    assert.ok(bloco.includes(`#perfumeModalPanel { --foto-h: ${alto};`), tela);
    assert.ok(bloco.includes(`.ab-janela-foto img { max-height: ${alto}; }`), tela);
  }
});

// Dois arquivos antigos que nenhum perfume do site usa (o 1º está estragado). Ficam guardados, sem conferir.
const SEM_USO = ['ABF099_Nerolia_Vetiver.png', 'Oud Wood.webp'];

test('por fora: a foto não tem sobra vazia grande em volta do frasco (ela deixaria o frasco menor que os outros)', async (t) => {
  let sharp: any;
  try { sharp = (await import('sharp' as string)).default; } catch { t.skip('sem o sharp aqui'); return; }
  const ruins: string[] = [];
  for (const pasta of ['masculinos', 'femininos', 'unissex']) {
    for (const f of fs.readdirSync(path.join(raiz, 'imagens', pasta)).filter((n) => /\.(webp|png)$/i.test(n) && !SEM_USO.includes(n))) {
      const { data, info } = await sharp(path.join(raiz, 'imagens', pasta, f)).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
      let x0 = info.width, x1 = 0, y0 = info.height, y1 = 0;
      for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[y * info.width + x] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const alto = (y1 - y0 + 1) / info.height, largo = (x1 - x0 + 1) / info.width;
      if (alto < 0.88 || largo < 0.75) ruins.push(`${f} (${alto.toFixed(2)} x ${largo.toFixed(2)})`);
    }
  }
  assert.deepEqual(ruins, []);
});
