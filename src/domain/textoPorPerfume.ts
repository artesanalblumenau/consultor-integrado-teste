// Pedido do Luciano (15/12, 19h03): resposta com vários perfumes ("qual a fixação deles?") num bloco
// corrido deixava os nomes embaralhados. Só na TELA: com 2 ou mais perfumes no texto, cada frase que
// cita um perfume começa um parágrafo e o código + nome fica em negrito. O texto do servidor não muda
// (continua sem "**"). Com 0 ou 1 perfume, o texto fica exatamente como veio.

export interface TrechoTexto {
  texto: string;
  negrito?: boolean;
}

const CODIGO = /\bAB[MFU]\d{2,4}\b/gi;

function escapar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Junta as frases: cada frase com perfume abre um parágrafo; o que vem depois do último fica à parte. */
function separarPorPerfume(texto: string): string {
  return texto
    .split('\n')
    .map((linha) => {
      if (!new RegExp(CODIGO.source, 'i').test(linha)) return linha;
      const frases = linha.split(/(?<=[.!?;])\s+(?=\S)/);
      const blocos: string[] = [];
      let atual = '';
      for (const frase of frases) {
        const temCodigo = new RegExp(CODIGO.source, 'i').test(frase);
        if (atual && temCodigo) {
          blocos.push(atual);
          atual = frase;
        } else {
          atual = atual ? `${atual} ${frase}` : frase;
        }
      }
      if (atual) blocos.push(atual);
      // Frases finais sem perfume ("É estimativa, não regra.") saem do parágrafo do último perfume, mas só
      // quando os outros perfumes foram descritos numa frase só cada um. Se cada perfume tem mais frases
      // (teste do Luciano 15/12 19h47), a frase final é do último perfume e fica com ele.
      const temCodigo = (frase: string) => new RegExp(CODIGO.source, 'i').test(frase);
      const sentencas = (bloco: string) => bloco.split(/(?<=[.!?;])\s+(?=\S)/);
      const outrosComPerfume = blocos.slice(0, -1).filter(temCodigo);
      const outrosSoUmaFrase = outrosComPerfume.length > 0 && outrosComPerfume.every((bloco) => sentencas(bloco).every(temCodigo));
      const ultimo = blocos[blocos.length - 1];
      if (blocos.length > 1 && ultimo && outrosSoUmaFrase) {
        const partes = ultimo.split(/(?<=[.!?;])\s+(?=\S)/);
        let corte = partes.length;
        while (corte > 1 && !new RegExp(CODIGO.source, 'i').test(partes[corte - 1])) corte--;
        if (corte < partes.length) {
          blocos[blocos.length - 1] = partes.slice(0, corte).join(' ');
          blocos.push(partes.slice(corte).join(' '));
        }
      }
      return blocos.join('\n\n');
    })
    .join('\n');
}

export function formatarTextoPorPerfume(
  texto: string,
  produtos: ReadonlyArray<{ code?: string | null; id?: string | null; inspirationName?: string | null }> = []
): TrechoTexto[] {
  if (!texto) return [{ texto }];
  const codigos = new Set((texto.match(CODIGO) ?? []).map((c) => c.toUpperCase()));
  if (codigos.size < 2) return [{ texto }];

  const nomes = new Map<string, string>();
  for (const p of produtos) {
    const code = String(p.code ?? p.id ?? '').trim().toUpperCase();
    const nome = String(p.inspirationName ?? '').trim();
    if (code && nome && !nomes.has(code)) nomes.set(code, nome);
  }

  const separado = separarPorPerfume(texto);
  const trechos: TrechoTexto[] = [];
  const feitos = new Set<string>();
  const achar = new RegExp(CODIGO.source, 'gi');
  let posicao = 0;
  let m: RegExpExecArray | null;
  while ((m = achar.exec(separado))) {
    const code = m[0].toUpperCase();
    if (feitos.has(code)) continue;
    feitos.add(code);
    let fim = m.index + m[0].length;
    const nome = nomes.get(code);
    if (nome) {
      const depois = separado.slice(fim);
      const comNome = new RegExp(`^(\\s*(?:—|–|-)\\s*${escapar(nome)}|\\s*\\(${escapar(nome)}\\)|\\s+${escapar(nome)})(?![\\p{L}\\d])`, 'iu').exec(depois);
      if (comNome) fim += comNome[0].length;
    }
    if (m.index > posicao) trechos.push({ texto: separado.slice(posicao, m.index) });
    trechos.push({ texto: separado.slice(m.index, fim), negrito: true });
    posicao = fim;
    achar.lastIndex = fim;
  }
  const resto = separado.slice(posicao);
  if (resto) trechos.push({ texto: resto });
  return trechos;
}
