// Teste de carga do Consultor AB (só leitura: conversa com o site como clientes reais).
// Uso: node scripts/teste-carga.mjs [url]
import { randomUUID } from 'node:crypto';
import { writeFileSync, appendFileSync } from 'node:fs';

const BASE = (process.argv[2] || 'https://consultor-integrado-teste.artesanalblumenau.workers.dev').replace(/\/+$/, '');
const DEGRAUS = (process.env.DEGRAUS || '10,20,30,50').split(',').map(Number);
const PAUSA_MS = Number(process.env.PAUSA_MS || 70_000);
const CONVERSAS = Number(process.env.CONVERSAS || 10);

// Perguntas COM gênero: vão direto ao Gemini (testam os modelos de verdade).
const PERGUNTAS = [
  'Quero um perfume masculino doce e marcante.', 'Procuro um perfume feminino floral para o dia.',
  'Quero um perfume masculino amadeirado para trabalhar.', 'Perfume feminino sofisticado com boa presença.',
  'Quero um perfume unissex cítrico e fresco.', 'Perfume masculino para sair à noite.',
  'Perfume feminino com notas de baunilha.', 'Quero um unissex leve para dias quentes.',
  'Perfume masculino intenso com boa fixação.', 'Perfume masculino aquático ou marinho.',
  'Quero um perfume feminino frutado e elegante.', 'Perfume masculino versátil para o dia a dia.',
  'Perfume feminino oriental e encorpado.', 'Perfume masculino com especiarias.',
  'Perfume feminino delicado mas que apareça.', 'Perfume feminino para presente.',
  'Perfume feminino gourmand.', 'Perfume unissex fresco com presença.',
  'Perfume feminino marcante para a noite.', 'Perfume masculino cítrico para academia.',
];
// Conversa completa: pedido sem gênero -> pergunta de gênero -> resposta.
const CONVERSA = [
  ['quero perfume cítrico', 'feminino'], ['quero perfume doce', 'masculino'], ['quero perfume amadeirado', 'unissex'],
  ['quero perfume floral', 'em aberto'], ['quero perfume com notas de oceano', 'masculino'],
];

