import { Menu, MessageSquare, X } from 'lucide-react';
import { useState } from 'react';

export type DrawerSection = 'catalog' | 'families' | 'about' | null;

interface TopBarProps {
  activeDrawer: DrawerSection;
  onSelectSection: (section: DrawerSection) => void;
  onOpenConsultant: () => void;
}

export function TopBar({
  activeDrawer,
  onSelectSection,
  onOpenConsultant,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { label: string; section: DrawerSection }[] = [
    { label: 'Vitrine', section: null },
    { label: 'Catálogo', section: 'catalog' },
    { label: 'Famílias', section: 'families' },
    { label: 'Sobre a loja', section: 'about' },
  ];

  const handleNavClick = (section: DrawerSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E1D8]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <a
          href="#vitrine"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick(null);
          }}
          className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#1F2421] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234736] rounded-sm"
        >
          Artesanal Blumenau
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525C56]"
        >
          {navItems.map((item) => {
            const isActive = activeDrawer === item.section;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.section)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234736] rounded-sm ${
                  isActive
                    ? 'text-[#1F2421] font-semibold'
                    : 'text-[#525C56] hover:text-[#1F2421]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#234736] transition-opacity duration-150 ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (plus mobile menu toggle on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenConsultant}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#234736] hover:bg-[#1A3629] active:bg-[#142A20] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Consultor AB</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#1F2421] hover:bg-[#EFECE5] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Navegação mobile"
          className="md:hidden border-t border-[#E5E1D8] bg-[#FAF9F6] px-4 py-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = activeDrawer === item.section;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.section)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EFECE5] text-[#1F2421] font-semibold'
                    : 'text-[#525C56] hover:bg-[#EFECE5]/60 hover:text-[#1F2421]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
