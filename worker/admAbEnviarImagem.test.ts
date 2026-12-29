import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { resolveRealPerfumeImageUrl } from '../src/domain/realCatalog.ts';
import { LOCAL_CATALOG_IMAGE_MAPS } from '../src/domain/localCatalogImageMaps.ts';
import { BANNER_DATAS, BANNER_SLOTS, BANNER_STANDARD, bannerTargetName } from '../src/domain/bannerNames.ts';
import { PECAS_LIVRE, pecaLivre } from '../src/domain/temaLivre.ts';

// Luciano 24/12: "não existe algum outro jeito de eu mandar imagem, sem entrar no Git sempre?" → ADM AB, menu 9.
const raiz = new URL('../', import.meta.url);
const gs = fs.readFileSync(new URL('administrativo/adm-ab.gs', raiz), 'utf8');
const pagina = fs.readFileSync(new URL('public/site/index.html', raiz), 'utf8');
// Fotos usadas nos casos: entram mesmo que um dia o Luciano tire do site de verdade pelo menu 10.
const SEMPRE = ['femininos/ABF070_Very_Good_Girl.webp', 'masculinos/ABM070_Oud_Wood.png', 'masculinos/Himalaya.webp', 'unissex/Santal 33.webp', 'unissex/Cedar-Chic.webp', 'unissex/Wild_Vetiver.webp', 'unissex/Il Padrino.webp'];
const lerPasta = (p: string) => [...new Set([...fs.readdirSync(new URL(p + '/', raiz)), ...SEMPRE.filter((f) => p.endsWith('/' + f.split('/')[0])).map((f) => f.split('/')[1])])].map((name) => ({ name, sha: 'sha-' + name }));

const TITULOS = ['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas'];
const linha = (codigo: string, inspiracao: string, genero: string) => [codigo, '', inspiracao, genero, '', '', ''];
const PLANILHA = [
  linha('ABF070', 'Very Good Girl', 'Feminino'), linha('ABM070', 'Oud Wood', 'Masculino'), linha('ABM090', 'Himalaya', 'Masculino'),
  linha('ABU023', 'Santal 33', 'Unissex'), linha('ABU035', 'Cedar Chic', 'Unissex'), linha('ABU036', 'Il Padrino', 'Unissex'),
  linha('ABF110', 'Yara Candy', 'Feminino'), linha('TESTE002', 'Wild Vetiver', 'Unissex'),
];

