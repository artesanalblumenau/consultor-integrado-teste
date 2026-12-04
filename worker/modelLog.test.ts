import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { type Env } from './index.ts';
import { GEMINI_PRIMARY_MODEL, GEMINI_SECONDARY_MODEL } from '../server/chainConfig.ts';

// Arquivo separado: o "disjuntor" dos modelos é memória do Worker, então começa limpo aqui.

const HEADERS = [
  'Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas',
  'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel',
];
const ROWS = [
  HEADERS,
  ['ABF101', 'Casa', 'Inspiracao', 'Feminino', '', 'Floral Suave', 'As notas de topo são: Peônia.', 'SIM', '', '92', '', '', '', ''],
];
const env: Env = { ASSETS: { fetch: async () => new Response('ok') }, GEMINI_API_KEY_NEW: 'chave-de-teste' };

function chat(message: string, ip: string): Request {
  return new Request('https://exemplo.dev/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
    body: JSON.stringify({ message, history: [], flow: 'idle', step: 'welcome' }),
  });
}

const OK_REPLY = JSON.stringify({
  candidates: [{ content: { parts: [{ text: JSON.stringify({
    replyText: 'Separei uma opção floral.', flow: 'discover', step: 'recommended',
    awaitingPerfumeConfirmation: false, recommendedSlotIds: ['ABF101'],
  }) }] } }],
});

function mockFetch(primaryStatus: number) {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('generativelanguage.googleapis.com')) {
      if (url.includes(`/${GEMINI_PRIMARY_MODEL}:`) && primaryStatus !== 200) {
        return new Response(JSON.stringify({ error: { code: primaryStatus, message: 'Permission denied for this model' } }), { status: primaryStatus });
      }
      return new Response(OK_REPLY, { status: 200 });
    }
    if (url.includes('script.google')) return new Response(JSON.stringify(ROWS), { status: 200 });
    return new Response('x', { status: 404 });
  }) as typeof fetch;
}

test('Log do consultor: quando o principal responde, mostra o nome do modelo principal', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = mockFetch(200);
  try {
    const res = await worker.fetch(chat('quero perfume floral feminino', '198.51.100.1'), env);
    const body = (await res.json()) as { model?: string };
    assert.equal(res.status, 200);
    assert.equal(body.model, GEMINI_PRIMARY_MODEL);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Log do consultor: quando o principal falha e o reserva responde, mostra o reserva e anota o motivo nos registros', async () => {
  const realFetch = globalThis.fetch;
  const realWarn = console.warn;
  const warnings: string[] = [];
  console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(' ')); };
  globalThis.fetch = mockFetch(403);
  try {
    const res = await worker.fetch(chat('quero perfume floral feminino', '198.51.100.2'), env);
    const body = (await res.json()) as { model?: string };
    assert.equal(res.status, 200);
    assert.equal(body.model, GEMINI_SECONDARY_MODEL);
    const note = warnings.find((line) => line.includes(GEMINI_PRIMARY_MODEL));
    assert.ok(note, `esperava um registro citando o principal; registros: ${warnings.join(' | ')}`);
    assert.match(note!, /403/);
    assert.doesNotMatch(warnings.join(' '), /chave-de-teste/, 'a chave nunca pode aparecer nos registros');
  } finally {
    globalThis.fetch = realFetch;
    console.warn = realWarn;
  }
});
