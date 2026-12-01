import { WORKERS_AI_MODEL } from '../server/chainConfig.ts';
export interface AiBinding { run(model: string, inputs: unknown, options?: unknown): Promise<unknown>; }
export type WorkersAiCall = (model: string, systemInstruction: string, contents: unknown, timeoutMs: number, signal?: AbortSignal) => Promise<string>;
export const GEMMA_FORMAT_INSTRUCTION = `FORMATO DE SAÍDA OBRIGATÓRIO:
Responda SOMENTE com um único objeto JSON válido, sem markdown ou texto externo.
Campos: replyText, flow, step, awaitingPerfumeConfirmation, recommendedSlotIds (0 a 4 códigos disponíveis), recommendationReasons e profileUpdates.
Use somente códigos, nomes, volumes e preços presentes no catálogo. Não invente disponibilidade nem preço; se houver dúvida, encaminhe ao WhatsApp.`;
class WorkersAiError extends Error { status?: number; code?: string; }
function makeError(message: string, extras: { status?: number; code?: string; name?: string }): WorkersAiError {
  const error = new WorkersAiError(message);
  if (extras.status !== undefined) error.status = extras.status;
  if (extras.code) error.code = extras.code;
  if (extras.name) error.name = extras.name;
  return error;
}
export function contentsToMessages(systemInstruction: string, contents: Array<{ role: string; parts?: Array<{ text?: string }> }>): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [{ role: 'system', content: systemInstruction }];
  for (const turn of contents ?? []) {
    const content = (turn.parts ?? []).map(part => part.text ?? '').join('').trim();
    if (content) messages.push({ role: turn.role === 'model' ? 'assistant' : 'user', content });
  }
  return messages;
}
export function extractJsonObject(raw: string): string | null {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const candidates = [text];
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.push(fenced[1].trim());
  const first = text.indexOf('{'), last = text.lastIndexOf('}');
  if (first >= 0 && last > first) candidates.push(text.slice(first, last + 1));
  for (const candidate of candidates) try {
    const parsed = JSON.parse(candidate);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return JSON.stringify(parsed);
  } catch { /* tenta próximo formato */ }
  return null;
}
export function readAiText(result: unknown): string {
  if (typeof result === 'string') return result;
  const obj = result as { response?: unknown; result?: { response?: unknown }; choices?: Array<{ message?: { content?: unknown }; text?: unknown }> } | null;
  const direct = obj?.response ?? obj?.result?.response;
  if (typeof direct === 'string') return direct;
  if (direct && typeof direct === 'object') return JSON.stringify(direct);
  const choice = obj?.choices?.[0], content = choice?.message?.content ?? choice?.text;
  return typeof content === 'string' ? content : '';
}
export function createWorkersAiCall(ai: AiBinding): WorkersAiCall {
  return async (model, systemInstruction, contents, timeoutMs, requestSignal) => {
    if (requestSignal?.aborted) throw makeError('Client request aborted', { name: 'AbortError' });
    const messages = contentsToMessages(systemInstruction, contents as Array<{ role: string; parts?: Array<{ text?: string }> }>);
    let timer: ReturnType<typeof setTimeout> | undefined, onAbort: (() => void) | undefined;
    const guard = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(makeError(`Workers AI model "${model}" timed out after ${timeoutMs}ms`, { name: 'TimeoutError', code: 'TIMEOUT' })), timeoutMs);
      onAbort = () => reject(makeError('Client request aborted', { name: 'AbortError' }));
      requestSignal?.addEventListener('abort', onAbort, { once: true });
    });
    try {
      const result = await Promise.race([ai.run(model || WORKERS_AI_MODEL, { messages, max_completion_tokens: 2500, temperature: 0.3 }), guard]);
      const json = extractJsonObject(readAiText(result));
      if (!json) throw makeError('Workers AI não devolveu um JSON válido.', { status: 502, code: 'WORKERS_AI_INVALID_JSON' });
      return json;
    } catch (error) {
      const item = error as { name?: string; status?: number; message?: string };
      if (item?.name === 'TimeoutError' || item?.name === 'AbortError' || item?.status) throw error;
      const message = String(item?.message ?? error);
      if (/daily|neurons?|free allocation/i.test(message)) throw makeError(message.slice(0, 400), { status: 429, code: 'DAILY_QUOTA_EXHAUSTED' });
      throw makeError(message.slice(0, 400), { status: /429|rate|limit|quota|capacity|3040/i.test(message) ? 429 : 502, code: 'WORKERS_AI_ERROR' });
    } finally {
      if (timer) clearTimeout(timer);
      if (onAbort) requestSignal?.removeEventListener('abort', onAbort);
    }
  };
}