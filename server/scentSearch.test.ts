import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { GENDER_CLARIFICATION_TEXT } from './genderClarification.ts';
import { SCENT_FRESH_OFFER_SIGNATURE } from './scentSearch.ts';

// Fotografia dos 195 perfumes reais da planilha (04/12/2026).
type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: r.availabilityStatus === 'disponivel' ? 'Disponível' : 'Indisponível', intensity: r.intensity,
  inspirationName: r.inspirationName, volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '',
  description: '', subtitle: r.familyLabel, family: 'oriental',
})) as unknown as CatalogProduct[];
const SNAPSHOT = {
  products: PRODUCTS,
  availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: [], fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;

// A IA não pode ser chamada na busca por cheiro: quem decide é a planilha.
const semIA = { callModel: async () => { throw new Error('a IA não deveria ser chamada'); } };
const pedir = (message: string, history: { sender: 'visitor' | 'ab'; text: string }[] = [], lastRecommendedIds: string[] = []) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply({ message, history, profile: createEmptyProfile(), lastRecommendedIds }, SNAPSHOT, semIA);
};
const codes = (r: { recommendations: CatalogProduct[] }) => r.recommendations.map((p) => p.code);
const generos = (r: { recommendations: CatalogProduct[] }) => r.recommendations.map((p) => p.genderProfile);
const AQUATICOS = new Set(['ABM068', 'ABM028', 'ABM081', 'ABM049', 'ABM001', 'ABM039', 'ABF087', 'ABF030']);

test('oceano + masculino: só perfumes com cheiro de mar, família Aquática primeiro, e avisa que não há unissex', async () => {
  const r = await pedir('quero perfume masculino com notas de oceano');
  assert.equal(r.model, 'backend-busca-cheiro');
  assert.deepEqual(codes(r), ['ABM068', 'ABM028', 'ABM081']);
  assert.match(r.replyText, /ABM068 e ABM028 são da família Amadeirado Aquático/);
  assert.match(r.replyText, /ABM081 é de outra família \(Amadeirado Especiado\), mas tem notas oceânicas\./);
  assert.match(r.replyText, /Não temos opção unissex com cheiro de mar/);
  assert.doesNotMatch(r.replyText, /\*\*/);
});

test('a conversa do teste de carga: "notas de oceano" → pergunta o gênero → "masculino" → nunca o ABM056 (sem cheiro de mar)', async () => {
  const primeira = await pedir('quero perfume com notas de oceano');
  assert.equal(primeira.model, 'backend-gender-clarification');
  const r = await pedir('masculino', [{ sender: 'visitor', text: 'quero perfume com notas de oceano' }, { sender: 'ab', text: GENDER_CLARIFICATION_TEXT }]);
  assert.equal(r.model, 'backend-busca-cheiro');
  assert.ok(!codes(r).includes('ABM056'));
  for (const c of codes(r)) assert.ok(AQUATICOS.has(c!), c ?? undefined);
});

test('oceano + feminino: família Aquática (ABF087) e depois notas (ABF030, Jasmim Aquático e Sal); sem completar com outros', async () => {
  const r = await pedir('quero perfume feminino com cheiro de mar');
  assert.deepEqual(codes(r), ['ABF087', 'ABF030']);
  assert.match(r.replyText, /ABF087 é da família Floral Aquático/);
  assert.match(r.replyText, /ABF030 é de outra família \(Oriental Floral\), mas tem jasmim aquático e sal entre as notas/);
});

test('oceano + unissex: não existe → sem cards, diz que não temos, conta onde tem e oferece frescos', async () => {
  const r = await pedir('quero perfume unissex com notas de oceano');
  assert.equal(r.recommendations.length, 0);
  assert.match(r.replyText, /Não temos nenhum perfume unissex com cheiro de mar, nem na família nem nas notas/);
  assert.match(r.replyText, /Temos com cheiro de mar na linha masculina e feminina/);
  assert.ok(r.replyText.includes(SCENT_FRESH_OFFER_SIGNATURE));
});

