// Carrinho antes (no ar) e depois (branch), no motor do Safari, Chrome e Firefox. So leitura.
import { webkit, chromium, firefox, devices } from 'playwright'; import fs from 'node:fs';
const S = 'https://catalogo.artesanalblumenau.workers.dev', novo = fs.readFileSync('novo/public/site/index.html', 'utf8');
const css = novo.match(/ {4}#abCartPayment,#abCartDelivery\{[^}]*\}\n.*\n/)[0];
for (const [nome, motor, o] of [['safari-iphone', webkit, devices['iPhone 13']], ['safari-mac', webkit, { viewport: { width: 1440, height: 900 } }], ['chrome-pc', chromium, { viewport: { width: 1440, height: 900 } }], ['samsung', chromium, devices['Galaxy S9+']], ['firefox', firefox, { viewport: { width: 1440, height: 900 } }]]) {
  const b = await motor.launch();
  for (const v of ['no-ar']) {
    const p = await (await b.newContext(o)).newPage(); await p.route(/AKfycbx0EDxH/, (x) => x.abort());
    await p.goto(S + '/?tema=off', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 40000 });
    await p.evaluate(() => { const c = document.querySelector('[data-cart-add]'); localStorage.setItem('artesanalBlumenauCartV1', JSON.stringify([{ code: 'ABM060', name: 'LIGHT BLUE', size: '60ml', price: 92, qty: 1 }])); });
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 40000 }); await p.waitForTimeout(3000);
    if (v === 'depois') await p.addStyleTag({ content: css });
    await p.evaluate(() => document.querySelector('.ab-cart-fab').click()); await p.waitForTimeout(800);
    await p.selectOption('#abCartPayment', 'Pix'); await p.selectOption('#abCartDelivery', { index: 1 }); await p.waitForTimeout(500);
    const el = await p.$('.ab-cart-panel'); await el.evaluate((e) => { e.scrollTop = 0; });
    const m = await p.evaluate(() => ['abCartPayment', 'abCartDelivery'].map((i) => { const e = document.getElementById(i), c = getComputedStyle(e), r = e.getBoundingClientRect(); return [c.appearance || c.webkitAppearance, c.backgroundColor, c.color, c.fontSize, Math.round(r.width) + 'x' + Math.round(r.height)].join(' '); }).join(' | '));
    console.log('CAIXA', nome, v, m, 'seta:', await p.evaluate(() => getComputedStyle(document.getElementById('abCartPayment')).backgroundImage.startsWith('url')), 'cabe:', await p.evaluate(() => { const e = document.getElementById('abCartDelivery'); return e.value; }));
    const y = await p.evaluate(() => { const g = document.getElementById('abCartPayment').closest('.grid'); g.scrollIntoView({ block: 'center' }); return 1; });
    const g = (await p.$('#abCartPayment')).evaluateHandle((e) => e.closest('.grid')); const img = await (await g).asElement().screenshot({ type: 'jpeg', quality: 70 });
    const t = img.toString('base64'); for (let i = 0; i < t.length; i += 2000) console.log('IMG|' + nome + '-' + v + '|' + t.slice(i, i + 2000));
  }
  await b.close();
}
