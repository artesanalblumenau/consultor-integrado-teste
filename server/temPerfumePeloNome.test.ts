import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Teste do Luciano no PC (14/12, 16h43): "tem o sovage?" → a IA respondeu "você costuma usar a versão tradicional
// ou prefere algo mais intenso?" sem cards (a pista "várias versões da mesma linha" ganhou da pista "Você quis
// dizer"). Com "tem olimpia?" deu certo (os dois Olympea). Regra do Luciano: "a regra é a mesma do Olímpia".
// Pergunta "tem o X?" com nome de perfume → resposta pronta, sem IA, com os cards de todas as versões que temos.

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

const codigos = (r: { recommendations?: CatalogProduct[] }) => (r.recommendations ?? []).map((p) => String(p.code));
const pedido = (message: string) => ({ message, history: [], profile: createEmptyProfile(), lastRecommendedIds: [] });

// A IA "de mentira" responde como no teste do Luciano: pergunta a versão, sem cards. Se ela for chamada, o teste mostra.
const iaComoNoTeste = async () => JSON.stringify({
  replyText: 'Sim, temos fragrâncias inspiradas nessa linha. Você costuma usar a versão tradicional ou prefere algo mais intenso?',
  recommendedSlotIds: [],
});

for (const [frase, esperados, texto] of [
  ['tem o sovage?', ['ABM023', 'ABM055'], /Você quis dizer o ABM023 — Sauvage\?/],
  ['tem o sauvage?', ['ABM023', 'ABM055'], /Temos sim! Do nosso catálogo: ABM023 — Sauvage, ABM055 — Sauvage Elixir/],
  ['vocês tem o sauvage?', ['ABM023', 'ABM055'], /Temos sim!/],
  ['tem olimpia?', ['ABF030', 'ABF028'], /Você quis dizer o ABF030/],
  ['tem o angel?', ['ABF031', 'ABM044'], /Temos sim!/],
] as const) {
  test(`"${frase}" → resposta pronta sem IA, com os cards de todas as versões (regra do Olympea)`, async () => {
    resetFallbackDailyQuotaCooldown();
    const r = await generateABConsultantReply(pedido(frase), SNAPSHOT, { callModel: iaComoNoTeste });
    assert.equal(r.model, 'backend-tem-perfume', `respondeu pelo ${r.model}: ${r.replyText}`);
    for (const c of esperados) assert.ok(codigos(r).includes(c), `faltou ${c}; veio ${codigos(r).join(', ')}`);
    assert.match(r.replyText, texto);
    assert.doesNotMatch(r.replyText, /versão tradicional|\*\*/);
  });
}

test('"tem o sovage?" numa conversa masculina com cards: não pergunta o gênero de novo, mostra o Sauvage', async () => {
  resetFallbackDailyQuotaCooldown();
  const r = await generateABConsultantReply(
    { message: 'tem o sovage?', history: [{ sender: 'visitor', text: 'quero perfume doce masculino' }, { sender: 'ab', text: 'Separei ABM083, ABM044 e ABU026.' }], profile: createEmptyProfile(), lastRecommendedIds: ['ABM083', 'ABM044', 'ABU026'] } as never,
    SNAPSHOT, { callModel: iaComoNoTeste });
  assert.equal(r.model, 'backend-tem-perfume');
  assert.ok(codigos(r).includes('ABM023'));
});

test('não age fora de "tem o X?": fixação, preço, volume e pedido sem nome continuam como antes', async () => {
  for (const frase of ['qual a fixação do sauvage?', 'quanto custa o sauvage?', 'tem o sauvage em 100 ml?', 'tem algo floral?', 'tem perfume doce masculino?', 'tem body splash?', 'quero algo parecido com o sauvage']) {
    resetFallbackDailyQuotaCooldown();
    const r = await generateABConsultantReply(pedido(frase), SNAPSHOT, { callModel: iaComoNoTeste });
    assert.notEqual(r.model, 'backend-tem-perfume', frase);
  }
});

// Os casos que antes iam para a IA (nomeForaDoGenero / nomeComPalavraDe): agora mostram o perfume direto, em qualquer gênero.
const conversa = (message: string, antes: string, ids: string[]) => ({
  message, history: [{ sender: 'visitor', text: antes }, { sender: 'ab', text: `Separei ${ids.join(', ')}.` }],
  profile: createEmptyProfile(), lastRecommendedIds: ids,
}) as never;

for (const [frase, antes, ids, esperados] of [
  ['vocês tem o perfume angel?', 'quero perfume unissex doce', ['ABU019', 'ABU003', 'ABU029'], ['ABF031', 'ABM044']],
  ['tem angel?', 'quero perfume unissex doce', ['ABU019', 'ABU003', 'ABU029'], ['ABF031', 'ABM044']],
  ['tem o angel da thierry mugler', 'quero perfume unissex doce', ['ABU019', 'ABU003', 'ABU029'], ['ABF031', 'ABM044']],
  ['tem o good girl?', 'quero perfume masculino doce', ['ABM085', 'ABM060', 'ABU011'], ['ABF056']],
  ['tem o bleu de chanel?', 'quero perfume unissex doce', ['ABU019', 'ABU003', 'ABU029'], ['ABM020']],
] as const) {
  test(`conversa de outro gênero: "${frase}" mostra ${esperados.join(' e ')} direto`, async () => {
    resetFallbackDailyQuotaCooldown();
    const r = await generateABConsultantReply(conversa(frase, antes, [...ids]), SNAPSHOT, { callModel: iaComoNoTeste });
    assert.equal(r.model, 'backend-tem-perfume', `respondeu pelo ${r.model}`);
    for (const c of esperados) assert.ok(codigos(r).includes(c), `faltou ${c}; veio ${codigos(r).join(', ')}`);
  });
}
