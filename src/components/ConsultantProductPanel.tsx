import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { CatalogProduct } from '../domain/catalog';
import { formatVolumePriceLabel } from '../domain/realCatalog';
import { PerfumeImage } from './PerfumeImage';

interface ConsultantProductPanelProps {
  product: CatalogProduct;
  onClose: () => void;
}

export function ConsultantProductPanel({ product, onClose }: ConsultantProductPanelProps) {
  const [selectedVolumeIdx, setSelectedVolumeIdx] = useState(0);
  const activeVolume = product.volumes?.[selectedVolumeIdx] ?? product.volumes?.[0] ?? null;

  const handleOpenProductInStore = () => {
    const code = product.code?.trim().toUpperCase();
    if (!code || product.isDemo) return;

    // The storefront already handles this same-origin event: it closes the
    // embedded consultant, finds the matching SKU in its live product list,
    // scrolls to that item and opens the product detail modal.
    if (window.parent !== window) {
      window.parent.postMessage(
        { type: 'AB_OPEN_CATALOG_PRODUCT', code },
        window.location.origin
      );
      return;
    }

    // Standalone fallback: use this app's own product detail route.
    window.location.href = `/#catalogo-produto/${encodeURIComponent(product.id)}`;
  };

  return (
    <section
      aria-label={`Detalhes do perfume ${product.code ?? product.name}`}
      data-testid="consultant-product-panel"
      className="h-full min-h-0 flex flex-col overflow-hidden rounded-xl border border-[#E5E1D8] bg-white shadow-sm"
    >
      <header className="shrink-0 flex items-center justify-between gap-3 px-3.5 py-3 border-b border-[#EFECE5] bg-[#FCFBF8]">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#8A6B3E]">
            Consultoria AB · Detalhes
          </p>
          <p className="text-sm font-semibold text-[#1F2421] truncate">
            {product.code ?? 'Perfume selecionado'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Voltar à conversa"
          title="Voltar à conversa"
          data-testid="close-consultant-product-panel"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#D8D3C8] bg-white hover:bg-[#EFECE5] text-[#234736] text-xs font-semibold shrink-0"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar ao chat</span>
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-4 space-y-4">
        <div className="h-40 sm:h-48 rounded-xl border border-[#EFECE5] bg-[#FAF9F6] overflow-hidden">
          <PerfumeImage
            perfume={product}
            altOverride={product.imageAlt}
            className="w-full h-full object-contain object-center p-3"
            loading="eager"
          />
        </div>

        <div>
          <p className="text-[11px] font-semibold text-[#8A6B3E]">
            {product.genderLabel} · {product.familyLabel}
          </p>
          <h2 className="font-display text-2xl sm:text-[28px] font-semibold text-[#1F2421] leading-tight mt-1">
            {product.name}
          </h2>
          {product.referenceBrand && (
            <p className="text-xs text-[#6B746E] mt-1">{product.referenceBrand}</p>
          )}
          {product.description && (
            <p className="text-sm text-[#37413B] leading-relaxed mt-3">
              {product.description}
            </p>
          )}
        </div>

        {product.pyramid ? (
          <div className="pt-3 border-t border-[#EFECE5] space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#1F2421]">Notas olfativas</h3>
            {product.pyramid.top.length > 0 && (
              <div className="space-y-0.5">
                <p className="text-[10px] uppercase tracking-wide font-semibold text-[#8A6B3E]">Topo</p>
                <p className="text-sm text-[#37413B] leading-relaxed">{product.pyramid.top.join(' · ')}</p>
              </div>
            )}
            {product.pyramid.heart.length > 0 && (
              <div className="space-y-0.5">
                <p className="text-[10px] uppercase tracking-wide font-semibold text-[#8A6B3E]">Coração</p>
                <p className="text-sm text-[#37413B] leading-relaxed">{product.pyramid.heart.join(' · ')}</p>
              </div>
            )}
            {product.pyramid.base.length > 0 && (
              <div className="space-y-0.5">
                <p className="text-[10px] uppercase tracking-wide font-semibold text-[#8A6B3E]">Fundo</p>
                <p className="text-sm text-[#37413B] leading-relaxed">{product.pyramid.base.join(' · ')}</p>
              </div>
            )}
          </div>
        ) : product.notesText ? (
          <div className="pt-3 border-t border-[#EFECE5] space-y-1.5">
            <h3 className="font-display text-lg font-semibold text-[#1F2421]">Notas olfativas</h3>
            <p className="text-sm text-[#37413B] leading-relaxed">{product.notesText}</p>
          </div>
        ) : null}

        <div className="pt-3 border-t border-[#EFECE5] space-y-2">
          <p className="text-xs text-[#5C6660]">
            <span className="font-semibold text-[#1F2421]">Disponibilidade:</span>{' '}
            {product.availability || 'Consulte a loja'}
          </p>
          {product.consultantGuidance && (
            <p className="text-xs text-[#37413B] leading-relaxed">
              <span className="font-semibold text-[#1F2421]">Orientação do AB:</span>{' '}
              {product.consultantGuidance}
            </p>
          )}
        </div>
      </div>

      <footer className="shrink-0 border-t border-[#EFECE5] bg-[#FCFBF8] p-3.5 sm:p-4 space-y-3">
        {activeVolume ? (
          <div className="flex items-center justify-between gap-3">
            <div role="group" aria-label="Selecionar volume do perfume" className="inline-flex gap-1 p-1 rounded-lg bg-[#F3F0E8]">
              {(product.volumes ?? []).map((volume, idx) => (
                <button
                  key={volume.volumeLabel}
                  type="button"
                  aria-pressed={selectedVolumeIdx === idx}
                  onClick={() => setSelectedVolumeIdx(idx)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold tabular-nums ${selectedVolumeIdx === idx ? 'bg-[#234736] text-white' : 'text-[#37413B] hover:bg-white'}`}
                >
                  {volume.volumeLabel}
                </button>
              ))}
            </div>
            <span className="text-lg font-semibold text-[#234736] tabular-nums">
              {formatVolumePriceLabel(activeVolume)}
            </span>
          </div>
        ) : (
          <p className="text-xs text-[#6B746E]">Volumes e preços: consulte a loja.</p>
        )}

        {product.code && !product.isDemo && (
          <button
            type="button"
            onClick={handleOpenProductInStore}
            data-testid="open-product-in-store"
            className="inline-flex w-full items-center justify-center gap-2 h-10 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-sm font-semibold"
          >
            <span>Ver produto na loja</span>
            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </footer>
    </section>
  );
}
