import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Luciano 21/12/2026: parte do visual da loja (Tailwind) vinha de cdn.tailwindcss.com; se ele caísse, a loja abria
// desmontada. Agora o estilo fica guardado em public/site/loja.css. Este teste avisa quando a página ganhou uma
// classe nova e o arquivo não foi refeito (npm run estilo-loja).

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const html = fs.readFileSync(path.join(raiz, 'public/site/index.html'), 'utf8');

test('a loja não busca o Tailwind em outro site', () => {
  assert.doesNotMatch(html, /src="https:\/\/cdn\.tailwindcss\.com/);
  assert.doesNotMatch(html, /tailwind\.config\s*=/);
});

test('o estilo da loja é o último do <head> (mesma ordem de antes)', () => {
  assert.match(html, /<link rel="stylesheet" href="\/site\/loja\.css">\s*<\/head>/);
});

test('loja.css está em dia com as classes da página', () => {
  const saida = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'loja-')), 'loja.css');
  execFileSync(process.execPath, ['node_modules/tailwindcss-loja/lib/cli.js', '-c', 'estilo-loja/tailwind.config.cjs', '-i', 'estilo-loja/entrada.css', '-o', saida, '--minify'], { cwd: raiz, stdio: 'ignore' });
  assert.equal(fs.readFileSync(path.join(raiz, 'public/site/loja.css'), 'utf8'), fs.readFileSync(saida, 'utf8'), 'rodar: npm run estilo-loja');
});
