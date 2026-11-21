import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_RECOMMENDATION_SLOTS,
  parseProductIdFromHash,
  resolveProductCatalogTarget,
} from './catalog';
import {
  createInitialConsultationState,
  normalizeText,
  processVisitorMessage,
} from './consultantEngine';
import {
  clearSavedConsultationState,
  loadSavedConsultationState,
  saveConsultationState,
} from './consultationStorage';

test('normalizeText strips accents, punctuation and normalizes casing', () => {
  assert.equal(normalizeText('Cítrico & Fresco!  '), 'citrico & fresco');
  assert.equal(normalizeText('Presente para minha mãe'), 'presente para minha mae');
});

test('demonstrative slots never fabricate codes, prices, notes, availability, fixation, or external URLs', () => {
  assert.ok(DEMO_RECOMMENDATION_SLOTS.length > 0);
  for (const slot of DEMO_RECOMMENDATION_SLOTS) {
    assert.equal(slot.isDemo, true);
    assert.equal(slot.code, null);
    assert.equal(slot.concentration, null);
    assert.equal(slot.fixationInfo, null);
    assert.equal(slot.projectionInfo, null);
    assert.equal(slot.availability, null);
    assert.equal(slot.volumes, null);
    assert.equal(slot.pyramid, null);
    assert.equal(slot.productUrl, null);
    assert.doesNotMatch(slot.description, /R\$|\bml\b|\bhoras\b/i);
  }
});

test('initial state uses exact concise AB greeting without unsolicited suggestions or quick replies', () => {
  const initial = createInitialConsultationState(new Date('2026-11-19T14:30:00'));
  assert.equal(initial.messages.length, 1);
  assert.equal(initial.messages[0].sender, 'ab');
  assert.equal(
    initial.messages[0].text,
    'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?'
  );
  assert.equal('quickReplies' in initial.messages[0], false);
  assert.equal(initial.messages[0].recommendations, undefined);
});

test('Quero digitar o nome invites free typing without citing commercial brands or recommendations', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Quero digitar o nome');
  assert.equal(state.step, 'similar_ask_reference');
  const lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /digitar livremente/i);
  assert.equal(lastMessage.recommendations, undefined);
  assert.doesNotMatch(lastMessage.text, /Malbec|Libre|212|La Vie Est Belle|Bleu de Chanel|Sauvage/i);
});

test('discover flow progresses through occasion, family and intensity to clearly marked demonstrative recommendations', () => {
  let state = createInitialConsultationState();

  state = processVisitorMessage(state, 'Descobrir meu perfume');
  assert.equal(state.flow, 'discover');
  assert.equal(state.step, 'discover_occasion');

  state = processVisitorMessage(state, 'Para o dia a dia e trabalho');
  assert.equal(state.step, 'discover_family');
  assert.equal(state.profile.occasionTag, 'trabalho');

  state = processVisitorMessage(state, 'Gosto de cítrico e fresco');
  assert.equal(state.step, 'discover_intensity');
  assert.equal(state.profile.preferredFamily, 'citrico');

  state = processVisitorMessage(state, 'Prefiro suave e discreto');
  assert.equal(state.step, 'recommended');

  const lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /exemplos demonstrativos/i);
  assert.ok(lastMessage.recommendations && lastMessage.recommendations.length === 2);
  assert.equal(lastMessage.recommendations[0].id, 'demo-citrico-fresco');
  assert.equal(lastMessage.recommendations[0].isDemo, true);
});

test('similar perfume flow confirms La Vie Est Belle before delivering demonstrative recommendations', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Uso o La Vie Est Belle e queria algo parecido');

  assert.equal(state.flow, 'similar');
  assert.equal(state.step, 'similar_confirm_perfume');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /La Vie Est Belle, da Lancôme/);
  assert.equal(lastMessage.recommendations, undefined);

  state = processVisitorMessage(state, 'Sim, é esse mesmo');
  assert.equal(state.step, 'recommended');
  assert.equal(state.profile.referenceNote, 'La Vie Est Belle, da Lancôme');

  lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /exemplos demonstrativos/i);
  assert.ok(lastMessage.recommendations && lastMessage.recommendations.length === 2);
  assert.ok(lastMessage.recommendations.some((item) => item.id === 'demo-oriental-adocicado'));
});

