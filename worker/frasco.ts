import partes from './frascoAb.json';
import { CORES_ROTULO, corDaFamilia } from '../src/domain/vitrineAb.ts';

/**
 * Frasco AB desenhado na hora: /api/frasco/ABF031.svg?cor=vinho (Luciano 01/01/2027: "sem eu ter que estar fazendo um por um").
 * A foto do frasco, a assinatura e as letras são as mesmas dos montadores; as letras já vão desenhadas (não dependem da fonte do aparelho).
 * worker/frascoAb.json: w, h, foto (webp), fixo (assinatura, "Contratipo", "Perfume Inspirado", "60ml"), upm e letras (código).
 */
type Partes = { w: number; h: number; foto: string; fixo: string; upm: number; letras: Record<string, [number, string]> };
const P = partes as unknown as Partes;

const claro = (cor: string) => {
  const n = parseInt(cor.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 140;
};

export function desenharFrasco(codigo: string, nomeDaCor?: string | null): string {
  const cod = String(codigo ?? '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const pedida = String(nomeDaCor ?? '');
  const cor = /^[0-9a-f]{6}$/.test(pedida) ? `#${pedida}` : CORES_ROTULO[pedida] ?? CORES_ROTULO[corDaFamilia('')];
  const letras = [...cod].map((c) => P.letras[c]).filter(Boolean);
  const largura = letras.reduce((s, l) => s + l[0], 0) || 1;
  const e = Math.min(82 / P.upm, 440 / largura);
  let x = P.w / 2 - (largura * e) / 2, texto = '';
  for (const [w, d] of letras) { texto += `<path transform="translate(${x.toFixed(1)} 662) scale(${e.toFixed(4)} ${(-e).toFixed(4)})" d="${d}"/>`; x += w * e; }
  const rotulo = `M11 440Q${P.w / 2} 466 ${P.w - 9} 441L${P.w - 10} 849Q${P.w / 2} 906 10 845Z`;
  const luz = ([[0, '#000', 0.42], [0.1, '#000', 0.08], [0.3, '#fff', 0.2], [0.45, '#fff', 0.02], [0.75, '#fff', 0.12], [0.92, '#000', 0.1], [1, '#000', 0.42]] as const)
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${P.w}" height="${P.h}" viewBox="0 0 ${P.w} ${P.h}"><defs><linearGradient id="l">${luz}</linearGradient></defs>` +
    `<image width="${P.w}" height="${P.h}" href="${P.foto}"/><path d="${rotulo}" fill="${cor}"/><path d="${rotulo}" fill="url(#l)"/>` +
    `<g fill="${claro(cor) ? '#111' : '#fff'}">${P.fixo}${texto}</g></svg>`;
}

export function handleFrasco(path: string, url: URL): Response {
  const m = /^\/api\/frasco\/([A-Za-z0-9-]{1,12})\.svg$/.exec(path);
  if (!m) return new Response('Frasco não encontrado.', { status: 404 });
  return new Response(desenharFrasco(m[1], url.searchParams.get('cor')), {
    // A cor e o código estão no endereço: o aparelho pode guardar por bastante tempo.
    headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=2592000', 'X-Content-Type-Options': 'nosniff' },
  });
}
