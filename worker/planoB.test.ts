import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import worker from './index.ts';
import { desenharFrasco } from './frasco.ts';
import { buildHavePerfumeByNameReply } from '../server/geminiService.ts';
import { corPrincipal } from '../src/domain/corDoFrasco.ts';
import { lerReserva } from '../src/domain/listaReserva.ts';
import { parseSheetRowsToCatalog } from '../src/domain/realCatalog.ts';
import { buscaPeloNome, codigosDaBusca, CORES_DAS_FOTOS, corDoRotulo, CORES_ROTULO, esconderNomes, linhasSemNome, prepararPaginaDaVitrine, produtoSemNome, RODAPE_PLANO_B } from '../src/domain/vitrineAb.ts';

// Plano B (Luciano 01/01/2027, tarefa 167): "vai sair a foto do original e não vai mostrar mais nada escrito com o nome
// da marca ou o nome do perfume, mas na busca aparece". Nasce desligado.
const ler = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const LINHAS: string[][] = JSON.parse(ler('../public/site/reserva/perfumes.json')).linhas;
const PAGINA = ler('../public/site/index.html'), GS = ler('../administrativo/adm-ab.gs');
const PRODUTOS = parseSheetRowsToCatalog(LINHAS, { byCode: {}, unisexByName: {} } as never).products;
const liso = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const NOMES = [...new Set(LINHAS.slice(1).flatMap((l) => [liso(l[1].trim()), liso(l[2].trim())]))].filter((n) => n.length > 3);
const sobrou = (t: string) => NOMES.filter((n) => new RegExp(`(?<![a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(liso(t)));

test('nasce desligado, e a lista completa nunca é gravada no git como se fosse do servidor', () => {
  assert.equal(typeof JSON.parse(ler('../administrativo/vitrine.json')).frascoAB, 'boolean');
  assert.equal(ler('../server/reservaPrivada.json').trim(), 'null');
  assert.match(PAGINA, /ligado: \/\*ab-vitrine-chave\*\/false/);
  assert.equal(prepararPaginaDaVitrine(PAGINA, false), PAGINA);
});

test('lista do plano B: todos os códigos, sem nenhum nome, com a cor do rótulo decidida', () => {
  const s = linhasSemNome(LINHAS), cor = s[0].indexOf('Cor do rótulo');
  assert.deepEqual(s.slice(1).map((l) => l[0]), LINHAS.slice(1).filter((l) => !/^n[aã]o$/i.test(l[13]?.trim() ?? '') && l[0].trim()).map((l) => l[0].trim()));
  assert.deepEqual(sobrou(JSON.stringify(s)), []);
  assert.ok(s.slice(1).every((l) => l[cor] in CORES_ROTULO || /^[0-9a-f]{6}$/.test(l[cor])));
  assert.ok(lerReserva({ linhas: s }), 'serve para o gerador');
  const comCor = LINHAS.slice(0, 2).map((l, i) => [...l, i ? 'Azul Petróleo' : 'Cor do rótulo']);
  assert.equal(linhasSemNome(comCor)[1].at(-1), 'azul-petroleo');
  assert.equal(corDoRotulo('cor que não existe', 'Cítrico Aromático'), 'dourado');
});

test('busca pelo nome continua: os mesmos perfumes que a loja acha hoje', () => {
  const norm = (v: string) => liso(v).replace(/[^a-z0-9\s]/g, '');
  for (const q of ['good gir', 'Lancôme', 'sauvag', 'ANGE', '212', 'chloe']) {
    const hoje = LINHAS.slice(1).filter((l) => norm(`${l[2]} ${l[1]}`).includes(norm(q))).map((l) => l[0]).sort();
    assert.ok(hoje.length > 0, q);
    assert.deepEqual(codigosDaBusca(LINHAS, q).sort(), hoje, q);
  }
  assert.deepEqual(codigosDaBusca(LINHAS, 'xyzxyz'), []);
});

// Luciano 01/01/2027, testando a prévia (o Very Good Girl junto está certo, confirmou às 10h42): "o rótulo está vermelho", "algo da Dior, veio outros que não eram".
test('nome inteiro: só ele e as versões dele, na loja e no consultor', () => {
  assert.deepEqual(buscaPeloNome(LINHAS, 'Good Girl'), { codigos: ['ABF056', 'ABF015', 'ABF070'], exato: true });
  assert.deepEqual(buscaPeloNome(LINHAS, 'very good girl').codigos, ['ABF070']);
  assert.ok(!codigosDaBusca(LINHAS, 'angel').includes('ABU034'), 'Angels Share não é Angel');
  assert.match(PAGINA, /\.exato && searchableText\.includes\(term\)/);
  const catalogo = { products: PRODUTOS, availableProducts: PRODUTOS } as never;
  const resp = (message: string) => buildHavePerfumeByNameReply({ message, history: [] } as never, catalogo);
  const cod = (message: string) => resp(message)?.recommendations.map((p) => p.code);
  assert.deepEqual(cod('tem o good girl?'), ['ABF056', 'ABF015', 'ABF070']);
  assert.deepEqual(cod('tem good girl legere?'), ['ABF015']);
  assert.deepEqual(cod('tem one million?'), ['ABM035']);
  assert.equal(resp('vocês têm Black Opium?'), null, 'não temos: nunca Black XS no lugar');
  const dior = resp('vocês têm algo da marca Dior? e Black Opium?')!;
  assert.ok(dior.recommendations.length === 3 && dior.recommendations.every((p) => p.referenceBrand === 'Dior'));
  assert.match(dior.replyText, /^Da marca Dior temos: .*não encontrei/);
  assert.deepEqual(sobrou(esconderNomes(dior.replyText, PRODUTOS)), []);
  assert.doesNotMatch(resp('tem algo da Dior?')!.replyText, /não encontrei/);
  assert.equal(resp('tem perfume floral da Dior?'), null, 'pedido com estilo continua com a IA');
});

test('cor do rótulo parecida com a do frasco original; a coluna da planilha vale antes', () => {
  const luz = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, , b] = luz(corDoRotulo('', 'Oriental Floral', 'ABF056'));
  assert.ok(b > r * 2, 'Good Girl é azul-escuro');
  const [r2, g2] = luz(corDoRotulo('', '', 'ABF070'));
  assert.ok(r2 > 180 && g2 < 80, 'Very Good Girl é vermelho');
  assert.equal(corDoRotulo('Verde', '', 'ABF056'), 'verde');
  assert.equal(corDoRotulo('', 'Cítrico', 'ABF999'), 'dourado');
  assert.ok(Object.values(CORES_DAS_FOTOS).every((c) => /^[0-9a-f]{6}$/.test(c)));
  assert.ok(Object.keys(CORES_DAS_FOTOS).length > 190);
  assert.ok(desenharFrasco('ABF056', CORES_DAS_FOTOS.ABF056).includes(`fill="#${CORES_DAS_FOTOS.ABF056}"`));
  const azul = new Uint8Array(100 * 4).fill(255);
  for (let i = 0; i < 400; i += 4) { azul[i] = 20; azul[i + 1] = 40; azul[i + 2] = 200; }
  assert.equal(corPrincipal(azul, 10, 10), '1428c8');
});

test('rodapé: a frase das marcas some sozinha no plano B e volta com ele desligado', () => {
  // Luciano 11h22: no lugar da frase das marcas entra a frase nova (antes ficava vazio)
  assert.ok(PAGINA.includes(`if (this.ligado) document.getElementById('ab-rodape-mensagem').textContent = '${RODAPE_PLANO_B}'`));
  assert.ok(prepararPaginaDaVitrine(PAGINA, true).includes(`leading-relaxed">${RODAPE_PLANO_B}</div>`));
  assert.deepEqual(sobrou(RODAPE_PLANO_B), []);
  assert.match(PAGINA, /if \(!dadosRodape \|\| window\.abPlanoB\) return;/);
  assert.match(PAGINA, /nomes das marcas são utilizados/);
  assert.doesNotMatch(prepararPaginaDaVitrine(PAGINA, true), /nomes das marcas são utilizados/);
});

