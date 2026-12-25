// Site oficial e planilha (so le): banner 6 e as datas da aba Banners.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
const P = (await (await fetch(U + '/')).text()).match(/https:\/\/script\.google\.com\/macros\/s\/AKfycbxSwAzl[^"]+/)[0];
console.log('LOGO lista', await (await fetch(U + '/site/banners/lista.json?x=' + Date.now())).text());
for (const f of ['temporario-seis', 'temporario-seis-mobile', '6', '6-mobile']) { const r = await fetch(`${U}/site/banners/${f}.webp?x=` + Date.now()); console.log('LOGO', f, r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength); }
for (let i = 0; i < 3; i++) try { const d = await (await fetch(P, { signal: AbortSignal.timeout(30000) })).json(); console.log('LOGO planilha banners', JSON.stringify(d.banners), 'temas', (d.temas || []).length); break; } catch (e) { console.log('LOGO planilha erro', String(e)); }
