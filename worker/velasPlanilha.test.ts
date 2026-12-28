import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12/2026: planilha só de velas, separada da PEFUMES, mesmo esquema dos perfumes, começando DESATIVADA.
const CODIGO = fs.readFileSync(new URL('../velas/velas.gs', import.meta.url), 'utf8');

function folha() {
  const cel: any[][] = [], caixas: Record<string, any> = {};
  const mostra = (v: any) => (typeof v === 'number' ? 'R$ ' + v.toFixed(2).replace('.', ',') : String(v ?? ''));
  const aba: any = {
    getLastRow: () => { let n = 0; cel.forEach((l, i) => { if (l?.some((c) => c !== '' && c != null)) n = i; }); return n; },
    setFrozenRows() {}, setColumnWidth() {},
    getRange: (l: any, c = 1, nl = 1, nc = 1) => {
      if (typeof l === 'string') { const m = /^([A-Z])(\d+)/.exec(l)!; c = m[1].charCodeAt(0) - 64; l = Number(m[2]); }
      const r: any = {
        getDisplayValue: () => mostra(cel[l]?.[c]),
        getDisplayValues: () => Array.from({ length: nl }, (_, i) => Array.from({ length: nc }, (_, j) => mostra(cel[l + i]?.[c + j]))),
        setValue: (v: any) => { (cel[l] ??= [])[c] = v; return r; },
        setValues: (v: any[][]) => { assert.equal(v.length, nl); v.forEach((x, i) => { assert.equal(x.length, nc); x.forEach((y, j) => { (cel[l + i] ??= [])[c + j] = y; }); }); return r; },
        setDataValidation: (x: any) => { caixas[`${l},${c}`] = x; return r; },
      };
      ['setNumberFormat', 'setFontWeight', 'setFontSize', 'setBackground', 'setFontColor', 'setWrap'].forEach((f) => { r[f] = () => r; });
      return r;
    },
  };
  return { cel, caixas, aba };
}

function planilha() {
  const abas: Record<string, ReturnType<typeof folha>> = {}, velas = folha(), alertas: string[] = [];
  const regra = () => { const r: any = {}; const b: any = { requireValueInList: (o: string[]) => { r.opcoes = Array.from(o); return b; }, setAllowInvalid: (v: boolean) => { r.aceitaErrada = v; return b; }, setHelpText: () => b, build: () => r }; return b; };
  const ctx: any = {
    SpreadsheetApp: {
      newDataValidation: regra, getUi: () => ({ alert: (t: string) => alertas.push(t) }),
      getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => abas[n]?.aba ?? null, insertSheet: (n: string) => (abas[n] = n === 'Velas' ? velas : folha()).aba }),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t: string) => ({ setMimeType: () => t }) },
  };
  vm.createContext(ctx); vm.runInContext(CODIGO, ctx);
  return { ctx, abas, cel: velas.cel, caixas: velas.caixas, alertas, site: () => JSON.parse(ctx.doGet()) };
}

test('Velas: preparar cria as 27 do catálogo, com o menu DESATIVADO', () => {
  const p = planilha(); p.ctx.prepararVelas();
  const s = p.site();
  assert.equal(s.ativo, false); assert.equal(s.velas.length, 27);
  const basico = ({ codigo, aroma, tamanho, embalagem, valor }: any) => ({ codigo, aroma, tamanho, embalagem, valor });
  assert.deepEqual(basico(s.velas[8]), { codigo: 'ABV009', aroma: 'Lavanda', tamanho: '90 g', embalagem: 'Lata', valor: 49.9 });
  assert.deepEqual(basico(s.velas[22]), { codigo: 'ABV023', aroma: 'Vanilla', tamanho: '180 g', embalagem: 'Vidro', valor: 65 });
  assert.deepEqual(basico(s.velas[26]), { codigo: 'ABV027', aroma: 'Vanilla Daslu', tamanho: '140 g', embalagem: 'Lata colorida', valor: 55 });
});

test('Velas: toda vela do catálogo tem a foto no site, leve', () => {
  const p = planilha(); p.ctx.prepararVelas();
  for (const v of p.site().velas) {
    const f = new URL(`../public/site/imagens/velas/${v.codigo}.webp`, import.meta.url);
    assert.ok(fs.existsSync(f), v.codigo); assert.ok(fs.statSync(f).size < 200_000, v.codigo);
  }
});