test('texto do consultor: sai o nome, entra o código, e a frase comum não muda', () => {
  const casos: [string, string][] = [
    ['Temos sim! Do nosso catálogo: ABF056 — Good Girl, ABF070 — Very Good Girl. Confira nos cards.', 'Temos sim! Do nosso catálogo: ABF056, ABF070. Confira nos cards.'],
    ['Você quis dizer o ABM023 — Sauvage?', 'Você quis dizer o ABM023?'],
    ['Da marca Dior temos o ABM023 — Sauvage e o Miss Dior.', 'Da marca temos o ABM023 e o ABF040.'],
    ['O ABM060 (inspiração: Light Blue Pour Homme) custa R$ 92,00.', 'O ABM060 custa R$ 92,00.'],
    ['O ABF049, inspirado no La Vie Est Belle, da Lancôme, é doce.', 'O ABF049, da nossa linha, é doce.'],
    ['A chance de gostar é grande. Sim, só si mesmo, com limão e manjericão.', 'A chance de gostar é grande. Sim, só si mesmo, com limão e manjericão.'],
  ];
  for (const [de, para] of casos) assert.equal(esconderNomes(de, PRODUTOS), para);
  for (const p of PRODUTOS) {
    const t = esconderNomes(`Gosto do ${p.inspirationName}, da ${p.referenceBrand}. O ${p.code} é inspirado no ${p.inspirationName}.`, PRODUTOS);
    assert.deepEqual(sobrou(t), [], t);
    assert.deepEqual(sobrou(JSON.stringify(produtoSemNome(p))), []);
  }
});

