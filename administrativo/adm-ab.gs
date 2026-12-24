/**
 * ADM AB — planilha administrativa do Luciano (16/12/2026).
 * Menu "Administrativo AB": backup de segurança, publicações, teste de carga, conferir o site.
 *
 * SEGURANÇA
 * - A chave do GitHub fica só em Configurações do projeto → Propriedades do script → GITHUB_TOKEN.
 *   Nunca numa célula, nunca em mensagem.
 * - Este código só cria "marcas" (commit sem nenhuma alteração de arquivo) e branches de backup, e recusa qualquer outra
 *   branch e qualquer outro nome de backup. A única coisa que ele muda no site são IMAGENS, pelos menus 9 e 10, e só nas pastas
 *   de fotos de perfume, banners e Tema livre (travaDoDestino_).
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
    .addItem('9. Enviar imagem para o site', 'enviarImagem')
    .addItem('10. Ver e remover imagens', 'verImagens')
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
  ['GitHub (branch do site)', 'Onde fica o código do site. Gravar aqui PUBLICA. Fotos e banners: use o menu 9 desta planilha; o resto, com o Claude. Botão verde Code → Download ZIP = cópia para guardar no computador.'],
  ['GitHub Actions (publicações e testes)', 'Mostra se cada publicação e cada teste deu certo (✓ verde) ou falhou (✗ vermelho).'],
  ['Planilha MENSAGENS DO SITE', 'Letreiro do site + LIGA/DESLIGA DO CONSULTOR: linha "Consultor", coluna STATUS = ATIVO ou DESATIVADO (vale em até 1 minuto). Reserva: CONSULTOR_ATIVO na Cloudflare.'],
  ['Planilha Fidelidade AB', 'Programa de fidelidade (10 perfumes em um ano = 1 de 60 ml). Aba Config: B1 = data de início; B2 = ATIVO/DESATIVADO (programa no site); B3 = mensagem de boas-vindas no Excel. Saldos: amarelo = tem brinde. Aba Mensagens: nunca apagar a aba inteira. Manual: fidelidade/MANUAL-FIDELIDADE.md no GitHub.'],
  ['Planilha Caderno de Perguntas AB', 'Aba Caderno: perguntas que o consultor não soube. Status APROVADO + "Resposta aprovada" + "Palavras que o cliente usa" = o consultor responde sozinho (vale em até 10 min). IGNORAR/EXCLUIR para limpar. Aba Conversas: tudo o que os clientes perguntam (B1 = ATIVADO/DESATIVADO); caixinha "Mandar para o Caderno".'],
  ['Planilha 5 MAIS VISTOS', 'Estatísticas (visitas, fotos, carrinhos) e "Os mais vistos". Aba CHAVE, B1: ATIVADO = o site do consultor conta; DESATIVADO = não conta (para os testes não bagunçarem). O catálogo oficial conta sempre. Deixe ATIVADO (o consultor é o site oficial desde 18/12/2026).'],
  ['Planilha do catálogo (perfumes)', 'Lista dos perfumes que o site e o consultor mostram (preço, volumes, notas, disponibilidade). Perfume que ainda não chegou: Disponibilidade = "Em breve". Coluna "Imagem" é opcional.'],
  ['Cópias de segurança da PEFUMES', 'Pasta "Copias de seguranca PEFUMES" no seu Google Drive (menu 7). Guarda as 12 mais novas. Para recuperar: abrir a cópia, copiar o que se perdeu e colar na PEFUMES de verdade. Nunca apagar a PEFUMES nem pôr a cópia no lugar dela: o site só lê a original.'],
  ['Manual do site', 'Menu 8 (Baixar o manual): explica cada planilha, o GitHub, os temas, a fidelidade e o que fazer se der problema. O menu sempre pega a versão mais nova.'],
  ['Enviar imagem para o site', 'Menu 9: foto de perfume, banner ou imagem do Tema livre, direto do computador, sem abrir o GitHub. O nome e a pasta são automáticos. Cada envio publica no site.'],
  ['Ver e remover imagens', 'Menu 10: mostra todas as fotos de perfume, banners e imagens do Tema livre em miniatura. Procura pelo código ou nome, mostra as que estão sem uso, remove uma por vez e volta uma que foi removida. Foto de perfume que está na PEFUMES não sai.'],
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
  const motivo = { 401: 'a chave do GitHub está errada ou venceu', 403: 'a chave não tem permissão para isso', 404: 'não achei (a chave tem acesso a este repositório?)', 409: 'o GitHub recusou por conflito; tente de novo em 1 minuto', 422: 'o GitHub recusou (o site mudou agora mesmo, ou já existe um backup com este nome); espere 1 minuto e tente de novo' }[codigo] || 'erro ' + codigo;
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
  const aba = abaPefumes_();
  if (!aba) throw new Error('A aba dos perfumes não foi achada na PEFUMES. Chame o Claude.');
  const n = aba.getDataRange().getDisplayValues().filter(function (l) {
    return l.some(function (v) { return /^(AB[MFU]|TESTE)\s*\d+$/i.test(String(v).trim()); });
  }).length;
  if (!n) throw new Error('Não achei nenhum perfume na PEFUMES. Nenhuma cópia foi feita nem apagada. Chame o Claude.');
  return n;
}

/** A aba dos perfumes, só para LER. */
function abaPefumes_() { return SpreadsheetApp.openById(PEFUMES_ID).getSheetById(PEFUMES_ABA); }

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

// ---------------------------------------------------------------- 9. enviar imagem para o site (Luciano 24/12)
// Janelinha: tipo → código, número ou data → imagem do computador → prévia → Enviar. O navegador tira o fundo liso,
// põe a foto do perfume no tamanho padrão e deixa leve (.webp),
// e o servidor (aqui) decide o nome e a pasta. Grava UM arquivo na branch do site, o que publica, igual ao "Add file" do GitHub.
const SITE_IMAGENS = 'public/site/';
const DATAS_BANNER = { carnaval: 'Carnaval', pascoa: 'Páscoa', maes: 'Dia das Mães', namorados: 'Dia dos Namorados', pais: 'Dia dos Pais', oktoberfest: 'Oktoberfest', halloween: 'Halloween', blackfriday: 'Black Friday', natal: 'Natal', livre: 'Tema livre' };
const PECAS_TEMA_LIVRE = { fundo: 'Foto do computador', 'fundo-mobile': 'Foto do celular', enfeite: 'Enfeite', rodape: 'Figura do rodapé' };
const PASTAS_PERFUME = ['masculinos', 'femininos', 'unissex'];

function enviarImagem() {
  const tela = HtmlService.createHtmlOutput(TELA_ENVIAR
    .replace('/*DATAS*/', JSON.stringify(DATAS_BANNER)).replace('/*PECAS*/', JSON.stringify(PECAS_TEMA_LIVRE)))
    .setWidth(580).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(tela, 'Enviar imagem para o site');
}

/** Chamada pela janelinha antes de enviar: diz para onde a imagem vai e se já existe uma no lugar. Só lê. */
function prepararEnvio(pedido) {
  const d = destinoDaImagem_(pedido);
  travaDoDestino_(d.caminho);
  const barra = d.caminho.lastIndexOf('/');
  const arquivo = d.caminho.slice(barra + 1);
  const achado = listarPasta_(d.caminho.slice(0, barra)).filter(function (a) { return a.name === arquivo; })[0];
  d.sha = achado ? achado.sha : '';
  if (achado) d.atual = d.caminho;
  d.fotoAtual = d.atual ? SITE + '/site/' + d.atual.slice(SITE_IMAGENS.length).split('/').map(encodeURIComponent).join('/') + '?v=' + Date.now() : '';
  d.formato = arquivo.split('.').pop().toLowerCase();
  d.arquivo = arquivo;
  return d;
}

