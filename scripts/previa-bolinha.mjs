// PRÉVIA (não muda o site): fotos do botão do consultor no computador (como está e com a bolinha do
// celular aplicada só na foto) e no celular. Pedido do Luciano 15/12 22h48.
import { chromium } from 'playwright';
const U = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/';
const BOLINHA = `@media(min-width:641px){
  #ab-consultor-launcher{right:16px!important;bottom:16px!important;width:TAMpx!important;height:TAMpx!important}
  #ab-consultor-launcher>img{display:none!important}
  #ab-consultor-launcher .ab-mobile-avatar{position:absolute!important;inset:0!important;display:block!important}
  #ab-consultor-launcher .ab-mobile-avatar img{position:absolute;width:100%;height:100%;left:0;top:0;object-fit:contain}
  #ab-atendimento-menu{bottom:TOPOpx!important}
}`;
const browser = await chromium.launch();
async function foto(nome, vp, css, abrirMenu) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  await page.goto(U, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(2500);
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `previa/${nome}.png` });
  if (abrirMenu) {
    await page.click('#ab-consultor-launcher');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `previa/${nome}-menu-aberto.png` });
  }
  await page.close();
}
import fs from 'node:fs';
fs.mkdirSync('previa', { recursive: true });
const pc = { width: 1366, height: 768 };
await foto('1-pc-como-esta-hoje', pc, null, true);
await foto('2-pc-bolinha-100px', pc, BOLINHA.replace(/TAM/g, '100').replace(/TOPO/g, '128'), true);
await foto('3-pc-bolinha-120px', pc, BOLINHA.replace(/TAM/g, '120').replace(/TOPO/g, '148'), false);
await foto('4-celular-como-esta-hoje', { width: 390, height: 844 }, null, false);
await browser.close();
console.log('PREVIA OK');
