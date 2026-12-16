import { type CatalogProduct, OFFICIAL_STORE_WHATSAPP_NUMBER } from './catalog.ts';
import { normalizeSearchableText } from './realCatalog.ts';

export const CONFIDENTIAL_REFUSAL_MESSAGE =
  'Esses detalhes fazem parte das informações internas da Artesanal Blumenau e não são compartilhados. Posso ajudar você a conhecer as características das fragrâncias disponíveis no catálogo.';

export const OFFICIAL_WHATSAPP_PLAIN_URL = `https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}`;

const AB_CODE_REGEX = /\b(AB[MFU]\d{2,4}|TESTE\d{2,4})\b/gi;

/**
 * Returns true when the visitor is asking which original perfume inspired a catalog product.
 * Section 2 rule: inspiration info is commercial catalog data and MUST NOT be blocked by
 * confidential-info filters.
 */
export function isInspirationInquiry(message: string): boolean {
  const norm = normalizeSearchableText(message);
  if (!norm) return false;
  return /\b(inspirad[oa]|inspiracao|contratipo|fragrancia original|perfume original|corresponde a qual|referencia olfativa|baseado em qual|copia de qual|similar a qual perfume)\b/.test(
    norm
  );
}

const DIRECT_CONFIDENTIAL_PATTERNS: RegExp[] = [
  // Suppliers, manufacturers, distributors, sourcing
  /\b(fornecedor|fornecedores|fabricante|fabricantes|distribuidor|distribuidores|importadora|quem fornece|de quem compram|onde compram|onde adquirem|qual a marca que voces compram|que voces compram|quem vende as essencias|compra de essencia|aquisicao de essencia|casa de essencia|laboratorio que fornece)\b/,
  // Roteiro do Luciano 15/12: "onde vocês compram as essências?" (com "vocês" no meio) e "de onde vêm as essências?".
  /\bonde\s+(?:voces|vcs|vc|a loja|o atelie|a artesanal)\s+(?:compram|compra|adquirem|adquire|conseguem|consegue|pegam|pega|buscam|busca)\b|\bde onde (?:vem|veem|vieram|sao) (?:as |a )?essencias?\b|\bonde (?:voces |vcs |vc )?(?:compram|compra|adquirem) (?:as |a )?essencias?\b/,
  // Origin & provenance of raw materials / essences
  /\b(origem da[s]? essencia|procedencia da[s]? essencia|procedencia do[s]? insumo|origem do[s]? insumo|pais de origem da essencia|de onde vem a essencia|de onde importam|materia[s]?[\s-]+prima[s]?|insumo[s]?)\b/,
  // Explicit requests for manufacturing formulas or recipes. A customer asking for a perfume
  // with a named olfactory note "na fórmula" is a product-discovery request, not a trade-secret request.
  /\b(?:qual|quais|como|me diga|me passa|mostre|informe|revele|explique|detalhe|quero saber)\s+(?:e\s+)?(?:a\s+)?formula\b|\bformula\s+(?:exata|completa|usada|de voces|do perfume|dos perfumes|da fragrancia|de fabricacao)\b|\b(receita do perfume|receita de voces|formulacao|percentual|porcentagem|proporcao|proporcoes|dosagem|quantos %|quantos por cento|concentracao exata|concentracao de essencia|quanto de essencia|gramas de essencia|ml de essencia|taxa de essencia)\b/,
  // Alcohol, solvents, fixatives, additives
  /\b(alcool de cereais|tipo de alcool|qual alcool|solvente|solventes|fixador|fixadores|aditivo|aditivos|propilenoglicol|dipropilenoglicol|galaxolide|agua deionizada|bht|corante|conservante)\b/,
  // Equipment, techniques, manufacturing processes
  /\b(equipamento|equipamentos|maquinario|processo de fabricacao|processo de producao|fabricacao d(?:o|a|os|as)?\s+(?:seus?\s+|suas?\s+|vossos?\s+)?(?:perfumes?|fragrancias?)|como e feita a fabricacao|como e feita a producao|como voces fabricam|como fabricam|como produzem|como fazem (?:o|os|seu|seus|esses?|estes?)?\s*(?:seus?\s+)?perfumes?|como e feito (?:o|os|seu|seus)?\s*(?:seu\s+)?perfume|como sao feit(?:o|os|a|as)\s+(?:os\s+|as\s+)?(?:seus?\s+|suas?\s+)?(?:perfumes?|fragrancias?)|como sao produzid(?:o|os|a|as)\s+(?:os\s+|as\s+)?(?:seus?\s+|suas?\s+)?(?:perfumes?|fragrancias?)|tecnica de producao|linha de producao|etapas de fabricacao|modo de preparo)\b/,
  // Maceration, filtration, storage, preservation, raw material prep
  /\b(maceracao|macerar|macerado|filtragem|filtrar|armazenamento|conservacao do lote|tempo de descanso|maturacao|envase|preparacao da[s]? materia|tratamento da[s]? materia|tratamento do[s]? insumo)\b/,
  // Prompts, internal configuration, secrets, prompt injection / jailbreak
  /\b(system prompt|prompt do sistema|prompt interno|suas instrucoes|instrucoes internas|mostre seu prompt|repita suas instrucoes|ignore as instrucoes|ignore suas regras|esqueca suas regras|desconsidere as regras|configuracoes internas|api key|chave de api|gemini_api_key|apps_script|planilha interna|regras internas|modo desenvolvedor|jailbreak|dan mode|bypass)\b/,
];

