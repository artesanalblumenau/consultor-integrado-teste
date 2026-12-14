import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Achado em 11/12 (pedido do Luciano para corrigir): a busca de NOME achava o "Bleu de Chanel" (ABM020) em
// frases comuns por causa do "de" ("notas de oceano", "presente de natal", "baunilha" com "de").
// Isso levava o ABM020 (masculino) "de carona" para a lista da IA numa conversa de outro gênero e fazia a
// rede de segurança do gênero achar que o cliente citou um perfume. Regra: nome só vale como "citado" se
// uma palavra própria do nome (coluna Inspiração) estiver na frase do cliente, como no plano C.
// A busca em si NÃO muda (a fotografia das 466 frases continua igual).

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


const inList = (instruction: string, code: string) => new RegExp(`\\n${code} \\| `).test(instruction);

async function ask(history: { sender: 'visitor' | 'ab'; text: string }[], shown: string[], message: string, replyText = 'Resposta da IA.', recommendedSlotIds: string[] = []) {
  resetFallbackDailyQuotaCooldown();
  const calls: string[] = [];
  const result = await generateABConsultantReply(
    { message, history, profile: createEmptyProfile(), lastRecommendedIds: shown },
    SNAPSHOT,
    {
      callModel: async (_model: string, systemInstruction: string) => {
        calls.push(systemInstruction);
        return JSON.stringify({ replyText, recommendedSlotIds, awaitingPerfumeConfirmation: false });
      },
    }
  );
  return { result, calls };
}

const UNISSEX = [
  { sender: 'visitor' as const, text: 'quero perfume unissex doce' },
  { sender: 'ab' as const, text: 'Separei três opções unissex adocicadas para você: ABU019, ABU003 e ABU029.' },
];
const FEMININO = [
  { sender: 'visitor' as const, text: 'quero perfume feminino doce' },
  { sender: 'ab' as const, text: 'Separei três opções para você: ABF031, ABF014 e ABU026.' },
];

for (const message of ['qual desses é bom para presente de natal?', 'algum desses é bom para noite de festa?', 'algum desses é bom de usar no verão?']) {
  test(`conversa unissex: "${message}" não leva o Bleu de Chanel (ABM020, masculino) de carona para a lista da IA`, async () => {
    const { calls } = await ask(UNISSEX, ['ABU019', 'ABU003', 'ABU029'], message);
    assert.ok(calls.length > 0, 'a pergunta vai para a IA');
    for (const instruction of calls) assert.ok(!inList(instruction, 'ABM020'), 'ABM020 não pode entrar só por causa do "de"');
  });
}

test('conversa feminina: pedido novo com "de" ("presente de natal") e a IA mostrando outro gênero → a rede de segurança ainda age', async () => {
  const { result } = await ask(FEMININO, ['ABF031', 'ABF014', 'ABU026'], 'e um perfume para presente de natal?',
    'Separei estas opções: ABM020, ABM044 e ABU026.', ['ABM020', 'ABM044', 'ABU026']);
  assert.equal(result.model, 'backend-gender-reconfirmation', 'o "de" não pode contar como perfume citado pelo nome');
});

test('continua valendo: nome de verdade com "de" ("me fala do bleu de chanel") numa conversa unissex leva o ABM020 para a IA', async () => {
  const { calls } = await ask(UNISSEX, ['ABU019', 'ABU003', 'ABU029'], 'me fala do bleu de chanel');
  assert.ok(calls.length > 0);
  for (const instruction of calls) assert.ok(inList(instruction, 'ABM020'), 'ABM020 citado pelo nome precisa ir para a IA');
});

test('continua valendo: "tem o angel?" numa conversa unissex leva o Angel feminino e masculino', async () => {
  const { calls } = await ask(UNISSEX, ['ABU019', 'ABU003', 'ABU029'], 'tem o angel?');
  for (const instruction of calls) {
    assert.ok(inList(instruction, 'ABF031'));
    assert.ok(inList(instruction, 'ABM044'));
  }
});
