import type { CatalogProduct } from '../src/domain/catalog.ts';
import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText, type RealCatalogSnapshot } from '../src/domain/realCatalog.ts';
import { detectConversationGender } from './genderClarification.ts';

/**
 * Busca por cheiro ("notas de oceano", "cheiro de baunilha"): quem decide se existe é o sistema,
 * olhando a planilha (família primeiro, depois notas), não a IA.
 * - Existe: mostra só perfumes com o cheiro (família primeiro), seguindo o gênero, e diz de onde veio cada um.
 * - Não existe para o gênero pedido: não mostra cards, diz que não temos e oferece algo parecido.
 * Só age quando reconhece o cheiro com segurança (palavras de mar, ou uma nota/família da própria planilha).
 */

type Gender = 'feminino' | 'masculino' | 'compartilhavel';

interface ScentConcept {
  /** Como o cheiro aparece na resposta: "cheiro de mar", "notas de baunilha". */
  label: string;
  /** Nome curto do cheiro ("mar", "baunilha"), para "não temos uma família de ...". */
  short: string;
  /** Como fica em "encontrei ... nas notas" ("cheiro de mar", "oud"). */
  inNotes: string;
  matchesFamily: (familyNorm: string) => boolean;
  /** Notas do perfume que combinam com o cheiro (nomes como estão na planilha). */
  matchingNotes: (product: CatalogProduct) => string[];
  /** Sugestão de algo parecido quando não existe. */
  related: { phrase: string; families: RegExp; offerLabel: string } | null;
}

export const SCENT_FRESH_OFFER_SIGNATURE = 'Quer que eu mostre opções frescas';

const FRESH_FAMILIES = /(citric|aromatic|fougere|aquatic|verde)/;

const SEA_REQUEST =
  /\b(ocean\w*|maresia|aquatic\w*|marinh\w*|brisa (do |da )?mar|(cheiro|aroma|nota|notas|perfume|fragrancia|frescor) (de|do|da) (mar|praia))\b/;

function productNotes(product: CatalogProduct): string[] {
  const pyramid = product.pyramid;
  const notes = [...(pyramid?.top ?? []), ...(pyramid?.heart ?? []), ...(pyramid?.base ?? [])];
  return notes.map((note) => String(note).trim()).filter(Boolean);
}

/** Cheiro de mar: notas de mar conhecidas + as que o dono aprovou no grupo "Mar" (aba "Notas" da planilha). */
function seaConcept(approvedSeaNotes: string[] = []): ScentConcept {
  const approved = new Set(approvedSeaNotes.map((note) => normalizeSearchableText(note)));
  return {
  label: 'cheiro de mar',
  short: 'mar',
  inNotes: 'cheiro de mar',
  matchesFamily: (familyNorm) => /(aquatic|marinh|ocean)/.test(familyNorm),
  matchingNotes: (product) =>
    productNotes(product).filter((note) => {
      const n = normalizeSearchableText(note);
      return /(ocean|aquatic|marinh|maresia|brisa marinha|\balgas?\b)/.test(n) || n === 'sal' || n === 'sal marinho' || approved.has(n);
    }),
  related: { phrase: 'O cheiro de mar costuma lembrar algo fresco.', families: FRESH_FAMILIES, offerLabel: 'como cítricos ou aromáticos' },
  };
}

// Palavras que costumam vir antes do cheiro: "notas de X", "cheiro de X", "com X", "que tenha X"...
const TRIGGER =
  /\b(?:(?:notas?|cheiro|aroma|toque|acorde|essencia|fragrancia|perfume)\s+(?:de|do|da|com)|com|tenha)\s+(?:notas?\s+de\s+)?/g;

// Adjetivos que não são uma nota específica: ficam com o fluxo normal (a IA).
const NOT_A_NOTE = new Set(['doce', 'doces', 'fresco', 'fresca', 'frescos', 'frescas', 'suave', 'intenso', 'intensa', 'forte', 'leve']);

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

