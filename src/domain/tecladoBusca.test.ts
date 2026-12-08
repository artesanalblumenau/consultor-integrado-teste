import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Teclado do celular na busca (pedido do Luciano, 07/12): digitando "Scandal" na busca, o teclado tampava
// metade da tela e era preciso descer até a setinha do teclado para fechá-lo. Agora:
// 1) a tecla de confirmar do teclado vira "Buscar" (lupa) e fecha o teclado;
// 2) ao arrastar a tela com o dedo (para ver os resultados), o teclado fecha sozinho.
// A busca continua aparecendo enquanto digita; no computador nada muda.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function block(): string {
  const m = html.match(/<!--ab-teclado-busca:inicio-->([\s\S]*?)<!--ab-teclado-busca:fim-->/);
  assert.ok(m, 'bloco ab-teclado-busca não encontrado');
  return m[1];
}

function simular() {
  const script = block().match(/<script>([\s\S]*?)<\/script>/)![1];
  const campoListeners: Record<string, (e: any) => void> = {};
  const docListeners: Record<string, (e: any) => void> = {};
  const outro = { id: 'card' };
  const campo: any = {
    id: 'searchInput',
    blurCount: 0,
    addEventListener: (ev: string, fn: (e: any) => void) => { campoListeners[ev] = fn; },
    blur() { this.blurCount++; documento.activeElement = outro; },
  };
  const documento: any = {
    activeElement: outro,
    getElementById: (id: string) => (id === 'searchInput' ? campo : null),
    addEventListener: (ev: string, fn: (e: any) => void) => { docListeners[ev] = fn; },
  };
  vm.runInNewContext(script, { document: documento, window: {} });
  const focar = () => { documento.activeElement = campo; };
  return { campo, campoListeners, docListeners, focar, outro, documento };
}

test('campo de busca: tecla do teclado aparece como "Buscar" (lupa) e o campo continua o mesmo', () => {
  const input = html.match(/<input[^>]*id="searchInput"[^>]*>/)![0];
  assert.match(input, /enterkeyhint="search"/);
  assert.match(input, /type="text"/, 'continua campo de texto (sem o X nativo, que duplicaria o botão de limpar)');
  assert.match(input, /oninput="handleSearch\(this\.value\)"/, 'resultados continuam aparecendo enquanto digita');
});

test('apertar "Buscar"/Enter no teclado fecha o teclado sem apagar a busca', () => {
  const s = simular();
  s.focar();
  let prevenido = false;
  s.campoListeners.keydown({ key: 'Enter', keyCode: 13, preventDefault: () => { prevenido = true; } });
  assert.equal(s.campo.blurCount, 1, 'teclado fechou');
  assert.equal(prevenido, true);
  // Outras teclas não fecham o teclado.
  s.focar();
  s.campoListeners.keydown({ key: 'a', keyCode: 65, preventDefault: () => {} });
  assert.equal(s.campo.blurCount, 1);
});

test('teclado antigo que só manda o código 13 também fecha', () => {
  const s = simular();
  s.focar();
  s.campoListeners.keydown({ key: 'Unidentified', keyCode: 13, preventDefault: () => {} });
  assert.equal(s.campo.blurCount, 1);
});

test('arrastar a tela com o dedo fecha o teclado da busca', () => {
  const s = simular();
  s.focar();
  s.docListeners.touchmove({ target: s.outro });
  assert.equal(s.campo.blurCount, 1);
});

test('arrastar não mexe em nada quando o teclado da busca não está aberto (ex.: rolagem normal, outros campos)', () => {
  const s = simular();
  s.docListeners.touchmove({ target: s.outro });
  assert.equal(s.campo.blurCount, 0);
});

test('arrastar em cima do próprio campo (ex.: mover o cursor no texto) não fecha o teclado', () => {
  const s = simular();
  s.focar();
  s.docListeners.touchmove({ target: s.campo });
  assert.equal(s.campo.blurCount, 0);
});

test('só reage a toque de dedo (não à rolagem automática que o celular faz ao abrir o teclado)', () => {
  const s = simular();
  assert.ok(s.docListeners.touchmove, 'usa touchmove');
  assert.equal(s.docListeners.scroll, undefined, 'não usa scroll: fecharia o teclado no instante em que abre');
});
