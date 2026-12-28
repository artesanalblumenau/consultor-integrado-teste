// Com a planilha bloqueada, 1a visita nao pode trazer o Natal ja acabado (so leitura).
import { chromium } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev', b = await chromium.launch();
for (const modo of ['normal', 'planilha fora']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const p = await (await b.newContext({ viewport: vp })).newPage(); const erros = []; p.on('pageerror', (e) => erros.push(String(e).slice(0, 100)));
  await p.route(/script\.google\.com/, (x) => (/AKfycbx0EDxH/.test(x.request().url()) || modo !== 'normal') ? x.abort() : x.continue());
  await p.goto(S + '/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(13000);
  console.log('NATAL?', modo, vp.width, await p.evaluate(() => JSON.stringify({ natal: !!document.getElementById('ab-natal-faixa'), anoNovo: /abr-cenario-on/.test(document.body.className), perfumes: allPerfumes.length })), 'erros', erros.length);
}
await b.close();
