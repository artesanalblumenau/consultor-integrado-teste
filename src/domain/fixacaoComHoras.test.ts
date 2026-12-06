import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildABSystemInstruction, buildPerfumeHintContext } from './geminiConsultant';

// Regra do dono (06/12, opção B):
// - Cliente PERGUNTA da fixação de um perfume → faixa da loja + estimativa de horas pelas notas,
//   deixando muito claro que é estimativa, não regra (varia de pessoa para pessoa).
// - NUNCA por conta própria: se o cliente pergunta das notas, do preço ou pede para conhecer o perfume,
//   o consultor não fala de horas, fixação nem projeção.
// - Nunca comparar com o perfume original nem citar internet/outra fonte.

const ABM083 = {
  id: 'ABM083', code: 'ABM083', name: 'ABM083', isDemo: false, inspirationName: 'Referência',
  genderProfile: 'masculino', genderLabel: 'Masculino', familyLabel: 'Oriental Amadeirado', family: 'oriental',
  availability: 'Disponível', availabilityStatus: 'disponivel', volumes: [{ volumeLabel: '60 ml', price: 92 }],
  notesText: 'Topo: Bergamota, Limão. Coração: Lavanda. Fundo: Âmbar, Baunilha, Patchouli.',
  pyramid: { top: ['Bergamota', 'Limão'], heart: ['Lavanda'], base: ['Âmbar', 'Baunilha', 'Patchouli'] },
  occasions: [], occasionSummary: '', description: '', subtitle: '',
} as unknown as CatalogProduct;

const hintFor = (message: string) => buildPerfumeHintContext(message, 'welcome', null, [ABM083]).summary;

test('opção B: pergunta da fixação de um perfume → estimativa já na primeira vez, com aviso claro', () => {
  for (const m of ['como é a fixação do ABM083?', 'quanto tempo dura o ABM083?', 'o ABM083 fixa bem?']) {
    const hint = hintFor(m);
    assert.match(hint, /Pista de fixação — perfume específico/, m);
    assert.match(hint, /ESTIMATIVA em faixa aproximada de horas/, m);
    assert.match(hint, /não uma regra nem garantia/, m);
    assert.match(hint, /fixação é individual/, m);
    assert.match(hint, /cítricas e frescas costumam evaporar mais rápido/, m);
    assert.match(hint, /nunca compare com o perfume original nem cite internet/, m);
    assert.match(hint, /Nunca use "garantido"/, m);
  }
});

test('nunca por conta própria: notas, preço, volume ou "me fala do perfume" não trazem fixação nem horas', () => {
  for (const m of [
    'quais as notas do ABM083?',
    'me fala do ABM083',
    'quanto custa o ABM083?',
    'o ABM083 tem em 100 ml?',
    'como é o cheiro do ABM083?',
  ]) {
    const hint = hintFor(m);
    assert.doesNotMatch(hint, /Pista de fixação/, m);
    assert.doesNotMatch(hint, /ESTIMATIVA/, m);
  }
});

test('instruções da IA: horas só quando o cliente perguntar; nunca por conta própria; nunca comparar com o original', () => {
  const instruction = buildABSystemInstruction({ availableProducts: [ABM083], unavailableProducts: [] });
  assert.match(instruction, /SÓ se o cliente perguntar de fixação\/duração/);
  assert.match(instruction, /NUNCA fale de horas, fixação ou projeção por conta própria/);
  assert.match(instruction, /só uma referência, não garantia nem regra/);
  assert.match(instruction, /Nunca compare com o original nem cite fonte externa/);
});

