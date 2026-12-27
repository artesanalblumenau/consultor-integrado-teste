// Diagnóstico (só leitura, 27/12): o PAC some porque o Melhor Envio não manda, ou porque o site filtra?
const SITE = 'https://catalogo.artesanalblumenau.workers.dev';
const H = { 'x-espiao-token': process.env.ESPIAO_TOKEN ?? '' };
for (const [nome, q] of [['Indaial','cep=89080001&f60=1&f100=0&valor=92'],['Brusque','cep=88350001&f60=0&f100=1&valor=150'],['Itajai','cep=88301001&f60=1&f100=1&valor=242'],['Florianopolis','cep=88054020&f60=0&f100=4&valor=600']]) {
  let b = {}, st;
  for (let i = 0; i < 3; i++) { const r = await fetch(`${SITE}/api/frete?${q}&diag=1`, { headers: H }); st = r.status; b = await r.json().catch(() => ({})); if (b.diagnostico) break; await new Promise(s => setTimeout(s, 4000)); }
  console.log(`\n== ${nome} HTTP ${st}`);
  console.log('NO SITE:', (b.opcoes ?? []).map(o => `${o.transportadora} ${o.servico} ${o.preco}`).join(' | '));
  if (!b.diagnostico) { console.log('SEM DIAGNOSTICO', JSON.stringify(b)); continue; }
  for (const d of b.diagnostico) console.log('CRU', d.empresa, '|', d.servico, '| preco', d.custom_price ?? d.price, '| erro:', d.erro);
}
