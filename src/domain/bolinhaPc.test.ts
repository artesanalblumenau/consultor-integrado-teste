import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Pedido do Luciano (15/12, 22h48–22h54): no computador, o botão do consultor era o boneco alto com a faixa
// "Atendimento AB"; no celular é a bolinha. Padronizar: no computador também a bolinha (100 px), com um
// balãozinho "Atendimento AB – como podemos ajudar?" ao passar o mouse. O celular não muda.

const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const bloco = () => {
  const i = site.indexOf('Bolinha do consultor também no computador');
  assert.ok(i > 0, 'falta o bloco "Bolinha do consultor também no computador"');
  return site.slice(i, site.indexOf('</style>', i));
};

test('computador: bolinha de 100 px no lugar do boneco com faixa', () => {
  const b = bloco();
  assert.match(b, /@media\(min-width:641px\)/);
  assert.match(b, /#ab-consultor-launcher\{[^}]*width:100px[^}]*height:100px/);
  assert.match(b, /#ab-consultor-launcher>img\{display:none\}/);
  assert.match(b, /#ab-consultor-launcher \.ab-mobile-avatar\{[^}]*display:block/);
});

test('computador: SEM balãozinho ao passar o mouse (Luciano 15/12 23h17: tampava a tela e não fazia falta)', () => {
  const b = bloco();
  assert.doesNotMatch(b, /::before/);
  assert.doesNotMatch(b, /como podemos ajudar/);
  // O nome para leitor de tela continua no botão.
  assert.match(site, /<button id="ab-consultor-launcher" type="button" aria-label="Abrir opções de atendimento"/);
});

test('o menu "Como podemos ajudar?" abre logo acima da bolinha (não lá no alto)', () => {
  assert.match(bloco(), /#ab-atendimento-menu\{bottom:128px\}/);
});

test('celular continua igual: bolinha de 84 px', () => {
  assert.match(site, /@media\(max-width:640px\)\{\s*\/\* Mobile: avatar compacto[\s\S]*?width:84px;height:84px/);
  assert.doesNotMatch(bloco(), /max-width:640px/);
});
