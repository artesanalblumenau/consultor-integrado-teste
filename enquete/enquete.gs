/************************************************************
 * ARTESANAL BLUMENAU — SISTEMA DE ENQUETES
 * Planilha com as abas "Enquete" e "Votos".
 * Usada pelo site do consultor E pelo catálogo oficial (mesmo endereço).
 *
 * Versão 17/12/2026 (Luciano): caixinhas de seleção, aviso por linha,
 * código (ID) automático e só uma enquete no ar por vez.
 * O que o site recebe NÃO mudou (mesmas respostas de antes).
 *
 * Aba "Enquete" (linha 1 = títulos):
 *   A ID | B PERGUNTA | C a G OPÇÃO 1 a 5 | H STATUS | I PUBLICAR RESULTADO | J AVISO
 ************************************************************/

const CONFIG = {
  ABA_ENQUETES: 'Enquete',
  ABA_VOTOS: 'Votos'
};

const COL = { ID: 1, PERGUNTA: 2, OPCAO1: 3, STATUS: 8, PUBLICAR: 9, AVISO: 10 };
const STATUS_ATIVA = 'ATIVA';
const STATUS_DESATIVADA = 'DESATIVADA';
const TITULOS = ['ID', 'PERGUNTA', 'OPÇÃO 1', 'OPÇÃO 2', 'OPÇÃO 3', 'OPÇÃO 4', 'OPÇÃO 5', 'STATUS', 'PUBLICAR RESULTADO', 'AVISO'];
const DESCRICOES = [
  'Código da enquete. Preenchido sozinho quando você escreve a pergunta. Não troque depois que a enquete estiver no ar (quem já votou votaria de novo).',
  'A pergunta que aparece no site.',
  'Opção de resposta 1 (obrigatória).',
  'Opção de resposta 2 (obrigatória).',
  'Opção de resposta 3 (opcional).',
  'Opção de resposta 4 (opcional).',
  'Opção de resposta 5 (opcional).',
  'ATIVA = aparece no site no lugar de "Os mais vistos" (até 1 minuto). DESATIVADA = não aparece. Só uma fica ATIVA por vez: ao ativar uma, as outras desativam sozinhas.',
  'SIM = depois de votar, o cliente vê o resultado parcial. NÃO = só vê o agradecimento.',
  'Preenchido sozinho: diz se a enquete está no ar ou o que falta.'
];

/** Aceita as formas que o Luciano pode escrever (ATIVA, ATIVO, ATIVADO...). */
function ehAtiva_(valor) {
  const v = String(valor || '').trim().toUpperCase();
  return v === 'ATIVA' || v === 'ATIVO' || v === 'ATIVADA' || v === 'ATIVADO' || v === 'SIM';
}

function ehSim_(valor) {
  return String(valor || '').trim().toUpperCase() === 'SIM';
}

function opcoesDaLinha_(linha) {
  return linha.slice(2, 7).map(v => String(v || '').trim()).filter(v => v !== '');
}

/** Linha que está valendo: a primeira ATIVA com ID, pergunta e 2 a 5 opções. */
function enqueteNoAr_(dados) {
  for (let i = 1; i < dados.length; i++) {
    const linha = dados[i];
    const id = String(linha[0] || '').trim();
    const pergunta = String(linha[1] || '').trim();
    const opcoes = opcoesDaLinha_(linha);
    if (id && pergunta && ehAtiva_(linha[7]) && opcoes.length >= 2 && opcoes.length <= 5) {
      return { indice: i, id: id, pergunta: pergunta, opcoes: opcoes, publicar: ehSim_(linha[8]) };
    }
  }
  return null;
}

/************************************************************
 * ENDPOINT PRINCIPAL (o site chama aqui)
 ************************************************************/
function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = params.action || 'getPoll';
  let resultado;
  try {
    resultado = action === 'vote' ? registrarVoto(params) : obterEnquete();
  } catch (erro) {
    resultado = { success: false, message: erro.message || 'Erro ao processar a solicitação.' };
  }
  return responderJSONP(resultado, params.callback);
}

