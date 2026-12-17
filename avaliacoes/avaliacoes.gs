// Planilha "Avaliacoes" (Google) — Extensões → Apps Script. Cópia guardada em 17/12/2026, colada pelo Luciano (feita com o GPT).
// Usada pelo site do consultor E pelo catálogo oficial ("☆ Avaliar"): doPost grava avaliação Pendente no topo; doGet?acao=listar devolve só as Aprovadas.
// A aba "Notas" desta mesma planilha é preenchida por outro script (Rotinas de Notas), que não está aqui.

const PLANILHA_ID = '1Mtr4oSgt7LHdmry7gQASHL6YUcgi4KV3a_jzV3gr_h8';
const NOME_ABA = 'Avaliacoes';

const CABECALHOS = [
  'Data',
  'Código',
  'Produto',
  'Nota',
  'Comentário',
  'Status'
];

function doGet(e) {
  const parametros = (e && e.parameter) || {};

  if (parametros.acao !== 'listar') {
    return responder({
      ok: true,
      mensagem: 'Serviço de avaliações ativo.'
    });
  }

  try {
    const aba = obterAba();
    const dados = aba.getDataRange().getValues();
    const avaliacoes = [];

    for (let i = 1; i < dados.length; i++) {
      const linha = dados[i];
      const status = String(linha[5] || '').trim().toLowerCase();

      if (status !== 'aprovado') continue;

      avaliacoes.push({
        data: linha[0] instanceof Date
          ? linha[0].toISOString()
          : String(linha[0] || ''),
        codigo: String(linha[1] || ''),
        produto: String(linha[2] || ''),
        nota: Number(linha[3]) || 0,
        comentario: String(linha[4] || '')
      });
    }

    const resultado = {
      ok: true,
      avaliacoes: avaliacoes
    };

    const callback = String(parametros.callback || '');

    if (/^[a-zA-Z_$][0-9a-zA-Z_$]{0,100}$/.test(callback)) {
      return ContentService
        .createTextOutput(callback + '(' + JSON.stringify(resultado) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return responder(resultado);

  } catch (erro) {
    return responder({
      ok: false,
      mensagem: String(erro)
    });
  }
}

function doPost(e) {
  const bloqueio = LockService.getScriptLock();

  try {
    const p = (e && e.parameter) || {};

    const codigo = String(p.codigo || '')
      .trim()
      .toUpperCase()
      .slice(0, 40);

    const produto = String(p.produto || '')
      .trim()
      .slice(0, 120);

    const nota = Number(p.nota);

    const comentario = String(p.comentario || '')
      .trim()
      .slice(0, 1000);

    if (
      !codigo ||
      !produto ||
      !Number.isInteger(nota) ||
      nota < 1 ||
      nota > 5
    ) {
      return responder({
        ok: false,
        mensagem: 'Preencha o produto, a nota de 1 a 5 e o comentário.'
      });
    }

    bloqueio.waitLock(10000);

    const aba = obterAba();

    // Insere a nova avaliação logo abaixo do cabeçalho.
    aba.insertRowBefore(2);

    aba.getRange(2, 1, 1, 6).setValues([[
      new Date(),
      codigo,
      produto,
      nota,
      comentario,
      'Pendente'
    ]]);

    return responder({
      ok: true,
      mensagem: 'Avaliação recebida e aguardando aprovação.'
    });

  } catch (erro) {
    return responder({
      ok: false,
      mensagem: String(erro)
    });

  } finally {
    if (bloqueio.hasLock()) {
      bloqueio.releaseLock();
    }
  }
}

function obterAba() {
  const planilha = SpreadsheetApp.openById(PLANILHA_ID);
  let aba = planilha.getSheetByName(NOME_ABA);

  if (!aba) {
    aba = planilha.insertSheet(NOME_ABA);
  }

  if (aba.getLastRow() === 0) {
    aba.appendRow(CABECALHOS);
    aba.setFrozenRows(1);
  }

  return aba;
}

function responder(objeto) {
  return ContentService
    .createTextOutput(JSON.stringify(objeto))
    .setMimeType(ContentService.MimeType.JSON);
}

// ORGANIZA AS AVALIAÇÕES DA MAIS RECENTE PARA A MAIS ANTIGA.
function ordenarAvaliacoesMaisRecentesPrimeiro() {
  const aba = obterAba();
  const ultimaLinha = aba.getLastRow();

  if (ultimaLinha <= 2) return;

  aba.getRange(2, 1, ultimaLinha - 1, 6)
    .sort({ column: 1, ascending: false });
}
