// VELAS — código DENTRO da planilha VELAS (conta da Artesanal), Extensões → Apps Script (28/12/2026; 3ª versão: aviso da cor da lata; 2ª versão: descrição, notas, tempo de queima e aba Textos).
// Planilha separada da PEFUMES (escolha do Luciano). Só entrega a lista de velas ao site; nada aqui mexe nos perfumes.
// 1ª vez: colar tudo, salvar, escolher "prepararVelas" e Executar. Depois Implantar → Nova implantação → App da Web.
// Mudou o código: Implantar → Gerenciar implantações → lápis → Nova versão (nunca "Nova implantação", que muda o endereço).
const ABA_VELAS = 'Velas';
const LINHA_TITULOS = 4;
const TITULOS = ['Código', 'Aroma', 'Tamanho', 'Embalagem', 'Valor', 'Situação', 'Aviso', 'Descrição', 'Topo', 'Corpo', 'Fundo', 'Tempo de queima'];
const ABA_TEXTOS = 'Textos';
const LIGA = ['ATIVADO', 'DESATIVADO'];
const TAMANHOS = ['90 g', '140 g', '180 g'];
const EMBALAGENS = ['Lata', 'Lata colorida', 'Vidro'];
const LINHAS_COM_CAIXA = 200;

// Catálogo do Canva (28/12/2026). O código é o nome da foto no site: ABV001 → imagens/velas/ABV001.webp
const VELAS_DO_CATALOGO = [
  ['90 g', 'Lata', 49.9, ['Ameixa e Flor de Cerejeira', 'Ameixa Negra', 'Island Frutal', 'Algodão', 'Lichia', 'Bergamota', 'Côco e Pera', 'Alecrim Le Lis', 'Lavanda',
    'Rosa de Marrocos', 'Palo Santo', 'Tobacco Vanille', 'Canela & Patchouly', 'Lovely Candle', 'Cerejeira', 'Capim Limão', 'Maçã e Romã', 'Maçã e Canela']],
  ['180 g', 'Vidro', 65, ['Romântica', 'Coconut Limonade', 'Blue Ocean', 'Cereja e Avelã', 'Vanilla']],
  ['140 g', 'Lata colorida', 55, ['Cereja e Avelã', 'Canela', 'Maçã e Canela', 'Vanilla Daslu']],
];

