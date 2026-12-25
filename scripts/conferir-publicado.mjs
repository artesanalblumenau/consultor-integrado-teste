// Site oficial (so le): regra nova dos banners no ar e a linha 6 da planilha.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
let h = '';
for (let i = 0; i < 28; i++) { h = await (await fetch(U + '/?x=' + Date.now())).text(); if (h.includes('eu \u00e9 que determino na planilha')) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
console.log('LOGO lista', await (await fetch(U + '/site/banners/lista.json')).text());
const P = h.match(/https:\/\/script\.google\.com\/macros\/s\/AKfycbxSwAzl[^"]+/)[0];
const d = await (await fetch(P)).json(); console.log('LOGO linha 6', JSON.stringify(d.banners[5]));
console.log('API', (await fetch(U + '/api/health')).status);
