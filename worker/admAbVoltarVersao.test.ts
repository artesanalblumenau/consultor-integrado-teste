import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 24/12 (tarefa 152): voltar para uma versão boa pela ADM AB, menu 11, sem entrar na Cloudflare.
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const SITE = 'consultor-integrado-teste', BOM = 'backup-seguranca-ok-20261223-1800';
const FOTO = 'public/site/imagens/femininos/ABF999.webp', FOTO_VELHA = 'public/site/imagens/femininos/ABF500.webp', BANNER = 'public/site/banners/1.webp';
type Arvore = Record<string, string>;
const base = (o: Arvore = {}): Arvore => ({
  'wrangler.jsonc': '{ "name": "catalogo" }', 'src/domain/realCatalog.ts': 'AKfycbwbLE6x', 'public/site/index.html': 'pagina boa', 'worker/index.ts': 'w',
  '.github/workflows/a.yml': 'rotina velha', 'administrativo/adm-ab.gs': 'adm velho', 'CLAUDE.md': 'memoria velha', [BANNER]: 'banner velho', [FOTO_VELHA]: 'foto', ...o,
});
const hoje = (): Arvore => {
  const a = base({ 'public/site/index.html': 'pagina ruim', 'src/novo.ts': 'novo', '.github/workflows/a.yml': 'rotina nova', 'administrativo/adm-ab.gs': 'adm novo', 'CLAUDE.md': 'memoria nova', [BANNER]: 'banner novo', [FOTO]: 'foto nova' });
  delete a[FOTO_VELHA];
  return a;
};

