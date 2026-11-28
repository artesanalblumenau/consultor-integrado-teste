import { ArrowUpRight, Sparkles } from 'lucide-react';
import { MouseEvent } from 'react';
import {
  CatalogProduct,
  resolveProductCatalogTarget,
} from '../domain/catalog';
import {
  buildProtectedOlfactorySummary,
  formatVolumePriceLabel,
  formatVolumesSummary,
} from '../domain/realCatalog';
import { PerfumeImage } from './PerfumeImage';

interface PerfumeCardProps {
  perfume: CatalogProduct;
  reason?: string;
  isTopMatch?: boolean;
  onOpenProduct: (perfume: CatalogProduct) => void;
  onImageLoad?: () => void;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelection?: () => void;
}

export function PerfumeCard({
  perfume,
  reason,
  isTopMatch = false,
  onOpenProduct,
  onImageLoad,
  selectionMode = false,
  isSelected = false,
  onToggleSelection,
}: PerfumeCardProps) {
  const displayCode = perfume.code || perfume.id;
  const primaryVolume = perfume.volumes?.[0] ?? null;
  const priceDisplay = primaryVolume ? formatVolumePriceLabel(primaryVolume) : 'Consultar valor';
  const volumesLine = formatVolumesSummary(perfume.volumes);
  const hasMultipleVolumes = (perfume.volumes?.length ?? 0) > 1;

  const notesDisplay = perfume.pyramid
    ? [
        perfume.pyramid.top.length > 0
          ? `Topo: ${perfume.pyramid.top.slice(0, 3).join(', ')}`
          : null,
        perfume.pyramid.heart.length > 0
          ? `Coração: ${perfume.pyramid.heart.slice(0, 3).join(', ')}`
          : null,
        perfume.pyramid.base.length > 0
          ? `Fundo: ${perfume.pyramid.base.slice(0, 3).join(', ')}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : perfume.notesText || null;

  const target = resolveProductCatalogTarget(
    perfume,
    import.meta.env.VITE_ARTESANAL_CATALOG_URL
  );
  const isExternal = target.mode === 'external';

  const handleLinkClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (selectionMode) {
      event.preventDefault();
      onToggleSelection?.();
      return;
    }
    // In the embedded consultant, open the product in the adjacent in-chat panel.
    // The parent storefront stays in place and the conversation remains mounted.
    if (typeof window !== 'undefined' && window.parent !== window) {
      event.preventDefault();
      onOpenProduct(perfume);
      return;
    }
    if (!isExternal) {
      event.preventDefault();
      onOpenProduct(perfume);
    }
  };

  const linkProps = selectionMode
    ? {
        href: '#',
        onClick: handleLinkClick,
      }
    : isExternal
    ? {
        href: target.href,
        target: '_blank' as const,
        rel: 'noopener noreferrer',
        onClick: handleLinkClick,
      }
    : {
        href: target.href,
        onClick: handleLinkClick,
      };

  const safeReason = reason?.trim() || buildProtectedOlfactorySummary(perfume);
  const protectedAlt = `Frasco do perfume ${displayCode} (${perfume.genderLabel} · ${perfume.familyLabel}) da Artesanal Blumenau`;

  return (
    <article
      data-demo={perfume.isDemo ? 'true' : 'false'}
      data-product-code={displayCode}
      data-top-match={isTopMatch ? 'true' : 'false'}
      data-selected={isSelected ? 'true' : 'false'}
      data-selection-mode={selectionMode ? 'true' : 'false'}
      data-testid="perfume-card"
      className={`rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:shadow-sm ${
        isTopMatch
          ? 'bg-[#FCFBF8] border border-[#234736]/45 ring-1 ring-[#234736]/10'
          : 'bg-[#FAF9F6] border border-[#E5E1D8] hover:border-[#234736]/45'
      }`}
    >
      {/* Compact Horizontal Top Section: Real Bottle Thumbnail + AB Code, Family, Price, Availability */}
      <div className="p-2.5 sm:p-3 flex items-start gap-3">
        <a
          {...linkProps}
          data-testid="perfume-card-image-link"
          aria-label={`Ver perfume ${displayCode} no catálogo da Artesanal Blumenau`}
          className="group w-[74px] h-[74px] sm:w-[78px] sm:h-[78px] rounded-lg bg-white border border-[#EAE5DC] overflow-hidden shrink-0 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
        >
          <PerfumeImage
            perfume={perfume}
            altOverride={protectedAlt}
            hideInspirationFallback
            onLoad={onImageLoad}
            className="w-full h-full object-contain object-center p-1 transition-transform duration-200 group-hover:scale-[1.06]"
          />
        </a>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              {isTopMatch && (
                <span
                  data-testid="top-match-badge"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#234736] bg-[#234736]/10 px-1.5 py-0.5 rounded-md mb-1"
                >
                  <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  <span>Melhor combinação</span>
                </span>
              )}

              <h3 className="font-display text-lg font-semibold text-[#1F2421] leading-tight">
                <a
                  {...linkProps}
                  data-testid="perfume-card-title-link"
                  className="inline-flex items-center gap-1 hover:text-[#234736] hover:underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] rounded-xs"
                >
                  <span>{displayCode}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#234736]" aria-hidden="true" />
                </a>
              </h3>
            </div>

            <div className="text-right shrink-0">
              {selectionMode && (
                <label className="mb-1 inline-flex items-center justify-end gap-1.5 text-[10px] font-semibold text-[#234736] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelection?.()}
                    onClick={(event) => event.stopPropagation()}
                    aria-label={`Selecionar ${displayCode}`}
                    className="h-4 w-4 accent-[#234736] cursor-pointer"
                  />
                  <span>Selecionar</span>
                </label>
              )}
              <span className="block text-sm font-semibold text-[#234736] tabular-nums leading-tight">
                {priceDisplay}
              </span>
              {primaryVolume && !hasMultipleVolumes && (
                <span className="block text-[10px] text-[#6B746E] tabular-nums mt-0.5">
                  {primaryVolume.volumeLabel}
                </span>
              )}
            </div>
          </div>

          <p className="text-[11px] font-medium text-[#525C56] leading-snug">
            {perfume.genderLabel} <span aria-hidden="true">·</span> {perfume.familyLabel}
            {perfume.isArabic ? (
              <>
                {' '}
                <span aria-hidden="true">·</span> Árabe
              </>
            ) : null}
            {perfume.isNew ? (
              <>
                {' '}
                <span aria-hidden="true">·</span> Novidade
              </>
            ) : null}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] pt-0.5">
            {perfume.availability && (
              <span className="font-medium text-[#234736]">
                {perfume.availability}
              </span>
            )}
            {!selectionMode && (
              <a
                {...linkProps}
                className="text-[11px] font-medium text-[#5C6660] hover:text-[#234736] inline-flex items-center gap-0.5 transition-colors"
              >
                <span>Ver no catálogo</span>
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Compact Olfactory Profile & Notes Footer (Zero Inspiration Name / Brand Exposure) */}
      <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-[#EFECE5] bg-[#F5F2EB]/60 space-y-1.5 flex-1 flex flex-col justify-between">
        <p className="text-[11.5px] text-[#37413B] leading-snug line-clamp-2">
          {safeReason}
        </p>

        <div className="space-y-0.5 text-[11px] text-[#5C6660]">
          {notesDisplay && (
            <p className="line-clamp-2 leading-snug">
              <span className="font-semibold text-[#23322A]">Notas:</span> {notesDisplay}
            </p>
          )}
          {hasMultipleVolumes && (
            <p className="tabular-nums text-[10.5px] text-[#525C56]">
              <span className="font-semibold text-[#23322A]">Volumes:</span> {volumesLine}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
