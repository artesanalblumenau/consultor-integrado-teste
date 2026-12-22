// Regras do TEMA LIVRE (Luciano 22/12/2026): um tema que ele monta sozinho, só trocando imagens e textos.
// Ele sobe na pasta public/site/imagens/temas/livre imagens com estes nomes: fundo, fundo-mobile, enfeite, rodape.
// Usado pelo ajudante (scripts/organizar-tema-livre.ts) e pela lista da publicação (vite.config.ts → lista.json).

export type PecaLivre = 'fundo' | 'fundo-mobile' | 'enfeite' | 'rodape';
export interface PadraoLivre { largura: number; altura: number; transparente: boolean; onde: string }

export const PECAS_LIVRE: Record<PecaLivre, PadraoLivre> = {
  fundo: { largura: 2048, altura: 832, transparente: false, onde: 'foto do computador' },
  'fundo-mobile': { largura: 1080, altura: 1000, transparente: false, onde: 'foto do celular' },
  enfeite: { largura: 300, altura: 300, transparente: true, onde: 'enfeite dos cards' },
  rodape: { largura: 600, altura: 600, transparente: true, onde: 'figura do rodapé' },
};
export const EXTENSOES_LIVRE = ['webp', 'png', 'jpg', 'jpeg'] as const;

/** "Fundo Celular.PNG" → "fundo-mobile"; "Rodapé.png" → "rodape"; nome que não é do tema → null. */
export function pecaLivre(arquivo: string): PecaLivre | null {
  const m = arquivo.match(/^(.*)\.([a-z0-9]+)$/i);
  if (!m || !(EXTENSOES_LIVRE as readonly string[]).includes(m[2].toLowerCase())) return null;
  const palavras: string[] = m[1].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z]+/g) ?? [];
  const tem = (...p: string[]) => p.some((x) => palavras.includes(x));
  const achadas: PecaLivre[] = [];
  if (tem('fundo')) achadas.push(tem('mobile', 'celular', 'cel') ? 'fundo-mobile' : 'fundo');
  if (tem('enfeite')) achadas.push('enfeite');
  if (tem('rodape')) achadas.push('rodape');
  return achadas.length === 1 ? achadas[0] : null;
}

/** O que existe na pasta: { fundo: "fundo.webp", "fundo-mobile": "...", ... }. O .webp do ajudante vale antes do original. */
export function listaLivre(arquivos: string[]): Partial<Record<PecaLivre, string>> {
  const lista: Partial<Record<PecaLivre, string>> = {};
  for (const a of [...arquivos].sort()) {
    const p = pecaLivre(a);
    if (p && (!lista[p] || a === `${p}.webp`)) lista[p] = a;
  }
  return lista;
}

/** Aviso em português quando a imagem foge do padrão. Null = está certo. */
export function avisoLivre(peca: PecaLivre, largura: number, altura: number, temTransparencia: boolean): string | null {
  const p = PECAS_LIVRE[peca];
  if (!largura || !altura) return 'não consegui ler o tamanho.';
  if (p.transparente) return temTransparencia ? null : 'o fundo não é transparente: vai aparecer um quadrado em volta. Peça ao GPT "PNG com fundo transparente de verdade".';
  const avisos: string[] = [];
  const proporcao = largura / altura, certa = p.largura / p.altura;
  if (Math.abs(proporcao - certa) / certa > 0.03) avisos.push(`tem ${largura} × ${altura}; o padrão é ${p.largura} × ${p.altura}. O site corta a sobra ${proporcao < certa ? 'em cima e embaixo' : 'dos lados'}`);
  if (largura < p.largura * 0.7) avisos.push('é pequena e pode ficar embaçada');
  return avisos.length ? `${avisos.join('; ')}.` : null;
}
