// Textos das Informações e número do WhatsApp pela planilha MENSAGENS DO SITE, aba "Informações" (Luciano 24/12/2026, tarefa 155).
// Regra dele: planilha fora do ar, sem a aba ou célula vazia → o site mostra os textos e o número de sempre.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { resetSheetSwitchCache, sheetSaysConsultantOff, trocarWhatsapp } from '../../worker/consultorSheetSwitch.ts';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const GS = ler('mensagens-do-site/mensagens-do-site.gs'), html = ler('public/site/index.html'), raiz = ler('index.html');
const bloco = html.match(/<script id="ab-informacoes">([\s\S]*?)<\/script>/)![1];
const PAGINAS = ['agendamento', 'comprar', 'entrega', 'duvidas', 'sobre-loja'];
const igual = (a: unknown, b: unknown, m?: string) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);

/** Os textos escritos no site, tirados da própria página. */
function pecasDoSite() {
  const c: any = {};
  vm.runInNewContext(html.match(/const hubCards=\[[\s\S]*?\n  \];/)![0].replace('const ', 'var ') + html.match(/const topics=\{[\s\S]*?\n  \};/)![0].replace('const ', 'var '), c);
  return { topics: c.topics, hubCards: c.hubCards, content: { querySelector: () => null, querySelectorAll: () => [] } };
}

/** Planilha de mentira: aba do site + aba "Informações". */
function planilha() {
  const abas: any[] = [];
  const nova = (nome: string, linhas: any[][] = []) => {
    const a: any = { nome, linhas, getName: () => nome, getLastRow: () => { let n = 0; linhas.forEach((l, i) => { if (l?.some((v) => v !== '' && v != null)) n = i + 1; }); return n; }, setColumnWidth() {}, setFrozenRows() {}, getIndex: () => abas.indexOf(a) + 1 };
    a.getRange = (r: number, c: number, nr = 1, nc = 1) => {
      const f: any = new Proxy({}, { get: (_t, k) => k === 'getDisplayValues' || k === 'getValues' ? () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => String(linhas[r - 1 + i]?.[c - 1 + j] ?? '')))
        : k === 'setValues' ? (v: any[][]) => { v.forEach((l, i) => l.forEach((x, j) => { (linhas[r - 1 + i] ||= [])[c - 1 + j] = x; })); return f; }
        : k === 'setValue' ? (x: any) => f.setValues([[x]]) : () => f });
      return f;
    };
    a.getDataRange = () => a.getRange(1, 1, Math.max(a.getLastRow(), 1), 7);
    return a;
  };
  abas.push(nova('MENSAGENS', [['Letreiro', 'Olá', '', 'ATIVO', '45'], ['Frete', '', '', 'ATIVO', '']]));
  const p = { getSheets: () => abas, getSheetByName: (n: string) => abas.find((a) => a.nome === n) || null, insertSheet: (n: string) => { const a = nova(n); abas.push(a); return a; }, getDataRange: () => abas[0].getDataRange() };
  const regra: any = new Proxy({}, { get: () => () => regra });
  const ctx: any = { SpreadsheetApp: { getActiveSpreadsheet: () => p, newDataValidation: () => regra }, ContentService: { createTextOutput: (t: string) => ({ setMimeType: () => JSON.parse(t) }), MimeType: {} } };
  vm.runInNewContext(GS, ctx);
  return { ctx, abas, info: () => abas.find((a) => a.nome === 'Informações') };
}

