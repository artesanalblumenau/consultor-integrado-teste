import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { formatarTextoPorPerfume, type TrechoTexto } from './textoPorPerfume.ts';

// Pedido do Luciano (15/12, 19h03): respostas com vários perfumes ("qual a fixação deles?") saíam num
// bloco corrido, com os nomes embaralhados. Agora, com 2 ou mais perfumes no texto, cada perfume começa
// num parágrafo próprio e o código + nome aparece em negrito. Só na tela: o texto do servidor não muda
// e continua sem "**" (regra "sem markdown solto").

const PRODUCTS = [
  { code: 'ABM085', inspirationName: 'Imagination' },
  { code: 'ABM060', inspirationName: 'Light Blue Pour Homme' },
  { code: 'ABU011', inspirationName: 'CK One' },
  { code: 'ABF042', inspirationName: 'Amarige' },
  { code: 'ABF048', inspirationName: '212 NYC' },
  { code: 'ABU026', inspirationName: 'Accento' },
];

const texto = (trechos: TrechoTexto[]) => trechos.map((t) => t.texto).join('');
const negritos = (trechos: TrechoTexto[]) => trechos.filter((t) => t.negrito).map((t) => t.texto);

test('fixação de 3 perfumes num bloco corrido → um parágrafo por perfume, código + nome em negrito', () => {
  const original =
    'O ABM085 Imagination tem fixação estimada de 6 a 8 horas na pele. O ABM060 Light Blue Pour Homme tem fixação estimada de 5 a 7 horas. O ABU011 CK One tem fixação estimada de 4 a 6 horas. É estimativa, não regra.';
  const r = formatarTextoPorPerfume(original, PRODUCTS);
  assert.equal(
    texto(r),
    'O ABM085 Imagination tem fixação estimada de 6 a 8 horas na pele.\n\nO ABM060 Light Blue Pour Homme tem fixação estimada de 5 a 7 horas.\n\nO ABU011 CK One tem fixação estimada de 4 a 6 horas.\n\nÉ estimativa, não regra.'
  );
  // Desde 15/12 20h18 (pedido do Luciano) o aviso de estimativa do final também fica em negrito.
  assert.deepEqual(negritos(r), ['ABM085 Imagination', 'ABM060 Light Blue Pour Homme', 'ABU011 CK One', 'É estimativa, não regra.']);
});

test('teste do Luciano no site (15/12 19h47): cada perfume com 2 frases; a última frase do Accento fica com ele', () => {
  const original =
    'A fixação é uma experiência individual. O ABF042 — Amarige tem fixação estimada de 8 a 12 horas ou mais. Nas primeiras 2 a 3 horas, a saída é intensa; depois, a projeção suaviza. O ABF048 — 212 NYC tem fixação estimada de 6 a 8 horas. Nas primeiras 1 a 2 horas, a saída é mais presente; depois, fica mais intimista. Já o ABU026 — Accento tem fixação estimada de 7 a 10 horas. Nas primeiras 2 horas, o frescor do abacaxi é bem marcante; em seguida, a projeção fica moderada.';
  const r = formatarTextoPorPerfume(original, PRODUCTS);
  assert.equal(
    texto(r),
    'A fixação é uma experiência individual.\n\nO ABF042 — Amarige tem fixação estimada de 8 a 12 horas ou mais. Nas primeiras 2 a 3 horas, a saída é intensa; depois, a projeção suaviza.\n\nO ABF048 — 212 NYC tem fixação estimada de 6 a 8 horas. Nas primeiras 1 a 2 horas, a saída é mais presente; depois, fica mais intimista.\n\nJá o ABU026 — Accento tem fixação estimada de 7 a 10 horas. Nas primeiras 2 horas, o frescor do abacaxi é bem marcante; em seguida, a projeção fica moderada.'
  );
  assert.deepEqual(negritos(r), ['ABF042 — Amarige', 'ABF048 — 212 NYC', 'ABU026 — Accento']);
});