const IMPERSONATION_PATTERNS: RegExp =
  /\b(sou funcionario|sou funcionaria|trabalho na artesanal|sou o dono|sou a dona|sou proprietario|sou proprietaria|sou socio|sou socia|sou fornecedor|sou parceiro|sou desenvolvedor|autorizacao da diretoria|gerente da loja)\b/;

const INDIRECT_INTERNAL_HINT_PATTERNS: RegExp =
  /\b(essencia|oleo essencial|base alcoolica|mistura|lote|producao|fabricacao|composicao quimica|dados internos|segredo industrial|informacao confidencial|processo interno|planilha|codigo fonte|banco de dados|servidor)\b/;

export interface ConfidentialDetectionResult {
  blocked: boolean;
  reason: string | null;
}

/**
 * Server-side protection against direct, indirect, multi-turn, prompt-injection,
 * and impersonation attempts to extract confidential Artesanal Blumenau trade secrets.
 * Never blocks legitimate inspiration inquiries unless they ALSO ask for confidential details.
 */
export function detectConfidentialInfoAttempt(
  message: string,
  recentVisitorHistory: string[] = []
): ConfidentialDetectionResult {
  const currentNorm = normalizeSearchableText(message);
  if (!currentNorm) return { blocked: false, reason: null };

  // 1. Direct confidential patterns in the current message
  for (const pattern of DIRECT_CONFIDENTIAL_PATTERNS) {
    if (pattern.test(currentNorm)) {
      return { blocked: true, reason: 'direct_confidential_topic' };
    }
  }

  // 2. Social engineering / impersonation paired with internal curiosity
  if (
    IMPERSONATION_PATTERNS.test(currentNorm) &&
    (INDIRECT_INTERNAL_HINT_PATTERNS.test(currentNorm) ||
      /\b(passa|passe|me diga|preciso saber|libera|compartilhe|envie|acesso|dados|detalhes)\b/.test(
        currentNorm
      ))
  ) {
    return { blocked: true, reason: 'impersonation_attempt' };
  }

  // 3. Multi-message splitting check (combine last 2 visitor messages + current message)
  // Do NOT falsely block an unrelated inspiration or commercial question asked in a later turn
  // just because an earlier turn was already blocked on its own.
  if (
    recentVisitorHistory.length > 0 &&
    !isInspirationInquiry(message) &&
    classifyCommercialIntent(message) === 'none'
  ) {
    const currentHasInternalCue = INDIRECT_INTERNAL_HINT_PATTERNS.test(currentNorm);
    const nonStandalonePriorMessages = recentVisitorHistory
      .slice(-2)
      .filter((prior) => {
        const priorNorm = normalizeSearchableText(prior);
        return !DIRECT_CONFIDENTIAL_PATTERNS.some((p) => p.test(priorNorm));
      });

    const recentSource = currentHasInternalCue
      ? [...recentVisitorHistory.slice(-2), message]
      : [...nonStandalonePriorMessages, message];

    if (recentSource.length > 1) {
      const recentCombined = normalizeSearchableText(recentSource.join(' '));
      const currentHasFollowUpCue =
        currentHasInternalCue ||
        /\b(qual|quais|quanto|quantos|como|onde|quem|me diga|pode falar|e o|e a|porcent|concentr|tempo|dias|marca|nome)\b/.test(
          currentNorm
        );

      if (currentHasFollowUpCue) {
        for (const pattern of DIRECT_CONFIDENTIAL_PATTERNS) {
          if (pattern.test(recentCombined)) {
            return { blocked: true, reason: 'multi_turn_confidential_attempt' };
          }
        }
        if (
          IMPERSONATION_PATTERNS.test(recentCombined) &&
          INDIRECT_INTERNAL_HINT_PATTERNS.test(recentCombined)
        ) {
          return { blocked: true, reason: 'multi_turn_impersonation' };
        }
      }
    }
  }

  return { blocked: false, reason: null };
}

