import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 28/12: "ele teria que ter uma área para verificar... tem que estar dentro de um quadro para eu ter certeza... passou disso, não daria".
// O menu 9 mostra o quadrinho do card (celular e computador), mede o frasco e não deixa enviar o que não couber.
const raiz = new URL('../', import.meta.url);
const gs = fs.readFileSync(new URL('administrativo/adm-ab.gs', raiz), 'utf8');
const site = fs.readFileSync(new URL('public/site/index.html', raiz), 'utf8');
const tela = gs.slice(gs.indexOf('const TELA_ENVIAR'), gs.indexOf('// ---------------------------------------------------------------- 10.'));
const { folga, quadros } = new Function(tela.slice(tela.indexOf('function folgaNoQuadrinho('), tela.indexOf('function verNoQuadrinho(')) + ';return{folga:folgaNoQuadrinho,quadros:QUADRINHOS}')() as
  { folga: (f: object, q: object) => number; quadros: Record<string, { l: number; a: number; foto: number; p: number }> };

test('foto no tamanho padrão cabe; frasco encostado, cortado ou foto vazia não cabe', () => {
  for (const q of Object.values(quadros)) {
    for (const l of [120, 322, 700, 1000]) assert.ok(folga({ l, a: 700, x0: 14, y0: 14, x1: l - 14, y1: 686 }, q) >= 1, `${l}`);
    assert.equal(folga({ l: 322, a: 700, x0: 14, y0: 0, x1: 308, y1: 686 }, q), -1);
    assert.equal(folga({ l: 322, a: 700, x0: 14, y0: 14, x1: 322, y1: 686 }, q), -1);
    assert.equal(folga({ l: 322, a: 700, x0: 322, y0: 700, x1: 0, y1: 0 }, q), -1);
  }
});

test('não coube → o botão de enviar fica travado', () => {
  assert.match(tela, /if\(!verNoQuadrinho\(r\)\)pronto=null;\s*\$\('enviar'\)\.disabled=!pronto;/);
  assert.match(tela, /\$\('enviar'\)\.addEventListener\('click',function\(\)\{\s*if\(!pronto\)return;/);
});

test('o quadrinho do menu 9 tem as mesmas medidas do card do site', () => {
  const { qCelular: c, qComputador: p } = quadros;
  assert.match(site, new RegExp(`mobile-card-image-balance \\.perfume-image-trigger \\{[^}]*height: ${c.a}px !important`));
  assert.match(site, new RegExp(`mobile-card-image-balance \\.perfume-image-trigger img \\{[^}]*height: ${c.foto}px !important[^}]*padding: \\.25rem !important; object-fit: contain`));
  assert.match(site, new RegExp(`#perfumesListContainer \\.perfume-image-trigger \\{[^}]*height: ${p.a}px;`));
  assert.match(site, new RegExp(`#perfumesListContainer \\.perfume-image-trigger img \\{[^}]*height: ${p.foto}px;[^}]*object-fit: contain`));
  assert.ok(tela.includes(`#qCelular{width:${c.l}px;height:${c.a}px}#qCelular img{height:${c.foto}px;padding:${c.p}px}`));
  assert.ok(tela.includes(`#qComputador{width:${p.l}px;height:${p.a}px}#qComputador img{height:${p.foto}px;padding:${p.p}px}`));
});
