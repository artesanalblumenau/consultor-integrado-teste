import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPEN_GENDER_NOTE,
  buildGenderReconfirmationText,
  detectConversationGender,
  resolveGenderClarificationAnswer,
  shouldReconfirmGender,
} from './genderClarification.ts';
import fs from 'node:fs';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { createEmptyProfile } from '../src/domain/consultantEngine.ts';
import { generateABConsultantReply, resetFallbackDailyQuotaCooldown } from './geminiService.ts';

// Pedido do dono (05/12): depois de cards de um gênero, um PEDIDO NOVO sem gênero não pode
// presumir o gênero anterior. O consultor pergunta: continuar na mesma linha ou outro gênero?
// Continuação da mesma busca ("tem outras opções?") segue o gênero que já estava.

const v = (text: string) => ({ sender: 'visitor' as const, text });
const ab = (text: string) => ({ sender: 'ab' as const, text });
const SHOWN = ['ABU301', 'ABU302', 'ABU303'];
const HISTORY_UNISSEX = [v('quero perfume unissex doce'), ab('Separei três opções unissex para você: ABU301, ABU302 e ABU303.')];

function req(message: string, history = HISTORY_UNISSEX, lastRecommendedIds = SHOWN) {
  return { message, history, profile: createEmptyProfile(), lastRecommendedIds };
}

test('conversa do dono: depois de "unissex doce", "quero perfume com notas de oceano" pergunta se continua no unissex', () => {
  assert.equal(shouldReconfirmGender(req('quero perfume com notas de oceano')), true);
  const text = buildGenderReconfirmationText('compartilhavel');
  assert.match(text, /continuar com perfumes unissex/);
  assert.match(text, /masculinos/);
  assert.match(text, /femininos/);
  assert.match(text, /em aberto/);
});

test('a pergunta fala do gênero anterior certo (masculino e feminino também)', () => {
  assert.match(buildGenderReconfirmationText('masculino'), /continuar com perfumes masculinos.*femininos, unissex ou em aberto/);
  assert.match(buildGenderReconfirmationText('feminino'), /continuar com perfumes femininos.*masculinos, unissex ou em aberto/);
});

test('continuação da mesma busca não pergunta de novo', () => {
  for (const m of ['tem outras opções?', 'mais opções', 'quero outro perfume mais suave', 'tem outros perfumes assim?', 'quero ver outras alternativas']) {
    assert.equal(shouldReconfirmGender(req(m)), false, m);
  }
});

test('não pergunta quando o pedido já diz o gênero, cita código, perfume de referência ou é comercial', () => {
  for (const m of [
    'quero perfume com notas de oceano masculino',
    'quero perfume feminino com baunilha',
    'quero perfume parecido com o Sauvage',
    'quanto custa o ABM060?',
  ]) {
    assert.equal(shouldReconfirmGender(req(m)), false, m);
  }
});

test('não pergunta sem cards mostrados antes ou sem gênero anterior (ali vale a pergunta de gênero normal)', () => {
  assert.equal(shouldReconfirmGender(req('quero perfume com notas de oceano', HISTORY_UNISSEX, [])), false);
  assert.equal(shouldReconfirmGender(req('quero perfume cítrico', [v('quero perfume doce'), ab('Separei opções: ABM101.')], ['ABM101'])), false);
});

test('pergunta só uma vez: logo depois da pergunta, outro pedido sem gênero não repete a pergunta', () => {
  const history = [...HISTORY_UNISSEX, v('quero perfume com notas de oceano'), ab(buildGenderReconfirmationText('compartilhavel'))];
  assert.equal(shouldReconfirmGender(req('quero perfume amadeirado', history)), false);
});

const AFTER_QUESTION = [...HISTORY_UNISSEX, v('quero perfume com notas de oceano'), ab(buildGenderReconfirmationText('compartilhavel'))];

test('resposta "sim" / "mesma linha" / "pode" / "continua" mantém o gênero anterior (unissex)', () => {
  for (const m of ['sim', 'mesma linha', 'pode', 'continua', 'sim, pode continuar', 'pode ser']) {
    assert.equal(resolveGenderClarificationAnswer(req(m, AFTER_QUESTION)), 'quero perfume com notas de oceano unissex', m);
  }
});

test('resposta com outro gênero troca o gênero', () => {
  assert.equal(resolveGenderClarificationAnswer(req('feminino', AFTER_QUESTION)), 'quero perfume com notas de oceano feminino');
  assert.equal(resolveGenderClarificationAnswer(req('masculinos', AFTER_QUESTION)), 'quero perfume com notas de oceano masculinos');
});

test('resposta "em aberto" deixa sem filtro e não volta para o unissex antigo (nem na pergunta seguinte)', () => {
  const rewritten = resolveGenderClarificationAnswer(req('em aberto', AFTER_QUESTION));
  assert.equal(rewritten, `quero perfume com notas de oceano ${OPEN_GENDER_NOTE}`);
  assert.equal(detectConversationGender(rewritten ?? '', AFTER_QUESTION), null);
  const later = [...AFTER_QUESTION, v('em aberto'), ab('Separei opções: ABM101, ABF201 e ABU301.')];
  assert.equal(detectConversationGender('tem outras opções?', later), null);
});

// Fluxo completo, com a planilha de verdade (fotografia de 04/12) e sem IA.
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
  unavailableProducts: [], fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;
const semIA = { callModel: async (): Promise<string> => { throw new Error('a IA não deveria ser chamada'); } };
const ask = (message: string, history = HISTORY_UNISSEX, lastRecommendedIds = SHOWN) => {
  resetFallbackDailyQuotaCooldown();
  return generateABConsultantReply({ message, history, profile: createEmptyProfile(), lastRecommendedIds }, SNAPSHOT, semIA);
};

test('fluxo completo (conversa do dono): pergunta de confirmação sem IA; "sim" → unissex com cheiro de mar', async () => {
  const first = await ask('quero perfume com notas de oceano');
  assert.equal(first.model, 'backend-gender-reconfirmation');
  assert.equal(first.recommendations.length, 0);
  const historyAfter = [...HISTORY_UNISSEX, v('quero perfume com notas de oceano'), ab(first.replyText)];
  const yes = await ask('sim', historyAfter);
  assert.equal(yes.model, 'backend-busca-cheiro');
  assert.match(yes.replyText, /unissex/i);
  assert.equal(yes.recommendations.length, 0, 'não temos unissex com cheiro de mar');
});

test('fluxo completo: depois da confirmação, "masculino" → só masculinos com cheiro de mar', async () => {
  const first = await ask('quero perfume com notas de oceano');
  const masc = await ask('masculino', [...HISTORY_UNISSEX, v('quero perfume com notas de oceano'), ab(first.replyText)]);
  assert.equal(masc.model, 'backend-busca-cheiro');
  assert.ok(masc.recommendations.length > 0);
  for (const p of masc.recommendations) assert.notEqual(p.genderProfile, 'feminino');
  assert.ok(masc.recommendations.some((p) => p.genderProfile === 'masculino'));
});
