import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 25/12: "eu preciso me localizar fácil" (procurava os banners nas planilhas) → ADM AB, menu 15, aba "Onde fica".
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');

function planilha(falta: string[] = [], jaExiste = false) {
  const celulas: Record<string, any> = {}, avisos: string[] = [], feito: string[] = [];
  let linhas: string[][] = [], filtro = jaExiste;
  const faixa = (l: number, c: number): any => {
    const f: any = new Proxy({}, { get: (_t, k) => (...a: any[]) => {
      if (k === 'setValues' && l === 2) linhas = a[0];
      if (k === 'setRichTextValue') celulas[`${l},${c}`] = a[0];
      if (k === 'createFilter') { assert.equal(filtro, false, 'dois filtros na mesma aba dão erro no Google'); filtro = true; }
      return f;
    } });
    return f;
  };
  const aba: any = { getRange: faixa, clear: () => { linhas = []; }, setFrozenRows() {}, setColumnWidth() {}, getFilter: () => (filtro ? { remove: () => { filtro = false; } } : null) };
  const ctx: any = {
    SpreadsheetApp: {
      getActive: () => ({ getSheetByName: () => (jaExiste ? aba : null), insertSheet: () => aba, setActiveSheet: () => feito.push('abriu'), moveActiveSheet: (n: number) => feito.push('lugar ' + n) }),
      getUi: () => ({ alert: (t: string) => avisos.push(t) }),
      newRichTextValue: () => { const v: any = {}; const b: any = { setText: (t: string) => { v.texto = t; return b; }, setLinkUrl: (u: string) => { v.link = u; return b; }, build: () => v }; return b; },
    },
    __achar: (n: string) => { if (falta.includes(n)) throw new Error('não achei'); return { getId: () => 'ID-' + n }; },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\nacharPlanilha_ = function (n) { return __achar(n); }; this.LISTA = ONDE_FICA; this.PEF = PEFUMES_ID;', ctx);
  ctx.ondeFica();
  return { ctx, linhas, celulas, avisos, feito };
}

test('menu 15: aba "Onde fica" logo depois da Início, com link em cada planilha', () => {
  assert.match(gs, /addItem\('15\. Onde fica cada coisa', 'ondeFica'\)/);
  const g = planilha();
  assert.deepEqual(g.feito, ['abriu', 'lugar 2']);
  g.linhas.forEach((l, i) => {
    const c = g.celulas[`${i + 2},3`];
    if (l[2] === 'ADM AB (esta)') return assert.equal(c, undefined);
    assert.equal(c.texto, l[2]);
    assert.equal(c.link, `https://docs.google.com/spreadsheets/d/${l[2] === 'PEFUMES' ? g.ctx.PEF : 'ID-' + l[2]}/edit`);
  });
  assert.doesNotMatch(g.avisos[0], /Sem link/);
});

test('usar de novo refaz a aba sem mudar de lugar; planilha não achada fica sem link e ele é avisado', () => {
  const g = planilha(['Enquete'], true);
  assert.deepEqual(g.feito, ['abriu']);
  assert.equal(g.celulas[`${g.linhas.findIndex((l) => l[2] === 'Enquete') + 2},3`], undefined);
  assert.match(g.avisos[0], /Sem link: Enquete\. Cole o link dela na aba Início/);
});

test('banners: só os de 1 a 10 (Luciano 29/12), os dias e ver ou tirar', () => {
  const b = planilha().linhas.filter((l) => l[0] === 'Banners').map((l) => l.join(' | '));
  assert.equal(b.length, 6); // 26/12: mais 1, a ordem (coluna Posição); 29/12: menos 2, o banner de data saiu
  // // 25/12: mais 1, a aba Banners (Início e Fim); 26/12: mais 2, os segundos e apagar o antigo
  assert.match(b.join('\n'), /números 1 a 10.*Menu 9[^]*Início e o Fim[^]*MENSAGENS DO SITE \| Aba Banners[^]*Menu 10/);
  assert.doesNotMatch(b.join('\n'), /banner de data|banner de uma data/i);
});

test('o mapa não esquece nada: todo menu numerado, toda aba e toda planilha; assuntos em ordem', () => {
  const linhas = [...planilha().linhas], tudo = linhas.map((l) => l.join(' | ')).join('\n');
  for (const [, n] of gs.matchAll(/addItem\('(\d+)\. /g)) if (n !== '15') assert.match(tudo, new RegExp(`Menus? (\\d+ e )?${n}\\b`), 'menu ' + n);
  const abas: Record<string, string[]> = {
    'MENSAGENS DO SITE': ['Primeira aba', 'Aba Temas', 'Aba Banners', 'Aba Informações', 'Aba Medidas do Tema livre'], 'Caderno de Perguntas AB': ['Aba Conversas', 'Aba Caderno'],
    'Fidelidade AB': ['Config', 'Saldos', 'Vendas', 'Histórico', 'Avisos', 'Mensagens', 'Brindes', 'Texto da mensagem'].map((a) => 'Aba ' + a),
    '5 MAIS VISTOS': ['RESUMO', 'cliques', 'VISITAS', 'CARRINHOS', 'CHAVE'].map((a) => 'Aba ' + a), Avaliacoes: ['Aba Avaliacoes', 'Aba Notas'], Enquete: ['Aba Enquete', 'Aba Votos'], PEFUMES: ['Aba dos perfumes'],
  };
  for (const [p, l] of Object.entries(abas)) for (const a of l) assert.ok(linhas.some((x) => x[2] === p && x[3].startsWith(a)), p + ' / ' + a);
  assert.ok(linhas.every((l) => l.length === 4 && l.every(Boolean)));
  const assuntos = linhas.map((l) => l[0]);
  assert.deepEqual(assuntos, [...assuntos].sort((a, b) => a.localeCompare(b, 'pt-BR')));
});
