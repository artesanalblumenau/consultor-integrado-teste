import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano, 29/12/2026: "Vistos por você", fileira baixinha embaixo de "Os mais vistos", sem cadastro (fica só no aparelho).
const ler = (f: string) => fs.readFileSync(new URL('../../public/site/' + f, import.meta.url), 'utf8');
const site = ler('index.html'), js = ler('vistos.js'), css = ler('vistos.css');
const ctx: any = {};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(js, ctx);
const { guardar, paraMostrar } = ctx.abVistosRegras;
const loja = Array.from({ length: 20 }, (_, i) => ({ codigo: `ABF0${10 + i}${i === 3 ? ' ' : ''}` }));
const codigos = (l: any[]) => [...l].map((p) => p.codigo.trim());

test('o último aberto vem primeiro, sem repetir, e a lista guardada não cresce sem fim', () => {
  let l: string[] = [];
  for (const c of ['ABF010', 'ABF011', 'ABF010']) l = guardar(l, c);
  assert.deepEqual([...l], ['ABF010', 'ABF011']);
  for (const p of loja) l = guardar(l, p.codigo);
  assert.equal(l.length, 12);
  assert.equal(l[0], 'ABF029');
  assert.deepEqual([...guardar(['ABF010'], '')], ['ABF010']);
});

test('só aparece com 2 ou mais, mostra até 6 e nunca um perfume que saiu da loja', () => {
  assert.equal(paraMostrar([], loja).length, 0);
  assert.equal(paraMostrar(['ABF010'], loja).length, 0);
  assert.equal(paraMostrar(['ABF010', 'ABF067'], loja).length, 0, 'o escondido na planilha não conta');
  assert.deepEqual(codigos(paraMostrar(['ABF013', 'ABF067', 'ABF010'], loja)), ['ABF013', 'ABF010']);
  assert.equal(paraMostrar(loja.map((p) => p.codigo.trim()), loja).length, 6);
});

test('fica logo depois de "Os mais vistos", nasce escondida e usa as cores do site e dos temas', () => {
  assert.ok(site.indexOf('id="abTopMaisProcurados"') < site.indexOf('id="abVistosPorVoce"') && site.indexOf('id="abVistosPorVoce"') < site.indexOf('id="catalogo"'));
  assert.match(site, /<section id="abVistosPorVoce" class="ab-top5-section abvs"[^>]* hidden><\/section>/);
  assert.match(css, /\.abvs\[hidden\]\{display:none\}/);
});

test('a página liga os arquivos, e a janela do perfume funciona mesmo sem eles', () => {
  assert.match(site, /href="\/site\/vistos\.css\?v=\d+"/);
  assert.match(site, /<script src="\/site\/vistos\.js\?v=\d+" defer><\/script>/);
  assert.match(site, /if \(typeof abVistos !== 'undefined'\) abVistos\.abriu\(product\);/);
  assert.match(site, /if \(typeof abVistos !== 'undefined'\) abVistos\.fechou\(\);/);
});

test('fica só no aparelho (nada é enviado), tem Limpar e não infla o ranking da loja', () => {
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|sendBeacon|https?:/);
  assert.match(js, /data-vistos-limpar/);
  assert.match(site, /if\(!trigger\|\|trigger\.closest\('#abVistosPorVoce'\)\)return;/);
});
