// Fotos de tela do chat (antes/depois). Só para conferência; não faz parte do site.
import { chromium } from 'playwright';
const [base, prefix] = process.argv.slice(2);
const browser = await chromium.launch();
const sizes = [['celular', { width: 366, height: 640 }, true], ['computador-normal', { width: 420, height: 620 }, false], ['computador-pequeno-ampliado', { width: 976, height: 700 }, false], ['computador-ampliado', { width: 1200, height: 760 }, false]];
const escala = 1;
for (const [name, viewport, mobile] of sizes) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: escala });
  const page = await ctx.newPage();
  const pesadas = [];
  page.on('response', (r) => { const u = r.url(); if (/\.(png|webp|jpg)/i.test(u)) pesadas.push(`${r.status()} ${u.split('/').pop()}`); });
  await page.route('**/api/config', (r) => r.fulfill({ json: { consultantEnabled: true } }));
  await page.goto(`${base}/consultor-embed?ab-embed=1`, { waitUntil: 'load' });
  await page.waitForTimeout(4000);
  if (name.includes('ampliado')) { await page.click('[aria-label="Ampliar tamanho do chat"]'); await page.waitForTimeout(1500); }
  await page.screenshot({ path: `fotos/${prefix}-${name}.png` });
  console.log(prefix, name, JSON.stringify(pesadas));
  await ctx.close();
}
await browser.close();
