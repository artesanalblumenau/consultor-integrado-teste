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
  'https://script.google.com/macros/s/AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo/exec';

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
}

export function normalizeCatalogKey(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function normalizeSearchableText(value: unknown): string {
  return String(value ?? '')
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

  if (/(citric|aquatic|fresc)/.test(fam)) return 'citrico';
  if (/(floral|chipre floral)/.test(fam)) return 'floral';
  if (/(oriental|ambar|baunilh|gourmand|adocicad)/.test(fam)) return 'oriental';
  if (/(amadeirad|couro|oud|chipre)/.test(fam)) return 'amadeirado';
  if (/(aromatic|fougere|verde|herbal)/.test(fam)) return 'aromatico';

  if (/(citric|bergamota|limao|toranja|mandarina|aquatic)/.test(combined)) return 'citrico';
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
    /notas?\s+de\s+(?:topo|sa[ií]da)\s*(?:s[aã]o)?\s*:\s*([^.]+)/i
  );
  const heartMatch = text.match(
    /notas?\s+de\s+cora[çc][aã]o\s*(?:s[aã]o)?\s*:\s*([^.]+)/i
  );
  const baseMatch = text.match(
    /notas?\s+de\s+fundo\s*(?:s[aã]o)?\s*:\s*([^.]+)/i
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

// Explicit local asset paths for the six female images currently being validated.
// These overrides bypass remote catalog image maps and filename guessing entirely.
const LOCAL_IMAGE_OVERRIDES_BY_CODE: Record<string, string> = {
  ABF009: 'imagens/femininos/ABF009_Si_Giorgio_Armani.webp',
  ABF015: 'imagens/femininos/ABF015_Good_Girl_Leger.webp',
  ABF025: 'imagens/femininos/ABF025_Hypnose_Lancome.webp',
  ABF028: 'imagens/femininos/ABF028_Olympea_Intense_Paco_Rabanne.webp',
  ABF030: 'imagens/femininos/ABF030_Olympea_Paco_Rabanne.webp',
  ABF042: 'imagens/femininos/ABF042_tuberosa_mimosa_jasmim_sandalo.webp',
  ABF048: 'imagens/femininos/ABF048_212_NYC_Carolina_Herrera.webp',
  ABM017: 'imagens/masculinos/ABM017_212_Vip_Black.webp',
  ABM056: 'imagens/masculinos/ABM056_212_Heroes.webp',
};

export function resolveRealPerfumeImageUrl(
  code: string,
  inspiration: string,
  genderLabel: string,
  maps: CatalogImageMaps,
  catalogBaseUrl: string = DEFAULT_CATALOG_BASE_URL
): { url: string; candidates: string[]; matchedFromMap: boolean } {
  const base = catalogBaseUrl.trim().replace(/\/+$/, '');
  const upperCode = code.trim().toUpperCase();
  const localOverride = LOCAL_IMAGE_OVERRIDES_BY_CODE[upperCode];
  if (localOverride) {
    const url = `/site/${encodeRelativeAssetPath(localOverride)}`;
    return { url, candidates: [url], matchedFromMap: true };
  }
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushCandidate = (relOrUrl: string) => {
    const trimmed = relOrUrl.trim();
    if (!trimmed) return;
    // The consultant repository already contains the catalog's product images under public/site.
    // Serve those assets from the consultant's own origin to avoid cross-origin catalog path failures.
    const resolved = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `/site/${encodeRelativeAssetPath(trimmed)}`;
    if (!seen.has(resolved)) {
      seen.add(resolved);
      candidates.push(resolved);
    }
  };

  let matchedFromMap = false;

  if (upperCode && maps.byCode[upperCode]) {
    const rel = maps.byCode[upperCode];
    matchedFromMap = true;
    pushCandidate(rel);
    const mappedBase = rel.replace(/\.(webp|png)$/i, '');
    pushCandidate(`${mappedBase}.png`);
  }

  const nameKey = normalizeCatalogKey(inspiration);
  if (nameKey && maps.unisexByName[nameKey]) {
    matchedFromMap = true;
    pushCandidate(maps.unisexByName[nameKey]);
  }

  const genderKey = normalizeCatalogKey(genderLabel);
  const folder = genderKey.includes('feminin')
    ? 'femininos'
    : genderKey.includes('masculin')
    ? 'masculinos'
    : 'unissex';

  const cleanInspiration = inspiration.replace(/[\\/:*?"<>|]/g, '').trim();
  const safeName = cleanInspiration.replace(/\s+/g, '_');

  // Official catalog fallback order: inspiration.webp -> safeName.webp -> code_safeName.webp -> .png variants
  if (cleanInspiration) {
    pushCandidate(`imagens/${folder}/${cleanInspiration}.webp`);
  }
  if (safeName && safeName !== cleanInspiration) {
    pushCandidate(`imagens/${folder}/${safeName}.webp`);
  }
  if (upperCode && safeName) {
    pushCandidate(`imagens/${folder}/${upperCode}_${safeName}.webp`);
  }
  if (cleanInspiration) {
    pushCandidate(`imagens/${folder}/${cleanInspiration}.png`);
  }
  if (safeName && safeName !== cleanInspiration) {
    pushCandidate(`imagens/${folder}/${safeName}.png`);
  }

  const primaryUrl =
    candidates[0] ?? `/site/${encodeRelativeAssetPath(`imagens/${folder}/${upperCode || 'perfume'}.webp`)}`;

  return {
    url: primaryUrl,
    candidates,
    matchedFromMap,
  };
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
      normalizedBaseUrl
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
    genderHint?: 'feminino' | 'masculino' | null;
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

    if (activeFamilies.includes(product.family)) {
      score += 24;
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
}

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
    .filter(
      (t) =>
        t.length >= 2 &&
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

  for (const product of candidateProducts) {
    let score = 0;
    const codeNorm = normalizeCatalogKey(product.code ?? product.id);
    const productNameNorm = normalizeSearchableText(product.name);
    const inspirationNorm = normalizeSearchableText(product.inspirationName ?? '');
    const searchableName = [product.name, product.inspirationName ?? '']
      .filter(Boolean)
      .join(' ');
    const nameNorm = normalizeSearchableText(searchableName);
    const nameCompact = normalizeCatalogKey(searchableName);
    const brandNorm = normalizeSearchableText(product.referenceBrand ?? '');

    if (codeNorm && compactQuery.includes(codeNorm)) {
      score += 100;
    }

    if (nameCompact.length >= 3 && compactQuery.includes(nameCompact)) {
      score += 80 + Math.min(nameCompact.length, 20);
    } else if (nameNorm.length >= 3 && normQuery.includes(nameNorm)) {
      score += 75;
    } else if (queryTokens.length > 0) {
      const nameTokens = nameNorm.split(' ').filter((t) => t.length >= 2);
      const brandTokens = brandNorm.split(' ').filter((t) => t.length >= 3);

      const inspirationTokens = inspirationNorm.split(' ').filter((t) => t.length >= 2);
      let matchedInspirationTokens = 0;
      let matchedNameTokens = 0;
      for (const qt of queryTokens) {
        const matchesToken = (tokens: string[]) => {
          const exactOrPrefix = tokens.some((nt) => nt === qt || (qt.length >= 4 && nt.startsWith(qt)));
          const typoMatch = !exactOrPrefix && qt.length >= 5 && tokens.some((nt) =>
            nt.length >= 5 && catalogTokenDistance(qt, nt) <= (qt.length >= 8 ? 2 : 1)
          );
          return exactOrPrefix || typoMatch;
        };
        if (matchesToken(inspirationTokens)) matchedInspirationTokens += 1;
        if (matchesToken(nameTokens)) matchedNameTokens += 1;
      }

      // Inspiration is the reference the customer usually knows. Match its base
      // name independently so “Scandal masculino” finds both Homme variants.
      if (matchedInspirationTokens > 0) {
        score += 90 + matchedInspirationTokens * 24;
      } else if (matchedNameTokens > 0) {
        const ratio = matchedNameTokens / Math.max(nameTokens.length, 1);
        score += matchedNameTokens * 18 + ratio * 25;
      }

      if (brandTokens.length > 0) {
        const brandHit = queryTokens.some((qt) =>
          brandTokens.some((bt) => bt === qt && qt.length >= 4)
        );
        if (brandHit && matchedNameTokens > 0) {
          score += 15;
        }
      }
    }

    if (score >= 30) {
      hits.push({ product, score });
    }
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
  genderHint?: 'feminino' | 'masculino' | null;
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

  const volumeSummary = summarizeCatalogVolumeAvailability(snapshot.availableProducts).summaryLine;

  // If the catalog is already small enough, return it directly without losing anything
  if (
    snapshot.availableProducts.length <= maxAvailable &&
    snapshot.unavailableProducts.length <= maxUnavailable
  ) {
    return {
      availableProducts: [...snapshot.availableProducts],
      unavailableProducts: [...snapshot.unavailableProducts],
      totalAvailableCount: snapshot.availableProducts.length,
      totalUnavailableCount: snapshot.unavailableProducts.length,
      catalogVolumeSummary: volumeSummary,
      strategy: 'targeted',
    };
  }

  const allProductsByUpperId = new Map<string, CatalogProduct>();
  for (const p of snapshot.products) {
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
    const hits = findRealCatalogMatches(trimmed, snapshot.products, src.limit);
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
    for (const product of snapshot.availableProducts) {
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
    for (const product of snapshot.availableProducts) {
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
    snapshot.availableProducts,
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
      snapshot.availableProducts,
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
  for (const unavail of snapshot.unavailableProducts) {
    if (selectedUnavailable.length >= maxUnavailable) break;
    addProduct(unavail, false);
  }

  return {
    availableProducts: selectedAvailable,
    unavailableProducts: selectedUnavailable,
    totalAvailableCount: snapshot.availableProducts.length,
    totalUnavailableCount: snapshot.unavailableProducts.length,
    catalogVolumeSummary: volumeSummary,
    strategy: isTargeted ? 'targeted' : 'exploratory',
  };
}
