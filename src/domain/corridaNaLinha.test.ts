import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 27/12: "tu ir subindo e o mascote ele não segue a linha". No celular, rolar encolhe o menu e o banner sobe 92 px.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

for (const [tema, comeco, alvo] of [['Carnaval', 'function correrMascote()', 'elMascote'], ['Namorados', 'function passar()', 'c.pista']] as const) {
  test(`${tema}: durante a corrida os pés acompanham a linha do banner`, () => {
    const corrida = html.slice(html.indexOf(comeco)); const trecho = corrida.match(/function passo\(agora\) \{[^]*?\n    \}\n    requestAnimationFrame\(passo\)/)![0];
    const bloco = trecho.match(/var linha = banner[^]*?\}\n/)![0];
    const el = { style: { top: '554px' } };
    const roda = new Function('caixa', 'window', 'alt', 'altC', 'topo', 'elMascote', 'c', 'const banner = { getBoundingClientRect: () => caixa };' + bloco + 'return topo;');
    // Menu inteiro: linha em 616. Rolou 150 e o menu encolheu 92: a linha está em 374 na tela = 524 na página.
    assert.equal(roda({ bottom: 616 }, { pageYOffset: 0 }, 64, 64, 554, el, { pista: el }), 554); assert.equal(el.style.top, '554px');
    assert.equal(roda({ bottom: 374 }, { pageYOffset: 150 }, 64, 64, 554, el, { pista: el }), 462); assert.equal(el.style.top, '462px');
    assert.ok(trecho.includes(`${alvo}.style.top = topo`));
  });
}
