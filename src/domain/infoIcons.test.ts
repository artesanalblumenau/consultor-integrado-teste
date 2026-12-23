import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Ícones 3D vermelhos com "AB" nas 5 páginas de Informações (decisão do dono, 06/12): sem mascote;
// DENTRO do quadro de texto (opção 3 escolhida pelo dono: não fica solto no fundo preto). No computador,
// numa coluna à direita, CENTRALIZADO na altura do quadro (pedido do dono: não ficar grudado no topo);
// no celular, pequeno no canto de cima; só entrada suave (sem flutuar), parada com "reduzir movimento";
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
    assert.match(line, new RegExp(`html:'<div class="ab-info-panel[^"]*\\bab-info-has-icon\\b[^"]*"><img class="ab-info-icon" src="/site/imagens/informacoes/${file.replace('.', '\\.')}" alt="[^"]+" width="\\d+" height="\\d+" loading="lazy" decoding="async"><div class="ab-info-body">`));
    assert.match(line, mustKeep);
    assert.doesNotMatch(line, /mascote/i, 'sem mascote nas páginas de Informações');
  });

  test(`arquivo ${file}: .webp leve`, () => {
    const bytes = fs.readFileSync(new URL(`../../public/site/imagens/informacoes/${file}`, import.meta.url));
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(bytes.length < 120 * 1024, `pesado demais: ${bytes.length}`);
  });
}

test('computador: coluna à direita, centralizado na altura; celular: 84 px no canto de cima; só entrada suave; "reduzir movimento" para', () => {
  assert.match(html, /\.ab-info-has-icon\{display:grid;grid-template-columns:minmax\(0,1fr\) 160px;column-gap:24px;align-items:center\}/);
  assert.match(html, /\.ab-info-icon\{grid-column:2;grid-row:1;justify-self:center;width:150px;height:auto;max-height:150px/);
  assert.match(html, /@media \(max-width:720px\)\{\.ab-info-has-icon\{display:flow-root\}\.ab-info-icon\{float:right;width:84px;max-height:84px/);
  assert.doesNotMatch(html, /ab-info-with-icon/, 'nada de ícone solto fora do quadro');
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{\.ab-info-icon\{animation:none/);
  const iconRule = html.match(/\.ab-info-icon\{[^}]*\}/)?.[0] ?? '';
  assert.doesNotMatch(iconRule, /infinite/, 'não fica flutuando o tempo todo');
});

test('"Nossos frascos" continua igual (sem ícone)', () => {
  const line = pageLine('frascos');
  assert.ok(line);
  assert.doesNotMatch(line, /ab-info-icon/);
  assert.match(line, /frasco-60ml-medidas\.webp/); // .png -> .webp de propósito (Luciano 23/12, tarefa 123)
});

// Fidelidade (pedido do Luciano, 11/12 15h): o quadro tem o formulário e não sobra coluna para o ícone.
// Exceção de propósito à regra "ícone dentro do quadro": no computador largo ele fica FORA, no espaço
// vazio à direita; em telas menores, pequeno ao lado de "Como funciona". Classe própria (não ab-info-with-icon).
// Atualizado 11/12 15h42: com a moldura, o ícone voltou para DENTRO do quadro também no computador.
test('fidelidade: ícone ao lado de "Como funciona" (celular) e fora do quadro à direita (computador largo)', () => {
  const line = pageLine('fidelidade');
  assert.match(line, /<img class="ab-fid-icone" src="\/site\/imagens\/informacoes\/icone-fidelidade\.webp" alt="[^"]+" width="\d+" height="\d+" loading="lazy" decoding="async"><h3>Como funciona<\/h3>/);
  assert.match(html, /\.ab-fidelidade\{position:relative\}/);
  // Mudado de propósito pelo Luciano (11/12 15h42): no computador o ícone agora fica DENTRO do quadro (mais largo),
  // à direita e no meio da altura; antes ficava fora, no fundo preto.
  assert.match(html, /@media \(min-width:1000px\)\{\.ab-info-panel\.ab-fidelidade\{max-width:980px;padding-right:250px\}\.ab-fidelidade \.ab-fid-icone\{float:none;position:absolute;right:32px;top:50%;width:190px;margin:-79px 0 0\}\}/, 'dentro do quadro, no meio da altura');
  assert.match(html, /\.ab-fidelidade \.ab-fid-icone\{width:96px\}\}/, 'celular: pequeno ao lado de "Como funciona"');
  assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{\.ab-fidelidade \.ab-fid-icone\{animation:none\}\}/);
  const bytes = fs.readFileSync(new URL('../../public/site/imagens/informacoes/icone-fidelidade.webp', import.meta.url));
  assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(bytes.length < 120 * 1024, `pesado demais: ${bytes.length}`);
});

// Moldura (escolha do Luciano, 11/12 15h42, entre sombra, pedestal e moldura): o ícone não fica "voando" no fundo
// preto; fica num quadrinho escuro com borda dourada. Vale para as 5 páginas e para a Fidelidade; no celular, menor.
test('moldura dos ícones: quadrinho escuro com borda dourada nas 5 páginas e na Fidelidade; no celular, mais fina', () => {
  assert.match(html, /\.ab-info-has-icon \.ab-info-icon,\.ab-fidelidade \.ab-fid-icone\{box-sizing:border-box;padding:16px;border-radius:22px;background:radial-gradient\([^)]*\);border:1px solid rgba\(229,189,103,\.55\);box-shadow:/);
  assert.match(html, /\.ab-info-has-icon \.ab-info-icon\{width:160px;max-height:none\}/);
  assert.match(html, /@media \(max-width:720px\)\{\.ab-info-has-icon \.ab-info-icon,\.ab-fidelidade \.ab-fid-icone\{padding:8px;border-radius:14px\}\.ab-info-has-icon \.ab-info-icon\{width:96px\}/);
});
