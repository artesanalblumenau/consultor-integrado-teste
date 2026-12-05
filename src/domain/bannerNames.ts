// Regras do ajudante automático dos banners (scripts/organizar-banners.ts).
// O dono sobe na pasta public/site/banners uma imagem com o número do banner (1 a 5) no nome;
// "mobile" ou "celular" no nome = versão do celular. O ajudante grava como N.webp ou N-mobile.webp.

export interface BannerTarget {
  slot: number;
  mobile: boolean;
  target: string;
}

export const BANNER_SLOTS = 5;
export const BANNER_IMAGE_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'] as const;
export const BANNER_STANDARD = {
  desktop: { width: 2048, height: 576, label: 'computador' },
  mobile: { width: 1080, height: 1200, label: 'celular' },
} as const;

export function bannerTargetName(fileName: string): BannerTarget | null {
  const match = fileName.match(/^(.*)\.([a-z0-9]+)$/i);
  if (!match) return null;
  const [, stem, ext] = match;
  if (!(BANNER_IMAGE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())) return null;
  const numbers = stem.match(/\d+/g) ?? [];
  if (numbers.length !== 1) return null;
  const slot = Number(numbers[0]);
  if (!Number.isInteger(slot) || slot < 1 || slot > BANNER_SLOTS) return null;
  const mobile = /mobile|celular|\bcel\b/i.test(stem);
  return { slot, mobile, target: `${slot}${mobile ? '-mobile' : ''}.webp` };
}

/** Aviso em português quando a imagem foge do formato padrão (tolerância de 3%). Null = está certo. */
export function bannerShapeWarning(width: number, height: number, mobile: boolean): string | null {
  const standard = mobile ? BANNER_STANDARD.mobile : BANNER_STANDARD.desktop;
  if (!width || !height) return `Não consegui ler o tamanho da imagem do ${standard.label}.`;
  const ratio = width / height;
  const expected = standard.width / standard.height;
  if (Math.abs(ratio - expected) / expected <= 0.03) return null;
  return `A imagem do ${standard.label} tem ${width} × ${height}; o padrão é ${standard.width} × ${standard.height}. Ela vai aparecer inteira, mas com faixas escuras nos lados ou em cima e embaixo.`;
}
