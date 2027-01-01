export type OlfactoryFamily =
  | 'citrico'
  | 'floral'
  | 'amadeirado'
  | 'oriental'
  | 'aromatico';

export type IntensityLevel = 'suave' | 'moderada' | 'marcante';

export type OccasionTag =
  | 'dia_a_dia'
  | 'trabalho'
  | 'noite'
  | 'encontro'
  | 'festa'
  | 'verao'
  | 'presente_seguro';

export type GenderProfile = 'feminino' | 'masculino' | 'compartilhavel';

export interface OlfactoryPyramid {
  top: string[];
  heart: string[];
  base: string[];
}

export type CatalogAvailabilityStatus =
  | 'disponivel'
  | 'em_falta'
  | 'em_testes'
  | 'em_producao'
  | 'em_breve';

export interface ProductVolumePrice {
  volumeLabel: string;
  price: number | null;
}

export const OFFICIAL_CATALOG_URL =
  'https://www.artesanalblumenau.com.br/';

/**
 * Official commercial WhatsApp number configured on the Artesanal Blumenau store catalog
 * (WHATSAPP_NUMERO = "5547999321202").
 */
export const OFFICIAL_STORE_WHATSAPP_NUMBER = '5547999321202';

export const CONSULTANT_WHATSAPP_MESSAGE =
  'Olá! Estava conversando com o Consultor AB e gostaria de atendimento.';

export function buildConsultantWhatsAppHref(): string {
  return `https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    CONSULTANT_WHATSAPP_MESSAGE
  )}`;
}

export const STORE_MENU_WHATSAPP_MESSAGE =
  'Olá! Gostaria de atendimento da Artesanal Blumenau.';

export function buildStoreMenuWhatsAppHref(): string {
  return `https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    STORE_MENU_WHATSAPP_MESSAGE
  )}`;
}

export interface WhatsAppHandoffProfile {
  occasionLabel?: string | null;
  familyLabel?: string | null;
  intensityLabel?: string | null;
  recipientLabel?: string | null;
  referenceNote?: string | null;
  genderHint?: 'feminino' | 'masculino' | null;
}

export interface WhatsAppHandoffMessageTurn {
  sender: 'ab' | 'visitor';
  text: string;
}

const AB_CODE_PATTERN = /\b(AB[MFU]\d{2,4}|TESTE\d{2,4})\b/gi;

/**
 * Builds a concise WhatsApp handoff message containing ONLY facts explicitly
 * provided by the visitor in the conversation (never inventing preferences).
 */
export function buildWhatsAppHandoffSummary(
  profile: WhatsAppHandoffProfile | null | undefined,
  messages: WhatsAppHandoffMessageTurn[] = []
): string {
  const visitorTexts = messages
    .filter((m) => m.sender === 'visitor' && typeof m.text === 'string' && m.text.trim().length > 0)
    .map((m) => m.text.trim());

  const allConversationTexts = messages
    .filter((m) => typeof m.text === 'string' && m.text.trim().length > 0)
    .map((m) => m.text.trim());

  const visitorCodes = new Set<string>();
  for (const txt of visitorTexts) {
    const matches = txt.match(AB_CODE_PATTERN);
    if (matches) {
      for (const m of matches) visitorCodes.add(m.toUpperCase());
    }
  }

  const prefParts: string[] = [];
  if (profile?.genderHint) {
    prefParts.push(`perfil ${profile.genderHint}`);
  }
  if (profile?.familyLabel) {
    prefParts.push(`família/estilo ${profile.familyLabel}`);
  }
  if (profile?.intensityLabel) {
    prefParts.push(`intensidade ${profile.intensityLabel}`);
  }
  if (profile?.occasionLabel) {
    prefParts.push(`ocasião ${profile.occasionLabel}`);
  }
  if (profile?.recipientLabel && !/próprio cliente/i.test(profile.recipientLabel)) {
    prefParts.push(`para ${profile.recipientLabel}`);
  }
  if (profile?.referenceNote) {
    prefParts.push(`referência citada: ${profile.referenceNote}`);
  }

  const lines: string[] = [
    'Olá! Estava conversando com o Consultor AB e gostaria de continuar o atendimento.',
  ];

  if (prefParts.length > 0) {
    lines.push(`Preferências informadas: ${prefParts.join('; ')}.`);
  }

  if (visitorCodes.size > 0) {
    lines.push(`Códigos mencionados: ${Array.from(visitorCodes).slice(0, 6).join(', ')}.`);
  }

  // Include concise customer messages (up to last 2 non-trivial turns) so context is preserved truthfully
  const meaningfulVisitorTurns = visitorTexts
    .filter((t) => t.length >= 4)
    .slice(-2)
    .map((t) => (t.length > 140 ? `${t.slice(0, 137)}...` : t));

  if (meaningfulVisitorTurns.length > 0) {
    lines.push(`O que procurei: "${meaningfulVisitorTurns.join(' | ')}"`);
  } else if (allConversationTexts.length === 0) {
    return CONSULTANT_WHATSAPP_MESSAGE;
  }

  return lines.join(' ');
}

