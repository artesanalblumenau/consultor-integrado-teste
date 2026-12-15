import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shouldReconfirmGender, GENDER_CLARIFICATION_SIGNATURE } from './genderClarification.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

// Teste do Luciano (15/12, 16h00): depois de 3 femininos florais (ABF042, ABF048, ABU026),
// "qual a diferença entre eles?" fez o consultor perguntar o gênero de novo ("Para eu acertar nas opções:
// quer continuar com perfumes femininos...?") em vez de comparar os 3. Causa: a IA citou um perfume que
// não estava entre os mostrados e a rede de segurança do gênero (06/12) trocou a resposta pela pergunta.
// Regra: pergunta SOBRE os perfumes mostrados nunca vira pergunta de gênero; perfume novo citado ali
// não vira card.

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const SHOWN = ['ABF042', 'ABF048', 'ABU026'];
const HIST = [v('quero perfume feminino floral'), ab('Separei 3 opções que combinam com o que você procura. Se quiser, posso apresentar outras opções com esse mesmo perfil ou explorar fragrâncias diferentes.')];
const req = (message: string) => ({ message, history: HIST, profile: createEmptyProfile(), lastRecommendedIds: SHOWN });

const SOBRE_OS_MOSTRADOS = [
  'qual a diferença entre eles?',
  'qual a diferença entre elas?',
  'qual a diferença entre esses?',
  'qual a diferença entre essas 3?',
  'qual a diferenca entre os tres?',
  'compara esses perfumes',
  'pode comparar eles?',
  'qual desses é mais doce?',
  'qual dessas é mais floral?',
  'esses são bons para o dia?',
  'quais desses são mais suaves?',
];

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
const NOVO = PRODUCTS.find((p) => p.availabilityStatus === 'disponivel' && !SHOWN.includes(String(p.code)) && p.genderProfile === 'masculino')!.code as string;

// A IA compara os 3 e ainda cita um perfume que não estava entre os mostrados (o que aconteceu no teste).
const iaQueCitaOutro = {
  callModel: async () => JSON.stringify({
    replyText: `O ABF042 é o mais floral, o ABF048 é o mais doce e o ABU026 é o mais fresco. Se quiser algo mais intenso, o ${NOVO} também é uma boa opção.`,
    flow: 'discover', step: 'recommended', awaitingPerfumeConfirmation: false,
    recommendedSlotIds: [NOVO], recommendationReasons: [],
  }),
};
const ask = (message: string) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply(req(message) as never, SNAPSHOT, iaQueCitaOutro);
};

test('conversa do Luciano: "qual a diferença entre eles?" responde a comparação, sem perguntar o gênero de novo', async () => {
  const r = await ask('qual a diferença entre eles?');
  assert.ok(!r.replyText.includes(GENDER_CLARIFICATION_SIGNATURE), r.replyText);
  assert.notEqual(r.model, 'backend-gender-reconfirmation');
  assert.match(r.replyText, /ABF042/);
  assert.equal(r.recommendations.length, 0, 'perfume novo citado numa pergunta sobre os mostrados não vira card');
  assert.equal(r.suppressCodeCards, true, 'o código novo no texto também não vira card');
});

test('outras formas de perguntar sobre os mostrados: nada de pergunta de gênero, antes ou depois da IA', async () => {
  for (const m of SOBRE_OS_MOSTRADOS) {
    assert.equal(shouldReconfirmGender(req(m)), false, m);
    const r = await ask(m);
    assert.ok(!r.replyText.includes(GENDER_CLARIFICATION_SIGNATURE), m);
  }
});

test('pedido NOVO sem gênero continua confirmando o gênero (regras de 05/12 e 06/12 não mudam)', async () => {
  for (const m of ['quero perfume com notas de oceano', 'quero perfume amadeirado', 'quero um perfume cítrico']) {
    assert.equal(shouldReconfirmGender(req(m)), true, m);
  }
  // Rede de segurança: pergunta que não é sobre os mostrados e a IA mostra perfume novo → confirma o gênero.
  const r = await ask('e para usar no trabalho?');
  assert.equal(r.model, 'backend-gender-reconfirmation');
});
