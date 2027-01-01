/**
 * ADM AB — planilha administrativa do Luciano (16/12/2026).
 * Menu "Administrativo AB": backup de segurança, publicações, teste de carga, conferir o site.
 *
 * SEGURANÇA
 * - A chave do GitHub fica só em Configurações do projeto → Propriedades do script → GITHUB_TOKEN.
 *   Nunca numa célula, nunca em mensagem.
 * - Este código só cria "marcas" (commit sem nenhuma alteração de arquivo) e branches de backup, e recusa qualquer outra
 *   branch e qualquer outro nome de backup. O que ele muda no site: IMAGENS, pelos menus 9 e 10, só nas pastas de fotos de
 *   perfume, banners e Tema livre (travaDoDestino_); o nome da IA, pelo menu 14 (só administrativo/ia.json); a chave do plano B, pelo menu 20 (só administrativo/vitrine.json); e o menu 11, que põe de volta os arquivos de um backup (planoDaVolta_).
 * - O menu 19 (limpeza) só tira do GitHub ETIQUETAS (branches backup-antes-... e fix-...) que já estão inteiras dentro do histórico do site
 *   (ramosParaLimpar_ e apagarRamo_). Backup de segurança, o site, o manual e qualquer cópia com algo que só existe nela: nunca.
 * - As cópias só LEEM as planilhas originais. O que está escrito na PEFUMES só muda num lugar: corrigirNaPefumes_ (menus 13 e 16),
 *   depois do "Sim" do Luciano, com cópia antes e só nas células mostradas a ele. O menu 16 também põe as caixas seletoras nas colunas.
 */

const REPO = 'artesanalblumenau/consultor-integrado-teste';
const BRANCH_SITE = 'consultor-integrado-teste';
const BRANCH_CARGA = 'teste-carga-20261204';
const SITE = 'https://www.artesanalblumenau.com.br';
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
    .addItem('11. Voltar o site para uma versão boa', 'voltarSite')
    .addItem('12. Fazer cópia das outras planilhas', 'copiarOutras')
    .addItem('13. Conferir os perfumes', 'conferirPerfumes')
    .addItem('14. Trocar a IA do consultor', 'trocarIA')
    .addItem('15. Onde fica cada coisa', 'ondeFica')
    .addItem('16. Colocar caixas seletoras na PEFUMES', 'caixasPefumes')
    .addItem('17. Testar o frete', 'testarFrete')
    .addItem('18. Ver limites e espaço', 'verLimites')
    .addItem('19. Limpar cópias antigas do GitHub', 'limparCopias')
    .addItem('20. Plano B: frasco AB no lugar da foto', 'planoB')
    .addSeparator()
    .addItem('Atualizar descrições (Para que serve)', 'atualizarDescricoes')
    .addItem('Arrumar aparência das abas', 'arrumarAparencia')
    .addItem('Preparar a planilha (1ª vez)', 'prepararPlanilha')
    .addItem('Conferir a chave do GitHub', 'conferirChave')
    .addItem('Ligar ou desligar as rotinas de segunda-feira', 'copiaAutomaticaPefumes')
    .addItem('Ligar ou desligar só a cópia das outras planilhas', 'copiaAutomaticaOutras')
    .addToUi();
  try { // recado da conferência de segunda-feira (some depois que ele usa o menu 13)
    const n = PropertiesService.getScriptProperties().getProperty('PERFUMES_AVISO');
    if (n) SpreadsheetApp.getActive().toast('Achei ' + n + ' coisa(s) para ver nos perfumes. Use o menu 13. Conferir os perfumes.', 'Conferência de segunda-feira', 20);
    const ia = PropertiesService.getScriptProperties().getProperty('IA_AVISO');
    if (ia) SpreadsheetApp.getActive().toast(ia + ' Use o menu 14. Trocar a IA do consultor.', 'IA do consultor', 20);
    const lim = PropertiesService.getScriptProperties().getProperty('LIMITES_AVISO');
    if (lim) SpreadsheetApp.getActive().toast(lim + ' Use o menu 18. Ver limites e espaço.', 'Limites e espaço', 20);
  } catch (e) { /* o menu aparece do mesmo jeito */ }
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
  ['Enviar imagem para o site', 'Menu 9: foto de perfume, foto de vela, banner (1 a 10), imagem do Tema livre ou de tópico extra das Informações, direto do computador, sem abrir o GitHub. O nome e a pasta são automáticos. Cada envio publica no site.'],
  ['Limites e limpeza do GitHub', 'Menu 18: mostra se o GitHub e a Cloudflare estão perto de algum limite (Tranquilo, Atenção, Muita atenção, URGENTE). Menu 19: tira as cópias antigas que não fazem falta; os backups de segurança ficam.'],
  ['Ver e remover imagens', 'Menu 10: mostra todas as fotos de perfume, banners e imagens do Tema livre em miniatura. Procura pelo código ou nome, mostra as que estão sem uso, remove uma por vez e volta uma que foi removida. Foto de perfume que está na PEFUMES não sai.'],
  ['Voltar o site para uma versão boa', 'Menu 11: escolhe um dos seus backups de segurança e põe o site como era naquele dia, sem abrir a Cloudflare. A versão de agora fica guardada e aparece na mesma lista, para desfazer. As planilhas não mudam.'],
  ['Cópias das outras planilhas', 'Menu 12: copia MENSAGENS DO SITE, Caderno, Fidelidade, 5 MAIS VISTOS, Avaliacoes e Enquete para a pasta "Copias de seguranca das outras planilhas" do Drive. Guarda as 4 mais novas de cada uma e mostra o espaço usado. Dá para desligar só esta cópia automática, no fim do menu. O link de cada planilha fica nesta aba, coluna B.'],
  ['Conferir os perfumes', 'Menu 13: procura na PEFUMES o que está faltando ou fora do padrão (foto, preço, notas, código repetido, escrita). Erro de escrita dá para corrigir dali: escolha em "Corrigir" e use o menu 13 de novo (ele pergunta antes de mudar). "Deixar assim" = não avisar mais daquilo.'],
  ['Trocar a IA do consultor', 'Menu 14 e aba IA: escolhe a IA principal e a reserva numa caixinha. O site testa antes; se não passar, nada muda. A lista de IAs do Google se atualiza sozinha toda segunda-feira.'],
  ['Onde fica cada coisa', 'Menu 15 e aba "Onde fica": o mapa de todas as planilhas e abas, por assunto (banners, frete, temas...), com o link para abrir cada uma. Procure com Ctrl+F.'],
  ['Caixas seletoras na PEFUMES', 'Menu 16: põe a listinha de escolha em Gênero, Árabe, Tem 60ml, Tem 100ml, Novidade, Disponibilidade e Visível, para não precisar adivinhar a palavra. Mostra o que vai fazer e copia a planilha antes. Só precisa usar uma vez.'],
  ['Testar o frete', 'Menu 17: confere a planilha, o site e calcula 4 pedidos de exemplo. Se tiver problema, diz o motivo e o que fazer. Fica na aba "Teste do frete". Não muda nada.'],
  ['Planilha Enquete', 'Pergunta para os clientes, no lugar de "Os mais vistos". STATUS ATIVA = aparece no site. Só uma por vez.'],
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
      inicio.getRange(linha, 1, 1, 2).setValues([[d[0], !/^Planilha |^Cópias de segurança/.test(d[0]) ? '' : '(cole aqui o link)']]);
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
  // Só guarda como boa a versão que está mesmo no ar (28/12: a Cloudflare parou de publicar sem avisar).
  const p = publicacao_(topo);
  if (p.situacao === 'publicando' || p.situacao === 'parada') {
    historico_('Backup de segurança', 'Não feito', p.situacao === 'parada' ? 'a publicação não entrou no site' : 'o site ainda está publicando');
    avisar_(p.situacao === 'parada' ? 'O backup NÃO foi feito.\n\n' + AVISO_PARADA
      : 'Espere um pouquinho: a última mudança ainda está entrando no site.\n\n"' + msgTopo + '"\n\nUse o menu 1 de novo daqui a 5 minutos.');
    return;
  }
  const quando = dataBr_(topo.commit.committer.date);
  const resp = ui.alert('Fazer backup de segurança',
    'Versão que está no ar agora (publicada em ' + quando + '):\n"' + msgTopo + '"\n\n' +
    (p.situacao === 'nao-sei' ? 'Atenção: não consegui conferir se esta é a versão que está no ar. Olhe o site antes.\n\n' : '') +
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
// ---------------------------------------------------------------- a publicação entrou no ar? (Luciano 28/12: "tem que blindar")
// Quem publica é a Cloudflare, ligada ao GitHub. O site diz qual versão está no ar em /site/versao.json (vite.config.ts). Só lê.
const AVISO_PARADA = 'A última mudança está no GitHub, mas NÃO entrou no site. O site continua funcionando com a versão de antes.\n\n' +
  'O que fazer: espere 10 minutos e use o menu 5. Se continuar, a Cloudflare pode ter perdido a ligação com o GitHub. O passo a passo está no manual, parte 11, "O site parou de atualizar".';

function versaoNoAr_() {
  try {
    const r = UrlFetchApp.fetch(SITE + '/site/versao.json?v=' + Date.now(), { muteHttpExceptions: true });
    const v = String(JSON.parse(r.getContentText()).versao || '');
    return /^[0-9a-f]{40}$/.test(v) ? v : '';
  } catch (e) { return ''; } // versão antiga do site, sem este arquivo
}

/** em-dia, publicando (menos de 10 minutos), parada ou nao-sei. */
function publicacao_(commit) {
  const topo = commit || gh_('GET', '/commits/' + BRANCH_SITE), noAr = versaoNoAr_();
  const minutos = (Date.now() - new Date(topo.commit.committer.date).getTime()) / 60000;
  return { situacao: !noAr ? 'nao-sei' : noAr === topo.sha ? 'em-dia' : minutos < 10 ? 'publicando' : 'parada' };
}

/** A janelinha do menu 9 pergunta de tempo em tempo se a imagem já entrou. */
function publicacaoEntrou() { return publicacao_().situacao; }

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

  let publicado = '';
  try {
    const p = publicacao_();
    if (p.situacao === 'parada') problemas.push(AVISO_PARADA);
    else publicado = p.situacao === 'em-dia' ? '\n\nA última mudança já está no ar.' : p.situacao === 'publicando' ? '\n\nA última mudança ainda está entrando no site (leva uns minutos).' : '';
  } catch (e) { /* sem o GitHub agora: o resto da conferência vale */ }

  const ok = problemas.length === 0;
  historico_('Conferir o site', ok ? 'OK' : 'COM PROBLEMA', ok ? chat : problemas.join('; '));
  avisar_(ok ? 'Site no ar e respondendo.\n\n' + chat + publicado : 'Atenção:\n- ' + problemas.join('\n- ') + '\n\nSe o site estiver fora, use o atalho "Voltar versão" da aba Início ou chame o Claude.');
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
// Desde 31/12 isso acontece sozinho ao abrir a planilha e ao mudar uma linha; o menu 6 ficou para ligar isso e para emergência.
// A linha "Backup de segurança da versão no ar" é automática: aparece só quando falta (some depois do menu 1).
const SITUACOES = { falta: '⏳ Falta', esperando: '⏸️ Esperando', ideia: '💡 Ideia', feito: '✅ Feito', tirada: '❌ Tirar' };
const TITULOS_TAREFAS = ['Nº', 'Tarefa', 'Quem', 'Quando', 'Situação', 'Data'];

function atualizarTarefas() {
  const sozinho = ligarTarefasSozinhas_(); // Luciano 31/12: "sempre tem que ir lá atualizar, às vezes eu vou esquecer"
  const r = comTravaTarefas_(function () { return sincronizarTarefas_(false); });
  SpreadsheetApp.getActive().setActiveSheet(aba_('Tarefas'));
  historico_('Lista de tarefas', r.mudancas.length ? 'Gravado' : 'Atualizada', r.mudancas.join('; ') || ('faltam ' + r.faltam));
  avisar_((r.mudancas.length ? 'Gravei o que você mudou:\n- ' + r.mudancas.join('\n- ') + '\n\n' : '') +
    'Faltam ' + r.faltam + ' tarefa(s). Estão na aba "Tarefas".' +
    (sozinho === 'agora' ? '\n\nPronto: daqui para a frente a aba se atualiza sozinha. Não precisa mais usar este menu.' :
      sozinho === 'nao' ? '\n\nNão consegui ligar a atualização sozinha. Por enquanto continue usando este menu, e avise o Claude.' : ''));
}

// Atualiza sozinha (Luciano 31/12), com dois avisos do Google criados uma vez só, pelo menu 6:
// abriu a planilha = busca o que mudou; mexeu numa linha da aba Tarefas = grava só aquela linha, sem redesenhar a aba embaixo dele.
function ligarTarefasSozinhas_() {
  try {
    const tem = ScriptApp.getProjectTriggers().map(function (g) { return g.getHandlerFunction(); });
    const ss = SpreadsheetApp.getActive(), novo = function (f) { return ScriptApp.newTrigger(f).forSpreadsheet(ss); };
    const falta = ['tarefasAoAbrir', 'tarefasAoMudar'].filter(function (f) { return tem.indexOf(f) < 0; });
    if (falta.indexOf('tarefasAoAbrir') >= 0) novo('tarefasAoAbrir').onOpen().create();
    if (falta.indexOf('tarefasAoMudar') >= 0) novo('tarefasAoMudar').onEdit().create();
    return falta.length ? 'agora' : 'ja';
  } catch (e) { return 'nao'; }
}

/** Uma gravação de cada vez (duas mudanças rápidas não se atropelam). */
function comTravaTarefas_(fazer) {
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(25000)) throw new Error('A lista de tarefas está ocupada. Tente de novo em 1 minuto.');
  try { return fazer(); } finally { trava.releaseLock(); }
}

/** Lê a lista, aplica a mudança e grava. Se alguém gravou no meio, lê de novo e repete (até 3 vezes). */
function gravarMudancas_(aplicar) {
  for (let vez = 1; ; vez++) {
    const arq = lerTarefas_(), r = aplicar(arq.dados);
    if (!r.mudancas.length) return r;
    r.dados.atualizado = Utilities.formatDate(new Date(), FUSO, "dd/MM/yyyy HH'h'mm");
    try { gravarTarefas_(r.dados, arq.sha, 'Tarefas pela ADM AB (Luciano): ' + r.mudancas.join('; ').slice(0, 200)); return r; }
    catch (e) { if (vez >= 3 || !/conflito/.test(String(e && e.message))) throw e; Utilities.sleep(800); }
  }
}

function linhasTarefas_(aba) { return aba.getLastRow() > 2 ? aba.getRange(3, 1, aba.getLastRow() - 2, 7).getDisplayValues() : []; }

/** Grava o que mudou na aba e a redesenha. sozinha = ao abrir: não redesenha se já está igual, nem se ele começou a escrever. */
function sincronizarTarefas_(sozinha) {
  const aba = aba_('Tarefas'), linhas = linhasTarefas_(aba);
  const hoje = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy');
  const r = gravarMudancas_(function (dados) { return mesclarTarefas_(dados, linhas, hoje); });
  let backupFalta = false;
  try { backupFalta = !/^BACKUP DE SEGURANCA OK/.test(String(gh_('GET', '/commits/' + BRANCH_SITE).commit.message)); } catch (e) { /* sem a linha automática */ }
  const tabela = montarTabelaTarefas_(r.dados, backupFalta), saida = { mudancas: r.mudancas, faltam: tabela.faltam, desenhou: false };
  if (sozinha) {
    const agora = linhasTarefas_(aba), texto = function (l) { return JSON.stringify(l.map(function (c) { return c.map(String); }).filter(function (c) { return c.join('').trim(); })); };
    if (texto(agora) !== texto(linhas) || texto(agora) === texto(tabela.linhas)) return saida;
  }
  desenharTarefas_(aba, tabela);
  saida.desenhou = true;
  return saida;
}

/** Chamada pelo Google quando ele abre a ADM AB. Falhou = fica como estava (o menu 6 continua valendo). */
function tarefasAoAbrir() {
  try { comTravaTarefas_(function () { return sincronizarTarefas_(true); }); } catch (e) { /* sem internet ou GitHub fora: tenta na próxima vez */ }
}

/** Chamada pelo Google quando ele muda uma célula. Só age na aba Tarefas, da coluna Tarefa até a Situação. */
function tarefasAoMudar(e) {
  const faixa = e && e.range;
  if (!faixa) return;
  const aba = faixa.getSheet();
  if (aba.getName() !== 'Tarefas') return;
  const c1 = faixa.getColumn(), c2 = c1 + faixa.getNumColumns() - 1, l1 = Math.max(3, faixa.getRow()), l2 = Math.min(faixa.getRow() + faixa.getNumRows() - 1, l1 + 49);
  if (c2 < 2 || c1 > 5 || l2 < l1) return;
  try {
    const mudou = comTravaTarefas_(function () { return gravarLinhasTarefas_(aba, l1, l2 - l1 + 1, c1, c2); });
    if (mudou.length) SpreadsheetApp.getActive().toast(mudou.join('; ').slice(0, 150), 'Tarefa gravada', 5);
  } catch (err) {
    SpreadsheetApp.getActive().toast('Não consegui gravar agora. Use o menu 6 daqui a pouco.', 'Tarefas', 10);
  }
}

function gravarLinhasTarefas_(aba, primeira, quantas, c1, c2) {
  const hoje = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy');
  const linhas = aba.getRange(primeira, 1, quantas, 7).getDisplayValues();
  const r = gravarMudancas_(function (dados) { return aplicarLinhas_(dados, linhas, c1, c2, hoje); });
  if (!r.mudancas.length) return [];
  const agora = aba.getRange(primeira, 1, quantas, 7).getDisplayValues();
  r.achadas.forEach(function (t, i) {
    if (!t || String(agora[i][1]).trim() !== String(linhas[i][1]).trim()) return; // a linha mudou no meio: a próxima abertura acerta
    if (!String(agora[i][0]).trim()) aba.getRange(primeira + i, 1).setValue(t.n);
    aba.getRange(primeira + i, 5, 1, 3).setValues([[SITUACOES[t.situacao] || t.situacao, t.data || '', t.situacao]]);
    aba.getRange(primeira + i, 1, 1, TITULOS_TAREFAS.length).setBackground(t.situacao === 'feito' ? '#d9ead3' : null);
  });
  aba.getRange(1, 1).setValue(tituloTarefas_(montarTabelaTarefas_(r.dados, String(aba.getRange(3, 1).getDisplayValue()).trim() === 'auto').faltam));
  return r.mudancas;
}

