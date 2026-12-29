// Luciano 26/12/2026: (1) quantos segundos cada banner fica, pela aba Banners (H1); (2) caixinha "Apagar o banner antigo" no menu 9 da ADM AB.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const html = ler('public/site/index.html'), GS = ler('mensagens-do-site/mensagens-do-site.gs'), ADM = ler('administrativo/adm-ab.gs');
const bloco = (id: string) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))![1];

async function segundosNoSite(resposta: unknown, qual = 'segundosDosBanners') {
  const w: any = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.runInNewContext(bloco('ab-temas-motor'), { window: w, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, console, fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(resposta) }) });
  await new Promise((r) => setTimeout(r, 5));
  return JSON.parse(JSON.stringify(w.abTemas[qual]()));
}

test('site: usa os segundos da planilha; sem número, fora de 3 a 20 ou planilha antiga = 6, como sempre foi', async () => {
  for (const [v, certo] of [[8, 8], [3, 3], [20, 20], ['7.5', 7.5], [2, 6], [21, 6], [0, 6], ['', 6], ['x', 6], [undefined, 6], [null, 6]] as [unknown, number][])
    assert.equal(await segundosNoSite({ temas: [], bannerSegundos: v }), certo, String(v));
  assert.match(html, /timer = null, segundos = 6, segundosDoLugar = \{\};/);
  assert.match(html, /setTimeout\(\(\)=>\{show\(irAoPrimeiro&&active\?0:active\+1\);irAoPrimeiro=false;start\(\);\},segundosDe\(slides\[active\]\)\*1000\)/);
  assert.match(bloco('ab-banners-programados'), /abBannerTempo\(window\.abTemas\.segundosDosBanners\(\), window\.abTemas\.segundosPorBanner\(\)\)/);
});

test('site: um banner pode ter o seu tempo; em branco ou errado vale o de todos', async () => {
  const b = (lugar: any, segundos?: any) => ({ lugar, segundos, inicio: '', fim: '' });
  assert.deepEqual(await segundosNoSite({ temas: [], banners: [b(1), b(2, 8), b(3, 2), b(4, '10'), b(5, 'x'), b(11, 8), null] }, 'segundosPorBanner'), { 2: 8, 4: 10 });
  assert.deepEqual(await segundosNoSite({ temas: [] }, 'segundosPorBanner'), {});
});

test('site: se o banner novo entra enquanto o antigo (apagado) ainda é procurado, o novo não é tirado', () => {
  assert.match(html, /pedido = img\.getAttribute\('src'\);[\s\S]{0,700}if \(img\.getAttribute\('src'\) !== pedido\) return;[^\n]*\n\s*if \(!found\)/);
});

test('site: planilha lenta e antigo apagado → o novo entra quando ela responde; 6 a 10 que já estão no ar não aparecem duas vezes', () => {
  const js = bloco('ab-banners-programados'), parte = (n: string) => js.match(new RegExp(`/\\*${n}:inicio\\*/([\\s\\S]*?)/\\*${n}:fim\\*/`))![1];
  const atrasados = new Function(parte('ab-banners-trocas') + parte('ab-banners-atrasados') + '; return atrasados;')();
  const lista = { normais: { 7: {} }, temporarios: { 7: { pc: 'a', celular: 'b' }, 3: { pc: 'c', celular: 'd' }, 6: { pc: 'e', celular: 'f' } } };
  assert.deepEqual(atrasados(lista, [1, 7, 3]).map((b: any) => b.ordem), [3], 'o 6 está fora das datas');
  assert.deepEqual(atrasados(null, [3]), []);
  assert.match(js, /decidiuSemPlanilha\(\)\) return;/);
});

/** Só a aba Banners, de mentira. */
function planilha(celulas: Record<string, any> = {}) {
  const c: Record<string, any> = { '3,8': 'Segundos', '3,7': 'Fora das datas', ...celulas };
  const aba = { getRange: (l: number, k: number) => ({ getDisplayValue: () => String(c[l + ',' + k] ?? ''), getValue: () => c[l + ',' + k], setValue: (v: any) => { c[l + ',' + k] = v; } }) };
  const ctx: any = { SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => aba }) } };
  vm.runInNewContext(GS, ctx);
  return { ctx, c };
}

