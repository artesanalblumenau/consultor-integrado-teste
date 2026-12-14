import type { CadernoResposta } from '../server/caderno.ts';

/**
 * Planilha "Caderno de Perguntas AB" (Apps Script, CADERNO_URL no wrangler.jsonc). Luciano, 13/12/2026.
 * - loadCadernoRespostas: as respostas APROVADAS. Guarda por 10 minutos (falha: 2 minutos). Falha, demora (3 s)
 *   ou resposta estranha → lista vazia: o consultor segue normal.
 * - registrarNoCaderno: manda a pergunta que o consultor não soube responder. Nunca atrasa nem quebra o chat.
 */
const OK_TTL_MS = 10 * 60_000;
const FAIL_TTL_MS = 2 * 60_000;
const TIMEOUT_MS = 3_000;

let cache: { url: string; until: number; lista: CadernoResposta[] } | null = null;

export function resetCadernoCache(): void {
  cache = null;
}

function comPrazo<T>(promessa: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('caderno demorou')), ms);
  });
  return Promise.race([promessa, prazo]).finally(() => clearTimeout(timer));
}

export async function loadCadernoRespostas(url: string | undefined): Promise<CadernoResposta[]> {
  const alvo = url?.trim();
  if (!alvo) return [];
  if (cache && cache.url === alvo && Date.now() < cache.until) return cache.lista;
  let lista: CadernoResposta[] = [];
  let ok = false;
  try {
    const res = await comPrazo(fetch(alvo, { redirect: 'follow' }), TIMEOUT_MS);
    if (!res.ok) throw new Error(`caderno respondeu ${res.status}`);
    const data = (await comPrazo(res.json(), TIMEOUT_MS)) as { respostas?: unknown };
    if (!Array.isArray(data?.respostas)) throw new Error('caderno sem lista de respostas');
    lista = data.respostas
      .map((item) => {
        const i = (item ?? {}) as Record<string, unknown>;
        return { pergunta: String(i.pergunta ?? ''), palavras: String(i.palavras ?? ''), resposta: String(i.resposta ?? '') };
      })
      .filter((item) => item.resposta.trim())
      .slice(0, 300);
    ok = true;
  } catch (error) {
    console.warn('[caderno] não deu para ler as respostas aprovadas (segue normal):', error instanceof Error ? error.message : String(error));
  }
  cache = { url: alvo, until: Date.now() + (ok ? OK_TTL_MS : FAIL_TTL_MS), lista };
  return lista;
}

export async function registrarNoCaderno(
  url: string | undefined,
  item: { pergunta: string; resposta: string; tipo: string }
): Promise<void> {
  const alvo = url?.trim();
  if (!alvo || !item.pergunta.trim()) return;
  try {
    const endereco = new URL(alvo);
    endereco.searchParams.set('acao', 'registrar');
    endereco.searchParams.set('pergunta', item.pergunta);
    endereco.searchParams.set('resposta', item.resposta.slice(0, 300));
    endereco.searchParams.set('tipo', item.tipo);
    await comPrazo(fetch(endereco.toString(), { redirect: 'follow' }), 8_000);
  } catch (error) {
    console.warn('[caderno] não deu para registrar a pergunta:', error instanceof Error ? error.message : String(error));
  }
}

/**
 * Aba "Conversas" (Luciano, 14/12/2026): TODA pergunta de cliente com o que o consultor respondeu, para o Luciano
 * ver o que as pessoas perguntam e mandar para o Caderno com a caixinha. Nunca atrasa nem quebra o chat.
 */
export async function registrarConversa(
  url: string | undefined,
  item: { conversa: string; pergunta: string; resposta: string; perfumes: string; quem: string }
): Promise<void> {
  const alvo = url?.trim();
  if (!alvo || !item.pergunta.trim()) return;
  try {
    const endereco = new URL(alvo);
    endereco.searchParams.set('acao', 'conversa');
    endereco.searchParams.set('conversa', item.conversa);
    endereco.searchParams.set('pergunta', item.pergunta);
    endereco.searchParams.set('resposta', item.resposta.slice(0, 500));
    endereco.searchParams.set('perfumes', item.perfumes.slice(0, 120));
    endereco.searchParams.set('quem', item.quem);
    await comPrazo(fetch(endereco.toString(), { redirect: 'follow' }), 8_000);
  } catch (error) {
    console.warn('[conversas] não deu para registrar a conversa:', error instanceof Error ? error.message : String(error));
  }
}
