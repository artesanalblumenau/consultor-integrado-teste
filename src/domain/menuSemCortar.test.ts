import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Auditoria 17/12 (pedido do Luciano): em computador de tela estreita (640 a 1279 px) os botões do
// topo ("Fidelidade", "Informações") ficavam para fora da tela. Medido no Chrome: antes, cortava de
// 640 a ~990 px e de 1024 a ~1270 px; depois, nada cortado de 640 a 1920 px. Celular (< 640 px) e
// telas de 1280 px ou mais ficaram iguais.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const bloco = html.slice(html.indexOf('/* Menu do computador sem cortar'), html.indexOf('/* TESTE DE LAYOUT'));

test('menu do computador: em tela estreita desce para a 2ª linha em vez de sumir', () => {
  assert.ok(bloco.length > 100, 'bloco "Menu do computador sem cortar" existe antes do TESTE DE LAYOUT');
  assert.match(bloco, /@media \(min-width: 640px\) and \(max-width: 1279px\) \{\s*header nav\[aria-label="Navegação do catálogo"\] \{\s*flex-wrap: wrap !important;\s*white-space: normal !important;/);
  assert.match(bloco, /> div > button:first-child \{\s*white-space: nowrap;/, 'cada botão continua inteiro numa linha só');
});

test('menu do computador: 640 a 1023 px logo em cima e menu na largura toda; 1024 a 1279 px Instagram só com ícone', () => {
  assert.match(bloco, /@media \(min-width: 640px\) and \(max-width: 1023px\) \{\s*header > div:first-child \{ flex-wrap: wrap;/);
  assert.match(bloco, /header > div:first-child > div \{ width: 100%; max-width: none; \}/);
  assert.match(bloco, /@media \(min-width: 1024px\) and \(max-width: 1279px\) \{[\s\S]*grid-template-columns: minmax\(200px, 260px\) auto minmax\(0, 1fr\) !important;/);
  assert.match(bloco, /a\[href\*="instagram\.com"\] span \{ display: none; \}/);
});

test('menu do computador: celular e tela larga não mudam (nada fora das faixas 640–1279 px)', () => {
  const medias = [...bloco.matchAll(/@media ([^{]+)\{/g)].map((m) => m[1].trim());
  assert.deepEqual(medias, [
    '(min-width: 640px) and (max-width: 1279px)',
    '(min-width: 640px) and (max-width: 1023px)',
    '(min-width: 1024px) and (max-width: 1279px)',
  ]);
  // A Fidelidade continua no menu do topo (no PC) e dentro de Informações (no celular), como antes.
  assert.match(html, /<button type="button" data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)" class="hidden sm:inline-flex/);
});
