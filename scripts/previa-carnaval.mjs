// PRÉVIA (não muda o site): fotos do site oficial com o tema de Carnaval aplicado só na foto. Luciano 19/12.
import { chromium } from 'playwright';
import fs from 'node:fs';
const U = 'https://catalogo.artesanalblumenau.workers.dev/?tema=off';
const TEMA = fs.readFileSync('scripts/tema-carnaval.js', 'utf8');
fs.mkdirSync('previa', { recursive: true });
const browser = await chromium.launch();
async function fotos(prefixo, vp, mobile) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await page.goto(U, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(3500);
  await page.addScriptTag({ content: TEMA });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `previa/${prefixo}-1-topo.jpg`, quality: 80 });
  const lista = await page.$('#perfumesListContainer');
  if (lista) { await lista.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -120)); }
  await page.waitForTimeout(800);
  await page.evaluate(() => { const c = document.getElementById('ab-carnaval-confete'); if (c) c.style.top = '0'; });
  await page.screenshot({ path: `previa/${prefixo}-2-perfumes.jpg`, quality: 80 });
  await page.close();
}
await fotos('computador', { width: 1366, height: 768 }, false);
await fotos('celular', { width: 390, height: 844 }, true);
await browser.close();
console.log('PREVIA OK', fs.readdirSync('previa').join(', '));
for (const f of fs.readdirSync('previa')) {
  const b = fs.readFileSync('previa/' + f).toString('base64');
  for (let i = 0; i < b.length; i += 60000) console.log(`IMG|${f}|${i}|${b.slice(i, i + 60000)}`);
}
