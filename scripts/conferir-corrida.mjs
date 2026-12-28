// Mascote e Cupido na linha do banner, no site no ar (so leitura; nao conta estatistica).
import { chromium, webkit, devices } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [nome, motor, o] of [['iphone', webkit, devices['iPhone 13']], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1440, height: 900 } }]]) {
  const b = await motor.launch();
  for (const [tema, cl, sel] of [['carnaval', 'abc-mascote-passando', 'img[src*="mascote-correndo"]'], ['namorados', 'abv-passando', '#abv-cena img']]) {
    const c = await (await b.newContext(o)).newPage(); const erros = []; c.on('pageerror', (e) => erros.push(String(e).slice(0, 90)));
    await c.route(/AKfycbx0EDxH/, (x) => x.abort()); await c.goto(S + '/?tema=' + tema, { waitUntil: 'domcontentloaded' });
    try { await c.waitForFunction((k) => document.body.classList.contains(k), cl, { timeout: 40000 }); } catch { console.log('NOAR', nome, tema, 'NAO CORREU'); continue; }
    await c.waitForTimeout(1200); const d = [];
    for (const y of [0, 60, 150, 220, 0]) { await c.evaluate((v) => scrollTo(0, v), y); await c.waitForTimeout(400); d.push(await c.evaluate((s) => { const l = document.querySelector('.ab-banner-slides').getBoundingClientRect().bottom; const x = [...document.querySelectorAll(s)].filter((i) => i.getBoundingClientRect().height > 20).map((i) => Math.round(i.getBoundingClientRect().bottom - l)); return x.length ? Math.max(...x) : null; }, sel)); }
    console.log('NOAR', nome, tema, 'pes x linha, rolando:', d.join(' '), 'erros', erros.length);
  }
  await b.close();
}
