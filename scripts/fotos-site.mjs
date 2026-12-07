// Tira fotos do site como um cliente (computador e celular) para análise visual. Não altera nada.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const BASE = process.argv[2];
const OUT = 'fotos-site';
fs.mkdirSync(OUT, { recursive: true });
const log = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(name, ctxOpts) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForLoadState('load', { timeout: 60000 }).catch(() => {});
  const loadMs = Date.now() - t0;
  await page.waitForFunction(() => document.querySelectorAll('[data-order-panel]').length > 5, null, { timeout: 40000 }).catch(() => {});
  const catalogMs = Date.now() - t0;
  await wait(1500);
  const shot = (f, full = false) => page.screenshot({ path: `${OUT}/${name}-${f}.png`, fullPage: full });
  await shot('01-topo');
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let i = 1; i <= 7; i++) {
    const y = Math.round((h * i) / 8);
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await wait(700);
    await shot(`02-rolagem-${i}`);
  }
  await page.evaluate(() => document.getElementById('catalogo')?.scrollIntoView());
  await wait(800);
  await shot('03-catalogo');
  await page.click('#filter-novidades').catch(() => {});
  await wait(1200);
  await shot('04-novidades');
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(500);
  await page.click('#ab-consultor-launcher').catch((e) => log.push(name + ' launcher: ' + e.message));
  await wait(1000);
  await shot('05-menu-atendimento');
  await page.click('#ab-opcao-consultor').catch((e) => log.push(name + ' opcao: ' + e.message));
  await wait(6000);
  await shot('06-chat-aberto');
  const frame = page.frameLocator('#ab-consultor-frame');
  try {
    const box = frame.locator('textarea, input[type="text"]').first();
    await box.fill('quero perfume doce masculino', { timeout: 15000 });
    await box.press('Enter');
    await wait(25000);
    await shot('07-chat-resposta');
  } catch (e) { log.push(name + ' chat: ' + e.message); }
  const stats = await page.evaluate(() => ({
    largura: window.innerWidth,
    alturaTotal: document.documentElement.scrollHeight,
    rolagemLateral: document.documentElement.scrollWidth > window.innerWidth + 2,
    imagens: document.images.length,
    imagensQuebradas: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src).slice(0, 15),
    menu: [...document.querySelectorAll('nav a, header a')].map((a) => a.textContent.trim()).filter(Boolean).slice(0, 25),
  }));
  const perf = await page.evaluate(() => {
    const r = performance.getEntriesByType('resource');
    const kb = Math.round(r.reduce((s, x) => s + (x.transferSize || 0), 0) / 1024);
    const big = r.filter((x) => x.transferSize > 300 * 1024).map((x) => `${Math.round(x.transferSize / 1024)} KB ${x.name.split('/').pop().slice(0, 60)}`);
    return { pedidos: r.length, totalKB: kb, grandes: big };
  });
  log.push(JSON.stringify({ name, loadMs, catalogMs, errors: errors.slice(0, 5), ...stats, ...perf }));
  await browser.close();
}
await run('pc', { viewport: { width: 1440, height: 900 } });
await run('celular', { ...devices['iPhone 13'] });
fs.writeFileSync(`${OUT}/relatorio.txt`, log.join('\n'));
console.log(log.join('\n'));
