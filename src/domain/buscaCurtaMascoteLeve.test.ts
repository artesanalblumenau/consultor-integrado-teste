import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Tarefa 39 (Luciano 21/12): no celular a dica da busca aparecia cortada e o mascote da bolinha pesava 333 KB.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const COMPRIDO = 'Buscar perfume, código, marca ou nota olfativa...';
const CURTO = 'Buscar perfume, marca ou nota';

function simular(celular: boolean) {
  const bloco = html.match(/<!--ab-busca-curta:inicio-->([\s\S]*?)<!--ab-busca-curta:fim-->/);
  assert.ok(bloco, 'bloco ab-busca-curta não encontrado');
  const campo = { placeholder: COMPRIDO };
  let mudou = () => {};
  const mq = { matches: celular, addEventListener: (_: string, f: () => void) => { mudou = f; } };
  const window = { matchMedia: (q: string) => { assert.equal(q, '(max-width: 639px)'); return mq; } };
  vm.runInNewContext(bloco[1].match(/<script>([\s\S]*?)<\/script>/)![1], { window, document: { getElementById: () => campo } });
  return { campo, girar: (c: boolean) => { mq.matches = c; mudou(); } };
}

test('busca: no celular a dica é curta; no computador continua a completa', () => {
  assert.equal(simular(true).campo.placeholder, CURTO);
  assert.equal(simular(false).campo.placeholder, COMPRIDO);
  const s = simular(true);
  s.girar(false);
  assert.equal(s.campo.placeholder, COMPRIDO);
});

test('busca: o campo e o nome para leitor de tela não mudam', () => {
  const input = html.match(/<input[^>]*id="searchInput"[^>]*>/)![0];
  assert.ok(input.includes(`placeholder="${COMPRIDO}"`));
  assert.match(input, /aria-label="Buscar por perfume, código, marca ou nota olfativa"/);
});

test('mascote da bolinha: .webp com menos de 60 KB; o boneco antigo (escondido) não é baixado à toa', () => {
  const botao = html.match(/<button id="ab-consultor-launcher"[\s\S]*?<\/button>/)![0];
  assert.match(botao, /mascote-ab-bracos-cruzados-mobile\.webp"/);
  const arq = new URL('../../public/site/imagens/mascote-ab-bracos-cruzados-mobile.webp', import.meta.url);
  const tamanho = fs.statSync(arq).size;
  assert.ok(tamanho > 5_000 && tamanho < 60_000, `${tamanho} bytes`);
  assert.match(botao, /<img src="\/site\/imagens\/mascote-ab-bracos-cruzados\.png"[^>]*loading="lazy"/);
});
