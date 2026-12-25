// Pagina da Fidelidade no site oficial (so le): espera a versao nova.
const U = 'https://catalogo.artesanalblumenau.workers.dev';
for (let i = 0; i < 28; i++) { const h = await (await fetch(U + '/site/index.html?x=' + Date.now())).text(); if (h.includes('30 dias corridos para retirar') && h.includes('prazoRetirada')) { console.log('PAGINA NOVA NO AR'); break; } console.log('ainda nao'); await new Promise((r) => setTimeout(r, 15000)); }
for (const c of ['/api/health', '/api/fidelidade/status', '/api/fidelidade?numero=123', '/api/frete/status']) { const r = await fetch(U + c); console.log('API', c, r.status, (await r.text()).slice(0, 150)); }
