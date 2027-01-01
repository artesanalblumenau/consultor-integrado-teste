import {
  type CatalogAvailabilityStatus,
  type CatalogProduct,
  type GenderProfile,
  type IntensityLevel,
  OFFICIAL_CATALOG_URL,
  type OccasionTag,
  type OlfactoryFamily,
  type OlfactoryPyramid,
  type ProductVolumePrice,
  formatBRL,
} from './catalog.ts';

export const DEFAULT_APPS_SCRIPT_CATALOG_URL =
  'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';

export const DEFAULT_CATALOG_BASE_URL = OFFICIAL_CATALOG_URL;

export interface CatalogImageMaps {
  byCode: Record<string, string>;
  unisexByName: Record<string, string>;
}

export interface RealCatalogStats {
  totalRows: number;
  visibleCount: number;
  hiddenCount: number;
  availableCount: number;
  outOfStockCount: number;
  inTestingCount: number;
  inProductionCount: number;
  newCount: number;
  arabicCount: number;
  mappedImageCount: number;
  emptyPriceVolumeCount: number;
}

export interface RealCatalogSnapshot {
  products: CatalogProduct[];
  availableProducts: CatalogProduct[];
  unavailableProducts: CatalogProduct[];
  stats: RealCatalogStats;
  catalogUrl: string;
  fetchedAt: string;
  /** Linhas da planilha como vieram (plano B: /api/vitrine). Nunca vão para a página com os nomes. */
  linhas?: unknown[][];
}

export function normalizeCatalogKey(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Busca de nomes mais leve (10/12): os mesmos nomes e notas são "limpos" (sem acento, minúsculo) muitas vezes
// por mensagem; guarda o resultado (mesma limpeza de sempre).
const SEARCHABLE_TEXT_MEMO = new Map<string, string>();
export function normalizeSearchableText(value: unknown): string {
  const raw = String(value ?? '');
  const cached = SEARCHABLE_TEXT_MEMO.get(raw);
  if (cached !== undefined) return cached;
  const result = normalizeSearchableTextUncached(raw);
  if (SEARCHABLE_TEXT_MEMO.size >= 5000) SEARCHABLE_TEXT_MEMO.clear();
  SEARCHABLE_TEXT_MEMO.set(raw, result);
  return result;
}

function normalizeSearchableTextUncached(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatVolumePriceLabel(volume: ProductVolumePrice | null | undefined): string {
  if (!volume || volume.price === null || !Number.isFinite(volume.price)) {
    return 'Consultar valor';
  }
  return formatBRL(volume.price);
}

export function formatVolumesSummary(volumes: ProductVolumePrice[] | null | undefined): string {
  if (!volumes || volumes.length === 0) {
    return 'Consultar valor';
  }
  return volumes
    .map((vol) => `${vol.volumeLabel}: ${formatVolumePriceLabel(vol)}`)
    .join(' · ');
}

export function formatIndividualVolumeAvailability(
  volumes: ProductVolumePrice[] | null | undefined
): string {
  if (!volumes || volumes.length === 0) {
    return 'Consultar valor';
  }
  if (volumes.length === 1) {
    const only = volumes[0];
    return `só ${only.volumeLabel}: ${formatVolumePriceLabel(only)}`;
  }
  return volumes
    .map((vol) => `${vol.volumeLabel}: ${formatVolumePriceLabel(vol)}`)
    .join(' · ');
}

export interface CatalogVolumeAvailabilitySummary {
  only60Count: number;
  both60And100Count: number;
  only100Count: number;
  unconfirmedCount: number;
  sampleWith100mlCodes: string[];
  summaryLine: string;
}

export function summarizeCatalogVolumeAvailability(
  products: CatalogProduct[]
): CatalogVolumeAvailabilitySummary {
  let only60Count = 0;
  let both60And100Count = 0;
  let only100Count = 0;
  let unconfirmedCount = 0;
  const sampleWith100mlCodes: string[] = [];

  for (const product of products) {
    if (product.isDemo) continue;
    const vols = product.volumes ?? [];
    const has60 = vols.some((v) => v.volumeLabel === '60 ml');
    const has100 = vols.some((v) => v.volumeLabel === '100 ml');
    if (has60 && has100) {
      both60And100Count += 1;
      if (sampleWith100mlCodes.length < 6) {
        sampleWith100mlCodes.push(product.code ?? product.id);
      }
    } else if (has60) {
      only60Count += 1;
    } else if (has100) {
      only100Count += 1;
      if (sampleWith100mlCodes.length < 6) {
        sampleWith100mlCodes.push(product.code ?? product.id);
      }
    } else {
      unconfirmedCount += 1;
    }
  }

  const segments: string[] = [];
  if (only60Count > 0) segments.push(`${only60Count} só 60 ml`);
  if (both60And100Count > 0) segments.push(`${both60And100Count} em 60 ml e 100 ml`);
  if (only100Count > 0) segments.push(`${only100Count} só 100 ml`);
  if (unconfirmedCount > 0) segments.push(`${unconfirmedCount} a confirmar`);

  const summaryLine =
    segments.length > 0
      ? `Volumes reais no catálogo: ${segments.join(', ')} (consulte cada código individualmente).`
      : 'Volumes não confirmados no catálogo.';

  return {
    only60Count,
    both60And100Count,
    only100Count,
    unconfirmedCount,
    sampleWith100mlCodes,
    summaryLine,
  };
}

export interface FixationTechnicalBasis {
  hasSufficientBasis: boolean;
  notesDetail: string;
  reason: 'structured_pyramid' | 'explicit_notes_text' | 'insufficient_notes';
}

/**
 * Evaluates whether a catalog product has sufficient real olfactory note data
 * (pyramid or explicit non-generic note list) to support an individualized,
 * responsible fixation estimate in hours without guessing from family name alone.
 */
export function assessFixationTechnicalBasis(product: CatalogProduct): FixationTechnicalBasis {
  const pyramid = product.pyramid;
  if (pyramid) {
    const sectionsPresent = [
      pyramid.top.length > 0,
      pyramid.heart.length > 0,
      pyramid.base.length > 0,
    ].filter(Boolean).length;
    const totalNotes = pyramid.top.length + pyramid.heart.length + pyramid.base.length;

    if (sectionsPresent >= 2 || totalNotes >= 3) {
      const parts: string[] = [];
      if (pyramid.top.length) parts.push(`Topo: ${pyramid.top.join(', ')}`);
      if (pyramid.heart.length) parts.push(`Coração: ${pyramid.heart.join(', ')}`);
      if (pyramid.base.length) parts.push(`Fundo: ${pyramid.base.join(', ')}`);
      return {
        hasSufficientBasis: true,
        notesDetail: parts.join(' | '),
        reason: 'structured_pyramid',
      };
    }
  }

  const rawNotes = (product.notesText ?? '').trim();
  const normNotes = normalizeSearchableText(rawNotes);
  const normFamily = normalizeSearchableText(product.familyLabel ?? '');

  if (
    rawNotes.length >= 25 &&
    normNotes.length > 0 &&
    normNotes !== normFamily &&
    (/[,;.]|\b(?:topo|coracao|fundo|contem|notas?|acordes?)\b/.test(normNotes) ||
      normNotes.split(' ').length >= 6)
  ) {
    return {
      hasSufficientBasis: true,
      notesDetail: rawNotes.length > 320 ? `${rawNotes.slice(0, 317)}...` : rawNotes,
      reason: 'explicit_notes_text',
    };
  }

  return {
    hasSufficientBasis: false,
    notesDetail: rawNotes || 'Notas detalhadas não cadastradas na planilha.',
    reason: 'insufficient_notes',
  };
}

export function parsePriceCell(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;

  // Strip currency prefix and whitespace while keeping digits, commas, dots
  const cleaned = str
    .replace(/r\$/gi, '')
    .replace(/\s+/g, '')
    .replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // Brazilian thousands + decimal format: 1.250,00
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function isAffirmativeFlag(raw: unknown): boolean {
  const key = normalizeCatalogKey(raw);
  return key === 'sim' || key === 's' || key === '1' || key === 'true' || key === 'yes';
}

function isHiddenRow(rawVisivel: unknown): boolean {
  const key = normalizeCatalogKey(rawVisivel);
  if (!key) return false;
  return (
    key === 'nao' ||
    key === 'n' ||
    key === 'false' ||
    key === '0' ||
    key === 'oculto' ||
    key === 'oculta' ||
    key === 'naovisivel' ||
    key === 'invisivel'
  );
}

export function parseAvailabilityStatus(raw: unknown): {
  status: CatalogAvailabilityStatus;
  label: string;
} {
  const key = normalizeCatalogKey(raw);
  if (!key || key === 'disponivel' || key === 'ativo' || key === 'emestoque') {
    return { status: 'disponivel', label: 'Disponível' };
  }
  if (key.includes('falta') || key.includes('esgotado') || key.includes('indisponivel')) {
    return { status: 'em_falta', label: 'Em Falta' };
  }
  if (key.includes('teste')) {
    return { status: 'em_testes', label: 'Em Testes' };
  }
  if (key.includes('producao')) {
    return { status: 'em_producao', label: 'Em Produção' };
  }
  // "Em breve" (07/12): ainda não chegou — não é recomendado e o catálogo não mostra botões de compra.
  if (key.includes('breve')) {
    return { status: 'em_breve', label: 'Em Breve' };
  }
  return { status: 'disponivel', label: String(raw).trim() || 'Disponível' };
}

export function normalizeGenderField(raw: unknown): {
  profile: GenderProfile;
  label: string;
} {
  const key = normalizeCatalogKey(raw);
  if (key.includes('feminin')) {
    return { profile: 'feminino', label: 'Feminino' };
  }
  if (key.includes('masculin')) {
    return { profile: 'masculino', label: 'Masculino' };
  }
  return { profile: 'compartilhavel', label: 'Unissex' };
}

export function classifyOlfactoryFamily(familyLabel: string, notesText: string): OlfactoryFamily {
  const combined = normalizeSearchableText(`${familyLabel} ${notesText}`);
  const fam = normalizeSearchableText(familyLabel);

  if (/(citric|fresc)/.test(fam)) return 'citrico';
  if (/(floral|chipre floral)/.test(fam)) return 'floral';
  if (/(oriental|ambar|baunilh|gourmand|adocicad)/.test(fam)) return 'oriental';
  if (/(amadeirad|couro|oud|chipre)/.test(fam)) return 'amadeirado';
  if (/(aromatic|fougere|verde|herbal)/.test(fam)) return 'aromatico';

  if (/(citric|bergamota|limao|toranja|mandarina)/.test(combined)) return 'citrico';
  if (/(floral|jasmim|rosa|peonia|geranio|laranjeira)/.test(combined)) return 'floral';
  if (/(baunilha|ambar|tonka|praline|caramelo|canela)/.test(combined)) return 'oriental';
  if (/(cedro|sandalo|vetiver|patchouli|oud|madeira|couro)/.test(combined)) return 'amadeirado';
  return 'aromatico';
}

function inferIntensityFromRealData(
  familyLabel: string,
  notesText: string
): { level: IntensityLevel; label: string } {
  const combined = normalizeSearchableText(`${familyLabel} ${notesText}`);
  if (/(oud|couro|incenso|especiado quente|oriental|ambar|gourmand|baunilha|tabaco)/.test(combined)) {
    return { level: 'marcante', label: 'Marcante' };
  }
  if (/(citric|aquatic|cha branco|bambu|fresco)/.test(combined)) {
    return { level: 'suave', label: 'Suave a moderada' };
  }
  return { level: 'moderada', label: 'Moderada' };
}

function inferOccasionsFromRealData(family: OlfactoryFamily, intensity: IntensityLevel): {
  occasions: OccasionTag[];
  summary: string;
} {
  if (family === 'citrico') {
    return {
      occasions: ['dia_a_dia', 'trabalho', 'verao', 'presente_seguro'],
      summary: 'Dia a dia · Clima quente',
    };
  }
  if (family === 'aromatico') {
    return {
      occasions: ['dia_a_dia', 'trabalho', 'presente_seguro'],
      summary: 'Rotina · Uso versátil',
    };
  }
  if (family === 'floral') {
    return {
      occasions: ['dia_a_dia', 'encontro', 'presente_seguro'],
      summary: 'Dia elegante · Encontros',
    };
  }
  if (family === 'oriental' || intensity === 'marcante') {
    return {
      occasions: ['noite', 'encontro', 'festa'],
      summary: 'Noite · Ocasiões especiais',
    };
  }
  return {
    occasions: ['trabalho', 'noite', 'encontro'],
    summary: 'Versátil · Trabalho e noite',
  };
}

function splitNotesSegment(rawSegment: string): string[] {
  const cleaned = rawSegment
    .trim()
    .replace(/\.+$/, '')
    .replace(/\s+e\s+/gi, ', ');
  return cleaned
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function parseOlfactoryPyramidFromNotes(notesText: string): OlfactoryPyramid | null {
  const text = notesText.trim();
  if (!text) return null;

  const topMatch = text.match(
    /notas?\s+de\s+(?:topo|sa[ií]da)\s*(?:s[aã]o|[eé])?\s*:\s*([^.]+)/i
  );
  const heartMatch = text.match(
    /notas?\s+de\s+cora[çc][aã]o\s*(?:s[aã]o|[eé])?\s*:\s*([^.]+)/i
  );
  const baseMatch = text.match(
    /notas?\s+de\s+fundo\s*(?:s[aã]o|[eé])?\s*:\s*([^.]+)/i
  );

  const top = topMatch ? splitNotesSegment(topMatch[1]) : [];
  const heart = heartMatch ? splitNotesSegment(heartMatch[1]) : [];
  const base = baseMatch ? splitNotesSegment(baseMatch[1]) : [];

  if (top.length === 0 && heart.length === 0 && base.length === 0) {
    return null;
  }

  return { top, heart, base };
}

function extractBalancedJsonObject(source: string, varName: string): Record<string, string> {
  const pattern = new RegExp(`(?:const|let|var)\\s+${varName}\\s*=\\s*\\{`);
  const match = pattern.exec(source);
  if (!match) return {};

  const startIdx = match.index + match[0].length - 1;
  let depth = 0;
  let inString = false;
  let quoteChar = '';
  let escaped = false;

  for (let i = startIdx; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quoteChar) {
        inString = false;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = true;
      quoteChar = ch;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const jsonSlice = source.slice(startIdx, i + 1);
        try {
          const parsed = JSON.parse(jsonSlice) as Record<string, unknown>;
          const safeMap: Record<string, string> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'string' && v.trim()) {
              safeMap[k] = v.trim();
            }
          }
          return safeMap;
        } catch {
          return {};
        }
      }
    }
  }

  return {};
}

