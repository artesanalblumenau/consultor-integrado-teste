/**
 * Programa de fidelidade (Luciano, 10/12/2026): GET /api/fidelidade?numero=47999991234
 * Pergunta ao script do Google (planilha "Fidelidade AB") o saldo de UM número e devolve só a contagem.
 * - Nunca devolve sobrenome, telefone, valores ou o que a pessoa comprou (só os campos da lista abaixo).
 *   Desde 13/12 (pedido do Luciano) passa o PRIMEIRO nome, se for um nome de verdade (só letras, 2 a 20).
 * - Limite de consultas por pessoa (para ninguém ficar testando números em sequência).
 * - Google fora do ar ou demorando: responde "tente mais tarde"; o resto do site e o consultor seguem normais.
 */

/** Mesma regra do script do Google (fidelidade/fidelidade-google.gs). */
export function normalizarWhatsapp(valor: unknown): string | null {
  let d = String(valor ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 10 && /[6-9]/.test(d.charAt(2))) d = `${d.slice(0, 2)}9${d.slice(2)}`;
  return d.length === 10 || d.length === 11 ? d : null;
}

export interface SaldoFidelidade {
  encontrado: boolean;
  saldo?: number;
  brindesDisponiveis?: number;
  progresso?: number;
  faltam?: number;
  proximoVencimento?: { data: string; quantidade: number } | null;
  /** Último dia para retirar o brinde (30 dias da mensagem; Luciano 25/12/2026). */
  prazoRetirada?: string;
  nome?: string;
  /** Config B2 = ENCERRANDO (Luciano 01/01/2027): ninguém novo entra; quem participa consulta até terminar. */
  encerrando?: true;
}

/** Mesma regra do Google (primeiroNome): só a 1ª palavra, só letras, 2 a 20; senão, sem nome. */
export function primeiroNomeSeguro(valor: unknown): string | undefined {
  if (typeof valor !== 'string') return undefined;
  const p = valor.trim().split(/[\s\-–—,.]+/)[0] ?? '';
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ]{2,20}$/.test(p)) return undefined;
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

const LIMITE_CONSULTAS = 8;
const JANELA_MS = 10 * 60 * 1000;
const TEMPO_MAXIMO_GOOGLE_MS = 12_000;
const consultasPorPessoa = new Map<string, number[]>();

export function resetFidelidadeLimiter(): void {
  consultasPorPessoa.clear();
  statusGuardado = null;
}

// Liga/desliga (aba Config, B2, da planilha "Fidelidade AB"): lido no máximo 1 vez por minuto.
// Planilha fora do ar ou demorando → DESLIGADO (o lado seguro: o menu some). Nunca guarda Promise entre pedidos.
const STATUS_VALIDO_MS = 60_000;
const STATUS_FALHA_MS = 15_000;
const TEMPO_MAXIMO_STATUS_MS = 4_000;
export interface StatusFidelidade { ativa: boolean; inicio: string | null; encerrando: boolean }
let statusGuardado: (StatusFidelidade & { ate: number }) | null = null;

export async function fidelidadeAtiva(enderecoGoogle: string | undefined, agora: number = Date.now()): Promise<boolean> {
  return (await fidelidadeStatus(enderecoGoogle, agora)).ativa;
}

/** Liga/desliga + data de início (aba Config, B1), para a página mostrar "válido para compras a partir de ...". */
export async function fidelidadeStatus(enderecoGoogle: string | undefined, agora: number = Date.now()): Promise<StatusFidelidade> {
  const endereco = enderecoGoogle?.trim();
  if (!endereco) return { ativa: false, inicio: null, encerrando: false };
  if (statusGuardado && agora < statusGuardado.ate) return { ativa: statusGuardado.ativa, inicio: statusGuardado.inicio, encerrando: statusGuardado.encerrando };
  let ativa = false;
  let encerrando = false;
  let inicio: string | null = null;
  let valido = STATUS_FALHA_MS;
  try {
    const alvo = new URL(endereco);
    alvo.searchParams.set('status', '1');
    const google = await fetch(alvo.toString(), { signal: AbortSignal.timeout(TEMPO_MAXIMO_STATUS_MS), redirect: 'follow' });
    if (google.ok) {
      const corpo = (await google.json()) as { ok?: unknown; ativo?: unknown; inicio?: unknown; encerrando?: unknown };
      if (corpo && corpo.ok === true) {
        ativa = corpo.ativo === true;
        encerrando = !ativa && corpo.encerrando === true;
        inicio = typeof corpo.inicio === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(corpo.inicio) ? corpo.inicio : null;
        valido = STATUS_VALIDO_MS;
      }
    }
  } catch (error) {
    console.warn('[fidelidade] liga/desliga não respondeu (fica desligado):', error instanceof Error ? error.message : String(error));
  }
  statusGuardado = { ativa, inicio, encerrando, ate: agora + valido };
  return { ativa, inicio, encerrando };
}

