// Tema do Halloween (Luciano 19/12/2026 22h): layout DIFERENTE dos outros temas — as figuras VOAM pela tela toda
// (onde a pessoa estiver na página), uma de cada vez, e nada fica preso na linha do banner.
// O MASCOTE AB de BRUXO fica na bancada do ateliê, faz a mágica (pega a poção, ela brilha, joga, some na fumaça) e atravessa
// a tela na VASSOURA, acenando no meio (Luciano 22/12 16h27: "caldeirão não voa"; antes voava num caldeirão e jogava a poção).
// Revezando com ele: bruxa na vassoura (diagonal), fantasminha (surge, flutua, some) e esqueleto (espia da beirada de
// baixo, acena e desce). Fixos: faixa, abobrinha nos cards, morceguinhos no "Adicionar" e duas abóboras no rodapé.
// 22/12/2026 (Luciano): FUNDO NOVO com a foto do ATELIÊ DA BRUXA PERFUMISTA; as figuras voando ficam ("não abro mão") e
// ficaram maiores no computador. Mudou de propósito: teias do banner, lua do título, névoa e morceguinhos caindo saíram.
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
  const nomes: string[] = ['pocao.webp', 'brilho-1.webp', 'brilho-2.webp', 'brilho-3.webp',
    'morcego-1.webp', 'morcego-2.webp', 'morcego-voo.webp', 'abobora-card.webp', 'chamas.webp', 'teias-fundo.webp', 'creepster.woff2'];
  for (let i = 1; i <= 6; i++) nomes.push(`vassoura-${i}.webp`);
  for (let i = 1; i <= 3; i++) nomes.push(`vassoura-aceno-${i}.webp`);
  for (let i = 1; i <= 6; i++) nomes.push(`bruxa-${i}.webp`);
  for (let i = 1; i <= 4; i++) nomes.push(`fantasma-${i}.webp`);
  for (let i = 1; i <= 5; i++) nomes.push(`esqueleto-${i}.webp`);
  for (const nome of nomes) {
    const arq = new URL(nome, pasta);
    assert.ok(fs.existsSync(arq), `falta ${nome}`);
    assert.ok(fs.statSync(arq).size < 60_000, `${nome} pesado demais`);
  }
  for (const nome of ['atelie-apagado.webp', 'atelie-aceso.webp']) assert.ok(fs.statSync(new URL(nome, pasta)).size < 150_000, nome);
  assert.ok(fs.statSync(new URL('bruxo-balcao.webp', pasta)).size < 240_000, '19 poses numa imagem só');
  for (const nome of ['teia.webp', 'lua.webp', 'estouro.webp', 'bruxo-voando-1.webp', 'bruxo-parada-1.webp']) assert.ok(!fs.existsSync(new URL(nome, pasta)), `${nome} não é mais usada`);
  for (const nome of ['rodape-abobora-grande.webp', 'rodape-abobora-pequena.webp']) assert.ok(fs.statSync(new URL(nome, pasta)).size < 120_000);
  assert.match(HW, /var PASTA = "\/site\/imagens\/temas\/halloween\/";/);
});

test('Halloween: as figuras voam pela tela toda sem atrapalhar (clique passa, não passa digitando nem com o chat aberto)', () => {
  assert.match(HW, /\.abh-voa\{position:fixed;left:0;top:0;pointer-events:none;z-index:39;/);
  assert.match(HW, /if \(ocupado \|\| chatAberto\(\) \|\| digitando\(\)\) return false;/);
  assert.match(HW, /body\.abh-passando #ab-consultor-launcher\{opacity:0/);
  assert.match(HW, /velocidade: \{ pc: 78, celular: 62 \}/);
  assert.match(HW, /intervaloMin: 10000,/);
  assert.match(HW, /intervaloMax: 14000,/);
  // uma figura de cada vez: o mascote na 1ª passagem (4 s) e depois a cada 3 figuras
  assert.match(HW, /var ordem = \["bruxa", "fantasma", "esqueleto", "bruxo"\];/);
  assert.match(HW, /\}, 4000\);/);
  // nada preso na linha do banner
  assert.doesNotMatch(HW, /topoNaLinha/);
});

