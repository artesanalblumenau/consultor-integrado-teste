// Fotos do tema de Ano Novo no site oficial (so le), 3 rodadas.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let k = 0; k < 3; k++) { for (const n of ['relogio', 'relogio-mobile', 'tacas', 'tacas-mobile', 'tacas-frente', 'tacas-mobile-frente']) { const r = await fetch(`${U}/site/imagens/temas/ano-novo/${n}.webp`); console.log('FOTO', k, n, r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength, r.headers.get('cf-cache-status'), r.headers.get('cache-control')); } await new Promise((r) => setTimeout(r, 8000)); }
