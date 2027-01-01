import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import worker from './index.ts';
import { desenharFrasco } from './frasco.ts';
import { lerReserva } from '../src/domain/listaReserva.ts';
import { parseSheetRowsToCatalog } from '../src/domain/realCatalog.ts';
import { codigosDaBusca, corDoRotulo, CORES_ROTULO, esconderNomes, linhasSemNome, prepararPaginaDaVitrine, produtoSemNome } from '../src/domain/vitrineAb.ts';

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
  assert.ok(s.slice(1).every((l) => l[cor] in CORES_ROTULO));
  assert.ok(lerReserva({ linhas: s }), 'serve para o gerador');
  const comCor = LINHAS.slice(0, 2).map((l, i) => [...l, i ? 'Azul Petróleo' : 'Cor do rótulo']);
  assert.equal(linhasSemNome(comCor)[1].at(-1), 'azul-petroleo');
  assert.equal(corDoRotulo('cor que não existe', 'Cítrico Aromático'), 'dourado');
});

test('busca pelo nome continua: os mesmos perfumes que a loja acha hoje', () => {
  const norm = (v: string) => liso(v).replace(/[^a-z0-9\s]/g, '');
  for (const q of ['good girl', 'Lancôme', 'sauvag', 'ANGEL', '212', 'chloe']) {
    const hoje = LINHAS.slice(1).filter((l) => norm(`${l[2]} ${l[1]}`).includes(norm(q))).map((l) => l[0]).sort();
    assert.ok(hoje.length > 0, q);
    assert.deepEqual(codigosDaBusca(LINHAS, q).sort(), hoje, q);
  }
  assert.deepEqual(codigosDaBusca(LINHAS, 'xyzxyz'), []);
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
    assert.match(chat.recommendations[0].image, /^\/api\/frasco\/ABF031\.svg\?cor=vinho$/);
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
