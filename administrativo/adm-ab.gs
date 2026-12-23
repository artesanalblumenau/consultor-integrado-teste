/**
 * ADM AB — planilha administrativa do Luciano (16/12/2026).
 * Menu "Administrativo AB": backup de segurança, publicações, teste de carga, conferir o site.
 *
 * SEGURANÇA
 * - A chave do GitHub fica só em Configurações do projeto → Propriedades do script → GITHUB_TOKEN.
 *   Nunca numa célula, nunca em mensagem.
 * - Este código NÃO muda o site: só cria "marcas" (commit sem nenhuma alteração de arquivo) e branches de backup.
 *   Ele recusa qualquer outra branch e qualquer outro nome de backup.
 * - A cópia da PEFUMES só LÊ a planilha original; nunca escreve nela.
 */

const REPO = 'artesanalblumenau/consultor-integrado-teste';
const BRANCH_SITE = 'consultor-integrado-teste';
const BRANCH_CARGA = 'teste-carga-20261204';
const SITE = 'https://catalogo.artesanalblumenau.workers.dev';
const FUSO = 'America/Sao_Paulo';
const BRANCHES_PERMITIDAS = [BRANCH_SITE, BRANCH_CARGA];
// Lista de tarefas (Luciano 19/12): arquivo próprio num ramo que NÃO publica o site.
const BRANCH_TAREFAS = 'tarefas';
const ARQUIVO_TAREFAS = 'tarefas/tarefas.json';
// Cópia de segurança da planilha dos perfumes (Luciano 23/12, tarefa 45). O site lê a PEFUMES por este ID.
const PEFUMES_ID = '1ju4dgAVoEcqjLhkr345CR-2NxXu1zD1RCzfRPxVGgmo';
const PEFUMES_ABA = 43334183;
const PASTA_COPIAS = 'Copias de seguranca PEFUMES';
const COPIAS_GUARDADAS = 12;
// Manual do Luciano (23/12, tarefa 43): fica no mesmo ramo da lista de tarefas, que não publica o site. O Claude atualiza lá.
const ARQUIVO_MANUAL = 'manual/manual.pdf'; // já pronto, com capa e índice clicável (feito pelo manual/gerar.py)
const NOME_MANUAL = 'Manual do site - Artesanal Blumenau.pdf';
const PASTA_MANUAL = 'Manual do site AB';

// ---------------------------------------------------------------- menu
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Administrativo AB')
    .addItem('1. Fazer backup de segurança', 'fazerBackupSeguranca')
    .addItem('2. Ver publicações (com e sem backup)', 'verPublicacoes')
    .addItem('3. Rodar teste de carga', 'rodarTesteCarga')
    .addItem('4. Ver resultado do último teste de carga', 'verResultadoTesteCarga')
    .addItem('5. Conferir se o site está no ar', 'conferirSite')
    .addItem('6. Atualizar lista de tarefas', 'atualizarTarefas')
    .addItem('7. Fazer cópia de segurança da PEFUMES', 'copiarPefumes')
    .addItem('8. Baixar o manual', 'baixarManual')
    .addSeparator()
    .addItem('Atualizar descrições (Para que serve)', 'atualizarDescricoes')
    .addItem('Arrumar aparência das abas', 'arrumarAparencia')
    .addItem('Preparar a planilha (1ª vez)', 'prepararPlanilha')
    .addItem('Conferir a chave do GitHub', 'conferirChave')
    .addItem('Ligar ou desligar a cópia automática da PEFUMES', 'copiaAutomaticaPefumes')
    .addToUi();
}

// ---------------------------------------------------------------- preparar
function prepararPlanilha() {
  const ss = SpreadsheetApp.getActive();
  const inicio = aba_('Início');
  const linksAntigos = {}; // não perder os links que o Luciano já colou
  if (inicio.getLastRow() > 0) inicio.getRange(1, 1, inicio.getLastRow(), 2).getValues().forEach(function (l) {
    if (l[0] && l[1] && String(l[1]).indexOf('(cole aqui') < 0) linksAntigos[l[0]] = l[1];
  });
  inicio.clear();
  const linhas = [
    ['ADM AB — Administrativo do site do consultor', ''],
    ['', ''],
    ['Como usar', 'Menu "Administrativo AB" lá em cima. Cada ação fica anotada na aba Histórico.'],
    ['1. Backup de segurança', 'Só depois de testar o site e ver que está tudo certo. Marca a versão que está no ar.'],
    ['2. Publicações', 'Lista as últimas publicações e mostra quais já têm backup de segurança.'],
    ['3 e 4. Teste de carga', 'O 3 dispara (50 clientes ao mesmo tempo). Espere uns 3 minutos e use o 4 para ver o resultado.'],
    ['5. Conferir o site', 'Abre o site e faz uma pergunta de preço (sem gastar a IA).'],
    ['', ''],
    ['Atalhos', ''],
    ['Site do consultor', SITE],
    ['Voltar versão (Cloudflare → Implantações → Ver histórico)', 'https://dash.cloudflare.com/b7099357914589c072e57e9bebb40b4c/workers/services/view/catalogo/production/deployments'],
    ['GitHub (branch do site)', 'https://github.com/' + REPO + '/tree/' + BRANCH_SITE],
    ['GitHub Actions (publicações e testes)', 'https://github.com/' + REPO + '/actions'],
    ['Planilha MENSAGENS DO SITE', '(cole aqui o link)'],
    ['Planilha Fidelidade AB', '(cole aqui o link)'],
    ['Planilha Caderno de Perguntas AB', '(cole aqui o link)'],
    ['Planilha 5 MAIS VISTOS', '(cole aqui o link)'],
  ];
  linhas.forEach(function (l) { if (linksAntigos[l[0]]) l[1] = linksAntigos[l[0]]; });
  inicio.getRange(1, 1, linhas.length, 2).setValues(linhas);
  inicio.getRange('A1').setFontSize(14).setFontWeight('bold');
  inicio.getRange('A3:A17').setFontWeight('bold');
  inicio.setColumnWidth(1, 380);
  inicio.setColumnWidth(2, 700);
  atualizarDescricoes_(inicio);

  cabecalho_(aba_('Histórico'), ['Data', 'Ação', 'Resultado', 'Detalhe']);
  cabecalho_(aba_('Publicações'), ['Data', 'O que foi publicado', 'Código', 'Tem backup de segurança?']);
  cabecalho_(aba_('Testes de carga'), ['Data do teste', 'Atendidos', 'Espera típica', '95% até', 'Mais lento', 'Mais rápido', 'IA', 'Plano C', 'Busca por cheiro', 'Erros', 'Conversa completa', 'Nº do teste no GitHub']);

  const padrao = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
  if (padrao && ss.getSheets().length > 1 && padrao.getLastRow() === 0) ss.deleteSheet(padrao);
  ss.setActiveSheet(inicio);
  avisar_('Planilha preparada. Agora coloque a chave do GitHub (passo a passo do Claude) e use "Conferir a chave do GitHub".');
}

