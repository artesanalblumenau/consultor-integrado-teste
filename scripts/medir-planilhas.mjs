// Só LÊ: mede quanto cada planilha do Google demora (3 leituras seguidas) e o Caderno e o catálogo com
// 30 pedidos ao mesmo tempo (como no pico). Não publica nada e não grava nada. (16/12)
const P = {
  'Chave (MENSAGENS DO SITE)': 'https://script.google.com/macros/s/AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec',
  'Caderno': 'https://script.google.com/macros/s/AKfycbx0_C-qrkUdVDjby4BMXBsn1Ki6kkK79xA0i7t-GN1G2Q76X2QkqpeYA59PmQx3vZPhHA/exec',
  'Catálogo': 'https://script.google.com/macros/s/AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo/exec',
  'Notas aprovadas': 'https://script.google.com/macros/s/AKfycbxstZpkwl7Wd1cWHPoKNDeK0Lj3EwNeh8sbN0z6U5HR6xKIO882cqRICfM0DPowzWJ_PQ/exec',
  'Fidelidade (status)': 'https://script.google.com/macros/s/AKfycbzBtBC_2w0pRiWlOy3Z8iy_mmgQLZbe76kyHSGngsIQi5OTyqO1-2FYHxCf6u_PtA8C/exec?acao=status',
};
async function ler(url) {
  const t0 = Date.now();
  try { const r = await fetch(url, { redirect: 'follow' }); await r.text(); return { ms: Date.now() - t0, ok: r.ok }; }
  catch (e) { return { ms: Date.now() - t0, ok: false }; }
}
const fmt = (v) => (v / 1000).toFixed(1) + ' s';
for (const [nome, url] of Object.entries(P)) {
  const t = [];
  for (let i = 0; i < 3; i++) t.push(await ler(url));
  console.log(`SEGUIDAS ${nome}: ${t.map((x) => fmt(x.ms) + (x.ok ? '' : ' (falhou)')).join(' / ')}`);
}
for (const nome of ['Caderno', 'Catálogo']) {
  const r = await Promise.all(Array.from({ length: 30 }, () => ler(P[nome])));
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  console.log(`30 JUNTOS ${nome}: mais rápido ${fmt(ms[0])}, metade até ${fmt(ms[14])}, mais lento ${fmt(ms[29])}, falhas ${r.filter((x) => !x.ok).length}`);
}
