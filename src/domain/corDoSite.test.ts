// Cor atual do site (Luciano 22/12/2026 20h35): a célula B3 da aba Temas troca o preto do site quando não tem tema no ar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (f: string) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const html = ler('public/site/index.html');
const GS = ler('mensagens-do-site/mensagens-do-site.gs');
const bloco = (id: string) => { const a = `<script id="${id}">`, i = html.indexOf(a); assert.ok(i > 0, id); return html.slice(i + a.length, html.indexOf('</script>', i)); };

function pagina(guardado: any = null) {
  const v: any = guardado ? { abTemasPlanilha: JSON.stringify(guardado) } : {};
  return { v, localStorage: { getItem: (k: string) => v[k] ?? null, setItem: (k: string, x: string) => { v[k] = x; }, removeItem: (k: string) => { delete v[k]; } } } as any;
}
// Roda o motor e o bloco da cor; devolve a cor antes de a planilha responder e a final.
async function abrir(dados: any, { link = '', guardado = null as any } = {}) {
  const janela = pagina(guardado);
  janela.location = { search: link };
  const classes = new Set<string>(), estilos: any = {};
  const document = {
    body: { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } },
    head: { appendChild: (e: any) => { estilos[e.id] = e; } },
    createElement: () => ({}), getElementById: (id: string) => estilos[id] || null, addEventListener() {},
  };
  const ctx: any = { window: janela, document, URLSearchParams, setTimeout, clearTimeout, Date, JSON, Array, String,
    fetch: async () => { if (!dados) throw new Error('fora'); return { ok: true, json: async () => dados }; } };
  vm.createContext(ctx);
  vm.runInContext(bloco('ab-temas-motor'), ctx);
  vm.runInContext(bloco('ab-cor-do-site'), ctx);
  const ler = () => (classes.has('ab-cor-on') ? String(estilos['ab-cor-do-site-estilo'].textContent) : '');
  const antes = ler();
  await new Promise<void>((ok) => janela.abTemas.quandoDecidir(ok));
  return { antes, fim: ler(), temas: janela.abTemas };
}
const linha = (tema: string, inicio = '', fim = '') => ({ tema, inicio, fim, situacao: 'ATIVO' });
const dados = (cor: string, temas = [linha('Natal')], controle = 'AUTOMÁTICO') => ({ temaControle: controle, temas, corDoSite: cor, temaLivreCor: cor });

test('sem tema no ar, a cor da B3 vale sozinha, sem data nenhuma', async () => {
  const p = await abrir(dados('Azul petróleo'));
  assert.match(p.fim, /hsla\(195,/);
  assert.match((await abrir(dados('Vinho', [linha('Natal')], 'DESLIGADO'))).fim, /hsla\(336,/);
});

test('Preto, em branco ou cor desconhecida = o site de sempre, sem mexer em nada', async () => {
  for (const c of ['Preto', '', 'Cor que não existe']) assert.equal((await abrir(dados(c))).fim, '', c);
});

test('com tema no ar (Natal, Páscoa...) a cor sai e o tema fica como é', async () => {
  const p = await abrir(dados('Vinho', [linha('Natal', '01/01/2020', '31/12/2090')]));
  assert.equal(p.temas.ligado('natal'), true);
  assert.equal(p.fim, '');
});

test('script antigo na planilha (só temaLivreCor) não muda a cor do site', async () => {
  assert.equal((await abrir({ temaControle: 'AUTOMÁTICO', temas: [linha('Natal')], temaLivreCor: 'Vinho' })).fim, '');
});

test('quem já visitou vê a cor na hora; se a planilha mudou, corrige', async () => {
  const p = await abrir(dados('Preto'), { guardado: dados('Vinho') });
  assert.match(p.antes, /hsla\(336,/);
  assert.equal(p.fim, '');
  assert.match((await abrir(null, { guardado: dados('Verde') })).fim, /hsla\(152,/, 'planilha fora do ar: vale a última lida');
  assert.equal((await abrir(null)).fim, '');
});

test('?cor=petroleo mostra a cor sem mexer na planilha, mesmo com o Natal no ar', async () => {
  const natal = dados('Preto', [linha('Natal', '01/01/2020', '31/12/2090')]);
  for (const c of ['petroleo', 'azul-petroleo']) {
    const p = await abrir(natal, { link: `?cor=${c}` });
    assert.match(p.fim, /hsla\(195,/);
    assert.equal(p.temas.ligado('natal'), false);
  }
});

test('Tema livre usa a mesma cor', async () => {
  const p = await abrir(dados('Azul petróleo', [linha('Tema livre', '01/01/2020', '31/12/2090')]));
  assert.equal(p.temas.corLivre(), 'azul-petroleo');
  assert.equal(p.fim, '', 'quem pinta é o bloco do Tema livre');
});

test('as cores da listinha da planilha são as do site, com Preto primeiro', async () => {
  const ctx: any = {};
  vm.runInNewContext(`${GS.match(/const CORES_LIVRE = [^;]+;/)![0]}; saida = CORES_LIVRE;`, ctx);
  const nomes: string[] = [...ctx.saida];
  assert.equal(nomes[0], 'Preto');
  const { temas } = await abrir(dados('Preto'));
  assert.deepEqual(nomes.map((n) => temas.nomeDaCor(n)).sort(), [...temas.cores()].sort());
  assert.match(GS, /resposta\.corDoSite = temasDaAba\.corLivre;/);
});
