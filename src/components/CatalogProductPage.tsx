import { ArrowLeft, ArrowUpRight, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import {
  CatalogProduct,
  resolveProductCatalogTarget,
} from '../domain/catalog';
import { formatVolumePriceLabel } from '../domain/realCatalog';

interface CatalogProductPageProps {
  product: CatalogProduct;
  hasActiveConversation: boolean;
  onReturnToConsultant: () => void;
  onReturnToStorefront: () => void;
}

export function CatalogProductPage({
  product,
  hasActiveConversation,
  onReturnToConsultant,
  onReturnToStorefront,
}: CatalogProductPageProps) {
  const [selectedVolumeIdx, setSelectedVolumeIdx] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [imgCandidateIndex, setImgCandidateIndex] = useState(0);
  const productImageCandidates = product.imageCandidates?.length ? product.imageCandidates : [product.image];

  const activeVolume = product.volumes?.[selectedVolumeIdx] ?? null;
  const externalTarget = resolveProductCatalogTarget(
    product,
    import.meta.env.VITE_ARTESANAL_CATALOG_URL
  );

  return (
    <main
      data-testid="catalog-product-page"
      className="flex-1 w-full bg-[#F8F6F1]"
    >
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 sm:pb-16">
        {/* Direct Return Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            data-testid="return-to-consultant-btn"
            onClick={onReturnToConsultant}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#234736] hover:bg-[#1A3629] active:bg-[#142A20] text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {hasActiveConversation
                ? 'Voltar para a conversa com o AB'
                : 'Abrir conversa com o AB'}
            </span>
          </button>

          <button
            type="button"
            onClick={onReturnToStorefront}
            className="text-xs font-medium text-[#525C56] hover:text-[#1F2421] transition-colors cursor-pointer px-2 py-1.5"
          >
            Ir para a vitrine da loja
          </button>
        </div>

        {/* Product Page Card */}
        <article className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 bg-white min-h-[260px] md:min-h-[420px]">
            {!imgError ? (
              <img
                src={productImageCandidates[imgCandidateIndex] ?? product.image}
                alt={product.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => {
                  // Tenta o próximo endereço possível (.webp, .png, .jpg) antes de desistir da foto.
                  if (imgCandidateIndex + 1 < productImageCandidates.length) setImgCandidateIndex(imgCandidateIndex + 1);
                  else setImgError(true);
                }}
                className="w-full h-full object-contain object-center p-4"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-[#234736]">
                <span className="font-display text-3xl font-semibold">
                  {product.code ?? 'AB'}
                </span>
                <span className="text-xs text-[#5C6660] mt-1">{product.name}</span>
              </div>
            )}
          </div>

          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6 border-t md:border-t-0 md:border-l border-[#EFECE5]">
            <div>
              <p className="text-xs font-semibold text-[#8A6B3E]">
                Catálogo Artesanal Blumenau · {product.familyLabel}
                {product.code ? ` · Cód. ${product.code}` : ''}
              </p>

              <h1
                data-testid="catalog-product-title"
                className="font-display text-3xl sm:text-4xl font-semibold text-[#1F2421] mt-2 leading-tight"
              >
                {product.name}
              </h1>

              <p className="text-xs sm:text-sm text-[#5C6660] mt-1.5">
                {product.genderLabel}
                {product.referenceBrand ? ` · Referência: ${product.referenceBrand}` : ''}
              </p>

              <p className="mt-4 text-sm sm:text-[15px] text-[#37413B] leading-relaxed">
                {product.description}
              </p>

              {product.pyramid ? (
                <div className="mt-5 pt-4 border-t border-[#EFECE5] space-y-2.5 text-xs">
                  <h2 className="font-display text-lg font-semibold text-[#1F2421]">
                    Notas Olfativas
                  </h2>
                  {product.pyramid.top.length > 0 && (
                    <div className="grid grid-cols-[80px_1fr] gap-2">
                      <span className="font-semibold text-[#6B746E]">Topo</span>
                      <span className="text-[#1F2421]">{product.pyramid.top.join(' · ')}</span>
                    </div>
                  )}
                  {product.pyramid.heart.length > 0 && (
                    <div className="grid grid-cols-[80px_1fr] gap-2">
                      <span className="font-semibold text-[#6B746E]">Coração</span>
                      <span className="text-[#1F2421]">{product.pyramid.heart.join(' · ')}</span>
                    </div>
                  )}
                  {product.pyramid.base.length > 0 && (
                    <div className="grid grid-cols-[80px_1fr] gap-2">
                      <span className="font-semibold text-[#6B746E]">Fundo</span>
                      <span className="text-[#1F2421]">{product.pyramid.base.join(' · ')}</span>
                    </div>
                  )}
                </div>
              ) : product.notesText ? (
                <div className="mt-5 pt-4 border-t border-[#EFECE5] space-y-1.5 text-xs">
                  <h2 className="font-display text-lg font-semibold text-[#1F2421]">
                    Notas Olfativas
                  </h2>
                  <p className="text-[#37413B] leading-relaxed">{product.notesText}</p>
                </div>
              ) : null}

              <div className="mt-4 pt-4 border-t border-[#EFECE5] space-y-2 text-xs text-[#434D47]">
                <p>
                  <span className="font-semibold text-[#1F2421]">Código e status:</span>{' '}
                  {[product.code ? `Cód. ${product.code}` : null, product.availability]
                    .filter(Boolean)
                    .join(' · ') || 'Consultar no catálogo'}
                </p>
                <p className="leading-relaxed">
                  <span className="font-semibold text-[#1F2421]">Orientação do AB:</span>{' '}
                  {product.consultantGuidance}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#EFECE5] space-y-4">
              {product.volumes && product.volumes.length > 0 && activeVolume ? (
                <div className="flex items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="Selecionar volume do frasco"
                    className="inline-flex p-1 bg-[#F3F0E8] rounded-lg gap-1"
                  >
                    {product.volumes.map((item, idx) => (
                      <button
                        key={item.volumeLabel}
                        type="button"
                        aria-pressed={selectedVolumeIdx === idx}
                        onClick={() => setSelectedVolumeIdx(idx)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] ${
                          selectedVolumeIdx === idx
                            ? 'bg-[#234736] text-white shadow-xs'
                            : 'text-[#37413B] hover:text-[#1F2421] hover:bg-white/75'
                        }`}
                      >
                        {item.volumeLabel}
                      </button>
                    ))}
                  </div>
                  <span className="text-xl font-semibold text-[#234736] tabular-nums">
                    {formatVolumePriceLabel(activeVolume)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 text-xs text-[#5C6660]">
                  <span>Volumes e preços</span>
                  <span className="font-semibold text-[#234736]">Consultar valor</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {externalTarget.mode === 'external' && (
                  <a
                    href={externalTarget.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-sm font-medium transition-colors"
                  >
                    <span>Ver na loja oficial</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={onReturnToConsultant}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D8D3C8] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1F2421] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
                >
                  <MessageCircle className="w-4 h-4 text-[#234736]" aria-hidden="true" />
                  <span>Continuar conversa com o AB</span>
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
