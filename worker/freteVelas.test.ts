// Luciano 28/12 19h18, medido por ele na caixa pequena (9 x 14 x 18, a mesma de até 4 perfumes):
// 90 g cabem 4 (~605 g), 140 g cabem 3 (~580 g), 180 g de vidro cabem 2 (~720 g). Vela e perfume no mesmo cálculo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker, { type Env } from './index.ts';
import { lugaresNaCaixa, resetFrete, VELAS_FRETE } from './frete.ts';
import { resetFreteConfig } from './freteConfig.ts';

const PLANILHA = 'https://script.google.com/macros/s/MENSAGENS/exec';
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, MELHOR_ENVIO_TOKEN_SANDBOX: 'chave', MENSAGENS_SITE_URL: PLANILHA };
// Como está na planilha dele hoje.
const HOJE = { statusFrete: 'ativo', fretePesos: { '60': '0,15', '100': '0,25', caixa: '0,47' }, freteCaixasAte: { '3': 'A 9 | L 14 | C 18', '4': 'A 9 | L 14 | C 18', '10': 'A __ | L __ | C __' } };
async function pedir(pedido: string, planilha: unknown = HOJE) {
  resetFreteConfig(); resetFrete();
  const real = globalThis.fetch, corpos: any[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input instanceof Request ? input.url : input).startsWith(PLANILHA)) return Response.json(planilha);
    corpos.push(JSON.parse(String(init?.body)));
    return Response.json([{ name: 'PAC', price: '16.11', delivery_time: 6, company: { name: 'Correios' } }]);
  }) as typeof fetch;
  try {
    const r = await worker.fetch(new Request(`https://x.dev/api/frete?cep=01310100&${pedido}`, { headers: { 'CF-Connecting-IP': '8.8.8.8' } }), env);
    return { status: r.status, body: (await r.json()) as any, pacote: corpos[0]?.package, seguro: corpos[0]?.options?.insurance_value };
  } finally { globalThis.fetch = real; }
}

test('o que ele mediu: 4 de 90, 3 de 140 e 2 de 180 enchem a caixa pequena; uma a mais já não cabe', () => {
  for (const [v, cabe] of [['90', 4], ['140', 3], ['180', 2]] as const) {
    assert.equal(lugaresNaCaixa(0, { [v]: cabe }), 4, v);
    assert.ok(lugaresNaCaixa(0, { [v]: cabe + 1 }) > 4, v);
  }
  assert.equal(lugaresNaCaixa(4, {}), 4);
  assert.equal(lugaresNaCaixa(2, { '180': 1 }), 4, '2 perfumes + 1 de vidro');
  assert.equal(lugaresNaCaixa(1, { '140': 2 }), 4);
  assert.ok(lugaresNaCaixa(2, { '180': 2 }) > 4, '2 perfumes + 2 de vidro');
  assert.ok(lugaresNaCaixa(3, { '180': 1 }) > 4);
});

test('peso por vela: nunca menos do que ele pesou', () => {
  assert.ok(VELAS_FRETE['90'].peso * 4 >= 0.605 && VELAS_FRETE['140'].peso * 3 >= 0.58 && VELAS_FRETE['180'].peso * 2 >= 0.72);
  assert.ok(VELAS_FRETE['90'].peso * 4 < 0.65 && VELAS_FRETE['140'].peso * 3 < 0.63 && VELAS_FRETE['180'].peso * 2 < 0.77);
});

test('perfume + vela: soma os pesos e a caixa, usa a caixa pequena e segura o valor de tudo', async () => {
  const r = await pedir('f60=1&f100=1&valor=307&v180=1');
  assert.equal(r.status, 200);
  assert.deepEqual(r.pacote, { weight: 1.23, height: 9, width: 14, length: 18 });
  assert.equal(r.seguro, 307);
});

test('só vela também calcula', async () => {
  const r = await pedir('f60=0&f100=0&valor=49.90&v90=1');
  assert.equal(r.status, 200); assert.equal(r.pacote.weight, 0.625);
});

test('não coube, quantidade estranha ou planilha sem os pesos: WhatsApp, nunca uma cotação sem a vela', async () => {
  for (const p of ['f60=2&f100=0&v180=2', 'f60=0&f100=0&v90=5', 'f60=1&f100=0&v90=-1', 'f60=1&f100=0&v140=abc', 'f60=1&f100=0&v180=']) {
    const r = await pedir(p); assert.equal(r.status, 400, p); assert.match(r.body.error, /WhatsApp/); assert.equal(r.pacote, undefined, p);
  }
  const r = await pedir('f60=1&f100=0&v90=1', { ...HOJE, fretePesos: {} });
  assert.equal(r.status, 400); assert.equal(r.pacote, undefined);
});

test('pedido sem vela continua igual', async () => {
  assert.deepEqual((await pedir('f60=2&f100=1&valor=334')).pacote, { weight: 1.02, height: 9, width: 14, length: 18 });
  assert.equal((await pedir('f60=5&f100=0')).status, 400);
});

