// Tópicos extras nas Informações (Luciano 27/12/2026): "deixar pronto mais, para quando eu precisar colocar", no mesmo molde dos
// que já existem. Ele escreve na aba Informações, manda a imagem pelo menu 9 da ADM AB e muda para ATIVO.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (p: string) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const GS = ler('mensagens-do-site/mensagens-do-site.gs'), ADM = ler('administrativo/adm-ab.gs'), html = ler('public/site/index.html');
const bloco = html.match(/<script id="ab-informacoes">([\s\S]*?)<\/script>/)![1];
const igual = (a: unknown, b: unknown, m?: string) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);

/** Só a aba Informações, com o que cada célula tem. */
function planilha() {
  const linhas: any[][] = [], abas: any[] = [];
  const aba: any = { setColumnWidth() {}, setFrozenRows() {}, getName: () => 'Informações', getLastRow: () => linhas.reduce((n, l, i) => (l?.some((v) => v !== '' && v != null) ? i + 1 : n), 0) };
  aba.getRange = (r: number, c: number, nr = 1, nc = 1) => {
    const f: any = new Proxy({}, { get: (_t, k) => k === 'getDisplayValues' ? () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => String(linhas[r - 1 + i]?.[c - 1 + j] ?? '')))
      : k === 'setValues' ? (v: any[][]) => { assert.deepEqual([v.length, v[0].length], [nr, nc]); v.forEach((l, i) => l.forEach((x, j) => { (linhas[r - 1 + i] ||= [])[c - 1 + j] = x; })); return f; }
      : k === 'setValue' ? (x: any) => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) (linhas[r - 1 + i] ||= [])[c - 1 + j] = x; return f; } : () => f });
    return f;
  };
  const p = { getSheets: () => abas, getSheetByName: () => abas[0] || null, insertSheet: () => { abas.push(aba); return aba; } };
  const regra: any = new Proxy({}, { get: () => () => regra });
  const ctx: any = { SpreadsheetApp: { getActiveSpreadsheet: () => p, newDataValidation: () => regra } };
  vm.runInNewContext(GS, ctx);
  ctx.prepararAbaInformacoes();
  return { ctx, linhas, linha: (nome: string) => linhas.find((l) => l?.[0] === nome || l?.[1] === nome)!, info: () => { const i = ctx.lerAbaInformacoes_(); return { ativo: i.ativo, whatsapp: i.whatsapp, paginas: i.paginas, perguntas: i.perguntas, extras: i.extras, escondidas: i.escondidas }; } };
}

/** A página, com os textos, os cards e o bloco de verdade. */
function pagina(hash = '', guardado?: unknown) {
  const c: any = { location: { hash }, URLSearchParams };
  const abertos: string[] = [], classes = new Set<string>(), grade = { innerHTML: '' };
  vm.runInNewContext(html.match(/const hubCards=\[[\s\S]*?\n  \];/)![0].replace('const ', 'var ') + html.match(/const topics=\{[\s\S]*?\n  \};/)![0].replace('const ', 'var ')
    + html.match(/const semImagem=.*\n\s*const gradeDaCentral=.*/)![0], c);
  const ouvintes: any = {}, caixa: any = guardado ? { abInformacoes: JSON.stringify(guardado) } : {};
  const w: any = { location: { search: '', hash }, addEventListener: (n: string, f: any) => { ouvintes[n] = f; }, localStorage: { getItem: (k: string) => caixa[k] ?? null, setItem: (k: string, v: string) => { caixa[k] = v; }, removeItem: (k: string) => { delete caixa[k]; } },
    openInfoTopic: (k: string) => { abertos.push(k); classes.add('ab-info-view-active'); }, openInfoHub: () => { abertos.push('central'); w.location.hash = '#informacoes'; },
    abInfoPecas: { topics: c.topics, hubCards: c.hubCards, grade: vm.runInNewContext('gradeDaCentral', c), content: { querySelector: (s: string) => (s === '.ab-hub-grid' ? grade : null), querySelectorAll: () => [] } } };
  vm.runInNewContext(bloco, { window: w, document: { addEventListener() {}, body: { classList: { contains: (x: string) => classes.has(x) } } }, URLSearchParams, encodeURIComponent });
  return { pecas: w.abInfoPecas, grade, abertos, chaves: () => Array.from(w.abInfoPecas.hubCards, (x: any) => x[0]), planilha: (informacoes: unknown) => ouvintes['ab-planilha']({ detail: { informacoes } }) };
}
const SETE = ['agendamento', 'comprar', 'entrega', 'frascos', 'fidelidade', 'duvidas', 'sobre-loja'];