test('frasco desenhado: código no rótulo, cor certa, sem nada de fora', () => {
  const a = desenharFrasco('ABF031', 'vinho'), b = desenharFrasco('ABM023', 'vinho');
  assert.match(a, /^<svg /); assert.ok(a.includes(CORES_ROTULO.vinho)); assert.notEqual(a, b);
  assert.ok(a.length < 80_000, `${a.length}`);
  assert.doesNotMatch(a, /href="http|<script|<text/);
  assert.doesNotMatch(desenharFrasco('"><script>', '"onload='), /script|onload/);
});

test('servidor: desligado nada muda; na prévia, lista, busca, catálogo e chat saem sem nome', async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async (u: unknown) => {
    if (String((u as Request)?.url ?? u).includes('script.google.com')) return new Response(JSON.stringify(LINHAS));
    throw new Error('sem internet no teste');
  }) as typeof fetch;
  const env = { ASSETS: { fetch: async () => new Response('null') } } as never;
  const pedir = (p: string, previa = false, corpo?: unknown) => worker.fetch(new Request(`https://x.com${p}`, {
    method: corpo ? 'POST' : 'GET', body: corpo ? JSON.stringify(corpo) : undefined,
    headers: { 'Content-Type': 'application/json', ...(previa ? { 'X-AB-Vitrine': 'previa' } : {}) },
  }), env);
  try {
    const pergunta = { message: 'tem o angel?', history: [], flow: 'idle', step: 'welcome' };
    const ligado = JSON.parse(ler('../administrativo/vitrine.json')).frascoAB;
    if (!ligado) {
      assert.ok(sobrou(await (await pedir('/api/catalog')).text()).length > 100);
      assert.match(((await (await pedir('/api/chat', false, pergunta)).json()) as { replyText: string }).replyText, /ABF031 — Angel/);
    }
    assert.deepEqual(sobrou(await (await pedir('/api/catalog', true)).text()), []);
    assert.deepEqual(sobrou(await (await pedir('/api/catalog/ABF031', true)).text()), []);
    assert.deepEqual(sobrou(await (await pedir('/api/vitrine')).text()), []);
    assert.deepEqual(((await (await pedir('/api/vitrine/busca?q=good%20girl')).json()) as { codigos: string[] }).codigos.sort(), ['ABF015', 'ABF056', 'ABF070']);
    const chat = (await (await pedir('/api/chat', true, pergunta)).json()) as { replyText: string; recommendations: { code: string; image: string }[] };
    assert.match(chat.replyText, /ABF031/); assert.deepEqual(sobrou(chat.replyText), []);
    assert.match(chat.recommendations[0].image, /^\/api\/frasco\/ABF031\.svg\?cor=437db8$/);
    const foto = await pedir('/api/frasco/ABF031.svg?cor=vinho');
    assert.equal(foto.status, 200); assert.match(foto.headers.get('content-type') ?? '', /svg/);
  } finally { globalThis.fetch = antes; }
});

test('publicação com a chave ligada: nenhum nome escrito por trás da página', () => {
  const p = prepararPaginaDaVitrine(PAGINA, true);
  assert.deepEqual(sobrou(p), []);
  assert.match(p, /const APPS_SCRIPT_URL = "";/);
  assert.match(p, /ab-vitrine-chave\*\/true/);
});

// ------------------------------------------------------------------ ADM AB, menu 20
function adm(ligado: boolean, sim: boolean) {
  const r = { gravou: [] as Record<string, unknown>[], avisos: [] as string[], perguntou: '' };
  const ui = { Button: { YES: 'SIM', NO: 'NAO' }, ButtonSet: { YES_NO: 1, OK: 2 }, alert: (...a: unknown[]) => { if (a.length > 2) { r.perguntou = a.join(' '); return sim ? 'SIM' : 'NAO'; } r.avisos.push(a.join(' ')); return 'SIM'; } };
  const c: Record<string, unknown> = vm.createContext({
    console, SpreadsheetApp: { getUi: () => ui },
    Utilities: { Charset: { UTF_8: 'u' }, base64Decode: (t: string) => Buffer.from(t, 'base64'), base64Encode: (t: string) => Buffer.from(t).toString('base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString('utf8') }) },
  });
  vm.runInContext(GS, c);
  c.gh_ = (m: string, p: string, corpo?: Record<string, unknown>) => {
    if (m === 'GET') return { sha: 'abc', content: Buffer.from(JSON.stringify({ frascoAB: ligado })).toString('base64') };
    r.gravou.push({ m, p, ...corpo }); return {};
  };
  c.historico_ = () => {}; c.avisar_ = (t: string) => { r.avisos.push(t); };
  (c.planoB as () => void)();
  return r;
}

test('menu 20: pergunta antes, liga e desliga a mesma chave, e com "Não" nada muda', () => {
  const ligou = adm(false, true);
  assert.match(ligou.perguntou, /DESLIGADO[\s\S]*\?vitrine=previa/);
  assert.equal(ligou.gravou.length, 1);
  assert.match(String(ligou.gravou[0].p), /^\/contents\/administrativo\/vitrine\.json$/);
  assert.deepEqual([ligou.gravou[0].branch, ligou.gravou[0].sha], ['consultor-integrado-teste', 'abc']);
  assert.deepEqual(JSON.parse(Buffer.from(String(ligou.gravou[0].content), 'base64').toString()), { frascoAB: true });
  assert.deepEqual(JSON.parse(Buffer.from(String(adm(true, true).gravou[0].content), 'base64').toString()), { frascoAB: false });
  const nao = adm(false, false);
  assert.equal(nao.gravou.length, 0); assert.match(nao.avisos[0], /Nada mudou/);
});
