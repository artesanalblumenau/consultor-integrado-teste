import test from 'node:test';
import assert from 'node:assert/strict';
import {
  damerauLevenshtein,
  formatPerfumeDisplay,
  matchPerfumeQuery,
} from './perfumeMatcher';

test('damerauLevenshtein treats adjacent character transpositions as distance 1', () => {
  assert.equal(damerauLevenshtein('malbce', 'malbec'), 1);
  assert.equal(damerauLevenshtein('chnel', 'chanel'), 1);
  assert.equal(damerauLevenshtein('gioo', 'gio'), 1);
});

test('recognizes typos, extra letters, missing accents, and transposed letters', () => {
  const acqua = matchPerfumeQuery('Gosto do Acqua di Gioo.');
  assert.equal(acqua.status, 'single_confirm');
  assert.equal(acqua.candidate.name, 'Acqua di Giò');
  assert.equal(acqua.candidate.brand, 'Giorgio Armani');
  assert.equal(formatPerfumeDisplay(acqua.candidate), 'Acqua di Giò, da Giorgio Armani');

  const bleu = matchPerfumeQuery('Uso o Bleu de Chnel');
  assert.equal(bleu.status, 'multiple_choices');
  assert.equal(bleu.reason, 'versions');
  assert.ok(bleu.candidates.some((c) => c.name === 'Bleu de Chanel Eau de Parfum'));

  const sauvageElixir = matchPerfumeQuery('Gosto do Sauvaje Elixir');
  assert.equal(sauvageElixir.status, 'single_confirm');
  assert.equal(sauvageElixir.candidate.name, 'Sauvage Elixir');
  assert.equal(sauvageElixir.candidate.brand, 'Dior');

  const malbecTypo = matchPerfumeQuery('Malbce');
  assert.equal(malbecTypo.status, 'multiple_choices');
  assert.equal(malbecTypo.reason, 'versions');
  assert.ok(malbecTypo.candidates.some((c) => c.name === 'Malbec Tradicional'));
});

test('recognizes Brazilian Portuguese phonetic spellings and abbreviations', () => {
  const aguaDeJo = matchPerfumeQuery('Gosto do Água de Jô');
  assert.equal(aguaDeJo.status, 'single_confirm');
  assert.equal(aguaDeJo.candidate.name, 'Acqua di Giò');

  const lavi = matchPerfumeQuery('Uso o Lavi é beli');
  assert.equal(lavi.status, 'single_confirm');
  assert.equal(lavi.candidate.name, 'La Vie Est Belle');
  assert.equal(lavi.candidate.brand, 'Lancôme');

  const lveb = matchPerfumeQuery('LVEB');
  assert.equal(lveb.status, 'single_confirm');
  assert.equal(lveb.candidate.name, 'La Vie Est Belle');

  const adg = matchPerfumeQuery('ADG');
  assert.equal(adg.status, 'single_confirm');
  assert.equal(adg.candidate.name, 'Acqua di Giò');

  const caiaque = matchPerfumeQuery('Uso o Caiaque da Natura');
  assert.equal(caiaque.status, 'multiple_choices');
  assert.equal(caiaque.reason, 'versions');
  assert.ok(caiaque.candidates.some((c) => c.name === 'Kaiak Clássico'));

  const cloe = matchPerfumeQuery('Uso o Cloê');
  assert.equal(cloe.status, 'single_confirm');
  assert.equal(cloe.candidate.name, 'Chloé Eau de Parfum');

  const jador = matchPerfumeQuery('Jador');
  assert.equal(jador.status, 'single_confirm');
  assert.equal(jador.candidate.name, "J'adore");
  assert.equal(jador.candidate.brand, 'Dior');

  const terre = matchPerfumeQuery('Terri Dermes');
  assert.equal(terre.status, 'single_confirm');
  assert.equal(terre.candidate.name, "Terre d'Hermès");

  const blackOpium = matchPerfumeQuery('Bléqui Opium');
  assert.equal(blackOpium.status, 'single_confirm');
  assert.equal(blackOpium.candidate.name, 'Black Opium');

  const ckOne = matchPerfumeQuery('CK One');
  assert.equal(ckOne.status, 'single_confirm');
  assert.equal(ckOne.candidate.name, 'CK One');
  assert.equal(ckOne.candidate.brand, 'Calvin Klein');
});

