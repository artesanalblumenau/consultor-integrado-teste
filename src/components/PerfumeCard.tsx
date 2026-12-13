import { ArrowUpRight, Sparkles } from 'lucide-react';
import { KeyboardEvent } from 'react';
import { CatalogProduct } from '../domain/catalog';
import {
  buildProtectedOlfactorySummary,
  formatVolumePriceLabel,
  formatVolumesSummary,
} from '../domain/realCatalog';
import { PerfumeImage } from './PerfumeImage';
import { buildCardNoteGroups } from '../domain/cardNotes';
import { cardInspirationLine } from '../domain/cardInspiration';

interface PerfumeCardProps {
  perfume: CatalogProduct;
  reason?: string;
  /** Notas encontradas na busca do cliente: aparecem destacadas no card. */
  highlightedNotes?: string[];
  isTopMatch?: boolean;
  onOpenProduct: (perfume: CatalogProduct) => void;
  onImageLoad?: () => void;
}

export function PerfumeCard({
  perfume,
  reason,
  highlightedNotes,
  isTopMatch = false,
  onOpenProduct,
  onImageLoad,
}: PerfumeCardProps) {
  const displayCode = perfume.code || perfume.id;
  // Nome da inspiração embaixo do código, igual ao catálogo (pedido do Luciano, 13/12).
  const inspirationLine = cardInspirationLine(perfume);
  const primaryVolume = perfume.volumes?.[0] ?? null;
  const priceDisplay = primaryVolume ? formatVolumePriceLabel(primaryVolume) : 'Consultar valor';
  const volumesLine = formatVolumesSummary(perfume.volumes);
  const hasMultipleVolumes = (perfume.volumes?.length ?? 0) > 1;

  // Todas as notas (topo, coração, fundo); as encontradas na busca do cliente ficam destacadas.
  const noteGroups = buildCardNoteGroups(perfume.pyramid, perfume.notesText, highlightedNotes);

  const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpenProduct(perfume);
    }
  };

  const safeReason = reason?.trim() || buildProtectedOlfactorySummary(perfume);
  const protectedAlt = `Frasco do perfume ${displayCode} (${perfume.genderLabel} · ${perfume.familyLabel}) da Artesanal Blumenau`;

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Abrir detalhes do perfume ${displayCode}`}
      onClick={() => onOpenProduct(perfume)}
      onKeyDown={handleCardKeyDown}
      data-demo={perfume.isDemo ? 'true' : 'false'}
      data-product-code={displayCode}
      data-top-match={isTopMatch ? 'true' : 'false'}
      data-testid="perfume-card"
      className={`rounded-xl overflow-hidden flex flex-col cursor-pointer transition-all duration-150 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] ${
        isTopMatch
          ? 'bg-[#FCFBF8] border border-[#234736]/45 ring-1 ring-[#234736]/10'
          : 'bg-[#FAF9F6] border border-[#E5E1D8] hover:border-[#234736]/45'
      }`}
    >
      {/* Compact Horizontal Top Section: Real Bottle Thumbnail + AB Code, Family, Price, Availability */}
      <div className="p-2.5 sm:p-3 flex items-start gap-3">
        <div
          data-testid="perfume-card-image"
          className="group w-[74px] h-[74px] sm:w-[78px] sm:h-[78px] rounded-lg bg-white border border-[#EAE5DC] overflow-hidden shrink-0 flex items-center justify-center"
        >
          <PerfumeImage
            perfume={perfume}
            altOverride={protectedAlt}
            hideInspirationFallback
            onLoad={onImageLoad}
            className="w-full h-full object-contain object-center p-1 transition-transform duration-200 group-hover:scale-[1.06]"
          />
        </div>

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
                <span className="inline-flex items-center gap-1 text-[#1F2421]">
                  <span>{displayCode}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#234736]" aria-hidden="true" />
                </span>
              </h3>
              {inspirationLine && (
                <p
                  data-testid="perfume-card-inspiration"
                  className="text-[12px] font-semibold text-[#8A6A1F] leading-snug mt-0.5"
                >
                  {inspirationLine}
                </p>
              )}
            </div>

            <div className="text-right shrink-0">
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
            <span className="text-[11px] font-semibold text-[#234736] inline-flex items-center gap-0.5">
              <span>Ver detalhes</span>
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>

      {/* Notas do perfume (o nome da inspiração fica embaixo do código desde 13/12) */}
      <div className="px-2.5 sm:px-3 pb-2.5 sm:pb-3 pt-2 border-t border-[#EFECE5] bg-[#F5F2EB]/60 space-y-1.5 flex-1 flex flex-col justify-between">
        <p className="text-[11.5px] text-[#37413B] leading-snug line-clamp-2">
          {safeReason}
        </p>

        <div className="space-y-0.5 text-[11px] text-[#5C6660]">
          {noteGroups.length > 0 && (
            <p className="leading-snug" data-testid="perfume-card-notes">
              <span className="font-semibold text-[#23322A]">Notas:</span>{' '}
              {noteGroups.map((group, gi) => (
                <span key={group.label || gi}>
                  {gi > 0 && ' · '}
                  {group.label && `${group.label}: `}
                  {group.notes.map((note, ni) => (
                    <span key={`${note.name}-${ni}`}>
                      {ni > 0 && ', '}
                      {note.highlighted ? (
                        <mark className="rounded px-0.5 bg-[#E9DCB8] text-[#1F2A24] font-semibold">{note.name}</mark>
                      ) : (
                        note.name
                      )}
                    </span>
                  ))}
                </span>
              ))}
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
