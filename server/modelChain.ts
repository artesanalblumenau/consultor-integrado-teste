import type { CircuitBreaker } from './circuitBreaker.ts';

/**
 * "Corrida" entre os modelos do Consultor AB.
 *
 * Antes: principal → (espera ele desistir, até 12 s) → reserva → (espera desistir) → Gemma.
 * Com muitos clientes os modelos ficam lentos e o tempo acabava antes de a Gemma ser chamada.
 *
 * Agora: o principal começa; se não respondeu em hedgeDelaysMs[0], o reserva entra junto;
 * se ninguém respondeu em hedgeDelaysMs[1], a Gemma entra junto. Um modelo que FALHA chama o
 * próximo na hora. A primeira resposta válida vence e as outras chamadas são canceladas.
 * Tudo respeita um limite total (deadlineMs), para o cliente nunca ficar esperando sem fim.
 */
export interface ChainTier {
  id: string;
  model: string;
  label?: string;
  timeoutMs: number;
  invoke: (
    model: string,
    systemInstruction: string,
    contents: unknown,
    timeoutMs: number,
    signal?: AbortSignal
  ) => Promise<string>;
  /** Texto extra no prompt só para este modelo (ex.: formato para a Gemma). */
  extraInstruction?: string;
}

export interface ChainOptions {
  /** Quando cada próximo modelo entra na corrida, contando do início (ms). */
  hedgeDelaysMs: number[];
  /** Tempo máximo total da corrida (ms). */
  deadlineMs: number;
  signal?: AbortSignal;
  breaker: Pick<CircuitBreaker, 'canTry' | 'recordSuccess' | 'openFor' | 'recordFailure'>;
  log?: (line: string) => void;
}

const isDailyQuota = (e: { status?: number; message?: string } | null | undefined) =>
  /PerDay|RequestsPerDay|daily quota/i.test(String(e?.message ?? ''));

function abortError(): Error {
  return Object.assign(new Error('Client request aborted'), { name: 'AbortError' });
}

export function runModelChain(
  allTiers: ChainTier[],
  systemInstruction: string,
  contents: unknown,
  options: ChainOptions
): Promise<{ output: string; tier: ChainTier }> {
  const { breaker, signal } = options;
  const log = options.log ?? ((line: string) => console.warn(line));
  const eligible = allTiers.filter((tier) => breaker.canTry(tier.id));
  const tiers = eligible.length ? eligible : allTiers;
  const startedAt = Date.now();

  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());

    const controllers: AbortController[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const errors: unknown[] = [];
    let nextIndex = 0;
    let inFlight = 0;
    let finished = false;
    let googleStopped = false; // cota diária do Google acabou: não gastar outro Gemini nesta pergunta

    const finish = (fn: () => void) => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
      signal?.removeEventListener('abort', onClientAbort);
      fn();
    };
    const onClientAbort = () => finish(() => reject(abortError()));
    signal?.addEventListener('abort', onClientAbort);

    const failAll = () => {
      const dailyQuota = errors.find((e) => isDailyQuota(e as { message?: string }));
      const nonQuota = errors.find((e) => {
        const err = e as { status?: number; message?: string };
        return !(err?.status === 429 || isDailyQuota(err));
      });
      // Cota diária acabou e nada respondeu: devolve a cota (vira a mensagem de cota esgotada).
      const chosen = dailyQuota && !nonQuota ? dailyQuota : nonQuota ?? errors[0] ?? new Error('Nenhum modelo da cadeia respondeu.');
      finish(() => reject(chosen));
    };

    const maybeAllFailed = () => {
      if (!finished && inFlight === 0 && nextIndex >= tiers.length) failAll();
    };

    const launchNext = () => {
      if (finished) return;
      while (nextIndex < tiers.length) {
        const tier = tiers[nextIndex++];
        if (googleStopped && tier.id !== 'edge') continue;
        const remaining = options.deadlineMs - (Date.now() - startedAt);
        if (remaining <= 0) break;
        run(tier, Math.min(tier.timeoutMs, remaining));
        return;
      }
      maybeAllFailed();
    };

    const run = (tier: ChainTier, timeoutMs: number) => {
      const controller = new AbortController();
      controllers.push(controller);
      inFlight += 1;
      const prompt = tier.extraInstruction ? `${systemInstruction}\n\n${tier.extraInstruction}` : systemInstruction;
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      tier
        .invoke(tier.model, prompt, contents, timeoutMs, controller.signal)
        .then((output) => {
          const parsed = JSON.parse(output);
          if (!parsed || typeof parsed !== 'object' || typeof parsed.replyText !== 'string') {
            throw Object.assign(new Error('Resposta JSON inválida do modelo.'), { status: 502 });
          }
          breaker.recordSuccess(tier.id);
          finish(() => resolve({ output, tier }));
        })
        .catch((error: unknown) => {
          if (finished) return; // perdeu a corrida ou foi cancelado: não conta como falha
          const e = (controller.signal.aborted && !(error as { status?: number })?.status
            ? Object.assign(new Error(`${tier.model} timed out after ${timeoutMs}ms`), { name: 'TimeoutError', code: 'TIMEOUT' })
            : error) as { status?: number; name?: string; message?: string };
          errors.push(e);
          log(
            `[chain] ${tier.id} (${tier.model}) falhou na tentativa 1: status=${e?.status ?? e?.name ?? 'desconhecido'} ` +
              String(e?.message ?? '').replace(/\s+/g, ' ').slice(0, 200)
          );
          const daily = isDailyQuota(e);
          if (daily) breaker.openFor(tier.id, 'daily_quota');
          else if (e?.status === 429) breaker.openFor(tier.id, 'rate_limit');
          else if (e?.status === 401 || e?.status === 403 || e?.status === 404) breaker.openFor(tier.id, 'config');
          else breaker.recordFailure(tier.id);
          if (daily && tier.id !== 'edge') googleStopped = true;
          // Falhou: o próximo entra na hora, sem esperar o tempo da corrida.
          launchNext();
        })
        .finally(() => {
          clearTimeout(timeout);
          inFlight -= 1;
          maybeAllFailed();
        });
    };

    // Limite total de tempo.
    timers.push(
      setTimeout(() => {
        if (finished) return;
        const timeoutErr = Object.assign(new Error(`Nenhum modelo respondeu em ${options.deadlineMs}ms`), {
          name: 'TimeoutError',
          code: 'TIMEOUT',
        });
        finish(() => reject(timeoutErr));
      }, options.deadlineMs)
    );
    // Entrada dos próximos modelos na corrida, se ninguém tiver respondido.
    options.hedgeDelaysMs.forEach((delay) => {
      timers.push(setTimeout(() => { if (inFlight > 0) launchNext(); }, delay));
    });

    launchNext();
  });
}
