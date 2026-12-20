import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 20/12/2026: abriu o carrinho logo que a página carregou e ficou
// "Correios/transportadora (consultar taxa)", sem o botão "Calcular frete".
// A resposta "frete ligado" do servidor chegou depois e o carrinho não se corrigia.
// Agora, quando a resposta chega, o carrinho troca sozinho para "(calcular frete)".

const site = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function scriptPorId(id: string) {
  const i = site.indexOf(`<script id="${id}">`);
  assert.ok(i >= 0, `script ${id} não encontrado`);
  return site.slice(site.indexOf('>', i) + 1, site.indexOf('</script>', i));
}

test('frete: quando o servidor responde, a página avisa (evento ab-frete-status) depois de ligar o frete', async () => {
  const eventos: { nome: string; ligado: unknown }[] = [];
  const ctx: Record<string, unknown> = {
    location: { search: '' },
    URLSearchParams,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ ativo: true, frascos: [1, 2, 3] }) }),
    Event: class { type: string; constructor(t: string) { this.type = t; } },
    Math,
  };
  ctx.window = ctx;
  ctx.dispatchEvent = (e: { type: string }) => { eventos.push({ nome: e.type, ligado: ctx.abFreteLigado }); return true; };
  vm.createContext(ctx);
  vm.runInContext(scriptPorId('ab-frete-script'), ctx);
  assert.equal(ctx.abFreteLigado, false, 'antes da resposta: desligado');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(ctx.abFreteLigado, true);
  assert.deepEqual(eventos, [{ nome: 'ab-frete-status', ligado: true }], 'avisa uma vez, já com o frete ligado');
});

test('frete: servidor fora do ar também avisa (o carrinho fica como está, desligado)', async () => {
  const eventos: string[] = [];
  const ctx: Record<string, unknown> = {
    location: { search: '' },
    URLSearchParams,
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    fetch: () => Promise.reject(new Error('fora')),
    Event: class { type: string; constructor(t: string) { this.type = t; } },
    Math,
  };
  ctx.window = ctx;
  ctx.dispatchEvent = (e: { type: string }) => { eventos.push(e.type); return true; };
  vm.createContext(ctx);
  vm.runInContext(scriptPorId('ab-frete-script'), ctx);
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(ctx.abFreteLigado, false);
  assert.deepEqual(eventos, ['ab-frete-status']);
});

test('carrinho: ao receber o aviso, troca a opção dos Correios e redesenha o frete (mesmo já aberto)', () => {
  assert.match(site, /function ajustarOpcaoCorreios\(\)\{/);
  // o open() continua usando a mesma regra
  assert.match(site, /function open\(\)\{\s*ajustarOpcaoCorreios\(\);/);
  // o aviso ajusta a opção e, com o carrinho aberto, redesenha o quadro do frete
  assert.match(site, /window\.addEventListener\('ab-frete-status',\(\)=>\{ ajustarOpcaoCorreios\(\); if\(!overlay\.hidden\) atualizarFrete\(\); \}\);/);
});

test('carrinho: a troca de texto da opção é a mesma de antes (calcular frete / consultar taxa)', () => {
  const ini = site.indexOf('function ajustarOpcaoCorreios(){');
  const trecho = site.slice(ini, site.indexOf('\n', ini));
  assert.match(trecho, /'Correios\/transportadora \(calcular frete\)':'Correios\/transportadora \(consultar taxa\)'/);
  assert.match(trecho, /if\(sel\) envioNode\.value=v;/, 'quem já tinha escolhido Correios continua com Correios');
});
