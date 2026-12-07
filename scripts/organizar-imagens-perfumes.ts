// Ajudante automático das fotos de perfume. Roda no GitHub (workflow "Fotos de perfume automáticas")
// quando o dono sobe .png/.jpg em public/site/imagens/<masculinos|femininos|unissex>/.
// Converte para .webp com o mesmo nome e apaga o original (regras em src/domain/perfumeImageAutomation.ts).
// Uso: ARQUIVOS_ALTERADOS="<lista>" npx tsx scripts/organizar-imagens-perfumes.ts
import fs from 'node:fs';
import { organizePerfumeImages, protectedPerfumeImagePaths } from '../src/domain/perfumeImageAutomation';
import { LOCAL_CATALOG_IMAGE_MAPS } from '../src/domain/localCatalogImageMaps';

// sharp só é instalado no GitHub pelo workflow (não é dependência do site); por isso o import dinâmico.
const sharpModule: string = 'sharp';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sharp: any = (await import(sharpModule)).default;

// As fotos dos cards têm por volta de 700 px de altura; foto maior que 1000 px é reduzida (nunca aumentada).
const convert = (file: string): Promise<Buffer> =>
  sharp(file)
    .rotate()
    .resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();

const report = await organizePerfumeImages({
  root: process.cwd(),
  changed: (process.env.ARQUIVOS_ALTERADOS ?? '').split('\n'),
  protectedPaths: protectedPerfumeImagePaths(LOCAL_CATALOG_IMAGE_MAPS),
  convert,
});

const text = report.lines.length ? report.lines.join('\n') : 'Nenhuma foto .png/.jpg nova para converter.';
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Fotos de perfume\n\n${text.split('\n').map((l) => `- ${l}`).join('\n')}\n`);
}
