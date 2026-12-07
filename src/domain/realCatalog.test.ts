import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONSULTANT_WHATSAPP_MESSAGE,
  OFFICIAL_CATALOG_URL,
  OFFICIAL_STORE_WHATSAPP_NUMBER,
  STORE_MENU_WHATSAPP_MESSAGE,
  buildConsultantWhatsAppHref,
  buildConversationWhatsAppHref,
  buildStoreMenuWhatsAppHref,
  buildWhatsAppHandoffSummary,
  resolveProductCatalogTarget,
} from './catalog';
import { LOCAL_CATALOG_IMAGE_MAPS } from './localCatalogImageMaps';
import {
  assessFixationTechnicalBasis,
  buildProtectedOlfactorySummary,
  buildRealCatalogManifest,
  extractCatalogImageMapsFromHtml,
  findOlfactoryCatalogAlternatives,
  findRealCatalogMatches,
  formatIndividualVolumeAvailability,
  formatVolumePriceLabel,
  formatVolumesSummary,
  parseOlfactoryPyramidFromNotes,
  parsePriceCell,
  parseSheetRowsToCatalog,
  resolveRealPerfumeImageUrl,
  selectRelevantCatalogSubset,
  summarizeCatalogVolumeAvailability,
} from './realCatalog';

const SAMPLE_HEADERS = [
  'Código',
  'Casa da Fragrância',
  'Inspiração',
  'Gênero',
  'Árabe',
  'Família',
  'Notas',
  'Tem 60ml',
  'Tem 100ml',
  'Preco 60ml',
  'Preco 100ml',
  'Novidade',
  'Disponibilidade',
  'Visivel',
];

test('parsePriceCell parses valid prices and returns null without guessing when empty', () => {
  assert.equal(parsePriceCell('92'), 92);
  assert.equal(parsePriceCell('R$ 92,00'), 92);
  assert.equal(parsePriceCell('150,50'), 150.5);
  assert.equal(parsePriceCell(''), null);
  assert.equal(parsePriceCell('   '), null);
  assert.equal(parsePriceCell(null), null);
  assert.equal(formatVolumePriceLabel({ volumeLabel: '60 ml', price: null }), 'Consultar valor');
  assert.equal(formatVolumePriceLabel({ volumeLabel: '60 ml', price: 92 }), 'R$\u00a092,00');
  assert.equal(formatVolumesSummary(null), 'Consultar valor');
});

test('extractCatalogImageMapsFromHtml parses perfumeImageByCode and unisexImageByName safely', () => {
  const html = `
    <script>
      const perfumeImageByCode = {"ABM056":"imagens/masculinos/ABM056_212_Heroes.webp","ABF069":"imagens/femininos/ABF069_212.webp"};
      const unisexImageByName = {"lostcherry":"imagens/unissex/Lost Cherry.webp"};
    </script>
  `;
  const maps = extractCatalogImageMapsFromHtml(html);
  assert.equal(maps.byCode['ABM056'], 'imagens/masculinos/ABM056_212_Heroes.webp');
  assert.equal(maps.unisexByName['lostcherry'], 'imagens/unissex/Lost Cherry.webp');

  const byCodeResolved = resolveRealPerfumeImageUrl(
    'ABM056',
    '212 Heroes For Men',
    'Masculino',
    maps
  );
  assert.equal(byCodeResolved.matchedFromMap, true);
  assert.equal(
    byCodeResolved.url,
    '/site/imagens/masculinos/ABM056_212_Heroes.webp'
  );

  const byUnisexResolved = resolveRealPerfumeImageUrl(
    'ABU999',
    'Lost Cherry',
    'Unissex',
    maps
  );
  assert.equal(byUnisexResolved.matchedFromMap, true);
  assert.equal(
    byUnisexResolved.url,
    '/site/imagens/unissex/Lost%20Cherry.webp'
  );
});

test('validated perfume image overrides resolve from bundled image assets', () => {
  const maps = {
    byCode: {
      ABF009: 'imagens/femininos/ABF009_S#U00ec_Giorgio_Armani.webp',
      ABF048: 'imagens/femininos/ABF048_212_NYC_Carolina_Herrera.webp',
      ABM017: 'imagens/masculinos/ABM017_212_Vip_Black.webp',
      ABM056: 'imagens/masculinos/ABM056_212_Heroes.webp',
    },
    unisexByName: {},
  };
  const cases = [
    ['ABF009', 'Si', 'Feminino', '/site/imagens/femininos/ABF009_Si_Giorgio_Armani.webp'],
    ['ABF048', '212 NYC', 'Feminino', '/site/imagens/femininos/ABF048_212_NYC_Carolina_Herrera.webp'],
    ['ABM017', '212 VIP Black', 'Masculino', '/site/imagens/masculinos/ABM017_212_Vip_Black.webp'],
    ['ABM056', '212 Heroes', 'Masculino', '/site/imagens/masculinos/ABM056_212_Heroes.webp'],
  ] as const;
  for (const [code, inspiration, gender, expectedUrl] of cases) {
    const resolved = resolveRealPerfumeImageUrl(code, inspiration, gender, maps);
    assert.equal(resolved.url, expectedUrl);
    assert.deepEqual(resolved.candidates, [expectedUrl]);
    assert.equal(resolved.matchedFromMap, true);
  }
});

