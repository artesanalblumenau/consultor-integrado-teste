import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MouseEvent } from 'react';
import {
  CatalogProduct,
  OFFICIAL_CATALOG_URL,
  OFFICIAL_MASCOT_AB_IMAGE,
  resolveProductCatalogTarget,
} from '../domain/catalog';
import { formatVolumesSummary } from '../domain/realCatalog';
import { PerfumeImage } from './PerfumeImage';

interface StorefrontStageProps {
  catalogProducts: CatalogProduct[];
  catalogLoading: boolean;
  catalogError: string | null;
  onOpenLauncherMenu: () => void;
  onOpenConsultant: () => void;
  onOpenCatalogDrawer: () => void;
  onOpenProduct: (product: CatalogProduct) => void;
}

function selectFeaturedRealProducts(products: CatalogProduct[]): CatalogProduct[] {
  const available = products.filter(
    (item) => !item.isDemo && (!item.availabilityStatus || item.availabilityStatus === 'disponivel')
  );
  if (available.length === 0) return [];

  const picks: CatalogProduct[] = [];
  const usedIds = new Set<string>();

  const pickFirst = (predicate: (p: CatalogProduct) => boolean) => {
    const found = available.find((p) => !usedIds.has(p.id) && predicate(p));
    if (found) {
      usedIds.add(found.id);
      picks.push(found);
    }
  };

  // Pick a balanced trio of real available store highlights (Feminino, Masculino, Unissex)
  pickFirst((p) => p.genderProfile === 'feminino' && Boolean(p.isNew));
  pickFirst((p) => p.genderProfile === 'masculino' && Boolean(p.isNew));
  pickFirst((p) => p.genderProfile === 'compartilhavel' && Boolean(p.isNew));
  if (picks.length < 3) pickFirst((p) => p.genderProfile === 'feminino');
  if (picks.length < 3) pickFirst((p) => p.genderProfile === 'masculino');
  if (picks.length < 3) pickFirst((p) => p.genderProfile === 'compartilhavel');
  for (const item of available) {
    if (picks.length >= 3) break;
    if (!usedIds.has(item.id)) {
      usedIds.add(item.id);
      picks.push(item);
    }
  }

  return picks.slice(0, 3);
}

