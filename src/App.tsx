import { ArrowLeft, Maximize2, Minimize2, Move, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AtelierDrawer } from './components/AtelierDrawer';
import { CatalogProductPage } from './components/CatalogProductPage';
import { ChatWorkspace } from './components/ChatWorkspace';
import { ConsultantProductPanel } from './components/ConsultantProductPanel';
import { FloatingSupportWidget } from './components/FloatingSupportWidget';
import { MascotPanel } from './components/MascotPanel';
import { StorefrontStage } from './components/StorefrontStage';
import { DrawerSection, TopBar } from './components/TopBar';
import {
  CatalogProduct,
  OFFICIAL_MASCOT_AB_IMAGE,
  buildConsultantWhatsAppHref,
  buildConversationWhatsAppHref,
  getCatalogItemById,
  parseProductIdFromHash,
} from './domain/catalog';
import { useVisualViewportLock } from './hooks/useVisualViewport';
import {
  ChatMessage,
  ConsultationState,
  MascotMood,
  createInitialConsultationState,
  formatTimeLabel,
} from './domain/consultantEngine';
import {
  clearSavedConsultationState,
  loadSavedConsultationState,
  saveConsultationState,
} from './domain/consultationStorage';
import { buildChatHistoryFromMessages } from './domain/geminiConsultant';
import {
  ABDiagnosticEntry, appendABDiagnosticEntry, clearABDiagnosticEntries,
  downloadABDiagnosticReport, loadABDiagnosticEntries, loadABDiagnosticsEnabled,
  saveABDiagnosticsEnabled,
} from './domain/abDiagnostics';
import {
  ConsultantApiError,
  fetchRealCatalog,
  sendMessageToAB,
} from './services/consultantApi';

function clearProductHash() {
  if (typeof window === 'undefined') return;
  if (parseProductIdFromHash(window.location.hash)) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
}

