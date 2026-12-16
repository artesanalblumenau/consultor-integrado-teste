// So leitura (16/12): o site no ar ja tem o botao Compartilhar? Abre a pagina e procura o codigo novo.
const URL_SITE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/?perfume=ABM056&x=' + Date.now();
const r = await fetch(URL_SITE, { headers: { 'cache-control': 'no-cache' } });
const html = await r.text();
console.log('status', r.status, 'tamanho', html.length);
for (const marca of ['data-share-code', 'ab-compartilhar:inicio', 'abAbrirPerfumeDoLink', 'bolinha']) console.log(marca, html.includes(marca) ? 'SIM' : 'NAO');
