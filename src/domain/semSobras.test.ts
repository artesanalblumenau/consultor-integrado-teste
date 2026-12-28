import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Luciano 28/12: "arquivos que podem ser excluídos". Saíram ~6 MB que o cliente não via; aqui fica garantido que ninguém os usa e que nada mais aponta para arquivo que não existe.
const raiz = new URL('../../', import.meta.url).pathname;
const ler = (f: string) => fs.readFileSync(path.join(raiz, f), 'utf8');
const lista = (d: string): string[] => fs.readdirSync(path.join(raiz, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lista(`${d}/${e.name}`) : [`${d}/${e.name}`]));

test('sobras antigas não voltam', () => {
  const tudo = [...lista('public'), ...lista('src')];
  const sobras = tudo.filter((f) => /assets\/aistudio|bottle_.*\.jpg|frasco-\d+ml-medidas\.png|bracos-cruzados-mobile\.png|mascote-joinha|mascote-correndo-parado|#U00/.test(f));
  assert.deepEqual(sobras, []);
});

test('toda imagem escrita na página e no chat existe (menos foto que o Luciano tirou pelo menu 10)', () => {
  const removidas = JSON.stringify(JSON.parse(ler('administrativo/fotos-removidas.json')).removidas);
  const codigo = ['public/site/index.html', ...lista('src').filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && !/fixtures/.test(f))];
  const faltam: string[] = [];
  let vistas = 0;
  for (const f of codigo) for (const m of ler(f).matchAll(/["'(](\/(?:site|assets|src)\/[^"'()\n$?]+\.(?:webp|png|jpg|svg|woff2|css))["')?]/g)) {
    vistas++;
    const alvo = m[1].startsWith('/src/') ? m[1].slice(1) : 'public' + decodeURIComponent(m[1]);
    if (!fs.existsSync(path.join(raiz, alvo)) && !removidas.includes(alvo) && !/\/banners\//.test(alvo)) faltam.push(`${f}: ${m[1]}`);
  }
  assert.ok(vistas > 20, 'o teste achou as imagens');
  assert.deepEqual(faltam, []);
});
