import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown, tryFastBackendReply } from './geminiService.ts';
import { perguntaQualOMais, textoQualOMais } from './qualOMais.ts';
import { combinaComEstilo } from './travaEstilo.ts';
import { quemRespondeu } from './caderno.ts';

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('./fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: 'Disponível', intensity: r.intensity, inspirationName: r.inspirationName,
  volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '', description: '', subtitle: r.familyLabel, family: 'oriental',
  genderLabel: r.genderProfile,
})) as unknown as CatalogProduct[];
const SNAPSHOT = {
  products: PRODUCTS, availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: [], fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;
const por = (code: string) => PRODUCTS.find((p) => p.code === code)!;

async function pedir(message: string, slots: string[], extra: object = {}) {
  resetFallbackDailyQuotaCooldown();
  let chamadas = 0;
  const r = await generateABConsultantReply(
    { message, history: [], profile: createEmptyProfile(), lastRecommendedIds: [], ...extra },
    SNAPSHOT,
    { callModel: async () => { chamadas += 1; return JSON.stringify({ replyText: 'Separei 3 opções.', recommendedSlotIds: slots, awaitingPerfumeConfirmation: false }); } }
  );
  return { r, chamadas, cards: (r.recommendations ?? []).map((p) => String(p.code)) };
}

// Luciano 23/12, tarefa 35: "a pergunta tem que ser exatamente qual é o mais doce, qual é o mais cítrico".
test('"qual é o mais ...?" → texto aprovado + WhatsApp, sem IA e sem cards', async () => {
  const casos: Array<[string, string]> = [
    ['qual é o mais doce?', 'doce'],
    ['Qual o perfume mais doce?', 'doce'],
    ['qual o perfume masculino mais doce que vocês têm?', 'doce'],
    ['qual o perfume masculino mais cítrico?', 'cítrico'],
    ['qual o perfume feminino mais amadeirado?', 'amadeirado'],
    ['Qual é o mais amadeirado', 'amadeirado'],
    ['qual é o mais forte?', 'forte'],
    ['oi, qual a fragrância feminina mais fresca do catálogo?', 'fresco'],
    ['qual o mais doce dos masculinos?', 'doce'],
    ['qual perfume é mais doce?', 'doce'],
  ];
  for (const [frase, oQue] of casos) {
    assert.equal(perguntaQualOMais(frase), oQue, frase);
    const { r, chamadas, cards } = await pedir(frase, ['ABM083']);
    assert.equal(r.replyText, textoQualOMais(oQue), frase);
    assert.equal(r.showWhatsAppCta, true);
    assert.deepEqual(cards, []);
    assert.equal(chamadas, 0, 'sem gastar IA');
  }
  assert.equal(
    textoQualOMais('doce'),
    'Qual é o mais doce é uma percepção bem pessoal: muda de pessoa para pessoa e de pele para pele. Para acertar nessa escolha, o melhor é falar direto com a nossa equipe, que conhece cada perfume de perto. Chame a gente no WhatsApp, conte o que você gosta, e indicamos o ideal para você.'
  );
  assert.equal(quemRespondeu({ model: 'backend-qual-o-mais', replyText: textoQualOMais('doce') }), 'Resposta pronta (qual o mais: WhatsApp)');
});

test('qualquer outra frase NÃO cai no texto do WhatsApp', () => {
  for (const frase of [
    'quero um perfume doce', 'quero um perfume mais doce', 'algo mais doce', 'perfume masculino mais cítrico', 'tem algo mais amadeirado?',
    'quais os perfumes mais doces?', 'Quais perfumes masculinos mais doces vc tem?', 'qual desses é o mais doce?', 'qual deles é mais doce?',
    'qual o mais vendido?', 'qual o mais barato?', 'qual o mais parecido com o sauvage?', 'qual o que mais fixa?', 'qual perfume doce você indica?',
    'qual o perfume mais fresco para o verão?', 'o Scandal é o mais doce?', 'qual a diferença entre o mais doce e o mais forte?',
  ]) {
    assert.equal(perguntaQualOMais(frase), null, frase);
    assert.notEqual(tryFastBackendReply({ message: frase, history: [], profile: createEmptyProfile(), lastRecommendedIds: [] })?.model, 'backend-qual-o-mais', frase);
  }
});

test('pediu cítrico: o African Leather (couro) sai e entra um unissex cítrico; os outros ficam', async () => {
  const { cards } = await pedir('quero um perfume masculino cítrico', ['ABM024', 'ABM085', 'ABU021']);
  assert.deepEqual(cards.slice(0, 2), ['ABM024', 'ABM085']);
  assert.notEqual(cards[2], 'ABU021');
  assert.equal(por(cards[2]).genderProfile, 'compartilhavel');
  assert.ok(combinaComEstilo(por(cards[2]), 'cítrico'));
});

test('pediu amadeirado: D&G Red e Eternity (florais) saem', async () => {
  const { r, cards } = await pedir('quero um perfume feminino amadeirado', ['ABF001', 'ABF005', 'ABU012']);
  assert.equal(cards.length, 3);
  assert.ok(!cards.includes('ABF001') && !cards.includes('ABF005'));
  assert.ok(cards.includes('ABU012'));
  for (const c of cards) assert.ok(combinaComEstilo(por(c), 'amadeirado'), c);
  assert.ok(!(r.lastRecommendedIds ?? []).includes('ABF001'), 'o que não apareceu não conta como mostrado');
});

test('"outras opções" depois de um pedido cítrico continua com a trava e não repete', async () => {
  const { cards } = await pedir('me mostra outras opções masculinas', ['ABM056', 'ABM060', 'ABU021'], {
    history: [{ sender: 'visitor', text: 'quero um perfume masculino cítrico' }, { sender: 'ab', text: 'Separei 3 opções.' }],
    lastRecommendedIds: ['ABM085'],
  });
  assert.ok(cards.length > 0 && !cards.includes('ABM085'));
  for (const c of cards) assert.ok(combinaComEstilo(por(c), 'cítrico'), c);
});

test('os Scandal e o Asad Elixir contam como doces; sem estilo ou com "não" nada muda', async () => {
  for (const c of ['ABM032', 'ABM084', 'ABM080', 'ABM083', 'ABM086']) assert.ok(combinaComEstilo(por(c), 'doce'), c);
  const absolu = { ...por('ABM073'), pyramid: { top: ['Ameixa Mirabelle'], heart: ['Castanha'], base: ['Sândalo'] } } as unknown as CatalogProduct;
  assert.ok(combinaComEstilo(absolu, 'doce'));
  assert.ok(!combinaComEstilo(por('ABU021'), 'cítrico'));
  assert.deepEqual((await pedir('quero um perfume masculino para o trabalho', ['ABM024', 'ABM085', 'ABU021'])).cards, ['ABM024', 'ABM085', 'ABU021']);
  assert.deepEqual((await pedir('quero um perfume masculino, não quero cítrico', ['ABM024', 'ABM056', 'ABU021'])).cards, ['ABM024', 'ABM056', 'ABU021']);
});
