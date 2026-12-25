import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 25/12/2026: "deixar pronto" para quando os perfumes tiverem preços diferentes.
// Com todos no mesmo preço (como hoje) a opção não aparece; mudou um preço na PEFUMES, aparece sozinha.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const corte = (de: string, ate: string) => { const i = html.indexOf(de), f = html.indexOf(ate, i); assert.ok(i > 0 && f > i, de); return html.slice(i, f); };

function pagina(perfumes: any[]) {
  const opcoes: { value: string; textContent: string }[] = ['random', 'az', 'za'].map(value => ({ value, textContent: value }));
  const select: any = {
    value: 'random',
    querySelector: (s: string) => opcoes.find(o => s.includes(`"${o.value}"`)) ?? null,
    appendChild: (o: any) => { opcoes.push(o); o.remove = () => opcoes.splice(opcoes.indexOf(o), 1); },
  };
  const ctx: any = {
    Intl, document: { getElementById: (id: string) => id === 'perfumeSortSelect' ? select : null, createElement: () => ({}) },
    allPerfumes: perfumes.slice(), perfumeRandomOrder: perfumes.slice(), currentPerfumeSort: 'random', visiblePerfumeCount: 0, PERFUMES_PER_BATCH: 10, renderFilteredPerfumes() {},
  };
  vm.createContext(ctx);
  vm.runInContext(corte('    // Classificar por preço (Luciano', '    function renderFilteredPerfumes()'), ctx);
  ctx.atualizarOpcoesDePreco();
  return { ctx, opcoes, valores: () => opcoes.map(o => o.value), ordem: (m: string) => { ctx.changePerfumeSort(m); return ctx.allPerfumes.map((p: any) => p.inspiracao).join(' '); } };
}
const p = (inspiracao: string, preco60ml: string, mais = {}) => ({ inspiracao, preco60ml, preco100ml: 'R$ 150,00', tem60ml: true, tem100ml: false, ...mais });

test('preço: todos iguais (como hoje) → a lista continua só com aleatória, A–Z e Z–A', () => {
  const g = pagina([p('B', 'R$ 92,00'), p('A', 'R$ 92,00', { tem100ml: true }), p('C', 'R$ 10,00', { emFalta: true }), p('D', 'R$ 92,00', { tem60ml: false, tem100ml: true })]);
  assert.deepEqual(g.valores(), ['random', 'az', 'za']);
  assert.equal(g.ordem('menor'), 'B A C D', 'pedido de preço sem a opção vira ordem aleatória');
  assert.equal(g.ordem('az'), 'A B C D');
  assert.equal(g.ordem('za'), 'D C B A');
});

test('preço: mudou um valor → aparecem "Menor preço" e "Maior preço", empate em ordem de nome', () => {
  const g = pagina([p('C', 'R$ 92,00'), p('B', 'R$ 1.100,00'), p('A', 'R$ 92,00'), p('D', 'R$ 79,90')]);
  assert.deepEqual(g.opcoes.slice(3).map(o => [o.value, o.textContent]), [['menor', 'Menor preço'], ['maior', 'Maior preço']]);
  assert.equal(g.ordem('menor'), 'D A C B');
  assert.equal(g.ordem('maior'), 'B A C D');
});

test('preço: quem não mostra preço (em falta, em breve, em testes, em produção ou zero) fica no fim, nas duas ordens', () => {
  const g = pagina([p('F', 'R$ 5,00', { emFalta: true }), p('E', 'R$ 5,00', { emBreve: true }), p('T', 'R$ 5,00', { emTestes: true }), p('P', 'R$ 5,00', { emProducao: true }), p('Z', 'R$ 0,00'), p('A', 'R$ 92,00'), p('B', 'R$ 80,00')]);
  assert.equal(g.ordem('menor'), 'B A E F P T Z');
  assert.equal(g.ordem('maior'), 'A B E F P T Z');
});

test('preço: voltou tudo ao mesmo valor → a opção some; e ela é conferida toda vez que a planilha é lida', () => {
  const g = pagina([p('A', 'R$ 92,00'), p('B', 'R$ 80,00')]);
  assert.equal(g.valores().length, 5);
  g.ctx.atualizarOpcoesDePreco(); assert.equal(g.valores().length, 5, 'não repete');
  g.ctx.allPerfumes[1].preco60ml = 'R$ 92,00'; g.ctx.atualizarOpcoesDePreco();
  assert.deepEqual(g.valores(), ['random', 'az', 'za']);
  assert.match(html, /if \(sortSelect\) sortSelect\.value = 'random';\s*atualizarOpcoesDePreco\(\);/);
});
