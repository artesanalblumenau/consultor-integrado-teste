// Tema de Ano Novo no site oficial (so le): espera a versao nova e confere as fotos.
import { createHash } from 'node:crypto';
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let i = 0; i < 28; i++) { const h = await (await fetch(U + '/site/index.html?x=' + Date.now())).text(); if (h.includes('left:54.228%')) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
for (let k = 0; k < 3; k++) { await new Promise((r) => setTimeout(r, 10000)); for (const n of ['relogio', 'relogio-mobile', 'tacas', 'tacas-mobile', 'tacas-frente', 'tacas-mobile-frente']) { const r = await fetch(`${U}/site/imagens/temas/ano-novo/${n}.webp`), b = Buffer.from(await r.arrayBuffer()); console.log('FOTO', k, n, r.status, r.headers.get('content-type'), createHash('md5').update(b).digest('hex')); } }
for (const c of ['/api/config', '/api/frete/status']) { const r = await fetch(U + c); console.log('API', c, r.status, (await r.text()).slice(0, 100)); }
