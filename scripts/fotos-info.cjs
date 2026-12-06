const { chromium } = require('playwright');
const pages = ['sobre-loja', 'agendamento', 'comprar', 'entrega', 'duvidas', 'frascos'];
(async () => {
  const b = await chromium.launch();
  for (const [name, vp, mob] of [['computador', { width: 1366, height: 820 }, false], ['celular', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1 });
    for (const k of pages) {
      const p = await ctx.newPage();
      await p.goto(`https://consultor-integrado-teste.artesanalblumenau.workers.dev/site/index.html?v=${Date.now()}#informacoes-${k}`, { waitUntil: 'networkidle' }).catch(() => {});
      await p.waitForTimeout(2500);
      await p.screenshot({ path: `fotos/${name}-${k}.png`, fullPage: false });
      if (k === 'duvidas') { await p.click('details summary'); await p.waitForTimeout(400); await p.screenshot({ path: `fotos/${name}-duvidas-aberta.png` }); }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
})();
