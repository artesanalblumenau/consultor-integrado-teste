import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Cabeçalho do celular (análise visual do dono, 07/12, item M4): logo + menu + busca ficavam fixos no topo
// ocupando cerca de 1/4 da tela o tempo todo. Agora, no celular, ao rolar a página o logo some e o menu e a
// busca ficam mais finos; perto do topo volta ao normal. No computador nada muda.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function block(): string {
  const m = html.match(/<!--ab-cabecalho-celular:inicio-->([\s\S]*?)<!--ab-cabecalho-celular:fim-->/);
  assert.ok(m, 'bloco ab-cabecalho-celular não encontrado');
  return m[1];
}

test('cabeçalho compacto: só no celular, esconde o logo e afina menu e busca', () => {
  const css = block();
  assert.match(css, /@media \(max-width: 639px\)/);
  assert.match(css, /body\.ab-header-compact header > div > a \{ display: none; \}/);
  assert.match(css, /body\.ab-header-compact #searchInput \{[^}]*min-height: 38px/);
  // Busca continua com letra de 16px (abaixo disso o iPhone dá zoom ao tocar).
  assert.doesNotMatch(css, /#searchInput \{[^}]*font-size/);
  // O cabeçalho continua grudado no topo, como antes.
  assert.match(html, /<header class="[^"]*sticky top-0 z-40">/);
});

function simular() {
  const script = block().match(/<script>([\s\S]*?)<\/script>/)![1];
  const classes = new Set<string>();
  const listeners: Record<string, () => void> = {};
  const janela: any = {
    scrollY: 0,
    matchMedia: () => ({ get matches() { return janela.celular; } }),
    addEventListener: (ev: string, fn: () => void) => { listeners[ev] = fn; },
    celular: true,
  };
  const documento = { body: { classList: {
    contains: (c: string) => classes.has(c),
    add: (c: string) => classes.add(c),
    remove: (c: string) => classes.delete(c),
  } } };
  vm.runInNewContext(script, { window: janela, document: documento });
  const rolar = (y: number) => { janela.scrollY = y; listeners.scroll(); return classes.has('ab-header-compact'); };
  return { janela, listeners, rolar, compacto: () => classes.has('ab-header-compact') };
}

test('celular: encolhe depois de rolar e volta só perto do topo (com folga, para não tremer)', () => {
  const s = simular();
  assert.equal(s.compacto(), false, 'no topo, cabeçalho normal com logo');
  assert.equal(s.rolar(100), false);
  assert.equal(s.rolar(141), true, 'depois de 140 px encolhe');
  // Ao encolher, a página pode "pular" uns 80 px para cima; não pode voltar a crescer por isso.
  assert.equal(s.rolar(60), true);
  assert.equal(s.rolar(29), false, 'perto do topo volta ao normal');
  // Ao crescer, a página pode descer uns 80 px; não pode encolher de novo por isso.
  assert.equal(s.rolar(110), false);
});

test('computador: nunca encolhe', () => {
  const s = simular();
  s.janela.celular = false;
  assert.equal(s.rolar(2000), false);
  // Virou computador (ou girou a tela) já encolhido → volta ao normal.
  s.janela.celular = true;
  assert.equal(s.rolar(2000), true);
  s.janela.celular = false;
  s.listeners.resize();
  assert.equal(s.compacto(), false);
});
