import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Ajudante dos banners funcionando 100% (pedido do dono, 07/12). Os mesmos defeitos achados no
// ajudante das fotos de perfume ao testar de verdade no GitHub:
// 1) o npm install mexe no package-lock e o "git pull --rebase" recusava gravar (travava no fim);
// 2) com fetch-depth 2, um envio com mais de um commit não achava a imagem nova;
// 3) o commit do ajudante não publica sozinho, então o banner convertido só entrava no ar na próxima publicação.
const workflow = fs.readFileSync(new URL('../../.github/workflows/banners-automaticos.yml', import.meta.url), 'utf8');

test('ajudante dos banners: consegue gravar depois do npm install (--autostash)', () => {
  assert.match(workflow, /git pull --rebase --autostash/);
});

test('ajudante dos banners: histórico completo para achar a imagem nova mesmo com vários commits', () => {
  assert.match(workflow, /fetch-depth: 0/);
  assert.doesNotMatch(workflow, /fetch-depth: 2/);
});

test('ajudante dos banners: depois de converter, chama a publicação para o banner novo entrar no ar', () => {
  assert.match(workflow, /actions: write/);
  assert.match(workflow, /deploy-cloudflare-test\.yml\/dispatches/);
  assert.match(workflow, /public\/site\/banners\/\*\*/);
  assert.doesNotMatch(workflow, /--force|push -f/);
});
