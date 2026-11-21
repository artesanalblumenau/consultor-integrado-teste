import { ArrowRight, ArrowUpRight, Search, X } from 'lucide-react';
import { MouseEvent, useEffect, useMemo, useState } from 'react';
import {
  CatalogProduct,
  GenderProfile,
  OLFACTORY_FAMILIES,
  OFFICIAL_CATALOG_URL,
  OlfactoryFamily,
  resolveProductCatalogTarget,
} from '../domain/catalog';
import {
  formatVolumePriceLabel,
  normalizeSearchableText,
} from '../domain/realCatalog';
import { DrawerSection } from './TopBar';
import { PerfumeImage } from './PerfumeImage';

interface AtelierDrawerProps {
  section: DrawerSection;
  catalogProducts: CatalogProduct[];
  catalogLoading: boolean;
  catalogError: string | null;
  onClose: () => void;
  onOpenProduct: (product: CatalogProduct) => void;
  onSendPromptToAB: (prompt: string) => void;
}

const FAMILY_FILTER_OPTIONS: { id: 'todos' | OlfactoryFamily; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'citrico', label: 'Cítrico' },
  { id: 'floral', label: 'Floral' },
  { id: 'aromatico', label: 'Aromático' },
  { id: 'amadeirado', label: 'Amadeirado' },
  { id: 'oriental', label: 'Oriental' },
];

const GENDER_FILTER_OPTIONS: { id: 'todos' | GenderProfile; label: string }[] = [
  { id: 'todos', label: 'Todos os gêneros' },
  { id: 'feminino', label: 'Feminino' },
  { id: 'masculino', label: 'Masculino' },
  { id: 'compartilhavel', label: 'Unissex' },
];