test('recognizes misspelled Acqua di Gioo naturally, waits for confirmation, and only then analyzes', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Gosto do Acqua di Gioo.');

  assert.equal(state.flow, 'similar');
  assert.equal(state.step, 'similar_confirm_perfume');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.equal(
    lastMessage.text,
    'Você está falando do Acqua di Giò, da Giorgio Armani? É esse mesmo?'
  );
  assert.equal(lastMessage.recommendations, undefined);

  state = processVisitorMessage(state, 'Sim, é esse mesmo');
  assert.equal(state.step, 'recommended');
  assert.equal(state.profile.referenceNote, 'Acqua di Giò, da Giorgio Armani');
  lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /Acqua di Giò, da Giorgio Armani/);
  assert.match(lastMessage.text, /exemplos demonstrativos/i);
  assert.ok(lastMessage.recommendations && lastMessage.recommendations.length === 2);
  assert.ok(lastMessage.recommendations.some((item) => item.id === 'demo-citrico-fresco'));
});

test('offers version choices for multi-version lines like Malbec and proceeds after visitor chooses', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Uso o Malbec');

  assert.equal(state.step, 'similar_choose_candidate');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /Malbec Tradicional/);
  assert.match(lastMessage.text, /Malbec Black/);
  assert.match(lastMessage.text, /Malbec Gold/);
  assert.equal(lastMessage.recommendations, undefined);

  state = processVisitorMessage(state, 'Malbec Black');
  assert.equal(state.step, 'recommended');
  assert.equal(state.profile.referenceNote, 'Malbec Black, de O Boticário');
  lastMessage = state.messages[state.messages.length - 1];
  assert.ok(lastMessage.recommendations && lastMessage.recommendations.length === 2);
  assert.ok(lastMessage.recommendations.some((item) => item.id === 'demo-amadeirado-intenso'));
});

test('handles denial and unknown perfumes gracefully without guessing and resolves packaging clues', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Gosto do Acqua di Gioo.');
  assert.equal(state.step, 'similar_confirm_perfume');

  state = processVisitorMessage(state, 'Não, é outro perfume');
  assert.equal(state.step, 'similar_clarify_unknown');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /marca/i);
  assert.match(lastMessage.text, /embalagem|frasco/i);
  assert.equal(lastMessage.recommendations, undefined);

  // Follow up with brand + bottle clue -> identifies J'adore and asks for confirmation
  state = processVisitorMessage(state, 'é da Dior, frasco de gota dourada');
  assert.equal(state.step, 'similar_confirm_perfume');
  lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /J'adore, da Dior/);

  // Completely unknown perfume never fabricates a match
  let unknownState = createInitialConsultationState();
  unknownState = processVisitorMessage(unknownState, 'Uso o Xyzblabla');
  assert.equal(unknownState.step, 'similar_clarify_unknown');
  const unknownReply = unknownState.messages[unknownState.messages.length - 1];
  assert.match(unknownReply.text, /marca/i);
  assert.equal(unknownReply.recommendations, undefined);
});

test('allows switching to another sibling version from single confirmation', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Gosto do Acqua di Gioo.');
  assert.equal(state.step, 'similar_confirm_perfume');

  state = processVisitorMessage(state, 'É outra versão desse perfume');
  assert.equal(state.step, 'similar_choose_candidate');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /Acqua di Giò Parfum/);

  state = processVisitorMessage(state, 'Acqua di Giò Parfum (Giorgio Armani)');
  assert.equal(state.step, 'recommended');
  assert.equal(state.profile.referenceNote, 'Acqua di Giò Parfum, da Giorgio Armani');
});

test('gift flow identifies recipient and style and recommends demonstrative floral profile slots', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Escolher um presente');
  assert.equal(state.flow, 'gift');
  assert.equal(state.step, 'gift_ask_recipient');

  state = processVisitorMessage(state, 'É para minha mãe');
  assert.equal(state.step, 'gift_ask_style');
  assert.equal(state.profile.recipientLabel, 'Para sua mãe');

  state = processVisitorMessage(state, 'Gosta de floral elegante');
  assert.equal(state.step, 'recommended');
  const lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /exemplos demonstrativos/i);
  assert.ok(lastMessage.recommendations && lastMessage.recommendations.length === 2);
  assert.equal(lastMessage.recommendations[0].family, 'floral');
});

test('price and fixation inquiries never fabricate store prices or fixation hours', () => {
  let state = createInitialConsultationState();
  state = processVisitorMessage(state, 'Qual o preço e o tamanho dos frascos em estoque?');
  let lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /modo demonstrativo/i);
  assert.doesNotMatch(lastMessage.text, /R\$/);

  state = processVisitorMessage(state, 'Quanto tempo fixa o perfume na pele?');
  lastMessage = state.messages[state.messages.length - 1];
  assert.match(lastMessage.text, /catálogo oficial ainda não está conectado/i);
  assert.doesNotMatch(lastMessage.text, /\b6 a 12 horas\b/i);
});

