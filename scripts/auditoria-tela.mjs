// So olha: abre o site oficial como cliente (PC e celular) e confere o que vem das planilhas. Nao envia pedido nem avaliacao.
import { chromium } from 'playwright';
const b = await chromium.launch();
for (const [nome, vp] of [['PC', { width: 1530, height: 800 }], ['CEL', { width: 390, height: 800 }]]) {
  const p = await (await b.newContext({ viewport: vp })).newPage(); const err = [], ruins = [];
  p.on('pageerror', (e) => err.push(e.message)); p.on('response', (r) => { if (r.status() >= 400) ruins.push(r.status() + ' ' + r.url().slice(0, 120)); });
  // nao conta visita nem carrinho nas estatisticas
  await p.route(/AKfycbx0EDxHbT0VENFpekARspByDpAChWlYzIIQAaZUPs6p7p6jNgHJ2nOz1JORrD98fpPzTg/, (r) => /acao=top/.test(r.request().url()) ? r.continue() : r.abort());
  await p.goto('https://catalogo.artesanalblumenau.workers.dev/', { waitUntil: 'load' }); await p.waitForTimeout(12000);
  console.log('RES', nome, JSON.stringify(await p.evaluate(() => ({ titulo: document.title, rodape: (document.querySelector('#abRodape') || document.querySelector('footer'))?.innerText.slice(0, 160), cards: document.querySelectorAll('#perfumesListContainer > *').length, total: document.querySelector('#resultsCount')?.innerText, frete: window.abFreteLigado, frascos: window.abFreteFrascos, tema: window.abTemas && Object.fromEntries(['ano-novo', 'natal', 'carnaval'].map((t) => [t, window.abTemas.ligado(t)])), cenaAnoNovo: !!document.querySelector('[id^=abr-]'), teste: /TESTE00/.test(document.body.innerText), top: [...document.querySelectorAll('[id*=ost],[id*=op5],[id*=aisVistos]')].map((e) => e.id + ':' + e.innerText.replace(/\s+/g, ' ').slice(0, 260)).slice(0, 6), barraLado: document.documentElement.scrollWidth - innerWidth }))));
  console.log('RES', nome, 'erros', JSON.stringify(err), 'falhas', JSON.stringify([...new Set(ruins)].slice(0, 12)));
}
await b.close();
