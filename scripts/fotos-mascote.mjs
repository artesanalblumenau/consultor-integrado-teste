// Fotos de tela do chat (antes/depois). Só para conferência; não faz parte do site.
import { chromium } from 'playwright';
const [base, prefix] = process.argv.slice(2);
const browser = await chromium.launch();
const sizes = [['celular', { width: 390, height: 844 }, true], ['computador', { width: 1366, height: 800 }, false]];
for (const [name, viewport, mobile] of sizes) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const pesadas = [];
  page.on('response', (r) => { const u = r.url(); if (/aistudio|mascote/i.test(u)) pesadas.push(`${r.status()} ${u.split('/').pop()}`); });
  await page.route('**/api/config', (r) => r.fulfill({ json: { consultantEnabled: true } }));
  await page.goto(`${base}/site/index.html`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await page.click('#ab-consultor-launcher');
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `fotos/${prefix}-${name}.png` });
  console.log(prefix, name, JSON.stringify(pesadas));
  await ctx.close();
}
await browser.close();
