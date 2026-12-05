import { useEffect, useState } from 'react';
import { browserImageExists, findFirstLoadable } from '../domain/imageProbe';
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
  // Perfume novo pode ter vários endereços possíveis (.webp, .png, .jpg): tenta um por um.
  const candidates = perfume.imageCandidates?.length ? perfume.imageCandidates : perfume.image ? [perfume.image] : [];
  const candidatesKey = candidates.join('|');
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    setCandidateIndex(0);
    setLoaded(false);
    setSearching(false);
  }, [candidatesKey]);
  const currentSrc = candidateIndex >= 0 ? candidates[candidateIndex] : undefined;

  // Se o endereço não existir, procura os outros VÁRIOS ao mesmo tempo (sem piscar a foto quebrada na tela).
  const handleError = () => {
    if (searching) return;
    setSearching(true);
    void findFirstLoadable(candidates, candidateIndex + 1, browserImageExists).then((index) => {
      setCandidateIndex(index);
      setSearching(false);
    });
  };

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
      onLoad={() => {
        setLoaded(true);
        onLoad?.();
      }}
      onError={handleError}
      // Fica invisível até a foto certa carregar: o cliente não vê as tentativas.
      style={{ opacity: loaded ? 1 : 0, transition: 'opacity 150ms ease' }}
      className={className}
    />
  );
}
