// Banner temporário (Luciano 25/12/2026, tarefa 159): "eu quero mexer num desses 5 e botar data, início e fim".
// Entra no lugar de um dos 5 só nas datas da aba "Banners" (MENSAGENS DO SITE); acabou, o de sempre volta sozinho.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { bannerList, bannerTargetName, LUGARES_TEMPORARIOS } from './bannerNames';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const html = ler('public/site/index.html'), GS = ler('mensagens-do-site/mensagens-do-site.gs'), ADM = ler('administrativo/adm-ab.gs');
const bloco = (id: string) => html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`))![1];
const puro = (v: unknown) => JSON.parse(JSON.stringify(v));

function motor(busca = '', caixa: Record<string, string> = {}, resposta?: unknown): any {
  const w: any = { location: { search: busca }, localStorage: { getItem: (k: string) => caixa[k] ?? null, setItem: (k: string, v: string) => { caixa[k] = v; }, removeItem: (k: string) => { delete caixa[k]; } } };
  const fetch = resposta === undefined ? undefined : () => Promise.resolve({ ok: true, json: () => Promise.resolve(resposta) });
  vm.runInNewContext(bloco('ab-temas-motor'), { window: w, URLSearchParams, setTimeout: () => 0, clearTimeout() {}, fetch, console });
  return w.abTemas;
}
const b = (lugar: number, inicio: string, fim: string, situacao = 'ATIVO') => ({ lugar, inicio, fim, situacao });
const lugares = (dados: unknown, dia: string) => puro(motor().lugaresTemporarios(dados, new Date(dia + 'T12:00:00'), false));

test('site: o temporário entra no 1º dia, fica até o último e depois volta o de sempre', () => {
  const d = { banners: [b(3, '10/01/2027', '31/01/2027')] };
  assert.deepEqual(['2027-01-09', '2027-01-10', '2027-01-31', '2027-02-01'].map((x) => lugares(d, x)), [[], [3], [3], []]);
});

test('site: SEM data nenhuma = o banner novo aparece sempre (Luciano 16h50: quem decide é a planilha)', () => {
  assert.deepEqual(lugares({ banners: [b(3, '', ''), b(6, ' ', '')] }, '2027-01-15'), [3, 6]);
});

test('site: só uma data, DESATIVADO, lugar estranho ou planilha fora = banner de sempre', () => {
  for (const x of [b(3, '', '31/01/2027'), b(3, 'x', 'y'), b(3, '', '', 'DESATIVADO'), b(3, '10/01/2027', ''), b(3, '10/01/2027', '31/01/2027', 'DESATIVADO'), b(11, '10/01/2027', '31/01/2027'), b(0, '10/01/2027', '31/01/2027'), null])
    assert.deepEqual(lugares({ banners: [x] }, '2027-01-15'), []);
  for (const d of [null, {}, { banners: 'x' }]) assert.deepEqual(lugares(d, '2027-01-15'), []);
});

test('site: ?banners=previa mostra todos só para quem abriu; planilha fora usa a última leitura do aparelho', async () => {
  assert.deepEqual(puro(motor('?banners=previa').lugaresDeHoje()), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(puro(motor('').lugaresDeHoje()), []);
  const caixa: Record<string, string> = {};
  const m = motor('', caixa, { temas: [], banners: [b(2, '01/01/2020', '31/12/2090')] });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(puro(m.lugaresDeHoje()), [2]);
  assert.deepEqual(puro(motor('', caixa).lugaresDeHoje()), [2]);
});

test('site: só troca se a imagem do temporário existe, e no mesmo lugar', () => {
  const js = bloco('ab-banners-programados').match(/\/\*ab-banners-trocas:inicio\*\/([\s\S]*?)\/\*ab-banners-trocas:fim\*\//)![1];
  const trocas = new Function(js + '; return trocas;')();
  const lista = bannerList(['3.webp', 'temporario-tres.webp', 'temporario-tres-mobile.webp', 'temporario-cinco-mobile.webp']);
  assert.deepEqual(puro(trocas(lista, [3, 1, 5])).map((x: any) => [x.ordem, x.pc, x.celular]), [[3, 'temporario-tres.webp', 'temporario-tres-mobile.webp'], [5, 'temporario-cinco-mobile.webp', 'temporario-cinco-mobile.webp']]);
  assert.deepEqual(trocas({ normais: {}, datas: {} }, [1, 2, 3]), []);
  assert.deepEqual(trocas(null, [1]), []);
  assert.deepEqual(lista.normais, {}, 'o temporário nunca vira banner normal');
});

test('nome do arquivo: temporário nunca grava por cima do banner de sempre, nem numa versão antiga do site', () => {
  const alvo = (n: string) => bannerTargetName(n)?.target ?? null;
  assert.equal(alvo('temporario 3.png'), 'temporario-tres.webp');
  assert.equal(alvo('Banner temporário 5 celular.jpg'), 'temporario-cinco-mobile.webp');
  LUGARES_TEMPORARIOS.forEach((l, i) => {
    assert.deepEqual([alvo(`temporario-${l}.webp`), bannerTargetName(`temporario-${l}.webp`)?.slot], [`temporario-${l}.webp`, i + 1]);
    assert.doesNotMatch(`temporario-${l}-mobile`, /\d/, 'sem número: o ajudante antigo ignora');
  });
  for (const n of ['temporario.png', 'temporario 11.png', 'temporario 1 e 2.png']) assert.equal(alvo(n), null);
});

/** Planilha de mentira. */
function planilha() {
  const abas: any[] = [];
  const nova = (nome: string) => {
    const linhas: any[][] = [];
    const a: any = { nome, linhas, getName: () => nome, getIndex: () => abas.indexOf(a) + 1, getMaxColumns: () => 40, getLastRow: () => linhas.reduce((n, l, i) => (l?.some((v) => v !== '' && v != null) ? i + 1 : n), 0) };
    for (const k of ['setColumnWidth', 'setColumnWidths', 'setFrozenRows']) a[k] = () => {};
    a.getRange = (r: number, c: number, nr = 1, nc = 1) => {
      assert.ok(nr > 0 && nc > 0);
      const valores = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => linhas[r - 1 + i]?.[c - 1 + j] ?? ''));
      const f: any = new Proxy({}, { get: (_t, k) => ({
        getValues: valores, getDisplayValues: () => valores().map((l) => l.map(String)), getDisplayValue: () => String(valores()[0][0]),
        getSheet: () => a, getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc,
        setValues: (v: any[][]) => { assert.equal(v.length, nr); v.forEach((l, i) => { assert.equal(l.length, nc); l.forEach((x, j) => { (linhas[r - 1 + i] ||= [])[c - 1 + j] = x; }); }); return f; },
        setValue: (x: any) => { (linhas[r - 1] ||= [])[c - 1] = x; return f; },
      } as any)[k] ?? (() => f) });
      return f;
    };
    a.getDataRange = () => a.getRange(1, 1, Math.max(a.getLastRow(), 1), 7);
    abas.push(a);
    return a;
  };
  nova('MENSAGENS').linhas.push(['Letreiro', 'Olá', '', 'ATIVO', '45']);
  const temas = nova('Temas');
  temas.linhas[0] = ['Controle', 'AUTOMÁTICO'];
  temas.linhas[5] = ['Natal', '03/11/2020', '26/12/2090', 'ATIVO'];
  const p = { getSheets: () => abas, getSheetByName: (n: string) => abas.find((a) => a.nome === n) || null, insertSheet: nova, getDataRange: () => abas[0].getDataRange() };
  const regra: any = new Proxy({}, { get: () => () => regra });
  const z = (n: number) => String(n).padStart(2, '0');
  const ctx: any = { Date, SpreadsheetApp: { getActiveSpreadsheet: () => p, newDataValidation: () => regra }, Session: { getScriptTimeZone: () => '' },
    Utilities: { formatDate: (d: Date) => `${z(d.getDate())}/${z(d.getMonth() + 1)}/${d.getFullYear()}` },
    ContentService: { createTextOutput: (t: string) => ({ setMimeType: () => JSON.parse(t) }), MimeType: {} } };
  vm.runInNewContext(GS, ctx);
  return { ctx, abas, banners: () => abas.find((a) => a.nome === 'Banners') };
}

test('planilha: "Preparar" cria os 10, os 5 de hoje já com nome, no fim (a 1ª aba continua a do site), e nada muda no site', () => {
  const g = planilha();
  assert.equal(g.ctx.doGet().banners, undefined, 'sem a aba não manda nada');
  g.ctx.prepararAbaBanners();
  assert.equal(g.abas[0].nome, 'MENSAGENS');
  const l = g.banners().linhas.slice(4, 14);
  assert.deepEqual(puro(l.map((x: any[]) => x[0])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(l.every((x: any[], i: number) => !!x[1] === i < 5 && x[5] === 'ATIVO' && x[6] === 'Fica o de sempre' && x[9] === (i < 5 ? 'Sem data: fica no ar sempre.' : 'Livre.')));
  // Sem data = vale a imagem nova; enquanto ela não existe, nada muda (trocas só usa o que está na pasta).
  assert.equal(bannerList(['1.webp', '3.webp']).temporarios, undefined);
  assert.equal(g.banners().getLastRow(), 14, 'nada embaixo dos 10: a lista cinza dos banners de data saiu (Luciano 29/12)');
});

test('planilha → site: ele põe as datas (até sem barra) e o lugar 3 troca; "Preparar" de novo não apaga o que ele escreveu', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const a = g.banners(), l = a.linhas[6];
  l[1] = 'Meu nome'; l[2] = 'Lançamento X'; l[3] = 10012027; l[4] = 31012027;
  g.ctx.onEdit({ range: a.getRange(7, 4, 1, 2) });
  assert.ok(l[3] instanceof Date && l[4] instanceof Date);
  assert.deepEqual(puro(g.ctx.doGet().banners[2]), { lugar: 3, inicio: '10/01/2027', fim: '31/01/2027', situacao: 'ATIVO', fora: 'Fica o de sempre' });
  assert.ok(lugares(g.ctx.doGet(), '2027-01-15').includes(3));
  assert.ok(!lugares(g.ctx.doGet(), '2027-02-15').includes(3));
  g.ctx.prepararAbaBanners();
  assert.deepEqual(puro(a.linhas[6].slice(1, 3)), ['Meu nome', 'Lançamento X']);
  assert.ok(!lugares(g.ctx.doGet(), '2027-02-15').includes(3));
});

test('planilha: o aviso diz em português o que vai acontecer', () => {
  const { ctx } = planilha();
  const a = (o: object) => ctx.avisoDoBanner_({ inicio: '10/01/2027', fim: '31/01/2027', situacao: 'ATIVO', comData: 'X', deSempre: 'Y', fora: 'Fica o de sempre', lugar: 3, ...o }, new Date(2027, 0, 5));
  assert.match(a({}), /^OK: entra em 10\/01\/2027 e fica até 31\/01\/2027\. Depois, volta o de sempre\.$/);
  assert.match(a({ inicio: '01/01/2027' }), /NO AR até 31\/01\/2027/);
  assert.match(a({ inicio: '01/01/2027', fim: '04/01/2027' }), /Já acabou/);
  assert.match(a({ fim: '' }), /Falta o Fim/);
  assert.match(a({ inicio: '', fim: '' }), /^Sem data: fica no ar sempre\.$/);
  assert.match(a({ inicio: 'dia 10' }), /Data escrita errada/);
  assert.match(a({ fim: '01/01/2027' }), /Fim está antes/);
  assert.match(a({ situacao: 'DESATIVADO' }), /DESATIVADO/);
});

test('erro na aba Banners nunca derruba letreiro, frete e temas; mexer na aba Temas não escreve nada na aba Banners', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  g.abas[1].linhas[5][2] = '01/01/2021';
  g.ctx.onEdit({ range: g.abas[1].getRange(6, 5) });
  assert.equal(g.banners().getLastRow(), 14);
  g.banners().getRange = () => { throw new Error('defeito'); };
  const r = g.ctx.doGet();
  assert.equal(r.letreiro, 'Olá'); assert.ok(r.temas); assert.equal(r.banners, undefined);
});

test('"Fora das datas: Não aparece": o número some fora do período; na dúvida (sem data, data errada, DESATIVADO, planilha fora) fica no ar', () => {
  const vazios = (x: object, dia: string) => puro(motor().lugaresVazios({ banners: [{ ...b(3, '10/01/2027', '31/01/2027'), fora: 'Não aparece', ...x }] }, new Date(dia + 'T12:00:00'), false));
  assert.deepEqual(['2027-01-09', '2027-01-10', '2027-01-31', '2027-02-01'].map((d) => vazios({}, d)), [[3], [], [], [3]]);
  for (const x of [{ inicio: '' }, { fim: '' }, { inicio: '', fim: '' }, { fim: '01/01/2027' }, { inicio: 'x' }, { situacao: 'DESATIVADO' }, { fora: 'Fica o de sempre' }, { fora: undefined }]) assert.deepEqual(vazios(x, '2027-03-01'), [], JSON.stringify(x));
  assert.deepEqual(puro(motor().lugaresVazios(null, new Date(), false)), []);
  assert.deepEqual(puro(motor('?banners=previa').vaziosDeHoje()), []);
});

test('aba da 1ª versão (5 linhas, sem "Fora das datas"): "Preparar" vira 10 linhas e guarda tudo o que ele escreveu', () => {
  const g = planilha();
  const a = g.abas[0].constructor && (g.ctx.prepararAbaBanners(), g.banners());
  a.linhas.length = 0;
  a.linhas[2] = ['Lugar', 'Banner de sempre', 'Banner temporário', 'Início', 'Fim', 'Situação', 'Aviso'];
  for (let i = 1; i <= 5; i++) a.linhas[3 + i] = [i, 'Nome ' + i, i === 2 ? 'Lançamento' : '', i === 2 ? '10/01/2027' : '', i === 2 ? '31/01/2027' : '', i === 4 ? 'DESATIVADO' : 'ATIVO', 'aviso antigo'];
  a.linhas[10] = ['BANNERS DE DATA', 'Só para ver']; a.linhas[11] = ['', 'Carnaval', '', '', '', 'ATIVO', ''];
  assert.deepEqual([lugares(g.ctx.doGet(), '2027-01-15'), lugares(g.ctx.doGet(), '2027-02-15')], [[1, 2, 3, 5], [1, 3, 5]], 'antes de preparar já vale');
  g.ctx.prepararAbaBanners();
  assert.deepEqual(puro(a.linhas[5].slice(0, 7)), [2, 'Nome 2', 'Lançamento', '10/01/2027', '31/01/2027', 'ATIVO', 'Fica o de sempre']);
  assert.equal(a.linhas[7][5], 'DESATIVADO');
  assert.deepEqual(puro(a.linhas.slice(4, 14).map((l: any[]) => l[0])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(a.linhas.filter((l: any[]) => l?.[0] === 'BANNERS DE DATA').length, 0);
  assert.equal(a.getLastRow(), 14, 'não sobra resto da lista antiga');
  a.linhas[8][6] = 'Não aparece'; a.linhas[8][3] = '10/01/2027'; a.linhas[8][4] = '31/01/2027';
  assert.deepEqual(puro(motor().lugaresVazios(g.ctx.doGet(), new Date(2027, 2, 1), false)), [5]);
  g.ctx.prepararAbaBanners();
  assert.equal(a.linhas[8][6], 'Não aparece');
});

test('ADM AB: menu 9 manda o banner com data para o arquivo certo, sem tocar no banner de sempre; menu 10 mostra com nome claro', () => {
  const ctx: any = {};
  vm.runInNewContext(ADM + '\ngh_ = function () { return []; };', ctx);
  for (let n = 1; n <= 10; n++) for (const celular of [false, true]) {
    const d = ctx.prepararEnvio({ tipo: 'banner', numero: String(n), celular }), t = bannerTargetName(d.arquivo)!;
    assert.deepEqual([t.slot, t.mobile, t.target, t.temporario], [n, celular, d.arquivo, true]);
    assert.match(d.ver, /\?banners=previa$/);
    assert.equal(ctx.fichaDaImagem_({ path: d.caminho, sha: 'x', size: 1 }, {}, {}).nome, d.titulo.replace(' (', ', o novo ('));
  }
  for (const numero of ['0', '11', '', 'x', undefined]) assert.throws(() => ctx.prepararEnvio({ tipo: 'banner', numero }));
  // Luciano 16h14: uma opção só ("é só mais uma opção para confundir"), e nenhuma pergunta sobre datas (16h50: "eu é que determino na planilha"). O antigo nunca é apagado.
  assert.doesNotMatch(ADM, /Banner temporário|Banner normal/);
  assert.doesNotMatch(ADM, /Quando ele aparece|id="quanto"|cQuanto|p\.tempo/);
});

test('aba Banners: segundos para todos (H1) e por banner (coluna H); "Preparar" guarda o que ele escolheu (Luciano 26/12)', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const a = g.banners(), l = a.linhas, por = () => puro(g.ctx.doGet().banners).filter((x: any) => x.segundos).map((x: any) => [x.lugar, x.segundos]);
  assert.deepEqual([l[0][5], l[0][7], l[2][7], l[2][9], g.ctx.doGet().bannerSegundos], ['Segundos de cada banner', 6, 'Segundos', 'Aviso', 6]);
  assert.deepEqual(por(), [], 'em branco = o de cima');
  l[0][7] = 8; l[5][7] = 10; l[7][7] = '7,5'; l[8][7] = 90;
  g.ctx.onEdit({ range: a.getRange(1, 8) });
  assert.match(l[0][9], /cada banner fica 8 segundos/);
  assert.match(l[8][9], /Segundos: escreva de 3 a 20/); assert.doesNotMatch(l[5][9], /Segundos/);
  for (let i = 0; i < 2; i++) { assert.deepEqual([g.ctx.doGet().bannerSegundos, por()], [8, [[2, 10], [4, 7.5]]]); g.ctx.prepararAbaBanners(); }
  l[0][7] = 90; g.ctx.conferirBanners();
  assert.match(l[0][9], /de 3 a 20.*usa 6 segundos/); assert.equal(g.ctx.doGet().bannerSegundos, undefined);
});

test('aba de 25/12 (Aviso na coluna H): antes de "Preparar" nada quebra; depois o Aviso vai para a J e o que ele escreveu fica', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const a = g.banners(); a.linhas.length = 0;
  a.linhas[2] = ['Banner', 'Banner de sempre', 'Banner novo', 'Início', 'Fim', 'Situação', 'Fora das datas', 'Aviso'];
  for (let i = 1; i <= 10; i++) a.linhas[3 + i] = [i, 'Nome ' + i, i === 6 ? 'Feliz 2027' : '', i === 6 ? '01/01/2027' : '', i === 6 ? '08/01/2027' : '', 'ATIVO', i === 6 ? 'Não aparece' : 'Fica o de sempre', '10'];
  g.ctx.conferirBanners();
  assert.equal(a.linhas[2][7], 'Aviso'); assert.match(a.linhas[4][7], /Sem data/); assert.ok(a.linhas[4][8] === undefined);
  assert.ok(g.ctx.doGet().banners.every((b: any) => b.segundos === undefined) && g.ctx.doGet().bannerSegundos === undefined);
  g.ctx.prepararAbaBanners();
  assert.deepEqual(puro(a.linhas[9].slice(1, 8)), ['Nome 6', 'Feliz 2027', '01/01/2027', '08/01/2027', 'ATIVO', 'Não aparece', '']);
  assert.ok(a.linhas.slice(4).every((l: any[]) => !l[7]), 'nenhum aviso velho sobra na coluna dos segundos');
  assert.match(a.linhas[4][9], /Sem data/);
});

test('aba Banners: coluna I "Posição"; "Preparar" cria a coluna na aba de 26/12 sem perder nada e guarda o que ele escreveu', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const a = g.banners(), l = a.linhas;
  assert.deepEqual(puro(l[2].slice(7)), ['Segundos', 'Posição', 'Aviso']);
  // a aba como está hoje (Aviso na I), com os segundos dele
  for (const x of l) if (x) x.splice(8, 1);
  l[6][2] = 'Consultor'; l[6][7] = 8; l[9][3] = '01/01/2027'; l[9][4] = '08/01/2027';
  g.ctx.conferirBanners();
  assert.match(l[4][8], /Sem data/); assert.ok(g.ctx.doGet().banners.every((b: any) => b.posicao === undefined));
  g.ctx.prepararAbaBanners();
  assert.deepEqual([l[2][8], l[4][8], l[6][2], l[6][7], l[9][3]], ['Posição', '', 'Consultor', 8, '01/01/2027']);
  l[6][8] = 1;
  g.ctx.onEdit({ range: a.getRange(7, 9) });
  assert.match(l[6][9], /Posição 1 no site \(o primeiro\)/);
  for (let i = 0; i < 2; i++) { assert.deepEqual(puro(g.ctx.doGet().banners).filter((b: any) => b.posicao).map((b: any) => [b.lugar, b.posicao, b.segundos]), [[3, 1, 8]]); g.ctx.prepararAbaBanners(); }
  assert.equal(a.getLastRow(), 14);
});

// Luciano 29/12: "tira o cinza, porque vai me confundir... tem de 1 a 10 e faço normal e pronto".
test('aba como está hoje, com a lista cinza na linha 16: some sozinha ao abrir a planilha, e os 10 banners ficam iguais', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const a = g.banners(), l = a.linhas;
  l[9][1] = 'Mensagem de Ano Novo'; l[9][3] = '01/01/2027'; l[9][4] = '08/01/2027'; l[10][8] = 2;
  g.ctx.conferirBanners();
  const antes = puro(l.slice(0, 14)), site = puro(g.ctx.doGet().banners);
  l[14] = ['', '', '', '', '', '', '', '', '', ''];
  l[15] = ['BANNERS DE DATA', 'Só para ver. As datas mudam na aba Temas', '', '', '', '', '', '', '', ''];
  ['Carnaval', 'Páscoa', 'Dia das Mães', 'Dia dos Namorados', 'Dia dos Pais', 'Oktoberfest', 'Halloween', 'Black Friday', 'Natal', 'Tema livre', 'Ano Novo']
    .forEach((t, i) => { l[16 + i] = ['', t, '', '05/02/2027', '10/02/2027', 'DESATIVADO', '', '', '', 'Dentro das datas hoje']; });
  g.ctx.conferirBanners();   // é o que roda ao abrir (onOpen)
  assert.equal(a.getLastRow(), 14);
  assert.deepEqual(puro(l.slice(0, 14)), antes);
  assert.deepEqual(puro(g.ctx.doGet().banners), site);
});

test('anotação dele embaixo dos banners, sem ser a lista cinza, não é apagada', () => {
  const g = planilha(); g.ctx.prepararAbaBanners();
  const l = g.banners().linhas; l[17] = ['', 'Ideia: banner de verão'];
  g.ctx.conferirBanners();
  assert.equal(l[17][1], 'Ideia: banner de verão');
});
