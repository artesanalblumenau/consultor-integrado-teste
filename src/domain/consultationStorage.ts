import {
  ChatMessage,
  ConsultationState,
  createEmptyProfile,
  createInitialConsultationState,
} from './consultantEngine';

export const CONSULTATION_SESSION_STORAGE_KEY = 'ab_consultation_session_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    // Strictly session-scoped: never uses localStorage or permanent storage
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Returns true only when the user has actually started a consultation
 * (at least one message beyond the initial greeting, recorded recommendations,
 * or captured profile preferences). Initial empty states are not stored so
 * "Nova conversa" and fresh sessions stay completely clean.
 */
export function hasPersistableConsultation(state: ConsultationState): boolean {
  if (state.messages.length > 1) return true;
  if (state.lastRecommendedIds.length > 0) return true;
  if (state.pendingQueryText) return true;
  const p = state.profile;
  return Boolean(
    p.goalLabel ||
      p.occasionLabel ||
      p.familyLabel ||
      p.intensityLabel ||
      p.recipientLabel ||
      p.referenceNote ||
      p.occasionTag ||
      p.preferredFamily ||
      p.preferredIntensity ||
      p.genderHint
  );
}

function sanitizeRestoredMessages(rawMessages: unknown): ChatMessage[] {
  if (!Array.isArray(rawMessages)) return [];
  const valid: ChatMessage[] = [];

  for (const entry of rawMessages) {
    if (!entry || typeof entry !== 'object') continue;
    const msg = entry as Partial<ChatMessage>;
    if (
      typeof msg.id !== 'string' ||
      !msg.id.trim() ||
      (msg.sender !== 'ab' && msg.sender !== 'visitor') ||
      typeof msg.text !== 'string' ||
      typeof msg.timestamp !== 'string'
    ) {
      continue;
    }

    const sanitized: ChatMessage = {
      id: msg.id,
      sender: msg.sender,
      text: msg.text,
      timestamp: msg.timestamp,
    };

    if (Array.isArray(msg.recommendations) && msg.recommendations.length > 0) {
      const validRecs = msg.recommendations.filter(
        (rec) =>
          rec &&
          typeof rec === 'object' &&
          typeof rec.id === 'string' &&
          typeof rec.name === 'string'
      );
      if (validRecs.length > 0) {
        sanitized.recommendations = validRecs;
      }
    }

    if (
      msg.recommendationReasons &&
      typeof msg.recommendationReasons === 'object' &&
      !Array.isArray(msg.recommendationReasons)
    ) {
      const cleanReasons: Record<string, string> = {};
      for (const [key, value] of Object.entries(msg.recommendationReasons)) {
        if (typeof key === 'string' && typeof value === 'string' && value.trim()) {
          cleanReasons[key] = value;
        }
      }
      if (Object.keys(cleanReasons).length > 0) {
        sanitized.recommendationReasons = cleanReasons;
      }
    }

    if (
      msg.whatsappCta &&
      typeof msg.whatsappCta === 'object' &&
      typeof msg.whatsappCta.href === 'string' &&
      /^https:\/\/wa\.me\/\d+/i.test(msg.whatsappCta.href) &&
      typeof msg.whatsappCta.label === 'string' &&
      msg.whatsappCta.label.trim().length > 0
    ) {
      sanitized.whatsappCta = {
        href: msg.whatsappCta.href,
        label: msg.whatsappCta.label.trim(),
      };
    }

    valid.push(sanitized);
  }

  return valid;
}

function collectRecommendedIds(
  storedIds: unknown,
  messages: ChatMessage[]
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const pushCode = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const cleaned = raw.trim().toUpperCase();
    if (!cleaned || seen.has(cleaned)) return;
    seen.add(cleaned);
    ordered.push(cleaned);
  };

  if (Array.isArray(storedIds)) {
    for (const id of storedIds) {
      pushCode(id);
    }
  }

  for (const msg of messages) {
    if (!msg.recommendations) continue;
    for (const rec of msg.recommendations) {
      if (rec.isDemo) continue;
      pushCode(rec.code ?? rec.id);
    }
  }

  return ordered.slice(0, 24);
}

export function loadSavedConsultationState(
  storage: StorageLike | null = getDefaultStorage()
): ConsultationState {
  if (!storage) {
    return createInitialConsultationState();
  }

  try {
    const raw = storage.getItem(CONSULTATION_SESSION_STORAGE_KEY);
    if (!raw) return createInitialConsultationState();

    const parsed = JSON.parse(raw) as Partial<ConsultationState>;
    const restoredMessages = sanitizeRestoredMessages(parsed?.messages);
    if (!parsed || restoredMessages.length === 0 || !parsed.profile) {
      return createInitialConsultationState();
    }

    const base = createInitialConsultationState();
    const restored: ConsultationState = {
      flow: parsed.flow ?? base.flow,
      step: parsed.step ?? base.step,
      profile: { ...createEmptyProfile(), ...parsed.profile },
      lastRecommendedIds: collectRecommendedIds(
        parsed.lastRecommendedIds,
        restoredMessages
      ),
      pendingCandidate: parsed.pendingCandidate ?? null,
      pendingCandidates: Array.isArray(parsed.pendingCandidates)
        ? parsed.pendingCandidates
        : [],
      pendingQueryText:
        typeof parsed.pendingQueryText === 'string' ? parsed.pendingQueryText : null,
      messages: restoredMessages,
    };

    return hasPersistableConsultation(restored)
      ? restored
      : createInitialConsultationState();
  } catch {
    return createInitialConsultationState();
  }
}

export function saveConsultationState(
  state: ConsultationState,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    if (!hasPersistableConsultation(state)) {
      storage.removeItem(CONSULTATION_SESSION_STORAGE_KEY);
      return;
    }

    const normalizedState: ConsultationState = {
      ...state,
      lastRecommendedIds: collectRecommendedIds(
        state.lastRecommendedIds,
        state.messages
      ),
    };
    storage.setItem(
      CONSULTATION_SESSION_STORAGE_KEY,
      JSON.stringify(normalizedState)
    );
  } catch {
    // Ignore quota or privacy-mode storage errors silently
  }
}

export function clearSavedConsultationState(
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(CONSULTATION_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors silently
  }
}
