import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';
import { effectiveConversationGender, OPEN_GENDER_NOTE } from './genderClarification.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';

// Roteiro do Luciano no site (15/12, 21h02): na mesma conversa, femininos → masculinos → unissex →
// "quero perfume com notas de oceano" → "quer continuar com unissex...?" → "em aberto" → veio só 1 FEMININO
// (ABF030) e "Não temos opção unissex com cheiro de mar", como se tivesse escolhido feminino.
// Causa: com "em aberto" a conversa fica sem gênero, mas o sistema voltava para o gênero guardado no perfil
// do início da conversa (feminino). Regra (CLAUDE.md, 05/12): "em aberto" tira o filtro e não volta para o
// gênero antigo — vale também para a busca por cheiro e para a escolha da IA.

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const SEPAREI = 'Separei 3 opções que combinam com o que você procura.';
const HIST = [
  v('quero perfume cítrico'),
  ab('Para eu acertar nas opções: você prefere perfumes masculinos, femininos ou unissex? Se preferir, posso deixar em aberto e mostrar de tudo um pouco.'),
  v('feminino'), ab(SEPAREI),
  v('quero perfume doce masculino'), ab(SEPAREI),
  v('quero perfume unissex doce'), ab(SEPAREI),
  v('quero perfume com notas de oceano'),
  ab('Para eu acertar nas opções: quer continuar com perfumes unissex, como antes, ou prefere masculinos, femininos ou em aberto?'),
];
// Os perfumes que apareceram na conversa do Luciano (log de 15/12 21h01–21h02).
const SHOWN = ['ABF069', 'ABF087', 'ABU011', 'ABM083', 'ABM044', 'ABU028', 'ABU029', 'ABU032', 'ABU005'];
const PERFIL_FEMININO = { ...createEmptyProfile(), genderHint: 'feminino' as const };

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

const iaFora = async () => { throw new Error('503 UNAVAILABLE'); };

test('roteiro do Luciano: "em aberto" na busca de cheiro de mar → perfumes de mais de um gênero, sem voltar ao feminino', async () => {
  resetFallbackDailyQuotaCooldown();
  const r = await generateABConsultantReply(
    { message: 'em aberto', history: HIST, profile: PERFIL_FEMININO, lastRecommendedIds: SHOWN } as never,
    SNAPSHOT,
    { callModel: iaFora as never }
  );
  assert.equal(r.model, 'backend-busca-cheiro');
  const generos = new Set(r.recommendations.map((p) => p.genderProfile));
  assert.ok(r.recommendations.length >= 2, `mais de 1 opção: ${r.replyText}`);
  assert.ok(generos.has('masculino'), `em aberto inclui masculino com cheiro de mar: ${r.replyText}`);
  assert.ok(!/Não temos opção unissex/.test(r.replyText), 'em aberto não fala como se fosse só feminino');
  assert.ok(!r.recommendations.some((p) => SHOWN.includes(String(p.code))), 'não repete os já mostrados');
});

test('qual gênero vale: "em aberto" ganha do gênero guardado no perfil; sem "em aberto", o perfil continua valendo', () => {
  const req = (message: string, history = HIST) => ({ message, history, profile: PERFIL_FEMININO }) as never;
  assert.equal(effectiveConversationGender(req(`quero perfume com notas de oceano ${OPEN_GENDER_NOTE}`)), null);
  assert.equal(effectiveConversationGender(req('em aberto')), null);
  // Logo depois do "em aberto": "mais opções" continua sem gênero.
  const depois = [...HIST, v('em aberto'), ab(SEPAREI)];
  assert.equal(effectiveConversationGender(req('tem mais opções?', depois)), null);
  // Escolheu um gênero → vale o gênero.
  assert.equal(effectiveConversationGender(req('masculino')), 'masculino');
  // Conversa sem "em aberto" e sem gênero nas últimas mensagens → o perfil (como antes).
  assert.equal(effectiveConversationGender(req('tem algo mais doce?', [v('oi'), ab('Olá!')])), 'feminino');
});
