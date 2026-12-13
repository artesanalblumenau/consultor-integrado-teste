/**
 * CADERNO DE PERGUNTAS AB — Artesanal Blumenau (13/12/2026)
 * Planilha Google "Caderno de Perguntas AB", aba "Caderno".
 * - O site anota aqui, sozinho, as perguntas que o consultor NÃO soube responder (Status NOVO).
 * - O Luciano escreve a "Resposta aprovada" e as "Palavras que o cliente usa" e troca o Status para APROVADO.
 * - Em até 10 minutos o consultor passa a responder com esse texto, sem IA e sem publicar nada.
 * - SUGESTÃO = resposta sugerida pelo Claude, ainda desligada. IGNORAR = não fazer nada com a linha.
 * - A mais nova fica sempre no topo (pedido do Luciano, 13/12): a lista é reorganizada pela Data a cada pergunta.
 */
var ABA = 'Caderno';
var TITULOS = ['Data', 'Pergunta do cliente', 'O que o consultor respondeu', 'Tipo', 'Vezes', 'Palavras que o cliente usa', 'Resposta aprovada', 'Status'];
var LIMITE_POR_DIA = 300;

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
    .addItem('Mais novas no topo', 'organizarCaderno')
    .addToUi();
}

// Mais nova primeiro: ordena as linhas pela Data, da mais recente para a mais antiga.
function organizarCaderno() {
  var aba = aba_();
  if (!aba || aba.getLastRow() < 3) return;
  aba.getRange(2, 1, aba.getLastRow() - 1, TITULOS.length).sort({ column: 1, ascending: false });
}

function prepararCaderno() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(ABA) || ss.insertSheet(ABA);
  if (aba.getLastRow() === 0) {
    aba.appendRow(TITULOS);
    aba.getRange(1, 1, 1, TITULOS.length).setFontWeight('bold').setBackground('#1f1f1f').setFontColor('#d4af37');
    aba.setFrozenRows(1);
    SUGESTOES.forEach(function (s) {
      aba.appendRow([new Date(), s[0], '', 'Sugestão do Claude', 0, s[1], s[2], 'SUGESTÃO']);
    });
  }
  organizarCaderno();
  var regra = SpreadsheetApp.newDataValidation().requireValueInList(['NOVO', 'SUGESTÃO', 'APROVADO', 'IGNORAR'], true).build();
  aba.getRange(2, 8, 1000, 1).setDataValidation(regra);
  aba.setColumnWidth(2, 280);
  aba.setColumnWidth(3, 280);
  aba.setColumnWidth(6, 220);
  aba.setColumnWidth(7, 340);
  aba.getRange(2, 1, 1000, 8).setWrap(true).setVerticalAlignment('top');
  var faixa = aba.getRange('A2:H1000');
  aba.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$H2="APROVADO"').setBackground('#d9ead3').setRanges([faixa]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$H2="NOVO"').setBackground('#fff2cc').setRanges([faixa]).build(),
  ]);
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.acao === 'registrar') return json_(registrar_(p));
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
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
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
          aba.getRange(linha, 5).setValue((Number(aba.getRange(linha, 5).getValue()) || 0) + 1);
          aba.getRange(linha, 1).setValue(new Date());
          organizarCaderno();
          return { ok: true, repetida: true };
        }
      }
    }
    var props = PropertiesService.getScriptProperties();
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var conta = props.getProperty('dia') === hoje ? Number(props.getProperty('conta') || 0) : 0;
    if (conta >= LIMITE_POR_DIA) return { ok: false, erro: 'limite do dia' };
    props.setProperties({ dia: hoje, conta: String(conta + 1) });
    aba.appendRow([new Date(), pergunta, texto_(p.resposta, 300), texto_(p.tipo, 40), 1, '', '', 'NOVO']);
    organizarCaderno();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
