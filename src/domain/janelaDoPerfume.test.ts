import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano, 27/12/2026: no computador, ao clicar no card, a janela cortava o frasco e o "Enviar avaliação" ficava
// escondido (só aparecia rolando). Agora são três partes: foto | nome, família e notas | avaliações.

const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const janela = site.slice(site.indexOf('<div id="perfumeImageModal"'), site.indexOf("const modal = document.getElementById('perfumeImageModal')"));

test('a janela tem a foto, os dados e as avaliações em partes separadas', () => {
  const ordem = ['ab-janela-partes', 'ab-janela-foto', 'ab-janela-dados', 'id="perfumeModalNotes"', 'class="review-panel"', 'id="reviewForm"', 'Enviar avaliação'];
  const lugares = ordem.map((t) => janela.indexOf(t));
  lugares.forEach((l, i) => assert.ok(l >= 0, `falta ${ordem[i]}`));
  assert.deepEqual(lugares, [...lugares].sort((a, b) => a - b));
  // A avaliação é irmã do bloco das notas (não fica dentro dele): é isso que põe uma ao lado da outra.
  const dados = janela.slice(janela.indexOf('ab-janela-dados'), janela.indexOf('class="review-panel"'));
  const corpo = dados.slice(dados.indexOf('>') + 1, dados.lastIndexOf('<section'));
  assert.equal((corpo.match(/<div\b/g) || []).length, (corpo.match(/<\/div>/g) || []).length);
});

test('as três partes valem só no computador (1200 px ou mais)', () => {
  const css = site.match(/@media \(min-width: 1200px\) \{\s*#perfumeModalPanel[\s\S]*?\n    \}/);
  assert.ok(css, 'bloco de 1200 px não encontrado');
  assert.match(css![0], /\.ab-janela-dados \{ display: grid; grid-template-columns:/);
  assert.match(css![0], /#approvedReviewsList \{ max-height: [^}]*overflow-y: auto/);
  const fora = site.replace(/@media \(min-width: 1200px\)[^{]*\{[\s\S]*?\n    \}/g, '');
  assert.doesNotMatch(fora, /\.ab-janela-(partes|foto|dados)[^"]*\{/);
});

test('com a janela aberta a setinha de voltar ao topo some; fechou, volta', () => {
  assert.match(site, /body\.ab-perfume-aberto #abVoltarTopo \{ visibility: hidden !important; pointer-events: none !important; \}/);
  const fechar = site.match(/function closeImageModal\(\) \{[\s\S]*?\n      \}/);
  assert.ok(fechar);
  const classes = new Set<string>(['ab-perfume-aberto']);
  const lista = { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) };
  const ctx: Record<string, unknown> = {
    modal: { classList: { add() {}, remove() {} } }, modalImg: {},
    document: { body: { style: {}, classList: lista } },
  };
  vm.createContext(ctx);
  vm.runInContext(fechar![0] + '\ncloseImageModal();', ctx);
  assert.equal(classes.has('ab-perfume-aberto'), false);
  const abrir = site.slice(site.indexOf('function openFor(trigger)'), site.indexOf("closeBtn.focus();"));
  assert.match(abrir, /classList\.add\('ab-perfume-aberto'\)/);
});
