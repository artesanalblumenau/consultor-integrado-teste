// Mede o processamento de 24 mensagens no próprio GitHub (cada mensagem vista pela 1ª vez; sem IA, sem internet).
import fs from 'node:fs';
const R = process.env.ALVO!;
const { createEmptyProfile } = await import(R + '/src/domain/consultantEngine.ts');
const { generateABConsultantReply, resetFallbackDailyQuotaCooldown } = await import(R + '/server/geminiService.ts');
const rows: any[] = JSON.parse(fs.readFileSync(R + '/server/fixtures/catalogo-real-20261204.json', 'utf8'));
const PRODUCTS = rows.map((r) => ({
  id: r.code, code: r.code, name: r.code, isDemo: false, genderProfile: r.genderProfile, familyLabel: r.familyLabel,
  notesText: r.notesText, pyramid: { top: r.top, heart: r.heart, base: r.base }, availabilityStatus: r.availabilityStatus,
  availability: r.availabilityStatus === 'disponivel' ? 'Disponível' : 'Indisponível', intensity: r.intensity,
  inspirationName: r.inspirationName, volumes: [{ volumeLabel: '60 ml', price: 92 }], occasions: [], occasionSummary: '',
  description: '', subtitle: r.familyLabel, family: 'oriental',
  genderLabel: r.genderProfile === 'compartilhavel' ? 'Unissex' : r.genderProfile === 'masculino' ? 'Masculino' : 'Feminino',
})) as any[];
const SNAPSHOT: any = { products: PRODUCTS, availableProducts: PRODUCTS.filter((p) => p.availabilityStatus === 'disponivel'),
  unavailableProducts: PRODUCTS.filter((p) => p.availabilityStatus !== 'disponivel'), fetchedAt: new Date().toISOString(), catalogUrl: '', stats: {} };
const PERGUNTAS = ['Quero um perfume masculino doce e marcante.', 'Procuro um perfume feminino floral para o dia.',
  'Quero um perfume masculino amadeirado para trabalhar.', 'Perfume feminino sofisticado com boa presença.',
  'Quero um perfume unissex cítrico e fresco.', 'Perfume masculino para sair à noite.',
  'Perfume feminino com notas de baunilha.', 'Quero um unissex leve para dias quentes.',
  'Perfume masculino intenso com boa fixação.', 'Perfume masculino aquático ou marinho.',
  'Quero um perfume feminino frutado e elegante.', 'Perfume masculino versátil para o dia a dia.',
  'Perfume feminino oriental e encorpado.', 'Perfume masculino com especiarias.',
  'Perfume feminino delicado mas que apareça.', 'Perfume feminino para presente.',
  'Perfume feminino gourmand.', 'Perfume unissex fresco com presença.',
  'Perfume feminino marcante para a noite.', 'Perfume masculino cítrico para academia.'];
const EXTRA = [['tem angel?', 'unissex'], ['quanto custa o sovage?', null], ['quero algo parecido com o good girl', null], ['e qual a fixação deles?', 'masculino']];
async function one(message: string, gender: string | null) {
  resetFallbackDailyQuotaCooldown();
  const history = gender ? [{ sender: 'visitor', text: `quero perfume ${gender} doce` }, { sender: 'ab', text: 'Separei 3 opções: ABM085, ABM060 e ABU011.' }] : [];
  const t = performance.now();
  await generateABConsultantReply({ message, history, profile: createEmptyProfile(), lastRecommendedIds: gender ? ['ABM085','ABM060','ABU011'] : [] }, SNAPSHOT,
    { callModel: async () => JSON.stringify({ replyText: 'ok', recommendedSlotIds: [], awaitingPerfumeConfirmation: false }) });
  return performance.now() - t;
}
const all: [string, string | null][] = [...PERGUNTAS.map((p) => [p, null] as [string, null]), ...EXTRA as any];
const AQUECER = ['quero um perfume bom', 'tem perfume amadeirado masculino?', 'qual o melhor feminino', 'quero algo doce unissex', 'me indica um perfume para trabalhar'];
for (let i = 0; i < 5; i++) for (const m of AQUECER) await one(m + ' ' + i, i % 2 ? 'masculino' : null); // aquecer com OUTRAS frases
const times: number[] = []; const per: string[] = [];
for (const [m, g] of all) { let best = Infinity; best = await one(m, g); /* primeira vez que esta frase aparece */ times.push(best); per.push(`${best.toFixed(1).padStart(6)} ms  ${m}${g ? ' [conversa ' + g + ']' : ''}`); }
if (process.argv.includes('-v')) console.log(per.join('\n'));
times.sort((a, b) => a - b);
console.log(`MEDICAO ${process.env.NOME}: mediana ${times[Math.floor(times.length / 2)].toFixed(1)} ms | max ${times[times.length - 1].toFixed(1)} ms | soma ${times.reduce((a, b) => a + b, 0).toFixed(0)} ms (${times.length} mensagens)`);
