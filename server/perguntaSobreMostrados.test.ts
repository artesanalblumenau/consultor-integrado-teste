import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { cardsFromReply } from '../src/domain/replyCards.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { VAGUE_QUESTION_SIGNATURE, buildVagueClarificationText, resolveUnclearVagueAnswer, resolveVagueClarificationAnswer } from './vagueFollowUp.ts';

// Conversa real do dono (08/12, 10h11, telas): "quero perfume citrico" → "Masculinos" → cards
// ABM085, ABM060, ABU011 → "e qual a fixação" → "das 3 opções que te mostrei ou em geral?" →
// "exato de cada um deles" → a IA falou da fixação de OUTROS 3 (ABM039, ABM028, ABU028) e a tela
// mostrou esses cards. Regra do dono: pergunta sobre os perfumes de cima é sobre ELES; se o
// consultor não entender, pergunta de novo — nunca mostra perfumes que não têm nada a ver.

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

const SHOWN = ['ABM085', 'ABM060', 'ABU011'];
const OTHERS = ['ABM039', 'ABM028', 'ABU028'];
const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const CARDS = [
  v('quero perfume citrico'),
  ab('Para eu acertar nas opções: você prefere perfumes masculinos, femininos ou unissex? Se preferir, posso deixar em aberto e mostrar de tudo um pouco.'),
  v('Masculinos'),
  ab('Separei opções cítricas e aromáticas para você: uma fragrância sofisticada, uma refrescante e uma unissex clássica.'),
];
const AFTER_VAGUE = [...CARDS, v('e qual a fixação'), ab(buildVagueClarificationText('a fixação', 3))];

// Resposta errada que a IA deu de verdade (resumida): fixação de outros 3 perfumes.
const WRONG_AI = JSON.stringify({
  replyText: 'Como a fixação varia conforme a pele, cada um dos perfumes que selecionei possui um comportamento diferente. O ABM039 — INVICTUS tem fixação estimada de 6 a 8 horas. O ABM028 — L\'Dissey Pour Homme tem estimativa de 5 a 7 horas. Já o ABU028 — Rabab Blue possui fixação estimada de 6 a 9 horas.',
  recommendedSlotIds: OTHERS,
  awaitingPerfumeConfirmation: false,
});
const RIGHT_AI = JSON.stringify({
  // Com o nome junto do código, como a IA é instruída a escrever (desde 13/12 o servidor completa o nome que faltar).
  replyText: 'O ABM085 Imagination tem fixação estimada de 6 a 8 horas na pele. O ABM060 Light Blue Pour Homme tem fixação estimada de 5 a 7 horas. O ABU011 CK One tem fixação estimada de 4 a 6 horas. É estimativa, não regra.',
  recommendedSlotIds: SHOWN,
  awaitingPerfumeConfirmation: false,
});

const ask = (message: string, history: Array<{ sender: 'visitor' | 'ab'; text: string }>, callModel: (m: string, s: string, c: unknown) => Promise<string>) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(
    { message, history, profile: createEmptyProfile(), lastRecommendedIds: SHOWN },
    SNAPSHOT,
    { callModel: callModel as never }
  );
};

const codesIn = (text: string) => (text.match(/\bAB[MFU]\d{2,4}\b/g) ?? []).map((c) => c.toUpperCase());

test('conversa do dono: "exato de cada um deles" → a IA recebe os 3 perfumes da tela', async () => {
  const seen: string[] = [];
  const r = await ask('exato de cada um deles', AFTER_VAGUE, async (_m, _s, contents) => {
    seen.push(JSON.stringify(contents));
    return RIGHT_AI;
  });
  assert.ok(seen.some((c) => SHOWN.every((code) => c.includes(code))), 'a IA precisa saber quais perfumes estão na tela');
  assert.match(r.replyText, /ABM085/);
  assert.equal(r.recommendations.length, 0, 'não mostra cards de novo');
  assert.equal(r.suppressCodeCards, true);
});

test('conversa do dono: se a IA falar de OUTROS perfumes, o cliente nunca vê isso → pergunta de novo sobre os de cima', async () => {
  const r = await ask('exato de cada um deles', AFTER_VAGUE, async () => WRONG_AI);
  for (const code of OTHERS) assert.doesNotMatch(r.replyText, new RegExp(code), `não pode citar ${code}`);
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.suppressCodeCards, true, 'a tela não monta cards pelos códigos do texto');
  assert.equal(cardsFromReply(r, PRODUCTS), undefined, 'nenhum card na tela');
  assert.match(r.replyText, VAGUE_QUESTION_SIGNATURE, 'pergunta de novo: dos de cima ou em geral');
  for (const code of SHOWN) assert.match(r.replyText, new RegExp(code), 'a pergunta cita os perfumes de cima');
  assert.deepEqual(r.lastRecommendedIds, SHOWN, 'os perfumes da tela continuam os mesmos');
});

test('depois da nova pergunta, "sim" → fixação dos 3 de cima', async () => {
  const first = await ask('exato de cada um deles', AFTER_VAGUE, async () => WRONG_AI);
  const history = [...AFTER_VAGUE, v('exato de cada um deles'), ab(first.replyText)];
  const resolved = resolveVagueClarificationAnswer({ message: 'sim', history, profile: createEmptyProfile(), lastRecommendedIds: SHOWN });
  assert.equal(resolved?.scope, 'shown');
  for (const code of SHOWN) assert.match(resolved!.message, new RegExp(code));
  assert.match(resolved!.message, /fixação/);
});

