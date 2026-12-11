// Teste só da Gemma (não publica nada): o Espião finge que o Google caiu ('google-fora') só nestas perguntas.
const U = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const TOKEN = process.env.ESPIAO_TOKEN?.trim();
if (!TOKEN) { console.log('SEM SENHA DO ESPIAO NO GITHUB'); process.exit(1); }
const W = 'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?';
const P = { goalLabel: null, occasionLabel: null, familyLabel: null, intensityLabel: null, recipientLabel: null, referenceNote: null, occasionTag: null, preferredFamily: null, preferredIntensity: null, genderHint: null };
const conversas = [
  ['G1 doce masculino', ['quero perfume doce masculino']],
  ['G2 floral feminino para o dia', ['quero perfume floral feminino para o dia']],
  ['G3 unissex amadeirado', ['quero perfume unissex amadeirado']],
  ['G4 masculino para trabalho', ['quero perfume masculino discreto para o trabalho']],
  ['G5 feminino marcante noite', ['quero perfume feminino marcante para a noite']],
  ['G6 pergunta depois dos cards', ['quero perfume doce masculino', 'qual desses fixa mais?']],
  ['G7 contratipo x original', ['qual a diferença entre contratipo e perfume original?']],
  ['G8 tem Angel', ['vocês tem o perfume angel?']],
  ['G9 presente para minha mãe', ['quero um perfume feminino para dar de presente para minha mãe']],
  ['G10 algo parecido com Sauvage', ['quero um perfume masculino parecido com o sauvage']],
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const quem = {};
for (const [nome, msgs] of conversas) {
  console.log(`\n==================== ${nome}`);
  const sid = `ab-${Date.now()}-gemma`;
  let state = { history: [{ sender: 'ab', text: W }], profile: P, flow: 'idle', step: 'welcome', lastRecommendedIds: [], pendingQueryText: null };
  for (const message of msgs) {
    const t0 = Date.now();
    let res, json;
    try {
      res = await fetch(`${U}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-AB-Session-ID': sid, Origin: U, Referer: `${U}/consultor-embed.html?ab-embed=1`, 'x-espiao-token': TOKEN, 'x-espiao-simular': 'google-fora' },
        body: JSON.stringify({ message, ...state }),
      });
      json = await res.json();
    } catch (e) { console.log(`> ${message}\n  ERRO ${e}`); break; }
    const s = ((Date.now() - t0) / 1000).toFixed(1);
    if (!res.ok) { console.log(`> ${message}\n  HTTP ${res.status} ${JSON.stringify(json).slice(0, 300)}`); quem['erro'] = (quem['erro'] ?? 0) + 1; break; }
    quem[json.model] = (quem[json.model] ?? 0) + 1;
    const recs = (json.recommendations ?? []).map((p) => `${p.code ?? p.id}(${p.genderProfile})`);
    console.log(`> ${message}\n  [${json.model} ${s}s] cards=${recs.join(',') || '-'}\n  ${json.replyText.replace(/\s+/g, ' ')}`);
    state = { history: [...state.history, { sender: 'visitor', text: message }, { sender: 'ab', text: json.replyText }].slice(-12), profile: json.profile ?? state.profile, flow: json.flow ?? state.flow, step: json.step ?? state.step, lastRecommendedIds: json.lastRecommendedIds ?? state.lastRecommendedIds, pendingQueryText: json.pendingQueryText ?? null };
    await pause(2000);
  }
}
console.log('\nRESUMO quem respondeu:', JSON.stringify(quem));