test('Velas: caixa seletora no menu, tamanho, embalagem e situação, sem aceitar palavra errada', () => {
  const p = planilha(); p.ctx.prepararVelas();
  assert.deepEqual(p.caixas['1,2'].opcoes, ['ATIVADO', 'DESATIVADO']);
  for (const k of ['1,2', '5,3', '5,4', '5,6']) assert.equal(p.caixas[k].aceitaErrada, false);
});

test('Velas: usar "Preparar" de novo não troca nada do que ele mudou', () => {
  const p = planilha(); p.ctx.prepararVelas();
  p.cel[1][2] = 'ATIVADO'; p.cel[5][5] = 52; p.cel[6][6] = 'DESATIVADO';
  p.ctx.prepararVelas();
  const s = p.site();
  assert.equal(s.ativo, true); assert.equal(s.velas[0].valor, 52); assert.equal(s.velas.length, 26);
  assert.ok(!s.velas.some((v: any) => v.codigo === 'ABV002'));
});

test('Velas: linha com erro não vai ao site e ganha aviso; as outras continuam', () => {
  const p = planilha(); p.ctx.prepararVelas();
  p.cel[5][5] = 'quarenta'; p.cel[6][1] = 'ABV003'; p.cel[32] = []; p.cel[33] = [, 'ABV028', 'Figo', '90 g', 'Lata', '1.049,90', 'ATIVADO'];
  p.ctx.conferirVelas();
  const s = p.site();
  assert.match(p.cel[5][7], /valor/); assert.match(p.cel[7][7], /repetido/);
  assert.equal(s.velas.length, 26); assert.equal(s.velas.at(-1).valor, 1049.9);
  assert.match(p.alertas[0], /DESATIVADO/);
});

test('Velas: planilha com problema = menu desligado, nunca erro no site', () => {
  assert.equal(planilha().site().ativo, false);
});

test('Velas: descrição, notas, queima e textos vão para o site, sem promessa de saúde e com no máximo 3 horas acesa', () => {
  const p = planilha(); p.ctx.prepararVelas();
  const s = p.site(), v = (c: string) => s.velas.find((x: any) => x.codigo === c);
  assert.match(v('ABV008').descricao, /Herbal/); assert.equal(v('ABV005').topo, 'Lichia, Maçã e Bergamota');
  assert.deepEqual([v('ABV001').queima, v('ABV024').queima, v('ABV023').queima], ['cerca de 10 horas', 'cerca de 26 horas', 'cerca de 36 horas']);
  assert.match(s.textos.uso, /mais de 3 horas/); assert.ok(s.textos.sobre && s.textos.composicao);
  const tudo = JSON.stringify(s);
  assert.doesNotMatch(tudo, /ins[ôo]nia|depress|estresse|stress|ansiedade|cansa[çc]o|concentra|mem[óo]ria|terap|cura|combate|afrodis|fluidos|melhor marca|4 horas/i);
});

test('Velas: a planilha já criada ganha as colunas novas sem perder o que ele escreveu', () => {
  const p = planilha(); p.ctx.prepararVelas();
  for (let l = 4; l <= 31; l++) p.cel[l] = p.cel[l].slice(0, 8); // como era a 1ª versão: 7 colunas
  p.cel[5][8] = 'Texto do Luciano'; p.cel[7][5] = 51;
  p.abas.Textos.cel[3][2] = 'Sobre do Luciano';
  p.ctx.prepararVelas();
  const s = p.site();
  assert.equal(s.velas[0].descricao, 'Texto do Luciano'); assert.equal(s.velas[2].valor, 51);
  assert.match(s.velas[2].descricao, /frutas/); assert.equal(s.textos.sobre, 'Sobre do Luciano');
  assert.equal(p.cel[4][12], 'Tempo de queima');
});

test('Velas: "Preparar" cria o aviso da cor sem trocar os textos que ele já mudou; apagou = não vai para o site', () => {
  const p = planilha(); p.ctx.prepararVelas();
  const t = p.abas.Textos.cel;
  assert.equal(t[6][1], 'Aviso da cor (só nas latas)'); assert.match(p.site().textos.avisoCor, /conforme a disponibilidade/);
  t[3][2] = 'Frase do Luciano'; t[4][2] = 'cera de coco'; t[6] = [];
  assert.equal(p.site().textos.avisoCor, '');
  p.ctx.prepararVelas();
  assert.equal(p.site().textos.sobre, 'Frase do Luciano'); assert.equal(p.site().textos.composicao, 'cera de coco'); assert.ok(p.site().textos.avisoCor);
});
