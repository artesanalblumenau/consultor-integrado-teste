const { chromium } = require('playwright');
// Simulação de 3 jeitos de "segurar" o ícone (só nas fotos; o site não muda).
const VARIANTS = {
  atual: { css: '', js: () => {} },
  cartao: {
    css: `.ab-info-with-icon{align-items:stretch}.v-box{display:flex;align-items:center;justify-content:center;border:1px solid #30343b;border-radius:16px;padding:16px;background:radial-gradient(closest-side,rgba(229,189,103,.13),rgba(170,30,40,.07) 60%,transparent 100%),#141820}
          @media (max-width:720px){.v-box{order:-1;padding:12px}}`,
    js: () => { const i = document.querySelector('.ab-info-icon'); const d = document.createElement('div'); d.className = 'v-box'; i.replaceWith(d); d.appendChild(i); i.style.order = '0'; },
  },
  brilho: {
    css: `.v-box{display:flex;align-items:center;justify-content:center;padding:14px;background:radial-gradient(closest-side,rgba(229,189,103,.20),rgba(170,30,40,.10) 55%,transparent 100%)}
          @media (max-width:720px){.v-box{order:-1;padding:6px}}`,
    js: () => { const i = document.querySelector('.ab-info-icon'); const d = document.createElement('div'); d.className = 'v-box'; i.replaceWith(d); d.appendChild(i); i.style.order = '0'; },
  },
  dentro: {
    css: `.ab-info-with-icon{display:block;max-width:820px}.ab-info-panel .ab-info-icon{float:right;width:140px;max-height:140px;margin:0 0 10px 20px}
          @media (max-width:720px){.ab-info-panel .ab-info-icon{width:84px;max-height:84px;margin:0 0 6px 12px}}`,
    js: () => { const i = document.querySelector('.ab-info-icon'); const p = document.querySelector('.ab-info-with-icon .ab-info-panel'); p.insertBefore(i, p.firstChild); },
  },
};
const pages = ['comprar', 'sobre-loja'];
(async () => {
  const b = await chromium.launch();
  for (const [name, vp, mob] of [['computador', { width: 1366, height: 820 }, false], ['celular', { width: 390, height: 844 }, true]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 2 : 1, reducedMotion: 'reduce' });
    for (const k of pages) for (const [v, { css, js }] of Object.entries(VARIANTS)) {
      const p = await ctx.newPage();
      await p.goto(`http://localhost:4010/site/index.html#informacoes-${k}`, { waitUntil: 'networkidle' }).catch(() => {});
      await p.waitForTimeout(2000);
      if (css) await p.addStyleTag({ content: css });
      await p.evaluate(js);
      await p.waitForTimeout(500);
      await p.screenshot({ path: `fotos/${name}-${k}-${v}.png`, fullPage: false });
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
})();