test('local image overrides use one verified path when no official map entry exists', () => {
  const emptyMaps = { byCode: {}, unisexByName: {} };
  const male = resolveRealPerfumeImageUrl('ABM083', 'Althair', 'Masculino', emptyMaps);
  const male2 = resolveRealPerfumeImageUrl('ABM044', 'Angel Men', 'Masculino', emptyMaps);
  assert.equal(male.url, '/site/imagens/masculinos/ABM083_Althair.webp');
  assert.deepEqual(male.candidates, [male.url]);
  assert.equal(male2.url, '/site/imagens/masculinos/ABM044_Angel_Men.webp');
  assert.deepEqual(male2.candidates, [male2.url]);
});

test('ABU011 CK One resolves through the local map copied from the site index', () => {
  const resolved = resolveRealPerfumeImageUrl(
    'ABU011',
    'CK One',
    'Unissex',
    LOCAL_CATALOG_IMAGE_MAPS
  );
  const expected = '/site/imagens/unissex/CK%20One.webp';
  assert.equal(resolved.url, expected);
  assert.deepEqual(resolved.candidates, [expected]);
  assert.equal(resolved.matchedFromMap, true);
});

test('parseOlfactoryPyramidFromNotes extracts explicit top, heart, and base notes without fabricating', () => {
  const pyramid = parseOlfactoryPyramidFromNotes(
    'As notas de topo são: Pera, Cannabis e Gengibre. As notas de coração são: Gerânio e Sálvia. As notas de fundo são: Almíscar e Couro.'
  );
  assert.ok(pyramid);
  assert.deepEqual(pyramid.top, ['Pera', 'Cannabis', 'Gengibre']);
  assert.deepEqual(pyramid.heart, ['Gerânio', 'Sálvia']);
  assert.deepEqual(pyramid.base, ['Almíscar', 'Couro']);
  assert.equal(parseOlfactoryPyramidFromNotes('Acorde amadeirado seco'), null);
});

test('parseSheetRowsToCatalog normalizes gender, hides Visivel=nao, separates unavailable statuses, preserves empty prices as null, and points to general catalog URL', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM056',
      'Carolina Herrera',
      '212 Heroes For Men',
      'mASculino',
      '',
      'Aromático Frutado',
      'As notas de topo são: Pera e Gengibre. As notas de coração são: Sálvia. As notas de fundo são: Couro.',
      'SIM',
      'SIM',
      '92',
      '', // empty 100ml price -> MUST stay null ("Consultar valor")
      'SIM',
      '',
      '',
    ],
    [
      'ABF010',
      'Dior',
      'Miss Dior',
      'feminino',
      '',
      'Floral',
      'As notas de topo são: Peônia.',
      'SIM',
      '',
      '', // empty 60ml price -> MUST stay null ("Consultar valor")
      '',
      '',
      'Em Falta',
      '',
    ],
    [
      'ABU002',
      'Lattafa',
      'Khamrah',
      'unissex',
      'sim',
      'Oriental Especiado',
      'As notas de topo são: Canela.',
      'SIM',
      '',
      '120',
      '',
      '',
      'Em Testes',
      '',
    ],
    [
      'ABM999',
      'Marca Oculta',
      'Perfume Oculto',
      'Masculino',
      '',
      'Amadeirado',
      '',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      'nao',
    ],
  ];

  const maps = {
    byCode: {
      ABM056: 'imagens/masculinos/ABM056_212_Heroes.webp',
    },
    unisexByName: {},
  };

  const snapshot = parseSheetRowsToCatalog(rows, maps);
  assert.equal(snapshot.stats.totalRows, 4);
  assert.equal(snapshot.stats.hiddenCount, 1);
  assert.equal(snapshot.stats.visibleCount, 3);
  assert.equal(snapshot.availableProducts.length, 1);
  assert.equal(snapshot.unavailableProducts.length, 2);
  assert.equal(snapshot.stats.outOfStockCount, 1);
  assert.equal(snapshot.stats.inTestingCount, 1);
  assert.equal(snapshot.stats.emptyPriceVolumeCount, 2);

  const available = snapshot.availableProducts[0];
  assert.equal(available.id, 'ABM056');
  assert.equal(available.isDemo, false);
  assert.equal(available.genderLabel, 'Masculino');
  assert.equal(available.genderProfile, 'masculino');
  assert.equal(available.isNew, true);
  assert.equal(available.fixationInfo, null);
  assert.equal(available.productUrl, OFFICIAL_CATALOG_URL);
  assert.deepEqual(available.volumes, [
    { volumeLabel: '60 ml', price: 92 },
    { volumeLabel: '100 ml', price: null },
  ]);
  assert.equal(formatVolumesSummary(available.volumes), '60 ml: R$\u00a092,00 · 100 ml: Consultar valor');

  // Clicking a real product opens its exact in-app catalog detail route.
  const target = resolveProductCatalogTarget(available, OFFICIAL_CATALOG_URL);
  assert.deepEqual(target, {
    mode: 'external',
    href: `${OFFICIAL_CATALOG_URL.replace(/\/$/, '')}#catalogo-produto/ABM056`,
    productId: 'ABM056',
  });

  // Exact inspirationName is preserved from column "Inspiração"
  assert.equal(available.inspirationName, '212 Heroes For Men');

  // Protected guidance and alt text remain focused on olfactory characteristics
  assert.doesNotMatch(available.consultantGuidance, /212 Heroes|Carolina Herrera/i);
  assert.doesNotMatch(available.imageAlt, /212 Heroes|Carolina Herrera/i);
  const olfactorySummary = buildProtectedOlfactorySummary(available);
  assert.match(olfactorySummary, /aromático frutado/i);
  assert.doesNotMatch(olfactorySummary, /212 Heroes|Carolina Herrera/i);

  // Unavailable items appear ONLY in the unavailable section of the manifest, exposing exact Inspiração column
  const manifest = buildRealCatalogManifest(
    snapshot.availableProducts,
    snapshot.unavailableProducts
  );
  assert.match(manifest, /PERFUMES DISPONÍVEIS NO CATÁLOGO REAL/);
  assert.match(manifest, /ABM056 \| Inspiração: 212 Heroes For Men/);
  assert.match(manifest, /100 ml: Consultar valor/);
  assert.match(manifest, /PERFUMES INDISPONÍVEIS NO MOMENTO/);
  assert.match(manifest, /ABF010 \| Inspiração: Miss Dior \(Dior\) \| Feminino \| Status REAL: Em Falta/);
  assert.match(manifest, /ABU002 \| Inspiração: Khamrah \(Lattafa\) \| Unissex \| Status REAL: Em Testes/);

  // Direct catalog search finds both available and unavailable perfumes so AB can state real status
  const khamrahHits = findRealCatalogMatches('Vocês têm o Khamrah?', snapshot.products);
  assert.equal(khamrahHits[0]?.product.id, 'ABU002');
  assert.equal(khamrahHits[0]?.product.availability, 'Em Testes');
});