export function StorefrontStage({
  catalogProducts,
  catalogLoading,
  catalogError,
  onOpenLauncherMenu,
  onOpenConsultant,
  onOpenCatalogDrawer,
  onOpenProduct,
}: StorefrontStageProps) {
  const featuredProducts = selectFeaturedRealProducts(catalogProducts);

  return (
    <main id="vitrine" className="flex-1 w-full">
      {/* Editorial Storefront Hero */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#8A6B3E]">
              Artesanal Blumenau · Consultoria olfativa conectada ao catálogo
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1F2421] leading-[1.1] mt-3 max-w-xl text-balance">
              Perfumaria artesanal com atendimento consultivo sempre ao alcance
            </h1>
            <p className="text-sm sm:text-base text-[#4B554F] leading-relaxed mt-5 max-w-xl">
              O atendimento acompanha toda a navegação pelo botão flutuante do mascote oficial AB no canto inferior direito — substituindo o antigo botão do WhatsApp e mantendo o carrinho flutuante da loja sem alterações.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenLauncherMenu}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
              >
                <span>Testar botão de atendimento AB</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenConsultant}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-[#EFECE5] border border-[#D8D3C8] text-[#1F2421] text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
              >
                <span>Abrir Consultor AB</span>
              </button>
            </div>

            {/* Quiet Official AB Mascot Callout */}
            <div className="mt-8 pt-6 border-t border-[#E5E1D8] flex items-center gap-3.5 max-w-xl">
              <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E1D8] overflow-hidden shrink-0">
                <img
                  src={OFFICIAL_MASCOT_AB_IMAGE}
                  alt="Mascote oficial AB da Artesanal Blumenau"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_8%]"
                />
              </div>
              <p className="text-xs text-[#5C6660] leading-relaxed">
                <span className="font-semibold text-[#1F2421]">Atendimento AB:</span>{' '}
                clique no mascote no canto inferior direito para escolher entre o Consultor AB automático ou falar com nossa equipe pelo WhatsApp.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-[#E5E1D8] bg-[#EFECE5]">
              <img
                src="/src/assets/images/bottle_floral_atelier_1795147861360.jpg"
                alt="Frasco de perfumaria artesanal da Artesanal Blumenau"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Real Catalog Storefront Showcase Section */}
      <section className="border-t border-[#E5E1D8] bg-white/60">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-medium text-[#8A6B3E]">
                Catálogo Artesanal Blumenau · Consulta em tempo real
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F2421] mt-1">
                Destaques do catálogo
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 self-start sm:self-auto">
              <button
                type="button"
                onClick={onOpenCatalogDrawer}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#234736] hover:text-[#1A3629] whitespace-nowrap cursor-pointer"
              >
                <span>Explorar catálogo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <a
                href={OFFICIAL_CATALOG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#525C56] hover:text-[#234736] whitespace-nowrap"
              >
                <span>Abrir site do catálogo</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {catalogLoading && featuredProducts.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#EFECE5]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-32 bg-[#EFECE5] rounded" />
                    <div className="h-6 w-48 bg-[#EFECE5] rounded" />
                    <div className="h-10 w-full bg-[#EFECE5] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : featuredProducts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredProducts.map((product) => {
                const target = resolveProductCatalogTarget(
                  product,
                  import.meta.env.VITE_ARTESANAL_CATALOG_URL
                );
                const isExternal = target.mode === 'external';
                const linkProps = isExternal
                  ? {
                      href: target.href,
                      target: '_blank' as const,
                      rel: 'noopener noreferrer',
                    }
                  : {
                      href: target.href,
                      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
                        event.preventDefault();
                        onOpenProduct(product);
                      },
                    };

                return (
                  <article
                    key={product.id}
                    data-testid="storefront-product-card"
                    className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:border-[#234736]/40 hover:shadow-sm"
                  >
                    <a
                      {...linkProps}
                      aria-label={`Abrir catálogo da Artesanal Blumenau para ver ${product.name}`}
                      className="group block aspect-[4/3] bg-white overflow-hidden relative cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#234736]"
                    >
                      <PerfumeImage
                        perfume={product}
                        className="w-full h-full object-contain p-3 transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1F2421]/80 text-white text-[11px] font-medium backdrop-blur-[2px] transition-colors group-hover:bg-[#234736]">
                        <span>Ver no catálogo</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </span>
                    </a>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4 border-t border-[#F2EFE8]">
                      <div>
                        <p className="text-xs font-medium text-[#6B746E]">
                          <span className="font-semibold text-[#234736]">{product.code}</span> ·{' '}
                          {product.genderLabel} · {product.familyLabel}
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#1F2421] mt-1">
                          <a
                            {...linkProps}
                            className="inline-flex items-baseline gap-1 hover:text-[#234736] hover:underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] rounded-xs"
                          >
                            <span>{product.name}</span>
                            <ArrowUpRight className="w-4 h-4 shrink-0 text-[#234736]" aria-hidden="true" />
                          </a>
                        </h3>
                        {product.referenceBrand && (
                          <p className="text-xs text-[#6B746E] mt-0.5">
                            Referência olfativa: {product.referenceBrand}
                          </p>
                        )}
                        {product.notesText && (
                          <p className="text-xs text-[#525C56] mt-2 leading-relaxed line-clamp-3">
                            {product.notesText}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#EFECE5] flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[#234736] tabular-nums">
                          {formatVolumesSummary(product.volumes)}
                        </span>
                        {product.availability && (
                          <span className="text-[11px] text-[#6B746E]">
                            {product.availability}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 text-sm text-[#525C56]">
              {catalogError ??
                'Não foi possível exibir os destaques do catálogo no momento. Você pode conversar diretamente com o Consultor AB ou abrir o catálogo completo.'}
            </div>
          )}
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E1D8] bg-[#FAF9F6]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-28 sm:pb-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#6B746E]">
          <span>Artesanal Blumenau · Atendimento Consultor AB</span>
          <span>Carrinho flutuante preservado · Catálogo integrado em modo somente leitura</span>
        </div>
      </footer>
    </main>
  );
}
