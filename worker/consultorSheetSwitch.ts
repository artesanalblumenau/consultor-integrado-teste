/**
 * Chave do consultor pela planilha "MENSAGENS DO SITE" (linha "Consultor", coluna STATUS),
 * lida pelo mesmo Apps Script do letreiro e do rodapé (campo statusConsultor).
 * Só desliga com "desativado" explícito. Falha, demora ou resposta estranha → consultor ligado.
 * Guarda o resultado por 1 minuto (falha: 30 s) para não ler a planilha a cada mensagem.
 * Cada pedido faz a sua própria leitura (nunca espera a leitura de outro cliente): na Cloudflare, uma leitura
 * compartilhada cortada no meio prendia todos os clientes seguintes daquele servidor (erro 1101, 08/12).
 */
const OK_TTL_MS = 60_000;
const FAIL_TTL_MS = 30_000;
const TIMEOUT_MS = 3_000;

let cache: { url: string; until: number; off: boolean } | null = null;
/** WhatsApp dos pedidos trocado na aba "Informações" (Luciano 24/12); '' = o de sempre. Falha na leitura guarda o último lido. */
let whatsapp = '';
const NUMERO_DO_SITE = '5547999321202';

export function resetSheetSwitchCache(): void {
  cache = null;
  whatsapp = '';
}

/** Troca o número da loja no texto da resposta do chat (JSON), quando o Luciano escolheu outro na planilha. */
export function trocarWhatsapp(texto: string): string {
  return whatsapp && whatsapp !== NUMERO_DO_SITE ? texto.replaceAll(`wa.me/${NUMERO_DO_SITE}`, `wa.me/${whatsapp}`) : texto;
}

async function readSheet(url: string): Promise<{ off: boolean; ok: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('planilha demorou')), TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([fetch(url, { redirect: 'follow' }), timeout]);
    if (!res.ok) throw new Error(`planilha respondeu ${res.status}`);
    const data = (await Promise.race([res.json(), timeout])) as { statusConsultor?: unknown; informacoes?: { whatsapp?: unknown } | null };
    const numero = String(data?.informacoes?.whatsapp ?? '');
    whatsapp = /^55[1-9]\d(9\d{8}|[2-5]\d{7})$/.test(numero) ? numero : '';
    const status = String(data?.statusConsultor ?? '').trim().toLowerCase();
    return { off: status === 'desativado', ok: true };
  } catch (error) {
    console.warn('[consultor] não deu para ler a chave da planilha (consultor segue ligado):', error instanceof Error ? error.message : String(error));
    return { off: false, ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/** true quando a planilha diz que o consultor está DESATIVADO. */
export async function sheetSaysConsultantOff(url: string): Promise<boolean> {
  const now = Date.now();
  if (cache && cache.url === url && now < cache.until) return cache.off;
  const { off, ok } = await readSheet(url);
  cache = { url, until: Date.now() + (ok ? OK_TTL_MS : FAIL_TTL_MS), off };
  return off;
}