test('planilha: lê a H1 (vírgula vale), recusa número errado e não confunde uma aba antiga, sem a célula', () => {
  const n = (v: any, extra = {}) => planilha({ '1,8': v, ...extra }).ctx.lerSegundosDosBanners_();
  assert.deepEqual([n(8), n('7,5'), n(3), n(20)], [8, 7.5, 3, 20]);
  assert.deepEqual([n(''), n(2), n(30), n('oito'), n(-5)], [0, 0, 0, 0, 0]);
  assert.equal(n(8, { '3,8': 'Aviso' }), 0);
});

// ---- ADM AB
const P = 'public/site/banners/', REG = 'administrativo/fotos-removidas.json';
const b64 = (cab: string) => Buffer.concat([Buffer.from(cab), Buffer.alloc(60)]).toString('base64');
const WEBP = b64('RIFF1234WEBP');
function adm(nomes: string[], recusa = false) {
  const arq = new Map<string, any>(nomes.map((n) => [P + n, 'sha-' + n]));
  arq.set(REG, 'reg'); arq.set('public/site/index.html', 'pagina');
  let reg = '{"removidas":[{"caminho":"public/site/banners/3.webp","sha":"velha"},{"caminho":"public/site/banners/4.webp","sha":"q"}]}', pendente: any[] = [];
  const gravou: any[] = [];
  const ctx: any = {
    Utilities: { formatDate: () => '26/12/2026 09:30', base64Decode: (t: string) => Array.from(new Int8Array(Buffer.from(t, 'base64'))), base64Encode: (b: number[]) => Buffer.from(Int8Array.from(b)).toString('base64'), newBlob: (b: number[]) => ({ getDataAsString: () => Buffer.from(Int8Array.from(b)).toString('utf8') }) },
    __gh: (m: string, c: string, d: any) => {
      if (m !== 'GET') gravou.push({ m, c, d });
      if (c.startsWith('/contents/' + REG)) return { content: Buffer.from(reg).toString('base64') };
      if (m === 'GET' && c.startsWith('/contents/' + P.slice(0, -1))) return [...arq].filter(([k]) => k.startsWith(P)).map(([k, sha]) => ({ name: k.slice(P.length), sha }));
      if (c.startsWith('/git/trees/')) return { truncated: false, tree: [...arq].map(([path, sha]) => ({ path, sha, type: 'blob' })) };
      if (c.startsWith('/git/ref/')) return { object: { sha: 'topo' } };
      if (c === '/git/commits/topo') return { sha: 'topo', tree: { sha: 'arv' } };
      if (c === '/git/blobs') { assert.equal(d.encoding, 'base64'); return { sha: 'blob-novo' }; }
      if (c === '/git/trees') { pendente = d.tree; return { sha: 't' }; }
      if (c === '/git/commits') return { sha: 'c' };
      if (m === 'PATCH') { if (recusa) throw new Error('recusou'); assert.equal(d.force, false); for (const x of pendente) if (x.sha === null) arq.delete(x.path); else if (x.content) reg = x.content; else arq.set(x.path, x.sha); return {}; }
      if (m === 'PUT') { arq.set(c.replace('/contents/', ''), 'put'); return {}; }
      if (m === 'GET' && c.startsWith('/contents/public/site/imagens/temas/livre')) return [];
      throw new Error('inesperado ' + m + ' ' + c);
    },
  };
  vm.runInNewContext(ADM + '\ngh_ = function (m, c, d) { return __gh(m, c, d); }; historico_ = function () {};', ctx);
  return { ctx, gravou, tem: () => [...arq.keys()].filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)).sort(), reg: () => JSON.parse(reg).removidas };
}
const CINCO = ['1.webp', '1-mobile.webp', '3.webp', '3-mobile.webp', '10.webp', 'natal.webp'];

