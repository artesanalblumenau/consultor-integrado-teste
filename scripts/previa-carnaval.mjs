// PRÉVIA (não muda o site): trio elétrico do Luciano (com o mascote mascarado) passando no rodapé. 19/12 10h31.
import { chromium } from 'playwright';
import fs from 'node:fs';
const U = 'https://catalogo.artesanalblumenau.workers.dev/?tema=off';
const TEMA = fs.readFileSync('scripts/tema-carnaval.js', 'utf8');
const TRIO = 'data:image/webp;base64,' + fs.readFileSync('scripts/trio-carnaval.webp').toString('base64');
fs.mkdirSync('previa', { recursive: true });
const browser = await chromium.launch();
for (const [nome, vp, mob, x] of [['computador', { width: 1366, height: 768 }, false, 42], ['celular', { width: 390, height: 844 }, true, 32]]) {
  const p = await browser.newPage({ viewport: vp, deviceScaleFactor: mob ? 2 : 1, isMobile: mob, hasTouch: mob });
  await p.goto(U, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3500);
  await p.addScriptTag({ content: TEMA });
  await p.evaluate(({ src, x }) => {
    const cel = innerWidth < 640, w = cel ? 175 : 250;
    const l = document.getElementById('ab-consultor-launcher'); if (l) l.style.visibility = 'hidden'; // some enquanto o trio passa
    const img = document.createElement('img');
    img.src = src;
    img.style.cssText = `position:fixed;left:${x}%;bottom:${cel ? 10 : 4}px;width:${w}px;z-index:46;pointer-events:none;filter:drop-shadow(0 10px 14px rgba(0,0,0,.55))`;
    document.body.appendChild(img);
  }, { src: TRIO, x });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `previa/${nome}-trio-do-luciano.jpg`, quality: 82 });
  await p.close();
}
await browser.close();
console.log('PREVIA OK', fs.readdirSync('previa').join(', '));
for (const f of fs.readdirSync('previa')) {
  const b = fs.readFileSync('previa/' + f).toString('base64');
  for (let i = 0; i < b.length; i += 60000) console.log(`IMG|${f}|${i}|${b.slice(i, i + 60000)}`);
}