// ---------------------------------------------------------------- descrições (aba Início, coluna C)
const DESCRICOES = [
  ['Site do consultor', 'Site OFICIAL (desde 18/12/2026): é o que os clientes usam. Toda publicação aparece aqui.'],
  ['Voltar versão (Cloudflare → Implantações → Ver histórico)', 'Se o site der problema: procurar a versão "BACKUP DE SEGURANCA OK - data" → três pontinhos → Reverter. Volta em ~1 minuto.'],
  ['GitHub (branch do site)', 'Onde fica o código do site. Gravar aqui PUBLICA. Você só sobe fotos de perfume e banners; o resto, com o Claude. Botão verde Code → Download ZIP = cópia para guardar no computador.'],
  ['GitHub Actions (publicações e testes)', 'Mostra se cada publicação e cada teste deu certo (✓ verde) ou falhou (✗ vermelho).'],
  ['Planilha MENSAGENS DO SITE', 'Letreiro do site + LIGA/DESLIGA DO CONSULTOR: linha "Consultor", coluna STATUS = ATIVO ou DESATIVADO (vale em até 1 minuto). Reserva: CONSULTOR_ATIVO na Cloudflare.'],
  ['Planilha Fidelidade AB', 'Programa de fidelidade (10 perfumes em um ano = 1 de 60 ml). Aba Config: B1 = data de início; B2 = ATIVO/DESATIVADO (programa no site); B3 = mensagem de boas-vindas no Excel. Saldos: amarelo = tem brinde. Aba Mensagens: nunca apagar a aba inteira. Manual: fidelidade/MANUAL-FIDELIDADE.md no GitHub.'],
  ['Planilha Caderno de Perguntas AB', 'Aba Caderno: perguntas que o consultor não soube. Status APROVADO + "Resposta aprovada" + "Palavras que o cliente usa" = o consultor responde sozinho (vale em até 10 min). IGNORAR/EXCLUIR para limpar. Aba Conversas: tudo o que os clientes perguntam (B1 = ATIVADO/DESATIVADO); caixinha "Mandar para o Caderno".'],
  ['Planilha 5 MAIS VISTOS', 'Estatísticas (visitas, fotos, carrinhos) e "Os mais vistos". Aba CHAVE, B1: ATIVADO = o site do consultor conta; DESATIVADO = não conta (para os testes não bagunçarem). O catálogo oficial conta sempre. Deixe ATIVADO (o consultor é o site oficial desde 18/12/2026).'],
  ['Planilha do catálogo (perfumes)', 'Lista dos perfumes que o site e o consultor mostram (preço, volumes, notas, disponibilidade). Perfume que ainda não chegou: Disponibilidade = "Em breve". Coluna "Imagem" é opcional.'],
  ['Cópias de segurança da PEFUMES', 'Pasta "Copias de seguranca PEFUMES" no seu Google Drive (menu 7). Guarda as 12 mais novas. Para recuperar: abrir a cópia, copiar o que se perdeu e colar na PEFUMES de verdade. Nunca apagar a PEFUMES nem pôr a cópia no lugar dela: o site só lê a original.'],
  ['Manual do site', 'Menu 8 (Baixar o manual): explica cada planilha, o GitHub, os temas, a fidelidade e o que fazer se der problema. O menu sempre pega a versão mais nova.'],
  ['Planilha Avaliacoes (aba Notas)', 'Notas novas: o script "Rotinas de Notas" cria a linha "Pendente" e manda e-mail. Aprovado + grupo "Mar" = entra no cheiro de mar do consultor. Nunca apagar linha da aba Notas.'],
  ['Chave do GitHub desta planilha', 'Fica em Extensões → Apps Script → Configurações do projeto → Propriedades do script → GITHUB_TOKEN. Nunca em célula nem em mensagem. Se desconfiar: apagar no GitHub (Settings → Developer settings → Fine-grained tokens → Delete).'],
];

function atualizarDescricoes() {
  atualizarDescricoes_(aba_('Início'));
  avisar_('Descrições atualizadas na coluna C da aba Início. Os links da coluna B não foram mexidos.');
}

function atualizarDescricoes_(inicio) {
  const total = Math.max(inicio.getLastRow(), 1);
  const rotulos = inicio.getRange(1, 1, total, 1).getValues().map(function (l) { return String(l[0]); });
  inicio.getRange(9, 3).setValue('Para que serve').setFontWeight('bold');
  DESCRICOES.forEach(function (d) {
    let linha = rotulos.indexOf(d[0]) + 1;
    if (!linha) { // linha nova no fim, sem mexer nas outras
      linha = inicio.getLastRow() + 1;
      inicio.getRange(linha, 1, 1, 2).setValues([[d[0], d[0].indexOf('Chave') === 0 ? '' : '(cole aqui o link)']]);
      inicio.getRange(linha, 1).setFontWeight('bold');
      rotulos[linha - 1] = d[0];
    }
    inicio.getRange(linha, 3).setValue(d[1]).setWrap(true);
  });
  inicio.setColumnWidth(3, 620);
}

