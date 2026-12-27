// So olha: 12 primeiras visitas (aparelho novo) e mede quando a planilha responde e qual tema entra.
import { chromium } from 'playwright';
const b = await chromium.launch();
for (let i = 0; i < 12; i++) {
  const p = await (await b.newContext({ viewport: i % 2 ? { width: 390, height: 800 } : { width: 1530, height: 800 } })).newPage();
  const t = {}; let z = 0;
  await p.route(/AKfycbx0EDxHbT0VENFpekARspByDpAChWlYzIIQAaZUPs6p7p6jNgHJ2nOz1JORrD98fpPzTg/, (r) => r.abort());
  p.on('request', (r) => { if (/AKfycbxSwAzl/.test(r.url())) (t.pedido ||= []).push(Date.now() - z); });
  p.on('response', (r) => { if (/echo\?|googleusercontent/.test(r.url())) (t.resp ||= []).push(Date.now() - z + ':' + r.status()); });
  p.on('requestfailed', (r) => { if (/google/.test(r.url()) && !/AKfycbx0ED/.test(r.url())) (t.falhou ||= []).push(Date.now() - z + ' ' + r.failure()?.errorText + ' ' + r.url().slice(30, 60)); });
  z = Date.now(); await p.goto('https://catalogo.artesanalblumenau.workers.dev/', { waitUntil: 'commit' });
  const ver = () => p.evaluate(() => ({ an: window.abTemas?.ligado('ano-novo'), nt: window.abTemas?.ligado('natal'), cena: !!document.querySelector('[id^=abr-]'), natal: !!document.querySelector('[id^=abn-]'), guardado: !!localStorage.getItem('abTemasPlanilha'), classes: document.body?.className.slice(0, 120) })).catch(() => null);
  for (const s of [4000, 8000, 15000]) { await p.waitForTimeout(Math.max(0, s - (Date.now() - z))); t[s] = await ver(); }
  console.log('RES', i % 2 ? 'CEL' : 'PC', JSON.stringify(t)); await p.context().close();
}
await b.close();
