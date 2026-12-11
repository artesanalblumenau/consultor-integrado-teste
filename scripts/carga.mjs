// Teste de carga (não publica nada): separa "Google ocupado" de "cota por minuto".
// Fase 1: 20 perguntas, 1 a cada 8 s (~7/min, abaixo de 15/min). Fase 2: 30 perguntas em ~60 s (~30/min, acima).
const U = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
const W = 'Olá! Sou o AB, consultor olfativo da Artesanal Blumenau. Como posso ajudar você a encontrar seu próximo perfume?';
const P = { goalLabel: null, occasionLabel: null, familyLabel: null, intensityLabel: null, recipientLabel: null, referenceNote: null, occasionTag: null, preferredFamily: null, preferredIntensity: null, genderHint: null };
const perguntas = [
  'quero perfume doce masculino para sair à noite', 'quero perfume amadeirado masculino para o trabalho', 'quero perfume floral feminino para o dia',
  'quero perfume fresco masculino para o verão', 'quero perfume marcante feminino para festa', 'quero perfume suave feminino para o trabalho',
  'quero perfume intenso masculino para o inverno', 'quero perfume frutado feminino para o dia a dia', 'quero perfume cítrico masculino para academia',
  'quero perfume oriental feminino para a noite', 'quero perfume elegante masculino para casamento', 'quero perfume delicado feminino para presente',
  'quero perfume unissex fresco para o dia', 'quero perfume unissex amadeirado', 'quero perfume aromático masculino para encontro',
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const resultados = [];
async function uma(fase, i) {
  const message = perguntas[i % perguntas.length];
  const sid = `ab-${Date.now()}-${fase}-${i}-carga`;
  const t0 = Date.now();
  let status = 0, model = '-', erro = '';
  try {
    const res = await fetch(`${U}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-AB-Session-ID': sid, Origin: U, Referer: `${U}/consultor-embed.html?ab-embed=1`, 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36' },
      body: JSON.stringify({ message, history: [{ sender: 'ab', text: W }], profile: P, flow: 'idle', step: 'welcome', lastRecommendedIds: [], pendingQueryText: null }),
    });
    status = res.status;
    const raw = await res.text();
    try { const j = JSON.parse(raw); model = j.model ?? j.code ?? '-'; if (!res.ok) erro = j.code ?? ''; } catch { erro = 'nao-json'; }
  } catch (e) { erro = String(e).slice(0, 60); }
  const s = (Date.now() - t0) / 1000;
  const hora = new Date(t0).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  resultados.push({ fase, i, hora, s, status, model, erro });
  console.log(`${fase} #${String(i + 1).padStart(2)} ${hora} HTTP ${status} ${s.toFixed(1)}s ${model} ${erro}`);
}
function resumo(fase) {
  const r = resultados.filter((x) => x.fase === fase);
  const porModelo = {};
  for (const x of r) porModelo[x.model] = (porModelo[x.model] ?? 0) + 1;
  const ts = r.filter((x) => x.status === 200).map((x) => x.s).sort((a, b) => a - b);
  const med = ts.length ? ts[Math.floor(ts.length / 2)].toFixed(1) : '-';
  const pior = ts.length ? ts[ts.length - 1].toFixed(1) : '-';
  const lentas = ts.filter((t) => t > 5).length;
  console.log(`RESUMO ${fase}: ${r.length} perguntas | respondeu: ${JSON.stringify(porModelo)} | erros HTTP: ${r.filter((x) => x.status !== 200).length} | tempo mediano ${med}s, pior ${pior}s, acima de 5s: ${lentas}`);
}
console.log('=== FASE 1 (devagar, ~7/min) ===');
for (let i = 0; i < 20; i++) { await uma('F1', i); await pause(8000); }
resumo('F1');
console.log('=== pausa de 70 s para zerar o minuto ===');
await pause(70000);
console.log('=== FASE 2 (rajada, ~30/min) ===');
const tarefas = [];
for (let i = 0; i < 30; i++) { tarefas.push(uma('F2', i)); await pause(2000); }
await Promise.all(tarefas);
resumo('F1'); resumo('F2');
