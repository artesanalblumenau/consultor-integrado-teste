import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker, { type Env } from './index.ts';
import { escolherIas, IA_PRINCIPAL_PADRAO, IA_RESERVA_PADRAO, GEMINI_PRIMARY_MODEL, GEMINI_SECONDARY_MODEL } from '../server/chainConfig.ts';
import { limparMemoriaIa, motivoDaIa, ordenarIas, serveParaOConsultor } from './ia.ts';

// Luciano 24/12 (tarefa 156): trocar a IA do consultor sozinho, pela caixa seletora da ADM AB (menu 14), com teste antes de valer.
const NOVA = 'gemini-9.9-flash-lite', CHAVE = 'chave-de-teste';
const fotos = JSON.parse(fs.readFileSync(new URL('../server/fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8')) as any[];
const LINHAS = [['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel'],
  ...fotos.map((x) => [x.code, 'Casa', x.inspirationName, x.genderProfile === 'compartilhavel' ? 'Unissex' : x.genderProfile, '', x.familyLabel, x.notesText, 'SIM', '', '92', '', '', '', ''])];
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: CHAVE };
const real = globalThis.fetch;
beforeEach(() => { limparMemoriaIa(); globalThis.fetch = real; });

/** Google de mentira: `ia` responde pelas IAs; a planilha dos perfumes é a de verdade (04/12). */
function google(ia: (modelo: string) => Response, lista: unknown = null) {
  const pedidos: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('generativelanguage')) {
      if (/models\?/.test(url)) return lista ? new Response(JSON.stringify(lista)) : new Response('x', { status: 500 });
      const modelo = decodeURIComponent(url.match(/models\/(.+):generate/)![1]);
      pedidos.push(modelo);
      assert.equal(new Headers(init?.headers).get('x-goog-api-key'), CHAVE);
      return ia(modelo);
    }
    if (url.includes('script.google')) return new Response(JSON.stringify(LINHAS));
    return new Response('x', { status: 404 });
  }) as typeof fetch;
  return pedidos;
}
const boa = (ids: string[] = ['ABM083', 'ABM044', 'ABU026'], texto = 'Resposta completa e educada do consultor sobre o assunto pedido.') => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ replyText: texto, flow: 'discover', step: 'recommended', awaitingPerfumeConfirmation: false, recommendedSlotIds: ids }) }] } }] }));
const erro = (status: number, message = 'x') => new Response(JSON.stringify({ error: { code: status, message } }), { status });
const pedir = async (caminho: string) => { const r = await worker.fetch(new Request('https://exemplo.dev' + caminho), env); return { status: r.status, d: (await r.json()) as any }; };
const testar = (p: number, modelo = NOVA) => pedir(`/api/ia/testar?modelo=${modelo}&p=${p}`);

test('sem escolha (ou escolha estranha) valem as IAs de sempre; principal e reserva nunca são a mesma', () => {
  const padrao = { principal: 'gemini-3.1-flash-lite', reserva: 'gemini-3.5-flash-lite' };
  assert.deepEqual({ principal: IA_PRINCIPAL_PADRAO, reserva: IA_RESERVA_PADRAO }, padrao);
  for (const e of [null, undefined, {}, { principal: '', reserva: '' }, { principal: 'gpt-5', reserva: '../x' }, { principal: 5 }]) assert.deepEqual(escolherIas(e as any), padrao);
  assert.deepEqual(escolherIas({ principal: padrao.reserva, reserva: NOVA }), { principal: padrao.reserva, reserva: NOVA });
  assert.deepEqual(escolherIas({ principal: padrao.reserva, reserva: '' }), { principal: padrao.reserva, reserva: padrao.principal });
  assert.deepEqual(escolherIas({ principal: NOVA, reserva: NOVA }), { principal: NOVA, reserva: padrao.reserva });
  // o arquivo que está gravado agora é sempre utilizável (pode ter sido trocado pelo Luciano)
  const gravado = JSON.parse(fs.readFileSync(new URL('../administrativo/ia.json', import.meta.url), 'utf8'));
  assert.deepEqual(escolherIas(gravado), { principal: GEMINI_PRIMARY_MODEL, reserva: GEMINI_SECONDARY_MODEL });
});

