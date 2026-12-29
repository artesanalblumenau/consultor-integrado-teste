import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano, 29/12/2026: botão "Ver parecidos" na janela do perfume. "Fica tudo como está" e, ao tocar, abre os parecidos,
// com uma explicação curta de que não são 100% iguais.
const ler = (f: string) => fs.readFileSync(new URL('../../public/site/' + f, import.meta.url), 'utf8');
const site = ler('index.html'), js = ler('parecidos.js'), css = ler('parecidos.css');
const ctx: any = {};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(js, ctx);
const { escolher } = ctx.abParecidosRegras;
const todos = JSON.parse(ler('reserva/perfumes.json')).linhas.slice(1).map((r: string[]) => ({
  codigo: r[0], inspiracao: r[2], genero: r[3], familia: r[5], notas: r[6], tem60ml: /s/i.test(r[7]), tem100ml: !!r[10],
  emFalta: /falta/i.test(r[12]), emTestes: /test/i.test(r[12]), emBreve: /breve/i.test(r[12]), emProducao: /produ/i.test(r[12]),
}));

test('nunca mostra o gênero oposto, ele mesmo, mais de 3, repetido nem perfume que não dá para pedir', () => {
  let com = 0;
  for (const p of todos) {
    const r = escolher(p, todos);
    if (r.length) com++;
    assert.ok(r.length <= 3);
    assert.equal(new Set(r.map((x: any) => x.perfume.codigo)).size, r.length);
    for (const { perfume: q, emComum } of r) {
      assert.notEqual(q.codigo, p.codigo);
      assert.ok(q.genero === p.genero || q.genero === 'Unissex', `${p.codigo} (${p.genero}) mostrou ${q.codigo} (${q.genero})`);
      assert.ok(!q.emFalta && !q.emTestes && !q.emBreve && !q.emProducao);
      assert.ok(emComum.length >= 1);
    }
  }
  assert.ok(com / todos.length > 0.9, `só ${com} perfumes têm parecidos`);
});

const f = (codigo: string, notas: string, mais = {}) => ({ codigo, inspiracao: codigo, genero: 'Feminino', familia: 'Floral', tem60ml: true, notas, ...mais });
test('o mais parecido vem primeiro; em falta e sem nota em comum ficam fora', () => {
  const base = f('ABF001', 'As notas de topo são: Pera e Limão. As notas de coração são: Tuberosa e Jasmim. A nota de fundo é: Baunilha.');
  const lista = [base,
    f('ABF002', 'Topo: Pera. Coração: Jasmim. Fundo: Couro, Tabaco.'),
    f('ABF003', 'Topo: Pera e Limão. Coração: Tuberosa e Jasmim. Fundo: Baunilha de Bourbon.'),
    f('ABF004', 'Topo: Pera e Limão. Coração: Tuberosa e Jasmim. Fundo: Baunilha.', { emFalta: true }),
    f('ABF005', 'Topo: Menta. Coração: Cravo. Fundo: Couro.')];
  const r = escolher(base, lista);
  assert.deepEqual([...r.map((x: any) => x.perfume.codigo)], ['ABF003', 'ABF002']);
  assert.ok(r[0].emComum.includes('Baunilha'), 'mostra o nome que os dois têm');
});

test('duas escritas da mesma nota ("Jasmim" e "Jasmim Sambac") contam como uma só: sozinhas não fazem um parecido', () => {
  const base = f('ABF001', 'Topo: Jasmim e Pera.');
  assert.equal(escolher(base, [base, f('ABF002', 'Topo: Jasmim, Jasmim Sambac e Couro.')]).length, 0);
});

test('a resposta fica guardada (o card pergunta duas vezes) e não se mistura com a de outra lista', () => {
  const lista = [...todos];
  assert.equal(escolher(lista[0], lista), escolher(lista[0], lista));
  assert.equal(escolher(lista[0], [lista[0]]).length, 0);
  assert.ok(escolher(lista[0], lista).length > 0);
});

test('"Pimenta Rosa" não conta como rosa', () => {
  const base = f('ABF001', 'Topo: Rosa e Pera.');
  assert.equal(escolher(base, [base, f('ABF002', 'Topo: Pimenta Rosa e Pera.')]).length, 0);
});

test('a janela não cresce: o botão fica solto na linha das notas e a lista nasce escondida', () => {
  assert.match(css, /\.abp2-botao\{position:absolute;/);
  assert.match(js, /tela\.hidden = true;/);
  assert.match(js, /botao\.hidden = !achados\.length;/);
});

test('explica que são parecidos, não iguais, e tem o Voltar', () => {
  assert.match(js, /São parecidos, não iguais/);
  assert.match(js, /família olfativa e pelas notas em comum/);
  assert.match(js, /talvez goste destes também/);
  assert.match(js, /‹ Voltar/);
});

test('a página liga os arquivos, e a janela funciona mesmo sem eles', () => {
  assert.match(site, /<link rel="stylesheet" href="\/site\/parecidos\.css\?v=\d+"/);
  assert.match(site, /<script src="\/site\/parecidos\.js\?v=\d+" defer><\/script>/);
  assert.match(site, /if \(typeof abParecidos !== 'undefined'\) abParecidos\.abriu\(product, trigger\);/);
  assert.match(site, /if \(typeof abParecidos !== 'undefined'\) abParecidos\.fechou\(\);/);
});

// Luciano, 29/12 15h57: dentro da janela "ficou muito escondido"; o botão fica também na frente, ao lado do Compartilhar.
test('o card tem o "Ver parecidos" na frente: ao lado do Compartilhar e, no celular, embaixo da foto (só um aparece)', () => {
  const foto = site.indexOf("abParecidos.botaoDoCard(p, 'foto')"), linha = site.indexOf("abParecidos.botaoDoCard(p, 'linha')");
  assert.ok(site.indexOf('Clique para ampliar</span>') < foto && foto < site.indexOf('class="catalog-share-link') && site.indexOf('class="catalog-share-link') < linha);
  assert.match(css, /\n\.abp2-na-foto\{display:none\}/);
  assert.match(css, /@media \(max-width:639px\)\{\s*\.abp2-na-linha\{display:none\}\s*\.abp2-na-foto\{display:block/);
  assert.match(js, /return tem \? '<button[^']*catalog-similar-link/, 'sem parecido, sem botão');
});

test('aberto pelo card, o Voltar volta para a loja; escolher é rápido (o card pergunta por 12 de uma vez)', () => {
  assert.match(js, /if \(veioDoCard\) document\.getElementById\('closePerfumeImageModal'\)\.click\(\);/);
  const lista = [...todos]; // lista nova: nenhuma resposta guardada, a conta é feita de verdade
  const antes = performance.now();
  for (const p of lista) escolher(p, lista);
  const cada = (performance.now() - antes) / todos.length;
  assert.ok(cada < 8, `${cada.toFixed(1)} ms por perfume`);
});
