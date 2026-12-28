/**
 * Cálculo de frete pelo Melhor Envio (Luciano, 17/12/2026): GET /api/frete?cep=89010000&frascos=1 (1 a 10, conforme a planilha)
 * Carrinho (Luciano, 18/12/2026): GET /api/frete?cep=89010000&f60=2&f100=1 → peso somado pelos pesos da planilha
 *   (frascos de 60 e de 100 + caixa); medidas e seguro da linha "Frete N frascos" (N = total do carrinho).
 *   Com velas (28/12): &v90=1&v140=0&v180=1 (VELAS_FRETE).
 * - Só COTAÇÃO: nada de etiqueta, pagamento ou carrinho.
 * - A chave fica SÓ na Cloudflare (segredo), colocada pelo Luciano. O Claude nunca vê.
 *     MELHOR_ENVIO_TOKEN          → Melhor Envio de verdade (quando existir, vale ela)
 *     MELHOR_ENVIO_TOKEN_SANDBOX  → ambiente de teste do Melhor Envio (sandbox)
 * - Só as transportadoras escolhidas pelo Luciano (Correios, J&T Express, Loggi).
 * - O CEP do cliente não é guardado em lugar nenhum (só na memória curta, para não perguntar de novo o mesmo CEP).
 * - Limite de consultas por pessoa. Falhou → o site mostra "Consulte o frete pelo WhatsApp".
 */

import { freteConfig, frascosDisponiveis, type Caixa, type FreteConfig } from './freteConfig.ts';

/** CEP de onde o Luciano despacha (17/12). */
export const CEP_ORIGEM = '89042020';

// Caixa (peso e medidas) e serviços vêm da planilha MENSAGENS DO SITE (worker/freteConfig.ts).

/** Os 5 serviços do Luciano (ponto comercial perto dele). Valem quando a planilha vem sem a linha "Frete serviços" (21/12). */
export const SERVICOS_PADRAO = ['PAC', 'SEDEX', 'Package Centralizado', 'Loggi Express', 'J&T Standard'];

/** Nunca aparecem, diga o que disser a planilha (Luciano 21/12): Loggi Coleta (buscam na loja) e Buslog (entrega longe). */
const NUNCA = ['coleta', 'buslog'];

/** Filtro antigo por transportadora (só para lista vazia em opcoesSeguras; o site sempre manda uma lista). */
export const TRANSPORTADORAS = ['correios', 'jadlog', 'j&t', 'jet', 'loggi']; // o Melhor Envio chama a J&T de "JeT" (18/12)

const ENDERECO = {
  real: 'https://melhorenvio.com.br/api/v2/me/shipment/calculate',
  sandbox: 'https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate',
};

const LIMITE_CONSULTAS = 10;
const JANELA_MS = 10 * 60 * 1000;
const GUARDAR_MS = 30 * 60 * 1000;
const TEMPO_MAXIMO_MS = 8_000;

export interface OpcaoFrete {
  transportadora: string;
  servico: string;
  preco: number;
  /** Prazo máximo da faixa (ou o único prazo que veio). */
  prazo: number | null;
  /** Começo da faixa de prazo (igual ao painel do Melhor Envio); só quando é menor que o máximo (Luciano 18/12, opção A). */
  prazoMin?: number;
}

export interface FreteEnv {
  MELHOR_ENVIO_TOKEN?: string;
  MELHOR_ENVIO_TOKEN_SANDBOX?: string;
  /** Planilha MENSAGENS DO SITE: liga/desliga, caixa e serviços do frete. */
  MENSAGENS_SITE_URL?: string;
}

/** GET /api/frete/status → { ativo, frascos } (linha "Frete" e linhas "Frete N frascos" da planilha). */
export async function handleFreteStatus(env: FreteEnv): Promise<Response> {
  const config = await freteConfig(env.MENSAGENS_SITE_URL);
  // Planilha lenta demais e nada guardado neste servidor: avisa a página para perguntar de novo (27/12), em vez de o cliente ficar sem frete.
  return resposta({ ativo: config.ativo, frascos: frascosDisponiveis(config), ...(config.semLeitura ? { tentarDeNovo: true } : {}) });
}

/** Dia em que a chave do Melhor Envio vence (AAAA-MM-DD, horário de Brasília), lido de dentro dela; null se não der para saber. */
export function vencimentoDaChave(token: string | undefined): string | null {
  try {
    const meio = (token ?? '').trim().split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = Number(JSON.parse(atob(meio)).exp);
    return exp > 0 ? new Date((exp - 3 * 3600) * 1000).toISOString().slice(0, 10) : null;
  } catch {
    return null;
  }
}