test('resolveProductCatalogTarget resolves direct external URL, general catalog URL without fictitious slugs, or in-app hash route', () => {
  const demoSlot = DEMO_RECOMMENDATION_SLOTS[0];

  const defaultTarget = resolveProductCatalogTarget(demoSlot, '');
  assert.deepEqual(defaultTarget, {
    mode: 'in_app_catalog',
    href: `#catalogo-produto/${demoSlot.id}`,
    productId: demoSlot.id,
  });

  const configuredTarget = resolveProductCatalogTarget(
    { ...demoSlot, code: 'AB-042' },
    'https://loja.exemplo.com.br'
  );
  assert.deepEqual(configuredTarget, {
    mode: 'external',
    href: 'https://loja.exemplo.com.br/',
    productId: demoSlot.id,
  });

  const explicitTarget = resolveProductCatalogTarget(
    { ...demoSlot, productUrl: 'https://loja.exemplo.com.br/perfume/citrico-especial' },
    'https://outro.exemplo.com.br'
  );
  assert.deepEqual(explicitTarget, {
    mode: 'external',
    href: 'https://loja.exemplo.com.br/perfume/citrico-especial',
    productId: demoSlot.id,
  });
});

test('parseProductIdFromHash extracts product id and ignores unrelated hashes', () => {
  assert.equal(parseProductIdFromHash('#catalogo-produto/demo-citrico-fresco'), 'demo-citrico-fresco');
  assert.equal(parseProductIdFromHash('#vitrine'), null);
  assert.equal(parseProductIdFromHash(''), null);
});

test('consultationStorage preserves messages, recommendations, reasons, profile, and lastRecommendedIds in sessionStorage, clears on Nova conversa, and starts empty on new session', () => {
  const store = new Map<string, string>();
  store.set('store_catalog_pref', 'preserved');
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };

  // Saving an untouched initial state should not leave stale data in sessionStorage
  const initial = createInitialConsultationState();
  saveConsultationState(initial, mockStorage);
  assert.equal(store.size, 1); // only unrelated store_catalog_pref remains

  // Active conversation with recommendations & reasons persists completely
  let state = processVisitorMessage(initial, 'Quero um perfume fresco para trabalhar');
  const sampleRec = {
    ...DEMO_RECOMMENDATION_SLOTS[0],
    id: 'ABM060',
    code: 'ABM060',
    isDemo: false,
  };
  state = {
    ...state,
    step: 'recommended',
    lastRecommendedIds: ['ABM085'],
    messages: [
      ...state.messages,
      {
        id: 'ab-rec-test',
        sender: 'ab',
        text: 'Separei uma excelente opção cítrica para o trabalho.',
        timestamp: '10:05',
        recommendations: [sampleRec],
        recommendationReasons: {
          ABM060: 'Frescor cítrico elegante para o ambiente profissional.',
        },
      },
    ],
  };
  saveConsultationState(state, mockStorage);

  const restored = loadSavedConsultationState(mockStorage);
  assert.equal(restored.messages.length, state.messages.length);
  assert.equal(restored.messages[1].text, 'Quero um perfume fresco para trabalhar');
  const lastMsg = restored.messages[restored.messages.length - 1];
  assert.equal(lastMsg.recommendations?.[0]?.code, 'ABM060');
  assert.equal(
    lastMsg.recommendationReasons?.['ABM060'],
    'Frescor cítrico elegante para o ambiente profissional.'
  );
  // Preserves both previously saved IDs and codes present in restored messages without duplicates
  assert.deepEqual(restored.lastRecommendedIds, ['ABM085', 'ABM060']);
  assert.equal(restored.profile.occasionTag, state.profile.occasionTag);

  // "Nova conversa" clears consultation state without touching unrelated store keys
  clearSavedConsultationState(mockStorage);
  assert.equal(store.get('store_catalog_pref'), 'preserved');
  const afterClear = loadSavedConsultationState(mockStorage);
  assert.equal(afterClear.messages.length, 1);
  assert.deepEqual(afterClear.lastRecommendedIds, []);

  // Brand-new browsing session (fresh empty sessionStorage) always starts empty
  const freshSessionStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
  const freshState = loadSavedConsultationState(freshSessionStorage);
  assert.equal(freshState.messages.length, 1);
  assert.deepEqual(freshState.lastRecommendedIds, []);
});
