// Ajudante automático dos banners. Roda no GitHub (workflow "Banners automáticos") quando o dono
// sobe uma imagem em public/site/banners. Converte para N.webp / N-mobile.webp (ou pais.webp / pais-mobile.webp...), apaga o original e
// as versões antigas do mesmo banner, e avisa se o formato foge do padrão.
// Uso: ARQUIVOS_ALTERADOS="<lista>" npx tsx scripts/organizar-banners.ts [pasta]
import fs from 'node:fs';
import path from 'node:path';
import { BANNER_DATAS, BANNER_SLOTS, BANNER_STANDARD, LUGARES_TEMPORARIOS, bannerShapeWarning, bannerTargetName } from '../src/domain/bannerNames';

// sharp só é instalado no GitHub pelo workflow (não é dependência do site); por isso o import dinâmico.
const sharpModule: string = 'sharp';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sharp: any = (await import(sharpModule)).default;

const dir = path.resolve(process.argv[2] ?? 'public/site/banners');
const MAX_BYTES = 450 * 1024;
const report: string[] = [];
// Arquivos que o dono acabou de subir: se houver mais de um para o mesmo banner, vale o enviado agora.
const changed = new Set(
  (process.env.ARQUIVOS_ALTERADOS ?? '').split('\n').map((f) => path.basename(f.trim())).filter(Boolean),
);

const groups = new Map<string, string[]>();
for (const file of fs.readdirSync(dir).sort()) {
  const t = bannerTargetName(file);
  if (!t) continue;
  groups.set(t.target, [...(groups.get(t.target) ?? []), file]);
}

for (const [target, list] of groups) {
  const mobile = target.includes('-mobile');
  const standard = mobile ? BANNER_STANDARD.mobile : BANNER_STANDARD.desktop;
  const chosen =
    list.find((f) => changed.has(f) && f !== target) ??
    list.find((f) => changed.has(f)) ??
    list.find((f) => f !== target) ??
    target;
  const src = path.join(dir, chosen);
  let meta: { width?: number; height?: number };
  try {
    meta = await sharp(src).metadata();
  } catch {
    report.push(`❌ Banner ${target.replace('.webp', '')}: não consegui abrir ${chosen} (arquivo com defeito?). Nada foi apagado.`);
    continue;
  }
  const warning = bannerShapeWarning(meta.width ?? 0, meta.height ?? 0, mobile);
  if (warning) report.push(`⚠️ Banner ${target.replace('.webp', '')}: ${warning}`);
  const tooWide = (meta.width ?? 0) > standard.width * 1.25;
  const needsWork = chosen !== target || list.length > 1 || fs.statSync(src).size > MAX_BYTES || tooWide;
  if (!needsWork) continue;
  let img = sharp(src).rotate();
  if (tooWide) img = img.resize({ width: standard.width });
  const out = await img.webp({ quality: 85 }).toBuffer();
  const tmp = path.join(dir, `${target}.tmp`);
  fs.writeFileSync(tmp, out);
  for (const f of list) fs.rmSync(path.join(dir, f));
  fs.renameSync(tmp, path.join(dir, target));
  const removed = list.filter((f) => f !== target);
  report.push(
    `✅ Banner ${target.replace('.webp', '')}: ${chosen} → ${target} (${Math.round(out.length / 1024)} KB)` +
      (removed.length ? `; apagado: ${removed.join(', ')}` : ''),
  );
}

for (const nome of [...Array.from({ length: BANNER_SLOTS }, (_, i) => String(i + 1)), ...Object.keys(BANNER_DATAS), ...LUGARES_TEMPORARIOS.map((l) => `temporario-${l}`)]) {
  const temPc = fs.existsSync(path.join(dir, `${nome}.webp`));
  const temCelular = fs.existsSync(path.join(dir, `${nome}-mobile.webp`));
  if (temPc === temCelular) continue; // tem os dois, ou não tem nenhum (espaço vazio: não aparece no site)
  report.push(`ℹ️ Banner ${nome}: falta a imagem do ${temPc ? 'celular' : 'computador'}; o site usa a do ${temPc ? 'computador' : 'celular'}.`);
}

const text = report.length ? report.join('\n') : 'Banners já estavam certos; nada a fazer.';
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Banners\n\n${text.split('\n').map((l) => `- ${l}`).join('\n')}\n`);
}
