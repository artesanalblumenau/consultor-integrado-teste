// Diagnóstico (só leitura): consulta o frete no site de teste depois do token de verdade (18/12).
const SITE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const casos = [
  { nome: '1 de 100 ml, R$ 120', q: 'cep=88504020&f60=0&f100=1&valor=120' },
  { nome: '2 de 60 + 1 de 100, R$ 242', q: 'cep=88504020&f60=2&f100=1&valor=242' },
  { nome: '3 frascos, SP capital', q: 'cep=01310100&f60=0&f100=3&valor=300' },
];
const st = await fetch(`${SITE}/api/frete/status`).then(r => r.text()).catch(e => 'erro ' + e);
console.log('STATUS:', st);
for (const c of casos) {
  const r = await fetch(`${SITE}/api/frete?${c.q}`, { headers: { 'x-forwarded-for': 'diagnostico' } });
  const t = await r.text();
  console.log(`\n== ${c.nome} -> HTTP ${r.status}\n${t}`);
  await new Promise(s => setTimeout(s, 1500));
}
