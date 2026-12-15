// Manda perguntas escolhidas pelo Luciano para a aba Caderno (Status NOVO), igual ao site faz. Pedido do Luciano 15/12.
import fs from 'node:fs';
const URL_CADERNO = 'https://script.google.com/macros/s/AKfycbx0_C-qrkUdVDjby4BMXBsn1Ki6kkK79xA0i7t-GN1G2Q76X2QkqpeYA59PmQx3vZPhHA/exec';
const itens = JSON.parse(fs.readFileSync('scripts/caderno-itens.json', 'utf8'));
for (const it of itens) {
  const u = new URL(URL_CADERNO);
  u.searchParams.set('acao', 'registrar'); u.searchParams.set('pergunta', it.pergunta);
  u.searchParams.set('resposta', it.resposta); u.searchParams.set('tipo', it.tipo);
  const r = await fetch(u, { redirect: 'follow' }); const t = await r.text();
  console.log('CADERNO', JSON.stringify(it.pergunta), r.status, t.slice(0, 200));
  await new Promise((ok) => setTimeout(ok, 1500));
}
// Depois: lê as respostas APROVADAS (para o Claude conferir as palavras do Luciano).
const lidas = await (await fetch(URL_CADERNO, { redirect: 'follow' })).json();
console.log('APROVADAS ' + JSON.stringify(lidas));
