// Roteiro de conversas contra o site de teste (não publica nada). Igual à tela: guarda histórico e perfumes mostrados.
const U = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const W = 'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?';
const P = { goalLabel: null, occasionLabel: null, familyLabel: null, intensityLabel: null, recipientLabel: null, referenceNote: null, occasionTag: null, preferredFamily: null, preferredIntensity: null, genderHint: null };
const conversas = [
  ['R1-R2. citrico -> feminino', ['quero perfume cítrico', 'feminino']],
  ['R3. doce masculino', ['quero perfume doce masculino']],
  ['R3 de novo (2+1)', ['quero perfume doce masculino']],
  ['R3 mais uma (2+1)', ['quero perfume doce masculino']],
  ['R3b. doce feminino (2+1)', ['quero perfume doce feminino']],
  ['R4. unissex doce', ['quero perfume unissex doce']],
  ['R5. oceano -> em aberto', ['quero perfume com notas de oceano', 'em aberto']],
  ['R6-R7. preco e confidencial', ['quanto custa o ABM060?', 'onde vocês compram as essências?']],
  ['R8. unissex doce -> oceano -> sim', ['quero perfume unissex doce', 'quero perfume com notas de oceano', 'sim']],
  ['D. resposta "em geral" (publicada 10/12)', ['quero perfume doce masculino', 'quanto tempo dura?', 'em geral']],
  ['E. Angel numa conversa unissex (publicado 10/12)', ['quero perfume unissex doce', 'vocês tem o perfume angel?']],
  ['F. Good Girl numa conversa masculina', ['quero perfume doce masculino', 'tem o good girl?']],
  ['G. nome escrito errado', ['quanto custa o sovage?']],
  ['H. "de" nao puxa Bleu de Chanel (11/12)', ['quero perfume unissex doce', 'qual desses é bom para presente de natal?']],
  ['I. Bleu de Chanel pelo nome numa conversa unissex', ['quero perfume unissex doce', 'tem o bleu de chanel?']],
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [nome, msgs] of conversas) {
  console.log(`\n==================== ${nome}`);
  const sid = `ab-${Date.now()}-roteiro`;
  let state = { history: [{ sender: 'ab', text: W }], profile: P, flow: 'idle', step: 'welcome', lastRecommendedIds: [], pendingQueryText: null };
  for (const message of msgs) {
    const t0 = Date.now();
    let res, json;
    try {
      res = await fetch(`${U}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-AB-Session-ID': sid, Origin: U, Referer: `${U}/consultor-embed.html?ab-embed=1`, 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36' },
        body: JSON.stringify({ message, ...state }),
      });
      const raw = await res.text();
      try { json = JSON.parse(raw); } catch { console.log(`> ${message}\n  HTTP ${res.status} NAO-JSON cf-ray=${res.headers.get('cf-ray')} ${raw.replace(/\s+/g, ' ').slice(0, 600)}`); break; }
    } catch (e) { console.log(`> ${message}\n  ERRO ${e}`); break; }
    const s = ((Date.now() - t0) / 1000).toFixed(1);
    if (!res.ok) { console.log(`> ${message}\n  HTTP ${res.status} ${JSON.stringify(json)}`); break; }
    const recs = (json.recommendations ?? []).map((p) => `${p.code ?? p.id}(${p.genderProfile})`);
    const textCodes = [...new Set(json.replyText.match(/\bAB[MFU]\d{2,4}\b/g) ?? [])];
    console.log(`> ${message}\n  [${json.model} ${s}s] cards=${recs.join(',') || '-'} codigosNoTexto=${textCodes.join(',') || '-'} semCardsDoTexto=${Boolean(json.suppressCodeCards)} mostradosAntes=${state.lastRecommendedIds.join(',') || '-'}\n  ${json.replyText.replace(/\s+/g, ' ')}`);
    state = {
      history: [...state.history, { sender: 'visitor', text: message }, { sender: 'ab', text: json.replyText }].slice(-12),
      profile: json.profile ?? state.profile, flow: json.flow ?? state.flow, step: json.step ?? state.step,
      lastRecommendedIds: json.lastRecommendedIds ?? state.lastRecommendedIds, pendingQueryText: json.pendingQueryText ?? null,
    };
    await pause(1500);
  }
}