/** O mesmo do menu 6, só para as linhas mexidas, e também o texto (Tarefa, Quem, Quando) das colunas que ele mexeu. */
function aplicarLinhas_(dadosOriginais, linhas, c1, c2, hoje) {
  const r = mesclarTarefas_(dadosOriginais, linhas, hoje);
  r.achadas = linhas.map(function (l) {
    const n = String(l[0]).trim(), texto = String(l[1]).trim();
    if (n === 'auto' || (!n && !texto)) return null;
    const t = r.dados.tarefas.filter(function (x) { return n ? String(x.n) === n : x.tarefa === texto; }).pop();
    if (!t) return null;
    [[2, 'tarefa'], [3, 'quem'], [4, 'quando']].forEach(function (c) {
      const v = String(l[c[0] - 1]).trim();
      if (!n || c[0] < c1 || c[0] > c2 || v === String(t[c[1]] || '').trim() || (c[1] === 'tarefa' && !v)) return;
      t[c[1]] = v;
      r.mudancas.push('Nº ' + t.n + ': mudou ' + { tarefa: 'o texto', quem: 'quem faz', quando: 'quando' }[c[1]]);
    });
    return t;
  });
  return r;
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
      // já entrou e a linha só ficou sem o número (a gravação foi interrompida): não entra duas vezes
      if (dados.tarefas.some(function (x) { return x.tarefa === tarefa && x.situacao !== 'feito' && x.situacao !== 'tirada'; })) return;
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

function tituloTarefas_(faltam) {
  return 'Faltam ' + faltam + ' tarefa(s). Mude a Situação, ou escreva uma tarefa nova numa linha vazia no fim (sem Nº): grava sozinho em alguns segundos.';
}

function desenharTarefas_(aba, tabela) {
  aba.clear();
  aba.getRange(1, 1, aba.getMaxRows(), aba.getMaxColumns()).clearDataValidations();
  aba.getRange(1, 1).setValue(tituloTarefas_(tabela.faltam))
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
function gh_(metodo, caminho, dados, quieto) {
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
  if (!quieto) historico_('Erro do GitHub', motivo, metodo + ' ' + caminho);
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
  if (!/^backup-(seguranca-ok|antes-voltar)-\d{8}-\d{4}$/.test(nome)) throw new Error('Nome de backup não permitido: ' + nome);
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
  // As outras rotinas da mesma madrugada (24/12). Uma falhar não atrapalha a cópia da PEFUMES nem a seguinte.
  try {
    const e = copiaOutrasLigada_() ? espacoDoDrive_() : null;
    if (!e) { /* o Luciano desligou só esta */ } else if (e.cheio) historico_('Cópia das outras planilhas', 'NÃO feita: Drive quase cheio', e.texto); else copiarOutras_();
  } catch (e) { historico_('Cópia das outras planilhas', 'Não deu certo', e.message); }
  try {
    const n = conferirPerfumes_().faltam, props = PropertiesService.getScriptProperties();
    if (n) props.setProperty('PERFUMES_AVISO', String(n)); else props.deleteProperty('PERFUMES_AVISO');
  } catch (e) { historico_('Conferir perfumes', 'Não deu certo', e.message); }
  try { conferirIAs_(); } catch (e) { historico_('IA do consultor', 'Não deu certo', e.message); }
  try { avisoDosLimites_(medirLimites_()); } catch (e) { historico_('Limites e espaço', 'Não deu certo', e.message); }
}

function copiaAutomaticaPefumes() {
  const ui = SpreadsheetApp.getUi(), gatilhos = gatilhosDaCopia_();
  const ligada = gatilhos.length > 0;
  const oque = 'Toda segunda-feira de madrugada o Google copia a PEFUMES' + (copiaOutrasLigada_() ? ', copia as outras planilhas' : '') + ', confere os perfumes, procura IA nova no Google e vê os limites do GitHub e da Cloudflare.';
  const resp = ui.alert('Rotinas de segunda-feira', ligada
    ? 'Estão LIGADAS. ' + oque + '\n\nQuer DESLIGAR?'
    : 'Estão DESLIGADAS. ' + oque + '\n\nQuer LIGAR?', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) return;
  if (ligada) gatilhos.forEach(function (g) { ScriptApp.deleteTrigger(g); });
  else ligarRotinas_();
  historico_('Rotinas de segunda-feira', ligada ? 'Desligadas' : 'Ligadas', ligada ? '' : 'cópias, conferência dos perfumes e lista de IAs');
  avisar_(ligada ? 'Rotinas de segunda-feira desligadas.' : 'Rotinas ligadas: toda segunda-feira de madrugada.');
}

function ligarRotinas_() { ScriptApp.newTrigger('copiaSemanalPefumes').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).inTimezone(FUSO).create(); }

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
// O menu 9 não manda mais banner de data (Luciano 29/12: banner temático vai num número de 1 a 10). A lista fica só para o menu 10 dar nome a um antigo.
const DATAS_BANNER = { carnaval: 'Carnaval', pascoa: 'Páscoa', maes: 'Dia das Mães', namorados: 'Dia dos Namorados', pais: 'Dia dos Pais', oktoberfest: 'Oktoberfest', halloween: 'Halloween', blackfriday: 'Black Friday', natal: 'Natal', anonovo: 'Ano Novo', livre: 'Tema livre' };
const PECAS_TEMA_LIVRE = { fundo: 'Foto do computador', 'fundo-mobile': 'Foto do celular', enfeite: 'Enfeite', rodape: 'Figura do rodapé' };
// Banner 1 a 10 (Luciano 25/12): a imagem nunca apaga o banner de sempre; os dias são da aba Banners. O número vai por extenso no nome do arquivo (src/domain/bannerNames.ts explica por quê).
const LUGARES_TEMPORARIOS = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'];
// Velas (Luciano 28/12): a foto é ligada pelo código (ABV001.webp). O endereço é o da planilha VELAS, o mesmo que o site lê (public/site/velas.js).
const VELAS_URL = 'https://script.google.com/macros/s/AKfycbyLcwnq06EvKDzObAkE4VNID9PUc_8YkIX20yCx-qu2LlQGUf83biTrnyY-PNHiaPdsug/exec';
const PASTAS_PERFUME = ['masculinos', 'femininos', 'unissex'];

function enviarImagem() {
  const tela = HtmlService.createHtmlOutput(TELA_ENVIAR
    .replace('/*PECAS*/', JSON.stringify(PECAS_TEMA_LIVRE)))
    .setWidth(760).setHeight(760);
  SpreadsheetApp.getUi().showModalDialog(tela, 'Enviar imagem para o site');
}

/** Código → nome e gênero, para a janelinha mostrar de quem é o código na hora em que ele digita (Luciano 28/12). Só lê. */
function nomesDosPerfumes() {
  const nomes = {};
  perfumesDaPlanilha_().forEach(function (x) {
    if (nomes[x.codigo]) nomes[x.codigo][2] = 'repetido';
    else nomes[x.codigo] = [x.inspiracao, x.genero];
  });
  return nomes;
}

/** As velas com Situação ATIVADO na planilha VELAS, como o site lê. Só lê. */
function velasDaPlanilha_() {
  const d = JSON.parse(UrlFetchApp.fetch(VELAS_URL, { muteHttpExceptions: true, followRedirects: true }).getContentText());
  if (!d || !Array.isArray(d.velas) || d.erro) throw new Error('Não consegui ler a planilha VELAS agora. Tente de novo em 1 minuto.');
  return d.velas;
}
function nomesDasVelas() {
  const nomes = {};
  velasDaPlanilha_().forEach(function (v) { nomes[v.codigo] = [v.aroma, v.tamanho]; });
  return nomes;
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
  if (String(pedido.tipo) === 'banner') d.antigos = bannersAntigos_(pedido.numero, listarPasta_(SITE_IMAGENS + 'banners')).length;
  return d;
}

/** O banner antigo ("de sempre") deste número, nos dois tamanhos. O novo que ele manda tem outro nome (temporario-...). */
function bannersAntigos_(numero, arquivos) {
  const n = String(Number(numero));
  return arquivos.filter(function (a) { return a.name === n + '.webp' || a.name === n + '-mobile.webp'; });
}

/** Caixinha "Apagar o banner antigo" (Luciano 26/12): grava o novo e tira o antigo de uma vez só. O antigo fica em "Removidas" (menu 10). */
function gravarBannerApagandoAntigo_(d, numero, bytes) {
  const pasta = listarPasta_(SITE_IMAGENS + 'banners'), antigos = bannersAntigos_(numero, pasta);
  if (!antigos.length) return 0;
  const outros = pasta.filter(function (a) { return /^\d+(-mobile)?\.webp$/.test(a.name) && antigos.indexOf(a) < 0; });
  if (!outros.length) throw new Error('Este é o último banner antigo do site: ele não pode ser apagado. Desmarque a caixinha e envie de novo. Nada foi enviado.');
  const quando = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm');
  const saem = antigos.map(function (a) {
    return { caminho: SITE_IMAGENS + 'banners/' + a.name, sha: a.sha, nome: 'Banner ' + Number(numero) + (a.name.indexOf('-mobile') > 0 ? ' (celular)' : ' (computador)'), quando: quando };
  });
  const jaTirados = lerRemovidas_().lista.filter(function (r) { return !saem.some(function (s) { return s.caminho === r.caminho; }); });
  const novo = gh_('POST', '/git/blobs', { content: Utilities.base64Encode(bytes), encoding: 'base64' });
  mudarImagem_([{ path: d.caminho, sha: novo.sha }].concat(saem.map(function (s) { return { path: s.caminho, sha: null }; })), saem.concat(jaTirados),
    'Imagem pela ADM AB (Luciano): ' + d.titulo + (d.sha ? ' (trocada)' : ' (nova)') + ', e o banner antigo saiu');
  return saem.length;
}

/** Chamada pelo botão Enviar. Refaz a conta do destino (não confia na janelinha) e grava só esse arquivo. */
function gravarEnvio(pedido, base64, shaVisto) {
  const d = prepararEnvio(pedido);
  if (d.sha !== String(shaVisto || '')) throw new Error('A imagem do site mudou enquanto a janela estava aberta. Confira de novo e envie.');
  const bytes = Utilities.base64Decode(String(base64 || ''));
  if (formatoDosBytes_(bytes) !== d.formato.replace('jpeg', 'jpg')) throw new Error('A imagem chegou com defeito. Nada foi enviado. Tente de novo.');
  if (bytes.length > 3 * 1024 * 1024) throw new Error('A imagem ficou pesada demais. Nada foi enviado.');
  const apagou = pedido.tipo === 'banner' && pedido.apagarAntigo === true ? gravarBannerApagandoAntigo_(d, pedido.numero, bytes) : 0;
  if (apagou) {
    historico_('Enviar imagem', 'Nova, e o antigo saiu', d.titulo + ' → ' + d.caminho.slice(SITE_IMAGENS.length) + '. O antigo está no menu 10, Removidas.');
    return { titulo: d.titulo, ver: d.ver, apagou: true };
  }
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
    return { caminho: SITE_IMAGENS + 'banners/temporario-' + LUGARES_TEMPORARIOS[n - 1] + sufixo, titulo: 'Banner ' + n + onde,
      avisos: ['Quem decide os dias é a linha ' + n + ' da aba Banners (MENSAGENS DO SITE). Sem data lá, ele entra no site em alguns minutos.'], ver: SITE + '/?banners=previa' };
  }
  if (tipo === 'livre') {
    if (!Object.prototype.hasOwnProperty.call(PECAS_TEMA_LIVRE, p.peca)) throw new Error('Escolha a imagem do Tema livre.');
    return { caminho: SITE_IMAGENS + 'imagens/temas/livre/' + p.peca + '.webp', titulo: 'Tema livre: ' + PECAS_TEMA_LIVRE[p.peca],
      avisos: ['Só aparece para o cliente nas datas do Tema livre na aba Temas.'], ver: SITE + '/?tema=livre' };
  }
  if (tipo === 'topico') {
    const n = Number(p.topico);
    if (!(n >= 1 && n <= 5 && n === Math.floor(n))) throw new Error('Escolha o número do tópico extra, de 1 a 5.');
    return { caminho: SITE_IMAGENS + 'imagens/informacoes/topico-extra-' + n + '.webp', titulo: 'Tópico extra ' + n + ' das Informações',
      avisos: ['O tópico só aparece no site com ATIVO na linha "Tópico extra ' + n + '" da aba Informações (MENSAGENS DO SITE).'], ver: SITE + '/#informacoes' };
  }
  if (tipo === 'vela') {
    const codigo = String(p.codigo || '').toUpperCase().replace(/\s+/g, '');
    if (!/^ABV\d{3}$/.test(codigo)) throw new Error('Código inválido. Use ABV e 3 números, por exemplo ABV028.');
    const vela = velasDaPlanilha_().filter(function (v) { return v.codigo === codigo; })[0];
    return { caminho: SITE_IMAGENS + 'imagens/velas/' + codigo + '.webp', titulo: codigo + (vela ? ' - ' + vela.aroma + ' (' + vela.tamanho + ')' : ''),
      avisos: vela ? [] : ['O ' + codigo + ' não está ligado na planilha VELAS. Se for vela nova, pode enviar a foto e ligar a linha depois. Se não for, confira o número.'], ver: SITE + '/?velas=previa#velas-' + codigo };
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
  const banner = /^public\/site\/banners\/(10|[1-9]|carnaval|pascoa|maes|namorados|pais|oktoberfest|halloween|blackfriday|natal|anonovo|livre|temporario-(um|dois|tres|quatro|cinco|seis|sete|oito|nove|dez))(-mobile)?\.webp$/;
  const livre = /^public\/site\/imagens\/temas\/livre\/(fundo|fundo-mobile|enfeite|rodape)\.webp$/;
  const perfume = /^public\/site\/imagens\/(masculinos|femininos|unissex)\/[^\/\\]+\.(webp|png|jpg|jpeg)$/i;
  const topico = /^public\/site\/imagens\/informacoes\/topico-extra-[1-5]\.webp$/;
  const vela = /^public\/site\/imagens\/velas\/ABV\d{3}\.webp$/;
  if (!(vela.test(caminho) || banner.test(caminho) || livre.test(caminho) || topico.test(caminho) || perfume.test(caminho)) || caminho.indexOf('..') >= 0) throw new Error('Trava: este menu só grava imagens. Nada foi enviado.');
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
.quadros{display:flex;gap:12px;align-items:flex-end}.quadros>div{text-align:center;font-size:12px;color:#555}
.quadro{position:relative;box-sizing:border-box;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#0d1017;border:1px solid #2b3140;border-radius:12px;margin-top:4px}
.quadro img{display:block;box-sizing:border-box;width:100%;object-fit:contain}
.quadro i{position:absolute;color:#d8b66c;font:500 12px Georgia,serif;letter-spacing:.09em;border-bottom:1px solid #d8b66c}
#qCelular{width:130px;height:190px}#qCelular img{height:180px;padding:4px}#qCelular i{top:50%;left:8px;font-size:9px;letter-spacing:.055em;transform:translate(-50%,-50%) rotate(90deg)}
#qComputador{width:366px;height:170px}#qComputador img{height:160px;padding:6px}#qComputador i{top:12px;right:13px}
.noSite{position:relative;margin:4px auto 0;overflow:hidden;border-radius:6px}.noSite img{display:block;width:100%}.noSite i{position:absolute;box-sizing:border-box;pointer-events:none}
.seta{top:50%;transform:translateY(-50%);border-radius:50%;aspect-ratio:1;background:rgba(10,12,16,.55);border:1.5px solid #e5bd67}.seta::after{content:'';position:absolute;left:50%;top:50%;width:30%;height:30%;box-sizing:border-box;border-top:2px solid #e5bd67;border-right:2px solid #e5bd67}
#setaE::after{transform:translate(-35%,-50%) rotate(-135deg)}#setaD::after{transform:translate(-65%,-50%) rotate(45deg)}#bolinhas{left:50%;bottom:3.4%;transform:translateX(-50%);width:7.7%;height:6.3%;border-radius:30px;background:rgba(8,10,14,.42)}
.aviso{background:#fff4d6;border-left:4px solid #d9a441;padding:7px 9px;margin-top:8px}
.erro{background:#fde2e1;border-left:4px solid #b3261e;padding:7px 9px;margin-top:8px}
.ok{background:#d9ead3;border-left:4px solid #38761d;padding:9px;margin-top:8px}
input[type=file]{display:block}input[type=range]{width:100%}#quem b{display:block;font-size:20px}#achados p{margin:8px 0 2px}#achados button{display:block;width:100%;text-align:left;margin-top:4px;padding:8px 10px;background:#f6f1e2;color:#222;border:1px solid #d8c891}#achados button:hover,#achados button:focus{background:#ead9a6}#achados span{color:#666}
button{font-size:15px;padding:9px 18px;border-radius:5px;border:0;background:#5b4a1e;color:#fff;margin-top:14px;cursor:pointer}
#botoes{position:sticky;bottom:0;background:#fff;padding-bottom:8px}.claro{background:#fff;color:#5b4a1e;border:1px solid #5b4a1e}
button:disabled{background:#bbb;cursor:default}[hidden]{display:none!important}
</style></head><body>
<label for="tipo">1. O que você vai enviar?</label>
<select id="tipo"><option value="perfume">Foto de perfume</option><option value="vela">Foto de vela</option><option value="banner">Banner (1 a 10)</option><option value="livre">Imagem do Tema livre</option><option value="topico">Imagem de tópico extra (Informações)</option></select>
<div id="cPerfume"><label for="codigo" id="tCodigo">2. Código ou nome do perfume</label><input type="text" id="codigo" placeholder="Ex.: ABF110 ou Good Girl" autocomplete="off"><div id="achados" hidden></div><div id="quem" role="status" hidden><b id="quemNome"></b><span id="quemResto"></span></div></div>
<div id="cBanner" hidden><label for="numero">2. Número do banner</label><select id="numero"></select></div>
<div id="cLivre" hidden><label for="peca">2. Qual imagem?</label><select id="peca"></select></div>
<div id="cTopico" hidden><label for="topico">2. Qual tópico extra?</label><select id="topico"><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option></select></div>
<div id="cTela" hidden><label for="tela">Para qual tela?</label><select id="tela"><option value="">Computador (2048 x 576)</option><option value="1">Celular (1080 x 1200)</option></select></div>
<label for="arquivo">3. Escolha a imagem no computador</label><input type="file" id="arquivo" accept=".png,.jpg,.jpeg,.webp">
<button id="conferir">Conferir</button>
<div id="recado" role="status"></div>
<div id="card" hidden><div id="coube" role="status"></div><label>POR FORA: a vitrine, o card que o cliente vê primeiro</label><div class="quadros"><div>No celular<div class="quadro" id="qCelular"><img alt="Como fica no card do celular"><i>REFERÊNCIA</i></div></div><div>No computador<div class="quadro" id="qComputador"><img alt="Como fica no card do computador"><i>REFERÊNCIA</i></div></div></div></div>
<div id="cSetas" hidden><label>Como vai ficar no site, com as setas</label><div class="noSite" id="noSite"><img alt="O banner com as setas do site por cima"><i class="seta" id="setaE"></i><i class="seta" id="setaD"></i><i id="bolinhas"></i></div><button type="button" id="afastar" class="claro">Afastar das setas</button><div id="dica" class="aviso" role="status"></div></div>
<div id="fotos" class="fotos" hidden><div id="qAtual">Está no site hoje<img id="atual" alt="Imagem que está no site hoje"></div><div id="qNova"><span id="tNova">Vai ficar assim</span><img id="nova" alt="Imagem que você vai enviar"></div></div>
<div id="cFundo" hidden><label for="fundo">Recorte do fundo</label><select id="fundo"><option value="normal">Automático</option><option value="forte">Sobrou fundo: tirar mais</option><option value="cuidado">Comeu parte do frasco: tirar menos</option><option value="nada">Deixar o fundo como está</option></select></div>
<div id="cCorte" hidden><label for="corteY">Subir ou descer o corte</label><input type="range" id="corteY" min="0" max="100"><label for="corteZ">Aproximar</label><input type="range" id="corteZ" min="100" max="220"></div>
<label id="cApagar" class="aviso" hidden><input type="checkbox" id="apagar"> <span id="tApagar"></span></label>
<div id="botoes"><button id="enviar" hidden>Enviar para o site</button> <button id="cancelar" class="claro" hidden>Cancelar esta imagem</button> <button id="outra" hidden>Enviar outra imagem</button></div>
<script>
var PECAS=/*PECAS*/;
var $=function(i){return document.getElementById(i)},pronto=null,vez=0,mostrar=null,AFASTADO=false;
function encher(id,obj){Object.keys(obj).forEach(function(k){var o=document.createElement('option');o.value=k;o.textContent=obj[k];$(id).appendChild(o)})}
encher('peca',PECAS);for(var n=1;n<=10;n++){var o=document.createElement('option');o.value=n;o.textContent=n;$('numero').appendChild(o)}
function recado(classe,textos){$('recado').textContent='';[].concat(textos).forEach(function(t){var d=document.createElement('div');d.className=classe;d.textContent=t;$('recado').appendChild(d)})}
function limpar(){vez++;pronto=null;AFASTADO=false;$('cSetas').hidden=true;$('afastar').hidden=$('dica').hidden=false;$('fotos').hidden=true;$('card').hidden=true;$('enviar').hidden=true;$('outra').hidden=true;$('cancelar').hidden=true;$('cFundo').hidden=true;$('cCorte').hidden=true;$('fundo').value='normal';$('cApagar').hidden=true;$('apagar').checked=false;$('conferir').hidden=false;$('conferir').disabled=false;$('recado').textContent=''}
function campos(){var t=$('tipo').value;$('cPerfume').hidden=t!=='perfume'&&t!=='vela';$('tCodigo').textContent='2. Código ou nome '+(t==='vela'?'da vela':'do perfume');$('codigo').placeholder=t==='vela'?'Ex.: ABV008 ou Alecrim':'Ex.: ABF110 ou Good Girl';$('cBanner').hidden=t!=='banner';$('cLivre').hidden=t!=='livre';$('cTopico').hidden=t!=='topico';$('cTela').hidden=t!=='banner'}
['tipo','codigo','numero','peca','topico','tela','arquivo'].forEach(function(i){$(i).addEventListener(i==='codigo'?'input':'change',function(){limpar();campos()})});
// O mesmo para as velas. falhou = nao deu para ler a planilha VELAS.
function quemEhVela(digitado,nomes,falhou){
  var c=String(digitado||'').toUpperCase().replace(/[ ]+/g,'');if(!c)return null;
  if(!nomes)return{classe:'aviso',nome:'',resto:falhou?'Não consegui ler a planilha VELAS agora. Use o código, por exemplo ABV008.':'Procurando o nome da vela...'};
  if(Object.prototype.hasOwnProperty.call(nomes,c))return{classe:'ok',nome:nomes[c][0],resto:c+(nomes[c][1]?' · '+nomes[c][1]:'')};
  return{classe:'aviso',nome:'',resto:/^ABV[0-9]{3}$/.test(c)?'O '+c+' não está ligado na planilha VELAS. Se não for vela nova, confira o número.':'Código incompleto. Exemplo: ABV008.'};
}
// De quem e o codigo digitado. nomes = lista da PEFUMES (null = ainda nao chegou). Verde so quando o codigo existe, uma vez so, com nome.
function quemE(digitado,nomes){
  var c=String(digitado||'').toUpperCase().replace(/[  ]+/g,'');if(!c)return null;
  var tem=function(k){return !!nomes&&Object.prototype.hasOwnProperty.call(nomes,k)},r={classe:'aviso',nome:'',resto:''},p=tem(c)?nomes[c]:null;
  if(!nomes)r.resto='Procurando o nome do perfume...';
  else if(p&&p[2])r={classe:'erro',nome:p[0]||c,resto:'O código '+c+' está repetido na PEFUMES. Arrume a planilha antes.'};
  else if(p&&!p[0])r.resto='O '+c+' está na PEFUMES, mas sem o nome (Inspiração).';
  else if(p)r={classe:'ok',nome:p[0],resto:c+(p[1]?' · '+p[1]:'')};
  else if(/^AB[MFU][0-9]{3,4}$/.test(c))r.resto='O '+c+' não está na PEFUMES. Se não for perfume novo, confira o número.';
  else r.resto='Código incompleto. Exemplo: ABF110.';
  return r;
}
var NOMES=null,LISTAS={perfume:null,vela:null},VELAS_PEDI=false,VELAS_FALHOU=false;
var ESCOLHIDO='';
function so(t){return String(t||'').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'')}
function pareceCodigo(t){return /^(AB[MFUV]|TESTE)[0-9]*$/.test(String(t||'').toUpperCase().replace(/[ ]+/g,''))}
// Quantas letras mudam entre a e o COMECO de b (idolo e idole = 1).
function troca(a,b){
  var l=[],i,j,m;for(j=0;j<=b.length;j++)l[j]=j;
  for(i=1;i<=a.length;i++){var d=l[0];l[0]=i;for(j=1;j<=b.length;j++){m=l[j];l[j]=Math.min(l[j]+1,l[j-1]+1,d+(a[i-1]===b[j-1]?0:1));d=m}}
  return Math.min.apply(null,l);
}
// Procura pelo nome. certos = tem o que ele escreveu; parecidos = so quando nao achou nenhum (letra trocada).
function acharPorNome(texto,nomes){
  var q=so(texto),r={certos:[],parecidos:[]};if(!nomes||q.length<2)return r;
  var lista=Object.keys(nomes).filter(function(c){return nomes[c][0]}),nome=function(c){return so(nomes[c][0])};
  var ordem=function(c){return nome(c)===q?0:nome(c).indexOf(q)===0?1:2};
  r.certos=lista.filter(function(c){return nome(c).indexOf(q)>=0}).sort(function(a,b){return ordem(a)-ordem(b)||nome(a).localeCompare(nome(b))||a.localeCompare(b)});
  if(!r.certos.length&&q.length>=4){
    var limite=q.length>=7?2:1,nota=function(c){return Math.min.apply(null,[nome(c)].concat(nomes[c][0].split(' ').map(so).filter(function(w){return w.length>=3})).map(function(w){return troca(q,w)}))};
    r.parecidos=lista.filter(function(c){return nota(c)<=limite}).sort(function(a,b){return nota(a)-nota(b)||nome(a).localeCompare(nome(b))});
  }
  return r;
}
function mostrarQuem(){
  var vela=$('tipo').value==='vela',perfume=vela||$('tipo').value==='perfume',quem=vela?function(d,n){return quemEhVela(d,n,VELAS_FALHOU)}:quemE;NOMES=LISTAS[vela?'vela':'perfume'];
  if(vela&&!VELAS_PEDI){VELAS_PEDI=true;google.script.run.withFailureHandler(function(){VELAS_FALHOU=true;mostrarQuem()}).withSuccessHandler(function(n){LISTAS.vela=n;mostrarQuem()}).nomesDasVelas()}
  var texto=$('codigo').value,r=null,lista=[],aviso='';ESCOLHIDO='';$('achados').textContent='';
  if(perfume&&texto.trim()){
    if(!NOMES||pareceCodigo(texto)){r=quem(texto,NOMES);ESCOLHIDO=pareceCodigo(texto)?texto:''}
    else{
      var a=acharPorNome(texto,NOMES);
      if(a.certos.length===1){ESCOLHIDO=a.certos[0];r=quem(ESCOLHIDO,NOMES)}
      else if(a.certos.length){lista=a.certos;aviso='Achei '+a.certos.length+'. Clique '+(vela?'na vela certa:':'no perfume certo:')}
      else if(a.parecidos.length){lista=a.parecidos;aviso='Não achei esse nome. Você quis dizer:'}
      else r={classe:'aviso',nome:'',resto:so(texto).length<2?'Continue escrevendo o nome.':'Não achei esse nome na '+(vela?'planilha VELAS':'PEFUMES')+'. Confira a escrita ou use o código.'};
    }
  }
  $('achados').hidden=!lista.length;
  if(lista.length){
    var p=document.createElement('p');p.textContent=aviso+(lista.length>12?' (mostrando 12; escreva mais do nome)':'');$('achados').appendChild(p);
    lista.slice(0,12).forEach(function(c){
      var b=document.createElement('button'),n=document.createElement('b'),x=document.createElement('span');b.type='button';n.textContent=NOMES[c][0];x.textContent=' · '+c+(NOMES[c][1]?' · '+NOMES[c][1]:'');
      b.appendChild(n);b.appendChild(x);b.addEventListener('click',function(){$('codigo').value=c;limpar();mostrarQuem();$('codigo').focus()});$('achados').appendChild(b);
    });
  }
  $('quem').hidden=!r;if(!r)return;
  $('quem').className=r.classe;$('quemNome').textContent=r.nome;$('quemNome').hidden=!r.nome;$('quemResto').textContent=r.resto;
}
$('tipo').addEventListener('change',mostrarQuem);$('codigo').addEventListener('input',mostrarQuem);
google.script.run.withFailureHandler(function(){quemE=function(d){return d?{classe:'aviso',nome:'',resto:'Não consegui ler os nomes agora. Use o código; o nome aparece quando você clicar em Conferir.'}:null};mostrarQuem()}).withSuccessHandler(function(n){LISTAS.perfume=n;mostrarQuem()}).nomesDosPerfumes();
function pedido(){return{tipo:$('tipo').value,codigo:ESCOLHIDO,numero:$('numero').value,peca:$('peca').value,topico:$('topico').value,celular:!!$('tela').value}}
function medida(p){
  if(p.tipo==='perfume')return{l:1000,a:1000,transparente:true};
  if(p.tipo==='vela')return{l:1200,a:900};
  if(p.tipo==='topico')return{l:600,a:480,transparente:true};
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
// Quadrinho do card (Luciano 28/12): mede o frasco como o site mostra. Folga em pixels ate a beirada do quadrinho, ou -1 se nao cabe.
// f = tamanho da foto e a caixa do frasco dentro dela; q = quadrinho e o espaco da foto (as mesmas medidas do site).
function folgaNoQuadrinho(f,q){
  if(!f.l||!f.a||f.x1<=f.x0||f.x0<1||f.y0<1||f.x1>f.l-1||f.y1>f.a-1)return -1;
  var k=Math.min((q.l-2-2*q.p)/f.l,(q.foto-2*q.p)/f.a),x=(q.l-f.l*k)/2,y=(q.a-f.a*k)/2;
  return Math.min(x+f.x0*k,y+f.y0*k,q.l-(x+f.x1*k),q.a-(y+f.y1*k));
}
var QUADRINHOS={qCelular:{l:130,a:190,foto:180,p:4},qComputador:{l:366,a:170,foto:160,p:6}};
function verNoQuadrinho(r){
  if(!r.frasco)return true;
  var certo=true;Object.keys(QUADRINHOS).forEach(function(i){$(i).querySelector('img').src=r.url;if(folgaNoQuadrinho(r.frasco,QUADRINHOS[i])<1)certo=false});
  $('card').hidden=false;$('coube').className=certo?'ok':'erro';
  $('coube').textContent=certo?(r.avisos.length?'✓ Coube no quadrinho, no celular e no computador. Mas leia o aviso amarelo antes de enviar.':'✓ Coube: o frasco está inteiro dentro do quadrinho, no celular e no computador.'):'✗ Não coube no quadrinho. Não dá para enviar esta foto. Escolha outra.';
  return certo;
}
// Setas do banner (Luciano 29/12): mesmo tamanho e lugar do site, em pixels, numa tela comum de notebook e de celular. Sao so desenho por cima.
var SETAS={computador:{tela:1366,tam:64,lado:22,bolinhas:true},celular:{tela:390,tam:44,lado:10,bolinhas:false}};
function verAsSetas(r,p){
  var s=SETAS[p.celular?'celular':'computador'],por=function(n){return n/s.tela*100+'%'};$('cSetas').hidden=p.tipo!=='banner';$('qNova').hidden=p.tipo==='banner';if(p.tipo!=='banner')return;
  $('noSite').style.width=p.celular?'240px':'100%';$('noSite').querySelector('img').src=r.url;$('setaE').style.width=$('setaD').style.width=por(s.tam);$('setaE').style.left=$('setaD').style.right=por(s.lado);$('bolinhas').hidden=!s.bolinhas;
  $('afastar').textContent=AFASTADO?'Deixar como estava':'Afastar das setas';
  $('dica').textContent=AFASTADO?'O desenho encolheu um pouco para o meio, só neste banner. Não gostou? Clique em "Deixar como estava".':'Alguma seta está em cima do texto? Clique em "Afastar das setas". Se não está, pode enviar assim. As setas não vão na imagem.';
}
// Encolhe o desenho para o meio e completa as beiradas com o proprio fundo (espelhado e embacado). O tamanho da imagem nao muda.
function afastarDasSetas(s){
  var W=s.width,H=s.height,w=Math.round(W*0.89),h=Math.round(H*0.89),x=Math.round((W-w)/2),y=Math.round((H-h)/2),i,j,c=tela(W,H),g=c.getContext('2d');g.imageSmoothingQuality='high';
  for(j=-1;j<=1;j++)for(i=-1;i<=1;i++){g.save();g.translate(x+w/2+i*w,y+h/2+j*h);g.scale(i?-1:1,j?-1:1);g.drawImage(s,-w/2,-h/2,w,h);g.restore()}
  var saida=c;[4,12,32,12,4,1].forEach(function(n){var t=tela(W/n,H/n),k=t.getContext('2d');k.imageSmoothingQuality='high';k.drawImage(saida,0,0,t.width,t.height);saida=t});
  // o desenho entra por cima com a beirada esfumada, para nao aparecer o corte
  var f=W*0.012;g.globalCompositeOperation='destination-in';
  [[W,0,x,w],[0,H,y,h]].forEach(function(v){var T=v[0]||v[1],d=g.createLinearGradient(0,0,v[0],v[1]);d.addColorStop(0,'rgba(0,0,0,0)');d.addColorStop((v[2]+2)/T,'rgba(0,0,0,0)');d.addColorStop((v[2]+2+f)/T,'#000');d.addColorStop((v[2]+v[3]-2-f)/T,'#000');d.addColorStop((v[2]+v[3]-2)/T,'rgba(0,0,0,0)');d.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=d;g.fillRect(0,0,W,H)});
  saida.getContext('2d').drawImage(c,0,0);return saida;
}
// Vela: corta um pedaco deitado (4 por 3), sempre no meio da largura. y = de cima (0) ate embaixo (100); z = aproximar (100 = o maior que cabe).
function corteDaVela(l,a,y,z){var cl=Math.min(l,a*4/3)*100/z,ca=cl*3/4;return{x:(l-cl)/2,y:(a-ca)*y/100,l:cl,a:ca}}
// Pagina do catalogo do Canva (4 por 5): ja corta fora os textos de cima e o WhatsApp de baixo.
function corteInicial(l,a){return Math.abs(l/a-0.8)<0.01?{y:68,z:114,canva:true}:{y:50,z:100,canva:false}}
function tela(l,a){var c=document.createElement('canvas');c.width=Math.max(1,Math.round(l));c.height=Math.max(1,Math.round(a));return c}
// Padrao das fotos do site: 700 de altura, com o frasco ocupando 96% dela e o mesmo respiro dos lados.
var ALTURA=700,FRASCO=672,RESPIRO=14,LARGURA_MAXIMA=1000;
function preparar(img,p,formato,modo,corte){
  var m=medida(p),l=img.naturalWidth,a=img.naturalHeight,avisos=[],s,q,semFundo=false,frasco=null;
  if(p.tipo==='vela'){
    var co=corteDaVela(l,a,corte.y,corte.z),zv=Math.min(1,m.l/co.l);
    if(corteInicial(l,a).canva)avisos.push('Página do Canva: cortei os textos. Veja se não sobrou letra. Se sobrou, use os controles embaixo da foto.');
    if(co.l<700)avisos.push('A imagem é pequena e pode ficar embaçada.');
    s=tela(co.l*zv,co.a*zv);q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(img,co.x,co.y,co.l,co.a,0,0,s.width,s.height);
  }else if(m.transparente){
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
      // confere na foto pronta (e nao na conta) onde o frasco ficou
      var pr=q.getImageData(0,0,s.width,s.height).data;frasco={l:s.width,a:s.height,x0:s.width,y0:s.height,x1:0,y1:0};
      for(j=0;j<s.height;j++)for(i=0;i<s.width;i++)if(pr[(j*s.width+i)*4+3]>128){frasco.x0=Math.min(frasco.x0,i);frasco.x1=Math.max(frasco.x1,i+1);frasco.y0=Math.min(frasco.y0,j);frasco.y1=Math.max(frasco.y1,j+1)}
    }else{
      k=Math.min(1,m.l/bw,m.a/bh);s=tela(bw*k,bh*k);q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(c,x0,y0,bw,bh,0,0,s.width,s.height);
    }
  }else{
    var certa=m.l/m.a;if(Math.abs(l/a-certa)/certa>0.03)avisos.push('A imagem tem '+l+' x '+a+'; o certo é '+m.l+' x '+m.a+'. '+(p.tipo==='livre'?'O site vai cortar a sobra.':'Vai aparecer com faixas escuras.'));
    if(l<m.l*0.7)avisos.push('A imagem é pequena e pode ficar embaçada.');
    var z=Math.min(1,m.l/l);s=tela(l*z,a*z);q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(img,0,0,s.width,s.height);
    if(p.tipo==='banner'&&corte.afastar){s=afastarDasSetas(s);q=s.getContext('2d')}
  }
  if(formato==='jpg'||formato==='jpeg'){q.globalCompositeOperation='destination-over';q.fillStyle='#fff';q.fillRect(0,0,s.width,s.height)}
  var mime={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[formato],url=s.toDataURL(mime,p.tipo==='vela'?0.8:0.88);
  if(formato==='webp'&&url.length>450*1024*4/3)url=s.toDataURL(mime,0.78);
  if(p.tipo==='vela'&&url.length>180*1024*4/3)url=s.toDataURL(mime,0.65);
  if(url.indexOf('data:'+mime)!==0)throw new Error('Este navegador não prepara a imagem. Abra a planilha no Google Chrome.');
  return{url:url,avisos:avisos,semFundo:semFundo,frasco:frasco};
}
function falhou(e){recado('erro',String((e&&e.message)||e).replace(/^Error: /,''));$('conferir').disabled=false;$('enviar').disabled=false}
$('conferir').addEventListener('click',function(){
  var f=$('arquivo').files[0],p=pedido();
  var ve=p.tipo==='vela';if((p.tipo==='perfume'||ve)&&!p.codigo.trim())return recado('erro',!$('codigo').value.trim()?'Digite o código ou o nome '+(ve?'da vela.':'do perfume.'):$('achados').hidden?'Não sei qual é '+(ve?'a vela':'o perfume')+'. Confira o nome ou digite o código.':ve?'Clique na vela certa da lista.':'Clique no perfume certo da lista.');
  if(!f)return recado('erro','Escolha a imagem no computador.');
  limpar();var esta=vez;$('conferir').disabled=true;recado('aviso','Conferindo...');
  google.script.run.withFailureHandler(function(e){if(esta===vez)falhou(e)}).withSuccessHandler(function(d){
    if(esta!==vez)return;
    abrir(f).then(function(img){
      if(esta!==vez)return;
      if(ve){var ci=corteInicial(img.naturalWidth,img.naturalHeight);$('corteY').value=ci.y;$('corteZ').value=ci.z}
      mostrar=function(){
        var r=preparar(img,p,d.formato,$('fundo').value,{y:Number($('corteY').value),z:Number($('corteZ').value),afastar:AFASTADO});verAsSetas(r,p);$('cCorte').hidden=!ve;pronto={pedido:p,url:r.url,sha:d.sha};
        $('nova').src=r.url;$('tNova').textContent=p.tipo==='perfume'?'POR DENTRO: quando o cliente clica':'Vai ficar assim';$('qAtual').hidden=!d.fotoAtual;$('fotos').hidden=p.tipo==='banner'&&!d.fotoAtual;$('cFundo').hidden=!r.semFundo;
        recado('aviso',[d.titulo+(d.atual?': já tem imagem. Se enviar, ela será trocada.':': imagem nova.')].concat(d.avisos,r.avisos));
        // nao coube no quadrinho do card = nao da para enviar
        if(!verNoQuadrinho(r))pronto=null;
        $('enviar').disabled=!pronto;
      };
      if(d.fotoAtual)$('atual').src=d.fotoAtual;mostrar();
      $('cApagar').hidden=!d.antigos;$('tApagar').textContent='Apagar o banner antigo do número '+p.numero+' (computador e celular). Marque só para trocar de vez. Se este número tiver data na aba Banners, depois do Fim ele fica sem banner.';
      $('conferir').hidden=true;var nome=p.tipo==='perfume'||ve?d.titulo.split(' - ').slice(1).join(' - '):'';
      $('enviar').textContent=nome?(d.atual?'Trocar a foto do '+nome:'Enviar a foto do '+nome).replace('foto do',ve?'foto da':'foto do'):d.atual?'Trocar a imagem no site':'Enviar para o site';$('enviar').hidden=false;$('cancelar').hidden=false;
    }).catch(function(e){if(esta===vez)falhou(e)});
  }).prepararEnvio(p);
});
$('enviar').addEventListener('click',function(){
  if(!pronto)return;var env=pronto;pronto=null;env.pedido.apagarAntigo=!$('cApagar').hidden&&$('apagar').checked;$('cApagar').hidden=true;$('enviar').disabled=true;$('cancelar').hidden=true;$('cFundo').hidden=true;$('cCorte').hidden=true;$('card').hidden=true;$('afastar').hidden=$('dica').hidden=true;recado('aviso','Enviando... Não feche esta janela.');
  ['tipo','codigo','numero','peca','topico','tela','arquivo'].forEach(function(i){$(i).disabled=true});
  var soltar=function(){['tipo','codigo','numero','peca','topico','tela','arquivo'].forEach(function(i){$(i).disabled=false})};
  google.script.run.withFailureHandler(function(e){soltar();$('enviar').hidden=true;$('conferir').hidden=false;falhou(e)}).withSuccessHandler(function(d){
    soltar();recado('ok',d.titulo+': enviada! Em alguns minutos está no site.'+(d.apagou?' O banner antigo saiu. Para voltar com ele: menu 10, Removidas.':''));
    var a=document.createElement('a');a.href=d.ver;a.textContent='Abrir o site para conferir (espere uns 5 minutos)';$('recado').lastChild.appendChild(document.createElement('br'));$('recado').lastChild.appendChild(a);
    $('enviar').hidden=true;$('outra').hidden=false;
    acompanhar(vez,d.titulo);
  }).gravarEnvio(env.pedido,env.url.split(',')[1],env.sha);
});
// Confere se a imagem entrou mesmo no site: pergunta a cada 20 segundos, por 6 minutos. Outra imagem começada = para de perguntar.
function acompanhar(minha,titulo){
  var d=document.createElement('div');d.className='aviso';d.textContent='Esperando entrar no site... Pode fechar a janela, se quiser.';$('recado').appendChild(d);
  var n=0,fim=function(classe,t){d.className=classe;d.textContent=t};
  var ver=function(){
    if(minha!==vez)return;
    google.script.run.withFailureHandler(function(){depois('')}).withSuccessHandler(depois).publicacaoEntrou();
  };
  var depois=function(s){
    if(minha!==vez)return;
    if(s==='em-dia')return fim('ok',titulo+': já está no site!');
    if(s==='nao-sei')return fim('aviso','Não consegui conferir se entrou. Abra o site daqui a 5 minutos.');
    if(++n<18)return setTimeout(ver,20000);
    fim('erro','A imagem foi enviada, mas AINDA NÃO ENTROU no site. Use o menu 5 daqui a 5 minutos. Se continuar, veja o manual, parte 11: O site parou de atualizar.');
  };
  setTimeout(ver,40000);
}
$('cancelar').addEventListener('click',function(){limpar();$('arquivo').value='';mostrarQuem();recado('aviso','Imagem cancelada. Nada foi enviado. Escolha outra.')});
['corteY','corteZ'].forEach(function(i){$(i).addEventListener('input',function(){if(mostrar)try{mostrar()}catch(e){pronto=null;falhou(e);$('enviar').disabled=true}})});
$('fundo').addEventListener('change',function(){if(!mostrar)return;$('enviar').disabled=true;try{mostrar()}catch(e){pronto=null;falhou(e);$('enviar').disabled=true}});
$('afastar').addEventListener('click',function(){if(!mostrar)return;AFASTADO=!AFASTADO;try{mostrar()}catch(e){pronto=null;falhou(e);$('enviar').disabled=true}});
$('outra').addEventListener('click',function(){limpar();$('arquivo').value='';$('codigo').value='';mostrarQuem()});
campos();
</script></body></html>`;

// ---------------------------------------------------------------- 10. ver e remover imagens (Luciano 24/12)
// Janelinha com as fotos em miniatura: procurar pelo código, pelo nome ou só olhando; remover uma por vez; voltar uma removida.
// Foto usada por um perfume da PEFUMES não sai (nem com Visível = Não): primeiro ele tira a linha da planilha.
// O registro das removidas (com o endereço da cópia no histórico do GitHub) permite voltar a foto e avisa os testes do site.
const ARQUIVO_REMOVIDAS = 'administrativo/fotos-removidas.json';
const TIPOS_IMAGEM = { masculinos: 'Perfumes masculinos', femininos: 'Perfumes femininos', unissex: 'Perfumes unissex', velas: 'Velas', banners: 'Banners', livre: 'Tema livre', informacoes: 'Tópicos extras' };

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
  // Planilha VELAS fora do ar = nenhuma foto de vela pode sair.
  let velas = null;
  try { velas = velasDaPlanilha_(); } catch (e) { velas = null; }
  const itens = arquivos.map(function (a) { return a.path.indexOf(SITE_IMAGENS + 'imagens/velas/') === 0 ? fichaDaVela_(a, velas) : fichaDaImagem_(a, usos, antigos); }).filter(function (x) { return x; });
  const removidas = lerRemovidas_().lista.filter(function (r) { return !tem[r.caminho.slice(SITE_IMAGENS.length)]; });
  return { itens: itens, removidas: removidas };
}

function fichaDaVela_(a, velas) {
  const arquivo = a.path.split('/').pop(), codigo = arquivo.replace('.webp', '');
  const v = (velas || []).filter(function (x) { return x.codigo === codigo; })[0];
  return { caminho: a.path, sha: a.sha, kb: Math.max(1, Math.round((a.size || 0) / 1024)), arquivo: arquivo, tipo: 'velas', codigos: codigo, pode: !!velas && !v,
    uso: v ? [codigo + ' - ' + v.aroma] : [], nome: 'Vela ' + codigo + (v ? ' - ' + v.aroma + ' (' + v.tamanho + ')' : ''),
    aviso: v ? 'Esta vela está ligada na planilha VELAS. Para remover a foto, ponha primeiro a Situação dela em DESATIVADO.'
      : velas ? 'Esta vela não está ligada na planilha VELAS. Se você pretende ligar de novo, não remova.' : 'Não consegui ler a planilha VELAS agora. Por segurança, esta foto não pode sair.' };
}

function fichaDaImagem_(a, usos, antigos) {
  const curto = a.path.slice(SITE_IMAGENS.length), arquivo = curto.split('/').pop(), semFim = arquivo.replace(/\.[a-z]+$/i, '');
  const x = { caminho: a.path, sha: a.sha, kb: Math.max(1, Math.round((a.size || 0) / 1024)), arquivo: arquivo, uso: [], pode: true, aviso: '' };
  if (curto.indexOf('banners/') === 0) {
    const m = semFim.match(/^(.+?)(-mobile)?$/);
    const lugar = LUGARES_TEMPORARIOS.indexOf(m[1].replace('temporario-', '')) + 1;
    x.tipo = 'banners';
    if (lugar) {
      x.nome = 'Banner ' + lugar + ', o novo' + (m[2] ? ' (celular)' : ' (computador)');
      x.aviso = 'Quem decide os dias deste banner é a linha ' + lugar + ' da aba Banners (MENSAGENS DO SITE). Se tirar, fica o banner de sempre.';
      return x;
    }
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
  if (curto.indexOf('imagens/informacoes/') === 0) {
    x.tipo = 'informacoes';
    x.nome = 'Tópico extra ' + semFim.slice(-1) + ' das Informações';
    x.aviso = 'Sem esta imagem, o tópico mostra o desenho padrão.';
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
  const mudancas = [].concat(mudanca);
  mudancas.forEach(function (m) { travaDoDestino_(m.path); });
  const pai = gh_('GET', '/git/commits/' + gh_('GET', '/git/ref/heads/' + BRANCH_SITE).object.sha);
  const arvore = gh_('POST', '/git/trees', { base_tree: pai.tree.sha, tree: mudancas.map(function (m) { return { path: m.path, mode: '100644', type: 'blob', sha: m.sha }; }).concat([
    { path: ARQUIVO_REMOVIDAS, mode: '100644', type: 'blob', content: JSON.stringify({ sobre: 'Fotos tiradas do site pelo menu 10 da ADM AB. Nao editar a mao.', removidas: removidas }, null, 1) + '\n' },
  ]) });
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
function semUso(x){return x.pode&&!!TIPOS[x.tipo]&&x.tipo!=='banners'&&x.tipo!=='velas'&&x.tipo!=='livre'&&x.tipo!=='informacoes'}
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

// ---------------------------------------------------------------- 11. voltar o site para uma versão boa (Luciano 24/12, tarefa 152)
// Janelinha: escolhe um backup → vê o que será desfeito → confirma. Não apaga nada: grava uma versão NOVA com os arquivos do backup,
// e antes guarda a versão de agora numa branch "backup-antes-voltar-...", que também aparece na lista (dá para desfazer).
// Ficam sempre como estão hoje: as rotinas do GitHub, o CLAUDE.md e a pasta administrativo (não são o site).
const PRIMEIRO_BACKUP_BOM = '20261219-1711'; // antes disso o site tinha outro nome na Cloudflare ou lia a lista de perfumes da conta antiga
const BACKUPS_NA_LISTA = 15;

function voltarSite() {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(TELA_VOLTAR).setWidth(620).setHeight(640), 'Voltar o site para uma versão boa');
}

/** Os backups para escolher, do mais novo para o mais velho. Só lê. */
function listarVersoes() {
  const topo = gh_('GET', '/git/ref/heads/' + BRANCH_SITE).object.sha;
  const lista = [];
  refsDeBackup_('backup-seguranca-ok-').concat(refsDeBackup_('backup-antes-voltar-')).forEach(function (r) {
    const m = r.nome.match(/^backup-(seguranca-ok|antes-voltar)-(\d{8}-\d{4})$/);
    if (m && m[2] >= PRIMEIRO_BACKUP_BOM) lista.push({ nome: r.nome, quando: quandoDoBackup_(m[2]), ordem: m[2], noAr: r.sha === topo, desfazer: m[1] === 'antes-voltar' });
  });
  lista.sort(function (a, b) { return a.ordem < b.ordem ? 1 : a.ordem > b.ordem ? -1 : 0; });
  return lista.slice(0, BACKUPS_NA_LISTA);
}

function quandoDoBackup_(d) { return d.slice(6, 8) + '/' + d.slice(4, 6) + '/' + d.slice(0, 4) + ' às ' + d.slice(9, 11) + 'h' + d.slice(11, 13); }

function refsDeBackup_(comeco) {
  const vistos = {}, saida = [];
  for (let pagina = 1; pagina <= 10; pagina++) {
    const r = gh_('GET', '/git/matching-refs/heads/' + comeco + '?per_page=100&page=' + pagina);
    const novos = r.filter(function (x) { return !vistos[x.ref]; });
    novos.forEach(function (x) { vistos[x.ref] = true; saida.push({ nome: x.ref.replace('refs/heads/', ''), sha: x.object.sha }); });
    if (!novos.length || r.length < 100) break;
  }
  return saida;
}

/** O que aconteceria se voltasse para este backup. Só lê. */
function conferirVersao(nome) {
  const p = planoDaVolta_(nome, true);
  const lista = gh_('GET', '/commits?sha=' + p.topo + '&per_page=100');
  const ate = lista.findIndex(function (c) { return c.sha === p.alvo; });
  const desfaz = (ate < 0 ? lista : lista.slice(0, ate)).filter(function (c) { return !/^BACKUP DE SEGURANCA OK/.test(c.commit.message); })
    .map(function (c) { return dataBr_(c.commit.committer.date) + ' - ' + String(c.commit.message).split('\n')[0].slice(0, 130); });
  return { nome: nome, quando: p.quando, topo: p.topo, desfaz: desfaz, maisAntigas: ate < 0, igual: !p.mudancas.length, igualComFotosAntigas: !planoDaVolta_(nome, false).mudancas.length };
}

/** Volta. Refaz a conta na hora, guarda a versão de agora e grava uma versão nova por cima. Nunca força nem apaga histórico. */
function voltarParaVersao(nome, topoVisto, manterFotos) {
  const p = planoDaVolta_(nome, manterFotos !== false);
  if (p.topo !== topoVisto) throw new Error('O site mudou enquanto a janela estava aberta. O site ficou como estava. Feche, abra de novo e confira.');
  if (!p.mudancas.length) throw new Error('O site já está igual a esta versão. Não precisa voltar.');
  const guardada = 'backup-antes-voltar-' + Utilities.formatDate(new Date(), FUSO, 'yyyyMMdd-HHmm');
  criarBackup_(guardada, p.topo);
  const arvore = gh_('POST', '/git/trees', { base_tree: p.arvoreDeHoje, tree: p.mudancas });
  const novo = gh_('POST', '/git/commits', { message: 'VOLTAR VERSAO pela ADM AB (Luciano): igual ao ' + nome + (manterFotos !== false ? ', com as fotos de hoje' : ', com as fotos daquele dia'), tree: arvore.sha, parents: [p.topo] });
  gh_('PATCH', '/git/refs/heads/' + BRANCH_SITE, { sha: novo.sha, force: false });
  historico_('Voltar versão', 'Feito', 'para ' + p.quando + '. A versão de antes ficou guardada: ' + guardada);
  return { quando: p.quando, guardada: quandoDoBackup_(guardada.slice(-13)) };
}

function planoDaVolta_(nome, manterFotos) {
  const m = String(nome).match(/^backup-(?:seguranca-ok|antes-voltar)-(\d{8}-\d{4})$/);
  if (!m || m[1] < PRIMEIRO_BACKUP_BOM) throw new Error('Este backup não pode ser usado aqui.');
  const topo = gh_('GET', '/git/ref/heads/' + BRANCH_SITE).object.sha, alvo = gh_('GET', '/git/ref/heads/' + nome).object.sha;
  const hoje = arquivosDaVersao_(topo), antes = arquivosDaVersao_(alvo);
  // Só volta para uma versão que ainda funciona: site certo na Cloudflare, página inteira e a lista de perfumes de dentro da PEFUMES.
  const texto = function (caminho) {
    if (!antes.por[caminho]) return '';
    return Utilities.newBlob(Utilities.base64Decode(String(gh_('GET', '/git/blobs/' + antes.por[caminho].sha).content).replace(/\s/g, ''))).getDataAsString('UTF-8');
  };
  if (!antes.por['public/site/index.html'] || !antes.por['worker/index.ts'] || !/"name":\s*"catalogo"/.test(texto('wrangler.jsonc')) || texto('src/domain/realCatalog.ts').indexOf('AKfycbwbLE6x') < 0)
    throw new Error('Este backup é de antes da mudança do site e não funciona mais. Escolha um mais novo.');
  const ficaComoHoje = function (c) { return /^(\.github\/|administrativo\/|CLAUDE\.md$)/.test(c) || (manterFotos && ehImagemDoLuciano_(c)); };
  const mudancas = [];
  Object.keys(Object.assign({}, hoje.por, antes.por)).sort().forEach(function (c) {
    const h = hoje.por[c], a = antes.por[c];
    if (ficaComoHoje(c) || (h && a && h.sha === a.sha && h.mode === a.mode)) return;
    mudancas.push({ path: c, mode: (a || h).mode, type: 'blob', sha: a ? a.sha : null }); // null = arquivo que não existia naquele dia
  });
  return { topo: topo, alvo: alvo, arvoreDeHoje: hoje.sha, mudancas: mudancas, quando: quandoDoBackup_(m[1]) };
}

function arquivosDaVersao_(sha) {
  const r = gh_('GET', '/git/trees/' + sha + '?recursive=1');
  if (!Array.isArray(r.tree) || r.truncated) throw new Error('Não consegui ler a versão inteira. O site ficou como estava. Tente de novo em 1 minuto.');
  const por = {};
  r.tree.forEach(function (a) { if (a.type === 'blob') por[a.path] = { sha: a.sha, mode: a.mode }; });
  return { sha: r.sha, por: por };
}

const TELA_VOLTAR = `<!DOCTYPE html><html><head><base target="_blank"><style>
body{font-family:Arial,sans-serif;font-size:14px;color:#222;margin:0;padding:4px 6px}
.item{display:block;width:100%;text-align:left;font:inherit;padding:10px 12px;margin:0 0 7px;border:1px solid #ccc;border-radius:6px;background:#fff;cursor:pointer;color:#222}
.item:hover,.item:focus{border-color:#5b4a1e}.item:disabled{background:#d9ead3;cursor:default;color:#222;opacity:1}.item small{display:block;color:#666;margin-top:2px}
.aviso{background:#fff4d6;border-left:4px solid #d9a441;padding:7px 9px;margin:8px 0}.erro{background:#fde2e1;border-left:4px solid #b3261e;padding:7px 9px;margin:8px 0}.ok{background:#d9ead3;border-left:4px solid #38761d;padding:9px;margin:8px 0}
ul{max-height:210px;overflow:auto;border:1px solid #ddd;border-radius:6px;padding:8px 8px 8px 26px;margin:6px 0}li{margin-bottom:5px;overflow-wrap:anywhere}
label{display:block;margin:12px 0}button.b{font-size:15px;padding:9px 18px;border-radius:5px;border:1px solid #5b4a1e;background:#fff;color:#5b4a1e;margin:8px 6px 0 0;cursor:pointer}button.perigo{background:#b3261e;border-color:#b3261e;color:#fff}button:disabled{opacity:.6}[hidden]{display:none!important}
</style></head><body>
<div id="recado" role="status"></div>
<div id="lista"></div>
<div id="ficha" hidden><h3 id="titulo"></h3><div id="oque"></div><ul id="desfaz"></ul>
<label><input type="checkbox" id="fotos" checked> Manter as fotos e os banners de hoje (desmarque só se o problema for uma imagem)</label>
<div class="aviso">As planilhas não mudam: preços, perfumes, textos e temas continuam como estão.</div></div>
<button class="b perigo" id="voltar" hidden>Voltar para esta versão</button><button class="b perigo" id="sim" hidden>Sim, voltar o site</button><button class="b" id="outra" hidden>Escolher outra</button>
<script>
var $=function(i){return document.getElementById(i)},ficha=null;
function recado(c,t){$('recado').textContent='';if(t){var d=document.createElement('div');d.className=c;d.textContent=t;$('recado').appendChild(d)}}
function botoes(l){['voltar','sim','outra'].forEach(function(b){$(b).hidden=l.indexOf(b)<0;$(b).disabled=false})}
function erro(e){recado('erro',String((e&&e.message)||e).replace(/^Error: /,''));botoes(['outra'])}
function abrir(){
  ficha=null;$('ficha').hidden=true;$('lista').hidden=false;$('lista').textContent='';botoes([]);recado('aviso','Buscando os backups...');
  google.script.run.withFailureHandler(erro).withSuccessHandler(function(l){
    recado('aviso',l.length?'Escolha a versão. Nada muda até você confirmar.':'Nenhum backup encontrado.');
    l.forEach(function(v){
      var b=document.createElement('button');b.className='item';b.type='button';b.disabled=v.noAr;b.textContent=v.quando;
      var s=document.createElement('small');s.textContent=v.noAr?'É a versão que está no ar agora':v.desfazer?'Como o site estava antes de você voltar uma versão (serve para desfazer)':'Backup de segurança feito por você';
      b.appendChild(s);b.addEventListener('click',function(){escolher(v)});$('lista').appendChild(b);
    });
  }).listarVersoes();
}
function escolher(v){
  $('lista').hidden=true;recado('aviso','Conferindo a versão de '+v.quando+'...');
  google.script.run.withFailureHandler(erro).withSuccessHandler(function(d){
    ficha=d;recado('','');$('titulo').textContent='Versão de '+d.quando;$('fotos').checked=true;
    $('ficha').hidden=false;mudou();
  }).conferirVersao(v.nome);
}
function mudou(){
  // com as fotos de hoje mantidas, as publicações que só mexeram em imagem não são desfeitas
  var l=ficha.desfaz.filter(function(t){return !$('fotos').checked||t.indexOf(' - Imagem ')<0});
  $('oque').textContent=l.length?'Isto foi publicado depois dela e vai sair do site'+(ficha.maisAntigas?' (as mais novas)':'')+':':'Nenhuma mudança no site depois dela.';
  $('desfaz').textContent='';$('desfaz').hidden=!l.length;
  l.forEach(function(t){var i=document.createElement('li');i.textContent=t;$('desfaz').appendChild(i)});
  var igual=$('fotos').checked?ficha.igual:ficha.igualComFotosAntigas;recado(igual?'ok':'',igual?'O site já está igual a esta versão. Não precisa voltar.':'');botoes(igual?['outra']:['voltar','outra'])}
$('fotos').addEventListener('change',mudou);
$('outra').addEventListener('click',function(){$('fotos').disabled=false;abrir()});
$('voltar').addEventListener('click',function(){$('fotos').disabled=true;recado('erro','Voltar o site para a versão de '+ficha.quando+'? A versão de agora fica guardada e dá para desfazer.');botoes(['sim','outra']);window.scrollTo(0,0)});
$('sim').addEventListener('click',function(){
  $('sim').disabled=true;$('outra').disabled=true;recado('aviso','Voltando... Não feche esta janela.');
  google.script.run.withFailureHandler(function(e){$('fotos').disabled=false;erro(e)}).withSuccessHandler(function(d){
    $('ficha').hidden=true;botoes([]);recado('ok','Feito! Espere uns 5 minutos e abra o site numa aba nova. Ele volta para a versão de '+d.quando+'. Para desfazer, abra este menu de novo e escolha '+d.guardada+'. Depois avise o Claude.');
  }).voltarParaVersao(ficha.nome,ficha.topo,$('fotos').checked);
});
abrir();
</script></body></html>`;

// ---------------------------------------------------------------- 12. cópia de segurança das outras planilhas (Luciano 24/12, tarefa 153)
// Poucas cópias, para não encher o Drive: as 4 mais novas de cada planilha, no máximo uma por dia. Só copia; nunca escreve nas originais.
const PASTA_COPIAS_OUTRAS = 'Copias de seguranca das outras planilhas';
const COPIAS_DE_CADA = 4;
const DRIVE_CHEIO = 0.9;
// Nome da planilha no Drive → linha da aba Início onde fica o link dela.
const OUTRAS_PLANILHAS = { 'MENSAGENS DO SITE': 'Planilha MENSAGENS DO SITE', 'Caderno de Perguntas AB': 'Planilha Caderno de Perguntas AB', 'Fidelidade AB': 'Planilha Fidelidade AB', '5 MAIS VISTOS': 'Planilha 5 MAIS VISTOS', 'Avaliacoes': 'Planilha Avaliacoes (aba Notas)', 'Enquete': 'Planilha Enquete' };

function copiarOutras() {
  const ui = SpreadsheetApp.getUi(), e = espacoDoDrive_();
  if (e.cheio && ui.alert('Seu Google Drive está quase cheio', e.texto + '\n\nFazer as cópias mesmo assim?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = copiarOutras_();
  avisar_((r.feitas.length ? 'Cópias feitas:\n- ' + r.feitas.join('\n- ') : 'Nenhuma cópia foi feita.') +
    (r.faltou.length ? '\n\nNão consegui copiar:\n- ' + r.faltou.join('\n- ') : '') +
    '\n\nCópia automática de segunda-feira: ' + (copiaOutrasLigada_() && gatilhosDaCopia_().length ? 'LIGADA' : 'DESLIGADA') + '. Para mudar: menu "Ligar ou desligar só a cópia das outras planilhas".' +
    '\n\nGuardo as ' + COPIAS_DE_CADA + ' mais novas de cada uma, na pasta "' + PASTA_COPIAS_OUTRAS + '" do Drive.' + (r.tamanho ? ' Todas juntas ocupam ' + tamanho_(r.tamanho) + '.' : '') + '\n' + espacoDoDrive_().texto);
}

function copiaOutrasLigada_() { return PropertiesService.getScriptProperties().getProperty('COPIA_OUTRAS') !== 'DESLIGADA'; }

/** Liga ou desliga SÓ a cópia automática destas planilhas (Luciano 24/12). A da PEFUMES e a conferência não mudam. */
function copiaAutomaticaOutras() {
  const ui = SpreadsheetApp.getUi(), rotinas = gatilhosDaCopia_().length > 0, ligada = copiaOutrasLigada_() && rotinas;
  const resp = ui.alert('Cópia automática das outras planilhas', (ligada
    ? 'Está LIGADA (toda segunda-feira de madrugada).\n\nQuer DESLIGAR? A cópia da PEFUMES continua. As cópias já feitas ficam no Drive; para liberar espaço, apague a pasta "' + PASTA_COPIAS_OUTRAS + '".'
    : 'Está DESLIGADA.\n\nQuer LIGAR?' + (rotinas ? '' : ' Liga junto a cópia da PEFUMES e a conferência dos perfumes, toda segunda-feira de madrugada.')) + '\n\n' + espacoDoDrive_().texto, ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) return;
  PropertiesService.getScriptProperties().setProperty('COPIA_OUTRAS', ligada ? 'DESLIGADA' : 'LIGADA');
  if (!ligada && !rotinas) ligarRotinas_();
  historico_('Cópia automática das outras planilhas', ligada ? 'Desligada' : 'Ligada', '');
  avisar_(ligada ? 'Desligada. O menu 12 continua funcionando quando você quiser copiar.' : 'Ligada: toda segunda-feira de madrugada.');
}

function copiarOutras_() {
  const pastas = DriveApp.getFoldersByName(PASTA_COPIAS_OUTRAS);
  const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_COPIAS_OUTRAS);
  const quando = Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd HH'h'mm"), feitas = [], faltou = [];
  Object.keys(OUTRAS_PLANILHAS).forEach(function (nome) {
    try {
      acharPlanilha_(nome).makeCopy('COPIA ' + nome + ' ' + quando, pasta);
      feitas.push(nome);
    } catch (e) { faltou.push(nome + ': ' + e.message); }
  });
  const lista = [], arquivos = pasta.getFiles();
  while (arquivos.hasNext()) lista.push(arquivos.next());
  const velhas = {};
  feitas.forEach(function (nome) { copiasVelhas_(lista.map(function (a) { return a.getName(); }), nome).forEach(function (n) { velhas[n] = true; }); });
  let tamanho = 0;
  lista.forEach(function (a) { if (velhas[a.getName()]) a.setTrashed(true); else tamanho += Number(a.getSize()) || 0; }); // lixeira: dá para recuperar por 30 dias
  historico_('Cópia das outras planilhas', faltou.length ? 'Faltou alguma' : 'Feita', feitas.length + ' copiada(s)' + (faltou.length ? '. Não copiou: ' + faltou.join('; ') : ''));
  return { feitas: feitas, faltou: faltou, tamanho: tamanho };
}

/** Pelo link da aba Início; sem link, pelo nome exato no Drive (só se existir uma só). */
function acharPlanilha_(nome) {
  const tipo = 'application/vnd.google-apps.spreadsheet', inicio = aba_('Início'), linhas = Math.max(inicio.getLastRow(), 1);
  const linha = inicio.getRange(1, 1, linhas, 1).getValues().findIndex(function (l) { return String(l[0]) === OUTRAS_PLANILHAS[nome]; }) + 1;
  if (linha) {
    const celula = inicio.getRange(linha, 2), rico = celula.getRichTextValue();
    const id = (String(celula.getValue()) + ' ' + ((rico && rico.getLinkUrl()) || '')).match(/\/d\/([\w-]{20,})/);
    if (id) {
      const a = DriveApp.getFileById(id[1]);
      if (a.getMimeType() !== tipo || id[1] === PEFUMES_ID) throw new Error('o link da aba Início não é desta planilha');
      return a;
    }
  }
  const achados = [], busca = DriveApp.getFilesByName(nome);
  while (busca.hasNext()) { const a = busca.next(); if (a.getMimeType() === tipo && !a.isTrashed()) achados.push(a); }
  if (achados.length !== 1) throw new Error((achados.length ? 'há ' + achados.length + ' com este nome no Drive' : 'não achei') + '. Cole o link dela na aba Início, linha "' + OUTRAS_PLANILHAS[nome] + '"');
  return achados[0];
}

/** Das cópias desta planilha: fica só a última de cada dia, dos 4 dias mais novos. Qualquer outro arquivo da pasta fica quieto. */
function copiasVelhas_(nomes, planilha) {
  const comeco = 'COPIA ' + planilha + ' ', dias = {};
  return nomes.filter(function (n) { return n.indexOf(comeco) === 0 && /^\d{4}-\d\d-\d\d \d\dh\d\d$/.test(n.slice(comeco.length)); }).sort().reverse().filter(function (n) {
    const dia = n.slice(comeco.length, comeco.length + 10);
    if (dias[dia] || Object.keys(dias).length >= COPIAS_DE_CADA) return true;
    dias[dia] = true;
    return false;
  });
}

function espacoDoDrive_() {
  const usado = DriveApp.getStorageUsed(), total = DriveApp.getStorageLimit();
  return { cheio: total > 0 && usado / total >= DRIVE_CHEIO, texto: 'Espaço do Google Drive: ' + tamanho_(usado) + ' usados' + (total > 0 ? ' de ' + tamanho_(total) + ' (' + Math.round(100 * usado / total) + '%)' : '') + ', sem contar Gmail e Fotos.' };
}
function tamanho_(b) { return (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : (b / 1048576).toFixed(1) + ' MB').replace('.', ','); }

// ---------------------------------------------------------------- 13. conferir os perfumes (Luciano 24/12, tarefa 154)
// Lê a PEFUMES e lista na aba "Conferir perfumes" o que está faltando ou fora do padrão.
// Erro de escrita tem a coluna "Corrigir": ele escolhe, usa o menu 13 de novo, vê o "de → para" e só com o "Sim" a PEFUMES muda.
// Caixinha "Deixar assim" marcada = não conta mais como problema, enquanto aquele dado não mudar.
const ABA_CONFERIR = 'Conferir perfumes';
const TITULOS_CONFERIR = ['Código', 'Perfume', 'O que achei', 'O que fazer', 'Linha na PEFUMES', 'Deixar assim', 'Corrigir'];
const CAMPOS_CORRIGIR = { nome: 'Inspiração', casa: 'Casa', familia: 'Família', notas: 'Notas' };

function conferirPerfumes() {
  const ui = SpreadsheetApp.getUi(), escolhas = escolhasDeCorrecao_();
  let feito = '';
  if (escolhas.length) {
    const plano = planoDasCorrecoes_(abaPefumes_().getDataRange().getDisplayValues(), escolhas);
    if (plano.length) {
      const itens = [].concat.apply([], plano.map(function (m) { return m.itens; }));
      const resp = ui.alert('Corrigir na PEFUMES', 'Vou mudar na PEFUMES:\n\n- ' + itens.slice(0, 15).join('\n- ') + (itens.length > 15 ? '\n- e mais ' + (itens.length - 15) : '') +
        '\n\nAntes faço uma cópia da planilha. Pode mudar?', ui.ButtonSet.YES_NO);
      if (resp !== ui.Button.YES) { avisar_('Nada foi mudado. As suas escolhas continuam na aba.'); return; }
      feito = corrigirNaPefumes_(plano) + '\n\n';
    }
  }
  const r = conferirPerfumes_();
  PropertiesService.getScriptProperties().deleteProperty('PERFUMES_AVISO');
  SpreadsheetApp.getActive().setActiveSheet(aba_(ABA_CONFERIR));
  avisar_(feito + (r.faltam ? 'Achei ' + r.faltam + ' coisa(s) para ver em ' + r.total + ' perfumes. Estão nesta aba.\n\nErro de escrita: escolha na coluna "Corrigir" e use o menu 13 de novo. O resto, arrume na PEFUMES. Se estiver certo, marque "Deixar assim".' : 'Tudo certo: conferi ' + r.total + ' perfumes.'));
}

/** O que está gravado na aba: a 1ª versão (24/12 10h50) não tinha a coluna "Corrigir" e a chave ficava na G. */
function linhasDaConferencia_(aba) {
  if (aba.getLastRow() < 3) return [];
  const nova = String(aba.getRange(2, 7).getValue()) === 'Corrigir';
  return aba.getRange(3, 1, aba.getLastRow() - 2, 8).getValues().map(function (l) {
    return { deixar: l[5] === true, escolha: nova ? String(l[6] || '') : '', chave: String(l[nova ? 7 : 6]) };
  });
}
function escolhasDeCorrecao_() { return linhasDaConferencia_(aba_(ABA_CONFERIR)).filter(function (l) { return l.escolha; }); }

/** As opções da coluna "Corrigir" para um problema. Só erro de escrita tem; preço, código, gênero e foto nunca. */
function opcoesDeCorrecao_(x) {
  const c = x.corrigir;
  if (!c) return [];
  if (!c.para) return ['Tirar o espaço sobrando'];
  if (chaveDoNome_(c.de) !== chaveDoNome_(c.para)) return ['Mudar este para "' + c.para + '"']; // letra faltando: os outros é que estão certos
  return ['Mudar este para "' + c.para + '"', 'Mudar os outros para "' + c.de + '"'];
}

/** Quais células mudam, com o antes e o depois. Só faz a conta. */
function planoDasCorrecoes_(linhas, escolhas) {
  const r = acharProblemas_(linhas, function () { return false; }), celulas = {};
  const mudar = function (p, campo, de, para) {
    const id = p.linha + '|' + campo, m = celulas[id] || { linha: p.linha, coluna: r.colunas[campo] + 1, antes: p.cru(campo), depois: p.cru(campo), itens: [] };
    const novo = para == null ? m.depois.replace(/\s{2,}/g, ' ') : trocarEscrita_(m.depois, campo, de, para);
    if (novo === m.depois) return;
    m.depois = novo;
    m.itens.push('Linha ' + p.linha + (p.codigo ? ' (' + p.codigo + ')' : '') + ', ' + CAMPOS_CORRIGIR[campo] + ': ' + (para == null ? 'tirar o espaço sobrando' : de + ' → ' + para));
    celulas[id] = m;
  };
  escolhas.forEach(function (e) {
    r.problemas.filter(function (x) { return x.chave === e.chave; }).forEach(function (x) {
      const qual = opcoesDeCorrecao_(x).indexOf(e.escolha), c = x.corrigir;
      if (qual < 0) return;
      if (qual === 0) return mudar(r.todos.filter(function (p) { return p.linha === x.linha; })[0], c.campo, c.de, c.para);
      const chave = chaveDoNome_(c.para);
      r.todos.forEach(function (p) {
        partesDoCampo_(c.campo, p.cru(c.campo)).filter(function (t) { return t !== c.de && chaveDoNome_(t) === chave; }).forEach(function (t) { mudar(p, c.campo, t, c.de); });
      });
    });
  });
  return Object.keys(celulas).map(function (k) { return celulas[k]; }).sort(function (a, b) { return a.linha - b.linha; });
}

/** Troca só a palavra (ou a nota inteira) escolhida: "Rosa" nunca mexe em "Rosa de Maio". */
function trocarEscrita_(texto, campo, de, para) {
  if (campo === 'casa') return texto.trim() === de ? para : texto;
  const d = de.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const antes = campo === 'familia' ? '(^|[\\s,;./]+)' : '(^\\s*|[,.;:]\\s*|\\s+(?:e|s[aã]o|é)\\s+)', depois = campo === 'familia' ? '(?=[\\s,;./]|$)' : '(?=\\s*[,.;]|\\s+e\\s|\\s*$)';
  return texto.replace(new RegExp(antes + d + depois, 'g'), function (_m, a) { return a + para; });
}

function partesDoCampo_(campo, t) {
  if (campo === 'casa') return [t.trim()].filter(String);
  const partes = campo === 'familia' ? t.split(/[\s,;.\/]+/).filter(function (x) { return x.length > 3; })
    : t.replace(/notas?\s+de\s+(topo|sa[ií]da|cora[çc][aã]o|fundo)\s*(s[aã]o|[eé])?\s*:?/gi, ',').split(/[,.;]|\s+e\s+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 3 && x.length < 40; });
  return partes.filter(function (x, i) { return partes.indexOf(x) === i; });
}

/** ÚNICO lugar que escreve na PEFUMES. Copia antes; confere cada célula na hora; pula a que mudou ou tem fórmula. */
function corrigirNaPefumes_(plano) {
  const quantos = contarPerfumes_();
  if (perdeuPerfumes_(quantos, Number(PropertiesService.getScriptProperties().getProperty('PEFUMES_QTD') || 0))) throw new Error('A PEFUMES está com menos perfumes do que na última cópia. Nada foi mudado. Confira a planilha antes.');
  copiaAntesDeCorrigir_();
  const aba = abaPefumes_(), pulou = [];
  let feitos = [];
  plano.forEach(function (m) {
    const celula = aba.getRange(m.linha, m.coluna);
    try {
      if (celula.getFormula() || celula.getDisplayValue() !== m.antes) throw new Error('mudou ou tem fórmula');
      celula.setValue(m.depois);
      feitos = feitos.concat(m.itens);
    } catch (e) { pulou.push('linha ' + m.linha); }
  });
  SpreadsheetApp.flush();
  historico_('Corrigir na PEFUMES', pulou.length ? 'Faltou alguma' : 'Feito', feitos.join('; ').slice(0, 5000) + (pulou.length ? ' | Não mudei: ' + pulou.join(', ') : ''));
  return 'Corrigi ' + feitos.length + ' na PEFUMES. Em uns 3 minutos vale no site.' + (pulou.length ? '\nNão consegui mudar: ' + pulou.join(', ') + '. Arrume direto na PEFUMES.' : '');
}

/** Cópia com outro nome, para não tirar o lugar das 12 semanais. Ficam só as 3 mais novas. */
// ---------------------------------------------------------------- 16. caixas seletoras na PEFUMES (Luciano 27/12)
// "Todas as planilhas que precisam de alguma ação minha têm que ter caixa seletora dizendo qual a palavra." Só palavras que o site entende.
const SIM_NAO = ['SIM', 'NÃO'];
const CAIXAS_PEFUMES = [
  { titulo: 'genero', opcoes: ['Feminino', 'Masculino', 'Unissex'] },
  { titulo: 'arabe', opcoes: SIM_NAO }, { titulo: 'tem60ml', opcoes: SIM_NAO }, { titulo: 'tem100ml', opcoes: SIM_NAO }, { titulo: 'novidade', opcoes: SIM_NAO },
  { titulo: 'disponibilidade', opcoes: ['Disponível', 'Em Falta', 'Em Breve', 'Em Testes', 'Em Produção'] },
  { titulo: 'visivel', opcoes: SIM_NAO },
  // Coluna que ele cria se quiser (plano B, menu 20): sem ela, o site escolhe a cor pela família.
  { titulo: 'cordorotulo', opcional: true, opcoes: ['Azul petróleo', 'Dourado', 'Vinho', 'Rosa', 'Preto', 'Branco', 'Verde', 'Marrom', 'Roxo', 'Vermelho'] },
];

function caixasPefumes() {
  const ui = SpreadsheetApp.getUi(), p = planoDasCaixas_(abaPefumes_().getDataRange().getDisplayValues());
  if (p.faltam.length) { avisar_('Não achei estas colunas na PEFUMES: ' + p.faltam.join(', ') + '. Nada foi mudado. Chame o Claude.'); return; }
  const trocas = Object.keys(p.resumo).map(function (k) { return k + ' (' + p.resumo[k] + ')'; });
  const resp = ui.alert('Caixas seletoras na PEFUMES', 'Vou colocar a caixa seletora em ' + p.colunas.length + ' colunas:\n' + p.colunas.map(function (c) { return '- ' + c.nome + ': ' + c.opcoes.join(', '); }).join('\n') +
    (trocas.length ? '\n\nE deixar a escrita igual, sem mudar o sentido:\n- ' + trocas.join('\n- ') : '') +
    '\n\nCélula vazia continua vazia. Antes faço uma cópia da planilha. Pode colocar?', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { avisar_('Nada foi mudado.'); return; }
  corrigirNaPefumes_(p.plano); // confere se a planilha não encolheu, copia antes e só então escreve
  const aba = abaPefumes_(), erros = [];
  p.colunas.forEach(function (c) {
    try {
      aba.getRange(2, c.coluna, aba.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(c.opcoes, true).setAllowInvalid(false).setHelpText('Escolha: ' + c.opcoes.join(', ') + '. Ou deixe vazia.').build());
    } catch (e) { erros.push(c.nome); }
  });
  SpreadsheetApp.flush();
  historico_('Caixas seletoras na PEFUMES', erros.length ? 'Faltou alguma' : 'Feito', p.colunas.length - erros.length + ' colunas' + (erros.length ? ' | Não consegui: ' + erros.join(', ') : ''));
  avisar_((erros.length ? 'Não consegui colocar em: ' + erros.join(', ') + '. Mande um print para o Claude.' : 'Pronto: as ' + p.colunas.length + ' colunas têm a caixa seletora, também nas linhas vazias de baixo.') +
    (p.estranhas.length ? '\n\nEstas palavras o site não conhece. Escolha de novo na PEFUMES:\n- ' + p.estranhas.slice(0, 20).join('\n- ') : ''));
}

/** Só muda maiúscula, acento e espaço ("feminino" → "Feminino"). Palavra que não é uma das opções fica como está e é avisada. */
function planoDasCaixas_(linhas) {
  const titulos = (linhas[0] || []).map(chaveDoNome_), r = { colunas: [], faltam: [], plano: [], resumo: {}, estranhas: [] };
  CAIXAS_PEFUMES.forEach(function (c) {
    const i = titulos.indexOf(c.titulo);
    if (i < 0) { if (!c.opcional) r.faltam.push(c.titulo); return; }
    const nome = String(linhas[0][i]).trim();
    r.colunas.push({ nome: nome, coluna: i + 1, opcoes: c.opcoes });
    linhas.slice(1).forEach(function (l, n) {
      const antes = String(l[i] == null ? '' : l[i]);
      if (!antes.trim()) return;
      const certo = c.opcoes.filter(function (o) { return chaveDoNome_(o) === chaveDoNome_(antes); })[0];
      if (!certo) { r.estranhas.push('linha ' + (n + 2) + ', ' + nome + ': ' + antes.trim()); return; }
      if (certo === antes) return;
      const troca = nome + ': ' + antes.trim() + ' → ' + certo;
      r.resumo[troca] = (r.resumo[troca] || 0) + 1;
      r.plano.push({ linha: n + 2, coluna: i + 1, antes: antes, depois: certo, itens: ['Linha ' + (n + 2) + ', ' + troca] });
    });
  });
  return r;
}

function copiaAntesDeCorrigir_() {
  const pastas = DriveApp.getFoldersByName(PASTA_COPIAS);
  const pasta = pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_COPIAS);
  DriveApp.getFileById(PEFUMES_ID).makeCopy('ANTES DE CORRIGIR PEFUMES ' + Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd HH'h'mm"), pasta);
  const lista = [], arquivos = pasta.getFiles();
  while (arquivos.hasNext()) lista.push(arquivos.next());
  lista.filter(function (a) { return /^ANTES DE CORRIGIR PEFUMES \d{4}-\d\d-\d\d \d\dh\d\d$/.test(a.getName()) && a.getId() !== PEFUMES_ID; })
    .sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; }).slice(3).forEach(function (a) { a.setTrashed(true); });
}

function conferirPerfumes_() {
  const linhas = abaPefumes_().getDataRange().getDisplayValues();
  const mapas = mapasDoSite_(), tem = {};
  arquivosDoSite_().forEach(function (a) { tem[a.path.slice(SITE_IMAGENS.length)] = true; });
  const semFoto = function (p) { return !tem[fotoFixa_(p, mapas)] && !candidatosDaFoto_(p).some(function (c) { return tem[c]; }); };
  const r = acharProblemas_(linhas, semFoto);
  const aba = aba_(ABA_CONFERIR), deixar = {};
  linhasDaConferencia_(aba).forEach(function (l) { if (l.deixar) deixar[l.chave] = true; });
  const novos = r.problemas.filter(function (x) { return !deixar[x.chave]; }), quietos = r.problemas.filter(function (x) { return deixar[x.chave]; });
  desenharConferencia_(aba, novos, quietos, r.total);
  historico_('Conferir perfumes', novos.length ? 'Ver ' + novos.length : 'Tudo certo', r.total + ' perfumes conferidos');
  return { faltam: novos.length, total: r.total };
}

function desenharConferencia_(aba, novos, quietos, total) {
  const todos = novos.concat(quietos);
  aba.clear();
  aba.getRange(1, 1, aba.getMaxRows(), aba.getMaxColumns()).clearDataValidations();
  aba.getRange(1, 1).setValue(dataBr_(new Date()) + ': ' + total + ' perfumes conferidos, ' + novos.length + ' coisa(s) para ver. Escolha em "Corrigir" ou arrume na PEFUMES, e use o menu 13 de novo.').setFontWeight('bold');
  aba.getRange(2, 1, 1, TITULOS_CONFERIR.length).setValues([TITULOS_CONFERIR]).setFontWeight('bold').setBackground(BEGE);
  aba.setFrozenRows(2);
  if (todos.length) {
    aba.getRange(3, 8, todos.length, 1).setNumberFormat('@');
    aba.getRange(3, 1, todos.length, 8).setValues(todos.map(function (x, i) { return [x.codigo, x.nome, x.achei, x.fazer, x.linha, i >= novos.length, '', x.chave]; }));
    aba.getRange(3, 1, todos.length, 7).setWrap(true).setVerticalAlignment('top');
    aba.getRange(3, 6, todos.length, 1).insertCheckboxes();
    todos.forEach(function (x, i) {
      const opcoes = opcoesDeCorrecao_(x);
      if (opcoes.length) aba.getRange(3 + i, 7).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(opcoes, true).setAllowInvalid(false).build());
    });
    novos.forEach(function (x, i) { if (x.grave) aba.getRange(3 + i, 1, 1, 7).setBackground('#fde2e1'); });
    if (quietos.length) aba.getRange(3 + novos.length, 1, quietos.length, 7).setFontColor('#888888');
  }
  aba.showColumns(7); // na 1ª versão a G era a escondida
  [90, 220, 300, 350, 130, 100, 260].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
  aba.hideColumns(8); // coluna H: a chave do "Deixar assim" (não mexer)
}

/** As regras. linhas = a PEFUMES com o título; semFoto(perfume) diz se o site não acha a foto. Vermelho (grave) = o cliente percebe. */
function acharProblemas_(linhas, semFoto) {
  const titulos = (linhas[0] || []).map(chaveDoNome_);
  const col = function (t) { return titulos.findIndex(function (x) { return x.indexOf(t) >= 0; }); };
  const C = { codigo: col('codigo'), nome: col('inspiracao'), genero: col('genero'), familia: col('familia'), notas: col('nota'), p60: col('preco60'), p100: col('preco100'), t60: col('tem60'), t100: col('tem100'), casa: titulos.findIndex(function (x) { return x.indexOf('casa') === 0 || x === 'marca'; }), disp: col('disponib'), visivel: col('visivel'), imagem: col('imagem') };
  ['codigo', 'nome', 'genero', 'familia', 'notas', 'p60', 'p100'].forEach(function (k) { if (C[k] < 0) throw new Error('Não achei todas as colunas na PEFUMES. Confira os títulos da linha 1 ou chame o Claude.'); });
  const problemas = [], todos = [];
  linhas.slice(1).forEach(function (l, i) {
    const cru = function (k) { return C[k] < 0 ? '' : String(l[C[k]] == null ? '' : l[C[k]]); };
    const p = { linha: i + 2, codigo: cru('codigo').trim().toUpperCase(), inspiracao: cru('nome').trim(), genero: cru('genero').trim(), cru: cru };
    if (!p.codigo && !p.inspiracao) return;
    p.escondido = /^(nao|n|false|0|ocult[oa]|naovisivel|invisivel)$/.test(chaveDoNome_(cru('visivel')));
    p.venda = !/falta|esgotado|indisponivel|teste|producao|breve/.test(chaveDoNome_(cru('disp')));
    todos.push(p);
  });
  if (!todos.length) throw new Error('A PEFUMES veio vazia. Nada foi conferido. Tente de novo.');
  const por = function (p, grave, tipo, valor, achei, fazer, corrigir) {
    problemas.push({ codigo: p.codigo, nome: p.inspiracao, achei: achei, fazer: fazer, linha: p.linha, grave: grave, corrigir: corrigir, chave: [p.codigo || 'linha', tipo, valor].join('|') });
  };
  const contar = function (lista) { const n = {}; lista.forEach(function (x) { if (x) n[x] = (n[x] || 0) + 1; }); return n; };
  const codigos = contar(todos.map(function (p) { return p.codigo; }));
  const visiveis = todos.filter(function (p) { return !p.escondido; });
  const nomes = contar(visiveis.map(function (p) { return p.inspiracao && chaveDoNome_(p.inspiracao) + '|' + pastaDoGenero_(p.genero); }));
  const palavras = function (t) { return partesDoCampo_('familia', t); }, notasDe = function (t) { return partesDoCampo_('notas', t); };
  const familias = grafias_([].concat.apply([], visiveis.map(function (p) { return palavras(p.cru('familia')); })));
  const casas = grafias_(visiveis.map(function (p) { return p.cru('casa').trim(); }));
  const notas = grafias_([].concat.apply([], visiveis.map(function (p) { return notasDe(p.cru('notas')); })));

  todos.forEach(function (p) {
    if (!p.codigo) return por(p, true, 'codigo', p.inspiracao, 'Está sem código', 'Preencha o Código.');
    if (codigos[p.codigo] > 1) por(p, true, 'repetido', p.codigo, 'O código ' + p.codigo + ' está em ' + codigos[p.codigo] + ' linhas', 'Deixe cada código em uma linha só.');
    if (p.escondido) return; // o cliente não vê
    if (!/^(AB[MFU]\d{3}|TESTE\s*\d+)$/.test(p.codigo)) por(p, true, 'formato', p.codigo, 'Código fora do padrão: ' + p.codigo, 'O padrão é ABM, ABF ou ABU e 3 números, sem espaço.');
    if (!p.inspiracao) por(p, true, 'nome', '', 'Está sem o nome (Inspiração)', 'Preencha a coluna Inspiração.');
    else if (nomes[chaveDoNome_(p.inspiracao) + '|' + pastaDoGenero_(p.genero)] > 1) por(p, false, 'nome-repetido', p.inspiracao, 'Outro perfume do mesmo gênero tem este nome', 'Confira se não foi cadastrado duas vezes.');
    const pasta = pastaDoGenero_(p.genero), letra = { F: 'femininos', M: 'masculinos', U: 'unissex' }[p.codigo.indexOf('AB') === 0 ? p.codigo.charAt(2) : ''];
    if (!pasta) por(p, true, 'genero', p.genero, p.genero ? 'Gênero que o site não conhece: ' + p.genero : 'Está sem gênero', 'Use Feminino, Masculino ou Unissex.');
    else if (letra && letra !== pasta) por(p, false, 'genero-codigo', p.genero, 'O código ' + p.codigo.slice(0, 3) + ' não combina com o gênero ' + p.genero, 'Confira o código e o gênero.');
    if (!p.cru('imagem').trim() && semFoto(p)) por(p, true, 'foto', '', 'Está sem foto no site', 'Envie a foto pelo menu 9 desta planilha.');

    // preços: só de perfume à venda
    if (p.venda) {
      const v = {};
      ['60', '100'].forEach(function (ml) {
        const texto = p.cru('p' + ml).trim(), marcado = /^(sim|s|1|true|yes)$/.test(chaveDoNome_(p.cru('t' + ml)));
        v[ml] = preco_(texto);
        if (texto && !v[ml] && !/^(nao|n)$/.test(chaveDoNome_(texto)) && /\d|[a-z]{3}/i.test(texto)) por(p, true, 'preco' + ml, texto, 'Preço de ' + ml + ' ml que não dá para ler: ' + texto, 'Escreva só o valor. Ex.: 92,00.');
        else if (marcado && !v[ml]) por(p, true, 'preco' + ml, '', 'Está sem o preço de ' + ml + ' ml', 'Preencha o preço.');
      });
      if (!v['60'] && !v['100'] && !problemas.some(function (x) { return x.linha === p.linha && x.chave.indexOf('|preco') > 0; })) por(p, true, 'preco', '', 'Está sem preço', 'Preencha o preço de 60 ml ou de 100 ml.');
      if (v['60'] && v['100'] && v['60'] >= v['100']) por(p, true, 'preco-trocado', v['60'] + '/' + v['100'], 'O de 60 ml não está mais barato que o de 100 ml', 'Confira os dois preços.');
      p.preco = v;
    }

    const familia = p.cru('familia').trim(), texto = p.cru('notas').trim();
    if (!familia) por(p, true, 'familia', '', 'Está sem família olfativa', 'Preencha a coluna Família.');
    palavras(familia).forEach(function (x) { const certo = familias(x); if (certo) por(p, false, 'familia', x, 'Família escrita diferente: ' + x, 'Nos outros está ' + certo + '. Veja qual é a certa e escolha em "Corrigir".', { campo: 'familia', de: x, para: certo }); });
    const casa = p.cru('casa').trim(), casaCerta = casas(casa);
    if (casaCerta) por(p, false, 'casa', casa, 'Casa escrita diferente: ' + casa, 'Nos outros está ' + casaCerta + '. Veja qual é a certa e escolha em "Corrigir".', { campo: 'casa', de: casa, para: casaCerta });
    if (!texto) por(p, true, 'notas', '', 'Está sem as notas', 'Preencha a coluna Notas.');
    else {
      const faltam = [['topo', '(?:topo|sa[ií]da)'], ['coração', 'cora[çc][aã]o'], ['fundo', 'fundo']].filter(function (n) { return !new RegExp('notas?\\s+de\\s+' + n[1] + '\\s*(?:s[aã]o|[eé])?\\s*:\\s*[^.]+', 'i').test(texto); }).map(function (n) { return n[0]; });
      if (faltam.length) por(p, false, 'notas', faltam.join('+'), 'O site não achou as notas de ' + faltam.join(', '), 'O padrão é: "As notas de topo são: ... As notas de coração são: ... As notas de fundo são: ..." (com os dois pontos).');
      const vistas = {};
      notasDe(texto).forEach(function (x) { const certo = notas(x); if (certo && !vistas[x]) { vistas[x] = true; por(p, false, 'nota', x, 'Nota escrita diferente: ' + x, 'Nos outros está ' + certo + '. Veja qual é a certa e escolha em "Corrigir".', { campo: 'notas', de: x, para: certo }); } });
    }
    ['nome', 'casa', 'familia'].forEach(function (k) { if (/\S\s{2,}\S/.test(p.cru(k))) por(p, false, 'espaco', k, 'Espaço sobrando em "' + p.cru(k).trim() + '"', 'Escolha em "Corrigir" ou arrume na PEFUMES.', { campo: k }); });
  });

  // preço muito longe do normal (um número a mais ou a menos)
  ['60', '100'].forEach(function (ml) {
    const v = todos.filter(function (p) { return p.preco && p.preco[ml]; }), l = v.map(function (p) { return p.preco[ml]; }).sort(function (a, b) { return a - b; }), meio = l[l.length >> 1];
    if (l.length >= 10) v.forEach(function (p) { if (p.preco[ml] < meio / 2 || p.preco[ml] > meio * 2) por(p, true, 'preco-longe' + ml, p.preco[ml], 'Preço de ' + ml + ' ml muito diferente dos outros: ' + p.cru('p' + ml).trim(), 'Confira se não faltou ou sobrou um número.'); });
  });
  problemas.sort(function (a, b) { return (b.grave ? 1 : 0) - (a.grave ? 1 : 0) || a.linha - b.linha; });
  return { problemas: problemas, total: todos.length, todos: todos, colunas: C };
}

function preco_(t) {
  let n = String(t).replace(/[^\d.,]/g, '');
  if (n.indexOf(',') >= 0) n = n.replace(/\./g, '').replace(',', '.');
  n = parseFloat(n);
  return n > 0 ? n : 0;
}

/** Devolve uma função: palavra → como ela costuma ser escrita, só quando esta escrita é rara e quase igual a uma comum. */
function grafias_(lista) {
  const vezes = {}, porChave = {};
  lista.forEach(function (x) { if (x) vezes[x] = (vezes[x] || 0) + 1; });
  Object.keys(vezes).forEach(function (x) { const k = chaveDoNome_(x); (porChave[k] = porChave[k] || []).push(x); });
  const soma = function (k) { return porChave[k].reduce(function (s, x) { return s + vezes[x]; }, 0); };
  const melhor = function (k) { return porChave[k].slice().sort(function (a, b) { return vezes[b] - vezes[a]; })[0]; };
  const comuns = Object.keys(porChave).filter(function (k) { return soma(k) >= 3; });
  return function (x) {
    const k = chaveDoNome_(x);
    if (!k || !porChave[k]) return '';
    const m = melhor(k);
    if (m.toLowerCase() !== x.toLowerCase() && vezes[m] >= 3 && vezes[m] >= vezes[x] * 3) return m; // só muda acento, hífen ou espaço
    if (soma(k) > 1 || k.length < 6) return '';
    const perto = comuns.filter(function (c) { return c !== k && c.charAt(0) === k.charAt(0) && umaLetra_(k, c); })[0];
    return perto ? melhor(perto) : '';
  };
}

/** Uma letra a mais, a menos ou trocada. Final a/o ou plural (Amadeirada, Rosas) é outra forma da palavra, não erro. */
function umaLetra_(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) && !(i === a.length - 1 && /[ao]/.test(a[i]) && /[ao]/.test(b[i]));
  const longa = a.length > b.length ? a : b, curta = a.length > b.length ? b : a;
  return longa.slice(i + 1) === curta.slice(i) && !(i === curta.length && longa[i] === 's');
}

// ---------------------------------------------------------------- 14. trocar a IA do consultor (Luciano 24/12, tarefa 156)
// Aba "IA": ele escolhe na caixinha (B4 principal, B5 reserva) e usa o menu 14 de novo. O site faz 3 perguntas SÓ para a IA nova;
// passou → grava administrativo/ia.json no GitHub (publica); não passou → nada muda. A chave do Google fica na Cloudflare: a planilha não vê.
// Toda segunda-feira a lista se atualiza sozinha; IA nova, ou IA em uso que sumiu do Google, vira recado ao abrir a planilha.
const ABA_IA = 'IA';
const ARQUIVO_IA = 'administrativo/ia.json';
const LINHA_IA = 4;       // 4 = principal, 5 = reserva
const LINHA_LISTA_IA = 9; // daqui para baixo: as IAs que o Google oferece
const PERGUNTAS_TESTE_IA = 3;

function trocarIA() {
  const ui = SpreadsheetApp.getUi(), aba = aba_(ABA_IA), site = iaDoSite_(), gravada = iaGravada_(site);
  const escolha = aba.getLastRow() >= LINHA_IA + 1 ? aba.getRange(LINHA_IA, 2, 2, 1).getValues().map(function (l) { return String(l[0] || '').trim().toLowerCase(); }) : ['', ''];
  const quer = { principal: escolha[0] || gravada.principal, reserva: escolha[1] || gravada.reserva };
  PropertiesService.getScriptProperties().deleteProperty('IA_AVISO');
  atualizarListaIA_(site);
  SpreadsheetApp.getActive().setActiveSheet(aba);

  if (quer.principal === gravada.principal && quer.reserva === gravada.reserva) {
    desenharIA_(aba, site, gravada, {});
    avisar_((site.principal === gravada.principal && site.reserva === gravada.reserva ? 'Estas são as IAs que estão atendendo hoje.' : 'A troca já foi enviada. O site leva uns 5 minutos para usar a IA nova.') +
      '\n\nPara trocar: escolha outra na caixinha (coluna B) e use o menu 14 de novo.' + (site.disponiveis ? '' : '\n\nA lista do Google não veio agora. Ficou a última que eu tinha.'));
    return;
  }
  if (quer.principal === quer.reserva) { avisar_('A principal e a reserva não podem ser a mesma IA. Escolha duas diferentes. Nada mudou.'); return; }
  const novas = [quer.principal, quer.reserva].filter(function (n) { return n !== gravada.principal && n !== gravada.reserva; });
  const resp = ui.alert('Trocar a IA do consultor', 'Principal: ' + nomeBonitoIA_(quer.principal) + '\nReserva: ' + nomeBonitoIA_(quer.reserva) +
    '\n\n' + (novas.length ? 'Vou fazer ' + PERGUNTAS_TESTE_IA + ' perguntas de teste para: ' + novas.map(nomeBonitoIA_).join(' e ') + '. Pode levar 1 ou 2 minutos. Só vale se passar.' : 'As duas já atendem no site, só vão trocar de lugar.') + '\n\nContinuar?', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { avisar_('Nada mudou. A sua escolha continua na caixinha.'); return; }

  const testes = {};
  novas.forEach(function (n) { testes[n] = testarIA_(n); });
  const ruins = novas.filter(function (n) { return !testes[n].ok; });
  if (ruins.length) {
    const motivo = ruins.map(function (n) { return nomeBonitoIA_(n) + ': ' + testes[n].motivo; }).join('; ');
    desenharIA_(aba, site, gravada, testes, quer);
    historico_('Trocar a IA', 'Não passou no teste', motivo);
    avisar_('Não passou no teste. Nada mudou: o consultor continua com a IA de antes.\n\n' + motivo + '.');
    return;
  }
  gravarIA_(quer, gravada);
  desenharIA_(aba, site, quer, testes);
  historico_('Trocar a IA', 'Feito', 'principal ' + quer.principal + ', reserva ' + quer.reserva + ' (antes: ' + gravada.principal + ', ' + gravada.reserva + ')');
  avisar_('Passou no teste e foi enviada para o site!\n\nEm uns 5 minutos o consultor começa a usar. Depois, use o menu 14 de novo: a Situação tem que mostrar "Atendendo". Nos próximos dias, olhe a aba Conversas do Caderno para ver se as respostas estão boas.\n\nPara voltar atrás: escolha a IA antiga na caixinha e use o menu 14.');
}

/** O que o site usa agora e o que o Google oferece hoje. */
function iaDoSite_() {
  const r = UrlFetchApp.fetch(SITE + '/api/ia', { muteHttpExceptions: true });
  let d = {};
  try { d = JSON.parse(r.getContentText()); } catch (e) { /* não era JSON */ }
  if (r.getResponseCode() !== 200 || !d.principal || !d.reserva) throw new Error('O site não respondeu qual IA está usando. Nada mudou. Tente de novo em alguns minutos.');
  return { principal: d.principal, reserva: d.reserva, disponiveis: Array.isArray(d.disponiveis) && d.disponiveis.length ? d.disponiveis.filter(nomeDeIA_) : null };
}

function nomeDeIA_(n) { return /^gemini-\d[a-z0-9.-]{2,50}$/.test(String(n)); }
/** gemini-3.5-flash-lite → Gemini 3.5 Flash Lite */
function nomeBonitoIA_(n) { return String(n).split('-').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join(' '); }

/** A escolha gravada no GitHub (pode ainda estar sendo publicada). Vazio = a IA de sempre, que o site informa. */
function iaGravada_(site) {
  const r = gh_('GET', '/contents/' + ARQUIVO_IA + '?ref=' + BRANCH_SITE);
  let d = {};
  try { d = JSON.parse(Utilities.newBlob(Utilities.base64Decode(String(r.content).replace(/\s/g, ''))).getDataAsString('UTF-8')); } catch (e) { /* arquivo estranho: vale o que o site usa */ }
  return { principal: nomeDeIA_(d.principal) ? d.principal : site.principal, reserva: nomeDeIA_(d.reserva) ? d.reserva : site.reserva, sha: r.sha };
}

function gravarIA_(quer, gravada) {
  if (!nomeDeIA_(quer.principal) || !nomeDeIA_(quer.reserva) || quer.principal === quer.reserva) throw new Error('Nome de IA estranho. Nada mudou.');
  const texto = JSON.stringify({ principal: quer.principal, reserva: quer.reserva }, null, 2) + '\n';
  gh_('PUT', '/contents/' + ARQUIVO_IA, { message: 'IA do consultor pela ADM AB (Luciano): principal ' + quer.principal + ', reserva ' + quer.reserva, content: Utilities.base64Encode(texto, Utilities.Charset.UTF_8), branch: BRANCH_SITE, sha: gravada.sha });
}

/** As 3 perguntas, uma por vez. Demora ou Google ocupado ganha mais uma chance. */
function testarIA_(modelo) {
  if (!nomeDeIA_(modelo)) return { ok: false, motivo: 'o nome não é de uma IA Gemini, do Google' };
  let soma = 0;
  for (let p = 0; p < PERGUNTAS_TESTE_IA; p++) {
    let d = perguntarIA_(modelo, p);
    if (!d.ok && d.repetir) { Utilities.sleep(3000); d = perguntarIA_(modelo, p); }
    if (!d.ok) return { ok: false, motivo: d.motivo || 'não respondeu direito' };
    soma += Number(d.segundos) || 0;
  }
  return { ok: true, media: soma / PERGUNTAS_TESTE_IA };
}
function perguntarIA_(modelo, p) {
  try {
    return JSON.parse(UrlFetchApp.fetch(SITE + '/api/ia/testar?modelo=' + encodeURIComponent(modelo) + '&p=' + p, { muteHttpExceptions: true }).getContentText());
  } catch (e) { return { ok: false, repetir: true, motivo: 'o site não respondeu ao teste' }; }
}

/** Guarda a lista; devolve as que apareceram desde a última vez (na 1ª vez, nenhuma é novidade). */
function atualizarListaIA_(site) {
  if (!site.disponiveis) return [];
  const props = PropertiesService.getScriptProperties(), antes = listaGuardadaIA_();
  props.setProperty('IA_LISTA', JSON.stringify(site.disponiveis));
  return antes.length ? site.disponiveis.filter(function (n) { return antes.indexOf(n) < 0; }) : [];
}
function listaGuardadaIA_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('IA_LISTA') || '[]').filter(nomeDeIA_); } catch (e) { return []; }
}

/** Segunda-feira: atualiza a caixinha sozinha e deixa recado se houver novidade. Nunca troca a IA. */
function conferirIAs_() {
  const site = iaDoSite_(), gravada = iaGravada_(site), novas = atualizarListaIA_(site), recados = [];
  if (site.disponiveis) [gravada.principal, gravada.reserva].forEach(function (n) { if (site.disponiveis.indexOf(n) < 0) recados.push('O Google não oferece mais a ' + nomeBonitoIA_(n) + ', que o consultor usa. Escolha outra.'); });
  if (novas.length) recados.push('O Google tem IA nova: ' + novas.map(nomeBonitoIA_).join(', ') + '. Já está na caixinha.');
  desenharIA_(aba_(ABA_IA), site, gravada, {});
  if (recados.length) {
    PropertiesService.getScriptProperties().setProperty('IA_AVISO', recados.join(' '));
    historico_('IA do consultor', 'Novidade', recados.join(' '));
  }
}

function desenharIA_(aba, site, gravada, testes, escolha) {
  const lista = listaGuardadaIA_(), quer = escolha || gravada;
  const opcoes = lista.concat([gravada.principal, gravada.reserva].filter(function (n) { return lista.indexOf(n) < 0; }));
  const situacao = function (n, vaga) {
    const t = testes[n];
    if (t && !t.ok) return 'NÃO PASSOU: ' + t.motivo + '. Continua a ' + nomeBonitoIA_(gravada[vaga]) + '.';
    if (n !== gravada[vaga]) return 'Não trocada. Continua a ' + nomeBonitoIA_(gravada[vaga]) + '.';
    if (n !== site[vaga]) return 'Passou no teste. Entrando no site (uns 5 minutos).';
    return lista.length && lista.indexOf(n) < 0 ? 'ATENÇÃO: o Google não oferece mais. Escolha outra.' : 'Atendendo';
  };
  aba.clear();
  aba.getRange(1, 1, aba.getMaxRows(), 2).clearDataValidations();
  aba.getRange(1, 1).setValue('Para trocar: escolha na coluna B e use o menu 14 de novo. Ele testa antes; se não passar, nada muda.').setFontWeight('bold');
  aba.getRange(3, 1, 3, 4).setValues([
    ['Vaga', 'IA escolhida', 'Situação', 'Para que serve'],
    ['IA principal', quer.principal, situacao(quer.principal, 'principal'), 'Atende primeiro.'],
    ['IA reserva', quer.reserva, situacao(quer.reserva, 'reserva'), 'Entra quando a principal demora ou falha.'],
  ]);
  aba.getRange(3, 1, 1, 4).setFontWeight('bold').setBackground(BEGE);
  // Aceita nome escrito à mão: serve se um dia o Google mudar o jeito de dar nome.
  aba.getRange(LINHA_IA, 2, 2, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(opcoes, true).setAllowInvalid(true).build());
  aba.getRange(LINHA_LISTA_IA - 2, 1).setValue('IAs do Google que servem para o consultor (a lista se atualiza sozinha toda segunda-feira)').setFontWeight('bold');
  aba.getRange(LINHA_LISTA_IA - 1, 1, 1, 2).setValues([['Nome', 'Observação']]).setFontWeight('bold').setBackground(BEGE);
  if (lista.length) aba.getRange(LINHA_LISTA_IA, 1, lista.length, 2).setValues(lista.map(function (n) {
    return [n, n === gravada.principal ? 'É a principal' : n === gravada.reserva ? 'É a reserva' : /-lite$/.test(n) ? 'Mesma família das que você usa' : 'Costuma ter poucas perguntas grátis por dia. Prefira as Lite'];
  }));
  aba.getRange(1, 1, LINHA_LISTA_IA + lista.length, 4).setVerticalAlignment('top');
  aba.getRange(LINHA_IA, 3, 2, 2).setWrap(true);
  [190, 330, 360, 280].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
}

// ---------------------------------------------------------------- 20. plano B: frasco AB no lugar da foto (Luciano 01/01/2027, tarefa 167)
// Uma chave só. Ligada: cards com o frasco AB, código, família e notas, sem nome de perfume nem de marca; a busca e o consultor continuam achando
// pelo nome. Grava administrativo/vitrine.json no GitHub, o que publica o site. Nada é apagado: desligar traz as fotos e os nomes de volta.
const ARQUIVO_PLANO_B = 'administrativo/vitrine.json';
const PREVIA_PLANO_B = SITE + '/?vitrine=previa';

function planoB() {
  const ui = SpreadsheetApp.getUi(), antes = planoBGravado_();
  const resp = antes.ligado
    ? ui.alert('Plano B: está LIGADO', 'O site mostra o frasco AB e só o código.\n\nQuer DESLIGAR e voltar com as fotos e os nomes de antes?\n\nEm uns 5 minutos volta tudo.', ui.ButtonSet.YES_NO)
    : ui.alert('Plano B: está DESLIGADO', 'O site está normal, com as fotos e os nomes.\n\nQuer LIGAR? Para todos os clientes:\n- no lugar da foto entra o frasco AB com o código;\n- o nome do perfume e da marca some da tela;\n- a busca e o consultor continuam achando pelo nome.\n\nPara só olhar antes, responda Não e abra:\n' + PREVIA_PLANO_B + '\n\nLigar agora, para todos?', ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { avisar_('Nada mudou. O plano B continua ' + (antes.ligado ? 'LIGADO' : 'DESLIGADO') + '.'); return; }
  gravarPlanoB_(!antes.ligado, antes.sha);
  historico_('Plano B', antes.ligado ? 'Desligado' : 'Ligado', antes.ligado ? 'Voltaram as fotos e os nomes' : 'Frasco AB e código no lugar da foto e do nome');
  avisar_('Enviado! Em uns 5 minutos o site ' + (antes.ligado ? 'volta ao normal, com as fotos e os nomes.' : 'mostra o frasco AB e o código.') + '\n\nDepois, abra o site e confira. Para voltar atrás: use o menu 20 de novo.');
}

function planoBGravado_() {
  const r = gh_('GET', '/contents/' + ARQUIVO_PLANO_B + '?ref=' + BRANCH_SITE);
  const d = JSON.parse(Utilities.newBlob(Utilities.base64Decode(String(r.content).replace(/\s/g, ''))).getDataAsString('UTF-8'));
  if (typeof d.frascoAB !== 'boolean') throw new Error('Não entendi a chave do plano B. Nada mudou. Chame o Claude.');
  return { ligado: d.frascoAB, sha: r.sha };
}

function gravarPlanoB_(ligar, sha) {
  gh_('PUT', '/contents/' + ARQUIVO_PLANO_B, { message: 'Plano B pela ADM AB (Luciano): ' + (ligar ? 'LIGADO' : 'DESLIGADO'), content: Utilities.base64Encode(JSON.stringify({ frascoAB: ligar === true }, null, 2) + '\n', Utilities.Charset.UTF_8), branch: BRANCH_SITE, sha: sha });
}

// ---------------------------------------------------------------- 18. limites e espaço (Luciano 28/12)
// "Botar assim: tranquilo, atenção, muita atenção, urgente." Só lê. Os limites são os oficiais, conferidos em 28/12/2026.
const ABA_LIMITES = 'Limites';
const PAINEL_CLOUDFLARE = 'https://dash.cloudflare.com/b7099357914589c072e57e9bebb40b4c/workers/services/view/catalogo/production';
const NIVEIS_LIMITE = [ // a partir de quanto do limite
  { de: 0.9, nome: '🔴 URGENTE', cor: '#f4b6b0' },
  { de: 0.7, nome: '🟠 Muita atenção', cor: '#fbd5a8' },
  { de: 0.5, nome: '🟡 Atenção', cor: '#fff4d6' },
  { de: 0, nome: '🟢 Tranquilo', cor: '#e6f4ea' },
];
const SEM_MEDIDA = { nome: '⚪ Não consegui ver', cor: '#eeeeee' };
function nivelDoLimite_(parte) { return NIVEIS_LIMITE.filter(function (n) { return parte >= n.de; })[0]; }

function verLimites() {
  SpreadsheetApp.getActive().toast('Medindo o GitHub e a Cloudflare. Leva menos de 1 minuto.', 'Limites e espaço', 40);
  const linhas = medirLimites_();
  const aba = aba_(ABA_LIMITES);
  aba.clear();
  cabecalho_(aba, ['O que é', 'Situação', 'Usamos', 'Limite', 'O que quer dizer', 'O que fazer']);
  aba.getRange(2, 1, linhas.length, 6).setValues(linhas.map(function (l) { return [l.nome, l.nivel.nome, l.uso, l.limite, l.explica, l.fazer]; }))
    .setBackgrounds(linhas.map(function (l) { const c = l.nivel.cor; return [c, c, c, c, c, c]; })).setWrap(true).setVerticalAlignment('top');
  const resumo = resumoDosLimites_(linhas);
  aba.getRange(linhas.length + 3, 1).setValue('Medido em ' + Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm') + '. ' + resumo).setFontWeight('bold').setWrap(false);
  aba.getRange(linhas.length + 4, 1).setValue('🟢 Tranquilo: menos da metade.  🟡 Atenção: passou da metade.  🟠 Muita atenção: passou de 70%.  🔴 URGENTE: passou de 90%.').setWrap(false);
  SpreadsheetApp.getActive().setActiveSheet(aba);
  avisoDosLimites_(linhas);
  avisar_(resumo + '\n\n' + linhas.map(function (l) { return l.nivel.nome + '  ' + l.nome + ': ' + l.uso + (l.parte == null ? '' : ' de ' + l.limite); }).join('\n') + '\n\nOs detalhes ficaram na aba "' + ABA_LIMITES + '".');
}

/** Uma linha por limite. Uma medida falhar não atrapalha as outras. */
function medirLimites_() {
  const linhas = [];
  function medir(nome, limite, textoDoLimite, explica, fazer, contar, mostrar) {
    try {
      const n = contar(), parte = n / limite;
      if (!isFinite(parte)) throw new Error('sem número');
      const nivel = nivelDoLimite_(parte);
      linhas.push({ nome: nome, parte: parte, nivel: nivel, uso: mostrar(n) + ' (' + porcento_(parte) + ')', limite: textoDoLimite, explica: explica, fazer: parte >= 0.5 ? fazer : 'Nada.' });
    } catch (e) {
      linhas.push({ nome: nome, parte: null, nivel: SEM_MEDIDA, uso: 'não consegui ver agora', limite: textoDoLimite, explica: explica, fazer: 'Tente de novo mais tarde. Se continuar, chame o Claude.' });
    }
  }
  const milhar = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.'); };
  const mega = function (n) { return n < 1000 ? String(Math.round(n * 10) / 10).replace('.', ',') + ' MB' : String(Math.round(n / 102.4) / 10).replace('.', ',') + ' GB'; };
  let arquivos = null;
  const doSite = function () {
    if (!arquivos) {
      const r = gh_('GET', '/git/trees/' + BRANCH_SITE + '?recursive=1');
      if (!Array.isArray(r.tree) || r.truncated) throw new Error('lista incompleta');
      arquivos = r.tree.filter(function (a) { return a.type === 'blob' && a.path.indexOf('public/') === 0; });
      if (!arquivos.length) throw new Error('lista vazia');
    }
    return arquivos;
  };
  medir('GitHub: espaço', 10240, '10 GB (recomendado)', 'Tudo o que está guardado: o site, as fotos e todo o histórico.', 'Chame o Claude. O que pesa são as fotos, não as cópias.',
    function () { return gh_('GET', '').size / 1024; }, mega);
  medir('GitHub: cópias guardadas', 5000, '5.000 (recomendado)', 'Os backups e os trabalhos antigos. Passar disso não trava o site, só pode deixar o GitHub lento.', 'Use o menu 19. Limpar cópias antigas do GitHub.',
    function () { return listarRamos_().length; }, milhar);
  medir('Cloudflare: arquivos do site', 20000, '20.000', 'Fotos, banners e páginas. O número certo pode ser um pouco maior, porque a publicação junta alguns.', 'Menu 10, filtro "Fotos sem uso": tire as que não servem.',
    function () { return doSite().length; }, milhar);
  medir('Cloudflare: maior arquivo do site', 25, '25 MB', 'Um arquivo maior que isso não deixa o site publicar.', 'Chame o Claude para diminuir esse arquivo.',
    function () { return Math.max.apply(null, doSite().map(function (a) { return a.size || 0; })) / 1048576; }, mega);
  medir('Cloudflare: minutos de publicação no mês', 3000, '3.000 por mês', 'Cada vez que algo é publicado gasta perto de meio minuto. Zera todo mês. O número é uma estimativa.', 'Junte as mudanças: mande várias fotos num dia só e evite publicar à toa até virar o mês.',
    minutosDePublicacao_, function (n) { return 'uns ' + milhar(n) + ' min'; });
  linhas.push({ nome: 'Cloudflare: acessos no dia', parte: null, nivel: { nome: '👀 Ver no painel', cor: '#eeeeee' }, uso: 'só no painel da Cloudflare', limite: '100.000 pedidos por dia', explica: 'Cada visita gasta perto de 5 pedidos: cabem umas 20 mil visitas por dia. Zera às 21h.', fazer: 'Se quiser ver: ' + PAINEL_CLOUDFLARE });
  return linhas;
}

function porcento_(parte) { return parte < 0.01 ? 'menos de 1%' : Math.round(parte * 100) + '%'; }

/** Publicações deste mês x tempo médio das últimas. O tempo vem do próprio GitHub; se ele não disser, usa meio minuto. */
function minutosDePublicacao_() {
  const desde = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM') + '-01T00:00:00Z';
  const lista = commitsDoSite_('&since=' + desde).lista;
  let soma = 0, vistos = 0;
  lista.slice(0, 8).forEach(function (sha) {
    try {
      const r = gh_('GET', '/commits/' + sha + '/check-runs', null, true);
      (r.check_runs || []).forEach(function (c) {
        const m = /Workers Builds/.test(c.name) && c.completed_at ? (new Date(c.completed_at) - new Date(c.started_at)) / 60000 : 0;
        if (m > 0 && m <= 20) { soma += m; vistos++; }
      });
    } catch (e) { /* sem essa medida: usa a média de sempre */ }
  });
  return lista.length * (vistos ? soma / vistos : 0.55);
}

/** Os códigos (sha) do histórico do site. completo = chegou até o começo. */
function commitsDoSite_(filtro) {
  const lista = [];
  for (let pagina = 1; pagina <= 60; pagina++) {
    const r = gh_('GET', '/commits?sha=' + BRANCH_SITE + '&per_page=100&page=' + pagina + (filtro || ''));
    r.forEach(function (c) { lista.push(c.sha); });
    if (r.length < 100) return { lista: lista, completo: true };
  }
  return { lista: lista, completo: false };
}

/** Todas as cópias (branches) do GitHub, com o código de cada uma. */
function listarRamos_() {
  const saida = [];
  for (let pagina = 1; pagina <= 80; pagina++) {
    const r = gh_('GET', '/branches?per_page=100&page=' + pagina);
    r.forEach(function (b) { saida.push({ nome: b.name, sha: b.commit.sha }); });
    if (r.length < 100) break;
  }
  return saida;
}

function resumoDosLimites_(linhas) {
  const medidas = linhas.filter(function (l) { return l.parte != null; }).sort(function (a, b) { return b.parte - a.parte; });
  const falhou = linhas.some(function (l) { return l.nivel === SEM_MEDIDA; }) ? ' Alguma medida não veio: use o menu de novo mais tarde.' : '';
  if (!medidas.length) return '⚪ Não consegui medir nada agora. Tente de novo mais tarde.';
  if (medidas[0].parte < 0.5) return '🟢 Tudo o que consegui medir está tranquilo.' + falhou;
  return medidas[0].nivel.nome + ': ' + medidas.filter(function (l) { return l.parte >= 0.5; }).map(function (l) { return l.nome + ' está em ' + porcento_(l.parte) + ' do limite'; }).join('; ') + '.' + falhou;
}

/** Recado ao abrir a planilha: só de 70% em diante. Some sozinho quando a medida baixar. */
function avisoDosLimites_(linhas) {
  const props = PropertiesService.getScriptProperties(), ruim = linhas.some(function (l) { return l.parte != null && l.parte >= 0.7; });
  const resumo = resumoDosLimites_(linhas);
  if (ruim) props.setProperty('LIMITES_AVISO', resumo); else if (linhas.some(function (l) { return l.parte != null; })) props.deleteProperty('LIMITES_AVISO');
  historico_('Limites e espaço', ruim ? 'ATENÇÃO' : 'Visto', resumo);
}

// ---------------------------------------------------------------- 19. limpar cópias antigas do GitHub (Luciano 28/12)
// Tira só a ETIQUETA. O conteúdo continua no histórico do site, e a aba "Cópias limpas" guarda o código para criar a etiqueta de novo.
const ABA_LIMPAS = 'Cópias limpas';
const DIAS_PARA_LIMPAR = 15;
const LIMPAR_POR_VEZ = 40; // poucas por vez (28/12: no dia em que saíram 169, a Cloudflare perdeu a ligação com o GitHub; não ficou provado que foi por isso)
const PODE_LIMPAR = /^(backup-antes-(?!voltar-)|fix-)[a-zA-Z0-9._-]*-(\d{8})$/;

function limparCopias() {
  const ui = SpreadsheetApp.getUi();
  if (publicacao_().situacao === 'parada') { historico_('Limpar cópias antigas', 'Não feita', 'a publicação está parada'); return avisar_('Nada foi apagado.\n\n' + AVISO_PARADA); }
  SpreadsheetApp.getActive().toast('Conferindo uma por uma, sem apagar nada ainda.', 'Limpar cópias antigas', 40);
  const p = ramosParaLimpar_();
  if (!p.sai.length) {
    historico_('Limpar cópias antigas', 'Nada para limpar', p.total + ' cópias guardadas');
    return avisar_('Nada para limpar.\n\nO GitHub tem ' + p.total + ' cópias, e nenhuma antiga está sobrando.');
  }
  const agora = p.sai.slice(0, LIMPAR_POR_VEZ);
  const resp = ui.alert('Limpar cópias antigas do GitHub',
    'O GitHub tem ' + p.total + ' cópias. ' + p.sai.length + ' têm mais de ' + DIAS_PARA_LIMPAR + ' dias e não fazem falta: tudo o que elas têm já está no histórico do site.\n\n' +
    'NÃO SAEM: os ' + p.seguranca + ' backups de segurança (menu 1), o site, o manual, e ' + p.guardadas + ' cópias antigas que têm alguma coisa só delas.\n\n' +
    'O site não muda. Os nomes ficam anotados na aba "' + ABA_LIMPAS + '".\n\n' +
    'Tirar ' + agora.length + ' agora?' + (p.sai.length > agora.length ? ' (O resto sai quando você usar o menu 19 de novo.)' : ''), ui.ButtonSet.YES_NO);
  if (resp !== ui.Button.YES) { historico_('Limpar cópias antigas', 'Cancelada', 'nada saiu'); return; }

  // Primeiro anota, depois apaga: se parar no meio, nenhum código se perde.
  const aba = aba_(ABA_LIMPAS), quando = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm');
  cabecalho_(aba, ['Data', 'Cópia', 'Código (para criar de novo)']);
  aba.insertRowsAfter(1, agora.length);
  linhasNormais_(aba, 2, agora.length);
  aba.getRange(2, 1, agora.length, 3).setValues(agora.map(function (r) { return [quando, r.nome, r.sha]; }));
  SpreadsheetApp.flush();

  const inicio = Date.now();
  let sairam = 0, erro = '';
  for (let i = 0; i < agora.length && Date.now() - inicio < 200000; i++) {
    try { apagarRamo_(agora[i].nome); sairam++; } catch (e) { erro = e.message; break; }
  }
  const faltam = p.sai.length - sairam;
  historico_('Limpar cópias antigas', erro ? 'Parou no meio' : 'Feita', sairam + ' saíram, ficaram ' + (p.total - sairam) + (erro ? ' | ' + erro : ''));
  avisar_((erro ? 'Parou no meio: ' + erro + '\n\n' : 'Limpeza feita!\n\n') + 'Saíram ' + sairam + ' cópias. O GitHub ficou com ' + (p.total - sairam) + '.' + (faltam ? '\n\nAinda dá para tirar ' + faltam + ': use o menu 19 de novo.' : '') + '\n\nO site não mudou.');
}

/** Quais podem sair: nome certo, mais de 15 dias e o código dela está dentro do histórico do site. Na dúvida, fica. Só lê. */
function ramosParaLimpar_() {
  const todos = listarRamos_(), dentro = {};
  commitsDoSite_().lista.forEach(function (sha) { dentro[sha] = true; });
  if (!todos.some(function (r) { return r.nome === BRANCH_SITE && dentro[r.sha]; })) throw new Error('O site mudou agora mesmo, ou não consegui ler o histórico. Nada foi apagado; tente de novo em 1 minuto.');
  const ate = Utilities.formatDate(new Date(Date.now() - DIAS_PARA_LIMPAR * 86400000), FUSO, 'yyyyMMdd');
  const antigas = todos.filter(function (r) { const m = r.nome.match(PODE_LIMPAR); return m && m[2] < ate; });
  const sai = antigas.filter(function (r) { return dentro[r.sha]; });
  return { total: todos.length, sai: sai, guardadas: antigas.length - sai.length, seguranca: todos.filter(function (r) { return /^backup-seguranca-ok-/.test(r.nome); }).length };
}

/** Trava: só apaga etiqueta com nome de cópia de trabalho. */
function apagarRamo_(nome) {
  if (!PODE_LIMPAR.test(nome) || BRANCHES_PERMITIDAS.indexOf(nome) >= 0 || nome === BRANCH_TAREFAS) throw new Error('Trava: esta cópia não pode ser apagada: ' + nome);
  gh_('DELETE', '/git/refs/heads/' + nome);
}

// ---------------------------------------------------------------- 17. testar o frete (Luciano 27/12)
// "Uma rotina de teste para mim sempre dar uma verificada para ver se está calculando. E se aparecer algum problema, me dê o motivo."
// Faz o mesmo caminho do cliente: planilha → site → cálculo em 4 pedidos de exemplo. Só LÊ; não muda nada e não gera etiqueta.
const ABA_FRETE = 'Teste do frete';
const MENSAGENS_URL = 'https://script.google.com/macros/s/AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec'; // o mesmo endereço que o site lê
const FRETE_PADRAO = ['PAC', 'SEDEX', 'Package Centralizado', 'Loggi Express', 'J&T Standard']; // vale quando a linha "Frete serviços" está vazia
// Cidades de perto, que é para onde ele manda (Luciano 27/12). Para perto os Correios não oferecem PAC; Florianópolis fica na lista porque lá vêm as 5.
const PEDIDOS_FRETE = [
  { nome: 'Indaial, 1 frasco de 60 ml', cep: '89080001', f60: 1, f100: 0, valor: 92 },
  { nome: 'Brusque, 1 frasco de 100 ml', cep: '88350001', f60: 0, f100: 1, valor: 150 },
  { nome: 'Itajaí, 1 de 60 ml e 1 de 100 ml', cep: '88301001', f60: 1, f100: 1, valor: 242 },
  { nome: 'Florianópolis, 4 frascos de 100 ml', cep: '88054020', f60: 0, f100: 4, valor: 600 },
];
const NIVEIS_FRETE = { ok: ['✅ Certo', '#e6f4ea'], aviso: ['⚠️ Atenção', '#fff4d6'], erro: ['❌ Problema', '#fde2e0'] };

function testarFrete() {
  SpreadsheetApp.getActive().toast('Testando a planilha, o site e 4 pedidos de exemplo. Leva até 2 minutos.', 'Teste do frete', 60);
  const linhas = conferirFrete_();
  const erros = linhas.filter(function (l) { return l.nivel === 'erro'; }), avisos = linhas.filter(function (l) { return l.nivel === 'aviso'; });
  const resumo = erros.length ? '❌ O frete está com problema' : avisos.length ? '⚠️ O frete está calculando, mas tem ' + avisos.length + ' coisa(s) para ver' : '✅ O frete está funcionando';
  const aba = aba_(ABA_FRETE);
  aba.clear();
  cabecalho_(aba, ['O que testei', 'Resultado', 'O que aconteceu', 'O que fazer']);
  aba.getRange(2, 1, linhas.length, 4).setValues(linhas.map(function (l) { return [l.teste, NIVEIS_FRETE[l.nivel][0], l.detalhe, l.fazer || '']; }))
    .setBackgrounds(linhas.map(function (l) { const c = NIVEIS_FRETE[l.nivel][1]; return [c, c, c, c]; })).setWrap(true).setVerticalAlignment('top');
  aba.getRange(linhas.length + 3, 1).setValue('Testado em ' + Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm') + '. ' + resumo + '.').setFontWeight('bold');
  const painel = linhas.painel;
  if (painel.length) { // resumo por transportadora (Luciano 27/12): verde = veio em todos; vermelho = faltou em algum, só para ficar de olho
    const inicio = linhas.length + 5;
    aba.getRange(inicio, 1, 1, 4).setValues([['Resumo das transportadoras', 'Veio em', 'Em cada pedido', 'O que quer dizer']]).setFontWeight('bold').setBackground(BEGE);
    aba.getRange(inicio + 1, 1, painel.length, 4).setValues(painel.map(function (t) {
      return [(t.faltou.length ? '❌ ' : '✅ ') + t.nome, t.veio.length + ' de ' + t.total,
        t.veio.map(function (c) { return '✅ ' + c; }).concat(t.faltou.map(function (c) { return '❌ ' + c; })).join('   '),
        !t.faltou.length ? 'OK, veio em todos.' : t.veio.length ? 'Não é erro por si só: o Melhor Envio pode não oferecer para esse lugar. Fique de olho se começar a faltar em mais cidades.' : 'Não veio em nenhum. Veja a linha "Transportadoras", acima.'];
    })).setBackgrounds(painel.map(function (t) { const c = NIVEIS_FRETE[t.faltou.length ? 'erro' : 'ok'][1]; return [c, c, c, c]; })).setWrap(true).setVerticalAlignment('top');
  }
  const contagem = painel.map(function (t) { return (t.faltou.length ? '❌ ' : '✅ ') + t.nome + ': ' + t.veio.length + ' de ' + t.total + (t.faltou.length ? ' (não veio em ' + t.faltou.join(', ') + ')' : ''); });
  SpreadsheetApp.getActive().setActiveSheet(aba);
  const ruins = erros.concat(avisos);
  historico_('Testar o frete', erros.length ? 'COM PROBLEMA' : avisos.length ? 'Atenção' : 'OK', (ruins.length ? ruins.map(function (l) { return l.teste + ': ' + l.detalhe; }).join(' | ') : 'planilha, site e 4 pedidos de exemplo') + (contagem.length ? ' | ' + contagem.join('; ') : ''));
  avisar_(resumo + '.\n\n' + (contagem.length ? 'TRANSPORTADORAS (em quantos pedidos cada uma veio)\n' + contagem.join('\n') + '\n\n' : '') + (ruins.length ? ruins.map(function (l) { return '• ' + l.teste + ': ' + l.detalhe + (l.fazer ? '\n   O que fazer: ' + l.fazer : ''); }).join('\n\n')
    : linhas.map(function (l) { return '• ' + l.teste + ': ' + l.detalhe; }).join('\n')) + '\n\nOs detalhes ficaram na aba "' + ABA_FRETE + '".');
}

function conferirFrete_() {
  const linhas = [];
  function anotar(nivel, teste, detalhe, fazer) { linhas.push({ nivel: nivel, teste: teste, detalhe: detalhe, fazer: fazer || '' }); }

  // 1. a planilha, lida do mesmo jeito que o site lê
  let p = null, tempo = 0;
  for (let i = 0; i < 3 && !p; i++) {
    if (i) Utilities.sleep(4000);
    const inicio = Date.now(), r = lerDoSite_(MENSAGENS_URL);
    tempo = Date.now() - inicio;
    if (r.corpo && r.corpo.statusFrete !== undefined) p = r.corpo;
  }
  const ligada = !!p && String(p.statusFrete).trim().toLowerCase() === 'ativo';
  if (!p) anotar('erro', 'Planilha MENSAGENS DO SITE', 'Não respondeu em 3 tentativas. Sem ela o site não calcula o frete.', 'O Google pode estar com problema: espere 10 minutos e teste de novo. Se continuar, chame o Claude.');
  else if (!(p.titulo || p.rodapePC || p.rodapeCelular)) anotar('erro', 'Planilha MENSAGENS DO SITE', 'Respondeu, mas sem os dados da aba Página1.', 'Veja se a aba Página1 existe e se as linhas dela estão lá.');
  else if (tempo > 10000) anotar('aviso', 'Planilha MENSAGENS DO SITE', 'Respondeu, mas demorou ' + seg_(tempo) + '. Com o Google lento assim, algum cliente pode ficar sem o cálculo.', 'Não é erro seu. Espere e teste de novo mais tarde.');
  else anotar('ok', 'Planilha MENSAGENS DO SITE', 'Respondeu em ' + seg_(tempo) + '.');
  if (p) {
    if (ligada) anotar('ok', 'Linha "Frete" na planilha', 'Está em ATIVO.');
    else anotar('aviso', 'Linha "Frete" na planilha', 'Está em DESATIVADO: o cliente não vê o cálculo.', 'Se não foi você que desligou, ponha ATIVO na aba Página1, linha Frete, coluna STATUS.');
    const f = p.fretePesos || {}, faltam = [['60', 'Frete peso 60 ml'], ['100', 'Frete peso 100 ml'], ['caixa', 'Frete peso caixa']].filter(function (x) { return !(Number(String(f[x[0]] || '').replace(',', '.')) > 0); });
    if (faltam.length) anotar('aviso', 'Pesos', 'Vazio ou errado: ' + faltam.map(function (x) { return x[1]; }).join(', ') + '. O site usa um peso padrão e o valor pode sair diferente.', 'Na aba Página1, escreva o peso em kg, por exemplo 0,25.');
    else anotar('ok', 'Pesos', '60 ml: ' + f['60'] + ' kg; 100 ml: ' + f['100'] + ' kg; caixa: ' + f.caixa + ' kg.');
  }

  // 2. o site: o carrinho mostra o cálculo?
  let site = { corpo: null, codigo: 0 };
  for (let i = 0; i < 4; i++) {
    if (i) Utilities.sleep(7000);
    site = lerDoSite_(SITE + '/api/frete/status?teste=' + Date.now());
    if (site.corpo && (site.corpo.ativo === true || !ligada)) break;
  }
  if (site.corpo && site.corpo.ativo === true) {
    const maior = Math.max.apply(null, [0].concat(site.corpo.frascos || []));
    anotar('ok', 'Frete no site', 'Ligado: o cliente consegue calcular até ' + maior + ' frasco(s)' + (maior < 10 ? '; acima disso vai para o WhatsApp.' : '.'));
  } else if (!site.corpo) anotar('erro', 'Frete no site', 'O site não respondeu (' + (site.codigo || site.erro) + ').', 'Use o menu 5 para ver se o site está no ar.');
  else if (ligada) anotar('erro', 'Frete no site', 'A planilha está em ATIVO, mas o site diz que está desligado.', 'Se você ligou agora, espere 1 minuto e teste de novo. Se continuar, o site não está conseguindo ler a planilha: chame o Claude.');
  else anotar('aviso', 'Frete no site', 'Desligado, igual à planilha.', p ? '' : 'Resolva primeiro a planilha, na primeira linha.');

  // 3. quatro pedidos de exemplo, iguais aos do carrinho
  const escolhidos = p && String(p.freteServicos || '').trim() ? String(p.freteServicos).split(/[,;\n]+/).map(function (s) { return s.trim(); }).filter(Boolean) : FRETE_PADRAO;
  const vieram = {}, aMais = {};
  const painel = escolhidos.map(function (s) { return { escrito: s, nome: s, veio: [], faltou: [], total: 0 }; });
  let calculou = 0;
  PEDIDOS_FRETE.forEach(function (x, i) {
    if (i) Utilities.sleep(1000);
    const total = x.f60 + x.f100;
    if (site.corpo && Array.isArray(site.corpo.frascos) && site.corpo.ativo && site.corpo.frascos.indexOf(total) < 0) {
      return anotar('aviso', x.nome, 'Com ' + total + ' frascos o site manda para o WhatsApp, porque falta a caixa dessa quantidade.', 'Se quiser calcular, preencha a linha "Frete caixa até ... frascos" na aba Página1.');
    }
    const caminho = SITE + '/api/frete?cep=' + x.cep + '&f60=' + x.f60 + '&f100=' + x.f100 + '&valor=' + x.valor;
    let r = lerDoSite_(caminho);
    if (r.codigo !== 200 && r.codigo !== 429 && r.codigo !== 400) { Utilities.sleep(4000); r = lerDoSite_(caminho); } // uma falha passageira não é problema
    const opcoes = r.corpo && Array.isArray(r.corpo.opcoes) ? r.corpo.opcoes : [];
    if (r.codigo !== 200 || !opcoes.length) { const m = motivoDoFrete_(r); return anotar(m.nivel, x.nome, m.motivo, m.fazer); }
    calculou++;
    escolhidos.forEach(function (s) { if (opcoes.some(function (o) { return mesmoServico_(s, o); })) vieram[s] = true; });
    const naoVeio = escolhidos.filter(function (s) { return !opcoes.some(function (o) { return mesmoServico_(s, o); }); });
    const extras = opcoes.filter(function (o) { return !escolhidos.some(function (s) { return mesmoServico_(s, o); }); });
    painel.forEach(function (t) {
      const achou = opcoes.filter(function (o) { return mesmoServico_(t.escrito, o); })[0], cidade = x.nome.split(',')[0];
      t.total++;
      (achou ? t.veio : t.faltou).push(cidade);
      if (achou) t.nome = achou.transportadora + ' ' + achou.servico;
    });
    extras.forEach(function (o) { aMais[o.transportadora + ' ' + o.servico] = true; });
    anotar(extras.length ? 'erro' : 'ok', x.nome, 'Vieram ' + (opcoes.length - extras.length) + ' das ' + escolhidos.length + ' que você escolheu' + (extras.length ? ' e MAIS ' + extras.length + ' que não é sua' : '') + ': ' + opcoes.map(function (o) { return o.transportadora + ' ' + o.servico + ' R$ ' + Number(o.preco).toFixed(2).replace('.', ','); }).join('; ') + '.' +
      (naoVeio.length ? ' Não veio: ' + naoVeio.join(', ') + ' (pode não atender esse lugar).' : ''), extras.length ? 'Veja a linha "Transportadoras a mais", no fim.' : '');
  });
  const sumidas = escolhidos.filter(function (s) { return !vieram[s]; });
  if (calculou && sumidas.length) anotar('aviso', 'Transportadoras', 'Não apareceu em nenhum dos exemplos: ' + sumidas.join(', ') + '.', 'Veja na aba Página1, linha "Frete serviços", se o nome está escrito certo, e no painel do Melhor Envio se ela continua habilitada.');
  const intrusas = Object.keys(aMais);
  if (intrusas.length) anotar('erro', 'Transportadoras a mais', 'O cliente está vendo transportadora que você não escolheu: ' + intrusas.join(', ') + '.', 'Veja a linha "Frete serviços" na aba Página1. Se ela mudou agora, espere 1 minuto e teste de novo. Se estiver certa, chame o Claude.');
  if (calculou && !sumidas.length && !intrusas.length) anotar('ok', 'Transportadoras', 'Todas as ' + escolhidos.length + ' que você escolheu apareceram, e nenhuma a mais.');
  linhas.painel = calculou ? painel : [];
  return linhas;
}

/** O motivo, em português simples, do que o site respondeu (os textos de "motivo" vêm de worker/frete.ts). */
function motivoDoFrete_(r) {
  const c = r.corpo || {}, m = String(c.motivo || '');
  function diz(motivo, fazer, nivel) { return { motivo: motivo, fazer: fazer, nivel: nivel || 'erro' }; }
  if (!r.codigo) return diz('O site não respondeu (' + r.erro + ').', 'Use o menu 5 para ver se o site está no ar.');
  if (r.codigo === 429) return diz('Muitas consultas seguidas: o site só deixa 10 a cada 10 minutos.', 'Não é defeito. Espere 10 minutos e teste de novo.', 'aviso');
  if (c.code === 'FRASCOS_INVALIDO') return diz('Falta a caixa para essa quantidade de frascos.', 'Preencha a linha "Frete caixa até ... frascos" na aba Página1 da MENSAGENS DO SITE.', 'aviso');
  if (c.code === 'FRETE_SEM_OPCAO') return diz('O Melhor Envio respondeu, mas nenhuma das suas transportadoras veio para esse CEP.', 'Se foi só nesse lugar, elas podem não atender lá. Se foi em todos, veja a linha "Frete serviços" na aba Página1.');
  if (/chave não encontrada/.test(m)) return diz('A chave do Melhor Envio não está na Cloudflare.', 'Chame o Claude para o passo a passo. Nunca mande a chave por mensagem.');
  if (/\(401\)/.test(m)) return diz('O Melhor Envio recusou a chave: ela venceu ou foi trocada.', 'Gere uma chave nova no Melhor Envio e troque na Cloudflare. Chame o Claude para o passo a passo; nunca mande a chave por mensagem.');
  if (/\(403\)/.test(m)) return diz('O Melhor Envio bloqueou o pedido: a chave está sem permissão de cotação.', 'Veja as permissões da chave no Melhor Envio, ou chame o Claude.');
  if (/\(422\)/.test(m)) return diz('O Melhor Envio não aceitou os dados do pacote ou o CEP.', 'Se foi em todos os exemplos, confira as medidas e os pesos das linhas "Frete" na aba Página1. Se foi só neste, o CEP do exemplo pode ter mudado: chame o Claude.');
  if (/demorou|conexão|Melhor Envio respondeu/.test(m)) return diz('O Melhor Envio está com problema agora: ' + m + '.', 'Não é a sua planilha. Espere alguns minutos e teste de novo.');
  if (/planilha/.test(m)) return diz('O site não conseguiu ler a planilha MENSAGENS DO SITE a tempo.', 'O Google está lento. Espere alguns minutos e teste de novo.');
  return diz('O site respondeu ' + r.codigo + (m || c.error ? ': ' + (m || c.error) : '') + '.', 'Teste de novo em alguns minutos. Se continuar, mande um print ao Claude.');
}

/** "J&T Standard" (planilha) é o mesmo que transportadora "J&T" + serviço "Standard": todas as palavras têm de aparecer. */
function mesmoServico_(escrito, opcao) {
  function palavras(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\bj\s*&\s*t\b/g, 'jet').split(/[^a-z0-9]+/).filter(Boolean); }
  const tem = palavras(opcao.transportadora + ' ' + opcao.servico), quer = palavras(escrito);
  return quer.length > 0 && quer.every(function (w) { return tem.indexOf(w) >= 0; });
}

function lerDoSite_(url) {
  try {
    const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    let corpo = null;
    try { corpo = JSON.parse(r.getContentText()); } catch (e) { /* não era JSON */ }
    return { codigo: r.getResponseCode(), corpo: corpo };
  } catch (e) { return { codigo: 0, corpo: null, erro: String(e.message || e).slice(0, 120) }; }
}

// ---------------------------------------------------------------- 15. onde fica cada coisa (Luciano 25/12)
// "Eu preciso me localizar fácil": um mapa por assunto, com link. Só LÊ o Drive para achar os links; não muda nenhuma outra planilha.
// Mudou aba ou menu de alguma planilha → mudar aqui e no manual (partes 1 e 14).
const ABA_ONDE = 'Onde fica';
const AQUI = 'ADM AB (esta)';
// Assunto, Quero..., Planilha, Aba ou menu
const ONDE_FICA = [
  ['Avaliações', 'Aprovar as estrelas e os comentários dos clientes', 'Avaliacoes', 'Aba Avaliacoes'],
  ['Backup', 'Guardar a versão do site que está boa', AQUI, 'Menu 1'],
  ['Backup', 'Ver as publicações e se já têm backup', AQUI, 'Menu 2 (aba Publicações)'],
  ['Backup', 'Voltar o site para uma versão boa', AQUI, 'Menu 11'],
  ['Backup', 'Copiar a planilha dos perfumes', AQUI, 'Menu 7'],
  ['Backup', 'Copiar as outras planilhas', AQUI, 'Menu 12'],
  ['Banners', 'Pôr ou trocar um banner (números 1 a 10): a imagem', AQUI, 'Menu 9, Banner'],
  ['Banners', 'Mudar o Início e o Fim dos banners 1 a 10', 'MENSAGENS DO SITE', 'Aba Banners'],
  ['Banners', 'Mudar quantos segundos cada banner fica na tela', 'MENSAGENS DO SITE', 'Aba Banners: H1 vale para todos; coluna Segundos, só para aquele'],
  ['Banners', 'Mudar a ordem dos banners', 'MENSAGENS DO SITE', 'Aba Banners, coluna Posição'],
  ['Banners', 'Trocar um banner de vez e apagar o antigo', AQUI, 'Menu 9, Banner: caixinha "Apagar o banner antigo"'],
  ['Banners', 'Ver os banners que tenho, ou tirar um', AQUI, 'Menu 10, filtro banners'],
  ['Carrinhos', 'Ver os carrinhos montados, com CEP e frete', '5 MAIS VISTOS', 'Aba CARRINHOS'],
  ['Consultor (chat)', 'Ligar ou desligar o chat', 'MENSAGENS DO SITE', 'Primeira aba, linha Consultor'],
  ['Consultor (chat)', 'Ver o que os clientes perguntaram', 'Caderno de Perguntas AB', 'Aba Conversas'],
  ['Consultor (chat)', 'Escrever ou mudar uma resposta', 'Caderno de Perguntas AB', 'Aba Caderno'],
  ['Consultor (chat)', 'Aprovar nota nova de perfume', 'Avaliacoes', 'Aba Notas'],
  ['Consultor (chat)', 'Trocar a inteligência artificial', AQUI, 'Menu 14 (aba IA)'],
  ['Cor do site', 'Mudar a cor do site', 'MENSAGENS DO SITE', 'Aba Temas, célula B3'],
  ['Enquete', 'Escrever a pergunta e ligar', 'Enquete', 'Aba Enquete'],
  ['Enquete', 'Ver as respostas', 'Enquete', 'Aba Votos'],
  ['Fidelidade', 'Ligar, desligar ou mudar a data de início', 'Fidelidade AB', 'Aba Config'],
  ['Fidelidade', 'Ver quem participa e quantos perfumes tem', 'Fidelidade AB', 'Aba Saldos'],
  ['Fidelidade', 'Ver quem ganhou e até quando pode retirar', 'Fidelidade AB', 'Aba Brindes'],
  ['Fidelidade', 'Ver ou mudar o que o cliente recebe no WhatsApp', 'Fidelidade AB', 'Aba Texto da mensagem'],
  ['Fidelidade', 'Mandar as boas-vindas de novo para alguém (apague só a linha da pessoa)', 'Fidelidade AB', 'Aba Mensagens'],
  ['Fidelidade', 'Ver erros de digitação do Excel', 'Fidelidade AB', 'Aba Avisos'],
  ['Fidelidade', 'Ver a cópia das vendas (só para ler)', 'Fidelidade AB', 'Aba Vendas'],
  ['Fidelidade', 'Ver os brindes ganhos e retirados (só para ler)', 'Fidelidade AB', 'Aba Histórico'],
  ['Fotos de perfume', 'Pôr ou trocar a foto', AQUI, 'Menu 9, Foto de perfume'],
  ['Fotos de perfume', 'Ver, procurar ou tirar uma foto', AQUI, 'Menu 10'],
  ['Frete', 'Ligar, desligar, mudar peso, caixa ou transportadora', 'MENSAGENS DO SITE', 'Primeira aba, linhas Frete'],
  ['Frete', 'Testar se está calculando e ver o motivo se não estiver', AQUI, 'Menu 17 (aba Teste do frete)'],
  ['GitHub e Cloudflare', 'Ver se está perto de algum limite', AQUI, 'Menu 18 (aba Limites)'],
  ['GitHub e Cloudflare', 'Limpar as cópias antigas que não servem mais', AQUI, 'Menu 19 (aba Cópias limpas)'],
  ['Letreiro e rodapé', 'Mudar o letreiro, o rodapé ou o título', 'MENSAGENS DO SITE', 'Primeira aba'],
  ['Manual', 'Baixar o manual', AQUI, 'Menu 8'],
  ['Perfumes', 'Pôr perfume novo, mudar preço ou notas, marcar em falta', 'PEFUMES', 'Aba dos perfumes'],
  ['Perfumes', 'Colocar as caixas seletoras (gênero, disponibilidade, sim ou não)', AQUI, 'Menu 16'],
  ['Perfumes', 'Trocar todas as fotos pelo frasco AB e esconder os nomes (plano B)', AQUI, 'Menu 20'],
  ['Perfumes', 'Ver o que falta ou está errado', AQUI, 'Menu 13 (aba Conferir perfumes)'],
  ['Site', 'Conferir se está no ar', AQUI, 'Menu 5'],
  ['Site', 'Testar com 50 clientes ao mesmo tempo', AQUI, 'Menus 3 e 4 (aba Testes de carga)'],
  ['Site', 'Ver tudo o que os menus já fizeram', AQUI, 'Aba Histórico'],
  ['Site', 'Abrir o site, o GitHub ou a Cloudflare', AQUI, 'Aba Início, Atalhos'],
  ['Tarefas', 'Ver o que falta fazer', AQUI, 'Menu 6 (aba Tarefas; atualiza sozinha)'],
  ['Temas', 'Mudar as datas, a frase ou os enfeites (Natal, Páscoa...)', 'MENSAGENS DO SITE', 'Aba Temas'],
  ['Temas', 'Mandar as imagens do Tema livre', AQUI, 'Menu 9, Tema livre'],
  ['Temas', 'Ver o tamanho das imagens do Tema livre', 'MENSAGENS DO SITE', 'Aba Medidas do Tema livre'],
  ['Textos', 'Mudar Como comprar, Entrega, Dúvidas, Sobre loja', 'MENSAGENS DO SITE', 'Aba Informações'],
  ['Textos', 'Criar um tópico novo nas Informações, ou esconder um', 'MENSAGENS DO SITE', 'Aba Informações, coluna Situação'],
  ['Textos', 'Mandar a imagem de um tópico extra', AQUI, 'Menu 9, Imagem de tópico extra'],
  ['Velas', 'Mandar ou trocar a foto de uma vela', AQUI, 'Menu 9, Foto de vela'],
  ['Visitas', 'Ver o total de visitas e cliques', '5 MAIS VISTOS', 'Aba RESUMO'],
  ['Visitas', 'Ver as fotos mais abertas (só para ler)', '5 MAIS VISTOS', 'Aba cliques'],
  ['Visitas', 'Ver cada visita (só para ler)', '5 MAIS VISTOS', 'Aba VISITAS'],
  ['Visitas', 'Ligar ou desligar a contagem', '5 MAIS VISTOS', 'Aba CHAVE'],
  ['WhatsApp', 'Mudar o número que recebe os pedidos', 'MENSAGENS DO SITE', 'Aba Informações, B2 e B3'],
];

function ondeFica() {
  const links = {}, faltou = [];
  ONDE_FICA.forEach(function (l) {
    const nome = l[2];
    if (nome === AQUI || nome in links) return;
    try { links[nome] = 'https://docs.google.com/spreadsheets/d/' + (nome === 'PEFUMES' ? PEFUMES_ID : acharPlanilha_(nome).getId()) + '/edit'; }
    catch (e) { links[nome] = ''; faltou.push(nome); }
  });
  const ss = SpreadsheetApp.getActive(), nova = !ss.getSheetByName(ABA_ONDE), aba = aba_(ABA_ONDE);
  if (aba.getFilter()) aba.getFilter().remove();
  aba.clear();
  aba.getRange(1, 1, 1, 4).setValues([['Assunto', 'Quero...', 'Planilha (clique para abrir)', 'Aba ou menu']]).setFontWeight('bold').setBackground(BEGE);
  aba.getRange(2, 1, ONDE_FICA.length, 4).setValues(ONDE_FICA).setWrap(true).setVerticalAlignment('middle');
  let cor = false;
  ONDE_FICA.forEach(function (l, i) {
    if (i && l[0] !== ONDE_FICA[i - 1][0]) cor = !cor; // um assunto claro, o seguinte branco
    if (cor) aba.getRange(i + 2, 1, 1, 4).setBackground('#faf7f0');
    if (links[l[2]]) aba.getRange(i + 2, 3).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(l[2]).setLinkUrl(links[l[2]]).build());
  });
  aba.getRange(2, 1, ONDE_FICA.length, 1).setFontWeight('bold');
  aba.setFrozenRows(1);
  [170, 470, 230, 290].forEach(function (w, i) { aba.setColumnWidth(i + 1, w); });
  aba.getRange(1, 1, ONDE_FICA.length + 1, 4).createFilter();
  ss.setActiveSheet(aba);
  if (nova) ss.moveActiveSheet(2);
  avisar_('Pronto. Procure com Ctrl+F (por exemplo: banner), ou use o filtro no título "Assunto".' +
    (faltou.length ? '\n\nSem link: ' + faltou.join(', ') + '. Cole o link dela na aba Início, coluna B, e use o menu 15 de novo.' : ''));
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
  'Teste do frete': [290, 110, 470, 430],
  'Limites': [270, 150, 170, 170, 420, 420],
  'Cópias limpas': [130, 420, 330],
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
