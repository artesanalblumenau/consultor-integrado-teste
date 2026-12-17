/**
 * CADERNO DE PERGUNTAS AB — Artesanal Blumenau (13/12/2026)
 * Planilha Google "Caderno de Perguntas AB", aba "Caderno".
 * - O site anota aqui, sozinho, as perguntas que o consultor NÃO soube responder (Status NOVO).
 * - O Luciano escreve a "Resposta aprovada" e as "Palavras que o cliente usa" e troca o Status para APROVADO.
 * - Em até 10 minutos o consultor passa a responder com esse texto, sem IA e sem publicar nada.
 * - SUGESTÃO = resposta sugerida pelo Claude, ainda desligada. IGNORAR = não fazer nada com a linha.
 *
 * ABA "Conversas" (14/12/2026): TODA pergunta de cliente, com o que o consultor respondeu.
 * - Liga/desliga na célula B1 da aba Conversas (ATIVADO / DESATIVADO).
 * - Marque a caixinha "Mandar para o Caderno" e a pergunta vai sozinha para a aba Caderno com Status NOVO.
 * - Ficam só os últimos 90 dias (o mais antigo é apagado sozinho, uma vez por dia).
 * - Sem nome, telefone ou e-mail. Os testes do Claude não entram.
 *
 * ORDEM (Luciano, 14/12/2026): nas duas abas o MAIS NOVO fica sempre em cima (logo abaixo dos títulos) e o mais
 * velho por último. Pergunta repetida no Caderno sobe para o topo. Menu "Caderno AB → Ordenar esta aba" arruma
 * a aba aberta do mais novo para o mais velho.
 *
 * AVISO DE PALAVRA REPETIDA (Luciano, 14/12/2026): coluna I "Atenção" da aba Caderno. Se uma das "Palavras que o
 * cliente usa" já está em outra linha APROVADA, aparece em que linha ela está e de que pergunta é (quando o cliente
 * usa essa palavra, responde a linha de cima). Linha NOVO ou SUGESTÃO avisa "Se aprovar..." antes de aprovar.
 * O aviso se refaz sozinho a cada mudança nas colunas B a H e a cada linha nova.
 *
 * EXCLUIR (Luciano, 14/12/2026): na caixinha de Status, EXCLUIR apaga a linha de vez e os avisos se refazem
 * (o vermelho da outra linha some). Se a pergunta aparecer de novo no site, ela volta como NOVO.
 */
var ABA = 'Caderno';
var TITULOS = ['Data', 'Pergunta do cliente', 'O que o consultor respondeu', 'Tipo', 'Vezes', 'Palavras que o cliente usa', 'Resposta aprovada', 'Status'];
var LIMITE_POR_DIA = 300;
var COLUNA_ATENCAO = 9; // coluna I
var STATUS_OPCOES = ['NOVO', 'SUGESTÃO', 'APROVADO', 'IGNORAR', 'EXCLUIR'];

// Palavras que sozinhas nunca disparam resposta no site (igual a server/caderno.ts): não geram aviso.
var PALAVRAS_FRACAS = [
  'perfume', 'perfumes', 'quero', 'queria', 'tem', 'temos', 'voces', 'voce', 'qual', 'quais', 'como', 'onde', 'quando',
  'quanto', 'custa', 'preco', 'valor', 'para', 'pra', 'com', 'sem', 'uma', 'um', 'oi', 'ola', 'bom', 'boa', 'dia',
  'tarde', 'noite', 'sim', 'nao', 'masculino', 'feminino', 'unissex', 'doce', 'citrico', 'fresco', 'cheiro', 'notas',
];

var ABA_CONVERSAS = 'Conversas';
var TITULOS_CONVERSAS = ['Data e hora', 'Conversa', 'O cliente perguntou', 'O consultor respondeu', 'Perfumes mostrados', 'Quem respondeu', 'Mandar para o Caderno', 'Situação', 'Tempo (s)', 'Mensagem nº'];
var LIMITE_CONVERSAS_POR_DIA = 2000;
var DIAS_GUARDADOS = 90;
var PRIMEIRA_LINHA = 3; // linha 1 = chave liga/desliga; linha 2 = títulos
// Títulos: fundo bege clarinho e letra preta em negrito (Luciano 16/12: o preto com dourado cansava a vista).
var COR_TITULO = '#f5efe3';
var COR_LETRA_TITULO = '#000000';

