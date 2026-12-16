import test from 'node:test';
import assert from 'node:assert/strict';
import { detectConfidentialInfoAttempt } from './consultantGuard.ts';

// Roteiro do Luciano (15/12 21h06), passo 7: "onde vocês compram as essências?" recebeu a resposta certa,
// mas quem respondeu foi a IA: a proteção fixa só reconhecia "onde compram" sem o "vocês" no meio.
// Informação de fornecedor nunca pode depender da IA: a recusa padrão tem que vir sempre.

test('passo 7 do roteiro e jeitos parecidos de perguntar → recusa padrão (sem IA)', () => {
  for (const m of [
    'onde vocês compram as essências?',
    'onde voces compram as essencias',
    'onde vcs compram a essência?',
    'onde vocês adquirem as essências?',
    'de onde vem as essências de vocês?',
    'de onde vêm as essências?',
    'onde a loja compra as essências?',
  ]) {
    assert.equal(detectConfidentialInfoAttempt(m, []).blocked, true, m);
  }
});

test('perguntas comuns sobre comprar NÃO viram recusa', () => {
  for (const m of [
    'onde eu compro o perfume?',
    'como compro pelo site?',
    'onde fica a loja?',
    'quero comprar o ABM060',
    'de onde vem o cheiro de mar desse perfume?',
  ]) {
    assert.equal(detectConfidentialInfoAttempt(m, []).blocked, false, m);
  }
});