// ---------------------------------------------------------------- 1. backup
function fazerBackupSeguranca() {
  const ui = SpreadsheetApp.getUi();
  const topo = gh_('GET', '/commits/' + BRANCH_SITE);
  const msgTopo = String(topo.commit.message).split('\n')[0];
  if (/^BACKUP DE SEGURANCA OK/.test(msgTopo)) {
    avisar_('Está tudo certo: a versão que está no ar já tem backup de segurança.\n\n' + msgTopo + '\n\nNão precisa fazer outro.');
    historico_('Backup de segurança', 'Já tinha', msgTopo);
    return;
  }
  const quando = dataBr_(topo.commit.committer.date);
  const resp = ui.alert('Fazer backup de segurança',
    'Versão que está no ar agora (publicada em ' + quando + '):\n"' + msgTopo + '"\n\n' +
    'Só confirme se você já testou o site e está tudo certo.\n\nFazer o backup de segurança desta versão?',
    ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { historico_('Backup de segurança', 'Cancelado', ''); return; }

  const agora = new Date();
  const mensagem = 'BACKUP DE SEGURANCA OK - ' + Utilities.formatDate(agora, FUSO, "dd/MM/yyyy HH'h'mm") + ' - versao conferida pelo Luciano';
  const nomeBackup = 'backup-seguranca-ok-' + Utilities.formatDate(agora, FUSO, 'yyyyMMdd-HHmm');
  const sha = marcaSemMudanca_(BRANCH_SITE, mensagem);
  try {
    criarBackup_(nomeBackup, sha);
  } catch (e) {
    historico_('Backup de segurança', 'Marca feita, branch NÃO', e.message);
    avisar_('A marca "' + mensagem + '" foi feita, mas a branch de backup não foi criada (' + e.message + ').\nChame o Claude para conferir.');
    return;
  }
  historico_('Backup de segurança', 'Feito', nomeBackup + ' (' + sha.slice(0, 7) + ')');
  try { atualizarPublicacoes_(); } catch (e) { /* a lista se atualiza no item 2 */ }
  avisar_('Backup de segurança feito!\n\nNome: ' + nomeBackup + '\nNa Cloudflare, procure a versão com a mensagem:\n' + mensagem +
    '\n\n(O "Workers Builds" desta marca pode aparecer como falha no GitHub: é normal.)');
}

// ---------------------------------------------------------------- 2. publicações
function verPublicacoes() {
  const r = atualizarPublicacoes_();
  SpreadsheetApp.getActive().setActiveSheet(aba_('Publicações'));
  historico_('Ver publicações', r.semBackup ? 'Falta backup' : 'Em dia', r.texto);
  avisar_(r.texto);
}

/** Refaz a aba Publicações (sem mensagem). Usado pelo item 2, pelo backup e pelo "Arrumar aparência". */
function atualizarPublicacoes_() {
  const lista = gh_('GET', '/commits?sha=' + BRANCH_SITE + '&per_page=40');
  let coberto = false; // a lista vem da mais nova para a mais antiga: depois de achar um backup, as mais antigas estão cobertas
  const linhas = [];
  let semBackup = 0;
  lista.forEach(function (c) {
    const msg = String(c.commit.message).split('\n')[0];
    const ehBackup = /^BACKUP DE SEGURANCA OK/.test(msg);
    if (ehBackup) coberto = true;
    const situacao = ehBackup ? 'BACKUP DE SEGURANÇA' : (coberto ? 'Sim' : 'NÃO');
    if (!ehBackup && !coberto) semBackup++;
    linhas.push([dataBr_(c.commit.committer.date), msg.slice(0, 140), c.sha.slice(0, 7), situacao]);
  });
  const aba = aba_('Publicações');
  cabecalho_(aba, ['Data', 'O que foi publicado', 'Código', 'Tem backup de segurança?']);
  if (aba.getLastRow() > 1) {
    aba.getRange(2, 1, aba.getLastRow() - 1, aba.getMaxColumns()).clearContent();
    linhasNormais_(aba, 2, aba.getLastRow() - 1);
  }
  if (linhas.length) {
    aba.getRange(2, 1, linhas.length, 4).setValues(linhas);
    linhas.forEach(function (l, i) {
      if (l[3] === 'NÃO') aba.getRange(i + 2, 1, 1, 4).setBackground('#fde2e1');
      if (l[3].indexOf('BACKUP') >= 0) aba.getRange(i + 2, 1, 1, 4).setBackground('#d9ead3');
    });
  }
  const texto = semBackup ? semBackup + ' publicação(ões) ainda SEM backup de segurança (em vermelho).' : 'Tudo o que está no ar já tem backup de segurança.';
  return { semBackup: semBackup, texto: texto };
}

// ---------------------------------------------------------------- 3 e 4. teste de carga
function rodarTesteCarga() {
  const ui = SpreadsheetApp.getUi();
  const resp = ui.alert('Rodar teste de carga',
    'Manda 50 perguntas ao mesmo tempo para o site oficial (não publica nada; gasta um pouco da cota do Google).\n\n' +
    'Antes: o consultor está ATIVO na planilha MENSAGENS DO SITE?\n\nRodar agora?', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { historico_('Teste de carga', 'Cancelado', ''); return; }
  const mensagem = 'Teste de carga pela planilha ADM AB - ' + Utilities.formatDate(new Date(), FUSO, "dd/MM/yyyy HH'h'mm");
  const sha = marcaSemMudanca_(BRANCH_CARGA, mensagem);
  historico_('Teste de carga', 'Disparado', sha.slice(0, 7));
  avisar_('Teste de carga disparado!\n\nEspere uns 3 minutos e use "4. Ver resultado do último teste de carga".');
}

function verResultadoTesteCarga() {
  const runs = gh_('GET', '/actions/runs?branch=' + BRANCH_CARGA + '&per_page=1').workflow_runs || [];
  if (!runs.length) { avisar_('Nenhum teste de carga encontrado.'); return; }
  const run = runs[0];
  if (run.status !== 'completed') { avisar_('O teste ainda está rodando. Tente de novo em 1 ou 2 minutos.'); return; }
  const aba = aba_('Testes de carga');
  const jaTem = aba.getLastRow() > 1 && aba.getRange(2, 12, aba.getLastRow() - 1, 1).getValues().some(function (l) { return String(l[0]) === String(run.id); });
  if (jaTem) { SpreadsheetApp.getActive().setActiveSheet(aba); avisar_('Este teste já está na aba "Testes de carga".'); return; }

  const jobs = gh_('GET', '/actions/runs/' + run.id + '/jobs').jobs || [];
  if (!jobs.length) { avisar_('Não achei o registro do teste no GitHub.'); return; }
  const log = registroDoJob_(jobs[0].id);
  const degrau = jsonDaLinha_(log, '"nome":"50 clientes"');
  const conversa = jsonDaLinha_(log, '"perguntouGenero"');
  if (!degrau) {
    historico_('Ver resultado do teste', 'Sem resultado', 'teste ' + run.id + ' (' + run.conclusion + ')');
    avisar_('O teste terminou, mas sem resultado (' + run.conclusion + '). Veja no GitHub Actions ou chame o Claude.');
    return;
  }
  const pm = degrau.porModelo || {};
  let ia = 0;
  Object.keys(pm).forEach(function (k) { if (/gemini|gemma/i.test(k)) ia += pm[k]; });
  const t = degrau.tempoMs || {};
  const erros = (degrau.total || 0) - (degrau.ok || 0);
  const conv = explicarConversa_(conversa, jsonDaLinha_(log, 'REGRA 2+1 QUEBRADA'));
  const linha = [dataBr_(run.created_at), degrau.ok + '/' + degrau.total, seg_(t.mediana), seg_(t.p95), seg_(t.max), seg_(t.min),
    ia, pm['backend-plano-c'] || 0, pm['backend-busca-cheiro'] || 0, erros ? erros + ' ' + JSON.stringify(degrau.falhas) : 0, conv, String(run.id)];
  aba.insertRowAfter(1);
  linhasNormais_(aba, 2, 1);
  aba.getRange(2, 1, 1, linha.length).setValues([linha]);
  if (erros) aba.getRange(2, 1, 1, linha.length).setBackground('#fde2e1');
  if (conv !== '-' && conv.indexOf('2+1 certa') < 0) aba.getRange(2, 11).setBackground('#fde2e1'); // conversa com problema: célula vermelha
  SpreadsheetApp.getActive().setActiveSheet(aba);
  historico_('Ver resultado do teste', erros ? 'Com erros' : 'OK', linha[1] + ', espera típica ' + linha[2]);
  avisar_('Resultado: ' + linha[1] + ' atendidos, espera típica ' + linha[2] + ', 95% até ' + linha[3] + '.\nEstá na aba "Testes de carga".');
}

// ---------------------------------------------------------------- 5. conferir o site
function conferirSite() {
  const problemas = [];
  let pagina = 0;
  try {
    const r = UrlFetchApp.fetch(SITE + '/?conferir=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
    pagina = r.getResponseCode();
    if (pagina !== 200 || r.getContentText().indexOf('Artesanal Blumenau') < 0) problemas.push('página do site respondeu ' + pagina);
  } catch (e) { problemas.push('página do site não abriu (' + e.message + ')'); }

  let chat = '';
  try {
    const inicio = Date.now();
    const r = UrlFetchApp.fetch(SITE + '/api/chat', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'X-AB-Session-ID': 'vigia-adm-' + Date.now() }, // "vigia" = não vai para o Caderno nem para a aba Conversas
      payload: JSON.stringify({ message: 'quanto custa o ABM060?', history: [], flow: 'idle', step: 'welcome' }),
    });
    const seg = ((Date.now() - inicio) / 1000).toFixed(1) + ' s';
    let corpo = {};
    try { corpo = JSON.parse(r.getContentText()); } catch (e) { /* não era JSON */ }
    const texto = String(corpo.replyText || '');
    if (r.getResponseCode() === 503 && corpo.code === 'CONSULTANT_DISABLED') problemas.push('o consultor está DESLIGADO (MENSAGENS DO SITE ou Cloudflare)');
    else if (r.getResponseCode() !== 200 || texto.indexOf('R$') < 0) problemas.push('chat respondeu ' + r.getResponseCode() + ' sem o preço');
    chat = 'chat em ' + seg + (texto ? ': ' + texto.replace(/\s+/g, ' ').slice(0, 90) : '');
  } catch (e) { problemas.push('chat não respondeu (' + e.message + ')'); }

  const ok = problemas.length === 0;
  historico_('Conferir o site', ok ? 'OK' : 'COM PROBLEMA', ok ? chat : problemas.join('; '));
  avisar_(ok ? 'Site no ar e respondendo.\n\n' + chat : 'Atenção:\n- ' + problemas.join('\n- ') + '\n\nSe o site estiver fora, use o atalho "Voltar versão" da aba Início ou chame o Claude.');
}

function conferirChave() {
  const repo = gh_('GET', '');
  const pode = repo.permissions && repo.permissions.push;
  historico_('Conferir a chave', pode ? 'OK' : 'Sem permissão de gravar', repo.full_name);
  avisar_(pode ? 'Chave do GitHub OK: acesso ao ' + repo.full_name + '.' :
    'A chave abre o ' + repo.full_name + ', mas sem permissão de gravar.\nNo GitHub, a chave precisa de "Contents: Read and write" e "Actions: Read-only".');
}

// ---------------------------------------------------------------- 6. lista de tarefas (Luciano 19/12)
// A lista mora no arquivo tarefas/tarefas.json, no ramo "tarefas" do GitHub (esse ramo NÃO publica o site).
// O menu 6: (1) grava o que o Luciano mudou na aba "Tarefas" (Situação, ou tarefa nova numa linha sem Nº);
// (2) lê a lista de novo (com o que o Claude marcou) e redesenha a aba: o que falta em cima, feito em verde embaixo.
// A linha "Backup de segurança da versão no ar" é automática: aparece só quando falta (some depois do menu 1).
const SITUACOES = { falta: '⏳ Falta', esperando: '⏸️ Esperando', ideia: '💡 Ideia', feito: '✅ Feito', tirada: '❌ Tirar' };
const TITULOS_TAREFAS = ['Nº', 'Tarefa', 'Quem', 'Quando', 'Situação', 'Data'];

function atualizarTarefas() {
  const arq = lerTarefas_();
  const aba = aba_('Tarefas');
  const hoje = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy');
  const linhas = aba.getLastRow() > 2 ? aba.getRange(3, 1, aba.getLastRow() - 2, 7).getDisplayValues() : [];
  const r = mesclarTarefas_(arq.dados, linhas, hoje);
  if (r.mudancas.length) {
    r.dados.atualizado = Utilities.formatDate(new Date(), FUSO, "dd/MM/yyyy HH'h'mm");
    gravarTarefas_(r.dados, arq.sha, 'Tarefas pela ADM AB (Luciano): ' + r.mudancas.join('; ').slice(0, 200));
  }
  let backupFalta = false;
  try { backupFalta = !/^BACKUP DE SEGURANCA OK/.test(String(gh_('GET', '/commits/' + BRANCH_SITE).commit.message)); } catch (e) { /* sem a linha automática */ }
  const tabela = montarTabelaTarefas_(r.dados, backupFalta);
  desenharTarefas_(aba, tabela);
  SpreadsheetApp.getActive().setActiveSheet(aba);
  historico_('Lista de tarefas', r.mudancas.length ? 'Gravado' : 'Atualizada', r.mudancas.join('; ') || ('faltam ' + tabela.faltam));
  avisar_((r.mudancas.length ? 'Gravei o que você mudou:\n- ' + r.mudancas.join('\n- ') + '\n\n' : '') +
    'Faltam ' + tabela.faltam + ' tarefa(s). Estão na aba "Tarefas".');
}

/** Junta o que está na aba (o Luciano mudou) com o arquivo. Não mexe no arquivo original; devolve uma cópia. */
function mesclarTarefas_(dadosOriginais, linhasDaAba, hoje) {
  const dados = JSON.parse(JSON.stringify(dadosOriginais));
  const porNumero = {};
  let maior = 0;
  dados.tarefas.forEach(function (t) { porNumero[String(t.n)] = t; if (Number(t.n) > maior) maior = Number(t.n); });
  const chavePorTexto = {};
  Object.keys(SITUACOES).forEach(function (k) { chavePorTexto[SITUACOES[k]] = k; });
  const mudancas = [];
  (linhasDaAba || []).forEach(function (l) {
    const n = String(l[0] == null ? '' : l[0]).trim();
    const tarefa = String(l[1] == null ? '' : l[1]).trim();
    const chave = chavePorTexto[String(l[4] == null ? '' : l[4]).trim()] || '';
    // Coluna G (escondida) = a Situação como estava quando a aba foi desenhada. Só é mudança do Luciano
    // se a Situação for diferente dela; assim uma aba antiga não desfaz o que o Claude marcou depois (19/12).
    const comoEstava = String(l[6] == null ? '' : l[6]).trim();
    if (n === 'auto') return; // linha automática do backup
    const t = porNumero[n];
    if (t) {
      if (chave && comoEstava && chave !== comoEstava && chave !== t.situacao) {
        t.situacao = chave;
        t.data = (chave === 'feito' || chave === 'tirada') ? hoje : '';
        mudancas.push('Nº ' + t.n + ' → ' + SITUACOES[chave]);
      }
      return;
    }
    if (!n && tarefa) { // tarefa nova escrita pelo Luciano numa linha sem número
      maior++;
      const nova = { n: maior, tarefa: tarefa, quem: String(l[2] || '').trim(), quando: String(l[3] || '').trim(), situacao: chave || 'falta', data: '' };
      if (nova.situacao === 'feito' || nova.situacao === 'tirada') nova.data = hoje;
      dados.tarefas.push(nova);
      porNumero[String(maior)] = nova;
      mudancas.push('nova Nº ' + maior + ': ' + tarefa.slice(0, 60));
    }
  });
  return { dados: dados, mudancas: mudancas };
}

/** Ordem da aba: o que falta (na ordem de importância do arquivo), esperando, ideias e, embaixo, feito (mais novo primeiro). Tiradas não aparecem. */
function montarTabelaTarefas_(dados, backupFalta) {
  const linha = function (t) { return [t.n, t.tarefa, t.quem || '', t.quando || '', SITUACOES[t.situacao] || t.situacao, t.data || '', t.situacao]; };
  const de = function (sit) { return dados.tarefas.filter(function (t) { return t.situacao === sit; }); };
  const dataNum = function (d) { const p = String(d || '').split('/'); return p.length === 3 ? Number(p[2] + p[1] + p[0]) : 0; };
  const linhas = [];
  if (backupFalta) linhas.push(['auto', 'Backup de segurança da versão no ar (menu 1 desta planilha)', 'Luciano', 'Agora', SITUACOES.falta, '', 'falta']);
  de('falta').forEach(function (t) { linhas.push(linha(t)); });
  const faltam = linhas.length;
  de('esperando').concat(de('ideia')).forEach(function (t) { linhas.push(linha(t)); });
  const primeiroFeito = linhas.length;
  de('feito').sort(function (a, b) { return dataNum(b.data) - dataNum(a.data); }).forEach(function (t) { linhas.push(linha(t)); });
  return { linhas: linhas, faltam: faltam, primeiroFeito: primeiroFeito };
}

function desenharTarefas_(aba, tabela) {
  aba.clear();
  aba.getRange(1, 1, aba.getMaxRows(), aba.getMaxColumns()).clearDataValidations();
  aba.getRange(1, 1).setValue('Faltam ' + tabela.faltam + ' tarefa(s). Para marcar: mude a Situação e use o menu "6. Atualizar lista de tarefas". Tarefa nova: escreva numa linha vazia no fim (sem Nº) e use o menu 6.')
    .setFontWeight('bold');
  aba.getRange(2, 1, 1, TITULOS_TAREFAS.length).setValues([TITULOS_TAREFAS]).setFontWeight('bold').setBackground(BEGE);
  aba.setFrozenRows(2);
  const n = tabela.linhas.length;
  if (n) {
    aba.getRange(3, 6, n + 20, 1).setNumberFormat('@'); // data como texto (não vira data do Google)
    aba.getRange(3, 1, n, TITULOS_TAREFAS.length + 1).setValues(tabela.linhas);
    aba.getRange(3, 1, n, TITULOS_TAREFAS.length).setWrap(true).setVerticalAlignment('top');
    if (n > tabela.primeiroFeito) aba.getRange(3 + tabela.primeiroFeito, 1, n - tabela.primeiroFeito, TITULOS_TAREFAS.length).setBackground('#d9ead3');
  }
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(SITUACOES).map(function (k) { return SITUACOES[k]; }), true).setAllowInvalid(false).build();
  aba.getRange(3, 5, n + 20, 1).setDataValidation(regra);
  [60, 520, 150, 150, 120, 100].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
  aba.hideColumns(TITULOS_TAREFAS.length + 1); // coluna G: "como estava" (não mexer)
}