// [pergunta, palavras que o cliente usa, resposta sugerida] — ficam como SUGESTÃO até o Luciano aprovar.
var SUGESTOES = [
  ['Vocês têm amostra?', 'amostra, decant, tamanho menor, miniatura', 'Trabalhamos com frascos de 60 ml e 100 ml. Para saber se há outra opção no momento, fale com a gente pelo WhatsApp.'],
  ['Tem kit?', 'kit, kits', 'Para montar um kit ou combinar mais de um perfume, fale com a nossa equipe pelo WhatsApp.'],
  ['Fazem embalagem de presente?', 'embalagem de presente, embrulho, vale presente', 'Para embalagem de presente ou vale-presente, fale com a gente pelo WhatsApp.'],
  ['Qual a validade do perfume?', 'validade, vencimento, vence', 'Para saber a validade, fale com a gente pelo WhatsApp. Dica: guarde o frasco longe do sol e do calor.'],
  ['Posso usar grávida? Tenho alergia.', 'gravida, gestante, gravidez, alergia, alergico, alergica, pele sensivel', 'Não podemos dar orientação de saúde. Em caso de gravidez, alergia ou pele sensível, consulte seu médico antes de usar. Se quiser, nossa equipe passa a lista de notas do perfume pelo WhatsApp.'],
  ['O perfume é original?', 'e original, sao originais, e importado, sao importados', 'Nossos perfumes são produzidos artesanalmente pela Artesanal Blumenau, inspirados em fragrâncias conhecidas. Ficou com alguma dúvida? Fale com a gente pelo WhatsApp.'],
  ['Vocês emitem nota fiscal?', 'nota fiscal', 'Para nota fiscal, fale com a nossa equipe pelo WhatsApp.'],
  ['Qual o horário de atendimento?', 'horario, horarios, que horas abre, abre domingo, abre sabado', 'O atendimento presencial é só com hora marcada. Para combinar o horário, fale com a gente pelo WhatsApp.'],
  ['Você é um robô? Quero falar com atendente.', 'robo, atendente, pessoa de verdade', 'Sou o consultor virtual da Artesanal Blumenau e ajudo você a escolher seu perfume. Para falar com uma pessoa da equipe, use o botão do WhatsApp.'],
  ['Como faço meu pedido?', 'como compro, como comprar, fazer pedido, faco pedido, faco meu pedido, fazer meu pedido, fazer o pedido', 'Para fazer seu pedido, é só chamar a nossa equipe no WhatsApp pelo botão aqui da loja.'],
  ['Tem perfume infantil?', 'infantil, crianca, criancas', 'Não temos uma linha infantil. Para um presente para criança, fale com a gente pelo WhatsApp que ajudamos a escolher.'],
  ['Tem vela, creme ou body splash?', 'vela, velas, body splash, creme, hidratante', 'No momento trabalhamos só com perfumes. Se quiser, posso te ajudar a escolher um!'],
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Caderno AB')
    .addItem('Preparar caderno (1ª vez)', 'prepararCaderno')
    .addItem('Preparar aba Conversas (1ª vez)', 'prepararConversas')
    .addItem('Ordenar esta aba (mais novo em cima)', 'ordenarAbaAtual')
    .addItem('Arrumar cores dos títulos', 'arrumarCoresTitulos')
    .addToUi();
  try { garantirOpcoesStatus_(); } catch (erro) { /* planilha sem aba Caderno: segue */ }
}

// Caixinha de Status com todas as opções (inclui EXCLUIR) em todas as linhas, também nas antigas.
function regraStatus_() {
  return SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPCOES, true).build();
}

function garantirOpcoesStatus_() {
  var aba = aba_();
  if (!aba) return;
  aba.getRange(2, 8, aba.getMaxRows() - 1, 1).setDataValidation(regraStatus_());
}

function prepararCaderno() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA) || ss.insertSheet(ABA);
  if (aba.getLastRow() === 0) {
    aba.appendRow(TITULOS);
    aba.getRange(1, 1, 1, TITULOS.length).setFontWeight('bold').setBackground(COR_TITULO).setFontColor(COR_LETRA_TITULO);
    aba.setFrozenRows(1);
    SUGESTOES.forEach(function (s) {
      aba.appendRow([new Date(), s[0], '', 'Sugestão do Claude', 0, s[1], s[2], 'SUGESTÃO']);
    });
  }
  aba.getRange(2, 8, 1000, 1).setDataValidation(regraStatus_());
  aba.setColumnWidth(2, 280);
  aba.setColumnWidth(3, 280);
  aba.setColumnWidth(6, 220);
  aba.setColumnWidth(7, 340);
  aba.getRange(2, 1, 1000, 8).setWrap(true).setVerticalAlignment('top');
  coresCaderno_(aba);
  atualizarAvisos_(aba);
}

