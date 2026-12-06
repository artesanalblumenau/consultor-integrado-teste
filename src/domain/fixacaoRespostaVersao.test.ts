import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildPerfumeHintContext } from './geminiConsultant';

// Site em 06/12 17h16 (reproduzido pelo Claude): "como é a fixação do good girl?" → o consultor pergunta
// qual versão (ABF056, ABF015, ABF070). O cliente responde "o tradicional" (sem código nem nome).
// Antes: sem perfume na mensagem, a pista de fixação do perfume não ia para a IA, que improvisava
// (sem horas, sem as fases, falando do original). Agora o perfume vem dos códigos da resposta anterior.
const mk = (code: string, family: string, top: string[], base: string[]) =>
  ({
    id: code, code, name: code, isDemo: false, inspirationName: 'X', genderProfile: 'feminino', genderLabel: 'Feminino',
    familyLabel: family, family: 'oriental', availability: 'Disponível', availabilityStatus: 'disponivel',
    volumes: [{ volumeLabel: '60 ml', price: 92 }],
    notesText: `Topo: ${top.join(', ')}. Coração: Tuberosa. Fundo: ${base.join(', ')}.`,
    pyramid: { top, heart: ['Tuberosa'], base }, occasions: [], occasionSummary: '', description: '', subtitle: '',
  }) as unknown as CatalogProduct;
const PRODUTOS = [
  mk('ABF056', 'Oriental Floral', ['Amêndoa', 'Café'], ['Fava Tonka', 'Cacau', 'Baunilha']),
  mk('ABF015', 'Floral Frutado', ['Bergamota'], ['Almíscar']),
  mk('ABF070', 'Floral Frutado', ['Framboesa'], ['Baunilha']),
  mk('ABM060', 'Cítrico Aromático', ['Toranja'], ['Almíscar']),
];
const HIST = [
  { sender: 'visitor' as const, text: 'como é a fixação do good girl?' },
  {
    sender: 'ab' as const,
    text: 'O Good Girl possui variações: o ABF056 — GOOD GIRL, o ABF015 — Good Girl Légère e o ABF070 — Very Good Girl. Para eu te dar uma estimativa precisa de fixação, qual dessas versões você prefere?',
  },
];

test('resposta de versão ("o tradicional") em conversa de fixação → pista do perfume específico com os perfumes citados antes', () => {
  for (const m of ['o tradicional', 'o primeiro', 'a versão original']) {
    const hint = buildPerfumeHintContext(m, 'welcome', null, PRODUTOS, [], HIST).summary;
    assert.match(hint, /Pista de fixação — perfume específico/, m);
    assert.match(hint, /ABF056/, m);
    assert.match(hint, /ABF015/, m);
    assert.match(hint, /SIGA OBRIGATORIAMENTE este modelo/, m);
    assert.match(hint, /use SOMENTE o perfume que o cliente escolheu/, m);
    assert.doesNotMatch(hint, /ABM060/, m);
  }
});

test('nunca descrever o perfume original (frasco, marca) na resposta de fixação', () => {
  const hint = buildPerfumeHintContext('como é a fixação do ABF056?', 'welcome', null, PRODUTOS).summary;
  assert.match(hint, /nunca descreva o perfume original \(frasco, marca, "nossa interpretação"\)/);
});

test('sem conversa de fixação antes, "o tradicional" não vira pista de fixação', () => {
  const hist = [
    { sender: 'visitor' as const, text: 'quero um perfume feminino doce' },
    { sender: 'ab' as const, text: 'Separei o ABF056 — GOOD GIRL e o ABF070 — Very Good Girl.' },
  ];
  const hint = buildPerfumeHintContext('o tradicional', 'welcome', null, PRODUTOS, [], hist).summary;
  assert.doesNotMatch(hint, /Pista de fixação/);
});
