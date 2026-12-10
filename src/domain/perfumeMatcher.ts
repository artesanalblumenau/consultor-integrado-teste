export interface KnownReferencePerfume {
  id: string;
  lineId: string;
  name: string;
  brand: string;
  versionLabel?: string;
  isFlagship?: boolean;
  /** When true, typing just the base line name (e.g. "212", "Malbec") prompts to choose among versions */
  requiresVersionDisambiguationOnLine?: boolean;
  aliases: string[];
  phoneticForms: string[];
  packagingClues: string[];
  olfactoryFamilySummary: string;
  vibeDescription: string;
  recommendedSlotIds: string[];
}

export type PerfumeMatchResult =
  | {
      status: 'single_confirm';
      candidate: KnownReferencePerfume;
      siblingVersions: KnownReferencePerfume[];
      confidence: number;
    }
  | {
      status: 'multiple_choices';
      candidates: KnownReferencePerfume[];
      reason: 'versions' | 'similar_names' | 'brand_or_clue';
    }
  | {
      status: 'unknown';
    };

export const KNOWN_PERFUMES: KnownReferencePerfume[] = [
  // --- GIORGIO ARMANI ---
  {
    id: 'acqua-di-gio-edt',
    lineId: 'acqua-di-gio',
    name: 'Acqua di Giò',
    brand: 'Giorgio Armani',
    versionLabel: 'Eau de Toilette (Clássico)',
    isFlagship: true,
    aliases: ['acqua di gio', 'aqua di gio', 'acqua di gio edt', 'adg', 'armani acqua di gio', 'acqua di gio classico'],
    phoneticForms: ['agua de jo', 'agua di jo', 'agua de gio', 'akua di gio', 'acua di jo', 'acqua di gioo'],
    packagingClues: ['fosco', 'vidro fosco', 'transparente fosco', 'tampa prata', 'armani masculino fresco'],
    olfactoryFamilySummary: 'cítrico aromático aquático fresco',
    vibeDescription: 'frescor solar cítrico e leveza limpa ideal para o dia a dia e climas quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'acqua-di-gio-parfum',
    lineId: 'acqua-di-gio',
    name: 'Acqua di Giò Parfum',
    brand: 'Giorgio Armani',
    versionLabel: 'Parfum / Profumo',
    aliases: ['acqua di gio parfum', 'acqua di gio profumo', 'acqua di gio preto', 'adg parfum', 'adg profumo'],
    phoneticForms: ['agua de jo parfum', 'agua de jo profumo', 'akua di gio parfum'],
    packagingClues: ['frasco preto', 'degrade preto', 'escuro armani'],
    olfactoryFamilySummary: 'aromático aquático amadeirado mais intenso',
    vibeDescription: 'frescor mineral elegante com profundidade amadeirada e presença sofisticada',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    id: 'acqua-di-gioia',
    lineId: 'acqua-di-gioia',
    name: 'Acqua di Gioia',
    brand: 'Giorgio Armani',
    isFlagship: true,
    aliases: ['acqua di gioia', 'aqua di gioia', 'armani gioia', 'acqua di gioia feminino'],
    phoneticForms: ['agua de joia', 'agua di joia', 'acua di joia'],
    packagingClues: ['verde agua', 'arredondado verde', 'tampa redonda verde'],
    olfactoryFamilySummary: 'floral aquático cítrico feminino',
    vibeDescription: 'frescor luminoso, leveza natural e toque floral limpo para dias quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-floral-delicado'],
  },
  {
    id: 'si-armani',
    lineId: 'si',
    name: 'Sì',
    brand: 'Giorgio Armani',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    aliases: ['si armani', 'si giorgio armani', 'si edp', 'si passione', 'perfume si'],
    phoneticForms: ['ci armani', 'si da armani'],
    packagingClues: ['tampa preta oval', 'liquido rosado', 'frasco quadrado tampa preta'],
    olfactoryFamilySummary: 'chipre frutado elegante e envolvente',
    vibeDescription: 'elegância moderna combinando doçura refinada, flores sofisticadas e presença marcante',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-adocicado'],
  },
  {
    id: 'my-way-armani',
    lineId: 'my-way',
    name: 'My Way',
    brand: 'Giorgio Armani',
    isFlagship: true,
    aliases: ['my way', 'my way armani', 'my way giorgio armani'],
    phoneticForms: ['mai uei', 'mai wei', 'my uay'],
    packagingClues: ['tampa azul', 'pedra azul', 'frasco rosa tampa azul'],
    olfactoryFamilySummary: 'floral branco luminoso',
    vibeDescription: 'flores brancas radiantes, conforto macio e elegância contemporânea',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },

  // --- DIOR ---
  {
    id: 'sauvage-edt',
    lineId: 'sauvage',
    name: 'Sauvage Eau de Toilette',
    brand: 'Dior',
    versionLabel: 'Eau de Toilette',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['sauvage', 'sauvage edt', 'sauvage dior', 'dior sauvage', 'sauvage tradicional'],
    phoneticForms: ['sovage', 'sovagi', 'savaje', 'savagi', 'sauvaje', 'salvage'],
    packagingClues: ['azul escuro cilindrico', 'frasco azul degradê dior', 'tampa magnetica preta'],
    olfactoryFamilySummary: 'aromático fresco especiado',
    vibeDescription: 'frescor aromático limpo e vibrante com base amadeirada confiante',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-amadeirado-elegante'],
  },
  {
    id: 'sauvage-edp',
    lineId: 'sauvage',
    name: 'Sauvage Eau de Parfum',
    brand: 'Dior',
    versionLabel: 'Eau de Parfum',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['sauvage edp', 'sauvage eau de parfum'],
    phoneticForms: ['sovage edp', 'savaje eau de parfum'],
    packagingClues: ['azul noite', 'dior azul escuro'],
    olfactoryFamilySummary: 'oriental aromático especiado',
    vibeDescription: 'equilíbrio entre frescor aromático e fundo mais quente e envolvente',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-amadeirado-intenso'],
  },
  {
    id: 'sauvage-elixir',
    lineId: 'sauvage',
    name: 'Sauvage Elixir',
    brand: 'Dior',
    versionLabel: 'Elixir',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['sauvage elixir', 'dior sauvage elixir'],
    phoneticForms: ['sovage elixir', 'savaje elichir'],
    packagingClues: ['frasco menor azul muito escuro', 'elixir dior'],
    olfactoryFamilySummary: 'aromático amadeirado especiado intenso',
    vibeDescription: 'especiarias quentes, madeira profunda e presença noturna muito marcante',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'jadore-dior',
    lineId: 'jadore',
    name: "J'adore",
    brand: 'Dior',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    aliases: ['jadore', "j'adore", 'jadore dior', 'dior jadore', 'j adore'],
    phoneticForms: ['jador', 'jadori', 'jadorei', 'giadore'],
    packagingClues: ['gota dourada', 'pescoco dourado', 'anfora dourada', 'frasco dourado dior'],
    olfactoryFamilySummary: 'floral luminoso sofisticado',
    vibeDescription: 'buquê floral radiante, elegância clássica e feminilidade luminosa',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    id: 'miss-dior-edp',
    lineId: 'miss-dior',
    name: 'Miss Dior Eau de Parfum',
    brand: 'Dior',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['miss dior', 'miss dior edp', 'miss dior eau de parfum'],
    phoneticForms: ['mis dior', 'miss diór'],
    packagingClues: ['laco', 'lacinho prateado', 'lacinho de tecido', 'frasco quadrado rosa dior'],
    olfactoryFamilySummary: 'floral aveludado romântico',
    vibeDescription: 'buquê floral elegante com toque cremoso e romântico muito envolvente',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-floral-luminoso'],
  },
  {
    id: 'miss-dior-blooming',
    lineId: 'miss-dior',
    name: 'Miss Dior Blooming Bouquet',
    brand: 'Dior',
    versionLabel: 'Blooming Bouquet',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['miss dior blooming bouquet', 'blooming bouquet', 'miss dior blooming'],
    phoneticForms: ['bluming buque', 'miss dior blumin'],
    packagingClues: ['rosa bem clarinho', 'laco prata'],
    olfactoryFamilySummary: 'floral fresco delicado',
    vibeDescription: 'delicadeza suave, flores frescas e leveza diurna super confortável',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-aromatico-limpo'],
  },
  {
    id: 'dior-homme-intense',
    lineId: 'dior-homme',
    name: 'Dior Homme Intense',
    brand: 'Dior',
    isFlagship: true,
    aliases: ['dior homme intense', 'dior homme', 'dhi'],
    phoneticForms: ['dior ome intense', 'dior home intense'],
    packagingClues: ['quadrado ambar', 'tubo preto interno'],
    olfactoryFamilySummary: 'amadeirado floral almiscarado sofisticado',
    vibeDescription: 'elegância noturna, profundidade aveludada e presença refinada',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'hypnotic-poison',
    lineId: 'hypnotic-poison',
    name: 'Hypnotic Poison',
    brand: 'Dior',
    isFlagship: true,
    aliases: ['hypnotic poison', 'hipnotic poison', 'poison vermelho', 'dior poison'],
    phoneticForms: ['ipnotic poison', 'hipnotique poizon'],
    packagingClues: ['maca vermelha', 'frasco vermelho escuro redondo'],
    olfactoryFamilySummary: 'oriental adocicado envolvente',
    vibeDescription: 'calor marcante, conforto cremoso e presença noturna intensa',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },
  {
    id: 'fahrenheit-dior',
    lineId: 'fahrenheit',
    name: 'Fahrenheit',
    brand: 'Dior',
    isFlagship: true,
    aliases: ['fahrenheit', 'fahrenheit dior', 'dior fahrenheit'],
    phoneticForms: ['farenrait', 'farenhait', 'farenheit', 'farenait'],
    packagingClues: ['degrade vermelho laranja amarelo', 'frasco fogo dior'],
    olfactoryFamilySummary: 'amadeirado aromático marcante',
    vibeDescription: 'assinatura intensa, amadeirada e inconfundível de forte personalidade',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-amadeirado-elegante'],
  },

  // --- CHANEL ---
  {
    id: 'bleu-de-chanel-edp',
    lineId: 'bleu-de-chanel',
    name: 'Bleu de Chanel Eau de Parfum',
    brand: 'Chanel',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['bleu de chanel', 'bleu de chanel edp', 'bleu chanel', 'bdc', 'blue de chanel'],
    phoneticForms: ['ble de chanel', 'blu de chanel', 'bleu de chnel', 'bleu de xanel'],
    packagingClues: ['quadrado azul escuro chanel', 'tampa magnetica chanel'],
    olfactoryFamilySummary: 'amadeirado aromático elegante e versátil',
    vibeDescription: 'frescor cítrico alinhado evoluindo para estrutura amadeirada sofisticada',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    id: 'bleu-de-chanel-edt',
    lineId: 'bleu-de-chanel',
    name: 'Bleu de Chanel Eau de Toilette',
    brand: 'Chanel',
    versionLabel: 'Eau de Toilette',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['bleu de chanel edt', 'bleu de chanel eau de toilette'],
    phoneticForms: ['ble de chanel edt', 'blu de chanel edt'],
    packagingClues: ['quadrado azul chanel'],
    olfactoryFamilySummary: 'amadeirado cítrico fresco',
    vibeDescription: 'versão mais fresca e arejada do perfil amadeirado elegante para uso diurno',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-citrico-fresco'],
  },
  {
    id: 'coco-mademoiselle',
    lineId: 'coco-mademoiselle',
    name: 'Coco Mademoiselle',
    brand: 'Chanel',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    aliases: ['coco mademoiselle', 'coco chanel', 'mademoiselle chanel', 'coco mad'],
    phoneticForms: ['coco mademuaseli', 'coco mademosele', 'coco mademozeli', 'coco mademoiseli'],
    packagingClues: ['retangular transparente chanel', 'liquido pessego rosado', 'tampa branca retangular'],
    olfactoryFamilySummary: 'chipre floral cítrico elegante',
    vibeDescription: 'elegância marcante e refinada, equilibrando frescor luminoso com fundo sofisticado',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-especiado'],
  },
  {
    id: 'chance-eau-tendre',
    lineId: 'chance',
    name: 'Chance Eau Tendre',
    brand: 'Chanel',
    versionLabel: 'Eau Tendre',
    isFlagship: true,
    aliases: ['chance eau tendre', 'chanel chance', 'chance rosa', 'chance chanel'],
    phoneticForms: ['xance chanel', 'chance o tendre', 'chanse eau tendre'],
    packagingClues: ['frasco redondo rosa chanel', 'aro prateado redondo'],
    olfactoryFamilySummary: 'floral frutado delicado',
    vibeDescription: 'leveza romântica, frescor elegante e conforto luminoso para o dia',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-aromatico-limpo'],
  },
  {
    id: 'chanel-n5',
    lineId: 'chanel-n5',
    name: 'Chanel Nº 5',
    brand: 'Chanel',
    isFlagship: true,
    aliases: ['chanel n5', 'chanel numero 5', 'chanel 5', 'chanel no 5'],
    phoneticForms: ['xanel numero cinco', 'chanel cinco', 'chanel nomero 5'],
    packagingClues: ['frasco classico retangular dourado chanel'],
    olfactoryFamilySummary: 'floral aldeídico clássico',
    vibeDescription: 'elegância atemporal, assinatura floral sofisticada e presença clássica',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-especiado'],
  },

  // --- LANCÔME ---
  {
    id: 'la-vie-est-belle-edp',
    lineId: 'la-vie-est-belle',
    name: 'La Vie Est Belle',
    brand: 'Lancôme',
    versionLabel: 'Eau de Parfum (Tradicional)',
    isFlagship: true,
    aliases: ['la vie est belle', 'lavie est belle', 'la vie', 'lveb', 'lancome la vie'],
    phoneticForms: ['lavi e beli', 'laviestbele', 'la vie est bele', 'la vi e beli', 'lavie'],
    packagingClues: ['sorriso de cristal', 'lacinho cinza no gargalo', 'fita no pescoco lancome'],
    olfactoryFamilySummary: 'floral oriental adocicado envolvente',
    vibeDescription: 'calor adocicado cremoso, elegância marcante e presença acolhedora',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },
  {
    id: 'la-vie-est-belle-intensement',
    lineId: 'la-vie-est-belle',
    name: 'La Vie Est Belle Intensément',
    brand: 'Lancôme',
    versionLabel: 'Intensément',
    aliases: ['la vie est belle intensement', 'la vie intense', 'la vie vermelho', 'la vie pink'],
    phoneticForms: ['lavi e beli intense', 'la vie intensement'],
    packagingClues: ['liquido rosa choque', 'vermelho rosado lancome'],
    olfactoryFamilySummary: 'oriental floral adocicado intenso',
    vibeDescription: 'doçura profunda, quente e ainda mais marcante para a noite',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },
  {
    id: 'idole-lancome',
    lineId: 'idole',
    name: 'Idôle',
    brand: 'Lancôme',
    isFlagship: true,
    aliases: ['idole', 'idole lancome', 'lancome idole'],
    phoneticForms: ['idoli', 'idolei', 'idolu'],
    packagingClues: ['frasco muito fino', 'parece celular', 'slim rosado dourado'],
    olfactoryFamilySummary: 'chipre floral limpo moderno',
    vibeDescription: 'floral luminoso contemporâneo, limpo e elegante para o dia a dia',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    id: 'la-nuit-tresor',
    lineId: 'la-nuit-tresor',
    name: 'La Nuit Trésor',
    brand: 'Lancôme',
    isFlagship: true,
    aliases: ['la nuit tresor', 'tresor la nuit', 'lancome tresor'],
    phoneticForms: ['la nui trezor', 'la nuit trezor'],
    packagingClues: ['diamante preto', 'rosa preta no gargalo', 'piramide invertida'],
    olfactoryFamilySummary: 'oriental adocicado noturno',
    vibeDescription: 'doçura envolvente, toque noturno intenso e presença sedutora',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },

  // --- CAROLINA HERRERA ---
  {
    id: 'good-girl-edp',
    lineId: 'good-girl',
    name: 'Good Girl',
    brand: 'Carolina Herrera',
    versionLabel: 'Eau de Parfum (Tradicional)',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['good girl', 'good girl tradicional', 'sapatinho', 'salto alto', 'ch good girl'],
    phoneticForms: ['gud guirl', 'gud girl', 'gudi girl', 'good gir', 'sapatinho azul'],
    packagingClues: ['sapatinho', 'salto alto', 'salto dourado', 'scarpin azul escuro'],
    olfactoryFamilySummary: 'oriental floral adocicado marcante',
    vibeDescription: 'presença noturna, contraste envolvente e doçura sofisticada',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },
  {
    id: 'good-girl-blush',
    lineId: 'good-girl',
    name: 'Good Girl Blush',
    brand: 'Carolina Herrera',
    versionLabel: 'Blush',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['good girl blush', 'sapatinho rosa', 'good girl rosa'],
    phoneticForms: ['gud girl blash', 'gud guirl blush'],
    packagingClues: ['sapatinho rosa', 'salto alto rosa claro'],
    olfactoryFamilySummary: 'floral cremoso delicado e adocicado',
    vibeDescription: 'versão mais luminosa e macia, unindo delicadeza floral e conforto envolvente',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-oriental-adocicado'],
  },
  {
    id: '212-vip-rose',
    lineId: '212',
    name: '212 VIP Rosé',
    brand: 'Carolina Herrera',
    versionLabel: 'VIP Rosé',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['212', '212 vip rose', '212 rose', '212 rosa', '212 feminino'],
    phoneticForms: ['duzentos e doze vip rose', '212 vip roze', '212 rosee'],
    packagingClues: ['capsula rosa', 'frasco rose fosco', 'carolina herrera rosa'],
    olfactoryFamilySummary: 'floral frutado festivo e elegante',
    vibeDescription: 'luminosidade alegre, feminilidade moderna e elegância leve para celebrar',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-floral-luminoso'],
  },
  {
    id: '212-sexy',
    lineId: '212',
    name: '212 Sexy',
    brand: 'Carolina Herrera',
    versionLabel: 'Sexy',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['212 sexy', '212 sexy feminino'],
    phoneticForms: ['duzentos e doze sexy', '212 seksi'],
    packagingClues: ['duas bolinhas rosa', 'capsula dupla rosa metalico'],
    olfactoryFamilySummary: 'oriental floral adocicado envolvente',
    vibeDescription: 'calor aconchegante, presença marcante e perfil envolvente',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-floral-luminoso'],
  },
  {
    id: '212-men',
    lineId: '212',
    name: '212 Men NYC',
    brand: 'Carolina Herrera',
    versionLabel: 'Men NYC (Prata)',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['212 men', '212 masculino', '212 nyc', '212 prata'],
    phoneticForms: ['duzentos e doze men', '212 prata'],
    packagingClues: ['cilindro prata', 'frasco cinza metalico'],
    olfactoryFamilySummary: 'amadeirado aromático fresco urbano',
    vibeDescription: 'frescor limpo e moderno com estrutura amadeirada confortável para a rotina',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-amadeirado-elegante'],
  },
  {
    id: '212-vip-black',
    lineId: '212',
    name: '212 VIP Black',
    brand: 'Carolina Herrera',
    versionLabel: 'VIP Black',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['212 vip black', '212 black', '212 preto'],
    phoneticForms: ['duzentos e doze vip blek', '212 vip blak'],
    packagingClues: ['capsula preta degrade', '212 masculino preto'],
    olfactoryFamilySummary: 'aromático fougère adocicado noturno',
    vibeDescription: 'intensidade noturna, energia festiva e presença quente marcante',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'bad-boy-ch',
    lineId: 'bad-boy',
    name: 'Bad Boy',
    brand: 'Carolina Herrera',
    isFlagship: true,
    aliases: ['bad boy', 'bad boy carolina herrera', 'ch bad boy', 'perfume do raio'],
    phoneticForms: ['bed boi', 'badi boy', 'bad boi'],
    packagingClues: ['formato de raio', 'raio preto dourado'],
    olfactoryFamilySummary: 'oriental especiado amadeirado',
    vibeDescription: 'presença intensa, calor especiado e perfil moderno voltado para a noite',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },

  // --- PACO RABANNE ---
  {
    id: 'one-million-edt',
    lineId: '1-million',
    name: '1 Million',
    brand: 'Paco Rabanne',
    versionLabel: 'Eau de Toilette (Tradicional)',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['1 million', 'one million', 'barrinha de ouro', 'lingote de ouro', 'paco rabanne million'],
    phoneticForms: ['uan milion', 'van milion', 'one milion', 'um milhao', 'uan milhao'],
    packagingClues: ['barra de ouro', 'barrinha de ouro', 'lingote dourado'],
    olfactoryFamilySummary: 'amadeirado especiado adocicado marcante',
    vibeDescription: 'presença intensa, calor envolvente e energia marcante para noites e festas',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'one-million-elixir',
    lineId: '1-million',
    name: '1 Million Elixir',
    brand: 'Paco Rabanne',
    versionLabel: 'Elixir',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['1 million elixir', 'one million elixir'],
    phoneticForms: ['uan milion elixir', 'one milion elichir'],
    packagingClues: ['barra de ouro com triangulo preto'],
    olfactoryFamilySummary: 'oriental amadeirado adocicado muito intenso',
    vibeDescription: 'profundidade cremosa e presença extremamente marcante para eventos noturnos',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-amadeirado-intenso'],
  },
  {
    id: 'invictus-edt',
    lineId: 'invictus',
    name: 'Invictus',
    brand: 'Paco Rabanne',
    versionLabel: 'Eau de Toilette (Tradicional)',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['invictus', 'invictus paco rabanne', 'perfume trofeu'],
    phoneticForms: ['invictos', 'invctus', 'inviktus'],
    packagingClues: ['trofeu', 'taca prata', 'formato de trofeu'],
    olfactoryFamilySummary: 'aquático amadeirado fresco marcante',
    vibeDescription: 'energia esportiva limpa equilibrada com presença envolvente',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-citrico-fresco'],
  },
  {
    id: 'invictus-victory',
    lineId: 'invictus',
    name: 'Invictus Victory',
    brand: 'Paco Rabanne',
    versionLabel: 'Victory',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['invictus victory', 'invictus preto'],
    phoneticForms: ['invictos victori', 'invictus vitori'],
    packagingClues: ['trofeu preto', 'v dourado'],
    olfactoryFamilySummary: 'oriental amadeirado intenso',
    vibeDescription: 'presença quente, intensa e marcante ideal para noites e clima ameno',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'olympea',
    lineId: 'olympea',
    name: 'Olympéa',
    brand: 'Paco Rabanne',
    isFlagship: true,
    aliases: ['olympea', 'olimpia', 'olympea paco rabanne'],
    phoneticForms: ['olimpia', 'olinpea', 'olimpea'],
    packagingClues: ['folhas de louro', 'frasco redondo com asas'],
    olfactoryFamilySummary: 'oriental floral fresco adocicado',
    vibeDescription: 'contraste marcante entre luminosidade fresca e fundo quente cremoso',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-floral-luminoso'],
  },
  {
    id: 'phantom-paco',
    lineId: 'phantom',
    name: 'Phantom',
    brand: 'Paco Rabanne',
    isFlagship: true,
    aliases: ['phantom', 'phantom paco rabanne', 'perfume do robo', 'robozinho'],
    phoneticForms: ['fantom', 'fanton', 'phaton'],
    packagingClues: ['robo', 'robozinho prata', 'robo preto'],
    olfactoryFamilySummary: 'aromático amadeirado cremoso',
    vibeDescription: 'frescor aromático moderno com fundo quente confortável',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-amadeirado-intenso'],
  },

  // --- YVES SAINT LAURENT ---
  {
    id: 'libre-edp',
    lineId: 'libre',
    name: 'Libre Eau de Parfum',
    brand: 'Yves Saint Laurent',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['libre', 'ysl libre', 'libre ysl', 'libre yves saint laurent'],
    phoneticForms: ['libri', 'libre issl', 'libre yves'],
    packagingClues: ['logo ysl dourado dobrado', 'tampa preta assimetrica'],
    olfactoryFamilySummary: 'floral aromático ambarado elegante',
    vibeDescription: 'sofisticação marcante unindo frescor elegante e calor envolvente',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-especiado'],
  },
  {
    id: 'libre-intense',
    lineId: 'libre',
    name: 'Libre Intense',
    brand: 'Yves Saint Laurent',
    versionLabel: 'Intense',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['libre intense', 'ysl libre intense'],
    phoneticForms: ['libri intense', 'libre intensi'],
    packagingClues: ['liquido ambar dourado ysl'],
    olfactoryFamilySummary: 'oriental floral intenso',
    vibeDescription: 'presença ainda mais quente, cremosa e sofisticada para eventos noturnos',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-oriental-adocicado'],
  },
  {
    id: 'black-opium',
    lineId: 'black-opium',
    name: 'Black Opium',
    brand: 'Yves Saint Laurent',
    isFlagship: true,
    aliases: ['black opium', 'ysl black opium', 'opium preto'],
    phoneticForms: ['blek opium', 'blequi opium', 'blak opium', 'black opiun'],
    packagingClues: ['frasco preto com brilho', 'glitter preto circulo rosa'],
    olfactoryFamilySummary: 'oriental gourmand noturno',
    vibeDescription: 'doçura intensa, calor envolvente e energia marcante para a noite',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },

  // --- JEAN PAUL GAULTIER ---
  {
    id: 'le-male-edt',
    lineId: 'le-male',
    name: 'Le Male',
    brand: 'Jean Paul Gaultier',
    versionLabel: 'Eau de Toilette (Tradicional)',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['le male', 'jpg le male', 'jean paul gaultier masculino', 'perfume do corpo'],
    phoneticForms: ['le mali', 'le mal', 'jean paul gotie'],
    packagingClues: ['torso azul listrado', 'corpo masculino azul', 'lata'],
    olfactoryFamilySummary: 'oriental fougère aromático',
    vibeDescription: 'equilíbrio clássico entre frescor aromático e fundo quente aconchegante',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-oriental-especiado'],
  },
  {
    id: 'le-male-le-parfum',
    lineId: 'le-male',
    name: 'Le Male Le Parfum',
    brand: 'Jean Paul Gaultier',
    versionLabel: 'Le Parfum (Preto)',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['le male le parfum', 'le male preto', 'jpg le parfum'],
    phoneticForms: ['le mali le parfum', 'le male parfum'],
    packagingClues: ['torso preto dourado', 'corpo preto'],
    olfactoryFamilySummary: 'oriental especiado amadeirado intenso',
    vibeDescription: 'profundidade elegante, calor marcante e destaque para noites especiais',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'scandal-jpg',
    lineId: 'scandal',
    name: 'Scandal',
    brand: 'Jean Paul Gaultier',
    isFlagship: true,
    aliases: ['scandal', 'scandal jpg', 'perfume da perna'],
    phoneticForms: ['escandal', 'scandou', 'scandall', 'escandou'],
    packagingClues: ['pernas na tampa', 'perna pra cima', 'tampa de pernas'],
    olfactoryFamilySummary: 'chipre floral adocicado marcante',
    vibeDescription: 'doçura envolvente, ousadia marcante e grande presença noturna',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-oriental-especiado'],
  },

  // --- OUTROS INTERNACIONAIS CLÁSSICOS ---
  {
    id: 'light-blue-edt',
    lineId: 'light-blue',
    name: 'Light Blue',
    brand: 'Dolce & Gabbana',
    versionLabel: 'Eau de Toilette',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['light blue', 'dolce gabbana light blue', 'd&g light blue', 'light blue feminino', 'light blue masculino'],
    phoneticForms: ['lait blu', 'laight blue', 'light blu', 'ligth blue', 'dolce gabana azul'],
    packagingClues: ['tampa azul claro', 'caixa azul veludo', 'vidro fosco tampa azul'],
    olfactoryFamilySummary: 'cítrico fresco luminoso',
    vibeDescription: 'frescor solar vibrante, leveza limpa e conforto imediato para dias quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'light-blue-intense',
    lineId: 'light-blue',
    name: 'Light Blue Eau Intense',
    brand: 'Dolce & Gabbana',
    versionLabel: 'Eau Intense',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['light blue eau intense', 'light blue intense'],
    phoneticForms: ['lait blu intense', 'light blu intense'],
    packagingClues: ['liquido azulado claro', 'tampa azul'],
    olfactoryFamilySummary: 'cítrico aquático mais intenso',
    vibeDescription: 'frescor cítrico revigorante com presença um pouco mais prolongada no calor',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'terre-dhermes',
    lineId: 'terre-dhermes',
    name: "Terre d'Hermès",
    brand: 'Hermès',
    isFlagship: true,
    aliases: ['terre d hermes', 'terre dhermes', 'terre hermes', 'hermes terre'],
    phoneticForms: ['terri dermes', 'tere dermes', 'terre hermes', 'terry dermes'],
    packagingClues: ['h na base', 'tampa preta retangular hermes', 'frasco retangular elegante'],
    olfactoryFamilySummary: 'amadeirado cítrico seco e refinado',
    vibeDescription: 'elegância seca, cítrico sofisticado na abertura e assinatura amadeirada madura',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    id: 'chloe-edp',
    lineId: 'chloe',
    name: 'Chloé Eau de Parfum',
    brand: 'Chloé',
    isFlagship: true,
    aliases: ['chloe', 'chloe edp', 'chloe tradicional', 'chloe lacinho bege'],
    phoneticForms: ['cloe', 'cloê', 'cloi', 'khloe'],
    packagingClues: ['vidro plissado', 'lacinho bege', 'fita bege', 'tampa transparente'],
    olfactoryFamilySummary: 'floral limpo elegante',
    vibeDescription: 'delicadeza sofisticada, sensação de limpeza elegante e feminilidade natural',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    id: 'ck-one',
    lineId: 'ck-one',
    name: 'CK One',
    brand: 'Calvin Klein',
    isFlagship: true,
    aliases: ['ck one', 'ckone', 'calvin klein one', 'ck 1'],
    phoneticForms: ['ceka uan', 'ck uan', 'calvin klain one'],
    packagingClues: ['cantil branco fosco', 'frasco fosco tampa rosca prata'],
    olfactoryFamilySummary: 'cítrico aromático compartilhável',
    vibeDescription: 'leveza descontraída, frescor limpo e uso fácil em qualquer dia quente',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'linterdit-givenchy',
    lineId: 'linterdit',
    name: "L'Interdit",
    brand: 'Givenchy',
    versionLabel: 'Eau de Parfum',
    isFlagship: true,
    aliases: ['linterdit', "l'interdit", 'l interdit', 'givenchy linterdit'],
    phoneticForms: ['lanterdi', 'linterdi', 'lanterdit', 'givenchi'],
    packagingClues: ['fita preta no gargalo', 'frasco grosso transparente arredondado'],
    olfactoryFamilySummary: 'floral amadeirado marcante',
    vibeDescription: 'contraste marcante entre luminosidade floral e profundidade elegante',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-especiado'],
  },
  {
    id: 'polo-blue',
    lineId: 'polo',
    name: 'Polo Blue',
    brand: 'Ralph Lauren',
    isFlagship: true,
    aliases: ['polo blue', 'ralph lauren polo blue', 'polo azul'],
    phoneticForms: ['polo blu', 'ralf lauren azul'],
    packagingClues: ['frasco azul cavalo prata', 'ralph lauren azul'],
    olfactoryFamilySummary: 'aromático aquático fresco',
    vibeDescription: 'frescor limpo, alinhado e clássico para rotina diurna e trabalho',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-citrico-fresco'],
  },
  {
    id: 'azzaro-pour-homme',
    lineId: 'azzaro',
    name: 'Azzaro Pour Homme',
    brand: 'Azzaro',
    isFlagship: true,
    aliases: ['azzaro', 'azzaro pour homme', 'azzaro tradicional', 'azaro'],
    phoneticForms: ['azaro', 'azaro pur ome', 'azzaro classico'],
    packagingClues: ['octogonal ambar', 'tampa preta azzaro'],
    olfactoryFamilySummary: 'fougère aromático clássico',
    vibeDescription: 'postura clássica, frescor aromático estruturado e assinatura atemporal',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-amadeirado-elegante'],
  },
  {
    id: 'versace-eros',
    lineId: 'versace-eros',
    name: 'Eros',
    brand: 'Versace',
    isFlagship: true,
    aliases: ['versace eros', 'eros versace', 'eros'],
    phoneticForms: ['versace eroz', 'versati eros'],
    packagingClues: ['azul turquesa medusa', 'relevo grego azul'],
    olfactoryFamilySummary: 'aromático oriental fresco e marcante',
    vibeDescription: 'abertura vibrante com fundo envolvente muito procurado para festas e noite',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-aromatico-classico'],
  },
  {
    id: 'creed-aventus',
    lineId: 'aventus',
    name: 'Aventus',
    brand: 'Creed',
    isFlagship: true,
    aliases: ['aventus', 'creed aventus'],
    phoneticForms: ['aventos', 'crid aventus', 'creed aventos'],
    packagingClues: ['brasao preto prata', 'creed'],
    olfactoryFamilySummary: 'chipre frutado amadeirado sofisticado',
    vibeDescription: 'abertura vibrante evoluindo para base amadeirada marcante e refinada',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-amadeirado-intenso'],
  },
  {
    id: 'prada-paradoxe',
    lineId: 'prada-paradoxe',
    name: 'Prada Paradoxe',
    brand: 'Prada',
    isFlagship: true,
    aliases: ['prada paradoxe', 'paradoxe', 'paradoxe prada'],
    phoneticForms: ['prada paradox', 'paradoxi'],
    packagingClues: ['triangulo rosa', 'formato triangular prada'],
    olfactoryFamilySummary: 'floral ambarado moderno',
    vibeDescription: 'luminosidade floral contemporânea envolta em calor macio e elegante',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-oriental-adocicado'],
  },
  {
    id: 'wood-sage-sea-salt',
    lineId: 'wood-sage',
    name: 'Wood Sage & Sea Salt',
    brand: 'Jo Malone London',
    isFlagship: true,
    aliases: ['wood sage & sea salt', 'wood sage', 'jo malone wood sage', 'jo malone'],
    phoneticForms: ['ud seige', 'jo maloni', 'wood seige'],
    packagingClues: ['retangular transparente rotulo creme', 'tampa prateada redonda jo malone'],
    olfactoryFamilySummary: 'aromático mineral limpo e natural',
    vibeDescription: 'sensação de ar puro, leveza confortável e assinatura natural discreta',
    recommendedSlotIds: ['demo-aromatico-limpo', 'demo-citrico-fresco'],
  },
  {
    id: 'ferrari-black',
    lineId: 'ferrari-black',
    name: 'Scuderia Ferrari Black',
    brand: 'Ferrari',
    isFlagship: true,
    aliases: ['ferrari black', 'scuderia ferrari black', 'ferrari preto'],
    phoneticForms: ['ferari blek', 'ferrari blak'],
    packagingClues: ['frasco preto fosco cavalinho', 'ferrari preto'],
    olfactoryFamilySummary: 'aromático amadeirado confortável',
    vibeDescription: 'estilo versátil, confortável e levemente adocicado com base amadeirada',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-amadeirado-intenso'],
  },

  // --- PERFUMES NACIONAIS (O BOTICÁRIO, NATURA, GRANADO, EUDORA) ---
  {
    id: 'malbec-tradicional',
    lineId: 'malbec',
    name: 'Malbec Tradicional',
    brand: 'O Boticário',
    versionLabel: 'Tradicional',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['malbec', 'malbec tradicional', 'malbec classico', 'malbec boticario', 'malbec vermelho'],
    phoneticForms: ['malbek', 'malbeque', 'malbequi', 'malbce', 'malbeci'],
    packagingClues: ['frasco vinho escuro', 'cor de vinho boticario', 'tampa preta curvada'],
    olfactoryFamilySummary: 'amadeirado marcante e sofisticado',
    vibeDescription: 'estrutura amadeirada de personalidade forte, versátil para trabalho e noite',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-amadeirado-intenso'],
  },
  {
    id: 'malbec-black',
    lineId: 'malbec',
    name: 'Malbec Black',
    brand: 'O Boticário',
    versionLabel: 'Black',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['malbec black', 'malbec preto'],
    phoneticForms: ['malbek blek', 'malbeque blak'],
    packagingClues: ['frasco preto fosco malbec'],
    olfactoryFamilySummary: 'amadeirado oriental intenso',
    vibeDescription: 'profundidade noturna, calor envolvente e presença marcante',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'malbec-gold',
    lineId: 'malbec',
    name: 'Malbec Gold',
    brand: 'O Boticário',
    versionLabel: 'Gold',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['malbec gold', 'malbec dourado'],
    phoneticForms: ['malbek goldi', 'malbeque gold'],
    packagingClues: ['frasco dourado malbec'],
    olfactoryFamilySummary: 'amadeirado especiado adocicado',
    vibeDescription: 'amadeirado quente com toque envolvente voltado para encontros e eventos',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-amadeirado-intenso'],
  },
  {
    id: 'lily-edp',
    lineId: 'lily',
    name: 'Lily Eau de Parfum',
    brand: 'O Boticário',
    versionLabel: 'Tradicional',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['lily', 'lily boticario', 'lily tradicional', 'lily edp'],
    phoneticForms: ['lili', 'lilly', 'lile', 'lili boticario'],
    packagingClues: ['borrifador antigo', 'valvula pera', 'frasco facetado transparente dourado'],
    olfactoryFamilySummary: 'floral buquê sofisticado',
    vibeDescription: 'elegância floral marcante, sensação de cuidado refinado e presença clássica',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    id: 'lily-absolu',
    lineId: 'lily',
    name: 'Lily Absolu',
    brand: 'O Boticário',
    versionLabel: 'Absolu',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['lily absolu', 'lili absolu'],
    phoneticForms: ['lili absolu', 'lilly absolu'],
    packagingClues: ['frasco dourado escuro lily'],
    olfactoryFamilySummary: 'floral oriental intenso',
    vibeDescription: 'presença floral mais densa, quente e marcante para ocasiões especiais',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-floral-luminoso'],
  },
  {
    id: 'floratta-blue',
    lineId: 'floratta',
    name: 'Floratta Blue',
    brand: 'O Boticário',
    versionLabel: 'Blue',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['floratta', 'floratta blue', 'floratta azul', 'florata blue'],
    phoneticForms: ['florata blu', 'florata azul', 'floratta blu'],
    packagingClues: ['frasco azul claro boticario', 'floratta azul'],
    olfactoryFamilySummary: 'floral musk limpo e confortável',
    vibeDescription: 'sensação de banho tomado, leveza confortável e suavidade para o dia a dia',
    recommendedSlotIds: ['demo-aromatico-limpo', 'demo-floral-delicado'],
  },
  {
    id: 'floratta-red',
    lineId: 'floratta',
    name: 'Floratta Red',
    brand: 'O Boticário',
    versionLabel: 'Red',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['floratta red', 'floratta vermelho', 'florata red'],
    phoneticForms: ['florata redi', 'floratta vermelho'],
    packagingClues: ['frasco vermelho boticario', 'floratta vermelho'],
    olfactoryFamilySummary: 'floral frutado envolvente',
    vibeDescription: 'feminilidade alegre com toque adocicado moderno e boa presença',
    recommendedSlotIds: ['demo-floral-delicado', 'demo-oriental-adocicado'],
  },
  {
    id: 'egeo-dolce',
    lineId: 'egeo',
    name: 'Egeo Dolce',
    brand: 'O Boticário',
    versionLabel: 'Dolce',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['egeo', 'egeo dolce', 'egeo rosa', 'egeo boticario'],
    phoneticForms: ['egeu dolce', 'egeo dolse', 'egeo doci'],
    packagingClues: ['latinha rosa', 'frasco rosa egeo'],
    olfactoryFamilySummary: 'oriental gourmand adocicado',
    vibeDescription: 'doçura acolhedora, alegre e marcante para quem ama fragrâncias doces',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-floral-delicado'],
  },
  {
    id: 'egeo-bomb-black',
    lineId: 'egeo',
    name: 'Egeo Bomb Black',
    brand: 'O Boticário',
    versionLabel: 'Bomb Black',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['egeo bomb black', 'egeo bomb', 'egeo preto'],
    phoneticForms: ['egeu bombi blek', 'egeo bombi'],
    packagingClues: ['frasco preto fosco egeo'],
    olfactoryFamilySummary: 'fougère gourmand noturno',
    vibeDescription: 'presença intensa, quente e jovial voltada para encontros e noite',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'zaad-edp',
    lineId: 'zaad',
    name: 'Zaad Eau de Parfum',
    brand: 'O Boticário',
    isFlagship: true,
    aliases: ['zaad', 'zaad boticario', 'zaad tradicional', 'zaad edp'],
    phoneticForms: ['zadi', 'zad', 'zaadi'],
    packagingClues: ['frasco retangular transparente tampa prata boticario'],
    olfactoryFamilySummary: 'amadeirado fresco elegante',
    vibeDescription: 'frescor sofisticado e postura alinhada para trabalho e ocasiões formais',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    id: 'quasar-classic',
    lineId: 'quasar',
    name: 'Quasar Classic',
    brand: 'O Boticário',
    isFlagship: true,
    aliases: ['quasar', 'quasar classic', 'quasar azul', 'quasar boticario'],
    phoneticForms: ['quazar', 'kuasar', 'quasar classico'],
    packagingClues: ['frasco azul boticario masculino'],
    olfactoryFamilySummary: 'fougère fresco energizante',
    vibeDescription: 'sensação de frescor limpo, leveza diurna e energia para o cotidiano',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-classico'],
  },
  {
    id: 'kaiak-classico',
    lineId: 'kaiak',
    name: 'Kaiak Clássico',
    brand: 'Natura',
    versionLabel: 'Clássico',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['kaiak', 'kaiak classico', 'kaiak tradicional', 'kaiak natura', 'kaiak masculino'],
    phoneticForms: ['caiaque', 'kayak', 'kaiaque', 'caiak'],
    packagingClues: ['frasco azul natura', 'tampa azul arredondada natura'],
    olfactoryFamilySummary: 'aromático aquático cítrico fresco',
    vibeDescription: 'frescor revigorante, sensação de ar livre e conforto para dias quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'kaiak-urbe',
    lineId: 'kaiak',
    name: 'Kaiak Urbe',
    brand: 'Natura',
    versionLabel: 'Urbe',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['kaiak urbe', 'caiaque urbe', 'kayak urbe'],
    phoneticForms: ['caiaque urbi', 'kaiak urbi'],
    packagingClues: ['frasco cinza verde natura'],
    olfactoryFamilySummary: 'aromático especiado fresco',
    vibeDescription: 'frescor urbano com um toque levemente mais encorpado para o dia a dia',
    recommendedSlotIds: ['demo-aromatico-classico', 'demo-citrico-fresco'],
  },
  {
    id: 'essencial-tradicional',
    lineId: 'essencial',
    name: 'Essencial Tradicional',
    brand: 'Natura',
    versionLabel: 'Tradicional',
    isFlagship: true,
    requiresVersionDisambiguationOnLine: true,
    aliases: ['essencial', 'essencial natura', 'essencial tradicional', 'essencial masculino'],
    phoneticForms: ['esencial', 'essensial', 'esensial'],
    packagingClues: ['frasco retangular pesado natura', 'tampa metalica natura'],
    olfactoryFamilySummary: 'amadeirado elegante marcante',
    vibeDescription: 'presença sofisticada e equilibrada, ideal para compromissos importantes',
    recommendedSlotIds: ['demo-amadeirado-elegante', 'demo-aromatico-classico'],
  },
  {
    id: 'essencial-oud',
    lineId: 'essencial',
    name: 'Essencial Oud',
    brand: 'Natura',
    versionLabel: 'Oud',
    requiresVersionDisambiguationOnLine: true,
    aliases: ['essencial oud', 'natura essencial oud', 'essencial roxo', 'essencial escuro'],
    phoneticForms: ['esencial udi', 'essencial ude', 'essensial oud'],
    packagingClues: ['frasco escuro dourado natura', 'vidro roxo escuro natura'],
    olfactoryFamilySummary: 'amadeirado oriental intenso',
    vibeDescription: 'profundidade marcante, calor nobre e forte presença para noites e eventos',
    recommendedSlotIds: ['demo-amadeirado-intenso', 'demo-oriental-especiado'],
  },
  {
    id: 'una-natura',
    lineId: 'una',
    name: 'Una',
    brand: 'Natura',
    versionLabel: 'Tradicional / Artisan',
    isFlagship: true,
    aliases: ['una', 'natura una', 'una artisan', 'una tradicional'],
    phoneticForms: ['una da natura', 'unna'],
    packagingClues: ['frasco quadrado transparente base grossa natura'],
    olfactoryFamilySummary: 'floral adocicado elegante',
    vibeDescription: 'sofisticação feminina, presença envolvente e conforto cremoso',
    recommendedSlotIds: ['demo-oriental-adocicado', 'demo-floral-luminoso'],
  },
  {
    id: 'luna-natura',
    lineId: 'luna',
    name: 'Luna',
    brand: 'Natura',
    isFlagship: true,
    aliases: ['luna', 'luna natura', 'luna classico', 'luna tradicional'],
    phoneticForms: ['luna da natura', 'lunna'],
    packagingClues: ['frasco curvado rosado natura'],
    olfactoryFamilySummary: 'chipre floral brasileiro elegante',
    vibeDescription: 'elegância natural, feminilidade equilibrada e versatilidade dia-e-noite',
    recommendedSlotIds: ['demo-floral-luminoso', 'demo-floral-delicado'],
  },
  {
    id: 'ekos-frescor',
    lineId: 'ekos',
    name: 'Ekos Frescor',
    brand: 'Natura',
    isFlagship: true,
    aliases: ['ekos', 'ekos frescor', 'ekos maracuja', 'natura ekos'],
    phoneticForms: ['ecos frescor', 'ecos maracuja', 'ekos da natura'],
    packagingClues: ['frasco arredondado natura', 'cores naturais'],
    olfactoryFamilySummary: 'frutado fresco leve e natural',
    vibeDescription: 'leveza refrescante, sensação natural e conforto para dias quentes',
    recommendedSlotIds: ['demo-citrico-fresco', 'demo-aromatico-limpo'],
  },
  {
    id: 'boemia-granado',
    lineId: 'boemia',
    name: 'Boêmia',
    brand: 'Granado',
    isFlagship: true,
    aliases: ['boemia', 'boemia granado', 'granado boemia'],
    phoneticForms: ['bohemia', 'boemia da granado'],
    packagingClues: ['rotulo vintage granado', 'frasco boticario antigo'],
    olfactoryFamilySummary: 'oriental especiado amadeirado',
    vibeDescription: 'profundidade sofisticada, calor especiado e personalidade marcante',
    recommendedSlotIds: ['demo-oriental-especiado', 'demo-amadeirado-intenso'],
  },
];

