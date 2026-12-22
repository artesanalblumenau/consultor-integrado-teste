// Texto em cima da foto dos temas (Luciano 22/12/2026: "essa escrita eu consigo mudar?"): coluna H da aba Temas,
// "Título | frase". Em branco = o texto padrão do tema. Não tem ligação com a faixa do topo (colunas E e F).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const GS = fs.readFileSync(new URL('../../mensagens-do-site/mensagens-do-site.gs', import.meta.url), 'utf8');
const abre = '<script id="ab-temas-motor">';
const MOTOR = html.slice(html.indexOf(abre) + abre.length, html.indexOf('</script>', html.indexOf(abre)));

async function texto(textoFoto: string | undefined) {
  const janela: any = { location: { search: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
  const dados = { temaControle: 'Halloween', temas: [{ tema: 'Halloween', inicio: '', fim: '', situacao: 'ATIVO', faixa: 'Outra faixa', textoFoto }] };
  vm.runInNewContext(MOTOR, { window: janela, document: {}, URLSearchParams, setTimeout, clearTimeout, Date, JSON, Array, String,
    fetch: async () => ({ ok: true, json: async () => dados }) });
  await new Promise<void>((ok) => janela.abTemas.quandoDecidir(ok));
  return janela.abTemas.textoDaFoto('halloween', 'x', 'Halloween Artesanal', 'Perfumes de arrepiar') as string;
}

test('em branco (ou planilha antiga, sem a coluna) = texto padrão, mesmo com a faixa do topo trocada', async () => {
  for (const v of ['', '   ', undefined]) assert.equal(await texto(v), '<p class="x"><b>Halloween Artesanal</b><span>Perfumes de arrepiar</span></p>');
});

test('"Título | frase" troca os dois; só o título guarda a frase padrão; "Título |" tira a frase; "| frase" guarda o título', async () => {
  assert.equal(await texto('Noite das Bruxas | Poções que encantam'), '<p class="x"><b>Noite das Bruxas</b><span>Poções que encantam</span></p>');
  assert.equal(await texto('Noite das Bruxas'), '<p class="x"><b>Noite das Bruxas</b><span>Perfumes de arrepiar</span></p>');
  assert.equal(await texto('Noite das Bruxas |'), '<p class="x"><b>Noite das Bruxas</b><span></span></p>');
  assert.equal(await texto('| Só a frase'), '<p class="x"><b>Halloween Artesanal</b><span>Só a frase</span></p>');
});

test('o texto da planilha nunca vira código na página', async () => {
  assert.equal(await texto('<img src=x> | a & b'), '<p class="x"><b>&lt;img src=x&gt;</b><span>a &amp; b</span></p>');
});

test('os 4 temas com foto usam o texto da planilha, e o script lê a coluna H', () => {
  for (const [tema, classe] of [['pascoa', 'abo'], ['dia-das-maes', 'abm'], ['dia-dos-pais', 'abp'], ['halloween', 'abh']])
    assert.ok(html.includes(`window.abTemas.textoDaFoto("${tema}", "${classe}-titulo", CONFIG.titulo, CONFIG.frase)`), tema);
  assert.match(GS, /const COLUNA_TEXTO_FOTO = 8;/);
  assert.match(GS, /textoFoto: String\(l\[COLUNA_TEXTO_FOTO - 1\] \|\| ""\)\.trim\(\)/);
  assert.match(GS, /\["Texto em cima da foto \(título \| frase\)"\]/);
});
