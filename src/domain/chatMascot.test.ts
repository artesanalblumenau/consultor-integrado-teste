import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Mascote dentro do chat (pedido do dono, 05/12): o mesmo rostinho redondo com headphone
// do botão de fora aparece na barra de cima do chat, em celular e computador, numa versão
// leve. Antes era uma miniatura quase invisível que baixava uma imagem de 2,2 MB.
const app = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const catalog = fs.readFileSync(new URL('./catalog.ts', import.meta.url), 'utf8');
const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const AVATAR_FILE = 'mascote-ab-avatar-chat.webp';
const avatarPath = new URL(`../../public/site/imagens/${AVATAR_FILE}`, import.meta.url);

function chatHeader(): string {
  const start = app.indexOf('data-testid="ab-consultant-header"');
  const end = app.indexOf('</header>', start);
  assert.ok(start > 0 && end > start, 'cabeçalho do chat não encontrado em App.tsx');
  return app.slice(start, end);
}

test('mascote do chat: arquivo leve em .webp na pasta de imagens do site', () => {
  assert.ok(fs.existsSync(avatarPath), `falta public/site/imagens/${AVATAR_FILE}`);
  const bytes = fs.readFileSync(avatarPath);
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(bytes.length < 60 * 1024, `imagem do mascote do chat pesada demais: ${bytes.length} bytes`);
});

test('mascote do chat: constante aponta para o arquivo leve', () => {
  assert.match(catalog, new RegExp(`CHAT_MASCOT_AVATAR_IMAGE\\s*=\\s*'/site/imagens/${AVATAR_FILE.replace('.', '\\.')}'`));
});

test('mascote do chat: aparece na barra de cima em todos os tamanhos de tela', () => {
  const header = chatHeader();
  const at = header.indexOf('data-testid="chat-mascot-avatar"');
  assert.ok(at > 0, 'mascote do chat não está no cabeçalho');
  const tag = header.slice(header.lastIndexOf('<', at), header.indexOf('>', at));
  assert.doesNotMatch(tag, /className="[^"]*\b(hidden|sm:hidden|lg:hidden)\b/, 'mascote do chat não pode ficar escondido em nenhum tamanho');
  assert.match(header.slice(at, at + 1200), /src=\{CHAT_MASCOT_AVATAR_IMAGE\}/);
});

test('mascote do chat: o cabeçalho não baixa mais a imagem pesada de 2,2 MB', () => {
  assert.doesNotMatch(chatHeader(), /OFFICIAL_MASCOT_AB_IMAGE/);
});

test('mascote de fora (botão do catálogo) continua o mesmo', () => {
  assert.match(site, /<span class="ab-mobile-avatar" aria-hidden="true"><img src="\/site\/imagens\/mascote-ab-bracos-cruzados-mobile\.webp"/); // 21/12: mesma imagem, mais leve (.webp)
  assert.match(site, /<img src="\/site\/imagens\/mascote-ab-bracos-cruzados\.png" alt="Atendimento AB/);
});