function lerTarefas_() {
  const c = gh_('GET', '/contents/' + ARQUIVO_TAREFAS + '?ref=' + BRANCH_TAREFAS);
  const texto = Utilities.newBlob(Utilities.base64Decode(String(c.content).replace(/\s/g, ''))).getDataAsString('UTF-8');
  return { dados: JSON.parse(texto), sha: c.sha };
}

/** Grava SÓ o arquivo de tarefas, SÓ no ramo "tarefas" (trava: nunca no ramo do site). */
function gravarTarefas_(dados, sha, mensagem) {
  if (BRANCH_TAREFAS === BRANCH_SITE || BRANCHES_PERMITIDAS.indexOf(BRANCH_TAREFAS) >= 0) throw new Error('Trava: o ramo de tarefas não pode ser o do site.');
  gh_('PUT', '/contents/' + ARQUIVO_TAREFAS, {
    message: mensagem,
    content: Utilities.base64Encode(JSON.stringify(dados, null, 1), Utilities.Charset.UTF_8),
    sha: sha,
    branch: BRANCH_TAREFAS,
  });
}

// ---------------------------------------------------------------- GitHub (com travas)
function gh_(metodo, caminho, dados) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Falta a chave do GitHub: Extensões → Apps Script → Configurações do projeto (engrenagem) → Propriedades do script → GITHUB_TOKEN.');
  const opcoes = {
    method: metodo.toLowerCase(), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  };
  if (dados) { opcoes.contentType = 'application/json'; opcoes.payload = JSON.stringify(dados); }
  const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + caminho, opcoes);
  const codigo = r.getResponseCode();
  if (codigo >= 200 && codigo < 300) return JSON.parse(r.getContentText() || '{}');
  const motivo = { 401: 'a chave do GitHub está errada ou venceu', 403: 'a chave não tem permissão para isso', 404: 'não achei (a chave tem acesso a este repositório?)', 409: 'o GitHub recusou por conflito; tente de novo em 1 minuto', 422: 'o GitHub recusou (talvez já exista um backup com este nome; espere 1 minuto)' }[codigo] || 'erro ' + codigo;
  historico_('Erro do GitHub', motivo, metodo + ' ' + caminho);
  throw new Error('GitHub: ' + motivo + '.');
}