export function buildConversationWhatsAppHref(
  profile: WhatsAppHandoffProfile | null | undefined,
  messages: WhatsAppHandoffMessageTurn[] = []
): string {
  const summary = buildWhatsAppHandoffSummary(profile, messages);
  return `https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(summary)}`;
}

/**
 * Unified structure for the real Artesanal Blumenau catalog (and optional offline demo slots).
 * Commercial/technical fields are never fabricated: empty prices remain null ("Consultar valor")
 * and absent technical specs (e.g. fixation) remain null.
 */
export interface CatalogProduct {
  id: string;
  isDemo: boolean;
  code: string | null;
  name: string;
  /** Exact value from spreadsheet column "Inspiração", or null when empty/unregistered. */
  inspirationName?: string | null;
  referenceBrand?: string | null;
  /** Coluna opcional "Cor do rótulo" (plano B, src/domain/vitrineAb.ts). */
  labelColor?: string;
  subtitle: string;
  family: OlfactoryFamily;
  familyLabel: string;
  concentration: string | null;
  intensity: IntensityLevel;
  intensityLabel: string;
  fixationInfo: string | null;
  projectionInfo: string | null;
  availability: string | null;
  availabilityStatus?: CatalogAvailabilityStatus;
  isNew?: boolean;
  isArabic?: boolean;
  genderProfile: GenderProfile;
  genderLabel: string;
  volumes: ProductVolumePrice[] | null;
  image: string;
  imageCandidates?: string[];
  imageAlt: string;
  description: string;
  consultantGuidance: string;
  notesText?: string | null;
  pyramid: OlfactoryPyramid | null;
  occasions: OccasionTag[];
  occasionSummary: string;
  productUrl: string | null;
}

export interface ProductCatalogTarget {
  mode: 'external' | 'in_app_catalog';
  href: string;
  productId: string;
}