/** Chamada pelo botão Enviar. Refaz a conta do destino (não confia na janelinha) e grava só esse arquivo. */
function gravarEnvio(pedido, base64, shaVisto) {
  const d = prepararEnvio(pedido);
  if (d.sha !== String(shaVisto || '')) throw new Error('A imagem do site mudou enquanto a janela estava aberta. Confira de novo e envie.');
  const bytes = Utilities.base64Decode(String(base64 || ''));
  if (formatoDosBytes_(bytes) !== d.formato.replace('jpeg', 'jpg')) throw new Error('A imagem chegou com defeito. Nada foi enviado. Tente de novo.');
  if (bytes.length > 3 * 1024 * 1024) throw new Error('A imagem ficou pesada demais. Nada foi enviado.');
  const dados = { message: 'Imagem pela ADM AB (Luciano): ' + d.titulo + (d.sha ? ' (trocada)' : ' (nova)'), content: Utilities.base64Encode(bytes), branch: BRANCH_SITE };
  if (d.sha) dados.sha = d.sha;
  gh_('PUT', '/contents/' + d.caminho.split('/').map(encodeURIComponent).join('/'), dados);
  historico_('Enviar imagem', d.sha ? 'Trocada' : 'Nova', d.titulo + ' → ' + d.caminho.slice(SITE_IMAGENS.length) + ' (' + Math.round(bytes.length / 1024) + ' KB)');
  return { titulo: d.titulo, ver: d.ver };
}

function destinoDaImagem_(p) {
  const tipo = String((p && p.tipo) || ''), celular = !!(p && p.celular);
  const onde = celular ? ' (celular)' : ' (computador)', sufixo = (celular ? '-mobile' : '') + '.webp';
  if (tipo === 'banner') {
    const n = Number(p.numero);
    if (!(n >= 1 && n <= 10 && n === Math.floor(n))) throw new Error('Escolha o número do banner, de 1 a 10.');
    return { caminho: SITE_IMAGENS + 'banners/' + n + sufixo, titulo: 'Banner ' + n + onde, avisos: [], ver: SITE + '/' };
  }
  if (tipo === 'data') {
    if (!Object.prototype.hasOwnProperty.call(DATAS_BANNER, p.data)) throw new Error('Escolha a data do banner.');
    return { caminho: SITE_IMAGENS + 'banners/' + p.data + sufixo, titulo: 'Banner de ' + DATAS_BANNER[p.data] + onde,
      avisos: ['Só aparece para o cliente entre o Início e o Fim dessa data na aba Temas.'], ver: SITE + '/?tema=' + p.data };
  }
  if (tipo === 'livre') {
    if (!Object.prototype.hasOwnProperty.call(PECAS_TEMA_LIVRE, p.peca)) throw new Error('Escolha a imagem do Tema livre.');
    return { caminho: SITE_IMAGENS + 'imagens/temas/livre/' + p.peca + '.webp', titulo: 'Tema livre: ' + PECAS_TEMA_LIVRE[p.peca],
      avisos: ['Só aparece para o cliente nas datas do Tema livre na aba Temas.'], ver: SITE + '/?tema=livre' };
  }
  if (tipo === 'perfume') return destinoDoPerfume_(p.codigo);
  throw new Error('Escolha o tipo de imagem.');
}

/** Onde a foto do perfume tem de ficar para o site e o chat mostrarem. Troca a foto que aparece hoje ou cria CÓDIGO.webp. */
function destinoDoPerfume_(digitado) {
  const codigo = String(digitado || '').toUpperCase().replace(/\s+/g, '');
  if (!/^(AB[MFU]|TESTE)\d{2,4}$/.test(codigo)) throw new Error('Código inválido. Use, por exemplo, ABF110, ABM091 ou ABU037.');
  const lista = perfumesDaPlanilha_();
  const iguais = lista.filter(function (x) { return x.codigo === codigo; });
  if (iguais.length > 1) throw new Error('O código ' + codigo + ' está repetido na PEFUMES. Arrume a planilha antes de enviar a foto.');
  const perfume = iguais[0] || { codigo: codigo, inspiracao: '', genero: '' };
  if (!iguais.length && codigo.indexOf('TESTE') === 0) throw new Error('Para código TESTE, preencha primeiro a linha na PEFUMES (com a Inspiração).');
  const mapas = mapasDoSite_();
  const avisos = iguais.length ? [] : ['O ' + codigo + ' ainda não está na PEFUMES. Pode enviar a foto e preencher a linha depois.'];
  const saida = { titulo: codigo + (perfume.inspiracao ? ' - ' + perfume.inspiracao : ''), avisos: avisos, ver: SITE + '/?perfume=' + codigo };

  const fixo = fotoFixa_(perfume, mapas);
  if (fixo) {
    const juntos = lista.filter(function (x) { return x.codigo !== codigo && fotoFixa_(x, mapas) === fixo; }).map(function (x) { return x.codigo; });
    if (juntos.length) avisos.push('Esta foto é a mesma do ' + juntos.join(', ') + ': trocar aqui muda nos dois.');
    if (!iguais.length) avisos.push('Este número já foi de outro perfume. Confira a foto que está lá.');
    saida.caminho = SITE_IMAGENS + fixo;
    return saida;
  }
  const letra = { F: 'femininos', M: 'masculinos', U: 'unissex' }[codigo.charAt(2)];
  const pasta = pastaDoGenero_(perfume.genero) || (codigo.indexOf('AB') === 0 ? letra : 'unissex');
  const nomes = {};
  PASTAS_PERFUME.forEach(function (f) { listarPasta_(SITE_IMAGENS + 'imagens/' + f).forEach(function (a) { nomes['imagens/' + f + '/' + a.name] = true; }); });
  const hoje = candidatosDaFoto_(perfume).filter(function (c) { return nomes[c]; })[0];
  if (hoje) saida.atual = SITE_IMAGENS + hoje;
  if (hoje && hoje.indexOf('imagens/' + pasta + '/') === 0) saida.caminho = SITE_IMAGENS + hoje;
  else saida.caminho = SITE_IMAGENS + 'imagens/' + pasta + '/' + (codigo.indexOf('AB') === 0 ? codigo : nomeExato_(perfume.inspiracao)) + '.webp';
  return saida;
}

function perfumesDaPlanilha_() {
  const aba = abaPefumes_();
  const linhas = aba ? aba.getDataRange().getDisplayValues() : [];
  const titulos = (linhas[0] || []).map(chaveDoNome_);
  const col = function (t) { return titulos.findIndex(function (x) { return x.indexOf(t) === 0; }); };
  const c = col('codigo'), i = col('inspiracao'), g = col('genero');
  if (c < 0 || i < 0 || g < 0) throw new Error('Não achei as colunas Código, Inspiração e Gênero na PEFUMES. Nada foi enviado.');
  return linhas.slice(1).map(function (l) {
    return { codigo: String(l[c]).toUpperCase().trim(), inspiracao: String(l[i]).trim(), genero: String(l[g]).trim() };
  }).filter(function (x) { return x.codigo; });
}

