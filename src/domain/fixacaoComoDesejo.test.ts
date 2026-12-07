import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildPerfumeHintContext, isFixationAsDesire } from './geminiConsultant';

// Teste do dono no celular (06/12, 22h56): "Queria perfume masculino" → o consultor perguntou o estilo;
// "Mais doce com fixação" → veio a explicação geral de fixação (4 a 12 h), sem perfumes.
// "fixação" ali é QUALIDADE DESEJADA (pedido de perfume), não pergunta sobre fixação.
const P = [{
  id: 'ABM083', code: 'ABM083', name: 'Althair', inspirationName: 'Althair', isDemo: false, genderProfile: 'masculino',
  genderLabel: 'Masculino', familyLabel: 'Oriental Baunilha', availability: 'Disponível', availabilityStatus: 'disponivel',
  volumes: [{ volumeLabel: '60 ml', price: 92 }], notesText: 'Topo: Canela. Fundo: Baunilha.',
  pyramid: { top: ['Canela'], heart: [], base: ['Baunilha'] }, occasions: [], occasionSummary: '', description: '', subtitle: '',
}] as unknown as CatalogProduct[];
const HIST = [
  { sender: 'visitor' as const, text: 'Queria perfume masculino' },
  { sender: 'ab' as const, text: 'Entendido, você busca uma fragrância masculina. Você prefere aromas mais marcantes e intensos, ou algo mais fresco e leve para o dia a dia?' },
];

test('fixação como qualidade desejada → pedido de perfume, sem pista de fixação', () => {
  for (const m of ['Mais doce com fixação', 'doce com boa fixação', 'quero um que fixe mais', 'algo que dure bastante', 'marcante e com longa duração', 'um amadeirado com ótima fixação', 'que tenha boa projeção']) {
    assert.equal(isFixationAsDesire(m), true, m);
    const hint = buildPerfumeHintContext(m, 'welcome', null, P, [], HIST).summary;
    assert.doesNotMatch(hint, /Pista de fixação/, m);
  }
});

test('pergunta de verdade sobre fixação continua como pergunta', () => {
  for (const m of ['como é a fixação do ABM083?', 'quanto tempo dura?', 'o althair fixa bem?', 'qual a fixação dos perfumes de vocês?', 'tem boa fixação?']) {
    assert.equal(isFixationAsDesire(m), false, m);
  }
  assert.match(buildPerfumeHintContext('como é a fixação do ABM083?', 'welcome', null, P).summary, /Pista de fixação — perfume específico/);
  assert.match(buildPerfumeHintContext('qual a fixação dos perfumes de vocês?', 'welcome', null, P).summary, /Pista de fixação — explicação geral/);
});
