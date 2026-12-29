import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 29/12: "eu não vou saber onde é que está a posição da bolinha". O menu 9 mostra o banner com as setas do site por cima
// e tem o botão "Afastar das setas". Só mostra: NÃO trava o envio ("em últimos casos eu deixo assim também").
const raiz = new URL('../', import.meta.url);
const gs = fs.readFileSync(new URL('administrativo/adm-ab.gs', raiz), 'utf8');
const site = fs.readFileSync(new URL('public/site/index.html', raiz), 'utf8');
const tela = gs.slice(gs.indexOf('const TELA_ENVIAR'), gs.indexOf('// ---------------------------------------------------------------- 10.'));
const SETAS = new Function(tela.slice(tela.indexOf('var SETAS='), tela.indexOf('function verAsSetas(')) + ';return SETAS')() as Record<string, { tela: number; tam: number; lado: number; bolinhas: boolean }>;

test('as setas da prévia têm o mesmo tamanho e lugar das setas do site', () => {
  const pc = /\.ab-carousel-arrow\.ab-carousel-arrow\{width:(\d+)px;height:\1px/.exec(site)!, ladoPc = /\n\s*\.ab-carousel-prev\.ab-carousel-prev\{left:(\d+)px\}/.exec(site)!;
  const cel = /@media \(max-width:768px\)\{\.ab-carousel-arrow\.ab-carousel-arrow\{width:(\d+)px[^@]*?\.ab-carousel-prev\.ab-carousel-prev\{left:(\d+)px\}/.exec(site)!;
  assert.deepEqual([SETAS.computador.tam, SETAS.computador.lado], [Number(pc[1]), Number(ladoPc[1])]);
  assert.deepEqual([SETAS.celular.tam, SETAS.celular.lado], [Number(cel[1]), Number(cel[2])]);
  assert.equal(SETAS.computador.bolinhas, true); assert.equal(SETAS.celular.bolinhas, false, 'no celular as bolinhas ficam fora do banner');
});

test('as setas são só desenho por cima: não vão na imagem enviada nem travam o envio', () => {
  const ver = tela.slice(tela.indexOf('function verAsSetas('), tela.indexOf('function afastarDasSetas('));
  assert.doesNotMatch(ver, /pronto|\$\('enviar'\)|getContext|toDataURL/);
  assert.match(tela, /pronto=\{pedido:p,url:r\.url,sha:d\.sha\}/);
});

test('"Afastar das setas" vale só para banner, só se ele clicar, e volta ao que era', () => {
  assert.match(tela, /if\(p\.tipo==='banner'&&corte\.afastar\)/);
  assert.match(tela, /function limpar\(\)\{[^\n]*AFASTADO=false/);
  assert.match(tela, /AFASTADO=!AFASTADO/);
  assert.match(tela, /'Deixar como estava':'Afastar das setas'/);
});

test('o ajuste não muda o tamanho da imagem e encolhe para o meio, com espaço igual dos dois lados', () => {
  const desenhos: number[][] = []; let origem = [0, 0]; const pilha: number[][] = [];
  const g: any = { save: () => pilha.push([...origem]), restore: () => { origem = pilha.pop()!; }, translate: (x: number, y: number) => { origem = [x, y]; }, scale() {}, fillRect() {}, createLinearGradient: () => ({ addColorStop() {} }),
    drawImage: (i: any, ...a: number[]) => { if (i.origem && a.length === 4) desenhos.push([origem[0] + a[0], origem[1] + a[1], a[2], a[3]]); } };
  const telas = (l: number, a: number) => ({ width: Math.round(l), height: Math.round(a), getContext: () => g });
  const afastar = new Function('tela', tela.slice(tela.indexOf('function afastarDasSetas('), tela.indexOf('// Vela: corta')) + ';return afastarDasSetas')(telas);
  for (const [W, H] of [[2048, 576], [1080, 1200]]) {
    desenhos.length = 0; const r = afastar({ width: W, height: H, origem: true });
    assert.deepEqual([r.width, r.height], [W, H]);
    const [x, y, w, h] = desenhos.find((d) => d[0] > 0 && d[1] > 0 && d[0] + d[2] < W && d[1] + d[3] < H)!;
    assert.ok(Math.abs(x - (W - x - w)) <= 1 && Math.abs(y - (H - y - h)) <= 1); assert.ok(w / W > 0.85 && w / W < 0.92); assert.ok(Math.abs(w / h - W / H) < 0.01);
  }
});
