// Lê as respostas APROVADAS do Caderno do mesmo jeito que o site (GET no CADERNO_URL), mede o tempo
// e testa no site 3 perguntas do Luciano (15/12 21h33). Não manda nada para o Caderno.
const URL_CADERNO = 'https://script.google.com/macros/s/AKfycbx0_C-qrkUdVDjby4BMXBsn1Ki6kkK79xA0i7t-GN1G2Q76X2QkqpeYA59PmQx3vZPhHA/exec';
for (let i = 1; i <= 3; i++) {
  const t0 = Date.now();
  try {
    const res = await fetch(URL_CADERNO, { redirect: 'follow' });
    const txt = await res.text();
    const ms = Date.now() - t0;
    let data; try { data = JSON.parse(txt); } catch { data = null; }
    console.log(`Leitura ${i}: status ${res.status}, ${ms} ms, ${data?.respostas?.length ?? 'SEM LISTA'} respostas aprovadas`);
    if (i === 1 && data?.respostas) for (const r of data.respostas) console.log(`  - ${String(r.pergunta).slice(0,50)} | palavras: ${String(r.palavras).slice(0,120)}`);
    if (!data) console.log('  corpo:', txt.slice(0, 300));
  } catch (e) { console.log(`Leitura ${i}: ERRO ${e.message} em ${Date.now() - t0} ms`); }
}
const SITE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/api/chat';
for (const message of ['posso trocar se não gostar?', 'aceita pix?', 'os perfumes são EDP ou EDT?']) {
  const t0 = Date.now();
  try {
    const res = await fetch(SITE, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-AB-Session-ID': 'diagnostico-caderno-1512', Origin: 'https://consultor-integrado-teste.artesanalblumenau.workers.dev', Referer: 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/consultor-embed.html?ab-embed=1', 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36' }, body: JSON.stringify({ message, history: [], profile: {} }) });
    const j = await res.json();
    console.log(`SITE "${message}" → ${j.model} (${Date.now() - t0} ms): ${String(j.replyText).slice(0, 90)}`);
  } catch (e) { console.log(`SITE "${message}" → ERRO ${e.message}`); }
}
