import {
  type CatalogProduct,
  DEMO_RECOMMENDATION_SLOTS,
  type IntensityLevel,
  type OccasionTag,
  type OlfactoryFamily,
  getCatalogItemById,
} from './catalog.ts';
import {
  type KnownReferencePerfume,
  type PerfumeMatchResult,
  formatPerfumeDisplay,
  getSiblingVersions,
  matchPerfumeQuery,
  normalizePerfumeText,
} from './perfumeMatcher.ts';

export type ConsultationFlow = 'idle' | 'discover' | 'similar' | 'gift';

export type ConsultationStep =
  | 'welcome'
  | 'discover_occasion'
  | 'discover_family'
  | 'discover_intensity'
  | 'similar_ask_reference'
  | 'similar_confirm_perfume'
  | 'similar_choose_candidate'
  | 'similar_clarify_unknown'
  | 'gift_ask_recipient'
  | 'gift_ask_style'
  | 'recommended';

export type MascotMood = 'welcoming' | 'listening' | 'thinking' | 'recommending';

export interface QuickReplyOption {
  label: string;
  value: string;
}

export interface ConsultationProfile {
  goalLabel: string | null;
  occasionLabel: string | null;
  familyLabel: string | null;
  intensityLabel: string | null;
  recipientLabel: string | null;
  referenceNote: string | null;
  occasionTag: OccasionTag | null;
  preferredFamily: OlfactoryFamily | null;
  preferredIntensity: IntensityLevel | null;
  genderHint: 'feminino' | 'masculino' | null;
}

export interface ChatMessageWhatsAppCta {
  href: string;
  label: string;
}

export interface ChatMessage {
  id: string;
  sender: 'ab' | 'visitor';
  text: string;
  timestamp: string;
  recommendations?: CatalogProduct[];
  recommendationReasons?: Record<string, string>;
  /** Notas a destacar em cada card (id do perfume → nomes das notas). */
  highlightedNotes?: Record<string, string[]>;
  whatsappCta?: ChatMessageWhatsAppCta;
}

export interface ConsultationState {
  flow: ConsultationFlow;
  step: ConsultationStep;
  profile: ConsultationProfile;
  lastRecommendedIds: string[];
  pendingCandidate: KnownReferencePerfume | null;
  pendingCandidates: KnownReferencePerfume[];
  pendingQueryText: string | null;
  messages: ChatMessage[];
}

export interface StarterSuggestion {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
}

export const STARTER_SUGGESTIONS: StarterSuggestion[] = [
  {
    id: 'discover',
    title: 'Descobrir meu perfume',
    subtitle: 'Conte sua rotina, estilo e o que você gosta de sentir',
    prompt: 'Descobrir meu perfume',
  },
  {
    id: 'similar',
    title: 'Encontrar um perfume parecido com o que já uso',
    subtitle: 'Diga o nome ou o estilo do perfume que você já ama',
    prompt: 'Encontrar um perfume parecido com o que já uso',
  },
  {
    id: 'gift',
    title: 'Escolher um presente',
    subtitle: 'Encontre a direção olfativa ideal para surpreender alguém especial',
    prompt: 'Escolher um presente',
  },
];

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s&'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createEmptyProfile(): ConsultationProfile {
  return {
    goalLabel: null,
    occasionLabel: null,
    familyLabel: null,
    intensityLabel: null,
    recipientLabel: null,
    referenceNote: null,
    occasionTag: null,
    preferredFamily: null,
    preferredIntensity: null,
    genderHint: null,
  };
}

export function createInitialConsultationState(now: Date = new Date()): ConsultationState {
  return {
    flow: 'idle',
    step: 'welcome',
    profile: createEmptyProfile(),
    lastRecommendedIds: [],
    pendingCandidate: null,
    pendingCandidates: [],
    pendingQueryText: null,
    messages: [
      {
        id: 'ab-welcome',
        sender: 'ab',
        timestamp: formatTimeLabel(now),
        text: 'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?',
      },
    ],
  };
}

function detectFamily(norm: string): { family: OlfactoryFamily; label: string } | null {
  if (/(citric|fresc|limao|bergamot|verao|calor|refrescant|leve e fresco|agua|aquatic)/.test(norm)) {
    return { family: 'citrico', label: 'Cítrico & Fresco' };
  }
  if (/(floral|flor|rosa|peonia|jasmim|laranjeira|neroli|romantic|delicad)/.test(norm)) {
    return { family: 'floral', label: 'Floral' };
  }
  if (/(doce|adocicad|baunilha|gourmand|ambar|oriental|tonka|quente|caramelo|cremoso)/.test(norm)) {
    return { family: 'oriental', label: 'Oriental & Adocicado' };
  }
  if (/(amadeirad|madeira|cedro|vetiver|especiar|couro|oud|seco|terroso)/.test(norm)) {
    return { family: 'amadeirado', label: 'Amadeirado & Especiado' };
  }
  if (/(cha branco|bambu|lavanda|salvia|verde|botanic|figo|cheiro de banho|limpo|herbal|aromatic|confort)/.test(norm)) {
    return { family: 'aromatico', label: 'Aromático & Limpo' };
  }
  return null;
}

function detectOccasion(norm: string): { tag: OccasionTag; label: string } | null {
  if (/(trabalh|escritor|reuniao|corporativ|dia a dia|rotina|todo dia|diario|faculdade)/.test(norm)) {
    return { tag: 'trabalho', label: 'Dia a dia e trabalho' };
  }
  if (/(calor|verao|praia|sol|muito quente|dia quente)/.test(norm)) {
    return { tag: 'verao', label: 'Dias quentes e verão' };
  }
  if (/(encontro|jantar|namor|romantic|sair a dois)/.test(norm)) {
    return { tag: 'encontro', label: 'Encontros e jantares' };
  }
  if (/(casamento|festa|formatura|evento|balada|noite|noturn|frio|inverno)/.test(norm)) {
    return { tag: 'noite', label: 'Noite e eventos especiais' };
  }
  return null;
}

function detectIntensity(norm: string): { level: IntensityLevel; label: string } | null {
  if (/(suave|discret|leve|intimist|nao incomod|enxaquec|fraquinh|delicad)/.test(norm)) {
    return { level: 'suave', label: 'Suave e discreta' };
  }
  if (/(marcant|forte|intens|rastro|presenca|chamar atencao|bastante)/.test(norm)) {
    return { level: 'marcante', label: 'Marcante com presença' };
  }
  if (/(moderad|equilibrad|meio termo|versatil)/.test(norm)) {
    return { level: 'moderada', label: 'Moderada e equilibrada' };
  }
  return null;
}

function detectGenderHint(norm: string): 'feminino' | 'masculino' | null {
  if (/(feminin|(^|[^a-z])fem([^a-z]|$)|mulher|mae|esposa|namorada|amiga|irma|tia|vo|avo|dela|para ela)/.test(norm)) {
    return 'feminino';
  }
  if (/(masculin|(^|[^a-z])masc([^a-z]|$)|homem|pai|marido|namorado|amigo|irmao|tio|dele|para ele)/.test(norm)) {
    return 'masculino';
  }
  return null;
}

