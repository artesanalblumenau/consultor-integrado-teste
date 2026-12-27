// Aviso "Mais assuntos abaixo" na Central de Informações (Luciano 27/12/2026: "como é que vai identificar que tem mais opções?").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const funcao = html.match(/window\.abMaisAssuntos=(function\(\)\{[\s\S]*?\n  \});/)![1];
function hidden(o: { rolou?: number; topos: (number | null)[]; tela?: number }) {
  const aviso = { hidden: true };
  const cards = o.topos.map((t) => ({ offsetParent: t === null ? null : {}, getBoundingClientRect: () => ({ top: t }) }));
  const content = { querySelector: () => aviso, querySelectorAll: () => cards };
  new Function('content', 'window', `(${funcao})()`)(content, { scrollY: o.rolou ?? 0, innerHeight: o.tela ?? 740 });
  return aviso.hidden;
}

test('aparece só com tópico escondido embaixo e antes de rolar', () => {
  assert.equal(hidden({ topos: [100, 900] }), false);
  assert.equal(hidden({ topos: [100, 400] }), true, 'cabe tudo na tela');
  assert.equal(hidden({ topos: [100, 900], rolou: 41 }), true, 'começou a rolar');
  assert.equal(hidden({ topos: [100, 400, null] }), true, 'card escondido (Fidelidade desligada) não conta');
  assert.equal(hidden({ topos: [] }), true);
});

test('faz parte da Central (sai junto com ela), se refaz quando a planilha muda os tópicos e some com o carrinho aberto', () => {
  assert.match(html, /class="ab-mais-assuntos" onclick="abMaisAssuntosIr\(\)" hidden>Mais assuntos abaixo/);
  assert.match(html, /grade\.innerHTML = pecas\.grade\(\); if \(window\.abMaisAssuntos\)/);
  assert.match(html, /body\.ab-carrinho-aberto \.ab-mais-assuntos\{display:none\}/);
  assert.match(html, /\['scroll','resize'\]\.forEach\(function\(ev\)\{window\.addEventListener\(ev,function\(\)\{window\.abMaisAssuntos\(\);\},\{passive:true\}\);\}\);/);
});
