// So leitura (19/12): o catalogo novo (dentro da PEFUMES) entrega a MESMA lista que o antigo (luc.bnu)?
const G = (id) => `https://script.google.com/macros/s/${id}/exec`;
const URLS = {
  antigo_lucbnu: G('AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo'),
  novo_pefumes: G('AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C'),
};
async function pegar(url, extra = '') {
  const t = Date.now();
  const r = await fetch(url + extra, { redirect: 'follow', signal: AbortSignal.timeout(30000) });
  const txt = await r.text();
  return { status: r.status, ms: Date.now() - t, txt };
}
for (let rodada = 1; rodada <= 3; rodada++) {
  const a = await pegar(URLS.antigo_lucbnu);
  const n = await pegar(URLS.novo_pefumes);
  let la = -1, ln = -1;
  try { la = JSON.parse(a.txt).length - 1; } catch {}
  try { ln = JSON.parse(n.txt).length - 1; } catch {}
  console.log(`RODADA ${rodada}: antigo ${a.status} ${la} linhas ${a.ms} ms | novo ${n.status} ${ln} linhas ${n.ms} ms | IGUAIS: ${a.txt === n.txt ? 'SIM' : 'NAO'}`);
  if (a.txt !== n.txt) console.log('novo comeca com:', n.txt.slice(0, 300));
}
// JSONP (o jeito que a pagina do site usa)
const cb = await pegar(URLS.novo_pefumes, '?callback=teste123');
console.log('JSONP novo:', cb.status, cb.txt.slice(0, 30));
