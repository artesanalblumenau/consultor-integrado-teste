import { GEMINI_PRIMARY_MODEL, GEMINI_SECONDARY_MODEL, nomeDeIaValido } from '../server/chainConfig.ts';

/**
 * Trocar a IA do consultor pela planilha ADM AB, menu 14 (Luciano 24/12/2026, tarefa 156).
 * - GET /api/ia         → as IAs que estão valendo + as que o Google oferece hoje (a caixa seletora).
 * - GET /api/ia/testar  → uma pergunta de teste feita SÓ para a IA candidata (sem reserva, sem plano C).
 * A escolha fica em administrativo/ia.json e só vale depois de publicada. A chave do Google nunca sai daqui.
 */
const LISTA_URL = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000';
const LISTA_VALE_MS = 10 * 60_000;
let lista: { ate: number; nomes: string[] } | null = null;
let testes: number[] = [];

/** Uma resposta de texto do consultor: só famílias "Flash", versão pronta (sem prévia, voz, imagem, ao vivo). */
export function serveParaOConsultor(m: { name?: unknown; supportedGenerationMethods?: unknown }): boolean {
  const nome = String(m?.name ?? '').replace(/^models\//, '');
  return /^gemini-\d+(\.\d+)?-flash(-lite)?$/.test(nome) &&
    Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent');
}

/** "Flash Lite" primeiro (a família de hoje, com mais perguntas grátis); dentro dela, a mais nova em cima. */
export function ordenarIas(nomes: string[]): string[] {
  const versao = (n: string) => Number(n.match(/\d+(\.\d+)?/)?.[0] ?? 0);
  return [...new Set(nomes)].sort((a, b) => Number(b.endsWith('-lite')) - Number(a.endsWith('-lite')) || versao(b) - versao(a));
}

export async function situacaoDasIas(chave: string | undefined, fetchImpl: typeof fetch = fetch, agora = Date.now()) {
  const base = { principal: GEMINI_PRIMARY_MODEL, reserva: GEMINI_SECONDARY_MODEL };
  if (lista && lista.ate > agora) return { ...base, disponiveis: lista.nomes };
  try {
    if (!chave) throw new Error('sem chave');
    const r = await fetchImpl(LISTA_URL, { headers: { 'x-goog-api-key': chave }, signal: AbortSignal.timeout(8_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const dados = (await r.json()) as { models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
    const nomes = ordenarIas((dados.models ?? []).filter(serveParaOConsultor).map((m) => String(m.name).replace(/^models\//, '')));
    if (!nomes.length) throw new Error('lista vazia');
    lista = { ate: agora + LISTA_VALE_MS, nomes };
    return { ...base, disponiveis: nomes };
  } catch (error) {
    console.warn('[ia] lista do Google não veio:', error instanceof Error ? error.message.slice(0, 80) : 'erro');
    return { ...base, disponiveis: null }; // a planilha mantém a lista que já tinha
  }
}

export function limparMemoriaIa(): void { lista = null; testes = []; }

/** Teste gasta pergunta da cota grátis: no máximo 24 a cada 10 minutos. */
export function podeTestar(agora = Date.now()): boolean {
  testes = testes.filter((t) => agora - t < 10 * 60_000);
  if (testes.length >= 24) return false;
  testes.push(agora);
  return true;
}

export interface Candidata { modelo: string; erro?: { status?: number; name?: string; message?: string } }
type Card = { genderProfile?: unknown };
type Corpo = { model?: unknown; replyText?: unknown; recommendations?: unknown };

const generos = (c: Corpo) => (Array.isArray(c.recommendations) ? (c.recommendations as Card[]) : []).map((x) => String(x?.genderProfile ?? ''));
const conta = (l: string[], g: string) => l.filter((x) => x === g).length;

export const PERGUNTAS_DO_TESTE: Array<{ pergunta: string; certo: (c: Corpo) => boolean; erro: string }> = [
  { pergunta: 'quero perfume doce masculino', erro: 'não trouxe 2 masculinos e 1 unissex',
    certo: (c) => { const g = generos(c); return g.length === 3 && conta(g, 'masculino') === 2 && conta(g, 'compartilhavel') === 1; } },
  { pergunta: 'quero perfume unissex doce', erro: 'não trouxe 3 unissex',
    certo: (c) => { const g = generos(c); return g.length === 3 && conta(g, 'compartilhavel') === 3; } },
  { pergunta: 'o que são notas de topo, coração e fundo?', erro: 'a explicação veio vazia ou curta demais',
    certo: (c) => String(c.replyText ?? '').trim().length >= 40 },
];

export function nomeDaCandidata(url: URL): { modelo: string; indice: number } | null {
  const modelo = (url.searchParams.get('modelo') ?? '').trim(), indice = Number(url.searchParams.get('p') ?? 0);
  return nomeDeIaValido(modelo) && Number.isInteger(indice) && PERGUNTAS_DO_TESTE[indice] ? { modelo, indice } : null;
}

/** O motivo em português simples, sem mostrar nada da chave. */
export function motivoDaIa(erro: Candidata['erro']): string {
  const s = erro?.status, m = String(erro?.message ?? '');
  if (s === 404) return 'esta IA não existe mais ou o nome está errado';
  if (s === 429 && /limit:\s*0\b/.test(m)) return 'esta IA não tem uso grátis';
  if (s === 429 && /PerDay|daily/i.test(m)) return 'acabaram as perguntas grátis de hoje desta IA. Tente amanhã';
  if (s === 429) return 'muitas perguntas ao mesmo tempo. Espere 1 minuto e tente de novo';
  if (s === 400) return 'esta IA não aceita o formato do consultor';
  if (s === 401 || s === 403) return 'a chave do Google não tem acesso a esta IA';
  if (erro?.name === 'TimeoutError') return 'demorou demais para responder';
  if (s && s >= 500) return 'o Google está ocupado agora. Tente de novo em alguns minutos';
  return 'não respondeu direito';
}

/** Junta a resposta do consultor com o que era esperado. Só passa se quem respondeu foi a própria candidata. */
export async function resultadoDoTeste(resposta: Response, candidata: Candidata, indice: number, tempoMs: number) {
  const p = PERGUNTAS_DO_TESTE[indice];
  const corpo = (await resposta.json().catch(() => ({}))) as Corpo & { code?: unknown };
  const dela = resposta.ok && corpo.model === candidata.modelo;
  const ok = dela && p.certo(corpo);
  const repetir = !dela && (candidata.erro?.name === 'TimeoutError' || (candidata.erro?.status ?? 0) >= 500 || corpo.model === 'backend-plano-c');
  const motivo = ok ? '' : dela ? p.erro
    : corpo.code === 'CATALOG_UNAVAILABLE' ? 'a lista de perfumes não respondeu. Tente de novo'
    : corpo.code === 'CONSULTANT_DISABLED' ? 'o consultor está desligado. Ligue para testar'
    : candidata.erro ? motivoDaIa(candidata.erro)
    : corpo.model === 'backend-plano-c' && tempoMs >= 11_000 ? 'demorou demais para responder' : 'não respondeu direito';
  return { ok, pergunta: p.pergunta, segundos: Math.round(tempoMs / 100) / 10, motivo, repetir };
}