/** GET /api/frete/chave → { vence } (Luciano 27/12: aviso 30 dias antes, pelo Vigia). Só a data; a chave nunca sai daqui. */
export function handleFreteChave(env: FreteEnv): Response {
  return resposta({ vence: vencimentoDaChave(env.MELHOR_ENVIO_TOKEN?.trim() || env.MELHOR_ENVIO_TOKEN_SANDBOX) });
}

const consultasPorPessoa = new Map<string, number[]>();
const guardados = new Map<string, { opcoes: OpcaoFrete[]; ate: number }>();

export function resetFrete(): void {
  consultasPorPessoa.clear();
  guardados.clear();
}

export function cepValido(valor: unknown): string | null {
  const d = String(valor ?? '').replace(/\D/g, '');
  return /^\d{8}$/.test(d) && !/^0{8}$/.test(d) ? d : null;
}

function semAcento(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function transportadoraPermitida(nome: unknown): boolean {
  if (typeof nome !== 'string') return false;
  const n = semAcento(nome);
  return TRANSPORTADORAS.some((t) => n.startsWith(t));
}

/** O cliente vê "J&T", o nome conhecido, no lugar de "JeT" (Luciano 21/12; só visual, o filtro usa o nome original). */
const nomeParaCliente = (empresa: unknown) => String(empresa).slice(0, 40).replace(/^\s*jet\b/i, 'J&T');
// "J&T" (planilha) e "JeT" (Melhor Envio, 18/12) são a mesma transportadora.
const palavras = (s: string) => semAcento(s).replace(/\bj\s*&\s*t\b/g, 'jet').split(/[^a-z0-9&]+/).filter(Boolean);

/** Planilha "Frete serviços" (ex.: "PAC, SEDEX, J&T"): vale se TODAS as palavras de um item aparecem na transportadora + serviço. */
export function servicoEscolhido(empresa: string, servico: string, escolhidos: string[]): boolean {
  if (escolhidos.length === 0) return transportadoraPermitida(empresa);
  const tem = new Set(palavras(`${empresa} ${servico}`));
  return escolhidos.some((e) => {
    const p = palavras(e);
    return p.length > 0 && p.every((w) => tem.has(w));
  });
}

const numero = (v: unknown): number | null => {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

/** Só os campos permitidos, só transportadoras escolhidas, só opções sem erro; do mais barato para o mais caro. */
export function opcoesSeguras(resposta: unknown, escolhidos: string[] = []): OpcaoFrete[] {
  if (!Array.isArray(resposta)) return [];
  const opcoes: OpcaoFrete[] = [];
  for (const item of resposta) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if (r.error) continue;
    const empresa = (r.company as Record<string, unknown> | undefined)?.name;
    if (typeof empresa !== 'string' || !servicoEscolhido(empresa, typeof r.name === 'string' ? r.name : '', escolhidos)) continue;
    if (palavras(`${empresa} ${String(r.name ?? '')}`).some((p) => NUNCA.includes(p))) continue;
    const preco = numero(r.custom_price) ?? numero(r.price);
    if (preco === null || preco <= 0) continue;
    // Faixa de prazo (Luciano 18/12, opção A): "4 a 7 dias úteis"; o painel mostra o começo da faixa.
    const faixa = (r.custom_delivery_range ?? r.delivery_range) as Record<string, unknown> | undefined;
    const fMin = numero(faixa?.min);
    const fMax = numero(faixa?.max);
    const prazo = fMax ?? numero(r.custom_delivery_time) ?? numero(r.delivery_time);
    const opcao: OpcaoFrete = {
      transportadora: nomeParaCliente(empresa),
      // Sem o ponto da frente (".Package Centralizado" → "Package Centralizado"; Luciano 18/12, só visual).
      servico: typeof r.name === 'string' ? r.name.replace(/^[.\s]+/, '').slice(0, 40) : '',
      preco: Math.round(preco * 100) / 100,
      prazo: prazo !== null && prazo >= 0 ? Math.round(prazo) : null,
    };
    if (fMin !== null && fMin >= 0 && opcao.prazo !== null && Math.round(fMin) < opcao.prazo) opcao.prazoMin = Math.round(fMin);
    opcoes.push(opcao);
  }
  return opcoes.sort((a, b) => a.preco - b.preco);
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

function resposta(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const INDISPONIVEL = { code: 'FRETE_INDISPONIVEL', error: 'Não conseguimos calcular o frete agora. Consulte o frete pelo WhatsApp.' };

/** Motivo curto (sem chave, sem CEP), para o Luciano ver no modo teste por que não calculou. */
export function motivoDaFalha(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  const status = msg.match(/respondeu (\d{3})/)?.[1];
  if (status === '401') return 'Melhor Envio recusou a chave (401): token errado, vencido ou do ambiente errado';
  if (status === '403') return 'Melhor Envio bloqueou o pedido (403): chave sem a permissão de cotação ou acesso bloqueado';
  if (status === '422') return 'Melhor Envio não aceitou os dados (422): CEP ou caixa';
  if (status) return `Melhor Envio respondeu ${status}`;
  if (/timeout|abort/i.test(msg)) return 'Melhor Envio demorou mais de 8 segundos';
  if (/json/i.test(msg)) return 'Melhor Envio respondeu algo que não é a lista de fretes';
  return 'falha de conexão com o Melhor Envio';
}

const QTD_INVALIDA = { code: 'FRASCOS_INVALIDO', error: 'Para essa quantidade, consulte o frete pelo WhatsApp.' };

const inteiro = (v: string | null): number | null => (v !== null && /^\d{1,2}$/.test(v.trim()) ? Number(v) : null);

/**
 * Velas no frete (Luciano 28/12, medido por ele): quantas cabem sozinhas na caixa pequena (a de até 4 perfumes) e o peso
 * de cada uma em kg, com a proteção (90 g: 4 = 605 g; 140 g: 3 = 580 g; 180 g de vidro: 2 = 720 g; arredondado para cima).
 * O peso da planilha ("Frete peso vela 90 g") vale antes deste; quantas cabem é só aqui.
 * A página faz a mesma conta em lugaresCarrinho (public/site/index.html; o teste compara). Mudou aqui, mudar lá.
 */
export const VELAS_FRETE: Record<string, { cabem: number; peso: number }> = {
  '90': { cabem: 4, peso: 0.155 },
  '140': { cabem: 3, peso: 0.195 },
  '180': { cabem: 2, peso: 0.36 },
};

/** Quantos "lugares de perfume" o pedido ocupa (a caixa pequena tem 4). Em doze avos, para 3 velas de 140 darem 4 exatos. */
export function lugaresNaCaixa(perfumes: number, velas: Record<string, number>): number {
  const doze = Object.entries(velas).reduce((s, [t, n]) => s + (n * 12) / VELAS_FRETE[t].cabem, perfumes * 3);
  return Math.ceil(doze / 3);
}

/** Carrinho: f60 + f100 frascos → caixa da linha do total, com o peso somado (se a planilha tiver os 3 pesos). */
export function caixaDoCarrinho(f60: number, f100: number, config: FreteConfig, velas: Record<string, number> = {}): Caixa | null {
  const temVela = Object.values(velas).some((n) => n > 0);
  const total = lugaresNaCaixa(f60 + f100, velas);
  const base = config.caixas[total];
  if (!base || total < 1) return null;
  if (!config.pesos) return temVela ? null : base;
  const pesoVelas = Object.entries(velas).reduce((s, [t, n]) => s + n * (config.pesosVelas?.[t] ?? VELAS_FRETE[t].peso), 0);
  const peso = f60 * config.pesos.f60 + f100 * config.pesos.f100 + pesoVelas + config.pesos.caixa;
  return { ...base, weight: Math.round(peso * 1000) / 1000 };
}

/** Diagnóstico (Luciano 18/12, J&T sumida): resposta crua de cada serviço, só para o teste do GitHub (senha do Espião). */
export function diagnosticoCru(lista: unknown[]): Record<string, unknown>[] {
  return lista.slice(0, 40).map((item) => {
    const r = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const empresa = (r.company as Record<string, unknown> | undefined)?.name;
    return {
      empresa: typeof empresa === 'string' ? empresa.slice(0, 60) : null,
      servico: typeof r.name === 'string' ? r.name.slice(0, 60) : null,
      erro: r.error ? String(r.error).slice(0, 200) : null,
      price: r.price ?? null,
      custom_price: r.custom_price ?? null,
      delivery_time: r.delivery_time ?? null,
      custom_delivery_time: r.custom_delivery_time ?? null,
      delivery_range: r.delivery_range ?? null,
      custom_delivery_range: r.custom_delivery_range ?? null,
    };
  });
}

export async function handleFrete(url: URL, pessoa: string, env: FreteEnv, agora: number = Date.now(), diagnostico = false): Promise<Response> {
  const cep = cepValido(url.searchParams.get('cep'));
  if (!cep) return resposta({ code: 'CEP_INVALIDO', error: 'Digite um CEP com 8 números, por exemplo 89010-000.' }, 400);
  const doCarrinho = url.searchParams.has('f60') || url.searchParams.has('f100');
  const f60 = inteiro(url.searchParams.get('f60') ?? '0');
  const f100 = inteiro(url.searchParams.get('f100') ?? '0');
  const velas = Object.keys(VELAS_FRETE).map((t) => [t, inteiro(url.searchParams.get('v' + t) ?? '0')] as const);
  const velasCertas = velas.every(([, n]) => n !== null);
  const frascos = Number(url.searchParams.get('frascos') ?? '1');
  // Seguro automático (Luciano 18/12): valor dos perfumes do carrinho, em R$.
  const valor = Number(String(url.searchParams.get('valor') ?? '').replace(',', '.'));
  const valorSeguro = Number.isFinite(valor) && valor >= 1 && valor <= 50000 ? Math.round(valor * 100) / 100 : undefined;

  const real = env.MELHOR_ENVIO_TOKEN?.trim();
  const token = real || env.MELHOR_ENVIO_TOKEN_SANDBOX?.trim();
  if (!token) return resposta({ ...INDISPONIVEL, motivo: 'chave não encontrada na Cloudflare (nome MELHOR_ENVIO_TOKEN_SANDBOX)' }, 503);
  const ambiente = real ? 'real' : 'sandbox';

  const config = await freteConfig(env.MENSAGENS_SITE_URL);
  // Sem a planilha não dá para saber os serviços, o peso e a caixa do Luciano: WhatsApp (21/12).
  if (config.semLeitura) return resposta({ ...INDISPONIVEL, motivo: 'a planilha MENSAGENS DO SITE não respondeu' }, 503);
  let caixa: Caixa | null | undefined;
  if (doCarrinho) {
    caixa = f60 !== null && f100 !== null && velasCertas ? caixaDoCarrinho(f60, f100, config, Object.fromEntries(velas) as Record<string, number>) : null;
    if (!caixa) return resposta(QTD_INVALIDA, 400);
  } else {
    caixa = Number.isInteger(frascos) ? config.caixas[frascos] : undefined;
    if (!caixa) return resposta({ code: 'FRASCOS_INVALIDO', error: 'Escolha a quantidade de frascos da lista.' }, 400);
  }
  const seguro = valorSeguro ?? caixa.seguro;
  const chave = `${ambiente}:${cep}:${seguro ?? 0}:${doCarrinho ? `${f60}+${f100}+${velas.map(([, n]) => n).join('+')}` : frascos}:${JSON.stringify(caixa)}:${config.servicos.join(',')}`;
  const guardado = guardados.get(chave);
  if (guardado && agora < guardado.ate && !diagnostico) return resposta({ opcoes: guardado.opcoes, estimado: true });

  if (!podeConsultar(pessoa, agora)) {
    return resposta({ code: 'MUITAS_CONSULTAS', error: 'Muitas consultas seguidas. Tente de novo em alguns minutos.' }, 429);
  }

  try {
    const me = await fetch(ENDERECO[ambiente], {
      method: 'POST',
      signal: AbortSignal.timeout(TEMPO_MAXIMO_MS),
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'User-Agent': 'Artesanal Blumenau (artesanalblumenau@gmail.com)',
      },
      body: JSON.stringify({
        from: { postal_code: CEP_ORIGEM },
        to: { postal_code: cep },
        package: { weight: caixa.weight, height: caixa.height, width: caixa.width, length: caixa.length },
        options: { receipt: false, own_hand: false, ...(seguro ? { insurance_value: seguro } : {}) },
      }),
    });
    if (!me.ok) throw new Error(`Melhor Envio respondeu ${me.status}`);
    const lista = await me.json();
    if (!Array.isArray(lista)) throw new Error('resposta não é json de lista');
    const opcoes = opcoesSeguras(lista, config.servicos.length ? config.servicos : SERVICOS_PADRAO);
    if (diagnostico) return resposta({ opcoes, estimado: true, diagnostico: diagnosticoCru(lista) });
    if (opcoes.length === 0) {
      return resposta({ code: 'FRETE_SEM_OPCAO', error: 'Não encontramos opção de envio para esse CEP. Consulte o frete pelo WhatsApp.' }, 404);
    }
    if (guardados.size > 2000) guardados.clear();
    guardados.set(chave, { opcoes, ate: agora + GUARDAR_MS });
    return resposta({ opcoes, estimado: true });
  } catch (error) {
    // Nunca escreve a chave nem o CEP no registro.
    console.warn('[frete] cotação falhou:', error instanceof Error ? error.message : String(error));
    return resposta({ ...INDISPONIVEL, motivo: motivoDaFalha(error) }, 503);
  }
}