// Verde = APROVADO, amarelo = NOVO. Refeito a cada linha nova no topo (a linha inserida em cima ficava sem cor).
function coresCaderno_(aba) {
  var faixa = aba.getRange('A2:H' + Math.max(1000, aba.getMaxRows()));
  aba.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$H2="APROVADO"').setBackground('#d9ead3').setRanges([faixa]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$H2="NOVO"').setBackground('#fff2cc').setRanges([faixa]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEN($I2)>0').setBackground('#f4cccc').setFontColor('#990000')
      .setRanges([aba.getRange('I2:I' + Math.max(1000, aba.getMaxRows()))]).build(),
  ]);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.acao === 'registrar') return json_(registrar_(p));
  if (p.acao === 'conversa') return json_(registrarConversa_(p));
  return json_({ respostas: aprovadas_() });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function aba_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA);
}

function aprovadas_() {
  var aba = aba_();
  if (!aba || aba.getLastRow() < 2) return [];
  var dados = aba.getRange(2, 1, aba.getLastRow() - 1, 8).getValues();
  return dados
    .filter(function (l) { return String(l[7]).trim().toUpperCase() === 'APROVADO' && String(l[6]).trim(); })
    .map(function (l) { return { pergunta: String(l[1]), palavras: String(l[5]), resposta: String(l[6]).trim() }; });
}

