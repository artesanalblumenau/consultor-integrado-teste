import { normalizeSearchableText } from '../src/domain/realCatalog.ts';
import { detectConfidentialInfoAttempt } from '../src/domain/consultantGuard.ts';
import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';

/**
 * Caderno de perguntas (Luciano, 13/12/2026). Planilha Google "Caderno de Perguntas AB", aba "Caderno":
 * - as perguntas que o consultor NÃO soube responder entram sozinhas (classificarParaCaderno);
 * - o Luciano escreve a "Resposta aprovada", as "Palavras que o cliente usa" e marca APROVADO;
 * - daí em diante o consultor responde com o texto dele, sem IA (buildCadernoReply), sem publicar nada.
 * Leitura em worker/caderno.ts (CADERNO_URL no wrangler.jsonc).
 */
export interface CadernoResposta {
  pergunta: string;
  palavras: string;
  resposta: string;
}

/** Palavras que sozinhas nunca disparam uma resposta (pegariam quase toda conversa). */
const PALAVRAS_FRACAS = new Set([
  'perfume', 'perfumes', 'quero', 'queria', 'tem', 'temos', 'voces', 'voce', 'qual', 'quais', 'como', 'onde', 'quando',
  'quanto', 'custa', 'preco', 'valor', 'para', 'pra', 'com', 'sem', 'uma', 'um', 'oi', 'ola', 'bom', 'boa', 'dia',
  'tarde', 'noite', 'sim', 'nao', 'masculino', 'feminino', 'unissex', 'doce', 'citrico', 'fresco', 'cheiro', 'notas',
]);

const norm = (texto: string) => normalizeSearchableText(texto).replace(/\s+/g, ' ').trim();

function palavrasValidas(palavras: string): string[] {
  return palavras
    .split(/[,;\n]/)
    .map(norm)
    .filter((p) => p.length >= 3 && !PALAVRAS_FRACAS.has(p));
}

function contem(frase: string, palavra: string): boolean {
  const alvo = ` ${frase} `;
  return alvo.includes(` ${palavra} `) || alvo.includes(` ${palavra}s `) || alvo.includes(` ${palavra}es `);
}

/** Resposta aprovada pelo Luciano para esta pergunta, ou null (segue o consultor normal). */
export function buildCadernoReply(req: ChatApiRequest, aprovadas: CadernoResposta[]): ChatApiResponse | null {
  if (!aprovadas.length) return null;
  const frase = norm(req.message);
  if (!frase) return null;
  // Informação confidencial continua sempre com a recusa padrão.
  const historico = (req.history ?? []).filter((t) => t.sender === 'visitor').map((t) => t.text);
  if (detectConfidentialInfoAttempt(req.message, historico).blocked) return null;
  const achada = aprovadas.find((item) => {
    if (!item.resposta?.trim()) return false;
    const palavras = palavrasValidas(item.palavras ?? '');
    if (palavras.length) return palavras.some((p) => contem(frase, p));
    const mesma = norm(item.pergunta ?? '');
    return mesma.length >= 3 && mesma === frase;
  });
  if (!achada) return null;
  return {
    replyText: achada.resposta.trim(),
    flow: req.flow ?? 'idle',
    step: req.step ?? 'welcome',
    profile: req.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'backend-caderno',
    showWhatsAppCta: /whatsapp/i.test(achada.resposta),
  };
}

const NAO_SABIA = /n[aã]o tenho (essa|esta|essas|estas) informa|n[aã]o consigo (informar|responder)|n[aã]o encontrei (essa|esta) informa|n[aã]o sei (informar|responder)/i;

/** Em que tipo a resposta entra no caderno; null = não entra (o consultor soube responder). */
export function classificarParaCaderno(body: { model?: unknown; replyText?: unknown; code?: unknown; message?: unknown }): string | null {
  const model = typeof body.model === 'string' ? body.model : '';
  const texto = typeof body.replyText === 'string' ? body.replyText : '';
  if (!model && typeof body.code === 'string') return 'Sem resposta (erro)';
  if (model === 'backend-caderno') return null;
  if (model === 'backend-plano-c') return 'Plano C (IA lenta)';
  if (model === 'backend-commercial-handoff') return texto.startsWith('Para tratar disso') ? 'Mandado ao WhatsApp' : null;
  if (model.startsWith('backend-') || model.startsWith('catalog-')) return null;
  return NAO_SABIA.test(texto) ? 'Consultor não sabia' : null;
}

/**
 * Conversa de teste nunca vai para o caderno (Luciano, 14/12): teste de carga ("teste-carga-..."), roteiro,
 * carga e Gemma do ramo de diagnóstico ("ab-<hora>-roteiro" / "-gemma" / "-...-carga"), vigias ("vigia...")
 * e diagnósticos ("diagnostico...") e qualquer pedido com o cabeçalho do Espião.
 * A sessão de um cliente de verdade é um código aleatório de letras a-f e números, que nunca começa assim.
 */
