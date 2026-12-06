import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogProduct } from './catalog';
import { buildABSystemInstruction } from './geminiConsultant';

// Pedido do dono (06/12, 16h51): a resposta terminava com "Gostaria de ver a ficha completa com a foto
// deste perfume?", mas a tela JÁ mostra o card do perfume citado logo embaixo. Não oferecer mais.
const P = {
  id: 'ABM060', code: 'ABM060', name: 'ABM060', isDemo: false, inspirationName: 'X',
  genderProfile: 'masculino', genderLabel: 'Masculino', familyLabel: 'Cítrico Aromático', family: 'citrico',
  availability: 'Disponível', availabilityStatus: 'disponivel', volumes: [{ volumeLabel: '60 ml', price: 92 }],
  notesText: 'Topo: Toranja. Coração: Alecrim. Fundo: Almíscar.',
  pyramid: { top: ['Toranja'], heart: ['Alecrim'], base: ['Almíscar'] },
  occasions: [], occasionSummary: '', description: '', subtitle: '',
} as unknown as CatalogProduct;

test('instruções da IA: não oferecer ver a ficha/foto de um perfume específico (o card já aparece)', () => {
  const instruction = buildABSystemInstruction({ availableProducts: [P], unavailableProducts: [] });
  assert.doesNotMatch(instruction, /pode encerrar com uma pergunta curta oferecendo mostrar a ficha completa/);
  assert.match(instruction, /NÃO ofereça mostrar a ficha, foto ou cartão: a tela já mostra o card do perfume citado/);
});
