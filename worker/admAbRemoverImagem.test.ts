import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 08h25: "colocar uma opção de remoção de imagens" e "procurar a imagem; algumas não vou saber o nome" → ADM AB, menu 10.
const raiz = new URL('../', import.meta.url);
const gs = fs.readFileSync(new URL('administrativo/adm-ab.gs', raiz), 'utf8');
const pagina = fs.readFileSync(new URL('public/site/index.html', raiz), 'utf8');
const P = 'public/site/', REG = 'administrativo/fotos-removidas.json';
const disco = fs.readdirSync(new URL('public/site', raiz), { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => `${f.parentPath}/${f.name}`.replace(/\\/g, '/').replace(/^.*public\/site\//, P));
// Fotos usadas nos casos: entram mesmo que um dia o Luciano tire do site de verdade (o teste não pode depender disso).
const LIVRE = P + 'imagens/femininos/ABF099_Nerolia_Vetiver.png'; // número vago: nenhum perfume usa
const EM_USO = P + 'imagens/femininos/ABF070_Very_Good_Girl.webp';
const SEMPRE = [LIVRE, EM_USO, P + 'imagens/unissex/Santal 33.webp', P + 'imagens/masculinos/Himalaya.webp', P + 'banners/1.webp', P + 'banners/1-mobile.webp'];

const linha = (c: string, i: string, g: string) => [c, '', i, g];
const BASE = [linha('ABF070', 'Very Good Girl', 'Feminino'), linha('ABU023', 'Santal 33', 'Unissex'), linha('ABM090', 'Himalaya', 'Masculino')];
const cheia = (extra: string[][] = []) => [...BASE, ...extra, ...Array.from({ length: 60 }, (_, i) => linha('ABF' + (600 + i), 'Outro ' + i, 'Feminino'))];

/** GitHub de mentira que guarda a árvore de verdade: dá para remover, voltar e conferir o resultado. */
function abrir(linhas = cheia(), opcoes: { qtd?: string; tirar?: (p: string) => boolean; recusa?: boolean } = {}) {
  const arvore = new Map<string, { sha: string; texto?: string }>();
  for (const p of [...disco, ...SEMPRE]) if (!opcoes.tirar?.(p)) arvore.set(p, { sha: 'sha:' + p });
  arvore.set('worker/index.ts', { sha: 'codigo' });
  arvore.set(REG, { sha: 'reg', texto: '{"removidas":[]}' });
  const gravou: { metodo: string; caminho: string; dados: any }[] = [], historico: string[][] = [];
  let pendente: any = null;
  const ctx: Record<string, any> = {
    SpreadsheetApp: { openById: () => ({ getSheetById: () => ({ getDataRange: () => ({ getDisplayValues: () => [['Código', 'Casa', 'Inspiração', 'Gênero'], ...linhas] }) }) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => opcoes.qtd ?? null }) },
    UrlFetchApp: { fetch: () => ({ getContentText: () => pagina }) },
    Utilities: { formatDate: () => '24/12/2026 09:00', base64Decode: (t: string) => Buffer.from(t, 'base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString('utf8') }) },
    __gh: (metodo: string, caminho: string, dados: any) => {
      if (metodo !== 'GET') gravou.push({ metodo, caminho, dados });
      if (caminho.startsWith('/git/trees/')) return { tree: [...arvore].map(([path, v]) => ({ path, type: 'blob', sha: v.sha, size: 2048 })), truncated: false };
      if (caminho.startsWith('/contents/' + REG)) return { content: Buffer.from(arvore.get(REG)!.texto!).toString('base64') };
      if (caminho.startsWith('/git/ref/heads/')) { assert.equal(caminho, '/git/ref/heads/consultor-integrado-teste'); return { object: { sha: 'topo' } }; }
      if (metodo === 'GET' && caminho === '/git/commits/topo') return { sha: 'topo', tree: { sha: 'arvore-topo' } };
      if (caminho.startsWith('/git/blobs/')) return { content: 'QUJD\n' };
      if (caminho === '/git/trees') { pendente = dados.tree; return { sha: 'nova' }; }
      if (caminho === '/git/commits') return { sha: 'commit' };
      if (metodo === 'PATCH') {
        if (opcoes.recusa) throw new Error('GitHub: o GitHub recusou');
        for (const m of pendente) if (m.sha === null) arvore.delete(m.path); else arvore.set(m.path, { sha: m.sha ?? 'reg2', texto: m.content });
        return {};
      }
      throw new Error('pedido inesperado ' + metodo + ' ' + caminho);
    },
    __hist: (...a: string[]) => historico.push(a),
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_ = function (m, c, d) { return __gh(m, c, d); }; historico_ = function (a, b, c) { __hist(a, b, c); };', ctx);
  return { ctx, arvore, gravou, historico, item: (p: string) => ctx.listarImagens().itens.find((x: any) => x.caminho === p) };
}

test('menu 10 existe e tem descrição', () => {
  assert.match(gs, /addItem\('10\. Ver e remover imagens', 'verImagens'\)/);
  assert.match(gs, /\['Ver e remover imagens', 'Menu 10:/);
});

test('lista: diz qual foto está em uso (código e nome) e qual está sem uso; só mostra as pastas de imagem', () => {
  const g = abrir();
  const itens = g.ctx.listarImagens().itens as any[];
  assert.ok(itens.length > 100);
  assert.ok(itens.every((x) => /^public\/site\/(banners|imagens\/(masculinos|femininos|unissex|velas|temas\/livre))\/[^/]+$/.test(x.caminho)));
  assert.equal(g.item(EM_USO).nome, 'ABF070 - Very Good Girl');
  assert.equal(g.item(EM_USO).pode, false);
  assert.equal(g.item(P + 'imagens/unissex/Santal 33.webp').pode, false, 'achada pelo nome');
  assert.equal(g.item(P + 'imagens/masculinos/Himalaya.webp').pode, false, 'fora da lista fixa');
  assert.equal(g.item(LIVRE).pode, true);
  assert.equal(g.item(LIVRE).codigos, 'ABF099', 'dá para procurar pelo código antigo');
  assert.match(g.item(P + 'banners/1-mobile.webp').nome, /Banner 1 \(celular\)/);
});

test('remover: sai só aquela foto, fica no registro, e "Voltar ao site" devolve igual', () => {
  const g = abrir();
  const antes = new Map(g.arvore);
  g.ctx.removerImagem(LIVRE, 'sha:' + LIVRE);
  assert.equal(g.arvore.has(LIVRE), false);
  assert.equal(g.arvore.size, antes.size - 1);
  assert.deepEqual(g.gravou.map((x) => x.metodo + ' ' + x.caminho), ['POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/consultor-integrado-teste']);
  assert.equal(g.gravou[0].dados.base_tree, 'arvore-topo');
  assert.deepEqual(Array.from(g.gravou[1].dados.parents), ['topo']);
  assert.equal(g.gravou[2].dados.force, false);
  const reg = JSON.parse(g.arvore.get(REG)!.texto!).removidas;
  assert.deepEqual([reg.length, reg[0].caminho, reg[0].sha], [1, LIVRE, 'sha:' + LIVRE]);
  assert.equal(g.ctx.listarImagens().removidas.length, 1);
  assert.equal(g.ctx.fotoRemovida(LIVRE), 'data:image/png;base64,QUJD');
  g.ctx.voltarImagem(LIVRE);
  assert.equal(g.arvore.get(LIVRE)!.sha, 'sha:' + LIVRE);
  assert.equal(g.arvore.size, antes.size);
  assert.equal(g.ctx.listarImagens().removidas.length, 0);
  assert.deepEqual(g.historico.map((h) => h[1]), ['Removida', 'De volta']);
});

test('não remove: foto em uso (mesmo que a janela diga outra coisa), foto trocada, código do site, último banner', () => {
  const casos: [ReturnType<typeof abrir>, string, string, RegExp][] = [
    [abrir(), EM_USO, 'sha:' + EM_USO, /tire primeiro o perfume da PEFUMES/],
    [abrir(), LIVRE, 'outra', /mudou enquanto/],
    [abrir(), P + 'index.html', 'x', /Trava/],
    [abrir(), 'worker/index.ts', 'codigo', /Trava/],
    [abrir(), P + 'imagens/informacoes/icone-frascos.webp', 'x', /Trava/],
    [abrir(cheia(), { tirar: (p) => p.includes('/banners/') && !p.endsWith('/1.webp') }), P + 'banners/1.webp', 'sha:' + P + 'banners/1.webp', /último banner/],
  ];
  for (const [g, caminho, sha, erro] of casos) {
    assert.throws(() => g.ctx.removerImagem(caminho, sha), erro);
    assert.equal(g.gravou.length, 0, caminho);
  }
});

test('planilha vazia, cortada ou que encolheu: não mostra nada como "sem uso" e não remove', () => {
  for (const g of [abrir(BASE), abrir([]), abrir(cheia(), { qtd: '197' })]) {
    assert.throws(() => g.ctx.listarImagens(), /Por segurança/);
    assert.throws(() => g.ctx.removerImagem(LIVRE, 'sha:' + LIVRE), /Por segurança/);
    assert.equal(g.gravou.length, 0);
  }
});

test('voltar: só o que este menu tirou, e nunca por cima de uma foto nova', () => {
  const g = abrir();
  assert.throws(() => g.ctx.voltarImagem(LIVRE), /não está na lista/);
  g.ctx.removerImagem(LIVRE, 'sha:' + LIVRE);
  g.arvore.set(LIVRE, { sha: 'foto-nova' });
  assert.throws(() => g.ctx.voltarImagem(LIVRE), /Já existe uma imagem/);
  assert.equal(g.arvore.get(LIVRE)!.sha, 'foto-nova');
  assert.equal(g.ctx.fotoRemovida(EM_USO), '');
});

test('site mudou no meio: o GitHub recusa, nada muda e não anota como feito', () => {
  const g = abrir(cheia(), { recusa: true });
  assert.throws(() => g.ctx.removerImagem(LIVRE, 'sha:' + LIVRE), /recusou/);
  assert.equal(g.arvore.has(LIVRE), true);
  assert.equal(g.historico.length, 0);
});

test('janelinha: pede confirmação antes de remover e o texto da foto nunca vira código na página', () => {
  const tela = gs.slice(gs.indexOf('const TELA_IMAGENS'), gs.indexOf('</html>`', gs.indexOf('const TELA_IMAGENS')));
  assert.equal((tela.match(/\.removerImagem\(/g) || []).length, 1);
  assert.match(tela, /\$\('sim'\)\.addEventListener\('click',function\(\)\{[^]*?\.removerImagem\(/);
  assert.doesNotMatch(tela, /innerHTML/);
});