test('a página faz a mesma conta de lugares que o servidor', () => {
  const html = fs.readFileSync(new URL('../public/site/index.html', import.meta.url), 'utf8');
  const linha = html.match(/function lugaresCarrinho\(q\)\{[^\n]*\}/)![0];
  const naPagina = new Function(linha + ';return lugaresCarrinho')();
  for (let f = 0; f < 5; f++) for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++)
    assert.equal(naPagina({ total: f, v90: a, v140: b, v180: c }), lugaresNaCaixa(f, { '90': a, '140': b, '180': c }));
});

// Luciano 28/12 19h32: "tu tens que colocar isso lá na planilha, o peso" → linhas "Frete peso vela 90 g / 140 g / 180 g".
test('peso da vela na planilha vale antes do nosso; vazio ou errado usa o medido por ele', async () => {
  const com = (v: object) => ({ ...HOJE, fretePesos: { ...HOJE.fretePesos, ...v } });
  assert.equal((await pedir('f60=0&f100=0&v90=2', com({ vela90: '0,2' }))).pacote.weight, 0.87);
  assert.equal((await pedir('f60=0&f100=0&v90=2&v180=1', com({ vela90: '0,2' }))).pacote.weight, 1.23, 'a de 180 sem linha continua com 0,36');
  for (const ruim of ['', 'abc', '0', '155', '-0,2']) assert.equal((await pedir('f60=0&f100=0&v90=1', com({ vela90: ruim }))).pacote.weight, 0.625, ruim);
  assert.equal((await pedir('f60=2&f100=0', com({ vela90: '0,2' }))).pacote.weight, 0.77, 'só perfume não muda');
});

function planilhaDeMentira(linhas: string[][]) {
  const cel = linhas.map((l) => [...l]);
  const aba: any = {
    getDataRange: () => ({ getDisplayValues: () => cel.map((l) => Array.from({ length: 6 }, (_, i) => l[i] ?? '')) }),
    appendRow: (l: string[]) => cel.push([...l]),
    insertRowAfter: (n: number) => { assert.ok(n >= 1); cel.splice(n, 0, []); },
    getRange: (l: number, c: number) => ({ setValue: (v: string) => { cel[l - 1][c - 1] = v; }, setValues: (v: string[][]) => v.forEach((x, i) => x.forEach((y, j) => { cel[l - 1 + i][c - 1 + j] = y; })), setDataValidation: () => {} }),
  };
  const regra: any = { requireValueInList: () => regra, build: () => ({}) };
  const ctx: any = { SpreadsheetApp: { newDataValidation: () => regra } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8'), ctx);
  ctx.abaDoSite_ = () => aba;
  return { ctx, cel };
}
const DELE = [['CAMPO', 'MENSAGEM'], ['Letreiro', 'x'], ['Frete', 'Cálculo', '', 'ATIVO'], ['Frete serviços', 'PAC'], ['Frete peso 60 ml', '0,15'], ['Frete peso 100 ml', '0,25'], ['Frete peso caixa', '0,47'], ['Frete caixa até 3 frascos', 'A 9 | L 14 | C 18'], ['Frete caixa até 10 frascos', 'A __'], ['Frete seguro', 'x'], ['Rodape PC', 'y']];

test('menu "Preparar linhas do frete": põe as 3 velas embaixo da caixa, sem mexer em nada dele, e não repete', () => {
  const { ctx, cel } = planilhaDeMentira(DELE);
  ctx.prepararLinhasFrete();
  assert.deepEqual(cel.slice(6, 10).map((l) => [l[0], l[1]]), [['Frete peso caixa', '0,47'], ['Frete peso vela 90 g', '0,155'], ['Frete peso vela 140 g', '0,195'], ['Frete peso vela 180 g', '0,36']]);
  assert.deepEqual(cel.filter((l) => !/vela/.test(l[0])).map((l) => l.slice(0, 2)), DELE.map((l) => l.slice(0, 2)));
  assert.match(cel[7][5], /OK \(kg de 1 vela/);
  // os pesos do menu são os mesmos do site
  for (const [t, i] of [['90', 7], ['140', 8], ['180', 9]] as const) assert.equal(Number(cel[i][1].replace(',', '.')), VELAS_FRETE[t].peso);
  cel[8][1] = '0,21'; ctx.prepararLinhasFrete();
  assert.equal(cel.length, DELE.length + 3); assert.equal(cel[8][1], '0,21');
  cel[7][1] = 'cento e cinquenta'; ctx.conferirFrete(); assert.match(cel[7][5], /Escreva só o peso de 1 vela em kg/);
});

test('nome da linha: com ou sem espaço, maiúscula tanto faz; outro tamanho não entra', () => {
  const { ctx } = planilhaDeMentira(DELE);
  for (const [t, r] of [['Frete peso vela 90 g', 'vela90'], ['FRETE PESO VELA 140g', 'vela140'], ['Frete peso velas 180 g', 'vela180'], ['Frete peso vela 120 g', ''], ['Frete peso 60 ml', '60'], ['Frete peso caixa', 'caixa']])
    assert.equal(ctx.qualPeso_(ctx.campoSemAcento_(t)), r, t);
});
