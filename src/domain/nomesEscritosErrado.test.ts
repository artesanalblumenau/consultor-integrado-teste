import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from './catalog';
import { findRealCatalogMatches } from './realCatalog';
import { buildPerfumeHintContext } from './geminiConsultant';

// Pedido do dono (06/12, 18h16): os nomes são de perfumes importados e o cliente escreve errado.
// Catálogo real (195 perfumes, /api/catalog em 06/12) + 189 jeitos errados de escrever.
// Antes desta mudança: 149/189 achados (79%). Meta: no mínimo 180/189, e os que continuam
// difíceis (nome traduzido, número por extenso) ficam listados abaixo.
const raw = fs.readFileSync(new URL('./fixtures/catalogo-nomes-20261206.txt', import.meta.url), 'utf8').split(/[;\n]/).filter(Boolean);
const PRODUCTS = raw.map((line) => {
  const [code, insp, brand] = line.split('|');
  const genderProfile = code[2] === 'M' ? 'masculino' : code[2] === 'F' ? 'feminino' : 'compartilhavel';
  return { id: code, code, name: insp, inspirationName: insp, referenceBrand: brand, genderProfile, availabilityStatus: 'disponivel', isDemo: false } as unknown as CatalogProduct;
});
const CASES: [string, string[]][] = JSON.parse(fs.readFileSync(new URL('./fixtures/nomes-escritos-errado.json', import.meta.url), 'utf8'));
// Medido em 06/12 depois da mudança: 183/189. Continuam difíceis (o certo aparece em 2º ou é nome traduzido):
const AINDA_DIFICEIS = new Set(['la vi e bele', 'la vida e bela', 'lait blue', 'spaice bomb', '212 vip roze', 'phanton']);

test('nomes escritos errado: o perfume certo vem em primeiro em pelo menos 180 de 189', () => {
  let ok = 0;
  const falhas: string[] = [];
  for (const [q, want] of CASES) {
    const top = findRealCatalogMatches(`quero o ${q}`, PRODUCTS, 5)[0]?.product.code;
    if (top && want.includes(top)) ok++;
    else if (!AINDA_DIFICEIS.has(q)) falhas.push(`${q} → ${top ?? 'nada'} (queria ${want.join('/')})`);
  }
  assert.ok(ok >= 180, `acertos ${ok}/189`);
  assert.deepEqual(falhas, [], 'só os casos listados como difíceis podem falhar');
});

test('nome escrito certo continua exato (não vira "aproximado")', () => {
  for (const [q, code] of [['sauvage', 'ABM023'], ['good girl', 'ABF056'], ['ABM060', 'ABM060'], ['bad boy', 'ABM016'], ['one million', 'ABM035']] as const) {
    const hit = findRealCatalogMatches(`quero o ${q}`, PRODUCTS, 5)[0];
    assert.equal(hit?.product.code, code, q);
    assert.equal(hit?.approximate, false, q);
  }
});

test('nome escrito errado vem marcado como aproximado', () => {
  for (const [q, code] of [['sovage', 'ABM023'], ['olimpia', 'ABF030'], ['euforia', 'ABF035'], ['assad', 'ABM071']] as const) {
    const hit = findRealCatalogMatches(`quero o ${q}`, PRODUCTS, 5)[0];
    assert.ok(hit && [code, 'ABF028', 'ABM014', 'ABM080', 'ABM084'].includes(hit.product.code!), q);
    assert.equal(hit?.approximate, true, q);
  }
});

test('aproximado → a IA confirma "Você quis dizer o ...?" (o card com a foto aparece junto)', () => {
  const hint = buildPerfumeHintContext('quanto custa o sovage?', 'welcome', null, PRODUCTS).summary;
  assert.match(hint, /Pista de grafia/);
  assert.match(hint, /ABM023/);
  assert.match(hint, /Você quis dizer o ABM023 — Sauvage\?/);
  const exato = buildPerfumeHintContext('quanto custa o sauvage?', 'welcome', null, PRODUCTS).summary;
  assert.doesNotMatch(exato, /Pista de grafia/);
});

test('palavras comuns da conversa não viram perfume por engano', () => {
  for (const m of ['quero um perfume doce masculino', 'algo fresco para o dia', 'quero perfume amadeirado', 'tem algo floral?', 'perfume para presente', 'qual o horário da loja?']) {
    const hits = findRealCatalogMatches(m, PRODUCTS, 5).filter((h) => h.approximate);
    assert.deepEqual(hits.map((h) => h.product.code), [], m);
  }
});