export function AtelierDrawer({
  section,
  catalogProducts,
  catalogLoading,
  catalogError,
  onClose,
  onOpenProduct,
  onSendPromptToAB,
}: AtelierDrawerProps) {
  const [familyFilter, setFamilyFilter] = useState<'todos' | OlfactoryFamily>('todos');
  const [genderFilter, setGenderFilter] = useState<'todos' | GenderProfile>('todos');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!section) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [section, onClose]);

  const availableProducts = useMemo(
    () =>
      catalogProducts.filter(
        (item) => !item.isDemo && (!item.availabilityStatus || item.availabilityStatus === 'disponivel')
      ),
    [catalogProducts]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeSearchableText(searchQuery);
    return availableProducts.filter((item) => {
      if (familyFilter !== 'todos' && item.family !== familyFilter) return false;
      if (genderFilter !== 'todos' && item.genderProfile !== genderFilter) return false;
      if (q) {
        const hay = normalizeSearchableText(
          `${item.code ?? ''} ${item.name} ${item.referenceBrand ?? ''} ${item.familyLabel} ${item.notesText ?? ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [availableProducts, familyFilter, genderFilter, searchQuery]);

  if (!section) return null;

  const titles: Record<Exclude<DrawerSection, null>, { heading: string; subtitle: string }> = {
    catalog: {
      heading: 'Catálogo Artesanal Blumenau',
      subtitle:
        'Perfumes disponíveis consultados em tempo real (somente leitura) a partir do catálogo oficial.',
    },
    families: {
      heading: 'Guia de Famílias Olfativas',
      subtitle:
        'Referência geral de perfumaria para ajudar você a contar ao AB quais sensações mais combinam com seu gosto.',
    },
    about: {
      heading: 'Artesanal Blumenau',
      subtitle: 'Consultor virtual AB conectado ao catálogo oficial de perfumes.',
    },
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="atelier-drawer-title"
      className="fixed inset-0 z-40 flex justify-end bg-[#1F2421]/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF9F6] h-full border-l border-[#E5E1D8] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 bg-white border-b border-[#EFECE5] flex items-start justify-between gap-4">
          <div>
            <h2
              id="atelier-drawer-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2421]"
            >
              {titles[section].heading}
            </h2>
            <p className="text-xs text-[#5C6660] mt-1 leading-relaxed">
              {titles[section].subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel lateral"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#525C56] hover:text-[#1F2421] hover:bg-[#F3F0E8] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto atelier-scroll p-6">
          {section === 'catalog' && (
            <div className="space-y-4">
              {/* Search & Direct Store Link */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[#6B746E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <label htmlFor="drawer-catalog-search" className="sr-only">
                    Buscar perfume por nome, marca de referência, código ou notas
                  </label>
                  <input
                    id="drawer-catalog-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nome, marca, código ou notas..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-[#D8D3C8] text-xs text-[#1F2421] placeholder:text-[#7D8680] focus:outline-none focus:border-[#234736]"
                  />
                </div>
                <a
                  href={OFFICIAL_CATALOG_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-xs font-medium whitespace-nowrap transition-colors"
                >
                  <span>Abrir catálogo</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>

              {/* Gender filters */}
              <div
                role="group"
                aria-label="Filtrar catálogo por gênero"
                className="flex flex-wrap gap-1.5"
              >
                {GENDER_FILTER_OPTIONS.map((opt) => {
                  const active = genderFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGenderFilter(opt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#234736] border-[#234736] text-white'
                          : 'bg-white border-[#DDD8CD] text-[#37413B] hover:bg-[#EFECE5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Family filters */}
              <div
                role="group"
                aria-label="Filtrar catálogo por família olfativa"
                className="flex flex-wrap gap-1.5 p-1 bg-[#EFECE5] rounded-xl"
              >
                {FAMILY_FILTER_OPTIONS.map((opt) => {
                  const active = familyFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFamilyFilter(opt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] ${
                        active
                          ? 'bg-[#234736] text-white shadow-xs'
                          : 'text-[#37413B] hover:text-[#1F2421] hover:bg-white/75'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-[#6B746E] tabular-nums">
                {catalogLoading
                  ? 'Carregando catálogo atualizado...'
                  : `${filteredItems.length} perfume${filteredItems.length === 1 ? '' : 's'} disponível${filteredItems.length === 1 ? '' : 'is'}`}
              </p>

              {catalogError && filteredItems.length === 0 ? (
                <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 text-xs text-[#525C56]">
                  {catalogError}
                </div>
              ) : filteredItems.length === 0 && !catalogLoading ? (
                <div className="bg-white border border-[#E5E1D8] rounded-xl p-5 text-xs text-[#525C56]">
                  Nenhum perfume encontrado com esses filtros. Experimente limpar a busca ou conversar diretamente com o AB.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {filteredItems.slice(0, 40).map((item) => {
                    const priceText = formatVolumePriceLabel(item.volumes?.[0]);
                    const target = resolveProductCatalogTarget(
                      item,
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
                            onOpenProduct(item);
                          },
                        };

                    return (
                      <article
                        key={item.id}
                        className="bg-white border border-[#E5E1D8] rounded-xl overflow-hidden flex flex-col transition-colors hover:border-[#234736]/45"
                      >
                        <a
                          {...linkProps}
                          aria-label={`Abrir catálogo da Artesanal Blumenau para ver ${item.name}`}
                          className="group block aspect-[16/10] bg-white overflow-hidden relative cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#234736]"
                        >
                          <PerfumeImage
                            perfume={item}
                            loading="lazy"
                            className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                          <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1F2421]/80 text-white text-[11px] font-medium backdrop-blur-[2px] transition-colors group-hover:bg-[#234736]">
                            <span>Ver no catálogo</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </span>
                        </a>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3 border-t border-[#F2EFE8]">
                          <div>
                            <p className="text-[11px] font-medium text-[#6B746E]">
                              <span className="font-semibold text-[#234736]">{item.code}</span> ·{' '}
                              {item.genderLabel} · {item.familyLabel}
                            </p>
                            <div className="mt-1 flex items-baseline justify-between gap-2">
                              <h3 className="font-display text-lg font-semibold text-[#1F2421] leading-snug">
                                <a
                                  {...linkProps}
                                  className="inline-flex items-baseline gap-1 hover:text-[#234736] hover:underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736] rounded-xs"
                                >
                                  <span>{item.name}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#234736]" aria-hidden="true" />
                                </a>
                              </h3>
                              <span className="text-xs font-semibold text-[#234736] tabular-nums shrink-0">
                                {priceText}
                              </span>
                            </div>
                            {item.referenceBrand && (
                              <p className="text-[11px] text-[#6B746E] mt-0.5">
                                Ref. {item.referenceBrand}
                              </p>
                            )}
                          </div>

                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                onSendPromptToAB(
                                  `Me conte mais sobre o perfume ${item.name} (${item.code}).`
                                );
                                onClose();
                              }}
                              className="w-full py-2 px-2.5 text-xs font-medium rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] hover:bg-[#EFECE5] text-[#1F2421] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Perguntar ao AB
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {filteredItems.length > 40 && (
                <p className="text-xs text-[#6B746E] text-center pt-1">
                  Exibindo os 40 primeiros resultados. Use a busca acima ou abra o catálogo completo para ver todos os {filteredItems.length} perfumes.
                </p>
              )}
            </div>
          )}

          {section === 'families' && (
            <div className="space-y-4">
              {OLFACTORY_FAMILIES.map((fam) => (
                <article
                  key={fam.id}
                  className="bg-white border border-[#E5E1D8] rounded-xl p-5 space-y-2.5"
                >
                  <h3 className="font-display text-xl font-semibold text-[#1F2421]">
                    {fam.name}
                  </h3>
                  <p className="text-sm text-[#37413B] leading-relaxed">
                    {fam.character}
                  </p>
                  <p className="text-xs text-[#5C6660]">
                    <span className="font-semibold text-[#1F2421]">Sensação predominante:</span>{' '}
                    {fam.typicalFeel}
                  </p>
                  <p className="text-xs text-[#5C6660]">
                    <span className="font-semibold text-[#1F2421]">Costuma combinar com:</span>{' '}
                    {fam.idealFor}
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSendPromptToAB(fam.samplePrompt);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#234736] hover:text-[#1A3629] cursor-pointer"
                    >
                      <span>Explorar esta família com o AB</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {section === 'about' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold text-[#1F2421]">
                  Consultoria acolhedora conectada ao catálogo da Artesanal Blumenau
                </h3>
                <p className="text-sm text-[#37413B] leading-relaxed">
                  O consultor virtual AB leva a conversa atenciosa de um vendedor experiente de perfumaria para o ambiente digital da Artesanal Blumenau — ouvindo ocasiões, estilo pessoal e referências olfativas de cada visitante.
                </p>
                <p className="text-sm text-[#37413B] leading-relaxed">
                  As recomendações consultam em modo somente leitura o catálogo real da loja, exibindo apenas perfumes disponíveis e respeitando os preços, volumes, notas e status cadastrados.
                </p>

                <dl className="pt-4 border-t border-[#EFECE5] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <dt className="text-[#6B746E]">Catálogo</dt>
                    <dd className="font-semibold text-[#1F2421] mt-0.5">
                      Integrado (somente leitura)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B746E]">Perfumes disponíveis</dt>
                    <dd className="font-semibold text-[#1F2421] mt-0.5 tabular-nums">
                      {availableProducts.length > 0 ? `${availableProducts.length} fragrâncias` : 'Consultando catálogo'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B746E]">Atendimento humano</dt>
                    <dd className="font-semibold text-[#1F2421] mt-0.5">
                      Disponível via WhatsApp no botão AB
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B746E]">Marca</dt>
                    <dd className="font-semibold text-[#1F2421] mt-0.5">
                      Artesanal Blumenau
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={() => {
                  onSendPromptToAB('Quero ajuda para descobrir meu próximo perfume');
                  onClose();
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white text-sm font-medium transition-colors cursor-pointer"
              >
                Começar minha consultoria com o AB
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
