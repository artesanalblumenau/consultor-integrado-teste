import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 28/12/2026: menu de velas, planilha separada, começa DESATIVADO, com carrinho e WhatsApp.
const PAGINA = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const BLOCO = PAGINA.slice(PAGINA.indexOf('<!--ab-velas:inicio-->'), PAGINA.indexOf('<!--ab-velas:fim-->'));

const JS = fs.readFileSync(new URL('../../public/site/velas.js', import.meta.url), 'utf8');

/** Roda o bloco das velas numa página de mentira. */
async function abrir(planilha: any, { busca = '', guardada = null as any, hash = '' } = {}) {
  const classes = new Set<string>(), ouvir: Record<string, any> = {}, loja: Record<string, string> = {}, carrinho: any[] = [];
  if (guardada) loja.abVelas = JSON.stringify(guardada);
  const conteudo: any = { innerHTML: '', addEventListener: (_: string, f: any) => { ouvir.clique = f; } }, voltar = { textContent: '' };
  const document: any = {
    readyState: 'complete', getElementById: (id: string) => (id === 'abInfoTopicContent' ? conteudo : id === 'abInfoBackText' ? voltar : null),
    body: { classList: { add: (c: string) => classes.add(c), toggle: (c: string, s: boolean) => (s ? classes.add(c) : classes.delete(c)) } },
  };
  const window: any = {
    abInfoVoltar() { window.closeInfoTopic(); }, closeInfoTopic() { classes.delete('ab-info-view-active'); conteudo.innerHTML = ''; }, openInfoTopic() {}, openInfoHub() {},
    scrollTo() {}, addEventListener() {}, abAdicionarVela: (v: any) => { carrinho.push(v); return true; }, abWhatsappLoja: () => '5547000000000',
  };
  const location = { search: busca, hash, pathname: '/' };
  new Function('window', 'document', 'location', 'history', 'localStorage', 'fetch', 'setTimeout', JS)(window, document, location, { replaceState() {} },
    { getItem: (k: string) => loja[k] ?? null, setItem: (k: string, v: string) => { loja[k] = v; } },
    () => (planilha ? Promise.resolve({ json: () => Promise.resolve(planilha) }) : Promise.reject(new Error('fora'))), () => 0);
  await new Promise((r) => setTimeout(r, 5));
  const clicar = (atributo: string, valor: string) => { const b: any = { hasAttribute: (a: string) => a === atributo, getAttribute: () => valor, innerHTML: '' }; ouvir.clique({ target: { closest: () => b } }); };
  return { window, classes, conteudo, voltar, carrinho, clicar };
}
const VELA = { codigo: 'ABV008', aroma: 'Alecrim <Le Lis>', tamanho: '90 g', embalagem: 'Lata', valor: 49.9, descricao: 'Herbal', topo: 'Limão', queima: 'cerca de 10 horas' };
const VELA2 = { codigo: 'ABV023', aroma: 'Vanilla', tamanho: '180 g', embalagem: 'Vidro', valor: 65 };

test('Velas no site: DESATIVADO, planilha fora ou vazia = nenhum cliente vê o menu', async () => {
  for (const p of [{ ativo: false, velas: [VELA] }, null, { ativo: true, velas: [] }, { ativo: false, velas: [], erro: 'x' }]) {
    const s = await abrir(p); assert.ok(!s.classes.has('ab-velas-on'));
    s.window.abVelas.abrir(); assert.equal(s.conteudo.innerHTML, '');
  }
  assert.match(BLOCO, /body:not\(\.ab-velas-on\) \[data-velas-menu\]\{display:none!important\}/);
  assert.equal((PAGINA.match(/<button[^>]*data-velas-menu/g) || []).length, 2, 'menu do computador e do celular');
});