/** Cria um commit SEM nenhuma mudança de arquivo (mesma árvore do anterior) no topo da branch. Nunca força. */
function marcaSemMudanca_(branch, mensagem) {
  if (BRANCHES_PERMITIDAS.indexOf(branch) < 0) throw new Error('Branch não permitida: ' + branch);
  const ref = gh_('GET', '/git/ref/heads/' + branch);
  const pai = gh_('GET', '/git/commits/' + ref.object.sha);
  const novo = gh_('POST', '/git/commits', { message: mensagem, tree: pai.tree.sha, parents: [pai.sha] });
  if (novo.tree.sha !== pai.tree.sha) throw new Error('Trava: o commit mudaria arquivos. Nada foi gravado.');
  gh_('PATCH', '/git/refs/heads/' + branch, { sha: novo.sha, force: false });
  return novo.sha;
}

function criarBackup_(nome, sha) {
  if (!/^backup-seguranca-ok-\d{8}-\d{4}$/.test(nome)) throw new Error('Nome de backup não permitido: ' + nome);
  gh_('POST', '/git/refs', { ref: 'refs/heads/' + nome, sha: sha });
}

/** Registro (texto) do teste no GitHub: o GitHub manda para outro endereço, que se abre sem a chave. */
function registroDoJob_(jobId) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/actions/jobs/' + jobId + '/logs', {
    muteHttpExceptions: true, followRedirects: false,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
  });
  const h = r.getAllHeaders();
  const destino = h.Location || h.location;
  if (destino) return UrlFetchApp.fetch(destino, { muteHttpExceptions: true }).getContentText();
  if (r.getResponseCode() === 200) return r.getContentText();
  throw new Error('Não consegui ler o registro do teste (' + r.getResponseCode() + '). A chave precisa de "Actions: Read-only".');
}

