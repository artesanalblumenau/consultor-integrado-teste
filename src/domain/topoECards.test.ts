import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 24/12 (tarefas 149 e 150): logo maior, Instagram no meio, primeiro card alinhado e sem cortar em cima.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

test('topo: logo do computador é o arquivo sem beirada; o celular continua com a antiga', () => {
  assert.match(html, /<picture><source media="\(min-width: 1024px\)" srcset="\/site\/imagens\/logo-artesanal\.webp">\s*<img src="data:image\/png;base64,/);
  const logo = fs.readFileSync(new URL('../../public/site/imagens/logo-artesanal.webp', import.meta.url));
  assert.equal(logo.subarray(8, 12).toString(), 'WEBP');
  assert.ok(logo.length < 20_000);
});

test('topo: Instagram no meio do espaço que sobra, e só o ícone quando o nome não cabe', () => {
  const bloco = html.slice(html.indexOf('/* Topo do computador (Luciano 24/12'), html.indexOf('/* Cards alinhados (Luciano 24/12'));
  assert.match(bloco, /grid-template-columns: auto minmax\(65px, 1fr\) minmax\(0, max-content\) !important/);
  assert.match(bloco, /\(min-width: 1280px\) and \(max-width: 1439px\) \{ header > div:first-child > a\[href\*="instagram\.com"\] span \{ display: none; \}/);
  assert.match(bloco, /body\.ab-fidelidade-on header nav/);
});

test('cards: em grade nenhum card tem margem em cima; no celular nada muda', () => {
  assert.match(html, /@media \(min-width: 640px\) \{ #perfumesListContainer > :not\(\[hidden\]\) ~ :not\(\[hidden\]\) \{ margin-top: 0; \} \}/);
});

function parada(gender: string, largura: number) {
  const fonte = html.slice(html.indexOf('function setFilterAndShowResults(gender)'), html.indexOf('function setFilter(gender)'));
  const caixa = (top: number, height: number) => ({ style: {} as Record<string, string>, offsetHeight: height, getBoundingClientRect: () => ({ top, height }), scrollIntoView() {} });
  const els: Record<string, ReturnType<typeof caixa>> = { perfumesListContainer: caixa(900, 3000), perfumeSortToolbar: caixa(850, 38), arabicGenderFilters: caixa(700, 90) };
  const raiz: Record<string, string> = {};
  const doc = { getElementById: (id: string) => els[id], querySelector: () => caixa(0, 157), documentElement: { style: { setProperty: (k: string, v: string) => { raiz[k] = v; } } } };
  const win = { matchMedia: (q: string) => ({ matches: (/min-width:\s*(\d+)/.test(q) ? largura >= +/min-width:\s*(\d+)/.exec(q)![1] : true) && (/max-width:\s*(\d+)/.test(q) ? largura <= +/max-width:\s*(\d+)/.exec(q)![1] : true) }) };
  new Function('document', 'window', 'requestAnimationFrame', 'setFilter', `${fonte}; setFilterAndShowResults(${JSON.stringify(gender)});`)(doc, win, (f: () => void) => f(), () => {});
  return { cards: els.perfumesListContainer.style.scrollMarginTop, raiz };
}

test('menu de cima no computador: para abaixo do cabeçalho real, com o "Classificar por" à vista', () => {
  assert.equal(parada('masculino', 1366).cards, 157 + 24 + 50 + 'px');
  assert.equal(parada('arabes', 1366).raiz['--ab-parada'], '181px');
  assert.match(html, /scroll-margin-top: var\(--ab-parada, 118px\) !important/);
});

test('celular: as paradas de antes não mudam', () => {
  assert.equal(parada('masculino', 390).cards, '110px');
  assert.equal(parada('novidades', 390).cards, '0px');
});
