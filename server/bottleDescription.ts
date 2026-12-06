import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

/**
 * Pedido do dono (06/12, 18h08): o consultor NÃO tenta achar o perfume pela descrição do frasco.
 * A planilha não diz como é o frasco; a IA adivinhava pelo perfume original e errava
 * ("frasco com duas pernas pro ar" → respondeu um da Carolina Herrera, mas é Jean Paul Gaultier).
 */
export const BOTTLE_DESCRIPTION_REPLY =
  'Pelo formato do frasco eu não consigo identificar o perfume com segurança. Você lembra o nome dele? Se não lembrar, me conta como é o cheiro (doce, floral, fresco, amadeirado...) que eu procuro as opções para você.';

export function isBottleDescription(message: string): boolean {
  const text = ` ${normalizeSearchableText(message)} `;
  if (!/\b(?:frasco|frascos|garrafa|garrafinha|vidro|vidrinho)\b/.test(text)) return false;
  // "frasco" de tamanho, preço, código, compra ou dos frascos da loja não é descrição.
  if (/\b(?:ab[mfu]\d{2,4})\b/.test(text)) return false;
  if (/\d+\s*ml\b|\bml\b|\btamanho|\bvolume|\bpreco|\bvalor|\bcusta|\bestoque|\bvazio|\bvende|\bcompra|\brefil|\bnossos frascos|\bseus frascos|\bde voces|\bda loja/.test(text)) return false;
  // Precisa ter cara de descrição visual.
  return /\b(?:formato|forma|parece|lembra|tipo|pernas?|sapato|salto|corpo|busto|gota|caveira|coracao|tampa|cor|azul|rosa|roxo|roxa|preto|preta|dourado|dourada|prata|vermelho|vermelha|verde|transparente|redondo|redonda|quadrado|quadrada|alto|alta|baixo|baixa|desenho|bola|torre|pedra|cristal|com duas|com um|com uma|pro ar|de ponta cabeca)\b/.test(text);
}

export function buildBottleDescriptionReply(req: ChatApiRequest): ChatApiResponse | null {
  if (!isBottleDescription(req.message)) return null;
  return {
    replyText: BOTTLE_DESCRIPTION_REPLY,
    flow: req.flow ?? 'idle',
    step: req.step ?? 'welcome',
    profile: req.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'backend-sem-frasco',
  };
}
