import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// 27/12/2026 à tarde: a planilha levou de 4 a 9 s e uma consulta voltou "frete desligado" com a planilha ATIVA. A página não perguntava de novo.
const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const i = site.indexOf('<script id="ab-frete-script">');
const SCRIPT = site.slice(site.indexOf('>', i) + 1, site.indexOf('</script>', i));

async function rodar(respostas: unknown[]) {
  let pedidos = 0; const esperas: number[] = [], eventos: unknown[] = [];
  const ctx: any = {
    location: { search: '' }, URLSearchParams, Math, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: () => { const r = respostas[Math.min(pedidos++, respostas.length - 1)]; return Promise.resolve({ ok: true, json: () => Promise.resolve(r) }); },
    setTimeout: (fn: () => void, ms: number) => { esperas.push(ms); setTimeout(fn, 1); }, Event: class { type: string; constructor(t: string) { this.type = t; } },
  };
  ctx.window = ctx; ctx.dispatchEvent = () => { eventos.push(ctx.abFreteLigado); };
  vm.createContext(ctx); vm.runInContext(SCRIPT, ctx);
  await new Promise((r) => setTimeout(r, 60));
  return { ctx, pedidos, esperas, eventos };
}
const LENTA = { ativo: false, frascos: [1, 2], tentarDeNovo: true };

test('frete: planilha lenta na 1ª pergunta → pergunta de novo, liga e avisa o carrinho', async () => {
  const r = await rodar([LENTA, { ativo: true, frascos: [1, 2, 3, 4] }]);
  assert.equal(r.ctx.abFreteLigado, true); assert.deepEqual([...r.ctx.abFreteFrascos], [1, 2, 3, 4]);
  assert.deepEqual([r.pedidos, r.esperas, r.eventos], [2, [6000], [false, true]]);
});

test('frete: nunca respondeu → para depois de 3 novas tentativas; DESATIVADO de verdade não repete', async () => {
  const nunca = await rodar([LENTA]);
  assert.equal(nunca.pedidos, 4); assert.equal(nunca.ctx.abFreteLigado, false);
  assert.equal((await rodar([{ ativo: false, frascos: [1, 2] }])).pedidos, 1);
});