test('Halloween: o mascote atravessa a tela na VASSOURA, no meio acena para quem vê, sem poção e sem caldeirão', () => {
  assert.match(HW, /bruxo: \{ alturaPc: 158, alturaCelular: 88 \}/);
  assert.match(HW, /carregar\(\[\["vassoura-", 6\], \["vassoura-aceno-", 3\]\]\)/);
  assert.match(HW, /aceno: \[\[1, 320\], \[2, 300\], \[3, 300\]/);
  assert.match(HW, /v \* 0\.35 \* t/); // acenando vai mais devagar, mas nunca para no ar
  assert.match(HW, /if \(x < vw \+ 10 && !chatAberto\(\)\) requestAnimationFrame\(passo\);/);
  assert.match(HW, /function rastro\(x, y, alt\)/);
  assert.doesNotMatch(HW, /function pocao\(|function estouro\(|bruxo-voando-"|bruxo-parada-"/);
});

test('Halloween: na bancada ele nunca fica parado; a mágica tem começo, meio e fim antes do voo', () => {
  // Luciano 22/12 16h55: "ele corta muito, do nada aparece com um frasco" → 19 quadros em sequência (folha de 5 por linha)
  const quadros = (nome: string) => {
    const corpo = HW.match(new RegExp(`@keyframes ${nome}\\{((?:[^{}]+\\{[^{}]*\\})+)\\}`))![1];
    return [...corpo.matchAll(/translate\(-(\d+)%,-(\d+)%\)/g)].map((m) => Number(m[1]) / 20 + (Number(m[2]) / 25) * 5 + 1);
  };
  assert.match(HW, /\.abh-corpo\{[^}]*animation:abh-espera 13s ease-in-out infinite\}/);
  assert.match(HW, /\.abh-balcao img\{[^}]*width:500%;height:400%;animation:abh-poses-espera 13s step-end infinite\}/);
  // esperando: pisca (2, 3, 2) e vira a cabeça aos poucos (4, 5, 6, 5, 4)
  assert.deepEqual(quadros('abh-poses-espera'), [1, 2, 3, 2, 1, 4, 5, 6, 5, 4, 1, 2, 3, 2, 1, 2, 3, 2, 1]);
  // mágica: abaixa a mão, pega o frasco atrás da bancada, traz com as duas mãos, chacoalha, arma o braço e joga, sem pular quadro
  assert.deepEqual(quadros('abh-poses-magia'), [1, 7, 8, 9, 10, 11, 12, 13, 14, 15, 14, 15, 14, 15, 13, 16, 17, 18, 19]);
  assert.match(HW, /abh-poses-magia 5\.25s step-end both/);
  assert.match(HW, /magia: 5080/);
  // com a cabeça virada, a mágica espera ele olhar para a frente
  assert.match(HW, /espera \? faltaOlharReto\(\) : 0/);
  assert.match(HW, /var espera = bancadaNaTela\(\) \? CONFIG\.magia : 0;/); // bancada fora da tela: já sai voando
  assert.match(HW, /if \(chatAberto\(\)\) terminar\(null\);/);
});

test('Halloween: bruxa em diagonal, fantasminha que surge e some, esqueleto que espia de baixo', () => {
  assert.match(HW, /function bruxa\(\)/);
  assert.match(HW, /function fantasma\(\)/);
  assert.match(HW, /function esqueleto\(\)/);
  assert.match(HW, /bruxa: \{ alturaPc: 118, alturaCelular: 64 \}/);
  assert.match(HW, /fantasma: \{ alturaPc: 104, alturaCelular: 56 \}/);
  assert.match(HW, /esqueleto: \{ alturaPc: 155, alturaCelular: 86 \}/);
  // o esqueleto sobe da beirada de baixo da tela
  assert.match(HW, /var base = window\.innerHeight;/);
});

test('Halloween: ateliê da bruxa logo abaixo do banner, só depois que as DUAS fotos abriram; some junto com o banner', () => {
  assert.match(HW, /foto\.onload = acesa\.onload = function \(\) \{\s*if \(--faltam\) return;\s*document\.body\.classList\.add\("abh-cenario-on"\);/);
  assert.match(HW, /banner\.parentNode\.insertBefore\(cena, banner\.nextSibling\);/);
  assert.match(HW, /body\.ab-search-active #abh-cena,body\.ab-info-view-active #abh-cena,#abh-cena\.abh-sem-banner\{display:none\}/);
  assert.match(HW, /body\.abh-cenario-on\{background:#220f34 url/);
  assert.match(HW, /\.abh-corte\{[^}]*overflow:hidden;z-index:-1;pointer-events:none/);
  // as velas acendem uma vez e depois a luz treme
  assert.match(HW, /\.abh-luz\{[^}]*animation:abh-acende 2\.6s ease-out 1s backwards,abh-treme 3\.7s linear 3\.6s infinite\}/);
  // nada mais cai por cima dos textos
  assert.doesNotMatch(HW, /iniciarMorcegos|createElement\("canvas"\)|abh-nevoa|abh-teia/);
});

test('Halloween: o mascote bruxo fica atrás da bancada e some de lá enquanto está voando (nunca dois ao mesmo tempo)', () => {
  assert.match(HW, /body\.abh-bruxo-voando \.abh-gente\{opacity:0;/);
  // Luciano 22/12 16h02: "ele some do nada" → joga a poção na bancada, sobe a fumaça e ele some DENTRO dela; na volta, outra fumaça.
  assert.match(HW, /body\.abh-bruxo-voando \.abh-frasco\{animation:abh-joga/);
  assert.match(HW, /body\.abh-bruxo-voando \.abh-puf\{animation:abh-puf /);
  assert.match(HW, /body\.abh-bruxo-voltou \.abh-puf\{animation:abh-puf-volta/);
  assert.match(HW, /classList\.add\("abh-bruxo-voando"\)/);
  const fim = HW.slice(HW.indexOf('function terminar(el)'), HW.indexOf('function passar(quem)'));
  assert.match(fim, /classList\.remove\("abh-bruxo-voando"\)/);
});

test('Halloween: na cena só se mexem transform e opacity; fora da tela para; menos movimento = parado e aceso', () => {
  const quadros = [...HW.matchAll(/@keyframes abh-[a-z-]+\{((?:[^{}]+\{[^{}]*\})+)\}/g)];
  assert.ok(quadros.length >= 10);
  for (const [, corpo] of quadros) for (const [, regra] of corpo.matchAll(/\{([^{}]*)\}/g))
    for (const d of regra.split(';').filter(Boolean)) assert.match(d.trim(), /^(transform|opacity):/, d);
  assert.match(HW, /#abh-cena\.abh-parada \*\{animation-play-state:paused!important\}/);
  assert.match(HW, /prefers-reduced-motion:reduce\)\{#abh-cena \*\{animation:none!important\}/);
});

test('Halloween: abóboras no rodapé e abobrinha nos cards', () => {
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
  assert.ok(HW.indexOf('montarCena();') < iReduz);
  assert.ok(iReduz < HW.indexOf('if (auto) agendar();'));
  assert.match(HW, /closest\("\[data-cart-add\]"\)/);
});

test('Halloween: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Halloween", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'morcegos', 'abobora-cards', 'morcegos-adicionar', 'cenario', 'bruxo', 'bruxa', 'fantasma', 'esqueleto', 'abobora-rodape']);
  for (const id of ids) assert.ok(HW.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(HW, /window\.abTemas\.enfeite\("halloween", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "oktoberfest", "halloween", "natal", "tema-livre", "ano-novo"\];/);
});

test('Halloween: os quadros de cada personagem têm a MESMA caixa (a troca de quadro não pula)', () => {
  const tam = (nome: string) => {
    const b = fs.readFileSync(new URL(nome, pasta));
    // WebP VP8X: largura/altura em 24 bits a partir do byte 24
    assert.equal(b.toString('ascii', 12, 16), 'VP8X', `${nome} sem cabeçalho VP8X`);
    return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)].join('x');
  };
  const grupos: Record<string, string[]> = {
    vassoura: [...Array.from({ length: 6 }, (_, i) => `vassoura-${i + 1}.webp`), ...Array.from({ length: 3 }, (_, i) => `vassoura-aceno-${i + 1}.webp`)],
    bruxa: Array.from({ length: 6 }, (_, i) => `bruxa-${i + 1}.webp`),
    fantasma: Array.from({ length: 4 }, (_, i) => `fantasma-${i + 1}.webp`),
    esqueleto: Array.from({ length: 5 }, (_, i) => `esqueleto-${i + 1}.webp`),
  };
  for (const [quem, nomes] of Object.entries(grupos)) {
    const tamanhos = new Set(nomes.map(tam));
    assert.equal(tamanhos.size, 1, `${quem}: quadros com tamanhos diferentes (${[...tamanhos].join(', ')})`);
  }
});

test('Halloween: os morceguinhos em volta da lua batem asa de verdade (10 desenhos), não achatam a imagem inteira', () => {
  // Luciano 22/12 17h54: "eles não estão batendo asa, está meio que virando e voltando"
  assert.match(HW, /\.abh-ronda img\{[^}]*width:1000%;height:100%;animation:abh-asa var\(--b\) steps\(10\) infinite\}/);
  assert.match(HW, /@keyframes abh-asa\{to\{transform:translateX\(-100%\)\}\}/);
  assert.match(HW, /class="abh-bate"><img alt="" src="' \+ PASTA \+ 'morcego-voo\.webp"/);
  assert.doesNotMatch(HW, /abh-asa\{[^}]*scaleY/);
});
