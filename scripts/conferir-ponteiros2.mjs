// Relogio do Ano Novo no computador, varias vezes: aparece? se nao, a planilha respondeu? So leitura.
import { chromium } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev'; const b = await chromium.launch();
for (let i = 0; i < 6; i++) for (const fim of ['/', '/#informacoes']) {
  const p = await (await b.newContext({ viewport: { width: 1500, height: 740 } })).newPage(); await p.route(/AKfycbx0EDxH/, (x) => x.abort());
  let plan = 'sem resposta'; const t0 = Date.now(); p.on('response', (r) => { if (/googleusercontent.*macros/.test(r.url())) r.text().then((t) => { if (t.includes('temaControle')) plan = ((Date.now() - t0) / 1000).toFixed(1) + 's'; }).catch(() => {}); });
  await p.goto(S + fim, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(14000);
  if (fim !== '/') { await p.evaluate(() => window.closeInfoTopic()); await p.waitForTimeout(1500); }
  console.log('REPETE', i, fim, 'planilha', plan, await p.evaluate(() => { const c = document.getElementById('abr-cena'), h = c && c.querySelector('.abr-p-hora').getBoundingClientRect(); return JSON.stringify({ cena: !!c, ponteiro: h && Math.round(h.width), tema: window.abTemas.resultado() }).slice(0, 220); })); await p.close();
}
await b.close();