/** As listas de fotos que estão escritas na página do site (fotos antigas têm nome próprio). Sem elas, não envia: nunca adivinha. */
function mapasDoSite_() {
  const r = UrlFetchApp.fetch(SITE + '/?conferir=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
  const html = r.getContentText();
  const ler = function (nome) {
    const m = html.match(new RegExp('const ' + nome + ' = (\\{[^\\n]*?\\});'));
    if (!m) throw new Error('Não consegui ler a lista de fotos do site agora. Nada foi enviado. Tente de novo em 1 minuto.');
    return JSON.parse(m[1]);
  };
  return { porCodigo: ler('perfumeImageByCode'), porNome: ler('unisexImageByName') };
}

function fotoFixa_(perfume, mapas) { return mapas.porCodigo[perfume.codigo] || (perfume.inspiracao && mapas.porNome[chaveDoNome_(perfume.inspiracao)]) || ''; }
function chaveDoNome_(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function nomeExato_(t) { return String(t || '').trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').replace(/_+/g, ' '); }
function pastaDoGenero_(genero) {
  const g = chaveDoNome_(genero);
  if (/unissex|unisex|compartilh/.test(g)) return 'unissex';
  if (g.indexOf('feminin') >= 0) return 'femininos';
  if (g.indexOf('masculin') >= 0) return 'masculinos';
  return '';
}

/** Os mesmos nomes que o site procura, na mesma ordem (cópia de src/domain/realCatalog.ts; o teste compara os dois). */
function candidatosDaFoto_(perfume) {
  const cru = perfume.inspiracao.trim(), maiusculo = cru.toUpperCase();
  const codigo = /^AB[MFU]\d{2,4}$/.test(perfume.codigo) ? perfume.codigo : '';
  if (!cru && !codigo) return [];
  const limpa = function (t) { return t.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').trim(); };
  const sub = function (t) { return t.replace(/\s+/g, '_'); }, hifen = function (t) { return t.replace(/\s+/g, '-'); };
  const safe = limpa(maiusculo), espaco = safe.replace(/_+/g, ' ');
  const titulo = espaco.toLocaleLowerCase('pt-BR').replace(/\b\p{L}/gu, function (c) { return c.toLocaleUpperCase('pt-BR'); });
  const min = espaco.toLocaleLowerCase('pt-BR'), mai = espaco.toLocaleUpperCase('pt-BR');
  const semAcento = min.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`´]/g, '').replace(/\s+/g, ' ').trim()
    .replace(/(^|\s)(\S)/g, function (_m, s, c) { return s + c.toUpperCase(); });
  const rawSafe = limpa(cru);
  const nomes = [maiusculo, safe, sub(titulo), sub(min), sub(mai), safe.replace(/_+/g, '-'), titulo, min, mai, hifen(titulo), hifen(min), hifen(mai), semAcento, sub(semAcento)]
    .concat(rawSafe ? [rawSafe, rawSafe.replace(/_+/g, ' '), rawSafe.replace(/_+/g, '-')] : []);
  if (codigo && safe) nomes.push(codigo + '_' + safe, codigo + '_' + sub(titulo), codigo + '_' + sub(semAcento), codigo + '_' + rawSafe);
  if (codigo) nomes.push(codigo);
  const pasta = pastaDoGenero_(perfume.genero), pastas = pasta ? [pasta] : ['unissex', 'masculinos', 'femininos'];
  const saida = [];
  const por = function (f, lista, extensoes) { lista.forEach(function (n) { if (n) extensoes.forEach(function (e) { saida.push('imagens/' + f + '/' + n + e); }); }); };
  const curtas = ['.webp', '.png', '.jpg'], todas = ['.webp', '.WEBP', '.png', '.PNG', '.jpg', '.JPG', '.jpeg'];
  pastas.forEach(function (f) { por(f, [rawSafe.replace(/_+/g, ' ')], curtas); });
  pastas.forEach(function (f) { por(f, nomes, todas); });
  PASTAS_PERFUME.forEach(function (f) {
    if (pastas.indexOf(f) < 0) por(f, [rawSafe, codigo && rawSafe ? codigo + '_' + rawSafe : '', titulo, sub(titulo), semAcento, sub(semAcento), codigo ? codigo + '_' + sub(titulo) : '', codigo], curtas);
  });
  return saida.filter(function (c, i) { return saida.indexOf(c) === i; });
}

function listarPasta_(pasta) {
  const r = gh_('GET', '/contents/' + pasta + '?ref=' + BRANCH_SITE);
  if (!Array.isArray(r)) throw new Error('Não consegui ler a pasta das imagens. Nada foi enviado.');
  return r;
}

/** Trava: este menu só grava imagem, e só nas pastas de imagem do Luciano. Nunca código, nunca outra pasta. */
function travaDoDestino_(caminho) {
  const banner = /^public\/site\/banners\/(10|[1-9]|carnaval|pascoa|maes|namorados|pais|oktoberfest|halloween|blackfriday|natal|livre)(-mobile)?\.webp$/;
  const livre = /^public\/site\/imagens\/temas\/livre\/(fundo|fundo-mobile|enfeite|rodape)\.webp$/;
  const perfume = /^public\/site\/imagens\/(masculinos|femininos|unissex)\/[^\/\\]+\.(webp|png|jpg|jpeg)$/i;
  if (!(banner.test(caminho) || livre.test(caminho) || perfume.test(caminho)) || caminho.indexOf('..') >= 0) throw new Error('Trava: este menu só grava imagens. Nada foi enviado.');
}

function formatoDosBytes_(b) {
  const t = b.slice(0, 12).map(function (x) { return String.fromCharCode(x & 255); }).join('');
  if (t.slice(0, 4) === 'RIFF' && t.slice(8, 12) === 'WEBP') return 'webp';
  if (t.slice(1, 4) === 'PNG') return 'png';
  if ((b[0] & 255) === 255 && (b[1] & 255) === 216) return 'jpg';
  return '';
}

const TELA_ENVIAR = `<!DOCTYPE html><html><head><base target="_blank"><style>
body{font-family:Arial,sans-serif;font-size:14px;color:#222;margin:0;padding:4px 6px}
label{display:block;font-weight:bold;margin:12px 0 4px}
select,input[type=text]{font-size:15px;padding:7px;width:100%;box-sizing:border-box;border:1px solid #bbb;border-radius:5px}
.fotos{display:flex;gap:12px;margin-top:12px}.fotos div{flex:1;text-align:center;font-size:12px;color:#555}
.fotos img{display:block;width:100%;height:210px;object-fit:contain;background:#14161c;border-radius:6px;margin-top:4px}
.aviso{background:#fff4d6;border-left:4px solid #d9a441;padding:7px 9px;margin-top:8px}
.erro{background:#fde2e1;border-left:4px solid #b3261e;padding:7px 9px;margin-top:8px}
.ok{background:#d9ead3;border-left:4px solid #38761d;padding:9px;margin-top:8px}
input[type=file]{display:block}
button{font-size:15px;padding:9px 18px;border-radius:5px;border:0;background:#5b4a1e;color:#fff;margin-top:14px;cursor:pointer}
#botoes{position:sticky;bottom:0;background:#fff;padding-bottom:8px}.claro{background:#fff;color:#5b4a1e;border:1px solid #5b4a1e}
button:disabled{background:#bbb;cursor:default}[hidden]{display:none!important}
</style></head><body>
<label for="tipo">1. O que você vai enviar?</label>
<select id="tipo"><option value="perfume">Foto de perfume</option><option value="banner">Banner normal</option><option value="data">Banner de data</option><option value="livre">Imagem do Tema livre</option></select>
<div id="cPerfume"><label for="codigo">2. Código do perfume</label><input type="text" id="codigo" placeholder="Ex.: ABF110" autocomplete="off"></div>
<div id="cBanner" hidden><label for="numero">2. Número do banner</label><select id="numero"></select></div>
<div id="cData" hidden><label for="data">2. Qual data?</label><select id="data"></select></div>
<div id="cLivre" hidden><label for="peca">2. Qual imagem?</label><select id="peca"></select></div>
<div id="cTela" hidden><label for="tela">Para qual tela?</label><select id="tela"><option value="">Computador (2048 x 576)</option><option value="1">Celular (1080 x 1200)</option></select></div>
<label for="arquivo">3. Escolha a imagem no computador</label><input type="file" id="arquivo" accept=".png,.jpg,.jpeg,.webp">
<button id="conferir">Conferir</button>
<div id="recado" role="status"></div>
<div id="fotos" class="fotos" hidden><div id="qAtual">Está no site hoje<img id="atual" alt="Imagem que está no site hoje"></div><div>Vai ficar assim<img id="nova" alt="Imagem que você vai enviar"></div></div>
<div id="cFundo" hidden><label for="fundo">Recorte do fundo</label><select id="fundo"><option value="normal">Automático</option><option value="forte">Sobrou fundo: tirar mais</option><option value="cuidado">Comeu parte do frasco: tirar menos</option><option value="nada">Deixar o fundo como está</option></select></div>
<div id="botoes"><button id="enviar" hidden>Enviar para o site</button> <button id="cancelar" class="claro" hidden>Cancelar esta imagem</button> <button id="outra" hidden>Enviar outra imagem</button></div>
<script>
var DATAS=/*DATAS*/,PECAS=/*PECAS*/;
var $=function(i){return document.getElementById(i)},pronto=null,vez=0,mostrar=null;
function encher(id,obj){Object.keys(obj).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=obj[k];$(id).appendChild(o)})}
encher('data',DATAS);encher('peca',PECAS);for(var n=1;n<=10;n++){var o=document.createElement('option');o.value=n;o.textContent=n;$('numero').appendChild(o)}
function recado(classe,textos){$('recado').textContent='';[].concat(textos).forEach(function(t){var d=document.createElement('div');d.className=classe;d.textContent=t;$('recado').appendChild(d)})}
function limpar(){vez++;pronto=null;$('fotos').hidden=true;$('enviar').hidden=true;$('outra').hidden=true;$('cancelar').hidden=true;$('cFundo').hidden=true;$('fundo').value='normal';$('conferir').hidden=false;$('conferir').disabled=false;$('recado').textContent=''}
function campos(){var t=$('tipo').value;$('cPerfume').hidden=t!=='perfume';$('cBanner').hidden=t!=='banner';$('cData').hidden=t!=='data';$('cLivre').hidden=t!=='livre';$('cTela').hidden=t!=='banner'&&t!=='data'}
['tipo','codigo','numero','data','peca','tela','arquivo'].forEach(function(i){$(i).addEventListener(i==='codigo'?'input':'change',function(){limpar();campos()})});
function pedido(){return{tipo:$('tipo').value,codigo:$('codigo').value,numero:$('numero').value,data:$('data').value,peca:$('peca').value,celular:!!$('tela').value}}
function medida(p){
  if(p.tipo==='perfume')return{l:1000,a:1000,transparente:true};
  if(p.tipo==='livre')return{fundo:{l:2048,a:832},'fundo-mobile':{l:1080,a:1000},enfeite:{l:300,a:300,transparente:true},rodape:{l:600,a:600,transparente:true}}[p.peca];
  return p.celular?{l:1080,a:1200}:{l:2048,a:576};
}
function abrir(f){return new Promise(function(ok,nao){var u=URL.createObjectURL(f),i=new Image();i.onload=function(){ok(i)};i.onerror=function(){nao(new Error('Não consegui abrir esta imagem. Use PNG, JPG ou WEBP.'))};i.src=u})}
// Recorta o frasco de um fundo liso. d = cores da foto (RGBA). modo: normal, cuidado (fundo entrou no frasco) ou forte (sobrou fundo).
function tirarFundo(d,w,h,modo){
  var n=w*h,i,x,y,k,borda=[],fila=new Int32Array(n),ini=0,fim=0,p;
  for(x=0;x<w;x++)borda.push(x,(h-1)*w+x);for(y=1;y<h-1;y++)borda.push(y*w,y*w+w-1);
  borda=borda.filter(function(p){return d[p*4+3]>200});
  if(borda.length<w+h)return{ok:false,motivo:'transparente'};
  var med=function(l){l.sort(function(a,b){return a-b});return l[l.length>>1]};
  var br=med(borda.map(function(p){return d[p*4]})),bg=med(borda.map(function(p){return d[p*4+1]})),bb=med(borda.map(function(p){return d[p*4+2]}));
  var dist=new Float32Array(n);for(i=0;i<n;i++){var a=d[i*4]-br,b=d[i*4+1]-bg,c=d[i*4+2]-bb;dist[i]=Math.sqrt((a*a+b*b+c*c)/3)}
  if(borda.filter(function(p){return dist[p]<30}).length/borda.length<0.6)return{ok:false,motivo:'fundo'};
  // Enche o fundo a partir da beirada da foto. So passa onde cabe um quadrado de (2r+1): nao entra no frasco por frestinha.
  var encher=function(t,r){
    var soma=new Int32Array((w+1)*(h+1)),largo=new Uint8Array(n),v=new Uint8Array(n),y,x,p;
    for(y=0;y<h;y++){var l=0;for(x=0;x<w;x++){l+=dist[y*w+x]<t?0:1;soma[(y+1)*(w+1)+x+1]=soma[y*(w+1)+x+1]+l}}
    for(y=0;y<h;y++)for(x=0;x<w;x++){var x0=Math.max(0,x-r),x1=Math.min(w,x+r+1),y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);
      if(soma[y1*(w+1)+x1]-soma[y0*(w+1)+x1]-soma[y1*(w+1)+x0]+soma[y0*(w+1)+x0]===0)largo[y*w+x]=1}
    ini=0;fim=0;borda.forEach(function(p){if(largo[p]&&!v[p]){v[p]=1;fila[fim++]=p}});
    var ir=function(q){if(largo[q]&&!v[q]){v[q]=1;fila[fim++]=q}};
    while(ini<fim){p=fila[ini++];x=p%w;if(x>0)ir(p-1);if(x<w-1)ir(p+1);if(p>=w)ir(p-w);if(p<n-w)ir(p+w)}
    var total=fim,f=new Uint8Array(v);
    for(k=0;k<total;k++){p=fila[k];x=p%w;y=(p-x)/w;if(x>0&&x<w-1&&y>0&&y<h-1&&v[p-1]&&v[p+1]&&v[p-w]&&v[p+w])continue;
      for(var Y=Math.max(0,y-r);Y<=Math.min(h-1,y+r);Y++)for(var X=Math.max(0,x-r);X<=Math.min(w-1,x+r);X++)f[Y*w+X]=1}
    var q=0;for(i=0;i<n;i++)q+=f[i];return{f:f,q:q};
  };
  var F={cuidado:[3,2,8],normal:[5,2,14],forte:[18,5,40]}[modo],r=Math.max(1,Math.round(Math.max(w,h)/450)),fora=encher(F[0],r).f;
  // halo: a beirada borrada em volta do frasco sai tambem, mas so uns poucos pixels, para nunca entrar nele
  for(k=0;k<F[1]*Math.max(1,Math.round(Math.max(w,h)/800));k++){var nova=[];for(i=0;i<n;i++)if(!fora[i]&&dist[i]<F[2]){x=i%w;if((x>0&&fora[i-1])||(x<w-1&&fora[i+1])||(i>=w&&fora[i-w])||(i<n-w&&fora[i+w]))nova.push(i)}nova.forEach(function(p){fora[p]=1})}
  // pedacos soltos (sujeira, sombra): fica o frasco e o que tiver tamanho perto dele
  var grupo=new Int32Array(n),tam=[0],g=0;
  for(i=0;i<n;i++)if(!fora[i]&&!grupo[i]){g++;tam[g]=0;ini=0;fim=0;fila[fim++]=i;grupo[i]=g;
    while(ini<fim){p=fila[ini++];tam[g]++;x=p%w;[x>0?p-1:-1,x<w-1?p+1:-1,p>=w?p-w:-1,p<n-w?p+w:-1].forEach(function(q){if(q>=0&&!fora[q]&&!grupo[q]){grupo[q]=g;fila[fim++]=q}})}}
  var maior=Math.max.apply(null,tam);if(!maior)return{ok:false,motivo:'vazio'};
  for(i=0;i<n;i++)if(!fora[i]&&tam[grupo[i]]<maior*0.01)fora[i]=1;
  var sai=0;for(i=0;i<n;i++)sai+=fora[i];
  if(sai/n>0.97)return{ok:false,motivo:'vazio'};
  // beirada: mistura do frasco com o fundo antigo vira transparencia, para nao sobrar contorno claro
  var o=new Uint8ClampedArray(d);
  var perto=new Uint8Array(n);
  for(i=0;i<n;i++)if(fora[i]){o[i*4+3]=0;x=i%w;y=(i-x)/w;for(var dy=-2;dy<=2;dy++)for(var dx=-2;dx<=2;dx++){var X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<w&&Y<h){p=Y*w+X;if(!fora[p])perto[p]=1}}}
  for(i=0;i<n;i++)if(perto[i]){
    x=i%w;y=(i-x)/w;var sr=0,sg=0,sb=0,c=0,viz=0;
    for(dy=-4;dy<=4;dy++)for(dx=-4;dx<=4;dx++){X=x+dx;Y=y+dy;if(X<0||Y<0||X>=w||Y>=h)continue;p=Y*w+X;if(!fora[p]&&!perto[p]){sr+=d[p*4];sg+=d[p*4+1];sb+=d[p*4+2];c++}if(fora[p]&&dx*dx+dy*dy<=2)viz++}
    var al=1;
    if(c){sr/=c;sg/=c;sb/=c;var fr=sr-br,fg=sg-bg,fb=sb-bb,q2=fr*fr+fg*fg+fb*fb;
      if(q2>3*40*40){al=((d[i*4]-br)*fr+(d[i*4+1]-bg)*fg+(d[i*4+2]-bb)*fb)/q2;al=Math.max(0,Math.min(1,al));
        if(al<1&&al>0.02){o[i*4]=(d[i*4]-br*(1-al))/al;o[i*4+1]=(d[i*4+1]-bg*(1-al))/al;o[i*4+2]=(d[i*4+2]-bb*(1-al))/al}}
      else al=1-Math.min(0.6,viz*0.12)}
    else al=1-Math.min(0.6,viz*0.12);
    o[i*4+3]=Math.round(255*al)
  }
  return{ok:true,dados:o,saiu:sai/n};
}
function tela(l,a){var c=document.createElement('canvas');c.width=Math.max(1,Math.round(l));c.height=Math.max(1,Math.round(a));return c}
// Padrao das fotos do site: 700 de altura, com o frasco ocupando 96% dela e o mesmo respiro dos lados.
var ALTURA=700,FRASCO=672,RESPIRO=14,LARGURA_MAXIMA=1000;
function preparar(img,p,formato,modo){
  var m=medida(p),l=img.naturalWidth,a=img.naturalHeight,avisos=[],s,q,semFundo=false;
  if(m.transparente){
    var e=Math.min(1,1400/Math.max(l,a)),c=tela(l*e,a*e),g=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height;
    g.imageSmoothingQuality='high';g.drawImage(img,0,0,w,h);var im=g.getImageData(0,0,w,h),d=im.data,i,j,furos=0;
    for(i=3;i<d.length;i+=4)if(d[i]<=8)furos++;
    if(furos<w*h*0.02){
      semFundo=true;
      if(modo==='nada')avisos.push('O fundo vai aparecer como um quadrado em volta.');
      else{
        // quanto do que ficou encosta na beirada da foto: muito = sobrou fundo (sombra, degrade) ou o frasco esta cortado
        var encosta=function(f){var q=0,i,j;for(i=0;i<w;i++){if(f[i*4+3]>128)q++;if(f[((h-1)*w+i)*4+3]>128)q++}for(j=0;j<h;j++){if(f[j*w*4+3]>128)q++;if(f[(j*w+w-1)*4+3]>128)q++}return q>(w+h)*0.04};
        var r=tirarFundo(d,w,h,modo);
        if(r.ok&&modo==='normal'&&encosta(r.dados)){var r2=tirarFundo(d,w,h,'forte');if(r2.ok&&!encosta(r2.dados))r=r2}
        if(!r.ok)avisos.push('Não consegui tirar o fundo desta foto, porque ele não é liso. Vai aparecer um quadrado em volta. Procure uma foto com fundo branco.');
        else{
          if(encosta(r.dados))avisos.push('Sobrou fundo, ou o frasco está cortado na beirada da foto. Experimente "tirar mais" ali embaixo ou procure outra foto.');
          im.data.set(r.dados);g.putImageData(im,0,0);d=im.data;
        }
      }
    }
    var x0=w,y0=h,x1=-1,y1=-1;
    for(j=0;j<h;j++)for(i=0;i<w;i++)if(d[(j*w+i)*4+3]>8){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}
    if(x1<0)throw new Error('Esta imagem está vazia (toda transparente).');
    var bw=x1-x0+1,bh=y1-y0+1,k;
    if(p.tipo==='perfume'){
      if(bw>bh*1.3)avisos.push('A foto está deitada. O frasco costuma ficar em pé.');
      if(bh/e<300)avisos.push('A foto é pequena. Ajustei para o tamanho padrão, mas ela pode ficar um pouco sem nitidez. Se achar uma maior, melhor.');
      k=Math.min(FRASCO/bh,(LARGURA_MAXIMA-2*RESPIRO)/bw);
      s=tela(bw*k+2*RESPIRO,ALTURA);q=s.getContext('2d');q.imageSmoothingQuality='high';
      q.drawImage(c,x0,y0,bw,bh,RESPIRO,(ALTURA-bh*k)/2,bw*k,bh*k);
    }else{
      k=Math.min(1,m.l/bw,m.a/bh);s=tela(bw*k,bh*k);q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,x0,y0,bw,bh,0,0,s.width,s.height);
    }
  }else{
    var certa=m.l/m.a;if(Math.abs(l/a-certa)/certa>0.03)avisos.push('A imagem tem '+l+' x '+a+'; o certo é '+m.l+' x '+m.a+'. '+(p.tipo==='livre'?'O site vai cortar a sobra.':'Vai aparecer com faixas escuras.'));
    if(l<m.l*0.7)avisos.push('A imagem é pequena e pode ficar embaçada.');
    var z=Math.min(1,m.l/l);s=tela(l*z,a*z);q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(img,0,0,s.width,s.height);
  }
  if(formato==='jpg'||formato==='jpeg'){q.globalCompositeOperation='destination-over';q.fillStyle='#fff';q.fillRect(0,0,s.width,s.height)}
  var mime={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[formato],url=s.toDataURL(mime,0.88);
  if(formato==='webp'&&url.length>450*1024*4/3)url=s.toDataURL(mime,0.78);
  if(url.indexOf('data:'+mime)!==0)throw new Error('Este navegador não prepara a imagem. Abra a planilha no Google Chrome.');
  return{url:url,avisos:avisos,semFundo:semFundo};
}
function falhou(e){recado('erro',String((e&&e.message)||e).replace(/^Error: /,''));$('conferir').disabled=false;$('enviar').disabled=false}
$('conferir').addEventListener('click',function(){
  var f=$('arquivo').files[0],p=pedido();
  if(p.tipo==='perfume'&&!p.codigo.trim())return recado('erro','Digite o código do perfume.');
  if(!f)return recado('erro','Escolha a imagem no computador.');
  limpar();var esta=vez;$('conferir').disabled=true;recado('aviso','Conferindo...');
  google.script.run.withFailureHandler(function(e){if(esta===vez)falhou(e)}).withSuccessHandler(function(d){
    if(esta!==vez)return;
    abrir(f).then(function(img){
      if(esta!==vez)return;
      mostrar=function(){
        var r=preparar(img,p,d.formato,$('fundo').value);pronto={pedido:p,url:r.url,sha:d.sha};
        $('nova').src=r.url;$('qAtual').hidden=!d.fotoAtual;$('fotos').hidden=false;$('cFundo').hidden=!r.semFundo;
        recado('aviso',[d.titulo+(d.atual?': já tem imagem. Se enviar, ela será trocada.':': imagem nova.')].concat(d.avisos,r.avisos));
        $('enviar').disabled=false;
      };
      if(d.fotoAtual)$('atual').src=d.fotoAtual;mostrar();
      $('conferir').hidden=true;$('enviar').textContent=d.atual?'Trocar a imagem no site':'Enviar para o site';$('enviar').hidden=false;$('cancelar').hidden=false;
    }).catch(function(e){if(esta===vez)falhou(e)});
  }).prepararEnvio(p);
});
$('enviar').addEventListener('click',function(){
  if(!pronto)return;var env=pronto;pronto=null;$('enviar').disabled=true;$('cancelar').hidden=true;$('cFundo').hidden=true;recado('aviso','Enviando... Não feche esta janela.');
  ['tipo','codigo','numero','data','peca','tela','arquivo'].forEach(function(i){$(i).disabled=true});
  var soltar=function(){['tipo','codigo','numero','data','peca','tela','arquivo'].forEach(function(i){$(i).disabled=false})};
  google.script.run.withFailureHandler(function(e){soltar();$('enviar').hidden=true;$('conferir').hidden=false;falhou(e)}).withSuccessHandler(function(d){
    soltar();recado('ok',d.titulo+': enviada! Em alguns minutos está no site.');
    var a=document.createElement('a');a.href=d.ver;a.textContent='Abrir o site para conferir (espere uns 5 minutos)';$('recado').lastChild.appendChild(document.createElement('br'));$('recado').lastChild.appendChild(a);
    $('enviar').hidden=true;$('outra').hidden=false;
  }).gravarEnvio(env.pedido,env.url.split(',')[1],env.sha);
});
$('cancelar').addEventListener('click',function(){limpar();$('arquivo').value='';recado('aviso','Imagem cancelada. Nada foi enviado. Escolha outra.')});
$('fundo').addEventListener('change',function(){if(!mostrar)return;$('enviar').disabled=true;try{mostrar()}catch(e){pronto=null;falhou(e);$('enviar').disabled=true}});
$('outra').addEventListener('click',function(){limpar();$('arquivo').value='';$('codigo').value=''});
campos();
</script></body></html>`;

// ---------------------------------------------------------------- 10. ver e remover imagens (Luciano 24/12)
// Janelinha com as fotos em miniatura: procurar pelo código, pelo nome ou só olhando; remover uma por vez; voltar uma removida.
// Foto usada por um perfume da PEFUMES não sai (nem com Visível = Não): primeiro ele tira a linha da planilha.
// O registro das removidas (com o endereço da cópia no histórico do GitHub) permite voltar a foto e avisa os testes do site.
const ARQUIVO_REMOVIDAS = 'administrativo/fotos-removidas.json';
const TIPOS_IMAGEM = { masculinos: 'Perfumes masculinos', femininos: 'Perfumes femininos', unissex: 'Perfumes unissex', banners: 'Banners', livre: 'Tema livre' };

function verImagens() {
  const tela = HtmlService.createHtmlOutput(TELA_IMAGENS.replace('/*TIPOS*/', JSON.stringify(TIPOS_IMAGEM)).replace('/*SITE*/', SITE)).setWidth(900).setHeight(720);
  SpreadsheetApp.getUi().showModalDialog(tela, 'Ver e remover imagens');
}

/** Tudo o que a janelinha mostra. Só lê. */
function listarImagens() {
  const arquivos = arquivosDoSite_();
  const lista = perfumesDaPlanilha_();
  if (lista.length < 50 || perdeuPerfumes_(lista.length, Number(PropertiesService.getScriptProperties().getProperty('PEFUMES_QTD') || 0)))
    throw new Error('A PEFUMES veio com só ' + lista.length + ' perfumes. Por segurança, não mostro o que está sem uso. Confira a planilha e tente de novo.');
  const mapas = mapasDoSite_(), tem = {}, usos = {}, antigos = {};
  arquivos.forEach(function (a) { tem[a.path.slice(SITE_IMAGENS.length)] = true; });
  lista.forEach(function (p) {
    const foto = fotoFixa_(p, mapas) || candidatosDaFoto_(p).filter(function (c) { return tem[c]; })[0];
    if (foto) (usos[foto] = usos[foto] || []).push(p.codigo + (p.inspiracao ? ' - ' + p.inspiracao : ''));
  });
  Object.keys(mapas.porCodigo).forEach(function (c) { (antigos[mapas.porCodigo[c]] = antigos[mapas.porCodigo[c]] || []).push(c); });
  const itens = arquivos.map(function (a) { return fichaDaImagem_(a, usos, antigos); }).filter(function (x) { return x; });
  const removidas = lerRemovidas_().lista.filter(function (r) { return !tem[r.caminho.slice(SITE_IMAGENS.length)]; });
  return { itens: itens, removidas: removidas };
}

function fichaDaImagem_(a, usos, antigos) {
  const curto = a.path.slice(SITE_IMAGENS.length), arquivo = curto.split('/').pop(), semFim = arquivo.replace(/\.[a-z]+$/i, '');
  const x = { caminho: a.path, sha: a.sha, kb: Math.max(1, Math.round((a.size || 0) / 1024)), arquivo: arquivo, uso: [], pode: true, aviso: '' };
  if (curto.indexOf('banners/') === 0) {
    const m = semFim.match(/^(.+?)(-mobile)?$/);
    x.tipo = 'banners';
    x.nome = (DATAS_BANNER[m[1]] ? 'Banner de ' + DATAS_BANNER[m[1]] : 'Banner ' + m[1]) + (m[2] ? ' (celular)' : ' (computador)');
    x.aviso = DATAS_BANNER[m[1]] ? 'Este banner só aparece nas datas da aba Temas.' : 'Este banner está aparecendo no site agora. Se tirar só um dos tamanhos, o site usa o outro no lugar.';
    return x;
  }
  if (curto.indexOf('imagens/temas/livre/') === 0) {
    x.tipo = 'livre';
    x.nome = 'Tema livre: ' + (PECAS_TEMA_LIVRE[semFim] || semFim);
    x.aviso = 'Sem esta imagem, o Tema livre aparece sem ela.';
    return x;
  }
  x.tipo = curto.split('/')[1];
  x.uso = usos[curto] || [];
  x.pode = !x.uso.length;
  x.nome = x.uso.length ? x.uso.join(' / ') : semFim.replace(/#U([0-9a-f]{4})/gi, function (_m, h) { return String.fromCharCode(parseInt(h, 16)); }).replace(/_/g, ' ');
  x.codigos = (antigos[curto] || []).join(' ');
  x.aviso = x.pode ? 'Nenhum perfume da PEFUMES usa esta foto.' : 'Está em uso por ' + x.uso.join(' e ') + '. Para remover, tire primeiro o perfume da PEFUMES.';
  return x;
}

/** Remove UMA imagem. Refaz a conta na hora (a planilha pode ter mudado com a janela aberta). */
function removerImagem(caminho, shaVisto) {
  travaDoDestino_(caminho);
  const tudo = listarImagens();
  const x = tudo.itens.filter(function (i) { return i.caminho === caminho; })[0];
  if (!x) throw new Error('Esta imagem já não está no site.');
  if (!x.pode) throw new Error(x.aviso);
  if (x.sha !== shaVisto) throw new Error('A imagem mudou enquanto a janela estava aberta. Feche, abra de novo e confira.');
  if (x.tipo === 'banners' && /\/\d+(-mobile)?\.webp$/.test(caminho) && tudo.itens.filter(function (i) { return i.tipo === 'banners' && /\/\d+(-mobile)?\.webp$/.test(i.caminho); }).length < 2)
    throw new Error('Este é o último banner normal do site. Envie outro antes de remover.');
  const reg = lerRemovidas_();
  const novo = { caminho: caminho, sha: x.sha, nome: x.nome, quando: Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm') };
  const lista = [novo].concat(reg.lista.filter(function (r) { return r.caminho !== caminho; }));
  mudarImagem_({ path: caminho, sha: null }, lista, 'Imagem removida pela ADM AB (Luciano): ' + x.nome);
  historico_('Remover imagem', 'Removida', x.nome + ' (' + caminho.slice(SITE_IMAGENS.length) + ')');
  return novo;
}

/** Volta uma imagem removida por este menu, igual ao que era. */
function voltarImagem(caminho) {
  travaDoDestino_(caminho);
  const reg = lerRemovidas_(), r = reg.lista.filter(function (i) { return i.caminho === caminho; })[0];
  if (!r) throw new Error('Esta imagem não está na lista das removidas.');
  if (arquivosDoSite_().some(function (a) { return a.path === caminho; })) throw new Error('Já existe uma imagem no lugar desta. Nada foi mudado.');
  mudarImagem_({ path: caminho, sha: r.sha }, reg.lista.filter(function (i) { return i.caminho !== caminho; }), 'Imagem de volta pela ADM AB (Luciano): ' + r.nome);
  historico_('Voltar imagem', 'De volta', r.nome + ' (' + caminho.slice(SITE_IMAGENS.length) + ')');
  return { nome: r.nome };
}

/** Miniatura de uma removida: ela não está mais no site, vem do histórico do GitHub. */
function fotoRemovida(caminho) {
  const r = lerRemovidas_().lista.filter(function (i) { return i.caminho === caminho; })[0];
  if (!r) return '';
  return 'data:image/' + caminho.split('.').pop().toLowerCase().replace('jpg', 'jpeg') + ';base64,' + String(gh_('GET', '/git/blobs/' + r.sha).content).replace(/\s/g, '');
}

function ehImagemDoLuciano_(caminho) { try { travaDoDestino_(caminho); return true; } catch (e) { return false; } }

/** Só as pastas que os menus 9 e 10 podem mexer. */
function arquivosDoSite_() {
  const r = gh_('GET', '/git/trees/' + BRANCH_SITE + '?recursive=1');
  if (!Array.isArray(r.tree) || r.truncated) throw new Error('Não consegui ler a lista completa de imagens. Nada foi mudado.');
  return r.tree.filter(function (a) { return a.type === 'blob' && ehImagemDoLuciano_(a.path); });
}

function lerRemovidas_() {
  const c = gh_('GET', '/contents/' + ARQUIVO_REMOVIDAS + '?ref=' + BRANCH_SITE);
  const d = JSON.parse(Utilities.newBlob(Utilities.base64Decode(String(c.content).replace(/\s/g, ''))).getDataAsString('UTF-8'));
  return { lista: d.removidas || [] };
}

/** Uma gravação só: a imagem (sai ou volta) + o registro. Nunca força; se o site mudou no meio, o GitHub recusa e nada muda. */
function mudarImagem_(mudanca, removidas, mensagem) {
  travaDoDestino_(mudanca.path);
  const pai = gh_('GET', '/git/commits/' + gh_('GET', '/git/ref/heads/' + BRANCH_SITE).object.sha);
  const arvore = gh_('POST', '/git/trees', { base_tree: pai.tree.sha, tree: [
    { path: mudanca.path, mode: '100644', type: 'blob', sha: mudanca.sha },
    { path: ARQUIVO_REMOVIDAS, mode: '100644', type: 'blob', content: JSON.stringify({ sobre: 'Fotos tiradas do site pelo menu 10 da ADM AB. Nao editar a mao.', removidas: removidas }, null, 1) + '\n' },
  ] });
  const novo = gh_('POST', '/git/commits', { message: mensagem, tree: arvore.sha, parents: [pai.sha] });
  gh_('PATCH', '/git/refs/heads/' + BRANCH_SITE, { sha: novo.sha, force: false });
}

const TELA_IMAGENS = `<!DOCTYPE html><html><head><base target="_blank"><style>
body{font-family:Arial,sans-serif;font-size:14px;color:#222;margin:0;padding:4px 6px}
.topo{position:sticky;top:0;background:#fff;padding:4px 0 8px;display:flex;gap:8px;z-index:2}
input,select{font-size:15px;padding:7px;border:1px solid #bbb;border-radius:5px;box-sizing:border-box}#busca{flex:1;min-width:0}
#conta{color:#555;margin:2px 0 8px}
#grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.item{display:flex;flex-direction:column;border:1px solid #ddd;border-radius:7px;background:#fff;padding:6px;cursor:pointer;text-align:left;font:inherit;font-size:12px;overflow-wrap:anywhere;margin:0;color:#222}
.item:hover,.item:focus{border-color:#5b4a1e}.item img,.item .vazio{display:block;width:100%;height:120px;object-fit:contain;background:#14161c;border-radius:5px;margin-bottom:5px}
.livreuso{color:#b3261e;font-weight:bold}.emuso{color:#38761d}
#grande{display:block;width:100%;height:340px;object-fit:contain;background:#14161c;border-radius:7px}
.aviso{background:#fff4d6;border-left:4px solid #d9a441;padding:7px 9px;margin-top:8px}.erro{background:#fde2e1;border-left:4px solid #b3261e;padding:7px 9px;margin-top:8px}.ok{background:#d9ead3;border-left:4px solid #38761d;padding:9px;margin-top:8px}
button.b{font-size:15px;padding:9px 18px;border-radius:5px;border:1px solid #5b4a1e;background:#5b4a1e;color:#fff;margin:12px 6px 0 0;cursor:pointer}button.claro{background:#fff;color:#5b4a1e}button.perigo{background:#b3261e;border-color:#b3261e}button:disabled{opacity:.5;cursor:default}[hidden]{display:none!important}
</style></head><body>
<div id="lista"><div class="topo"><input type="text" id="busca" placeholder="Procurar pelo código ou nome" aria-label="Procurar"><select id="filtro" aria-label="Mostrar"></select></div><div id="conta">Carregando as imagens...</div><div id="grade"></div></div>
<div id="ficha" hidden><img id="grande" alt=""><h3 id="nome"></h3><div id="dados"></div><div id="recado" role="status"></div>
<button class="b perigo" id="remover">Remover do site</button><button class="b perigo" id="sim">Sim, remover</button><button class="b" id="volta">Voltar ao site</button><button class="b claro" id="nao">Não, deixar</button><button class="b claro" id="fechar">Voltar para as fotos</button></div>
<script>
var TIPOS=/*TIPOS*/,SITE='/*SITE*/',itens=[],removidas=[],atual=null,fila=[],pegando=false,fotos={};
var $=function(i){return document.getElementById(i)};
function limpo(t){return String(t||'').normalize('NFD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase()}
function url(x){return SITE+'/site/'+x.caminho.slice(12).split('/').map(encodeURIComponent).join('/')+'?v='+x.sha.slice(0,8)}
function semUso(x){return x.pode&&!!TIPOS[x.tipo]&&x.tipo!=='banners'&&x.tipo!=='livre'}
function filtros(){
  var ant=$('filtro').value||'todas';$('filtro').textContent='';
  var por=function(v,t,n){var o=document.createElement('option');o.value=v;o.textContent=t+' ('+n+')';$('filtro').appendChild(o)};
  por('todas','Todas',itens.length);por('semuso','Fotos sem uso',itens.filter(semUso).length);
  Object.keys(TIPOS).forEach(function(k){por(k,TIPOS[k],itens.filter(function(x){return x.tipo===k}).length)});
  por('removidas','Removidas',removidas.length);$('filtro').value=ant;
}
function erroDaFoto(im){im.onerror=null;im.alt='A foto ainda está sendo publicada, ou o arquivo está com defeito.';im.removeAttribute('src')}
function mostrar(){
  var f=$('filtro').value,b=limpo($('busca').value),fonte=f==='removidas'?removidas:itens;
  var v=fonte.filter(function(x){return(f==='todas'||f==='removidas'||(f==='semuso'?semUso(x):x.tipo===f))&&(!b||limpo(x.nome+' '+x.caminho.split('/').pop()+' '+(x.codigos||'')).indexOf(b)>=0)});
  $('conta').textContent=v.length?v.length+(v.length===1?' imagem':' imagens')+'. Clique numa foto para ver grande.':(f==='removidas'&&!b?'Nenhuma imagem removida.':'Nenhuma imagem encontrada.');
  $('grade').textContent='';fila=[];
  v.forEach(function(x){
    var d=document.createElement('button');d.className='item';d.type='button';
    var im=document.createElement('img');im.alt='';im.loading='lazy';
    if(f==='removidas'){if(fotos[x.caminho])im.src=fotos[x.caminho];else{im.dataset.c=x.caminho;fila.push(im)}}else{im.onerror=function(){erroDaFoto(im)};im.src=url(x)}
    d.appendChild(im);var t=document.createElement('div');t.textContent=x.nome;d.appendChild(t);
    var s=document.createElement('div');if(f==='removidas')s.textContent='Removida em '+x.quando;else if(semUso(x)){s.className='livreuso';s.textContent='Sem uso'}else if(!x.pode){s.className='emuso';s.textContent='Em uso'}
    d.appendChild(s);d.addEventListener('click',function(){abrir(x,f==='removidas')});$('grade').appendChild(d);
  });
  buscarFotos();
}
function buscarFotos(){
  if(pegando||!fila.length)return;var im=fila.shift(),c=im.dataset.c;pegando=true;
  var fim=function(s){pegando=false;if(s){fotos[c]=s;im.src=s;if(atual&&atual.removida&&atual.x.caminho===c)$('grande').src=s}buscarFotos()};
  google.script.run.withSuccessHandler(fim).withFailureHandler(function(){fim('')}).fotoRemovida(c);
}
function recado(c,t){$('recado').textContent='';if(t){var d=document.createElement('div');d.className=c;d.textContent=t;$('recado').appendChild(d)}}
function botoes(l){['remover','sim','volta','nao','fechar'].forEach(function(b){$(b).hidden=l.indexOf(b)<0;$(b).disabled=false})}
function abrir(x,removida){
  atual={x:x,removida:removida,rolagem:window.scrollY};var g=$('grande');g.onerror=null;g.removeAttribute('src');
  if(removida){if(fotos[x.caminho])g.src=fotos[x.caminho]}else{g.onerror=function(){erroDaFoto(g)};g.src=url(x)}
  $('nome').textContent=x.nome;$('dados').textContent='Arquivo: '+x.caminho.slice(12)+(x.kb?' ('+x.kb+' KB)':'');
  recado('aviso',removida?'Removida em '+x.quando+'. O cliente não vê esta imagem.':x.aviso);
  botoes(removida?['volta','fechar']:x.pode?['remover','fechar']:['fechar']);$('lista').hidden=true;$('ficha').hidden=false;window.scrollTo(0,0);
}
function voltarLista(){var r=atual?atual.rolagem:0;atual=null;$('ficha').hidden=true;$('lista').hidden=false;filtros();mostrar();window.scrollTo(0,r)}
function erro(e){recado('erro',String((e&&e.message)||e).replace(/^Error: /,''));botoes(['fechar'])}
function esperar(t){recado('aviso',t);['remover','sim','volta','nao','fechar'].forEach(function(b){$(b).disabled=true})}
$('remover').addEventListener('click',function(){recado('erro','Remover "'+atual.x.nome+'" do site? Dá para voltar depois, no filtro Removidas.');botoes(['sim','nao'])});
$('nao').addEventListener('click',function(){abrir(atual.x,false)});
$('fechar').addEventListener('click',voltarLista);
$('sim').addEventListener('click',function(){
  var x=atual.x;esperar('Removendo... Não feche esta janela.');
  google.script.run.withFailureHandler(erro).withSuccessHandler(function(r){
    itens=itens.filter(function(i){return i.caminho!==x.caminho});removidas=[r].concat(removidas.filter(function(i){return i.caminho!==x.caminho}));
    recado('ok','Removida! Em alguns minutos ela sai do site.');botoes(['fechar']);
  }).removerImagem(x.caminho,x.sha);
});
$('volta').addEventListener('click',function(){
  var x=atual.x;esperar('Voltando a imagem... Não feche esta janela.');
  google.script.run.withFailureHandler(erro).withSuccessHandler(function(){removidas=removidas.filter(function(i){return i.caminho!==x.caminho});recado('ok','A imagem voltou! Em alguns minutos está no site.');botoes(['fechar']);carregar(true)}).voltarImagem(x.caminho);
});
$('busca').addEventListener('input',mostrar);$('filtro').addEventListener('change',mostrar);
function carregar(quieto){google.script.run.withFailureHandler(function(e){if(!quieto){$('conta').textContent=String((e&&e.message)||e).replace(/^Error: /,'');$('conta').className='erro'}}).withSuccessHandler(function(d){itens=d.itens;removidas=d.removidas;filtros();if(!atual)mostrar()}).listarImagens()}
filtros();carregar();
</script></body></html>`;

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
