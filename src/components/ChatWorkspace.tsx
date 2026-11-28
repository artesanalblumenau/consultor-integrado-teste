import { Info, Send } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { CatalogProduct } from '../domain/catalog';
import { ChatMessage, MascotMood } from '../domain/consultantEngine';
import { PerfumeCard } from './PerfumeCard';

function renderChatMessageText(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>;
    }
    return <span key={index}>{part}</span>;
  });
}

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  isTyping: boolean;
  mood: MascotMood;
  cooldownSeconds?: number;
  onSendMessage: (text: string) => void;
  onOpenProduct: (perfume: CatalogProduct) => void;
}

export function ChatWorkspace({
  messages,
  isTyping,
  mood,
  cooldownSeconds = 0,
  onSendMessage,
  onOpenProduct,
}: ChatWorkspaceProps) {
  const [draft, setDraft] = useState('');
  const [selectedRecommendationIds, setSelectedRecommendationIds] = useState<Record<string, string[]>>({});
  const [revealedRecommendationIds, setRevealedRecommendationIds] = useState<Record<string, string[]>>({});
  const messageListRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasMountedRef = useRef(false);

  const scrollMessagesToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const listEl = messageListRef.current;
    if (!listEl) return;
    const safeBehavior: ScrollBehavior =
      behavior === 'auto' || behavior === 'instant' || behavior === 'smooth'
        ? behavior
        : 'smooth';
    listEl.scrollTo({
      top: listEl.scrollHeight,
      behavior: safeBehavior,
    });
  };

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      scrollMessagesToBottom('auto');
      return;
    }
    scrollMessagesToBottom('smooth');
  }, [messages, isTyping]);

  useEffect(() => {
    if (messages.length === 1) {
      setDraft('');
      // Focus automatically on desktop/laptop, including narrow browser windows.
      // Avoid opening the virtual keyboard automatically on touch-first devices.
      if (!window.matchMedia('(pointer: coarse)').matches) {
        window.setTimeout(() => {
          inputRef.current?.focus({ preventScroll: true });
        }, 80);
      }
    }
  }, [messages.length]);

  useEffect(() => {
    const focusInput = () => {
      if (window.matchMedia('(pointer: coarse)').matches) return;
      window.focus();
      inputRef.current?.focus({ preventScroll: true });
      window.requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      [80, 220, 450].forEach((delay) => window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), delay));
    };
    const focusComposer = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'AB_FOCUS_CHAT_INPUT') return;
      focusInput();
    };
    window.addEventListener('message', focusComposer);
    window.addEventListener('AB_FOCUS_CHAT_INPUT', focusInput);
    return () => {
      window.removeEventListener('message', focusComposer);
      window.removeEventListener('AB_FOCUS_CHAT_INPUT', focusInput);
    };
  }, []);

  useEffect(() => {
    // Focus after the embedded app has completed its first render.
    // Multiple short attempts cover slower iframe/React startup on desktop.
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const attempts = [120, 350, 700].map((delay) =>
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), delay)
    );
    return () => attempts.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const isInCooldown = cooldownSeconds > 0;

  const toggleRecommendationSelection = (messageId: string, productId: string) => {
    setSelectedRecommendationIds((previous) => {
      const current = previous[messageId] ?? [];
      const next = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId];
      return { ...previous, [messageId]: next };
    });
  };

  const revealSelectedRecommendations = (messageId: string) => {
    const selected = selectedRecommendationIds[messageId] ?? [];
    if (selected.length === 0) return;
    setRevealedRecommendationIds((previous) => ({
      ...previous,
      [messageId]: selected,
    }));
  };

  const returnToRecommendationSelection = (messageId: string) => {
    setRevealedRecommendationIds((previous) => ({
      ...previous,
      [messageId]: [],
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isTyping || isInCooldown) return;
    setDraft('');
    onSendMessage(cleaned);
    inputRef.current?.focus();
  };

  const handleInputFocus = () => {
    // Keep latest message visible above mobile virtual keyboard
    window.setTimeout(() => {
      scrollMessagesToBottom();
    }, 180);
  };

  return (
    <section
      aria-label="Janela de conversa com o consultor AB"
      className="bg-white border-0 sm:border sm:border-[#E5E1D8] rounded-none sm:rounded-2xl flex flex-col h-full min-h-0 overflow-hidden"
    >
      {/* Compact Desktop Conversation Sub-Header (mobile uses the unified top bar to maximize reading height) */}
      <div className="hidden sm:flex shrink-0 px-5 py-3 border-b border-[#EFECE5] items-center justify-between gap-3 bg-[#FCFBF8]">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold text-[#1F2421] leading-tight">
            Consultoria Olfativa com AB
          </h2>
          <p className="text-[11px] text-[#5C6660] mt-0.5 truncate">
            Atendimento personalizado · Perfumaria artesanal de Blumenau
          </p>
        </div>

        <span className="text-xs text-[#6B746E] whitespace-nowrap shrink-0">
          {mood === 'thinking' ? 'Respondendo...' : 'Atendimento imediato'}
        </span>
      </div>

      {/* Independently Scrollable Message Stream */}
      <div
        ref={messageListRef}
        data-testid="chat-message-list"
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain atelier-scroll px-3.5 sm:px-5 py-4 sm:py-5 space-y-4 sm:space-y-5"
      >
        {messages.map((message) => {
          const isAB = message.sender === 'ab';
          const recommendations = isAB ? (message.recommendations ?? []).slice(0, 3) : [];
          const selectedIds = selectedRecommendationIds[message.id] ?? [];
          const revealedIds = revealedRecommendationIds[message.id] ?? [];
          const selectedProducts = recommendations.filter((product) => selectedIds.includes(product.id));
          const revealedProducts = recommendations.filter((product) => revealedIds.includes(product.id));

          return (
            <div
              key={message.id}
              data-testid={isAB ? 'ab-message' : 'visitor-message'}
              className={`flex flex-col ${isAB ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`flex items-baseline gap-2 mb-1 text-[11px] text-[#6B746E] ${
                  isAB ? 'pl-1' : 'pr-1'
                }`}
              >
                <span className="font-semibold text-[#37413B]">
                  {isAB ? 'AB · Consultor' : 'Você'}
                </span>
                <span aria-hidden="true">·</span>
                <time className="tabular-nums">{message.timestamp}</time>
              </div>

              <div
                className={`max-w-[94%] sm:max-w-[84%] rounded-2xl px-3.5 sm:px-4 py-3 text-[15px] sm:text-sm leading-relaxed whitespace-pre-line ${
                  isAB
                    ? 'bg-[#F8F6F1] text-[#1F2421] border border-[#EAE6DD]'
                    : 'bg-[#234736] text-white'
                }`}
              >
                {renderChatMessageText(message.text)}
                {isAB && message.whatsappCta && (
                  <div className="mt-3 pt-2.5 border-t border-[#E5E1D8]">
                    <a
                      href={message.whatsappCta.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="inline-whatsapp-cta"
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1E7E45] hover:bg-[#176437] active:bg-[#13522D] text-white text-xs sm:text-[13px] font-medium transition-colors shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E7E45]"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="w-4 h-4 fill-current shrink-0"
                        aria-hidden="true"
                      >
                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm5.82 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-2.99 0-1.42.74-2.12 1.01-2.41.26-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.51-.1.2-.15.32-.29.49-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.1.98 2.02 1.28 2.31 1.43.29.14.46.12.63-.07.17-.2.72-.84.91-1.13.2-.29.39-.24.66-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38Z" />
                      </svg>
                      <span>{message.whatsappCta.label}</span>
                    </a>
                  </div>
                )}
              </div>

              {/* Recommendation selection: no product photo/details until the visitor chooses. */}
              {isAB && recommendations.length > 0 && (
                <section
                  data-testid="recommendation-selection"
                  className="mt-2.5 w-full max-w-3xl rounded-xl border border-[#E5E1D8] bg-[#FCFBF8] p-3 sm:p-3.5 space-y-3"
                  aria-label="Selecionar perfumes recomendados"
                >
                  {revealedProducts.length === 0 ? (
                    <>
                      <div>
                        <p className="text-sm font-semibold text-[#23322A]">
                          Escolha as opções que deseja conhecer
                        </p>
                        <p className="text-[11px] text-[#6B746E] mt-0.5">
                          Marque uma ou mais opções. As fichas e imagens aparecem somente depois da seleção.
                        </p>
                      </div>

                      <div className="space-y-2">
                        {recommendations.map((perfume, idx) => {
                          const checked = selectedIds.includes(perfume.id);
                          return (
                            <label
                              key={perfume.id}
                              data-testid="recommendation-option"
                              className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#234736] bg-[#234736]/[0.055] ring-1 ring-[#234736]/10'
                                  : 'border-[#E5E1D8] bg-white hover:border-[#AAB9AF]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRecommendationSelection(message.id, perfume.id)}
                                className="mt-1 h-4 w-4 shrink-0 accent-[#234736] cursor-pointer"
                                aria-label={`Selecionar ${perfume.code ?? perfume.id}`}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-3">
                                  <span className="text-sm font-semibold text-[#1F2421]">
                                    {perfume.code ?? perfume.id}
                                  </span>
                                  <span className="text-[10px] text-[#6B746E] whitespace-nowrap">
                                    Opção {idx + 1}
                                  </span>
                                </span>
                                <span className="block text-xs text-[#525C56] mt-0.5">
                                  {perfume.genderLabel} · {perfume.familyLabel}
                                </span>
                                {message.recommendationReasons?.[perfume.id] && (
                                  <span className="block text-[11px] text-[#6B746E] leading-relaxed mt-1">
                                    {message.recommendationReasons[perfume.id]}
                                  </span>
                                )}
                                {perfume.availability && (
                                  <span className="block text-[10px] font-medium text-[#234736] mt-1">
                                    {perfume.availability}
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] text-[#6B746E]">
                          {selectedProducts.length === 0
                            ? 'Nenhuma opção selecionada'
                            : `${selectedProducts.length} opção(ões) selecionada(s)`}
                        </span>
                        <button
                          type="button"
                          data-testid="show-selected-recommendations"
                          disabled={selectedProducts.length === 0}
                          onClick={() => revealSelectedRecommendations(message.id)}
                          className="h-9 px-3.5 rounded-lg bg-[#234736] hover:bg-[#1A3629] disabled:bg-[#B8C2BC] disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Ver fichas selecionadas
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-[#23322A]">
                          Fichas das opções escolhidas
                        </p>
                        <button
                          type="button"
                          onClick={() => returnToRecommendationSelection(message.id)}
                          className="text-[11px] font-semibold text-[#234736] hover:underline underline-offset-2"
                        >
                          Alterar seleção
                        </button>
                      </div>
                      <div
                        data-testid="recommendation-grid"
                        className={`w-full grid gap-2.5 ${
                          revealedProducts.length > 1
                            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                            : 'grid-cols-1 sm:max-w-sm'
                        }`}
                      >
                        {revealedProducts.map((perfume, idx) => (
                          <PerfumeCard
                            key={perfume.id}
                            perfume={perfume}
                            reason={message.recommendationReasons?.[perfume.id]}
                            isTopMatch={idx === 0 && revealedProducts.length >= 2}
                            onOpenProduct={onOpenProduct}
                            onImageLoad={() => scrollMessagesToBottom('smooth')}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}
            </div>
          );
        })}

        {/* Discreet Typing Indicator */}
        {isTyping && (
          <div
            data-testid="ab-typing-indicator"
            className="flex flex-col items-start"
            role="status"
            aria-live="polite"
          >
            <span className="text-[11px] font-semibold text-[#37413B] mb-1 pl-1">
              AB · Consultor
            </span>
            <div className="inline-flex items-center gap-2.5 bg-[#F8F6F1] border border-[#EAE6DD] rounded-2xl px-4 py-3 text-xs text-[#5C6660]">
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#234736]/60 animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#234736]/60 animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#234736]/60 animate-bounce" />
              </span>
              <span>AB está respondendo...</span>
            </div>
          </div>
        )}
      </div>

      {/* Permanently Pinned Bottom Composer (16px input on mobile prevents iOS auto-zoom) */}
      <form
        data-testid="chat-composer"
        onSubmit={handleSubmit}
        className="shrink-0 px-3 sm:px-5 pt-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] sm:pt-3 sm:pb-2.5 border-t border-[#EFECE5] bg-[#FCFBF8]"
      >
        <div className="flex items-center gap-2">
          <label htmlFor="ab-chat-input" className="sr-only">
            Digite sua pergunta ou preferência para o consultor AB
          </label>
          <input
            ref={inputRef}
            id="ab-chat-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={handleInputFocus}
            placeholder="Escreva o que procura ou cite um perfume..."
            autoComplete="off"
            enterKeyHint="send"
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-white border border-[#D8D3C8] text-base sm:text-sm text-[#1F2421] placeholder:text-[#7D8680] focus:outline-none focus:border-[#234736] focus:ring-2 focus:ring-[#234736]/15 transition-colors"
          />
          <button
            type="submit"
            disabled={!draft.trim() || isTyping || isInCooldown}
            aria-label="Enviar mensagem para o consultor AB"
            className="h-11 px-4 sm:px-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#234736] hover:bg-[#1A3629] active:bg-[#142A20] disabled:bg-[#B8C2BC] disabled:text-white disabled:cursor-not-allowed text-white text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#234736]"
          >
            <span>{isInCooldown ? `Aguarde ${cooldownSeconds}s` : 'Enviar'}</span>
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {isInCooldown ? (
          <p
            data-testid="composer-cooldown-notice"
            role="status"
            aria-live="polite"
            className="mt-1.5 text-[11px] font-medium text-[#7C5A2B] px-1"
          >
            Limite temporário de solicitações atingido. Aguarde {cooldownSeconds}s para enviar novamente ou continue pelo botão do WhatsApp acima.
          </p>
        ) : (
          <p
            data-testid="composer-helper-text"
            className="hidden sm:block mt-1.5 text-[11px] text-[#6B746E] px-1"
          >
            Escreva com suas próprias palavras — conte a ocasião, o estilo que você gosta ou cite um perfume que já usa.
          </p>
        )}
        <div
          data-testid="ai-transparency-notice"
          className="mt-1.5 pt-1.5 border-t border-[#EFECE5]/80 px-0.5 sm:px-1 flex items-start gap-1.5 text-[10px] sm:text-[10.5px] leading-[1.38] text-[#767F79]"
        >
          <Info
            className="w-3 h-3 text-[#7D8680] shrink-0 mt-[2px]"
            aria-hidden="true"
          />
          <p className="min-w-0">
            Este atendimento é realizado por inteligência artificial. As sugestões são orientativas e podem variar conforme a percepção de cada pessoa.
          </p>
        </div>
      </form>
    </section>
  );
}
