// Vigia diário do Consultor AB (ramo vigia-diario; não publica nada).
// Faz o que um cliente faria e diz, em português simples, se algo está errado.
// Uso: node scripts/vigia.mjs https://consultor-integrado-teste.artesanalblumenau.workers.dev
import fs from 'node:fs';

/** Avalia os resultados. Devolve { problemas, avisos } em português simples. */
export function avaliarVigia(r) {
  const problemas = [];
  const avisos = [];
  if (!r.health || r.health.status !== 200) problemas.push(`O consultor não respondeu ao "está vivo?" (código ${r.health?.status ?? 'sem resposta'}).`);
  if (!r.site || r.site.status !== 200 || !r.site.temCarrossel) problemas.push(`A página do site não abriu direito (código ${r.site?.status ?? 'sem resposta'}).`);
  if (r.config?.body?.consultantEnabled === false) avisos.push('O consultor está DESLIGADO (pela planilha MENSAGENS DO SITE ou pela Cloudflare). Se não foi você, confira.');
  const total = r.catalogo?.body?.products?.length ?? 0;
  if (!r.catalogo || r.catalogo.status !== 200 || total === 0) problemas.push(`O catálogo não carregou (código ${r.catalogo?.status ?? 'sem resposta'}, ${total} perfumes).`);
  else if (total < 100) avisos.push(`O catálogo carregou só ${total} perfumes (normalmente são mais de 190). Confira a planilha.`);
  const chat = r.chat;
  if (r.config?.body?.consultantEnabled !== false) {
    if (!chat || chat.status !== 200) {
      const code = chat?.body?.code ?? '';
      if (code === 'DAILY_QUOTA_EXHAUSTED') problemas.push('A cota grátis do Google acabou: o consultor está respondendo só pelo plano C/Gemma.');
      else problemas.push(`O chat falhou na pergunta de teste (código ${chat?.status ?? 'sem resposta'} ${code}).`);
    } else {
      const recs = chat.body?.recommendations ?? [];
      if (recs.length === 0) problemas.push('O chat respondeu à pergunta de teste ("quero perfume masculino doce") mas sem cards de perfume.');
      if (recs.some((p) => p.genderProfile === 'feminino')) problemas.push('O chat mostrou perfume feminino num pedido masculino.');
      if (chat.body?.model === 'backend-plano-c') avisos.push('O Google não respondeu a tempo; o plano C (sem IA) atendeu. Se repetir vários dias, vale olhar.');
    }
    const preco = r.preco;
    if (!preco || preco.status !== 200 || !/R\$/.test(preco.body?.replyText ?? '')) problemas.push('A pergunta "quanto custa o ABM060?" não trouxe o preço.');
  }
  return { problemas, avisos };
}

async function pedir(base, path, init = {}) {
  const inicio = Date.now();
  try {
    const res = await fetch(base + path, { ...init, signal: AbortSignal.timeout(40000) });
    const text = await res.text();
    let body = null;
    try { body = JSON.parse(text); } catch { body = null; }
    return { status: res.status, body, text: body ? '' : text.slice(0, 300), ms: Date.now() - inicio };
  } catch (error) {
    return { status: 0, body: null, text: String(error).slice(0, 200), ms: Date.now() - inicio };
  }
}

async function main() {
  const base = (process.argv[2] || '').replace(/\/+$/, '');
  const sessao = 'vigia' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  const chatInit = (message) => ({
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-ab-session-id': sessao },
    body: JSON.stringify({ message, history: [], flow: 'idle', step: 'welcome', lastRecommendedIds: [] }),
  });
  const r = {};
  r.health = await pedir(base, '/api/health');
  const site = await pedir(base, '/');
  r.site = { status: site.status, temCarrossel: (site.text || '').includes('ab-banner') || site.status === 200 };
  r.config = await pedir(base, '/api/config');
  r.catalogo = await pedir(base, '/api/catalog');
  r.chat = await pedir(base, '/api/chat', chatInit('quero perfume masculino doce'));
  r.preco = await pedir(base, '/api/chat', chatInit('quanto custa o ABM060?'));
  const { problemas, avisos } = avaliarVigia(r);
  const resumo = {
    quando: new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
    tudoCerto: problemas.length === 0,
    problemas, avisos,
    detalhes: {
      catalogo: r.catalogo?.body?.products?.length ?? 0,
      chatModelo: r.chat?.body?.model ?? null,
      chatCards: (r.chat?.body?.recommendations ?? []).map((p) => `${p.code ?? p.id} (${p.genderProfile})`),
      chatTempoSegundos: Math.round((r.chat?.ms ?? 0) / 100) / 10,
      precoResposta: (r.preco?.body?.replyText ?? '').slice(0, 160),
    },
  };
  console.log('VIGIA-RESULTADO ' + JSON.stringify(resumo));
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Vigia diário — ${resumo.quando}\n\n${resumo.tudoCerto ? '✅ Tudo certo.' : '❌ Problemas:\n' + problemas.map((p) => `- ${p}`).join('\n')}\n${avisos.length ? '\n⚠️ Avisos:\n' + avisos.map((a) => `- ${a}`).join('\n') : ''}\n`);
  }
  process.exit(problemas.length ? 1 : 0);
}

if (process.argv[1] && process.argv[1].endsWith('vigia.mjs')) main();
