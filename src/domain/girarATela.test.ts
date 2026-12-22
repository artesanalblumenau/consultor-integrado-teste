import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 21/12: abriu estreito e a tela girou/alargou → ficava um "×" solto embaixo do banner (caixa de ampliar,
// que só tinha estilo até 768 px) e, em Árabes, o título e a fileira de botões que a tela larga não mostra.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

/** Quantos blocos { } ainda estão abertos no ponto i do <style> (0 = regra vale em qualquer largura). */
function profundidade(i: number): number {
  const css = html.slice(html.lastIndexOf('<style', i), i).replace(/\/\*[\s\S]*?\*\//g, '');
  return (css.match(/\{/g) ?? []).length - (css.match(/\}/g) ?? []).length;
}

test('caixa de ampliar o banner: escondida e com estilo em qualquer largura (sem × solto ao girar)', () => {
  for (const regra of ['.ab-banner-lightbox {', '.ab-banner-lightbox.is-open {', '.ab-banner-lightbox-close {', 'body.ab-banner-lightbox-open {']) {
    const i = html.indexOf(regra);
    assert.ok(i > 0, regra);
    assert.equal(profundidade(i), 0, `${regra} está dentro de um @media`);
  }
  assert.match(html, /\.ab-banner-lightbox \{[^}]*display: none;/);
});

test('no computador a caixa de ampliar continua não existindo', () => {
  assert.match(html, /const mobileBannerZoom = window\.matchMedia && window\.matchMedia\('\(max-width: 768px\)'\)\.matches;/);
  assert.match(html, /if \(mobileBannerZoom\) \{\s*lightbox = document\.createElement/);
});

test('Árabes: ao girar, a tela fica igual a abrir direto no tamanho novo', () => {
  const bloco = html.match(/\/\*ab-arabes-ao-girar:inicio\*\/([\s\S]*?)\/\*ab-arabes-ao-girar:fim\*\//);
  assert.ok(bloco, 'bloco ab-arabes-ao-girar não encontrado');
  let mudou = () => {};
  const mq = { matches: false, addEventListener: (_: string, f: () => void) => { mudou = f; } };
  const classes = new Set<string>();
  const ctx: Record<string, unknown> = {
    currentFilter: 'arabes',
    window: { matchMedia: (q: string) => { assert.equal(q, '(min-width: 768px)'); return mq; } },
    document: { body: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } } },
  };
  vm.runInNewContext(bloco[1], ctx);
  const girar = (larga: boolean) => { mq.matches = larga; mudou(); return classes.has('ab-desktop-arabes-view'); };
  assert.equal(girar(true), true);
  assert.equal(girar(false), false);
  ctx.currentFilter = 'feminino';
  assert.equal(girar(true), false, 'só em Árabes');
});
