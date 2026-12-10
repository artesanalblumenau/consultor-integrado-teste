import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { CatalogProduct } from './catalog';
import { findRealCatalogMatches, selectRelevantCatalogSubset, type RealCatalogSnapshot } from './realCatalog';
import { matchPerfumeQuery } from './perfumeMatcher';
import { buildPerfumeHintContext } from './geminiConsultant';

// Busca de nomes mais leve (10/12): o Cloudflare grátis corta pedido que passa do limite de processamento.
// A mudança só pode deixar a busca mais RÁPIDA: para cada frase abaixo, o resultado tem de ser
// EXATAMENTE o mesmo que antes (fotografia tirada do código publicado em 10/12, `a4ae19e` + Angel).
// Fotografia: fixtures/busca-nomes-fotografia-20261210.json. Para tirar de novo (só se uma regra
// mudar de propósito, com aviso ao Luciano): GERAR_FOTOGRAFIA=1 npx tsx --test src/domain/buscaNomesMesmoResultado.test.ts

type Row = { code: string; genderProfile: string; familyLabel: string; notesText: string; top: string[]; heart: string[]; base: string[]; availabilityStatus: string; intensity: string; inspirationName: string | null };
const rows: Row[] = JSON.parse(fs.readFileSync(new URL('../../server/fixtures/catalogo-real-20261204.json', import.meta.url), 'utf8'));
const REAL = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: r.availabilityStatus === 'disponivel' ? 'Disponível' : 'Indisponível', intensity: r.intensity,
  inspirationName: r.inspirationName, volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '',
  description: '', subtitle: r.familyLabel, family: 'oriental',
  genderLabel: r.genderProfile === 'compartilhavel' ? 'Unissex' : r.genderProfile === 'masculino' ? 'Masculino' : 'Feminino',
})) as unknown as CatalogProduct[];
const NOMES = fs.readFileSync(new URL('./fixtures/catalogo-nomes-20261206.txt', import.meta.url), 'utf8').split(/[;\n]/).filter(Boolean)
  .map((line: string) => {
    const [code, insp, brand] = line.split('|');
    const genderProfile = code[2] === 'M' ? 'masculino' : code[2] === 'F' ? 'feminino' : 'compartilhavel';
    return { id: code, code, name: insp, inspirationName: insp, referenceBrand: brand, genderProfile, availabilityStatus: 'disponivel', isDemo: false } as unknown as CatalogProduct;
  });
const SNAPSHOT = {
  products: REAL, availableProducts: REAL.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: REAL.filter((p) => p.availabilityStatus !== 'disponivel'), fetchedAt: '2026-12-10T00:00:00.000Z', catalogUrl: '', stats: {},
} as unknown as RealCatalogSnapshot;