const QUEIMA = { '90 g': 'cerca de 10 horas', '140 g': 'cerca de 26 horas', '180 g': 'cerca de 36 horas' };
// Descrição, topo, corpo e fundo (textos do Luciano, 28/12/2026, sem promessa de saúde: decisão dele).
const CEREJA_E_AVELA = ['Frutal e floral, perfuma com delicadeza e sofisticação. A leveza da avelã combina com o quarto e com momentos de descanso.', 'Cereja e Frutas', 'Flor de Cerejeira e Jasmim', 'Fava Tonka e Almíscar'];
const MACA_E_CANELA = ['O frutal da maçã com o quente da canela. Envolvente e romântica, cria um clima agradável e traz boas lembranças.', 'Maçã, Mandarina, Grapefruit e Canela', 'Noz-Moscada, Cardamomo, Flor de Macieira, Lírio-do-Vale e Hibisco', 'Cedro Vermelho, Âmbar, Sândalo e Patchouli'];
const DETALHES = {
  ABV001: ['Suave, cremosa e adocicada, com um toque cítrico. Uma leveza envolvente, que traz aconchego e não enjoa.', '', '', ''],
  ABV002: ['Aroma marcante, que também refresca o ambiente.', 'Ameixa, Flor de Ameixa e Pimenta Branca', 'Ameixa, Frutas Vermelhas, Peônia, Jasmim Sambac e Lótus', 'Baunilha de Madagascar, Violeta Branca, Almíscar, Cedro e Heliotrópio'],
  ABV003: ['Fresca, adocicada e reconfortante, com cheirinho de frutas.', 'Maçã, Banana e Pêssego', 'Rosa, Violeta, Jasmim e Framboesa', ''],
  ABV004: ['Floral e adocicada, com cheirinho de conforto e aconchego.', 'Florais e Cítricas', 'Lavanda, Baunilha e Lírio-do-Vale', 'Almíscar, Sândalo, Âmbar e Amadeiradas'],
  ABV005: ['Marcante e suave ao mesmo tempo. Leve e fresca, dá sensação de limpeza e elegância.', 'Lichia, Maçã e Bergamota', 'Violeta e Framboesa', 'Musk e Baunilha'],
  ABV006: ['Refrescante como uma bergamota madura e doce. Deixa o ambiente alegre e aconchegante.', 'Bergamota Doce', 'Laranja', 'Neroli'],
  ABV007: ['A delicadeza da pera com o cremoso do coco, num aroma suave e alegre.', 'Coco e Pera', 'Pêssego', 'Musk e Fava Tonka'],
  ABV008: ['Herbal e cítrica, com notas de perfume. Deixa o ambiente agradável e traz leveza com um toque de elegância.', 'Limão, Alecrim, Lavanda e Eucalipto', 'Jasmim, Sândalo e Lírio-do-Vale', 'Ambergris e Madeiras de Pinho'],
  ABV009: ['Floral e fresca, atemporal e versátil. Traz tranquilidade e um toque sofisticado para qualquer ambiente, e também é um ótimo presente.', 'Bergamota e Laranja', 'Lavanda, Gerânio e Cedro', 'Fava Tonka, Musk e Musgo de Carvalho'],
  ABV010: ['Floral e romântica, com o perfume das rosas do Marrocos.', 'Pera, Maçã, Limão, Ameixa e Framboesa', 'Íris, Jasmim, Gerânio e Rosa do Marrocos', 'Musk e Ambergris'],
  ABV011: ['O perfume da madeira de palo santo, uma das mais perfumadas do mundo, para um ambiente acolhedor.', 'Bergamota e Cânfora', 'Jasmim e Cedro', 'Vetiver'],
  ABV012: ['Quente e intensa: flor de tabaco, baunilha e especiarias.', 'Ylang-Ylang e Tomilho', 'Chocolate e Sândalo', 'Folhas de Tabaco e Patchouli'],
  ABV013: ['Quente e envolvente, um oriental amadeirado cheio de personalidade.', 'Canela e Bergamota', 'Jasmim e Cravo', 'Baunilha do Taiti, Patchouli e Sândalo'],
  ABV014: ['Frutada e doce, com notas de caramelo. Jovem e alegre, com um toque de sedução.', 'Morango e Frutas Vermelhas', 'Caramelo e Violeta', ''],
  ABV015: ['Floral e frutada, com um leve toque amadeirado. Um clima de harmonia para a casa.', 'Pera, Maçã, Melão e Morango', 'Rosa, Cassis, Ameixa, Jasmim, Violeta e Lírio-do-Vale', 'Musk, Sândalo e Baunilha'],
  ABV016: ['Fresca e cítrica, com clima de dia ensolarado e alegre.', 'Citral e Bergamota', 'Cidreira e Limão', 'Musk'],
  ABV017: ['Uma misturinha especial de maçã e romã, que deixa o ambiente cheiroso e aconchegante.', 'Frutas Vermelhas e Pêssego', 'Rosas', 'Almíscar e Baunilha'],
  ABV018: MACA_E_CANELA,
  ABV019: ['Floral fresca, com notas suaves, para um clima de romance.', 'Rosas e Gerânio', 'Bamboo', ''],
  ABV020: ['Coco com o frescor do limão. Uma combinação deliciosa e inesquecível.', 'Limão-Siciliano e Coco', 'Pêssego e Peônia', 'Baunilha'],
  ABV021: ['Marinha, fresca e envolvente, com um toque floral e frutado. Lembra o oceano e dá sensação de limpeza e aconchego.', 'Pera, Maçã, Limão e Laranja', 'Violeta, Jasmim, Lavanda e Lírio-do-Vale', 'Musk, Cedro, Âmbar e Madeira Aveludada'],
  ABV022: CEREJA_E_AVELA,
  ABV023: ['Baunilha tradicional, doce e envolvente.', 'Framboesa', 'Jasmim e Caramelo', 'Musk e Baunilha'],
  ABV024: CEREJA_E_AVELA,
  ABV025: ['Quente e marcante, combina com a casa e com ambientes comerciais.', 'Canela', 'Cravo e Folhas de Canela', 'Musk'],
  ABV026: MACA_E_CANELA,
  ABV027: ['Baunilha sofisticada, com um toque de nostalgia.', 'Lavanda e Bergamota', 'Rosas e Lírio-do-Vale', 'Musk e Fava de Baunilha'],
};
// Iguais em todas as velas. No "Como usar", cada linha é um item.
const TEXTOS_DAS_VELAS = [
  ['Sobre as velas', 'sobre', 'Velas feitas artesanalmente, uma a uma, com cera de coco e materiais ecológicos, da produção à embalagem.'],
  ['Composição', 'composicao', 'cera de coco 100% vegetal, essência livre de ftalatos e pavio de algodão'],
  ['Como usar', 'uso', [
    'No primeiro uso, deixe acesa por pelo menos 2 horas, até a cera derreter de borda a borda. Isso evita o "túnel" e ajuda a vela a queimar por igual.',
    'O perfume começa a aparecer depois de 20 a 30 minutos.',
    'Antes de acender de novo, apare o pavio.',
    'Não deixe acesa por mais de 3 horas seguidas, nem sem alguém por perto.',
    'Mantenha longe de crianças, animais de estimação e objetos inflamáveis.',
    'Não toque na cera nem no recipiente enquanto estiver acesa.',
    'Guarde longe do sol: a cera pode mudar de cor.',
    'Use em superfície plana. Se quiser, coloque a tampa embaixo, como base, para proteger do calor.',
  ].join('\n')],
  ['Aviso da cor (só nas latas)', 'avisoCor', 'A cor da lata pode ser diferente da foto. Enviamos conforme a disponibilidade em estoque.'],
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Velas AB')
    .addItem('Conferir as velas', 'conferirVelas')
    .addItem('Preparar a aba Velas (1ª vez)', 'prepararVelas')
    .addToUi();
}

