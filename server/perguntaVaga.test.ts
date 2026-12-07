import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { cardsFromReply } from '../src/domain/replyCards.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import {
  VAGUE_QUESTION_SIGNATURE,
  buildVagueClarificationText,
  detectVagueAttributeQuestion,
  resolveVagueClarificationAnswer,
} from './vagueFollowUp.ts';

// Conversa real do dono (05/12, 22h46, celular): "3 perfumes masculinos com boa fixação" → 3 cards;
// depois "Como é a fixação" → a IA repetiu a frase de fechamento e mostrou cards de novo.
// Regra do dono: depois dos cards, pergunta VAGA não pode ser adivinhada. Só é sobre os perfumes
// mostrados se a frase deixar claro. Vaga → pergunta: das opções mostradas ou em geral?

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: r.availabilityStatus === 'disponivel' ? 'Disponível' : 'Indisponível', intensity: r.intensity,
  inspirationName: r.inspirationName, volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '',
  description: '', subtitle: r.familyLabel, family: 'oriental', genderLabel: r.genderProfile,
})) as unknown as CatalogProduct[];
const SNAPSHOT = {
  products: PRODUCTS,
  availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: PRODUCTS.filter((p) => p.availabilityStatus !== 'disponivel'),
  fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;

const SHOWN = ['ABM083', 'ABM044', 'ABU026'];
const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const HISTORY = [v('quero 3 perfumes masculinos com boa fixação'), ab('Separei 3 opções que combinam com o que você procura: ABM083, ABM044 e ABU026.')];
const req = (message: string, history = HISTORY, lastRecommendedIds = SHOWN) =>
  ({ message, history, profile: createEmptyProfile(), lastRecommendedIds });

test('conversa do dono: "Como é a fixação" logo depois dos cards é vaga → pergunta', () => {
  const found = detectVagueAttributeQuestion(req('Como é a fixação'), SNAPSHOT);
  assert.ok(found);
  const text = buildVagueClarificationText(found!.topic, SHOWN.length);
  assert.match(text, /fixação/);
  assert.match(text, /3 opções que te mostrei/);
  assert.match(text, /em geral/);
  assert.doesNotMatch(text, /AB[MFU]\d/, 'sem códigos na pergunta (senão a tela mostra os cards de novo)');
});

test('outras formas vagas também perguntam (duração, projeção, rastro, intensidade)', () => {
  for (const m of ['quanto tempo dura?', 'e a duração?', 'e a projeção?', 'tem rastro?', 'qual a intensidade?', 'fixa bem?']) {
    assert.ok(detectVagueAttributeQuestion(req(m), SNAPSHOT), m);
  }
});

test('não pergunta quando a frase deixa claro (deles, desses 3, código, nome do perfume, em geral)', () => {
  for (const m of [
    'como é a fixação deles?',
    'desses 3, qual dura mais?',
    'como é a fixação das opções que você mostrou?',
    'e a fixação do ABM083?',
    'como é a fixação dos perfumes em geral?',
    'quero perfume masculino com boa fixação',
  ]) {
    assert.equal(detectVagueAttributeQuestion(req(m), SNAPSHOT), null, m);
  }
});

test('não pergunta se não houve cards antes', () => {
  assert.equal(detectVagueAttributeQuestion(req('Como é a fixação', [], []), SNAPSHOT), null);
});

const AFTER = [...HISTORY, v('Como é a fixação'), ab(buildVagueClarificationText('a fixação', 3))];

test('resposta "dessas"/"das 3"/"sim" → pergunta sobre a fixação dos perfumes mostrados', () => {
  for (const m of ['dessas', 'das 3', 'sim', 'das opções que você mostrou', 'desses perfumes', 'delas']) {
    const r = resolveVagueClarificationAnswer(req(m, AFTER));
    assert.equal(r?.scope, 'shown', m);
    assert.match(r!.message, /fixação/);
    for (const code of SHOWN) assert.match(r!.message, new RegExp(code), m);
  }
});

test('resposta "em geral"/"geral"/"dos perfumes de vocês" → explicação geral da fixação', () => {
  for (const m of ['em geral', 'geral', 'dos perfumes de vocês em geral', 'no geral', 'de todos os perfumes']) {
    const r = resolveVagueClarificationAnswer(req(m, AFTER));
    assert.equal(r?.scope, 'general', m);
    assert.match(r!.message, /fixação dos perfumes em geral/);
  }
});

test('resposta que não é nem uma coisa nem outra → segue normal (sem reescrever)', () => {
  assert.equal(resolveVagueClarificationAnswer(req('quero perfume feminino doce', AFTER)), null);
});

const ask = (message: string, history = HISTORY, callModel?: (m: string, s: string, c: unknown) => Promise<string>) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(
    { message, history, profile: createEmptyProfile(), lastRecommendedIds: SHOWN },
    SNAPSHOT,
    { callModel: (callModel ?? (async () => { throw new Error('a IA não deveria ser chamada'); })) as never }
  );
};

