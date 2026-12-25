// Site oficial (so le): banner temporario publicado e os 5 de sempre no lugar.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
let h = '';
for (let i = 0; i < 28; i++) { h = await (await fetch(U + '/?x=' + Date.now())).text(); if (h.includes('abBannerTrocar')) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
console.log('LOGO lista', await (await fetch(U + '/site/banners/lista.json')).text());
for (let n = 1; n <= 5; n++) for (const c of ['', '-mobile']) { const r = await fetch(`${U}/site/banners/${n}${c}.webp`); console.log('LOGO banner', n + c, r.status, r.headers.get('content-type')); }
console.log('API', (await fetch(U + '/api/health')).status);
