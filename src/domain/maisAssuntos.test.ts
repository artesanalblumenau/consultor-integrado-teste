// Aviso "Mais assuntos abaixo" na Central de Informações (Luciano 27/12/2026: "como é que vai identificar que tem mais opções?").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const funcao = html.match(/window\.abMaisAssuntos=(function\(\)\{[\s\S]*?\n  \});/)![1];
// Cada card = [topo, 'extra'?]; topo null = card escondido. Os cards têm 90 px de altura.
type Card = [number | null, 'extra'?];
function hidden(cards: Card[], tela = 740) {
  const aviso = { hidden: true };
  const lista = cards.map(([t, x], i) => ({ offsetParent: t === null ? null : {}, getAttribute: () => `abAbrirDaCentral('${x ? 'extra-' + (i + 1) : 'sobre-loja'}')`, getBoundingClientRect: () => ({ top: t, bottom: (t ?? 0) + 90 }) }));
  new Function('content', 'window', `(${funcao})()`)({ querySelector: () => aviso, querySelectorAll: () => lista }, { scrollY: 0, innerHeight: tela });
  return aviso.hidden;
}

test('sem tópico extra nunca aparece, mesmo com o "Sobre loja" escondido embaixo (Luciano 27/12 16h24: "ele só tem que aparecer quando tiver")', () => {
  assert.equal(hidden([[100], [900]]), true);
  assert.equal(hidden([[100], [400]]), true);
  assert.equal(hidden([[100], [400], [null, 'extra']]), true, 'card escondido não conta');
  assert.equal(hidden([]), true);
});

test('com tópico extra, só depois de descer até o último card de sempre, e some quando o extra aparece (Luciano 27/12 16h28: "só quando chegar no final")', () => {
  assert.equal(hidden([[100], [900], [1000, 'extra']]), true, 'ainda não chegou no Sobre loja');
  assert.equal(hidden([[100], [700], [800, 'extra']]), true, 'Sobre loja ainda cortado');
  assert.equal(hidden([[-200], [600], [702, 'extra'], [804, 'extra']]), false, 'chegou no fim e tem mais embaixo');
  assert.equal(hidden([[-300], [500], [602, 'extra']]), true, 'o extra já está à vista');
  assert.equal(hidden([[100], [300], [900, 'extra']]), false, 'tela alta: os de sempre já cabem todos');
});

test('faz parte da Central (sai junto com ela), se refaz quando a planilha muda os tópicos e some com o carrinho aberto', () => {
  assert.match(html, /class="ab-mais-assuntos" onclick="abMaisAssuntosIr\(\)" hidden>Mais assuntos abaixo/);
  assert.match(html, /grade\.innerHTML = pecas\.grade\(\); if \(window\.abMaisAssuntos\)/);
  assert.match(html, /body\.ab-carrinho-aberto \.ab-mais-assuntos\{display:none\}/);
  assert.match(html, /\['scroll','resize'\]\.forEach\(function\(ev\)\{window\.addEventListener\(ev,function\(\)\{window\.abMaisAssuntos\(\);\},\{passive:true\}\);\}\);/);
});