test('recognizes popular nicknames and bottle/packaging clues', () => {
  const barrinha = matchPerfumeQuery('Uso aquele perfume da barrinha de ouro');
  assert.equal(barrinha.status, 'multiple_choices');
  assert.ok(barrinha.candidates.some((c) => c.name === '1 Million'));

  const sapatinhoRosa = matchPerfumeQuery('Gosto do sapatinho rosa da Carolina Herrera');
  assert.equal(sapatinhoRosa.status, 'single_confirm');
  assert.equal(sapatinhoRosa.candidate.name, 'Good Girl Blush');

  const gotaDourada = matchPerfumeQuery('é da Dior, frasco de gota dourada');
  assert.equal(gotaDourada.status, 'single_confirm');
  assert.equal(gotaDourada.candidate.name, "J'adore");
  assert.equal(gotaDourada.candidate.brand, 'Dior');

  const robozinho = matchPerfumeQuery('perfume do robozinho');
  assert.equal(robozinho.status, 'single_confirm');
  assert.equal(robozinho.candidate.name, 'Phantom');
  assert.equal(robozinho.candidate.brand, 'Paco Rabanne');
});

test('differentiates versions of the same fragrance line accurately', () => {
  // Base line asks which version
  const line212 = matchPerfumeQuery('Uso o 212');
  assert.equal(line212.status, 'multiple_choices');
  assert.equal(line212.reason, 'versions');
  assert.ok(line212.candidates.length >= 3);

  // Explicit version goes straight to single_confirm for that exact version
  const rose212 = matchPerfumeQuery('Uso o 212 VIP Rosé');
  assert.equal(rose212.status, 'single_confirm');
  assert.equal(rose212.candidate.name, '212 VIP Rosé');

  const malbecBlack = matchPerfumeQuery('Gosto do Malbec Black');
  assert.equal(malbecBlack.status, 'single_confirm');
  assert.equal(malbecBlack.candidate.name, 'Malbec Black');
  assert.equal(formatPerfumeDisplay(malbecBlack.candidate), 'Malbec Black, de O Boticário');

  const essencialOud = matchPerfumeQuery('Uso o Essencial Oud');
  assert.equal(essencialOud.status, 'single_confirm');
  assert.equal(essencialOud.candidate.name, 'Essencial Oud');
  assert.equal(essencialOud.candidate.brand, 'Natura');

  const lightBlueBase = matchPerfumeQuery('Uso o Light Blue e gosto de frescos');
  assert.equal(lightBlueBase.status, 'multiple_choices');
  assert.equal(lightBlueBase.reason, 'versions');

  const lightBlueIntense = matchPerfumeQuery('Uso o Light Blue Intense');
  assert.equal(lightBlueIntense.status, 'single_confirm');
  assert.equal(lightBlueIntense.candidate.name, 'Light Blue Eau Intense');
});

test('never guesses unknown or invented perfume names and rejects generic conversation phrases', () => {
  assert.equal(matchPerfumeQuery('Uso o Xyzblabla').status, 'unknown');
  assert.equal(matchPerfumeQuery('Perfume Inventado 999').status, 'unknown');
  assert.equal(matchPerfumeQuery('Gosto de cítrico e fresco').status, 'unknown');
  assert.equal(matchPerfumeQuery('Gosto de flor').status, 'unknown');
  assert.equal(matchPerfumeQuery('Quero um perfume poderoso').status, 'unknown');
  assert.equal(matchPerfumeQuery('Para o dia a dia e trabalho').status, 'unknown');
  assert.equal(matchPerfumeQuery('É para minha mãe').status, 'unknown');
  assert.equal(matchPerfumeQuery('Prefiro suave e discreto').status, 'unknown');
});