test('Velas no site: ATIVADO mostra as velas; o link de prévia mostra mesmo desativado', async () => {
  for (const [p, busca] of [[{ ativo: true, velas: [VELA, VELA2] }, ''], [{ ativo: false, velas: [VELA, VELA2] }, '?velas=previa']] as any) {
    const s = await abrir(p, { busca }); assert.ok(s.classes.has('ab-velas-on'));
    s.window.abVelas.abrir();
    assert.match(s.conteudo.innerHTML, /imagens\/velas\/ABV008\.webp/); assert.match(s.conteudo.innerHTML, /R\$\s49,90/);
    assert.ok(!s.conteudo.innerHTML.includes('<Le Lis>'), 'texto da planilha sai escapado');
    s.clicar('data-vela-tamanho', '180 g');
    assert.ok(!s.conteudo.innerHTML.includes('ABV008.webp')); assert.match(s.conteudo.innerHTML, /ABV023\.webp/);
  }
});

test('Velas no site: ficha com descrição, notas e queima; voltar vai para a lista e depois para a loja', async () => {
  const s = await abrir({ ativo: true, velas: [VELA, VELA2], textos: { uso: 'Apare o pavio.\nNão deixe sozinha.' } });
  s.window.abVelas.abrir(); s.clicar('data-vela-ver', 'ABV008');
  for (const t of ['Herbal', 'Topo:', 'cerca de 10 horas', 'Apare o pavio.', 'wa.me/5547000000000']) assert.ok(s.conteudo.innerHTML.includes(t), t);
  assert.equal(s.voltar.textContent, 'Voltar às velas');
  s.window.abInfoVoltar(); assert.match(s.conteudo.innerHTML, /abw-grade/);
  s.window.abInfoVoltar(); assert.ok(!s.classes.has('ab-info-view-active')); assert.ok(!s.classes.has('ab-velas-tela'));
  s.window.abVelas.abrir(); s.clicar('data-vela-add', 'ABV023'); assert.equal(s.carrinho[0].codigo, 'ABV023');
});

test('Velas no site: planilha lenta usa a última leitura; desligou na planilha, o menu some', async () => {
  const guardada = { ativo: true, velas: [VELA] };
  assert.ok((await abrir(null, { guardada })).classes.has('ab-velas-on'));
  assert.ok(!(await abrir({ ativo: false, velas: [VELA] }, { guardada })).classes.has('ab-velas-on'));
});

