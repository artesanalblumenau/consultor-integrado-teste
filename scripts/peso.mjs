// Peso da loja no ar: 1a visita, depois de rolar tudo, e na 2a visita. So leitura.
import { chromium, webkit } from 'playwright';
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (const [n, m, o] of [['PC', chromium, { viewport: { width: 1509, height: 740 } }], ['CELULAR', chromium, { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }]]) {
  const b = await m.launch(), c = await b.newContext(o), p = await c.newPage(); await p.route(/AKfycbx0EDx/, (r) => /acao=top/.test(r.request().url()) ? r.continue() : r.abort());
  const s = await c.newCDPSession(p); await s.send('Network.enable'); const url = {}, tam = {}; let total = 0;
  s.on('Network.responseReceived', (e) => { url[e.requestId] = [e.response.url, e.type, e.response.fromDiskCache]; }); s.on('Network.loadingFinished', (e) => { tam[e.requestId] = e.encodedDataLength; total += e.encodedDataLength; });
  const rel = (t) => { const g = {}; for (const k in tam) { const y = url[k]?.[1] || '?'; g[y] = (g[y] || 0) + tam[k]; } console.log('PESO', n, t, Math.round(total / 1024) + ' KB', Object.keys(tam).length + ' pedidos', JSON.stringify(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, Math.round(v / 1024)])))); };
  await p.goto(U + '/', { waitUntil: 'load' }); await p.waitForTimeout(12000); rel('abriu');
  Object.keys(tam).sort((a, z) => tam[z] - tam[a]).slice(0, 14).forEach((k) => console.log('PESO', n, 'maior', Math.round(tam[k] / 1024) + ' KB', (url[k]?.[0] || '').slice(0, 130)));
  const v = await p.evaluate(() => { const t = performance.getEntriesByType('navigation')[0], f = performance.getEntriesByName('first-contentful-paint')[0]; return [Math.round(t.responseStart), Math.round(f?.startTime), Math.round(t.loadEventEnd)]; }); console.log('PESO', n, 'ms resposta/primeira tela/carregou', v);
  await p.evaluate(() => { visiblePerfumeCount = 500; renderFilteredPerfumes(); }); for (let y = 0, h = await p.evaluate(() => document.body.scrollHeight); y < h; y += 700) { await p.evaluate((q) => scrollTo(0, q), y); await p.waitForTimeout(80); } await p.waitForTimeout(3000); rel('rolou tudo');
  total = 0; for (const k in tam) delete tam[k]; await p.goto(U + '/', { waitUntil: 'load' }); await p.waitForTimeout(8000); rel('2a visita'); await b.close();
}
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1509, height: 740 } }); await p.route(/AKfycbx0EDx/, (r) => r.abort()); await p.goto(U + '/'); await p.waitForFunction(() => allPerfumes.length > 0, null, { timeout: 45000 }); await p.waitForTimeout(4000);
await p.evaluate(() => { visiblePerfumeCount = 500; renderFilteredPerfumes(); document.querySelectorAll('#perfumesListContainer img').forEach((i) => { i.loading = 'eager'; }); }); await p.waitForTimeout(12000);
const l = await p.evaluate(() => [...document.querySelectorAll('#perfumesListContainer .perfume-image-trigger')].map((q) => { const i = q.querySelector('img'); return q.dataset.imageCode + '\t' + decodeURIComponent(new URL(i.currentSrc || i.src).pathname) + '\t' + i.naturalWidth + 'x' + i.naturalHeight; }));
for (const x of l) console.log('USA|' + x); await b.close();
