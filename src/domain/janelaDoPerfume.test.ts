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

test('as três partes valem só no computador (1200 px ou mais); o celular tem o bloco dele', () => {
  const css = site.match(/@media \(min-width: 1200px\) \{\s*#perfumeModalPanel[\s\S]*?\n    \}/);
  assert.ok(css, 'bloco de 1200 px não encontrado');
  assert.match(css![0], /\.ab-janela-dados \{ display: grid; grid-template-columns:/);
  assert.match(css![0], /#approvedReviewsList \{ max-height: [^}]*overflow-y: auto/);
  // Desde a mudança do celular (27/12) existem dois blocos: computador e celular (até 639 px). Fora deles, nada.
  const fora = site.replace(/@media \((?:min-width: 1200px|max-width: 639px)\)[^{]*\{[\s\S]*?\n    \}/g, '');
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

test('perfume sem avaliação não fica com as estrelas do perfume aberto antes', () => {
  const funcao = site.match(/function renderApprovedReviews\(\) \{[\s\S]*?\n      \}\n/);
  const estrelas = site.match(/function starsFor\(value\) \{[\s\S]*?\n      \}/);
  assert.ok(funcao && estrelas);
  const alto = { textContent: '☆☆☆☆☆' };
  const no = () => ({ setAttribute() {}, append() {}, replaceChildren() {}, appendChild() {}, textContent: '' });
  const ctx: Record<string, any> = {
    currentReviewCode: 'ABM060',
    reviewsByCode: { ABM060: [{ nota: 5, comentario: 'bom' }] },
    escapeReviewText: String,
    modal: { querySelector: () => ({ parentElement: { parentElement: { querySelector: () => alto } } }) },
    document: { getElementById: no, createElement: no },
  };
  vm.createContext(ctx);
  vm.runInContext(estrelas![0] + funcao![0] + '\nthis.mostrar = renderApprovedReviews;', ctx);
  ctx.mostrar();
  assert.equal(alto.textContent, '★★★★★');
  ctx.currentReviewCode = 'ABM021';
  ctx.mostrar();
  assert.equal(alto.textContent, '☆☆☆☆☆');
});

test('todo perfume abre do começo, depois que a janela já está na tela', () => {
  const funcao = site.match(/function voltarAoComeco\(\) \{[\s\S]*?\n      \}/);
  assert.ok(funcao);
  const partes: Record<string, { scrollTop: number }> = { perfumeModalPanel: { scrollTop: 477 }, approvedReviewsList: { scrollTop: 90 } };
  vm.runInNewContext(funcao![0] + '\nvoltarAoComeco();', { document: { getElementById: (id: string) => partes[id] } });
  assert.equal(partes.perfumeModalPanel.scrollTop, 0);
  assert.equal(partes.approvedReviewsList.scrollTop, 0);
  assert.match(site, /modal\.classList\.remove\('hidden'\);[^\n]*voltarAoComeco\(\); closeBtn\.focus\(\);/);
});

test('no celular a bolinha do mascote some com a janela aberta', () => {
  assert.match(site, /@media \(max-width: 1199px\) \{\s*body\.ab-perfume-aberto #ab-consultor-launcher, body\.ab-perfume-aberto #ab-atendimento-menu \{ visibility: hidden !important; pointer-events: none !important; \}/);
});

test('a procura do perfume pelo nome não perde números nem letras', () => {
  const linha = site.match(/const normalizeLookup = (value => [^\n]*);\n/);
  assert.ok(linha);
  const normal = vm.runInNewContext('(' + linha![1] + ')') as (v: string) => string;
  assert.equal(normal('212 VIP Rosé'), '212viprose');
  assert.notEqual(normal('212 VIP'), normal('ANGEL'));
});

test('no celular a foto fica ao lado do nome, e as notas e a avaliação na largura toda', () => {
  const css = site.match(/@media \(max-width: 639px\) \{\s*#perfumeModalPanel[\s\S]*?\n    \}/);
  assert.ok(css, 'bloco do celular não encontrado');
  assert.match(css![0], /\.ab-janela-partes \{ grid-template-columns: 41% minmax\(0, 1fr\)/);
  assert.match(css![0], /\.ab-janela-dados, #perfumeModalPanel \.ab-janela-info \{ display: contents; \}/);
  assert.match(css![0], /\.review-panel \{ grid-column: 1 \/ -1;/);
  // A letra não diminui; a única mexida é a do comentário, para 16px (menos que isso o iPhone dá zoom).
  assert.deepEqual(css![0].match(/font-size: [^;]+/g), ['font-size: 16px']);
  // A posição de cada pedaço depende desta ordem: código, nome, casa, família, notas.
  const info = janela.slice(janela.indexOf('class="ab-janela-info"'));
  const ordem = ['perfumeModalCode', 'perfumeImageModalTitle', 'perfumeModalHouse', 'perfumeModalFamily', 'perfumeModalNotes'].map((i) => info.indexOf(i));
  assert.ok(ordem.every((o, i) => o > 0 && (i === 0 || o > ordem[i - 1])));
});

test('"Avaliar" no card já mostra as estrelas e o botão; se já estão à vista, não mexe', () => {
  const funcao = site.match(/function irParaAsEstrelas\(\) \{[\s\S]*?\n      \}/);
  assert.ok(funcao);
  const rodar = (fimDoFormulario: number) => {
    const painel = { scrollTop: 0, getBoundingClientRect: () => ({ bottom: 720 }) };
    vm.runInNewContext(funcao![0] + '\nirParaAsEstrelas();', {
      reviewForm: { getBoundingClientRect: () => ({ bottom: fimDoFormulario }) },
      document: { getElementById: () => painel },
    });
    return painel.scrollTop;
  };
  assert.equal(rodar(1000), 280);
  assert.equal(rodar(700), 0);
  assert.match(site, /imageTrigger\.click\(\); irParaAsEstrelas\(\);/);
});

test('o campo do comentário cresce ao tocar e não encolhe ao sair (o "Enviar" fugiria do dedo)', () => {
  assert.match(site, /reviewComment\.addEventListener\('focus', function \(\) \{ reviewComment\.classList\.add\('ab-comentario-aberto'\)/);
  assert.doesNotMatch(site, /#reviewComment:focus/);
  assert.doesNotMatch(site, /reviewComment\.addEventListener\('blur'/);
});