function normalizeGeneralCatalogUrl(url: string): string {
  const trimmed = url.trim();
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export function resolveProductCatalogTarget(
  product: Pick<CatalogProduct, 'id' | 'code' | 'productUrl'> & { isDemo?: boolean },
  configuredCatalogBaseUrl?: string | null
): ProductCatalogTarget {
  const productRoute = `#catalogo-produto/${encodeURIComponent(product.id)}`;
  const directUrl = product.productUrl?.trim();
  if (directUrl && /^https?:\/\//i.test(directUrl)) {
    const isGeneralCatalogRoot = /^https?:\/\/[^/?#]+\/?(?:[?#].*)?$/i.test(directUrl);
    return {
      mode: 'external',
      href: isGeneralCatalogRoot
        ? `${normalizeGeneralCatalogUrl(directUrl.split(/[?#]/, 1)[0]).replace(/\/$/, '')}${productRoute}`
        : directUrl,
      productId: product.id,
    };
  }

  const baseUrl = configuredCatalogBaseUrl?.trim();
  if (baseUrl && /^https?:\/\//i.test(baseUrl)) {
    // Demonstrative cards have no real product detail route; send them to the general catalog.
    if (product.isDemo === true) {
      return {
        mode: 'external',
        href: normalizeGeneralCatalogUrl(baseUrl),
        productId: product.id,
      };
    }
    return {
      mode: 'external',
      href: `${normalizeGeneralCatalogUrl(baseUrl).replace(/\/$/, '')}${productRoute}`,
      productId: product.id,
    };
  }

  if (product.isDemo === false) {
    return {
      mode: 'external',
      href: `${OFFICIAL_CATALOG_URL.replace(/\/$/, '')}${productRoute}`,
      productId: product.id,
    };
  }

  return {
    mode: 'in_app_catalog',
    href: `#catalogo-produto/${encodeURIComponent(product.id)}`,
    productId: product.id,
  };
}

export function parseProductIdFromHash(hash: string): string | null {
  const match = hash.match(/^#catalogo-produto\/([^/?#]+)/i);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export interface OlfactoryFamilyGuide {
  id: OlfactoryFamily;
  name: string;
  character: string;
  typicalFeel: string;
  idealFor: string;
  samplePrompt: string;
}

export interface ReferencePerfumeMatch {
  aliases: string[];
  displayName: string;
  vibeDescription: string;
  recommendedSlotIds: string[];
}

export const OFFICIAL_MASCOT_AB_IMAGE =
  '/site/imagens/mascote-ab-bracos-cruzados.png';

/** Rostinho redondo com headphone (o mesmo do botão de fora), versão leve para a barra do chat. */
export const CHAT_MASCOT_AVATAR_IMAGE = '/site/imagens/mascote-ab-avatar-chat.webp';

const IMG_CITRUS = '/site/imagens/informacoes/frasco-60ml-medidas.webp';
const IMG_FLORAL = '/site/imagens/informacoes/frasco-60ml-medidas.webp';
const IMG_WOODY = '/site/imagens/informacoes/frasco-60ml-medidas.webp';
const IMG_AMBER = '/site/imagens/informacoes/frasco-60ml-medidas.webp';

export const OLFACTORY_FAMILIES: OlfactoryFamilyGuide[] = [
  {
    id: 'citrico',
    name: 'Cítrico & Fresco',
    character: 'Luminoso, leve e revigorante, associado à sensação de frescor imediato e leveza.',
    typicalFeel: 'Sensação arejada, energizante e confortável em temperaturas mais altas',
    idealFor: 'Dias quentes, rotina de trabalho e quem prefere perfumes discretos e refrescantes.',
    samplePrompt: 'Quero explorar o perfil cítrico e fresco.',
  },
  {
    id: 'floral',
    name: 'Floral',
    character: 'Elegante, delicado ou envolvente, transitando do luminoso ao romântico contemporâneo.',
    typicalFeel: 'Presença graciosa, macia e versátil do dia ao entardecer',
    idealFor: 'Uso versátil, celebrações diurnas e presentes de perfil elegante.',
    samplePrompt: 'Gosto de perfumes florais elegantes. Que direção você sugere?',
  },
  {
    id: 'aromatico',
    name: 'Aromático & Limpo',
    character: 'Sereno, herbal e confortável, com sensação de pele limpa e equilíbrio natural.',
    typicalFeel: 'Leveza limpa, fresca e discreta para uso prolongado',
    idealFor: 'Quem busca conforto olfativo, rotina profissional e presentes versáteis.',
    samplePrompt: 'Gosto de fragrâncias limpas, suaves e confortáveis.',
  },
  {
    id: 'amadeirado',
    name: 'Amadeirado & Especiado',
    character: 'Estruturado, refinado e seguro, trazendo profundidade elegante e presença serena.',
    typicalFeel: 'Acabamento seco, sofisticado ou mais intenso conforme a ocasião',
    idealFor: 'Reuniões importantes, jantares, clima ameno e personalidades marcantes.',
    samplePrompt: 'Procuro uma direção amadeirada elegante.',
  },
  {
    id: 'oriental',
    name: 'Oriental & Adocicado',
    character: 'Quente, cremoso e envolvente, com destaque para conforto e presença marcante.',
    typicalFeel: 'Sensação acolhedora, intensa e memorável à noite ou em dias mais frescos',
    idealFor: 'Encontros, festas, eventos noturnos e quem gosta de deixar presença.',
    samplePrompt: 'Quero explorar um perfil adocicado e envolvente.',
  },
];

/**
 * Demonstrative recommendation slots used ONLY while the real Artesanal Blumenau
 * catalog is not connected. No invented product names, SKU codes, prices,
 * specific formula notes, availability, or fixation hours are provided here.
 */
export const DEMO_RECOMMENDATION_SLOTS: CatalogProduct[] = [
  {
    id: 'demo-citrico-fresco',
    isDemo: true,
    code: null,
    name: 'Perfil Cítrico Fresco',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'citrico',
    familyLabel: 'Cítrico & Fresco',
    concentration: null,
    intensity: 'suave',
    intensityLabel: 'Suave a moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'compartilhavel',
    genderLabel: 'Perfil compartilhável',
    volumes: null,
    image: IMG_CITRUS,
    imageAlt: 'Imagem ilustrativa de frasco para perfil cítrico fresco',
    description:
      'Direção olfativa leve e revigorante para representar, neste protótipo, futuras opções cítricas do catálogo oficial da Artesanal Blumenau.',
    consultantGuidance:
      'Excelente caminho para dias quentes, rotina de trabalho e ambientes fechados, quando você busca frescor sem pesar.',
    pyramid: null,
    occasions: ['dia_a_dia', 'trabalho', 'verao', 'presente_seguro'],
    occasionSummary: 'Dia a dia · Trabalho · Calor',
    productUrl: null,
  },
  {
    id: 'demo-aromatico-limpo',
    isDemo: true,
    code: null,
    name: 'Perfil Aromático Limpo',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'aromatico',
    familyLabel: 'Aromático & Limpo',
    concentration: null,
    intensity: 'suave',
    intensityLabel: 'Suave e confortável',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'compartilhavel',
    genderLabel: 'Perfil compartilhável',
    volumes: null,
    image: IMG_FLORAL,
    imageAlt: 'Imagem ilustrativa de frasco para perfil aromático limpo',
    description:
      'Direção olfativa serena e discreta, preparada para receber as opções limpas e confortáveis do catálogo real da loja.',
    consultantGuidance:
      'Indicado para quem valoriza sensação de conforto e elegância tranquila, inclusive como escolha segura para presentear.',
    pyramid: null,
    occasions: ['dia_a_dia', 'trabalho', 'verao', 'presente_seguro'],
    occasionSummary: 'Rotina · Escritório · Presente versátil',
    productUrl: null,
  },
  {
    id: 'demo-floral-luminoso',
    isDemo: true,
    code: null,
    name: 'Perfil Floral Luminoso',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'floral',
    familyLabel: 'Floral',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'feminino',
    genderLabel: 'Perfil feminino luminoso',
    volumes: null,
    image: IMG_FLORAL,
    imageAlt: 'Imagem ilustrativa de frasco para perfil floral luminoso',
    description:
      'Exemplo demonstrativo voltado a fragrâncias florais elegantes e iluminadas, pronto para exibir os produtos oficiais da Artesanal Blumenau.',
    consultantGuidance:
      'Combina muito bem com quem procura sofisticação natural para transitar do dia a compromissos especiais.',
    pyramid: null,
    occasions: ['dia_a_dia', 'trabalho', 'presente_seguro', 'encontro'],
    occasionSummary: 'Dia elegante · Almoços · Presente',
    productUrl: null,
  },
  {
    id: 'demo-floral-delicado',
    isDemo: true,
    code: null,
    name: 'Perfil Floral Delicado',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'floral',
    familyLabel: 'Floral',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'feminino',
    genderLabel: 'Perfil feminino delicado',
    volumes: null,
    image: IMG_CITRUS,
    imageAlt: 'Imagem ilustrativa de frasco para perfil floral delicado',
    description:
      'Exemplo demonstrativo para caminhos florais mais leves e românticos, aguardando vínculo com os itens reais do catálogo.',
    consultantGuidance:
      'Ótima direção para quem aprecia leveza, delicadeza e uma presença graciosa em encontros ou celebrações diurnas.',
    pyramid: null,
    occasions: ['dia_a_dia', 'encontro', 'festa', 'presente_seguro'],
    occasionSummary: 'Encontros · Celebrações diurnas · Dia',
    productUrl: null,
  },
  {
    id: 'demo-aromatico-classico',
    isDemo: true,
    code: null,
    name: 'Perfil Aromático Clássico',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'aromatico',
    familyLabel: 'Aromático & Limpo',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'masculino',
    genderLabel: 'Perfil clássico / compartilhável',
    volumes: null,
    image: IMG_WOODY,
    imageAlt: 'Imagem ilustrativa de frasco para perfil aromático clássico',
    description:
      'Exemplo demonstrativo para criações aromáticas alinhadas e atemporais, pronto para integração com o acervo real da loja.',
    consultantGuidance:
      'Conversa bem com quem gosta de sensação de frescor organizado, postura clássica e versatilidade na rotina.',
    pyramid: null,
    occasions: ['dia_a_dia', 'trabalho', 'presente_seguro'],
    occasionSummary: 'Trabalho · Rotina · Clássico',
    productUrl: null,
  },
  {
    id: 'demo-amadeirado-elegante',
    isDemo: true,
    code: null,
    name: 'Perfil Amadeirado Elegante',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'amadeirado',
    familyLabel: 'Amadeirado & Especiado',
    concentration: null,
    intensity: 'moderada',
    intensityLabel: 'Moderada a marcante',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'masculino',
    genderLabel: 'Perfil masculino / compartilhável',
    volumes: null,
    image: IMG_WOODY,
    imageAlt: 'Imagem ilustrativa de frasco para perfil amadeirado elegante',
    description:
      'Exemplo demonstrativo de estrutura amadeirada refinada e versátil, preparado para receber os dados oficiais do catálogo.',
    consultantGuidance:
      'Funciona muito bem para reuniões, jantares e ocasiões em que você quer transmitir elegância segura sem excesso.',
    pyramid: null,
    occasions: ['trabalho', 'noite', 'encontro', 'presente_seguro'],
    occasionSummary: 'Versátil · Trabalho · Jantares',
    productUrl: null,
  },
  {
    id: 'demo-amadeirado-intenso',
    isDemo: true,
    code: null,
    name: 'Perfil Amadeirado Intenso',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'amadeirado',
    familyLabel: 'Amadeirado & Especiado',
    concentration: null,
    intensity: 'marcante',
    intensityLabel: 'Marcante',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'masculino',
    genderLabel: 'Perfil intenso / compartilhável',
    volumes: null,
    image: IMG_AMBER,
    imageAlt: 'Imagem ilustrativa de frasco para perfil amadeirado intenso',
    description:
      'Exemplo demonstrativo pensado para caminhos amadeirados profundos e noturnos, aguardando integração com o catálogo oficial.',
    consultantGuidance:
      'Ideal para eventos à noite, clima mais fresco e momentos em que você prefere uma assinatura mais marcante.',
    pyramid: null,
    occasions: ['noite', 'festa', 'encontro'],
    occasionSummary: 'Noite · Festas · Clima ameno',
    productUrl: null,
  },
  {
    id: 'demo-oriental-adocicado',
    isDemo: true,
    code: null,
    name: 'Perfil Oriental Adocicado',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'oriental',
    familyLabel: 'Oriental & Adocicado',
    concentration: null,
    intensity: 'marcante',
    intensityLabel: 'Moderada a marcante',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'feminino',
    genderLabel: 'Perfil feminino / compartilhável',
    volumes: null,
    image: IMG_AMBER,
    imageAlt: 'Imagem ilustrativa de frasco para perfil oriental adocicado',
    description:
      'Exemplo demonstrativo para fragrâncias quentes, envolventes e adocicadas, preparado para exibir os perfumes oficiais da loja.',
    consultantGuidance:
      'Indicado para encontros, noites especiais e para quem aprecia conforto cremoso com presença envolvente.',
    pyramid: null,
    occasions: ['noite', 'encontro', 'festa'],
    occasionSummary: 'Encontros · Noite · Dias frescos',
    productUrl: null,
  },
  {
    id: 'demo-oriental-especiado',
    isDemo: true,
    code: null,
    name: 'Perfil Oriental Sofisticado',
    subtitle: 'Exemplo demonstrativo · Direção olfativa',
    family: 'oriental',
    familyLabel: 'Oriental & Adocicado',
    concentration: null,
    intensity: 'marcante',
    intensityLabel: 'Marcante e sofisticada',
    fixationInfo: null,
    projectionInfo: null,
    availability: null,
    genderProfile: 'compartilhavel',
    genderLabel: 'Perfil compartilhável sofisticado',
    volumes: null,
    image: IMG_WOODY,
    imageAlt: 'Imagem ilustrativa de frasco para perfil oriental sofisticado',
    description:
      'Exemplo demonstrativo voltado a fragrâncias orientais quentes e elegantes para celebrações, pronto para conexão com o catálogo real.',
    consultantGuidance:
      'Boa direção para casamentos, eventos noturnos e ocasiões especiais em que você busca sofisticação e calor.',
    pyramid: null,
    occasions: ['noite', 'festa', 'encontro'],
    occasionSummary: 'Casamentos · Eventos · Noites especiais',
    productUrl: null,
  },
];

export const REFERENCE_PERFUME_MAP: ReferencePerfumeMatch[] = [
  {
    aliases: ['la vie est belle', 'lavie', 'good girl', 'black opium', 'egeo dolce', 'hypnotic poison', 'olympea', 'scandal', 'la nuit tresor', 'flowerbomb'],
    displayName: 'perfumes orientais adocicados de presença marcante',
    vibeDescription: 'calor envolvente, sensação cremosa e presença marcante',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },
  {
    aliases: ['libre', 'ysl libre', '212 sexy', 'alien', 'angel', 'una', 'lily absolu', 'essencial oud feminino'],
    displayName: 'perfumes florais ambarados sofisticados',
    vibeDescription: 'elegância quente que equilibra luminosidade floral com fundo envolvente',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-floral-luminoso'],
  },
  {
    aliases: ['chloe', 'jadore', "j'adore", 'lily', 'floratta', 'idole', 'my way', 'gabrielle', '212 vip rose', '212 feminino'],
    displayName: 'florais luminosos elegantes',
    vibeDescription: 'leveza sofisticada, sensação limpa e elegância feminina',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    aliases: ['miss dior', 'chance', 'coco mademoiselle', 'daisy', 'bright crystal', 'nina', 'glamour'],
    displayName: 'florais modernos e delicados',
    vibeDescription: 'frescor gracioso, delicadeza romântica e versatilidade elegante',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-floral-luminoso'],
  },
  {
    aliases: ['light blue', 'acqua di gio', 'acqua di gioia', 'ck one', 'kaiak', 'acqua fresca', 'versace pour homme', 'l eau d issey', 'cool water'],
    displayName: 'cítricos frescos e revigorantes',
    vibeDescription: 'leveza solar, frescor limpo e conforto imediato para dias quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    aliases: ['bleu de chanel', 'bleu', 'terre d hermes', 'terre dhermes', 'malbec', 'essencial', 'hugo boss', 'boss bottled', 'explorador', 'explorer', 'aventus'],
    displayName: 'amadeirados elegantes e versáteis',
    vibeDescription: 'frescor alinhado na abertura evoluindo para estrutura amadeirada refinada',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    aliases: ['sauvage', 'azzaro', 'polo blue', 'polo', '212 men', '212 vip men', 'quasar', 'zaad'],
    displayName: 'aromáticos modernos e alinhados',
    vibeDescription: 'frescor aromático limpo com acabamento amadeirado seguro',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-amadeirado-elegante'],
  },
  {
    aliases: ['1 million', 'one million', 'invictus', 'dior homme intense', 'ferrari black', 'le male', 'stronger with you', 'the one', 'bad boy', 'spicebomb', 'oud'],
    displayName: 'amadeirados especiados intensos e noturnos',
    vibeDescription: 'profundidade quente e presença marcante voltada para a noite',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    aliases: ['white tea', 'bulgari', 'bvlgari', 'ekos', 'jo malone', 'wood sage', 'philosykos', 'diptyque', 'byredo', 'santal 33'],
    displayName: 'aromáticos limpos e botânicos confortáveis',
    vibeDescription: 'sensação natural, leveza de segunda pele e conforto olfativo',
    recommendedSlotIds: ['demo-aromatico-limpo', 'demo-citrico-fresco'],
  },
];

// Mesmo formato de antes (toLocaleString usa este mesmo formatador por dentro); criado uma vez só.
const BRL_FORMAT = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatBRL(value: number): string {
  return BRL_FORMAT.format(value);
}

export function getCatalogItemById(id: string): CatalogProduct | undefined {
  return DEMO_RECOMMENDATION_SLOTS.find((item) => item.id === id);
}