/** Cria a aba, as caixas seletoras e as 27 velas. Pode usar de novo: nunca troca o que já está escrito. */
function prepararVelas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(ABA_VELAS) || ss.insertSheet(ABA_VELAS, 0);
  const primeira = LINHA_TITULOS + 1;
  aba.getRange('A1').setValue('Menu de velas no site');
  if (LIGA.indexOf(texto_(aba.getRange('B1').getDisplayValue())) < 0) aba.getRange('B1').setValue('DESATIVADO');
  aba.getRange('A2').setValue('ATIVADO = o menu Velas aparece no site. DESATIVADO = nenhum cliente vê nada de velas. Embaixo, a Situação esconde uma vela só.');
  aba.getRange(LINHA_TITULOS, 1, 1, TITULOS.length).setValues([TITULOS]);

  if (aba.getLastRow() <= LINHA_TITULOS) {
    const linhas = [];
    VELAS_DO_CATALOGO.forEach(function (g) {
      g[3].forEach(function (aroma) {
        linhas.push(['ABV' + ('00' + (linhas.length + 1)).slice(-3), aroma, g[0], g[1], g[2], 'ATIVADO', '']);
      });
    });
    aba.getRange(primeira, 1, linhas.length, 7).setValues(linhas);
  }
  preencherDetalhes_(aba);
  prepararTextos_(ss);

  aba.getRange('B1').setDataValidation(caixa_(LIGA));
  aba.getRange(primeira, 3, LINHAS_COM_CAIXA, 1).setDataValidation(caixa_(TAMANHOS));
  aba.getRange(primeira, 4, LINHAS_COM_CAIXA, 1).setDataValidation(caixa_(EMBALAGENS));
  aba.getRange(primeira, 5, LINHAS_COM_CAIXA, 1).setNumberFormat('"R$ "#,##0.00');
  aba.getRange(primeira, 6, LINHAS_COM_CAIXA, 1).setDataValidation(caixa_(LIGA));

  aba.getRange('A1:B1').setFontWeight('bold').setFontSize(12);
  aba.getRange('B1').setBackground('#fff2cc');
  aba.getRange('A2').setFontColor('#666666');
  aba.getRange(LINHA_TITULOS, 1, 1, TITULOS.length).setFontWeight('bold').setBackground('#f3e9d2').setFontColor('#000000');
  aba.setFrozenRows(LINHA_TITULOS);
  [170, 230, 90, 130, 100, 130, 300, 420, 260, 260, 260, 150].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
  conferir_(aba);
}

/** Descrição, notas e tempo de queima: só escreve em célula VAZIA, pela linha do código. */
function preencherDetalhes_(aba) {
  const total = aba.getLastRow() - LINHA_TITULOS;
  if (total < 1) return;
  const faixa = aba.getRange(LINHA_TITULOS + 1, 1, total, TITULOS.length), dados = faixa.getDisplayValues();
  const novos = dados.map(function (d) {
    const prontos = (DETALHES[texto_(d[0])] || ['', '', '', '']).concat(texto_(d[0]) ? QUEIMA[String(d[2]).trim()] || '' : '');
    return prontos.map(function (p, i) { return String(d[7 + i]).trim() ? d[7 + i] : p; });
  });
  aba.getRange(LINHA_TITULOS + 1, 8, total, 5).setValues(novos);
}

/** Aba "Textos": o que é igual em todas as velas. Nunca troca o que já está escrito. */
function prepararTextos_(ss) {
  const aba = ss.getSheetByName(ABA_TEXTOS) || ss.insertSheet(ABA_TEXTOS, 1);
  aba.getRange('A1').setValue('Textos iguais em todas as velas. No "Como usar", cada linha vira um item (linha nova dentro da célula: Alt + Enter). O "Aviso da cor" aparece em destaque só nas velas de lata; vazio = não aparece.');
  TEXTOS_DAS_VELAS.forEach(function (t, i) {
    aba.getRange(3 + i, 1).setValue(t[0]);
    if (!String(aba.getRange(3 + i, 2).getDisplayValue()).trim()) aba.getRange(3 + i, 2).setValue(t[2]);
  });
  aba.getRange(3, 1, TEXTOS_DAS_VELAS.length, 1).setFontWeight('bold').setBackground('#f3e9d2');
  aba.getRange(3, 2, TEXTOS_DAS_VELAS.length, 1).setWrap(true);
  aba.setColumnWidth(1, 200); aba.setColumnWidth(2, 720);
}

