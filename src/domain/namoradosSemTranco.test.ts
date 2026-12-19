// Dia dos Namorados sem "tranco" (Luciano 19/12/2026 17h24: "o coraçãozinho vai pra frente e um pouco pra trás").
// O GPT desenhou o coração em lugares diferentes em cada quadro (no 7 o corpo estava ~18% mais à esquerda): na corrida
// ele dava um pulinho para trás a cada volta. Agora o corpo do coração (e a camisa do Cupido correndo) fica no MESMO
// lugar em todos os quadros. Mede de verdade os pixels das imagens publicadas.
import test from 'node:test';
import assert from 'node:assert/strict';

const pasta = new URL('../../public/site/imagens/temas/namorados/', import.meta.url);

async function abrirSharp(): Promise<any> {
  const nome = 'sharp'; // vem junto com o wrangler (npm ci instala); sem ele o teste é pulado
  try { return (await import(nome)).default; } catch { return null; }
}

// Centro (x, de 0 a 1) do vermelho do corpo: coração = 60% de cima da figura; Cupido = faixa da camisa.
async function centro(sharp: any, arquivo: string, tipo: 'coracao' | 'cupido'): Promise<number> {
  const { data, info } = await sharp(new URL(arquivo, pasta).pathname).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;
  const vermelho = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return data[i + 3] > 200 && data[i] > 150 && data[i + 1] < 90 && data[i + 2] < 100;
  };
  let topo = h, base = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (vermelho(x, y)) { if (y < topo) topo = y; if (y > base) base = y; }
  const [y0, y1] = tipo === 'coracao' ? [topo, topo + Math.floor((base - topo) * 0.6)] : [Math.floor(h * 0.23), Math.floor(h * 0.68)];
  let soma = 0, n = 0;
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (vermelho(x, y)) { soma += x; n++; }
  return soma / n / w;
}

test('Namorados: o corpo do coração fica no mesmo lugar nos 9 quadros (sem ir para frente e para trás)', async (t) => {
  const sharp = await abrirSharp();
  if (!sharp) { t.skip('sharp não instalado'); return; }
  const c: number[] = [];
  for (let i = 1; i <= 9; i++) c.push(await centro(sharp, `coracao-correndo-${i}.webp`, 'coracao'));
  const espalhado = Math.max(...c) - Math.min(...c);
  // Antes: ~19% da largura (quadro 7). Agora: menos de 2%.
  assert.ok(espalhado < 0.02, `coração muda de lugar entre os quadros: ${c.map((v) => v.toFixed(3)).join(', ')}`);
});

test('Namorados: o Cupido correndo também fica no mesmo lugar nos 9 quadros', async (t) => {
  const sharp = await abrirSharp();
  if (!sharp) { t.skip('sharp não instalado'); return; }
  const c: number[] = [];
  for (let i = 1; i <= 9; i++) c.push(await centro(sharp, `cupido-correndo-${i}.webp`, 'cupido'));
  const espalhado = Math.max(...c) - Math.min(...c);
  assert.ok(espalhado < 0.02, `Cupido muda de lugar entre os quadros: ${c.map((v) => v.toFixed(3)).join(', ')}`);
});
