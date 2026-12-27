import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { normalizeGenderField, parseAvailabilityStatus } from '../src/domain/realCatalog';

// Luciano 27/12/2026: "todas as planilhas que precisam de alguma ação minha têm que ter caixa seletora dizendo qual a palavra que eu tenho que usar".
const ler = (p: string) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const AVALIACOES = ler('avaliacoes/avaliacoes.gs'), MENSAGENS = ler('mensagens-do-site/mensagens-do-site.gs'), ADM = ler('administrativo/adm-ab.gs');

/** Aba de mentira: guarda as células e a caixa seletora de cada uma. */
function folha(dados: string[][], maximo = dados.length + 5) {
  const caixas: Record<string, any> = {}, formulas = new Set<string>(), ordem: string[] = [];
  const cel = (l: number, c: number) => dados[l - 1]?.[c - 1] ?? '';
  const aba: any = {
    getName: () => 'Página1', getMaxRows: () => maximo, getLastRow: () => dados.length,
    getDataRange: () => aba.getRange(1, 1, dados.length, dados[0].length),
    getRange: (l: number, c: number, nl = 1, nc = 1) => ({
      getDisplayValues: () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => cel(l + i, c + j))),
      getDisplayValue: () => cel(l, c), getFormula: () => (formulas.has(l + ',' + c) ? '=A1' : ''),
      setValue: (v: string) => { ordem.push('escreve'); dados[l - 1][c - 1] = v; },
      setDataValidation: (r: any) => { ordem.push('caixa'); for (let i = 0; i < nl; i++) for (let j = 0; j < nc; j++) caixas[`${l + i},${c + j}`] = r; },
    }),
  };
  return { aba, dados, caixas, formulas, ordem };
}
function rodar(codigo: string, f: ReturnType<typeof folha>, extra = '', resposta = 'sim') {
  const avisos: string[] = [], menus: string[] = [], recados: string[] = [];
  const regra = () => { const r: any = {}; const b: any = { requireValueInList: (o: string[], seta: boolean) => { r.opcoes = Array.from(o); r.seta = seta; return b; }, setAllowInvalid: (v: boolean) => { r.aceitaErrada = v; return b; }, setHelpText: (t: string) => { r.ajuda = t; return b; }, build: () => r }; return b; };
  const menu: any = { addItem: (t: string, fn: string) => { menus.push(fn); return menu; }, addSeparator: () => menu, addToUi: () => {} };
  const ctx: any = {
    SpreadsheetApp: {
      newDataValidation: regra, flush() {}, openById: () => { throw new Error('sem permissão ao abrir a planilha'); },
      getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => (n === 'Avaliacoes' ? f.aba : null), getSheets: () => [f.aba], toast: (t: string) => recados.push(t) }),
      getUi: () => ({ createMenu: () => menu, ButtonSet: { YES_NO: 0 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { avisos.push(a.length > 1 ? a[1] : a[0]); return resposta; } }),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, __pef: f.aba, __ordem: f.ordem,
  };
  vm.createContext(ctx); vm.runInContext(codigo + '\n' + extra, ctx);
  return { ctx, avisos, menus, recados };
}

test('Avaliacoes: ao abrir, o Status tem a caixa em todas as linhas (e nas que vão chegar), sem mudar o que está escrito', () => {
  const f = folha([['Data', 'Código', 'Produto', 'Nota', 'Comentário', 'Status'], ['1', 'ABM021', 'Aventus', '5', '', 'Pendente'], ['2', 'ABM060', 'x', '4', '', 'aprovado']], 40);
  const antes = JSON.stringify(f.dados), r = rodar(AVALIACOES, f);
  r.ctx.onOpen();
  assert.equal(JSON.stringify(f.dados), antes);
  assert.equal(Object.keys(f.caixas).length, 39);
  assert.equal(f.caixas['1,6'], undefined, 'o título fica sem caixa');
  assert.deepEqual([f.caixas['2,6'].opcoes, f.caixas['40,6'].aceitaErrada, f.caixas['40,6'].seta], [['Pendente', 'Aprovado', 'Reprovado'], false, true]);
  for (const m of r.menus) assert.equal(typeof r.ctx[m], 'function', m);
});