export function ehConversaDeTeste(headers: Headers): boolean {
  if (headers.get('x-espiao-token')) return true;
  const sessao = (headers.get('x-ab-session-id') ?? '').trim().toLowerCase();
  if (/^(teste-carga-|vigia|diagnostico)/.test(sessao)) return true;
  return /^ab-\d+-(roteiro|gemma|.+-carga)$/.test(sessao);
}

/** Tira telefone e e-mail e corta em 300 letras antes de mandar para a planilha. */
export function limparPergunta(texto: string): string {
  return texto
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail]')
    .replace(/\+?\(?\d[\d\s().-]{6,}\d/g, '[número]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

/**
 * Aba "Conversas" (Luciano, 14/12/2026): código curto da conversa (ex.: C-4K9QZ), sempre o mesmo para a mesma
 * conversa. É um resumo do código da sessão: a sessão em si nunca vai para a planilha.
 */
export function codigoDaConversa(sessao: string): string {
  const s = sessao.trim();
  if (!s) return 'C-00000';
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `C-${(h % 60466176).toString(36).toUpperCase().padStart(5, '0')}`;
}

/** Nome simples de cada resposta pronta (sem IA), para a aba "Conversas" (Luciano 16/12: o "Log" vai para a planilha). */
const RESPOSTAS_PRONTAS: Record<string, string> = {
  'backend-busca-cheiro': 'busca por cheiro',
  'backend-commercial-handoff': 'WhatsApp comercial',
  'backend-comparacao-planilha': 'comparação planilha',
  'backend-fidelidade': 'fidelidade',
  'backend-gender-clarification': 'pergunta o gênero',
  'backend-gender-reconfirmation': 'confirma o gênero',
  'backend-guard': 'proteção',
  'backend-institutional-info': 'informação da loja',
  'backend-qual-o-mais': 'qual o mais: WhatsApp',
  'backend-sem-frasco': 'sem descrever frasco',
  'backend-shown-reconfirmation': 'sobre os mostrados',
  'backend-tem-perfume': 'tem o perfume',
  'backend-tem-marca': 'tem a marca',
  'backend-vague-clarification': 'pergunta vaga',
  'catalog-accepted-card-offer': 'aceitou a sugestão',
  'catalog-explicit-product-view': 'ficha do perfume',
  'catalog-inspiration-lookup': 'busca pelo nome',
  'catalog-offer-verification-needed': 'confere a oferta',
  'catalog-price-lookup': 'preço da planilha',
};

/**
 * Quem respondeu a pergunta, em palavras simples, para a aba "Conversas" — com o detalhe que antes só o botão Log
 * mostrava (qual IA, qual resposta pronta, qual erro). Sempre até 40 letras e começando como antes ("IA", "Resposta
 * pronta", "Plano C", "Caderno", "Erro" e, desde 21/12, "Não soube"): o script do Caderno corta em 40 e pinta pelas primeiras palavras.
 */
export function quemRespondeu(body: { model?: unknown; code?: unknown; replyText?: unknown }): string {
  // 21/12 (Luciano, tarefa 47): o que ele não soube não vai mais sozinho para o Caderno; fica marcado aqui para achar fácil.
  const tipo = classificarParaCaderno(body);
  if (tipo === 'Mandado ao WhatsApp') return 'Não soube (mandou ao WhatsApp)';
  if (tipo === 'Consultor não sabia') return `Não soube (${quemFoi(body).replace(/[()]/g, '').slice(0, 28)})`;
  return quemFoi(body);
}

function quemFoi(body: { model?: unknown; code?: unknown }): string {
  const model = typeof body.model === 'string' ? body.model : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';
  if (!model) return code ? `Erro (${code})`.slice(0, 39).replace(/\)?$/, ')') : 'Erro (sem resposta)';
  if (model === 'backend-plano-c') return 'Plano C (IA lenta)';
  if (model === 'backend-caderno') return 'Caderno (resposta aprovada)';
  if (model.startsWith('backend-') || model.startsWith('catalog-')) {
    const nome = RESPOSTAS_PRONTAS[model] ?? model.replace(/^(backend|catalog)-/, '');
    return `Resposta pronta (${nome.slice(0, 21)})`;
  }
  if (/gemma/i.test(model)) return 'IA (Gemma)';
  const gemini = model.match(/gemini-(\d+(?:\.\d+)?)/i);
  if (gemini) return `IA (Gemini ${gemini[1]})`;
  return `IA (${model.slice(0, 34)})`;
}