test('jeitos diferentes de dizer "desses de cima" → a IA sempre recebe os 3 da tela; nunca outros', async () => {
  for (const m of [
    'exato de cada um deles',
    'de cada um deles',
    'exato',
    'cada um',
    'das que você me mostrou',
    'as que você me mostrou',
    'isso mesmo, os três',
    'as três',
    'estes',
    'quero saber desses aí',
    'a dos 3 perfumes',
    'sobre as opções',
    'pode ser desses que apareceram',
    // Fora de qualquer lista de palavras: a IA entende pelo contexto (recebe os 3 da tela).
    'aqueles lá',
    'me explica melhor',
  ]) {
    const seen: string[] = [];
    const r = await ask(m, AFTER_VAGUE, async (_m, _s, contents) => {
      seen.push(JSON.stringify(contents));
      return WRONG_AI;
    });
    assert.ok(seen.some((c) => SHOWN.every((code) => c.includes(code))), `${m}: a IA recebe os 3 da tela`);
    assert.ok(codesIn(r.replyText).every((code) => SHOWN.includes(code)), `${m}: nunca cita outros (${r.replyText})`);
    assert.equal(r.recommendations.length, 0, m);
    assert.equal(r.suppressCodeCards, true, m);
  }
});

test('pergunta clara logo depois dos cards ("qual a fixação deles?") → a IA recebe os 3; outros perfumes são barrados', async () => {
  for (const m of ['qual a fixação deles?', 'como é a fixação desses 3?', 'e a duração deles?', 'quanto tempo dura cada um deles?']) {
    const seen: string[] = [];
    const wrong = await ask(m, CARDS, async (_m, _s, contents) => {
      seen.push(JSON.stringify(contents));
      return WRONG_AI;
    });
    assert.ok(seen.some((c) => SHOWN.every((code) => c.includes(code))), `${m}: a IA recebe os 3 da tela`);
    assert.ok(codesIn(wrong.replyText).every((code) => SHOWN.includes(code)), `${m}: nunca cita outros`);
    assert.equal(cardsFromReply(wrong, PRODUCTS), undefined, `${m}: nenhum card novo`);

    const right = await ask(m, CARDS, async () => RIGHT_AI);
    assert.match(right.replyText, /ABM085.*ABM060.*ABU011/s, `${m}: resposta certa passa`);
    assert.equal(right.recommendations.length, 0, `${m}: não repete os cards`);
  }
});

test('resposta "em geral" continua explicação geral (sem perfumes, sem nova pergunta)', async () => {
  const r = await ask('em geral', AFTER_VAGUE, async () =>
    JSON.stringify({ replyText: 'A fixação depende da pele, do clima e das notas; na loja vai de 4 a 12 horas ou mais.', recommendedSlotIds: [], awaitingPerfumeConfirmation: false })
  );
  assert.match(r.replyText, /4 a 12 horas/);
  assert.equal(r.recommendations.length, 0);
});

test('depois da pergunta, um pedido NOVO não é sequestrado ("quero perfume feminino doce", preço por código)', async () => {
  assert.equal(resolveVagueClarificationAnswer({ message: 'quero perfume feminino doce', history: AFTER_VAGUE, profile: createEmptyProfile(), lastRecommendedIds: SHOWN }), null);
  const price = await ask('quanto custa o ABM060?', AFTER_VAGUE, async () => { throw new Error('a IA não deveria ser chamada'); });
  assert.equal(price.model, 'catalog-price-lookup');
  assert.match(price.replyText, /92/);
});

test('IA fora do ar na resposta "exato de cada um deles" → aviso educado, sem cards', async () => {
  const r = await ask('exato de cada um deles', AFTER_VAGUE, async () => { throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 }); });
  assert.equal(r.recommendations.length, 0);
  assert.doesNotMatch(r.replyText, /Separei|opções que combinam/);
  assert.equal(r.suppressCodeCards, true);
});

test('resposta "dessas" com a explicação certa da IA: o cliente vê a explicação (não "Separei 3 opções...")', async () => {
  const r = await ask('dessas', AFTER_VAGUE, async () => RIGHT_AI);
  assert.match(r.replyText, /ABM085 Imagination tem fixação estimada de 6 a 8 horas/);
  assert.doesNotMatch(r.replyText, /Separei/);
  assert.equal(r.recommendations.length, 0);
});

test('"quero outras opções" depois da pergunta é pedido novo, não resposta sobre os de cima', () => {
  const r = resolveVagueClarificationAnswer({ message: 'quero outras opções', history: AFTER_VAGUE, profile: createEmptyProfile(), lastRecommendedIds: SHOWN });
  assert.equal(r, null);
});

test('nome de outro perfume depois da pergunta ("e o sauvage?") não vira pergunta sobre os de cima', () => {
  const sauvage = rows.find((r) => /sauvage/i.test(r.inspirationName ?? ''));
  assert.ok(sauvage, 'fixture tem o Sauvage');
  assert.equal(resolveUnclearVagueAnswer({ message: 'e o sauvage?', history: AFTER_VAGUE, profile: createEmptyProfile(), lastRecommendedIds: SHOWN }, SNAPSHOT), null);
});

test('IA fora do ar na resposta "em geral" (conversa com gênero): aviso educado, nunca "quer continuar com masculinos?" (site, 08/12 11h)', async () => {
  const r = await ask('em geral', AFTER_VAGUE, async () => { throw Object.assign(new Error('503 UNAVAILABLE'), { status: 503 }); });
  assert.notEqual(r.model, 'backend-gender-reconfirmation');
  assert.doesNotMatch(r.replyText, /continuar com perfumes/);
  assert.match(r.replyText, /Não consegui buscar essa informação agora/);
  assert.equal(r.recommendations.length, 0);
  assert.equal(r.suppressCodeCards, true);
});
