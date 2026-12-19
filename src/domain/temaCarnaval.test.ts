// Tema de Carnaval (Luciano 19/12/2026, prévias aprovadas; "menos é mais"): faixa roxa com texto dourado, pouco
// confete caindo, serpentina embaixo do menu, máscara colombina nos cards, máscara voando com rastro de confete,
// confete no "Adicionar" e o mascote fantasiado CORRENDO embaixo (9 quadros, ~4,5 s, a bolinha do chat some).
// FORA (decisão do Luciano): trio elétrico e mascote sambando.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const abre = '<script id="ab-carnaval">';
const ini = html.indexOf(abre);
const CARNAVAL = html.slice(ini + abre.length, html.indexOf('</script>', ini));
const pasta = new URL('../../public/site/imagens/temas/carnaval/', import.meta.url);

test('Carnaval: o bloco existe, roda (não está travado como texto) e espera o motor de temas', () => {
  assert.ok(ini > 0, 'bloco do Carnaval não encontrado');
  assert.match(CARNAVAL, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
});

test('Carnaval só liga quando o motor diz SIM (false ou null = não mexe na página)', () => {
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = {
      location: { search: '' },
      abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), escreverFaixa() {} },
    };
    try { vm.runInNewContext(CARNAVAL, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
  // Sem o motor na página também não liga.
  assert.match(CARNAVAL, /if \(!window\.abTemas \|\| window\.abTemas\.ligado\("carnaval"\) !== true\) return;/);
});

test('faixa: frases aprovadas, curta no celular, e a planilha pode trocar as duas', () => {
  assert.match(CARNAVAL, /faixa: "✦ Carnaval Artesanal ✦ Perfumes para brilhar na folia ✦"/);
  assert.match(CARNAVAL, /faixaCelular: "✦ Carnaval Artesanal ✦"/);
  assert.match(CARNAVAL, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  assert.match(CARNAVAL, /#ab-carnaval-faixa\{[^}]*white-space:nowrap/); // uma linha só no celular
});

test('enfeites fixos: máscara no canto de cada card; SEM serpentina (Luciano 19/12 11h25: "fica feio")', () => {
  assert.doesNotMatch(CARNAVAL, /header::after/);
  assert.doesNotMatch(CARNAVAL, /serpentina = /);
  assert.doesNotMatch(CARNAVAL, /header\{position:relative/, 'o menu é sticky: não trocar a posição dele');
  assert.match(CARNAVAL, /\.abc-mascaras-on #perfumesListContainer>\*::after\{/);
});

test('confete caindo: pouco e devagar, para quando a aba fica escondida', () => {
  assert.match(CARNAVAL, /confetes: \{ pc: 34, celular: 18 \}/);
  assert.match(CARNAVAL, /vy: rnd\(0\.35, 0\.75\)/);
  assert.match(CARNAVAL, /if \(document\.hidden\) \{ rodando = false; \}/);
});

test('passagens de vez em quando (10 a 14 s, revezando máscara e mascote), máscara voando e mascote correndo', () => {
  assert.match(CARNAVAL, /intervaloMin: 10000,/);
  assert.match(CARNAVAL, /intervaloMax: 14000,/);
  assert.match(CARNAVAL, /function voarMascara\(\)/);
  assert.match(CARNAVAL, /papelzinho\(/, 'rastro de confete atrás da máscara');
  assert.match(CARNAVAL, /quadros: 9,/);
  assert.match(CARNAVAL, /alturaPc: 90, alturaCelular: 64, velocidade: 60, trocaQuadro: 110/);
  assert.match(CARNAVAL, /window\.abCarnaval = \{ mascara: voarMascara, mascote: correrMascote, estouro: estouro \}/);
});

test('mascote: a bolinha do chat some enquanto ele passa, e ele não passa com o chat aberto', () => {
  assert.match(CARNAVAL, /body\.abc-mascote-passando #ab-consultor-launcher\{opacity:0;pointer-events:none/);
  assert.match(CARNAVAL, /#ab-consultor-overlay\.is-open, #ab-atendimento-menu\.is-open/);
});

test('mascote: os 9 quadros existem na pasta do site e são leves', () => {
  for (let i = 1; i <= 9; i++) {
    const arq = new URL(`mascote-correndo-${i}.webp`, pasta);
    assert.ok(fs.existsSync(arq), `falta mascote-correndo-${i}.webp`);
    assert.ok(fs.statSync(arq).size < 60_000, `mascote-correndo-${i}.webp pesado demais`);
  }
  assert.match(CARNAVAL, /pastaQuadros: "\/site\/imagens\/temas\/carnaval\/mascote-correndo-"/);
});

test('confete ao clicar em "Adicionar" ao carrinho (botão habilitado)', () => {
  assert.match(CARNAVAL, /closest\("\[data-cart-add\]"\)/);
  assert.match(CARNAVAL, /if \(botao && !botao\.disabled\) estouro\(botao\)/);
  assert.match(html, /data-cart-add data-cart-code=/, 'o botão Adicionar do card continua com data-cart-add');
});

test('quem pede menos movimento (prefers-reduced-motion) vê só a faixa e os enfeites fixos', () => {
  assert.match(CARNAVAL, /if \(reduzMovimento \|\| typeof Element\.prototype\.animate !== "function"\) return;/);
  const iReduz = CARNAVAL.indexOf('if (reduzMovimento ||');
  assert.ok(iReduz < CARNAVAL.indexOf('iniciarConfete();'));
  assert.ok(iReduz < CARNAVAL.indexOf('if (auto) agendar();'));
});

test('decisões do Luciano: sem trio elétrico e sem mascote sambando', () => {
  assert.doesNotMatch(CARNAVAL, /function trio|abc-trio|trio-carnaval/i);
  assert.doesNotMatch(CARNAVAL, /function sambar|abc-samba|balanca/i);
  assert.ok(!fs.existsSync(new URL('trio-carnaval.webp', pasta)));
});

test('mascote corre em pé na LINHA DE BAIXO do banner, mais devagar e mais vezes (Luciano 19/12 11h38)', () => {
  // Pista com a largura da tela, corta o que passa da borda; abaixo do menu (z-index 40); o clique passa através.
  assert.match(CARNAVAL, /#abc-mascote\{position:absolute;left:0;top:0;width:100%;overflow:hidden;[^}]*z-index:39;pointer-events:none/);
  assert.doesNotMatch(CARNAVAL, /#abc-mascote\{[^}]*position:fixed/);
  // Pés na linha de baixo do banner, medida na hora; banner escondido ou fora da tela → não passa.
  assert.match(CARNAVAL, /document\.querySelector\("\.ab-banner-carousel"\)/);
  assert.match(CARNAVAL, /return Math\.round\(r\.bottom \+ \(window\.pageYOffset \|\| 0\) - alt \+ 2\);/);
  assert.match(CARNAVAL, /if \(topo === null\) \{ ocupado = false; return; \}/);
  assert.match(html, /<section class="ab-banner-carousel"/);
  // Aparece logo (4 s depois de abrir).
  assert.match(CARNAVAL, /\}\)\(0\);\n    \}, 4000\);/);
  // Não passa com alguém digitando (busca, CEP...) nem com o chat aberto.
  assert.match(CARNAVAL, /a\.tagName === "INPUT" \|\| a\.tagName === "TEXTAREA"/);
  assert.match(CARNAVAL, /chatAberto\(\) \|\| digitando\(\)\) return;/);
  assert.match(html, /<header class="[^"]*sticky top-0 z-40">/);
});

test('o banner sumiu no meio da corrida (busca, Informações...): o mascote some junto, na hora', () => {
  assert.match(CARNAVAL, /var banner = document\.querySelector\("\.ab-banner-carousel"\);\n    function passo\(agora\)/);
  assert.match(CARNAVAL, /if \(!banner \|\| banner\.getBoundingClientRect\(\)\.height < 40\) t = 1;/);
});

test('rodapé: mascote fantasiado EM PÉ no canto direito de uma faixa acima do rodapé (Luciano 19/12 14h17)', () => {
  assert.match(CARNAVAL, /mascoteRodape: "\/site\/imagens\/temas\/carnaval\/mascote-rodape\.webp"/);
  const arq = new URL('mascote-rodape.webp', pasta);
  assert.ok(fs.existsSync(arq), 'falta mascote-rodape.webp');
  assert.ok(fs.statSync(arq).size < 120_000, 'mascote-rodape.webp pesado demais');
  assert.match(CARNAVAL, /var rod = document\.querySelector\("footer"\);/);
  assert.match(CARNAVAL, /rod\.parentNode\.insertBefore\(f, rod\);/);
  assert.match(CARNAVAL, /\.abc-rodape-mascote\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(CARNAVAL, /#abc-faixa-rodape\{height:165px\}\.abc-rodape-mascote\{height:155px/);
  assert.match(CARNAVAL, /body\.ab-info-view-active #abc-faixa-rodape\{display:none\}/);
  // Parado: aparece também para quem pede menos movimento (montado antes da trava de movimento).
  assert.ok(CARNAVAL.indexOf('montarRodape();') < CARNAVAL.indexOf('if (reduzMovimento ||'));
});

test('caixinhas da planilha: cada enfeite do Carnaval só aparece com a caixinha marcada (Luciano 19/12 14h31)', () => {
  for (const id of ['faixa', 'confete', 'mascara-cards', 'mascara-voando', 'confete-adicionar', 'mascote-correndo', 'mascote-rodape']) {
    assert.ok(CARNAVAL.includes(`tem("${id}")`), `falta a caixinha ${id}`);
  }
  assert.match(CARNAVAL, /if \(LIGADO\.faixa\) \{/);
  assert.match(CARNAVAL, /if \(LIGADO\.mascaraCards\) document\.body\.classList\.add\("abc-mascaras-on"\);/);
  assert.match(CARNAVAL, /if \(LIGADO\.mascoteRodape\) montarRodape\(\);/);
  assert.match(CARNAVAL, /if \(LIGADO\.confete\) iniciarConfete\(\);/);
  assert.match(CARNAVAL, /if \(LIGADO\.confeteAdicionar\) \{/);
  assert.match(CARNAVAL, /if \(LIGADO\.mascoteCorrendo\) carregarQuadros\(\);/);
  assert.match(CARNAVAL, /if \(LIGADO\.mascaraVoando\) passagens\.push\(voarMascara\);/);
  assert.match(CARNAVAL, /if \(LIGADO\.mascoteCorrendo\) passagens\.push\(correrMascote\);/);
  assert.match(CARNAVAL, /if \(!passagens\.length\) return;/);
});

test('Carnaval: velocidade FIXA de 60 px/s (Luciano 19/12 15h38: no computador ficava rápido e borrado; no celular estava certo)', () => {
  assert.match(CARNAVAL, /var duracao = Math\.round\(\(vw \+ larg \+ 20\) \/ m\.velocidade \* 1000\);/);
  assert.match(CARNAVAL, /var t = Math\.min\(\(agora - comeco\) \/ duracao, 1\);/);
  assert.doesNotMatch(CARNAVAL, /m\.duracao/);
  // Celular (390 px) continua com uns 8 s; computador (1920 px) passa a uns 34 s, andando no mesmo ritmo.
  const larg = 58;
  assert.ok(Math.abs((390 + larg + 20) / 60 - 8) < 0.5);
  assert.ok((1920 + larg + 20) / 60 > 30);
});
