import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Luciano 01/01/2027: entrava uma vez no site pelo Edge e a aba VISITAS ganhava duas. O Edge e o Chrome abrem a página
// escondida enquanto a pessoa digita o endereço; essa não é visita enquanto não aparece na tela.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const inicio = html.indexOf("var conta=()=>window.abRegistrarEvento('visita','');");
const trecho = html.slice(inicio, html.indexOf('})();', inicio));

function abrir(prerendering?: boolean) {
  const visitas: string[] = [], ouvintes: Record<string, () => void> = {};
  const ctx: any = { document: { prerendering, addEventListener: (n: string, f: () => void) => { ouvintes[n] = f; } }, abRegistrarEvento: (t: string) => visitas.push(t) };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(trecho, ctx);
  return { visitas, ouvintes };
}

test('página aberta adiantada não conta; conta uma vez só quando aparece', () => {
  assert.ok(inicio > 0);
  const p = abrir(true);
  assert.deepEqual(p.visitas, []);
  p.ouvintes.prerenderingchange();
  assert.deepEqual(p.visitas, ['visita']);
});

test('entrada normal (e navegador que não tem isso, como o Firefox) conta na hora, uma vez', () => {
  assert.deepEqual(abrir(false).visitas, ['visita']);
  assert.deepEqual(abrir(undefined).visitas, ['visita']);
  assert.equal(html.split("abRegistrarEvento('visita','')").length, 2, 'um lugar só conta visita');
});
