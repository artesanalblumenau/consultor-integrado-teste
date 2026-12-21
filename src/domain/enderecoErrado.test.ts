import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Auditoria de 21/12/2026: endereço errado (ex.: /qualquer-coisa) abria a página velha de teste do AI Studio
// ("Testar botão de atendimento AB"). Agora vai para a loja; o chat (…?ab-embed=1) continua abrindo.

const pagina = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const loja = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function abrir(endereco: string): string | null {
  const m = pagina.match(/<script id="ab-endereco-errado">([\s\S]*?)<\/script>/);
  assert.ok(m, 'falta o script ab-endereco-errado no index.html da raiz');
  const url = new URL(endereco, 'https://catalogo.artesanalblumenau.workers.dev');
  let destino: string | null = null;
  vm.runInNewContext(m![1], {
    URLSearchParams,
    location: { pathname: url.pathname, search: url.search, replace: (u: string) => { destino = u; } },
  });
  return destino;
}

test('endereço errado vai para a loja', () => {
  assert.equal(abrir('/qualquer-coisa'), '/');
  assert.equal(abrir('/a/b/c'), '/');
});

test('endereço errado com link de perfume leva o perfume junto', () => {
  assert.equal(abrir('/catalogo?perfume=ABM060'), '/?perfume=ABM060');
});

test('o chat do site continua abrindo (endereço usado pela loja)', () => {
  const src = loja.match(/frame\.src='([^']+)'/);
  assert.ok(src);
  assert.equal(abrir(src![1]), null);
});

test('na raiz não faz nada (nunca fica recarregando sem parar)', () => {
  assert.equal(abrir('/'), null);
});

test('o desvio roda antes de carregar o aplicativo', () => {
  const desvio = pagina.indexOf('ab-endereco-errado');
  assert.ok(desvio > 0 && desvio < pagina.indexOf('/src/main.tsx'));
});