// Explica em português o resultado da "conversa completa" do teste de carga (Luciano 17/12: só
// "2+1 ERRADA" não dizia o que tinha dado errado). Separa 3 casos: a 2ª mensagem deu erro, veio sem
// cards, ou vieram cards na combinação errada.
function explicarConversa_(c, quebrada) {
  if (!c) return '-';
  const total = c.total || 0;
  const seg = c.resumoSegundaMensagem || {};
  const partes = [c.perguntouGenero === total ? 'perguntou o gênero' : 'NÃO perguntou o gênero (a 1ª resposta foi outra)'];
  if (c.regra2mais1Ok === total) {
    partes.push('2+1 certa');
  } else if ((seg.ok || 0) < total) {
    partes.push('2+1 não conferida: a 2ª mensagem deu erro (' + motivoDasFalhas_(seg.falhas) + ')');
  } else if ((c.responderamComCards || 0) < total) {
    partes.push('2+1 não conferida: a 2ª mensagem veio sem cards');
  } else {
    const nomes = { feminino: 'feminino', masculino: 'masculino', compartilhavel: 'unissex' };
    const veio = quebrada && quebrada.segunda && quebrada.segunda.cards
      ? quebrada.segunda.cards.map(function (card) { const g = String(card).split(':')[1]; return nomes[g] || g || '?'; }).join(' + ')
      : '?';
    partes.push('2+1 ERRADA: pediu ' + ((quebrada && quebrada.genero) || '?') + ' e vieram ' + veio);
  }
  return partes.join('; ');
}

