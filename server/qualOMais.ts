import type { ChatApiRequest, ChatApiResponse } from '../src/domain/geminiConsultant.ts';
import { normalizeSearchableText } from '../src/domain/realCatalog.ts';

/**
 * "Qual é o mais doce?" (Luciano 23/12, tarefa 35): é percepção, ninguém crava. Sem IA e sem cards: o consultor
 * diz isso e manda falar com a equipe no WhatsApp (texto aprovado pelo Luciano).
 * SÓ na pergunta exata "qual é o mais ...". "Quero um doce", "algo mais doce", "quais os mais doces",
 * "qual desses é o mais doce" e "o mais vendido/barato" seguem como antes.
 */
const JEITOS: Array<[RegExp, string]> = [
  [/^(?:doce|docinho|docinha)$/, 'doce'],
  [/^adocicad[oa]$/, 'adocicado'],
  [/^citric[oa]$/, 'cítrico'],
  [/^amadeirad[oa]$/, 'amadeirado'],
  [/^floral$/, 'floral'],
  [/^frutad[oa]$/, 'frutado'],
  [/^fresc[oa]$/, 'fresco'],
  [/^fresquinh[oa]$/, 'fresquinho'],
  [/^refrescante$/, 'refrescante'],
  [/^forte$/, 'forte'],
  [/^intens[oa]$/, 'intenso'],
  [/^marcante$/, 'marcante'],
  [/^suave$/, 'suave'],
  [/^leve$/, 'leve'],
  [/^oriental$/, 'oriental'],
  [/^aromatic[oa]$/, 'aromático'],
  [/^especiad[oa]$/, 'especiado'],
  [/^aquatic[oa]$/, 'aquático'],
  [/^atalcad[oa]$/, 'atalcado'],
  [/^cremos[oa]$/, 'cremoso'],
  [/^quente$/, 'quente'],
  [/^cheiros[oa]$/, 'cheiroso'],
  [/^gostos[oa]$/, 'gostoso'],
  [/^delicad[oa]$/, 'delicado'],
  [/^sensual$/, 'sensual'],
  [/^elegante$/, 'elegante'],
  [/^sofisticad[oa]$/, 'sofisticado'],
];

const TIPO = '(?:perfume|fragrancia|cheiro|contratipo)';
const GENERO = '(?:masculino|masculina|feminino|feminina|unissex|arabe)';
const PERGUNTA = new RegExp(
  '^(?:(?:oi|ola|bom dia|boa tarde|boa noite|e|entao|me diz|me diga|me fala|sabe me dizer|voce sabe|queria saber|gostaria de saber|quero saber) )*' +
    `qual (?:que )?(?:(?:e|eh|seria) )?(?:o |a )?(?:que e (?:o |a )?)?(?:${TIPO} )?(?:${GENERO} )?(?:(?:que )?e (?:o |a )?)?mais ` +
    '([a-z]+)(?: e (?:mais )?([a-z]+))?' +
    `(?: ${TIPO})?(?: (?:para |pra |de |dos |das )?(?:${GENERO}s?|homem|homens|mulher|mulheres))?` +
    '(?: (?:de todos|de todas|que (?:voces |vcs |vc |voce )?(?:tem|vendem|vende|possuem)|que tem(?: ai)?|(?:do|no|desse|deste) (?:catalogo|site)|(?:da|na) (?:loja|artesanal(?: blumenau)?)|ai))*$'
);

const jeito = (palavra: string | undefined) => JEITOS.find(([regra]) => palavra && regra.test(palavra))?.[1] ?? null;

/** O que ele quer saber ("doce", "doce e forte"), só quando a frase é exatamente "qual é o mais ...?". */
export function perguntaQualOMais(message: string): string | null {
  const texto = normalizeSearchableText(message).replace(/[^a-z0-9]+/g, ' ').trim();
  const achou = texto.match(PERGUNTA);
  if (!achou) return null;
  const primeiro = jeito(achou[1]);
  if (!primeiro) return null;
  if (!achou[2]) return primeiro;
  const segundo = jeito(achou[2]);
  return segundo ? `${primeiro} e ${segundo}` : null;
}

export function textoQualOMais(oQue: string): string {
  return (
    `Qual é o mais ${oQue} é uma percepção bem pessoal: muda de pessoa para pessoa e de pele para pele. ` +
    'Para acertar nessa escolha, o melhor é falar direto com a nossa equipe, que conhece cada perfume de perto. ' +
    'Chame a gente no WhatsApp, conte o que você gosta, e indicamos o ideal para você.'
  );
}

export function buildQualOMaisReply(req: ChatApiRequest): ChatApiResponse | null {
  const oQue = perguntaQualOMais(req.message);
  if (!oQue) return null;
  return {
    replyText: textoQualOMais(oQue),
    flow: req.flow ?? 'idle',
    step: req.step ?? 'welcome',
    profile: req.profile,
    recommendations: [],
    recommendationReasons: {},
    lastRecommendedIds: req.lastRecommendedIds ?? [],
    pendingQueryText: null,
    model: 'backend-qual-o-mais',
    showWhatsAppCta: true,
  };
}
