/**
 * Frete pela planilha "MENSAGENS DO SITE" (Luciano, 17/12/2026): o mesmo Apps Script do letreiro devolve
 *   statusFrete   ← linha "Frete", coluna STATUS (ATIVO = quadro aparece para todos; senão, escondido)
 *   freteCaixas   ← linhas "Frete N frasco(s)" (N de 1 a 10), coluna MENSAGEM, ex.: "Peso 0,30 | A 9 | L 14 | C 18 | Seguro 92"
 *                   (o "Seguro" é opcional: valor declarado em R$; sem ele, cálculo sem seguro)
 *                   (o cliente só vê as quantidades que têm linha; 1 e 2 têm padrão mesmo sem linha)
 *   frete1Frasco / frete2Frascos ← jeito antigo (só 1 e 2), ainda aceito
 *   freteServicos ← linha "Frete serviços", coluna MENSAGEM, ex.: "PAC, SEDEX, Package Centralizado, J&T, Loggi"
 *   freteCaixasAte ← linhas "Frete caixa até N frascos", coluna MENSAGEM, SÓ medidas: "A 9 | L 14 | C 18" (Luciano 18/12 10h06).
 *                   N frascos usa a menor faixa que cabe (até 3 = caixa pequena; até 10 = grande). Com elas, as linhas
 *                   antigas "Frete N frascos" não valem mais. Acima da maior faixa → frete combinado pelo WhatsApp.
 *   Seguro: AUTOMÁTICO desde 18/12 = valor dos perfumes do carrinho (frete.ts, parâmetro valor).
 *   fretePesos    ← linhas "Frete peso 60 ml", "Frete peso 100 ml" e "Frete peso caixa", coluna MENSAGEM (kg, ex.: "0,15")
 *                   (Luciano 18/12: frete no carrinho; o peso é somado pelos frascos do carrinho; sem os 3 válidos → peso da linha "Frete N frascos")
 *                   Velas (Luciano 28/12): "Frete peso vela 90 g" / "140 g" / "180 g" → fretePesos.vela90 / vela140 / vela180.
 * Peso em kg; A = altura, L = largura, C = comprimento, em cm.
 * Escrito errado ou vazio → vale o padrão abaixo. Planilha lenta ou fora (21/12): tenta 2 vezes; depois, última leitura boa;
 * sem nenhuma leitura boa → frete desligado e o cálculo manda para o WhatsApp (nunca usa a lista padrão no lugar da do Luciano).
 * Lida no máximo 1 vez por minuto (falha: 30 s). Cada pedido faz a sua leitura (nunca espera a de outro).
 */

/** seguro = valor declarado (R$) mandado ao Melhor Envio como seguro; sem ele, cálculo sem seguro. */
export interface Caixa { weight: number; height: number; width: number; length: number; seguro?: number }

export interface FreteConfig {
  ativo: boolean;
  /** Quantidade de frascos (1 a 10) → caixa. */
  caixas: Record<number, Caixa>;
  /** Vazio = os 5 do Luciano (SERVICOS_PADRAO em frete.ts). */
  servicos: string[];
  /** Peso de 1 frasco de 60 ml, de 1 de 100 ml e da caixa vazia (kg). Só existe com os 3 válidos. */
  pesos?: { f60: number; f100: number; caixa: number };
  /** Peso de 1 vela em kg, por tamanho ('90', '140', '180'), só os que a planilha traz certos. Sem ele vale VELAS_FRETE em frete.ts. */
  pesosVelas?: Record<string, number>;
  /** true = a planilha não respondeu e não há leitura boa guardada: não calcular. */
  semLeitura?: true;
}

/** Padrão (Luciano 17/12, 23h18): caixa de 9 × 14 × 18 cm; 1 frasco 0,30 kg; 2 frascos ~0,60 kg (ainda vai pesar). Só vale sem linha na planilha ou com ela escrita errado. */
export const MAX_FRASCOS = 10;

export const CAIXAS_PADRAO: Record<number, Caixa> = {
  1: { weight: 0.3, height: 9, width: 14, length: 18 },
  2: { weight: 0.6, height: 9, width: 14, length: 18 },
};