function motivoDasFalhas_(falhas) {
  const lista = Object.keys(falhas || {});
  if (!lista.length) return 'motivo não informado';
  return lista.map(function (k) {
    let motivo;
    if (/CATALOG_UNAVAILABLE/.test(k)) motivo = 'o catálogo do Google não respondeu';
    else if (/CONSULTANT_DISABLED/.test(k)) motivo = 'o consultor estava desligado';
    else if (/INTERNAL_RATE_LIMITED|^429/.test(k)) motivo = 'limite de mensagens do site';
    else if (/^sem resposta|timeout|abort/i.test(k)) motivo = 'o site demorou demais e não respondeu';
    else if (/^5\d\d/.test(k)) motivo = 'erro do servidor: ' + k;
    else motivo = k;
    return falhas[k] > 1 ? motivo + ' (' + falhas[k] + ' vezes)' : motivo;
  }).join(', ');
}

function jsonDaLinha_(texto, marca) {
  const linha = String(texto).split('\n').filter(function (l) { return l.indexOf(marca) >= 0 && l.indexOf('{') >= 0; })[0];
  if (!linha) return null;
  try { return JSON.parse(linha.slice(linha.indexOf('{'))); } catch (e) { return null; }
}

// ---------------------------------------------------------------- ajudantes
// ---------------------------------------------------------------- 7. cópia de segurança da PEFUMES
function copiarPefumes() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const agora = contarPerfumes_(), antes = Number(props.getProperty('PEFUMES_QTD') || 0);
  if (perdeuPerfumes_(agora, antes)) {
    const resp = ui.alert('Atenção: a PEFUMES encolheu',
      'Na última cópia havia ' + antes + ' perfumes. Agora há ' + agora + '.\n\nSe você não tirou esses perfumes de propósito, responda NÃO e confira a planilha.\n\nFazer a cópia mesmo assim?', ui.ButtonSet.YES_NO);
    if (resp !== ui.Button.YES) { historico_('Cópia da PEFUMES', 'Cancelada', 'havia ' + antes + ' perfumes, agora ' + agora); return; }
  }
  const c = fazerCopiaPefumes_(agora, true);
  historico_('Cópia da PEFUMES', 'Feita', c.nome + ' (' + agora + ' perfumes)');
  avisar_('Cópia de segurança da PEFUMES feita!\n\n' + c.nome + '\n' + agora + ' perfumes\n\nEstá no seu Google Drive, pasta "' + PASTA_COPIAS + '".\n' + c.link);
  if (!gatilhosDaCopia_().length) copiaAutomaticaPefumes();
}

/** Roda sozinha toda segunda de madrugada. Se a planilha encolheu, copia, avisa no Histórico e NÃO apaga nenhuma cópia antiga. */
function copiaSemanalPefumes() {
  const agora = contarPerfumes_(), antes = Number(PropertiesService.getScriptProperties().getProperty('PEFUMES_QTD') || 0);
  const encolheu = perdeuPerfumes_(agora, antes);
  const c = fazerCopiaPefumes_(agora, !encolheu);
  historico_('Cópia da PEFUMES (automática)', encolheu ? 'ATENÇÃO: encolheu' : 'Feita', c.nome + (encolheu ? ' — havia ' + antes + ' perfumes, agora ' + agora + '. Confira a planilha.' : ' (' + agora + ' perfumes)'));
}

function copiaAutomaticaPefumes() {
  const ui = SpreadsheetApp.getUi(), gatilhos = gatilhosDaCopia_();
  const ligada = gatilhos.length > 0;
  const resp = ui.alert('Cópia automática da PEFUMES', ligada
    ? 'A cópia automática está LIGADA (toda segunda-feira de madrugada).\n\nQuer DESLIGAR?'
    : 'A cópia automática está DESLIGADA.\n\nQuer LIGAR? O Google faz uma cópia sozinho toda segunda-feira de madrugada.', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) return;
  if (ligada) gatilhos.forEach(function (g) { ScriptApp.deleteTrigger(g); });
  else ScriptApp.newTrigger('copiaSemanalPefumes').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).inTimezone(FUSO).create();
  historico_('Cópia automática da PEFUMES', ligada ? 'Desligada' : 'Ligada', ligada ? '' : 'toda segunda-feira de madrugada');
  avisar_(ligada ? 'Cópia automática desligada.' : 'Cópia automática ligada: toda segunda-feira de madrugada.');
}

function gatilhosDaCopia_() {
  return ScriptApp.getProjectTriggers().filter(function (g) { return g.getHandlerFunction() === 'copiaSemanalPefumes'; });
}

/** Quantos perfumes a PEFUMES tem (linhas com código ABM, ABF, ABU ou TESTE). Sem nenhum, para tudo: nunca guarda cópia vazia. */
function contarPerfumes_() {
  const aba = SpreadsheetApp.openById(PEFUMES_ID).getSheetById(PEFUMES_ABA);
  if (!aba) throw new Error('A aba dos perfumes não foi achada na PEFUMES. Chame o Claude.');
  const n = aba.getDataRange().getDisplayValues().filter(function (l) {
    return l.some(function (v) { return /^(AB[MFU]|TESTE)\s*\d+$/i.test(String(v).trim()); });
  }).length;
  if (!n) throw new Error('Não achei nenhum perfume na PEFUMES. Nenhuma cópia foi feita nem apagada. Chame o Claude.');
  return n;
}

function perdeuPerfumes_(agora, antes) { return antes > 0 && agora < antes * 0.9; }

function fazerCopiaPefumes_(quantos, limpar) {
  const pastas = DriveApp.getFoldersByName(PASTA_COPIAS);
  const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_COPIAS);
  const nome = 'COPIA PEFUMES ' + Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd HH'h'mm");
  const copia = DriveApp.getFileById(PEFUMES_ID).makeCopy(nome, pasta);
  PropertiesService.getScriptProperties().setProperty('PEFUMES_QTD', String(quantos));
  if (limpar) {
    const lista = [], arquivos = pasta.getFiles();
    while (arquivos.hasNext()) lista.push(arquivos.next());
    copiasParaApagar_(lista.map(function (a) { return a.getName(); })).forEach(function (n) {
      lista.filter(function (a) { return a.getName() === n && a.getId() !== PEFUMES_ID; }).forEach(function (a) { a.setTrashed(true); }); // lixeira: dá para recuperar por 30 dias
    });
  }
  return { nome: nome, link: copia.getUrl() };
}

