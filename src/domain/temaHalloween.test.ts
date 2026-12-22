// Tema do Halloween (Luciano 19/12/2026 22h): layout DIFERENTE dos outros temas — as figuras VOAM pela tela toda
// (onde a pessoa estiver na página), uma de cada vez, e nada fica preso na linha do banner.
// O MASCOTE AB de BRUXO, num caldeirão voador, faz a cena (ideia B): para no meio, vira de frente, mexe o caldeirão,
// joga uma POÇÃO que vem para a tela e estoura em fumacinha roxa com brilhos, pisca e segue.
// Revezando com ele: bruxa na vassoura (diagonal), fantasminha (surge, flutua, some) e esqueleto (espia da beirada de
// baixo, acena e desce). Fixos: faixa, morceguinhos caindo, abobrinha nos cards, morceguinhos no "Adicionar",
// teias/lua/névoa nas beiradas (sem trocar o fundo) e duas abóboras acima do rodapé.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-halloween">';
const ini = html.indexOf(abre);
const HW = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/halloween/', import.meta.url);

test('Halloween: o bloco existe, espera o motor e só liga com o tema "halloween"', () => {
  assert.ok(ini > 0, 'falta o bloco <script id="ab-halloween">');
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  assert.match(HW, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(HW, /if \(!window\.abTemas \|\| window\.abTemas\.ligado\("halloween"\) !== true\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(HW, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
});

test('Halloween: as imagens existem e são leves', () => {
  const nomes: string[] = ['pocao.webp', 'estouro.webp', 'brilho-1.webp', 'brilho-2.webp', 'brilho-3.webp',
    'morcego-1.webp', 'morcego-2.webp', 'abobora-card.webp', 'teia.webp', 'lua.webp'];
  for (let i = 1; i <= 9; i++) nomes.push(`bruxo-voando-${i}.webp`);
  for (let i = 1; i <= 8; i++) nomes.push(`bruxo-parada-${i}.webp`);
  for (let i = 1; i <= 6; i++) nomes.push(`bruxa-${i}.webp`);
  for (let i = 1; i <= 4; i++) nomes.push(`fantasma-${i}.webp`);
  for (let i = 1; i <= 5; i++) nomes.push(`esqueleto-${i}.webp`);
  for (const nome of nomes) {
    const arq = new URL(nome, pasta);
    assert.ok(fs.existsSync(arq), `falta ${nome}`);
    assert.ok(fs.statSync(arq).size < 60_000, `${nome} pesado demais`);
  }
  for (const nome of ['rodape-abobora-grande.webp', 'rodape-abobora-pequena.webp']) assert.ok(fs.statSync(new URL(nome, pasta)).size < 120_000);
  assert.match(HW, /var PASTA = "\/site\/imagens\/temas\/halloween\/";/);
});

test('Halloween: as figuras voam pela tela toda sem atrapalhar (clique passa, não passa digitando nem com o chat aberto)', () => {
  assert.match(HW, /\.abh-voa\{position:fixed;left:0;top:0;pointer-events:none;z-index:39;/);
  assert.match(HW, /if \(ocupado \|\| chatAberto\(\) \|\| digitando\(\)\) return false;/);
  assert.match(HW, /body\.abh-passando #ab-consultor-launcher\{opacity:0/);
  assert.match(HW, /velocidade: 55,/);
  assert.match(HW, /intervaloMin: 10000,/);
  assert.match(HW, /intervaloMax: 14000,/);
  // uma figura de cada vez: o mascote na 1ª passagem (4 s) e depois a cada 3 figuras
  assert.match(HW, /var ordem = \["bruxa", "fantasma", "esqueleto", "bruxo"\];/);
  assert.match(HW, /\}, 4000\);/);
  // nada preso na linha do banner
  assert.doesNotMatch(HW, /topoNaLinha/);
});

test('Halloween: o mascote bruxo para no meio, joga a poção para a tela, ela estoura e ele segue', () => {
  assert.match(HW, /bruxo: \{ alturaPc: 110, alturaCelular: 82 \}/);
  assert.match(HW, /var paraEm = \(vw - larg\) \/ 2;/);
  // 8 quadros da parada: freia, vira, de frente, mexe o caldeirão, pega a poção, JOGA, pisca, vira de volta.
  assert.match(HW, /parada: \[160, 220, 380, 650, 550, 260, 800, 260\]/);
  assert.match(HW, /if \(q === 5 && !pocaoSaiu\) \{ pocaoSaiu = true; pocao\(/);
  assert.match(HW, /function pocao\(x, y, alt\)/);
  assert.match(HW, /function estouro\(x, y, tam\)/);
  assert.match(HW, /var andou = s < chegaMeio \? s : \(s < chegaMeio \+ tempoParada \? chegaMeio : s - tempoParada\);/);
  assert.match(HW, /if \(x > vw \+ 10\) fim = true;/);
});

test('Halloween: bruxa em diagonal, fantasminha que surge e some, esqueleto que espia de baixo', () => {
  assert.match(HW, /function bruxa\(\)/);
  assert.match(HW, /function fantasma\(\)/);
  assert.match(HW, /function esqueleto\(\)/);
  assert.match(HW, /bruxa: \{ alturaPc: 80, alturaCelular: 64 \}/);
  assert.match(HW, /fantasma: \{ alturaPc: 70, alturaCelular: 56 \}/);
  assert.match(HW, /esqueleto: \{ alturaPc: 110, alturaCelular: 86 \}/);
  // o esqueleto sobe da beirada de baixo da tela
  assert.match(HW, /var base = window\.innerHeight;/);
});

test('Halloween: decoração só nas beiradas (teias no banner, lua no título, névoa embaixo) e abóboras no rodapé', () => {
  assert.match(HW, /document\.querySelector\("\.ab-banner-carousel"\)/);
  assert.match(HW, /document\.getElementById\("catalogHeadingRow"\)/);
  assert.match(HW, /#abh-nevoa\{position:fixed;left:0;right:0;bottom:0;height:90px;pointer-events:none;/);
  assert.match(HW, /\.abh-rodape-grande\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(HW, /\.abh-rodape-pequena\{position:absolute;left:3%;bottom:0;height:150px/);
  assert.match(HW, /\.abh-rodape-grande\{height:155px;right:2%\}\.abh-rodape-pequena\{height:108px;left:2%\}/);
  assert.match(HW, /body\.ab-info-view-active #abh-faixa-rodape\{display:none\}/);
  assert.match(HW, /\.abh-cards-on #perfumesListContainer>\*::after\{content:'';position:absolute;top:-14px;right:18px;width:36px;height:36px;/);
});

test('Halloween: faixa e frases; menos movimento = só o que fica parado; morceguinhos no Adicionar', () => {
  assert.match(HW, /faixa: "✦ Halloween Artesanal ✦ Perfumes de arrepiar ✦"/);
  assert.match(HW, /faixaCelular: "✦ Halloween Artesanal ✦"/);
  assert.match(HW, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  const iReduz = HW.indexOf('if (reduzMovimento ||');
  assert.ok(iReduz > 0);
  assert.ok(HW.indexOf('montarRodape();') < iReduz);
  assert.ok(HW.indexOf('montarDecoracao();') < iReduz);
  assert.ok(iReduz < HW.indexOf('iniciarMorcegos();'));
  assert.ok(iReduz < HW.indexOf('if (auto) agendar();'));
  assert.match(HW, /closest\("\[data-cart-add\]"\)/);
});

test('Halloween: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Halloween", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'morcegos', 'abobora-cards', 'morcegos-adicionar', 'decoracao', 'bruxo', 'bruxa', 'fantasma', 'esqueleto', 'abobora-rodape']);
  for (const id of ids) assert.ok(HW.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(HW, /window\.abTemas\.enfeite\("halloween", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "halloween", "natal"\];/);
});

test('Halloween: os quadros de cada personagem têm a MESMA caixa (a troca de quadro não pula)', () => {
  const tam = (nome: string) => {
    const b = fs.readFileSync(new URL(nome, pasta));
    // WebP VP8X: largura/altura em 24 bits a partir do byte 24
    assert.equal(b.toString('ascii', 12, 16), 'VP8X', `${nome} sem cabeçalho VP8X`);
    return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)].join('x');
  };
  const grupos: Record<string, string[]> = {
    bruxo: [...Array.from({ length: 9 }, (_, i) => `bruxo-voando-${i + 1}.webp`), ...Array.from({ length: 8 }, (_, i) => `bruxo-parada-${i + 1}.webp`)],
    bruxa: Array.from({ length: 6 }, (_, i) => `bruxa-${i + 1}.webp`),
    fantasma: Array.from({ length: 4 }, (_, i) => `fantasma-${i + 1}.webp`),
    esqueleto: Array.from({ length: 5 }, (_, i) => `esqueleto-${i + 1}.webp`),
  };
  for (const [quem, nomes] of Object.entries(grupos)) {
    const tamanhos = new Set(nomes.map(tam));
    assert.equal(tamanhos.size, 1, `${quem}: quadros com tamanhos diferentes (${[...tamanhos].join(', ')})`);
  }
});
