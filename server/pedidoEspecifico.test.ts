import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown, buildPlanCReply } from './geminiService.ts';
import { volumePedido, pedeQuantidadeDoGenero } from './pedidoEspecifico.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

// Teste do Luciano no site (15/12, 19h58): "quero 3 opções de perfumes masculinos de 100ml" mostrou
// ABM020 e ABM017 (têm 100 ml) e o unissex ABU021 (só 60 ml). Regras dele (20h03):
// - tamanho pedido → todos os cards nesse tamanho; sem unissex nesse tamanho → não põe unissex e avisa;
// - quantidade de um gênero pedida ("3 ... masculinos") → os 3 desse gênero, sem unissex, oferecendo mais
//   opções do gênero e também unissex (é pedido, não sugestão);
// - pedido comum continua 2 do gênero + 1 unissex.

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const disponiveis = rows.filter((r) => r.availabilityStatus === 'disponivel');
const MASC_100 = disponiveis.filter((r) => r.genderProfile === 'masculino').slice(0, 6).map((r) => r.code);
for (const code of ['ABM020', 'ABM017']) if (!MASC_100.includes(code)) MASC_100.push(code);
const UNI_100 = disponiveis.filter((r) => r.genderProfile === 'compartilhavel' && r.code !== 'ABU021').slice(0, 1).map((r) => r.code);

function snapshot(com100: string[]): RealCatalogSnapshot {
  const products = rows.map((r) => ({
    id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, genderLabel: r.genderProfile, familyLabel: r.familyLabel,
    notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
    availability: 'Disponível', intensity: r.intensity, inspirationName: r.inspirationName,
    volumes: com100.includes(r.code) ? [{ volumeLabel: '60 ml', price: 92 }, { volumeLabel: '100 ml', price: 150 }] : [{ volumeLabel: '60 ml', price: 92 }],
    occasions: [], occasionSummary: '', description: '', subtitle: r.familyLabel, family: 'oriental',
  })) as unknown as CatalogProduct[];
  return {
    products, availableProducts: products.filter((p) => p.availabilityStatus === 'disponivel'),
    unavailableProducts: [], fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
  } as unknown as RealCatalogSnapshot;
}
const SEM_UNISSEX_100 = snapshot(MASC_100);
const COM_UNISSEX_100 = snapshot([...MASC_100, ...UNI_100]);

// A IA escolhe como no site: 2 masculinos de 100 ml + o unissex ABU021 (só 60 ml).
const iaComoNoSite = async () => JSON.stringify({
  replyText: 'Separei 3 opções.', flow: 'discover', step: 'recommended', awaitingPerfumeConfirmation: false,
  recommendedSlotIds: ['ABM020', 'ABM017', 'ABU021'], recommendationReasons: [],
});
const iaFora = async () => { throw new Error('503 UNAVAILABLE: model overloaded'); };

const ask = (message: string, snap: RealCatalogSnapshot, callModel: (...a: unknown[]) => Promise<string> = iaComoNoSite) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply({ message, history: [], profile: createEmptyProfile() } as never, snap, { callModel: callModel as never });
};
const tem100 = (p: CatalogProduct) => (p.volumes ?? []).some((v) => v.volumeLabel === '100 ml');

test('conversa do Luciano: "quero 3 opções de perfumes masculinos de 100ml" → 3 masculinos, todos com 100 ml', async () => {
  const r = await ask('quero 3 opções de perfumes masculinos de 100ml', SEM_UNISSEX_100);
  assert.equal(r.recommendations.length, 3, r.replyText);
  assert.ok(r.recommendations.every((p) => p.genderProfile === 'masculino'), 'só masculinos (pediu masculinos)');
  assert.ok(r.recommendations.every(tem100), 'todos com 100 ml');
  assert.ok(!r.recommendations.some((p) => p.code === 'ABU021'));
  assert.match(r.replyText, /Separei 3 opções masculinas de 100 ml/);
  assert.match(r.replyText, /mais opções masculinas ou também opções unissex/);
});

test('"3 opções de perfumes masculinos" (sem tamanho) → 3 masculinos, sem unissex', async () => {
  const r = await ask('quero 3 opções de perfumes masculinos', COM_UNISSEX_100);
  assert.equal(r.recommendations.length, 3);
  assert.ok(r.recommendations.every((p) => p.genderProfile === 'masculino'));
  assert.match(r.replyText, /também opções unissex/);
});

test('"perfume masculino de 100 ml" sem unissex de 100 ml → 3 masculinos de 100 ml e avisa', async () => {
  const r = await ask('quero perfume masculino de 100 ml', SEM_UNISSEX_100);
  assert.equal(r.recommendations.length, 3);
  assert.ok(r.recommendations.every((p) => p.genderProfile === 'masculino' && tem100(p)));
  assert.match(r.replyText, /Não temos opção unissex em 100 ml/);
});

test('"perfume masculino de 100 ml" com unissex de 100 ml → 2 masculinos + 1 unissex, todos de 100 ml', async () => {
  const r = await ask('quero perfume masculino de 100 ml', COM_UNISSEX_100);
  assert.equal(r.recommendations.length, 3);
  assert.ok(r.recommendations.every(tem100));
  assert.equal(r.recommendations.filter((p) => p.genderProfile === 'masculino').length, 2);
  assert.equal(r.recommendations.filter((p) => p.genderProfile === 'compartilhavel').length, 1);
  assert.ok(!/Não temos opção unissex/.test(r.replyText));
});

test('IA fora do ar (plano C): o pedido do Luciano continua 3 masculinos de 100 ml', async () => {
  const r = await ask('quero 3 opções de perfumes masculinos de 100ml', SEM_UNISSEX_100, iaFora);
  assert.equal(r.recommendations.length, 3, r.replyText);
  assert.ok(r.recommendations.every((p) => p.genderProfile === 'masculino' && tem100(p)));
  const direto = buildPlanCReply({ message: 'quero perfume masculino de 100 ml', history: [], profile: createEmptyProfile() } as never, SEM_UNISSEX_100, 'masculino', []);
  assert.ok(direto && direto.recommendations.length === 3 && direto.recommendations.every((p) => p.genderProfile === 'masculino' && tem100(p)));
});

test('pedido comum continua 2 do gênero + 1 unissex (regra de sempre)', async () => {
  const r = await ask('quero perfume masculino amadeirado', COM_UNISSEX_100);
  assert.equal(r.recommendations.filter((p) => p.genderProfile === 'masculino').length, 2);
  assert.equal(r.recommendations.filter((p) => p.genderProfile === 'compartilhavel').length, 1);
});

test('como a frase é entendida', () => {
  assert.equal(volumePedido('quero 3 opções de perfumes masculinos de 100ml'), '100 ml');
  assert.equal(volumePedido('tem de 60 ml?'), '60 ml');
  assert.equal(volumePedido('tem de 60 ml e 100 ml?'), null);
  assert.equal(volumePedido('quero perfume doce'), null);
  for (const m of ['quero 3 opções de perfumes masculinos de 100ml', 'quero 3 masculinos', 'me mostra três perfumes masculinos', 'duas opções masculinas']) {
    assert.equal(pedeQuantidadeDoGenero(m, 'masculino'), true, m);
  }
  for (const m of ['quero perfume masculino', 'quero perfume masculino doce', '2 masculinos e 1 unissex', 'quero 3 opções']) {
    assert.equal(pedeQuantidadeDoGenero(m, 'masculino'), false, m);
  }
  assert.equal(pedeQuantidadeDoGenero('quero 3 perfumes femininos', 'feminino'), true);
});
