// Perguntas que NAO sao pedido de perfume, todas ao mesmo tempo (como no pico). Nao publica nada; sessao "diagnostico-" nao anota no Caderno.
const U = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const W = 'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?';
const P = { goalLabel: null, occasionLabel: null, familyLabel: null, intensityLabel: null, recipientLabel: null, referenceNote: null, occasionTag: null, preferredFamily: null, preferredIntensity: null, genderHint: null };
const conversas = [
  ['vocês entregam em Itajaí?'], ['qual o prazo de entrega para Joinville?'], ['quanto custa o frete?'],
  ['quais as formas de pagamento?'], ['aceita pix? dá para parcelar no cartão?'], ['onde fica a loja?'],
  ['qual o horário de funcionamento?'], ['qual a diferença do contratipo pro original?'], ['o perfume de vocês é original?'],
  ['qual perfume fixa mais?'], ['quanto tempo dura o perfume na pele?'], ['posso trocar se não gostar?'],
  ['vocês fazem kit para presente?'], ['qual a validade do perfume?'], ['vocês tem amostra?'],
  ['os perfumes são EDP ou EDT?'], ['vocês vendem para revenda?'], ['como faço o pedido?'],
  ['quero perfume doce masculino', 'qual desses fixa mais?'],
  ['quero perfume feminino floral', 'qual a diferença entre eles?'],
  // SEMPRE no teste (pedido do Luciano 15/12): provocar a pergunta sobre os perfumes mostrados.
  // Errado = "Para eu acertar nas opções: quer continuar com perfumes ...?" (pergunta de gênero de novo).
  ['quero perfume feminino floral', 'qual a diferença entre eles?'],
  ['quero perfume doce masculino', 'qual a diferença entre eles?'],
  ['quero perfume unissex cítrico', 'compara esses perfumes'],
  ['quero perfume feminino doce', 'qual dessas é mais suave?'],
  ['quero perfume masculino amadeirado', 'esses são bons para o dia?'],
];
async function conversa(msgs, i) {
  const sid = `diagnostico-perguntas-${Date.now()}-${i}`;
  let state = { history: [{ sender: 'ab', text: W }], profile: P, flow: 'idle', step: 'welcome', lastRecommendedIds: [], pendingQueryText: null };
  const out = [];
  for (const message of msgs) {
    const t0 = Date.now(); let r = { pergunta: message };
    try {
      const res = await fetch(`${U}/api/chat`, { method: 'POST', signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json', 'X-AB-Session-ID': sid, Origin: U, Referer: `${U}/consultor-embed.html?ab-embed=1`, 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36' },
        body: JSON.stringify({ message, ...state }) });
      const raw = await res.text(); let j = null; try { j = JSON.parse(raw); } catch {}
      r.http = res.status; r.s = ((Date.now() - t0) / 1000).toFixed(1);
      if (!j || !res.ok) { r.modelo = 'ERRO'; r.texto = raw.replace(/\s+/g, ' ').slice(0, 300); out.push(r); break; }
      r.modelo = j.model; r.cards = (j.recommendations ?? []).map((p) => p.code ?? p.id).join(',') || '-'; r.texto = (j.replyText ?? '').replace(/\s+/g, ' ');
      state = { history: [...state.history, { sender: 'visitor', text: message }, { sender: 'ab', text: j.replyText }].slice(-12), profile: j.profile ?? state.profile, flow: j.flow ?? state.flow, step: j.step ?? state.step, lastRecommendedIds: j.lastRecommendedIds ?? state.lastRecommendedIds, pendingQueryText: j.pendingQueryText ?? null };
    } catch (e) { r.s = ((Date.now() - t0) / 1000).toFixed(1); r.modelo = 'ERRO'; r.texto = String(e); out.push(r); break; }
    out.push(r);
  }
  return out;
}
console.log('INICIO', new Date().toISOString());
const res = await Promise.all(conversas.map((m, i) => conversa(m, i)));
res.forEach((c, i) => c.forEach((r) => console.log('RES ' + JSON.stringify({ n: i + 1, ...r }))));
console.log('FIM', new Date().toISOString());
