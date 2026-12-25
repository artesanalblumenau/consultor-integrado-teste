// Aba "Temas" da planilha MENSAGENS DO SITE (Luciano 19/12/2026): script mensagens-do-site/mensagens-do-site.gs.
// Datas EM BRANCO (o Luciano preenche), caixinha ATIVO/DESATIVADO em todas as linhas, controle AUTOMÁTICO / tema /
// DESLIGADO, explicação de cada coluna, e a mesma regra de "tema do dia" do site.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

/* ---------- planilha de mentira (só o que o script usa) ---------- */
class Aba {
  linhas: any[][] = [];
  validacoes: Record<string, unknown> = {};
  maxColunas = 26; // aba nova do Google: A até Z
  constructor(public nome: string) {}
  getMaxColumns() { return this.maxColunas; }
  insertColumnsAfter(_depois: number, quantas: number) { this.maxColunas += quantas; }
  getName() { return this.nome; }
  getLastRow() { let n = 0; this.linhas.forEach((l, i) => { if (l && l.some((v) => v !== '' && v != null)) n = i + 1; }); return n; }
  getDataRange() { return this.getRange(1, 1, Math.max(this.getLastRow(), 1), 7); }
  getRange(r: number, c: number, nr = 1, nc = 1) {
    const aba = this;
    if (c + nc - 1 > aba.maxColunas) throw new Error('Exception: Essas colunas estão fora dos limites.');
    const cel = (i: number, j: number) => (aba.linhas[r - 1 + i] || [])[c - 1 + j] ?? '';
    const mostra = (v: any) => (v instanceof Date
      ? `${String(v.getDate()).padStart(2, '0')}/${String(v.getMonth() + 1).padStart(2, '0')}/${v.getFullYear()}`
      : String(v));
    const faixa: any = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cel(i, j))),
      getDisplayValues: () => faixa.getValues().map((l: any[]) => l.map(mostra)),
      getDisplayValue: () => mostra(cel(0, 0)),
      setValues: (v: any[][]) => {
        v.forEach((l, i) => l.forEach((x, j) => { (aba.linhas[r - 1 + i] ||= [])[c - 1 + j] = x; }));
        return faixa;
      },
      setValue: (x: any) => faixa.setValues([[x]]),
      setDataValidation: (v: unknown) => { aba.validacoes[`${r},${c}`] = v; return faixa; },
      clearContent: () => faixa.setValues(Array.from({ length: nr }, () => Array.from({ length: nc }, () => ''))),
    };
    for (const m of ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor', 'setFontStyle', 'setWrap', 'insertCheckboxes', 'clearDataValidations']) faixa[m] = () => faixa;
    return faixa;
  }
  setColumnWidth(c: number) { if (c > this.maxColunas) throw new Error('Exception: Essas colunas estão fora dos limites.'); }
  setColumnWidths() {} setFrozenRows() {}
}

