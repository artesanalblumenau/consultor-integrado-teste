#!/usr/bin/env node
/**
 * Espião do Consultor AB — smoke test e simulações protegidas do Worker de teste.
 * Uso: ESPIAO_TOKEN=... node espiao.mjs https://consultor-integrado-teste.<conta>.workers.dev
 * O token nunca é enviado a serviços externos além do próprio Worker indicado.
 */
const base = (process.argv[2] || '').replace(/\/+$/, '');
const token = process.env.ESPIAO_TOKEN?.trim();
const semChat = process.argv.includes('--sem-chat');
if (!base) {
  console.error('Informe a URL base do Worker como primeiro argumento.');
  process.exit(2);
}
if (!semChat && !token) {
  console.error('Defina ESPIAO_TOKEN no ambiente ou use --sem-chat para testar apenas /api/health.');
  process.exit(2);
}
const prompt = {
  message: 'Quero um perfume masculino amadeirado e marcante para trabalhar. Quais opções combinam comigo?',
  history: [],
  flow: 'idle',
  step: 'welcome',
  lastRecommendedIds: [],
};
async function request(path, options = {}) {
  const response = await fetch(base + path, { ...options, signal: AbortSignal.timeout(45000) });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text.slice(0, 1200); }
  return { status: response.status, ok: response.ok, body };
}
const health = await request('/api/health');
console.log(JSON.stringify({ test: 'health', ...health }));
if (!health.ok || semChat) process.exit(health.ok ? 0 : 1);
const scenarios = [
  ['normal', null],
  ['primario-fora', 'primario-fora'],
  ['primario-504', 'primario-504'],
  ['primario-429-minuto', 'primario-429-minuto'],
  ['primario-429-diario', 'primario-429-diario'],
  ['primario-modelo-inexistente', 'primario-modelo-inexistente'],
  ['primario-sem-permissao', 'primario-sem-permissao'],
  ['google-fora', 'google-fora'],
  ['google-timeout', 'google-timeout'],
  ['tudo-fora', 'tudo-fora'],
  ['gemma-alucina', 'gemma-alucina'],
];
let failed = 0;
for (const [name, simulation] of scenarios) {
  const headers = { 'content-type': 'application/json', 'x-espiao-token': token };
  if (simulation) headers['x-espiao-simular'] = simulation;
  try {
    const result = await request('/api/chat', { method: 'POST', headers, body: JSON.stringify(prompt) });
    const reply = result.body?.replyText || result.body?.error || '';
    const record = { test: name, status: result.status, ok: result.ok, model: result.body?.model ?? null, reply: String(reply).slice(0, 260) };
    console.log(JSON.stringify(record));
    if (name === 'tudo-fora' && result.status < 500) failed++;
    if (name === 'gemma-alucina' && !String(reply).includes('WhatsApp')) failed++;
    if (name !== 'tudo-fora' && name !== 'gemma-alucina' && result.status >= 500) failed++;
  } catch (error) {
    failed++;
    console.log(JSON.stringify({ test: name, error: String(error) }));
  }
}
console.log(JSON.stringify({ summary: 'finished', scenarios: scenarios.length, failed }));
process.exitCode = failed ? 1 : 0;
