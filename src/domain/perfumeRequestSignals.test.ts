import test from 'node:test';
import assert from 'node:assert/strict';
import { looksLikePerfumeRequest, buildCatalogVocabulary } from './perfumeRequestSignals.ts';

// Catálogo pequeno: famílias e notas vêm "da planilha".
const catalogo = [
  { familyLabel: 'Oriental Adocicado', notesText: 'As notas de topo são: Baunilha, Caramelo. Coração: Pitanga.' },
  { familyLabel: 'Cítrico Aromático', notesText: 'Topo: Bergamota, Limão.' },
  { familyLabel: 'Aquático', notesText: 'Topo: Notas Oceânicas.' },
];
const vocab = buildCatalogVocabulary(catalogo);

test('as 20 frases do teste de carga são reconhecidas como pedido de perfume', () => {
  const frases = [
    'Quero um perfume masculino doce e marcante.', 'Procuro um perfume feminino floral para o dia.',
    'Quero um perfume masculino amadeirado para trabalhar.', 'Perfume feminino sofisticado com boa presença.',
    'Quero um perfume unissex cítrico e fresco.', 'Perfume masculino para sair à noite.',
    'Perfume feminino com notas de baunilha.', 'Quero um unissex leve para dias quentes.',
    'Perfume masculino intenso com boa fixação.', 'Perfume masculino aquático ou marinho.',
    'Quero um perfume feminino frutado e elegante.', 'Perfume masculino versátil para o dia a dia.',
    'Perfume feminino oriental e encorpado.', 'Perfume masculino com especiarias.',
    'Perfume feminino delicado mas que apareça.', 'Perfume feminino para presente.',
    'Perfume feminino gourmand.', 'Perfume unissex fresco com presença.',
    'Perfume feminino marcante para a noite.', 'Perfume masculino cítrico para academia.',
  ];
  for (const frase of frases) assert.equal(looksLikePerfumeRequest(frase, vocab), true, frase);
});

test('jeitos comuns de pedir, sem "quero" nem "procuro"', () => {
  for (const frase of [
    'algo cheiroso pra meu marido', 'um doce pra mulher', 'presente para minha esposa, ela gosta de floral',
    'tem perfume masculino?', 'fragrância unissex para o verão', 'perfume pra balada',
  ]) assert.equal(looksLikePerfumeRequest(frase, vocab), true, frase);
});

test('perguntas que NÃO são pedido de perfume continuam não sendo', () => {
  for (const frase of [
    'quanto custa o ABM060?', 'qual a diferença entre perfume e colônia?', 'onde vocês compram as essências?',
    'vocês entregam em Gaspar?', 'qual o horário de funcionamento?', 'obrigado', 'oi, tudo bem?',
    'o perfume fixa bem?', 'qual o prazo de entrega?', 'aceita pix?',
  ]) assert.equal(looksLikePerfumeRequest(frase, vocab), false, frase);
});

test('o vocabulário vem da planilha: nota nova cadastrada passa a ser reconhecida sozinha', () => {
  assert.equal(looksLikePerfumeRequest('algo com pitanga pra mulher', vocab), true);
  const semPitanga = buildCatalogVocabulary([{ familyLabel: 'Floral', notesText: 'Topo: Rosa.' }]);
  assert.equal(looksLikePerfumeRequest('algo com pitanga pra mulher', semPitanga), false);
  assert.ok(vocab.has('pitanga') && vocab.has('bergamota') && vocab.has('oriental'));
  assert.ok(!vocab.has('notas') && !vocab.has('topo') && !vocab.has('coracao'), 'palavras de estrutura não entram');
});
