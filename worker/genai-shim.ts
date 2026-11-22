/**
 * Substituto mínimo do pacote "@google/genai" SOMENTE para o build do Cloudflare Worker
 * (ligado via "alias" no wrangler.jsonc). O Worker chama a API do Gemini direto por fetch
 * (veja worker/gemini.ts), então o SDK completo não precisa ir para dentro do Worker.
 * O código do servidor Node (server.ts) continua usando o SDK de verdade.
 */
export const Type = {
  OBJECT: 'OBJECT',
  STRING: 'STRING',
  BOOLEAN: 'BOOLEAN',
  ARRAY: 'ARRAY',
} as const;

export const ThinkingLevel = {
  LOW: 'LOW',
} as const;

export class GoogleGenAI {
  constructor() {
    throw new Error('GoogleGenAI não está disponível no Worker; use worker/gemini.ts.');
  }
}
