// Projeto solto "Rotinas de Notas" (Google Drive). Cópia guardada em 17/12/2026, colada pelo Luciano. Endereço = NOTAS_APROVADAS_URL no wrangler.jsonc.
/**
 * ROTINA DE NOTAS DO CONSULTOR AB
 * - Cria a aba "Notas" na planilha Avaliacoes (não mexe na aba Avaliacoes).
 * - Todo dia de manhã lê o catálogo do site e, se aparecer nota nova, cria uma linha "Pendente"
 *   com a sugestão de grupo e manda um e-mail para você.
 * - Você aprova ou reprova na aba. O consultor só usa as notas APROVADAS no grupo "Mar".
 *
 * Depois de colar: rode a função "configurar" (uma vez só) e, no relógio (Acionadores),
 * crie um acionador diário para a função "verificarNotasNovas".
 */

const PLANILHA_ID = '1Mtr4oSgt7LHdmry7gQASHL6YUcgi4KV3a_jzV3gr_h8';
const CATALOGO_URL = 'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';
const ABA = 'Notas';
const CABECALHO = ['Data', 'Nota', 'Perfumes', 'Grupo', 'Status'];
const GRUPOS = ['Mar', 'Nenhum'];
const STATUS = ['Pendente', 'Aprovado', 'Reprovado'];

/** Rode UMA vez: cria a aba e preenche as notas de hoje. A rotina diária é ligada no relógio (Acionadores). */
function configurar() {
  const aba = obterAba_();
  const notas = lerNotasDoCatalogo_();
  const jaTem = notasDaAba_(aba);
  const linhas = [];
  Object.keys(notas).sort().forEach(function (chave) {
    if (jaTem[chave]) return;
    const item = notas[chave];
    const grupo = sugerirGrupo_(item.nome);
    // Notas que já existem hoje entram aprovadas (você não precisa aprovar tudo de novo).
    linhas.push([new Date(), item.nome, item.codigos.join(', '), grupo, 'Aprovado']);
  });
  if (linhas.length) aba.getRange(aba.getLastRow() + 1, 1, linhas.length, CABECALHO.length).setValues(linhas);
  aplicarListas_(aba);

  Logger.log('Pronto: ' + linhas.length + ' notas cadastradas. Agora ligue a rotina diária no relógio (Acionadores).');
}

/** Rotina diária: procura notas novas no catálogo e avisa por e-mail. */
function verificarNotasNovas() {
  const aba = obterAba_();
  const notas = lerNotasDoCatalogo_();
  const jaTem = notasDaAba_(aba);
  const novas = [];
  Object.keys(notas).sort().forEach(function (chave) {
    if (jaTem[chave]) return;
    const item = notas[chave];
    novas.push([new Date(), item.nome, item.codigos.join(', '), sugerirGrupo_(item.nome), 'Pendente']);
  });
  if (!novas.length) return;
  aba.getRange(aba.getLastRow() + 1, 1, novas.length, CABECALHO.length).setValues(novas);
  aplicarListas_(aba);

  const texto = novas.map(function (l) {
    return '- ' + l[1] + ' (' + l[2] + ') — sugestão de grupo: ' + l[3];
  }).join('\n');
  MailApp.sendEmail(
    Session.getEffectiveUser().getEmail(),
    'Consultor AB: ' + novas.length + ' nota(s) nova(s) para aprovar',
    'Apareceram notas novas no catálogo:\n\n' + texto +
    '\n\nAbra a planilha Avaliacoes, aba "Notas", confira o Grupo e mude o Status para Aprovado ou Reprovado.\n' +
    'Enquanto estiver Pendente, o consultor continua como está.\n' +
    'https://docs.google.com/spreadsheets/d/' + PLANILHA_ID + '/edit'
  );
}