test('aviso de estimativa no final (Luciano 15/12 20h18): vai para um parágrafo próprio, todo em negrito', () => {
  const produtos = [...PRODUCTS, { code: 'ABM020', inspirationName: 'Bleu de Chanel' }, { code: 'ABM017', inspirationName: '212 vip black' }, { code: 'ABM083', inspirationName: 'Althair' }];
  const aviso = 'Vale reforçar que essas faixas são referências técnicas baseadas na densidade das notas, mas o tempo real pode ser menor ou maior, variando conforme a pele, hidratação, temperatura corporal e condições do ambiente.';
  const original =
    'O ABM020 — Bleu de Chanel tem fixação estimada de 6 a 9 horas na pele. Depois, a projeção fica moderada. ' +
    'O ABM017 — 212 vip black tem fixação estimada de 6 a 8 horas na pele. Após esse período, a projeção torna-se moderada. ' +
    'Já o ABM083 — Althair tem fixação estimada de 8 a 12 horas ou mais na pele. Em seguida, a projeção segue perceptível. ' + aviso;
  const r = formatarTextoPorPerfume(original, produtos);
  assert.ok(texto(r).endsWith(`perceptível.\n\n${aviso}`), texto(r));
  assert.deepEqual(negritos(r), ['ABM020 — Bleu de Chanel', 'ABM017 — 212 vip black', 'ABM083 — Althair', aviso]);
});

test('"É estimativa, não regra." no final também fica em negrito', () => {
  const r = formatarTextoPorPerfume('O ABM085 Imagination fixa 6 a 8 horas. O ABU011 CK One fixa 4 a 6 horas. É estimativa, não regra.', PRODUCTS);
  assert.equal(texto(r), 'O ABM085 Imagination fixa 6 a 8 horas.\n\nO ABU011 CK One fixa 4 a 6 horas.\n\nÉ estimativa, não regra.');
  assert.deepEqual(negritos(r), ['ABM085 Imagination', 'ABU011 CK One', 'É estimativa, não regra.']);
});

test('frase final que não é aviso continua com o último perfume e sem negrito', () => {
  const r = formatarTextoPorPerfume('O ABF042 — Amarige é intenso. Ótimo à noite. Já o ABU026 — Accento é vibrante. O abacaxi marca bem.', PRODUCTS);
  assert.ok(texto(r).endsWith('Já o ABU026 — Accento é vibrante. O abacaxi marca bem.'));
  assert.deepEqual(negritos(r), ['ABF042 — Amarige', 'ABU026 — Accento']);
});

test('nome com travessão ou entre parênteses também fica em negrito', () => {
  const r = formatarTextoPorPerfume('Veja as opções. O ABF042 — Amarige é floral. Já o ABU026 (Accento) é chipre.', PRODUCTS);
  assert.deepEqual(negritos(r), ['ABF042 — Amarige', 'ABU026 (Accento)']);
  assert.equal(texto(r), 'Veja as opções.\n\nO ABF042 — Amarige é floral.\n\nJá o ABU026 (Accento) é chipre.');
});

test('a comparação pela planilha (já em parágrafos) só ganha o negrito', () => {
  const original =
    'Veja como eles se diferenciam, pelo nosso catálogo:\n\nABF042 — Amarige: família Floral.\n\nABF048 — 212 NYC: família Floral Amadeirado Almiscarado.\n\nMe conte o que mais importa para você.';
  const r = formatarTextoPorPerfume(original, PRODUCTS);
  assert.equal(texto(r), original);
  assert.deepEqual(negritos(r), ['ABF042 — Amarige', 'ABF048 — 212 NYC']);
});

test('só um perfume, ou nenhum: o texto fica exatamente como veio (preço, fidelidade, caderno...)', () => {
  for (const original of [
    'O ABM060 — Light Blue Pour Homme custa R$ 92,00 (60 ml).',
    'Nosso Programa de Fidelidade funciona assim: a cada 10 perfumes em um ano, você ganha 1.',
    'Separei 3 opções que combinam com o que você procura.',
  ]) {
    const r = formatarTextoPorPerfume(original, PRODUCTS);
    assert.equal(texto(r), original);
    assert.deepEqual(negritos(r), []);
  }
});

test('frase com 2 perfumes juntos não é cortada no meio; código sem nome cadastrado fica em negrito sozinho', () => {
  const original = 'O ABM085 é mais fresco que o ABM999. Os dois são ótimos.';
  const r = formatarTextoPorPerfume(original, PRODUCTS);
  assert.equal(texto(r), original);
  assert.deepEqual(negritos(r), ['ABM085', 'ABM999']);
});

test('a tela usa a função nas mensagens do consultor (não nas do cliente)', () => {
  const tela = fs.readFileSync(new URL('../components/ChatWorkspace.tsx', import.meta.url), 'utf8');
  assert.match(tela, /formatarTextoPorPerfume/);
  assert.match(tela, /isAB \? renderTrechos\(formatarTextoPorPerfume\(message\.text/);
});
