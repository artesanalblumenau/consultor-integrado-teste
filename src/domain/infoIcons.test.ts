import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Ícones 3D vermelhos com "AB" nas 5 páginas de Informações (decisão do dono, 06/12): sem mascote;
// DENTRO do quadro de texto, no canto de cima (opção 3 escolhida pelo dono: não fica solto no fundo
// preto), menor no celular; só entrada suave (sem flutuar), parada com "reduzir movimento";
// imagens .webp leves com transparência.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

const PAGES: Record<string, { file: string; mustKeep: RegExp }> = {
  'sobre-loja': { file: 'icone-sobre-loja.webp', mustKeep: /atendemos presencialmente em Blumenau/ },
  agendamento: { file: 'icone-agendamento.webp', mustKeep: /Agendar pelo WhatsApp/ },
  comprar: { file: 'icone-como-comprar.webp', mustKeep: /Falar pelo WhatsApp/ },
  entrega: { file: 'icone-entrega.webp', mustKeep: /Consultar pelo WhatsApp/ },
  duvidas: { file: 'icone-duvidas.webp', mustKeep: /Aviso sobre marcas e imagens de referência/ },
};

const pageLine = (key: string) =>
  html.match(new RegExp(`\\n\\s*'?${key}'?:\\{title:[^\\n]*`))?.[0] ?? '';

for (const [key, { file, mustKeep }] of Object.entries(PAGES)) {
  test(`página "${key}": ícone dentro do quadro, no começo; texto e botão continuam`, () => {
    const line = pageLine(key);
    assert.ok(line, key);
    assert.match(line, new RegExp(`html:'<div class="ab-info-panel[^"]*\\bab-info-has-icon\\b[^"]*"><img class="ab-info-icon" src="/site/imagens/informacoes/${file.replace('.', '\\.')}" alt="[^"]+" width="\\d+" height="\\d+" loading="lazy"`));
    assert.match(line, mustKeep);
    assert.doesNotMatch(line, /mascote/i, 'sem mascote nas páginas de Informações');
  });

  test(`arquivo ${file}: .webp leve`, () => {
    const bytes = fs.readFileSync(new URL(`../../public/site/imagens/informacoes/${file}`, import.meta.url));
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(bytes.length < 120 * 1024, `pesado demais: ${bytes.length}`);
  });
}

test('ícone no canto de cima do quadro (computador 140 px, celular 84 px); só entrada suave; "reduzir movimento" para', () => {
  assert.match(html, /\.ab-info-has-icon\{display:flow-root\}/, 'o quadro envolve o ícone');
  assert.match(html, /\.ab-info-icon\{float:right;width:140px;height:auto;max-height:140px/);
  assert.match(html, /@media \(max-width:720px\)\{\.ab-info-icon\{width:84px;max-height:84px/);
  assert.doesNotMatch(html, /ab-info-with-icon/, 'nada de ícone solto fora do quadro');
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{\.ab-info-icon\{animation:none/);
  const iconRule = html.match(/\.ab-info-icon\{[^}]*\}/)?.[0] ?? '';
  assert.doesNotMatch(iconRule, /infinite/, 'não fica flutuando o tempo todo');
});

test('"Nossos frascos" continua igual (sem ícone)', () => {
  const line = pageLine('frascos');
  assert.ok(line);
  assert.doesNotMatch(line, /ab-info-icon/);
  assert.match(line, /frasco-60ml-medidas\.png/);
});
