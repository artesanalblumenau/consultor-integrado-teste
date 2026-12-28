// VELAS — código DENTRO da planilha VELAS (conta da Artesanal), Extensões → Apps Script (28/12/2026).
// Planilha separada da PEFUMES (escolha do Luciano). Só entrega a lista de velas ao site; nada aqui mexe nos perfumes.
// 1ª vez: colar tudo, salvar, escolher "prepararVelas" e Executar. Depois Implantar → Nova implantação → App da Web.
// Mudou o código: Implantar → Gerenciar implantações → lápis → Nova versão (nunca "Nova implantação", que muda o endereço).
const ABA_VELAS = 'Velas';
const LINHA_TITULOS = 4;
const TITULOS = ['Código', 'Aroma', 'Tamanho', 'Embalagem', 'Valor', 'Situação', 'Aviso'];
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
    aba.getRange(primeira, 1, linhas.length, TITULOS.length).setValues(linhas);
  }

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
  [170, 230, 90, 130, 100, 130, 380].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
  conferir_(aba);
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
  const dados = aba.getRange(LINHA_TITULOS + 1, 1, total, 6).getDisplayValues();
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
    return { aviso: '', vela: { codigo: codigo, aroma: v[1], tamanho: v[2], embalagem: v[3], valor: valor } };
  });
  return { menu: menu, linhas: linhas };
}

/** O que o site lê. "ativo: false" = o site não mostra o menu (a lista serve só para a prévia). */
function doGet() {
  let resposta;
  try {
    const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_VELAS);
    const lida = lerVelas_(aba);
    resposta = { ativo: lida.menu, velas: lida.linhas.filter(function (l) { return l.vela; }).map(function (l) { return l.vela; }) };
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
