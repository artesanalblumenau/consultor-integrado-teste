import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { validateChatApiRequest } from '../src/domain/geminiConsultant.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

// Teste do Luciano no site (15/12, 19h59): na mesma conversa vieram femininos (ABF042, ABF012, ABU026) e
// depois "3 opções de perfumes masculinos de 100ml" (ABM020, ABM017, ABU021). "qual a diferença entre
// eles?" comparou os 6 juntos. Causa: "lastRecommendedIds" guarda TODOS os perfumes da conversa (para não
// repetir); a pergunta sobre "eles" usava essa lista. Regra: "eles/esses/deles" = os perfumes da ÚLTIMA
// resposta com cards (a tela manda em "shownNowIds"). A lista grande continua só para não repetir.

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const FEMININOS = ['ABF042', 'ABF012', 'ABU026'];
const MASCULINOS = ['ABM020', 'ABM017', 'ABU021'];
const TODOS = [...FEMININOS, ...MASCULINOS];
const SEPAREI = 'Separei 3 opções que combinam com o que você procura. Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.';
const HIST = [v('quero perfume feminino floral'), ab(SEPAREI), v('quero 3 opções de perfumes masculinos de 100ml'), ab(SEPAREI)];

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

const codesIn = (text: string) => [...new Set((text.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((c) => c.toUpperCase()))];

const ask = (message: string, callModel: (...args: unknown[]) => Promise<string>, shownNowIds: string[] | undefined = MASCULINOS) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(
    { message, history: HIST, profile: createEmptyProfile(), lastRecommendedIds: TODOS, shownNowIds } as never,
    SNAPSHOT,
    { callModel: callModel as never }
  );
};

// A IA, vendo os 6 na conversa, compara todos (o que aconteceu no site).
const iaMistura = async () => JSON.stringify({
  replyText: 'O ABF042 — Amarige é intenso, o ABF012 — Anais Anais é suave. O ABU026 — Accento é vibrante, o ABU021 — African Leather é couro. O ABM020 — Bleu de Chanel é clássico e o ABM017 — 212 vip black é fougère.',
  recommendedSlotIds: [], awaitingPerfumeConfirmation: false,
});

test('conversa do Luciano: "qual a diferença entre eles?" → a IA recebe só os 3 da última resposta', async () => {
  const seen: string[] = [];
  await ask('qual a diferença entre eles?', async (_m, _s, contents) => {
    seen.push(JSON.stringify(contents));
    return JSON.stringify({ replyText: 'O ABM020 — Bleu de Chanel é clássico, o ABM017 — 212 vip black é fougère e o ABU021 — African Leather é couro.', recommendedSlotIds: [], awaitingPerfumeConfirmation: false });
  });
  const pergunta = seen.map((c) => c.match(/qual a diferen[^"]*?perfumes ([^"]*?) que você me mostrou/)?.[1]).find(Boolean) ?? '';
  assert.deepEqual(codesIn(pergunta), MASCULINOS, `a pergunta enviada à IA deve citar só os 3 da última resposta: ${pergunta}`);
});

test('conversa do Luciano: a IA mistura os 6 → resposta pela planilha só com os 3 masculinos de agora', async () => {
  const r = await ask('qual a diferença entre eles?', iaMistura);
  assert.deepEqual(codesIn(r.replyText).sort(), [...MASCULINOS].sort(), r.replyText);
  assert.equal(r.recommendations.length, 0);
});

test('"qual a fixação deles?" também vale só para os 3 da última resposta', async () => {
  const seen: string[] = [];
  await ask('qual a fixação deles?', async (_m, _s, contents) => {
    seen.push(JSON.stringify(contents));
    return JSON.stringify({ replyText: 'O ABM020 — Bleu de Chanel fixa de 6 a 8 horas, o ABM017 — 212 vip black de 5 a 7 e o ABU021 — African Leather de 7 a 9.', recommendedSlotIds: [], awaitingPerfumeConfirmation: false });
  });
  const pergunta = seen.map((c) => c.match(/qual a fixa[^"]*?perfumes ([^"]*?) que você me mostrou/)?.[1]).find(Boolean) ?? '';
  assert.deepEqual(codesIn(pergunta), MASCULINOS, pergunta);
});

test('a lista grande (para não repetir perfume) continua inteira na resposta', async () => {
  const r = await ask('qual a diferença entre eles?', iaMistura);
  assert.deepEqual(r.lastRecommendedIds, TODOS);
});

test('página antiga (sem shownNowIds): continua funcionando como antes, com a lista grande', async () => {
  const r = await ask('qual a diferença entre eles?', iaMistura, undefined);
  assert.ok(r.replyText.length > 0);
});

test('o servidor aceita shownNowIds (até 3 códigos válidos) e descarta lixo', () => {
  const ok = validateChatApiRequest({ message: 'oi', history: [], shownNowIds: ['ABM020', 'ABM017', 'ABU021', 'ABM001', '<script>'] });
  assert.ok(ok.ok);
  assert.deepEqual((ok as { data: { shownNowIds?: string[] } }).data.shownNowIds, ['ABM020', 'ABM017', 'ABU021']);
  const sem = validateChatApiRequest({ message: 'oi', history: [] });
  assert.deepEqual((sem as { data: { shownNowIds?: string[] } }).data.shownNowIds, []);
});

test('a tela manda os perfumes da última resposta com cards', () => {
  const tela = fs.readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(tela, /shownNowIds: ultimosCardsNaTela\(currentSnapshot\.messages\)/);
});

test('ultimosCardsNaTela: pega os cards da última resposta que mostrou cards (texto sem cards depois não apaga)', async () => {
  const { ultimosCardsNaTela } = await import('../src/domain/replyCards.ts');
  const card = (code: string) => ({ id: code, code });
  assert.deepEqual(ultimosCardsNaTela([
    { sender: 'ab', recommendations: FEMININOS.map(card) },
    { sender: 'visitor' },
    { sender: 'ab', recommendations: MASCULINOS.map(card) },
    { sender: 'visitor' },
    { sender: 'ab', recommendations: [] },
  ]), MASCULINOS);
  assert.deepEqual(ultimosCardsNaTela([{ sender: 'ab' }]), []);
});