const FILLER_PREFIXES = [
  'eu gosto muito do perfume',
  'eu gosto muito do',
  'eu gosto muito da',
  'eu gosto do perfume',
  'eu gosto do',
  'eu gosto da',
  'gosto muito do perfume',
  'gosto muito do',
  'gosto muito da',
  'gosto do perfume',
  'gosto do',
  'gosto da',
  'gosto de',
  'eu uso muito o',
  'eu uso o perfume',
  'eu uso o',
  'eu uso a',
  'uso o perfume',
  'uso o',
  'uso a',
  'ja uso o',
  'ja uso a',
  'ja uso',
  'quero um perfume parecido com o',
  'quero um perfume parecido com a',
  'quero um perfume parecido com',
  'queria algo parecido com o',
  'queria algo parecido com a',
  'queria algo parecido com',
  'quero algo parecido com o',
  'quero algo parecido com',
  'parecido com o perfume',
  'parecido com o',
  'parecido com a',
  'parecido com',
  'similar ao perfume',
  'similar ao',
  'similar a',
  'igual ao',
  'lembra o',
  'amo o perfume',
  'amo o',
  'amo a',
  'adoro o perfume',
  'adoro o',
  'adoro a',
  'meu favorito e o',
  'meu favorito e',
  'meu perfume e o',
  'meu perfume e',
  'chama',
  'se chama',
  'e o perfume',
  'e o',
  'e a',
];

