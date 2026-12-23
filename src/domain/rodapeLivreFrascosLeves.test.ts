import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const html = readFileSync('public/site/index.html', 'utf8');

// Luciano 23/12, tarefa 127: no fim da página o carrinho, a setinha e o mascote tampavam o texto do rodapé.
test('rodapé tem espaço embaixo maior que a altura dos botões flutuantes', () => {
  assert.match(html, /<footer id="abRodape" /);
  const pc = Number(html.match(/#abRodape\{padding-bottom:(\d+)px\}@media/)?.[1]);
  const cel = Number(html.match(/@media\(max-width:639px\)\{#abRodape\{padding-bottom:(\d+)px\}\}/)?.[1]);
  const setaPc = html.match(/#abVoltarTopo\{position:fixed;left:50%;right:auto;bottom:(\d+)px;z-index:9998;width:50px;height:(\d+)px/)!;
  const setaCel = html.match(/@media\(max-width:639px\)\{#abVoltarTopo\{left:50%;right:auto;bottom:(\d+)px;width:46px;height:(\d+)px\}\}/)!;
  assert.ok(pc >= Number(setaPc[1]) + Number(setaPc[2]) + 10, 'computador: o texto termina acima da setinha');
  assert.ok(cel >= Number(setaCel[1]) + Number(setaCel[2]) + 10, 'celular: o texto termina acima da setinha');
});

// Luciano 23/12, tarefa 123: as duas fotos somavam 1 MB.
test('fotos das medidas dos frascos são leves', () => {
  for (const ml of ['60', '100']) {
    const nome = `frasco-${ml}ml-medidas.webp`;
    assert.ok(html.includes(`/site/imagens/informacoes/${nome}`));
    const arquivo = `public/site/imagens/informacoes/${nome}`;
    assert.ok(existsSync(arquivo));
    assert.ok(statSync(arquivo).size < 120 * 1024, `${nome} pesa menos de 120 KB`);
  }
  assert.doesNotMatch(html, /frasco-\d+ml-medidas\.png/);
});
