/**
 * Procura a imagem de um perfume novo testando VÁRIOS endereços ao mesmo tempo (em lotes),
 * e escolhe sempre o primeiro da lista que existe. Antes era um por um, e a foto piscava e demorava.
 * A mesma função existe na página do catálogo (public/site/index.html, encontrarPrimeiraImagem).
 */
export async function findFirstLoadable(
  candidates: string[],
  start: number,
  test: (url: string) => Promise<boolean>,
  batchSize = 8
): Promise<number> {
  for (let i = start; i < candidates.length; i += batchSize) {
    const batch = candidates.slice(i, i + batchSize);
    const results = await Promise.all(batch.map((url) => test(url).catch(() => false)));
    const found = results.indexOf(true);
    if (found >= 0) return i + found;
  }
  return -1;
}

/** Testa no navegador se uma imagem existe (sem mostrar nada na tela). */
export function browserImageExists(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}
