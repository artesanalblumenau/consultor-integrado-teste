// Site oficial (so le): pagina nova e a previa do link.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let i = 0; i < 28; i++) { const n = (await (await fetch(U + '/site/imagens/previa-link.jpg?x=' + Date.now())).arrayBuffer()).byteLength; if (n === 160495) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
const h = await (await fetch(U + '/', { headers: { 'user-agent': 'WhatsApp/2.23' } })).text(); const og = (h.match(/og:image" content="([^"]+)/) || [])[1]; console.log('LOGO previa', og);
const r = await fetch(og); console.log('LOGO', r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength);
const a = await fetch(U + '/api/health'); console.log('API', a.status);
