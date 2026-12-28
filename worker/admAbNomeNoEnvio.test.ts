import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12: "quando eu botar o código ali, ele me aparecer o nome do perfume... é um jeito de cercar para não mandar errado".
const gs = fs.readFileSync(new URL('../administrativo/adm-ab.gs', import.meta.url), 'utf8');
// A janelinha como chega ao navegador (não o texto do .gs: ali uma barra invertida some e o código parava de funcionar).
const pronta: any = {}; vm.createContext(pronta); vm.runInContext(gs + ';globalThis.TELA = TELA_ENVIAR;', pronta);
const tela = String(pronta.TELA);
const quem = new Function(tela.slice(tela.indexOf('function quemE('), tela.indexOf('function mostrarQuem(')) + ';return quemE')() as (codigo: string, nomes: Record<string, string[]> | null) => { classe: string; nome: string; resto: string } | null;
const NOMES = { ABF094: ['Valaya', 'Feminino'], ABF106: ['Valaya Exclusif', 'Feminino'], ABU020: ['Kalemat', 'Unissex'], ABU099: ['', 'Unissex'], ABM001: ['Fierce', 'Masculino', 'repetido'] };

test('digitou o código → aparece o nome e o gênero, com espaço ou letra minúscula também', () => {
  for (const c of ['ABF094', ' abf 094 ']) assert.deepEqual([quem(c, NOMES)!.classe, quem(c, NOMES)!.nome, quem(c, NOMES)!.resto], ['ok', 'Valaya', 'ABF094 · Feminino']);
  assert.equal(quem('ABF106', NOMES)!.nome, 'Valaya Exclusif');
  assert.equal(quem('', NOMES), null);
});

test('código pela metade, que não existe, sem nome ou repetido nunca aparece como certo', () => {
  assert.equal(quem('ABF09', NOMES)!.classe, 'aviso');
  assert.match(quem('ABF999', NOMES)!.resto, /não está na PEFUMES/);
  assert.match(quem('ABU099', NOMES)!.resto, /sem o nome/);
  assert.equal(quem('ABM001', NOMES)!.classe, 'erro');
  assert.equal(quem('ABF094', null)!.classe, 'aviso', 'a lista ainda não chegou');
  for (const c of ['ABF09', 'ABF999', 'xyz', 'constructor', 'toString']) assert.notEqual(quem(c, NOMES)!.classe, 'ok', c);
});

// Luciano 28/12 09h37: "geralmente é o nome só do perfume... ele tem que validar pelo que eu digito na hora de mandar a imagem".
test('só vale o código digitado: o nome do arquivo não entra na conta', () => {
  assert.equal(quem.length, 2);
  const conta = tela.slice(tela.indexOf('function quemE('), tela.indexOf('function pedido('));
  assert.doesNotMatch(conta, /arquivo|files/);
});

test('o botão de enviar diz o nome do perfume, e a lista vem só com código, nome e gênero (só leitura)', () => {
  assert.match(tela, /'Trocar a foto do '\+/);
  assert.match(tela, /\.nomesDosPerfumes\(\)/);
  const ctx: any = {}; vm.createContext(ctx);
  vm.runInContext(gs + `;perfumesDaPlanilha_ = function () { return [{codigo:'ABF094',inspiracao:'Valaya',genero:'Feminino'},{codigo:'ABM001',inspiracao:'Fierce',genero:'Masculino'},{codigo:'ABM001',inspiracao:'Outro',genero:'Masculino'}]; };`, ctx);
  assert.equal(JSON.stringify(ctx.nomesDosPerfumes()), '{"ABF094":["Valaya","Feminino"],"ABM001":["Fierce","Masculino","repetido"]}');
});

// Luciano 28/12 09h55: "ou eu boto código ou eu procuro pelo nome... são quase 200 perfumes, eu não vou saber".
const busca = new Function('var NOMES=null;' + tela.slice(tela.indexOf('function so('), tela.indexOf('function mostrarQuem(')) + ';return{acharPorNome,pareceCodigo}')() as
  { acharPorNome: (t: string, n: Record<string, string[]>) => { certos: string[]; parecidos: string[] }; pareceCodigo: (t: string) => boolean };
const BASE = { ABF043: ['Idôle', 'Feminino'], ABF094: ['Valaya', 'Feminino'], ABF106: ['Valaya Exclusif', 'Feminino'], ABF057: ['Light Blue', 'Feminino'], ABM060: ['Light Blue Pour Homme', 'Masculino'], ABF014: ['212 VIP', 'Feminino'], ABF037: ['212 sexy', 'Feminino'], ABU099: ['', 'Unissex'] };

test('procura pelo nome, sem ligar para acento, maiúscula ou espaço', () => {
  for (const t of ['idole', 'IDÔLE', ' Idôle ', 'ido']) assert.deepEqual(busca.acharPorNome(t, BASE).certos, ['ABF043'], t);
  assert.deepEqual(busca.acharPorNome('valaya', BASE).certos, ['ABF094', 'ABF106'], 'dois com o mesmo começo: mostra os dois, nunca escolhe sozinho');
  assert.deepEqual(busca.acharPorNome('light blue', BASE).certos, ['ABF057', 'ABM060']);
  assert.deepEqual(busca.acharPorNome('212', BASE).certos, ['ABF037', 'ABF014']);
  assert.deepEqual(busca.acharPorNome('i', BASE), { certos: [], parecidos: [] });
});

test('nome escrito um pouco errado só sugere (ele tem de clicar)', () => {
  assert.deepEqual(busca.acharPorNome('ídolo', BASE), { certos: [], parecidos: ['ABF043'] });
  assert.deepEqual(busca.acharPorNome('valaia', BASE), { certos: [], parecidos: ['ABF094', 'ABF106'] });
  assert.deepEqual(busca.acharPorNome('xyzwk', BASE), { certos: [], parecidos: [] });
  for (const c of ['ABF094', 'abf 09', 'TESTE001']) assert.equal(busca.pareceCodigo(c), true, c);
  for (const n of ['212', 'Idôle', 'Absolu', 'ab']) assert.equal(busca.pareceCodigo(n), false, n);
});

test('o que vai para o servidor é o código escolhido, nunca o texto solto', () => {
  assert.match(tela, /codigo:ESCOLHIDO,/);
  assert.match(tela, /Clique no perfume certo da lista\./);
});