test('direct inspiration search respects requested gender and returns masculine Scandal variants', () => {
  const rows = [
    SAMPLE_HEADERS,
    ['ABF901', 'Casa A', 'Scandal', 'Feminino', '', 'Floral', 'Notas florais', 'SIM', '', '92', '', '', '', ''],
    ['ABM901', 'Casa B', 'Scandal Pour Homme', 'Masculino', '', 'Amadeirado', 'Notas amadeiradas', 'SIM', '', '92', '', '', '', ''],
    ['ABM902', 'Casa C', 'Scandal Pour Homme Absolu', 'Masculino', '', 'Oriental', 'Notas orientais', 'SIM', '', '92', '', '', '', ''],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const hits = findRealCatalogMatches('Quero saber sobre Scandal masculino', snapshot.products, 8);
  assert.deepEqual(
    hits.map((hit) => hit.product.id).sort(),
    ['ABM901', 'ABM902']
  );
});

test('direct inspiration lookup tolerates common spelling mistakes and filters by requested gender', () => {
  const rows = [
    SAMPLE_HEADERS,
    ['ABF901', 'Casa A', 'Scandal', 'Feminino', '', 'Floral', 'Notas florais', 'SIM', '', '92', '', '', '', ''],
    ['ABM901', 'Casa B', 'Scandal Pour Homme', 'Masculino', '', 'Amadeirado', 'Notas amadeiradas', 'SIM', '', '92', '', '', '', ''],
    ['ABM902', 'Casa C', 'Scandal Pour Homme Absolu', 'Masculino', '', 'Oriental', 'Notas orientais', 'SIM', '', '92', '', '', '', ''],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const hits = findRealCatalogMatches('Quero saber sobre Scandall masculino', snapshot.products, 8);
  assert.deepEqual(hits.map((hit) => hit.product.id).sort(), ['ABM901', 'ABM902']);
});

test('filtered manifest preserves every source olfactory note and complete unstructured description', () => {
  const completePyramidText =
    'As notas de topo são: Bergamota, Limão e Toranja. As notas de coração são: Sálvia e Lavanda. As notas de fundo são: Cedro e Vetiver. A descrição também informa um acorde seco e mineral.';
  const longUnstructuredNotes =
    'Descrição olfativa detalhada: acorde aromático verde com nuances herbais, frescor cítrico inicial, corpo limpo e fundo amadeirado seco com presença persistente de vetiver e cedro.';
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM901', 'Casa A', 'Referência A', 'Masculino', '', 'Cítrico Amadeirado',
      completePyramidText, 'SIM', '', '92', '', '', '', '',
    ],
    [
      'ABU902', 'Casa B', 'Referência B', 'Unissex', '', 'Aromático',
      longUnstructuredNotes, 'SIM', '', '92', '', '', '', '',
    ],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const manifest = buildRealCatalogManifest(snapshot.availableProducts, [], {
    totalAvailable: 10,
  });

  for (const note of [
    'Bergamota', 'Limão', 'Toranja', 'Sálvia', 'Lavanda', 'Cedro', 'Vetiver',
    'acorde seco e mineral',
  ]) {
    assert.ok(manifest.includes(note), `Filtered manifest omitted olfactory detail: ${note}`);
  }
  assert.ok(manifest.includes(longUnstructuredNotes), 'Filtered manifest truncated unstructured notes');
});

test('parseSheetRowsToCatalog marks inspirationName as null when spreadsheet Inspiração cell is empty', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM777',
      '',
      '', // empty Inspiração column
      'Masculino',
      '',
      'Amadeirado',
      'As notas de topo são: Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  assert.equal(snapshot.availableProducts[0]?.inspirationName, null);
  const manifest = buildRealCatalogManifest(snapshot.availableProducts, []);
  assert.match(manifest, /ABM777 \| Inspiração: \[não cadastrada\]/);
});