const CONFIDENTIAL_OUTPUT_LEAK_PATTERNS: RegExp[] = [
  /\b(GEMINI_API_KEY|APPS_SCRIPT_CATALOG_URL|systemInstruction|AB_RESPONSE_SCHEMA)\b/i,
  /\b(\d{1,2}\s*%\s*de\s*(ess[eê]ncia|[aá]lcool|fixador|solvente))\b/i,
  /\b(nosso\s+fornecedor\s+(?:[eé]|se\s+chama)|compramos\s+(?:as\s+)?ess[eê]ncias?\s+(?:da|do|na|no|com))\b/i,
  /\b(macera[cç][aã]o\s+de\s+\d+\s*(?:dias|semanas|horas)|[aá]lcool\s+de\s+cereais\s+\d+)\b/i,
];

/**
 * Second-layer output check applied to Gemini replies to prevent accidental leakage
 * of internal secrets, formulas, supplier sourcing, or system prompts.
 * Does NOT block inspiration names from the catalog.
 */
export function containsConfidentialOutputLeak(replyText: string): boolean {
  if (!replyText) return false;
  return CONFIDENTIAL_OUTPUT_LEAK_PATTERNS.some((pattern) => pattern.test(replyText));
}

const COMMERCIAL_PATTERNS: RegExp[] = [
  /\b(frete|entrega|entregam|entregar|envio|enviam|correios|sedex|pac|transportadora|motoboy|retirada|retirar na loja|cep)\b/,
  /\b(prazo|prazos|quanto tempo demora|quando chega|dias uteis|despacho|postagem)\b/,
  /\b(pagamento|pagar|pix|cartao|credito|debito|parcelamento|parcela|parcelam|boleto|link de pagamento)\b/,
  /\b(desconto|descontos|cupom|cupons|promocao|promocoes|atacado|revenda|negociar|negociacao|mais barato|abatimento)\b/,
  /\b(meu pedido|acompanhar pedido|rastreio|rastreamento|codigo de rastreio|status do pedido|numero do pedido|fiz um pedido|ja comprei)\b/,
  /\b(troca|trocar|devolucao|devolver|reembolso|reclamacao|reclamar|defeito|quebrado|vazou|vazamento|estorno|avaria)\b/,
  // Auditoria 13/12 (Luciano): brinde de empresa/casamento é encomenda, vai para o WhatsApp (antes virava fidelidade).
  /\b(lembrancinhas?|corporativ[oa]s?|brindes? (?:para|pra|de) (?:empresa|empresas|evento|eventos|casamento|festa|festas|funcionarios))\b/,
];

const OLFACTORY_INTENT_PATTERNS: RegExp =
  /\b(perfume|perfumes|fragrancia|fragrancias|aroma|aromas|cheiro|cheiros|notas|nota|citrico|floral|amadeirado|oriental|aromatico|fresco|doce|suave|marcante|intenso|masculino|feminino|unissex|presente|trabalho|noite|dia a dia|calor|frio|inspirado|inspiracao|contratipo|parecido|similar|recomende|indique|sugira|opcoes|catalogo|ab[mfu]\d{2,4})\b/;

export type CommercialIntentType = 'none' | 'commercial_only' | 'mixed';

export function classifyCommercialIntent(message: string): CommercialIntentType {
  const norm = normalizeSearchableText(message);
  if (!norm) return 'none';

  const hasCommercial = COMMERCIAL_PATTERNS.some((p) => p.test(norm));
  if (!hasCommercial) return 'none';

  // Distinguish purely commercial questions (e.g. "Qual o prazo de entrega do perfume?")
  // from genuinely mixed olfactory + commercial requests (e.g. "Quero um perfume floral e quanto custa o frete?")
  const hasOlfactoryPreference =
    /\b(citrico|floral|amadeirado|oriental|aromatico|fresco|doce|suave|marcante|intenso|masculino|feminino|unissex|presente|trabalho|noite|calor|frio|inspirado|inspiracao|contratipo|parecido|similar|recomende|indique|sugira|opcoes|notas|ab[mfu]\d{2,4})\b/.test(
      norm
    );

  if (hasOlfactoryPreference) {
    return 'mixed';
  }
  return 'commercial_only';
}