test('Avaliacoes: pelo menu, arruma só a escrita e avisa a palavra que não vale; doGet e doPost continuam com as mesmas palavras', () => {
  const f = folha([['Data', 'Código', 'Produto', 'Nota', 'Comentário', 'Status'], ['1', '', '', '', '', ' aprovado'], ['2', '', '', '', '', 'ok'], ['3', '', '', '', '', '']]);
  const r = rodar(AVALIACOES, f); r.ctx.colocarCaixas();
  assert.deepEqual(f.dados.slice(1).map((l) => l[5]), ['Aprovado', 'ok', '']);
  assert.match(r.avisos[0], /Arrumei a escrita em 1 linha[^]*não vale: linha 3 \(ok\)/);
  assert.match(AVALIACOES, /if \(status !== 'aprovado'\) continue;/);
  assert.match(AVALIACOES, /comentario,\s*'Pendente'\s*\]\]\);/);
});

test('MENSAGENS DO SITE: toda linha de liga e desliga tem ATIVO ou DESATIVADO; peso, caixa e serviços do frete não', () => {
  const f = folha([['CAMPO', 'MENSAGEM', 'TAM', 'STATUS'], ['Aba do navegador', 'x', '', 'ativo'], ['Letreiro', 'x', '', 'DESATIVADO'], ['Letreiro Mobile', 'x', '', 'Ativado'], ['Rodapé PC', 'x', '', ''], ['Rodape Celular', 'x', '', 'Ativo '], ['Consultor', '', '', 'ATIVO'], ['Frete', '', '', 'ATIVO'], ['Frete peso caixa', '0,08', '', ''], ['Frete serviços', 'PAC', '', '']]);
  const r = rodar(MENSAGENS, f); r.ctx.caixasDaPrimeiraAba_();
  assert.deepEqual(Object.keys(f.caixas), ['2,4', '3,4', '4,4', '5,4', '6,4', '7,4', '8,4']);
  assert.deepEqual([f.caixas['7,4'].opcoes, f.caixas['7,4'].aceitaErrada], [['ATIVO', 'DESATIVADO'], false]);
  assert.deepEqual(f.dados.map((l) => l[3]), ['STATUS', 'ATIVO', 'DESATIVADO', 'Ativado', '', 'ATIVO', 'ATIVO', 'ATIVO', '', ''], 'só maiúscula e espaço mudam: "Ativado" já contava como desligado');
  assert.match(r.recados[0], /DESATIVADO: Letreiro Mobile \(Ativado\)/);
  assert.match(MENSAGENS.slice(MENSAGENS.indexOf('function onOpen')), /try \{ caixasDaPrimeiraAba_\(\); \} catch/);
});

test('MENSAGENS DO SITE: nenhuma linha que o site lê como liga e desliga ficou de fora', () => {
  const lista = MENSAGENS.match(/LINHAS_COM_STATUS = (\[[^\]]+\])/)![1], doGet = MENSAGENS.slice(MENSAGENS.indexOf('function doGet'), MENSAGENS.indexOf('const resposta = {'));
  for (const [, campo] of doGet.matchAll(/campo === "([^"]+)"/g)) assert.ok(lista.includes(`"${campo}"`), campo);
});

const TITULOS = ['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel']; // como está hoje
const LINHAS = [['ABF001', 'Chanel', 'Um', 'feminino', 'sim', 'Floral', 'n', 'SIM', '', '92', '', '', '', ''], ['ABM002', 'Dior', 'Dois', 'Masculino', 'Sim', 'Floral', 'n', 'sim', 'Sim', '92', '150', 'SIM', 'Em testes', 'NAO'], ['ABU003', 'Dior', 'Três', 'Unissex', '', 'Floral', 'n', '', '', '92', '', '', 'Acabou', '']];
const pefumes = (resposta = 'sim', titulos = TITULOS, prepara = (_f: ReturnType<typeof folha>) => {}) => {
  const f = folha([titulos, ...LINHAS].map((l) => [...l]), 300); prepara(f);
  const r = rodar(ADM, f, 'abaPefumes_ = function () { return __pef; }; historico_ = function () {}; contarPerfumes_ = function () { return 3; }; copiaAntesDeCorrigir_ = function () { __ordem.push("copia"); }; PropertiesService = { getScriptProperties: function () { return { getProperty: function () { return null; } }; } };', resposta);
  r.ctx.caixasPefumes();
  return { f, ...r };
};

