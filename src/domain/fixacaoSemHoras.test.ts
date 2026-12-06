import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildABSystemInstruction, buildPerfumeHintContext } from './geminiConsultant';

// Regra do dono (05/12, 23h): fixação sem prometer horas.
// Degrau 1: faixa geral da loja (do post do dono) + explicação pelas notas, SEM horas do perfume.
// Degrau 2: só se o cliente INSISTIR nas horas daquele perfume → expectativa aproximada pelas notas,
// dizendo que é só referência, não garantia, e que pele/clima/ambiente mudam o resultado.

const FAIXA_DA_LOJA = 'Nossos perfumes costumam ter fixação de 4 a 12 horas ou mais, dependendo da fragrância e das condições de uso.';

const ABM039 = {
  id: 'ABM039', code: 'ABM039', name: 'ABM039', isDemo: false, inspirationName: 'Referência',
  genderProfile: 'masculino', genderLabel: 'Masculino', familyLabel: 'Oriental Amadeirado', family: 'oriental',
  availability: 'Disponível', availabilityStatus: 'disponivel', volumes: [{ volumeLabel: '60 ml', price: 92 }],
  notesText: 'Topo: Bergamota. Coração: Lavanda. Fundo: Âmbar, Baunilha, Patchouli.',
  pyramid: { top: ['Bergamota'], heart: ['Lavanda'], base: ['Âmbar', 'Baunilha', 'Patchouli'] },
  occasions: [], occasionSummary: '', description: '', subtitle: '',
} as unknown as CatalogProduct;

test('instruções da IA: faixa geral da loja e proibido prometer horas; horas do perfume só se o cliente insistir', () => {
  const instruction = buildABSystemInstruction({ availableProducts: [ABM039], unavailableProducts: [] });
  assert.ok(instruction.includes(FAIXA_DA_LOJA), 'usa a frase do post do dono');
  assert.match(instruction, /NUNCA prometa horas/);
  assert.match(instruction, /INSISTIU/);
  assert.match(instruction, /só uma referência, não garantia/);
});

// Mudança de regra PEDIDA PELO DONO em 06/12 (opção B): na primeira pergunta sobre a fixação de um
// perfume a IA já dá a ESTIMATIVA de horas, deixando claro que não é regra. A verificação continua:
// faixa da loja presente, sem "cliente insistiu", e agora a estimativa com o aviso. Ver fixacaoComHoras.test.ts.
test('degrau 1: "como é a fixação do ABM039?" → faixa da loja + notas + estimativa com aviso de que não é regra', () => {
  const hint = buildPerfumeHintContext('como é a fixação do ABM039?', 'welcome', null, [ABM039]).summary;
  assert.match(hint, /Pista de fixação — perfume específico/);
  // Mudança de regra PEDIDA PELO DONO (06/12, 17h04): para um perfume específico, a faixa geral da loja
  // NÃO aparece (confundia ao lado da estimativa); a resposta começa pela estimativa total do perfume.
  // A faixa da loja continua obrigatória na explicação geral (teste abaixo).
  assert.ok(!hint.includes(FAIXA_DA_LOJA));
  assert.match(hint, /NÃO use a faixa geral da loja/);
  assert.match(hint, /ESTIMATIVA/);
  assert.match(hint, /não uma regra nem garantia/);
  assert.doesNotMatch(hint, /cliente insistiu/);
});

test('degrau 1: "quantas horas fixa o ABM039?" na primeira vez → estimativa com aviso', () => {
  const hint = buildPerfumeHintContext('quantas horas fixa o ABM039?', 'welcome', null, [ABM039]).summary;
  assert.match(hint, /ESTIMATIVA/);
  assert.match(hint, /não uma regra nem garantia/);
});

test('degrau 2: depois da faixa geral, "mas quantas horas dura esse?" → expectativa com aviso de que não é garantia', () => {
  const history = [
    { sender: 'visitor' as const, text: 'como é a fixação do ABM039?' },
    { sender: 'ab' as const, text: `${FAIXA_DA_LOJA} O ABM039 tem fundo de âmbar e baunilha, que costumam permanecer mais.` },
  ];
  for (const m of ['mas quantas horas dura esse?', 'quero saber especificamente desse, quanto tempo dura?', 'e o ABM039, quantas horas exatamente?']) {
    const hint = buildPerfumeHintContext(m, 'welcome', null, [ABM039], [], history).summary;
    assert.match(hint, /cliente insistiu/, m);
    assert.match(hint, /EXPECTATIVA/, m);
    assert.match(hint, /só uma referência, não garantia/, m);
  }
});

test('explicação geral da fixação começa pela faixa da loja', () => {
  const hint = buildPerfumeHintContext('como funciona a fixação dos perfumes em geral?', 'welcome', null, [ABM039]).summary;
  assert.match(hint, /Pista de fixação — explicação geral/);
  assert.ok(hint.includes(FAIXA_DA_LOJA));
  const semCatalogo = buildPerfumeHintContext('como funciona a fixação dos perfumes em geral?', 'welcome', null, []).summary;
  assert.ok(semCatalogo.includes(FAIXA_DA_LOJA));
});
