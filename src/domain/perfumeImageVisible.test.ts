import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Defeito visto no site em 06/12 (conferido no navegador): na SEGUNDA vez que o mesmo perfume aparece
// no chat, a foto já está guardada no navegador e carrega na hora. O card marcava "carregou" e, logo
// depois, a rotina de "começar do zero" ao aparecer na tela zerava essa marca: a foto ficava carregada
// (complete=true) mas invisível (opacity 0) — o card ficava em branco.
// Regra: a foto fica visível quando o endereço ATUAL já carregou; ao aparecer, se a foto já estiver
// pronta no navegador, mostra na hora. Nada pode apagar a marca de "carregou" do mesmo endereço.
const src = fs.readFileSync(new URL('../components/PerfumeImage.tsx', import.meta.url), 'utf8');

test('foto do card: visibilidade ligada ao endereço que carregou, não a uma marca que é zerada', () => {
  assert.match(src, /const \[loadedSrc, setLoadedSrc\] = useState/);
  assert.match(src, /const visible = loadedSrc === currentSrc/);
  assert.match(src, /opacity: visible \? 1 : 0/);
  assert.doesNotMatch(src, /setLoaded\(false\)/, 'nada pode zerar a marca de carregada');
});

test('foto do card: se já estiver pronta no navegador ao aparecer, mostra na hora', () => {
  assert.match(src, /img\.complete && img\.naturalWidth > 0/);
  assert.match(src, /ref=\{imgRef\}/);
});

test('foto do card: continua escondendo as tentativas que falham e procurando os outros endereços', () => {
  assert.match(src, /onError=\{handleError\}/);
  assert.match(src, /findFirstLoadable\(candidates, candidateIndex \+ 1, browserImageExists\)/);
});
