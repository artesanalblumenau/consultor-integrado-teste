/**
 * Notas aprovadas pelo dono na aba "Notas" da planilha Avaliacoes (script "Rotinas de Notas").
 * Só as APROVADAS no grupo "Mar" entram no "cheiro de mar" da busca por cheiro.
 * Falha, demora (3 s) ou resposta estranha → lista vazia: o consultor segue com as notas de mar que já conhece.
 * Guarda o resultado por 10 minutos (falha: 2 minutos).
 */
const OK_TTL_MS = 10 * 60_000;
const FAIL_TTL_MS = 2 * 60_000;
const TIMEOUT_MS = 3_000;

let cache: { url: string; until: number; notes: string[] } | null = null;
let pending: Promise<string[]> | null = null;

export function resetApprovedNotesCache(): void {
  cache = null;
  pending = null;
}

async function read(url: string): Promise<{ notes: string[]; ok: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('aba Notas demorou')), TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([fetch(url, { redirect: 'follow' }), timeout]);
    if (!res.ok) throw new Error(`aba Notas respondeu ${res.status}`);
    const data = (await Promise.race([res.json(), timeout])) as { grupos?: { mar?: unknown } };
    const mar = data?.grupos?.mar;
    if (!Array.isArray(mar)) throw new Error('aba Notas sem lista do grupo Mar');
    return { notes: mar.map((n) => String(n).trim()).filter(Boolean).slice(0, 500), ok: true };
  } catch (error) {
    console.warn('[notas] não deu para ler as notas aprovadas (segue com as de sempre):', error instanceof Error ? error.message : String(error));
    return { notes: [], ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function loadApprovedSeaNotes(url: string | undefined): Promise<string[]> {
  const target = url?.trim();
  if (!target) return [];
  if (cache && cache.url === target && Date.now() < cache.until) return cache.notes;
  if (!pending) {
    pending = read(target).then(({ notes, ok }) => {
      cache = { url: target, until: Date.now() + (ok ? OK_TTL_MS : FAIL_TTL_MS), notes };
      pending = null;
      return notes;
    });
  }
  return pending;
}
