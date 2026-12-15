import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { resolveComparisonAboutShown, buildShownComparisonFromCatalog } from './vagueFollowUp.ts';
import { GENDER_CLARIFICATION_SIGNATURE } from './genderClarification.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

// Teste do Luciano no site (15/12, depois da publicação da pergunta 20): mostrou ABF042, ABF048 e ABU026.
// "qual a diferença entre eles?" → a IA comparou OUTROS (ABF012 e ABF087), porque não sabia quais
// perfumes estavam na tela. "compara esses perfumes" → "Como não posso exibir os cartões...".
// "qual dessas é mais suave?" → repetiu "Separei 3 opções" sem falar de perfume nenhum.
// Regra: pergunta sobre os perfumes mostrados vai para a IA JUNTO com os códigos da tela; se a IA
// fala de outro perfume, não fala de nenhum dos mostrados ou está fora do ar, o consultor responde
// pela planilha (família, intensidade e notas de cada um dos mostrados). Nunca resposta doida, nunca sem resposta.

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const SHOWN = ['ABF042', 'ABF048', 'ABU026'];
const HIST = [v('quero perfume feminino floral'), ab('Separei 3 opções que combinam com o que você procura.')];
const req = (message: string) => ({ message, history: HIST, profile: createEmptyProfile(), lastRecommendedIds: SHOWN });

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, genderLabel: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: 'Disponível', intensity: r.intensity, inspirationName: r.inspirationName,
  volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '', description: '', subtitle: r.familyLabel, family: 'oriental',
})) as unknown as CatalogProduct[];
const SNAPSHOT = {
  products: PRODUCTS, availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: [], fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;

const PERGUNTAS = [
  'qual a diferença entre eles?',
  'compara esses perfumes',
  'qual dessas é mais suave?',
  'esses são bons para o dia?',
  'quero saber a diferença entre eles',
  'qual deles é melhor para a noite?',
  'quais desses são mais suaves?',
];

const iaResponde = (replyText: string, slots: string[] = []) => async () =>
  JSON.stringify({ replyText, flow: 'discover', step: 'recommended', awaitingPerfumeConfirmation: false, recommendedSlotIds: slots, recommendationReasons: [] });

const ask = (message: string, callModel: (...args: unknown[]) => Promise<string>) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(req(message) as never, SNAPSHOT, { callModel: callModel as never });
};

const codesIn = (text: string) => (text.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((c) => c.toUpperCase());

function assertComparaOsMostrados(r: { replyText: string; recommendations: unknown[]; suppressCodeCards?: boolean }, m: string) {
  for (const code of SHOWN) assert.match(r.replyText, new RegExp(code), `${m}: deve falar do ${code}`);
  assert.deepEqual(codesIn(r.replyText).filter((c) => !SHOWN.includes(c)), [], `${m}: nenhum outro perfume`);
  assert.equal(r.recommendations.length, 0, `${m}: não mostra cards de novo`);
  assert.equal(r.suppressCodeCards, true, `${m}: códigos do texto não viram cards`);
  assert.ok(!r.replyText.includes(GENDER_CLARIFICATION_SIGNATURE), `${m}: não pergunta o gênero`);
  assert.ok(!r.replyText.includes('**'), `${m}: sem markdown solto`);
}

test('a IA recebe a pergunta JUNTO com os 3 códigos da tela', async () => {
  for (const m of PERGUNTAS) {
    const seen: string[] = [];
    await ask(m, async (_m, _s, contents) => {
      seen.push(JSON.stringify(contents));
      return iaResponde('O ABF042 é o mais marcante, o ABF048 é o mais leve e o ABU026 é o mais exótico.')();
    });
    assert.ok(seen.some((c) => SHOWN.every((code) => c.includes(code))), `${m}: a IA precisa saber quais perfumes estão na tela`);
  }
});

test('conversa do Luciano: a IA compara OUTROS perfumes (ABF012, ABF087) → resposta pela planilha com os 3 mostrados', async () => {
  const r = await ask('qual a diferença entre eles?', iaResponde('O ABF012 é mais doce e o ABF087 é mais fresco.', ['ABF012', 'ABF087']));
  assertComparaOsMostrados(r, 'diferença');
  assert.ok(!/ABF012|ABF087/.test(r.replyText));
});

test('conversa do Luciano: "Como não posso exibir os cartões..." e "Separei 3 opções" sem perfume → resposta pela planilha', async () => {
  const r1 = await ask('compara esses perfumes', iaResponde('Como não posso exibir os cartões, vou descrever as fragrâncias de forma geral.'));
  assertComparaOsMostrados(r1, 'compara');
  assert.ok(!/cart(õ|o)es/.test(r1.replyText));
  const r2 = await ask('qual dessas é mais suave?', iaResponde('Separei 3 opções que combinam com o que você procura.'));
  assertComparaOsMostrados(r2, 'mais suave');
  assert.ok(!/Separei 3 op/.test(r2.replyText));
});

test('IA fora do ar → mesmo assim compara os 3 pela planilha (nunca sem resposta)', async () => {
  const r = await ask('qual a diferença entre eles?', async () => { throw new Error('503 UNAVAILABLE: model overloaded'); });
  assertComparaOsMostrados(r, 'IA fora');
});

test('IA responde certo sobre os 3 → o texto da IA vale', async () => {
  const texto = 'O ABF042 Amarige é o mais marcante, o ABF048 212 NYC é o mais leve e o ABU026 Accento é o mais exótico.';
  const r = await ask('qual a diferença entre eles?', iaResponde(texto, SHOWN));
  assertComparaOsMostrados(r, 'IA certa');
  assert.equal(r.replyText, texto);
});

test('resposta pela planilha: família, intensidade e notas reais de cada um, sem porcentagem', () => {
  const text = buildShownComparisonFromCatalog(SHOWN, SNAPSHOT)!;
  assert.match(text, /ABF042 — Amarige: família Floral, intensidade marcante/);
  assert.match(text, /ABF048 — 212 NYC: família Floral Amadeirado Almiscarado, intensidade moderada/);
  assert.match(text, /ABU026 — Accento: família Chipre Floral, intensidade marcante/);
  assert.match(text, /abacaxi e jacinto/i);
  assert.ok(!text.includes('%'));
  assert.equal(buildShownComparisonFromCatalog(['ABX999'], SNAPSHOT), null, 'código que não existe → não inventa');
});

test('pedido novo, código, nome de outro perfume ou fixação NÃO entram nesse caminho', () => {
  for (const m of [
    'quero outros diferentes desses', 'tem outras opções?', 'quero perfume masculino', 'quero um perfume cítrico',
    'e o sauvage?', 'quanto custa o ABM060?', 'qual a fixação deles?', 'e para usar no trabalho?', 'obrigado',
  ]) {
    assert.equal(resolveComparisonAboutShown(req(m) as never, SNAPSHOT), null, m);
  }
  assert.equal(resolveComparisonAboutShown({ ...req('qual a diferença entre eles?'), lastRecommendedIds: [] } as never, SNAPSHOT), null, 'sem cards na tela');
});