/** A página de mentira, com o bloco de verdade. */
function pagina(o: { guardado?: unknown; busca?: string } = {}) {
  const pecas = pecasDoSite(), ouvintes: Record<string, any> = {}, noDoc: Record<string, any> = {}, caixa: Record<string, string> = o.guardado ? { abInformacoes: JSON.stringify(o.guardado) } : {};
  const w: any = { abInfoPecas: pecas, location: { search: o.busca ?? '', hash: '' }, addEventListener: (n: string, f: any) => { ouvintes[n] = f; }, localStorage: { getItem: (k: string) => caixa[k] ?? null, setItem: (k: string, v: string) => { caixa[k] = v; }, removeItem: (k: string) => { delete caixa[k]; } } };
  vm.runInNewContext(bloco, { window: w, document: { addEventListener: (n: string, f: any) => { noDoc[n] = f; } }, URLSearchParams });
  return { pecas, w, caixa, planilha: (informacoes: unknown) => ouvintes['ab-planilha']({ detail: { letreiro: 'x', informacoes } }),
    clicar: (href: string) => { const a = { href }; noDoc.click({ target: { closest: (s: string) => (href.includes(s.match(/\*="([^"]+)"/)![1]) ? a : null) } }); return a.href; } };
}
const pronta = () => { const g = planilha(); g.ctx.prepararAbaInformacoes(); return g; };

test('ao preparar a aba nada muda no site: as 5 páginas e os cards ficam iguais, letra por letra', () => {
  const g = pronta(), p = pagina(), original = pecasDoSite();
  const info = g.ctx.doGet().informacoes;
  assert.equal(info.ativo, true);
  assert.equal(info.perguntas.length, 5);
  for (const k of PAGINAS) assert.ok(info.paginas[k], k);
  p.planilha(info);
  igual(p.pecas.topics, original.topics);
  igual(p.pecas.hubCards, original.hubCards);
  assert.equal(p.w.abWhatsappLoja(), '5547999321202');
  assert.ok(g.info().linhas.slice(5).every((l: any[]) => l[7] === 'OK' || /^Tópico extra [1-5]$/.test(l[0])));
});

test('mudar o texto na planilha muda só aquela página', () => {
  const g = pronta(), p = pagina(), original = pecasDoSite(), l = g.info().linhas.find((x: any[]) => x[0] === 'Como comprar');
  Object.assign(l, { 1: 'Compre fácil', 2: 'Frase nova', 3: '-', 4: 'Um\n- dois\n- *três*\n# Quatro\ncinco', 5: 'Chamar agora' });
  p.planilha(g.ctx.doGet().informacoes);
  const t = p.pecas.topics.comprar;
  assert.equal(t.title, 'Compre fácil'); assert.equal(t.intro, '');
  assert.ok(t.html.includes('<div class="ab-info-body"><p>Um</p><ul><li>dois</li><li><strong style="color:#e5bd67">três</strong></li></ul><h3 style="margin-top:22px">Quatro</h3><p>cinco</p><a class="ab-info-action"'));
  assert.ok(t.html.includes('fa-whatsapp"></i> Chamar agora <i class='));
  assert.deepEqual(Array.from(p.pecas.hubCards.find((c: any) => c[0] === 'comprar')).slice(2, 4), ['Compre fácil', 'Frase nova']);
  for (const k of ['agendamento', 'entrega', 'duvidas', 'sobre-loja', 'frascos', 'fidelidade']) igual(p.pecas.topics[k], original.topics[k], k);
});

test('perguntas: nova entra, apagada sai, sem resposta não aparece; todas apagadas → as do site; "Preparar" não traz de volta', () => {
  const g = pronta(), linhas = g.info().linhas as any[][];
  linhas.splice(linhas.findIndex((l) => l[1] === 'Vocês enviam para outras cidades?'), 1);
  linhas.push(['pergunta', 'Tem amostra?', '', '', 'Sim.', ''], ['Pergunta', 'Sem resposta', '', '', '', ''], ['Pagina X', 'a', '', '', 'b', '']);
  g.ctx.prepararAbaInformacoes();
  const info = g.ctx.doGet().informacoes, p = pagina();
  p.planilha(info);
  const h = p.pecas.topics.duvidas.html;
  assert.ok(h.includes('<details><summary>Tem amostra?</summary><p>Sim.</p></details>'));
  assert.doesNotMatch(h, /outras cidades|Sem resposta/);
  assert.match(linhas.find((l) => l[1] === 'Sem resposta')![7], /falta a resposta/);
  assert.match(linhas.find((l) => l[0] === 'Pagina X')![7], /Não conheço/);
  p.planilha({ ...info, perguntas: [] });
  igual(p.pecas.topics.duvidas, pecasDoSite().topics.duvidas);
});

test('célula vazia, chave DESATIVADO, sem a aba e aba estranha → textos do site; ?textos=previa mostra mesmo desativado', () => {
  const g = pronta(), original = pecasDoSite(), l = g.info().linhas.find((x: any[]) => x[0] === 'Entrega e retirada');
  l[4] = 'Texto novo';
  g.info().linhas[0][1] = 'DESATIVADO';
  const info = g.ctx.doGet().informacoes, p = pagina();
  p.planilha(info); igual(p.pecas.topics, original.topics);
  const v = pagina({ busca: '?textos=previa' }); v.planilha(info); assert.match(v.pecas.topics.entrega.html, /<p>Texto novo<\/p>/);
  g.info().linhas[0][1] = 'ATIVO'; Object.assign(l, { 1: '', 2: '', 3: '', 4: '', 5: '' });
  p.planilha(g.ctx.doGet().informacoes); igual(p.pecas.topics, original.topics); igual(p.pecas.hubCards, original.hubCards);
  for (const ruim of [undefined, null, 5, 'x', [], { ativo: true }, { ativo: true, paginas: { comprar: null }, perguntas: 'x' }]) { p.planilha(ruim); igual(p.pecas.topics, original.topics); }
});

test('sem internet com a planilha: vale a última leitura; planilha sem a aba esquece o que estava guardado', () => {
  const p = pagina({ guardado: { ativo: true, whatsapp: '5547988887777', paginas: { comprar: { texto: 'Guardado' } }, perguntas: [] } });
  assert.match(p.pecas.topics.comprar.html, /Guardado/);
  assert.equal(p.w.abWhatsappLoja(), '5547988887777');
  p.planilha(undefined);
  igual(p.pecas.topics, pecasDoSite().topics);
  assert.equal(p.w.abWhatsappLoja(), '5547999321202');
  assert.deepEqual(p.caixa, {});
});

test('texto da planilha nunca vira código na página', () => {
  const p = pagina(), mau = '<img src=x onerror=alert(1)>"';
  p.planilha({ ativo: true, whatsapp: '', paginas: { comprar: { titulo: mau, card: mau, abertura: mau, texto: '# ' + mau + '\n- *' + mau + '*\n' + mau, botao: mau } }, perguntas: [{ p: mau, r: mau }] });
  const tudo = JSON.stringify([p.pecas.topics.comprar, p.pecas.topics.duvidas, p.pecas.hubCards]);
  assert.doesNotMatch(tudo, /<img src=x/);
  assert.ok(tudo.includes('&lt;img src=x'));
});

test('WhatsApp: só vale escrito igual nas duas linhas e com número possível; o aviso explica', () => {
  const g = pronta(), l = g.info().linhas;
  const por = (a: string, b: string) => { l[1][1] = a; l[2][1] = b; g.ctx.conferirInformacoes(); return [g.ctx.doGet().informacoes.whatsapp, l[1][2]]; };
  assert.deepEqual(por('(47) 98888-7777', '47988887777'), ['5547988887777', 'OK: os pedidos vão para (47) 98888-7777. Faça um pedido de teste.']);
  for (const [a, b, aviso] of [['(47) 98888-7777', '(47) 98888-7778', /não são iguais/], ['(47) 98888-7777', '', /não são iguais/], ['8888-7777', '8888-7777', /com DDD/], ['(47) 78888-7777', '(47) 78888-7777', /com DDD/], ['', '', /número de sempre/]] as const) {
    const [n, t] = por(a, b); assert.equal(n, '', a); assert.match(t, aviso);
  }
});

test('WhatsApp trocado vale em todos os links da página; número estranho não vale; "Compartilhar" não muda', () => {
  const p = pagina();
  p.planilha({ ativo: false, whatsapp: '5547988887777' });
  assert.equal(p.clicar('https://wa.me/5547999321202?text=oi'), 'https://wa.me/5547988887777?text=oi', 'vale mesmo com os textos desativados');
  assert.equal(p.clicar('https://wa.me/?text=oi'), 'https://wa.me/?text=oi');
  p.planilha({ ativo: true, whatsapp: '123' });
  assert.equal(p.clicar('https://wa.me/5547999321202'), 'https://wa.me/5547999321202');
  // carrinho e PEDIR montam o link na hora; o chat (outra página) lê o mesmo número guardado
  assert.equal((html.match(/window\.abWhatsappLoja ?\? ?window\.abWhatsappLoja\(\)/g) || []).length, 2);
  assert.match(raiz, /localStorage\.getItem\('abInformacoes'\)/);
});

test('erro na aba Informações nunca derruba letreiro e frete; e a 1ª aba continua sendo a do site', () => {
  const g = pronta();
  assert.equal(g.abas[0].nome, 'MENSAGENS');
  g.info().getRange = () => { throw new Error('quebrou'); };
  const r = g.ctx.doGet();
  assert.deepEqual([r.letreiro, r.statusFrete, 'informacoes' in r], ['Olá', 'ativo', false]);
  assert.equal('informacoes' in planilha().ctx.doGet(), false, 'sem a aba não manda nada');
});

test('a página não lê a planilha de novo: usa a leitura do motor de temas', () => {
  assert.doesNotMatch(bloco, /fetch\(/);
  assert.match(html, /dispatchEvent\(new CustomEvent\("ab-planilha", \{ detail: dados \}\)\)/);
  assert.ok(html.indexOf('id="ab-informacoes"') < html.indexOf('id="ab-temas-motor"'), 'escuta antes de o motor ler');
});

const fetchOriginal = globalThis.fetch;
beforeEach(() => { resetSheetSwitchCache(); globalThis.fetch = fetchOriginal; });
test('chat: a resposta sai com o número novo; sem número novo ou planilha fora, com o de sempre', async () => {
  const texto = 'Fale em https://wa.me/5547999321202';
  const responder = (informacoes: unknown) => { globalThis.fetch = (async () => new Response(JSON.stringify({ statusConsultor: 'ativo', informacoes }))) as typeof fetch; };
  assert.equal(trocarWhatsapp(texto), texto);
  responder({ whatsapp: '5547988887777' }); assert.equal(await sheetSaysConsultantOff('https://p/1'), false);
  assert.equal(trocarWhatsapp(texto), 'Fale em https://wa.me/5547988887777');
  globalThis.fetch = (async () => { throw new Error('fora'); }) as typeof fetch; await sheetSaysConsultantOff('https://p/2');
  assert.equal(trocarWhatsapp(texto), 'Fale em https://wa.me/5547988887777', 'planilha fora: vale o último lido');
  responder(undefined); await sheetSaysConsultantOff('https://p/3');
  assert.equal(trocarWhatsapp(texto), texto);
  globalThis.fetch = fetchOriginal;
});
