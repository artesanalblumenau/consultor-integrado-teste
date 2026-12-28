// O navegador guarda as fotos? (cabecalhos) So leitura.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (const c of ['/', '/site/banners/2.webp', '/site/loja.css', '/site/imagens/femininos/ABF066_Chloe.webp']) { const r = await fetch(U + c); const e = r.headers.get('etag'); await r.arrayBuffer();
  const s = e ? await fetch(U + c, { headers: { 'If-None-Match': e } }) : null; console.log('CACHE', c, r.status, r.headers.get('cache-control'), e, 'de novo:', s?.status, r.headers.get('content-encoding')); }
