import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CatalogProduct } from '../domain/catalog';
import { formatVolumePriceLabel } from '../domain/realCatalog';
import { PerfumeImage } from './PerfumeImage';

interface PerfumeDetailModalProps {
  perfume: CatalogProduct | null;
  onClose: () => void;
  onAskAboutPerfume: (perfume: CatalogProduct, volumeLabel?: string) => void;
}

export function PerfumeDetailModal({
  perfume,
  onClose,
  onAskAboutPerfume,
}: PerfumeDetailModalProps) {
  const [selectedVolumeIdx, setSelectedVolumeIdx] = useState(0);

  useEffect(() => {
    setSelectedVolumeIdx(0);
  }, [perfume?.id]);

  useEffect(() => {
    if (!perfume) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [perfume, onClose]);

  if (!perfume) return null;

  const activeVolume = perfume.volumes?.[selectedVolumeIdx] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="perfume-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1F2421]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E5E1D8] rounded-2xl max-w-2xl w-full max-h-[90dvh] overflow-y-auto atelier-scroll shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="grid grid-cols-1 sm:grid-cols-12">
          {/* Illustrative / Real Product Visual */}
          <div className="sm:col-span-5 bg-[#EFECE5] relative min-h-[220px]">
            <PerfumeImage
              perfume={perfume}
              className={
                perfume.isDemo
                  ? 'w-full h-full object-cover'
                  : 'w-full h-full object-contain p-4 bg-[#FAF9F6]'
              }
            />
          </div>

          {/* Structured Ficha Técnica Ready for Real Catalog Data */}
          <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#8A6B3E]">
                    {perfume.isDemo ? (
                      <>
                        Exemplo demonstrativo <span aria-hidden="true">·</span> {perfume.familyLabel}
                      </>
                    ) : (
                      <span className="text-[#6B746E] font-medium">
                        {perfume.familyLabel}
                        {perfume.concentration ? ` · ${perfume.concentration}` : ''}
                        {perfume.code ? ` · Cód. ${perfume.code}` : ''}
                      </span>
                    )}
                  </p>
                  <h2
                    id="perfume-modal-title"
                    className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2421] mt-1 leading-tight"
                  >
                    {perfume.name}
                  </h2>
                  <p className="text-xs text-[#5C6660] mt-1">
                    {perfume.genderLabel} · {perfume.occasionSummary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar ficha do cartão"
                  className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#525C56] hover:text-[#1F2421] hover:bg-[#F3F0E8] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {perfume.isDemo && (
                <p className="mt-3 text-xs text-[#5C6660] bg-[#FAF9F6] border border-[#E5E1D8] rounded-xl p-3 leading-relaxed">
                  Estrutura demonstrativa: o catálogo real da Artesanal Blumenau ainda não está conectado. Nome comercial, código, notas olfativas, fixação, disponibilidade e valores serão preenchidos automaticamente com os dados oficiais da loja.
                </p>
              )}

              <p className="mt-3.5 text-sm text-[#37413B] leading-relaxed">
                {perfume.description}
              </p>

              {/* Olfactory Pyramid Slot */}
              <div className="mt-5 pt-4 border-t border-[#EFECE5] space-y-2.5 text-xs">
                <h3 className="font-display text-base font-semibold text-[#1F2421]">
                  Pirâmide Olfativa
                </h3>
                <div className="grid grid-cols-[76px_1fr] gap-2">
                  <span className="font-semibold text-[#6B746E]">Saída</span>
                  <span className={perfume.pyramid ? 'text-[#1F2421]' : 'text-[#6B746E] italic'}>
                    {perfume.pyramid
                      ? perfume.pyramid.top.join(' · ')
                      : 'Preenchida pelo catálogo oficial'}
                  </span>
                </div>
                <div className="grid grid-cols-[76px_1fr] gap-2">
                  <span className="font-semibold text-[#6B746E]">Coração</span>
                  <span className={perfume.pyramid ? 'text-[#1F2421]' : 'text-[#6B746E] italic'}>
                    {perfume.pyramid
                      ? perfume.pyramid.heart.join(' · ')
                      : 'Preenchida pelo catálogo oficial'}
                  </span>
                </div>
                <div className="grid grid-cols-[76px_1fr] gap-2">
                  <span className="font-semibold text-[#6B746E]">Fundo</span>
                  <span className={perfume.pyramid ? 'text-[#1F2421]' : 'text-[#6B746E] italic'}>
                    {perfume.pyramid
                      ? perfume.pyramid.base.join(' · ')
                      : 'Preenchida pelo catálogo oficial'}
                  </span>
                </div>
              </div>

              {/* Technical / Commercial Data Slots */}
              <div className="mt-4 pt-4 border-t border-[#EFECE5] space-y-2 text-xs text-[#434D47]">
                <p>
                  <span className="font-semibold text-[#1F2421]">Código e disponibilidade:</span>{' '}
                  {perfume.code || perfume.availability
                    ? [perfume.code ? `Cód. ${perfume.code}` : null, perfume.availability]
                        .filter(Boolean)
                        .join(' · ')
                    : 'A definir na integração com o catálogo real'}
                </p>
                <p>
                  <span className="font-semibold text-[#1F2421]">Fixação e projeção:</span>{' '}
                  {perfume.fixationInfo || perfume.projectionInfo
                    ? [perfume.fixationInfo, perfume.projectionInfo].filter(Boolean).join(' · ')
                    : 'Informadas apenas com base na ficha real do produto'}
                </p>
                <p className="leading-relaxed">
                  <span className="font-semibold text-[#1F2421]">Orientação do AB:</span>{' '}
                  {perfume.consultantGuidance}
                </p>
              </div>
            </div>

            {/* Volume & Price Slot + Action */}
            <div className="pt-4 border-t border-[#EFECE5] space-y-3">
              {perfume.volumes && perfume.volumes.length > 0 && activeVolume ? (
                <div className="flex items-center justify-between gap-3">
                  <div
                    role="group"
                    aria-label="Selecionar volume do frasco"
                    className="inline-flex p-1 bg-[#F3F0E8] rounded-lg gap-1"
                  >
                    {perfume.volumes.map((item, idx) => (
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

                  <span className="text-lg font-semibold text-[#234736] tabular-nums">
                    {formatVolumePriceLabel(activeVolume)}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 text-xs text-[#5C6660]">
                  <span>Volumes e preços</span>
                  <span className="font-medium text-[#1F2421]">
                    Consultar valor
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onAskAboutPerfume(perfume, activeVolume?.volumeLabel);
                  onClose();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
              >
                Conversar com AB sobre este perfil
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
