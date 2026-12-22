// Tema de Páscoa (Luciano 19/12/2026 15h10, "mais ou menos a mesma posição" do Carnaval): faixa no topo, ovinhos caindo,
// ovinho nos cards, ovinhos no "Adicionar", mascote ANDANDO com a cesta e COELHINHO pulando na LINHA DE BAIXO DO BANNER
// (padrão de todos os temas), mascote parado acima do rodapé; cada enfeite com a sua caixinha na planilha.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-pascoa">';
const ini = html.indexOf(abre);
const PASCOA = html.slice(ini + abre.length, html.indexOf('</script>', ini));
const pasta = new URL('../../public/site/imagens/temas/pascoa/', import.meta.url);

test('Páscoa: o bloco existe, espera o motor e só liga com ligado("pascoa") === true', () => {
  assert.ok(ini > 0);
  assert.match(PASCOA, /\(window\.abTemas \? window\.abTemas\.quandoDecidir : function \(f\) \{ f\(\); \}\)\(function \(\) \{/);
  assert.match(PASCOA, /if \(!window\.abTemas \|\| window\.abTemas\.ligado\("pascoa"\) !== true\) return;/);
  for (const resposta of [false, null]) {
    let mexeu = false;
    const documento = new Proxy({}, { get() { mexeu = true; throw new Error('mexeu'); } });
    const janela: any = { location: { search: '' }, abTemas: { quandoDecidir: (f: () => void) => f(), ligado: () => resposta, frases: () => ({}), enfeite: () => true, escreverFaixa() {} } };
    try { vm.runInNewContext(PASCOA, { window: janela, document: documento, URLSearchParams, Math, encodeURIComponent }); } catch { /* */ }
    assert.equal(mexeu, false, `com ligado=${resposta} não pode montar`);
  }
  assert.ok(ini > html.indexOf('<script id="ab-temas-motor">'));
});

test('Páscoa: imagens do Luciano (9 quadros do mascote correndo atrás do coelhinho, rodapé) existem e são leves', () => {
  // 19/12 15h38: o mascote andando e o coelhinho separados saíram; agora é uma sequência só, os dois juntos.
  assert.ok(!fs.existsSync(new URL('mascote-andando-1.webp', pasta)));
  assert.ok(!fs.existsSync(new URL('coelho-1.webp', pasta)));
  for (let i = 1; i <= 9; i++) {
    for (const nome of [`perseguicao-${i}.webp`]) {
      const arq = new URL(nome, pasta);
      assert.ok(fs.existsSync(arq), `falta ${nome}`);
      assert.ok(fs.statSync(arq).size < 60_000, `${nome} pesado demais`);
    }
  }
  assert.ok(fs.statSync(new URL('mascote-rodape.webp', pasta)).size < 120_000);
  assert.match(PASCOA, /var PASTA = "\/site\/imagens\/temas\/pascoa\/";/);
});

test('Páscoa: mascote e coelhinho andam EM PÉ NA LINHA DE BAIXO DO BANNER, sem atrapalhar a busca', () => {
  assert.match(PASCOA, /\.abp-pista\{position:absolute;left:0;top:0;width:100%;overflow:hidden;[^}]*z-index:39;pointer-events:none/);
  assert.match(PASCOA, /document\.querySelector\("\.ab-banner-carousel"\)/);
  assert.match(PASCOA, /return Math\.round\(r\.bottom \+ \(window\.pageYOffset \|\| 0\) - alt \+ 2\);/);
  assert.match(PASCOA, /if \(!banner \|\| banner\.getBoundingClientRect\(\)\.height < 40\) t = 1;/);
  assert.match(PASCOA, /if \(!c \|\| ocupado \|\| !c\.prontos \|\| chatAberto\(\) \|\| digitando\(\)\) return;/);
  assert.match(PASCOA, /perseguicao: \{ quadros: PASTA \+ "perseguicao-", alturaPc: 95, alturaCelular: 68, velocidade: 55/);
  // Velocidade fixa (px por segundo): tela mais larga = mais tempo atravessando, sem ficar borrado no computador.
  assert.match(PASCOA, /var duracao = Math\.round\(\(vw \+ larg \+ 20\) \/ m\.velocidade \* 1000\);/);
  assert.match(PASCOA, /var t = Math\.min\(\(agora - comeco\) \/ duracao, 1\);/);
  assert.match(PASCOA, /body\.abp-passando #ab-consultor-launcher\{opacity:0/);
  assert.match(PASCOA, /intervaloMin: 10000,/);
  assert.match(PASCOA, /\}\)\(0\);\n    \}, 4000\);/);
});