function detectRecipient(norm: string): { label: string; genderHint: 'feminino' | 'masculino' | null } | null {
  if (/\bmae\b/.test(norm)) return { label: 'Para sua mãe', genderHint: 'feminino' };
  if (/\bpai\b/.test(norm)) return { label: 'Para seu pai', genderHint: 'masculino' };
  if (/(namorada|esposa|companheira|noiva)/.test(norm)) {
    return { label: 'Para esposa ou namorada', genderHint: 'feminino' };
  }
  if (/(namorado|marido|companheiro|noivo)/.test(norm)) {
    return { label: 'Para marido ou namorado', genderHint: 'masculino' };
  }
  if (/\bamiga\b|\birma\b/.test(norm)) return { label: 'Para uma amiga ou irmã', genderHint: 'feminino' };
  if (/\bamigo\b|\birmao\b/.test(norm)) return { label: 'Para um amigo ou irmão', genderHint: 'masculino' };
  if (/(colega|chefe|professor|professora|cliente|neutro|compartilhavel)/.test(norm)) {
    return { label: 'Presente versátil / colega', genderHint: null };
  }
  if (/(mulher|feminino|para ela)/.test(norm)) return { label: 'Presente feminino', genderHint: 'feminino' };
  if (/(homem|masculino|para ele)/.test(norm)) return { label: 'Presente masculino', genderHint: 'masculino' };
  return null;
}

function findDemoSlotMentioned(norm: string): CatalogProduct | null {
  for (const slot of DEMO_RECOMMENDATION_SLOTS) {
    const normalizedName = normalizeText(slot.name);
    if (norm.includes(normalizedName)) {
      return slot;
    }
  }
  return null;
}

function isDifferentVersionReply(norm: string): boolean {
  return /(outra versao|versao diferente|outro da mesma linha|nao e essa versao|outra concentracao|outro flanker|versao dele|outra dele)/.test(
    norm
  );
}

function isNegativeReply(norm: string): boolean {
  return /^(nao|n|negativo|errado|nenhum|nenhum desses|nao e esse|nao e essa|e outro|outro perfume|outro)\b/.test(
    norm
  );
}

function isAffirmativeConfirmation(
  norm: string,
  candidate: KnownReferencePerfume
): boolean {
  if (isNegativeReply(norm) || isDifferentVersionReply(norm)) {
    return false;
  }
  if (
    /^(sim|s|isso|isso mesmo|exato|exatamente|e esse|e esse mesmo|esse mesmo|esse ai|esse|correto|certo|positivo|aham|uhum|com certeza|pode continuar|pode seguir|confirmo|confirmado|acertou|bingo|perfeito|ok|beleza|exatamente esse)\b/.test(
      norm
    )
  ) {
    return true;
  }
  const candName = normalizePerfumeText(candidate.name);
  return norm === candName || norm === `${candName} ${normalizePerfumeText(candidate.brand)}`;
}

function hasExplicitPerfumeReferenceCue(norm: string): boolean {
  return /(gosto do\b|gosto da\b|uso o\b|uso a\b|ja uso\b|parecido com|similar ao|similar a\b|igual ao|lembra o\b|amo o\b|amo a\b|adoro o\b|adoro a\b|meu favorito|meu perfume|perfume do\b|perfume da\b|frasco de|formato de|sapatinho|barrinha de ouro|trofeu|perna pra cima)/.test(
    norm
  );
}

