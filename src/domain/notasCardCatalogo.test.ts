import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Notas no card do catálogo (análise visual do dono, 07/12, item M6): antes o card mostrava o texto corrido
// da planilha ("As notas de topo são: ... As notas de coração são: ..."). Agora mostra Topo / Coração / Fundo
// (celular: um embaixo do outro; computador: na mesma linha com " · "), sem mudar nada na planilha.
// Sem "topo/coração/fundo" no texto, o card mostra o texto corrido como antes.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function carregar() {
  const m = html.match(/\/\*ab-notas-card:inicio\*\/([\s\S]*?)\/\*ab-notas-card:fim\*\//);
  assert.ok(m, 'bloco ab-notas-card não encontrado');
  const ctx: any = { highlightSearchText: (v: string) => `[${v}]` };
  vm.runInNewContext(m[1] + '\nthis.separar = abSepararNotasCard; this.html = abNotasCardHtml;', ctx);
  return ctx;
}

test('plural da planilha: separa topo, coração e fundo sem o "As notas ... são:"', () => {
  const { separar } = carregar();
  const r = separar('As notas de topo são: Peônia, Lichia e Frésia. As notas de coração são: Rosa, Lírio-do-Vale e Magnólia. As notas de fundo são: Cedro da Virgínia e Âmbar.');
  assert.deepEqual({ ...r }, { topo: 'Peônia, Lichia e Frésia', coracao: 'Rosa, Lírio-do-Vale e Magnólia', fundo: 'Cedro da Virgínia e Âmbar' });
});

test('singular da planilha ("A nota de fundo é: Sândalo") também separa', () => {
  const { separar } = carregar();
  const r = separar('A nota de topo é: Ameixa Mirabelle. A nota de coração é: Castanha. A nota de fundo é: Sândalo.');
  assert.deepEqual({ ...r }, { topo: 'Ameixa Mirabelle', coracao: 'Castanha', fundo: 'Sândalo' });
});

test('sem topo/coração/fundo: mostra o texto corrido de antes (com "Notas:")', () => {
  const { separar, html: montar } = carregar();
  assert.equal(separar('Bergamota, Pimenta Rosa, Lavanda e Ambroxan'), null);
  const h = montar('Bergamota, Pimenta Rosa, Lavanda e Ambroxan', '');
  assert.match(h, /<strong class="text-stone-300">Notas:<\/strong> \[Bergamota, Pimenta Rosa, Lavanda e Ambroxan\]/);
});

test('card: rótulos Topo / Coração / Fundo, cada valor passa pelo destaque da busca', () => {
  const { html: montar } = carregar();
  const h = montar('As notas de topo são: Pera. As notas de fundo são: Couro.', 'couro');
  assert.match(h, /<strong class="text-stone-300">Topo:<\/strong> \[Pera\]/);
  assert.match(h, /<strong class="text-stone-300">Fundo:<\/strong> \[Couro\]/);
  assert.doesNotMatch(h, /Coração:/, 'parte que a planilha não tem não aparece');
  assert.match(h, /class="ab-notas-linhas/);
  // O card usa a função nova no lugar do texto corrido.
  assert.match(html, /\$\{abNotasCardHtml\(p\.notas, currentSearchTerm\)\}/);
});

test('computador: as três partes na mesma linha com " · " (o card não fica mais alto)', () => {
  const m = html.match(/\/\*ab-notas-card-css:inicio\*\/([\s\S]*?)\/\*ab-notas-card-css:fim\*\//);
  assert.ok(m, 'bloco ab-notas-card-css não encontrado');
  assert.match(m[1], /@media \(min-width: 640px\)/);
  assert.match(m[1], /\.ab-notas-linhas > div \{ display: inline; \}/);
  assert.match(m[1], /\.ab-notas-linhas > div \+ div::before \{ content: " · "/);
});
