// Tema do Dia dos Namorados (Luciano 19/12/2026 16h50, "mesmo layout" do Carnaval e da Páscoa): faixa vinho no topo,
// coraçõezinhos caindo, coração no canto dos cards, coraçõezinhos no "Adicionar" e, NA LINHA DE BAIXO DO BANNER, a cena:
// o CORAÇÃO corre na frente e o CUPIDO (mascote AB) vem atrás; no MEIO da tela o Cupido PARA, vira de frente, MIRA EM QUEM
// ESTÁ OLHANDO e solta a flecha (ela cresce vindo para a tela e estoura em coraçõezinhos = "fisgar o cliente"), pisca,
// e volta a correr atrás do coração, que nunca parou. Rodapé: Cupido parado à direita, coração parado à esquerda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-namorados">';
const ini = html.indexOf(abre);
const NAM = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/namorados/', import.meta.url);

test('Namorados: o bloco existe, espera o motor e só liga com o tema "dia-dos-namorados" (ou o link ?tema=namorados)', () => {
  assert.ok(ini > 0, 'falta o bloco <script id="ab-namorados">');
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  assert.match(NAM, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  // "Dia dos Namorados" na planilha vira "dia-dos-namorados" no motor; o link curto ?tema=namorados também vale.
  assert.match(NAM, /var NOME = window\.abTemas && \(window\.abTemas\.ligado\("dia-dos-namorados"\) === true \|\| window\.abTemas\.ligado\("namorados"\) === true\)/);
  assert.match(NAM, /if \(!NOME\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(NAM, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
});

test('Namorados: as imagens do Luciano existem e são leves (9 + 9 + 8 quadros, flecha, rodapé)', () => {
  const nomes: string[] = [];
  for (let i = 1; i <= 9; i++) nomes.push(`cupido-correndo-${i}.webp`, `coracao-correndo-${i}.webp`);
  for (let i = 1; i <= 8; i++) nomes.push(`cupido-disparando-${i}.webp`);
  nomes.push('flecha.webp');
  for (const nome of nomes) {
    const arq = new URL(nome, pasta);
    assert.ok(fs.existsSync(arq), `falta ${nome}`);
    assert.ok(fs.statSync(arq).size < 60_000, `${nome} pesado demais`);
  }
  for (const nome of ['cupido-rodape.webp', 'coracao-rodape.webp']) assert.ok(fs.statSync(new URL(nome, pasta)).size < 120_000);
  assert.match(NAM, /var PASTA = "\/site\/imagens\/temas\/namorados\/";/);
});

test('Namorados: a cena corre EM PÉ NA LINHA DE BAIXO DO BANNER, com velocidade fixa, sem atrapalhar a busca', () => {
  assert.match(NAM, /\.abv-pista\{position:absolute;left:0;top:0;width:100%;overflow:hidden;[^}]*z-index:39;pointer-events:none/);
  assert.match(NAM, /document\.querySelector\("\.ab-banner-carousel"\)/);
  assert.match(NAM, /return Math\.round\(r\.bottom \+ \(window\.pageYOffset \|\| 0\) - alt \+ 2\);/);
  assert.match(NAM, /if \(!banner \|\| banner\.getBoundingClientRect\(\)\.height < 40\) fim = true;/);
  assert.match(NAM, /if \(ocupado \|\| !pronto\(\) \|\| chatAberto\(\) \|\| digitando\(\)\) return;/);
  assert.match(NAM, /cupido: \{ alturaPc: 95, alturaCelular: 68 \}/);
  assert.match(NAM, /coracao: \{ alturaPc: 66, alturaCelular: 48 \}/);
  assert.match(NAM, /velocidade: 55,/);
  assert.match(NAM, /body\.abv-passando #ab-consultor-launcher\{opacity:0/);
  assert.match(NAM, /intervaloMin: 10000,/);
  assert.match(NAM, /\}\)\(0\);\n    \}, 4000\);/);
});

test('Namorados: no meio da tela o Cupido para, mira em quem está olhando, solta a flecha e volta a correr; o coração não para', () => {
  // Para quando o meio do Cupido chega ao meio da tela.
  assert.match(NAM, /var paraEm = \(vw - largC\) \/ 2;/);
  // Sequência da parada: 8 quadros, nesta ordem, com o tempo de cada um (o 5 = mirando; o 7 = piscadinha).
  assert.match(NAM, /disparo: \[220, 220, 300, 300, 650, 350, 950, 250\]/);
  // A flecha sai quando ele solta (quadro 6), cresce vindo para a tela e estoura em coraçõezinhos.
  assert.match(NAM, /if \(q === 5 && !flechaSaiu\) \{ flechaSaiu = true; flecha\(/);
  assert.match(NAM, /function flecha\(x, y, alt\)/);
  assert.match(NAM, /coracoesEm\(/);
  // O coração anda o tempo todo; o Cupido só fica parado durante o disparo.
  assert.match(NAM, /var xh = inicioH \+ v \* s;/);
  assert.match(NAM, /var andou = s < chegaMeio \? s : \(s < chegaMeio \+ tempoDisparo \? chegaMeio : s - tempoDisparo\);/);
  // Termina quando o Cupido sai pela direita.
  assert.match(NAM, /if \(xc > vw \+ 10\) fim = true;/);
});

test('Namorados: rodapé com o Cupido à direita e o coração à esquerda; some nas Informações', () => {
  assert.match(NAM, /\.abv-rodape-cupido\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(NAM, /\.abv-rodape-coracao\{position:absolute;left:3%;bottom:0;height:150px/);
  assert.match(NAM, /\.abv-rodape-cupido\{height:155px;right:2%\}\.abv-rodape-coracao\{height:108px;left:2%\}/);
  assert.match(NAM, /rod\.parentNode\.insertBefore\(f, rod\);/);
  assert.match(NAM, /body\.ab-info-view-active #abv-faixa-rodape\{display:none\}/);
  assert.ok(NAM.indexOf('montarRodape();') < NAM.indexOf('if (reduzMovimento ||'));
});

test('Namorados: faixa e frases; menos movimento = só o que fica parado; coraçõezinhos no Adicionar', () => {
  assert.match(NAM, /faixa: "✦ Dia dos Namorados ✦ Perfumes para quem você ama ✦"/);
  assert.match(NAM, /faixaCelular: "✦ Dia dos Namorados ✦"/);
  assert.match(NAM, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  const iReduz = NAM.indexOf('if (reduzMovimento ||');
  assert.ok(iReduz > 0);
  assert.ok(iReduz < NAM.indexOf('iniciarCoracoes();'));
  assert.ok(iReduz < NAM.indexOf('if (auto) agendar();'));
  assert.match(NAM, /closest\("\[data-cart-add\]"\)/);
});

test('Namorados: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Dia dos Namorados", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'coracoes', 'coracao-cards', 'coracoes-adicionar', 'cupido', 'cupido-rodape', 'coracao-rodape']);
  for (const id of ids) assert.ok(NAM.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(NAM, /window\.abTemas\.enfeite\("dia-dos-namorados", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "oktoberfest", "halloween", "natal", "tema-livre", "ano-novo"\];/);
});
