import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { resolveRealPerfumeImageUrl } from './realCatalog.ts';

// A página do catálogo do consultor (public/site/index.html) e os cards do consultor
// precisam procurar a imagem de perfume novo exatamente nos mesmos arquivos.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const grab = (re: RegExp) => {
  const match = html.match(re);
  assert.ok(match, `trecho não encontrado: ${re}`);
  return match[0];
};
const sandbox: Record<string, unknown> = {};
vm.createContext(sandbox);
vm.runInContext(
  'var perfumeImageByCode = {}, unisexImageByName = {};\n' +
    grab(/function normalizeImageKey[^\n]*\n/) +
    grab(/function getPerfumeImageCandidates\(perfume\) \{[\s\S]*?\n    \}\n/) +
    'this.paginaDoCatalogo = getPerfumeImageCandidates;',
  sandbox
);
// Copia para um array comum: o que vem do vm é de outro "ambiente" e a comparação estrita estranharia.
const paginaDoCatalogo = (p: Record<string, string>): string[] =>
  Array.from((sandbox.paginaDoCatalogo as (p: Record<string, string>) => string[])(p), String);

const CASOS: Array<[string, string, string, string]> = [
  ['ABM900', 'Himalaya', 'Masculino', ''],
  ['ABU901', "Angel's Share", 'Unissex', ''],
  ['ABM917', 'Bleu de Chanel', 'Masculino', ''],
  ['ABF950', 'Olympéa Intense', 'Feminino', ''],
  ['ABU950', 'CK One', 'Unissex', ''],
  ['ABF300', 'Outro Nome', 'Feminino', 'femininos/ABF300_Nome_Diferente.webp'],
];

test('página do catálogo e cards do consultor procuram a imagem de perfume novo nos mesmos arquivos, na mesma ordem', () => {
  for (const [codigo, inspiracao, genero, imagem] of CASOS) {
    const pagina = paginaDoCatalogo({ codigo, inspiracao: inspiracao.toUpperCase(), inspiracaoOriginal: inspiracao, genero, imagem });
    const cards = resolveRealPerfumeImageUrl(codigo, inspiracao, genero, { byCode: {}, unisexByName: {} }, undefined, imagem).candidates;
    assert.deepEqual(cards.map(decodeURIComponent), pagina.map(decodeURIComponent), `${codigo} ${inspiracao}`);
  }
});

test('página do catálogo do consultor também não depende do catálogo que está online', () => {
  for (const [codigo, inspiracao, genero, imagem] of CASOS) {
    for (const url of paginaDoCatalogo({ codigo, inspiracao: inspiracao.toUpperCase(), inspiracaoOriginal: inspiracao, genero, imagem })) {
      assert.ok(url.startsWith('/site/imagens/'), url);
    }
  }
});