test('"Preparar" cria os 5 tópicos extras DESATIVADOS e o site continua igual', () => {
  const g = planilha(), p = pagina('#informacoes'), antes = JSON.stringify([p.pecas.topics, p.pecas.hubCards]);
  for (let n = 1; n <= 5; n++) assert.deepEqual(g.linha('Tópico extra ' + n).slice(6, 8), ['DESATIVADO', 'DESATIVADO: não aparece no site.']);
  assert.ok(g.linhas.slice(5, 15).every((l) => l[6] === 'ATIVO' && l[7] === 'OK'), 'as 5 páginas e as 5 perguntas');
  p.planilha(g.info());
  assert.equal(JSON.stringify([p.pecas.topics, p.pecas.hubCards]), antes);
  assert.equal(p.grade.innerHTML, '', 'nem redesenha');
  assert.doesNotMatch(p.pecas.grade(), /onerror/);
});

test('ATIVO com título e texto: entra depois dos outros, no mesmo molde; o botão do WhatsApp é opcional', () => {
  const g = planilha(), p = pagina('#informacoes');
  Object.assign(g.linha('Tópico extra 2'), { 1: 'Cuidados & dicas', 2: 'Frase do card', 3: 'Abertura', 4: '# Sub\n- item\n*ouro*', 5: 'Tirar dúvida', 6: 'ATIVO' });
  Object.assign(g.linha('Tópico extra 4'), { 1: 'Sem botão', 4: 'Texto', 6: 'ATIVO' });
  g.ctx.conferirInformacoes();
  assert.match(g.linha('Tópico extra 2')[7], /^OK: NO AR/);
  assert.match(g.linha('Tópico extra 4')[7], /Falta a frase no card/);
  p.planilha(g.info());
  assert.deepEqual(p.chaves(), [...SETE, 'extra-2', 'extra-4']);
  const t = p.pecas.topics['extra-2'];
  assert.deepEqual([t.title, t.intro], ['Cuidados &amp; dicas', 'Abertura']);
  assert.ok(t.html.startsWith('<div class="ab-info-panel ab-info-has-icon"><div class="ab-info-body"><h3>Sub</h3><ul><li>item</li></ul><p><strong style="color:#e5bd67">ouro</strong></p><a class="ab-info-action" href="https://wa.me/5547999321202?text='));
  assert.match(t.html, /quero%20saber%20sobre%3A%20Cuidados%20%26%20dicas".*fa-whatsapp"><\/i> Tirar dúvida <i /);
  assert.doesNotMatch(p.pecas.topics['extra-4'].html, /wa\.me|ab-info-action/);
  assert.match(p.grade.innerHTML, /abAbrirDaCentral\('extra-2'\)"><img class="ab-hub-icone" src="\/site\/imagens\/informacoes\/topico-extra-2\.webp"[^>]*onerror="this\.onerror=null;this\.src='\/site\/imagens\/informacoes\/icone-topico\.webp'"/);
  assert.ok(fs.statSync(new URL('../../public/site/imagens/informacoes/icone-topico.webp', import.meta.url)).size < 120 * 1024);
  g.linha('Tópico extra 2')[6] = 'DESATIVADO';
  p.planilha(g.info());
  assert.deepEqual(p.chaves(), [...SETE, 'extra-4']);
  assert.equal(p.pecas.topics['extra-2'], undefined);
});

test('ATIVO pela metade não aparece e o Aviso diz o que falta; repetido vale o primeiro', () => {
  const g = planilha(), aviso = (o: object) => { Object.assign(g.linha('Tópico extra 1'), { 1: '', 4: '', 6: 'ATIVO', ...o }); g.ctx.conferirInformacoes(); assert.equal(g.info().extras.length, 0); return g.linha('Tópico extra 1')[7]; };
  assert.match(aviso({}), /falta o título \(coluna B\) e o texto \(coluna E\)/);
  assert.match(aviso({ 1: 'T' }), /falta o texto/);
  assert.match(aviso({ 4: 'X' }), /falta o título/);
  assert.match(aviso({ 1: 'T', 4: 'X', 6: 'DESATIVADO' }), /Está pronto: mude para ATIVO/);
  assert.match(aviso({ 1: 'T', 4: 'X', 6: '' }), /DESATIVADO/, 'em branco não põe no ar');
  g.linha('Tópico extra 1')[6] = 'ATIVO';
  g.linhas.push(['Tópico extra 1', 'Outro', '', '', 'Y', '', 'ATIVO']);
  assert.deepEqual(Array.from(g.info().extras, (x: any) => x.titulo), ['T']);
});

test('a mesma caixinha esconde um tópico de hoje ou uma pergunta, e volta', () => {
  const g = planilha(), p = pagina('#informacoes');
  g.linha('Entrega e retirada')[6] = 'DESATIVADO'; g.linha('Quais são as formas de pagamento?')[6] = 'DESATIVADO';
  p.planilha(g.info());
  assert.deepEqual(p.chaves(), SETE.filter((k) => k !== 'entrega'));
  assert.doesNotMatch(p.pecas.topics.duvidas.html, /formas de pagamento/);
  assert.match(p.pecas.topics.duvidas.html, /outras cidades/);
  g.linha('Entrega e retirada')[6] = 'ATIVO';
  p.planilha(g.info());
  assert.deepEqual(p.chaves(), SETE);
  igual(p.pecas.hubCards, pagina().pecas.hubCards);
});

test('aba como está hoje (sem a coluna Situação): antes de "Preparar" nada muda; depois a coluna entra e o que ele escreveu fica', () => {
  const g = planilha();
  g.linhas.length = 15; // tira os extras
  for (const l of g.linhas) if (l) l.length = 6;
  g.linhas[3][6] = 'Aviso'; for (let i = 5; i < 15; i++) g.linhas[i][6] = 'OK';
  g.linhas[5][1] = 'Meu título';
  igual([g.info().extras, g.info().escondidas, g.info().perguntas.length], [[], [], 5]);
  g.ctx.conferirInformacoes();
  assert.equal(g.linhas[3][6], 'Aviso');
  for (let i = 0; i < 2; i++) {
    g.ctx.prepararAbaInformacoes();
    assert.deepEqual([g.linhas[3][6], g.linhas[3][7], g.linhas[5][1], g.linhas[5][6], g.linhas[5][7]], ['Situação', 'Aviso', 'Meu título', i ? 'DESATIVADO' : 'ATIVO', i ? 'DESATIVADO: este tópico não aparece no site.' : 'OK']);
    assert.equal(g.linhas.filter((l) => /^Tópico extra/.test(l?.[0])).length, 5);
    g.linhas[5][6] = 'DESATIVADO';
  }
});

test('chave geral DESATIVADO, planilha fora ou resposta estranha: só os tópicos de sempre; texto nunca vira código', () => {
  const x = { n: 1, titulo: 'T', texto: 'X' }, p = pagina();
  for (const ruim of [null, undefined, { ativo: false, extras: [x], escondidas: ['entrega'] }, { ativo: true, extras: 'x', escondidas: 'entrega' }, { ativo: true, extras: [null, { n: 9, titulo: 'T', texto: 'X' }, { n: 1, titulo: 'T' }] }]) { p.planilha(ruim); assert.deepEqual(p.chaves(), SETE); }
  const mau = '<img src=x onerror=alert(1)>"\'';
  p.planilha({ ativo: true, extras: [{ n: 1, titulo: mau, card: mau, abertura: mau, texto: mau, botao: mau }] });
  assert.doesNotMatch(JSON.stringify(p.pecas.topics['extra-1']) + p.pecas.grade(), /<img src=x/);
  assert.doesNotMatch(p.pecas.topics['extra-1'].html, /href="[^"]*[<>]/);
});

