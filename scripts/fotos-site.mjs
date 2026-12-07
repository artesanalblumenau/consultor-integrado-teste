// Fotos de antes (site no ar) e depois (versão nova servida localmente) no celular. Não altera nada.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'fotos-site'; // rodada 2
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function fotos(nome, url, opts = { ...devices['iPhone 13'] }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-order-panel]').length > 5, null, { timeout: 40000 }).catch(() => {});
  await wait(2000);
  // Rola até o 2º card do catálogo, deixando os botões do card na altura dos botões flutuantes.
  const y = await page.evaluate(() => {
    const p = document.querySelectorAll('[data-order-panel]')[1];
    const r = p.getBoundingClientRect();
    return window.scrollY + r.bottom - window.innerHeight + 60;
  });
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await wait(1200);
  await page.screenshot({ path: `${OUT}/${nome}-card.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(1200);
  await page.screenshot({ path: `${OUT}/${nome}-topo.png` });
  await browser.close();
}
await fotos('depois', 'http://localhost:8080/site/index.html');
await fotos('pc-antes', 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/', { viewport: { width: 1440, height: 900 } });
await fotos('pc-depois', 'http://localhost:8080/site/index.html', { viewport: { width: 1440, height: 900 } });
await fotos('pc1280-depois', 'http://localhost:8080/site/index.html', { viewport: { width: 1280, height: 720 } });
console.log('ok');
