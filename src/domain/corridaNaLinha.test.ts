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
    const roda = new Function('caixa', 'window', 'alt', 'altC', 'topo', 'elMascote', 'c', 'const banner = { querySelector: (s) => (s === ".ab-banner-slides" ? { getBoundingClientRect: () => caixa } : null) };' + bloco + 'return topo;');
    // Menu inteiro: linha em 616. Rolou 150 e o menu encolheu 92: a linha está em 374 na tela = 524 na página.
    assert.equal(roda({ bottom: 616 }, { pageYOffset: 0 }, 64, 64, 554, el, { pista: el }), 554); assert.equal(el.style.top, '554px');
    assert.equal(roda({ bottom: 374 }, { pageYOffset: 150 }, 64, 64, 554, el, { pista: el }), 462); assert.equal(el.style.top, '462px');
    assert.ok(trecho.includes(`${alvo}.style.top = topo`));
  });
}

// 27/12 23h50: as bolinhas passaram para uma faixa abaixo da imagem e, em celular de tela baixa (iPhone, 390 x 664), a linha
// saiu da tela e ninguém corria no alto da página. A linha é a beirada de baixo da IMAGEM, não a da faixa.
test('Carnaval e Namorados: a linha é a beirada da imagem do banner, não a da faixa das bolinhas', () => {
  for (const f of ['function topoDoMascote(alt)', 'function topoNaLinha(alt)']) {
    const i = html.indexOf(f); assert.ok(i > 0, f);
    const corpo = html.slice(html.indexOf('{', i) + 1, html.indexOf('\n  }', i));
    const mede = new Function('document', 'window', 'alt', corpo);
    const tela = (imagem: number, altura = 400) => ({ querySelector: () => ({ querySelector: () => ({ getBoundingClientRect: () => ({ bottom: imagem, height: altura }) }), getBoundingClientRect: () => ({ bottom: imagem + 30, height: altura + 30 }) }) });
    const janela = { innerHeight: 664, pageYOffset: 0 };
    assert.equal(mede(tela(648), janela, 64), 648 - 64 + 2, 'tela de 664: imagem cabe, faixa não: corre');
    assert.equal(mede(tela(700), janela, 64), null, 'imagem termina fora da tela: não passa');
    assert.equal(mede(tela(648, 0), janela, 64), null, 'banner escondido: não passa');
  }
});