const vocabCache = new WeakMap<CatalogProduct[], string[]>();
/** Notas e palavras de família da própria planilha (perfume novo cadastrado já entra). */
function catalogScentVocabulary(products: CatalogProduct[]): string[] {
  const cached = vocabCache.get(products);
  if (cached) return cached;
  const words = new Set<string>();
  for (const product of products) {
    for (const note of productNotes(product)) {
      const n = normalizeSearchableText(note).replace(/^notas?\s+/, '').trim();
      if (n.length >= 3) words.add(n);
      // Nome entre parênteses também vale: "Agarwood (Oud)" → oud.
      for (const alias of note.match(/\(([^)]+)\)/g) ?? []) {
        const a = normalizeSearchableText(alias.slice(1, -1));
        if (a.length >= 3) words.add(a);
      }
    }
    for (const word of normalizeSearchableText(product.familyLabel ?? '').split(/[^a-z]+/)) {
      if (word.length >= 5) words.add(word);
    }
  }
  const list = [...words].sort((a, b) => b.length - a.length);
  vocabCache.set(products, list);
  return list;
}

/** O termo citado logo depois de "notas de", "cheiro de", "com"... se for uma nota/família da planilha. */
function catalogTermAfterTrigger(text: string, vocab: string[]): string | null {
  for (const match of text.matchAll(TRIGGER)) {
    const tail = text.slice((match.index ?? 0) + match[0].length).trim();
    if (!tail) continue;
    for (const entry of vocab) {
      if (NOT_A_NOTE.has(entry)) continue;
      if (tail === entry || tail.startsWith(`${entry} `)) return entry;
    }
    const words = tail.split(' ');
    // Plural: "rosas" → rosa, "violetas" → violeta.
    for (const size of [3, 2, 1]) {
      const plural = words.slice(0, size).join(' ');
      if (plural.endsWith('s')) {
        const singular = plural.slice(0, -1);
        if (vocab.includes(singular) && !NOT_A_NOTE.has(singular)) return singular;
      }
    }
    for (const size of [3, 2, 1]) {
      const candidate = words.slice(0, size).join(' ');
      // Erro de digitação só em palavra comprida ("baunila" → baunilha); curta demais confunde ("limpo" ≠ limão).
      if (candidate.length < 7) continue;
      const limit = candidate.length >= 10 ? 2 : 1;
      const found = vocab.find((entry) => entry.length >= 6 && !NOT_A_NOTE.has(entry) && editDistance(candidate, entry) <= limit);
      if (found) return found;
    }
  }
  return null;
}

function catalogConcept(term: string): ScentConcept {
  const display = term;
  return {
    label: `notas de ${display}`,
    short: display,
    inNotes: display,
    matchesFamily: (familyNorm) => familyNorm.split(/[^a-z]+/).includes(term) || (term.includes(' ') && familyNorm.includes(term)),
    // "rosa" vale para Rosa, Rosa Branca, Rosa de Maio; não para Tuberosa, Pimenta Rosa ou Pau-rosa (outros cheiros).
    matchingNotes: (product) =>
      productNotes(product).filter((note) => {
        const n = normalizeSearchableText(note).replace(/^notas?\s+/, '').trim();
        const aliases = (note.match(/\(([^)]+)\)/g) ?? []).map((a) => normalizeSearchableText(a.slice(1, -1)));
        return n === term || n.startsWith(`${term} `) || aliases.includes(term);
      }),
    related: null,
  };
}

/** Qual cheiro o cliente pediu nesta mensagem (ou null se não der para ter certeza). */
export function detectScentConcept(message: string, products: CatalogProduct[], approvedSeaNotes: string[] = []): ScentConcept | null {
  const text = normalizeSearchableText(message);
  // Perfume de referência ou código citado: esses pedidos têm caminho próprio.
  if (/\bab[mfu]\s?\d{2,4}\b/.test(text)) return null;
  if (/\b(parecido|parecida|similar|semelhante|inspirado|inspirada|igual|lembra|referencia)\b/.test(text)) return null;
  if (SEA_REQUEST.test(text)) return seaConcept(approvedSeaNotes);
  const term = catalogTermAfterTrigger(text, catalogScentVocabulary(products));
  return term ? catalogConcept(term) : null;
}

interface Match {
  product: CatalogProduct;
  tier: 1 | 2;
  notes: string[];
}

