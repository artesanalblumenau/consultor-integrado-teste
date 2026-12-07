// Diagnóstico das avaliações no CELULAR (07/12). Não altera nada.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const OUT = 'fotos-site'; fs.mkdirSync(OUT, { recursive: true });
const log = [];
for (const [nome, url] of [['oficial', 'https://catalogo.artesanalblumenau.workers.dev/'], ['consultor', 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/']]) {
  for (const [aparelho, dev] of [['android', devices['Pixel 7']], ['iphone', devices['iPhone 13']]]) {
    const b = await chromium.launch(); const ctx = await b.newContext(dev); const p = await ctx.newPage();
    const reqs = []; p.on('response', (res) => { if (res.url().includes('AKfycbx9XMcP') || res.url().includes('googleusercontent')) reqs.push(res.status() + ' ' + res.url().slice(0, 90)); });
    const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
    await p.goto(url, { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(12000);
    const input = p.locator('input[type="search"], input[placeholder*="Buscar"]').first();
    await input.fill('ABM073').catch((e) => errs.push('busca: ' + e.message));
    await p.waitForTimeout(3000);
    const info = await p.evaluate(() => {
      const els = [...document.querySelectorAll('.catalog-review-link')];
      return els.map((x) => { const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return `${x.dataset.reviewCode}: "${x.textContent.trim()}" visivel=${cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0} (${Math.round(r.width)}x${Math.round(r.height)})`; }).slice(0, 6);
    });
    const card = p.locator('.catalog-review-link[data-review-code="ABM073"]').first();
    await card.scrollIntoViewIfNeeded().catch(() => {});
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/${nome}-${aparelho}.png` });
    log.push(`== ${nome} ${aparelho}\n api: ${JSON.stringify(reqs)}\n erros: ${JSON.stringify(errs.slice(0, 6))}\n ${info.join('\n ')}`);
    await b.close();
  }
}
fs.writeFileSync(`${OUT}/relatorio.txt`, log.join('\n')); console.log(log.join('\n'));
