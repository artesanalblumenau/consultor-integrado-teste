// Fotos no site no ar, por fora (card) e por dentro (janela): so leitura; nao conta estatistica.
import { chromium, webkit, devices } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [nome, motor, o] of [['iphone', webkit, devices['iPhone 13']], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1440, height: 900 } }]]) {
  const b = await motor.launch(); const p = await (await b.newContext(o)).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(String(e).slice(0, 100)));
  await p.route(/AKfycbx0EDxH/, (x) => x.abort()); await p.goto(S + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 45000 });
  await p.waitForTimeout(3000); await p.evaluate(() => { visiblePerfumeCount = 500; renderFilteredPerfumes(); document.querySelectorAll('#perfumesListContainer img').forEach((i) => { i.loading = 'eager'; }); }); await p.waitForTimeout(12000);
  const r = await p.evaluate(async () => {
    const t = [...document.querySelectorAll('#perfumesListContainer .perfume-image-trigger')], fora = [], quebrada = [], dentro = [], ex = {};
    const espera = (ms) => new Promise((k) => setTimeout(k, ms)); const img = document.getElementById('perfumeImageModalImg');
    for (const q of t) { const i = q.querySelector('img'), a = q.getBoundingClientRect(), x = i.getBoundingClientRect(), c = q.dataset.imageCode;
      if (!i.naturalWidth) quebrada.push(c); if (x.top < a.top || x.bottom > a.bottom || x.left < a.left || x.right > a.right) fora.push(c);
      q.click(); for (let n = 0; n < 40 && !(img.complete && img.naturalWidth && img.src === (i.currentSrc || i.src)); n++) await espera(25); await espera(15);
      const f = img.getBoundingClientRect(), d = document.querySelector('.ab-janela-foto').getBoundingClientRect(), e = getComputedStyle(document.querySelector('.ab-janela-foto'));
      const largura = d.width - parseFloat(e.paddingLeft) - parseFloat(e.paddingRight), alto = parseFloat(getComputedStyle(img).maxHeight);
      if (f.height < alto - 3 && f.width < largura - 3) dentro.push(c + ' ' + Math.round(f.width) + 'x' + Math.round(f.height));
      if (/^ABU0(11|16|20|29)$/.test(c)) ex[c] = Math.round(f.width) + 'x' + Math.round(f.height);
      document.getElementById('closePerfumeImageModal').click(); }
    return JSON.stringify({ cards: t.length, fora, quebrada, pequenaDentro: dentro, ex });
  });
  console.log('NOAR', nome, r, 'erros', erros.length); await b.close();
}
// Ponteiros do Ano Novo no ar (28/12): abrir em Informacoes e voltar, e com a busca aberta. So leitura.
const J = () => { const c = document.getElementById('abr-cena'); if (!c) return 'sem cena'; const h = c.querySelector('.abr-p-hora')?.getBoundingClientRect(); return 'k=' + c.style.getPropertyValue('--k').slice(0, 5) + ' ponteiro ' + Math.round(h?.width) + 'x' + Math.round(h?.height); };
for (const [nome, motor, o] of [['iphone', webkit, devices['iPhone 13']], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1500, height: 740 } }]]) {
  const b = await motor.launch();
  for (const [modo, fim] of [['normal', '/'], ['por Informacoes', '/#informacoes']]) {
    const p = await (await b.newContext(o)).newPage(); await p.route(/AKfycbx0EDxH/, (x) => x.abort());
    await p.goto(S + fim, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => document.getElementById('abr-cena'), null, { timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(1500); const escondida = await p.evaluate(J); if (modo !== 'normal') { await p.evaluate(() => window.closeInfoTopic()); await p.waitForTimeout(1500); }
    console.log('PONTEIROS', nome, modo, '| ao abrir:', escondida, '| na loja:', await p.evaluate(J)); await p.close();
  }
  await b.close();
}