test('fluxo completo: a pergunta de esclarecimento sai sem IA e sem cards', async () => {
  const r = await ask('Como é a fixação');
  assert.equal(r.model, 'backend-vague-clarification');
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.suppressCodeCards, true);
  assert.match(r.replyText, VAGUE_QUESTION_SIGNATURE);
});

test('fluxo completo: "dessas" → a IA recebe a pergunta com os 3 códigos e a resposta não repete cards', async () => {
  const seen: string[] = [];
  const r = await ask('dessas', AFTER, async (_m, _s, contents) => {
    seen.push(JSON.stringify(contents));
    return JSON.stringify({ replyText: 'O ABM083 dura de 6 a 8 horas; o ABM044 de 5 a 7; o ABU026 de 4 a 6.', recommendedSlotIds: ['ABM083', 'ABM044', 'ABU026'], awaitingPerfumeConfirmation: false });
  });
  assert.ok(seen.some((c) => /ABM083/.test(c) && /ABM044/.test(c) && /ABU026/.test(c) && /fixação/.test(c)));
  assert.equal(r.recommendations.length, 0, 'não mostra os cards de novo');
  assert.equal(r.suppressCodeCards, true);
});

test('fluxo completo: "em geral" → a IA recebe a pergunta geral; sem cards', async () => {
  const seen: string[] = [];
  const r = await ask('em geral', AFTER, async (_m, _s, contents) => {
    seen.push(JSON.stringify(contents));
    return JSON.stringify({ replyText: 'A fixação depende da pele, do clima e das notas.', recommendedSlotIds: ['ABM083'], awaitingPerfumeConfirmation: false });
  });
  assert.ok(seen.some((c) => /fixação dos perfumes em geral/.test(c)));
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.suppressCodeCards, true);
});

test('tela: com suppressCodeCards não monta cards pelos códigos do texto; sem ele, continua igual', () => {
  const reply = { replyText: 'O ABM083 dura bem.', recommendations: [] } as never;
  assert.equal(cardsFromReply({ ...(reply as object), suppressCodeCards: true } as never, PRODUCTS), undefined);
  assert.deepEqual(cardsFromReply(reply, PRODUCTS)?.map((p) => p.code), ['ABM083']);
});

test('fluxo completo: se a IA estiver fora do ar na resposta "dessas", avisa com educação (sem frase de recomendação)', async () => {
  const r = await ask('dessas', AFTER, async () => { throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 }); });
  assert.equal(r.recommendations.length, 0);
  assert.doesNotMatch(r.replyText, /Separei|opções que combinam/);
  assert.equal(r.suppressCodeCards, true);
});

test('"Mais doce com fixação" depois dos cards é pedido (fixação desejada), não pergunta vaga (dono, 06/12 22h56)', () => {
  for (const m of ['Mais doce com fixação', 'algo com boa fixação', 'um que dure mais']) {
    assert.equal(detectVagueAttributeQuestion(req(m), SNAPSHOT), null, m);
  }
  assert.ok(detectVagueAttributeQuestion(req('Como é a fixação'), SNAPSHOT), 'pergunta vaga de verdade continua');
});
