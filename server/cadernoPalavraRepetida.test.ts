import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

/**
 * Aviso de palavra repetida no Caderno (pedido do Luciano 14/12/2026): quando uma palavra das
 * "Palavras que o cliente usa" já está em outra linha APROVADA, a coluna I ("Atenção") mostra
 * em que linha ela está e de que pergunta é. O site não muda: é só o Apps Script da planilha.
 */
const gs = fs.readFileSync(new URL('../caderno/caderno-perguntas.gs', import.meta.url), 'utf8');
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(gs, ctx);
const avisos = (linhas: unknown[][]): string[] => (ctx.avisosDePalavras_ as (l: unknown[][]) => string[])(linhas);

// Linha da planilha: [Data, Pergunta, Respondeu, Tipo, Vezes, Palavras, Resposta aprovada, Status]
const linha = (pergunta: string, palavras: string, status = 'APROVADO', resposta = 'Resposta.') =>
  [new Date(), pergunta, '', '', 1, palavras, resposta, status];

test('palavra repetida em duas linhas APROVADAS: as duas avisam, com linha e pergunta da outra', () => {
  const r = avisos([
    linha('Vocês têm amostra?', 'amostra, decant'), // linha 2
    linha('Tem tamanho pequeno?', 'miniatura, amostra'), // linha 3
  ]);
  assert.match(r[0], /amostra/);
  assert.match(r[0], /linha 3/);
  assert.match(r[0], /Tem tamanho pequeno\?/);
  assert.match(r[1], /amostra/);
  assert.match(r[1], /linha 2/);
  assert.match(r[1], /Vocês têm amostra\?/);
  assert.match(r[1], /de cima/);
});

test('sem palavra repetida: coluna Atenção fica vazia', () => {
  assert.deepEqual(avisos([linha('Tem kit?', 'kit, kits'), linha('Tem nota fiscal?', 'nota fiscal')]), ['', '']);
});

test('plural e acento contam como a mesma palavra (vela / velas, alérgico / alergico)', () => {
  const r = avisos([linha('Tem vela?', 'vela'), linha('Vendem velas?', 'Velas'), linha('Alergia', 'alérgico'), linha('Alergico', 'alergico')]);
  assert.ok(r.every((t) => t.length > 0), JSON.stringify(r));
});

test('palavra dentro de expressão também avisa (presente / embalagem de presente)', () => {
  const r = avisos([linha('Fazem embrulho?', 'embalagem de presente'), linha('Presente', 'presente')]);
  assert.match(r[0], /linha 3/);
  assert.match(r[1], /linha 2/);
});

test('palavras fracas (perfume, quero...) não avisam, porque nunca disparam resposta', () => {
  assert.deepEqual(avisos([linha('A', 'perfume, kit'), linha('B', 'perfume, vela')]), ['', '']);
});

test('linha NOVO ou SUGESTÃO avisa se a palavra já está numa APROVADA; IGNORAR e duas não aprovadas não avisam', () => {
  const r = avisos([
    linha('Tem kit?', 'kit', 'APROVADO'),
    linha('Kit de presente?', 'kit', 'NOVO'),
    linha('Montam kit?', 'kit', 'IGNORAR'),
    linha('Validade?', 'validade', 'SUGESTÃO'),
    linha('Vence quando?', 'validade', 'NOVO'),
  ]);
  assert.match(r[0], /linha 3/); // a aprovada avisa da NOVO que usa a mesma palavra
  assert.doesNotMatch(r[0], /linha 4/); // IGNORAR fica de fora
  assert.match(r[1], /se aprovar/i);
  assert.match(r[1], /linha 2/);
  assert.equal(r[2], '');
  assert.equal(r[3], '');
  assert.equal(r[4], '');
});

test('linha APROVADA sem resposta escrita não conta (o consultor não usa)', () => {
  assert.deepEqual(avisos([linha('A', 'kit', 'APROVADO', ''), linha('B', 'kit')]), ['', '']);
});

test('as 12 sugestões iniciais, todas aprovadas, não têm palavra repetida entre si', () => {
  const sugestoes = [...gs.matchAll(/^\s*\['([^']+)', '([^']+)', '([^']+)'\],?$/gm)].map((m) => linha(m[1], m[2], 'APROVADO', m[3]));
  assert.equal(sugestoes.length, 12);
  assert.deepEqual(avisos(sugestoes), Array(12).fill(''));
});

test('a lista de palavras fracas da planilha é igual à do site (mesma regra nos dois lados)', () => {
  const ts = fs.readFileSync(new URL('./caderno.ts', import.meta.url), 'utf8');
  const lista = (texto: string) => {
    const m = texto.match(/PALAVRAS_FRACAS = (?:new Set\()?\[([\s\S]*?)\]/);
    assert.ok(m, 'lista não encontrada');
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
  };
  assert.deepEqual(lista(gs), lista(ts));
});
