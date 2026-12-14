import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Conversa real do Luciano (10/12, 08h47, site de teste): começou com 3 unissex (ABU019, ABU003, ABU029).
// Depois perguntou do Angel → a IA disse que não tínhamos e mostrou o ABU034 (Angels Share, unissex).
// Causa: numa conversa unissex a lista de perfumes enviada à IA só tinha unissex; o Angel é
// feminino (ABF031) e masculino (ABM044). Regra: perfume citado PELO NOME entra na lista da IA,
// qualquer que seja o gênero da conversa (igual ao código citado). O filtro de gênero continua
// valendo para pedidos que não citam perfume.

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

const SHOWN = ['ABU019', 'ABU003', 'ABU029'];
const HISTORY_UNISSEX = [
  { sender: 'visitor' as const, text: 'quero perfume unissex doce' },
  { sender: 'ab' as const, text: 'Separei três opções unissex adocicadas para você: ABU019, ABU003 e ABU029.' },
];

async function ask(message: string, replyText = 'Resposta da IA.') {
  resetFallbackDailyQuotaCooldown();
  const calls: string[] = [];
  const result = await generateABConsultantReply(
    { message, history: HISTORY_UNISSEX, profile: createEmptyProfile(), lastRecommendedIds: SHOWN },
    SNAPSHOT,
    {
      callModel: async (_model: string, systemInstruction: string) => {
        calls.push(systemInstruction);
        return JSON.stringify({ replyText, recommendedSlotIds: [], awaitingPerfumeConfirmation: false });
      },
    }
  );
  return { result, calls };
}

const inList = (instruction: string, code: string) => new RegExp(`\\n${code} \\| `).test(instruction);

// 14/12: "tem o X?" passou a ter resposta pronta com os cards (server/temPerfumePeloNome.test.ts). Aqui ficam frases
// com o nome que continuam indo para a IA, para conferir a lista enviada a ela (a verificação é a mesma).
for (const message of ['me fala do perfume angel', 'e o angel?', 'e o Angel, vocês têm?', 'como é o angel da thierry mugler']) {
  test(`conversa unissex: "${message}" leva o Angel feminino e masculino na lista enviada à IA`, async () => {
    const { calls } = await ask(message);
    assert.ok(calls.length > 0, 'a pergunta vai para a IA');
    for (const instruction of calls) {
      assert.ok(inList(instruction, 'ABF031'), 'ABF031 (Angel feminino) precisa estar na lista da IA');
      assert.ok(inList(instruction, 'ABM044'), 'ABM044 (Angel masculino) precisa estar na lista da IA');
    }
  });
}

test('conversa unissex: a resposta da IA com o Angel chega ao cliente (sem trocar por "quer continuar com unissex?")', async () => {
  const { result } = await ask(
    'vocês tem o perfume angel?',
    'Temos sim! O Angel está no catálogo em duas versões: ABF031 (feminino) e ABM044 (masculino).'
  );
  assert.match(result.replyText, /ABF031/);
  assert.match(result.replyText, /ABM044/);
  assert.notEqual(result.model, 'backend-gender-reconfirmation');
});

async function askMasculino(message: string) {
  resetFallbackDailyQuotaCooldown();
  const calls: string[] = [];
  await generateABConsultantReply(
    {
      message,
      history: [
        { sender: 'visitor' as const, text: 'quero perfume masculino doce' },
        { sender: 'ab' as const, text: 'Separei opções masculinas adocicadas: ABM085, ABM060 e ABU011.' },
      ],
      profile: { ...createEmptyProfile(), genderHint: 'masculino' },
      lastRecommendedIds: ['ABM085', 'ABM060', 'ABU011'],
    },
    SNAPSHOT,
    {
      callModel: async (_model: string, systemInstruction: string) => {
        calls.push(systemInstruction);
        return JSON.stringify({ replyText: 'Resposta da IA.', recommendedSlotIds: [], awaitingPerfumeConfirmation: false });
      },
    }
  );
  return calls;
}

test('conversa masculina: "me fala do good girl" leva o Good Girl (feminino) na lista enviada à IA', async () => {
  const calls = await askMasculino('me fala do good girl');
  assert.ok(calls.length > 0);
  for (const instruction of calls) assert.ok(inList(instruction, 'ABF056'), 'ABF056 (Good Girl) precisa estar na lista da IA');
});

test('não piorou: palpite por aproximação ("perfume de rosas") não puxa feminino numa conversa masculina', async () => {
  const calls = await askMasculino('tem perfume de rosas?');
  for (const instruction of calls) assert.ok(!inList(instruction, 'ABF026'), 'ABF026 (Roses des Vents) não pode entrar');
});

test('não piorou: pedido sem nome de perfume numa conversa unissex continua só com unissex na lista', async () => {
  const { calls } = await ask('quero outro mais amadeirado');
  for (const instruction of calls) {
    const codes = [...instruction.matchAll(/\n(AB[MFU]\d{2,4}) \| /g)].map((m) => m[1]);
    assert.ok(codes.length > 0, 'a lista tem perfumes');
    assert.ok(codes.every((code) => code.startsWith('ABU')), `só unissex na lista; veio: ${codes.join(', ')}`);
  }
});
