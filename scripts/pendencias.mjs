// So leitura (27/12): debito nas Duvidas e se algo no ar ainda usa o catalogo da luc.bnu.
for (const [n,U] of [['oficial','https://catalogo.artesanalblumenau.workers.dev/'],['reserva','https://catalogo-reserva.artesanalblumenau.workers.dev/'],['reserva2','https://falling-wind-5265.artesanalblumenau.workers.dev/']]) {
  try { const r = await fetch(U + '?x=' + Date.now()), h = await r.text();
  console.log('L20', n, r.status, '| usa antigo (luc.bnu):', h.includes('AKfycbxBbW'), '| usa novo (PEFUMES):', h.includes('AKfycbwbLE6x'));
  if (n === 'oficial') {
    const d = await (await fetch(h.match(/URL_PLANILHA = "([^"]+)"/)[1])).json();
    for (const q of d.informacoes.perguntas) if (/pagamento/i.test(JSON.stringify(q))) console.log('L20 PERGUNTA', JSON.stringify(q));
    console.log('L20 COMPRAR', JSON.stringify(d.informacoes.paginas.comprar.texto ?? d.informacoes.paginas.comprar).slice(-90));
  } } catch (e) { console.log('L20', n, 'ERRO', e.message); }
}
const c = await (await fetch('https://catalogo.artesanalblumenau.workers.dev/api/catalog')).json().catch(() => null);
const l = Array.isArray(c) ? c : c?.products ?? c?.perfumes ?? c?.items; console.log('L20 servidor le', l?.length, 'perfumes');
