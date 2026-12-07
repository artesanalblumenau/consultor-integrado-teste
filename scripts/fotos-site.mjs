// Diagnóstico das avaliações (07/12): o que o Apps Script devolve e o que os sites mostram. Não altera nada.
import { chromium } from 'playwright';
import fs from 'node:fs';
const OUT = 'fotos-site'; fs.mkdirSync(OUT, { recursive: true });
const API = 'https://script.google.com/macros/s/AKfycbx9XMcPIjNgiPzL4Bz_YZN59z67Lq2JW6BHyS7nnkdeImvX1ft8mMH_yR1zTLHxdPkvjA/exec';
const log = [];
try {
  const r = await fetch(`${API}?acao=listar&callback=cb&_=${Date.now()}`, { redirect: 'follow' });
  const t = await r.text();
  log.push('API status ' + r.status + ' tamanho ' + t.length);
  log.push('API inicio: ' + t.slice(0, 1500));
} catch (e) { log.push('API erro: ' + e.message); }
for (const [nome, url] of [['oficial', 'https://catalogo.artesanalblumenau.workers.dev/'], ['consultor', 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/']]) {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const reqs = [];
  p.on('response', (res) => { if (res.url().includes('AKfycbx9XMcP')) reqs.push(res.status() + ' ' + res.url().slice(0, 140)); });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await p.goto(url, { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(15000);
  const badges = await p.evaluate(() => [...document.querySelectorAll('.catalog-review-link')].map((x) => x.dataset.reviewCode + ': ' + x.textContent.trim()));
  const versao = await p.evaluate(() => ({ temEstrelaUnica: document.documentElement.innerHTML.includes("stars.textContent = '☆'"), temReviewApi: document.documentElement.innerHTML.includes('AKfycbx9XMcP') }));
  log.push(`== ${nome}: ${JSON.stringify(versao)}\n pedidos à API: ${JSON.stringify(reqs)}\n erros: ${JSON.stringify(errs.slice(0, 8))}\n cards: ${badges.slice(0, 15).join(' | ')}`);
  await b.close();
}
fs.writeFileSync(`${OUT}/relatorio.txt`, log.join('\n')); console.log(log.join('\n'));
