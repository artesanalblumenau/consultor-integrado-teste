const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [name, vp, mob] of [['computador', { width: 1366, height: 820 }, false], ['celular', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    const p = await ctx.newPage();
    await p.goto('http://localhost:4010/site/index.html#informacoes-agendamento', { waitUntil: 'networkidle' }).catch(() => {});
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `fotos/${name}.png`, fullPage: false });
    if (mob) { await p.evaluate(() => window.scrollBy(0, 500)); await p.waitForTimeout(600); await p.screenshot({ path: `fotos/celular-rolado.png` }); }
    await ctx.close();
  }
  await b.close();
})();