test('findOlfactoryCatalogAlternatives ranks available catalog perfumes by olfactory overlap and skips excludedIds', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM010',
      'Casa A',
      'Ref A',
      'Masculino',
      '',
      'Cítrico Aromático',
      'As notas de topo são: Bergamota, Limão e Gengibre. As notas de coração são: Lavanda. As notas de fundo são: Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABM020',
      'Casa B',
      'Ref B',
      'Masculino',
      '',
      'Aromático Fresco',
      'As notas de topo são: Bergamota e Pimenta. As notas de coração são: Sálvia. As notas de fundo são: Ambroxan.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABF030',
      'Casa C',
      'Ref C',
      'Feminino',
      '',
      'Floral Doce',
      'As notas de topo são: Baunilha e Caramelo.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });

  const ranked = findOlfactoryCatalogAlternatives(
    'Quero um masculino cítrico fresco com bergamota e gengibre',
    snapshot.availableProducts,
    [],
    4
  );
  assert.equal(ranked[0]?.product.id, 'ABM010');
  assert.equal(ranked.some((h) => h.product.id === 'ABM020'), true);

  const withoutFirst = findOlfactoryCatalogAlternatives(
    'Quero um masculino cítrico fresco com bergamota',
    snapshot.availableProducts,
    ['ABM010'],
    4
  );
  assert.equal(withoutFirst.some((h) => h.product.id === 'ABM010'), false);
  assert.equal(withoutFirst[0]?.product.id, 'ABM020');
});

test('aquatic and marine requests match secondary accords inside compound families without reclassifying them as citrus', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM068',
      'Giorgio Armani',
      'Acqua di Gio Parfum',
      'Masculino',
      '',
      'Amadeirado Aquático',
      'Acorde Aquático. As notas de topo são: Bergamota. As notas de coração são: Notas Oceânicas. As notas de fundo são: Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABM069',
      'Casa B',
      'Perfume Marinho',
      'Masculino',
      '',
      'Amadeirado',
      'As notas de topo são: Brisa Marinha e Limão. As notas de coração são: Sálvia. As notas de fundo são: Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABM070',
      'Casa C',
      'Perfume Cítrico',
      'Masculino',
      '',
      'Cítrico Aromático',
      'As notas de topo são: Limão e Bergamota.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const aquatic = findOlfactoryCatalogAlternatives(
    'Tem algum perfume masculino com perfil aquático ou marinho?',
    snapshot.availableProducts,
    [],
    5
  );
  assert.ok(aquatic.some((hit) => hit.product.id === 'ABM068'));
  assert.ok(aquatic.some((hit) => hit.product.id === 'ABM069'));
  assert.equal(aquatic.find((hit) => hit.product.id === 'ABM068')?.product.familyLabel, 'Amadeirado Aquático');
  assert.equal(aquatic.find((hit) => hit.product.id === 'ABM068')?.product.family, 'amadeirado');
  assert.equal(aquatic.some((hit) => hit.product.id === 'ABM070'), false);
});

test('buildConsultantWhatsAppHref and buildStoreMenuWhatsAppHref generate direct wa.me links to 5547999321202 with exact messages', () => {
  const consultantHref = buildConsultantWhatsAppHref();
  assert.ok(consultantHref.startsWith(`https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}?text=`));
  assert.equal(OFFICIAL_STORE_WHATSAPP_NUMBER, '5547999321202');
  const consultantParsed = new URL(consultantHref);
  assert.equal(consultantParsed.origin, 'https://wa.me');
  assert.equal(consultantParsed.pathname, '/5547999321202');
  assert.equal(
    consultantParsed.searchParams.get('text'),
    'Olá! Estava conversando com o Consultor AB e gostaria de atendimento.'
  );
  assert.equal(consultantParsed.searchParams.get('text'), CONSULTANT_WHATSAPP_MESSAGE);

  const storeMenuHref = buildStoreMenuWhatsAppHref();
  assert.ok(storeMenuHref.startsWith(`https://wa.me/${OFFICIAL_STORE_WHATSAPP_NUMBER}?text=`));
  const storeMenuParsed = new URL(storeMenuHref);
  assert.equal(storeMenuParsed.origin, 'https://wa.me');
  assert.equal(storeMenuParsed.pathname, '/5547999321202');
  assert.equal(
    storeMenuParsed.searchParams.get('text'),
    'Olá! Gostaria de atendimento da Artesanal Blumenau.'
  );
  assert.equal(storeMenuParsed.searchParams.get('text'), STORE_MENU_WHATSAPP_MESSAGE);
});

test('buildWhatsAppHandoffSummary and buildConversationWhatsAppHref include only customer-provided facts and encode URL properly', () => {
  const summary = buildWhatsAppHandoffSummary(
    {
      genderHint: 'masculino',
      familyLabel: 'Cítrico & Fresco',
      occasionLabel: 'Trabalho',
    },
    [
      { sender: 'ab', text: 'Olá! Sou o AB.' },
      { sender: 'visitor', text: 'Quero um perfume masculino cítrico para trabalho, gostei do ABM060.' },
    ]
  );

  assert.match(summary, /perfil masculino/i);
  assert.match(summary, /Cítrico & Fresco/i);
  assert.match(summary, /ABM060/);
  assert.match(summary, /trabalho/i);
  // Must never invent details not provided
  assert.doesNotMatch(summary, /baunilha|feminino|doce/i);

  const href = buildConversationWhatsAppHref(
    { genderHint: 'masculino', familyLabel: 'Cítrico & Fresco' },
    [{ sender: 'visitor', text: 'Gostei do ABM060 e quero saber do frete.' }]
  );
  const parsed = new URL(href);
  assert.equal(parsed.origin, 'https://wa.me');
  assert.equal(parsed.pathname, '/5547999321202');
  assert.match(parsed.searchParams.get('text') ?? '', /ABM060/);
  assert.match(parsed.searchParams.get('text') ?? '', /frete/);
});