test('depois da oferta, "sim" → opções unissex frescas (cítricas/aromáticas), 3 unissex', async () => {
  const r1 = await pedir('quero perfume unissex com notas de oceano');
  const r = await pedir('sim', [{ sender: 'visitor', text: 'quero perfume unissex com notas de oceano' }, { sender: 'ab', text: r1.replyText }]);
  assert.equal(r.model, 'backend-busca-cheiro');
  assert.deepEqual(generos(r), ['compartilhavel', 'compartilhavel', 'compartilhavel']);
  for (const p of r.recommendations) assert.match(p.familyLabel!, /c[ií]tric|arom[aá]tic/i, p.familyLabel);
});

test('gênero em aberto + oceano: um de cada gênero que tem (feminino e masculino), sem inventar unissex', async () => {
  const r = await pedir('em aberto', [{ sender: 'visitor', text: 'quero perfume com notas de oceano' }, { sender: 'ab', text: GENDER_CLARIFICATION_TEXT }]);
  assert.equal(r.model, 'backend-busca-cheiro');
  for (const c of codes(r)) assert.ok(AQUATICOS.has(c!), c ?? undefined);
  assert.ok(generos(r).includes('feminino') && generos(r).includes('masculino'));
});

test('nota que existe nos 3 gêneros (baunilha) → 2 femininos + 1 unissex, todos com baunilha, família primeiro', async () => {
  const r = await pedir('quero perfume feminino com notas de baunilha');
  assert.deepEqual(generos(r), ['feminino', 'feminino', 'compartilhavel']);
  for (const p of r.recommendations) {
    const temBaunilha = /baunilha/i.test(p.familyLabel!) || [...p.pyramid!.top, ...p.pyramid!.heart, ...p.pyramid!.base].some((n) => /baunilha/i.test(n));
    assert.ok(temBaunilha, p.code ?? undefined);
  }
  assert.match(r.replyText, /da família Oriental Baunilha/i);
});

test('erro de digitação na nota ("baunila") ainda encontra baunilha', async () => {
  const r = await pedir('quero perfume masculino com notas de baunila');
  assert.equal(r.model, 'backend-busca-cheiro');
  assert.match(r.replyText, /notas de baunilha/);
});

test('não repete o que o cliente já viu; quando acabam, diz que já mostrou todos', async () => {
  const r = await pedir('quero perfume feminino com cheiro de mar', [], ['ABF087', 'ABF030']);
  assert.equal(r.recommendations.length, 0);
  assert.match(r.replyText, /Já te mostrei todas as opções feminino com cheiro de mar/);
});

test('palavra que não é nota da planilha ("cheiro de limpo") → não inventa "não temos": segue o fluxo normal', async () => {
  resetFallbackDailyQuotaCooldown();
  let chamouIA = false;
  await generateABConsultantReply(
    { message: 'quero perfume masculino com cheiro de limpo', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: async () => { chamouIA = true; return JSON.stringify({ replyText: 'ok', recommendedSlotIds: [], awaitingPerfumeConfirmation: false }); } }
  );
  assert.equal(chamouIA, true);
});

