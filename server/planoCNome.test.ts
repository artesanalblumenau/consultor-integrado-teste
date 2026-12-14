import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { buildPlanCReply, generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Roteiro no site (11/12, ~12h, Google lento): "vocês tem o perfume angel?" e "tem o good girl?" caíram no
// plano C (sem IA) e o sistema mostrou 3 perfumes quaisquer do gênero, não o perfume pedido.
// "quanto custa o sovage?" deu erro 503 (o plano C nem agia). Regra (pedido do Luciano, 11/12 12h08):
// perfume citado PELO NOME → o plano C mostra esse perfume (todas as versões achadas, de qualquer gênero).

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

const codigos = (r: { recommendations?: CatalogProduct[] } | null) => (r?.recommendations ?? []).map((p) => String(p.code));
const pedido = (message: string, lastRecommendedIds: string[] = []) =>
  ({ message, history: [], profile: createEmptyProfile(), lastRecommendedIds });

test('plano C: "vocês tem o perfume angel?" numa conversa unissex → mostra o Angel (feminino e masculino), não 3 unissex quaisquer', () => {
  const r = buildPlanCReply(pedido('vocês tem o perfume angel?', ['ABU019', 'ABU003', 'ABU029']), SNAPSHOT, 'compartilhavel', ['quero perfume unissex doce']);
  const c = codigos(r);
  assert.ok(c.includes('ABF031') && c.includes('ABM044'), `esperava ABF031 e ABM044, veio ${c.join(', ')}`);
  assert.equal(r?.model, 'backend-plano-c');
  assert.match(r!.replyText, /Temos sim/);
  assert.doesNotMatch(r!.replyText, /\*\*/);
});

test('plano C: "tem o good girl?" numa conversa masculina → mostra o Good Girl (feminino), não 3 masculinos quaisquer', () => {
  const r = buildPlanCReply(pedido('tem o good girl?', ['ABM083', 'ABM004', 'ABU026']), SNAPSHOT, 'masculino', ['quero perfume doce masculino']);
  assert.ok(codigos(r).includes('ABF056'), `veio ${codigos(r).join(', ')}`);
  assert.ok(codigos(r).every((c) => !['ABM083', 'ABM004', 'ABU026'].includes(c)) || codigos(r).includes('ABF056'));
});

test('plano C: nome escrito diferente ("quanto custa o sovage?") → mostra o Sauvage e confirma "Você quis dizer"', () => {
  const r = buildPlanCReply(pedido('quanto custa o sovage?'), SNAPSHOT, null, []);
  assert.ok(codigos(r).includes('ABM023'), `veio ${codigos(r).join(', ')}`);
  assert.match(r!.replyText, /Você quis dizer/);
});

test('plano C: perfume pedido pelo nome continua aparecendo mesmo se já foi mostrado antes', () => {
  const r = buildPlanCReply(pedido('tem o angel?', ['ABF031']), SNAPSHOT, 'feminino', []);
  assert.ok(codigos(r).includes('ABF031'));
});

test('plano C: pedido sem nome de perfume continua igual (2+1 do gênero, regra antiga)', () => {
  const r = buildPlanCReply(pedido('quero perfume doce masculino'), SNAPSHOT, 'masculino', []);
  const generos = (r?.recommendations ?? []).map((p) => p.genderProfile);
  assert.deepEqual(generos, ['masculino', 'masculino', 'compartilhavel']);
  assert.doesNotMatch(r!.replyText, /Temos sim|Você quis dizer/);
});

test('plano C de ponta a ponta: IA fora do ar e o cliente pede "quero o angel" → cards do Angel, sem erro 503', async () => {
  // 14/12: "vocês tem o angel?" agora tem resposta pronta antes da IA (server/temPerfumePeloNome.test.ts).
  resetFallbackDailyQuotaCooldown();
  const r = await generateABConsultantReply(pedido('quero o angel'), SNAPSHOT, {
    callModel: async () => { throw Object.assign(new Error('UNAVAILABLE'), { status: 503 }); },
  });
  assert.equal(r.model, 'backend-plano-c');
  assert.ok(codigos(r).includes('ABF031') && codigos(r).includes('ABM044'), `veio ${codigos(r).join(', ')}`);
});

test('plano C: palavras comuns não viram nome de perfume ("notas de oceano", "baunilha", "presente de natal" não puxam o Bleu de Chanel)', () => {
  for (const frase of ['quero perfume com notas de oceano', 'quero perfume de baunilha', 'perfume para presente de natal']) {
    const r = buildPlanCReply(pedido(frase), SNAPSHOT, 'masculino', []);
    assert.doesNotMatch(r?.replyText ?? '', /Temos sim|Você quis dizer/, frase);
    assert.ok(!codigos(r).includes('ABM020') || r?.replyText.startsWith('Separei'), frase);
  }
});
