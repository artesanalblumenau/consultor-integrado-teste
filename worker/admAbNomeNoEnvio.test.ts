import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12: "quando eu botar o código ali, ele me aparecer o nome do perfume... é um jeito de cercar para não mandar errado".
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
// A janelinha como chega ao navegador (não o texto do .gs: ali uma barra invertida some e o código parava de funcionar).
const pronta: any = {}; vm.createContext(pronta); vm.runInContext(gs + ';globalThis.TELA = TELA_ENVIAR;', pronta);
const tela = String(pronta.TELA);
const quem = new Function(tela.slice(tela.indexOf('function quemE('), tela.indexOf('function mostrarQuem(')) + ';return quemE')() as (codigo: string, arquivo: string, nomes: Record<string, string[]> | null) => { classe: string; nome: string; resto: string; arquivo: string } | null;
const NOMES = { ABF094: ['Valaya', 'Feminino'], ABF106: ['Valaya Exclusif', 'Feminino'], ABU020: ['Kalemat', 'Unissex'], ABU099: ['', 'Unissex'], ABM001: ['Fierce', 'Masculino', 'repetido'] };

test('digitou o código → aparece o nome e o gênero, com espaço ou letra minúscula também', () => {
  for (const c of ['ABF094', ' abf 094 ']) assert.deepEqual([quem(c, '', NOMES)!.classe, quem(c, '', NOMES)!.nome, quem(c, '', NOMES)!.resto], ['ok', 'Valaya', 'ABF094 · Feminino']);
  assert.equal(quem('ABF106', '', NOMES)!.nome, 'Valaya Exclusif');
  assert.equal(quem('', '', NOMES), null);
});

test('código pela metade, que não existe, sem nome ou repetido nunca aparece como certo', () => {
  assert.equal(quem('ABF09', '', NOMES)!.classe, 'aviso');
  assert.match(quem('ABF999', '', NOMES)!.resto, /não está na PEFUMES/);
  assert.match(quem('ABU099', '', NOMES)!.resto, /sem o nome/);
  assert.equal(quem('ABM001', '', NOMES)!.classe, 'erro');
  assert.equal(quem('ABF094', '', null)!.classe, 'aviso', 'a lista ainda não chegou');
  for (const c of ['ABF09', 'ABF999', 'xyz', 'constructor', 'toString']) assert.notEqual(quem(c, '', NOMES)!.classe, 'ok', c);
});

test('o nome do arquivo tem outro código → avisa em vermelho', () => {
  assert.equal(quem('ABF094', 'ABF094 VALAYA.png', NOMES)!.arquivo, '');
  assert.equal(quem('ABF094', 'valaya.png', NOMES)!.arquivo, '');
  assert.match(quem('ABF094', 'abf-106 valaya.png', NOMES)!.arquivo, /O arquivo se chama "abf-106 valaya\.png" \(ABF106, Valaya Exclusif\), mas você digitou ABF094/);
  assert.match(quem('ABF094', 'ABU020.webp', NOMES)!.arquivo, /ABU020, Kalemat/);
});

test('o botão de enviar diz o nome do perfume, e a lista vem só com código, nome e gênero (só leitura)', () => {
  assert.match(tela, /'Trocar a foto do '\+/);
  assert.match(tela, /\.nomesDosPerfumes\(\)/);
  const ctx: any = {}; vm.createContext(ctx);
  vm.runInContext(gs + `;perfumesDaPlanilha_ = function () { return [{codigo:'ABF094',inspiracao:'Valaya',genero:'Feminino'},{codigo:'ABM001',inspiracao:'Fierce',genero:'Masculino'},{codigo:'ABM001',inspiracao:'Outro',genero:'Masculino'}]; };`, ctx);
  assert.equal(JSON.stringify(ctx.nomesDosPerfumes()), '{"ABF094":["Valaya","Feminino"],"ABM001":["Fierce","Masculino","repetido"]}');
});
