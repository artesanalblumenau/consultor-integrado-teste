// So leitura (19/12): catalogo de emergencia com a Alteracao 41 + site oficial continua sendo o consultor.
const NOVO = 'AKfycbwbLE6xVmi_JHqb', ANTIGO = 'AKfycbxBbWss8ATylnQ8';
for (const [nome, url] of [['RESERVA', 'https://catalogo-reserva.artesanalblumenau.workers.dev/'], ['OFICIAL', 'https://catalogo.artesanalblumenau.workers.dev/']]) {
  try {
    const r = await fetch(url + '?x=' + Date.now(), { signal: AbortSignal.timeout(30000) });
    const t = await r.text();
    console.log(`${nome}: ${r.status} | catalogo novo: ${t.includes(NOVO) ? 'SIM' : 'nao'} | luc.bnu: ${t.includes(ANTIGO) ? 'SIM' : 'nao'} | tem Alteracao 40 (setas 64px): ${t.includes('width:64px;height:64px') ? 'sim' : 'nao'} | eh o consultor (index-*.js): ${/assets\/index-[\w-]+\.js/.test(t) ? 'SIM' : 'nao'}`);
  } catch (e) { console.log(`${nome}: ERRO ${e}`); }
}
const h = await fetch('https://catalogo.artesanalblumenau.workers.dev/api/health').then(r => r.status).catch(() => 0);
const c = await fetch('https://catalogo.artesanalblumenau.workers.dev/api/catalog?x=' + Date.now()).then(r => r.json()).catch(() => ({}));
console.log(`OFICIAL api/health: ${h} | perfumes: ${(c.products || []).length}`);