export const CONFIG_PADRAO: FreteConfig = { ativo: false, caixas: CAIXAS_PADRAO, servicos: [] };

const OK_TTL_MS = 60_000;
const FAIL_TTL_MS = 30_000;
const TIMEOUT_MS = 3_000; // já tem uma leitura boa guardada
const TIMEOUTS_FRIO_MS = [5_000, 5_000]; // primeira leitura: o Google às vezes passa de 3 s
let cache: { url: string; until: number; config: FreteConfig } | null = null;
// Última leitura boa: planilha lenta não troca a lista do Luciano pela lista padrão.
let ultimaBoa: { url: string; config: FreteConfig } | null = null;

export function resetFreteConfig(): void {
  cache = null;
  ultimaBoa = null;
}

const num = (s: string | undefined): number => Number(String(s ?? '').replace(',', '.'));

/** "Peso 0,30 | A 9 | L 14 | C 18" → caixa; qualquer coisa fora do esperado → null. */
export function lerCaixa(texto: unknown): Caixa | null {
  const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const peso = num(t.match(/peso\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const a = num(t.match(/(?:^|[\s|;,])(?:a|altura)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const l = num(t.match(/(?:^|[\s|;,])(?:l|largura)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const c = num(t.match(/(?:^|[\s|;,])(?:c|comprimento)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const ok = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;
  if (!ok(peso, 0.01, 30) || !ok(a, 1, 100) || !ok(l, 1, 100) || !ok(c, 1, 100)) return null;
  // Opcional (Luciano 23h23): "... | Seguro 92" → calcula com seguro de R$ 92,00.
  const seguro = num(t.match(/seguro\s*:?\s*(?:r\$\s*)?(\d+(?:[.,]\d+)?)/)?.[1]);
  return { weight: peso, height: a, width: l, length: c, ...(ok(seguro, 0.01, 50000) ? { seguro } : {}) };
}

/** "0,15" / "0.22 kg" / "Peso 0,08" → kg (0,01 a 30); outra coisa → null. */
export function lerPeso(texto: unknown): number | null {
  const m = String(texto ?? '').match(/(\d+(?:[.,]\d+)?)/);
  const v = num(m?.[1]);
  return m && !/-\s*\d/.test(String(texto)) && Number.isFinite(v) && v >= 0.01 && v <= 30 ? v : null;
}

function lerPesos(data: unknown): FreteConfig['pesos'] {
  const p = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const f60 = lerPeso(p['60']);
  const f100 = lerPeso(p['100']);
  const caixa = lerPeso(p.caixa);
  return f60 !== null && f100 !== null && caixa !== null ? { f60, f100, caixa } : undefined;
}

function lerPesosVelas(data: unknown): Record<string, number> | undefined {
  const p = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const certos = ['90', '140', '180'].flatMap((t) => {
    const peso = lerPeso(p['vela' + t]);
    return peso === null ? [] : [[t, peso] as const];
  });
  return certos.length ? Object.fromEntries(certos) : undefined;
}

/** "A 9 | L 14 | C 18" (sem peso) → medidas em cm; faltando uma → null. */
export function lerMedidas(texto: unknown): { height: number; width: number; length: number } | null {
  const t = String(texto ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const a = num(t.match(/(?:^|[\s|;,])(?:a|altura)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const l = num(t.match(/(?:^|[\s|;,])(?:l|largura)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const c = num(t.match(/(?:^|[\s|;,])(?:c|comprimento)\s*:?\s*(\d+(?:[.,]\d+)?)/)?.[1]);
  const ok = (v: number) => Number.isFinite(v) && v >= 1 && v <= 100;
  return ok(a) && ok(l) && ok(c) ? { height: a, width: l, length: c } : null;
}

export function lerServicos(texto: unknown): string[] {
  return String(texto ?? '')
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 40)
    .slice(0, 12);
}

export function configDaPlanilha(data: unknown): FreteConfig {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const caixas: Record<number, Caixa> = {
    1: lerCaixa(d.frete1Frasco) ?? CAIXAS_PADRAO[1],
    2: lerCaixa(d.frete2Frascos) ?? CAIXAS_PADRAO[2],
  };
  const mapa = d.freteCaixas && typeof d.freteCaixas === 'object' ? (d.freteCaixas as Record<string, unknown>) : {};
  for (const [n, texto] of Object.entries(mapa)) {
    const q = Number(n);
    if (!Number.isInteger(q) || q < 1 || q > MAX_FRASCOS) continue;
    const caixa = lerCaixa(texto);
    if (caixa) caixas[q] = caixa;
  }
  const pesos = lerPesos(d.fretePesos);
  const pesosVelas = lerPesosVelas(d.fretePesos);
  // Com os 3 pesos (Luciano 18/12: "a caixa é a mesma"): quantidade sem linha usa as medidas e o seguro da
  // maior linha abaixo dela; peso = todos de 100 ml + caixa (o carrinho troca pelo peso exato, em frete.ts).
  if (pesos) {
    for (let q = 2; q <= MAX_FRASCOS; q++) {
      if (caixas[q]) continue;
      const base = caixas[q - 1];
      caixas[q] = { ...base, weight: Math.round((q * pesos.f100 + pesos.caixa) * 1000) / 1000 };
    }
  }
  // Caixas por faixa (Luciano 18/12): se existir alguma linha "Frete caixa até N frascos", só elas valem.
  const ate = d.freteCaixasAte && typeof d.freteCaixasAte === 'object' ? (d.freteCaixasAte as Record<string, unknown>) : {};
  const faixas = Object.entries(ate)
    .map(([n, texto]) => ({ ate: Number(n), medidas: lerMedidas(texto) }))
    .filter((f) => Number.isInteger(f.ate) && f.ate >= 1 && f.ate <= MAX_FRASCOS && f.medidas)
    .sort((x, y) => x.ate - y.ate);
  if (faixas.length) {
    for (const k of Object.keys(caixas)) delete caixas[Number(k)];
    for (let q = 1; q <= MAX_FRASCOS; q++) {
      const faixa = faixas.find((f) => f.ate >= q);
      if (!faixa || !faixa.medidas) continue;
      const peso = pesos ? q * pesos.f100 + pesos.caixa : q * 0.3;
      caixas[q] = { weight: Math.round(peso * 1000) / 1000, ...faixa.medidas };
    }
  }
  return {
    ativo: String(d.statusFrete ?? '').trim().toLowerCase() === 'ativo',
    caixas,
    servicos: lerServicos(d.freteServicos),
    ...(pesos ? { pesos } : {}),
    ...(pesosVelas ? { pesosVelas } : {}),
  };
}

export async function freteConfig(url: string | undefined, agora: number = Date.now()): Promise<FreteConfig> {
  const endereco = url?.trim();
  if (!endereco) return CONFIG_PADRAO;
  if (cache && cache.url === endereco && agora < cache.until) return cache.config;
  const reserva = ultimaBoa && ultimaBoa.url === endereco ? ultimaBoa.config : null;
  const inicio = Date.now();
  for (const prazo of reserva ? [TIMEOUT_MS] : TIMEOUTS_FRIO_MS) {
    try {
      const res = await fetch(endereco, { redirect: 'follow', signal: AbortSignal.timeout(prazo) });
      if (!res.ok) throw new Error(`planilha respondeu ${res.status}`);
      const config = configDaPlanilha(await res.json());
      ultimaBoa = { url: endereco, config };
      cache = { url: endereco, until: agora + (Date.now() - inicio) + OK_TTL_MS, config };
      return config;
    } catch (error) {
      console.warn(
        `[frete] não deu para ler a planilha (${reserva ? 'segue com a última leitura boa' : 'sem leitura boa'}):`,
        error instanceof Error ? error.message : String(error)
      );
    }
  }
  const config: FreteConfig = reserva ?? { ...CONFIG_PADRAO, semLeitura: true };
  cache = { url: endereco, until: agora + (Date.now() - inicio) + (reserva ? FAIL_TTL_MS : 5_000), config };
  return config;
}

/** Quantidades que o cliente pode escolher (em ordem). */
export function frascosDisponiveis(config: FreteConfig): number[] {
  return Object.keys(config.caixas).map(Number).filter((n) => n >= 1 && n <= MAX_FRASCOS).sort((a, b) => a - b);
}
