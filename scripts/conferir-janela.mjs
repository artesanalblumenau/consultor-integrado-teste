// Site oficial, so leitura: janela do perfume. Nao conta clique (5 MAIS VISTOS bloqueada) e nunca envia avaliacao.
import { chromium } from 'playwright';
const U = 'https://catalogo.artesanalblumenau.workers.dev';
let nova = false;
for (let i = 0; i < 24 && !nova; i++) { const h = await (await fetch(U + '/?x=' + Date.now())).text(); nova = h.includes('irParaAsEstrelas'); if (!nova) { console.log('RES ainda a antiga'); await new Promise((r) => setTimeout(r, 15000)); } }
console.log('RES versao nova no ar:', nova);
if (nova) {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const [w, h, m] of [[1530, 693, false], [1920, 950, false], [390, 750, true], [412, 800, true], [360, 640, true]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m })).newPage();
    const erros = []; p.on('pageerror', (e) => erros.push(String(e).slice(0, 120)));
    await p.route(/AKfycbx0EDx/, (r) => r.abort());
    await p.route('**/*', (r) => (r.request().method() === 'POST' ? r.abort() : r.fallback()));
    await p.goto(U + '/'); await p.waitForFunction(() => typeof allPerfumes !== 'undefined' && allPerfumes.length > 150, null, { timeout: 60000 }); await p.waitForTimeout(6000);
    const abrir = (c) => p.evaluate((c) => { const t = document.createElement('button'); t.className = 'perfume-image-trigger'; t.dataset.imageCode = c; t.dataset.imageSrc = document.querySelector('#perfumesListContainer .perfume-image-trigger img')?.currentSrc || ''; document.body.appendChild(t); t.click(); t.remove(); }, c);
    const ver = () => p.evaluate(() => { const q = (i) => document.getElementById(i), P = q('perfumeModalPanel'), r = P.getBoundingClientRect(), e = document.querySelector('#reviewForm [type=submit]').getBoundingClientRect(), l = q('ab-consultor-launcher'); return { rola: P.scrollHeight - P.clientHeight, inicio: P.scrollTop, botao: e.bottom <= r.bottom, estrelas: document.querySelector('.review-panel .review-stars').textContent, resumo: q('reviewSummary').textContent, bolinha: l && getComputedStyle(l).visibility }; });
    const cs = await p.evaluate(() => allPerfumes.map((x) => x.codigo));
    let rolam = 0, semBotao = 0, estrelaErrada = 0, meio = 0, comAval = 0;
    for (const c of cs) { await abrir(c); const v = await ver(); const vazio = v.resumo.startsWith('Ainda'); if (!vazio) comAval++; if (v.rola > 1) rolam++; if (!v.botao) semBotao++; if (vazio !== (v.estrelas === '☆☆☆☆☆')) estrelaErrada++; if (v.inicio) meio++; await p.evaluate(() => { document.getElementById('perfumeModalPanel').scrollTop = 9999; document.getElementById('closePerfumeImageModal').click(); }); }
    console.log('RES', w, 'perfumes', cs.length, 'com avaliacao', comAval, 'rolam', rolam, 'sem botao a vista', semBotao, 'estrela errada', estrelaErrada, 'abriu no meio', meio, 'erros', JSON.stringify(erros));
    const l = p.locator('.catalog-review-link:visible').nth(2); await l.scrollIntoViewIfNeeded(); await l.click(); await p.waitForTimeout(500); console.log('RES Avaliar', w, 'botao a vista', (await ver()).botao); if (m) await p.evaluate(() => document.getElementById('closePerfumeImageModal').click()); else await p.keyboard.press('Escape');
    await p.locator('#perfumesListContainer .perfume-image-trigger').first().click(); await p.waitForTimeout(1200);
    const f = await p.evaluate(() => { const i = document.getElementById('perfumeImageModalImg'), r = i.getBoundingClientRect(), P = document.getElementById('perfumeModalPanel').getBoundingClientRect(); return { carregou: i.naturalWidth > 0, inteira: r.top >= P.top && r.bottom <= P.bottom + 1 }; });
    console.log('RES clique de verdade', w, JSON.stringify(await ver()), JSON.stringify(f));
  }
  await b.close();
}
console.log('RES API', (await fetch(U + '/api/health')).status);