test('PEFUMES (menu 16): copia ANTES, arruma só a escrita e põe a caixa nas 7 colunas, até a última linha', () => {
  assert.match(ADM, /addItem\('16\. Colocar caixas seletoras na PEFUMES', 'caixasPefumes'\)/);
  const { f, avisos } = pefumes();
  assert.equal(f.ordem[0], 'copia');
  assert.match(avisos[0], /Gênero: feminino → Feminino \(1\)[^]*Visivel: NAO → NÃO \(1\)[^]*Pode colocar\?/);
  assert.deepEqual([...new Set(Object.keys(f.caixas).map((k) => Number(k.split(',')[1])))].sort((a, b) => a - b), [4, 5, 8, 9, 12, 13, 14]);
  for (const c of [4, 13, 14]) { assert.equal(f.caixas['1,' + c], undefined); assert.equal(f.caixas['300,' + c].aceitaErrada, false); }
  const quer = [TITULOS, ...LINHAS].map((l) => [...l]);
  quer[1][3] = 'Feminino'; quer[1][4] = 'SIM'; quer[2][4] = 'SIM'; quer[2][7] = 'SIM'; quer[2][8] = 'SIM'; quer[2][12] = 'Em Testes'; quer[2][13] = 'NÃO';
  assert.deepEqual(f.dados, quer, 'preço, notas, nome e célula vazia não mudam; palavra desconhecida fica como está');
  assert.match(avisos[1], /não conhece[^]*linha 4, Disponibilidade: Acabou/);
});

test('PEFUMES (menu 16): sem o "Sim", com coluna faltando ou com fórmula, não estraga nada', () => {
  const nao = pefumes('nao'); assert.deepEqual(nao.f.ordem, []);
  const semColuna = pefumes('sim', TITULOS.map((t) => (t === 'Disponibilidade' ? 'Obs' : t)));
  assert.deepEqual(semColuna.f.ordem, []); assert.match(semColuna.avisos[0], /Não achei estas colunas.*disponibilidade/);
  assert.equal(pefumes('sim', TITULOS, (f) => f.formulas.add('2,4')).f.dados[1][3], 'feminino');
});

test('cada palavra das caixas da PEFUMES quer dizer a coisa certa para o consultor e para a página', () => {
  const ctx: any = {}; vm.createContext(ctx); vm.runInContext(ADM + '\nthis.C = CAIXAS_PEFUMES;', ctx);
  const opcoes = (t: string) => Array.from(ctx.C.find((c: any) => c.titulo === t).opcoes as string[]);
  assert.deepEqual(opcoes('genero').map((g) => normalizeGenderField(g).profile), ['feminino', 'masculino', normalizeGenderField('Unissex').profile]);
  assert.deepEqual(opcoes('disponibilidade').map((d) => parseAvailabilityStatus(d).status), [parseAvailabilityStatus('').status, 'em_falta', 'em_breve', 'em_testes', 'em_producao']);
  const pagina = ler('public/site/index.html'), simples = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lista = (nome: string) => pagina.match(new RegExp(`const ${nome} = (\\[[^\\]]+\\])\\.includes`))![1];
  assert.deepEqual(['emFalta', 'emBreve', 'emTestes', 'emProducao'].map((n, i) => lista(n).includes(`'${simples(opcoes('disponibilidade')[i + 1])}'`)), [true, true, true, true]);
  for (const n of ['emFalta', 'emBreve', 'emTestes', 'emProducao']) assert.ok(!lista(n).includes("'disponivel'"));
  assert.ok(lista('ocultarPerfume').includes("'nao'") && !lista('ocultarPerfume').includes("'sim'"));
});