test('lista: só IAs de texto prontas (nada de voz, imagem, prévia ou outra família), Lite e mais nova em cima', async () => {
  const m = (name: string, g = ['generateContent']) => ({ name: 'models/' + name, supportedGenerationMethods: g });
  for (const n of ['gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-lite-image', 'gemini-4-flash-preview', 'gemini-4-pro', 'gemini-flash-latest', 'gemma-4-26b', 'text-embedding-9', 'gemini-4-flash-live']) assert.equal(serveParaOConsultor(m(n)), false, n);
  assert.equal(serveParaOConsultor(m('gemini-4-flash-lite', ['countTokens'])), false);
  assert.deepEqual(ordenarIas(['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-10-flash-lite', 'gemini-3.5-flash-lite']), ['gemini-10-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash']);
  google(() => boa(), { models: [m('gemini-3.5-flash-lite'), m('gemini-4-flash-lite'), m('gemini-4-pro')] });
  const { d } = await pedir('/api/ia');
  assert.deepEqual(d, { principal: GEMINI_PRIMARY_MODEL, reserva: GEMINI_SECONDARY_MODEL, disponiveis: ['gemini-4-flash-lite', 'gemini-3.5-flash-lite'] });
});

test('Google não mandou a lista: diz qual IA está valendo e não inventa', async () => {
  google(() => boa());
  assert.deepEqual((await pedir('/api/ia')).d, { principal: GEMINI_PRIMARY_MODEL, reserva: GEMINI_SECONDARY_MODEL, disponiveis: null });
});

test('teste: as 3 perguntas vão SÓ para a IA nova e passam quando ela responde certo', async () => {
  const pedidos = google(() => boa());
  assert.equal((await testar(0)).d.ok, true);
  google(() => boa(['ABU019', 'ABU029', 'ABU003']));
  assert.equal((await testar(1)).d.ok, true);
  const p2 = google(() => boa([]));
  const r = await testar(2);
  assert.equal(r.d.ok, true, JSON.stringify(r.d));
  assert.deepEqual([...new Set([...pedidos, ...p2])], [NOVA]);
});

test('teste: IA com defeito nunca passa, nem com a reserva ou o plano C salvando; o motivo sai em português e sem a chave', async () => {
  const casos: [() => Response, RegExp][] = [
    [() => erro(404), /não existe mais/], [() => erro(429, 'Quota exceeded, limit: 0, model x'), /não tem uso grátis/], [() => erro(429, 'GenerateRequestsPerDayPerProject'), /grátis de hoje/],
    [() => erro(429), /Espere 1 minuto/], [() => erro(400), /formato/], [() => erro(403), /não tem acesso/], [() => erro(503), /ocupado/],
    [() => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'isto não é JSON' }] } }] })), /não respondeu direito/],
  ];
  for (const [ia, motivo] of casos) {
    const pedidos = google(ia), { d } = await testar(0);
    assert.equal(d.ok, false); assert.match(d.motivo, motivo);
    assert.deepEqual([...new Set(pedidos)], [NOVA], 'a reserva não entra no teste');
    assert.doesNotMatch(JSON.stringify(d), new RegExp(CHAVE));
  }
  google(() => boa([], 'Oi.')); const curta = await testar(2);
  assert.match(curta.d.motivo, /vazia ou curta/);
  assert.match(motivoDaIa({ name: 'TimeoutError' }), /demorou/);
});

test('IA de teste com defeito não desliga a IA dos clientes', async () => {
  const silencio = console.warn; console.warn = () => {};
  try {
    google(() => erro(403)); await testar(0, GEMINI_PRIMARY_MODEL);
    google(() => boa());
    const r = await worker.fetch(new Request('https://exemplo.dev/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.77' }, body: JSON.stringify({ message: 'quero perfume doce masculino', history: [], flow: 'idle', step: 'welcome' }) }), env);
    assert.equal(((await r.json()) as any).model, GEMINI_PRIMARY_MODEL);
  } finally { console.warn = silencio; }
});

