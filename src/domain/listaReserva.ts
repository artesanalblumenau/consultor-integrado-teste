/**
 * "Gerador" da lista de perfumes (Luciano 27/12): o Google caiu ou travou → o site usa a última lista boa.
 * O arquivo site/reserva/perfumes.json é refeito a cada publicação (plugin no vite.config.ts); a cópia do git é a reserva dela.
 */
export interface ListaReserva { quando: string; linhas: string[][] }
/** Menos que isto = planilha quebrada ou pela metade: não vira reserva. */
export const MINIMO_DE_LINHAS = 50;

export function montarReserva(linhas: unknown, quando: Date): ListaReserva | null {
  if (!Array.isArray(linhas) || !linhas.every(Array.isArray)) return null;
  const cheias = (linhas as unknown[][]).map((l) => l.map((c) => String(c ?? ''))).filter((l) => l.some((c) => c.trim()));
  if (cheias.length < MINIMO_DE_LINHAS || !/c[oó]d/i.test(cheias[0]?.join(' ') ?? '')) return null;
  return { quando: quando.toISOString(), linhas: cheias };
}

export function lerReserva(dados: unknown): string[][] | null {
  const d = dados as Partial<ListaReserva> | null;
  return montarReserva(d?.linhas, new Date(0))?.linhas ?? null;
}
