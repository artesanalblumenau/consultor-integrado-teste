// So leitura (16/12 noite): o site no ar ja tem a versao sem Diag/Log? Compara o arquivo do chat.
const BASE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
for (const p of ['/consultor-embed.html?ab-embed=1&x=' + Date.now(), '/index.html?x=' + Date.now(), '/?x=' + Date.now()]) {
  const r = await fetch(BASE + p, { headers: { 'cache-control': 'no-cache' } });
  const html = await r.text();
  const js = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/g) || [];
  console.log(p.split('?')[0], r.status, 'arquivos:', [...new Set(js)].join(', ') || '-');
  for (const a of new Set(js)) {
    const t = await (await fetch(BASE + '/' + a)).text();
    console.log('  ', a, 'tem "Log (":', t.includes('Log ('), '| tem "Diagnóstico ":', t.includes('Diagnóstico '));
  }
}