test('MENSAGENS DO SITE: a planilha do print do Luciano (27/12 10h36) ganha a caixa ao abrir e pelo menu, antes de mexer nos banners', () => {
  const print = () => folha([['LOCAL', 'MENSAGEM', 'FONTE/TAMANHO', 'STATUS'], ...[['Aba do Navegador', 'ATIVO'], ['Letreiro PC', 'DESATIVADO'], ['Letreiro Mobile', 'DESATIVADO'], ['Rodape PC', 'ATIVO'], ['Rodape MOBILE', 'ATIVO'], ['Consultor', 'ATIVO'], ['Frete', 'ATIVO'], ['Frete serviços', ''], ['Frete peso caixa', ''], ['Frete seguro', '']].map(([a, d]) => [a, 'x', '', d])]);
  const linhas = [2, 3, 4, 5, 6, 7, 8].map((l) => l + ',4');
  const a = print(), ra = rodar(MENSAGENS, a, 'conferirBanners = function () { throw new Error("banners"); };'), antes = JSON.stringify(a.dados);
  ra.ctx.onOpen();
  assert.deepEqual(Object.keys(a.caixas), linhas); assert.equal(JSON.stringify(a.dados), antes);
  for (const m of ra.menus) assert.equal(typeof ra.ctx[m], 'function', m);
  const b = print(), rb = rodar(MENSAGENS, b); assert.ok(ra.menus.includes('colocarCaixasDoStatus')); rb.ctx.colocarCaixasDoStatus();
  assert.deepEqual(Object.keys(b.caixas), linhas); assert.match(rb.avisos[0], /Pronto: 7 linhas/);
  const abrir = MENSAGENS.slice(MENSAGENS.indexOf('function onOpen'), MENSAGENS.indexOf('function colocarCaixasDoStatus'));
  assert.ok(abrir.indexOf('caixasDaPrimeiraAba_()') < abrir.indexOf('conferirBanners(); }'), 'as caixas vêm antes: abrir a planilha tem tempo contado no Google');
});

test('MENSAGENS DO SITE: a Página1 é achada em QUALQUER lugar da fila de abas (Luciano 27/12: em 3º lugar, o frete e o rodapé saíram do site)', () => {
  const pagina1 = () => folha([['LOCAL', 'MENSAGEM', 'FONTE/TAMANHO', 'STATUS', ''], ['Aba do Navegador', 'Artesanal Blumenau', '', 'ATIVO', ''], ['Letreiro PC', 'x', '', 'DESATIVADO', ''], ['Rodape PC', 'rodape', '14', 'ATIVO', ''], ['Consultor', '', '', 'ATIVO', ''], ['Frete', '', '', 'ATIVO', '']]);
  // como estava de verdade: a aba de medidas em 1º, com linhas de frete perdidas no fim e o Frete desligado
  const medidas = () => folha([['Medidas do Tema livre', '', '', '', ''], ['Frete', '', '', 'DESATIVADO', '']]);
  const nomeada = (f: ReturnType<typeof folha>, nome: string) => { f.aba.getName = () => nome; return f; };
  for (const nomeErrado of ['Medidas do Tema livre', 'Medidas do Tema livre (cópia)']) for (const lugar of [0, 1, 2]) {
    const p = nomeada(pagina1(), 'Página1'), m = nomeada(medidas(), nomeErrado), abas = [m.aba, nomeada(folha([['x', '', '', '', '']]), 'Outra').aba];
    abas.splice(lugar, 0, p.aba);
    const r = rodar(MENSAGENS, p, `lerAbaTemas_ = function () { return null; };`);
    const planilha = { getSheets: () => abas, getSheetByName: () => null, getDataRange: () => abas[0].getDataRange(), toast() {} };
    r.ctx.SpreadsheetApp.getActiveSpreadsheet = () => planilha;
    let texto = '';
    r.ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: (t: string) => { texto = t; return { setMimeType: () => ({}) }; } };
    r.ctx.doGet();
    const d = JSON.parse(texto);
    assert.deepEqual([d.titulo, d.rodapePC, d.statusConsultor, d.statusFrete], ['Artesanal Blumenau', 'rodape', 'ativo', 'ativo'], `${nomeErrado}, lugar ${lugar}`);
    r.ctx.onOpen();
    assert.deepEqual(Object.keys(p.caixas), ['2,4', '3,4', '4,4', '5,4', '6,4']); assert.deepEqual(m.caixas, {});
  }
});