/** GitHub de mentira com commits, branches e árvores de verdade. O "sha" de um arquivo é o próprio conteúdo. */
function abrir(o: { backup?: Arvore; nome?: string; recusa?: boolean; extras?: string[] } = {}) {
  const nome = o.nome ?? BOM;
  const commits: Record<string, { arvore: Arvore; msg: string; pai?: string }> = { bom: { arvore: o.backup ?? base(), msg: 'BACKUP DE SEGURANCA OK - x' }, meio: { arvore: hoje(), msg: 'Mudou a pagina\n\ndetalhe', pai: 'bom' }, topo: { arvore: hoje(), msg: 'Imagem pela ADM AB (Luciano): ABF999 (nova)', pai: 'meio' } };
  const refs: Record<string, string> = { [SITE]: 'topo', [nome]: 'bom' };
  for (const e of o.extras ?? []) refs[e] = 'bom';
  const gravou: string[] = [], historico: string[][] = [];
  let pendente: any, n = 0;
  const ctx: Record<string, any> = {
    Utilities: { formatDate: (d: Date, _f: string, p: string) => (p === 'yyyyMMdd-HHmm' ? '20261224-1100' : '24/12/2026 10:00'), base64Decode: (t: string) => Buffer.from(t, 'base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString('utf8') }) },
    __hist: (...a: string[]) => historico.push(a),
    __gh: (metodo: string, c: string, d: any) => {
      if (metodo !== 'GET') gravou.push(metodo + ' ' + c);
      let m;
      if ((m = c.match(/^\/git\/matching-refs\/heads\/(.+)\?/))) return Object.keys(refs).filter((r) => r.startsWith(m![1])).sort().map((r) => ({ ref: 'refs/heads/' + r, object: { sha: refs[r] } }));
      if ((m = c.match(/^\/git\/ref\/heads\/(.+)/))) { assert.ok(refs[m[1]], c); return { object: { sha: refs[m[1]] } }; }
      if ((m = c.match(/^\/git\/trees\/(.+)\?/))) return { sha: 'arvore:' + m[1], tree: Object.entries(commits[m[1]].arvore).map(([path, sha]) => ({ path, sha, mode: '100644', type: 'blob' })).concat([{ path: 'src', sha: 'x', mode: '040000', type: 'tree' }]) };
      if ((m = c.match(/^\/git\/blobs\/(.+)/))) return { content: Buffer.from(m[1]).toString('base64') };
      if (c.startsWith('/commits?sha=')) { const l = []; for (let s: string | undefined = c.match(/sha=(\w+)/)![1]; s; s = commits[s].pai) l.push({ sha: s, commit: { message: commits[s].msg, committer: { date: '2026-12-24T10:00:00Z' } } }); return l; }
      if (c === '/git/refs') { assert.ok(!refs[d.ref.slice(11)]); refs[d.ref.slice(11)] = d.sha; return {}; }
      if (c === '/git/trees') { const a = { ...commits[d.base_tree.slice(7)].arvore }; for (const x of d.tree) if (x.sha === null) delete a[x.path]; else a[x.path] = x.sha; pendente = a; return { sha: 'nova' }; }
      if (c === '/git/commits') { const s = 'novo' + ++n; commits[s] = { arvore: pendente, msg: d.message, pai: d.parents[0] }; return { sha: s }; }
      if (metodo === 'PATCH') { assert.equal(c, '/git/refs/heads/' + SITE); assert.equal(d.force, false); if (o.recusa) throw new Error('GitHub: o GitHub recusou'); refs[SITE] = d.sha; return {}; }
      throw new Error('pedido inesperado ' + metodo + ' ' + c);
    },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_ = function (m, c, d) { return __gh(m, c, d); }; historico_ = function (a, b, c) { __hist(a, b, c); };', ctx);
  return { ctx, refs, commits, gravou, historico, noAr: () => commits[refs[SITE]].arvore };
}

test('menu 11: lista só backups que ainda funcionam, do mais novo para o mais velho, e marca o que está no ar', () => {
  assert.match(gs, /addItem\('11\. Voltar o site para uma versão boa', 'voltarSite'\)/);
  const g = abrir({ extras: ['backup-seguranca-ok-20261218-2308', 'backup-seguranca-ok-20261219-0925', 'backup-seguranca-ok-20261220-1736', 'backup-antes-voltar-20261224-0800', 'backup-antes-tema-pais-20261222', 'backup-seguranca-ok-ate-20261224'] });
  g.refs['backup-seguranca-ok-20261224-0921'] = 'topo';
  const l = g.ctx.listarVersoes();
  assert.deepEqual(Array.from(l, (x: any) => x.nome), ['backup-seguranca-ok-20261224-0921', 'backup-antes-voltar-20261224-0800', BOM, 'backup-seguranca-ok-20261220-1736']);
  assert.deepEqual([l[0].noAr, l[1].desfazer, l[2].noAr, l[2].quando], [true, true, false, '23/12/2026 às 18h00']);
  assert.equal(g.gravou.length, 0);
});

test('conferir só lê e mostra o que será desfeito', () => {
  const g = abrir(), d = g.ctx.conferirVersao(BOM);
  assert.equal(d.desfaz.length, 2);
  assert.match(d.desfaz[1], /Mudou a pagina$/);
  assert.deepEqual([d.igual, d.topo, g.gravou.length], [false, 'topo', 0]);
});

test('voltar: o site fica igual ao backup, as fotos e a ADM AB ficam as de hoje, e a versão de antes fica guardada', () => {
  const g = abrir();
  g.ctx.voltarParaVersao(BOM, 'topo', true);
  const a = g.noAr();
  assert.equal(a['public/site/index.html'], 'pagina boa');
  assert.equal('src/novo.ts' in a, false, 'arquivo criado depois do backup sai');
  assert.deepEqual([a[FOTO], a[BANNER], FOTO_VELHA in a], ['foto nova', 'banner novo', false]);
  assert.deepEqual([a['.github/workflows/a.yml'], a['administrativo/adm-ab.gs'], a['CLAUDE.md']], ['rotina nova', 'adm novo', 'memoria nova']);
  assert.equal(g.refs['backup-antes-voltar-20261224-1100'], 'topo');
  assert.equal(g.refs[BOM], 'bom', 'o backup não é mexido');
  assert.equal(g.commits[g.refs[SITE]].pai, 'topo', 'histórico inteiro');
  assert.deepEqual(g.gravou, ['POST /git/refs', 'POST /git/trees', 'POST /git/commits', 'PATCH /git/refs/heads/' + SITE], 'guarda a versão de agora antes de tudo');
  assert.equal(g.historico[0][1], 'Feito');
  assert.equal(g.ctx.conferirVersao(BOM).igual, true);
});

test('voltar com as fotos daquele dia, e depois desfazer: fica exatamente como estava', () => {
  const g = abrir();
  g.ctx.voltarParaVersao(BOM, 'topo', false);
  assert.deepEqual([g.noAr()[BANNER], FOTO in g.noAr(), g.noAr()[FOTO_VELHA]], ['banner velho', false, 'foto']);
  const guardada = 'backup-antes-voltar-20261224-1100';
  g.refs['backup-antes-voltar-20261224-1059'] = g.refs[guardada]; delete g.refs[guardada]; // o relógio de mentira não anda
  g.ctx.voltarParaVersao('backup-antes-voltar-20261224-1059', g.refs[SITE], false);
  assert.deepEqual(g.noAr(), hoje());
});

test('não volta: site mudou, já está igual, nome estranho, backup de antes da mudança do site', () => {
  const nada = (g: ReturnType<typeof abrir>, f: () => void, erro: RegExp) => { assert.throws(f, erro); assert.equal(g.gravou.length, 0); assert.equal(g.refs[SITE], 'topo'); };
  let g = abrir(); nada(g, () => g.ctx.voltarParaVersao(BOM, 'outro', true), /mudou enquanto/);
  g = abrir({ backup: hoje() }); nada(g, () => g.ctx.voltarParaVersao(BOM, 'topo', true), /já está igual/);
  for (const n of ['main', SITE, 'backup-seguranca-ok-20261218-2308', 'backup-antes-tema-pais-20261222', '']) { g = abrir(); nada(g, () => g.ctx.voltarParaVersao(n, 'topo', true), /não pode ser usado/); }
  for (const ruim of <Arvore[]>[{ 'wrangler.jsonc': '{ "name": "consultor-integrado-teste" }' }, { 'src/domain/realCatalog.ts': 'AKfycbxBbW' }]) { g = abrir({ backup: base(ruim) }); nada(g, () => g.ctx.voltarParaVersao(BOM, 'topo', true), /não funciona mais/); }
  const semPagina = base(); delete semPagina['public/site/index.html'];
  g = abrir({ backup: semPagina }); nada(g, () => g.ctx.voltarParaVersao(BOM, 'topo', true), /não funciona mais/);
});

test('GitHub recusou no fim: o site não muda e não anota como feito', () => {
  const g = abrir({ recusa: true });
  assert.throws(() => g.ctx.voltarParaVersao(BOM, 'topo', true), /recusou/);
  assert.equal(g.refs[SITE], 'topo');
  assert.equal(g.historico.length, 0);
});

test('janelinha: só volta depois do "Sim" e texto nunca vira código', () => {
  const tela = gs.slice(gs.indexOf('const TELA_VOLTAR'), gs.indexOf('</html>`', gs.indexOf('const TELA_VOLTAR')));
  assert.equal((tela.match(/\.voltarParaVersao\(/g) || []).length, 1);
  assert.match(tela, /\$\('sim'\)\.addEventListener\('click',function\(\)\{[^]*?\.voltarParaVersao\(/);
  assert.doesNotMatch(tela, /innerHTML/);
});