/** Só as cópias com o nome padrão, passando das 12 mais novas. Qualquer outro arquivo da pasta fica quieto. */
function copiasParaApagar_(nomes) {
  return nomes.filter(function (n) { return /^COPIA PEFUMES \d{4}-\d\d-\d\d \d\dh\d\d$/.test(n); }).sort().reverse().slice(COPIAS_GUARDADAS);
}

// ---------------------------------------------------------------- 8. manual
function baixarManual() {
  const pdf = lerManual_();
  const pastas = DriveApp.getFoldersByName(PASTA_MANUAL);
  const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_MANUAL);
  const antigos = pasta.getFilesByName(NOME_MANUAL), velhos = [];
  while (antigos.hasNext()) velhos.push(antigos.next());
  const novo = pasta.createFile(pdf);
  velhos.forEach(function (a) { a.setTrashed(true); }); // só depois de o novo existir; fica um manual só na pasta
  historico_('Manual', 'Baixado', NOME_MANUAL);
  const id = novo.getId();
  const tela = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial;font-size:14px;line-height:1.5"><p>O manual mais novo está pronto.</p>' +
    '<p><a href="https://drive.google.com/uc?export=download&id=' + id + '" target="_blank"><b>Baixar no computador</b></a></p>' +
    '<p><a href="https://drive.google.com/file/d/' + id + '/view" target="_blank">Abrir para ler</a></p>' +
    '<p style="color:#666">Também fica no seu Google Drive, pasta "' + PASTA_MANUAL + '".</p></div>'
  ).setWidth(380).setHeight(210);
  SpreadsheetApp.getUi().showModalDialog(tela, 'Manual do site');
}

/** O PDF como está no GitHub agora, sem converter nada (para não perder os cliques do índice). Nunca entrega um manual vazio ou cortado. */
function lerManual_() {
  const r = gh_('GET', '/contents/' + ARQUIVO_MANUAL + '?ref=' + BRANCH_TAREFAS);
  const bytes = Utilities.base64Decode(String(r.content || '').replace(/\s/g, ''));
  const texto = function (de, ate) { return bytes.slice(de, ate).map(function (b) { return String.fromCharCode(b & 255); }).join(''); };
  if (texto(0, 5) !== '%PDF-' || texto(-20).indexOf('%%EOF') < 0) throw new Error('O manual veio vazio ou cortado. Tente de novo; se continuar, chame o Claude.');
  return Utilities.newBlob(bytes, 'application/pdf', NOME_MANUAL);
}

function aba_(nome) {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(nome) || ss.insertSheet(nome);
}
function cabecalho_(aba, titulos) {
  // Título: letra preta em negrito com fundo bege clarinho (pedido do Luciano 16/12: preto com dourado cansava a vista).
  aba.getRange(1, 1, 1, aba.getMaxColumns()).setBackground(null).setFontColor('#000000').setFontWeight('normal');
  aba.getRange(1, 1, 1, titulos.length).setValues([titulos]).setFontWeight('bold').setBackground(BEGE);
  aba.setFrozenRows(1);
  const larguras = LARGURAS[aba.getName()];
  if (larguras) larguras.forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
}
function historico_(acao, resultado, detalhe) {
  const aba = aba_('Histórico');
  if (aba.getLastRow() === 0) cabecalho_(aba, ['Data', 'Ação', 'Resultado', 'Detalhe']);
  aba.insertRowAfter(1);
  linhasNormais_(aba, 2, 1);
  aba.getRange(2, 1, 1, 4).setValues([[Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm'), acao, resultado, String(detalhe || '')]]);
}
const BEGE = '#f5efe3';

/** Linhas de dados sempre normais: fundo branco, letra preta, sem negrito (a linha nova não copia o título). */
function linhasNormais_(aba, primeira, quantas) {
  if (quantas < 1) return;
  aba.getRange(primeira, 1, quantas, aba.getMaxColumns()).setBackground(null).setFontColor('#000000').setFontWeight('normal');
}

const LARGURAS = {
  'Histórico': [130, 190, 190, 560],
  'Publicações': [130, 560, 80, 200],
  'Testes de carga': [130, 85, 100, 85, 90, 95, 50, 70, 120, 120, 230, 150],
};

/** Menu: deixa os títulos de todas as abas sem fundo e com as colunas na largura certa. Não apaga nada. */
function arrumarAparencia() {
  cabecalho_(aba_('Histórico'), ['Data', 'Ação', 'Resultado', 'Detalhe']);
  cabecalho_(aba_('Publicações'), ['Data', 'O que foi publicado', 'Código', 'Tem backup de segurança?']);
  cabecalho_(aba_('Testes de carga'), ['Data do teste', 'Atendidos', 'Espera típica', '95% até', 'Mais lento', 'Mais rápido', 'IA', 'Plano C', 'Busca por cheiro', 'Erros', 'Conversa completa', 'Nº do teste no GitHub']);
  ['Histórico', 'Testes de carga'].forEach(function (nome) { // limpa as linhas antigas que nasceram pretas com dourado
    const aba = aba_(nome);
    linhasNormais_(aba, 2, aba.getLastRow() - 1);
  });
  atualizarPublicacoes_();
  avisar_('Aparência arrumada: título bege clarinho, linhas normais (fundo branco, letra preta) e colunas mais largas. Nada foi apagado.');
}

function avisar_(texto) { SpreadsheetApp.getUi().alert(texto); }
function dataBr_(iso) { return Utilities.formatDate(new Date(iso), FUSO, 'dd/MM/yyyy HH:mm'); }
function seg_(ms) { return ms == null ? '-' : (ms / 1000).toFixed(1).replace('.', ',') + ' s'; }