function normal_(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Texto que começa com = + - @ viraria fórmula na planilha: entra como texto.
function texto_(t, max) {
  var s = String(t || '').slice(0, max).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function registrar_(p) {
  var pergunta = texto_(p.pergunta, 300);
  if (!pergunta) return { ok: false };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false };
  try {
    var aba = aba_();
    if (!aba) return { ok: false, erro: 'sem aba Caderno' };
    var ultima = aba.getLastRow();
    var chave = normal_(pergunta);
    if (ultima >= 2) {
      var perguntas = aba.getRange(2, 2, ultima - 1, 1).getValues();
      for (var i = 0; i < perguntas.length; i++) {
        if (normal_(perguntas[i][0]) === chave) {
          var linha = i + 2;
          var valores = aba.getRange(linha, 1, 1, 8).getValues()[0];
          valores[0] = new Date();
          valores[4] = (Number(valores[4]) || 0) + 1;
          aba.deleteRow(linha);
          linhaNoTopoCaderno_(aba, valores);
          return { ok: true, repetida: true };
        }
      }
    }
    var props = PropertiesService.getScriptProperties();
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var conta = props.getProperty('dia') === hoje ? Number(props.getProperty('conta') || 0) : 0;
    if (conta >= LIMITE_POR_DIA) return { ok: false, erro: 'limite do dia' };
    props.setProperties({ dia: hoje, conta: String(conta + 1) });
    linhaNoTopoCaderno_(aba, [new Date(), pergunta, texto_(p.resposta, 300), texto_(p.tipo, 40), 1, '', '', 'NOVO']);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// Linha nova na aba Caderno: sempre na linha 2 (logo abaixo dos títulos), sem herdar o estilo dos títulos.
function linhaNoTopoCaderno_(aba, valores) {
  aba.insertRowBefore(2);
  var r = aba.getRange(2, 1, 1, 8);
  r.clearFormat().clearDataValidations();
  r.setValues([valores]).setWrap(true).setVerticalAlignment('top');
  aba.getRange(2, 8).setDataValidation(regraStatus_());
  coresCaderno_(aba);
  atualizarAvisos_(aba); // as linhas desceram: os números dos avisos mudam
}

// Menu "Ordenar esta aba": do mais novo (em cima) para o mais velho (embaixo), pela coluna A (data).
function ordenarAbaAtual() {
  var aba = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var primeira = aba.getName() === ABA_CONVERSAS ? PRIMEIRA_LINHA : aba.getName() === ABA ? 2 : 0;
  if (!primeira) { SpreadsheetApp.getUi().alert('Abra a aba Caderno ou Conversas e tente de novo.'); return; }
  var ultima = aba.getLastRow();
  if (ultima <= primeira) return;
  aba.getRange(primeira, 1, ultima - primeira + 1, aba.getLastColumn()).sort({ column: 1, ascending: false });
  if (aba.getName() === ABA) atualizarAvisos_(aba);
}

// Menu "Arrumar cores dos títulos": pinta os títulos das duas abas de bege clarinho com letra preta. Não mexe nos dados.
function arrumarCoresTitulos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var caderno = ss.getSheetByName(ABA);
  if (caderno) caderno.getRange(1, 1, 1, COLUNA_ATENCAO).setBackground(COR_TITULO).setFontColor(COR_LETRA_TITULO).setFontWeight('bold');
  var conversas = ss.getSheetByName(ABA_CONVERSAS);
  if (conversas) conversas.getRange(2, 1, 1, TITULOS_CONVERSAS.length).setBackground(COR_TITULO).setFontColor(COR_LETRA_TITULO).setFontWeight('bold');
  SpreadsheetApp.getUi().alert('Títulos arrumados: fundo bege clarinho e letra preta, nas abas Caderno e Conversas.');
}

// ===================== AVISO DE PALAVRA REPETIDA (14/12/2026) =====================

// Mesma limpeza do site: sem acento, minúsculas, sem sinais.
function normalPalavra_(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

// As palavras de uma linha que o site realmente usa (separadas por vírgula, ponto e vírgula ou Enter).
function palavrasDaLinha_(texto) {
  return String(texto || '').split(/[,;\n]/).map(normalPalavra_)
    .filter(function (p) { return p.length >= 3 && PALAVRAS_FRACAS.indexOf(p) < 0; });
}

// Igual ao site: a palavra aparece inteira (plural com s/es também vale).
function contemPalavra_(frase, palavra) {
  var alvo = ' ' + frase + ' ';
  return alvo.indexOf(' ' + palavra + ' ') >= 0 || alvo.indexOf(' ' + palavra + 's ') >= 0 || alvo.indexOf(' ' + palavra + 'es ') >= 0;
}

// Primeira palavra que as duas listas têm em comum (ou uma dentro da outra), ou ''.
function palavraEmComum_(a, b) {
  for (var i = 0; i < a.length; i++) {
    for (var j = 0; j < b.length; j++) {
      if (contemPalavra_(a[i], b[j]) || contemPalavra_(b[j], a[i])) return a[i].length <= b[j].length ? a[i] : b[j];
    }
  }
  return '';
}

// Recebe as linhas da aba (a partir da linha 2, colunas A a H) e devolve o texto da coluna "Atenção" de cada uma.
function avisosDePalavras_(linhas) {
  var info = linhas.map(function (l) {
    var status = String(l[7]).trim().toUpperCase();
    var aprovada = status === 'APROVADO' && String(l[6]).trim() !== '';
    var candidata = status === 'NOVO' || status === 'SUGESTÃO' || status === 'SUGESTAO';
    var pergunta = String(l[1]).trim();
    if (pergunta.length > 60) pergunta = pergunta.slice(0, 57) + '...';
    return { aprovada: aprovada, candidata: candidata, palavras: (aprovada || candidata) ? palavrasDaLinha_(l[5]) : [], pergunta: pergunta };
  });
  return info.map(function (eu, i) {
    if (!eu.palavras.length) return '';
    var avisos = [];
    info.forEach(function (outra, j) {
      if (j === i || !outra.palavras.length) return;
      if (!eu.aprovada && !outra.aprovada) return; // só interessa quando uma das duas já está APROVADA
      var palavra = palavraEmComum_(eu.palavras, outra.palavras);
      if (!palavra) return;
      var onde = "a linha " + (j + 2) + ' (' + outra.pergunta + ')';
      if (!eu.aprovada) avisos.push("⚠ Se aprovar: '" + palavra + "' já está n" + onde + ', que está APROVADA.');
      else if (!outra.aprovada) avisos.push("⚠ '" + palavra + "' também está n" + onde + ', que ainda não foi aprovada.');
      else if (j < i) avisos.push("⚠ '" + palavra + "' já está n" + onde + '. Quando o cliente usar essa palavra, responde a de cima (linha ' + (j + 2) + ').');
      else avisos.push("⚠ '" + palavra + "' também está n" + onde + '. Esta linha está em cima e é a que responde; a linha ' + (j + 2) + ' não aparece com essa palavra.');
    });
    return avisos.join('\n');
  });
}

// Status EXCLUIR: apaga a linha de vez (de baixo para cima, para não pular nenhuma). Nunca a linha dos títulos.
function excluirLinhasMarcadas_(aba, faixa) {
  var primeira = Math.max(2, faixa.getRow());
  var ultima = faixa.getRow() + faixa.getNumRows() - 1;
  for (var linha = ultima; linha >= primeira; linha--) {
    if (String(aba.getRange(linha, 8).getValue()).trim().toUpperCase() === 'EXCLUIR') aba.deleteRow(linha);
  }
}

// Escreve os avisos na coluna I da aba Caderno.
function atualizarAvisos_(aba) {
  if (!aba) return;
  if (!String(aba.getRange(1, COLUNA_ATENCAO).getValue()).trim()) {
    aba.getRange(1, COLUNA_ATENCAO).setValue('Atenção').setFontWeight('bold').setBackground(COR_TITULO).setFontColor(COR_LETRA_TITULO);
    aba.setColumnWidth(COLUNA_ATENCAO, 320);
  }
  var ultima = aba.getLastRow();
  if (ultima < 2) return;
  var avisos = avisosDePalavras_(aba.getRange(2, 1, ultima - 1, 8).getValues());
  aba.getRange(2, COLUNA_ATENCAO, avisos.length, 1).setValues(avisos.map(function (a) { return [a]; }))
    .setWrap(true).setVerticalAlignment('top');
}

// ===================== ABA "CONVERSAS" (14/12/2026) =====================

function prepararConversas() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA_CONVERSAS) || ss.insertSheet(ABA_CONVERSAS);
  if (aba.getLastRow() === 0) {
    aba.getRange(1, 1, 1, 3).setValues([['Registro das conversas:', 'ATIVADO', 'Marque a caixinha para mandar a pergunta ao Caderno. Ficam os últimos ' + DIAS_GUARDADOS + ' dias.']]);
  }
  aba.getRange(2, 1, 1, TITULOS_CONVERSAS.length).setValues([TITULOS_CONVERSAS]); // 16/12: inclui as colunas novas
  var chave = SpreadsheetApp.newDataValidation().requireValueInList(['ATIVADO', 'DESATIVADO'], true).build();
  aba.getRange('B1').setDataValidation(chave).setFontWeight('bold');
  aba.getRange('A1').setFontWeight('bold');
  aba.getRange('C1').setFontColor('#666666');
  aba.getRange(2, 1, 1, TITULOS_CONVERSAS.length).setFontWeight('bold').setBackground(COR_TITULO).setFontColor(COR_LETRA_TITULO);
  aba.setFrozenRows(2);
  aba.setColumnWidth(1, 130);
  aba.setColumnWidth(2, 80);
  aba.setColumnWidth(3, 280);
  aba.setColumnWidth(4, 380);
  aba.setColumnWidth(5, 150);
  aba.setColumnWidth(6, 150);
  aba.setColumnWidth(7, 110);
  aba.setColumnWidth(8, 170);
  aba.setColumnWidth(9, 80);
  aba.setColumnWidth(10, 95);
  var faixa = aba.getRange('B1');
  aba.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('ATIVADO').setBackground('#d9ead3').setRanges([faixa]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('DESATIVADO').setBackground('#f4cccc').setRanges([faixa]).build(),
  ]);
}