test('caixinha DESMARCADA (ou nenhuma): nada muda, o antigo continua guardado', () => {
  for (const extra of [{}, { apagarAntigo: false }, { apagarAntigo: 'true' }]) {
    const g = adm(CINCO);
    assert.equal(g.ctx.gravarEnvio({ tipo: 'banner', numero: '3', ...extra }, WEBP, '').apagou, undefined);
    assert.deepEqual(g.tem(), [...CINCO, 'temporario-tres.webp'].sort());
    assert.deepEqual(g.gravou.map((x) => x.m), ['PUT']);
  }
});

test('caixinha MARCADA: o novo entra e o antigo daquele número sai (os dois tamanhos), numa gravação só, e dá para voltar', () => {
  const g = adm(CINCO);
  assert.equal(g.ctx.prepararEnvio({ tipo: 'banner', numero: '3' }).antigos, 2);
  assert.equal(g.ctx.gravarEnvio({ tipo: 'banner', numero: '3', apagarAntigo: true }, WEBP, '').apagou, true);
  assert.deepEqual(g.tem(), ['1-mobile.webp', '1.webp', '10.webp', 'natal.webp', 'temporario-tres.webp']);
  assert.equal(g.gravou.filter((x) => x.m === 'PATCH').length, 1);
  assert.deepEqual(g.reg().map((r: any) => [r.caminho.slice(P.length), r.sha]), [['3.webp', 'sha-3.webp'], ['3-mobile.webp', 'sha-3-mobile.webp'], ['4.webp', 'q']]);
  // a do celular vem depois: já não tem antigo, então é um envio comum
  assert.equal(g.ctx.prepararEnvio({ tipo: 'banner', numero: '3', celular: true }).antigos, 0);
  g.ctx.gravarEnvio({ tipo: 'banner', numero: '3', celular: true, apagarAntigo: true }, WEBP, '');
  assert.ok(g.tem().includes('temporario-tres-mobile.webp'));
  g.ctx.voltarImagem(P + '3.webp');
  assert.ok(g.tem().includes('3.webp'));
});

test('não confunde o 1 com o 10, não apaga o último antigo do site e, se o GitHub recusar, nada muda', () => {
  let g = adm(CINCO);
  g.ctx.gravarEnvio({ tipo: 'banner', numero: '1', apagarAntigo: true }, WEBP, '');
  assert.ok(g.tem().includes('10.webp'));
  g = adm(['3.webp', '3-mobile.webp', 'natal.webp', 'temporario-seis.webp']);
  assert.throws(() => g.ctx.gravarEnvio({ tipo: 'banner', numero: '3', apagarAntigo: true }, WEBP, ''), /último banner antigo/);
  assert.equal(g.gravou.length, 0);
  g = adm(CINCO, true);
  assert.throws(() => g.ctx.gravarEnvio({ tipo: 'banner', numero: '3', apagarAntigo: true }, WEBP, ''), /recusou/);
  assert.deepEqual(g.tem(), [...CINCO].sort());
});

test('imagem que não é banner de 1 a 10 nunca apaga nada, mesmo com o pedido errado', () => {
  const g = adm(CINCO);
  g.ctx.gravarEnvio({ tipo: 'livre', peca: 'fundo', numero: '3', apagarAntigo: true }, WEBP, '');
  assert.ok(CINCO.every((x) => g.tem().includes(x)));
  const antes = g.tem();
  assert.throws(() => g.ctx.gravarEnvio({ tipo: 'data', data: 'pascoa', numero: '3', apagarAntigo: true }, WEBP, ''));   // opção tirada em 29/12
  assert.deepEqual(g.tem(), antes);
});

test('janelinha: a caixinha vem escondida e desmarcada, e volta a ficar assim a cada imagem', () => {
  assert.match(ADM, /<label id="cApagar" class="aviso" hidden><input type="checkbox" id="apagar">/);
  assert.match(ADM, /function limpar\(\)\{[^\n]*\$\('cApagar'\)\.hidden=true;\$\('apagar'\)\.checked=false/);
});