const ERRADOS: [string, string[]][] = JSON.parse(fs.readFileSync(new URL('./fixtures/nomes-escritos-errado.json', import.meta.url), 'utf8'));
const FRASES = [
  ...ERRADOS.map(([q]) => `quero o ${q}`),
  ...ERRADOS.map(([q]) => q),
  // Perguntas do teste de carga
  'Quero um perfume masculino doce e marcante.', 'Procuro um perfume feminino floral para o dia.',
  'Quero um perfume masculino amadeirado para trabalhar.', 'Perfume feminino sofisticado com boa presença.',
  'Quero um perfume unissex cítrico e fresco.', 'Perfume masculino para sair à noite.',
  'Perfume feminino com notas de baunilha.', 'Quero um unissex leve para dias quentes.',
  'Perfume masculino intenso com boa fixação.', 'Perfume masculino aquático ou marinho.',
  'Quero um perfume feminino frutado e elegante.', 'Perfume masculino versátil para o dia a dia.',
  'Perfume feminino oriental e encorpado.', 'Perfume masculino com especiarias.',
  'Perfume feminino delicado mas que apareça.', 'Perfume feminino para presente.',
  'Perfume feminino gourmand.', 'Perfume unissex fresco com presença.',
  'Perfume feminino marcante para a noite.', 'Perfume masculino cítrico para academia.',
  // Conversa do dia a dia e casos já corrigidos antes
  'quero perfume cítrico', 'feminino', 'masculinos', 'em aberto', 'sim', 'não', 'pode ser', 'obrigado',
  'quanto custa o ABM060?', 'onde vocês compram as essências?', 'quero perfume com notas de oceano',
  'quanto tempo dura?', 'em geral', 'e qual a fixação deles?', 'exato de cada um deles', 'dessas',
  'tem angel?', 'vocês tem o perfume angel?', 'tem o angel da thierry mugler', 'tem o good girl?', 'tem gud girl',
  'e o sauvage?', 'tem libre?', 'tem la vie est belle', 'tem lavie belle?', 'tem perfume de rosas?',
  'quanto custa o sovage?', 'quero algo parecido com o good girl', 'perfumes da Carolina Herrera',
  'quero o 212 vip rose', 'quero o one million', 'quero o 1 million', 'ck one', 'quero o invictus', 'tem o phantom?',
  'quero outro mais amadeirado', 'tem algo mais doce?', 'qual o mais forte', 'quero um para sair à noite',
  'me mostra outras opções', 'quero algo fresco para o verão', 'gostei do segundo', 'quero um perfume marcante e sensual',
  'algo com baunilha', 'qual vocês recomendam pra presente?', 'prefiro algo mais leve', 'tem kit?',
  'vocês entregam em Blumenau?', 'qual o horario da loja', 'quero um perfume elegante', 'tem algo com cheiro de couro',
  'quero perfume intenso', 'spaicebomb', 'quero o spaice bomb', 'invicto', 'pegaso', 'scandal masculino', 'miss dior',
  'wod', 'lait blue', 'quero o malbce', 'quero perfume chnel', 'blê de chanel', 'agua de jo', 'caiaque',
  'frasco de sapatinho', 'perfume da dior', 'quero o elixir', 'quero o sauvage elixir', 'bad boy', 'badboy', 'lemale',
  'ABU011 e ABM083', 'abm060', 'quero o abu11', 'tem algum parecido com o baccarat?', 'baccarat rouge 540',
];
const GENEROS: (string | null)[] = [null, 'masculino', 'feminino', 'compartilhavel'];

function hits(query: string, products: CatalogProduct[]) {
  return findRealCatalogMatches(query, products, 5).map((h) => `${h.product.code}:${h.score.toFixed(4)}:${h.approximate ? 'aprox' : 'exato'}`);
}
function porGenero(gender: string | null) {
  if (!gender) return REAL;
  return REAL.filter((p) => p.genderProfile === gender || (gender !== 'compartilhavel' && p.genderProfile === 'compartilhavel'));
}
function matcher(query: string) {
  const r = matchPerfumeQuery(query) as Record<string, unknown> & { status: string };
  const ids = (list: unknown) => (Array.isArray(list) ? list.map((p: { id: string }) => p.id) : undefined);
  return JSON.stringify({ status: r.status, candidate: (r.candidate as { id?: string } | undefined)?.id, candidates: ids(r.candidates),
    siblings: ids(r.siblingVersions), reason: r.reason, confidence: typeof r.confidence === 'number' ? r.confidence.toFixed(6) : undefined });
}

function fotografia() {
  const out: Record<string, unknown> = {};
  for (const frase of FRASES) {
    out[frase] = {
      nomes: hits(frase, NOMES),
      real: GENEROS.map((g) => hits(frase, porGenero(g))),
      conhecidos: matcher(frase),
      pista: buildPerfumeHintContext(frase, 'welcome', null, REAL, [], []).summary,
      pistaSemelhante: buildPerfumeHintContext(frase, 'similar_ask_reference', 'quero algo parecido com', REAL, [], []).summary,
      lista: selectRelevantCatalogSubset(SNAPSHOT, { message: frase, maxAvailable: 10 }).availableProducts.map((p) => p.code),
    };
  }
  return out;
}

const ARQUIVO = new URL('./fixtures/busca-nomes-fotografia-20261210.json', import.meta.url);

test('busca de nomes: mesmo resultado de antes para todas as frases da fotografia (nada muda para o cliente)', () => {
  const agora = fotografia();
  if (process.env.GERAR_FOTOGRAFIA === '1') {
    fs.writeFileSync(ARQUIVO, JSON.stringify(agora, null, 1));
    return;
  }
  const antes = JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));
  assert.equal(Object.keys(antes).length, Object.keys(agora).length, 'mesmo número de frases');
  const diferentes = Object.keys(antes).filter((frase) => JSON.stringify(antes[frase]) !== JSON.stringify(agora[frase]));
  assert.deepEqual(diferentes, [], 'estas frases mudaram de resultado');
});

test('busca de nomes: repetir a mesma pergunta dá o mesmo resultado (a memória não muda nada)', () => {
  const primeira = fotografia();
  const segunda = fotografia();
  assert.deepEqual(segunda, primeira);
});
