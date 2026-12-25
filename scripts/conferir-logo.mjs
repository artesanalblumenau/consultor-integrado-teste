// Logo em contorno no site oficial (so le).
import { createHash } from 'node:crypto';
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let i = 0; i < 28; i++) { const h = await (await fetch(U + '/site/index.html?x=' + Date.now())).text(); if (h.includes('/site/imagens/logo-ab-celular.svg')) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
await new Promise((r) => setTimeout(r, 15000));
for (const n of ['logo-ab', 'logo-ab-celular']) { const r = await fetch(`${U}/site/imagens/${n}.svg`), b = Buffer.from(await r.arrayBuffer()); console.log('LOGO', n, r.status, r.headers.get('content-type'), createHash('md5').update(b).digest('hex')); }
const r = await fetch(U + '/api/health'); console.log('API', r.status, (await r.text()).slice(0, 80));