test('pedido por família sem "notas de"/"cheiro de" (ex.: "quero perfume cítrico feminino") continua como hoje', async () => {
  resetFallbackDailyQuotaCooldown();
  let chamouIA = false;
  await generateABConsultantReply(
    { message: 'quero perfume cítrico feminino', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { callModel: async () => { chamouIA = true; return JSON.stringify({ replyText: 'ok', recommendedSlotIds: [], awaitingPerfumeConfirmation: false }); } }
  );
  assert.equal(chamouIA, true);
});

test('"baunilha salgada" e "milho salgado" não contam como cheiro de mar', async () => {
  const r = await pedir('quero perfume feminino com notas de oceano');
  assert.ok(!codes(r).includes('ABF028') && !codes(r).includes('ABF029'));
});

test('"cheiro de rosas" → só rosas de verdade (não tuberosa, pimenta rosa nem pau-rosa)', async () => {
  const r = await pedir('quero perfume feminino com cheiro de rosas');
  assert.equal(r.model, 'backend-busca-cheiro');
  for (const p of r.recommendations) {
    const notas = [...p.pyramid!.top, ...p.pyramid!.heart, ...p.pyramid!.base];
    assert.ok(notas.some((n) => /^rosa(\s|$)/i.test(n.trim())), `${p.code}: ${notas.join(', ')}`);
  }
});

test('"oud" encontra a nota "Agarwood (Oud)"', async () => {
  const r = await pedir('tem perfume masculino com oud?');
  assert.equal(r.model, 'backend-busca-cheiro');
  assert.ok(r.recommendations.length > 0);
});

test('frases comuns que NÃO são busca por nota continuam no fluxo normal (a busca por cheiro não entra)', async () => {
  for (const frase of ['quero perfume doce masculino', 'quero perfume com boa fixação', 'perfume com cheiro de limpo', 'quero um perfume parecido com o Sauvage masculino', 'perfume para ir à praia masculino', 'quero um perfume floral feminino', 'quanto custa o ABM060?']) {
    resetFallbackDailyQuotaCooldown();
    const r = await generateABConsultantReply(
      { message: frase, history: [], profile: createEmptyProfile() },
      SNAPSHOT,
      { callModel: async () => JSON.stringify({ replyText: 'ok', recommendedSlotIds: [], awaitingPerfumeConfirmation: false }) }
    ).catch(() => ({ model: 'erro' }));
    assert.notEqual(r.model, 'backend-busca-cheiro', frase);
  }
});

test('com perfume de referência ou código no pedido, a busca por cheiro não entra (fluxo próprio)', async () => {
  for (const frase of ['quero algo parecido com o Sauvage masculino com bergamota', 'o ABM060 tem notas de baunilha?']) {
    resetFallbackDailyQuotaCooldown();
    const r = await generateABConsultantReply(
      { message: frase, history: [], profile: createEmptyProfile() },
      SNAPSHOT,
      { callModel: async () => JSON.stringify({ replyText: 'ok', recommendedSlotIds: [], awaitingPerfumeConfirmation: false }) }
    ).catch(() => ({ model: 'erro' }));
    assert.notEqual(r.model, 'backend-busca-cheiro', frase);
  }
});

test('sem família do cheiro (oud): diz que não tem família, mas encontrou nas notas', async () => {
  const r = await pedir('tem perfume masculino com oud?');
  assert.match(r.replyText, /^Não temos uma família olfativa de oud, mas encontrei oud nas notas de \d opç/);
});

test('oferta de frescos sem palavras repetidas', async () => {
  const r = await pedir('quero perfume unissex com notas de oceano');
  assert.match(r.replyText, /Quer que eu mostre opções frescas unissex, como cítricos ou aromáticos\?$/);
});

test('nota aprovada pelo dono no grupo Mar (aba "Notas") passa a contar como cheiro de mar', async () => {
  resetFallbackDailyQuotaCooldown();
  const r = await generateABConsultantReply(
    { message: 'quero perfume unissex com notas de oceano', history: [], profile: createEmptyProfile() },
    SNAPSHOT,
    { ...semIA, approvedSeaNotes: ['Zimbro'] }
  );
  assert.deepEqual(codes(r), ['ABU012']);
  assert.match(r.replyText, /encontrei cheiro de mar nas notas de 1 opção\. ABU012, da família .*, tem zimbro entre as notas/);
});

test('nota NÃO aprovada continua fora do cheiro de mar (sem a aba, nada muda)', async () => {
  const r = await pedir('quero perfume unissex com notas de oceano');
  assert.equal(r.recommendations.length, 0);
});

test('a resposta da busca por cheiro diz quais notas destacar em cada card', async () => {
  const r = await pedir('quero perfume feminino com cheiro de mar');
  assert.deepEqual(r.highlightedNotes?.ABF030, ['Jasmim Aquático', 'Sal']);
  const b = await pedir('quero perfume feminino com notas de baunilha');
  for (const p of b.recommendations) {
    const notas = [...p.pyramid!.top, ...p.pyramid!.heart, ...p.pyramid!.base];
    for (const n of b.highlightedNotes?.[p.id] ?? []) assert.ok(notas.includes(n), `${p.code}: ${n}`);
  }
});

test('Calone é nota de mar: no ABM028 ela aparece destacada na busca de mar (auditoria 17/12, pedido do Luciano)', async () => {
  const r = await pedir('quero perfume masculino com notas de oceano');
  assert.ok(codes(r).includes('ABM028'));
  assert.ok((r.highlightedNotes?.ABM028 ?? []).includes('Calone'), `destaques do ABM028: ${JSON.stringify(r.highlightedNotes?.ABM028)}`);
  // Os mesmos 3 perfumes de antes (o Calone só existe no ABM028, que já era da família Aquática).
  assert.deepEqual(codes(r), ['ABM068', 'ABM028', 'ABM081']);
});