test('Velas no carrinho: não contam como frasco e o frete com vela é combinado, nunca cotado só pelos perfumes', () => {
  assert.match(PAGINA, /cart\.forEach\(i=>\{ if\(i\.tipo==='vela'\) return; if\(String\(i\.size\)==='100'\)/);
  const ini = PAGINA.indexOf('window.abTextoFreteCarrinho=function'), fim = PAGINA.indexOf('// Resumo claro', ini), w: any = {};
  new Function('window', 'ehTransportadora', 'escapeHtml', 'money', 'textoFrascos', PAGINA.slice(ini, fim))(w, (v: string) => v.startsWith('Correios'), String, String, () => '');
  const base = { q: { f60: 1, f100: 0, total: 1 }, envio: 'Correios/transportadora (calcular frete)', max: 10, aberto: false };
  assert.match(w.abTextoFreteCarrinho({ ...base, velas: true }), /combinado pelo WhatsApp/);
  assert.ok(!w.abTextoFreteCarrinho({ ...base, velas: true }).includes('data-cf-abrir'));
  assert.match(w.abTextoFreteCarrinho({ ...base, velas: false }), /data-cf-abrir/);
});

test('Frete com vela (28/12 19h18): conta por tamanho; tamanho sem peso continua no WhatsApp; textos falam da vela', () => {
  const fonte = PAGINA.match(/function contarFrascos\(\)\{[^\n]*\}/)![0] + PAGINA.match(/function lugaresCarrinho\(q\)\{[^\n]*\}/)![0] + PAGINA.match(/function velasUrl\(q\)\{[^\n]*\}/)![0] + PAGINA.match(/function textoFrascos\(q\)\{[^\n]*\}/)![0];
  const rodar = new Function('cart', fonte + ';const q=contarFrascos();return{q,url:velasUrl(q),texto:textoFrascos(q)}');
  const vela = (size: string, qty: number) => ({ tipo: 'vela', size, qty });
  const r = rodar([{ size: '60', qty: 1 }, { size: '100', qty: 1 }, vela('180 g', 1)]);
  assert.deepEqual([r.q.f60, r.q.f100, r.q.total, r.q.v180, r.q.lugares, r.q.semPeso], [1, 1, 2, 1, 4, 0]);
  assert.equal(r.url, '&v180=1');
  assert.equal(r.texto, '2 frascos (1 de 60 ml + 1 de 100 ml) + 1 vela');
  assert.equal(rodar([vela('90 g', 2), vela('140g', 1)]).texto, '3 velas');
  assert.equal(rodar([vela('120 g', 1)]).q.semPeso, 1);
  assert.equal(rodar([{ size: '60', qty: 2 }]).url, '');
  const ini = PAGINA.indexOf('window.abTextoFreteCarrinho=function'), fim = PAGINA.indexOf('// Resumo claro', ini), w: any = {};
  new Function('window', 'ehTransportadora', 'escapeHtml', 'money', 'textoFrascos', PAGINA.slice(ini, fim))(w, () => true, String, String, () => '');
  const cheio = w.abTextoFreteCarrinho({ q: { f60: 2, f100: 0, total: 2, v180: 2, lugares: 6, velas: 2 }, envio: 'Correios', max: 4, velas: false, aberto: false });
  assert.match(cheio, /combinado pelo WhatsApp/); assert.ok(!cheio.includes('data-cf-abrir')); assert.ok(!cheio.includes('frascos'));
});

// Luciano 28/12 20h12: "a branca, a preta e as coloridas podem ter variações de cores... conforme o estoque"; a de vidro não muda; "bem visível".
test('Aviso da cor: nas latas, na lista, no card e em cima do preço; na de vidro, não', async () => {
  const COLORIDA = { ...VELA, codigo: 'ABV025', tamanho: '140 g', embalagem: 'Lata colorida' };
  const s = await abrir({ ativo: true, velas: [VELA, VELA2, COLORIDA], textos: { avisoCor: 'A cor <pode> variar.' } });
  s.window.abVelas.abrir();
  assert.equal((s.conteudo.innerHTML.match(/abw-aviso/g) || []).length, 1); assert.equal((s.conteudo.innerHTML.match(/abw-cor"/g) || []).length, 2, 'só nos 2 cards de lata');
  assert.match(s.conteudo.innerHTML, /A cor &lt;pode&gt; variar\./);
  s.clicar('data-vela-tamanho', '180 g'); assert.ok(!/abw-aviso|abw-cor"/.test(s.conteudo.innerHTML), 'só vidro na tela: sem aviso');
  for (const c of ['ABV008', 'ABV025']) { s.clicar('data-vela-ver', c); const h = s.conteudo.innerHTML; assert.ok(h.indexOf('abw-aviso') > 0 && h.indexOf('abw-aviso') < h.indexOf('abw-preco'), c); }
  s.clicar('data-vela-ver', 'ABV023'); assert.ok(!s.conteudo.innerHTML.includes('abw-aviso'));
});

test('Aviso da cor vazio, ou planilha com o código antigo: não aparece nada', async () => {
  for (const textos of [{ avisoCor: '' }, {}]) {
    const s = await abrir({ ativo: true, velas: [VELA], textos }); s.window.abVelas.abrir(); assert.ok(!/abw-aviso|abw-cor"/.test(s.conteudo.innerHTML));
    s.clicar('data-vela-ver', 'ABV008'); assert.ok(!s.conteudo.innerHTML.includes('abw-aviso'));
  }
});