test('Páscoa: mascote parado acima do rodapé, canto direito (como o Carnaval)', () => {
  assert.match(PASCOA, /\.abp-rodape-mascote\{position:absolute;right:3%;bottom:0;height:205px/);
  assert.match(PASCOA, /rod\.parentNode\.insertBefore\(f, rod\);/);
  // Coelhinho parado no canto ESQUERDO (Luciano 19/12 16h03): um de cada lado, no computador e no celular.
  assert.match(PASCOA, /\.abp-rodape-coelho\{position:absolute;left:3%;bottom:0;height:150px/);
  assert.match(PASCOA, /\.abp-rodape-coelho\{height:108px;left:2%\}/);
  assert.match(PASCOA, /if \(LIGADO\.coelhoRodape\) figura\(CONFIG\.coelhoRodape, "abp-rodape-coelho"\);/);
  assert.match(PASCOA, /if \(LIGADO\.mascoteRodape\) figura\(CONFIG\.mascoteRodape, "abp-rodape-mascote"\);/);
  assert.ok(fs.statSync(new URL('coelho-rodape.webp', pasta)).size < 120_000);
  assert.match(PASCOA, /body\.ab-info-view-active #abp-faixa-rodape\{display:none\}/);
  assert.ok(PASCOA.indexOf('montarRodape();') < PASCOA.indexOf('if (reduzMovimento ||'));
});

test('Páscoa: faixa e frases; menos movimento = só o que fica parado', () => {
  assert.match(PASCOA, /faixa: "✦ Feliz Páscoa ✦ Perfumes para presentear com carinho ✦"/);
  assert.match(PASCOA, /faixaCelular: "✦ Feliz Páscoa ✦"/);
  assert.match(PASCOA, /escreverFaixa\(faixa, frases\.faixa \|\| CONFIG\.faixa, frases\.faixaCelular \|\| CONFIG\.faixaCelular\)/);
  const iReduz = PASCOA.indexOf('if (reduzMovimento ||');
  assert.ok(iReduz < PASCOA.indexOf('iniciarOvinhos();'));
  assert.ok(iReduz < PASCOA.indexOf('if (auto) agendar();'));
  assert.match(PASCOA, /closest\("\[data-cart-add\]"\)/);
});

test('Páscoa: cada enfeite obedece a caixinha da planilha e os ids batem com o script', () => {
  const ids = [...GS.matchAll(/\["Páscoa", "[^"]+", "([a-z-]+)"\]/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['faixa', 'ovinhos', 'ovinho-cards', 'ovinhos-adicionar', 'perseguicao', 'mascote-rodape', 'coelho-rodape']);
  for (const id of ids) assert.ok(PASCOA.includes(`tem("${id}")`), `a página não usa a caixinha ${id}`);
    // 19/12 16h50: o Dia dos Namorados ficou pronto e entrou na lista (a Páscoa continua nela).
  assert.match(GS, /const TEMAS_PRONTOS_NO_SITE = \["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "halloween", "natal"\];/);
  assert.match(PASCOA, /if \(LIGADO\.perseguicao\) corredores\.perseguicao = criarCorredor/);
  assert.match(PASCOA, /if \(!passagens\.length\) return;/);
});
