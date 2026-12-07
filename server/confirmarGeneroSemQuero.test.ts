import test from 'node:test';
import assert from 'node:assert/strict';
import { genderToReconfirm } from './genderClarification.ts';

// Teste do dono no celular (06/12, 22h26): "quero perfume masculino" → cards; "doce com fixação" → cards;
// depois "E perfume cítrico" → o consultor mostrou 2 masculinos + 1 unissex, supondo o masculino.
// Regra do dono: pedido novo sem gênero depois de cards → perguntar se continua no mesmo gênero.
// Antes só valia com "quero/procuro..." na frase.
const HIST = [
  { sender: 'visitor' as const, text: 'quero perfume masculino' },
  { sender: 'ab' as const, text: 'Separei 3 opções que combinam com o que você procura: ABM083, ABM044 e ABU026.' },
  { sender: 'visitor' as const, text: 'doce com fixação' },
  { sender: 'ab' as const, text: 'Separei 3 opções que combinam com o que você procura: ABM083, ABM044 e ABU026.' },
];
const req = (message: string) => ({ message, history: HIST, lastRecommendedIds: ['ABM083', 'ABM044', 'ABU026'] }) as never;

test('pedido novo sem "quero" e sem gênero depois de cards → pergunta se continua no masculino', () => {
  for (const m of ['E perfume cítrico', 'e perfume cítrico', 'perfume cítrico', 'e um cítrico?', 'agora um amadeirado', 'algo mais fresco', 'e uma opção floral?', 'perfume doce', 'quero perfume cítrico']) {
    assert.equal(genderToReconfirm(req(m)), 'masculino', m);
  }
});

test('pergunta sobre os perfumes já mostrados, continuação ou gênero na frase → NÃO pergunta', () => {
  for (const m of ['é doce?', 'e doce?', 'esse é cítrico?', 'qual deles é mais doce?', 'algum deles é cítrico?', 'outro mais doce', 'mais opções', 'perfume cítrico feminino', 'e um cítrico unissex?', 'quanto custa o ABM083?', 'obrigado', 'e o preço?']) {
    assert.equal(genderToReconfirm(req(m)), null, m);
  }
});
