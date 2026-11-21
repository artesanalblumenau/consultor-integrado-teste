import { useEffect, useState } from 'react';
import { CatalogProduct } from '../domain/catalog';

interface PerfumeImageProps {
  perfume: Pick<
    CatalogProduct,
    'id' | 'code' | 'name' | 'familyLabel' | 'image' | 'imageCandidates' | 'imageAlt'
  >;
  altOverride?: string;
  hideInspirationFallback?: boolean;
  className?: string;
  loading?: 'lazy' | 'eager';
  onLoad?: () => void;
}

export function PerfumeImage({
  perfume,
  altOverride,
  hideInspirationFallback = false,
  className = 'w-full h-full object-contain object-center p-2',
  loading,
  onLoad,
}: PerfumeImageProps) {
  const candidates =
    perfume.imageCandidates && perfume.imageCandidates.length > 0
      ? perfume.imageCandidates
      : [perfume.image];

  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [perfume.id, perfume.image]);

  const currentSrc = candidates[candidateIdx];

  if (!currentSrc) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#EFECE5] text-[#234736]">
        <span className="font-display text-lg font-semibold leading-none">
          {perfume.code ?? 'AB'}
        </span>
        <span className="text-[10px] text-[#5C6660] mt-1 line-clamp-1">
          {hideInspirationFallback ? perfume.familyLabel : perfume.name}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={altOverride ?? perfume.imageAlt}
      loading={loading}
      referrerPolicy="no-referrer"
      onLoad={onLoad}
      onError={() => setCandidateIdx((prev) => prev + 1)}
      className={className}
    />
  );
}