test('link direto #informacoes-extra-1: abre quando a planilha responde; saiu do ar com ele aberto → volta para a Central', () => {
  const info = { ativo: true, extras: [{ n: 1, titulo: 'T', texto: 'X' }] };
  const p = pagina('#informacoes-extra-1');
  assert.deepEqual(p.abertos, []);
  p.planilha(info); p.planilha(info);
  assert.deepEqual(p.abertos, ['extra-1']);
  p.planilha({ ativo: true, extras: [] });
  assert.deepEqual(p.abertos, ['extra-1', 'central']);
  assert.deepEqual(pagina('#informacoes-extra-1', info).abertos, ['extra-1'], 'com a última leitura do aparelho, na hora');
  assert.equal((html.match(/\|extra-\[1-5\]\|frascos\|fidelidade\)\$\//g) || []).length, 2);
});

test('ADM AB: menu 9 manda a imagem para o nome certo, só de 1 a 5; menu 10 mostra com nome claro', () => {
  const ctx: any = {};
  vm.runInNewContext(ADM + '\ngh_ = function () { return []; };', ctx);
  for (let n = 1; n <= 5; n++) {
    const d = ctx.prepararEnvio({ tipo: 'topico', topico: String(n) });
    assert.equal(d.caminho, `public/site/imagens/informacoes/topico-extra-${n}.webp`);
    assert.equal(ctx.fichaDaImagem_({ path: d.caminho, sha: 'x', size: 1 }, {}, {}).nome, d.titulo);
  }
  for (const topico of ['0', '6', '', 'x', '1.5', undefined]) assert.throws(() => ctx.prepararEnvio({ tipo: 'topico', topico }), /de 1 a 5/);
  for (const c of ['icone-duvidas', 'topico-extra-6', 'topico-extra-1/../../index', 'codigo-fragrancias']) assert.throws(() => ctx.travaDoDestino_(`public/site/imagens/informacoes/${c}.webp`), /Trava/);
  assert.match(ADM, /<option value="topico">/);
  assert.match(ADM, /if\(p\.tipo==='topico'\)return\{l:600,a:480,transparente:true\}/);
});