function registrarConversa_(p) {
  var pergunta = texto_(p.pergunta, 300);
  if (!pergunta) return { ok: false };
  var aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CONVERSAS);
  if (!aba) return { ok: false, erro: 'sem aba Conversas' };
  if (String(aba.getRange('B1').getValue()).trim().toUpperCase() !== 'ATIVADO') return { ok: false, erro: 'desativado' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false };
  try {
    var props = PropertiesService.getScriptProperties();
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var conta = props.getProperty('conversasDia') === hoje ? Number(props.getProperty('conversasConta') || 0) : 0;
    if (conta >= LIMITE_CONVERSAS_POR_DIA) return { ok: false, erro: 'limite do dia' };
    if (props.getProperty('conversasDia') !== hoje) limparConversasAntigas_(aba);
    props.setProperties({ conversasDia: hoje, conversasConta: String(conta + 1) });
    if (String(aba.getRange(2, 9).getValue()).trim() === '') { // aba criada antes de 16/12: põe os títulos novos
      aba.getRange(2, 9, 1, 2).setValues([['Tempo (s)', 'Mensagem nº']]).setFontWeight('bold');
    }
    // Mais novo sempre em cima (linha 3, logo abaixo dos títulos), sem herdar o estilo dos títulos.
    aba.insertRowBefore(PRIMEIRA_LINHA);
    var linha = PRIMEIRA_LINHA;
    var r = aba.getRange(linha, 1, 1, TITULOS_CONVERSAS.length);
    r.clearFormat().clearDataValidations();
    // 16/12: "Tempo (s)" e "Mensagem nº" no fim (o que antes só o botão Log mostrava). Colunas G e H não mudam.
    r.setValues([[new Date(), texto_(p.conversa, 12), pergunta, texto_(p.resposta, 500), texto_(p.perfumes, 120), texto_(p.quem, 40), false, '', texto_(p.tempo, 10), texto_(p.mensagem, 5)]]);
    aba.getRange(linha, 7).insertCheckboxes();
    r.setWrap(true).setVerticalAlignment('top');
    if (String(p.quem).indexOf('Erro') === 0) aba.getRange(linha, 6).setBackground('#f4cccc');
    else if (String(p.quem).indexOf('Plano C') === 0) aba.getRange(linha, 6).setBackground('#fff2cc');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

// Apaga, de uma vez, as linhas com mais de 90 dias (as mais antigas ficam embaixo).
function limparConversasAntigas_(aba) {
  var ultima = aba.getLastRow();
  if (ultima < PRIMEIRA_LINHA) return;
  var limite = new Date(Date.now() - DIAS_GUARDADOS * 24 * 60 * 60 * 1000);
  var datas = aba.getRange(PRIMEIRA_LINHA, 1, ultima - PRIMEIRA_LINHA + 1, 1).getValues();
  var primeiraVelha = datas.length;
  while (primeiraVelha > 0 && datas[primeiraVelha - 1][0] instanceof Date && datas[primeiraVelha - 1][0] < limite) primeiraVelha--;
  if (primeiraVelha < datas.length) aba.deleteRows(PRIMEIRA_LINHA + primeiraVelha, datas.length - primeiraVelha);
}

// Caixinha "Mandar para o Caderno": a pergunta vai para a aba Caderno com Status NOVO.
function onEdit(e) {
  if (!e || !e.range) return;
  var aba = e.range.getSheet();
  // Aba Caderno: mudou pergunta, palavras, resposta ou Status (colunas B a H) → refaz os avisos de palavra repetida.
  if (aba.getName() === ABA) {
    var primeiraColuna = e.range.getColumn();
    var ultimaColuna = primeiraColuna + e.range.getNumColumns() - 1;
    if (ultimaColuna >= 2 && primeiraColuna <= 8) {
      if (ultimaColuna >= 8) excluirLinhasMarcadas_(aba, e.range);
      atualizarAvisos_(aba);
    }
    return;
  }
  if (aba.getName() !== ABA_CONVERSAS || e.range.getColumn() !== 7 || e.range.getRow() < PRIMEIRA_LINHA) return;
  var linhas = e.range.getNumRows();
  for (var i = 0; i < linhas; i++) {
    var linha = e.range.getRow() + i;
    if (aba.getRange(linha, 7).getValue() !== true || String(aba.getRange(linha, 8).getValue()).trim()) continue;
    var pergunta = String(aba.getRange(linha, 3).getValue());
    var resposta = String(aba.getRange(linha, 4).getValue());
    aba.getRange(linha, 8).setValue(mandarParaCaderno_(pergunta, resposta));
  }
}

function mandarParaCaderno_(pergunta, resposta) {
  var caderno = aba_();
  if (!caderno) return 'Sem aba Caderno';
  var chave = normal_(pergunta);
  var ultima = caderno.getLastRow();
  if (ultima >= 2) {
    var perguntas = caderno.getRange(2, 2, ultima - 1, 1).getValues();
    for (var i = 0; i < perguntas.length; i++) {
      if (normal_(perguntas[i][0]) === chave) return 'Já estava no Caderno';
    }
  }
  linhaNoTopoCaderno_(caderno, [new Date(), texto_(pergunta, 300), texto_(resposta, 300), 'Das conversas', 1, '', '', 'NOVO']);
  return 'Enviada ao Caderno ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM');
}