function abrir(linhas = PLANILHA, opcoes: { html?: string; extras?: Record<string, string[]> } = {}) {
  const pedidos: { metodo: string; caminho: string; dados?: any }[] = [];
  const historico: string[][] = [];
  const ctx: Record<string, any> = {
    SpreadsheetApp: { openById: (id: string) => { assert.equal(id, '1ju4dgAVoEcqjLhkr345CR-2NxXu1zD1RCzfRPxVGgmo'); return { getSheetById: () => ({ getDataRange: () => ({ getDisplayValues: () => [TITULOS, ...linhas] }) }) }; } },
    UrlFetchApp: { fetch: () => ({ getContentText: () => opcoes.html ?? pagina }) },
    Utilities: {
      base64Decode: (t: string) => Array.from(new Int8Array(Buffer.from(t, 'base64'))),
      base64Encode: (b: number[]) => Buffer.from(Int8Array.from(b)).toString('base64'),
    },
    __gh: (metodo: string, caminho: string, dados: any) => {
      pedidos.push({ metodo, caminho, dados });
      if (metodo !== 'GET') return {};
      const pasta = caminho.replace('/contents/', '').replace('?ref=consultor-integrado-teste', '');
      return [...lerPasta(pasta), ...(opcoes.extras?.[pasta] ?? []).map((name) => ({ name, sha: 'sha-' + name }))];
    },
    __hist: (...a: string[]) => historico.push(a),
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_ = function (m, c, d) { return __gh(m, c, d); }; historico_ = function (a, b, c) { __hist(a, b, c); };', ctx);
  return { ctx, pedidos, historico };
}
const b64 = (cab: number[], tamanho = 60) => Buffer.concat([Buffer.from(cab), Buffer.alloc(tamanho)]).toString('base64');
const WEBP = b64([...Buffer.from('RIFF1234WEBP')]);
const PNG = b64([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]);
const P = 'public/site/';

test('menu 9 existe e o passo a passo aponta para ele', () => {
  assert.match(gs, /addItem\('9\. Enviar imagem para o site', 'enviarImagem'\)/);
  assert.match(gs, /\['Enviar imagem para o site', 'Menu 9:/);
});

test('perfume novo: nome = código, pasta certa, antes ou depois de preencher a planilha', () => {
  const { ctx } = abrir();
  const naPlanilha = ctx.prepararEnvio({ tipo: 'perfume', codigo: ' abf 110 ' });
  assert.equal(naPlanilha.caminho, P + 'imagens/femininos/ABF110.webp');
  assert.equal(naPlanilha.sha, '');
  assert.equal(naPlanilha.fotoAtual, '');
  for (const [codigo, pasta] of [['ABF111', 'femininos'], ['ABM091', 'masculinos'], ['ABU037', 'unissex']]) {
    const d = ctx.prepararEnvio({ tipo: 'perfume', codigo });
    assert.equal(d.caminho, `${P}imagens/${pasta}/${codigo}.webp`);
    assert.match(d.avisos.join(' '), /ainda não está na PEFUMES/);
  }
});

test('trocar foto: grava em cima do arquivo que o site mostra hoje, mesmo com nome antigo', () => {
  const { ctx } = abrir();
  const de = (codigo: string) => ctx.prepararEnvio({ tipo: 'perfume', codigo });
  assert.equal(de('ABF070').caminho, P + 'imagens/femininos/ABF070_Very_Good_Girl.webp');
  assert.equal(de('ABU023').caminho, P + 'imagens/unissex/Santal 33.webp');
  assert.equal(de('ABM090').caminho, P + 'imagens/masculinos/Himalaya.webp');
  assert.equal(de('ABU035').caminho, P + 'imagens/unissex/Cedar-Chic.webp');
  assert.equal(de('TESTE002').caminho, P + 'imagens/unissex/Wild_Vetiver.webp');
  assert.equal(de('ABM070').formato, 'png', 'o ABM070 é .png no mapa fixo: continua .png');
  assert.equal(de('ABU023').sha, 'sha-Santal 33.webp');
  assert.match(de('ABU023').fotoAtual, /\/site\/imagens\/unissex\/Santal%2033\.webp\?v=/);
});

test('foto que serve para dois perfumes e número antigo reaproveitado: avisa antes', () => {
  const { ctx } = abrir([...PLANILHA, linha('ABM096', 'Santal 33', 'Masculino')]);
  assert.match(ctx.prepararEnvio({ tipo: 'perfume', codigo: 'ABM096' }).avisos.join(' '), /mesma do ABU023/);
  assert.match(ctx.prepararEnvio({ tipo: 'perfume', codigo: 'ABF099' }).avisos.join(' '), /já foi de outro perfume/);
});

test('arquivo que o site não acharia (nome errado) não é aproveitado; foto em outra pasta não engana', () => {
  const extras = { [P + 'imagens/femininos']: ['ABF110 Yara Candy.webp'], [P + 'imagens/unissex']: ['Yara Candy.webp'] };
  const d = abrir(PLANILHA, { extras }).ctx.prepararEnvio({ tipo: 'perfume', codigo: 'ABF110' });
  assert.equal(d.caminho, P + 'imagens/femininos/ABF110.webp');
  assert.equal(d.atual, P + 'imagens/unissex/Yara Candy.webp', 'mostra a que aparece hoje');
});

// Se o site mudar o jeito de procurar foto, este teste reprova e a cópia da ADM AB tem de mudar junto.
test('a ADM AB procura as fotos nos mesmos nomes e na mesma ordem que o site', () => {
  const { ctx } = abrir();
  const casos = [['ABM900', 'Himalaya', 'Masculino'], ['ABU901', "Angel's Share", 'Unissex'], ['ABM917', 'Bleu de Chanel', 'Masculino'],
    ['ABF950', 'Olympéa Intense', 'Feminino'], ['ABU950', 'CK  One_X', 'Unissex'], ['ABF951', "L'Eau d'Été / Nº 5", 'Feminino'],
    ['ABF952', '', 'Feminino'], ['ABM953', 'D&G The One', ''], ['TESTE009', 'Wild Vetiver', 'Compartilhável']];
  const vistos = (lista: string[]) => lista.filter((c) => !/imagens\/(feminino|masculino)\//.test(c)); // pastas que não existem
  for (const [codigo, inspiracao, genero] of casos) {
    const site = resolveRealPerfumeImageUrl(codigo, inspiracao, genero, { byCode: {}, unisexByName: {} }).candidates.map((u) => decodeURIComponent(u).replace('/site/', ''));
    assert.deepEqual(Array.from(ctx.candidatosDaFoto_({ codigo, inspiracao, genero })), vistos(site), codigo + ' ' + inspiracao);
  }
});

test('todo perfume do mapa fixo: a ADM AB aponta para o mesmo arquivo do site', () => {
  const codigos = Object.keys(LOCAL_CATALOG_IMAGE_MAPS.byCode);
  const { ctx } = abrir(codigos.map((c) => linha(c, 'Nome ' + c, 'Feminino')));
  const mapas = ctx.mapasDoSite_();
  assert.equal(codigos.length, 197);
  for (const c of codigos) {
    const site = decodeURIComponent(resolveRealPerfumeImageUrl(c, 'Nome ' + c, 'Feminino', LOCAL_CATALOG_IMAGE_MAPS).url).replace('/site/', '');
    assert.equal(ctx.fotoFixa_({ codigo: c, inspiracao: 'Nome ' + c }, mapas), site);
  }
});

test('banners e Tema livre: nomes iguais aos que o site e o ajudante conhecem', () => {
  const { ctx } = abrir();
  for (let n = 1; n <= BANNER_SLOTS; n++) for (const celular of [false, true]) {
    const arquivo = ctx.prepararEnvio({ tipo: 'banner', numero: String(n), celular }).arquivo;
    assert.deepEqual([bannerTargetName(arquivo)?.slot, bannerTargetName(arquivo)?.mobile, bannerTargetName(arquivo)?.target], [n, celular, arquivo]);
  }
  // Luciano 29/12: "não faz mais sentido estar ali": banner temático vai num número de 1 a 10, com datas. Pedido antigo é recusado.
  for (const data of Object.keys(BANNER_DATAS)) assert.throws(() => ctx.prepararEnvio({ tipo: 'data', data, celular: true }));
  assert.doesNotMatch(gs.slice(gs.indexOf('const TELA_ENVIAR'), gs.indexOf('// ---------------------------------------------------------------- 10.')), /Banner de data|cData|\$\('data'\)|'data'|DATAS/);
  for (const peca of Object.keys(PECAS_LIVRE)) assert.equal(pecaLivre(ctx.prepararEnvio({ tipo: 'livre', peca }).arquivo), peca);
  assert.deepEqual(vm.runInContext('Object.keys(DATAS_BANNER).sort().join()', ctx), Object.keys(BANNER_DATAS).sort().join());
  for (const s of [BANNER_STANDARD.desktop, BANNER_STANDARD.mobile]) assert.ok(gs.includes(`${s.width} x ${s.height}`));
  for (const m of Object.values(PECAS_LIVRE)) assert.ok(gs.includes(`l:${m.largura},a:${m.altura}`));
  for (const ruim of [{ tipo: 'banner', numero: '11' }, { tipo: 'banner', numero: '0' }, { tipo: 'data', data: 'constructor' }, { tipo: 'livre', peca: '../x' }, { tipo: '' }, null]) assert.throws(() => ctx.prepararEnvio(ruim));
});

test('enviar: grava UM arquivo de imagem na branch do site e anota no Histórico', () => {
  const { ctx, pedidos, historico } = abrir();
  ctx.gravarEnvio({ tipo: 'perfume', codigo: 'ABF110' }, WEBP, '');
  const gravou = pedidos.filter((p) => p.metodo !== 'GET');
  assert.equal(gravou.length, 1);
  assert.equal(gravou[0].metodo, 'PUT');
  assert.equal(gravou[0].caminho, '/contents/public/site/imagens/femininos/ABF110.webp');
  assert.deepEqual({ ...gravou[0].dados }, { message: 'Imagem pela ADM AB (Luciano): ABF110 - Yara Candy (nova)', content: WEBP, branch: 'consultor-integrado-teste' });
  assert.equal(historico[0][1], 'Nova');
  ctx.gravarEnvio({ tipo: 'perfume', codigo: 'ABU023' }, WEBP, 'sha-Santal 33.webp');
  const troca = pedidos.filter((p) => p.metodo === 'PUT')[1];
  assert.equal(troca.caminho, '/contents/public/site/imagens/unissex/Santal%2033.webp');
  assert.equal(troca.dados.sha, 'sha-Santal 33.webp');
});

test('não grava quando algo está estranho', () => {
  const casos: [any, string, string, RegExp][] = [
    [{ tipo: 'perfume', codigo: 'ABF110' }, PNG, '', /com defeito/], // formato diferente do nome
    [{ tipo: 'perfume', codigo: 'ABF110' }, '', '', /com defeito/],
    [{ tipo: 'perfume', codigo: 'ABF110' }, b64([...Buffer.from('RIFF1234WEBP')], 3 * 1024 * 1024), '', /pesada/],
    [{ tipo: 'perfume', codigo: 'ABU023' }, WEBP, '', /mudou enquanto/],
    [{ tipo: 'perfume', codigo: '../index' }, WEBP, '', /Código inválido/],
    [{ tipo: 'perfume', codigo: 'TESTE999' }, WEBP, '', /preencha primeiro/],
  ];
  for (const [pedido, dados, sha, erro] of casos) {
    const { ctx, pedidos } = abrir();
    assert.throws(() => ctx.gravarEnvio(pedido, dados, sha), erro);
    assert.equal(pedidos.filter((p) => p.metodo !== 'GET').length, 0);
  }
  assert.throws(() => abrir([...PLANILHA, linha('ABF110', 'Outro', 'Feminino')]).ctx.prepararEnvio({ tipo: 'perfume', codigo: 'ABF110' }), /repetido/);
  assert.throws(() => abrir(PLANILHA, { html: '<html>fora do ar</html>' }).ctx.prepararEnvio({ tipo: 'perfume', codigo: 'ABF110' }), /lista de fotos/);
});

test('trava: só imagem e só nas pastas de imagem', () => {
  const { ctx } = abrir();
  for (const ruim of ['public/site/index.html', 'worker/index.ts', 'public/site/imagens/femininos/a.js', 'public/site/imagens/femininos/../../x.webp', 'public/site/imagens/temas/natal/treno.webp', 'public/site/banners/11.webp', 'public/site/imagens/previa-link.jpg'])
    assert.throws(() => ctx.travaDoDestino_(ruim), /Trava/, ruim);
});

// Luciano 24/12 08h00, no 1º teste dele: "ele tem que remover o fundo já" e "ajustar o tamanho padrão para ficar tudo igual".
const tela = gs.slice(gs.indexOf('const TELA_ENVIAR'));
const recorte = tela.slice(tela.indexOf('function tirarFundo('), tela.indexOf('function tela(l,a)'));
const tirarFundo = new Function(recorte + ';return tirarFundo')() as (d: Uint8ClampedArray, w: number, h: number, modo: string) => { ok: boolean; motivo?: string; dados: Uint8ClampedArray };

/** Foto de mentira: frasco escuro com rótulo branco no meio, em cima de um fundo. */
function foto(fundo: (x: number, y: number) => number[], w = 200, h = 300) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const frasco = x >= 50 && x < 150 && y >= 40 && y < 260, rotulo = x >= 70 && x < 130 && y >= 120 && y < 180;
    d.set([...(rotulo ? [255, 255, 255] : frasco ? [40, 30, 60] : fundo(x, y)), 255], (y * w + x) * 4);
  }
  return d;
}
const alfa = (d: Uint8ClampedArray, x: number, y: number) => d[(y * 200 + x) * 4 + 3];

test('recorte: fundo liso (branco, cinza ou colorido) sai; frasco e rótulo branco ficam', () => {
  for (const cor of [[255, 255, 255], [247, 247, 247], [120, 160, 200]]) for (const modo of ['normal', 'cuidado', 'forte']) {
    const r = tirarFundo(foto(() => cor), 200, 300, modo);
    assert.equal(r.ok, true);
    for (const [x, y] of [[2, 2], [45, 150], [197, 297]]) assert.equal(alfa(r.dados, x, y), 0, `${cor} ${modo}`);
    for (const [x, y] of [[100, 60], [55, 150], [100, 150]]) assert.equal(alfa(r.dados, x, y), 255, `${cor} ${modo}`);
  }
});

test('recorte: sombra clarinha sai no "tirar mais"; foto já transparente e fundo que não é liso não são mexidos', () => {
  const sombra = tirarFundo(foto((_x, y) => { const v = 255 - Math.round((30 * y) / 300); return [v, v, v]; }), 200, 300, 'forte');
  assert.equal(alfa(sombra.dados, 100, 280), 0);
  assert.equal(alfa(sombra.dados, 100, 100), 255);
  const transparente = foto(() => [0, 0, 0]);
  for (let i = 0; i < 200 * 300; i++) if (transparente[i * 4] === 0) transparente[i * 4 + 3] = 0;
  assert.equal(tirarFundo(transparente, 200, 300, 'normal').motivo, 'transparente');
  assert.equal(tirarFundo(foto((x, y) => ((x >> 4) + (y >> 4)) % 2 ? [90, 20, 20] : [20, 200, 40]), 200, 300, 'normal').motivo, 'fundo');
});

test('tamanho padrão da foto de perfume e botão de cancelar só a imagem', () => {
  assert.match(tela, /ALTURA=700,FRASCO=672,RESPIRO=14/); // medido nas 228 fotos do site: 700 de altura, frasco em 96%
  assert.match(tela, />Cancelar esta imagem</);
  const cancelar = tela.match(/\$\('cancelar'\)\.addEventListener\('click',function\(\)\{([^]*?)\}\);/)![1];
  assert.match(cancelar, /limpar\(\);\$\('arquivo'\)\.value=''/);
  assert.doesNotMatch(cancelar, /codigo|google\.script/, 'o código digitado fica; nada é enviado');
});
