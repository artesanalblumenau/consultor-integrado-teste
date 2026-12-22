import type { CadernoResposta } from '../server/caderno.ts';

/**
 * Planilha "Caderno de Perguntas AB" (Apps Script, CADERNO_URL no wrangler.jsonc). Luciano, 13/12/2026.
 * - loadCadernoRespostas: as respostas APROVADAS. Guarda por 10 minutos. Falha, demora (5 s na 1ª leitura, 3 s
 *   depois) ou resposta estranha → segue com a última lista boa (ou sem Caderno) e tenta de novo em 30 s.
 * - registrarNoCaderno: grava direto na aba Caderno. NÃO é mais usada pelo site desde 21/12 (Luciano, tarefa 47):
 *   a pergunta vai só para a aba Conversas e ele decide pela caixinha.
 */
const OK_TTL_MS = 10 * 60_000;
// Luciano 15/12 21h33: a planilha leva de 1,2 a 3,3 s; esperar só 3 s deixava o site sem Caderno.
const FAIL_TTL_MS = 30_000;
const TIMEOUT_MS = 3_000; // já tem lista na memória: não faz o cliente esperar muito
const TIMEOUT_FRIO_MS = 5_000; // primeira leitura (sem lista): normal 1,2–3,3 s; quando o Google trava (36–79 s, 16/12), desiste em 5 s

let cache: { url: string; until: number; lista: CadernoResposta[] } | null = null;
// Última lista lida com sucesso: uma leitura que falha não apaga o Caderno.
let ultimaBoa: { url: string; lista: CadernoResposta[] } | null = null;

export function resetCadernoCache(): void {
  cache = null;
  ultimaBoa = null;
}

function comPrazo<T>(promessa: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('caderno demorou')), ms);
  });
  return Promise.race([promessa, prazo]).finally(() => clearTimeout(timer));
}

export async function loadCadernoRespostas(url: string | undefined, agora: number = Date.now()): Promise<CadernoResposta[]> {
  const alvo = url?.trim();
  if (!alvo) return [];
  if (cache && cache.url === alvo && agora < cache.until) return cache.lista;
  const reserva = ultimaBoa && ultimaBoa.url === alvo ? ultimaBoa.lista : null;
  const prazo = reserva ? TIMEOUT_MS : TIMEOUT_FRIO_MS;
  let lista: CadernoResposta[] = [];
  let ok = false;
  try {
    const res = await comPrazo(fetch(alvo, { redirect: 'follow' }), prazo);
    if (!res.ok) throw new Error(`caderno respondeu ${res.status}`);
    const data = (await comPrazo(res.json(), prazo)) as { respostas?: unknown };
    if (!Array.isArray(data?.respostas)) throw new Error('caderno sem lista de respostas');
    lista = data.respostas
      .map((item) => {
        const i = (item ?? {}) as Record<string, unknown>;
        return { pergunta: String(i.pergunta ?? ''), palavras: String(i.palavras ?? ''), resposta: String(i.resposta ?? '') };
      })
      .filter((item) => item.resposta.trim())
      .slice(0, 300);
    ok = true;
    ultimaBoa = { url: alvo, lista };
  } catch (error) {
    console.warn(
      `[caderno] não deu para ler as respostas aprovadas (${reserva ? 'segue com a última lista boa' : 'segue sem Caderno'}):`,
      error instanceof Error ? error.message : String(error)
    );
    if (reserva) lista = reserva;
  }
  cache = { url: alvo, until: agora + (ok ? OK_TTL_MS : FAIL_TTL_MS), lista };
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
  item: { conversa: string; pergunta: string; resposta: string; perfumes: string; quem: string; tempo?: string; mensagem?: string }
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
    if (item.tempo) endereco.searchParams.set('tempo', item.tempo); // segundos que o cliente esperou (16/12)
    if (item.mensagem) endereco.searchParams.set('mensagem', item.mensagem); // nº da pergunta na conversa (16/12)
    await comPrazo(fetch(endereco.toString(), { redirect: 'follow' }), 8_000);
  } catch (error) {
    console.warn('[conversas] não deu para registrar a conversa:', error instanceof Error ? error.message : String(error));
  }
}
