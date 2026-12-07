// Ajudante automático das fotos de perfume (pedido do dono, 07/12).
// O dono sobe .png/.jpg/.jpeg em public/site/imagens/<masculinos|femininos|unissex>/ pelo site do GitHub;
// o workflow "Fotos de perfume automáticas" roda scripts/organizar-imagens-perfumes.ts, que usa esta lógica:
// converte para .webp com o MESMO nome (o consultor e o catálogo procuram .webp primeiro) e apaga o original.
// Só mexe no que o dono acabou de subir; arquivos que o mapa fixo aponta (ex.: ABM070_Oud_Wood.png) ficam como estão.
import fs from 'node:fs';
import path from 'node:path';
import type { CatalogImageMaps } from './realCatalog.ts';

export const PERFUME_IMAGE_FOLDERS = ['masculinos', 'femininos', 'unissex'] as const;
const CONVERTIBLE = /^(.+)\.(png|jpe?g)$/i;

/** Caminho do .webp que deve substituir o arquivo subido; null = não é foto de perfume a converter. */
export function perfumeImageTarget(filePath: string): string | null {
  const parts = filePath.trim().replace(/\\/g, '/').split('/');
  if (parts.length !== 5) return null;
  const [a, b, c, folder, name] = parts;
  if (a !== 'public' || b !== 'site' || c !== 'imagens') return null;
  if (!(PERFUME_IMAGE_FOLDERS as readonly string[]).includes(folder)) return null;
  const m = name.match(CONVERTIBLE);
  if (!m) return null;
  return `public/site/imagens/${folder}/${m[1]}.webp`;
}

/** Arquivos que o mapa fixo (index.html = localCatalogImageMaps.ts) aponta: nunca renomear nem apagar. */
export function protectedPerfumeImagePaths(maps: CatalogImageMaps): Set<string> {
  const all = [...Object.values(maps.byCode ?? {}), ...Object.values(maps.unisexByName ?? {})];
  return new Set(all.map((p) => `public/site/${p.replace(/^\/?(site\/)?/, '')}`));
}

export interface OrganizeOptions {
  root: string;
  changed: string[];
  protectedPaths: Set<string>;
  convert: (absoluteFile: string) => Promise<Buffer>;
}

export async function organizePerfumeImages(opts: OrganizeOptions): Promise<{ changed: boolean; lines: string[] }> {
  const lines: string[] = [];
  let changed = false;
  for (const rel of [...new Set(opts.changed.map((f) => f.trim()).filter(Boolean))]) {
    const target = perfumeImageTarget(rel);
    if (!target) continue;
    const src = path.join(opts.root, rel);
    if (!fs.existsSync(src)) continue;
    const name = path.basename(rel);
    if (opts.protectedPaths.has(rel)) {
      lines.push(`ℹ️ ${name}: o mapa fixo do catálogo aponta para este arquivo; deixei como está.`);
      continue;
    }
    let out: Buffer;
    try {
      out = await opts.convert(src);
    } catch {
      lines.push(`❌ ${name}: não consegui abrir (arquivo com defeito?). Nada foi apagado.`);
      continue;
    }
    const dest = path.join(opts.root, target);
    const replaced = fs.existsSync(dest);
    const tmp = `${dest}.tmp`;
    fs.writeFileSync(tmp, out);
    fs.rmSync(src);
    fs.renameSync(tmp, dest);
    changed = true;
    lines.push(
      `✅ ${name} → ${path.basename(target)} (${Math.round(out.length / 1024)} KB); original apagado` +
        (replaced ? '; substituiu a foto antiga de mesmo nome' : ''),
    );
  }
  return { changed, lines };
}