export default function App() {
  const isEmbed = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('ab-embed') === '1';
  const [consultation, setConsultation] = useState<ConsultationState>(() =>
    loadSavedConsultationState()
  );
  const [isTyping, setIsTyping] = useState(false);
  const [cooldownUntilMs, setCooldownUntilMs] = useState<number | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [activeDrawer, setActiveDrawer] = useState<DrawerSection>(null);
  const [mobileMascotOpen, setMobileMascotOpen] = useState(false);
  const [diagnosticsEnabled, setDiagnosticsEnabled] = useState(() => loadABDiagnosticsEnabled());
  const [diagnosticEntries, setDiagnosticEntries] = useState<ABDiagnosticEntry[]>(() => loadABDiagnosticEntries());
  const [diagnosticsPanelOpen, setDiagnosticsPanelOpen] = useState(false);
  const recordDiagnostic = useCallback((stage: string, details: ABDiagnosticEntry['details']) => {
    if (!diagnosticsEnabled) return;
    const entry = appendABDiagnosticEntry(stage, details);
    if (entry) setDiagnosticEntries((previous) => [...previous, entry].slice(-300));
  }, [diagnosticsEnabled]);
  const handleToggleDiagnostics = () => {
    const next = !diagnosticsEnabled;
    setDiagnosticsEnabled(next);
    saveABDiagnosticsEnabled(next);
    if (next) {
      const entry = appendABDiagnosticEntry('diagnostics-enabled', { source: 'chat-header' });
      if (entry) setDiagnosticEntries((previous) => [...previous, entry].slice(-300));
    }
  };

  // Direct catalog product page state synced with URL hash (#catalogo-produto/<id>)
  const [activeProductId, setActiveProductId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseProductIdFromHash(window.location.hash) : null
  );

  // Real Artesanal Blumenau catalog loaded read-only from /api/catalog
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Floating widget & consultation overlay state
  const [launcherMenuOpen, setLauncherMenuOpen] = useState(false);
  const [consultantOpen, setConsultantOpen] = useState(isEmbed);
  const [consultantExpanded, setConsultantExpanded] = useState(false);
  const [consultantProduct, setConsultantProduct] = useState<CatalogProduct | null>(null);
  const restoreConsultantExpansionAfterProductRef = useRef(false);
  const [consultantOffset, setConsultantOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const mobileViewportStyle = useVisualViewportLock(consultantOpen);

  const requestControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const isInFlightRef = useRef(false);
  const cameFromConsultantRef = useRef(false);

  useEffect(() => {
    saveConsultationState(consultation);
  }, [consultation]);

  // When the storefront opens a selected product, keep this iframe mounted as
  // a compact floating chat. Only the in-chat product pane is dismissed; the
  // conversation, draft, history and scroll state stay in the existing workspace.
  useEffect(() => {
    if (!isEmbed || window.parent === window) return;

    const handleStorefrontProductOpen = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        !event.data ||
        event.data.type !== 'AB_CONSULTANT_FLOAT_ON_STORE'
      ) {
        return;
      }

      setConsultantProduct(null);
      setConsultantExpanded(false);
      restoreConsultantExpansionAfterProductRef.current = false;
      window.parent.postMessage(
        { type: 'AB_CONSULTANT_RESIZE', expanded: false },
        window.location.origin
      );

      // Desktop keeps the composer focused in its floating panel. On mobile
      // the chat is hidden behind the product page, so do not summon the keyboard.
      if (!window.matchMedia('(max-width: 640px)').matches) {
        [80, 220, 450].forEach((delay) => {
          window.setTimeout(() => {
            window.dispatchEvent(new Event('AB_FOCUS_CHAT_INPUT'));
          }, delay);
        });
      }
    };

    window.addEventListener('message', handleStorefrontProductOpen);
    return () => window.removeEventListener('message', handleStorefrontProductOpen);
  }, [isEmbed]);

  useEffect(() => {
    if (!cooldownUntilMs) {
      setCooldownSeconds(0);
      return;
    }

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
      setCooldownSeconds(remaining);
      if (remaining === 0) {
        setCooldownUntilMs(null);
      }
    };

    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 500);
    return () => window.clearInterval(intervalId);
  }, [cooldownUntilMs]);

  useEffect(() => {
    const controller = new AbortController();
    setCatalogLoading(true);
    fetchRealCatalog(controller.signal)
      .then((data) => {
        setCatalogProducts(data.products);
        setCatalogError(null);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setCatalogError(
          error instanceof ConsultantApiError
            ? error.message
            : 'Não foi possível carregar o catálogo atualizado da Artesanal Blumenau.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCatalogLoading(false);
        }
      });

    return () => {
      controller.abort();
      requestControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const nextProductId = parseProductIdFromHash(window.location.hash);
      setActiveProductId(nextProductId);
      if (!nextProductId && cameFromConsultantRef.current) {
        cameFromConsultantRef.current = false;
        setConsultantOpen(true);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleCloseConsultant = () => {
    saveConsultationState(consultation);
    setConsultantProduct(null);
    setConsultantOpen(false);
    if (isEmbed && window.parent !== window) {
      window.parent.postMessage({ type: 'AB_CONSULTANT_CLOSE' }, window.location.origin);
    }
  };

  useEffect(() => {
    if (!consultantOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !mobileMascotOpen && !activeDrawer) {
        saveConsultationState(consultation);
        handleCloseConsultant();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [consultantOpen, mobileMascotOpen, activeDrawer, consultation]);

  const computeMood = (): MascotMood => {
    if (isTyping) return 'thinking';
    if (consultation.step === 'recommended') return 'recommending';
    if (consultation.messages.length > 1) return 'listening';
    return 'welcoming';
  };

  const handleOpenConsultant = () => {
    setLauncherMenuOpen(false);
    setCartOpen(false);
    setConsultantOpen(true);
  };

  const handleOpenProduct = (product: CatalogProduct) => {
    // In the embedded consultant, a card click goes straight to the matching
    // product card in the storefront. The parent keeps this chat floating and
    // preserves its mounted iframe, conversation history and draft.
    if (isEmbed) {
      const code = product.code?.trim().toUpperCase();
      if (!code || product.isDemo || window.parent === window) return;

      window.parent.postMessage(
        { type: 'AB_OPEN_CATALOG_PRODUCT', code },
        window.location.origin
      );
      return;
    }

    cameFromConsultantRef.current = consultantOpen;
    setConsultantOpen(false);
    setActiveDrawer(null);
    setMobileMascotOpen(false);
    setLauncherMenuOpen(false);
    setCartOpen(false);
    setActiveProductId(product.id);

    const targetHash = `#catalogo-produto/${encodeURIComponent(product.id)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleCloseConsultantProduct = () => {
    setConsultantProduct(null);
    if (!restoreConsultantExpansionAfterProductRef.current) {
      setConsultantExpanded(false);
      if (isEmbed && window.parent !== window) {
        window.parent.postMessage(
          { type: 'AB_CONSULTANT_RESIZE', expanded: false },
          window.location.origin
        );
      }
    }
    window.dispatchEvent(new Event('AB_FOCUS_CHAT_INPUT'));
  };

  const handleReturnToConsultant = () => {
    cameFromConsultantRef.current = false;
    setActiveProductId(null);
    clearProductHash();
    setLauncherMenuOpen(false);
    setCartOpen(false);
    setConsultantOpen(true);
  };

  const handleReturnToStorefront = () => {
    cameFromConsultantRef.current = false;
    setActiveProductId(null);
    clearProductHash();
    setConsultantOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSendMessage = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned || isInFlightRef.current) return;
    if (cooldownUntilMs && Date.now() < cooldownUntilMs) return;

    if (!consultantOpen) {
      setConsultantOpen(true);
    }

    isInFlightRef.current = true;
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const currentSeq = ++requestSeqRef.current;

    const currentSnapshot = consultation;
    const diagnosticStartedAt = Date.now();
    recordDiagnostic('request-start', { requestSequence: currentSeq, historyTurns: currentSnapshot.messages.length, step: currentSnapshot.step });
    const nowTimestamp = formatTimeLabel();
    const visitorMsg: ChatMessage = {
      id: `visitor-${currentSnapshot.messages.length + 1}-${currentSeq}`,
      sender: 'visitor',
      text: cleaned,
      timestamp: nowTimestamp,
    };
    const conversationWithVisitor = [...currentSnapshot.messages, visitorMsg];

    setConsultation((prev) => {
      const next: ConsultationState = {
        ...prev,
        messages: [...prev.messages, visitorMsg],
      };
      saveConsultationState(next);
      return next;
    });
    setIsTyping(true);

    try {
      const apiResponse = await sendMessageToAB(
        {
          message: cleaned,
          history: buildChatHistoryFromMessages(currentSnapshot.messages),
          profile: currentSnapshot.profile,
          flow: currentSnapshot.flow,
          step: currentSnapshot.step,
          lastRecommendedIds: currentSnapshot.lastRecommendedIds,
          pendingQueryText: currentSnapshot.pendingQueryText,
        },
        controller.signal
      );

      if (currentSeq !== requestSeqRef.current) return;

      const frontendRecommendations = (() => {
        if (apiResponse.recommendations.length > 0) return apiResponse.recommendations;
        const mentionedCodes = new Set(
          (apiResponse.replyText.match(/\bAB[MFU]\d{2,4}\b/gi) ?? []).map((code) => code.toUpperCase())
        );
        if (mentionedCodes.size === 0) return undefined;
        const products = catalogProducts.filter((product) =>
          !product.isDemo && (
            mentionedCodes.has((product.code ?? product.id).trim().toUpperCase()) ||
            mentionedCodes.has(product.id.trim().toUpperCase())
          )
        );
        return products.length > 0 ? products.slice(0, 4) : undefined;
      })();
      recordDiagnostic('api-response', {
        elapsedMs: Date.now() - diagnosticStartedAt,
        model: apiResponse.model ?? 'not-reported',
        serverRecommendationCount: apiResponse.recommendations?.length ?? 0,
        serverProductCodes: (apiResponse.recommendations ?? []).map((product) => product.code ?? product.id),
        frontendRecommendationCount: frontendRecommendations?.length ?? 0,
        frontendProductCodes: (frontendRecommendations ?? []).map((product) => product.code ?? product.id),
        replyMentionsRecommendations: /separei \d+ opç(?:ão|ões)/i.test(apiResponse.replyText),
      });
      const abMsg: ChatMessage = {
        id: `ab-${currentSnapshot.messages.length + 2}-${currentSeq}`,
        sender: 'ab',
        text: apiResponse.replyText,
        timestamp: formatTimeLabel(),
        recommendations: frontendRecommendations,
        recommendationReasons:
          apiResponse.recommendations.length > 0 ? apiResponse.recommendationReasons : undefined,
        highlightedNotes:
          apiResponse.recommendations.length > 0 ? apiResponse.highlightedNotes : undefined,
        whatsappCta: apiResponse.showWhatsAppCta
          ? {
              href: buildConversationWhatsAppHref(
                apiResponse.profile,
                conversationWithVisitor
              ),
              label: 'Continuar pelo WhatsApp',
            }
          : undefined,
      };

      setConsultation((prev) => {
        const next: ConsultationState = {
          ...prev,
          flow: apiResponse.flow,
          step: apiResponse.step,
          profile: apiResponse.profile,
          lastRecommendedIds: apiResponse.lastRecommendedIds,
          pendingQueryText: apiResponse.pendingQueryText,
          messages: [...prev.messages, abMsg],
        };
        saveConsultationState(next);
        return next;
      });
      setIsTyping(false);
      isInFlightRef.current = false;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        recordDiagnostic('request-aborted', { elapsedMs: Date.now() - diagnosticStartedAt });
        isInFlightRef.current = false;
        return;
      }
      if (currentSeq !== requestSeqRef.current) return;

      const isApiError = error instanceof ConsultantApiError;
      recordDiagnostic('request-error', { elapsedMs: Date.now() - diagnosticStartedAt, errorType: isApiError ? 'ConsultantApiError' : (error instanceof Error ? error.name : 'UnknownError'), code: isApiError ? error.code : 'UNEXPECTED_ERROR', httpStatus: isApiError ? error.status : 0, retryAfterSeconds: isApiError ? error.retryAfterSeconds ?? null : null });
      if (isApiError && error.retryAfterSeconds && error.retryAfterSeconds > 0) {
        const clampedSeconds = Math.min(Math.max(Math.ceil(error.retryAfterSeconds), 5), 60);
        setCooldownUntilMs(Date.now() + clampedSeconds * 1000);
      }

      const friendlyText = isApiError
        ? error.message
        : 'Desculpe, ocorreu uma falha técnica temporária no Consultor AB. Você pode tentar novamente em alguns instantes ou continuar seu atendimento pelo WhatsApp da Artesanal Blumenau.';

      const shouldShowWhatsAppCta = !isApiError || error.showWhatsAppCta !== false;

      const errorMsg: ChatMessage = {
        id: `ab-error-${currentSnapshot.messages.length + 2}-${currentSeq}`,
        sender: 'ab',
        text: friendlyText,
        timestamp: formatTimeLabel(),
        whatsappCta: shouldShowWhatsAppCta
          ? {
              href: buildConversationWhatsAppHref(
                currentSnapshot.profile,
                conversationWithVisitor
              ),
              label: 'Continuar pelo WhatsApp',
            }
          : undefined,
      };

      setConsultation((prev) => {
        const next: ConsultationState = {
          ...prev,
          messages: [...prev.messages, errorMsg],
        };
        saveConsultationState(next);
        return next;
      });
      setIsTyping(false);
      isInFlightRef.current = false;
    }
  };

  const handleResetConversation = () => {
    requestSeqRef.current += 1;
    requestControllerRef.current?.abort();
    requestControllerRef.current = null;
    isInFlightRef.current = false;
    setIsTyping(false);
    setCooldownUntilMs(null);
    setCooldownSeconds(0);
    clearSavedConsultationState();
    setConsultation(createInitialConsultationState());
  };

  const handleDiagnosticsRender = useCallback((summary: { messageId: string; cardCount: number; productCodes: string[] }) => {
    recordDiagnostic('chat-render', summary);
  }, [recordDiagnostic]);

  const mood = computeMood();
  const activeProduct = activeProductId
    ? catalogProducts.find(
        (item) =>
          item.id.toUpperCase() === activeProductId.toUpperCase() ||
          item.code?.toUpperCase() === activeProductId.toUpperCase()
      ) ??
      getCatalogItemById(activeProductId) ??
      null
    : null;

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8F6F1] text-[#1F2421]">
      {!isEmbed && (
        <TopBar
          activeDrawer={activeDrawer}
          onSelectSection={setActiveDrawer}
          onOpenConsultant={handleOpenConsultant}
        />
      )}

      {/* Direct Catalog Product Page OR Storefront Context */}
      {!isEmbed && (activeProduct ? (
        <CatalogProductPage
          product={activeProduct}
          hasActiveConversation={consultation.messages.length > 1}
          onReturnToConsultant={handleReturnToConsultant}
          onReturnToStorefront={handleReturnToStorefront}
        />
      ) : (
        <StorefrontStage
          catalogProducts={catalogProducts}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
          onOpenLauncherMenu={() => {
            setCartOpen(false);
            setLauncherMenuOpen(true);
          }}
          onOpenConsultant={handleOpenConsultant}
          onOpenCatalogDrawer={() => setActiveDrawer('catalog')}
          onOpenProduct={handleOpenProduct}
        />
      ))}

      {/* Floating Support Launcher (Official AB Mascot replacing WhatsApp button + Preserved Cart) */}
      {!isEmbed && <FloatingSupportWidget
        menuOpen={launcherMenuOpen}
        consultantOpen={consultantOpen}
        cartOpen={cartOpen}
        hasActiveConversation={consultation.messages.length > 1}
        onToggleMenu={() => {
          setCartOpen(false);
          setLauncherMenuOpen((open) => !open);
        }}
        onCloseMenu={() => setLauncherMenuOpen(false)}
        onOpenConsultant={handleOpenConsultant}
        onToggleCart={() => {
          setLauncherMenuOpen(false);
          setCartOpen((open) => !open);
        }}
        onCloseCart={() => setCartOpen(false)}
      />}

      {/* Responsive AB Consultant Window: centered ~85% height on desktop, full visible viewport on mobile */}
      {consultantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Atendimento automático Consultor AB"
          data-testid="ab-consultant-overlay"
          style={mobileViewportStyle}
          className={isEmbed ? `fixed z-[100000] ${consultantExpanded ? 'inset-0 w-full h-full' : 'right-4 bottom-24 sm:right-6 sm:bottom-24 w-[min(420px,calc(100vw-2rem))] h-[min(620px,calc(100dvh-8rem))]'} flex items-stretch justify-stretch overflow-hidden` : 'fixed inset-0 z-40 bg-[#1F2421]/55 flex items-center justify-center p-0 sm:p-5 lg:p-6 overflow-hidden'}
          onClick={handleCloseConsultant}
        >
          <div
            data-testid="ab-consultant-window"
            style={{ transform: `translate(${consultantOffset.x}px, ${consultantOffset.y}px)` }}
            className={`w-full h-full ${isEmbed ? 'rounded-2xl border border-[#E5E1D8] shadow-2xl' : consultantExpanded ? 'sm:max-w-[96vw] sm:h-[96dvh] sm:max-h-none sm:min-h-[540px] rounded-none sm:rounded-2xl border-0 sm:border shadow-2xl' : 'sm:max-w-[960px] lg:max-w-[1040px] sm:h-[85dvh] sm:max-h-[780px] sm:min-h-[540px] rounded-none sm:rounded-2xl border-0 sm:border shadow-2xl'} bg-[#F8F6F1] flex flex-col overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Always-Visible Header with Prominent "Voltar ao catálogo" & "Chamar no WhatsApp" */}
            <header
              data-testid="ab-consultant-header"
              className="bg-[#FAF9F6] border-b border-[#E5E1D8] shrink-0"
            >
              {/* Primary Navigation Bar */}
              <div className="px-3 sm:px-5 py-2 sm:py-0 sm:h-14 flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  {!isEmbed && <button
                    type="button"
                    data-testid="back-to-catalog-button"
                    onClick={handleCloseConsultant}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-10 sm:h-9 rounded-xl bg-[#234736] hover:bg-[#1A3629] active:bg-[#142A20] text-white text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Voltar ao catálogo</span>
                  </button>}

                  <div className="hidden xl:flex items-baseline gap-2 min-w-0 pl-2 border-l border-[#E5E1D8]">
                    <span className="font-display text-lg font-semibold text-[#1F2421] whitespace-nowrap">
                      Artesanal Blumenau
                    </span>
                    <span className="text-xs text-[#6B746E] truncate">
                      · Consultor AB
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button type="button" onClick={handleToggleDiagnostics} aria-pressed={diagnosticsEnabled} title="Ativar ou pausar o diagnóstico" className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl border text-[10px] sm:text-xs font-semibold whitespace-nowrap shrink-0 ${diagnosticsEnabled ? 'border-[#1E7E45] bg-[#EAF5EE] text-[#176437]' : 'border-[#D8D3C8] bg-white text-[#59645D]'}`}><span className={`w-2 h-2 rounded-full ${diagnosticsEnabled ? 'bg-[#1E7E45]' : 'bg-[#A0A8A2]'}`} />Diagnóstico {diagnosticsEnabled ? 'ON' : 'OFF'}</button>
                  <button type="button" onClick={() => setDiagnosticsPanelOpen((open) => !open)} className="hidden sm:inline-flex items-center px-2.5 h-9 rounded-xl border border-[#D8D3C8] bg-white text-[10px] sm:text-xs font-medium whitespace-nowrap shrink-0">Log ({diagnosticEntries.length})</button>
                  {/* Prominent Commercial WhatsApp Link (direct wa.me chat with official Artesanal Blumenau number) */}
                  <a
                    href={buildConsultantWhatsAppHref()}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="header-whatsapp-button"
                    aria-label="Chamar no WhatsApp da Artesanal Blumenau"
                    className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 h-10 sm:h-9 rounded-xl bg-[#1E7E45] hover:bg-[#176437] active:bg-[#13522D] text-white text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7E45]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="w-4 h-4 fill-current shrink-0"
                      aria-hidden="true"
                    >
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.51-.1.2-.15.32-.29.49-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.1.98 2.02 1.28 2.31 1.43.29.14.46.12.63-.07.17-.2.72-.84.91-1.13.2-.29.39-.24.66-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
                    </svg>
                    <span>{isEmbed ? 'WhatsApp' : 'Chamar no WhatsApp'}</span>
                  </a>

                  <button
                    type="button"
                    aria-label="Mover janela do chat"
                    title="Arraste para reposicionar o chat"
                    onPointerDown={(event) => {
                      event.currentTarget.setPointerCapture(event.pointerId);
                      dragStartRef.current = {
                        pointerId: event.pointerId,
                        x: event.clientX,
                        y: event.clientY,
                        offsetX: consultantOffset.x,
                        offsetY: consultantOffset.y,
                      };
                    }}
                    onPointerMove={(event) => {
                      const start = dragStartRef.current;
                      if (!start || start.pointerId !== event.pointerId) return;
                      const maxX = Math.max(0, (window.innerWidth - 320) / 2);
                      const maxY = Math.max(0, (window.innerHeight - 220) / 2);
                      if (isEmbed && window.parent !== window) {
                        window.parent.postMessage({ type: 'AB_CONSULTANT_MOVE', dx: event.movementX, dy: event.movementY }, window.location.origin);
                      } else {
                        setConsultantOffset({
                          x: Math.max(-maxX, Math.min(maxX, start.offsetX + event.clientX - start.x)),
                          y: Math.max(-maxY, Math.min(maxY, start.offsetY + event.clientY - start.y)),
                        });
                      }
                    }}
                    onPointerUp={() => {
                      dragStartRef.current = null;
                      // Após reposicionar a janela, devolve o foco ao campo de mensagem.
                      if (!window.matchMedia('(pointer: coarse)').matches) {
                        [80, 220, 450].forEach((delay) => window.setTimeout(() => {
                          window.dispatchEvent(new Event('AB_FOCUS_CHAT_INPUT'));
                        }, delay));
                      }
                    }}
                    onPointerCancel={() => { dragStartRef.current = null; }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8D3C8] bg-white hover:bg-[#EFECE5] text-[#1F2421] cursor-move touch-none shrink-0"
                  >
                    <Move className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextExpanded = !consultantExpanded;
                      setConsultantExpanded(nextExpanded);
                      setConsultantOffset({ x: 0, y: 0 });
                      if (isEmbed && window.parent !== window) {
                        window.parent.postMessage({ type: 'AB_CONSULTANT_RESIZE', expanded: nextExpanded }, window.location.origin);
                        if (!window.matchMedia('(pointer: coarse)').matches) {
                          [80, 220, 450].forEach((delay) => window.setTimeout(() => {
                            window.dispatchEvent(new Event('AB_FOCUS_CHAT_INPUT'));
                          }, delay));
                        }
                      }
                    }}
                    aria-label={consultantExpanded ? 'Reduzir tamanho do chat' : 'Ampliar tamanho do chat'}
                    aria-pressed={consultantExpanded}
                    title={consultantExpanded ? 'Reduzir chat' : 'Ampliar chat'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#D8D3C8] bg-white hover:bg-[#EFECE5] text-[#1F2421] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                  >
                    {consultantExpanded ? <Minimize2 className="w-4 h-4" aria-hidden="true" /> : <Maximize2 className="w-4 h-4" aria-hidden="true" />}
                  </button>

                  {/* Desktop/Tablet Mascote AB, Nova conversa & X */}
                  <button
                    type="button"
                    onClick={() => setMobileMascotOpen(true)}
                    aria-label="Ver mascote AB e caderno de consultoria"
                    className="hidden sm:inline-flex lg:hidden items-center gap-1.5 pl-1 pr-2.5 h-9 rounded-xl border border-[#D8D3C8] bg-white hover:bg-[#EFECE5] text-xs font-medium text-[#1F2421] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                  >
                    <span className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-[#EAE6DD] shrink-0 shadow-sm">
                      <img
                        src={OFFICIAL_MASCOT_AB_IMAGE}
                        alt="Mascote oficial AB"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-[50%_3%] scale-110"
                      />
                    </span>
                    <span className="whitespace-nowrap">Mascote AB</span>
                  </button>

                  {!isEmbed && <button
                    type="button"
                    onClick={handleResetConversation}
                    aria-label="Iniciar nova conversa com o Consultor AB"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-xl border border-[#D8D3C8] bg-white hover:bg-[#EFECE5] text-xs font-medium text-[#1F2421] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#234736] shrink-0" aria-hidden="true" />
                    <span>Nova conversa</span>
                  </button>}

                  <button
                    type="button"
                    onClick={handleCloseConsultant}
                    aria-label="Fechar chat do Consultor AB"
                    className="hidden sm:inline-flex h-10 px-3 rounded-xl items-center justify-center gap-1.5 bg-[#C83B35] hover:bg-[#A92D29] active:bg-[#922722] text-white text-xs font-bold tracking-wide shadow-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83B35]"
                  >
                    <X className="w-4 h-4" strokeWidth={2.8} />
                    <span>FECHAR CHAT</span>
                  </button>
                </div>
              </div>

              {/* Compact Mobile Secondary Strip: Mascote AB + Nova conversa + X */}
              <div className="sm:hidden px-2.5 py-1.5 bg-white border-t border-[#EFECE5] flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileMascotOpen(true)}
                  aria-label="Ver mascote AB e caderno de consultoria"
                  className="inline-flex min-w-0 items-center gap-1.5 pr-1 py-0.5 rounded-lg text-xs font-medium text-[#1F2421] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                >
                  <span className="w-9 h-9 rounded-xl overflow-hidden bg-white border border-[#EAE6DD] shrink-0 shadow-sm">
                    <img
                      src={OFFICIAL_MASCOT_AB_IMAGE}
                      alt="Mascote oficial AB"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_3%] scale-110"
                    />
                  </span>
                  <span className="font-display text-[13px] font-semibold text-[#1F2421] leading-none whitespace-nowrap">
                    Consultor AB
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={handleToggleDiagnostics} aria-pressed={diagnosticsEnabled} className={`inline-flex items-center gap-1 px-2 h-8 rounded-lg border text-[9px] font-semibold whitespace-nowrap ${diagnosticsEnabled ? 'border-[#1E7E45] bg-[#EAF5EE] text-[#176437]' : 'border-[#D8D3C8] bg-[#FAF9F6] text-[#59645D]'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${diagnosticsEnabled ? 'bg-[#1E7E45]' : 'bg-[#A0A8A2]'}`} />Diag {diagnosticsEnabled ? 'ON' : 'OFF'}
                  </button>
                  <button type="button" onClick={() => setDiagnosticsPanelOpen((open) => !open)} className="inline-flex items-center px-2 h-8 rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] text-[9px] font-medium whitespace-nowrap">Log ({diagnosticEntries.length})</button>
                  <button
                    type="button"
                    onClick={handleResetConversation}
                    aria-label="Iniciar nova conversa com o Consultor AB"
                    className="inline-flex items-center gap-1 px-1.5 h-8 rounded-lg border border-[#D8D3C8] bg-[#FAF9F6] active:bg-[#EFECE5] text-[10px] font-medium text-[#1F2421] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-[#234736]"
                  >
                    <RotateCcw className="w-3 h-3 text-[#234736] shrink-0" aria-hidden="true" />
                    <span>Nova conversa</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCloseConsultant}
                    aria-label="Fechar chat do Consultor AB"
                    className="h-8 px-2 rounded-lg inline-flex items-center justify-center bg-[#C83B35] active:bg-[#922722] text-white text-[9px] font-bold tracking-wide shadow-md whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C83B35]"
                  >
                    <span>FECHAR CHAT</span>
                  </button>
                </div>
              </div>
            </header>

            {diagnosticsPanelOpen && (
              <section aria-label="Relatório de diagnóstico integrado" className="border-t border-[#E5E1D8] bg-white px-3 sm:px-5 py-3 max-h-64 overflow-y-auto">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2"><div><h3 className="text-sm font-semibold text-[#1F2421]">Relatório de diagnóstico · Integrado</h3><p className="text-[11px] text-[#6B746E]">{diagnosticEntries.length} registros salvos neste navegador</p></div><div className="flex items-center gap-1.5"><button type="button" disabled={diagnosticEntries.length === 0} onClick={() => downloadABDiagnosticReport(diagnosticEntries)} className="px-3 py-2 rounded-lg bg-[#234736] text-white text-xs font-semibold disabled:opacity-40">Baixar log</button><button type="button" disabled={diagnosticEntries.length === 0} onClick={() => { clearABDiagnosticEntries(); setDiagnosticEntries([]); }} className="px-3 py-2 rounded-lg border border-[#D8D3C8] text-xs disabled:opacity-40">Limpar</button><button type="button" onClick={() => setDiagnosticsPanelOpen(false)} className="px-2 py-2 rounded-lg border border-[#D8D3C8] text-xs">Fechar</button></div></div>
                <div className="space-y-1.5">{diagnosticEntries.length === 0 ? <p className="text-xs text-[#6B746E]">Nenhum registro ainda. Ative o diagnóstico e envie uma pergunta.</p> : diagnosticEntries.slice(-8).reverse().map((entry) => <div key={entry.id} className="rounded-lg bg-[#F8F6F1] px-2.5 py-2 text-[11px]"><div className="flex justify-between gap-2"><strong>{entry.stage}</strong><time className="text-[#6B746E]">{new Date(entry.timestamp).toLocaleTimeString('pt-BR')}</time></div><p className="text-[#59645D] break-words">{JSON.stringify(entry.details)}</p></div>)}</div>
              </section>
            )}

            {/* 2-Column AB Consultation Studio (desktop) / Edge-to-Edge Stream (mobile) */}
            <div className={`flex-1 min-h-0 ${isEmbed ? (consultantProduct ? 'p-2 sm:p-3 grid-cols-1 md:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.92fr)] gap-2 sm:gap-3' : 'p-0 grid-cols-1') : 'sm:p-4 grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)] gap-0 sm:gap-4'} grid grid-rows-[minmax(0,1fr)] items-stretch overflow-hidden`}>
              {!isEmbed && <div className="hidden lg:flex lg:flex-col h-full min-h-0 overflow-hidden">
                <MascotPanel
                  mood={mood}
                  profile={consultation.profile}
                  onOpenCatalog={() => {
                    setConsultantOpen(false);
                    setActiveDrawer('catalog');
                  }}
                />
              </div>}

              <div className={`h-full min-h-0 min-w-0 flex flex-col overflow-hidden ${isEmbed ? 'col-span-1' : ''} ${isEmbed && consultantProduct ? 'hidden md:flex' : 'flex'}`}>
                <ChatWorkspace
                  messages={consultation.messages}
                  isTyping={isTyping}
                  mood={mood}
                  cooldownSeconds={cooldownSeconds}
                  onSendMessage={handleSendMessage}
                  onOpenProduct={handleOpenProduct}
                  isProductPanelOpen={isEmbed && Boolean(consultantProduct)}
                  diagnosticsEnabled={diagnosticsEnabled}
                  onDiagnosticsRender={handleDiagnosticsRender}
                />
              </div>

              {isEmbed && consultantProduct && (
                <div className="h-full min-h-0 min-w-0 overflow-hidden md:col-span-1">
                  <ConsultantProductPanel
                    product={consultantProduct}
                    onClose={handleCloseConsultantProduct}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Modal for AB Mascot Space & Consultation Profile */}
      {mobileMascotOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Apresentação do mascote AB e perfil da consultoria"
          className="lg:hidden fixed inset-0 z-50 bg-[#1F2421]/45 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMobileMascotOpen(false)}
        >
          <div
            className="bg-[#F8F6F1] w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-4 sm:p-5 border-t sm:border border-[#E5E1D8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-lg font-semibold text-[#1F2421]">
                Consultor AB · Ateliê
              </span>
              <button
                type="button"
                onClick={() => setMobileMascotOpen(false)}
                aria-label="Fechar painel do mascote AB"
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#525C56] hover:bg-[#EFECE5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <MascotPanel
              mood={mood}
              profile={consultation.profile}
              onOpenCatalog={() => {
                setMobileMascotOpen(false);
                setActiveDrawer('catalog');
              }}
            />
          </div>
        </div>
      )}

      {/* Slide-Over Atelier Drawer (Catalog, Olfactory Families, About Store) */}
      <AtelierDrawer
        section={activeDrawer}
        catalogProducts={catalogProducts}
        catalogLoading={catalogLoading}
        catalogError={catalogError}
        onClose={() => setActiveDrawer(null)}
        onOpenProduct={handleOpenProduct}
        onSendPromptToAB={handleSendMessage}
      />
    </div>
  );
}