/** Endereço lido pelo consultor: só as notas APROVADAS, por grupo. */
function doGet() {
  const aba = obterAba_();
  const dados = aba.getDataRange().getDisplayValues();
  const grupos = { mar: [] };
  for (let i = 1; i < dados.length; i++) {
    const nota = String(dados[i][1] || '').trim();
    const grupo = normalizar_(dados[i][3]);
    const status = normalizar_(dados[i][4]);
    if (nota && status === 'aprovado' && grupo === 'mar') grupos.mar.push(nota);
  }
  return ContentService.createTextOutput(JSON.stringify({ grupos: grupos }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------- partes internas ----------

function obterAba_() {
  const planilha = SpreadsheetApp.openById(PLANILHA_ID);
  let aba = planilha.getSheetByName(ABA);
  if (!aba) {
    aba = planilha.insertSheet(ABA);
    aba.getRange(1, 1, 1, CABECALHO.length).setValues([CABECALHO]).setFontWeight('bold');
    aba.setFrozenRows(1);
  }
  return aba;
}

function aplicarListas_(aba) {
  const ultima = Math.max(aba.getLastRow(), 2);
  aba.getRange(2, 4, ultima - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(GRUPOS, true).build()
  );
  aba.getRange(2, 5, ultima - 1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).build()
  );
}

function notasDaAba_(aba) {
  const mapa = {};
  const dados = aba.getDataRange().getDisplayValues();
  for (let i = 1; i < dados.length; i++) {
    const chave = normalizar_(dados[i][1]);
    if (chave) mapa[chave] = true;
  }
  return mapa;
}

/** Lê o catálogo do site e devolve { notaNormalizada: { nome, codigos[] } }. */
function lerNotasDoCatalogo_() {
  const resposta = UrlFetchApp.fetch(CATALOGO_URL, { muteHttpExceptions: true, followRedirects: true });
  if (resposta.getResponseCode() !== 200) throw new Error('Catálogo não respondeu: ' + resposta.getResponseCode());
  let dados = JSON.parse(resposta.getContentText());
  if (!Array.isArray(dados)) dados = dados.rows || dados.data || [];
  if (!dados.length) throw new Error('Catálogo vazio');

  const cab = dados[0].map(function (h) { return normalizar_(h).replace(/[^a-z0-9]/g, ''); });
  const colCodigo = acharColuna_(cab, 'codigo', 0);
  const colNotas = acharColuna_(cab, 'nota', 6);

  const notas = {};
  for (let i = 1; i < dados.length; i++) {
    const codigo = String(dados[i][colCodigo] || '').trim();
    const texto = String(dados[i][colNotas] || '');
    if (!codigo || !texto) continue;
    separarNotas_(texto).forEach(function (nome) {
      const chave = normalizar_(nome);
      if (chave.length < 2) return;
      if (!notas[chave]) notas[chave] = { nome: nome, codigos: [] };
      if (notas[chave].codigos.indexOf(codigo) < 0) notas[chave].codigos.push(codigo);
    });
  }
  return notas;
}

function acharColuna_(cab, nome, padrao) {
  for (let i = 0; i < cab.length; i++) if (cab[i] === nome || cab[i] === nome + 's') return i;
  for (let i = 0; i < cab.length; i++) if (cab[i].indexOf(nome) >= 0) return i;
  return padrao;
}

/** Mesmo jeito que o consultor separa as notas: topo/saída, coração e fundo. */
function separarNotas_(texto) {
  const partes = [
    /notas?\s+de\s+(?:topo|sa[ií]da)\s*(?:s[aã]o)?\s*:\s*([^.]+)/i,
    /notas?\s+de\s+cora[çc][aã]o\s*(?:s[aã]o)?\s*:\s*([^.]+)/i,
    /notas?\s+de\s+fundo\s*(?:s[aã]o)?\s*:\s*([^.]+)/i
  ];
  const saida = [];
  partes.forEach(function (re) {
    const m = texto.match(re);
    if (!m) return;
    m[1].trim().replace(/\.+$/, '').replace(/\s+e\s+/gi, ', ').split(/[,;]+/).forEach(function (p) {
      const nome = p.trim();
      if (nome) saida.push(nome);
    });
  });
  return saida;
}

/** Sugestão automática (você confere): palavras de mar → "Mar"; o resto → "Nenhum". */
function sugerirGrupo_(nome) {
  const n = normalizar_(nome);
  if (/(ocean|aquatic|marinh|maresia|salin|brisa marinha|\balgas?\b)/.test(n) || n === 'sal' || n === 'sal marinho') return 'Mar';
  return 'Nenhum';
}

function normalizar_(texto) {
  return String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}