import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12 18h36: "eu prefiro o 2, já deixar pronto caso eu continue até acabar estoque" → menu 9, "Foto de vela".
const raiz = new URL('../', import.meta.url);
const gs = fs.readFileSync(new URL('administrativo/adm-ab.gs', raiz), 'utf8');
const P = 'public/site/imagens/velas/';
const VELAS = [{ codigo: 'ABV002', aroma: 'Alecrim', tamanho: '180 g' }, { codigo: 'ABV008', aroma: 'Alecrim', tamanho: '90 g' }, { codigo: 'ABV010', aroma: 'Lavanda', tamanho: '180 g' }];
const WEBP = Buffer.concat([Buffer.from('RIFF1234WEBP'), Buffer.alloc(60)]).toString('base64');

function abrir(resposta: string = JSON.stringify({ ativo: false, velas: VELAS })) {
  const gravou: any[] = [], enderecos: string[] = [];
  const ctx: Record<string, any> = {
    UrlFetchApp: { fetch: (u: string) => { enderecos.push(u); return { getContentText: () => resposta }; } },
    Utilities: { base64Decode: (t: string) => Array.from(new Int8Array(Buffer.from(t, 'base64'))), base64Encode: (b: number[]) => Buffer.from(Int8Array.from(b)).toString('base64') },
    __gh: (m: string, c: string, d: any) => { if (m !== 'GET') { gravou.push({ m, c, d }); return {}; } return [{ name: 'ABV008.webp', sha: 'velha' }]; },
  };
  vm.createContext(ctx);
  vm.runInContext(gs + '\ngh_=function(m,c,d){return __gh(m,c,d)};historico_=function(){};globalThis.TELA=TELA_ENVIAR;', ctx);
  return { ctx, gravou, enderecos };
}
const tela = String(abrir().ctx.TELA);
const pedaco = (de: string, ate: string) => tela.slice(tela.indexOf(de), tela.indexOf(ate));

test('lê a mesma planilha de velas que o site', () => {
  const { ctx, enderecos } = abrir();
  assert.equal(JSON.stringify(ctx.nomesDasVelas()), '{"ABV002":["Alecrim","180 g"],"ABV008":["Alecrim","90 g"],"ABV010":["Lavanda","180 g"]}');
  assert.ok(fs.readFileSync(new URL('public/site/velas.js', raiz), 'utf8').includes(enderecos[0]));
});

test('a foto vai para o arquivo que o site mostra, trocando a que já existe', () => {
  const { ctx, gravou } = abrir();
  const d = ctx.prepararEnvio({ tipo: 'vela', codigo: ' abv 008 ' });
  assert.deepEqual([d.caminho, d.sha, d.titulo, d.avisos.length], [P + 'ABV008.webp', 'velha', 'ABV008 - Alecrim (90 g)', 0]);
  ctx.gravarEnvio({ tipo: 'vela', codigo: 'ABV008' }, WEBP, 'velha');
  assert.equal(gravou.length, 1);
  assert.deepEqual([gravou[0].c, gravou[0].d.branch, gravou[0].d.sha], ['/contents/' + P + 'ABV008.webp', 'consultor-integrado-teste', 'velha']);
});

test('vela nova (ainda desligada na planilha) pode, com aviso; código errado ou planilha fora, não', () => {
  const nova = abrir().ctx.prepararEnvio({ tipo: 'vela', codigo: 'ABV028' });
  assert.equal(nova.caminho, P + 'ABV028.webp');
  assert.match(nova.avisos.join(), /não está ligado na planilha VELAS/);
  for (const codigo of ['', 'ABV28', 'ABV0288', 'ABF110', '../ABV001']) assert.throws(() => abrir().ctx.prepararEnvio({ tipo: 'vela', codigo }), /Código inválido/, codigo);
  for (const ruim of ['<html>', '{"erro":"x"}']) assert.throws(() => abrir(ruim).ctx.prepararEnvio({ tipo: 'vela', codigo: 'ABV008' }));
  for (const c of [P + 'x.webp', P + 'ABV001.png', P + '../ABV001.webp']) assert.throws(() => abrir().ctx.travaDoDestino_(c), /Trava/);
});

test('menu 10: foto de vela ligada não sai; planilha fora do ar, nenhuma sai', () => {
  const { ctx } = abrir(), ficha = (c: string, v: any) => ctx.fichaDaVela_({ path: P + c + '.webp', sha: 's', size: 10 }, v);
  assert.deepEqual([ficha('ABV008', VELAS).pode, ficha('ABV028', VELAS).pode, ficha('ABV028', null).pode], [false, true, false]);
});

test('janelinha: mostra aroma e tamanho; dois do mesmo aroma nunca são escolhidos sozinhos', () => {
  const quem = new Function(pedaco('function quemEhVela(', '// De quem e o codigo') + ';return quemEhVela')();
  const nomes = JSON.parse(JSON.stringify(abrir().ctx.nomesDasVelas()));
  assert.deepEqual(quem('abv 008', nomes), { classe: 'ok', nome: 'Alecrim', resto: 'ABV008 · 90 g' });
  for (const c of ['ABV0', 'ABV028', 'constructor']) assert.equal(quem(c, nomes).classe, 'aviso', c);
  assert.equal(quem('ABV008', null, true).classe, 'aviso');
  const achar = new Function(pedaco('function so(', 'function mostrarQuem(') + ';return acharPorNome')();
  assert.deepEqual(achar('alecrim', nomes).certos.sort(), ['ABV002', 'ABV008']);
  assert.deepEqual(achar('lavanda', nomes).certos, ['ABV010']);
});

test('corte: sempre 4 por 3 e dentro da imagem, em pé, deitada ou quadrada; página do Canva perde os textos', () => {
  const { corte, inicial } = new Function(pedaco('function corteDaVela(', 'function tela(') + ';return{corte:corteDaVela,inicial:corteInicial}')();
  for (const [l, a] of [[1080, 1350], [3000, 2000], [1000, 1000], [900, 1600], [4000, 900]]) for (const y of [0, 50, 100]) for (const z of [100, 160, 220]) {
    const c = corte(l, a, y, z);
    assert.ok(Math.abs(c.l / c.a - 4 / 3) < 0.001);
    assert.ok(c.x >= -0.01 && c.y >= -0.01 && c.x + c.l <= l + 0.01 && c.y + c.a <= a + 0.01, `${l}x${a} ${y} ${z}`);
  }
  assert.equal(inicial(1080, 1350).canva, true);
  assert.equal(inicial(3000, 2000).canva, false);
});
