// Foto dos cards no site no ar: nenhuma pode sair do quadrinho (so leitura; nao conta estatistica).
import { chromium, webkit, devices } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [nome, motor, o] of [['iphone', webkit, devices['iPhone 13']], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1440, height: 900 } }]]) {
  const b = await motor.launch(); const p = await (await b.newContext(o)).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(String(e).slice(0, 100)));
  await p.route(/AKfycbx0EDxH/, (x) => x.abort()); await p.goto(S + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 45000 });
  await p.waitForTimeout(3000); await p.evaluate(() => { visiblePerfumeCount = 500; renderFilteredPerfumes(); document.querySelectorAll('#perfumesListContainer img').forEach((i) => { i.loading = 'eager'; }); }); await p.waitForTimeout(12000);
  console.log('NOAR', nome, await p.evaluate(() => {
    const t = [...document.querySelectorAll('#perfumesListContainer .perfume-image-trigger')], fora = [], quebrada = [], quatro = {};
    for (const q of t) { const i = q.querySelector('img'), a = q.getBoundingClientRect(), r = i.getBoundingClientRect(), c = q.dataset.imageCode;
      if (!i.naturalWidth) quebrada.push(c);
      if (r.top < a.top || r.bottom > a.bottom || r.left < a.left || r.right > a.right || getComputedStyle(i).transform !== 'none' || getComputedStyle(i).objectFit !== 'contain') fora.push(c);
      if (/^ABU0(01|16|20|23)$/.test(c)) quatro[c] = i.naturalWidth + 'x' + i.naturalHeight; }
    return JSON.stringify({ cards: t.length, fora, quebrada, quatro });
  }), 'erros', erros.length);
  await b.close();
}
