// PRÉVIA (não muda o site): tema de Carnaval com os elementos que passam. Luciano 19/12 10h20.
import { chromium } from 'playwright';
import fs from 'node:fs';
const U = 'https://catalogo.artesanalblumenau.workers.dev/?tema=off';
const TEMA = fs.readFileSync('scripts/tema-carnaval.js', 'utf8');
const MASCOTE = '/site/imagens/mascote-ab-bracos-cruzados-mobile.png';
fs.mkdirSync('previa', { recursive: true });
const browser = await chromium.launch();
async function abrir(vp, mobile) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await page.goto(U, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(3500);
  await page.addScriptTag({ content: TEMA });
  await page.waitForTimeout(500);
  return page;
}
for (const [nome, vp, mob] of [['computador', { width: 1366, height: 768 }, false], ['celular', { width: 390, height: 844 }, true]]) {
  let p = await abrir(vp, mob);
  await p.evaluate(() => window.abCarnaval.mascara(window.innerWidth < 640 ? 45 : 52, window.innerWidth < 640 ? 300 : 230));
  await p.waitForTimeout(400);
  await p.screenshot({ path: `previa/${nome}-A-mascara-voando.jpg`, quality: 80 });
  await p.close();
  p = await abrir(vp, mob);
  await p.evaluate((m) => window.abCarnaval.trio(window.innerWidth < 640 ? 12 : 55, m), MASCOTE);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `previa/${nome}-B-trio-eletrico.jpg`, quality: 80 });
  await p.close();
  p = await abrir(vp, mob);
  const ok = await p.evaluate(() => {
    const b = document.querySelector('#perfumesListContainer [data-cart-add]');
    if (!b) return false;
    b.scrollIntoView({ block: 'center' });
    return true;
  });
  await p.waitForTimeout(600);
  if (ok) await p.evaluate(() => window.abCarnaval.estouro(document.querySelector('#perfumesListContainer [data-cart-add]')));
  await p.waitForTimeout(300);
  await p.screenshot({ path: `previa/${nome}-C-confete-no-adicionar.jpg`, quality: 80 });
  await p.close();
}
await browser.close();
console.log('PREVIA OK', fs.readdirSync('previa').join(', '));
for (const f of fs.readdirSync('previa')) {
  const b = fs.readFileSync('previa/' + f).toString('base64');
  for (let i = 0; i < b.length; i += 60000) console.log(`IMG|${f}|${i}|${b.slice(i, i + 60000)}`);
}