function carregar(abas: Aba[]) {
  const planilha = {
    getSheets: () => abas,
    getSheetByName: (n: string) => abas.find((a) => a.nome === n) || null,
    insertSheet: (n: string, pos: number) => { const a = new Aba(n); abas.splice(pos, 0, a); return a; },
    getDataRange: () => abas[0].getDataRange(),
  };
  const validacao = () => {
    const v: any = { regra: {} };
    v.requireValueInList = (lista: string[]) => { v.regra.lista = lista; return v; };
    v.requireDate = () => { v.regra.data = true; return v; };
    v.setAllowInvalid = () => v; v.setHelpText = () => v; v.build = () => v.regra;
    return v;
  };
  const ctx: any = {
    SpreadsheetApp: { getActiveSpreadsheet: () => planilha, newDataValidation: validacao },
    ContentService: { createTextOutput: (t: string) => ({ setMimeType: () => JSON.parse(t) }), MimeType: { JSON: 'json' } },
    Utilities: { formatDate: (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` },
    Session: { getScriptTimeZone: () => 'America/Sao_Paulo' },
    Date,
  };
  vm.runInNewContext(GS, ctx);
  return ctx;
}

const abaDoSite = () => { const a = new Aba('MENSAGENS'); a.linhas = [['Letreiro', 'Olá', '', 'ATIVO', '45']]; return a; };

test('sem a aba Temas o doGet não manda nada de tema (o site segue como antes)', () => {
  const g = carregar([abaDoSite()]);
  const r = g.doGet();
  assert.equal(r.letreiro, 'Olá');
  assert.equal('temas' in r, false);
  assert.equal('temaControle' in r, false);
});

test('"Preparar aba Temas": aba no FIM, controle AUTOMÁTICO, títulos + explicação, uma linha por tema com datas EM BRANCO', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  assert.equal(abas[0].nome, 'MENSAGENS', 'a 1ª aba continua sendo a do site');
  const t = abas.find((a) => a.nome === 'Temas')!;
  assert.ok(t);
  assert.equal(t.linhas[0][1], 'AUTOMÁTICO');
  // Colunas A a G (desde 19/12 14h31 as colunas I a K são a tabela de enfeites).
  assert.deepEqual(t.linhas[3].slice(0, 7), ['Tema', 'Início', 'Fim', 'Situação', 'Frase da faixa (computador)', 'Frase curta (celular)', 'Aviso']);
  assert.match(String(t.linhas[4][1]), /dd\/mm\/aaaa/);
  const nomes = t.linhas.slice(5).map((l) => l[0]).filter(Boolean);
  assert.deepEqual(nomes, ['Carnaval', 'Páscoa', 'Dia das Mães', 'Dia dos Namorados', 'Dia dos Pais', 'Oktoberfest', 'Halloween', 'Black Friday', 'Natal', 'Tema livre', 'Ano Novo']);
  t.linhas.slice(5, 13).forEach((l) => { assert.equal(l[1], ''); assert.equal(l[2], ''); assert.equal(l[3], 'ATIVO'); });
  // Caixinhas: controle com AUTOMÁTICO/DESLIGADO/temas; Situação ATIVO/DESATIVADO em todas as linhas; datas como data.
  assert.deepEqual(JSON.parse(JSON.stringify((t.validacoes['1,2'] as any).lista.slice(0, 3))), ['AUTOMÁTICO', 'DESLIGADO', 'Carnaval']);
  assert.deepEqual(JSON.parse(JSON.stringify((t.validacoes['6,4'] as any).lista)), ['ATIVO', 'DESATIVADO']);
  assert.equal((t.validacoes['6,2'] as any).data, true);
  // Avisos na coluna G
  assert.match(t.linhas[5][6], /Sem data: não liga/);
  // Páscoa ficou pronta em 19/12 15h10 e o Dia das Mães em 19/12 18h44: o aviso de "não existe" vale para os temas
  // ainda não feitos (desde 22/12, com o Dia dos Pais pronto, o exemplo foi a Oktoberfest; com ela pronta, na mesma noite, é a Black Friday, linha 13 da aba).
  assert.match(t.linhas[12][6], /Ainda não existe no site/);
  assert.equal(t.linhas[12][0], 'Black Friday');
  assert.equal(t.linhas[10][0], 'Oktoberfest');
  assert.match(t.linhas[10][6], /Sem data: não liga/); // pronta em 22/12 à noite
  assert.equal(t.linhas[9][0], 'Dia dos Pais');
  assert.match(t.linhas[9][6], /Sem data: não liga/);
  // Tema livre (22/12): cor na linha 3 e a aba de medidas, criada no fim, sem mexer na 1ª aba nem virar "tema".
  assert.deepEqual(t.linhas[2].slice(0, 2), ['Cor atual do site', 'Preto']);
  const m = abas.find((a) => a.nome === 'Medidas do Tema livre')!;
  assert.equal(abas.indexOf(m), abas.length - 1);
  assert.deepEqual(m.linhas[2].slice(0, 2), ['fundo', '2048 x 832']);
  t.linhas[2][1] = 'Azul petróleo';
  g.prepararAbaTemas();
  assert.equal(g.doGet().temaLivreCor, 'Azul petróleo', 'preparar de novo não mexe na cor escolhida');
  assert.equal(g.doGet().corDoSite, 'Azul petróleo');
  // Planilha preparada em 22/12 à tarde ("Cor do Tema livre" / "Vinho"): ganha o nome novo e volta para Preto, para o site não mudar de cor sozinho.
  t.linhas[2][0] = 'Cor do Tema livre'; t.linhas[2][1] = 'Vinho';
  g.prepararAbaTemas();
  assert.deepEqual(t.linhas[2].slice(0, 2), ['Cor atual do site', 'Preto']);
  assert.equal(abas.filter((a) => a.nome === 'Medidas do Tema livre').length, 1);
});

test('o Natal entra com as datas que já estão no ar (03/11/2026 a 04/01/2027), para não sumir ao colar', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const natal = abas[1].linhas[13];
  assert.equal(natal[0], 'Natal');
  assert.ok(natal[1] instanceof Date && natal[2] instanceof Date);
  assert.equal(g.doGet().temas.find((x: any) => x.tema === 'Natal').inicio, '03/11/2026');
  assert.equal(g.doGet().temas.find((x: any) => x.tema === 'Natal').fim, '04/01/2027');
});

test('"Preparar" de novo não duplica nem apaga o que o Luciano preencheu', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  abas[1].linhas[5][1] = '06/02/2027'; abas[1].linhas[5][2] = '17/02/2027';
  g.prepararAbaTemas();
  assert.equal(abas[1].linhas.filter((l) => l && l[0] === 'Carnaval').length, 1);
  assert.equal(abas[1].linhas[5][1], '06/02/2027');
  assert.match(abas[1].linhas[5][6], /^OK: liga de 06\/02\/2027 até 17\/02\/2027/);
});

test('doGet manda temaControle e a lista; datas da célula saem como dd/mm/aaaa', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  abas[1].linhas[0][1] = 'Carnaval';
  abas[1].linhas[5][1] = new Date(2027, 1, 6); abas[1].linhas[5][2] = new Date(2027, 1, 17);
  abas[1].linhas[5][4] = 'Frase PC'; abas[1].linhas[5][5] = 'Frase cel';
  const r = g.doGet();
  assert.equal(r.temaControle, 'Carnaval');
  const c = r.temas[0];
  assert.deepEqual([c.tema, c.inicio, c.fim, c.situacao, c.faixa, c.faixaCelular], ['Carnaval', '06/02/2027', '17/02/2027', 'ATIVO', 'Frase PC', 'Frase cel']);
});

test('avisos: data errada, fim antes do início, DESATIVADO, e "Hoje no site" conferido', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const t = abas[1];
  t.linhas[5][1] = '31/13/2027'; t.linhas[5][2] = '17/02/2027';
  g.conferirTemas();
  assert.match(t.linhas[5][6], /Data escrita errada/);
  t.linhas[5][1] = '20/02/2027';
  g.conferirTemas();
  assert.match(t.linhas[5][6], /Fim está antes do Início/);
  t.linhas[5][1] = '06/02/2027'; t.linhas[5][3] = 'DESATIVADO';
  g.conferirTemas();
  assert.match(t.linhas[5][6], /DESATIVADO: não liga/);
  t.linhas[0][1] = 'DESLIGADO';
  g.conferirTemas();
  assert.equal(t.linhas[1][1], 'Nenhum tema');
  // 19/12 18h44: o Dia das Mães ficou pronto; o exemplo de tema que ainda não existe passou a ser a Oktoberfest e depois a Black Friday (22/12).
  t.linhas[0][1] = 'Black Friday';
  g.conferirTemas();
  assert.match(t.linhas[1][1], /Black Friday \(ainda não existe no site/);
});

test('mesma regra do site: o "tema do dia" da planilha é igual ao do motor da página', () => {
  const abre = '<script id="ab-temas-motor">';
  const i = html.indexOf(abre);
  const janela: any = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  vm.runInNewContext(html.slice(i + abre.length, html.indexOf('</script>', i)),
    { window: janela, URLSearchParams, JSON, Date, setTimeout: () => 0, clearTimeout() {}, fetch: () => new Promise(() => {}) });
  const site = janela.abTemas.decidir;
  const g = carregar([abaDoSite()]);
  const lista = [
    { tema: 'Carnaval', inicio: '06/02/2027', fim: '17/02/2027', situacao: 'ATIVO' },
    { tema: 'Dia das Mães', inicio: '01/05/2027', fim: '09/05/2027', situacao: 'DESATIVADO' },
    { tema: 'Black Friday', inicio: '22/11/2027', fim: '29/11/2027', situacao: 'ATIVO' },
    { tema: 'Natal', inicio: '03/11', fim: '04/01', situacao: 'ATIVO' },
    { tema: 'Páscoa', inicio: '', fim: '', situacao: 'ATIVO' },
  ];
  const datas = [[2027, 2, 6], [2027, 2, 18], [2027, 5, 5], [2027, 11, 10], [2027, 11, 25], [2028, 1, 3], [2028, 3, 1]];
  for (const controle of ['AUTOMÁTICO', '', 'DESLIGADO', 'Carnaval', 'Dia das Mães']) {
    for (const [a, m, d] of datas) {
      const hoje = new Date(a, m - 1, d, 12);
      assert.equal(g.temaDeHoje_(controle, lista, hoje), site({ temaControle: controle, temas: lista }, hoje, '').tema,
        `controle ${controle}, dia ${d}/${m}/${a}`);
    }
  }
});

test('o onEdit confere a aba Temas e continua conferindo o frete na 1ª aba; menu "Temas AB"', () => {
  assert.match(GS, /if \(e\.range\.getSheet\(\)\.getName\(\) === ABA_TEMAS\) \{ conferirTemas\(\); return; \}/);
  assert.match(GS, /\.createMenu\("Temas AB"\)\s*\.addItem\("Preparar aba Temas", "prepararAbaTemas"\)/);
  assert.match(GS, /\.createMenu\("Frete AB"\)/);
});

/* ---------- Caixinhas dos enfeites NA LINHA DE CADA TEMA (Luciano 19/12 14h45) ---------- */
const pares = (l: any[]) => { const r: [string, unknown][] = []; for (let k = 8; k < l.length; k += 2) if (l[k]) r.push([l[k], l[k + 1]]); return r; };

test('"Preparar aba Temas": na própria linha de cada tema, nome do enfeite e caixinha do lado (I, J, K, L...), todas MARCADAS', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const t = abas[1];
  // 19/12 18h44: o Dia das Mães ficou pronto (7 caixinhas); o Dia dos Pais em 22/12 (6 caixinhas; 9 com amanhecer, brilho e pássaros); o exemplo de tema sem enfeites passou a ser a Oktoberfest.
  const carnaval = t.linhas[5], natal = t.linhas[13], maes = t.linhas[7], pais = t.linhas[9];
  assert.equal(carnaval[0], 'Carnaval');
  assert.deepEqual(JSON.parse(JSON.stringify(pares(carnaval))), [
    ['Faixa roxa do topo', true], ['Confete caindo', true], ['Máscara no canto dos cards', true], ['Máscara voando', true],
    ['Confete ao clicar em Adicionar', true], ['Mascote correndo na linha do banner', true], ['Mascote em pé no rodapé', true],
  ]);
  assert.equal(natal[0], 'Natal');
  assert.equal(pares(natal).length, 7);
  assert.ok(pares(natal).every((p) => p[1] === true));
  assert.equal(pais[0], 'Dia dos Pais');
  assert.equal(pares(pais).length, 9, 'Dia dos Pais (pronto em 22/12; efeitos novos no mesmo dia): 9 caixinhas');
  assert.equal(t.linhas[10][0], 'Oktoberfest');
  assert.equal(pares(t.linhas[10]).length, 6, 'Oktoberfest (pronta em 22/12): 6 caixinhas (as luzes saíram)');
  assert.equal(t.linhas[12][0], 'Black Friday');
  assert.equal(pares(t.linhas[12]).length, 0, 'tema ainda sem enfeites no site: linha sem caixinhas');
  assert.equal(maes[0], 'Dia das Mães');
  assert.equal(pares(maes).length, 7, 'Dia das Mães (pronto em 19/12): 7 caixinhas');
  assert.equal(pares(t.linhas[6]).length, 7, 'Páscoa (pronta em 19/12; perseguição + coelhinho no rodapé): 7 caixinhas');
  assert.match(String(t.linhas[3][8]), /Enfeites do tema/);
});

test('doGet manda temaEnfeites; desmarcar manda false; "Preparar" de novo não duplica nem remarca', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const carnaval = abas[1].linhas[5];
  const k = carnaval.indexOf('Mascote em pé no rodapé');
  carnaval[k + 1] = false;
  const r = g.doGet();
  assert.equal(r.temaEnfeites.carnaval['mascote-rodape'], false);
  assert.equal(r.temaEnfeites.carnaval['mascote-correndo'], true);
  assert.equal(r.temaEnfeites.natal.neve, true);
  g.prepararAbaTemas();
  assert.equal(carnaval.filter((v) => v === 'Mascote em pé no rodapé').length, 1);
  assert.equal(carnaval[k + 1], false, 'o que o Luciano desmarcou continua desmarcado');
});

test('"Preparar" converte a tabela antiga (I Tema | J Enfeite | K Ligado) e guarda o que estava desmarcado', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const t = abas[1];
  // Monta a tabela antiga (como ficou na planilha do Luciano às 14h40), com o rodapé desmarcado.
  t.linhas.forEach((l) => { if (l) l.length = Math.min(l.length, 8); });
  t.linhas[3][8] = 'Tema'; t.linhas[3][9] = 'Enfeite'; t.linhas[3][10] = 'Ligado';
  const antigos = [['Carnaval', 'Faixa roxa do topo', true], ['Carnaval', 'Mascote em pé no rodapé', false], ['Natal', 'Neve caindo', true]];
  antigos.forEach((a, i) => { const l = t.linhas[5 + i]; l[8] = a[0]; l[9] = a[1]; l[10] = a[2]; });
  g.prepararAbaTemas();
  const carnaval = t.linhas[5];
  assert.equal(carnaval[0], 'Carnaval');
  assert.equal(pares(carnaval).length, 7);
  assert.equal(carnaval[carnaval.indexOf('Mascote em pé no rodapé') + 1], false);
  assert.equal(carnaval[carnaval.indexOf('Faixa roxa do topo') + 1], true);
  assert.ok(pares(t.linhas[6]).every((p) => !String(p[0]).startsWith('Mascote em pé')), 'a linha da Páscoa ficou sem as sobras do Carnaval da tabela antiga');
  assert.equal(pares(t.linhas[6]).length, 7);
  assert.equal(g.doGet().temaEnfeites.carnaval['mascote-rodape'], false);
});

test('os ids dos enfeites da planilha são os mesmos que a página usa', () => {
  const ids = [...GS.matchAll(/\["(Carnaval|Natal)", "[^"]+", "([a-z-]+)"\]/g)].map((m) => [m[1].toLowerCase(), m[2]]);
  assert.ok(ids.length >= 14);
  const carnaval = html.slice(html.indexOf('<script id="ab-carnaval">'));
  const natal = html.slice(html.indexOf('<script id="ab-natal">'), html.indexOf('<script id="ab-carnaval">'));
  for (const [tema, id] of ids) {
    const bloco = tema === 'carnaval' ? carnaval : natal;
    const usa = tema === 'carnaval' ? `tem("${id}")` : `temEnfeite("${id}")`;
    assert.ok(bloco.includes(usa), `a página não usa o enfeite ${tema}/${id}`);
  }
});

test('aba Temas só até a coluna Z (erro "colunas fora dos limites", Luciano 19/12 14h52): Preparar cria as colunas; doGet nunca quebra', () => {
  // Aba já com as caixinhas mas ainda só com 26 colunas (como ficou na planilha do Luciano): o site continua lendo tudo.
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  assert.ok(abas[1].maxColunas >= 28, 'Preparar criou as colunas que faltavam');
  abas[1].maxColunas = 26;
  const r = g.doGet();
  assert.equal(r.letreiro, 'Olá', 'o letreiro (e o resto da planilha) continua chegando ao site');
  assert.equal(r.temaEnfeites.carnaval.faixa, true);
});

test('"Preparar" tira da linha o enfeite que saiu do site (Páscoa: mascote andando + coelhinho → perseguição) e guarda o que estava desmarcado', () => {
  const abas = [abaDoSite()];
  const g = carregar(abas);
  g.prepararAbaTemas();
  const pascoa = abas[1].linhas[6];
  assert.equal(pascoa[0], 'Páscoa');
  // Como estava na planilha às 15h25: 7 caixinhas, com o rodapé desmarcado.
  const antigas: [string, boolean][] = [['Faixa do topo', true], ['Ovinhos caindo', true], ['Ovinho no canto dos cards', true],
    ['Ovinhos ao clicar em Adicionar', true], ['Mascote andando na linha do banner', true], ['Coelhinho pulando na linha do banner', true],
    ['Mascote no rodapé', false]];
  pascoa.length = 8;
  antigas.forEach(([n, v], k) => { pascoa[8 + 2 * k] = n; pascoa[9 + 2 * k] = v; });
  g.prepararAbaTemas();
  const nomes = pares(pascoa).map((p) => p[0]);
  assert.ok(!nomes.includes('Mascote andando na linha do banner'));
  assert.ok(!nomes.includes('Coelhinho pulando na linha do banner'));
  assert.ok(nomes.includes('Mascote correndo atrás do coelhinho'));
  assert.equal(nomes.length, 7);
  assert.equal(pascoa[pascoa.indexOf('Mascote no rodapé') + 1], false, 'o rodapé continua desmarcado');
  assert.equal(g.doGet().temaEnfeites.pascoa.perseguicao, true);
});