function obterEnquete() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.ABA_ENQUETES);
  if (!aba) throw new Error('A aba Enquete não foi encontrada.');
  const atual = enqueteNoAr_(aba.getDataRange().getValues());
  if (!atual) return { success: true, active: false };
  const enquete = {
    success: true,
    active: true,
    id: atual.id,
    question: atual.pergunta,
    options: atual.opcoes,
    publishResults: atual.publicar
  };
  if (enquete.publishResults) enquete.results = calcularResultados(atual.id, atual.opcoes);
  return enquete;
}

function registrarVoto(params) {
  const id = String(params.id || '').trim();
  const resposta = String(params.option || '').trim();
  const identificador = String(params.voter || '').trim();
  if (!id || !resposta || !identificador) throw new Error('Dados do voto incompletos.');

  const bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const abaEnquetes = ss.getSheetByName(CONFIG.ABA_ENQUETES);
    const abaVotos = ss.getSheetByName(CONFIG.ABA_VOTOS);
    if (!abaEnquetes || !abaVotos) throw new Error('Verifique as abas Enquete e Votos.');

    const atual = enqueteNoAr_(abaEnquetes.getDataRange().getValues());
    if (!atual || atual.id !== id) throw new Error('Esta enquete não está mais ativa.');
    if (atual.opcoes.indexOf(resposta) < 0) throw new Error('Opção de voto inválida.');

    prepararAbaVotos(abaVotos);
    const votos = abaVotos.getDataRange().getValues();
    for (let i = 1; i < votos.length; i++) {
      if (String(votos[i][1]).trim() === id && String(votos[i][3]).trim() === identificador) {
        throw new Error('Você já participou desta enquete.');
      }
    }
    abaVotos.appendRow([new Date(), id, resposta, identificador]);

    const retorno = { success: true, message: 'Obrigado por participar!' };
    if (atual.publicar) retorno.results = calcularResultados(id, atual.opcoes);
    return retorno;
  } finally {
    bloqueio.releaseLock();
  }
}

function prepararAbaVotos(aba) {
  if (aba.getLastRow() === 0) aba.appendRow(['DATA/HORA', 'ID ENQUETE', 'RESPOSTA', 'IDENTIFICADOR']);
}

function calcularResultados(id, opcoes) {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.ABA_VOTOS);
  const dados = aba ? aba.getDataRange().getValues() : [];
  const totais = {};
  let total = 0;
  opcoes.forEach(opcao => totais[opcao] = 0);
  for (let i = 1; i < dados.length; i++) {
    if (String(dados[i][1]).trim() === String(id)) {
      const resposta = String(dados[i][2]).trim();
      if (Object.prototype.hasOwnProperty.call(totais, resposta)) { totais[resposta]++; total++; }
    }
  }
  return {
    total: total,
    options: opcoes.map(opcao => ({
      option: opcao,
      votes: totais[opcao],
      percentage: total ? Math.round((totais[opcao] / total) * 100) : 0
    }))
  };
}

function responderJSONP(dados, callback) {
  const json = JSON.stringify(dados);
  if (callback && /^[a-zA-Z_$][0-9a-zA-Z_$.[\]]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/************************************************************
 * PLANILHA: menu, caixinhas e avisos (só para o Luciano)
 ************************************************************/
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Enquete AB')
    .addItem('Preparar caixinhas (1ª vez)', 'prepararCaixinhas')
    .addItem('Atualizar avisos', 'atualizarAvisos')
    .addToUi();
}

/** Cria os títulos (se faltarem), as caixinhas de STATUS e PUBLICAR, as descrições e os avisos. */
function prepararCaixinhas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let aba = ss.getSheetByName(CONFIG.ABA_ENQUETES);
  if (!aba) aba = ss.insertSheet(CONFIG.ABA_ENQUETES);
  const votos = ss.getSheetByName(CONFIG.ABA_VOTOS) || ss.insertSheet(CONFIG.ABA_VOTOS);
  prepararAbaVotos(votos);

  const titulos = aba.getRange(1, 1, 1, TITULOS.length);
  const atuais = titulos.getValues()[0];
  titulos.setValues([TITULOS.map((t, i) => String(atuais[i] || '').trim() || t)]);
  titulos.setBackground('#f3ead7').setFontColor('#000000').setFontWeight('bold');
  titulos.setNotes([DESCRICOES]);
  aba.setFrozenRows(1);

  const linhas = Math.max(aba.getMaxRows() - 1, 1);
  aba.getRange(2, COL.STATUS, linhas, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList([STATUS_ATIVA, STATUS_DESATIVADA], true).setAllowInvalid(true).build());
  aba.getRange(2, COL.PUBLICAR, linhas, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['SIM', 'NÃO'], true).setAllowInvalid(true).build());

  // Troca o que já estava escrito à mão pelo padrão da caixinha.
  const ultima = aba.getLastRow();
  if (ultima >= 2) {
    const status = aba.getRange(2, COL.STATUS, ultima - 1, 1).getValues()
      .map(l => [String(l[0] || '').trim() === '' ? '' : (ehAtiva_(l[0]) ? STATUS_ATIVA : STATUS_DESATIVADA)]);
    aba.getRange(2, COL.STATUS, ultima - 1, 1).setValues(status);
  }
  aba.setColumnWidth(COL.PERGUNTA, 320);
  aba.setColumnWidth(COL.AVISO, 320);
  atualizarAvisos();
  SpreadsheetApp.getUi().alert('Pronto! Agora STATUS e PUBLICAR RESULTADO têm caixinha.\nPasse o mouse nos títulos para ver o que é cada coluna.');
}