function matchCandidateSelection(
  rawInput: string,
  candidates: KnownReferencePerfume[]
): KnownReferencePerfume | null {
  const norm = normalizePerfumeText(rawInput);
  if (!norm) return null;

  // Ordinal selection ("1", "2", "primeiro", "segundo", etc.)
  const ordinals: Array<[RegExp, number]> = [
    [/^(1|primeiro|primeira|opcao 1|o primeiro|a primeira)$/, 0],
    [/^(2|segundo|segunda|opcao 2|o segundo|a segunda)$/, 1],
    [/^(3|terceiro|terceira|opcao 3|o terceiro|a terceira)$/, 2],
    [/^(4|quarto|quarta|opcao 4|o quarto|a quarta)$/, 3],
  ];
  for (const [pattern, idx] of ordinals) {
    if (pattern.test(norm) && candidates[idx]) {
      return candidates[idx];
    }
  }

  // Exact or substring match against candidate name / brand / versionLabel / aliases
  let bestCandidate: KnownReferencePerfume | null = null;
  let bestScore = 0;

  for (const candidate of candidates) {
    const nameNorm = normalizePerfumeText(candidate.name);
    const brandNorm = normalizePerfumeText(candidate.brand);
    const versionNorm = candidate.versionLabel
      ? normalizePerfumeText(candidate.versionLabel)
      : '';
    const fullLabel = `${nameNorm} ${brandNorm}`;

    if (norm === nameNorm || norm === fullLabel) {
      return candidate;
    }

    if (norm.includes(nameNorm)) {
      // Prefer longer/more specific candidate name (e.g. "Acqua di Giò Parfum" over "Acqua di Giò")
      const score = 1.0 + nameNorm.length * 0.001;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
      continue;
    }

    if (versionNorm && (norm === versionNorm || norm.includes(versionNorm))) {
      const score = 0.95 + versionNorm.length * 0.001;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
      continue;
    }

    // Check distinctive tokens inside candidate name/version/aliases (e.g. "black", "elixir", "rose", "urbe", "oud", "blush")
    const candidateTokens = Array.from(
      new Set([
        ...nameNorm.split(' '),
        ...versionNorm.split(' '),
        ...candidate.aliases.flatMap((a) => normalizePerfumeText(a).split(' ')),
      ])
    ).filter((t) => t.length >= 3);

    const sharedByAll = (token: string) =>
      candidates.length >= 2 &&
      candidates.every((c) => normalizePerfumeText(c.name).includes(token));

    const distinctiveHits = candidateTokens.filter(
      (token) =>
        !sharedByAll(token) &&
        new RegExp(`(?:^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(norm)
    );
    if (distinctiveHits.length > 0) {
      const score = 0.8 + distinctiveHits.length * 0.05;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
    }
  }

  return bestScore >= 0.8 ? bestCandidate : null;
}

function buildConfirmedPerfumeResponse(
  perfume: KnownReferencePerfume,
  nextProfile: ConsultationProfile
): {
  profile: ConsultationProfile;
  replyText: string;
  recommendations: CatalogProduct[];
  recommendationReasons: Record<string, string>;
  nextRecommendedIds: string[];
  quickReplies: QuickReplyOption[];
} {
  const display = formatPerfumeDisplay(perfume);
  const updatedProfile: ConsultationProfile = {
    ...nextProfile,
    goalLabel: 'Perfume parecido com favorito',
    referenceNote: display,
  };

  const matchedSlots = perfume.recommendedSlotIds
    .map((id) => getCatalogItemById(id))
    .filter((item): item is CatalogProduct => Boolean(item));

  const recommendationReasons = Object.fromEntries(
    matchedSlots.map((slot) => [
      slot.id,
      `Alinhado ao perfil ${perfume.olfactoryFamilySummary} de ${perfume.name} (${perfume.vibeDescription}). ${slot.consultantGuidance}`,
    ])
  );

  const replyText =
    `Perfeito, obrigado por confirmar! Analisando o perfil olfativo do ${display}, ele segue uma proposta ${perfume.olfactoryFamilySummary}, marcada por ${perfume.vibeDescription}.\n\n` +
    'Assim que o catálogo oficial da Artesanal Blumenau estiver conectado, farei a busca direta pelas fragrâncias reais da loja nessa mesma direção olfativa (sempre confirmando disponibilidade real no catálogo). ' +
    'Enquanto estamos em modo demonstrativo, separei abaixo dois exemplos demonstrativos da direção olfativa correspondente — sem inventar nomes comerciais, notas ou disponibilidade da loja:';

  const quickReplies: QuickReplyOption[] = [
    { label: 'Prefiro uma direção mais suave', value: 'Quero uma opção mais suave que essa' },
    { label: 'Prefiro uma direção mais marcante', value: 'Quero uma opção mais marcante que essa' },
    { label: 'Citar outro perfume', value: 'Encontrar um perfume parecido com o que já uso' },
  ];

  return {
    profile: updatedProfile,
    replyText,
    recommendations: matchedSlots,
    recommendationReasons,
    nextRecommendedIds: matchedSlots.map((slot) => slot.id),
    quickReplies,
  };
}

function buildPerfumeMatchTurn(
  result: Exclude<PerfumeMatchResult, { status: 'unknown' }>,
  state: ConsultationState,
  visitorMessage: ChatMessage,
  nextProfile: ConsultationProfile,
  timestamp: string
): ConsultationState {
  if (result.status === 'single_confirm') {
    const display = formatPerfumeDisplay(result.candidate);
    const allVersions = [result.candidate, ...result.siblingVersions];
    const quickReplies: QuickReplyOption[] = [
      { label: 'Sim, é esse mesmo', value: 'Sim, é esse mesmo' },
    ];
    if (result.siblingVersions.length > 0) {
      quickReplies.push({
        label: 'É outra versão dele',
        value: 'É outra versão desse perfume',
      });
    }
    quickReplies.push({
      label: 'Quero digitar o nome',
      value: 'Quero digitar o nome',
    });

    return finalizeTurn(state, visitorMessage, {
      flow: 'similar',
      step: 'similar_confirm_perfume',
      profile: {
        ...nextProfile,
        goalLabel: 'Perfume parecido com favorito',
      },
      lastRecommendedIds: state.lastRecommendedIds,
      pendingCandidate: result.candidate,
      pendingCandidates: allVersions,
      pendingQueryText: visitorMessage.text,
      replyText: `Você está falando do ${display}? É esse mesmo?`,
      quickReplies,
      timestamp,
    });
  }

  // status === 'multiple_choices'
  const candidates = result.candidates;
  const brandSet = new Set(candidates.map((c) => c.brand));
  const singleBrand = brandSet.size === 1 ? candidates[0].brand : null;
  const brandPrep = singleBrand === 'O Boticário' ? 'de' : 'da';

  const intro =
    result.reason === 'versions'
      ? `Encontrei versões diferentes dessa fragrância${
          singleBrand ? ` (${brandPrep} ${singleBrand})` : ''
        }, e cada uma tem um perfil olfativo próprio. Qual delas é a que você gosta ou usa?`
      : result.reason === 'brand_or_clue'
      ? 'Encontrei algumas possibilidades conhecidas com essas características. Alguma destas é o perfume que você procura?'
      : 'Encontrei mais de uma possibilidade parecida com o nome que você citou. Qual destes perfumes é o que você procura?';

  const listLines = candidates
    .map((c, idx) => `${idx + 1}. ${formatPerfumeDisplay(c)}`)
    .join('\n');

  const quickReplies: QuickReplyOption[] = [
    ...candidates.map((c) => ({
      label: `${c.name} (${c.brand})`,
      value: `${c.name} (${c.brand})`,
    })),
    { label: 'Quero digitar o nome', value: 'Quero digitar o nome' },
  ];

  return finalizeTurn(state, visitorMessage, {
    flow: 'similar',
    step: 'similar_choose_candidate',
    profile: {
      ...nextProfile,
      goalLabel: 'Perfume parecido com favorito',
    },
    lastRecommendedIds: state.lastRecommendedIds,
    pendingCandidate: null,
    pendingCandidates: candidates,
    pendingQueryText: visitorMessage.text,
    replyText: `${intro}\n\n${listLines}`,
    quickReplies,
    timestamp,
  });
}

function buildUnknownPerfumeClarificationTurn(
  state: ConsultationState,
  visitorMessage: ChatMessage,
  nextProfile: ConsultationProfile,
  timestamp: string,
  previousQuery: string | null
): ConsultationState {
  const replyText =
    'Quero ter certeza de identificar o perfume certinho antes de continuar, sem chutar nenhuma opção!\n\n' +
    'Você lembra de mais algum detalhe sobre ele — como a marca, a versão (por exemplo, tradicional, intense, elixir ou cor) ou alguma característica do frasco e da embalagem? Se preferir, também pode me contar o estilo do cheiro (fresco, floral, amadeirado ou adocicado).';

  return finalizeTurn(state, visitorMessage, {
    flow: 'similar',
    step: 'similar_clarify_unknown',
    profile: {
      ...nextProfile,
      goalLabel: 'Perfume parecido com favorito',
    },
    lastRecommendedIds: state.lastRecommendedIds,
    pendingCandidate: null,
    pendingCandidates: [],
    pendingQueryText: previousQuery ? `${previousQuery} ${visitorMessage.text}` : visitorMessage.text,
    replyText,
    quickReplies: [
      { label: 'Mais fresco e cítrico', value: 'Ele é mais fresco e cítrico' },
      { label: 'Mais floral elegante', value: 'Ele é mais floral elegante' },
      { label: 'Mais amadeirado', value: 'Ele é mais amadeirado' },
      { label: 'Mais doce e marcante', value: 'Ele é mais doce e marcante' },
    ],
    timestamp,
  });
}

export function scoreRecommendationSlots(
  profile: ConsultationProfile,
  excludeIds: string[] = []
): CatalogProduct[] {
  const scored = DEMO_RECOMMENDATION_SLOTS.map((slot) => {
    let score = 0;

    if (profile.preferredFamily) {
      if (slot.family === profile.preferredFamily) score += 6;
      if (profile.preferredFamily === 'citrico' && slot.family === 'aromatico') score += 2.5;
      if (profile.preferredFamily === 'aromatico' && slot.family === 'citrico') score += 2;
      if (profile.preferredFamily === 'amadeirado' && slot.family === 'aromatico') score += 2;
      if (profile.preferredFamily === 'oriental' && slot.family === 'amadeirado') score += 1.5;
      if (profile.preferredFamily === 'floral' && slot.family === 'oriental') score += 1.5;
    }

    if (profile.occasionTag) {
      if (slot.occasions.includes(profile.occasionTag)) score += 4;
      if (profile.occasionTag === 'trabalho' && slot.occasions.includes('dia_a_dia')) score += 2;
      if (profile.occasionTag === 'noite' && slot.occasions.includes('festa')) score += 2;
    }

    if (profile.preferredIntensity) {
      if (slot.intensity === profile.preferredIntensity) score += 4;
      else if (
        (profile.preferredIntensity === 'suave' && slot.intensity === 'moderada') ||
        (profile.preferredIntensity === 'marcante' && slot.intensity === 'moderada')
      ) {
        score += 1;
      }
    }

    if (profile.genderHint) {
      if (slot.genderProfile === profile.genderHint) score += 3.5;
      else if (slot.genderProfile === 'compartilhavel') score += 2.2;
      else score -= 3;
    }

    if (profile.goalLabel === 'Escolher um presente' && slot.occasions.includes('presente_seguro')) {
      score += 2.5;
    }

    if (excludeIds.includes(slot.id)) {
      score -= 8;
    }

    return { slot, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((item) => item.slot);
}

function buildRecommendationReasons(
  slots: CatalogProduct[],
  profile: ConsultationProfile
): Record<string, string> {
  const reasons: Record<string, string> = {};
  for (const slot of slots) {
    const parts: string[] = [];
    if (profile.occasionLabel) {
      parts.push(`conversa bem com ${profile.occasionLabel.toLowerCase()}`);
    }
    if (profile.familyLabel && slot.familyLabel === profile.familyLabel) {
      parts.push(`segue exatamente a família ${slot.familyLabel.toLowerCase()} que você comentou`);
    } else {
      parts.push(`oferece uma alternativa complementar em ${slot.familyLabel.toLowerCase()}`);
    }
    reasons[slot.id] = `${slot.consultantGuidance} Além disso, ${parts.join(' e ')}.`;
  }
  return reasons;
}

export function processVisitorMessage(
  state: ConsultationState,
  rawInput: string,
  now: Date = new Date()
): ConsultationState {
  const trimmed = rawInput.trim();
  if (!trimmed) return state;

  const norm = normalizeText(trimmed);
  const timestamp = formatTimeLabel(now);
  const visitorMessage: ChatMessage = {
    id: `visitor-${state.messages.length + 1}`,
    sender: 'visitor',
    text: trimmed,
    timestamp,
  };

  const nextProfile: ConsultationProfile = { ...state.profile };
  let nextFlow: ConsultationFlow = state.flow;
  let nextStep: ConsultationStep = state.step;
  let replyText = '';
  let recommendations: CatalogProduct[] | undefined;
  let recommendationReasons: Record<string, string> | undefined;
  let quickReplies: QuickReplyOption[] | undefined;
  let nextRecommendedIds = state.lastRecommendedIds;

  // 0. Direct free-typing request ("Quero digitar o nome")
  if (/(quero digitar o nome|digitar o nome|escrever o nome|digitar outro nome)/.test(norm)) {
    return finalizeTurn(state, visitorMessage, {
      flow: 'similar',
      step: 'similar_ask_reference',
      profile: nextProfile,
      lastRecommendedIds: state.lastRecommendedIds,
      replyText:
        'Claro! Pode digitar livremente o nome do perfume no campo abaixo — não precisa se preocupar com a escrita exata.',
      quickReplies: [],
      timestamp,
    });
  }

  // Opportunistic profile extraction from any message
  const detectedFamily = detectFamily(norm);
  const detectedOccasion = detectOccasion(norm);
  const detectedIntensity = detectIntensity(norm);
  const detectedGender = detectGenderHint(norm);
  const detectedRecipient = detectRecipient(norm);

  if (detectedFamily) {
    nextProfile.preferredFamily = detectedFamily.family;
    nextProfile.familyLabel = detectedFamily.label;
  }
  if (detectedOccasion) {
    nextProfile.occasionTag = detectedOccasion.tag;
    nextProfile.occasionLabel = detectedOccasion.label;
  }
  if (detectedIntensity) {
    nextProfile.preferredIntensity = detectedIntensity.level;
    nextProfile.intensityLabel = detectedIntensity.label;
  }
  if (detectedGender) {
    nextProfile.genderHint = detectedGender;
  }
  if (detectedRecipient && (state.flow === 'gift' || /(presente|presentear|dar de presente)/.test(norm))) {
    nextProfile.recipientLabel = detectedRecipient.label;
    if (detectedRecipient.genderHint) {
      nextProfile.genderHint = detectedRecipient.genderHint;
    }
  }

  // 1. Check if visitor asked directly about one of the demonstrative slots
  const mentionedSlot = findDemoSlotMentioned(norm);
  if (mentionedSlot && !/(parecido|similar|lembra)/.test(norm)) {
    replyText =
      `Sobre o ${mentionedSlot.name}: este cartão é um exemplo demonstrativo da família ${mentionedSlot.familyLabel}.\n\n` +
      `${mentionedSlot.consultantGuidance}\n\n` +
      'Como o catálogo oficial da Artesanal Blumenau ainda não está conectado neste protótipo, ainda não exibo nome comercial, código, notas olfativas exatas, fixação, disponibilidade ou preço — esses campos já estão estruturados no cartão para receber os dados reais da loja na próxima etapa.';
    recommendations = [mentionedSlot];
    recommendationReasons = { [mentionedSlot.id]: mentionedSlot.consultantGuidance };
    nextRecommendedIds = [mentionedSlot.id];
    nextStep = 'recommended';
    quickReplies = [
      { label: 'Explorar perfil mais suave', value: 'Quero uma opção mais suave que essa' },
      { label: 'Explorar perfil mais marcante', value: 'Quero uma opção mais marcante que essa' },
      { label: 'Dicas gerais de aplicação', value: 'Como aplicar perfume da melhor forma?' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  const isInSimilarRecognitionStep =
    state.step === 'similar_confirm_perfume' ||
    state.step === 'similar_choose_candidate' ||
    state.step === 'similar_clarify_unknown' ||
    state.step === 'similar_ask_reference';

  // 2. General perfumery tips (guarded so "EDP"/"EDT" inside perfume names like "Sauvage EDP" is NOT hijacked)
  const isConcentrationQuestionOnly =
    /(edp|eau de parfum|edt)/.test(norm) &&
    !isInSimilarRecognitionStep &&
    matchPerfumeQuery(trimmed).status === 'unknown';
  if (
    /(fixacao|fixa|dura quanto|durar mais|como aplicar|onde passar|borrifar)/.test(norm) ||
    isConcentrationQuestionOnly
  ) {
    replyText =
      'Boa pergunta! Na perfumaria em geral, o comportamento na pele varia conforme a família olfativa e o tipo de pele de cada pessoa — caminhos cítricos costumam ser naturalmente mais leves, enquanto perfis amadeirados e orientais tendem a permanecer mais presentes.\n\n' +
      'Alguns cuidados simples ajudam qualquer fragrância a evoluir melhor:\n' +
      '• Hidrate a pele antes com um hidratante neutro.\n' +
      '• Aplique nos pontos de pulsação (pulsos, nuca e atrás das orelhas) sem esfregar os pulsos após borrifar.\n\n' +
      'Observação: ainda não informo dados específicos de fixação ou concentração dos produtos da Artesanal Blumenau porque o catálogo oficial ainda não está conectado. Você prefere uma sensação mais suave ou mais marcante no dia a dia?';
    quickReplies = [
      { label: 'Prefiro suave e discreto', value: 'Prefiro um perfil suave e discreto para o dia' },
      { label: 'Prefiro marcante com presença', value: 'Prefiro um perfil marcante com presença' },
      { label: 'Descobrir meu perfume', value: 'Descobrir meu perfume' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  // 3. Honest answer for prices, stock, availability, codes, or store catalog details
  // (guarded so bottle/packaging clues like "frasco de gota dourada" are NOT hijacked)
  const isStoreCommercialQuestion =
    /(preco|valor|quanto custa|tamanho|quantos ml|\bml\b|estoque|disponiv|codigo|sku|comprar|catalogo real)/.test(
      norm
    );
  if (
    isStoreCommercialQuestion &&
    !detectedFamily &&
    !detectedOccasion &&
    !isInSimilarRecognitionStep
  ) {
    replyText =
      'Por enquanto, estou operando em modo demonstrativo e ainda não conectado ao catálogo oficial da Artesanal Blumenau. Por isso, não informo preços, códigos, volumes, disponibilidade em estoque ou fichas técnicas de produtos específicos.\n\n' +
      'Mesmo assim, já posso conversar com você para descobrir a família olfativa, intensidade e ocasião ideais — assim, quando o catálogo real estiver conectado, as indicações certas aparecerão automaticamente nos cartões. Quer mapear seu perfil agora?';
    quickReplies = [
      { label: 'Descobrir meu perfume', value: 'Descobrir meu perfume' },
      { label: 'Parecido com o que já uso', value: 'Encontrar um perfume parecido com o que já uso' },
      { label: 'Escolher um presente', value: 'Escolher um presente' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  // 4. Explicit starter intents
  const isStarterDiscover =
    norm === 'descobrir meu perfume' ||
    /(descobrir meu perfume|nao sei qual perfume|me ajuda a escolher um perfume para mim)/.test(norm);
  const isStarterSimilarPromptOnly =
    norm === 'encontrar um perfume parecido com o que ja uso' ||
    norm === 'parecido com o que ja uso';
  const isStarterSimilar =
    isStarterSimilarPromptOnly ||
    /(parecido com o que ja uso|parecido com|similar ao|igual ao|lembra o|uso o perfume|ja uso)/.test(
      norm
    );
  const isStarterGift =
    norm === 'escolher um presente' ||
    /(escolher um presente|dar de presente|presentear|presente para)/.test(norm);

  // 5A. Handle confirmation step BEFORE continuing analysis
  if (state.step === 'similar_confirm_perfume' && state.pendingCandidate) {
    if (isAffirmativeConfirmation(norm, state.pendingCandidate)) {
      const confirmed = buildConfirmedPerfumeResponse(state.pendingCandidate, nextProfile);
      return finalizeTurn(state, visitorMessage, {
        flow: 'similar',
        step: 'recommended',
        profile: confirmed.profile,
        lastRecommendedIds: confirmed.nextRecommendedIds,
        replyText: confirmed.replyText,
        recommendations: confirmed.recommendations,
        recommendationReasons: confirmed.recommendationReasons,
        quickReplies: confirmed.quickReplies,
        timestamp,
      });
    }

    if (isDifferentVersionReply(norm)) {
      const siblings = [
        state.pendingCandidate,
        ...getSiblingVersions(state.pendingCandidate),
      ];
      if (siblings.length >= 2) {
        return buildPerfumeMatchTurn(
          { status: 'multiple_choices', candidates: siblings, reason: 'versions' },
          state,
          visitorMessage,
          nextProfile,
          timestamp
        );
      }
      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        null
      );
    }

    if (isNegativeReply(norm)) {
      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        null
      );
    }

    // If visitor typed another perfume name or clue directly instead of yes/no
    const retryMatch = matchPerfumeQuery(trimmed);
    if (retryMatch.status !== 'unknown') {
      return buildPerfumeMatchTurn(retryMatch, state, visitorMessage, nextProfile, timestamp);
    }

    return buildUnknownPerfumeClarificationTurn(
      state,
      visitorMessage,
      nextProfile,
      timestamp,
      null
    );
  }

  // 5B. Handle multi-candidate / version selection step
  if (state.step === 'similar_choose_candidate' && state.pendingCandidates.length > 0) {
    if (isNegativeReply(norm)) {
      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        null
      );
    }

    const picked = matchCandidateSelection(trimmed, state.pendingCandidates);
    if (picked) {
      const confirmed = buildConfirmedPerfumeResponse(picked, nextProfile);
      return finalizeTurn(state, visitorMessage, {
        flow: 'similar',
        step: 'recommended',
        profile: confirmed.profile,
        lastRecommendedIds: confirmed.nextRecommendedIds,
        replyText: confirmed.replyText,
        recommendations: confirmed.recommendations,
        recommendationReasons: confirmed.recommendationReasons,
        quickReplies: confirmed.quickReplies,
        timestamp,
      });
    }

    const alternateMatch = matchPerfumeQuery(trimmed);
    if (alternateMatch.status !== 'unknown') {
      return buildPerfumeMatchTurn(alternateMatch, state, visitorMessage, nextProfile, timestamp);
    }

    return buildUnknownPerfumeClarificationTurn(
      state,
      visitorMessage,
      nextProfile,
      timestamp,
      null
    );
  }

  // 5C. Handle clarification follow-up when perfume wasn't identified earlier
  if (state.step === 'similar_clarify_unknown') {
    if (!isStarterDiscover && !isStarterGift && !isStarterSimilarPromptOnly) {
      const directMatch = matchPerfumeQuery(trimmed);
      if (directMatch.status !== 'unknown') {
        return buildPerfumeMatchTurn(directMatch, state, visitorMessage, nextProfile, timestamp);
      }
      if (state.pendingQueryText) {
        const combinedMatch = matchPerfumeQuery(`${state.pendingQueryText} ${trimmed}`);
        if (combinedMatch.status !== 'unknown') {
          return buildPerfumeMatchTurn(combinedMatch, state, visitorMessage, nextProfile, timestamp);
        }
      }

      // If visitor chose to describe olfactory style instead of perfume name
      if (detectedFamily || detectedIntensity) {
        const recs = scoreRecommendationSlots(nextProfile);
        const reasons = buildRecommendationReasons(recs, nextProfile);
        return finalizeTurn(state, visitorMessage, {
          flow: 'similar',
          step: 'recommended',
          profile: nextProfile,
          lastRecommendedIds: recs.map((r) => r.id),
          replyText:
            'Mesmo sem identificar com segurança o nome exato do perfume de referência, consigo te ajudar pelo estilo olfativo que você descreveu!\n\n' +
            'Como o catálogo oficial da Artesanal Blumenau ainda não está conectado neste protótipo, separei abaixo dois exemplos demonstrativos da direção olfativa correspondente:',
          recommendations: recs,
          recommendationReasons: reasons,
          quickReplies: [
            { label: 'Quero uma direção mais suave', value: 'Quero uma opção mais suave' },
            { label: 'Quero uma direção mais marcante', value: 'Quero uma opção mais marcante' },
            { label: 'Tentar outro nome de perfume', value: 'Encontrar um perfume parecido com o que já uso' },
          ],
          timestamp,
        });
      }

      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        state.pendingQueryText
      );
    }
  }

  // 5D. Intelligent free-text perfume recognition from any open state or similar_ask_reference
  const isGuidedNonSimilarStep =
    state.step === 'discover_occasion' ||
    state.step === 'discover_family' ||
    state.step === 'discover_intensity' ||
    state.step === 'gift_ask_recipient' ||
    state.step === 'gift_ask_style';

  const shouldTryPerfumeMatch =
    !isStarterDiscover &&
    !isStarterGift &&
    !isStarterSimilarPromptOnly &&
    (state.step === 'similar_ask_reference' ||
      hasExplicitPerfumeReferenceCue(norm) ||
      (!isGuidedNonSimilarStep && !detectedFamily && !detectedOccasion && !detectedIntensity));

  if (shouldTryPerfumeMatch) {
    const matchResult = matchPerfumeQuery(trimmed);
    if (matchResult.status !== 'unknown') {
      // Outside similar_ask_reference and without an explicit reference cue, require strong confidence
      const strongEnough =
        state.step === 'similar_ask_reference' ||
        hasExplicitPerfumeReferenceCue(norm) ||
        matchResult.status === 'multiple_choices' ||
        matchResult.confidence >= 0.78;
      if (strongEnough) {
        return buildPerfumeMatchTurn(matchResult, state, visitorMessage, nextProfile, timestamp);
      }
    } else if (
      hasExplicitPerfumeReferenceCue(norm) &&
      !detectedFamily &&
      !detectedOccasion &&
      !detectedIntensity
    ) {
      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        null
      );
    }
  }

  // 6. Refinement requests after recommendations
  if (
    state.step === 'recommended' &&
    /(mais suave|mais leve|mais discreto|mais marcante|mais forte|mais intenso|outra opcao|outras opcoes|diferente)/.test(
      norm
    )
  ) {
    if (/(mais suave|mais leve|mais discreto)/.test(norm)) {
      nextProfile.preferredIntensity = 'suave';
      nextProfile.intensityLabel = 'Suave e discreta';
    } else if (/(mais marcante|mais forte|mais intenso)/.test(norm)) {
      nextProfile.preferredIntensity = 'marcante';
      nextProfile.intensityLabel = 'Marcante com presença';
    }

    const recs = scoreRecommendationSlots(nextProfile, state.lastRecommendedIds);
    recommendations = recs;
    recommendationReasons = buildRecommendationReasons(recs, nextProfile);
    nextRecommendedIds = recs.map((item) => item.id);

    replyText =
      nextProfile.preferredIntensity === 'suave'
        ? 'Perfeito, vamos ajustar para uma sensação mais leve e arejada. Veja dois exemplos demonstrativos que representam direções olfativas mais suaves para o seu perfil:'
        : nextProfile.preferredIntensity === 'marcante'
        ? 'Entendido! Vamos subir a intensidade para caminhos com mais presença. Separei dois exemplos demonstrativos de perfis mais marcantes:'
        : 'Claro! Gosto sempre de apresentar um contraste para ajudar na escolha. Aqui estão dois exemplos demonstrativos de outras direções olfativas para compararmos:';

    quickReplies = [
      { label: 'Explorar outra família', value: 'Descobrir meu perfume' },
      { label: 'Escolher um presente', value: 'Escolher um presente' },
      { label: 'Dicas gerais de aplicação', value: 'Como aplicar perfume da melhor forma?' },
    ];

    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: 'recommended',
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  // 7. Start Flow: Discover my perfume
  if (isStarterDiscover) {
    nextFlow = 'discover';
    nextStep = 'discover_occasion';
    nextProfile.goalLabel = 'Descobrir meu perfume';
    replyText =
      'Vai ser um prazer te ajudar nessa descoberta! Para eu entender bem o seu estilo, me conta primeiro: ' +
      'em qual momento você imagina usar mais esse perfume?';
    quickReplies = [
      { label: 'Dia a dia e trabalho', value: 'Para o dia a dia e trabalho' },
      { label: 'Noite e eventos especiais', value: 'Para a noite e eventos especiais' },
      { label: 'Encontros e jantares', value: 'Para encontros e jantares' },
      { label: 'Dias quentes e verão', value: 'Para dias quentes e verão' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  // 8. Start Flow: Similar to what I already wear
  if (isStarterSimilar) {
    nextFlow = 'similar';
    nextStep = 'similar_ask_reference';
    nextProfile.goalLabel = 'Perfume parecido com favorito';
    replyText =
      'Ótimo ponto de partida! Pode digitar livremente o nome do perfume que você já usa ou gosta — não precisa se preocupar com a escrita exata.';
    quickReplies = [];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  // 9. Start Flow: Choose a gift
  if (isStarterGift) {
    nextFlow = 'gift';
    nextProfile.goalLabel = 'Escolher um presente';

    if (detectedRecipient && (detectedFamily || detectedIntensity)) {
      nextStep = 'recommended';
      const recs = scoreRecommendationSlots(nextProfile);
      recommendations = recs;
      recommendationReasons = buildRecommendationReasons(recs, nextProfile);
      nextRecommendedIds = recs.map((item) => item.id);
      replyText =
        `Que gesto carinhoso! Para ${nextProfile.recipientLabel?.toLowerCase() ?? 'esse presente'} com preferência ${nextProfile.familyLabel?.toLowerCase() ?? 'elegante'}, ` +
        'separei abaixo dois exemplos demonstrativos de direções olfativas que combinam bem (os produtos reais da Artesanal Blumenau aparecerão aqui assim que o catálogo for conectado):';
      quickReplies = [
        { label: 'Quero uma direção mais suave', value: 'Quero uma opção mais suave' },
        { label: 'Quero uma direção mais marcante', value: 'Quero uma opção mais marcante' },
      ];
      return finalizeTurn(state, visitorMessage, {
        flow: nextFlow,
        step: nextStep,
        profile: nextProfile,
        lastRecommendedIds: nextRecommendedIds,
        replyText,
        recommendations,
        recommendationReasons,
        quickReplies,
        timestamp,
      });
    }

    if (detectedRecipient) {
      nextStep = 'gift_ask_style';
      replyText =
        `Que especial escolher um perfume ${detectedRecipient.label.toLowerCase()}! ` +
        'Como você descreveria o jeito dessa pessoa — ela costuma gostar de cheiros mais frescos e leves, florais elegantes, amadeirados ou adocicados marcantes?';
      quickReplies = [
        { label: 'Fresco e discreto', value: 'Gosta de cheiros frescos, limpos e discretos' },
        { label: 'Floral elegante', value: 'Gosta de floral elegante' },
        { label: 'Amadeirado refinado', value: 'Gosta de amadeirado elegante' },
        { label: 'Doce e envolvente', value: 'Gosta de perfume doce e envolvente' },
      ];
      return finalizeTurn(state, visitorMessage, {
        flow: nextFlow,
        step: nextStep,
        profile: nextProfile,
        lastRecommendedIds: nextRecommendedIds,
        replyText,
        quickReplies,
        timestamp,
      });
    }

    nextStep = 'gift_ask_recipient';
    replyText =
      'Presentear com perfume é sempre uma escolha muito especial! Para eu te guiar com segurança, quem vai receber esse presente?';
    quickReplies = [
      { label: 'Minha mãe', value: 'É para minha mãe' },
      { label: 'Esposa ou namorada', value: 'É para minha esposa' },
      { label: 'Marido, pai ou namorado', value: 'É para meu marido' },
      { label: 'Amigo(a) ou colega', value: 'É para um colega de trabalho' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  // 10. Ongoing guided flow steps
  if (state.flow === 'discover' && state.step === 'discover_occasion') {
    if (!nextProfile.occasionLabel) {
      nextProfile.occasionLabel = trimmed;
      nextProfile.occasionTag = 'dia_a_dia';
    }

    if (nextProfile.preferredFamily) {
      const recs = scoreRecommendationSlots(nextProfile);
      recommendations = recs;
      recommendationReasons = buildRecommendationReasons(recs, nextProfile);
      nextRecommendedIds = recs.map((item) => item.id);
      nextStep = 'recommended';
      replyText =
        `Anotado! Juntando ${nextProfile.occasionLabel.toLowerCase()} com a família ${nextProfile.familyLabel?.toLowerCase()}, ` +
        'preparei dois exemplos demonstrativos que mostram as direções olfativas ideais para você (os perfumes reais da loja serão carregados aqui quando conectarmos o catálogo oficial):';
      quickReplies = [
        { label: 'Quero algo mais suave', value: 'Quero uma opção mais suave' },
        { label: 'Quero algo mais marcante', value: 'Quero uma opção mais marcante' },
        { label: 'Ver outras direções', value: 'Quero ver outras opções diferentes' },
      ];
    } else {
      nextStep = 'discover_family';
      replyText =
        `Ótimo — ${nextProfile.occasionLabel.toLowerCase()} pede um equilíbrio muito bem pensado. ` +
        'Agora me diga: que tipo de sensação olfativa mais te agrada quando você sente um perfume?';
      quickReplies = [
        { label: 'Cítrico e fresco', value: 'Gosto de cítrico e fresco' },
        { label: 'Floral elegante', value: 'Gosto de floral luminoso e elegante' },
        { label: 'Amadeirado sofisticado', value: 'Gosto de amadeirado sofisticado' },
        { label: 'Doce e envolvente', value: 'Gosto de doce e oriental envolvente' },
        { label: 'Limpo e confortável', value: 'Gosto de cheiro limpo e confortável' },
      ];
    }

    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  if (state.flow === 'discover' && state.step === 'discover_family') {
    if (nextProfile.preferredIntensity) {
      const recs = scoreRecommendationSlots(nextProfile);
      recommendations = recs;
      recommendationReasons = buildRecommendationReasons(recs, nextProfile);
      nextRecommendedIds = recs.map((item) => item.id);
      nextStep = 'recommended';
      replyText =
        'Maravilha, consegui mapear bem o seu perfil olfativo! Como este protótipo ainda não está conectado ao catálogo real da Artesanal Blumenau, apresento abaixo dois exemplos demonstrativos das direções que mais combinam com você:';
      quickReplies = [
        { label: 'Quero algo mais suave', value: 'Quero uma opção mais suave' },
        { label: 'Quero algo mais marcante', value: 'Quero uma opção mais marcante' },
        { label: 'Dicas gerais de aplicação', value: 'Como aplicar perfume da melhor forma?' },
      ];
    } else {
      nextStep = 'discover_intensity';
      const chosenFamilyText = nextProfile.familyLabel
        ? `Adoro o caminho ${nextProfile.familyLabel.toLowerCase()}!`
        : 'Entendi perfeitamente o estilo que você prefere!';
      replyText =
        `${chosenFamilyText} Último detalhe para eu afinar seu perfil: você prefere um perfume mais discreto e próximo à pele, equilibrado para o dia todo, ou marcante com presença?`;
      quickReplies = [
        { label: 'Suave e discreto', value: 'Prefiro suave e discreto' },
        { label: 'Moderado e equilibrado', value: 'Prefiro moderado e equilibrado' },
        { label: 'Marcante com presença', value: 'Prefiro marcante com presença' },
      ];
    }

    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  if (state.flow === 'discover' && state.step === 'discover_intensity') {
    const recs = scoreRecommendationSlots(nextProfile);
    recommendations = recs;
    recommendationReasons = buildRecommendationReasons(recs, nextProfile);
    nextRecommendedIds = recs.map((item) => item.id);
    nextStep = 'recommended';

    const profileSummaryParts = [
      nextProfile.occasionLabel?.toLowerCase(),
      nextProfile.familyLabel?.toLowerCase(),
      nextProfile.intensityLabel?.toLowerCase(),
    ].filter(Boolean);

    replyText =
      `Perfeito! Unindo ${profileSummaryParts.join(', ')}, cheguei às duas direções olfativas que mais combinam com você.\n\n` +
      'Os cartões abaixo são exemplos demonstrativos (sem nomes, notas ou preços fictícios) preparados para exibir os perfumes reais da Artesanal Blumenau assim que conectarmos o catálogo oficial:';

    quickReplies = [
      { label: 'Quero algo mais suave', value: 'Quero uma opção mais suave' },
      { label: 'Quero algo mais marcante', value: 'Quero uma opção mais marcante' },
      { label: 'Ver outras direções', value: 'Quero ver outras opções diferentes' },
    ];

    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  if (state.flow === 'gift' && state.step === 'gift_ask_recipient') {
    if (!nextProfile.recipientLabel) {
      nextProfile.recipientLabel = trimmed;
    }
    nextStep = 'gift_ask_style';
    replyText =
      `Que bonito presentear ${nextProfile.recipientLabel.toLowerCase()}! ` +
      'Se você pensar no estilo dessa pessoa, ela costuma preferir fragrâncias mais frescas e confortáveis, florais elegantes, amadeiradas ou adocicadas marcantes? (Se estiver em dúvida, me avise que indico caminhos mais versáteis!)';
    quickReplies = [
      { label: 'Estou em dúvida (perfil versátil)', value: 'Estou em dúvida, quero uma opção segura e versátil' },
      { label: 'Fresco e limpo', value: 'Prefere algo fresco e limpo' },
      { label: 'Floral delicado', value: 'Prefere floral elegante e delicado' },
      { label: 'Amadeirado refinado', value: 'Prefere amadeirado sofisticado' },
      { label: 'Doce e marcante', value: 'Prefere doce e marcante' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      quickReplies,
      timestamp,
    });
  }

  if (state.flow === 'gift' && state.step === 'gift_ask_style') {
    if (/(duvida|nao sei|segura|sem erro|versatil)/.test(norm) && !nextProfile.preferredFamily) {
      nextProfile.familyLabel = 'Versátil e equilibrado';
      nextProfile.occasionTag = 'presente_seguro';
    }
    const recs = scoreRecommendationSlots(nextProfile);
    recommendations = recs;
    recommendationReasons = buildRecommendationReasons(recs, nextProfile);
    nextRecommendedIds = recs.map((item) => item.id);
    nextStep = 'recommended';

    replyText =
      'Excelente! Para acertar nesse presente, mapeei duas direções olfativas com ótimo equilíbrio para o estilo descrito.\n\n' +
      'Abaixo você vê exemplos demonstrativos — assim que o catálogo oficial da Artesanal Blumenau estiver integrado, os cartões exibirão os perfumes reais da loja com ficha completa:';
    quickReplies = [
      { label: 'Ver direção mais suave', value: 'Quero uma opção mais suave' },
      { label: 'Ver direção mais marcante', value: 'Quero uma opção mais marcante' },
      { label: 'Descobrir um para mim também', value: 'Descobrir meu perfume' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  if (state.flow === 'similar' && state.step === 'similar_ask_reference') {
    if (!nextProfile.preferredFamily && !nextProfile.preferredIntensity) {
      return buildUnknownPerfumeClarificationTurn(
        state,
        visitorMessage,
        nextProfile,
        timestamp,
        null
      );
    }

    nextProfile.referenceNote = trimmed;
    const recs = scoreRecommendationSlots(nextProfile);
    recommendations = recs;
    recommendationReasons = buildRecommendationReasons(recs, nextProfile);
    nextRecommendedIds = recs.map((item) => item.id);
    nextStep = 'recommended';
    replyText =
      'Perfeito! Traduzindo o estilo olfativo que você descreveu, abaixo estão dois exemplos demonstrativos de direções olfativas correspondentes (prontos para exibir os perfumes reais da Artesanal Blumenau quando o catálogo estiver conectado):';
    quickReplies = [
      { label: 'Quero uma direção mais suave', value: 'Quero uma opção mais suave' },
      { label: 'Quero uma direção mais marcante', value: 'Quero uma opção mais marcante' },
    ];
    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  // 11. Open free-text consultation with concrete preferences
  if (detectedFamily || detectedOccasion || detectedIntensity) {
    if (!nextProfile.goalLabel) {
      nextProfile.goalLabel = 'Consultoria personalizada';
    }
    const recs = scoreRecommendationSlots(nextProfile);
    recommendations = recs;
    recommendationReasons = buildRecommendationReasons(recs, nextProfile);
    nextRecommendedIds = recs.map((item) => item.id);
    nextStep = 'recommended';

    const cues = [
      nextProfile.familyLabel?.toLowerCase(),
      nextProfile.occasionLabel?.toLowerCase(),
      nextProfile.intensityLabel?.toLowerCase(),
    ].filter(Boolean);

    replyText =
      `Adorei a sua descrição! Pensando em ${cues.join(' · ')}, preparei dois exemplos demonstrativos que mostram as direções olfativas mais alinhadas ao que você busca — já na estrutura pronta para receber o catálogo real da Artesanal Blumenau:`;

    quickReplies = [
      { label: 'Quero algo mais suave', value: 'Quero uma opção mais suave' },
      { label: 'Quero algo mais marcante', value: 'Quero uma opção mais marcante' },
      { label: 'Ver outras direções', value: 'Quero ver outras opções diferentes' },
    ];

    return finalizeTurn(state, visitorMessage, {
      flow: nextFlow === 'idle' ? 'discover' : nextFlow,
      step: nextStep,
      profile: nextProfile,
      lastRecommendedIds: nextRecommendedIds,
      replyText,
      recommendations,
      recommendationReasons,
      quickReplies,
      timestamp,
    });
  }

  // 12. Warm, natural fallback
  if (/^(oi|ola|bom dia|boa tarde|boa noite|tudo bem|ola ab|oi ab)/.test(norm)) {
    replyText =
      'Olá! Tudo ótimo por aqui — é um prazer te receber na Artesanal Blumenau.\n\n' +
      'Posso te ajudar a descobrir o perfil olfativo ideal para você, buscar uma direção parecida com algum perfume que você já usa, ou planejar um presente especial. Por onde prefere começar?';
  } else {
    replyText =
      'Entendi! Para eu te orientar melhor na escolha do seu perfume, me conta um pouquinho: ' +
      'você procura algo mais fresco para o dia, um floral elegante, um amadeirado sofisticado ou um adocicado marcante?';
  }

  quickReplies = [
    { label: 'Descobrir meu perfume', value: 'Descobrir meu perfume' },
    { label: 'Parecido com o que já uso', value: 'Encontrar um perfume parecido com o que já uso' },
    { label: 'Escolher um presente', value: 'Escolher um presente' },
  ];

  return finalizeTurn(state, visitorMessage, {
    flow: nextFlow,
    step: nextStep,
    profile: nextProfile,
    lastRecommendedIds: nextRecommendedIds,
    replyText,
    quickReplies,
    timestamp,
  });
}

function finalizeTurn(
  state: ConsultationState,
  visitorMessage: ChatMessage,
  payload: {
    flow: ConsultationFlow;
    step: ConsultationStep;
    profile: ConsultationProfile;
    lastRecommendedIds: string[];
    pendingCandidate?: KnownReferencePerfume | null;
    pendingCandidates?: KnownReferencePerfume[];
    pendingQueryText?: string | null;
    replyText: string;
    recommendations?: CatalogProduct[];
    recommendationReasons?: Record<string, string>;
    quickReplies?: QuickReplyOption[];
    timestamp: string;
  }
): ConsultationState {
  const abMessage: ChatMessage = {
    id: `ab-${state.messages.length + 2}`,
    sender: 'ab',
    text: payload.replyText,
    timestamp: payload.timestamp,
    recommendations: payload.recommendations,
    recommendationReasons: payload.recommendationReasons,
  };

  return {
    flow: payload.flow,
    step: payload.step,
    profile: payload.profile,
    lastRecommendedIds: payload.lastRecommendedIds,
    pendingCandidate: payload.pendingCandidate ?? null,
    pendingCandidates: payload.pendingCandidates ?? [],
    pendingQueryText: payload.pendingQueryText ?? null,
    messages: [...state.messages, visitorMessage, abMessage],
  };
}