// Teste do dono no site (06/12, 15h57): a IA escreveu "costuma ser uma fragrância com ótima duração"
// sem dar o número, e só citou as notas de fundo. Agora o número em horas é obrigatório (com base
// técnica suficiente) e a resposta fala das notas que passam rápido (topo) e das que ficam (fundo).
test('estimativa obriga o número em horas, proíbe trocar por "ótima duração" e fala de topo e fundo', () => {
  const history = [
    { sender: 'visitor' as const, text: 'como é a fixação do ABM083?' },
    { sender: 'ab' as const, text: 'Nossos perfumes costumam ter fixação de 4 a 12 horas ou mais. O ABM083 tem fundo de âmbar.' },
  ];
  const hints = [
    hintFor('como é a fixação do ABM083?'),
    buildPerfumeHintContext('mas quantas horas dura esse?', 'welcome', null, [ABM083], [], history).summary,
  ];
  for (const hint of hints) {
    assert.match(hint, /DEVE trazer o número em horas deste perfume/);
    assert.match(hint, /de 8 a 12 horas ou mais/);
    assert.match(hint, /NUNCA troque o número por expressões vagas como "ótima duração"/);
    assert.match(hint, /notas de topo/);
    assert.match(hint, /notas de fundo/);
  }
  assert.match(hints[0], /referência técnica baseada na densidade das notas/);
});

// Pedido do dono (06/12, 16h44), a partir de um exemplo do Google para um cítrico: a resposta deve
// contar a EVOLUÇÃO no tempo, não só um total: primeiras 1 a 2 horas mais intensas, depois projeção
// moderada e intimista (perto da pele), e o total estimado — tudo curto.
test('fixação de um perfume: evolução no tempo (1 a 2 horas iniciais, depois moderada e intimista, total), curta', () => {
  const history = [
    { sender: 'visitor' as const, text: 'como é a fixação do ABM083?' },
    { sender: 'ab' as const, text: 'Nossos perfumes costumam ter fixação de 4 a 12 horas ou mais. O ABM083 tem fundo de âmbar.' },
  ];
  const hints = [
    hintFor('como é a fixação do ABM083?'),
    hintFor('qual a projeção do ABM083?'),
    buildPerfumeHintContext('mas quantas horas dura esse?', 'welcome', null, [ABM083], [], history).summary,
  ];
  for (const hint of hints) {
    assert.match(hint, /EVOLUÇÃO NO TEMPO/);
    assert.match(hint, /primeiras 1 a 2 horas/);
    assert.match(hint, /moderada e intimista, mais perto da pele/);
    assert.match(hint, /total estimado em horas/);
    assert.match(hint, /no máximo 4 frases/);
  }
});

// Teste do dono (06/12, 16h49, ABM060): a IA escreveu "a evolução ocorre com a saída intensa..." mas
// deixou de fora "primeiras 1 a 2 horas" e "moderada e intimista". Agora há um MODELO DE FRASE
// obrigatório, igual para todos os perfumes.
test('fixação de um perfume: modelo de frase obrigatório com as 3 partes, igual para todos', () => {
  for (const m of ['como é a fixação do ABM083?', 'quanto tempo dura o ABM083?']) {
    const hint = hintFor(m);
    assert.match(hint, /SIGA OBRIGATORIAMENTE este modelo/, m);
    assert.match(hint, /\. Nas primeiras \[N\] horas, /, m);
    // A duração da saída não é fixa (dono, 16h53): depende das notas de topo de cada perfume.
    assert.match(hint, /\[N\] NÃO é fixo: escolha pelas notas de topo DESTE perfume/, m);
    assert.match(hint, /saída especiada, frutada, floral densa ou adocicada: 2 a 3 horas/, m);
    assert.match(hint, /Depois, a projeção fica /, m);
    // Dono (17h04): o TOTAL vem primeiro, depois as primeiras horas e o depois.
    assert.match(hint, /"O \[código\] tem fixação estimada de \[X a Y\] horas na pele\. Nas primeiras \[N\] horas, /, m);
    assert.match(hint, /total estimado em horas PRIMEIRO/, m);
    assert.ok(!hint.includes('Nossos perfumes costumam ter fixação de 4 a 12 horas'), m);
    assert.match(hint, /NÃO pule nenhuma das 3 partes/, m);
  }
});