/** Quando o Luciano edita a aba Enquete: cria o ID, deixa só uma ATIVA e refaz os avisos. */
function onEdit(e) {
  if (!e || !e.range) return;
  const aba = e.range.getSheet();
  if (aba.getName() !== CONFIG.ABA_ENQUETES || e.range.getRow() < 2) return;

  for (let r = e.range.getRow(); r <= e.range.getLastRow(); r++) {
    const id = aba.getRange(r, COL.ID);
    const pergunta = String(aba.getRange(r, COL.PERGUNTA).getValue() || '').trim();
    if (pergunta && !String(id.getValue() || '').trim()) {
      id.setValue('E' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmm') + '-' + r);
    }
  }

  const col = e.range.getColumn();
  if (col <= COL.STATUS && e.range.getLastColumn() >= COL.STATUS && e.range.getNumRows() === 1) {
    const linhaEditada = e.range.getRow();
    if (ehAtiva_(aba.getRange(linhaEditada, COL.STATUS).getValue())) {
      const ultima = aba.getLastRow();
      for (let r = 2; r <= ultima; r++) {
        if (r !== linhaEditada && ehAtiva_(aba.getRange(r, COL.STATUS).getValue())) {
          aba.getRange(r, COL.STATUS).setValue(STATUS_DESATIVADA);
          SpreadsheetApp.getActive().toast('A enquete da linha ' + r + ' foi desativada (só uma fica no ar).', 'Enquete AB', 6);
        }
      }
    }
  }
  atualizarAvisos();
}

/** Coluna J: diz, linha por linha, se está no ar ou o que falta. */
function atualizarAvisos() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.ABA_ENQUETES);
  if (!aba || aba.getLastRow() < 2) return;
  const dados = aba.getRange(1, 1, aba.getLastRow(), COL.PUBLICAR).getValues();
  const noAr = enqueteNoAr_(dados);
  const avisos = [];
  const cores = [];
  for (let i = 1; i < dados.length; i++) {
    const linha = dados[i];
    const pergunta = String(linha[1] || '').trim();
    const opcoes = opcoesDaLinha_(linha);
    const vazia = !pergunta && !opcoes.length && !String(linha[7] || '').trim();
    let aviso = '';
    let cor = null;
    if (vazia) {
      aviso = '';
    } else if (noAr && noAr.indice === i) {
      aviso = '✅ NO AR no site (aparece em até 1 minuto)';
      cor = '#d9ead3';
    } else if (ehAtiva_(linha[7])) {
      const falta = [];
      if (!pergunta) falta.push('a pergunta');
      if (opcoes.length < 2) falta.push('pelo menos 2 opções (tem ' + opcoes.length + ')');
      aviso = falta.length ? '⚠️ ATIVA mas NÃO aparece: falta ' + falta.join(' e ') : '⚠️ Outra enquete está no ar';
      cor = '#fde2e1';
    } else {
      aviso = 'Desativada (não aparece)';
    }
    avisos.push([aviso]);
    cores.push([cor]);
  }
  aba.getRange(2, COL.AVISO, avisos.length, 1).setValues(avisos).setBackgrounds(cores);
}
