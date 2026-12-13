import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { buildPlanCReply, tryFastBackendReply } from './geminiService.ts';
import { isLoyaltyQuestion } from './fidelidadeChat.ts';

// Auditoria de 13/12/2026 (pedido do Luciano: achar ANTES as perguntas que o consultor entende errado,
// como "fidelidade" virando "fixação"). Simulador com 104 perguntas comuns de cliente e a planilha real.
// Documento no projeto: claude/auditoria-respostas-erradas-13-12.md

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
  unavailableProducts: PRODUCTS.filter((p) => p.availabilityStatus !== 'disponivel'),
  fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;
const pedido = (message: string) => ({ message, history: [], profile: createEmptyProfile(), lastRecommendedIds: [] as string[] });

// A. "Endereço" de ENTREGA e "onde fica" que não é sobre a loja não podem receber o endereço da loja.
for (const pergunta of ['vocês entregam no meu endereço?', 'qual o endereço de entrega?', 'entregam nesse endereço?']) {
  test(`A. "${pergunta}" → opções de entrega, não o endereço da loja`, () => {
    const r = tryFastBackendReply(pedido(pergunta));
    assert.notEqual(r?.model, 'backend-institutional-info');
    assert.match(r?.replyText ?? '', /opções de entrega/);
  });
}
for (const pergunta of ['onde fica a nota de topo?', 'onde fica o perfume no catálogo?', 'onde fica o carrinho?']) {
  test(`A. "${pergunta}" → não é pergunta de endereço`, () => {
    assert.notEqual(tryFastBackendReply(pedido(pergunta))?.model, 'backend-institutional-info');
  });
}
for (const pergunta of ['qual o endereço de vocês?', 'onde fica a loja?', 'onde fica?', 'onde vocês ficam?', 'tem loja física?', 'posso visitar o ateliê?', 'qual a localização?']) {
  test(`A. continua: "${pergunta}" → endereço da loja`, () => {
    assert.equal(tryFastBackendReply(pedido(pergunta))?.model, 'backend-institutional-info');
  });
}

// B. Brinde de empresa/casamento é pedido comercial; pontos/cashback/benefício de cliente é a fidelidade.
for (const pergunta of ['vocês fazem brindes para empresa?', 'fazem lembrancinha de casamento?', 'fazem brinde de casamento?', 'tem brinde corporativo?']) {
  test(`B. "${pergunta}" → WhatsApp, não o texto da fidelidade`, () => {
    assert.equal(isLoyaltyQuestion(pergunta), false);
    assert.equal(tryFastBackendReply(pedido(pergunta))?.model, 'backend-commercial-handoff');
  });
}
for (const pergunta of ['quantos pontos eu tenho?', 'como vejo meus pontos?', 'tem cashback?', 'compro sempre, tenho algum benefício?', 'ganho alguma coisa se comprar bastante?', 'tem vantagem pra quem compra sempre?']) {
  test(`B. "${pergunta}" → fidelidade`, () => {
    assert.equal(isLoyaltyQuestion(pergunta), true);
    assert.equal(tryFastBackendReply(pedido(pergunta)), null, 'nada antes da fidelidade pode pegar essa pergunta');
  });
}
for (const pergunta of ['me fala sobre a fidelidade', 'tem brinde?', 'ganho brinde?', 'tem programa de pontos?', 'perfume grátis']) {
  test(`B. continua: "${pergunta}" → fidelidade`, () => assert.equal(isLoyaltyQuestion(pergunta), true));
}
for (const pergunta of ['quais as notas de topo do ABM060?', 'tem ponto de venda em Joinville?', 'quero perfume com fixação boa']) {
  test(`B. "${pergunta}" → não é fidelidade`, () => assert.equal(isLoyaltyQuestion(pergunta), false));
}

// C. Com a IA fora (pico), o plano C não pode confundir palavra comum com nome de perfume
// ("posso" → Polo Black, "site" → White, "clube" → Club, "vale" → Le Male) nem outro produto com perfume.
for (const pergunta of ['posso usar grávida?', 'tenho alergia, posso usar?', 'posso retirar aí?', 'posso criar meu próprio perfume?', 'tem vale presente?', 'tem clube de assinatura?', 'vocês têm site?', 'tem body splash?', 'tem creme hidratante?']) {
  test(`C. plano C: "${pergunta}" → não inventa perfume pelo nome`, () => {
    const r = buildPlanCReply(pedido(pergunta), SNAPSHOT, null, []);
    assert.doesNotMatch(r?.replyText ?? '', /Você quis dizer|Temos sim/);
  });
}
for (const [pergunta, codigo] of [['quanto custa o sovage?', 'ABM023'], ['tem o angel?', 'ABF031'], ['tem o good girl?', 'ABF056'], ['tem invictus?', 'ABM039'], ['tem o 1 million?', 'ABM035']] as const) {
  test(`C. continua: plano C "${pergunta}" → ${codigo}`, () => {
    const r = buildPlanCReply(pedido(pergunta), SNAPSHOT, null, []);
    assert.ok((r?.recommendations ?? []).some((p) => p.code === codigo), `veio ${(r?.recommendations ?? []).map((p) => p.code).join(', ')}`);
  });
}
