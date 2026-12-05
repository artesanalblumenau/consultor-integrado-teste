// Fotos de tela do chat (antes/depois). Só para conferência; não faz parte do site.
import { chromium } from 'playwright';
const [base, prefix] = process.argv.slice(2);
const browser = await chromium.launch();
const sizes = [['celular', { width: 370, height: 760 }, true], ['computador', { width: 900, height: 700 }, false]];
const escala = 1;
for (const [name, viewport, mobile] of sizes) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: escala });
  const page = await ctx.newPage();
  const pesadas = [];
  page.on('response', (r) => { const u = r.url(); if (/\.(png|webp|jpg)/i.test(u)) pesadas.push(`${r.status()} ${u.split('/').pop()}`); });
  await page.route('**/api/config', (r) => r.fulfill({ json: { consultantEnabled: true } }));
  await page.goto(`${base}/consultor-embed.html?ab-embed=1`, { waitUntil: 'load' });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `fotos/${prefix}-${name}.png` });
  console.log(prefix, name, JSON.stringify(pesadas));
  await ctx.close();
}
await browser.close();