export function extractCatalogImageMapsFromHtml(html: string): CatalogImageMaps {
  const rawByCode = extractBalancedJsonObject(html, 'perfumeImageByCode');
  const rawUnisexByName = extractBalancedJsonObject(html, 'unisexImageByName');

  const byCode: Record<string, string> = {};
  for (const [code, relPath] of Object.entries(rawByCode)) {
    byCode[code.trim().toUpperCase()] = relPath.replace(/^\/+/, '');
  }

  const unisexByName: Record<string, string> = {};
  for (const [nameKey, relPath] of Object.entries(rawUnisexByName)) {
    unisexByName[normalizeCatalogKey(nameKey)] = relPath.replace(/^\/+/, '');
  }

  return { byCode, unisexByName };
}

function encodeRelativeAssetPath(relPath: string): string {
  return relPath
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

// One deterministic local asset path for every code mapped by the official catalog.
// This avoids relying on remote image maps or filename guessing in product cards.
const LOCAL_IMAGE_OVERRIDES_BY_CODE: Record<string, string> = {
  "ABF001": "imagens/femininos/ABF001_Dolce_Gabbana_Dolce_Gabbana.webp",
  "ABF002": "imagens/femininos/ABF002_Insolence_Guerlain.webp",
  "ABF003": "imagens/femininos/ABF003_Miracle_Lanc#U00f4me.webp",
  "ABF004": "imagens/femininos/ABF004_My_Way_Giorgio_Armani.webp",
  "ABF005": "imagens/femininos/ABF005_Eternity_Calvin_Klein.webp",
  "ABF006": "imagens/femininos/ABF006_Chance_Chanel.webp",
  "ABF007": "imagens/femininos/ABF007_ABF007.webp",
  "ABF008": "imagens/femininos/ABF008_REFERENCIA.webp",
  "ABF009": "imagens/femininos/ABF009_Si_Giorgio_Armani.webp",
  "ABF010": "imagens/femininos/ABF010_Lily_Boticario.webp",
  "ABF011": "imagens/femininos/ABF011_Amor_Amor_Cacharel.webp",
  "ABF012": "imagens/femininos/ABF012_ABF012.webp",
  "ABF013": "imagens/femininos/ABF013_212_Vip_Rose_Carolina_Herrera.webp",
  "ABF014": "imagens/femininos/ABF014_212_Vip_Carolina_Herrera.webp",
  "ABF015": "imagens/femininos/ABF015_Good_Girl_Leger.webp",
  "ABF016": "imagens/femininos/ABF016_Chanel_n_5.webp",
  "ABF017": "imagens/femininos/ABF017_Chanel.webp",
  "ABF018": "imagens/femininos/ABF018_Fuel_For_Life_Unlilimited.webp",
  "ABF020": "imagens/femininos/ABF020_Poison_Girl_Dior.webp",
  "ABF021": "imagens/femininos/ABF021_Ange_ou_Demon_Givenchy.webp",
  "ABF022": "imagens/femininos/ABF022_Bloom_Gucci.webp",
  "ABF023": "imagens/femininos/ABF023_ABF023.webp",
  "ABF024": "imagens/femininos/ABF024_Pear_Freesia_Jo_Malone.webp",
  "ABF025": "imagens/femininos/ABF025_Hypnose_Lancome.webp",
  "ABF026": "imagens/femininos/ABF026_Rose_Des_Vents_Louis_Vuitton.webp",
  "ABF027": "imagens/femininos/ABF027_ABF027.webp",
  "ABF028": "imagens/femininos/ABF028_Olympea_Intense_Paco_Rabanne.webp",
  "ABF029": "imagens/femininos/ABF029_Pure_XS_Paco_Rabanne.webp",
  "ABF030": "imagens/femininos/ABF030_Olympea_Paco_Rabanne.webp",
  "ABF031": "imagens/femininos/ABF031_Angel.webp",
  "ABF032": "imagens/femininos/ABF032_Rose_Prick_Tom_Ford.webp",
  "ABF033": "imagens/femininos/ABF033_Pink_Sugar_Aquolina.webp",
  "ABF034": "imagens/femininos/ABF034_Fantasy_Britney_Spears.webp",
  "ABF035": "imagens/femininos/ABF035_Euphoria_Calvin_Klein.webp",
  "ABF036": "imagens/femininos/ABF036_ABF036.webp",
  "ABF037": "imagens/femininos/ABF037_212_Sexy_Carolina_Herrera.webp",
  "ABF038": "imagens/femininos/ABF038_Cherie_Miss_Dior.webp",
  "ABF039": "imagens/femininos/ABF039_Jadore_Dior.webp",
  "ABF040": "imagens/femininos/ABF040_Miss_Dior_Blooming_Bouquet.webp",
  "ABF041": "imagens/femininos/ABF041_Hypnotic_Poison_Dior.webp",
  "ABF042": "imagens/femininos/ABF042_tuberosa_mimosa_jasmim_sandalo.webp",
  "ABF043": "imagens/femininos/ABF043_Idole_Lancome.webp",
  "ABF044": "imagens/femininos/ABF044_REFERENCIA.webp",
  "ABF045": "imagens/femininos/ABF045_Rouge_Royal_Marina_de_Bourbon.webp",
  "ABF046": "imagens/femininos/ABF046_Angel_Muse_Thierry_Mugler.webp",
  "ABF047": "imagens/femininos/ABF047_ABF047.webp",
  "ABF048": "imagens/femininos/ABF048_212_NYC_Carolina_Herrera.webp",
  "ABF049": "imagens/femininos/ABF049_La_Vie_Est_Belle_Lancome.webp",
  "ABF050": "imagens/femininos/ABF050_Lady_Million_Paco_Rabanne.webp",
  "ABF051": "imagens/femininos/ABF051_ABF051.webp",
  "ABF052": "imagens/femininos/ABF052_ABF052.webp",
  "ABF053": "imagens/femininos/ABF053_Love_Animale.webp",
  "ABF054": "imagens/femininos/ABF054_Midnight_Poison.webp",
  "ABF055": "imagens/femininos/ABF055_Scandal_Jean_Paul_Gaultier.webp",
  "ABF056": "imagens/femininos/ABF056_Good_Girl_Carolina_Herrera.webp",
  "ABF057": "imagens/femininos/ABF057_ABF057.webp",
  "ABF058": "imagens/femininos/ABF058_Linterdit_Givenchy.webp",
  "ABF059": "imagens/femininos/ABF059_SO_Scandal_Jean_Paul_Gaultier.webp",
  "ABF060": "imagens/femininos/ABF060_Flower_Kenzo.webp",
  "ABF061": "imagens/femininos/ABF061_Coco_Mademoiselle_Chanel.webp",
  "ABF062": "imagens/femininos/ABF062_Scandal_By_Night.webp",
  "ABF063": "imagens/femininos/ABF063_La_Belle_Jean_Paul_Gaultier.webp",
  "ABF064": "imagens/femininos/ABF064_Floral_Amadeirado_Almiscarado.webp",
  "ABF065": "imagens/femininos/ABF065_Alien_Mugler.webp",
  "ABF066": "imagens/femininos/ABF066_Chloe.webp",
  "ABF067": "imagens/femininos/ABF067_Egeo_Boticario.webp",
  "ABF068": "imagens/femininos/ABF068_Light_Blue_Intense.webp",
  "ABF069": "imagens/femininos/ABF069_212_Heroes_Forever_Young.webp",
  "ABF070": "imagens/femininos/ABF070_Very_Good_Girl.webp",
  "ABF071": "imagens/femininos/ABF071_Lost_Cherry.webp",
  "ABF072": "imagens/femininos/ABF072_Pure_Poison.webp",
  "ABF073": "imagens/femininos/ABF073_Royal_Amber.webp",
  "ABF074": "imagens/femininos/ABF074_Mimosa_Cardamom.webp",
  "ABF075": "imagens/femininos/ABF075_ABF075.webp",
  "ABF076": "imagens/femininos/ABF076_Paradoxe.webp",
  "ABF077": "imagens/femininos/ABF077_Florabotanica.webp",
  "ABF078": "imagens/femininos/ABF078_Bade_e_Al_Oud_Sublime.webp",
  "ABF079": "imagens/femininos/ABF079_ABF079.webp",
  "ABF080": "imagens/femininos/ABF080_Yara.webp",
  "ABF081": "imagens/femininos/ABF081_For_Her.webp",
  "ABF082": "imagens/femininos/ABF082_Goddess.webp",
  "ABF083": "imagens/femininos/ABF083_Sabah_Al_Ward.webp",
  "ABF084": "imagens/femininos/ABF084_Santal_33.webp",
  "ABF085": "imagens/femininos/ABF085_Delina_Exclusif.webp",
  "ABF086": "imagens/femininos/ABF086_Libre.webp",
  "ABF087": "imagens/femininos/ABF087_Acqua_Di_Gioia.webp",
  "ABF088": "imagens/femininos/ABF088_Million_Gold.webp",
  "ABF089": "imagens/femininos/ABF089_Toy_2_Pearl.webp",
  "ABF090": "imagens/femininos/ABF090_Rabab_Blue.webp",
  "ABF091": "imagens/femininos/ABF091_ABF091.webp",
  "ABF092": "imagens/femininos/ABF092_Noor_Al_Sabah.webp",
  "ABF093": "imagens/femininos/ABF093_Amber_Rouge.webp",
  "ABF094": "imagens/femininos/ABF094_Valaya.webp",
  "ABF095": "imagens/femininos/ABF095_Meliora.webp",
  "ABF096": "imagens/femininos/ABF096_Oriana.webp",
  "ABF097": "imagens/femininos/ABF097_Musamam_White_Intense.webp",
  "ABF098": "imagens/femininos/ABF098_Fakhar_Rose.webp",
  "ABF099": "imagens/femininos/ABF099_Nerolia_Vetiver.png",
  "ABF100": "imagens/femininos/ABF100_Carmina.webp",
  "ABF101": "imagens/femininos/ABF101_La_Bomba.webp",
  "ABF102": "imagens/femininos/ABF102_Yara_Elixir.webp",
  "ABF103": "imagens/femininos/ABF103_Scandal_Intense.webp",
  "ABF104": "imagens/femininos/ABF104_Venus.webp",
  "ABF105": "imagens/femininos/ABF105_Chance_Splendide.webp",
  "ABF106": "imagens/femininos/ABF106_Valaya_Exclusif.webp",
  "ABF107": "imagens/femininos/ABF107_Linterdit_Rouge_Ultime.webp",
  "ABF108": "imagens/femininos/ABF108_My_Way_Nectar.webp",
  "ABF109": "imagens/femininos/ABF109_Aventus_For_Her.webp",
  "ABF150": "imagens/unissex/Renaissance.webp",
  "ABM001": "imagens/masculinos/ABM001_Fierce.webp",
  "ABM002": "imagens/masculinos/ABM002_Animale_For_Men.webp",
  "ABM003": "imagens/masculinos/ABM003_The_Secret.webp",
  "ABM004": "imagens/masculinos/ABM004_Armani_Code_Absolu.webp",
  "ABM006": "imagens/masculinos/ABM006_Armani_Code.webp",
  "ABM008": "imagens/masculinos/ABM008_Armani_Diamonds.webp",
  "ABM009": "imagens/masculinos/ABM009_Azzaro_Pour_Homme.webp",
  "ABM010": "imagens/masculinos/ABM010_Wanted_By_Night.webp",
  "ABM011": "imagens/masculinos/ABM011_Man_In_Black.webp",
  "ABM012": "imagens/masculinos/ABM012_CK_One.webp",
  "ABM013": "imagens/masculinos/ABM013_CK_Be.webp",
  "ABM014": "imagens/masculinos/ABM014_Euphoria_Men.webp",
  "ABM015": "imagens/masculinos/ABM015_212_Vip.webp",
  "ABM016": "imagens/masculinos/ABM016_Bad_Boy.webp",
  "ABM017": "imagens/masculinos/ABM017_212_Vip_Black.webp",
  "ABM018": "imagens/masculinos/ABM018_CH_Men_Prive.webp",
  "ABM019": "imagens/masculinos/ABM019_212_Men.webp",
  "ABM020": "imagens/masculinos/ABM020_Bleu_de_Chanel.webp",
  "ABM021": "imagens/masculinos/ABM021_Creed_Aventus.webp",
  "ABM022": "imagens/masculinos/ABM022_Fuel_for_Life_Homme.webp",
  "ABM023": "imagens/masculinos/ABM023_Sauvage.webp",
  "ABM024": "imagens/masculinos/ABM024_D_G_Pour_Homme.webp",
  "ABM025": "imagens/masculinos/ABM025_Ferrari_Black.webp",
  "ABM026": "imagens/masculinos/ABM026_Gentlemen_Only_Intense.webp",
  "ABM027": "imagens/masculinos/ABM027_Boss_Bottled.webp",
  "ABM028": "imagens/masculinos/ABM028_L_Issey.webp",
  "ABM029": "imagens/masculinos/ABM029_Le_Male.webp",
  "ABM030": "imagens/masculinos/ABM030_Ultra_Male.webp",
  "ABM031": "imagens/masculinos/ABM031_Le_Beau.webp",
  "ABM032": "imagens/masculinos/ABM032_Scandal_Pour_Homme.webp",
  "ABM033": "imagens/masculinos/ABM033_Lapidus_Pour_Homme.webp",
  "ABM034": "imagens/masculinos/ABM034_Noir_Extreme.webp",
  "ABM035": "imagens/masculinos/ABM035_1_Million.webp",
  "ABM036": "imagens/masculinos/ABM036_Black_XS.webp",
  "ABM037": "imagens/masculinos/ABM037_Invictus_Victory.webp",
  "ABM038": "imagens/masculinos/ABM038_Phantom.webp",
  "ABM039": "imagens/masculinos/ABM039_Invictus.webp",
  "ABM040": "imagens/masculinos/ABM040_Pegasus.webp",
  "ABM041": "imagens/masculinos/ABM041_L_Homme_Prada.webp",
  "ABM042": "imagens/masculinos/ABM042_Polo_Blue.webp",
  "ABM043": "imagens/masculinos/ABM043_Polo_Black.webp",
  "ABM044": "imagens/masculinos/ABM044_Angel_Men.webp",
  "ABM045": "imagens/masculinos/ABM045_Fucking_Fabulous.webp",
  "ABM046": "imagens/masculinos/ABM046_Tobacco_Vanilla.webp",
  "ABM048": "imagens/masculinos/ABM048_Versace_Pour_Homme.webp",
  "ABM049": "imagens/masculinos/ABM049_Dylan_Blue.webp",
  "ABM050": "imagens/masculinos/ABM050_Body_Kouros.webp",
  "ABM051": "imagens/masculinos/ABM051_Polo_Green.webp",
  "ABM052": "imagens/masculinos/ABM052_Drakkar_Noir.webp",
  "ABM054": "imagens/masculinos/ABM054_Joop_Homme.webp",
  "ABM055": "imagens/masculinos/ABM055_Sauvage_Elixir.webp",
  "ABM056": "imagens/masculinos/ABM056_212_Heroes.webp",
  "ABM057": "imagens/masculinos/ABM057_Ralphs_Club.webp",
  "ABM058": "imagens/masculinos/ABM058_Bitter_Peach.webp",
  "ABM059": "imagens/masculinos/ABM059_Hacivat.webp",
  "ABM060": "imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp",
  "ABM061": "imagens/masculinos/ABM061_Silver_Scent.webp",
  "ABM062": "imagens/masculinos/ABM062_Emblem_Intense.webp",
  "ABM063": "imagens/masculinos/ABM063_Layton.webp",
  "ABM064": "imagens/masculinos/ABM064_Spicebomb.webp",
  "ABM065": "imagens/masculinos/ABM065_Ombre_Leather.webp",
  "ABM066": "imagens/masculinos/ABM066_Black_Phantom.webp",
  "ABM067": "imagens/masculinos/ABM067_Bareeq_Al_Dhahab.webp",
  "ABM068": "imagens/masculinos/ABM068_Acqua_Di_Gio_Parfum.webp",
  "ABM069": "imagens/masculinos/ABM069_Kalemat.webp",
  "ABM070": "imagens/masculinos/ABM070_Oud_Wood.png",
  "ABM071": "imagens/masculinos/ABM071_Asad.webp",
  "ABM072": "imagens/masculinos/ABM072_Malbec.webp",
  "ABM073": "imagens/masculinos/ABM073_Scandal_Pour_Homme_Absolu.webp",
  "ABM074": "imagens/masculinos/ABM074_African_Leather.webp",
  "ABM075": "imagens/masculinos/ABM075_Spicebomb_Extreme.webp",
  "ABM076": "imagens/masculinos/ABM076_Pure_XS.webp",
  "ABM077": "imagens/masculinos/ABM077_Oajan.webp",
  "ABM078": "imagens/masculinos/ABM078_Fakhar_Black.webp",
  "ABM079": "imagens/masculinos/ABM079_Haltane.webp",
  "ABM080": "imagens/masculinos/ABM080_Asad_Bourbon.webp",
  "ABM081": "imagens/masculinos/ABM081_Allure_Homme_Sport.webp",
  "ABM082": "imagens/masculinos/ABM082_The_Most_Wanted.webp",
  "ABM083": "imagens/masculinos/ABM083_Althair.webp",
  "ABM084": "imagens/masculinos/ABM084_Asad_Elixir.webp",
  "ABM085": "imagens/masculinos/ABM085_Imagination.webp",
  "ABM086": "imagens/masculinos/ABM086_Le_Male_Elixir.webp",
  "ABM087": "imagens/masculinos/ABM087_Absolu_Aventus.webp",
  "ABM088": "imagens/masculinos/ABM088_Boss_Bottled_Elixir.webp",
  "ABM089": "imagens/masculinos/ABM089_Versace_Eros.webp",
  "ABU001": "imagens/unissex/Pomegranate Noir.webp",
  "ABU011": "imagens/unissex/CK One.webp",
  "ABU003": "imagens/unissex/Baccarat Rouge 540.webp",
  "ABU013": "imagens/unissex/Fucking Fabulous.webp",
  "ABU019": "imagens/unissex/Black Phantom.webp",
};

// ---------------------------------------------------------------------------
// Imagens de perfumes novos: procuradas na pasta do próprio consultor
// (public/site/imagens/<pasta>/<arquivo>), com a mesma busca da página do catálogo
// do consultor (public/site/index.html, Alterações 24 e 25). Independente do site online.
// ---------------------------------------------------------------------------
const OFFICIAL_IMAGE_FOLDERS = ['masculinos', 'femininos', 'unissex'];

/** Endereço na pasta de imagens do PRÓPRIO consultor (public/site/imagens). Nunca o catálogo que está online. */
function officialImageUrl(relPath: string): string {
  return `/site/${encodeRelativeAssetPath(relPath)}`;
}

function genderFolders(genderLabel: string): string[] {
  const g = normalizeCatalogKey(genderLabel);
  if (g.includes('unissex') || g.includes('unisex') || g.includes('compartilh')) return ['unissex'];
  if (g.includes('feminin')) return ['femininos', 'feminino'];
  if (g.includes('masculin')) return ['masculinos', 'masculino'];
  return ['unissex', 'masculinos', 'femininos'];
}

/** Coluna "Imagem" (opcional): aceita "pasta/arquivo.webp", "imagens/pasta/arquivo.webp" ou só "arquivo.webp". */
function buildSheetImageCandidates(sheetImage: string, genderLabel: string): string[] {
  const value = String(sheetImage ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^https?:\/\/[^/]+\//i, '')
    .replace(/^\/+/, '')
    .replace(/^site\//i, '')
    .replace(/^imagens\//i, '');
  if (!value) return [];
  if (value.includes('/')) return [officialImageUrl(`imagens/${value}`)];
  const preferred = genderFolders(genderLabel).filter((folder) => OFFICIAL_IMAGE_FOLDERS.includes(folder));
  return [...new Set([...preferred, ...OFFICIAL_IMAGE_FOLDERS])].map((folder) => officialImageUrl(`imagens/${folder}/${value}`));
}

function buildOfficialGuessCandidates(upperCode: string, inspirationRaw: string, genderLabel: string): string[] {
  // O catálogo oficial trabalha com a inspiração em maiúsculas; aqui faz igual.
  const inspiration = inspirationRaw.trim().toUpperCase();
  const code = /^AB[MFU]\d{2,4}$/.test(upperCode) ? upperCode : '';
  if (!inspiration && !code) return [];
  const safeName = inspiration.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').trim();
  const hyphenName = safeName.replace(/_+/g, '-');
  const spaceName = safeName.replace(/_+/g, ' ');
  // Mesma regra do catálogo oficial (inclusive o mesmo jeito de pôr maiúscula), para os dois acharem as mesmas imagens.
  const titleName = spaceName.toLocaleLowerCase('pt-BR').replace(/\b\p{L}/gu, (ch) => ch.toLocaleUpperCase('pt-BR'));
  const lowerName = spaceName.toLocaleLowerCase('pt-BR');
  const upperName = spaceName.toLocaleUpperCase('pt-BR');
  const plainLower = lowerName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`´]/g, '').replace(/\s+/g, ' ').trim();
  const plainTitle = plainLower.replace(/(^|\s)(\S)/g, (_m, sep, ch) => sep + ch.toUpperCase());
  const rawSafe = inspirationRaw.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_');
  const rawVariants = rawSafe ? [rawSafe, rawSafe.replace(/_+/g, ' '), rawSafe.replace(/_+/g, '-')] : [];
  const safeVariants = [
    safeName,
    titleName.replace(/\s+/g, '_'),
    lowerName.replace(/\s+/g, '_'),
    upperName.replace(/\s+/g, '_'),
    hyphenName,
    titleName,
    lowerName,
    upperName,
    titleName.replace(/\s+/g, '-'),
    lowerName.replace(/\s+/g, '-'),
    upperName.replace(/\s+/g, '-'),
    plainTitle,
    plainTitle.replace(/\s+/g, '_'),
    // Também do jeito exato que está escrito na planilha (ex.: "Bleu de Chanel", "CK One", "Black XS").
    ...rawVariants,
  ];
  const folders = genderFolders(genderLabel);
  const extensions = ['.webp', '.WEBP', '.png', '.PNG', '.jpg', '.JPG', '.jpeg'];
  const paths: string[] = [];
  // Primeiro: o arquivo com o nome EXATAMENTE como está na coluna Inspiração (ex.: "Teste imagem.png").
  const exactName = rawSafe.replace(/_+/g, ' ');
  if (exactName) for (const folder of folders) for (const ext of ['.webp', '.png', '.jpg']) paths.push(`imagens/${folder}/${exactName}${ext}`);
  for (const folder of folders) {
    const names = [...new Set([inspiration, ...safeVariants])];
    if (code && safeName) {
      names.push(`${code}_${safeName}`, `${code}_${titleName.replace(/\s+/g, '_')}`, `${code}_${plainTitle.replace(/\s+/g, '_')}`);
      if (rawSafe) names.push(`${code}_${rawSafe}`);
    }
    if (code) names.push(code);
    for (const name of names) {
      if (!name) continue;
      for (const ext of extensions) paths.push(`imagens/${folder}/${name}${ext}`);
    }
  }
  // Última tentativa: imagem numa pasta diferente do gênero da planilha. Só as grafias mais comuns.
  for (const folder of OFFICIAL_IMAGE_FOLDERS) {
    if (folders.includes(folder)) continue;
    const names = [
      rawSafe,
      code && rawSafe ? `${code}_${rawSafe}` : '',
      titleName,
      titleName.replace(/\s+/g, '_'),
      plainTitle,
      plainTitle.replace(/\s+/g, '_'),
      code ? `${code}_${titleName.replace(/\s+/g, '_')}` : '',
      code,
    ];
    for (const name of new Set(names)) {
      if (!name) continue;
      for (const ext of ['.webp', '.png', '.jpg']) paths.push(`imagens/${folder}/${name}${ext}`);
    }
  }
  return [...new Set(paths)].map(officialImageUrl);
}

export function resolveRealPerfumeImageUrl(
  code: string,
  inspiration: string,
  _genderLabel: string,
  maps: CatalogImageMaps,
  _catalogBaseUrl: string = DEFAULT_CATALOG_BASE_URL,
  sheetImage: string = ''
): { url: string; candidates: string[]; matchedFromMap: boolean } {
  const base = resolveMappedOrLocalImage(code, inspiration, _genderLabel, maps);
  // Coluna "Imagem" da planilha: o arquivo informado pelo dono vem primeiro; o resto fica de reserva.
  const fromSheet = buildSheetImageCandidates(sheetImage, _genderLabel);
  if (!fromSheet.length) return base;
  const candidates = [...new Set([...fromSheet, ...base.candidates])];
  return { url: candidates[0], candidates, matchedFromMap: base.matchedFromMap };
}

function resolveMappedOrLocalImage(
  code: string,
  inspiration: string,
  genderLabel: string,
  maps: CatalogImageMaps
): { url: string; candidates: string[]; matchedFromMap: boolean } {
  const upperCode = code.trim().toUpperCase();
  const normalizedInspiration = normalizeCatalogKey(inspiration);

  // The map is bundled from this project's public/site/index.html.
  // Every mapped image is served locally from /site; never use the retired
  // external catalog host and never guess a filename.
  const mappedPath =
    (upperCode && maps.byCode[upperCode]) ||
    (normalizedInspiration && maps.unisexByName[normalizedInspiration]);

  if (mappedPath) {
    const normalizedPath = mappedPath
      .trim()
      .replace(/^https?:\/\/[^/]+\//i, '')
      .replace(/^\/+/, '')
      .replace(/^site\//, '')
      .replace(/#U00ec/gi, 'i');
    const url = `/site/${encodeRelativeAssetPath(normalizedPath)}`;
    return { url, candidates: [url], matchedFromMap: true };
  }

  // Preserve the verified local per-code fallback for items not yet present
  // in the site's shared image map.
  const localPath = LOCAL_IMAGE_OVERRIDES_BY_CODE[upperCode];
  if (!localPath) {
    // Perfume novo (fora da lista): procura na pasta do próprio consultor, como a página do catálogo.
    const candidates = buildOfficialGuessCandidates(upperCode, inspiration, genderLabel);
    return { url: candidates[0] ?? '', candidates, matchedFromMap: false };
  }

  const url = `/site/${encodeRelativeAssetPath(localPath)}`;
  return { url, candidates: [url], matchedFromMap: false };
}

interface SheetColumnIndices {
  codigo: number;
  casaFragrancia: number;
  inspiracao: number;
  genero: number;
  arabe: number;
  familia: number;
  notas: number;
  tem60ml: number;
  tem100ml: number;
  preco60ml: number;
  preco100ml: number;
  novidade: number;
  disponibilidade: number;
  visivel: number;
  imagem: number;
}

function resolveSheetColumnIndices(headerRow: unknown[]): SheetColumnIndices {
  const headers = headerRow.map((cell) => normalizeCatalogKey(cell));
  const findCol = (predicates: Array<(h: string) => boolean>, fallback: number): number => {
    for (const pred of predicates) {
      const idx = headers.findIndex(pred);
      if (idx >= 0) return idx;
    }
    return fallback;
  };

  return {
    codigo: findCol([(h) => h === 'codigo', (h) => h.includes('codigo')], 0),
    casaFragrancia: findCol(
      [
        (h) => h === 'casadafragrancia',
        (h) => h.includes('casadafragrancia'),
        (h) => h === 'marca',
        (h) => h.includes('casaperfumista'),
      ],
      1
    ),
    inspiracao: findCol([(h) => h === 'inspiracao', (h) => h.includes('inspiracao')], 2),
    genero: findCol([(h) => h === 'genero', (h) => h.includes('genero')], 3),
    arabe: findCol([(h) => h === 'arabe', (h) => h.includes('arabe')], 4),
    familia: findCol([(h) => h === 'familia', (h) => h.includes('familia')], 5),
    notas: findCol([(h) => h === 'notas', (h) => h.includes('nota')], 6),
    tem60ml: findCol([(h) => h === 'tem60ml', (h) => h.includes('tem60')], 7),
    tem100ml: findCol([(h) => h === 'tem100ml', (h) => h.includes('tem100')], 8),
    preco60ml: findCol([(h) => h === 'preco60ml', (h) => h.includes('preco60')], 9),
    preco100ml: findCol([(h) => h === 'preco100ml', (h) => h.includes('preco100')], 10),
    novidade: findCol([(h) => h === 'novidade', (h) => h.includes('novidade')], 11),
    disponibilidade: findCol(
      [(h) => h === 'disponibilidade', (h) => h.includes('disponib'), (h) => h === 'status'],
      12
    ),
    visivel: findCol(
      [(h) => h === 'visivel', (h) => h.includes('visivel'), (h) => h.includes('oculto')],
      13
    ),
    // Coluna opcional "Imagem" (no final da planilha): nome exato do arquivo no catálogo oficial.
    imagem: findCol([(h) => h === 'imagem', (h) => h.includes('imagem'), (h) => h === 'foto'], -1),
  };
}

export function parseSheetRowsToCatalog(
  rows: unknown[][],
  maps: CatalogImageMaps,
  catalogBaseUrl: string = DEFAULT_CATALOG_BASE_URL,
  fetchedAt: string = new Date().toISOString()
): RealCatalogSnapshot {
  const normalizedBaseUrl = catalogBaseUrl.trim().endsWith('/')
    ? catalogBaseUrl.trim()
    : `${catalogBaseUrl.trim()}/`;

  if (!Array.isArray(rows) || rows.length < 2) {
    return {
      products: [],
      availableProducts: [],
      unavailableProducts: [],
      stats: {
        totalRows: 0,
        visibleCount: 0,
        hiddenCount: 0,
        availableCount: 0,
        outOfStockCount: 0,
        inTestingCount: 0,
        inProductionCount: 0,
        newCount: 0,
        arabicCount: 0,
        mappedImageCount: 0,
        emptyPriceVolumeCount: 0,
      },
      catalogUrl: normalizedBaseUrl,
      fetchedAt,
    };
  }

  const col = resolveSheetColumnIndices(rows[0]);
  const corCol = (rows[0] ?? []).findIndex((h) => normalizeCatalogKey(h) === 'cordorotulo');
  const products: CatalogProduct[] = [];
  const availableProducts: CatalogProduct[] = [];
  const unavailableProducts: CatalogProduct[] = [];

  let totalRows = 0;
  let hiddenCount = 0;
  let outOfStockCount = 0;
  let inTestingCount = 0;
  let inProductionCount = 0;
  let newCount = 0;
  let arabicCount = 0;
  let mappedImageCount = 0;
  let emptyPriceVolumeCount = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const code = String(row[col.codigo] ?? '').trim().toUpperCase();
    const inspiration = String(row[col.inspiracao] ?? '').trim();
    if (!code && !inspiration) continue;

    totalRows += 1;

    if (isHiddenRow(row[col.visivel])) {
      hiddenCount += 1;
      continue;
    }

    const referenceBrand = String(row[col.casaFragrancia] ?? '').trim() || null;
    const gender = normalizeGenderField(row[col.genero]);
    const familyLabelRaw = String(row[col.familia] ?? '').trim();
    const notesText = String(row[col.notas] ?? '').trim();
    const family = classifyOlfactoryFamily(familyLabelRaw, notesText);
    const familyLabel = familyLabelRaw || 'Perfumaria Artesanal';
    const intensity = inferIntensityFromRealData(familyLabel, notesText);
    const occasionInfo = inferOccasionsFromRealData(family, intensity.level);
    const pyramid = parseOlfactoryPyramidFromNotes(notesText);

    const has60Flag = isAffirmativeFlag(row[col.tem60ml]);
    const has100Flag = isAffirmativeFlag(row[col.tem100ml]);
    const parsedPrice60 = parsePriceCell(row[col.preco60ml]);
    const parsedPrice100 = parsePriceCell(row[col.preco100ml]);

    const volumes: ProductVolumePrice[] = [];
    if (has60Flag || parsedPrice60 !== null) {
      if (parsedPrice60 === null) emptyPriceVolumeCount += 1;
      volumes.push({
        volumeLabel: '60 ml',
        price: parsedPrice60,
      });
    }
    if (has100Flag || parsedPrice100 !== null) {
      if (parsedPrice100 === null) emptyPriceVolumeCount += 1;
      volumes.push({
        volumeLabel: '100 ml',
        price: parsedPrice100,
      });
    }

    const isNew = isAffirmativeFlag(row[col.novidade]);
    const isArabic = isAffirmativeFlag(row[col.arabe]);
    if (isNew) newCount += 1;
    if (isArabic) arabicCount += 1;

    const availabilityInfo = parseAvailabilityStatus(row[col.disponibilidade]);
    if (availabilityInfo.status === 'em_falta') outOfStockCount += 1;
    else if (availabilityInfo.status === 'em_testes') inTestingCount += 1;
    else if (availabilityInfo.status === 'em_producao') inProductionCount += 1;

    const imageResolution = resolveRealPerfumeImageUrl(
      code,
      inspiration,
      gender.label,
      maps,
      normalizedBaseUrl,
      col.imagem >= 0 ? String(row[col.imagem] ?? '') : ''
    );
    if (imageResolution.matchedFromMap) {
      mappedImageCount += 1;
    }

    const displayName = inspiration || code;
    const subtitleParts = [
      gender.label,
      familyLabel,
      isArabic ? 'Árabe' : null,
      isNew ? 'Novidade' : null,
    ].filter(Boolean);

    const description = notesText
      ? `${familyLabel}. ${notesText}`
      : `Fragrância ${gender.label.toLowerCase()} da família ${familyLabel} no catálogo da Artesanal Blumenau.`;

    const topNotesPreview = pyramid?.top?.slice(0, 3).join(', ');
    const consultantGuidance = topNotesPreview
      ? `Fragrância ${gender.label.toLowerCase()} ${familyLabel.toLowerCase()}, destacando ${topNotesPreview}.`
      : `Fragrância ${gender.label.toLowerCase()} da família ${familyLabel.toLowerCase()} na coleção Artesanal Blumenau.`;

    const product: CatalogProduct = {
      id: code || `ab-row-${i}`,
      isDemo: false,
      code: code || null,
      name: displayName,
      inspirationName: inspiration || null,
      referenceBrand,
      ...(corCol >= 0 && String(row[corCol] ?? '').trim() ? { labelColor: String(row[corCol]).trim() } : {}),
      subtitle: subtitleParts.join(' · '),
      family,
      familyLabel,
      concentration: null,
      intensity: intensity.level,
      intensityLabel: intensity.label,
      fixationInfo: null,
      projectionInfo: null,
      availability: availabilityInfo.label,
      availabilityStatus: availabilityInfo.status,
      isNew,
      isArabic,
      genderProfile: gender.profile,
      genderLabel: gender.label,
      volumes: volumes.length > 0 ? volumes : null,
      image: imageResolution.url,
      imageCandidates: imageResolution.candidates,
      imageAlt: `Frasco do perfume ${code || 'AB'} (${gender.label} · ${familyLabel}) da Artesanal Blumenau`,
      description,
      consultantGuidance,
      notesText: notesText || null,
      pyramid,
      occasions: occasionInfo.occasions,
      occasionSummary: occasionInfo.summary,
      productUrl: normalizedBaseUrl,
    };

    products.push(product);
    if (availabilityInfo.status === 'disponivel') {
      availableProducts.push(product);
    } else {
      unavailableProducts.push(product);
    }
  }

  return {
    products,
    availableProducts,
    unavailableProducts,
    stats: {
      totalRows,
      visibleCount: products.length,
      hiddenCount,
      availableCount: availableProducts.length,
      outOfStockCount,
      inTestingCount,
      inProductionCount,
      newCount,
      arabicCount,
      mappedImageCount,
      emptyPriceVolumeCount,
    },
    catalogUrl: normalizedBaseUrl,
    fetchedAt,
  };
}

function compactNotesForManifest(product: CatalogProduct, compact: boolean): string {
  const parts: string[] = [];
  if (compact) {
    // Keep the complete source description: the parsed pyramid is derived from notesText,
    // and taking only its first item would hide real olfactory details from Gemini.
    if (product.notesText?.trim()) {
      parts.push(product.notesText.trim());
    } else {
      if (product.pyramid?.top.length) parts.push(`T:${product.pyramid.top.join(', ')}`);
      if (product.pyramid?.heart.length) parts.push(`C:${product.pyramid.heart.join(', ')}`);
      if (product.pyramid?.base.length) parts.push(`F:${product.pyramid.base.join(', ')}`);
    }
  } else {
    if (product.pyramid?.top.length) parts.push(`Topo: ${product.pyramid.top.join(', ')}`);
    if (product.pyramid?.heart.length) parts.push(`Coração: ${product.pyramid.heart.join(', ')}`);
    if (product.pyramid?.base.length) parts.push(`Fundo: ${product.pyramid.base.join(', ')}`);
    if (product.notesText?.trim()) parts.push(`Descrição completa: ${product.notesText.trim()}`);
  }
  return parts.length > 0 ? parts.join('; ') : 'Notas não informadas na planilha';
}

export function buildProtectedOlfactorySummary(product: CatalogProduct): string {
  const highlights: string[] = [];
  if (product.pyramid?.top?.length) {
    highlights.push(`saída de ${product.pyramid.top.slice(0, 2).join(' e ')}`);
  }
  if (product.pyramid?.heart?.length) {
    highlights.push(`coração de ${product.pyramid.heart.slice(0, 2).join(' e ')}`);
  }
  if (product.pyramid?.base?.length) {
    highlights.push(`fundo de ${product.pyramid.base.slice(0, 2).join(' e ')}`);
  }

  if (highlights.length > 0) {
    return `Perfil ${product.genderLabel.toLowerCase()} ${product.familyLabel.toLowerCase()}, combinando ${highlights.slice(0, 2).join(' com ')}.`;
  }
  return `Perfil ${product.genderLabel.toLowerCase()} na família ${product.familyLabel.toLowerCase()} do catálogo Artesanal Blumenau.`;
}

export function buildRealCatalogManifest(
  availableProducts: CatalogProduct[],
  unavailableProducts: CatalogProduct[],
  totals?: {
    totalAvailable?: number;
    totalUnavailable?: number;
    catalogVolumeSummary?: string;
  }
): string {
  const formatInspirationColumn = (p: CatalogProduct): string => {
    const exactInspiration =
      p.inspirationName !== undefined
        ? p.inspirationName?.trim() || null
        : p.name && p.name.trim().toUpperCase() !== (p.code ?? p.id).trim().toUpperCase()
        ? p.name.trim()
        : null;
    if (!exactInspiration) {
      return 'Inspiração: [não cadastrada]';
    }
    const brand = p.referenceBrand ? ` (${p.referenceBrand})` : '';
    return `Inspiração: ${exactInspiration}${brand}`;
  };

  const isFilteredAvailable =
    typeof totals?.totalAvailable === 'number' && totals.totalAvailable > availableProducts.length;
  const availableLines = availableProducts.map((p) => {
    const tags = [p.isArabic ? 'Árabe' : null, p.isNew ? 'Novidade' : null]
      .filter(Boolean)
      .join(', ');
    const tagStr = tags ? ` | Tags: ${tags}` : '';
    const prices = formatIndividualVolumeAvailability(p.volumes);
    return `${p.id} | ${formatInspirationColumn(p)} | ${p.genderLabel} | ${p.familyLabel}${tagStr} | ${prices} | ${compactNotesForManifest(p, isFilteredAvailable)}`;
  });

  const unavailableLines = unavailableProducts.map((p) => {
    return `${p.id} | ${formatInspirationColumn(p)} | ${p.genderLabel} | Status REAL: ${p.availability ?? 'Indisponível'}`;
  });

  const availableHeaderCount = isFilteredAvailable
    ? `${availableProducts.length} itens mais relevantes selecionados de ${totals.totalAvailable} disponíveis no catálogo completo`
    : `${availableProducts.length} itens`;
  const volumeNote = totals?.catalogVolumeSummary ? ` ${totals.catalogVolumeSummary}` : '';

  let manifest = `PERFUMES DISPONÍVEIS NO CATÁLOGO REAL DA ARTESANAL BLUMENAU (${availableHeaderCount} — use APENAS códigos desta lista em recommendedSlotIds; NUNCA invente códigos, notas, famílias ou preços fora desta lista; o campo "Inspiração" é informação comercial oficial do catálogo e pode ser informado fielmente quando o cliente perguntar, ou indicado como não confirmado se estiver "[não cadastrada]").${volumeNote}\n`;
  manifest += availableLines.join('\n');

  if (unavailableLines.length > 0) {
    const isFilteredUnavailable =
      typeof totals?.totalUnavailable === 'number' &&
      totals.totalUnavailable > unavailableProducts.length;
    const unavailableHeaderCount = isFilteredUnavailable
      ? `${unavailableProducts.length} itens relevantes de ${totals.totalUnavailable} indisponíveis`
      : `${unavailableProducts.length} itens`;

    manifest +=
      `\n\nPERFUMES INDISPONÍVEIS NO MOMENTO (${unavailableHeaderCount} — PROIBIDO incluir em recommendedSlotIds; use APENAS para informar o status verdadeiro ou a inspiração cadastrada caso o cliente pergunte especificamente por algum deles):\n` +
      unavailableLines.join('\n');
  }

  return manifest;
}

const OLFACTORY_FAMILY_SIGNALS: Array<{ family: OlfactoryFamily; regex: RegExp }> = [
  {
    family: 'citrico',
    regex: /\b(?:citric\w*|fresc\w*|verao|calor|limao|bergamota|toranja|laranja|mandarina|aquatic\w*|marinh\w*|leve\w*|limp\w*|dia a dia|trabalho)\b/,
  },
  {
    family: 'floral',
    regex: /\b(?:floral\w*|flor\w*|rosa\w*|jasmim|peonia|lirio|lavanda|frutad\w*|lichia|litchi|pera|pessego|delicad\w*|romantic\w*)\b/,
  },
  {
    family: 'amadeirado',
    regex: /\b(?:amadeirad\w*|madeira\w*|cedro|sandalo|vetiver|patchouli|couro|musgo|oud|terros\w*|elegante\w*|sofisticad\w*)\b/,
  },
  {
    family: 'oriental',
    regex: /\b(?:oriental\w*|doce\w*|adocicad\w*|baunilha|ambar\w*|especiad\w*|canela|pimenta|tonka|gourmand|noite|marcante\w*|intens\w*|balada|festa|inverno)\b/,
  },
  {
    family: 'aromatico',
    regex: /\b(?:aromatic\w*|fougere|herbal\w*|verde\w*|salvia|alecrim|hortela|menta|limp\w*|barbearia|versat\w*)\b/,
  },
];

export function findOlfactoryCatalogAlternatives(
  queryText: string,
  availableProducts: CatalogProduct[],
  excludedIds: string[] = [],
  limit = 6,
  hints?: {
    genderHint?: 'feminino' | 'masculino' | 'compartilhavel' | null;
    preferredFamily?: OlfactoryFamily | null;
    preferredIntensity?: IntensityLevel | null;
    occasionTag?: OccasionTag | null;
  }
): RealCatalogSearchHit[] {
  const norm = normalizeSearchableText(queryText);
  const hasHints = Boolean(
    hints?.genderHint || hints?.preferredFamily || hints?.preferredIntensity || hints?.occasionTag
  );
  if ((!norm || norm.length < 2) && !hasHints) return [];

  const excludedUpper = new Set(excludedIds.map((id) => id.trim().toUpperCase()));

  const wantsFeminino =
    hints?.genderHint === 'feminino' ||
    /\b(feminino|feminina|mulher|esposa|namorada|mae|amiga|ela)\b/.test(norm);
  const wantsMasculino =
    hints?.genderHint === 'masculino' ||
    /\b(masculino|masculina|homem|marido|namorado|pai|amigo|ele)\b/.test(norm);
  const wantsUnissex = /\b(unissex|compartilhavel)\b/.test(norm);
  const wantsArabic = /\b(arabe|arabes|oud)\b/.test(norm);
  const wantsSuave =
    hints?.preferredIntensity === 'suave' ||
    /\b(?:suave\w*|leve\w*|delicad\w*|discret\w*|sutil\w*)\b/.test(norm);
  const wantsMarcante =
    hints?.preferredIntensity === 'marcante' ||
    /\b(?:marcante\w*|intens\w*|forte\w*|potente\w*|noturn\w*|noite|balada|festa|inverno)\b/.test(
      norm
    );
  const wantsModerada =
    hints?.preferredIntensity === 'moderada' || /\b(?:moderad\w*|equilibrad\w*|versat\w*)\b/.test(norm);

  const activeFamilySet = new Set<OlfactoryFamily>(
    OLFACTORY_FAMILY_SIGNALS.filter((s) => s.regex.test(norm)).map((s) => s.family)
  );
  if (hints?.preferredFamily) {
    activeFamilySet.add(hints.preferredFamily);
  }
  const activeFamilies = Array.from(activeFamilySet);

  // Preserve short olfactory notes (e.g. "mel") and discard conversational/profile words.
  const noteTokens = norm
    .split(' ')
    .filter(
      (t) =>
        t.length >= 3 &&
        ![
          'quero', 'queria', 'perfume', 'perfumes', 'gosto', 'procuro', 'busco',
          'parecido', 'similar', 'opcoes', 'opcao', 'sugestoes', 'mais', 'outras',
          'outros', 'catalogo', 'disponivel', 'disponiveis', 'algum', 'alguma',
          'muito', 'pouco', 'para', 'com', 'tem', 'tenha', 'que', 'nota', 'notas',
          'aroma', 'aromas', 'cheiro', 'como', 'esse', 'essa', 'aquele', 'aquela',
          'pode', 'indicar', 'recomendar', 'mostrar', 'ver', 'novo', 'novas',
          'novos', 'ajudar', 'ajuda', 'feminino', 'feminina', 'masculino',
          'masculina', 'homem', 'mulher', 'dia', 'noite', 'trabalho', 'festa',
          'suave', 'marcante', 'intenso', 'intensa', 'doce', 'adocicado',
        ].includes(t)
    );

  const hits: RealCatalogSearchHit[] = [];

  for (const product of availableProducts) {
    if (product.isDemo) continue;
    if (product.availabilityStatus && product.availabilityStatus !== 'disponivel') continue;
    if (excludedUpper.has(product.id.toUpperCase())) continue;

    let score = 0;

    if (wantsFeminino && !wantsMasculino) {
      if (product.genderProfile === 'feminino') score += 28;
      else if (product.genderProfile === 'compartilhavel') score += 10;
      else score -= 18;
    } else if (wantsMasculino && !wantsFeminino) {
      if (product.genderProfile === 'masculino') score += 28;
      else if (product.genderProfile === 'compartilhavel') score += 10;
      else score -= 18;
    } else if (wantsUnissex) {
      if (product.genderProfile === 'compartilhavel') score += 24;
    }

    if (wantsArabic) {
      if (product.isArabic) score += 36;
      else score -= 8;
    }

    if (wantsSuave && !wantsMarcante) {
      if (product.intensity === 'suave') score += 16;
      else if (product.intensity === 'moderada') score += 4;
      else score -= 10;
    } else if (wantsMarcante && !wantsSuave) {
      if (product.intensity === 'marcante') score += 16;
      else if (product.intensity === 'moderada') score += 4;
      else score -= 10;
    } else if (wantsModerada) {
      if (product.intensity === 'moderada') score += 10;
    }

    if (hints?.occasionTag && product.occasions.includes(hints.occasionTag)) {
      score += 12;
    }

    const structuredNotes = [
      ...(product.pyramid?.top ?? []),
      ...(product.pyramid?.heart ?? []),
      ...(product.pyramid?.base ?? []),
    ].join(' ');
    const profileHaystack = normalizeSearchableText(
      `${product.familyLabel} ${product.notesText ?? ''} ${product.description ?? ''} ${structuredNotes} ${product.occasionSummary}`
    );

    // Aquático/marinho são acordes, não famílias oficiais.
    const wantsAquatic = /\b(?:aquatic\w*|marinh\w*|oceanic\w*|salin\w*|ozonic\w*)\b/.test(norm);
    const hasAquaticAccord = /\b(?:aquatic\w*|marinh\w*|oceanic\w*|salin\w*|ozonic\w*|notas oceanicas|brisa marinha)\b/.test(profileHaystack);
    if (wantsAquatic && !hasAquaticAccord) continue;
    if (wantsAquatic && hasAquaticAccord) score += 32;

    for (const family of activeFamilies) {
      const signal = OLFACTORY_FAMILY_SIGNALS.find((item) => item.family === family);
      if (product.family === family || (signal && signal.regex.test(profileHaystack))) {
        score += 24;
      }
    }
    // Reward secondary/combined family alignment (e.g. "cítrico amadeirado" matching familyLabel or notes)
    if (activeFamilies.length > 1) {
      let multiFamilyMatches = 0;
      for (const fam of activeFamilies) {
        const signal = OLFACTORY_FAMILY_SIGNALS.find((s) => s.family === fam);
        if (product.family === fam || (signal && signal.regex.test(profileHaystack))) {
          multiFamilyMatches += 1;
        }
      }
      if (multiFamilyMatches >= 2) {
        score += 22;
      }
    }

    let noteMatches = 0;
    for (const token of noteTokens) {
      if (profileHaystack.includes(token)) {
        noteMatches += 1;
      }
    }
    score += Math.min(noteMatches * 14, 42);

    if (score >= 16) {
      hits.push({ product, score });
    }
  }

  return hits
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface RealCatalogSearchHit {
  product: CatalogProduct;
  score: number;
  /** true quando o nome só foi achado por aproximação (escrita diferente): o consultor confirma com o cliente. */
  approximate?: boolean;
}

/**
 * "Chave de som" de uma palavra, para achar nomes escritos como se falam (dono, 06/12):
 * ph→f, y→i, w→v, k→c, z→s, qu→c, ou→o, ee→i, h mudo, letras dobradas e "e" final.
 * Ex.: sauvage/sovage/souvage → "sovag"; euphoria/euforia → "euforia"; olympea/olimpia → "olimpea"/"olimpia".
 */
export function catalogSoundKey(word: string): string {
  let w = normalizeCatalogKey(word);
  w = w
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'c')
    .replace(/ck/g, 'c')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/k/g, 'c')
    .replace(/z/g, 's')
    .replace(/ou/g, 'o')
    .replace(/au/g, 'o')
    .replace(/ee/g, 'i')
    .replace(/(^|[^cs])h/g, '$1')
    .replace(/(.)\1+/g, '$1');
  if (w.length > 4) w = w.replace(/e$/, '');
  return w;
}

/** Números e palavras que o cliente usa no lugar do nome (1 million, uan million, ck uan). */
const CATALOG_QUERY_SYNONYMS: Record<string, string> = { '1': 'one', uan: 'one', agua: 'acqua', aqua: 'acqua', acua: 'acqua' };

function catalogTokenDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    previous = current;
  }
  return previous[b.length];
}

// Busca de nomes mais leve (10/12): o que depende só do perfume (nome sem acento, palavras, "chave de som")
// é preparado uma vez por perfume; e o resultado de cada perfume para a mesma frase fica guardado por um
// tempo (a mesma mensagem é procurada várias vezes no mesmo pedido). Mesmas contas de antes
// (teste src/domain/buscaNomesMesmoResultado.test.ts).
interface PreparedCatalogName {
  source: string;
  codeNorm: string;
  inspirationNorm: string;
  fieldCompacts: string[];
  nameTokens: string[];
  nameSounds: string[];
  brandTokens: string[];
  inspirationTokens: string[];
  inspirationSounds: string[];
}
const PREPARED_CATALOG_NAMES = new WeakMap<CatalogProduct, PreparedCatalogName>();

function prepareCatalogName(product: CatalogProduct): PreparedCatalogName {
  const source = [product.code ?? product.id, product.name, product.inspirationName ?? '', product.referenceBrand ?? ''].join('\u0001');
  const cached = PREPARED_CATALOG_NAMES.get(product);
  if (cached && cached.source === source) return cached;
  const codeNorm = normalizeCatalogKey(product.code ?? product.id);
  const inspirationNorm = normalizeSearchableText(product.inspirationName ?? '');
  const searchableName = [product.name, product.inspirationName ?? ''].filter(Boolean).join(' ');
  const nameNorm = normalizeSearchableText(searchableName);
  const fieldCompacts = [...new Set([normalizeCatalogKey(product.inspirationName ?? ''), normalizeCatalogKey(product.name)])]
    .filter((c) => c.length >= 3);
  const brandNorm = normalizeSearchableText(product.referenceBrand ?? '');
  const nameTokens = nameNorm.split(' ').filter((t) => t.length >= 2 || /^\d$/.test(t));
  const inspirationTokens = inspirationNorm.split(' ').filter((t) => t.length >= 2 || /^\d$/.test(t));
  const prepared: PreparedCatalogName = {
    source,
    codeNorm,
    inspirationNorm,
    fieldCompacts,
    nameTokens,
    nameSounds: nameTokens.map((t) => catalogSoundKey(t)),
    brandTokens: brandNorm.split(' ').filter((t) => t.length >= 3),
    inspirationTokens,
    inspirationSounds: inspirationTokens.map((t) => catalogSoundKey(t)),
  };
  PREPARED_CATALOG_NAMES.set(product, prepared);
  return prepared;
}

type CatalogNameScore = { score: number; exact: boolean; byCode: boolean } | null;
const CATALOG_NAME_SCORES = new WeakMap<CatalogProduct, { source: string; byQuery: Map<string, CatalogNameScore> }>();
const CATALOG_NAME_SCORES_PER_PRODUCT = 64;

/** Mesmo que catalogTokenDistance(a, b) <= 1 (1 letra trocada, a mais ou a menos), sem montar a tabela inteira. */
function catalogWithinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  while (i < la && i < lb && a[i] === b[i]) i += 1;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1);
  if (la > lb) return a.slice(i + 1) === b.slice(i);
  return a.slice(i) === b.slice(i + 1);
}

export function findRealCatalogMatches(
  query: string,
  products: CatalogProduct[],
  limit = 5
): RealCatalogSearchHit[] {
  const normQuery = normalizeSearchableText(query);
  const compactQuery = normalizeCatalogKey(query);
  if (!normQuery || normQuery.length < 2) return [];

  const requestedGender =
    /\b(?:masculino|masculina|homem|masculinos|masculinas)\b/.test(normQuery)
      ? 'masculino'
      : /\b(?:feminino|feminina|mulher|femininos|femininas)\b/.test(normQuery)
        ? 'feminino'
        : null;

  const candidateProducts = requestedGender
    ? products.filter((product) =>
        product.genderProfile === requestedGender || product.genderProfile === 'compartilhavel'
      )
    : products;

  const queryTokens = normQuery
    .split(' ')
    .map((t) => CATALOG_QUERY_SYNONYMS[t] ?? t)
    .filter(
      (t) =>
        (t.length >= 2 || /^\d$/.test(t)) &&
        ![
          'quero',
          'perfume',
          'perfumes',
          'gosto',
          'procuro',
          'parecido',
          'similar',
          'tem',
          'voces',
          'voce',
          'esta',
          'disponivel',
          'preco',
          'valor',
          'quanto',
          'custa',
          'para',
          'com',
          'como',
          'esse',
          'essa',
          'algo',
          'algum',
          'alguma',
          'masculino',
          'feminino',
          'unissex',
          'fresco',
          'doce',
          'forte',
          'suave',
          'dia',
          'noite',
          'trabalho',
          'calor',
          'presente',
        ].includes(t)
    );

  const hits: RealCatalogSearchHit[] = [];

  // Palavras comuns da conversa: nunca viram nome de perfume por aproximação (só se escritas igual).
  const COMMON_WORDS = new Set([
    'doce', 'doces', 'fresco', 'fresca', 'floral', 'florais', 'amadeirado', 'amadeirada', 'citrico', 'citrica',
    'intenso', 'intensa', 'marcante', 'leve', 'suave', 'forte', 'noite', 'dia', 'presente', 'perfume', 'perfumes',
    'masculino', 'feminino', 'unissex', 'homem', 'mulher', 'cheiro', 'notas', 'nota', 'fixacao', 'loja', 'horario',
    'quero', 'queria', 'gostaria', 'tem', 'algo', 'alguma', 'algum', 'para', 'parecido', 'igual', 'qual', 'quais',
    'quanto', 'custa', 'valor', 'preco', 'tamanho', 'frasco', 'frascos', 'vende', 'vendem', 'comprar', 'entrega',
    'oriental', 'aromatico', 'aquatico', 'frutado', 'gourmand', 'baunilha', 'trabalho', 'festa', 'verao', 'inverno',
    'dura', 'duram', 'durar', 'duracao', 'tempo', 'fixa', 'fixam', 'fixar', 'rastro', 'projecao', 'projeta', 'intensidade',
    'horas', 'hora', 'quantas', 'quantos', 'bem', 'mais', 'menos', 'melhor', 'pior', 'pele', 'roupa', 'cabelo', 'como',
    'esse', 'essa', 'este', 'esta', 'isso', 'dele', 'dela', 'deles', 'delas', 'desse', 'dessa', 'voce', 'voces', 'vcs',
    'obrigado', 'obrigada', 'certo', 'pode', 'sim', 'nao', 'ola', 'oi', 'bom', 'boa', 'tarde', 'noite', 'manha',
    'cheiroso', 'cheirosa', 'gostoso', 'gostosa', 'bonito', 'bonita', 'parecido', 'parecida', 'semelhante', 'similar',
    'opcao', 'opcoes', 'outro', 'outra', 'outros', 'outras', 'mesmo', 'mesma', 'tipo', 'estilo', 'ocasiao', 'casual',
    'calor', 'frio', 'clima', 'chuva', 'praia', 'mar', 'oceano', 'limpo', 'sabonete', 'talco', 'madeira', 'flor', 'flores',
    'fruta', 'frutas', 'cafe', 'chocolate', 'canela', 'couro', 'tabaco', 'musk', 'almiscar', 'ambar', 'rosa', 'jasmim',
    'lavanda', 'menta', 'limao', 'laranja', 'pimenta', 'mel', 'amendoa', 'coco', 'pera', 'maca', 'cereja', 'pessego',
    'volume', 'ml', 'pequeno', 'grande', 'barato', 'caro', 'promocao', 'desconto', 'pix', 'cartao', 'entregar', 'retirar',
    'endereco', 'agendar', 'agendamento', 'whatsapp', 'telefone', 'pedido', 'enviar', 'envio', 'frete', 'correio',
  ]);
  // Tolerância: 1 letra; 2 letras só em palavra comprida que começa igual (pegaso/pegasus, invicto/invictus): soundCloseMemo.
  const querySoundTokens = queryTokens.map((qt) => catalogSoundKey(qt));
  // Contas entre a mesma palavra do cliente e a mesma palavra de perfume se repetem entre perfumes: faz uma vez.
  const distanceMemo = new Map<string, number>();
  const tokenDistance = (x: string, y: string) => {
    const key = `${x}\u0001${y}`;
    let d = distanceMemo.get(key);
    if (d === undefined) {
      d = catalogTokenDistance(x, y);
      distanceMemo.set(key, d);
    }
    return d;
  };
  const soundCloseMemo = (x: string, y: string) => {
    if (x === y) return true;
    const len = Math.min(x.length, y.length);
    if (len < 4) return false;
    const d = tokenDistance(x, y);
    return d <= 1 || (d <= 2 && len >= 6 && x.slice(0, 4) === y.slice(0, 4));
  };

  const scoreProduct = (product: CatalogProduct): CatalogNameScore => {
    let score = 0;
    let exact = false;
    const { codeNorm, inspirationNorm, fieldCompacts, nameTokens, nameSounds, brandTokens, inspirationTokens, inspirationSounds } =
      prepareCatalogName(product);

    if (codeNorm && compactQuery.includes(codeNorm)) {
      score += 100;
      exact = true;
    }

    // Nome inteiro escrito certo (junto ou separado) = bônus; soma com as palavras abaixo.
    const compactHit = fieldCompacts.find((c) => (c.length >= 5 || c === compactQuery) && compactQuery.includes(c));
    const phraseHit = inspirationNorm.length >= 2 && ` ${normQuery} `.includes(` ${inspirationNorm} `);
    let fullNameBonus = 0;
    if (compactHit || phraseHit) {
      fullNameBonus = 40;
      exact = true;
    }
    if (queryTokens.length > 0 || fullNameBonus > 0) {
      // 'exato' = igual ou começo da palavra; 'aproximado' = erro de digitação ou mesma pronúncia.
      const tokenMatch = (qt: string, qs: string, tokens: string[], sounds: string[]): 'exato' | 'aproximado' | null => {
        if (tokens.some((nt) => nt === qt || (qt.length >= 4 && nt.startsWith(qt)))) return 'exato';
        if (COMMON_WORDS.has(qt)) return null;
        // Código (abu011, abm083) só vale exato: 1 número diferente é OUTRO perfume (dono, 06/12 23h33).
        if (/^ab[mfu]\d+$/.test(qt) || /\d/.test(qt)) return null;
        // Palavra curta: só se soar exatamente igual ("wod" → "wood").
        if (qt.length < 4) return qt.length === 3 && tokens.some((nt, k) => nt.length >= 3 && sounds[k] === qs) ? 'aproximado' : null;
        const typo = qt.length >= 5 && tokens.some((nt) =>
          nt.length >= 5 && tokenDistance(qt, nt) <= (qt.length >= 8 ? 2 : 1)
        );
        if (typo) return 'aproximado';
        const sound = tokens.some((nt, k) => {
          if (nt.length < 4) return false;
          return soundCloseMemo(qs, sounds[k]);
        });
        return sound ? 'aproximado' : null;
      };

      let exactInsp = 0;
      let fuzzyInsp = 0;
      let matchedNameTokens = 0;
      queryTokens.forEach((qt, i) => {
        const inspMatch = tokenMatch(qt, querySoundTokens[i], inspirationTokens, inspirationSounds);
        // Palavra que é a MARCA (ex.: "dior" no Miss Dior) pesa como aproximada: o nome decide.
        const isBrandWord = brandTokens.includes(qt);
        if (inspMatch === 'exato' && !isBrandWord) exactInsp += 1;
        else if (inspMatch) fuzzyInsp += 1;
        if (tokenMatch(qt, querySoundTokens[i], nameTokens, nameSounds)) matchedNameTokens += 1;
      });

      // Inspiration is the reference the customer usually knows. Match its base
      // name independently so “Scandal masculino” finds both Homme variants.
      if (exactInsp + fuzzyInsp > 0) {
        score += 90 + exactInsp * 30 + fuzzyInsp * 15;
        // Quem acerta uma parte maior do nome vem antes ("phantom" → Phantom antes de Black Phanton).
        score += (Math.min(exactInsp + fuzzyInsp * 0.5, inspirationTokens.length) / Math.max(inspirationTokens.length, 1)) * 20;
        exact = exact || exactInsp > 0;
      } else if (matchedNameTokens > 0) {
        const ratio = matchedNameTokens / Math.max(nameTokens.length, 1);
        score += matchedNameTokens * 18 + ratio * 25;
      }

      // Nome comprido escrito junto e com 1 letra errada ("spaicebomb" → Spicebomb).
      if (score < 30) {
        for (const c of fieldCompacts.filter((fc) => fc.length >= 8)) {
          for (let len = c.length - 1; len <= c.length + 1 && score < 30; len += 1) {
            for (let k = 0; k + len <= compactQuery.length; k += 1) {
              if (catalogWithinOneEdit(compactQuery.slice(k, k + len), c)) {
                score += 80;
                break;
              }
            }
          }
        }
      }

      if (fullNameBonus > 0) score = Math.max(score, 90) + fullNameBonus;

      if (brandTokens.length > 0) {
        const brandHit = queryTokens.some((qt) =>
          brandTokens.some((bt) => bt === qt && qt.length >= 4)
        );
        if (brandHit && (matchedNameTokens > 0 || exactInsp + fuzzyInsp > 0)) {
          score += 15;
        }
      }
    }

    return score >= 30 ? { score, exact, byCode: Boolean(codeNorm && compactQuery.includes(codeNorm)) } : null;
  };

  for (const product of candidateProducts) {
    // A memória vale só enquanto o nome do perfume não mudou (catálogo novo traz outro objeto ou outro nome).
    const { source } = prepareCatalogName(product);
    let memo = CATALOG_NAME_SCORES.get(product);
    if (!memo || memo.source !== source) {
      memo = { source, byQuery: new Map() };
      CATALOG_NAME_SCORES.set(product, memo);
    }
    let result = memo.byQuery.get(query);
    if (result === undefined) {
      result = scoreProduct(product);
      if (memo.byQuery.size >= CATALOG_NAME_SCORES_PER_PRODUCT) memo.byQuery.delete(memo.byQuery.keys().next().value as string);
      memo.byQuery.set(query, result);
    }
    if (result) {
      hits.push({ product, score: result.score, approximate: !result.exact, byCode: result.byCode } as RealCatalogSearchHit);
    }
  }
  // Cliente citou código: a resposta é sobre esse(s) perfume(s), sem "parecidos".
  if (hits.some((hit) => (hit as RealCatalogSearchHit & { byCode?: boolean }).byCode)) {
    const onlyCodes = hits.filter((hit) => (hit as RealCatalogSearchHit & { byCode?: boolean }).byCode);
    hits.length = 0;
    hits.push(...onlyCodes);
  }

  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

export interface CatalogSelectionProfile {
  goalLabel?: string | null;
  occasionLabel?: string | null;
  familyLabel?: string | null;
  intensityLabel?: string | null;
  recipientLabel?: string | null;
  referenceNote?: string | null;
  occasionTag?: OccasionTag | null;
  preferredFamily?: OlfactoryFamily | null;
  preferredIntensity?: IntensityLevel | null;
  genderHint?: 'feminino' | 'masculino' | 'compartilhavel' | null;
}

export interface CatalogSelectionContext {
  message: string;
  historyVisitorTexts?: string[];
  pendingQueryText?: string | null;
  referenceOlfactoryText?: string | null;
  lastRecommendedIds?: string[];
  profile?: CatalogSelectionProfile;
  /** Target max available items in the focused subset (defaults to 16 to keep prompt ~14k-15.5k chars). */
  maxAvailable?: number;
  /** Target max unavailable items in the subset (defaults to 6, covering all real unavailable items). */
  maxUnavailable?: number;
}

export interface SelectedCatalogSubset {
  availableProducts: CatalogProduct[];
  unavailableProducts: CatalogProduct[];
  totalAvailableCount: number;
  totalUnavailableCount: number;
  catalogVolumeSummary?: string;
  strategy: 'targeted' | 'exploratory';
}

const AB_CODE_MENTION_REGEX = /\bAB[A-Z]{1,2}\d{2,4}\b/gi;
const DEFAULT_SUBSET_MAX_AVAILABLE = 16;
const DEFAULT_SUBSET_EXPLORATORY_AVAILABLE = 12;
const DEFAULT_SUBSET_MAX_UNAVAILABLE = 6;

function pickBalancedExploratorySlice(
  availableProducts: CatalogProduct[],
  excludedUpper: Set<string>,
  alreadySelectedUpper: Set<string>,
  targetCount: number
): CatalogProduct[] {
  const buckets: Array<(p: CatalogProduct) => boolean> = [
    (p) => Boolean(p.volumes?.some((v) => v.volumeLabel === '100 ml')),
    (p) => p.genderProfile === 'feminino' && p.family === 'floral',
    (p) => p.genderProfile === 'masculino' && p.family === 'citrico',
    (p) => p.genderProfile === 'feminino' && p.family === 'oriental',
    (p) => p.genderProfile === 'masculino' && p.family === 'amadeirado',
    (p) => p.genderProfile === 'masculino' && p.family === 'aromatico',
    (p) => p.genderProfile === 'compartilhavel',
    (p) => Boolean(p.isArabic),
    (p) => p.genderProfile === 'feminino' && p.family === 'citrico',
    (p) => p.genderProfile === 'masculino' && p.family === 'oriental',
    (p) => p.genderProfile === 'feminino' && p.family === 'amadeirado',
  ];

  const picked: CatalogProduct[] = [];
  const pickedIds = new Set<string>(alreadySelectedUpper);

  const tryAdd = (candidate: CatalogProduct | undefined): boolean => {
    if (!candidate) return false;
    const key = candidate.id.toUpperCase();
    if (pickedIds.has(key) || excludedUpper.has(key)) return false;
    if (candidate.isDemo) return false;
    if (candidate.availabilityStatus && candidate.availabilityStatus !== 'disponivel') return false;
    pickedIds.add(key);
    picked.push(candidate);
    return true;
  };

  for (const predicate of buckets) {
    if (picked.length >= targetCount) break;
    const match = availableProducts.find(
      (p) => !pickedIds.has(p.id.toUpperCase()) && !excludedUpper.has(p.id.toUpperCase()) && predicate(p)
    );
    tryAdd(match);
  }

  for (const product of availableProducts) {
    if (picked.length >= targetCount) break;
    tryAdd(product);
  }

  return picked;
}

/**
 * Dynamically selects a compact, high-relevance subset of products from the full in-memory
 * catalog snapshot (all 195 original spreadsheet rows) for a single Gemini turn:
 * 1. Always includes explicitly mentioned AB codes and direct inspiration/brand matches (available & unavailable).
 * 2. Ranks all available products by combined olfactory & profile affinity (message + recent history +
 *    accumulated profile + commercial reference olfactory summary), excluding previously recommended IDs.
 * 3. Uses a compact balanced slice for exploratory turns without olfactory cues yet.
 * 4. Preserves all original spreadsheet fields intact and never alters the full backend snapshot.
 */
export function selectRelevantCatalogSubset(
  snapshot: Pick<RealCatalogSnapshot, 'products' | 'availableProducts' | 'unavailableProducts'>,
  context: CatalogSelectionContext
): SelectedCatalogSubset {
  const maxAvailable = Math.max(4, context.maxAvailable ?? DEFAULT_SUBSET_MAX_AVAILABLE);
  const maxUnavailable = Math.max(1, context.maxUnavailable ?? DEFAULT_SUBSET_MAX_UNAVAILABLE);
  const requestedGender = context.profile?.genderHint ?? null;
  const acceptsGender = (genderProfile: string) => {
    if (requestedGender === 'masculino' || requestedGender === 'feminino') {
      return genderProfile === requestedGender || genderProfile === 'compartilhavel';
    }
    if (requestedGender === 'compartilhavel') return genderProfile === 'compartilhavel';
    return true;
  };
  // Scope the candidate pool BEFORE ranking/capping, so mixed-gender top results
  // cannot crowd out the requested gender and leave only one valid suggestion.
  const selectionSnapshot = requestedGender
    ? {
        products: snapshot.products.filter((product) => acceptsGender(product.genderProfile)),
        availableProducts: snapshot.availableProducts.filter((product) => acceptsGender(product.genderProfile)),
        unavailableProducts: snapshot.unavailableProducts.filter((product) => acceptsGender(product.genderProfile)),
      }
    : snapshot;

  const volumeSummary = summarizeCatalogVolumeAvailability(selectionSnapshot.availableProducts).summaryLine;

  // If the catalog is already small enough, return it directly without losing anything
  if (
    selectionSnapshot.availableProducts.length <= maxAvailable &&
    selectionSnapshot.unavailableProducts.length <= maxUnavailable
  ) {
    return {
      availableProducts: [...selectionSnapshot.availableProducts],
      unavailableProducts: [...selectionSnapshot.unavailableProducts],
      totalAvailableCount: selectionSnapshot.availableProducts.length,
      totalUnavailableCount: selectionSnapshot.unavailableProducts.length,
      catalogVolumeSummary: volumeSummary,
      strategy: 'targeted',
    };
  }

  const allProductsByUpperId = new Map<string, CatalogProduct>();
  for (const p of selectionSnapshot.products) {
    allProductsByUpperId.set(p.id.toUpperCase(), p);
    if (p.code) {
      allProductsByUpperId.set(p.code.toUpperCase(), p);
    }
  }

  const excludedUpper = new Set(
    (context.lastRecommendedIds ?? []).map((id) => id.trim().toUpperCase())
  );

  const selectedAvailable: CatalogProduct[] = [];
  const selectedAvailableIds = new Set<string>();
  const selectedUnavailable: CatalogProduct[] = [];
  const selectedUnavailableIds = new Set<string>();

  const addProduct = (product: CatalogProduct, bypassCap = false) => {
    if (product.isDemo) return;
    const upperId = product.id.toUpperCase();
    const isUnavailable =
      Boolean(product.availabilityStatus) && product.availabilityStatus !== 'disponivel';
    if (isUnavailable) {
      if (selectedUnavailableIds.has(upperId)) return;
      if (!bypassCap && selectedUnavailable.length >= maxUnavailable) return;
      selectedUnavailableIds.add(upperId);
      selectedUnavailable.push(product);
      return;
    }
    if (selectedAvailableIds.has(upperId)) return;
    if (!bypassCap && selectedAvailable.length >= maxAvailable) return;
    selectedAvailableIds.add(upperId);
    selectedAvailable.push(product);
  };

  // 1. Exact AB code mentions in current message, pending query, profile reference, or last 2 visitor turns
  const recentVisitor = (context.historyVisitorTexts ?? []).slice(-4);
  const codeSources = [
    context.message,
    context.pendingQueryText ?? '',
    context.profile?.referenceNote ?? '',
    ...recentVisitor.slice(-2),
  ];
  let hasDirectOrCodeSignal = false;

  for (const src of codeSources) {
    const matches = src.match(AB_CODE_MENTION_REGEX) ?? [];
    for (const rawCode of matches) {
      const found = allProductsByUpperId.get(rawCode.toUpperCase());
      if (found) {
        hasDirectOrCodeSignal = true;
        addProduct(found, true);
      }
    }
  }

  // 2. Direct name / inspiration / brand lookup over ALL 195 products (available + unavailable)
  const directQuerySources = [
    { text: context.message, limit: 8 },
    { text: context.pendingQueryText ?? '', limit: 4 },
    { text: context.profile?.referenceNote ?? '', limit: 4 },
    { text: recentVisitor[recentVisitor.length - 1] ?? '', limit: 3 },
  ];

  for (const src of directQuerySources) {
    const trimmed = src.text.trim();
    if (trimmed.length < 2) continue;
    const hits = findRealCatalogMatches(trimmed, selectionSnapshot.products, src.limit);
    for (const hit of hits) {
      hasDirectOrCodeSignal = true;
      addProduct(hit.product, false);
    }
  }

  // 2b. If the visitor asks specifically about 100 ml / bottle sizes, ensure real 100 ml items appear in the subset
  const normMessage = normalizeSearchableText(context.message);
  const asksAbout100mlOrSizes =
    /\b(?:100\s*ml|100ml|tamanho|tamanhos|frasco|frascos|volume|volumes|ml)\b/.test(normMessage);
  if (asksAbout100mlOrSizes) {
    let added100ml = 0;
    for (const product of selectionSnapshot.availableProducts) {
      if (added100ml >= 6 || selectedAvailable.length >= maxAvailable) break;
      if (excludedUpper.has(product.id.toUpperCase())) continue;
      if (product.volumes?.some((v) => v.volumeLabel === '100 ml')) {
        const before = selectedAvailable.length;
        addProduct(product, false);
        if (selectedAvailable.length > before) {
          added100ml += 1;
        }
      }
    }
  }

  // 2c. Exact olfactory-note scan across EVERY available product before applying the Gemini context cap.
  // This prevents short notes (e.g. "mel") or products outside the ranked subset from being missed.
  const queryTerms = normalizeSearchableText(context.message)
    .split(' ')
    .filter((term) => term.length >= 3 && ![
      'quero', 'queria', 'perfume', 'perfumes', 'com', 'tem', 'tenha', 'que',
      'nota', 'notas', 'aroma', 'aromas', 'cheiro', 'procuro', 'busco', 'gosto',
      'para', 'uma', 'umas', 'uns', 'dos', 'das', 'nos', 'nas', 'mais', 'algum',
      'alguma', 'feminino', 'feminina', 'masculino', 'masculina', 'homem',
      'mulher', 'suave', 'marcante', 'intenso', 'intensa', 'doce', 'adocicado',
      'quais', 'qual', 'temos', 'existe', 'existem', 'catalogo', 'disponivel',
      'disponiveis', 'mostrar', 'indicar', 'recomendar', 'sugestao', 'sugestoes',
    ].includes(term));
  if (queryTerms.length > 0) {
    for (const product of selectionSnapshot.availableProducts) {
      if (product.isDemo) continue;
      if (product.availabilityStatus && product.availabilityStatus !== 'disponivel') continue;
      if (excludedUpper.has(product.id.toUpperCase())) continue;
      const fullNoteText = normalizeSearchableText([
        product.notesText ?? '',
        product.description ?? '',
        ...(product.pyramid?.top ?? []),
        ...(product.pyramid?.heart ?? []),
        ...(product.pyramid?.base ?? []),
      ].join(' '));
      const noteWords = new Set(fullNoteText.split(' '));
      if (queryTerms.some((term) => noteWords.has(term))) {
        // Keep the exhaustive scan for matching, but respect the context cap.
        // Otherwise a common note in a shared description can pull the entire catalog into Gemini.
        addProduct(product, false);
      }
    }
  }

  // 3. Combined olfactory & accumulated profile ranking over ALL available products (skipping lastRecommendedIds)
  const combinedOlfactoryQuery = [
    context.message,
    context.referenceOlfactoryText ?? '',
    context.pendingQueryText ?? '',
    ...recentVisitor,
    context.profile?.familyLabel ?? '',
    context.profile?.occasionLabel ?? '',
    context.profile?.intensityLabel ?? '',
    context.profile?.recipientLabel ?? '',
    context.profile?.referenceNote ?? '',
  ]
    .filter((part) => part && part.trim().length > 0)
    .join(' ');

  const olfactoryHits = findOlfactoryCatalogAlternatives(
    combinedOlfactoryQuery,
    selectionSnapshot.availableProducts,
    context.lastRecommendedIds ?? [],
    maxAvailable,
    {
      genderHint: context.profile?.genderHint ?? null,
      preferredFamily: context.profile?.preferredFamily ?? null,
      preferredIntensity: context.profile?.preferredIntensity ?? null,
      occasionTag: context.profile?.occasionTag ?? null,
    }
  );

  for (const hit of olfactoryHits) {
    if (selectedAvailable.length >= maxAvailable) break;
    addProduct(hit.product, false);
  }

  // For masculine/feminine requests, independently evaluate the best unisex match.
  // Keep it as an additional candidate (never as a replacement for requested-gender products).
  if (requestedGender === 'masculino' || requestedGender === 'feminino') {
    const unisexHit = findOlfactoryCatalogAlternatives(
      combinedOlfactoryQuery,
      selectionSnapshot.availableProducts.filter((product) => product.genderProfile === 'compartilhavel'),
      context.lastRecommendedIds ?? [],
      1,
      {
        genderHint: null,
        preferredFamily: context.profile?.preferredFamily ?? null,
        preferredIntensity: context.profile?.preferredIntensity ?? null,
        occasionTag: context.profile?.occasionTag ?? null,
      }
    )[0];
    if (unisexHit) addProduct(unisexHit.product, true);
  }

  const isTargeted = hasDirectOrCodeSignal || olfactoryHits.length > 0 || asksAbout100mlOrSizes;

  // 4. Fill remaining slots gently:
  //    - Exploratory turn (no olfactory cues yet): compact balanced sample (~12 items)
  //    - Targeted turn with few hits (e.g. niche note or almost all shown): top up to maxAvailable
  //      with balanced unshown options so Gemini has real available alternatives without bloating context
  const targetFillCount = hasDirectOrCodeSignal
    ? selectedAvailable.length
    : isTargeted
      ? Math.min(maxAvailable, Math.max(selectedAvailable.length, 12))
      : Math.min(maxAvailable, DEFAULT_SUBSET_EXPLORATORY_AVAILABLE);

  if (selectedAvailable.length < targetFillCount) {
    const balanced = pickBalancedExploratorySlice(
      selectionSnapshot.availableProducts,
      excludedUpper,
      selectedAvailableIds,
      targetFillCount - selectedAvailable.length
    );
    for (const item of balanced) {
      addProduct(item, false);
    }
  }

  // 5. Fill unavailable list up to maxUnavailable (preserves all 6 real unavailable items today,
  //    with any directly matched unavailable items guaranteed first)
  for (const unavail of selectionSnapshot.unavailableProducts) {
    if (selectedUnavailable.length >= maxUnavailable) break;
    addProduct(unavail, false);
  }

  return {
    availableProducts: selectedAvailable,
    unavailableProducts: selectedUnavailable,
    totalAvailableCount: selectionSnapshot.availableProducts.length,
    totalUnavailableCount: selectionSnapshot.unavailableProducts.length,
    catalogVolumeSummary: volumeSummary,
    strategy: isTargeted ? 'targeted' : 'exploratory',
  };
}