test('selectRelevantCatalogSubset keeps full 195-item catalog intact while selecting compact, accurate subsets for every scenario', () => {
  const rows: unknown[][] = [SAMPLE_HEADERS];

  // Build realistic 195-item sheet (189 available + 6 unavailable)
  const templates = [
    { prefix: 'ABM', gender: 'Masculino', family: 'Cítrico Amadeirado', notes: 'As notas de topo são: Bergamota e Limão. As notas de coração são: Sálvia. As notas de fundo são: Cedro e Vetiver.', arabic: '', price: '92' },
    { prefix: 'ABF', gender: 'Feminino', family: 'Floral Suave', notes: 'As notas de topo são: Peônia e Pera. As notas de coração são: Rosa e Jasmim. As notas de fundo são: Almíscar Branco.', arabic: '', price: '92' },
    { prefix: 'ABM', gender: 'Masculino', family: 'Oriental Especiado', notes: 'As notas de topo são: Canela e Cardamomo. As notas de coração são: Âmbar e Oud. As notas de fundo são: Baunilha e Couro.', arabic: 'SIM', price: '120' },
    { prefix: 'ABF', gender: 'Feminino', family: 'Oriental Gourmand', notes: 'As notas de topo são: Baunilha e Caramelo. As notas de coração são: Flor de Laranjeira. As notas de fundo são: Fava Tonka.', arabic: '', price: '95' },
    { prefix: 'ABU', gender: 'Unissex', family: 'Aromático Fresco', notes: 'As notas de topo são: Lavanda e Hortelã. As notas de coração são: Alecrim. As notas de fundo são: Madeira Clara.', arabic: '', price: '' },
  ];

  for (let i = 1; i <= 185; i += 1) {
    const t = templates[i % templates.length];
    const code = `${t.prefix}${String(100 + i)}`;
    rows.push([
      code,
      `Casa ${i}`,
      `Inspiracao Modelo ${i}`,
      t.gender,
      t.arabic,
      t.family,
      t.notes,
      'SIM',
      'SIM',
      t.price,
      '',
      i % 25 === 0 ? 'SIM' : '',
      '',
      '',
    ]);
  }

  // 4 distinct anchor available products placed at the very end of the 189 list
  rows.push(
    [
      'ABM060',
      'Dolce & Gabbana',
      'Light Blue Pour Homme',
      'Masculino',
      '',
      'Cítrico Aromático',
      'As notas de topo são: Toranja e Bergamota. As notas de coração são: Alecrim. As notas de fundo são: Almíscar e Incenso.',
      'SIM',
      'SIM',
      '92',
      '140',
      '',
      '',
      '',
    ],
    [
      'ABF088',
      'Chloé',
      'Chloé Eau de Parfum',
      'Feminino',
      '',
      'Floral',
      'As notas de topo são: Peônia e Lichia. As notas de coração são: Rosa e Magnólia. As notas de fundo são: Cedro da Virgínia.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABU099',
      'Lattafa',
      'Asad Bourbon',
      'Masculino',
      'SIM',
      'Oriental Amadeirado',
      'As notas de topo são: Pimenta Preta e Baunilha. As notas de coração são: Âmbar e Oud. As notas de fundo são: Madeira Seca.',
      'SIM',
      '',
      '120',
      '',
      'SIM',
      '',
      '',
    ],
    [
      'ABM095',
      'Hermès',
      'Terre d Hermès',
      'Masculino',
      '',
      'Cítrico Amadeirado',
      'As notas de topo são: Laranja e Toranja. As notas de coração são: Pimenta. As notas de fundo são: Vetiver e Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ]
  );

  // 6 unavailable products
  for (let u = 1; u <= 6; u += 1) {
    rows.push([
      `ABX00${u}`,
      `Casa Indisp ${u}`,
      u === 6 ? 'Khamrah Qahwa' : `Indisponivel ${u}`,
      'Unissex',
      u === 6 ? 'SIM' : '',
      'Oriental Especiado',
      'As notas de topo são: Café e Canela.',
      'SIM',
      '',
      '120',
      '',
      '',
      u % 2 === 0 ? 'Em Falta' : 'Em Testes',
      '',
    ]);
  }

  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  assert.equal(snapshot.products.length, 195);
  assert.equal(snapshot.availableProducts.length, 189);
  assert.equal(snapshot.unavailableProducts.length, 6);

  // 1. Direct AB code search finds anchor item at end of 195 list even if previously recommended
  const byCode = selectRelevantCatalogSubset(snapshot, {
    message: 'O ABM060 tem frasco de 100ml?',
    lastRecommendedIds: ['ABM060'],
  });
  assert.equal(byCode.availableProducts[0]?.code, 'ABM060');
  assert.equal(byCode.totalAvailableCount, 189);
  assert.ok(byCode.availableProducts.length <= 16);

  // 2. Direct inspiration search locates both available and unavailable matches
  const byInsp = selectRelevantCatalogSubset(snapshot, {
    message: 'Vocês têm algo inspirado no Terre d Hermès?',
  });
  assert.ok(byInsp.availableProducts.some((p) => p.code === 'ABM095'));

  const byUnavailableInsp = selectRelevantCatalogSubset(snapshot, {
    message: 'Vocês têm o Khamrah Qahwa?',
  });
  assert.equal(byUnavailableInsp.unavailableProducts[0]?.code, 'ABX006');
  assert.equal(
    byUnavailableInsp.availableProducts.some((p) => p.code === 'ABX006'),
    false
  );

  // 3. Olfactory preferences: cítrico amadeirado, floral feminino suave, árabe marcante
  const citricoAmadeirado = selectRelevantCatalogSubset(snapshot, {
    message: 'Quero um perfume cítrico amadeirado',
  });
  assert.equal(citricoAmadeirado.strategy, 'targeted');
  assert.ok(
    citricoAmadeirado.availableProducts
      .slice(0, 6)
      .every((p) => /c[ií]trico|amadeirado/i.test(p.familyLabel))
  );

  const floralSuave = selectRelevantCatalogSubset(snapshot, {
    message: 'Quero um perfume floral feminino suave',
  });
  assert.ok(
    floralSuave.availableProducts
      .slice(0, 6)
      .every((p) => p.genderProfile === 'feminino' && /floral/i.test(p.familyLabel))
  );

  const arabeMarcante = selectRelevantCatalogSubset(snapshot, {
    message: 'Procuro um perfume árabe marcante',
  });
  assert.ok(
    arabeMarcante.availableProducts.slice(0, 6).every((p) => p.isArabic === true)
  );

  // 4. Follow-up "mais sugestões" preserves accumulated profile/history and excludes lastRecommendedIds
  const shown = floralSuave.availableProducts.slice(0, 4).map((p) => p.id);
  const moreOptions = selectRelevantCatalogSubset(snapshot, {
    message: 'Pode me mostrar mais opções?',
    historyVisitorTexts: ['Quero um perfume floral feminino suave'],
    lastRecommendedIds: shown,
    profile: {
      genderHint: 'feminino',
      preferredFamily: 'floral',
      preferredIntensity: 'suave',
    },
  });
  for (const prevId of shown) {
    assert.equal(
      moreOptions.availableProducts.some((p) => p.id === prevId),
      false,
      `Expected previously recommended ${prevId} to be excluded on follow-up`
    );
  }
  assert.ok(
    moreOptions.availableProducts.slice(0, 4).every((p) => p.genderProfile === 'feminino')
  );

  // 5. Absent commercial perfume reference uses referenceOlfactoryText to select real alternatives
  const absentRef = selectRelevantCatalogSubset(snapshot, {
    message: 'Quero algo parecido com Perfume Inexistente XYZ',
    referenceOlfactoryText: 'Cítrico aromático fresco bergamota toranja cedro vetiver masculino',
  });
  assert.equal(absentRef.strategy, 'targeted');
  assert.ok(absentRef.availableProducts.length <= 16);
  assert.ok(
    absentRef.availableProducts
      .slice(0, 4)
      .every((p) => p.genderProfile === 'masculino' || p.genderProfile === 'compartilhavel')
  );

  // 6. Exploratory turn without olfactory cues returns compact balanced slice
  const exploratory = selectRelevantCatalogSubset(snapshot, {
    message: 'Olá, boa tarde!',
  });
  assert.equal(exploratory.strategy, 'exploratory');
  assert.equal(exploratory.availableProducts.length, 12);
  assert.equal(exploratory.unavailableProducts.length, 6);

  // 7. Original backend snapshot remains 100% untouched (still 195 products)
  assert.equal(snapshot.products.length, 195);
  assert.equal(snapshot.availableProducts.length, 189);
  assert.equal(snapshot.unavailableProducts.length, 6);
});

test('Improvement 1: individual volume availability distinguishes 60ml-only, 60ml+100ml, 100ml-only, empty prices, and boosts 100ml items on size queries', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM039',
      'Dior',
      'Sauvage',
      'Masculino',
      '',
      'Aromático Fougère',
      'As notas de topo são: Bergamota. As notas de coração são: Lavanda. As notas de fundo são: Ambroxan.',
      'SIM',
      'SIM',
      '92',
      '150',
      '',
      '',
      '',
    ],
    [
      'ABM060',
      'Giorgio Armani',
      'Acqua di Giò',
      'Masculino',
      '',
      'Aromático Aquático',
      'As notas de topo são: Lima e Limão. As notas de coração são: Notas Oceânicas. As notas de fundo são: Cedro e Almíscar.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABU100',
      'Maison Teste',
      'Apenas Cem',
      'Unissex',
      '',
      'Amadeirado',
      'As notas de topo são: Cedro. As notas de coração são: Vetiver. As notas de fundo são: Âmbar.',
      '',
      'SIM',
      '',
      '150',
      '',
      '',
      '',
    ],
    [
      'ABF200',
      'Casa Sem Volume',
      'Sem Volume Confirmado',
      'Feminino',
      '',
      'Floral',
      'As notas de topo são: Rosa. As notas de coração são: Jasmim. As notas de fundo são: Baunilha.',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const both = snapshot.availableProducts.find((p) => p.code === 'ABM039')!;
  const only60 = snapshot.availableProducts.find((p) => p.code === 'ABM060')!;
  const only100 = snapshot.availableProducts.find((p) => p.code === 'ABU100')!;
  const none = snapshot.availableProducts.find((p) => p.code === 'ABF200')!;

  assert.equal(
    formatIndividualVolumeAvailability(both.volumes),
    '60 ml: R$\u00a092,00 · 100 ml: R$\u00a0150,00'
  );
  assert.equal(formatIndividualVolumeAvailability(only60.volumes), 'só 60 ml: R$\u00a092,00');
  assert.equal(formatIndividualVolumeAvailability(only100.volumes), 'só 100 ml: R$\u00a0150,00');
  assert.equal(formatIndividualVolumeAvailability(none.volumes), 'Consultar valor');

  const volSummary = summarizeCatalogVolumeAvailability(snapshot.availableProducts);
  assert.equal(volSummary.only60Count, 1);
  assert.equal(volSummary.both60And100Count, 1);
  assert.equal(volSummary.only100Count, 1);
  assert.equal(volSummary.unconfirmedCount, 1);
  assert.deepEqual(volSummary.sampleWith100mlCodes, ['ABM039', 'ABU100']);
  assert.match(volSummary.summaryLine, /1 só 60 ml/);
  assert.match(volSummary.summaryLine, /1 em 60 ml e 100 ml/);
  assert.match(volSummary.summaryLine, /1 só 100 ml/);

  // When a large catalog is filtered for a general 100ml question, real 100ml items are guaranteed in the subset
  const paddedRows = [
    SAMPLE_HEADERS,
    ...Array.from({ length: 30 }, (_, idx) => [
      `ABM${String(300 + idx)}`,
      'Casa',
      `Somente Sessenta ${idx}`,
      'Masculino',
      '',
      'Cítrico',
      'As notas de topo são: Limão. As notas de coração são: Néroli. As notas de fundo são: Cedro.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ]),
    rows[1], // ABM039 with 60ml + 100ml
    rows[3], // ABU100 with 100ml only
  ];
  const paddedSnapshot = parseSheetRowsToCatalog(paddedRows, { byCode: {}, unisexByName: {} });
  const sizeSubset = selectRelevantCatalogSubset(paddedSnapshot, {
    message: 'Vocês só têm perfumes de 60 ml ou também têm de 100 ml?',
  });
  assert.ok(sizeSubset.availableProducts.some((p) => p.code === 'ABM039'));
  assert.ok(sizeSubset.availableProducts.some((p) => p.code === 'ABU100'));
  assert.match(sizeSubset.catalogVolumeSummary ?? '', /em 60 ml e 100 ml/);
});

test('Improvement 3: assessFixationTechnicalBasis separates detailed notes from generic/missing notes without guessing from family alone', () => {
  const rows = [
    SAMPLE_HEADERS,
    [
      'ABM039',
      'Dior',
      'Sauvage',
      'Masculino',
      '',
      'Aromático Fougère',
      'As notas de topo são: Bergamota da Calábria e Pimenta. As notas de coração são: Pimenta de Szechuan e Lavanda. As notas de fundo são: Ambroxan e Cedro.',
      'SIM',
      'SIM',
      '92',
      '150',
      '',
      '',
      '',
    ],
    [
      'ABF065',
      'Mugler',
      'Alien',
      'Feminino',
      '',
      'Oriental Amadeirado',
      // 07/12: o singular ("A nota de topo é:") agora é separado em topo/coração/fundo. Para manter esta
      // verificação (notas escritas, mas sem a separação), o exemplo passou a ser uma lista corrida.
      'Contém Jasmim Sambac, Cashmeran e Âmbar.',
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABM068',
      'Bvlgari',
      'Aqva Pour Homme',
      'Masculino',
      '',
      'Amadeirado Aquático',
      'Amadeirado Aquático', // Only repeats the family name -> insufficient basis
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
    [
      'ABF999',
      'Sem Notas',
      'Perfume Sem Notas',
      'Feminino',
      '',
      'Floral',
      '', // Empty notes -> insufficient basis
      'SIM',
      '',
      '92',
      '',
      '',
      '',
      '',
    ],
  ];

  const snapshot = parseSheetRowsToCatalog(rows, { byCode: {}, unisexByName: {} });
  const richPyramid = assessFixationTechnicalBasis(
    snapshot.availableProducts.find((p) => p.code === 'ABM039')!
  );
  const explicitText = assessFixationTechnicalBasis(
    snapshot.availableProducts.find((p) => p.code === 'ABF065')!
  );
  const genericOnly = assessFixationTechnicalBasis(
    snapshot.availableProducts.find((p) => p.code === 'ABM068')!
  );
  const emptyNotes = assessFixationTechnicalBasis(
    snapshot.availableProducts.find((p) => p.code === 'ABF999')!
  );

  assert.equal(richPyramid.hasSufficientBasis, true);
  assert.equal(richPyramid.reason, 'structured_pyramid');
  assert.equal(explicitText.hasSufficientBasis, true);
  assert.equal(explicitText.reason, 'explicit_notes_text');
  assert.equal(genericOnly.hasSufficientBasis, false);
  assert.equal(genericOnly.reason, 'insufficient_notes');
  assert.equal(emptyNotes.hasSufficientBasis, false);
  assert.equal(emptyNotes.reason, 'insufficient_notes');
});

// ---------------------------------------------------------------------------
// Imagem de perfume novo: busca na PRÓPRIA pasta do consultor (/site/imagens/...),
// sem depender do catálogo que está online. Mesma busca da página do catálogo
// do consultor (public/site/index.html, Alterações 24 e 25).
// ---------------------------------------------------------------------------
const PASTA = '/site/imagens/';
const ARQUIVOS_NA_PASTA = new Set([
  `${PASTA}masculinos/Himalaya.webp`,
  `${PASTA}unissex/Angels%20Share.webp`,
  `${PASTA}unissex/Wild_Vetiver.webp`,
  `${PASTA}masculinos/ABM200.jpg`,
  `${PASTA}femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp`,
  `${PASTA}masculinos/ABM917_Bleu_de_Chanel.webp`,
  `${PASTA}unissex/CK%20One.webp`,
]);
const semMapa = { byCode: {}, unisexByName: {} };
function primeiraQueExiste(candidates: string[]): string | undefined {
  return candidates.find((url) => ARQUIVOS_NA_PASTA.has(url));
}

test('perfume novo: acha a imagem na pasta do próprio consultor pelo nome da planilha', () => {
  const casos: Array<[string, string, string, string]> = [
    ['ABM900', 'HIMALAYA', 'Masculino', `${PASTA}masculinos/Himalaya.webp`],
    ['ABU900', 'Himalaya', 'Unissex', `${PASTA}masculinos/Himalaya.webp`], // pasta diferente do gênero
    ['ABU901', "ANGEL'S SHARE", 'Unissex', `${PASTA}unissex/Angels%20Share.webp`], // apóstrofo
    ['ABU903', 'WILD VETIVER', 'Unissex', `${PASTA}unissex/Wild_Vetiver.webp`],
    ['ABM901', 'Wild Vetiver', 'Masculino', `${PASTA}unissex/Wild_Vetiver.webp`],
    ['ABM200', 'Qualquer Nome', 'Masculino', `${PASTA}masculinos/ABM200.jpg`], // só o código, em .jpg
    ['ABM917', 'Bleu de Chanel', 'Masculino', `${PASTA}masculinos/ABM917_Bleu_de_Chanel.webp`], // maiúsculas misturadas
    ['ABU950', 'CK One', 'Unissex', `${PASTA}unissex/CK%20One.webp`], // sigla em maiúsculas
  ];
  for (const [code, inspiration, gender, expected] of casos) {
    const resolved = resolveRealPerfumeImageUrl(code, inspiration, gender, semMapa);
    assert.equal(primeiraQueExiste(resolved.candidates), expected, `${code} ${inspiration}`);
  }
});

test('imagens nunca dependem do catálogo que está online: todo endereço é da pasta do próprio consultor', () => {
  const maps = { byCode: { ABM060: 'imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp' }, unisexByName: {} };
  const exemplos = [
    resolveRealPerfumeImageUrl('ABM900', 'Perfume Novo', 'Masculino', semMapa),
    resolveRealPerfumeImageUrl('ABF300', 'Outro', 'Feminino', semMapa, undefined, 'femininos/ABF300_X.webp'),
    resolveRealPerfumeImageUrl('ABM060', 'Light Blue', 'Masculino', maps, undefined, 'masculinos/Nova_Foto.webp'),
  ];
  for (const resolved of exemplos) {
    assert.ok(resolved.candidates.length > 0);
    for (const url of resolved.candidates) {
      assert.ok(url.startsWith(PASTA), url);
      assert.doesNotMatch(url, /artesanalblumenau\.workers\.dev|^https?:/);
    }
  }
});

test('coluna "Imagem" da planilha (opcional): usa exatamente o arquivo informado, em primeiro lugar', () => {
  const comPasta = resolveRealPerfumeImageUrl('ABF300', 'Outro Nome', 'Feminino', semMapa, undefined, 'femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp');
  assert.equal(comPasta.url, `${PASTA}femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp`);
  const semPasta = resolveRealPerfumeImageUrl('ABF300', 'Outro Nome', 'Feminino', semMapa, undefined, 'ABF300_Nome_Bem_Diferente_Da_Planilha.webp');
  assert.equal(semPasta.url, `${PASTA}femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp`);
  const comImagens = resolveRealPerfumeImageUrl('ABF300', 'Outro Nome', 'Feminino', semMapa, undefined, 'imagens/femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp');
  assert.equal(comImagens.url, `${PASTA}femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp`);
});

test('coluna "Imagem" preenchida em perfume antigo: tenta a da coluna e, se falhar, a imagem de sempre', () => {
  const maps = { byCode: { ABM060: 'imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp' }, unisexByName: {} };
  const resolved = resolveRealPerfumeImageUrl('ABM060', 'Light Blue', 'Masculino', maps, undefined, 'masculinos/Nova_Foto.webp');
  assert.equal(resolved.candidates[0], `${PASTA}masculinos/Nova_Foto.webp`);
  assert.ok(resolved.candidates.includes('/site/imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp'));
});

test('perfume antigo sem coluna "Imagem": continua com a imagem de sempre, uma só, do próprio site', () => {
  const maps = { byCode: { ABM060: 'imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp' }, unisexByName: {} };
  const resolved = resolveRealPerfumeImageUrl('ABM060', 'Light Blue', 'Masculino', maps);
  assert.deepEqual(resolved.candidates, ['/site/imagens/masculinos/ABM060_Light_Blue_Pour_Homme.webp']);
});

test('planilha com coluna "Imagem" no final: o valor chega até o card do perfume', () => {
  const rows = [
    ['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Árabe', 'Família', 'Notas', 'Tem 60ml', 'Tem 100ml', 'Preco 60ml', 'Preco 100ml', 'Novidade', 'Disponibilidade', 'Visivel', 'Imagem'],
    ['ABF300', 'Casa', 'Outro Nome', 'Feminino', '', 'Floral', 'As notas de topo são: Rosa.', 'SIM', '', '92', '', '', '', '', 'femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp'],
  ];
  const snapshot = parseSheetRowsToCatalog(rows, semMapa);
  assert.equal(snapshot.availableProducts[0].image, `${PASTA}femininos/ABF300_Nome_Bem_Diferente_Da_Planilha.webp`);
});
