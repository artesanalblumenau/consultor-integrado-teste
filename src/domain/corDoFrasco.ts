/**
 * Cor do rótulo do frasco AB tirada da FOTO do original (Luciano 01/01/2027: "ficar mais próxima ao frasco original").
 * Recebe os pontos da foto (RGBA) e devolve a cor que mais aparece no corpo do frasco, sem contar vidro branco e brilho.
 */
type Grupo = { peso: number; r: number; g: number; b: number; n: number };
export function corPrincipal(px: Uint8Array | Uint8ClampedArray, largura: number, altura: number): string | null {
  const grupos = new Map<string, Grupo>();
  let total = 0, claros = 0;
  // A tampa fica fora: conta do primeiro terço para baixo.
  for (let y = Math.round(altura * 0.34); y < Math.round(altura * 0.97); y++) {
    for (let x = 0; x < largura; x++) {
      const i = (y * largura + x) * 4;
      if (px[i + 3] < 200) continue;
      const r = px[i], g = px[i + 1], b = px[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b), vivo = max - min, luz = (max + min) / 2;
      total++;
      if (luz > 225 && vivo < 22) { claros++; continue; }
      let h = 0;
      if (vivo) h = max === r ? ((g - b) / vivo + 6) % 6 : max === g ? (b - r) / vivo + 2 : (r - g) / vivo + 4;
      const sat = max ? vivo / max : 0;
      const chave = vivo < 26 || (max < 60 && vivo < 34) ? `n${Math.floor(luz / 64)}` : `c${Math.floor((h * 60 + 12) / 24) % 15}-${Math.floor(luz / 86)}`;
      const k = grupos.get(chave) ?? { peso: 0, r: 0, g: 0, b: 0, n: 0 };
      // Cor viva vale mais que cinza de vidro; preto cheio também vale.
      k.peso += chave[0] === 'c' ? 1 + 2.2 * sat : luz < 64 ? 1.15 : 0.45;
      k.r += r; k.g += g; k.b += b; k.n++;
      grupos.set(chave, k);
    }
  }
  if (!total) return null;
  const melhor = [...grupos.values()].sort((a, b) => b.peso - a.peso)[0];
  if (!melhor || (claros > total * 0.7 && melhor.n < total * 0.12)) return 'f2eee6';
  return [melhor.r, melhor.g, melhor.b].map((v) => Math.round(v / melhor.n).toString(16).padStart(2, '0')).join('');
}
