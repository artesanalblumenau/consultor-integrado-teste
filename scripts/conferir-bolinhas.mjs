// Bolinhas, busca sem resultado e corrida na linha, no site no ar (so leitura; nao conta estatistica).
import { chromium, webkit, devices } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [nome, motor, o] of [['iphone', webkit, devices['iPhone 13']], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1440, height: 900 } }]]) {
  const b = await motor.launch(); const abrir = async (u) => { const p = await (await b.newContext(o)).newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e).slice(0, 100))); await p.route(/AKfycbx0EDxH/, (x) => x.abort()); await p.goto(S + u, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 45000 }); return p; };
  const p = await abrir('/'); await p.waitForTimeout(6000);
  console.log('NOAR', nome, await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); return JSON.stringify({ banner: Math.round(r('.ab-banner-slides').bottom), bolinhas: Math.round(r('.ab-carousel-dots').top), perfumes: allPerfumes.length, anoNovo: /abr-cenario-on/.test(document.body.className), sobra: document.documentElement.scrollWidth - innerWidth }); }));
  await p.locator('input[placeholder*="Buscar"]:visible').first().fill('sovage'); await p.waitForTimeout(1500);
  console.log('NOAR', nome, 'busca:', (await p.locator('#noResultsAlert').innerText()).replace(/\s+/g, ' '), 'erros', p.erros.length);
  await b.close();
}
}
