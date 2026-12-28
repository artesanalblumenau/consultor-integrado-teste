// Simbolos novos e fotos no ar (Safari, Chrome, Firefox). So leitura.
import { chromium, webkit, firefox, devices } from 'playwright';
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [n, m, o] of [['iphone', webkit, devices['iPhone 13']], ['mac-safari', webkit, { viewport: { width: 1440, height: 900 } }], ['samsung', chromium, devices['Galaxy S9+']], ['computador', chromium, { viewport: { width: 1440, height: 900 } }], ['firefox', firefox, { viewport: { width: 1440, height: 900 } }]]) try {
  const b = await m.launch(), p = await (await b.newContext(o)).newPage(), er = [], ruim = []; p.on('pageerror', (e) => er.push(e.message.slice(0, 100))); p.on('response', (r) => { if (r.status() >= 400) ruim.push(r.status() + ' ' + r.url().slice(0, 100)); }); let cdn = 0; p.on('request', (r) => { if (/cdnjs/.test(r.url())) cdn++; });
  await p.route(/AKfycbx0EDx/, (r) => r.abort()); await p.goto(U + '/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 45000 }); await p.waitForTimeout(5000);
  const r = await p.evaluate(async () => { visiblePerfumeCount = 500; renderFilteredPerfumes(); document.querySelectorAll('#perfumesListContainer img').forEach((i) => { i.loading = 'eager'; }); await new Promise((k) => setTimeout(k, 12000));
    const i = [...document.querySelectorAll('i[class*="fa-"]')].filter((e) => e.offsetParent && !/sparkles/.test(e.className));
    return { cards: document.querySelectorAll('#perfumesListContainer .perfume-image-trigger').length, quebradas: [...document.querySelectorAll('#perfumesListContainer img')].filter((x) => !x.naturalWidth).length, simbolos: i.length, semDesenho: i.filter((e) => e.getBoundingClientRect().width < 4).length, fontes: [...document.fonts].filter((f) => /AB (Simbolos|Marcas)/.test(f.family)).map((f) => f.family + ' ' + f.status), icones: !!document.querySelector('link[href="/site/icones.css"]') }; });
  console.log('SIMB', n, JSON.stringify(r), 'cdn', cdn, 'erros', JSON.stringify(er), 'falhas', JSON.stringify([...new Set(ruim)]));
  if (/iphone|computador/.test(n)) { await p.evaluate(() => scrollTo(0, document.getElementById('perfumesListContainer').getBoundingClientRect().top + scrollY - 220)); await p.waitForTimeout(800); const s = (await p.screenshot({ type: 'jpeg', quality: 60, scale: 'css' })).toString('base64'); for (let i = 0; i < s.length; i += 4000) console.log(`FOTO|${n}|${s.slice(i, i + 4000)}`); }
  await b.close();
} catch (e) { console.log('SIMB PAROU', n, String(e).slice(0, 200)); }