export async function handleFidelidadeStatus(enderecoGoogle: string | undefined): Promise<Response> {
  const { ativa, inicio, encerrando } = await fidelidadeStatus(enderecoGoogle);
  return resposta({ ativa, ...(ativa && inicio ? { inicio } : {}), ...(encerrando ? { encerrando } : {}) });
}

function podeConsultar(pessoa: string, agora: number): boolean {
  if (consultasPorPessoa.size > 5000) consultasPorPessoa.clear();
  const recentes = (consultasPorPessoa.get(pessoa) ?? []).filter((t) => agora - t < JANELA_MS);
  if (recentes.length >= LIMITE_CONSULTAS) {
    consultasPorPessoa.set(pessoa, recentes);
    return false;
  }
  recentes.push(agora);
  consultasPorPessoa.set(pessoa, recentes);
  return true;
}

const numeroOuUndefined = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined);

/** Só os campos permitidos; qualquer outra coisa que o Google mande é descartada. */
export function saldoSeguro(resposta: unknown): SaldoFidelidade | null {
  if (!resposta || typeof resposta !== 'object') return null;
  const r = resposta as Record<string, unknown>;
  if (r.ok !== true) return null;
  const fim = r.encerrando === true ? { encerrando: true as const } : {};
  if (r.encontrado !== true) return { encontrado: false, ...fim };
  const venc = r.proximoVencimento as Record<string, unknown> | null | undefined;
  const nome = primeiroNomeSeguro(r.nome);
  return {
    ...(nome ? { nome } : {}),
    encontrado: true,
    ...fim,
    saldo: numeroOuUndefined(r.saldo),
    brindesDisponiveis: numeroOuUndefined(r.brindesDisponiveis),
    progresso: numeroOuUndefined(r.progresso),
    faltam: numeroOuUndefined(r.faltam),
    ...(typeof r.prazoRetirada === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.prazoRetirada) ? { prazoRetirada: r.prazoRetirada } : {}),
    proximoVencimento:
      venc && typeof venc.data === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(venc.data) && numeroOuUndefined(venc.quantidade) !== undefined
        ? { data: venc.data, quantidade: numeroOuUndefined(venc.quantidade)! }
        : null,
  };
}

function resposta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function handleFidelidade(
  url: URL,
  pessoa: string,
  enderecoGoogle: string | undefined,
  agora: number = Date.now()
): Promise<Response> {
  const numero = normalizarWhatsapp(url.searchParams.get('numero'));
  if (!numero) {
    return resposta({ code: 'NUMERO_INVALIDO', error: 'Digite o WhatsApp com DDD, por exemplo (47) 99999-1234.' }, 400);
  }
  if (!podeConsultar(pessoa, agora)) {
    return resposta({ code: 'MUITAS_CONSULTAS', error: 'Muitas consultas seguidas. Tente de novo em alguns minutos.' }, 429);
  }
  const endereco = enderecoGoogle?.trim();
  if (!endereco) {
    return resposta({ code: 'FIDELIDADE_INDISPONIVEL', error: 'A consulta da fidelidade estará disponível em breve.' }, 503);
  }
  const { ativa, encerrando } = await fidelidadeStatus(endereco, agora);
  if (!ativa && !encerrando) {
    return resposta({ code: 'FIDELIDADE_DESATIVADA', error: 'O programa de fidelidade estará disponível em breve.' }, 503);
  }
  try {
    const alvo = new URL(endereco);
    alvo.searchParams.set('numero', numero);
    const google = await fetch(alvo.toString(), { signal: AbortSignal.timeout(TEMPO_MAXIMO_GOOGLE_MS), redirect: 'follow' });
    if (!google.ok) throw new Error(`Google respondeu ${google.status}`);
    const saldo = saldoSeguro(await google.json());
    if (!saldo) throw new Error('resposta do Google fora do formato');
    return resposta(saldo);
  } catch (error) {
    console.warn('[fidelidade] consulta falhou:', error instanceof Error ? error.message : String(error));
    return resposta({ code: 'FIDELIDADE_INDISPONIVEL', error: 'Não conseguimos consultar agora. Tente de novo em alguns minutos.' }, 503);
  }
}
