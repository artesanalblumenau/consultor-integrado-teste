// So leitura (24/12): o topo novo e os cards alinhados ja estao no ar?
const BASE = 'https://catalogo.artesanalblumenau.workers.dev';
const r = await fetch(BASE + '/?x=' + Date.now(), { headers: { 'cache-control': 'no-cache' } });
const h = await r.text();
console.log('pagina', r.status, h.length);
console.log('logo nova na pagina:', h.includes('/site/imagens/logo-artesanal.webp'));
console.log('topo do computador:', h.includes('Topo do computador (Luciano 24/12, tarefa 149)'));
console.log('cards alinhados:', h.includes('#perfumesListContainer > :not([hidden]) ~ :not([hidden])'));
console.log('parada pelo cabecalho:', h.includes('--ab-parada'));
console.log('rodape alinhado:', h.includes('ab-rodape-alinhado'));
const l = await fetch(BASE + '/site/imagens/logo-artesanal.webp?x=' + Date.now());
console.log('arquivo da logo', l.status, l.headers.get('content-type'), (await l.arrayBuffer()).byteLength);
