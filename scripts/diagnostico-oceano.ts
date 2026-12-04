// Só leitura: lista perfumes do catálogo real com notas/família ligadas a mar/oceano.
import { getRealCatalogSnapshot } from '../server/catalogService.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
const termos = /\b(ocean\w*|mar|marinh\w*|maresia|aquatic\w*|aquatico\w*|agua\w*|salin\w*|sal|ozon\w*|brisa\w*|praia|algas?)\b/;
const snap = await getRealCatalogSnapshot();
console.log('TOTAL', snap.products.length, 'disponíveis', snap.availableProducts.length);
const familias = new Map<string, number>();
for (const p of snap.products) familias.set(p.familyLabel, (familias.get(p.familyLabel) ?? 0) + 1);
console.log('FAMILIAS', JSON.stringify([...familias.entries()].sort((a, b) => b[1] - a[1])));
for (const p of snap.products) {
  const fam = normalizeSearchableText(p.familyLabel ?? '');
  const notas = normalizeSearchableText(`${p.notesText ?? ''} ${[...(p.pyramid?.top ?? []), ...(p.pyramid?.heart ?? []), ...(p.pyramid?.base ?? [])].join(' ')}`);
  const desc = normalizeSearchableText(p.description ?? '');
  const onde = [termos.test(fam) && 'FAMILIA', termos.test(notas) && 'NOTAS', termos.test(desc) && 'DESCRICAO'].filter(Boolean);
  if (onde.length) {
    const achados = [...new Set([...(`${fam} ${notas} ${desc}`.match(new RegExp(termos.source, 'g')) ?? [])])];
    console.log('ACHOU', JSON.stringify({ codigo: p.code, genero: p.genderProfile, disp: p.availabilityStatus, familia: p.familyLabel, onde, palavras: achados }));
  }
}
// Fotografia mínima do catálogo (para testes com dados reais): código, gênero, família, notas, disponibilidade.
for (const p of snap.products) {
  console.log('PROD ' + JSON.stringify({ c: p.code, g: p.genderProfile, f: p.familyLabel, n: p.notesText ?? '', t: p.pyramid?.top ?? [], h: p.pyramid?.heart ?? [], b: p.pyramid?.base ?? [], d: p.availabilityStatus, i: p.intensity, nome: p.inspirationName ?? null }));
}
