export type CircuitBreakerReason = 'daily_quota' | 'rate_limit' | 'config';

type BreakerState = {
  openedUntil: number;
  reason: CircuitBreakerReason | 'failure' | null;
  consecutiveFailures: number;
};

const COOLDOWN_MS: Record<CircuitBreakerReason, number> = {
  rate_limit: 30_000,
  daily_quota: 15 * 60_000,
  config: 10 * 60_000,
};

/**
 * Disjuntor em memória por instância do Worker.
 * Um degrau volta a ser elegível automaticamente quando o cooldown termina.
 */
export class CircuitBreaker {
  private readonly states = new Map<string, BreakerState>();

  canTry(id: string, now = Date.now()): boolean {
    const state = this.states.get(id);
    if (!state) return true;
    if (state.openedUntil <= now) {
      state.openedUntil = 0;
      state.reason = null;
      return true;
    }
    return false;
  }

  recordSuccess(id: string): void {
    this.states.delete(id);
  }

  openFor(id: string, reason: CircuitBreakerReason, now = Date.now()): void {
    this.states.set(id, {
      openedUntil: now + COOLDOWN_MS[reason],
      reason,
      consecutiveFailures: 0,
    });
  }

  recordFailure(id: string, now = Date.now()): void {
    const current = this.states.get(id);
    const consecutiveFailures = (current?.consecutiveFailures ?? 0) + 1;
    // Uma falha isolada (por exemplo, HTTP 400 específico da mensagem) não
    // deve retirar o modelo de circulação. Duas falhas genéricas consecutivas
    // aplicam uma pausa curta para evitar chamadas em sequência a um upstream instável.
    if (consecutiveFailures >= 2) {
      this.states.set(id, {
        openedUntil: now + 30_000,
        reason: 'failure',
        consecutiveFailures,
      });
      return;
    }
    this.states.set(id, {
      openedUntil: 0,
      reason: null,
      consecutiveFailures,
    });
  }

  reset(): void {
    this.states.clear();
  }

  snapshot(now = Date.now()): Record<string, {
    open: boolean;
    openedUntil: number;
    remainingMs: number;
    reason: BreakerState['reason'];
    consecutiveFailures: number;
  }> {
    const result: Record<string, {
      open: boolean;
      openedUntil: number;
      remainingMs: number;
      reason: BreakerState['reason'];
      consecutiveFailures: number;
    }> = {};
    for (const [id, state] of this.states) {
      result[id] = {
        open: state.openedUntil > now,
        openedUntil: state.openedUntil,
        remainingMs: Math.max(0, state.openedUntil - now),
        reason: state.reason,
        consecutiveFailures: state.consecutiveFailures,
      };
    }
    return result;
  }
}