test('teste não aceita nome estranho e tem limite', async () => {
  google(() => boa());
  for (const c of ['?modelo=gpt-5&p=0', '?modelo=../x&p=0', `?modelo=${NOVA}&p=9`, '']) assert.equal((await pedir('/api/ia/testar' + c)).status, 400);
  let ultimo = 200;
  for (let i = 0; i < 25; i++) ultimo = (await testar(2)).status;
  assert.equal(ultimo, 429);
});

// ---------------------------------------------------------------- ADM AB, menu 14
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
const A = 'gemini-3.1-flash-lite', B = 'gemini-3.5-flash-lite';
function adm(o: { gravado?: any; disponiveis?: string[] | null; escolha?: [string, string]; resposta?: string; teste?: (m: string, p: number, vez: number) => any; vista?: string[] } = {}) {
  let arquivo = JSON.stringify(o.gravado ?? { principal: '', reserva: '' });
  const props: Record<string, string> = o.vista ? { IA_LISTA: JSON.stringify(o.vista) } : {}, avisos: string[] = [], gravou: any[] = [], testes: string[] = [], historico: string[][] = [];
  const celulas: Record<string, any> = o.escolha ? { '4,2': o.escolha[0], '5,2': o.escolha[1] } : {};
  const nada: any = new Proxy({}, { get: () => () => nada });
  const aba: any = new Proxy({}, { get: (_t, k) => k === 'getLastRow' ? () => (Object.keys(celulas).length ? 5 : 0) : k === 'getMaxRows' ? () => 100 : k === 'clear' ? () => { for (const c in celulas) delete celulas[c]; }
    : k === 'getRange' ? (l: number, c: number, nl = 1) => { const f: any = new Proxy({}, { get: (_x, q) => q === 'getValues' ? () => Array.from({ length: nl }, (_, i) => [celulas[`${l + i},${c}`] ?? '']) : q === 'setValues' ? (v: any[][]) => { v.forEach((r, i) => r.forEach((x, j) => { celulas[`${l + i},${c + j}`] = x; })); return f; } : q === 'setValue' ? (x: any) => { celulas[`${l},${c}`] = x; return f; } : () => f }); return f; } : () => nada });
  const c: Record<string, any> = {
    SpreadsheetApp: { getActive: () => nada, newDataValidation: () => nada, getUi: () => ({ ButtonSet: {}, Button: { YES: 'sim' }, alert: (...a: string[]) => { avisos.push(a.slice(0, 2).join('\n')); return o.resposta ?? 'sim'; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string, v: string) => { props[k] = v; }, deleteProperty: (k: string) => { delete props[k]; } }) },
    Utilities: { sleep: () => {}, Charset: {}, base64Decode: (t: string) => Buffer.from(t, 'base64'), base64Encode: (t: string) => Buffer.from(t).toString('base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString() }) },
    UrlFetchApp: { fetch: (u: string) => { const url = new URL(u); const d = url.pathname === '/api/ia' ? { principal: A, reserva: B, disponiveis: o.disponiveis === undefined ? [B, A] : o.disponiveis }
      : (() => { const m = url.searchParams.get('modelo')!, p = Number(url.searchParams.get('p')); testes.push(m + ' ' + p); return (o.teste ?? (() => ({ ok: true, segundos: 2 })))(m, p, testes.length); })(); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(d) }; } },
    __gh: (m: string, cam: string, d: any) => { assert.match(cam, /^\/contents\/administrativo\/ia\.json/); if (m === 'PUT') { gravou.push(d); assert.equal(d.sha, 's1'); arquivo = Buffer.from(d.content, 'base64').toString(); } return { content: Buffer.from(arquivo).toString('base64'), sha: 's1' }; },
    __aba: () => aba, __h: (...a: string[]) => historico.push(a),
  };
  vm.createContext(c);
  vm.runInContext(gs + '\ngh_ = function (m, c, d) { return __gh(m, c, d); }; aba_ = function () { return __aba(); }; historico_ = function (a, b, c) { __h(a, b, c); };', c);
  return { c, props, avisos, gravou, testes, historico, celulas, arquivo: () => JSON.parse(arquivo) };
}

test('menu 14, 1ª vez: mostra as IAs de hoje com a lista, sem testar nem gravar nada', () => {
  assert.match(gs, /addItem\('14\. Trocar a IA do consultor', 'trocarIA'\)/);
  const g = adm(); g.c.trocarIA();
  assert.deepEqual([g.celulas['4,2'], g.celulas['4,3'], g.celulas['5,2'], g.celulas['5,3'], g.celulas['9,1']], [A, 'Atendendo', B, 'Atendendo', B]);
  assert.deepEqual([g.testes.length, g.gravou.length], [0, 0]);
});

test('menu 14: IA nova que passa nas 3 perguntas é publicada; só o arquivo da IA muda', () => {
  const g = adm({ escolha: [B, NOVA], disponiveis: [NOVA, B, A] }); g.c.trocarIA();
  assert.deepEqual(g.testes, [NOVA + ' 0', NOVA + ' 1', NOVA + ' 2'], 'a que já atende não gasta teste');
  assert.deepEqual(g.arquivo(), { principal: B, reserva: NOVA });
  assert.equal(g.gravou[0].branch, 'consultor-integrado-teste');
  assert.match(g.celulas['5,3'], /Passou no teste\. Entrando no site/);
  assert.equal(g.historico[0][1], 'Feito');
});

test('menu 14: não passou, respondeu "não", iguais ou nome estranho → nada muda', () => {
  const reprova = adm({ escolha: [NOVA, B], teste: (_m, p) => (p === 1 ? { ok: false, motivo: 'esta IA não tem uso grátis' } : { ok: true }) }); reprova.c.trocarIA();
  assert.match(reprova.avisos.at(-1)!, /Não passou[^]*não tem uso grátis/);
  assert.match(reprova.celulas['4,3'], /NÃO PASSOU: esta IA não tem uso grátis\. Continua a Gemini 3\.1 Flash Lite/);
  const nao = adm({ escolha: [NOVA, B], resposta: 'nao' }); nao.c.trocarIA(); assert.equal(nao.testes.length, 0);
  const iguais = adm({ escolha: [B, B] }); iguais.c.trocarIA(); assert.match(iguais.avisos[0], /não podem ser a mesma/);
  const estranha = adm({ escolha: ['chatgpt', B] }); estranha.c.trocarIA(); assert.equal(estranha.testes.length, 0);
  for (const g of [reprova, nao, iguais, estranha]) assert.equal(g.gravou.length, 0);
});

test('menu 14: Google ocupado ganha mais uma chance; trocar as duas de lugar não gasta teste', () => {
  const g = adm({ escolha: [A, NOVA], teste: (_m, _p, vez) => (vez === 1 ? { ok: false, repetir: true, motivo: 'ocupado' } : { ok: true }) }); g.c.trocarIA();
  assert.equal(g.testes.length, 4); assert.equal(g.gravou.length, 1);
  const t = adm({ escolha: [B, A] }); t.c.trocarIA();
  assert.equal(t.testes.length, 0); assert.deepEqual(t.arquivo(), { principal: B, reserva: A });
});

test('segunda-feira: IA nova entra na caixinha e vira recado; IA em uso que sumiu avisa; nunca troca sozinho', () => {
  const g = adm({ vista: [B, A], disponiveis: [NOVA, B] }); g.c.conferirIAs_();
  assert.match(g.props.IA_AVISO, /não oferece mais a Gemini 3\.1 Flash Lite[^]*IA nova: Gemini 9\.9 Flash Lite/);
  assert.equal(g.celulas['9,1'], NOVA);
  assert.match(g.celulas['4,3'], /ATENÇÃO/);
  assert.deepEqual([g.gravou.length, g.testes.length], [0, 0]);
  const igual = adm({ vista: [B, A] }); igual.c.conferirIAs_(); assert.equal(igual.props.IA_AVISO, undefined);
  const primeira = adm(); primeira.c.conferirIAs_(); assert.equal(primeira.props.IA_AVISO, undefined, 'na 1ª vez nada é novidade');
  const fora = adm({ vista: [B, A], disponiveis: null }); fora.c.conferirIAs_();
  assert.equal(fora.props.IA_AVISO, undefined); assert.deepEqual(JSON.parse(fora.props.IA_LISTA), [B, A]);
});
