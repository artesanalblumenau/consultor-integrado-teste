// Situacao publica da Cloudflare e o que esta no ar. So leitura.
const j = async (u) => (await fetch(u)).json();
const s = await j('https://www.cloudflarestatus.com/api/v2/summary.json');
console.log('CF geral', s.status.description);
for (const c of s.components.filter((c) => /Workers|Pages|Dashboard|^API|Builds/i.test(c.name))) console.log('CF', c.name, c.status);
const i = await j('https://www.cloudflarestatus.com/api/v2/incidents.json');
for (const x of i.incidents.slice(0, 12)) console.log('CF incidente', x.created_at, x.status, x.impact, x.name, '|', (x.incident_updates[0]?.body || '').slice(0, 260).replace(/\n/g, ' '));
const h = await (await fetch('https://catalogo.artesanalblumenau.workers.dev/')).text(); console.log('CF no ar: novo?', h.includes('/site/icones.css'), 'antigo?', h.includes('font-awesome'));