function findMatches(concept: ScentConcept, products: CatalogProduct[]): Match[] {
  const out: Match[] = [];
  for (const product of products) {
    if (product.availabilityStatus && product.availabilityStatus !== 'disponivel') continue;
    const familyNorm = normalizeSearchableText(product.familyLabel ?? '');
    if (concept.matchesFamily(familyNorm)) {
      out.push({ product, tier: 1, notes: [] });
      continue;
    }
    const notes = concept.matchingNotes(product);
    if (notes.length) out.push({ product, tier: 2, notes });
  }
  return out.sort((a, b) => a.tier - b.tier);
}

function pickByGender(matches: Match[], gender: Gender | null): Match[] {
  const of = (g: Gender) => matches.filter((m) => m.product.genderProfile === g);
  const picked: Match[] = [];
  const take = (m: Match | undefined) => {
    if (m && picked.length < 3 && !picked.includes(m)) picked.push(m);
  };
  if (gender === 'compartilhavel') {
    of('compartilhavel').forEach(take);
  } else if (gender) {
    const specific = of(gender);
    const shared = of('compartilhavel');
    specific.slice(0, 2).forEach(take);
    shared.slice(0, 1).forEach(take);
    [...specific, ...shared].forEach(take);
  } else {
    (['feminino', 'masculino', 'compartilhavel'] as const).forEach((g) => take(of(g)[0]));
    matches.forEach(take);
  }
  return picked;
}

const GENDER_WORD: Record<Gender, string> = { feminino: 'feminino', masculino: 'masculino', compartilhavel: 'unissex' };
const LINE_WORD: Record<Gender, string> = { feminino: 'feminina', masculino: 'masculina', compartilhavel: 'unissex' };