const sessao = () => `teste-carga-${randomUUID().replace(/-/g, '')}`.slice(0, 40);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function chat(sessionId, message, history) {
  const inicio = Date.now();
  let status = 0, body = null, erro = null, detalhe = null;
  try {
    const res = await fetch(`${BASE}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-AB-Session-ID': sessionId },
      body: JSON.stringify({ message, history, flow: 'idle', step: history.length ? 'recommended' : 'welcome' }),
      signal: AbortSignal.timeout(60_000),
    });
    status = res.status;
    const bruto = await res.text().catch(() => '');
    try { body = JSON.parse(bruto); } catch { body = null; }
    if (status !== 200) {
      // Guarda a resposta crua do erro (página da Cloudflare, código 1102 etc.) e os cabeçalhos que explicam a causa.
      const h = {}; for (const k of ['cf-ray', 'server', 'content-type', 'cf-cache-status', 'retry-after']) { const v = res.headers.get(k); if (v) h[k] = v; }
      erro = body ? null : `nao-json ${JSON.stringify(h)} :: ${bruto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400)}`;
      // Diagnóstico completo de TODO erro (desde 08/12): de onde veio e qual o código.
      // - Erro do próprio consultor: sempre traz "code" (ex.: CATALOG_UNAVAILABLE, UPSTREAM_UNAVAILABLE).
      // - Erro do Cloudflare: não traz "code" do consultor; costuma trazer um número 1xxx (ex.: 1102 = limite de processamento).
      const todos = {}; for (const [k, v] of res.headers) if (!/^(set-cookie|report-to|nel|alt-svc|accept-ranges)$/i.test(k)) todos[k] = v.slice(0, 200);
      const texto = bruto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const codigoCf = (body && (body.error_code ?? body.errorCode ?? body.cf_error_code)) ?? (texto.match(/\b(?:error|erro|code)[\s:#-]*(1\d{3})\b/i)?.[1] ?? (/cloudflare/i.test(bruto) ? texto.match(/\b(1\d{3})\b/)?.[1] : null) ?? null);
      const origem = body?.code ? 'consultor' : (codigoCf || /cloudflare/i.test(bruto) || res.headers.get('cf-mitigated')) ? 'cloudflare' : 'desconhecida';
      detalhe = { origem, codigoCloudflare: codigoCf ? String(codigoCf) : null, cfRay: res.headers.get('cf-ray'), horaUtc: new Date().toISOString(), cabecalhos: todos, corpoBruto: bruto.slice(0, 1500) };
    }
  } catch (e) { erro = e instanceof Error ? `${e.name}: ${e.message}${e.cause ? ` (causa: ${e.cause?.code ?? e.cause?.message ?? e.cause})` : ''}` : String(e); detalhe = { origem: 'conexao', horaUtc: new Date().toISOString() }; }
  const recs = Array.isArray(body?.recommendations) ? body.recommendations : [];
  return {
    message, status, ms: Date.now() - inicio, erro,
    model: body?.model ?? null, code: body?.code ?? null,
    cards: recs.map((r) => `${r.code ?? r.id}:${r.genderProfile ?? '?'}`),
    texto: String(body?.replyText ?? (typeof body?.error === 'string' ? body.error : '') ?? '').slice(0, 160),
    detalhe,
  };
}

function resumo(nome, itens) {
  const ok = itens.filter((i) => i.status === 200 && !i.erro);
  const tempos = ok.map((i) => i.ms).sort((a, b) => a - b);
  const q = (p) => (tempos.length ? tempos[Math.min(tempos.length - 1, Math.floor(p * tempos.length))] : null);
  const porModelo = {}; for (const i of ok) porModelo[i.model ?? 'sem nome'] = (porModelo[i.model ?? 'sem nome'] || 0) + 1;
  const falhas = {}; for (const i of itens.filter((x) => !(x.status === 200 && !x.erro))) { const d = i.detalhe ?? {}; const k = `${i.status || 'sem resposta'} ${d.origem ?? ''}${d.codigoCloudflare ? ` ${d.codigoCloudflare}` : ''} ${i.code || (i.erro && !i.erro.startsWith('nao-json') ? i.erro.slice(0, 80) : '')}`.replace(/\s+/g, ' ').trim(); falhas[k] = (falhas[k] || 0) + 1; }
  return { nome, total: itens.length, ok: ok.length, falhas, porModelo, tempoMs: { min: tempos[0] ?? null, mediana: q(0.5), p95: q(0.95), max: tempos.at(-1) ?? null } };
}

const relatorio = { alvo: BASE, inicio: new Date().toISOString(), degraus: [], conversas: null };
for (const [n, qtd] of DEGRAUS.entries()) {
  if (n > 0) await sleep(PAUSA_MS);
  console.log(`Degrau ${qtd} clientes ao mesmo tempo...`);
  const itens = await Promise.all(Array.from({ length: qtd }, (_, k) => chat(sessao(), PERGUNTAS[k % PERGUNTAS.length], [])));
  const r = resumo(`${qtd} clientes`, itens);
  relatorio.degraus.push({ ...r, itens });
  console.log(JSON.stringify(r));
}
await sleep(PAUSA_MS);
console.log(`Conversas completas: ${CONVERSAS} ao mesmo tempo...`);
const conversas = await Promise.all(Array.from({ length: CONVERSAS }, async (_, k) => {
  const [pedido, genero] = CONVERSA[k % CONVERSA.length];
  const id = sessao();
  const p1 = await chat(id, pedido, []);
  const hist = [{ sender: 'visitor', text: pedido }, { sender: 'ab', text: p1.texto }];
  const p2 = await chat(id, genero, hist);
  const generos = p2.cards.map((c) => c.split(':')[1]);
  const esperado = genero === 'feminino' ? ['feminino', 'feminino', 'compartilhavel'] : genero === 'masculino' ? ['masculino', 'masculino', 'compartilhavel'] : genero === 'unissex' ? ['compartilhavel', 'compartilhavel', 'compartilhavel'] : null;
  const regraOk = esperado ? JSON.stringify(generos) === JSON.stringify(esperado) : !generos.includes('?') && generos.length > 0;
  return { pedido, genero, perguntouGenero: p1.model === 'backend-gender-clarification', p1, p2, generos, regraOk };
}));
relatorio.conversas = {
  total: conversas.length,
  perguntouGenero: conversas.filter((c) => c.perguntouGenero).length,
  responderamComCards: conversas.filter((c) => c.p2.status === 200 && c.p2.cards.length > 0).length,
  regra2mais1Ok: conversas.filter((c) => c.regraOk).length,
  resumoSegundaMensagem: resumo('conversas (2ª mensagem)', conversas.map((c) => c.p2)),
  itens: conversas,
};
relatorio.fim = new Date().toISOString();
console.log(JSON.stringify({ ...relatorio.conversas, itens: undefined }));
// Detalhe das conversas que quebraram a regra 2+1 (aparece no registro do GitHub).
for (const c of conversas.filter((x) => !x.regraOk)) {
  console.log('REGRA 2+1 QUEBRADA:', JSON.stringify({ pedido: c.pedido, genero: c.genero, primeira: { model: c.p1.model, texto: c.p1.texto }, segunda: { status: c.p2.status, model: c.p2.model, cards: c.p2.cards, texto: c.p2.texto } }));
}
// Detalhe de cada falha nos degraus.
for (const d of relatorio.degraus) for (const i of d.itens.filter((x) => !(x.status === 200 && !x.erro))) {
  console.log('FALHA', d.nome, JSON.stringify({ status: i.status, code: i.code, ms: i.ms, erro: i.erro, texto: i.texto }));
  // Linha completa para achar a causa (cf-ray = número para procurar nos Logs do Cloudflare).
  console.log('FALHA-DETALHE', d.nome, JSON.stringify({ status: i.status, ms: i.ms, ...(i.detalhe ?? {}) }));
}
for (const c of conversas) for (const p of [c.p1, c.p2].filter((x) => !(x.status === 200 && !x.erro))) {
  console.log('FALHA-DETALHE conversa', JSON.stringify({ status: p.status, ms: p.ms, code: p.code, ...(p.detalhe ?? {}) }));
}
writeFileSync('relatorio-carga.json', JSON.stringify(relatorio, null, 2));

const linhas = ['# Teste de carga — Consultor AB', '', `Alvo: ${BASE}`, `Início: ${relatorio.inicio} — Fim: ${relatorio.fim}`, '',
  '| Degrau | OK | Falhas | Modelos que responderam | Tempo mediano | Tempo p95 |', '|---|---|---|---|---|---|',
  ...relatorio.degraus.map((d) => `| ${d.nome} | ${d.ok}/${d.total} | ${JSON.stringify(d.falhas)} | ${JSON.stringify(d.porModelo)} | ${d.tempoMs.mediana ?? '-'} ms | ${d.tempoMs.p95 ?? '-'} ms |`),
  '', `Conversas completas: ${relatorio.conversas.total}; perguntou gênero: ${relatorio.conversas.perguntouGenero}; com cards: ${relatorio.conversas.responderamComCards}; regra 2+1 certa: ${relatorio.conversas.regra2mais1Ok}`];
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, linhas.join('\n') + '\n');
console.log(linhas.join('\n'));
