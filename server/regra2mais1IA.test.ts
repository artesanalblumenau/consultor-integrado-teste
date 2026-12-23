import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Roteiro no site (10/12, ~22h50) e vigia de 06/12: "quero perfume doce masculino" → a IA (Gemini 3.5)
// escolheu 3 masculinos (ABM083, ABM015, ABM017) e os cards saíram assim, sem o unissex.
// Causa: a regra 2+1 completa com candidatos do catálogo, mas a lista de candidatos (os 40 mais
// parecidos) não tinha nenhum unissex num pedido masculino. Regra: 2 do gênero + 1 unissex sempre que
// existir unissex disponível; os 2 primeiros que a IA escolheu continuam.

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: r.availabilityStatus === 'disponivel' ? 'Disponível' : 'Indisponível', intensity: r.intensity,
  inspirationName: r.inspirationName, volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '',
  description: '', subtitle: r.familyLabel, family: 'oriental',
  genderLabel: r.genderProfile === 'compartilhavel' ? 'Unissex' : r.genderProfile === 'masculino' ? 'Masculino' : 'Feminino',
})) as unknown as CatalogProduct[];
const SNAPSHOT = {
  products: PRODUCTS,
  availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: PRODUCTS.filter((p) => p.availabilityStatus !== 'disponivel'),
  fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;
const genero = (code: string) => PRODUCTS.find((p) => p.code === code)!.genderProfile;

async function pedir(message: string, slots: string[]) {
  resetFallbackDailyQuotaCooldown();
  const r = await generateABConsultantReply(
    { message, history: [], profile: createEmptyProfile(), lastRecommendedIds: [] },
    SNAPSHOT,
    { callModel: async () => JSON.stringify({ replyText: 'Separei 3 opções.', recommendedSlotIds: slots, awaitingPerfumeConfirmation: false }) }
  );
  return (r.recommendations ?? []).map((p) => String(p.code ?? p.id));
}

test('regra 2+1: a IA escolhe 3 masculinos para "quero perfume doce masculino" → sai 2 masculinos + 1 unissex', async () => {
  const cards = await pedir('quero perfume doce masculino', ['ABM083', 'ABM086', 'ABM017']); // 23/12: ABM015 → ABM086 (o 212 VIP Men não é doce e a trava do estilo troca)
  assert.equal(cards.length, 3);
  assert.deepEqual(cards.map(genero), ['masculino', 'masculino', 'compartilhavel'], cards.join(','));
  assert.deepEqual(cards.slice(0, 2), ['ABM083', 'ABM086'], 'os 2 primeiros que a IA escolheu continuam');
});

test('regra 2+1: a IA escolhe 3 femininos → sai 2 femininos + 1 unissex', async () => {
  const femininos = PRODUCTS.filter((p) => p.genderProfile === 'feminino' && p.availabilityStatus === 'disponivel' && /baunilha/i.test(p.notesText ?? '')).slice(0, 3).map((p) => String(p.code));
  const cards = await pedir('quero perfume feminino doce', femininos);
  assert.deepEqual(cards.map(genero), ['feminino', 'feminino', 'compartilhavel'], cards.join(','));
  assert.deepEqual(cards.slice(0, 2), femininos.slice(0, 2));
});

test('não piorou: a IA já manda 2 masculinos + 1 unissex → fica exatamente igual', async () => {
  assert.deepEqual(await pedir('quero perfume doce masculino', ['ABM083', 'ABM086', 'ABU026']), ['ABM083', 'ABM086', 'ABU026']);
});

test('não piorou: pedido unissex continua só com unissex', async () => {
  const cards = await pedir('quero perfume unissex doce', ['ABU019', 'ABU003', 'ABU029']);
  assert.deepEqual(cards, ['ABU019', 'ABU003', 'ABU029']);
});
