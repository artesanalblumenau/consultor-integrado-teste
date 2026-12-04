/**
 * Notas mostradas no card do perfume: TODAS as notas, por parte (topo, coração, fundo),
 * com as notas encontradas na busca do cliente destacadas.
 */
export interface CardNote {
  name: string;
  highlighted: boolean;
}

export interface CardNoteGroup {
  label: string;
  notes: CardNote[];
}

const plain = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function buildCardNoteGroups(
  pyramid: { top: string[]; heart: string[]; base: string[] } | null | undefined,
  notesText: string | null | undefined,
  highlightedNotes: string[] = []
): CardNoteGroup[] {
  const wanted = new Set(highlightedNotes.map(plain));
  if (pyramid && (pyramid.top.length || pyramid.heart.length || pyramid.base.length)) {
    const parts: Array<[string, string[]]> = [['Topo', pyramid.top], ['Coração', pyramid.heart], ['Fundo', pyramid.base]];
    return parts
      .filter(([, notes]) => notes.length > 0)
      .map(([label, notes]) => ({
        label,
        notes: notes.map((name) => ({ name, highlighted: wanted.has(plain(name)) })),
      }));
  }
  const text = (notesText ?? '').trim();
  return text ? [{ label: '', notes: [{ name: text, highlighted: false }] }] : [];
}
