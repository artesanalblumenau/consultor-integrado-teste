// Confere o gerador no site oficial (so leitura; nao conta estatistica).
import { chromium } from 'playwright';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
const r = await (await fetch(S + '/site/reserva/perfumes.json')).json();
console.log('LISTA GUARDADA', r.quando, r.linhas.length, 'linhas');
console.log('CHAVE', await (await fetch(S + '/api/frete/chave')).text());
const b = await chromium.launch();
for (const [nome, vp] of [['computador', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]])
  for (const modo of ['normal', 'google fora']) {
    const c = await b.newContext({ viewport: vp, isMobile: nome === 'celular', hasTouch: nome === 'celular' }); const p = await c.newPage(); const erros = [];
    p.on('pageerror', (e) => erros.push(String(e).slice(0, 120)));
    await p.route(/script\.google\.com/, (x) => (/AKfycbx0EDxH/.test(x.request().url()) || modo !== 'normal') ? x.abort() : x.continue());
    const t = Date.now(); await p.goto(S + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => typeof allPerfumes !== 'undefined' && allPerfumes.length > 0, null, { timeout: 45000 });
    const seg = (Date.now() - t) / 1000; await p.waitForTimeout(9000);
    console.log('TELA', nome, modo, seg.toFixed(1) + 's', await p.evaluate(() => JSON.stringify({ perfumes: allPerfumes.length, cards: document.querySelectorAll('#perfumesListContainer [data-cart-add]').length, aviso: !document.getElementById('abListaGuardada').hidden, tema: (document.body.className.match(/ab\w-cenario-on/) || [''])[0] })), 'erros', erros.length, erros[0] || '');
    await c.close();
  }
await b.close();