const TRAILING_NOISE_PATTERNS = [
  /\be queria algo parecido.*$/i,
  /\be quero algo parecido.*$/i,
  /\be gostaria de algo parecido.*$/i,
  /\btem algum parecido.*$/i,
  /\bvoces tem parecido.*$/i,
  /\bvoce conhece.*$/i,
  /\bpor favor.*$/i,
];

const STOPWORDS = new Set([
  'o',
  'a',
  'os',
  'as',
  'um',
  'uma',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'com',
  'para',
  'por',
  'em',
  'no',
  'na',
  'que',
  'e',
  'perfume',
  'fragrancia',
  'cheiro',
  'colonia',
  'marca',
  'versao',
  'aquele',
  'aquela',
  'tipo',
  'estilo',
  'parecido',
  'similar',
  'igual',
  'queria',
  'quero',
  'algo',
  'algum',
  'gosto',
  'uso',
  'adoro',
  'amo',
  'muito',
  'meu',
  'minha',
  'ele',
  'ela',
  'tem',
  'frasco',
  'vidro',
  'embalagem',
]);

export function normalizePerfumeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, ' ')
    .replace(/[^\w\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Collapses repeated letters ("gioo" -> "gio", "belle" -> "bele") and applies
 * Brazilian Portuguese phonetic equivalences so spellings like "Agua de Jo",
 * "Sovagi", "Lavi e beli", "Blê de Chanel", "Gud Guirl", "Caiaque" match reliably.
 */
export function toPortuguesePhonetic(input: string): string {
  let s = normalizePerfumeText(input);
  s = s
    .replace(/\bacqua\b/g, 'akua')
    .replace(/\baqua\b/g, 'akua')
    .replace(/\bagua\b/g, 'akua')
    .replace(/\beau\b/g, 'o')
    .replace(/\bbleu\b/g, 'ble')
    .replace(/\bblue\b/g, 'blu')
    .replace(/\bblack\b/g, 'blek')
    .replace(/\bgood\b/g, 'gud')
    .replace(/\bgirl\b/g, 'girl')
    .replace(/\bone\b/g, 'uan')
    .replace(/\blight\b/g, 'lait')
    .replace(/\bwhite\b/g, 'uait')
    .replace(/ph/g, 'f')
    .replace(/ch/g, 'x')
    .replace(/sh/g, 'x')
    .replace(/qu/g, 'k')
    .replace(/ck/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/g([ei])/g, 'j$1')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/z/g, 's')
    .replace(/h/g, '')
    .replace(/([a-z])\1+/g, '$1');
  return s.replace(/\s+/g, ' ').trim();
}

export function extractPerfumeCandidatePhrase(rawInput: string): string {
  let text = normalizePerfumeText(rawInput);

  for (const pattern of TRAILING_NOISE_PATTERNS) {
    text = text.replace(pattern, '').trim();
  }

  // Strip filler prefixes iteratively (up to 2 passes)
  for (let pass = 0; pass < 2; pass++) {
    for (const prefix of FILLER_PREFIXES) {
      if (text === prefix) {
        return '';
      }
      if (text.startsWith(`${prefix} `)) {
        text = text.slice(prefix.length).trim();
        break;
      }
    }
  }

  return text;
}

/**
 * Optimal String Alignment / Damerau-Levenshtein distance:
 * treats single-character substitution, insertion, deletion, AND adjacent transposition
 * ("chnel" <-> "chanel", "malbce" <-> "malbec") as distance 1.
 */
// Busca de nomes mais leve (10/12): mesma conta de sempre, mas reaproveitando 3 linhas da tabela em vez de
// montar uma tabela nova a cada par de palavras (a conta só olha a linha atual e as 2 de cima).
let dlPrev2 = new Int32Array(64);
let dlPrev = new Int32Array(64);
let dlCurr = new Int32Array(64);
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  if (dlCurr.length < n + 1) {
    dlPrev2 = new Int32Array(n + 1);
    dlPrev = new Int32Array(n + 1);
    dlCurr = new Int32Array(n + 1);
  }
  let prev2 = dlPrev2;
  let prev = dlPrev;
  let curr = dlCurr;
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ai = a.charCodeAt(i - 1);
    const aiPrev = i > 1 ? a.charCodeAt(i - 2) : -1;
    for (let j = 1; j <= n; j++) {
      const bj = b.charCodeAt(j - 1);
      const cost = ai === bj ? 0 : 1;
      let val = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      if (ins < val) val = ins;
      const sub = prev[j - 1] + cost;
      if (sub < val) val = sub;
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && aiPrev === bj) {
        const tr = prev2[j - 2] + 1;
        if (tr < val) val = tr;
      }
      curr[j] = val;
    }
    const t = prev2;
    prev2 = prev;
    prev = curr;
    curr = t;
  }
  return prev[n];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  const dist = damerauLevenshtein(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

function collapseDoubles(s: string): string {
  return s.replace(/([a-z])\1+/g, '$1');
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(`(?:^|\\s)${escapeRegex(needle)}(?:$|\\s)`).test(haystack);
}

const GENERIC_NON_PERFUME_TERMS = new Set([
  'doce',
  'adocicado',
  'fresco',
  'fresca',
  'frescos',
  'citrico',
  'citrica',
  'floral',
  'flor',
  'flores',
  'amadeirado',
  'madeira',
  'oriental',
  'aromatico',
  'suave',
  'discreto',
  'discreta',
  'leve',
  'marcante',
  'forte',
  'intenso',
  'intensa',
  'moderado',
  'moderada',
  'equilibrado',
  'elegante',
  'limpo',
  'confortavel',
  'dia',
  'noite',
  'trabalho',
  'verao',
  'calor',
  'festa',
  'encontro',
  'presente',
  'masculino',
  'feminino',
  'mulher',
  'homem',
  'mae',
  'pai',
  'esposa',
  'marido',
  'namorado',
  'namorada',
  'amigo',
  'amiga',
  'colega',
  'preco',
  'valor',
  'estoque',
  'fixacao',
  'tamanho',
  'sim',
  'nao',
  'oi',
  'ola',
  'obrigado',
  'obrigada',
]);

// Busca de nomes mais leve (10/12): tudo o que depende só do perfume (nomes sem acento, versão "pelo som",
// palavras, irmãos da mesma linha) é preparado UMA vez e reaproveitado em todas as mensagens.
// As contas e a ordem são as mesmas de antes (teste buscaNomesMesmoResultado.test.ts).
const EXPLICIT_VERSION_KEYWORDS = [
  'elixir', 'parfum', 'profumo', 'edt', 'edp', 'eau de toilette', 'eau de parfum', 'intense', 'intensement', 'blush',
  'rose', 'sexy', 'black', 'gold', 'victory', 'absolu', 'urbe', 'oud', 'blue', 'red', 'blooming', 'bomb', 'dolce',
  'men', 'nyc', 'prata', 'preto', 'rosa', 'vermelho', 'azul', 'dourado', 'tradicional', 'classico',
];

interface PreparedTarget {
  target: string;
  noDoubles: string;
  phonetic: string;
}
interface PreparedPerfume {
  brandNorm: string;
  targets: PreparedTarget[];
  targetTokens: { token: string; phonetic: string }[];
  clueNorms: string[];
  /** Palavras de versão que distinguem este perfume (não são de todos os irmãos e estão no nome/versão/apelido). */
  versionKeywords: string[];
}
const PREPARED_PERFUMES = new Map<KnownReferencePerfume, PreparedPerfume>();

function preparePerfume(perfume: KnownReferencePerfume): PreparedPerfume {
  const cached = PREPARED_PERFUMES.get(perfume);
  if (cached) return cached;
  const brandNorm = normalizePerfumeText(perfume.brand);
  const nameNorm = normalizePerfumeText(perfume.name);
  const versionNorm = perfume.versionLabel ? normalizePerfumeText(perfume.versionLabel) : '';
  const allTargets = [
    nameNorm,
    `${nameNorm} ${brandNorm}`,
    `${brandNorm} ${nameNorm}`,
    ...perfume.aliases.map(normalizePerfumeText),
    ...perfume.phoneticForms.map(normalizePerfumeText),
  ];
  const targetTokens = Array.from(
    new Set(
      [
        ...nameNorm.split(' '),
        ...brandNorm.split(' '),
        ...perfume.aliases.flatMap((a) => normalizePerfumeText(a).split(' ')),
      ].filter((t) => t.length >= 2)
    )
  ).map((token) => ({ token, phonetic: toPortuguesePhonetic(token) }));
  const siblings = KNOWN_PERFUMES.filter((item) => item.lineId === perfume.lineId);
  const isSharedByAllSiblings = (kw: string) =>
    siblings.length >= 2 &&
    siblings.every(
      (sib) =>
        normalizePerfumeText(sib.name).includes(kw) ||
        normalizePerfumeText(sib.versionLabel ?? '').includes(kw)
    );
  const versionKeywords = EXPLICIT_VERSION_KEYWORDS.filter(
    (kw) =>
      !isSharedByAllSiblings(kw) &&
      (containsWholePhrase(nameNorm, kw) ||
        containsWholePhrase(versionNorm, kw) ||
        perfume.aliases.some((a) => containsWholePhrase(normalizePerfumeText(a), kw)))
  );
  const prepared: PreparedPerfume = {
    brandNorm,
    targets: allTargets.map((target) => ({ target, noDoubles: collapseDoubles(target), phonetic: toPortuguesePhonetic(target) })),
    targetTokens,
    clueNorms: perfume.packagingClues.map(normalizePerfumeText),
    versionKeywords,
  };
  PREPARED_PERFUMES.set(perfume, prepared);
  return prepared;
}

/**
 * Maior semelhança possível entre dois textos contando só as letras que eles têm em comum ("distância de
 * saco de letras"). Cada troca, letra a mais, a menos ou invertida muda essa contagem em no máximo 1, então
 * a distância real nunca é menor e a semelhança real nunca passa deste valor.
 */
const bagCounts = new Int32Array(128);
function similarityUpperBound(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  let extraA = 0;
  let extraB = 0;
  let other: Map<number, number> | null = null;
  for (let i = 0; i < a.length; i++) {
    const c = a.charCodeAt(i);
    if (c < 128) bagCounts[c]++;
    else (other ??= new Map()).set(c, (other.get(c) ?? 0) + 1);
  }
  for (let i = 0; i < b.length; i++) {
    const c = b.charCodeAt(i);
    if (c < 128) {
      if (bagCounts[c] > 0) bagCounts[c]--;
      else extraB++;
    } else {
      const n = other?.get(c) ?? 0;
      if (n > 0) other!.set(c, n - 1);
      else extraB++;
    }
  }
  for (let i = 0; i < a.length; i++) {
    const c = a.charCodeAt(i);
    if (c < 128) {
      extraA += bagCounts[c];
      bagCounts[c] = 0;
    }
  }
  if (other) for (const n of other.values()) extraA += n;
  return 1 - Math.max(extraA, extraB) / maxLen;
}

function scoreSinglePerfume(
  queryNorm: string,
  queryPhonetic: string,
  queryNoDoubles: string,
  queryTokens: string[],
  perfume: KnownReferencePerfume,
  queryTokenPhonetics: string[] = queryTokens.map((qt) => toPortuguesePhonetic(qt))
): { score: number; matchedExplicitVersion: boolean; matchedByPackagingOrBrand: boolean } {
  const prepared = preparePerfume(perfume);
  const brandNorm = prepared.brandNorm;

  let bestScore = 0;

  // 1-2. Conferências baratas de todos os nomes primeiro (igual, contido na frase, começo do nome).
  for (const { target, noDoubles } of prepared.targets) {
    if (!target) continue;

    // 1. Exact or collapsed-double exact match
    if (queryNorm === target || queryNoDoubles === noDoubles) {
      bestScore = Math.max(bestScore, 1.0);
      continue;
    }

    // 2. Whole-phrase containment for multi-char targets (prevents "eros" inside "poderoso" or "luna" inside "blumenau")
    if (target.length >= 4 && containsWholePhrase(queryNorm, target)) {
      const ratio = target.length / Math.max(queryNorm.length, target.length);
      bestScore = Math.max(bestScore, 0.88 + 0.1 * ratio);
    }
    // Prefix match only for sufficiently specific queries (>= 5 chars and >= 55% of target)
    if (queryNorm.length >= 5 && target.startsWith(queryNorm)) {
      const ratio = queryNorm.length / target.length;
      if (ratio >= 0.55) {
        bestScore = Math.max(bestScore, 0.78 + 0.14 * ratio);
      }
    }
  }

  // 5. Token-level fuzzy coverage (helps when visitor writes partial words or mixes brand + misspelled name)
  if (queryTokens.length > 0) {
    let tokenHits = 0;
    queryTokens.forEach((qt, index) => {
      let bestTokenSim = 0;
      const qtPhon = queryTokenPhonetics[index];
      for (const { token: tt, phonetic: ttPhon } of prepared.targetTokens) {
        if (tt === qt || (qt.length >= 4 && tt.startsWith(qt))) {
          bestTokenSim = 1;
          break;
        }
        // Abaixo de 0,75 a palavra não conta; e só interessa se superar a melhor até aqui.
        const floor = Math.max(bestTokenSim, 0.75);
        const rawBound = similarityUpperBound(qt, tt);
        const phonBound = similarityUpperBound(qtPhon, ttPhon) * 0.95;
        if (rawBound < floor && phonBound < floor) continue;
        const sim = Math.max(
          rawBound >= floor ? stringSimilarity(qt, tt) : 0,
          phonBound >= floor ? stringSimilarity(qtPhon, ttPhon) * 0.95 : 0
        );
        if (sim > bestTokenSim) bestTokenSim = sim;
      }
      if (bestTokenSim >= 0.75) {
        tokenHits += bestTokenSim;
      }
    });
    const coverage = tokenHits / queryTokens.length;
    if (queryTokens.length >= 2 && coverage >= 0.75) {
      bestScore = Math.max(bestScore, 0.72 + 0.2 * coverage);
    }
  }

  // 6. Packaging & brand clues (e.g. "frasco de sapatinho", "barrinha de ouro", "gota dourada da dior")
  let matchedByPackagingOrBrand = false;
  let clueBoost = 0;
  for (const clueNorm of prepared.clueNorms) {
    if (clueNorm.length >= 4 && queryNorm.includes(clueNorm)) {
      clueBoost = Math.max(clueBoost, 0.86);
      matchedByPackagingOrBrand = true;
    }
  }
  if (brandNorm.length >= 4 && queryNorm.includes(brandNorm)) {
    if (clueBoost > 0) {
      clueBoost = Math.min(0.96, clueBoost + 0.1);
    } else if (queryTokens.length <= 2) {
      // Visitor only typed brand name (e.g., "da Dior", "da Natura", "O Boticário")
      clueBoost = 0.68;
      matchedByPackagingOrBrand = true;
    }
  }
  bestScore = Math.max(bestScore, clueBoost);

  // 3-4. Semelhança letra a letra e "pelo som" por último: com o melhor resultado já alto, quase todas
  // as contas pesadas são puladas (só interessam se puderem superá-lo). Resultado final = o maior valor,
  // em qualquer ordem, igual a antes.
  for (const { target, noDoubles, phonetic } of prepared.targets) {
    if (!target) continue;
    if (queryNorm === target || queryNoDoubles === noDoubles) continue;

    const rawSim = similarityUpperBound(queryNorm, target) > bestScore ? stringSimilarity(queryNorm, target) : 0;
    const noDoubleSim = similarityUpperBound(queryNoDoubles, noDoubles) * 0.99 > bestScore ? stringSimilarity(queryNoDoubles, noDoubles) : 0;
    const phonSim = similarityUpperBound(queryPhonetic, phonetic) * 0.96 > bestScore ? stringSimilarity(queryPhonetic, phonetic) : 0;

    const combined = Math.max(rawSim, noDoubleSim * 0.99, phonSim * 0.96);
    if (combined > bestScore) {
      bestScore = combined;
    }
  }

  // Check if visitor explicitly mentioned a distinguishing version token
  // (a token is distinguishing only if it does NOT appear in every sibling of the same line)
  const matchedExplicitVersion = prepared.versionKeywords.some((kw) => containsWholePhrase(queryNorm, kw));

  return { score: bestScore, matchedExplicitVersion, matchedByPackagingOrBrand };
}

export function getSiblingVersions(perfume: KnownReferencePerfume): KnownReferencePerfume[] {
  return KNOWN_PERFUMES.filter(
    (item) => item.lineId === perfume.lineId && item.id !== perfume.id
  );
}

export function formatPerfumeDisplay(perfume: KnownReferencePerfume): string {
  const prep = perfume.brand === 'O Boticário' ? 'de' : 'da';
  return `${perfume.name}, ${prep} ${perfume.brand}`;
}

export function matchPerfumeQuery(rawInput: string): PerfumeMatchResult {
  const phrase = extractPerfumeCandidatePhrase(rawInput);
  const queryNorm = phrase || normalizePerfumeText(rawInput);
  if (!queryNorm || queryNorm.length < 2) {
    return { status: 'unknown' };
  }

  const queryPhonetic = toPortuguesePhonetic(queryNorm);
  const queryNoDoubles = collapseDoubles(queryNorm);
  const queryTokens = queryNorm
    .split(' ')
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  // If the query consists strictly of generic chat/olfactory terms (no brand/perfume cue), do not guess
  if (queryTokens.length === 0 && queryNorm.length < 3) {
    return { status: 'unknown' };
  }
  if (
    queryTokens.length > 0 &&
    queryTokens.every((t) => GENERIC_NON_PERFUME_TERMS.has(t))
  ) {
    return { status: 'unknown' };
  }

  const queryTokenPhonetics = queryTokens.map((qt) => toPortuguesePhonetic(qt));
  const scored = KNOWN_PERFUMES.map((perfume) => {
    const res = scoreSinglePerfume(
      queryNorm,
      queryPhonetic,
      queryNoDoubles,
      queryTokens,
      perfume,
      queryTokenPhonetics
    );
    return { perfume, ...res };
  }).sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.02) return b.score - a.score;
    // Slight preference for explicit version match or flagship on tie
    if (b.matchedExplicitVersion !== a.matchedExplicitVersion) {
      return Number(b.matchedExplicitVersion) - Number(a.matchedExplicitVersion);
    }
    return Number(Boolean(b.perfume.isFlagship)) - Number(Boolean(a.perfume.isFlagship));
  });

  const top = scored[0];
  if (!top || top.score < 0.66) {
    return { status: 'unknown' };
  }

  // Case 1: Visitor mentioned only a brand or generic packaging clue matching multiple perfumes
  const brandMatches = scored.filter(
    (s) => s.matchedByPackagingOrBrand && s.score >= 0.66 && s.score >= top.score - 0.05
  );
  if (brandMatches.length >= 2 && top.score < 0.85) {
    return {
      status: 'multiple_choices',
      candidates: brandMatches.slice(0, 4).map((m) => m.perfume),
      reason: 'brand_or_clue',
    };
  }

  // Case 2: Multiple versions of the same line when visitor did NOT specify the version
  const sameLineSiblings = KNOWN_PERFUMES.filter(
    (p) => p.lineId === top.perfume.lineId
  );
  if (
    sameLineSiblings.length >= 2 &&
    top.perfume.requiresVersionDisambiguationOnLine &&
    !top.matchedExplicitVersion
  ) {
    return {
      status: 'multiple_choices',
      candidates: sameLineSiblings.slice(0, 4),
      reason: 'versions',
    };
  }

  // Case 3: Genuine ambiguity between 2+ distinct fragrance lines with very close scores
  const closeDifferentLines = scored.filter(
    (s) =>
      s.perfume.lineId !== top.perfume.lineId &&
      s.score >= 0.72 &&
      top.score - s.score <= 0.07
  );
  if (closeDifferentLines.length >= 1 && top.score < 0.94) {
    const uniqueByLine: KnownReferencePerfume[] = [top.perfume];
    for (const item of closeDifferentLines) {
      if (!uniqueByLine.some((u) => u.lineId === item.perfume.lineId)) {
        uniqueByLine.push(item.perfume);
      }
      if (uniqueByLine.length >= 3) break;
    }
    return {
      status: 'multiple_choices',
      candidates: uniqueByLine,
      reason: 'similar_names',
    };
  }

  // Case 4: Single clear probable match -> ask naturally for confirmation!
  return {
    status: 'single_confirm',
    candidate: top.perfume,
    siblingVersions: getSiblingVersions(top.perfume),
    confidence: top.score,
  };
}