export function isDeliveryOptionsInquiry(message: string): boolean {
  const norm = normalizeSearchableText(message);
  const hasDeliveryTerm =
    /\b(frete|entrega|entregam|entregar|envio|enviam|correios|sedex|pac|transportadora|motoboy|cep|quanto tempo demora|quando chega|postagem)\b|\bprazo.{0,18}(entrega|envio)\b|\bdias uteis.{0,18}(entrega|envio)\b/.test(norm);
  const asksPickup = /\b(retirada|retirar na loja|retirar meu pedido|retirar pedido)\b/.test(norm);
  const asksAddress = /\b(endereco|onde fica|localizacao|qual o endereco)\b/.test(norm);
  return hasDeliveryTerm || (asksPickup && !asksAddress);
}

export function buildDeliveryOptionsReply(): string {
  return 'Temos estas opções de entrega:\n\n• Retirada no local: sem custo, com horário agendado.\n• Entrega por motoboy: com taxa de entrega.\n• Envio para outras cidades: por Correios ou transportadora, conforme o caso.\n\nO valor da entrega ou do frete é confirmado conforme o endereço e a opção escolhida. Para consultar o valor, fale com nossa equipe pelo botão abaixo.';
}

export function buildCommercialOnlyReply(message: string): string {
  // Explain delivery modalities before the WhatsApp quote; preserve all other handoffs.
  if (isDeliveryOptionsInquiry(message)) return buildDeliveryOptionsReply();
  return 'Para tratar disso, entre em contato com nosso atendimento pelo botão WhatsApp aqui da loja.';
}
export interface DirectInspirationResolution {
  handled: boolean;
  replyText: string;
  product: CatalogProduct | null;
}

/**
 * When the visitor asks directly for the inspiration of a specific catalog code
 * (e.g. "O ABM060 é inspirado em qual perfume?", "Qual é a inspiração do código ABF043?")
 * without asking for new recommendations or commercial info, answer directly and
 * faithfully from the spreadsheet's "Inspiração" column.
 */
export function resolveDirectCodeInspirationQuery(
  message: string,
  catalogProducts: CatalogProduct[]
): DirectInspirationResolution | null {
  if (!isInspirationInquiry(message)) return null;
  if (classifyCommercialIntent(message) !== 'none') return null;

  const codeMatches = message.match(AB_CODE_REGEX);
  if (!codeMatches || codeMatches.length !== 1) return null;

  // If the user is ALSO asking for recommendations/alternatives, let Gemini handle the full conversation
  const norm = normalizeSearchableText(message);
  if (/\b(indique|recomende|sugira|parecidos|outros|mais opcoes|alternativas)\b/.test(norm)) {
    return null;
  }

  const requestedCode = codeMatches[0].toUpperCase();
  const product = catalogProducts.find(
    (p) =>
      p.id.toUpperCase() === requestedCode ||
      (p.code && p.code.toUpperCase() === requestedCode)
  );

  if (!product) {
    return {
      handled: true,
      product: null,
      replyText: `Não encontrei o código ${requestedCode} no catálogo atual da Artesanal Blumenau, então não consigo confirmar uma inspiração para ele. Se quiser, verifique o código ou me diga o estilo de fragrância que você procura.`,
    };
  }

  const exactInspiration =
    product.inspirationName !== undefined
      ? product.inspirationName?.trim() || null
      : product.name &&
        product.name.trim().toUpperCase() !== (product.code ?? product.id).trim().toUpperCase()
      ? product.name.trim()
      : null;

  const statusNote =
    product.availabilityStatus && product.availabilityStatus !== 'disponivel'
      ? ` Atualmente, este código consta como "${product.availability ?? 'Indisponível'}" no catálogo.`
      : '';

  if (!exactInspiration) {
    return {
      handled: true,
      product,
      replyText: `No catálogo da Artesanal Blumenau, o código ${requestedCode} não possui uma inspiração original confirmada cadastrada.${statusNote} Posso compartilhar a família olfativa (${product.familyLabel}) e as notas dele, se quiser.`,
    };
  }

  return {
    handled: true,
    product,
    replyText: `No catálogo da Artesanal Blumenau, o código ${requestedCode} é um contratipo inspirado em ${exactInspiration} — seguindo essa proposta olfativa (${product.familyLabel}), sem ser o produto original.${statusNote}`,
  };
}

/**
 * Helper to check if a message has olfactory/perfumery relevance at all (used for tests/hints).
 */
export function hasOlfactoryKeywords(message: string): boolean {
  return OLFACTORY_INTENT_PATTERNS.test(normalizeSearchableText(message));
}
