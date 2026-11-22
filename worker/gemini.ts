import { AB_RESPONSE_SCHEMA } from '../server/geminiService.ts';
import { GEMINI_FALLBACK_MODEL } from '../src/domain/geminiConsultant.ts';

const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export type GeminiRestCall = (
  model: string,
  systemInstruction: string,
  contents: unknown,
  timeoutMs: number,
  signal?: AbortSignal
) => Promise<string>;

/** Junta o cancelamento do cliente com o timeout da tentativa (sem depender de AbortSignal.any). */
function combineSignals(timeoutMs: number, requestSignal?: AbortSignal) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  if (requestSignal) {
    if (requestSignal.aborted) controller.abort();
    else requestSignal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    wasTimeout: () => timedOut && !requestSignal?.aborted,
    cleanup: () => {
      clearTimeout(timer);
      requestSignal?.removeEventListener('abort', onAbort);
    },
  };
}

/**
 * Chama o Gemini por REST. Os erros saem no mesmo formato que o resto do projeto já entende:
 * `status` = código HTTP e `message` = corpo do erro (onde o Google informa se a cota é "PerDay" ou por minuto).
 */
export function createGeminiRestCall(apiKey: string, fetchImpl: typeof fetch = fetch): GeminiRestCall {
  return async (model, systemInstruction, contents, timeoutMs, requestSignal) => {
    if (!apiKey) {
      throw Object.assign(new Error('API_KEY_MISSING: Gemini API key is not configured.'), {
        code: 'API_KEY_MISSING',
      });
    }
    if (requestSignal?.aborted) {
      const abortErr = new Error('Client request aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }

    const body = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: AB_RESPONSE_SCHEMA,
        ...(model === GEMINI_FALLBACK_MODEL ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}),
      },
    };

    const combined = combineSignals(timeoutMs, requestSignal);
    try {
      const response = await fetchImpl(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: combined.signal,
      });

      if (!response.ok) {
        const errorText = (await response.text().catch(() => '')).slice(0, 4000);
        throw Object.assign(new Error(errorText || `Gemini HTTP ${response.status}`), {
          status: response.status,
        });
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      return parts.map((part) => part.text ?? '').join('');
    } catch (error) {
      if (combined.wasTimeout()) {
        throw Object.assign(new Error(`Gemini model "${model}" timed out after ${timeoutMs}ms`), {
          name: 'TimeoutError',
          code: 'TIMEOUT',
        });
      }
      throw error;
    } finally {
      combined.cleanup();
    }
  };
}