function joinNames(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

function describeMatches(picked: Match[]): string {
  const parts: string[] = [];
  const byFamily = new Map<string, string[]>();
  for (const m of picked.filter((x) => x.tier === 1)) {
    const family = m.product.familyLabel ?? '';
    byFamily.set(family, [...(byFamily.get(family) ?? []), m.product.code ?? m.product.id]);
  }
  for (const [family, codes] of byFamily) {
    parts.push(codes.length > 1 ? `${joinNames(codes)} são da família ${family}.` : `${codes[0]} é da família ${family}.`);
  }
  const anyFamily = picked.some((x) => x.tier === 1);
  for (const m of picked.filter((x) => x.tier === 2)) {
    const names = [...new Set(m.notes.map((n) => n.toLowerCase()))];
    const notes = joinNames(names);
    const where = names.every((n) => n.startsWith('notas ')) ? notes : `${notes} entre as notas`;
    const code = m.product.code ?? m.product.id;
    parts.push(
      anyFamily
        ? `${code} é de outra família (${m.product.familyLabel}), mas tem ${where}.`
        : `${code}, da família ${m.product.familyLabel}, tem ${where}.`
    );
  }
  return parts.join(' ');
}

function reply(req: ChatApiRequest, text: string, products: CatalogProduct[], highlightedNotes?: Record<string, string[]>): ChatApiResponse {
  return {
    ...(highlightedNotes && Object.keys(highlightedNotes).length ? { highlightedNotes } : {}),
    replyText: text,
    flow: 'discover',
    step: products.length ? 'recommended' : (req.step ?? 'welcome'),
    profile: req.profile,
    recommendations: products,
    recommendationReasons: {},
    lastRecommendedIds: products.length ? products.map((p) => p.id) : (req.lastRecommendedIds ?? []),
    pendingQueryText: null,
    model: 'backend-busca-cheiro',
  };
}

function conversationGender(req: ChatApiRequest): Gender | null {
  return detectConversationGender(req.message, req.history ?? []) ?? req.profile?.genderHint ?? null;
}

const AFFIRMATIVE = /^(sim|s|quero|pode|claro|ok|isso|manda|mostra|pode ser|pode sim|quero sim|sim quero|sim por favor|por favor|gostaria|bora|vamos|com certeza)[!. ]*$/;

/** Cliente respondeu "sim" à oferta de opções frescas: mostra frescos (cítricos/aromáticos) do gênero dele. */
function freshOfferAccepted(req: ChatApiRequest, catalog: RealCatalogSnapshot): ChatApiResponse | null {
  const last = [...(req.history ?? [])].reverse().find((turn) => turn.sender === 'ab');
  if (!last || !last.text.includes(SCENT_FRESH_OFFER_SIGNATURE)) return null;
  if (!AFFIRMATIVE.test(normalizeSearchableText(req.message).trim())) return null;
  const gender = conversationGender(req);
  const excluded = new Set(req.lastRecommendedIds ?? []);
  const fresh: Match[] = catalog.availableProducts
    .filter((p) => !excluded.has(p.id) && FRESH_FAMILIES.test(normalizeSearchableText(p.familyLabel ?? '')))
    .map((product) => ({ product, tier: 1 as const, notes: [] }));
  const picked = pickByGender(fresh, gender);
  if (!picked.length) return null;
  const products = picked.map((m) => m.product);
  return reply(req, `Separei ${products.length === 1 ? '1 opção fresca' : `${products.length} opções frescas`}, de famílias cítricas e aromáticas. ${describeMatches(picked)}`, products);
}

/** Resposta da busca por cheiro, ou null quando a mensagem não é uma busca por cheiro reconhecida. */
export function buildScentReply(req: ChatApiRequest, catalog: RealCatalogSnapshot, approvedSeaNotes: string[] = []): ChatApiResponse | null {
  const accepted = freshOfferAccepted(req, catalog);
  if (accepted) return accepted;

  const concept = detectScentConcept(req.message, catalog.products, approvedSeaNotes);
  if (!concept) return null;

  const gender = conversationGender(req);
  const excluded = new Set(req.lastRecommendedIds ?? []);
  const all = findMatches(concept, catalog.availableProducts);
  const allowed = all.filter((m) => !excluded.has(m.product.id));
  const picked = pickByGender(allowed, gender);

  if (picked.length) {
    const products = picked.map((m) => m.product);
    const count = products.length === 1 ? '1 opção' : `${products.length} opções`;
    const intro = picked.some((m) => m.tier === 1)
      ? `Encontrei ${count} com ${concept.label}.`
      : `Não temos uma família olfativa de ${concept.short}, mas encontrei ${concept.inNotes} nas notas de ${count}.`;
    let missing = '';
    if ((gender === 'masculino' || gender === 'feminino') && !all.some((m) => m.product.genderProfile === 'compartilhavel')) {
      missing = ` Não temos opção unissex com ${concept.label}.`;
    }
    console.warn(`[cheiro] ${concept.label} (${gender ?? 'sem gênero'}): ${products.map((p) => p.code).join(', ')}`);
    // Notas a destacar no card: as que combinam com o cheiro pedido (também nos perfumes achados pela família).
    const highlighted: Record<string, string[]> = {};
    for (const m of picked) {
      const notes = m.tier === 2 ? m.notes : concept.matchingNotes(m.product);
      if (notes.length) highlighted[m.product.id] = notes;
    }
    return reply(req, `${intro} ${describeMatches(picked)}${missing}`, products, highlighted);
  }

  // Não existe (ou já foram todos mostrados) para esse gênero: diz que não temos e oferece algo parecido.
  const alreadyShown = all.some((m) => excluded.has(m.product.id) && (!gender || m.product.genderProfile === gender));
  const scope = gender ? ` ${GENDER_WORD[gender]}` : '';
  const head = alreadyShown
    ? `Já te mostrei todas as opções${scope} com ${concept.label} que temos no catálogo.`
    : `Não temos nenhum perfume${scope} com ${concept.label}, nem na família nem nas notas.`;
  const otherLines = gender
    ? (['masculino', 'feminino', 'compartilhavel'] as const).filter((g) => g !== gender && all.some((m) => m.product.genderProfile === g))
    : [];
  const elsewhere = otherLines.length ? ` Temos com ${concept.label} na linha ${joinNames(otherLines.map((g) => LINE_WORD[g]))}.` : '';
  const offer = concept.related
    ? ` ${concept.related.phrase} ${SCENT_FRESH_OFFER_SIGNATURE}${scope ? ` ${scope.trim()}` : ''}, ${concept.related.offerLabel}?`
    : ' Quer que eu sugira algo parecido? Me diga se prefere algo mais fresco, doce, floral ou amadeirado.';
  console.warn(`[cheiro] ${concept.label} (${gender ?? 'sem gênero'}): nenhum perfume encontrado`);
  return reply(req, `${head}${elsewhere}${offer}`, []);
}
