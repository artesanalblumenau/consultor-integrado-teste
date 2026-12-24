// Tarefa 156: IAs valendo, lista do Google e teste das candidatas no site oficial (so le, nao troca nada).
const U = 'https://catalogo.artesanalblumenau.workers.dev';
const j = async (c) => { const r = await fetch(U + c); return [r.status, await r.json().catch(() => null)]; };
const [s, d] = await j('/api/ia'); console.log('API/IA', s, JSON.stringify(d));
for (const m of [d.principal, d.reserva, 'gemini-9.9-flash-lite']) for (const p of [0, 1, 2]) {
  const t = Date.now(), r = await j(`/api/ia/testar?modelo=${m}&p=${p}`); console.log('TESTE', m, p, Date.now() - t, 'ms', JSON.stringify(r));
}
console.log('nome ruim', JSON.stringify(await j('/api/ia/testar?modelo=gpt-5&p=0')));
for (const c of ['/api/config', '/api/frete/status']) console.log(c, JSON.stringify(await j(c)).slice(0, 200));
