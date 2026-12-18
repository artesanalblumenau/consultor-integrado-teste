// Diagnóstico (só leitura, 18/12): resposta crua do Melhor Envio (J&T sumida; prazos). Senha do Espião só no cabeçalho.
const SITE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const H = { 'x-espiao-token': process.env.ESPIAO_TOKEN ?? '' };
const casos = [
  'cep=88054020&f60=0&f100=1&valor=120&diag=1',
  'cep=88054020&f60=2&f100=1&valor=242&diag=1',
];
for (const q of casos) {
  const r = await fetch(`${SITE}/api/frete?${q}`, { headers: H });
  const b = await r.json().catch(() => ({}));
  console.log(`\n== ${q.replace(/&diag=1/, '')} -> HTTP ${r.status}`);
  for (const o of (b.opcoes ?? [])) console.log('OPCAO', JSON.stringify(o));
  if (!b.diagnostico) { console.log('SEM DIAGNOSTICO (versao nova ainda nao no ar?)', JSON.stringify(b)); continue; }
  console.log('(diagnostico com', b.diagnostico.length, 'servicos)');
  await new Promise(s => setTimeout(s, 1500));
}