function lerTextos_(ss) {
  const aba = ss.getSheetByName(ABA_TEXTOS), r = {};
  if (aba) TEXTOS_DAS_VELAS.forEach(function (t, i) { r[t[1]] = String(aba.getRange(3 + i, 2).getDisplayValue()).trim(); });
  return r;
}

/** Menu: escreve na coluna Aviso o que falta em cada vela. Só mexe nessa coluna. */
function conferirVelas() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_VELAS);
  const ui = SpreadsheetApp.getUi();
  if (!aba) { ui.alert('Não achei a aba "Velas". Use "Preparar a aba Velas (1ª vez)".'); return; }
  const r = conferir_(aba);
  ui.alert('Menu de velas no site: ' + (r.menu ? 'ATIVADO' : 'DESATIVADO') + '\n\n' + r.prontas + ' velas prontas para aparecer.\n' +
    r.escondidas + ' com a Situação DESATIVADO.\n' + r.erros + ' com aviso na coluna G.');
}

function conferir_(aba) {
  const lida = lerVelas_(aba);
  if (lida.linhas.length) aba.getRange(LINHA_TITULOS + 1, 7, lida.linhas.length, 1).setValues(lida.linhas.map(function (l) { return [l.aviso]; }));
  return {
    menu: lida.menu, prontas: lida.linhas.filter(function (l) { return l.vela; }).length,
    escondidas: lida.linhas.filter(function (l) { return l.escondida; }).length,
    erros: lida.linhas.filter(function (l) { return l.aviso; }).length,
  };
}

/** Lê a aba. Vela com erro ou DESATIVADO não vai para o site; o resto vai. */
function lerVelas_(aba) {
  const menu = texto_(aba.getRange('B1').getDisplayValue()) === 'ATIVADO';
  const total = aba.getLastRow() - LINHA_TITULOS;
  if (total < 1) return { menu: menu, linhas: [] };
  const dados = aba.getRange(LINHA_TITULOS + 1, 1, total, TITULOS.length).getDisplayValues();
  const vistos = {};
  const linhas = dados.map(function (d) {
    const v = d.map(function (c) { return String(c).trim(); });
    if (!v[0] && !v[1] && !v[4]) return { aviso: '' };
    const codigo = v[0].toUpperCase(), valor = valor_(v[4]), situacao = texto_(v[5]), falta = [];
    if (!/^ABV\d{3}$/.test(codigo)) falta.push('código tem de ser ABV e 3 números, como ABV028');
    else if (vistos[codigo]) falta.push('código repetido');
    vistos[codigo] = true;
    if (!v[1]) falta.push('falta o aroma');
    if (!v[2]) falta.push('falta o tamanho');
    if (!valor) falta.push('falta o valor, ou está escrito errado');
    if (LIGA.indexOf(situacao) < 0) falta.push('escolha a Situação');
    if (falta.length) return { aviso: 'Não aparece no site: ' + falta.join('; ') + '.' };
    if (situacao === 'DESATIVADO') return { aviso: '', escondida: true };
    return {
      aviso: v[7] ? '' : 'Aparece no site, mas sem descrição.',
      vela: { codigo: codigo, aroma: v[1], tamanho: v[2], embalagem: v[3], valor: valor, descricao: v[7], topo: v[8], corpo: v[9], fundo: v[10], queima: v[11] },
    };
  });
  return { menu: menu, linhas: linhas };
}

/** O que o site lê. "ativo: false" = o site não mostra o menu (a lista serve só para a prévia). */
function doGet() {
  let resposta;
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const lida = lerVelas_(ss.getSheetByName(ABA_VELAS));
    resposta = { ativo: lida.menu, velas: lida.linhas.filter(function (l) { return l.vela; }).map(function (l) { return l.vela; }), textos: lerTextos_(ss) };
  } catch (e) {
    resposta = { ativo: false, velas: [], erro: 'Não consegui ler a aba Velas' };
  }
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}

function caixa_(opcoes) {
  return SpreadsheetApp.newDataValidation().requireValueInList(opcoes, true).setAllowInvalid(false).setHelpText('Escolha: ' + opcoes.join(' ou ')).build();
}
function texto_(v) { return String(v).trim().toUpperCase(); }
/** "R$ 49,90", "49,90", "49.90" ou "1.049,90" → número; qualquer outra coisa → 0. */
function valor_(v) {
  let s = String(v).replace(/R\$/i, '').replace(/\s/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return 0;
  return Number(s);
}
