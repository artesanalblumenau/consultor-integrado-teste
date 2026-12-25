// Tema de Ano Novo no site oficial (so le).
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let i = 0; i < 20; i++) { const h = await (await fetch(U + '/site/index.html?x=' + Date.now())).text(); if (h.includes('id="ab-ano-novo"')) { console.log('BLOCO NO AR', h.includes('Novos sonhos, novos desafios'), 'natal:', h.includes('TEMA DE NATAL')); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
for (const n of ['relogio', 'relogio-mobile', 'tacas', 'tacas-mobile', 'tacas-frente', 'tacas-mobile-frente']) { const r = await fetch(`${U}/site/imagens/temas/ano-novo/${n}.webp`); console.log(n, r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength); }
for (const c of ['/api/config', '/api/ia', '/api/frete/status']) { const r = await fetch(U + c); console.log(c, r.status, (await r.text()).slice(0, 120)); }
