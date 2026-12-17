
/************************************************************
 * ARTESANAL BLUMENAU — SISTEMA DE ENQUETES
 * Planilhas: Enquete e Votos
 ************************************************************/

const CONFIG = {
  ABA_ENQUETES: 'Enquete',
  ABA_VOTOS: 'Votos'
};

/**
 * ENDPOINT PRINCIPAL
 * Consulta a enquete ativa ou registra um voto.
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = params.action || 'getPoll';

  let resultado;

  try {
    if (action === 'vote') {
      resultado = registrarVoto(params);
    } else {
      resultado = obterEnquete();
    }
  } catch (erro) {
    resultado = {
      success: false,
      message: erro.message || 'Erro ao processar a solicitação.'
    };
  }

  return responderJSONP(resultado, params.callback);
}

/**
 * LOCALIZA A ENQUETE ATIVA.
 */
function obterEnquete() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(CONFIG.ABA_ENQUETES);

  if (!aba) throw new Error('A aba Enquete não foi encontrada.');

  const dados = aba.getDataRange().getValues();

  if (dados.length < 2) {
    return { success: true, active: false };
  }

  for (let i = 1; i < dados.length; i++) {
    const linha = dados[i];

    const id = String(linha[0] || '').trim();
    const pergunta = String(linha[1] || '').trim();
    const status = String(linha[7] || '').trim().toUpperCase();
    const publicar = String(linha[8] || '').trim().toUpperCase();

    if (id && pergunta && status === 'ATIVA') {
      const opcoes = linha.slice(2, 7)
        .map(v => String(v || '').trim())
        .filter(v => v !== '');

      if (opcoes.length < 2 || opcoes.length > 5) {
        throw new Error('A enquete ativa precisa ter de 2 a 5 opções.');
      }

      const enquete = {
        success: true,
        active: true,
        id: id,
        question: pergunta,
        options: opcoes,
        publishResults: publicar === 'SIM'
      };

      if (enquete.publishResults) {
        enquete.results = calcularResultados(id, opcoes);
      }

      return enquete;
    }
  }

  return { success: true, active: false };
}

/**
 * REGISTRA UM VOTO.
 */
function registrarVoto(params) {
  const id = String(params.id || '').trim();
  const resposta = String(params.option || '').trim();
  const identificador = String(params.voter || '').trim();

  if (!id || !resposta || !identificador) {
    throw new Error('Dados do voto incompletos.');
  }

  const bloqueio = LockService.getScriptLock();
  bloqueio.waitLock(10000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const abaEnquetes = ss.getSheetByName(CONFIG.ABA_ENQUETES);
    const abaVotos = ss.getSheetByName(CONFIG.ABA_VOTOS);

    if (!abaEnquetes || !abaVotos) {
      throw new Error('Verifique as abas Enquete e Votos.');
    }

    const dados = abaEnquetes.getDataRange().getValues();
    let enqueteEncontrada = null;

    for (let i = 1; i < dados.length; i++) {
      if (String(dados[i][0]).trim() === id &&
          String(dados[i][7]).trim().toUpperCase() === 'ATIVA') {
        enqueteEncontrada = dados[i];
        break;
      }
    }

    if (!enqueteEncontrada) {
      throw new Error('Esta enquete não está mais ativa.');
    }

    const opcoes = enqueteEncontrada.slice(2, 7)
      .map(v => String(v || '').trim())
      .filter(v => v !== '');

    if (!opcoes.includes(resposta)) {
      throw new Error('Opção de voto inválida.');
    }

    prepararAbaVotos(abaVotos);

    const votos = abaVotos.getDataRange().getValues();

    for (let i = 1; i < votos.length; i++) {
      if (
        String(votos[i][1]).trim() === id &&
        String(votos[i][3]).trim() === identificador
      ) {
        throw new Error('Você já participou desta enquete.');
      }
    }

    abaVotos.appendRow([
      new Date(),
      id,
      resposta,
      identificador
    ]);

    const publicar =
      String(enqueteEncontrada[8]).trim().toUpperCase() === 'SIM';

    const retorno = {
      success: true,
      message: 'Obrigado por participar!'
    };

    if (publicar) {
      retorno.results = calcularResultados(id, opcoes);
    }

    return retorno;

  } finally {
    bloqueio.releaseLock();
  }
}

/**
 * CRIA OS CABEÇALHOS DA ABA VOTOS SE NECESSÁRIO.
 */
function prepararAbaVotos(aba) {
  if (aba.getLastRow() === 0) {
    aba.appendRow([
      'DATA/HORA',
      'ID ENQUETE',
      'RESPOSTA',
      'IDENTIFICADOR'
    ]);
  }
}

/**
 * CALCULA QUANTIDADE E PORCENTAGEM DOS VOTOS.
 */
function calcularResultados(id, opcoes) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const aba = ss.getSheetByName(CONFIG.ABA_VOTOS);

  const dados = aba.getDataRange().getValues();
  const totais = {};
  let total = 0;

  opcoes.forEach(opcao => totais[opcao] = 0);

  for (let i = 1; i < dados.length; i++) {
    if (String(dados[i][1]).trim() === String(id)) {
      const resposta = String(dados[i][2]).trim();

      if (Object.prototype.hasOwnProperty.call(totais, resposta)) {
        totais[resposta]++;
        total++;
      }
    }
  }

  return {
    total: total,
    options: opcoes.map(opcao => ({
      option: opcao,
      votes: totais[opcao],
      percentage: total
        ? Math.round((totais[opcao] / total) * 100)
        : 0
    }))
  };
}

/**
 * RETORNA OS DADOS EM JSONP PARA O CATÁLOGO.
 */
function responderJSONP(dados, callback) {
  const json = JSON.stringify(dados);

  if (callback && /^[a-zA-Z_$][0-9a-zA-Z_$.[\]]*$/.test(callback)) {
    return ContentService
      .createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}
