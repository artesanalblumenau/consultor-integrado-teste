// Tema do Dia das Mães (Luciano 19/12/2026 18h44, mesmo layout dos outros temas, SEM o mascote): faixa rosé no topo,
// pétalas caindo, rosinha no canto dos cards, pétalas no "Adicionar" e, NA LINHA DO BANNER, a cena: o BEIJA-FLOR vem
// voando com uma rosa no bico; no MEIO da tela para no ar, vira de frente e OFERECE a rosa a quem está olhando (a rosa
// cresce vindo para a tela e se abre em pétalas), pisca e segue o voo. Rodapé: beija-flor pousado no galho florido à
// direita, caixinha de presente à esquerda.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-maes">';
const ini = html.indexOf(abre);
const MAES = ini > 0 ? html.slice(ini + abre.length, html.indexOf('</script>', ini)) : '';
const pasta = new URL('../../public/site/imagens/temas/dia-das-maes/', import.meta.url);

test('Mães: o bloco existe, espera o motor e só liga com o tema "dia-das-maes" (ou o link ?tema=maes)', () => {
  assert.ok(ini > 0, 'falta o bloco <script id="ab-maes">');
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
  assert.match(MAES, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(MAES, /var NOME = window\.abTemas && \(window\.abTemas\.ligado\("dia-das-maes"\) === true \|\| window\.abTemas\.ligado\("maes"\) === true\)/);
  assert.match(MAES, /if \(!NOME\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(MAES, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
});

test('Mães: as imagens existem e são leves (9 voando + 7 oferecendo, rosa, 3 pétalas, rodapé)', () => {
  const nomes: string[] = ['rosa.webp', 'petala-1.webp', 'petala-2.webp', 'petala-3.webp'];
  for (let i = 1; i <= 9; i++) nomes.push(`beijaflor-voando-${i}.webp`);
  for (let i = 1; i <= 7; i++) nomes.push(`beijaflor-oferecendo-${i}.webp`);
  for (const nome of nomes) {
    const arq = new URL(nome, pasta);
    assert.ok(fs.existsSync(arq), `falta ${nome}`);
    assert.ok(fs.statSync(arq).size < 60_000, `${nome} pesado demais`);
  }
  for (const nome of ['beijaflor-rodape.webp', 'presente-rodape.webp']) assert.ok(fs.statSync(new URL(nome, pasta)).size < 120_000);
  assert.match(MAES, /var PASTA = "\/site\/imagens\/temas\/dia-das-maes\/";/);
});

test('Mães: o beija-flor voa um pouco acima da LINHA DO BANNER, com velocidade fixa, sem atrapalhar a busca', () => {
  assert.match(MAES, /\.abm-pista\{position:absolute;left:0;top:0;width:100%;overflow:hidden;[^}]*z-index:39;pointer-events:none/);
  assert.match(MAES, /document\.querySelector\("\.ab-banner-carousel"\)/);
  assert.match(MAES, /return Math\.round\(r\.bottom \+ \(window\.pageYOffset \|\| 0\) - alt \+ 2\);/);
  assert.match(MAES, /if \(!banner \|\| banner\.getBoundingClientRect\(\)\.height < 40\) fim = true;/);
  assert.match(MAES, /if \(ocupado \|\| !pronto\(\) \|\| chatAberto\(\) \|\| digitando\(\)\) return;/);
  assert.match(MAES, /beijaflor: \{ alturaPc: 100, alturaCelular: 72, acimaDaLinha: 10 \}/);
  assert.match(MAES, /velocidade: 55,/);
  assert.match(MAES, /body\.abm-passando #ab-consultor-launcher\{opacity:0/);
  assert.match(MAES, /intervaloMin: 10000,/);
  assert.match(MAES, /\}\)\(0\);\n    \}, 4000\);/);
});

test('Mães: no meio da tela o beija-flor para no ar, oferece a rosa a quem olha e segue o voo', () => {
  assert.match(MAES, /var paraEm = \(vw - larg\) \/ 2;/);
  // 7 quadros da entrega: freia, vira, de frente, ESTENDE A ROSA, solta, pisca, vira de volta.
  assert.match(MAES, /entrega: \[220, 260, 400, 650, 350, 900, 260\]/);
  // A rosa sai quando ele solta (quadro 5), cresce vindo para a tela e se abre em pétalas.
  assert.match(MAES, /if \(q === 4 && !rosaSaiu\) \{ rosaSaiu = true; rosa\(/);
  assert.match(MAES, /function rosa\(x, y, alt\)/);
  assert.match(MAES, /petalasEm\(/);
  assert.match(MAES, /var andou = s < chegaMeio \? s : \(s < chegaMeio \+ tempoEntrega \? chegaMeio : s - tempoEntrega\);/);
  assert.match(MAES, /if \(x > vw \+ 10\) fim = true;/);
});

test('Mães: rodapé com o beija-flor pousado à direita e o presente à esquerda; some nas Informações', () => {
  assert.match(MAES, /\.abm-rodape-beijaflor\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(MAES, /\.abm-rodape-presente\{position:absolute;left:3%;bottom:0;height:150px/);
  assert.match(MAES, /\.abm-rodape-beijaflor\{height:155px;right:2%\}\.abm-rodape-presente\{height:108px;left:2%\}/);
  assert.match(MAES, /rod\.parentNode\.insertBefore\(f, rod\);/);
  assert.match(MAES, /body\.ab-info-view-active #abm-faixa-rodape\{display:none\}/);
  assert.ok(MAES.indexOf('montarRodape();') < MAES.indexOf('if (reduzMovimento ||'));
});

test('Mães: faixa e frases; menos movimento = só o que fica parado; pétalas no Adicionar', () => {
  assert.match(MAES, /faixa: "✦ Feliz Dia das Mães ✦ Perfume é carinho que fica ✦"/);
  assert.match(MAES, /faixaCelular: "✦ Feliz Dia das Mães ✦"/);
  assert.match(MAES, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  const iReduz = MAES.indexOf('if (reduzMovimento ||');
  assert.ok(iReduz > 0);
  assert.ok(iReduz < MAES.indexOf('iniciarPetalas();'));
  assert.ok(iReduz < MAES.indexOf('if (auto) agendar();'));
  assert.match(MAES, /closest\("\[data-cart-add\]"\)/);
});

test('Mães: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Dia das Mães", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'petalas', 'rosa-cards', 'petalas-adicionar', 'beijaflor', 'beijaflor-rodape', 'presente-rodape']);
  for (const id of ids) assert.ok(MAES.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
  assert.match(MAES, /window\.abTemas\.enfeite\("dia-das-maes", id\)/);
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "halloween", "natal"\];/);
});

test('Mães: a rosinha do canto dos cards é a rosa de verdade (imagem), não o desenho que parecia pirulito', () => {
  // Luciano 19/12 19h17: "essa rosa nos cards ficou estranha" (o desenho em SVG parecia um pirulito).
  const arq = new URL('rosa-card.webp', pasta);
  assert.ok(fs.existsSync(arq), 'falta rosa-card.webp');
  assert.ok(fs.statSync(arq).size < 15_000, 'rosa-card.webp pesada demais');
  assert.match(MAES, /var rosaCard = PASTA \+ "rosa-card\.webp";/);
  assert.doesNotMatch(MAES, /var rosaCard = "data:image\/svg\+xml/);
  assert.match(MAES, /\.abm-cards-on #perfumesListContainer>\*::after\{content:'';position:absolute;top:-14px;right:18px;width:36px;height:36px;/);
});
