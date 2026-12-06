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

// Dono (06/12, 17h19): "tem que cercar tudo" — código, nome, nome com várias versões, resposta de versão,
// só a marca, pergunta sem perfume. Produtos com os nomes/marcas reais do site (conferidos em /api/catalog).
const real = (code: string, insp: string, brand: string, gender: string, family: string, top: string[], base: string[]) =>
  ({
    ...mk(code, family, top, base), inspirationName: insp, name: insp, referenceBrand: brand,
    genderProfile: gender, genderLabel: gender === 'masculino' ? 'Masculino' : 'Feminino',
  }) as unknown as CatalogProduct;
const SITE = [
  real('ABF056', 'GOOD GIRL', 'Carolina Herrera', 'feminino', 'Oriental Floral', ['Amêndoa', 'Café'], ['Fava Tonka', 'Cacau']),
  real('ABF015', 'Good Girl Légère', 'Carolina Herrera', 'feminino', 'Floral', ['Bergamota'], ['Almíscar']),
  real('ABM016', 'Bad boy', 'Carolina Herrera', 'masculino', 'Oriental Especiado', ['Pimenta'], ['Cacau', 'Fava Tonka']),
  real('ABM019', '212 Men', 'Carolina Herrera', 'masculino', 'Floral Amadeirado', ['Lavanda'], ['Sândalo']),
  real('ABF063', 'La Belle', 'Jean Paul Gaultier', 'feminino', 'Oriental Baunilha', ['Pera'], ['Baunilha']),
  real('ABM060', 'Light Blue Pour Homme', 'Dolce & Gabbana', 'masculino', 'Cítrico Aromático', ['Toranja'], ['Almíscar']),
];
const pista = (m: string, hist: { sender: 'visitor' | 'ab'; text: string }[] = []) =>
  buildPerfumeHintContext(m, 'welcome', null, SITE, [], hist).summary;

test('cercar tudo: código, nome único e nome com várias versões → pista do perfume específico', () => {
  for (const m of ['como é a fixação do ABM016?', 'qual a fixação do bad boy?', 'quanto tempo dura o light blue?', 'fixação do La Belle']) {
    const h = pista(m);
    assert.match(h, /Pista de fixação — perfume específico/, m);
    assert.match(h, /SIGA OBRIGATORIAMENTE este modelo/, m);
  }
  const versoes = pista('como é a fixação do good girl?');
  assert.match(versoes, /Pista de fixação — perfume específico/);
  assert.match(versoes, /ABF056/);
  assert.match(versoes, /ABF015/);
  assert.match(versoes, /se não der para saber qual, pergunte/);
});

test('cercar tudo: só a marca → lista os perfumes da marca e pergunta qual, sem horas', () => {
  for (const m of ['qual a fixação do perfume da Carolina Herrera?', 'quanto dura o perfume da herrera?', 'fixação dos perfumes Jean Paul Gaultier']) {
    const h = pista(m);
    assert.match(h, /Pista de fixação — só a marca/, m);
    assert.match(h, /pergunte, de forma curta, qual desses perfumes/, m);
    assert.doesNotMatch(h, /Pista de fixação — perfume específico/, m);
    assert.doesNotMatch(h, /Pista de fixação — explicação geral/, m);
  }
  const ch = pista('qual a fixação do perfume da Carolina Herrera?');
  for (const code of ['ABF056', 'ABF015', 'ABM016', 'ABM019']) assert.match(ch, new RegExp(code));
  assert.doesNotMatch(ch, /ABF063|ABM060/);
});

test('cercar tudo: resposta de versão depois da lista da marca → perfume específico', () => {
  const hist = [
    { sender: 'visitor' as const, text: 'qual a fixação do perfume da Carolina Herrera?' },
    { sender: 'ab' as const, text: 'Temos vários da Carolina Herrera, como o ABF056 — GOOD GIRL, o ABM016 — Bad boy e o ABM019 — 212 Men. De qual você quer saber a fixação?' },
  ];
  const h = pista('o bad boy', hist);
  assert.match(h, /Pista de fixação — perfume específico/);
  assert.match(h, /ABM016/);
});

test('cercar tudo: sem perfume e sem marca → explicação geral (faixa da loja), que termina perguntando qual perfume', () => {
  const h = pista('qual a fixação dos perfumes de vocês?');
  assert.match(h, /Pista de fixação — explicação geral/);
  assert.match(h, /Nossos perfumes costumam ter fixação de 4 a 12 horas ou mais/);
  assert.match(h, /se há algum perfume do nosso catálogo/);
});
