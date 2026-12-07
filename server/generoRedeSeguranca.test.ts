import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { applyGenderSafetyNet } from './geminiService.ts';
import { OPEN_GENDER_NOTE } from './genderClarification.ts';

// Pedido do dono (06/12, 22h32): não depender de frases ("quero", "procuro"...). Rede de segurança pela
// SAÍDA: se a conversa já tem um gênero, a resposta vai mostrar perfumes NOVOS e o cliente não disse o
// gênero nesta mensagem → em vez de mostrar, pergunta se continua no mesmo gênero.
const mk = (code: string, insp: string, g: string) =>
  ({ id: code, code, name: insp, inspirationName: insp, genderProfile: g, availabilityStatus: 'disponivel', isDemo: false, referenceBrand: 'X' }) as unknown as CatalogProduct;
const P = [mk('ABM083', 'Althair', 'masculino'), mk('ABM044', 'Angel', 'masculino'), mk('ABU026', 'Accento', 'compartilhavel'),
  mk('ABM060', 'Light Blue Pour Homme', 'masculino'), mk('ABM085', 'Imagination', 'masculino'), mk('ABU011', 'CK One', 'compartilhavel'), mk('ABM023', 'Sauvage', 'masculino')];
const CAT = { products: P, availableProducts: P, unavailableProducts: [] } as unknown as RealCatalogSnapshot;
const HIST = [
  { sender: 'visitor' as const, text: 'quero perfume masculino' },
  { sender: 'ab' as const, text: 'Separei 3 opções: ABM083, ABM044 e ABU026.' },
];
const SHOWN = ['ABM083', 'ABM044', 'ABU026'];
const req = (message: string, history = HIST) => ({ message, history, lastRecommendedIds: SHOWN }) as never;
const novos = (model = 'gemini-3.1-flash-lite') =>
  ({ replyText: 'Separei 3 opções cítricas: ABM060, ABM085 e ABU011.', recommendations: [P[3], P[4], P[5]], recommendationReasons: {}, lastRecommendedIds: ['ABM060', 'ABM085', 'ABU011'], model }) as never;

test('qualquer jeito de escrever, sem gênero, com perfumes NOVOS → pergunta se continua no masculino', () => {
  for (const m of ['me vê um cítrico aí', 'tem algo fresco?', 'cítrico', 'e pra calor?', 'bora de amadeirado', 'quero cítrico']) {
    for (const model of ['gemini-3.1-flash-lite', 'backend-busca-cheiro', 'backend-plano-c']) {
      const out = applyGenderSafetyNet(req(m), novos(model), CAT) as { model: string; replyText: string; recommendations: unknown[]; lastRecommendedIds: string[] };
      assert.equal(out.model, 'backend-gender-reconfirmation', `${m} / ${model}`);
      assert.match(out.replyText, /continuar com perfumes masculinos/);
      assert.deepEqual(out.recommendations, []);
      assert.deepEqual(out.lastRecommendedIds, SHOWN, 'mantém os já mostrados');
      assert.doesNotMatch(out.replyText, /AB[MFU]\d/, 'sem códigos (senão a tela mostra cards)');
    }
  }
});

test('também vale quando os perfumes novos só aparecem citados no texto (a tela monta os cards pelos códigos)', () => {
  const soTexto = { replyText: 'Para cítricos, o ABM060 e o ABM085 são ótimos.', recommendations: [], recommendationReasons: {}, lastRecommendedIds: SHOWN, model: 'gemini-3.1-flash-lite' } as never;
  const out = applyGenderSafetyNet(req('e cítrico?'), soTexto, CAT) as { model: string };
  assert.equal(out.model, 'backend-gender-reconfirmation');
});

test('NÃO pergunta: gênero na frase, continuação, perfume citado, resposta à pergunta, em aberto, sem gênero na conversa, só os mesmos cards', () => {
  const casos: [string, unknown][] = [
    ['quero cítrico feminino', HIST],
    ['quero cítrico unissex', HIST],
    ['outras opções', HIST],
    ['mais um desse estilo', HIST],
    ['e o sauvage?', HIST],
    ['quanto custa o ABM060?', HIST],
    [`quero perfume cítrico ${OPEN_GENDER_NOTE}`, HIST],
    ['masculino', [...HIST, { sender: 'visitor', text: 'e cítrico' }, { sender: 'ab', text: 'Para eu acertar nas opções: quer continuar com perfumes masculinos, como antes, ou prefere femininos, unissex ou em aberto?' }]],
    ['cítrico', [{ sender: 'visitor', text: 'quero perfume doce' }, { sender: 'ab', text: 'Separei: ABM083, ABM044 e ABU026.' }]],
  ];
  for (const [m, h] of casos) {
    const out = applyGenderSafetyNet(req(m, h as never), novos(), CAT) as { model: string };
    assert.notEqual(out.model, 'backend-gender-reconfirmation', m);
  }
  const mesmos = { replyText: 'O ABM083 é o mais doce dos três.', recommendations: [], recommendationReasons: {}, lastRecommendedIds: SHOWN, model: 'gemini-3.1-flash-lite' } as never;
  assert.equal((applyGenderSafetyNet(req('qual é o mais doce?'), mesmos, CAT) as { model: string }).model, 'gemini-3.1-flash-lite');
  const semCards = { replyText: 'Funcionamos de segunda a sábado.', recommendations: [], recommendationReasons: {}, lastRecommendedIds: SHOWN, model: 'gemini-3.1-flash-lite' } as never;
  assert.equal((applyGenderSafetyNet(req('qual o horário?'), semCards, CAT) as { model: string }).model, 'gemini-3.1-flash-lite');
});

test('NÃO pergunta: escolha entre perfumes que o consultor acabou de citar, ou pergunta só pela marca', () => {
  const versoes = [
    ...HIST,
    { sender: 'visitor' as const, text: 'como é a fixação do good girl?' },
    { sender: 'ab' as const, text: 'Temos o ABF056 — GOOD GIRL e o ABF015 — Good Girl Légère. Qual versão você quer saber?' },
  ];
  const tradicional = { replyText: 'O ABF056 — GOOD GIRL tem fixação estimada de 8 a 12 horas na pele.', recommendations: [], recommendationReasons: {}, lastRecommendedIds: SHOWN, model: 'gemini-3.1-flash-lite' } as never;
  assert.equal((applyGenderSafetyNet(req('o tradicional', versoes), tradicional, CAT) as { model: string }).model, 'gemini-3.1-flash-lite');

  const CH = [...P, { ...mk('ABF056', 'GOOD GIRL', 'feminino'), referenceBrand: 'Carolina Herrera' }, { ...mk('ABM016', 'Bad boy', 'masculino'), referenceBrand: 'Carolina Herrera' }] as unknown as CatalogProduct[];
  const CATCH = { products: CH, availableProducts: CH, unavailableProducts: [] } as unknown as RealCatalogSnapshot;
  const marca = { replyText: 'Da Carolina Herrera temos o ABF056 — GOOD GIRL e o ABM016 — Bad boy. De qual você quer saber?', recommendations: [], recommendationReasons: {}, lastRecommendedIds: SHOWN, model: 'gemini-3.1-flash-lite' } as never;
  assert.equal((applyGenderSafetyNet(req('qual a fixação do perfume da Carolina Herrera?'), marca, CATCH) as { model: string }).model, 'gemini-3.1-flash-lite');
});
