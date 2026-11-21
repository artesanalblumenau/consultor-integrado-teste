import {
  ExternalLink,
  MessageCircle,
  MessageSquare,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import {
  OFFICIAL_MASCOT_AB_IMAGE,
  OFFICIAL_STORE_WHATSAPP_NUMBER,
  STORE_MENU_WHATSAPP_MESSAGE,
  buildStoreMenuWhatsAppHref,
} from '../domain/catalog';

interface FloatingSupportWidgetProps {
  menuOpen: boolean;
  consultantOpen: boolean;
  cartOpen: boolean;
  hasActiveConversation: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenConsultant: () => void;
  onToggleCart: () => void;
  onCloseCart: () => void;
}

export function buildWhatsAppHref(
  phoneDigits: string = OFFICIAL_STORE_WHATSAPP_NUMBER,
  message: string = STORE_MENU_WHATSAPP_MESSAGE
): string {
  const digits = phoneDigits.replace(/\D/g, '') || OFFICIAL_STORE_WHATSAPP_NUMBER;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function FloatingSupportWidget({
  menuOpen,
  consultantOpen,
  cartOpen,
  hasActiveConversation,
  onToggleMenu,
  onCloseMenu,
  onOpenConsultant,
  onToggleCart,
  onCloseCart,
}: FloatingSupportWidgetProps) {
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen && !cartOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMenu();
        onCloseCart();
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        widgetRef.current &&
        !widgetRef.current.contains(event.target as Node)
      ) {
        onCloseMenu();
        onCloseCart();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen, cartOpen, onCloseMenu, onCloseCart]);

  if (consultantOpen) {
    return null;
  }

  return (
    <div
      ref={widgetRef}
      className="fixed bottom-5 right-4 sm:right-6 z-40 flex flex-col items-end gap-3"
    >
      {/* Existing Floating Cart Panel (preserved untouched in role/behavior) */}
      {cartOpen && (
        <section
          role="dialog"
          aria-label="Carrinho de compras da loja"
          className="w-[300px] sm:w-[320px] max-w-[calc(100vw-2rem)] bg-white border border-[#E5E1D8] rounded-2xl shadow-xl overflow-hidden"
        >
          <div className="px-4 py-3.5 bg-[#FCFBF8] border-b border-[#EFECE5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#234736]" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold text-[#1F2421]">
                Carrinho
              </h2>
            </div>
            <button
              type="button"
              onClick={onCloseCart}
              aria-label="Fechar carrinho"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#525C56] hover:text-[#1F2421] hover:bg-[#EFECE5] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-5 text-center space-y-2">
            <p className="text-sm font-medium text-[#1F2421]">
              Seu carrinho está vazio
            </p>
            <p className="text-xs text-[#5C6660] leading-relaxed">
              O botão flutuante do carrinho da loja permanece preservado e independente do botão de atendimento do mascote AB.
            </p>
          </div>
        </section>
      )}

      {/* Small 2-Option Launcher Window Opened When Clicking the AB Mascot */}
      {menuOpen && (
        <section
          role="dialog"
          aria-labelledby="ab-launcher-title"
          data-testid="ab-launcher-popover"
          className="w-[312px] sm:w-[336px] max-w-[calc(100vw-2rem)] bg-white border border-[#E5E1D8] rounded-2xl shadow-xl overflow-hidden"
        >
          <div className="px-4 py-3.5 bg-[#FCFBF8] border-b border-[#EFECE5] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E1D8] flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={OFFICIAL_MASCOT_AB_IMAGE}
                  alt="Mascote oficial AB da Artesanal Blumenau"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_8%]"
                />
              </div>
              <div className="min-w-0">
                <h2
                  id="ab-launcher-title"
                  className="font-display text-lg font-semibold text-[#1F2421] leading-tight"
                >
                  Atendimento Artesanal Blumenau
                </h2>
                <p className="text-[11px] text-[#5C6660] truncate">
                  Escolha como deseja conversar
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCloseMenu}
              aria-label="Fechar janela de opções de atendimento"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#525C56] hover:text-[#1F2421] hover:bg-[#EFECE5] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 space-y-2.5">
            {/* Option 1: Consultor AB (opens existing automatic consultation) */}
            <button
              type="button"
              onClick={onOpenConsultant}
              className="w-full text-left p-3.5 rounded-xl bg-[#234736] hover:bg-[#1A3629] text-white transition-colors duration-150 flex items-start gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
            >
              <span className="w-9 h-9 rounded-lg bg-white/12 flex items-center justify-center shrink-0 mt-0.5">
                <MessageSquare className="w-4 h-4 text-white" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-snug">
                  Consultor AB
                </span>
                <span className="block text-xs text-white/85 mt-0.5 leading-relaxed">
                  {hasActiveConversation
                    ? 'Continuar sua consultoria automática de perfumes'
                    : 'Atendimento automático para descobrir o perfume ideal'}
                </span>
              </span>
            </button>

            {/* Option 2: WhatsApp (opens direct commercial chat with Artesanal Blumenau) */}
            <a
              href={buildStoreMenuWhatsAppHref()}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="floating-menu-whatsapp-button"
              onClick={onCloseMenu}
              className="w-full text-left p-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#EFECE5] border border-[#DCD6C9] text-[#1F2421] transition-colors duration-150 flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
            >
              <span className="flex items-start gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-[#234736]/10 flex items-center justify-center shrink-0 mt-0.5">
                  <MessageCircle className="w-4 h-4 text-[#234736]" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#1F2421] leading-snug">
                    WhatsApp
                  </span>
                  <span className="block text-xs text-[#525C56] mt-0.5 leading-relaxed">
                    Falar com nossa equipe pelo atendimento humano
                  </span>
                </span>
              </span>
              <ExternalLink
                className="w-3.5 h-3.5 text-[#6B746E] shrink-0 mt-1"
                aria-hidden="true"
              />
            </a>
          </div>
        </section>
      )}

      {/* Floating Action Stack: Preserved Store Cart + Official AB Mascot Button */}
      <div className="flex flex-col items-end gap-3">
        {/* Existing Floating Cart Button (maintained intact) */}
        <button
          type="button"
          onClick={onToggleCart}
          aria-label="Abrir carrinho flutuante da loja (0 itens)"
          aria-expanded={cartOpen}
          data-testid="floating-cart-button"
          className="relative w-13 h-13 rounded-full bg-white hover:bg-[#FAF9F6] text-[#1F2421] border border-[#D8D3C8] shadow-md flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
        >
          <ShoppingBag className="w-5 h-5 text-[#1F2421]" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#1F2421] text-white text-[11px] font-semibold tabular-nums flex items-center justify-center"
          >
            0
          </span>
        </button>

        {/* Floating Official AB Mascot Button (replaces the old WhatsApp floating button) */}
        <button
          type="button"
          onClick={onToggleMenu}
          aria-label={
            menuOpen
              ? 'Fechar opções de atendimento do mascote AB'
              : 'Abrir opções de atendimento com o mascote AB'
          }
          aria-expanded={menuOpen}
          data-testid="floating-ab-mascot-button"
          className="group relative flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-[#234736] hover:bg-[#1A3629] text-white shadow-lg border border-[#1A3629]/20 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
        >
          <span className="w-13 h-13 rounded-full bg-white border border-[#E5E1D8] flex items-center justify-center overflow-hidden shrink-0">
            <img
              src={OFFICIAL_MASCOT_AB_IMAGE}
              alt="Mascote oficial AB da Artesanal Blumenau"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[50%_8%]"
            />
          </span>
          <span className="text-left pr-0.5">
            <span className="block text-xs font-semibold leading-tight whitespace-nowrap">
              Atendimento AB
            </span>
            <span className="block text-[11px] text-white/80 leading-tight whitespace-nowrap mt-0.5">
              Consultor ou WhatsApp
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
