/**
 * PAINEL AB (Luciano, 30/12/2026): "uma visão geral... se tem alguma coisa acontecendo, eu já vou direto na planilha".
 * Arquivo SEPARADO, chamado "painel", dentro do Apps Script da planilha ADM AB (ao lado do código que já está lá, que não muda).
 * Uma página só do Luciano, com o resumo das 9 planilhas. SÓ LÊ, com três exceções pedidas por ele: a lista de tarefas
 * (painelTarefa: dar baixa e anotar), a chave do plano B (painelPlanoB, 01/01/2027) e o backup de segurança (painelBackup, 01/01/2027).
 *
 * Para ligar (1ª vez): Implantar → Nova implantação → App da Web → Executar como: Eu → Quem pode acessar: SOMENTE EU.
 * Mudou este código: Implantar → Gerenciar implantações → lápis → Nova versão (o endereço continua o mesmo).
 *
 * Usa do código da ADM AB: acharPlanilha_, abaPefumes_, chaveDoNome_, lerDoSite_, gh_, publicacao_, lerTarefas_, gravarMudancas_, sincronizarTarefas_,
 * planoBGravado_, gravarPlanoB_ (menu 20), marcaSemMudanca_, criarBackup_ (menu 1) e os endereços.
 */
const PAINEL_PLANILHAS = [
  { id: 'pef', assunto: 'Perfumes', nome: 'PEFUMES' },
  { id: 'msg', assunto: 'Site: frete, banners e temas', nome: 'MENSAGENS DO SITE' },
  { id: 'cad', assunto: 'Perguntas dos clientes', nome: 'Caderno de Perguntas AB' },
  { id: 'vis', assunto: 'Visitas e carrinhos', nome: '5 MAIS VISTOS' },
  { id: 'ava', assunto: 'Avaliações e notas novas', nome: 'Avaliacoes' },
  { id: 'fid', assunto: 'Fidelidade', nome: 'Fidelidade AB' },
  { id: 'enq', assunto: 'Enquete', nome: 'Enquete' },
  { id: 'vel', assunto: 'Velas', nome: 'VELAS' },
  { id: 'adm', assunto: 'Segurança', nome: 'ADM AB' },
];
const PAINEL_DIAS_PERGUNTAS = 3;   // pergunta que o consultor não soube: fica em "Precisa de você" por 3 dias (ou até ir para o Caderno)
const PAINEL_MAXIMO_LINHAS = 4000; // as abas que crescem têm o mais novo em cima: não precisa ler tudo
const PAINEL_MAXIMO_VISITAS = 100000; // só a aba VISITAS é lida toda, para dar o total desde o começo
const PAINEL_ULTIMAS = 5;        // quantas perguntas, carrinhos e clientes aparecem por extenso
const PAINEL_VENCE_EM = 35;      // vencimento a 35 dias ou menos fica em "Precisa de você" (o mesmo começo dos e-mails do Vigia)
// IA que o Google já marcou para tirar (a data mais cedo). Igual à lista IA_PODE_SAIR do Vigia do Consultor.
const PAINEL_IA_PODE_SAIR = { 'gemini-3.1-flash-lite': '2027-05-07' };
const PAINEL_GUARDA = 21600;       // a última leitura fica guardada 6 horas, para o painel abrir já preenchido

/** Só a conta dona abre. Mesmo que a implantação seja feita errada ("qualquer pessoa"), quem não é o Luciano só vê uma frase. */
function painelEhDono_() {
  const quem = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return !!quem && quem === String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
}

function doGet() {
  if (!painelEhDono_()) return ContentService.createTextOutput('Este painel só abre com a conta Google da Artesanal Blumenau.');
  const dados = JSON.stringify({ planilhas: PAINEL_PLANILHAS, guardado: painelGuardado_() }).replace(/</g, '\\u003c');
  return HtmlService.createHtmlOutput(PAINEL_TELA.replace('/*DADOS*/', function () { return dados; }))
    .setTitle('Painel AB').setFaviconUrl(SITE + '/site/imagens/icone-ab-180.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Uma planilha de cada vez: a página pede as 9 juntas, e o erro de uma não atrapalha as outras. */
function painelLer(id) {
  if (!painelEhDono_()) throw new Error('Este painel só abre com a conta Google da Artesanal Blumenau.');
  const ler = { pef: painelPefumes_, msg: painelMensagens_, cad: painelCaderno_, vis: painelVistos_, ava: painelAvaliacoes_, fid: painelFidelidade_, enq: painelEnquete_, vel: painelVelas_, adm: painelAdm_ }[id];
  if (!ler) throw new Error('Planilha desconhecida.');
  const r = ler(new Date());
  r.id = id;
  r.t = Date.now();
  r.quando = Utilities.formatDate(new Date(), FUSO, 'dd/MM HH:mm');
  r.avisos = r.avisos || [];
  r.olhar = r.avisos.length > 0 || r.linhas.some(function (l) { return l.olhar; });
  try { CacheService.getScriptCache().put('painel-' + id, JSON.stringify(r), PAINEL_GUARDA); } catch (e) { /* sem guardar: só abre vazio da próxima vez */ }
  return r;
}

function painelGuardado_() {
  const saida = {};
  try {
    const g = CacheService.getScriptCache().getAll(PAINEL_PLANILHAS.map(function (p) { return 'painel-' + p.id; }));
    PAINEL_PLANILHAS.forEach(function (p) { if (g['painel-' + p.id]) saida[p.id] = JSON.parse(g['painel-' + p.id]); });
  } catch (e) { /* começa vazio */ }
  return saida;
}

// ---------------------------------------------------------------- o que o painel grava: a lista de tarefas, a chave do plano B e o backup de segurança
/** Luciano 31/12: "dar baixa automático sem eu ter que abrir a planilha". Só mexe em tarefas.json (não publica o site); dá para voltar pela aba Tarefas. */
function painelTarefa(acao, valor) {
  if (!painelEhDono_()) throw new Error('Este painel só abre com a conta Google da Artesanal Blumenau.');
  if (acao !== 'resolver' && acao !== 'anotar') throw new Error('Ação desconhecida.');
  const texto = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
  if (acao === 'anotar' && texto.length < 3) throw new Error('Escreva a tarefa antes de guardar.');
  if (acao === 'anotar' && texto.length > 600) throw new Error('Ficou comprido demais. Divida em duas tarefas.');
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw new Error('Ainda estou gravando a anterior. Tente de novo em alguns segundos.');
  try {
    const hoje = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy');
    let resposta = '';
    gravarMudancas_(function (originais) {
      const dados = JSON.parse(JSON.stringify(originais)), mudancas = [];
      if (acao === 'resolver') {
        const t = dados.tarefas.filter(function (x) { return String(x.n) === texto; })[0];
        if (!t) throw new Error('Não achei essa tarefa. Toque em Atualizar.');
        if (t.situacao === 'falta') { t.situacao = 'feito'; t.data = hoje; mudancas.push('Nº ' + t.n + ' → Feito, pelo painel'); }
        resposta = 'Tarefa ' + t.n + ' resolvida.';
      } else {
        const igual = dados.tarefas.filter(function (x) { return x.tarefa === texto && x.situacao === 'falta'; })[0];
        const n = igual ? igual.n : 1 + dados.tarefas.reduce(function (m, x) { return Math.max(m, Number(x.n) || 0); }, 0);
        if (!igual) { dados.tarefas.push({ n: n, tarefa: texto, quem: 'Luciano', quando: '', situacao: 'falta', data: '' }); mudancas.push('nova Nº ' + n + ', pelo painel: ' + texto.slice(0, 60)); }
        resposta = 'Guardada: tarefa ' + n + '.';
      }
      return { dados: dados, mudancas: mudancas };
    });
    try { sincronizarTarefas_(true); } catch (e) { /* já está gravada; a aba se acerta quando ele abrir a planilha */ }
    return resposta;
  } finally { trava.releaseLock(); }
}

/** Luciano 01/01/2027: a chave do plano B também no painel, em Segurança. É a mesma do menu 20. MUDA O SITE para todos; a tela pergunta Sim ou Não antes. */
function painelPlanoB(ligar) {
  if (!painelEhDono_()) throw new Error('Este painel só abre com a conta Google da Artesanal Blumenau.');
  if (ligar !== true && ligar !== false) throw new Error('Ação desconhecida.');
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw new Error('Ainda estou gravando a anterior. Tente de novo em alguns segundos.');
  try {
    const antes = planoBGravado_();
    if (antes.ligado === ligar) return 'O plano B já estava ' + (ligar ? 'LIGADO' : 'DESLIGADO') + '. Nada mudou.';
    gravarPlanoB_(ligar, antes.sha);
    return ligar ? 'Plano B LIGADO. Em uns 5 minutos o site mostra o frasco AB e o código.' : 'Plano B DESLIGADO. Em uns 5 minutos voltam as fotos e os nomes.';
  } finally { trava.releaseLock(); }
}

/**
 * Luciano 01/01/2027: "botar um botãozinho ali, já clica, ele já faz". O mesmo backup do menu 1, com as mesmas travas: só da versão que está
 * mesmo no ar, e só da que ele viu na tela (sha). Nenhum arquivo muda. Sem conseguir conferir o que está no ar, manda usar o menu 1.
 */
function painelBackup(sha) {
  if (!painelEhDono_()) throw new Error('Este painel só abre com a conta Google da Artesanal Blumenau.');
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw new Error('Ainda estou gravando a anterior. Tente de novo em alguns segundos.');
  try {
    const topo = gh_('GET', '/commits/' + BRANCH_SITE, null, true);
    if (/^BACKUP DE SEGURANCA OK/.test(String(topo.commit.message))) return 'A versão que está no ar já tem backup. Não precisa fazer outro.';
    if (!sha || topo.sha !== sha) throw new Error('O site mudou depois que o painel leu. O backup NÃO foi feito. Toque em Atualizar e confira.');
    const s = publicacao_(topo).situacao;
    if (s === 'publicando') throw new Error('A última mudança ainda está entrando no site. O backup NÃO foi feito. Tente daqui a 5 minutos.');
    if (s === 'parada') throw new Error('A última mudança não entrou no site. O backup NÃO foi feito. Use o menu 5 da ADM AB.');
    if (s !== 'em-dia') throw new Error('Não consegui conferir qual versão está no ar. O backup NÃO foi feito. Tente de novo ou use o menu 1 da ADM AB.');
    const agora = new Date(), nome = 'backup-seguranca-ok-' + Utilities.formatDate(agora, FUSO, 'yyyyMMdd-HHmm');
    const novo = marcaSemMudanca_(BRANCH_SITE, 'BACKUP DE SEGURANCA OK - ' + Utilities.formatDate(agora, FUSO, "dd/MM/yyyy HH'h'mm") + ' - versao conferida pelo Luciano');
    try { criarBackup_(nome, novo); } catch (e) { throw new Error('O backup ficou pela metade: a marca foi feita, mas a cópia não. Chame o Claude para conferir.'); }
    return 'Backup de segurança feito: ' + Utilities.formatDate(agora, FUSO, "dd/MM 'às' HH:mm") + '.';
  } finally { trava.releaseLock(); }
}

// ---------------------------------------------------------------- ajudantes
/** Abre a planilha para LER e devolve como achar o link de cada aba. */
function painelAbrir_(nome) {
  let arquivo;
  try { arquivo = acharPlanilha_(nome); }
  catch (e) { throw new Error('Não achei a planilha ' + nome + ' no Drive, ou existe mais de uma com esse nome.'); }
  return painelDe_(SpreadsheetApp.openById(arquivo.getId()));
}
function painelDe_(ss) {
  const url = 'https://docs.google.com/spreadsheets/d/' + ss.getId() + '/edit';
  return {
    url: url,
    aba: function (nome) { return ss.getSheetByName(nome); },
    link: function (nome) { const a = ss.getSheetByName(nome); return a ? url + '#gid=' + a.getSheetId() : url; },
  };
}
/** o = o que é, v = como está, onde = aba, link = abre direto na aba, olhar = fica marcado. */
function painelLinha_(o, v, onde, link, olhar) { return { o: o, v: String(v), onde: onde, link: link || '', olhar: !!olhar }; }
function painelAviso_(n, um, varios) { return { n: n, texto: n === 1 ? um : varios }; }
function painelConta_(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
function painelDados_(aba, primeira, colunas, maximo) {
  const n = aba ? Math.min(aba.getLastRow() - primeira + 1, maximo || PAINEL_MAXIMO_LINHAS) : 0;
  return n > 0 ? aba.getRange(primeira, 1, n, colunas).getValues() : [];
}
/** Data da célula (ou texto dd/mm/aaaa, com ou sem hora) → Date; o que não é data → null. */
function painelData_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? null : v;
  const m = String(v == null ? '' : v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/);
  // Hora de Brasília (UTC-3) sempre, seja qual for o fuso do projeto do Apps Script: senão a data escrita pode andar um dia
  return m ? new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0) + 3, Number(m[5] || 0))) : null;
}
function painelDia_(d) { return Utilities.formatDate(d, FUSO, 'yyyyMMdd'); }
function painelDiaMes_(d) { return Utilities.formatDate(d, FUSO, 'dd/MM'); }
function painelHaDias_(d, agora) { return (agora.getTime() - d.getTime()) / 86400000; }
function painelLigado_(v) { return /^ativ[oa](do|da)?$/.test(chaveDoNome_(v)); }
function painelCurto_(t, n) { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

/** Os primeiros nomes de uma lista: "A, B, C e mais 4". */
function painelNomes_(lista, maximo) {
  const l = lista.map(function (x) { return painelCurto_(x, 40); }), m = maximo || 8;
  return l.slice(0, m).join(', ') + (l.length > m ? ' e mais ' + (l.length - m) : '');
}
/** 1234 → "1.234" */
function painelMil_(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function painelPorcento_(parte, todo) { return todo ? Math.round(parte * 100 / todo) + '%' : '0%'; }
/** WhatsApp só com números, sem o 55, para juntar as abas da Fidelidade. */
function painelNumero_(v) { const d = String(v == null ? '' : v).replace(/\D/g, ''); return d.length > 11 && d.indexOf('55') === 0 ? d.slice(2) : d; }

// ---------------------------------------------------------------- as 9 planilhas
// Cada uma devolve: resumo (1ª linha do cartão), mais (2ª linha do cartão), avisos e linhas (dentro).
// Luciano 31/12: "dentro de cada categoria um resumo, que aí eu não preciso ficar abrindo planilha".
function painelPefumes_() {
  const aba = abaPefumes_();
  if (!aba) throw new Error('Não achei a aba dos perfumes.');
  const linhas = aba.getDataRange().getDisplayValues(), titulos = (linhas[0] || []).map(chaveDoNome_);
  const col = function (t) { return titulos.findIndex(function (x) { return x.indexOf(t) === 0; }); };
  const c = col('codigo'), d = col('disponibilidade'), v = col('visivel'), n = col('novidade'), g = col('genero'), nm = col('inspiracao');
  if (c < 0) throw new Error('Não achei a coluna Código.');
  const le = function (l, i) { return i < 0 ? '' : chaveDoNome_(l[i]); };
  const todos = linhas.slice(1).filter(function (l) { return String(l[c]).trim(); });
  const noSite = todos.filter(function (l) { return !/^(nao|n|false|0|ocult[oa]|naovisivel|invisivel)$/.test(le(l, v)); });
  const nomes = function (lista) { return lista.map(function (l) { return String((nm >= 0 && l[nm]) || l[c]).trim(); }); };
  const quais = function (padrao) { return noSite.filter(function (l) { return padrao.test(le(l, d)); }); };
  const lFalta = quais(/falta|esgotad|indisponivel|^nao$/), lTestes = quais(/teste/), lBreve = quais(/breve|producao/);
  const lNovos = noSite.filter(function (l) { return /^(sim|s|true|1)$/.test(le(l, n)); }), lFora = todos.filter(function (l) { return noSite.indexOf(l) < 0; });
  const falta = lFalta.length, testes = lTestes.length, breve = lBreve.length, novidades = lNovos.length;
  const genero = function (padrao) { return noSite.filter(function (l) { return padrao.test(le(l, g)); }).length; };
  const onde = function (lista, coluna) { return lista.length ? painelNomes_(nomes(lista)) : coluna; };
  const ver = Number(PropertiesService.getScriptProperties().getProperty('PERFUMES_AVISO')) || 0;
  const url = 'https://docs.google.com/spreadsheets/d/' + PEFUMES_ID + '/edit', link = url + '#gid=' + PEFUMES_ABA;
  return {
    url: link,
    resumo: noSite.length + ' no site' + (falta ? ', ' + falta + ' em falta' : '') + (testes ? ', ' + testes + ' em testes' : ''),
    mais: painelConta_(novidades, 'novidade', 'novidades') + ', ' + painelConta_(lFora.length, 'escondido', 'escondidos'),
    avisos: noSite.length ? [] : [{ n: '!', texto: 'a PEFUMES veio sem nenhum perfume' }],
    linhas: [
      painelLinha_('No site', noSite.length, g < 0 ? 'Aba dos perfumes' : genero(/^fem/) + ' femininos, ' + genero(/^masc/) + ' masculinos, ' + genero(/^uni/) + ' unissex', link),
      painelLinha_('Em falta', falta || 'Nenhum', onde(lFalta, 'Coluna Disponibilidade'), link),
      painelLinha_('Em testes', testes || 'Nenhum', onde(lTestes, 'Coluna Disponibilidade'), link),
      painelLinha_('Em breve ou em produção', breve || 'Nenhum', onde(lBreve, 'Coluna Disponibilidade'), link),
      painelLinha_('Novidades', novidades || 'Nenhuma', onde(lNovos, 'Coluna Novidade'), link),
      painelLinha_('Escondidos', lFora.length || 'Nenhum', onde(lFora, 'Coluna Visível'), link),
      painelLinha_('Para conferir', ver ? painelConta_(ver, 'coisa', 'coisas') : 'Nada', 'ADM AB, menu 13', '', ver > 0),
    ],
  };
}

function painelMensagens_(agora) {
  const r = lerDoSite_(MENSAGENS_URL), d = r.corpo;
  if (r.codigo !== 200 || !d) throw new Error('A planilha não respondeu agora. Tente de novo em 1 minuto.');
  const p = painelAbrir_('MENSAGENS DO SITE'), hoje = painelDia_(agora);
  const dia = function (t) { const x = painelData_(t); return x ? painelDia_(x) : ''; };
  const curta = function (t) { return String(t).slice(0, 5); };
  const consultor = !d.statusConsultor || painelLigado_(d.statusConsultor), frete = painelLigado_(d.statusFrete);
  const noAr = frete ? lerDoSite_(SITE + '/api/frete/status').corpo : null, freteFora = !!noAr && noAr.ativo === false;

  // Tema: a mesma regra do site (ATIVO e dentro das datas; dois juntos = o que começou mais perto de hoje).
  const controle = String(d.temaControle || ''), manual = controle && !/^automatico$/.test(chaveDoNome_(controle));
  const ativos = (d.temas || []).filter(function (t) { return painelLigado_(t.situacao) && dia(t.inicio) && dia(t.fim); })
    .sort(function (a, b) { return dia(b.inicio) > dia(a.inicio) ? 1 : -1; });
  const tema = ativos.filter(function (t) { return dia(t.inicio) <= hoje && hoje <= dia(t.fim); })[0];
  const depois = ativos.filter(function (t) { return dia(t.inicio) > hoje; }).pop();
  const nomeTema = manual ? (/^desl|^desat/.test(chaveDoNome_(controle)) ? 'Desligado' : controle) : tema ? tema.tema : 'Nenhum';

  // Banners: o número está no ar com o de sempre (1 a 5) ou com o novo, dentro das datas dele.
  const lista = lerDoSite_(SITE + '/site/banners/lista.json').corpo || {}, novos = lista.temporarios || {}, normais = lista.normais || {};
  const banners = (d.banners || []).map(function (b) {
    const i = dia(b.inicio), f = dia(b.fim), ligado = painelLigado_(b.situacao), comData = !!(i && f), dentro = comData && i <= hoje && hoje <= f;
    const deSempre = b.lugar <= 5 || !!normais[b.lugar], some = ligado && comData && !dentro && /^naoaparece$/.test(chaveDoNome_(b.fora));
    return { lugar: b.lugar, inicio: b.inicio, i: i, novo: !!novos[b.lugar], futuro: ligado && comData && i > hoje,
      noAr: (ligado && !!novos[b.lugar] && (dentro || (!b.inicio && !b.fim))) || (deSempre && !some) };
  });
  const quantos = banners.filter(function (b) { return b.noAr; }).length;
  const futuros = banners.filter(function (b) { return b.futuro; }).sort(function (a, b) { return a.i > b.i ? 1 : -1; });
  const limite = painelDia_(new Date(agora.getTime() + 7 * 86400000));
  const semImagem = lista.temporarios ? futuros.filter(function (b) { return !b.novo && b.i <= limite; }) : [];
  const zap = String((d.informacoes && d.informacoes.whatsapp) || '').replace(/^55(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3');

  const avisos = [];
  if (!consultor) avisos.push({ n: '!', texto: 'o consultor (chat) está desligado' });
  if (!frete) avisos.push({ n: '!', texto: 'o frete está desligado' });
  if (freteFora) avisos.push({ n: '!', texto: 'o frete está ligado na planilha, mas o site não está calculando' });
  semImagem.forEach(function (b) { avisos.push({ n: '!', texto: 'o banner ' + b.lugar + ' entra em ' + curta(b.inicio) + ' e está sem imagem' }); });
  return {
    url: p.url,
    resumo: (consultor === frete ? (frete ? 'Frete e consultor ligados' : 'Frete e consultor desligados') : 'Frete ' + (frete ? 'ligado' : 'desligado') + ', consultor ' + (consultor ? 'ligado' : 'desligado')) +
      (nomeTema === 'Nenhum' || nomeTema === 'Desligado' ? ', sem tema' : ', tema ' + nomeTema),
    mais: painelConta_(quantos, 'banner no ar', 'banners no ar') + (futuros.length ? ', próximo em ' + curta(futuros[0].inicio) : ''),
    avisos: avisos,
    linhas: [
      painelLinha_('Consultor (chat)', consultor ? 'Ligado' : 'Desligado', 'Página1', p.link('Página1'), !consultor),
      painelLinha_('Frete', frete ? (freteFora ? 'Ligado, mas não calcula' : 'Ligado') : 'Desligado', 'Página1', p.link('Página1'), !frete || freteFora),
      painelLinha_('Letreiro', painelLigado_(d.statusLetreiro) || painelLigado_(d.statusLetreiroMobile) ? 'Ligado' : 'Desligado', 'Página1', p.link('Página1')),
      painelLinha_('Tema de hoje', nomeTema + (!manual && tema ? ', até ' + curta(tema.fim) : ''), 'Aba Temas', p.link('Temas')),
      painelLinha_('Próximo tema', depois ? depois.tema + ', em ' + curta(depois.inicio) : 'Nenhum ativo', 'Aba Temas', p.link('Temas')),
      painelLinha_('Cor do site sem tema', d.corDoSite || 'Preto', 'Aba Temas, B3', p.link('Temas')),
      painelLinha_('Banners no ar', quantos, quantos ? 'Números ' + banners.filter(function (b) { return b.noAr; }).map(function (b) { return b.lugar; }).join(', ') : 'Aba Banners', p.link('Banners')),
      painelLinha_('Próximo banner', futuros.length ? 'Nº ' + futuros[0].lugar + ', em ' + curta(futuros[0].inicio) : 'Nenhum', 'Aba Banners', p.link('Banners'), semImagem.length > 0),
      painelLinha_('WhatsApp dos pedidos', zap || 'O de sempre', 'Aba Informações, B2', p.link('Informações')),
    ],
  };
}

function painelCaderno_(agora) {
  const p = painelAbrir_('Caderno de Perguntas AB'), hoje = painelDia_(agora), conversas = p.aba('Conversas');
  const linhas = painelDados_(conversas, 3, 8).map(function (l) {
    return { data: painelData_(l[0]), conversa: String(l[1]), pergunta: String(l[2]), resposta: String(l[3]), quem: String(l[5]), naoSoube: /^nao soube/i.test(String(l[5]).normalize('NFD').replace(/[\u0300-\u036f]/g, '')), erro: /^erro/i.test(String(l[5])), resolvida: l[6] === true || !!String(l[7]).trim() };
  }).filter(function (l) { return l.data; });
  const deHoje = linhas.filter(function (l) { return painelDia_(l.data) === hoje; });
  const semana = linhas.filter(function (l) { return painelHaDias_(l.data, agora) <= 7; });
  const naoSoube = linhas.filter(function (l) { return l.naoSoube && !l.resolvida && painelHaDias_(l.data, agora) <= PAINEL_DIAS_PERGUNTAS; });
  const erros = deHoje.filter(function (l) { return l.erro; }).length;
  const status = painelDados_(p.aba('Caderno'), 2, 8).map(function (l) { return chaveDoNome_(l[7]); });
  const novas = status.filter(function (s) { return s === 'novo'; }).length, aprovadas = status.filter(function (s) { return s === 'aprovado'; }).length;
  const guarda = conversas ? painelLigado_(conversas.getRange('B1').getDisplayValue()) : false;
  const pessoas = Object.keys(semana.reduce(function (m, l) { m[l.conversa] = true; return m; }, {})).length;
  // Quem respondeu, juntando os detalhes entre parênteses: "IA (Gemini 3.1)" e "IA (Gemini 3.5)" = IA
  const por = {};
  semana.forEach(function (l) { const q = l.quem.replace(/\s*\(.*$/, '').trim() || 'Sem registro'; por[q] = (por[q] || 0) + 1; });
  const quem = Object.keys(por).sort(function (a, b) { return por[b] - por[a]; }).map(function (q) { return q + ' ' + por[q]; }).join(', ');
  const avisos = [];
  if (naoSoube.length) avisos.push(painelAviso_(naoSoube.length, 'pergunta que o consultor não soube', 'perguntas que o consultor não soube'));
  if (novas) avisos.push(painelAviso_(novas, 'pergunta no Caderno esperando a sua resposta', 'perguntas no Caderno esperando a sua resposta'));
  if (!guarda) avisos.push({ n: '!', texto: 'as conversas do chat não estão sendo guardadas' });
  return {
    url: p.url,
    resumo: deHoje.length ? painelConta_(deHoje.length, 'pergunta hoje', 'perguntas hoje') : semana.length ? 'Nenhuma hoje, ' + semana.length + ' em 7 dias' : 'Nenhuma pergunta em 7 dias',
    mais: linhas.length ? 'Última em ' + painelDiaMes_(linhas[0].data) + ': “' + painelCurto_(linhas[0].pergunta, 45) + '”' : '',
    avisos: avisos,
    linhas: [
      painelLinha_('Perguntas hoje', deHoje.length || 'Nenhuma', 'Aba Conversas', p.link('Conversas')),
      painelLinha_('Em 7 dias', semana.length ? semana.length + ' (' + painelConta_(pessoas, 'conversa', 'conversas') + ')' : 'Nenhuma', quem ? 'Quem respondeu: ' + quem : 'Aba Conversas', p.link('Conversas')),
      painelLinha_('Não soube responder', naoSoube.length || 'Nenhuma', 'Aba Conversas, últimos ' + PAINEL_DIAS_PERGUNTAS + ' dias', p.link('Conversas'), naoSoube.length > 0),
    ].concat(naoSoube.slice(0, 5).map(function (l) { return painelLinha_('“' + painelCurto_(l.pergunta, 90) + '”', painelDiaMes_(l.data), 'Não soube', p.link('Conversas')); }), [
      painelLinha_('Esperando a sua resposta', novas || 'Nenhuma', 'Aba Caderno, Status NOVO', p.link('Caderno'), novas > 0),
      painelLinha_('Respostas aprovadas', aprovadas, 'Aba Caderno', p.link('Caderno')),
      painelLinha_('Erros do chat hoje', erros || 'Nenhum', 'Aba Conversas', p.link('Conversas')),
      painelLinha_('Últimas perguntas', linhas.length ? 'As ' + Math.min(PAINEL_ULTIMAS, linhas.length) + ' mais novas' : 'Nenhuma', 'Com o que o consultor respondeu', p.link('Conversas')),
    ], linhas.slice(0, PAINEL_ULTIMAS).map(function (l) { return painelLinha_('“' + painelCurto_(l.pergunta, 120) + '”', painelDiaMes_(l.data), painelCurto_(l.resposta, 160) || 'Sem resposta guardada', p.link('Conversas')); })),
  };
}

function painelVistos_(agora) {
  const p = painelAbrir_('5 MAIS VISTOS'), hoje = painelDia_(agora);
  const eventos = painelDados_(p.aba('VISITAS'), 2, 4, PAINEL_MAXIMO_VISITAS).map(function (l) { return { data: painelData_(l[0]), tipo: chaveDoNome_(l[1]), categoria: String(l[2]).trim(), onde: chaveDoNome_(l[3]) }; }).filter(function (l) { return l.data; });
  const visitas = eventos.filter(function (l) { return l.tipo === 'visita'; });
  const semana = visitas.filter(function (l) { return painelHaDias_(l.data, agora) <= 7; }), listaHoje = visitas.filter(function (l) { return painelDia_(l.data) === hoje; }), deHoje = listaHoje.length;
  const primeira = visitas.reduce(function (m, l) { return !m || l.data < m ? l.data : m; }, null);
  // "quanto que teve mobile e navegador" (Luciano 31/12)
  const aparelhos = function (lista) {
    const pc = lista.filter(function (l) { return l.onde === 'pc'; }).length, cel = lista.filter(function (l) { return l.onde === 'mobile'; }).length, outros = lista.length - pc - cel;
    return lista.length ? 'Computador ' + painelMil_(pc) + ' (' + painelPorcento_(pc, lista.length) + '), celular ' + painelMil_(cel) + ' (' + painelPorcento_(cel, lista.length) + ')' + (outros ? ', sem identificar ' + painelMil_(outros) : '') : 'Aba VISITAS';
  };
  const cat = {};
  eventos.forEach(function (l) { if (l.tipo === 'categoria' && l.categoria && painelHaDias_(l.data, agora) <= 7) cat[l.categoria] = (cat[l.categoria] || 0) + 1; });
  const categorias = Object.keys(cat).sort(function (a, b) { return cat[b] - cat[a]; });
  const carrinhos = painelDados_(p.aba('CARRINHOS'), 2, 7).map(function (l) { return { data: painelData_(l[0]), codigo: String(l[1]), produtos: painelProdutos_(l[2]), frete: String(l[5] || '').trim(), total: l[6] }; }).filter(function (l) { return l.data; });
  const carHoje = carrinhos.filter(function (l) { return painelDia_(l.data) === hoje; }).length, carSemana = carrinhos.filter(function (l) { return painelHaDias_(l.data, agora) <= 7; }).length;
  const cont = {}, nomes = {};
  painelDados_(p.aba('cliques'), 2, 3).forEach(function (l) {
    const data = painelData_(l[0]), codigo = String(l[1]).trim().toUpperCase();
    if (data && codigo && painelHaDias_(data, agora) <= 7) { cont[codigo] = (cont[codigo] || 0) + 1; nomes[codigo] = nomes[codigo] || String(l[2] || codigo); }
  });
  const top = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; }).slice(0, 3);
  const chave = p.aba('CHAVE'), conta = !!chave && chaveDoNome_(chave.getRange('B1').getDisplayValue()) === 'ativado';
  const ultimo = carrinhos[0], total = ultimo ? painelReais_(ultimo.total) : '';
  const desde = primeira ? Utilities.formatDate(primeira, FUSO, 'dd/MM/yyyy') : '';
  return {
    url: p.url,
    resumo: painelConta_(deHoje, 'visita', 'visitas') + ' e ' + painelConta_(carHoje, 'carrinho', 'carrinhos') + ' hoje',
    mais: painelMil_(semana.length) + ' visitas em 7 dias, ' + painelMil_(visitas.length) + ' no total',
    avisos: conta ? [] : [{ n: '!', texto: 'a contagem de visitas está desligada' }],
    linhas: [
      painelLinha_('Visitas hoje', deHoje, aparelhos(listaHoje), p.link('VISITAS')),
      painelLinha_('Visitas em 7 dias', semana.length, aparelhos(semana), p.link('VISITAS')),
      painelLinha_('Visitas no total', painelMil_(visitas.length), visitas.length ? 'De ' + desde + ' até hoje. ' + aparelhos(visitas) : 'Aba VISITAS', p.link('VISITAS')),
      painelLinha_('Mais procurado em 7 dias', categorias[0] || 'Nada', categorias.length ? categorias.map(function (c) { return c + ' ' + cat[c]; }).join(', ') : 'Aba VISITAS', p.link('VISITAS')),
      painelLinha_('Carrinhos hoje', carHoje, 'Aba CARRINHOS', p.link('CARRINHOS')),
      painelLinha_('Carrinhos em 7 dias', carSemana, 'Aba CARRINHOS', p.link('CARRINHOS')),
      painelLinha_('Carrinhos no total', painelMil_(carrinhos.length), carrinhos.length ? 'De ' + Utilities.formatDate(carrinhos[carrinhos.length - 1].data, FUSO, 'dd/MM/yyyy') + ' até hoje' : 'Aba CARRINHOS', p.link('CARRINHOS')),
      painelLinha_('Último carrinho', ultimo ? painelDiaMes_(ultimo.data) + (total ? ', ' + total : '') : 'Nenhum', ultimo ? painelCarrinho_(ultimo) : 'Aba CARRINHOS', p.link('CARRINHOS')),
    ].concat(carrinhos.slice(1, PAINEL_ULTIMAS).map(function (l) { const r = painelReais_(l.total); return painelLinha_('Carrinho ' + l.codigo, painelDiaMes_(l.data) + (r ? ', ' + r : ''), painelCarrinho_(l), p.link('CARRINHOS')); }), top.map(function (c, i) { return painelLinha_((i + 1) + 'º mais visto', painelCurto_(nomes[c], 26), c + ', ' + painelConta_(cont[c], 'clique', 'cliques') + ' em 7 dias', p.link('cliques')); }), [
      painelLinha_('Contagem', conta ? 'Ligada' : 'Desligada', 'Aba CHAVE', p.link('CHAVE'), !conta),
    ]),
  };
}
/** "ABU023 - SANTAL 33 | 60 ml | Qtd: 1 | R$ 92,00" (uma linha por perfume) → ["1x SANTAL 33 60 ml"] */
function painelProdutos_(texto) {
  return String(texto || '').split('\n').map(function (t) {
    const x = t.split('|').map(function (y) { return y.trim(); }), nome = x[0].replace(/^[A-Z0-9_-]+ - /, ''), ml = x.filter(function (y) { return /^\d+ ml$/.test(y); })[0], qtd = (t.match(/Qtd: (\d+)/) || [])[1];
    return nome ? (qtd ? qtd + 'x ' : '') + nome + (ml ? ' ' + ml : '') : '';
  }).filter(String);
}
function painelCarrinho_(l) { return l.codigo + (l.produtos.length ? ': ' + painelNomes_(l.produtos, 6) : '') + (l.frete ? '. ' + painelCurto_(l.frete, 60) : ''); }
/** 184 → "R$ 184,00"; texto que já é valor fica como está. */
function painelReais_(v) { return typeof v === 'number' ? (v ? 'R$ ' + v.toFixed(2).replace('.', ',') : '') : String(v == null ? '' : v).trim(); }

function painelAvaliacoes_() {
  const p = painelAbrir_('Avaliacoes');
  const todas = painelDados_(p.aba('Avaliacoes'), 2, 6).filter(function (l) { return String(l[1]).trim(); }), st = todas.map(function (l) { return chaveDoNome_(l[5]); });
  const com = function (s) { return todas.filter(function (l) { return chaveDoNome_(l[5]) === s; }); };
  const estrelas = com('aprovado').map(function (l) { return Number(l[3]); }).filter(function (n) { return n > 0; });
  const media = estrelas.length ? (estrelas.reduce(function (a, b) { return a + b; }, 0) / estrelas.length).toFixed(1).replace('.', ',') : '';
  const uma = function (l) { const n = Number(l[3]) || 0; return painelLinha_(painelCurto_(l[2] || l[1], 60), painelConta_(n, 'estrela', 'estrelas'), String(l[4]).trim() ? '“' + painelCurto_(l[4], 160) + '”' : 'Sem comentário', p.link('Avaliacoes')); };
  const notas = painelDados_(p.aba('Notas'), 2, 5).filter(function (l) { return chaveDoNome_(l[4]) === 'pendente'; });
  const quantas = function (s) { return st.filter(function (x) { return x === s; }).length; }, pend = quantas('pendente');
  const avisos = [];
  if (pend) avisos.push(painelAviso_(pend, 'avaliação para aprovar', 'avaliações para aprovar'));
  if (notas.length) avisos.push(painelAviso_(notas.length, 'nota nova de perfume para aprovar', 'notas novas de perfume para aprovar'));
  return {
    url: p.url,
    resumo: pend ? painelConta_(pend, 'avaliação para aprovar', 'avaliações para aprovar') : notas.length ? painelConta_(notas.length, 'nota nova para aprovar', 'notas novas para aprovar') : 'Nada para aprovar',
    mais: painelConta_(estrelas.length, 'aprovada', 'aprovadas') + (media ? ', média ' + media : ''),
    avisos: avisos,
    linhas: [
      painelLinha_('Avaliações para aprovar', pend || 'Nenhuma', 'Aba Avaliacoes', p.link('Avaliacoes'), pend > 0),
    ].concat(com('pendente').slice(0, PAINEL_ULTIMAS).map(uma), [
      painelLinha_('Média das aprovadas', media ? media + ' de 5' : 'Nenhuma', 'Aba Avaliacoes', p.link('Avaliacoes')),
      painelLinha_('Aprovadas', quantas('aprovado'), 'Aba Avaliacoes', p.link('Avaliacoes')),
      painelLinha_('Reprovadas', quantas('reprovado') || 'Nenhuma', 'Aba Avaliacoes', p.link('Avaliacoes')),
      painelLinha_('Notas novas de perfume', notas.length ? painelCurto_(notas.map(function (l) { return l[1]; }).join(', '), 60) : 'Nenhuma', 'Aba Notas', p.link('Notas'), notas.length > 0),
      painelLinha_('Últimas aprovadas', com('aprovado').length ? 'As ' + Math.min(3, com('aprovado').length) + ' mais novas' : 'Nenhuma', 'Aba Avaliacoes', p.link('Avaliacoes')),
    ], com('aprovado').slice(0, 3).map(uma)),
  };
}

function painelFidelidade_() {
  const p = painelAbrir_('Fidelidade AB'), config = p.aba('Config');
  const cel = function (c) { return config ? String(config.getRange(c).getDisplayValue()).trim() : ''; };
  const ligada = painelLigado_(cel('B2')), encerrando = /^encerrando$/.test(chaveDoNome_(cel('B2'))); // ENCERRANDO: Luciano 01/01/2027
  const brindes = painelDados_(p.aba('Brindes'), 2, 7);
  const retirar = brindes.filter(function (l) { return /^Falta retirar/i.test(String(l[6])); }).length, comVencido = brindes.filter(function (l) { return /^PRAZO VENCIDO/i.test(String(l[6])); }), vencidos = comVencido.length;
  // O nome vem da aba Vendas (cópia do Excel); as últimas linhas são as mais novas.
  const vendas = p.aba('Vendas'), nomes = {}, inicio = vendas ? Math.max(2, vendas.getLastRow() - PAINEL_MAXIMO_LINHAS + 1) : 2;
  painelDados_(vendas, inicio, 5).forEach(function (l) { const n = painelNumero_(l[4]), nome = String(l[0]).replace(/\s+/g, ' ').trim(); if (n && nome) nomes[n] = nome; });
  const clientes = painelDados_(p.aba('Saldos'), 2, 5).filter(function (l) { return String(l[0]).trim(); }).map(function (l) {
    const n = painelNumero_(l[0]);
    return { numero: n, zap: String(l[0]), nome: nomes[n] || String(l[0]), saldo: Number(l[1]) || 0, brindes: Number(l[2]) || 0, prazo: String(l[4] || '').trim() };
  });
  const ganhou = clientes.filter(function (c) { return c.brindes > 0; }), perto = clientes.filter(function (c) { return c.saldo > 0; }).sort(function (a, b) { return b.saldo - a.saldo; });
  const ate = function (c) { const b = brindes.filter(function (l) { return painelNumero_(l[0]) === c.numero && /^(Falta retirar|PRAZO VENCIDO)/i.test(String(l[6])); }).pop(), d = b ? painelData_(b[4]) : null; return d ? Utilities.formatDate(d, FUSO, 'dd/MM/yyyy') : ''; };
  const erros = painelDados_(p.aba('Avisos'), 2, 1).filter(function (l) { return String(l[0]).trim() && !/^Nenhum aviso/i.test(String(l[0])); }).length;
  const avisos = [];
  if (ligada || encerrando) { // Luciano 31/12: "já tem um que chegou nos 10 perfumes... já botar ali o nome do cliente"
    const novos = ganhou.filter(function (c) { return !comVencido.some(function (l) { return painelNumero_(l[0]) === c.numero; }); });
    novos.slice(0, PAINEL_ULTIMAS).forEach(function (c) { avisos.push({ n: c.brindes, texto: painelCurto_(c.nome, 40) + ' completou ' + (c.brindes * 10) + ' perfumes: tem brinde para retirar' }); });
    if (novos.length > PAINEL_ULTIMAS) avisos.push({ n: novos.length - PAINEL_ULTIMAS, texto: 'clientes a mais com brinde para retirar' });
  }
  if (vencidos) avisos.push(painelAviso_(vencidos, 'brinde da fidelidade com o prazo vencido', 'brindes da fidelidade com o prazo vencido'));
  return {
    url: p.url,
    resumo: ligada ? painelConta_(clientes.length, 'cliente participando', 'clientes participando') : encerrando ? (perto.length ? 'Encerrando: ' + painelConta_(perto.length, 'cliente ainda participa', 'clientes ainda participam') : 'Encerrando: ninguém mais no meio') : 'Desligada no site',
    mais: ganhou.length ? 'Brinde para retirar: ' + painelNomes_(ganhou.map(function (c) { return c.nome; }), 2) : perto.length ? 'Mais perto: ' + painelCurto_(perto[0].nome, 30) + ', ' + perto[0].saldo + ' de 10' : '',
    avisos: avisos,
    linhas: [
      painelLinha_('No site', ligada ? 'Ligada' : encerrando ? 'Encerrando' : 'Desligada', 'Aba Config, B2', p.link('Config')),
      painelLinha_('Vale para compras a partir de', cel('B1') || 'Sem data', 'Aba Config, B1', p.link('Config')),
      painelLinha_('Clientes na contagem', clientes.length || 'Nenhum', 'Aba Saldos', p.link('Saldos')),
      painelLinha_('Completaram 10 perfumes', ganhou.length || 'Nenhum', 'Com brinde para retirar, aba Saldos', p.link('Saldos'), (ligada || encerrando) && ganhou.length > 0),
    ].concat(ganhou.slice(0, 15).map(function (c) { const d = ate(c); return painelLinha_(c.nome, painelConta_(c.brindes, 'brinde', 'brindes'), c.zap + (d ? '. Retirar até ' + d : ''), p.link('Saldos')); }), [
      painelLinha_('Mais perto de completar', perto.length ? 'Os ' + Math.min(PAINEL_ULTIMAS, perto.length) + ' primeiros' : 'Nenhum', 'Aba Saldos', p.link('Saldos')),
    ], perto.slice(0, PAINEL_ULTIMAS).map(function (c) { return painelLinha_(c.nome, c.saldo + ' de 10', c.zap + (c.prazo ? '. Prazo: ' + c.prazo : ''), p.link('Saldos')); }), [
      painelLinha_('Já avisados, falta retirar', retirar || 'Nenhum', 'Aba Brindes', p.link('Brindes')),
      painelLinha_('Brindes com prazo vencido', vencidos || 'Nenhum', vencidos ? painelNomes_(comVencido.map(function (l) { return String(l[1] || l[0]); })) : 'Aba Brindes', p.link('Brindes'), vencidos > 0),
      painelLinha_('Avisos do Excel', erros || 'Nenhum', 'Aba Avisos', p.link('Avisos')),
    ]),
  };
}

function painelEnquete_() {
  const p = painelAbrir_('Enquete');
  const lista = painelDados_(p.aba('Enquete'), 2, 10).filter(function (l) { return String(l[1]).trim(); });
  const votos = painelDados_(p.aba('Votos'), 2, 3), ativa = lista.filter(function (l) { return painelLigado_(l[7]); })[0];
  const votosDela = ativa ? votos.filter(function (v) { return String(v[1]).trim() === String(ativa[0]).trim(); }) : [], dela = votosDela.length;
  const opcoes = (ativa ? ativa.slice(2, 7) : []).map(function (o) { return String(o).trim(); }).filter(String).map(function (o) { return { o: o, n: votosDela.filter(function (v) { return String(v[2]).trim() === o; }).length }; })
    .sort(function (a, b) { return b.n - a.n; });
  return {
    url: p.url,
    resumo: ativa ? painelCurto_(ativa[1], 40) + ' (' + painelConta_(dela, 'voto', 'votos') + ')' : 'Nenhuma no ar',
    mais: dela ? 'Na frente: ' + painelCurto_(opcoes[0].o, 30) + ', ' + painelPorcento_(opcoes[0].n, dela) : '',
    linhas: [
      painelLinha_('Enquete no ar', ativa ? painelCurto_(ativa[1], 60) : 'Nenhuma', 'Aba Enquete', p.link('Enquete')),
      painelLinha_('Votos nela', ativa ? dela : '-', 'Aba Votos', p.link('Votos')),
    ].concat(opcoes.map(function (x) { return painelLinha_(painelCurto_(x.o, 60), painelConta_(x.n, 'voto', 'votos'), painelPorcento_(x.n, dela) + ' dos votos', p.link('Votos')); }), [
      painelLinha_('Enquetes escritas', lista.length, 'Aba Enquete', p.link('Enquete')),
    ]),
  };
}

function painelVelas_() {
  const p = painelAbrir_('VELAS'), aba = p.aba('Velas');
  if (!aba) throw new Error('Não achei a aba Velas.');
  const menu = painelLigado_(aba.getRange('B1').getDisplayValue());
  const velas = painelDados_(aba, 5, 7).filter(function (l) { return String(l[0]).trim(); });
  const ligadas = velas.filter(function (l) { return painelLigado_(l[5]); }).length, nome = function (l) { return String(l[1] || l[0]) + (l[2] ? ' ' + l[2] : ''); };
  const comErro = velas.filter(function (l) { return /^Não aparece/i.test(String(l[6])); }), erros = comErro.length, fora = velas.filter(function (l) { return !painelLigado_(l[5]); });
  return {
    url: p.url,
    resumo: menu ? painelConta_(ligadas, 'vela no site', 'velas no site') : 'Menu desligado no site',
    mais: menu ? '' : painelConta_(ligadas, 'vela pronta', 'velas prontas') + ' para quando ligar',
    avisos: menu && erros ? [painelAviso_(erros, 'vela com erro, que não aparece no site', 'velas com erro, que não aparecem no site')] : [],
    linhas: [
      painelLinha_('Menu de velas no site', menu ? 'Ligado' : 'Desligado', 'Aba Velas, B1', p.link('Velas')),
      painelLinha_('Velas ativadas', ligadas + ' de ' + velas.length, fora.length ? 'Desativadas: ' + painelNomes_(fora.map(nome)) : 'Aba Velas, Situação', p.link('Velas')),
      painelLinha_('Com erro', erros || 'Nenhuma', erros ? painelNomes_(comErro.map(nome)) : 'Aba Velas, Aviso', p.link('Velas'), menu && erros > 0),
    ],
  };
}

function painelAdm_() {
  const p = painelDe_(SpreadsheetApp.getActive()), props = PropertiesService.getScriptProperties(), avisos = [];
  let linhas = [], ultimoBackup = '';
  const site = painelSiteNoAr_();
  if (!site) avisos.push({ n: '!', texto: 'o site não abriu quando o painel tentou' });
  linhas.push(painelLinha_('Site', site ? 'No ar' : 'Não abriu', 'Menu 5', p.link('Início'), !site));

  // GitHub: a última mudança entrou no site? E falta backup? (sem a chave, só avisa que não viu)
  try {
    const lista = gh_('GET', '/commits?sha=' + BRANCH_SITE + '&per_page=40', null, true);
    const ehBackup = function (c) { return /^BACKUP DE SEGURANCA OK/.test(String(c.commit.message)); };
    if (lista.some(ehBackup)) ultimoBackup = dataBr_(lista.filter(ehBackup)[0].commit.committer.date);
    const situacao = publicacao_(lista[0]).situacao, parada = situacao === 'parada', i = lista.findIndex(ehBackup), semBackup = i < 0 ? lista.length : i;
    if (parada) avisos.push({ n: '!', texto: 'a última mudança não entrou no site (menu 5)' });
    if (semBackup) avisos.push({ n: '!', texto: 'falta fazer o backup de segurança (menu 1)' });
    linhas.push(painelLinha_('Última mudança', parada ? 'Não entrou no site' : 'Está no site', 'Menu 2', p.link('Publicações'), parada));
    const pode = semBackup > 0 && situacao === 'em-dia'; // o botão só aparece para a versão que está mesmo no ar
    const ultimo = i < 0 ? '' : 'Último em ' + dataBr_(lista[i].commit.committer.date) + '. ';
    const bk = painelLinha_('Backup de segurança', semBackup ? 'Falta (' + painelConta_(semBackup, 'mudança', 'mudanças') + ')' : 'Em dia',
      ultimo + (semBackup > 0 && situacao === 'publicando' ? 'A última mudança ainda está entrando no site: toque em Atualizar daqui a 5 minutos.' : 'Aqui ou no menu 1'), pode ? '' : p.link('Publicações'), semBackup > 0);
    if (pode) { bk.backup = lista[0].sha; bk.versao = painelCurto_(String(lista[0].commit.message).split(String.fromCharCode(10))[0], 140); }
    linhas.push(bk);
  } catch (e) { linhas.push(painelLinha_('Backup de segurança', 'Não consegui ver agora', 'Menu 1', p.link('Publicações'))); }

  try {
    const b = planoBGravado_().ligado, x = painelLinha_('Plano B (frasco AB no lugar da foto)', b ? 'LIGADO' : 'Desligado', b ? 'O site mostra só o frasco AB e o código.' : 'O site está normal, com as fotos e os nomes.', '');
    x.planoB = b; x.previa = PREVIA_PLANO_B; linhas.push(x);
  } catch (e) { linhas.push(painelLinha_('Plano B (frasco AB no lugar da foto)', 'Não consegui ver agora', 'Menu 20', '')); }

  // O que vence (Luciano 30/12: "tudo que vai vencer... dentro de segurança"), o mais perto primeiro
  painelVencimentos_().forEach(function (x) {
    if (x.aviso) avisos.push({ n: '!', texto: x.aviso });
    linhas.push(painelLinha_(x.o, x.v, x.onde, x.link, !!x.aviso));
  });

  const copia = painelUltimaCopia_();
  linhas.push(painelLinha_('Cópia da planilha dos perfumes', copia || 'Nenhuma', 'Menu 7', '', !copia));
  if (!copia) avisos.push({ n: '!', texto: 'não há cópia de segurança da PEFUMES (menu 7)' });
  try {
    const falta = lerTarefas_().dados, l = (Array.isArray(falta) ? falta : falta.tarefas).filter(function (t) { return t.situacao === 'falta'; });
    // Luciano 31/12: "tem essa tarefa pendente, ele devia aparecer no painel": vai para "Precisa de você" e aqui diz qual é
    if (l.length) avisos.push(painelAviso_(l.length, 'tarefa na lista para resolver', 'tarefas na lista para resolver'));
    const blocos = [painelLinha_('Tarefas faltando', l.length || 'Nenhuma', 'Aba Tarefas', p.link('Tarefas'), l.length > 0)];
    l.slice(0, 15).forEach(function (t) { const x = painelLinha_('“' + painelCurto_(t.tarefa, 300) + '”', 'Falta', 'Tarefa ' + t.n + '. Quem: ' + (t.quem || 'a combinar'), ''); x.tarefa = t.n; blocos.push(x); });
    if (l.length > 15) blocos.push(painelLinha_('E mais tarefas', l.length - 15, 'A lista toda: aba Tarefas', p.link('Tarefas')));
    if (l.length) linhas = blocos.concat(linhas); else linhas.push(blocos[0]); // tem tarefa = vem primeiro, para ele não ter de procurar
  } catch (e) { linhas.push(painelLinha_('Tarefas faltando', 'Não consegui ver agora', 'Menu 6', p.link('Tarefas'))); }
  [['LIMITES_AVISO', 'Limites e espaço', 'Menu 18', 'algum limite do site está perto do fim (menu 18)'], ['IA_AVISO', 'Recado sobre a IA', 'Menu 14', 'há um recado sobre a IA do consultor (menu 14)']].forEach(function (x) {
    const recado = props.getProperty(x[0]);
    if (recado) avisos.push({ n: '!', texto: x[3] });
    linhas.push(painelLinha_(x[1], recado ? 'Tem recado' : x[0] === 'IA_AVISO' ? 'Nenhum' : 'Tranquilo', x[2] + (recado ? ': ' + painelCurto_(recado, 120) : ''), '', !!recado));
  });
  return { url: p.url, resumo: avisos.length ? (avisos[0].n > 0 ? avisos[0].n + ' ' + avisos[0].texto : avisos[0].texto.charAt(0).toUpperCase() + avisos[0].texto.slice(1)) : 'Site no ar e backup em dia', mais: ultimoBackup ? 'Último backup: ' + ultimoBackup : '', avisos: avisos, linhas: linhas };
}
/** Domínio, chave do frete e as duas IAs, com as datas lidas na hora de quem manda nelas. Não respondeu = diz que não viu, nunca inventa. */
function painelVencimentos_() {
  const hoje = Date.parse(Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd'));
  const certo = function (t) { const d = String(t || '').slice(0, 10); return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(d) ? d : ''; };
  const faz = function (o, dia, onde, link, oQue, passou) {
    if (!dia) return { o: o, v: 'Não consegui ver agora', onde: onde, link: link, ordem: 99999 };
    const faltam = Math.round((Date.parse(dia) - hoje) / 86400000), data = dia.split('-').reverse().join('/');
    const falta = faltam === 0 ? 'é hoje' : faltam === 1 ? 'falta 1 dia' : 'faltam ' + faltam + ' dias';
    return { o: o, v: data, onde: (faltam < 0 ? 'Já passou da data' : falta.charAt(0).toUpperCase() + falta.slice(1)) + '. ' + onde, link: link, ordem: faltam,
      aviso: faltam < 0 ? oQue + ': ' + passou + ' ' + data : faltam <= PAINEL_VENCE_EM ? oQue + ': ' + falta : '' };
  };
  const dominio = SITE.replace('https://www.', ''), d = lerDoSite_('https://rdap.registro.br/domain/' + dominio).corpo || {};
  const fim = (Array.isArray(d.events) ? d.events : []).filter(function (e) { return e && e.eventAction === 'expiration'; })[0];
  const frete = lerDoSite_(SITE + '/api/frete/chave').corpo || {}, ia = lerDoSite_(SITE + '/api/ia').corpo || {};
  const lista = [
    faz('Domínio do site vence', certo(fim && fim.eventDate), 'Pagar no Registro.br', 'https://registro.br', 'domínio do site', 'venceu em'),
    faz('Chave do frete vence', certo(frete.vence), 'Como trocar: manual, parte 12', '', 'chave do frete (Melhor Envio)', 'venceu em'),
  ];
  const oferece = Array.isArray(ia.disponiveis) ? ia.disponiveis : [];
  [['principal', ia.principal], ['reserva', ia.reserva]].forEach(function (x) {
    const o = 'IA ' + x[0], onde = (x[1] ? x[1] + ', menu 14' : 'Menu 14'), dia = PAINEL_IA_PODE_SAIR[x[1]];
    if (x[1] && oferece.length && oferece.indexOf(x[1]) < 0) lista.push({ o: o, v: 'O Google não oferece mais', onde: onde, link: '', ordem: -99999, aviso: 'a IA ' + x[0] + ' saiu do Google: troque no menu 14' });
    else if (x[1] && !dia) lista.push({ o: o, v: 'Tudo certo', onde: 'Sem data para sair. ' + onde, link: '', ordem: 99998 });
    else lista.push(faz(o + (x[1] ? ' pode sair' : ''), x[1] ? dia : '', onde, '', 'IA ' + x[0] + ' do consultor pode sair', 'desde'));
  });
  return lista.sort(function (a, b) { return a.ordem - b.ordem; });
}
function painelSiteNoAr_() {
  try {
    const r = UrlFetchApp.fetch(SITE + '/?conferir=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
    return r.getResponseCode() === 200 && r.getContentText().indexOf('Artesanal Blumenau') >= 0;
  } catch (e) { return false; }
}
/** Data da cópia mais nova da PEFUMES (pelo nome do arquivo). Só lê a pasta. */
function painelUltimaCopia_() {
  const pastas = DriveApp.getFoldersByName(PASTA_COPIAS);
  if (!pastas.hasNext()) return '';
  const arquivos = pastas.next().getFiles(), datas = [];
  while (arquivos.hasNext()) { const m = arquivos.next().getName().match(/^COPIA PEFUMES (\d{4})-(\d\d)-(\d\d)/); if (m) datas.push(m[1] + m[2] + m[3]); }
  const d = datas.sort().pop();
  return d ? d.slice(6) + '/' + d.slice(4, 6) + '/' + d.slice(0, 4) : '';
}

// ---------------------------------------------------------------- a página (tudo o que vem das planilhas entra como TEXTO, nunca como código)
const PAINEL_TELA = `<!DOCTYPE html><html lang="pt-BR"><head><base target="_blank"><style>
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:#eef3f4;color:#14272c;font:16px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
header{background:#0d4350;color:#fff;padding:16px 20px}
.meio{max-width:1180px;margin:0 auto}
header .meio{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px 20px}
h1{margin:0;font-size:25px;line-height:1.2}h2{margin:22px 0 10px;font-size:18px}
#quando{font-size:14px;color:#cfe3e7}
button,a.b{font:inherit;cursor:pointer}
#atualizar{min-height:44px;padding:0 16px;border:1px solid #cfe3e7;border-radius:10px;background:none;color:#fff;font-weight:700}
#atualizar:disabled{opacity:.6;cursor:default}
main{max-width:1212px;margin:0 auto;padding:16px 16px 28px}
.caixa{background:#fff;border:1px solid #cfdcdf;border-radius:14px;padding:14px 16px 6px}.caixa h2{margin:0 0 4px}
#avisos{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));column-gap:28px}
#avisos p{margin:0;padding:8px 0 12px}
.aviso{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:6px 0;border:0;border-top:1px solid #e3ebed;background:none;color:inherit;text-align:left}
.n{flex:none;min-width:30px;padding:3px 8px;border-radius:15px;background:#a83a10;color:#fff;font-weight:700;text-align:center}
.cresce{flex:1;min-width:0;overflow-wrap:anywhere}.seta{color:#4d6a71;font-size:22px}
#lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.cartao{display:flex;align-items:center;gap:10px;min-height:88px;padding:11px 14px;border:1px solid #cfdcdf;border-radius:14px;background:#fff;color:inherit;text-align:left}
.cartao b,.cartao i,.cartao small{display:block}.cartao i{font-style:normal;font-size:15px}.cartao .mais{color:#33525a;font-size:14px;overflow-wrap:anywhere}small{font-size:13px;color:#4d6a71}
.marca{flex:none;font-size:13px;font-weight:700;padding:4px 9px;border-radius:12px;background:#e6ecee;color:#3f565c}
.marca.certo{background:#dcefee;color:#0b5350}.marca.olhar{background:#fde6db;color:#8a2f0c}
#voltar{min-height:44px;padding:0 16px;border:1px solid #0d4350;border-radius:10px;background:#fff;color:#0d4350;font-weight:700}
#dentro h2{margin:16px 0 2px;font-size:24px;line-height:1.2}#dentro .caixa{margin-top:14px;padding:2px 16px}
.linha{display:block;padding:12px 0;border-bottom:1px solid #e3ebed;color:inherit;text-decoration:none}.linha:last-child{border-bottom:0}
.linha span{display:flex;justify-content:space-between;align-items:baseline;gap:14px}.linha b{min-width:0;overflow-wrap:anywhere}
.linha small{display:block;font-size:14px;color:#3f5c63;overflow-wrap:anywhere}
.linha em{font-style:normal;text-align:right;max-width:60%}.linha.olhar em{color:#8a2f0c;font-weight:700}
a.linha small::after{content:' ›'}
a.b{display:flex;align-items:center;justify-content:center;max-width:420px;min-height:52px;margin-top:16px;border-radius:12px;background:#0d4350;color:#fff;font-size:17px;font-weight:700;text-decoration:none}
.acoes{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:10px}.acoes b,.acoes small{flex-basis:100%}
.p{min-height:44px;padding:0 18px;border:1px solid #0d4350;border-radius:10px;background:#fff;color:#0d4350;font-weight:700}.p.sim{background:#0d4350;color:#fff}.p.ver{display:flex;align-items:center;text-decoration:none}.p:disabled{opacity:.6;cursor:default}
#nova{border-top:1px solid #e3ebed;padding:12px 0 10px}#nova label{display:block;font-weight:700;margin-bottom:6px}
#nova textarea{display:block;width:100%;min-height:84px;padding:10px 12px;border:1px solid #8aa3a9;border-radius:10px;font:inherit;color:inherit;resize:vertical}
#recado{margin:0;padding:0 0 10px;color:#0b5350;font-weight:700}#recado.erro{color:#8a2f0c}
:focus-visible{outline:3px solid #d08a2c;outline-offset:2px}
</style></head><body>
<header><div class="meio"><div><h1>Painel AB</h1><div id="quando" role="status"></div></div><button id="atualizar">Atualizar</button></div></header>
<main><p id="recado" role="status" hidden></p><div id="inicio"><section class="caixa"><h2>Precisa de você</h2><div id="avisos"></div>
<div id="nova"><button class="p" id="abrirNova">+ Anotar uma tarefa</button><div id="escrever" hidden><label for="texto">Anotar uma tarefa</label><textarea id="texto" maxlength="600"></textarea><div class="acoes"><button class="p sim" id="guardar">Guardar</button><button class="p" id="desistir">Cancelar</button></div></div></div></section><h2>Suas planilhas</h2><div id="lista"></div></div>
<div id="dentro" hidden><button id="voltar">‹ Voltar</button><h2 id="titulo"></h2><small id="nome"></small><div class="caixa" id="linhas"></div><a class="b" id="abrir">Abrir a planilha</a></div></main>
<script>
var D=/*DADOS*/,P=D.planilhas,R=D.guardado||{},E={},LENDO={},aberta='',ultima=0,PERGUNTA=0,GRAVANDO=false;
function $(i){return document.getElementById(i)}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function erroDe(e){return String((e&&e.message)||e||'Não consegui ler.').replace('Error: ','')}
function cartao(p){
  var r=R[p.id],b=el('button','cartao'),t=el('span','cresce');
  t.appendChild(el('b','',p.assunto));t.appendChild(el('i','',r?r.resumo:E[p.id]?'Não consegui ler agora':'Lendo...'));if(r&&r.mais)t.appendChild(el('i','mais',r.mais));t.appendChild(el('small','',p.nome));b.appendChild(t);
  var olhar=E[p.id]||(r&&r.olhar);b.appendChild(el('span','marca '+(olhar?'olhar':r?'certo':''),olhar?'Olhar':r?'Certo':'...'));
  var s=el('span','seta','›');s.setAttribute('aria-hidden','true');b.appendChild(s);b.onclick=function(){ir(p.id)};return b}
function desenhar(){
  var lendo=P.filter(function(p){return LENDO[p.id]}).length,lidas=P.filter(function(p){return R[p.id]}),l=$('lista'),a=$('avisos');
  l.textContent='';P.forEach(function(p){l.appendChild(cartao(p))});
  a.textContent='';P.forEach(function(p){
    var lista=E[p.id]?[{n:'!',texto:'não consegui ler: '+p.nome}]:(R[p.id]&&R[p.id].avisos)||[];
    lista.forEach(function(v){var b=el('button','aviso');b.appendChild(el('span','n',v.n));b.appendChild(el('span','cresce',v.texto));var s=el('span','seta','›');s.setAttribute('aria-hidden','true');b.appendChild(s);b.onclick=function(){ir(p.id)};a.appendChild(b)})});
  if(!a.firstChild)a.appendChild(el('p','',lendo||lidas.length<P.length?'Lendo as planilhas...':'Nada agora. Está tudo certo.'));
  $('quando').textContent=lendo?'Lendo '+(P.length-lendo)+' de '+P.length+'...':'Atualizado: '+(lidas.length?lidas.map(function(p){return R[p.id]}).sort(function(a,b){return b.t-a.t})[0].quando:'-');
  $('atualizar').disabled=!!lendo;
  $('inicio').hidden=!!aberta;$('dentro').hidden=!aberta;if(aberta)detalhe()}
function detalhe(){
  var p=P.filter(function(x){return x.id===aberta})[0],r=R[aberta],c=$('linhas');
  $('titulo').textContent=p.assunto;$('nome').textContent='Planilha '+p.nome+(r?', lida em '+r.quando:'');c.textContent='';
  if(E[aberta])c.appendChild(linha({o:'Não consegui ler agora',v:'',onde:E[aberta]+' Toque em Atualizar para tentar de novo.',olhar:true}));
  if(r)r.linhas.forEach(function(x){c.appendChild(linha(x))});else if(!E[aberta])c.appendChild(linha({o:'Lendo...',v:'',onde:''}));
  $('abrir').hidden=!(r&&r.url);if(r&&r.url)$('abrir').href=r.url}
function linha(x){
  var e=el(x.link?'a':'div','linha'+(x.olhar?' olhar':''));if(x.link)e.href=x.link;
  var s=el('span');s.appendChild(el('b','',x.o));s.appendChild(el('em','',x.v));e.appendChild(s);e.appendChild(el('small','',x.onde));if(x.tarefa)e.appendChild(baixa(x.tarefa));if(typeof x.planoB==='boolean')e.appendChild(planoB(x));if(x.backup)e.appendChild(backup(x));return e}
function botao(t,c,f){var b=el('button',c,t);b.disabled=GRAVANDO;b.onclick=f;return b}
function baixa(n){
  var d=el('div','acoes');
  if(PERGUNTA!==n){d.appendChild(botao('Já resolvi','p',function(){PERGUNTA=n;desenhar()}));return d}
  d.appendChild(el('b','',GRAVANDO?'Gravando...':'Marcar como resolvida?'));
  d.appendChild(botao('Sim','p sim',function(){gravar('resolver',n)}));d.appendChild(botao('Não','p',function(){PERGUNTA=0;desenhar()}));return d}
function planoB(x){
  var d=el('div','acoes'),ligar=!x.planoB;
  if(PERGUNTA!=='planoB'){d.appendChild(botao(ligar?'Ligar o plano B':'Desligar o plano B','p',function(){PERGUNTA='planoB';desenhar()}));var a=el('a','p ver','Só olhar como fica');a.href=x.previa;d.appendChild(a);return d}
  d.appendChild(el('b','',GRAVANDO?'Gravando...':ligar?'Ligar agora, para TODOS os clientes? Saem as fotos e os nomes, entram o frasco AB e o código.':'Desligar agora? Voltam as fotos e os nomes para todos os clientes.'));
  d.appendChild(botao(ligar?'Sim, ligar':'Sim, desligar','p sim',function(){gravar('planoB',ligar)}));d.appendChild(botao('Não','p',function(){PERGUNTA=0;desenhar()}));return d}
function backup(x){
  var d=el('div','acoes');
  if(PERGUNTA!=='backup'){d.appendChild(botao('Fazer o backup','p',function(){PERGUNTA='backup';desenhar()}));return d}
  d.appendChild(el('b','',GRAVANDO?'Gravando...':'Guardar como boa a versão que está no ar? Só confirme se o site está certo.'));d.appendChild(el('small','','Última mudança: '+x.versao));
  d.appendChild(botao('Sim, fazer','p sim',function(){gravar('backup',x.backup)}));d.appendChild(botao('Não','p',function(){PERGUNTA=0;desenhar()}));return d}
function recado(t,erro){var r=$('recado');r.textContent=t;r.className=erro?'erro':'';r.hidden=!t}
function escrever(sim){$('escrever').hidden=!sim;$('abrirNova').hidden=sim;if(sim)$('texto').focus()}
function gravar(acao,valor){
  if(GRAVANDO)return;GRAVANDO=true;recado('Gravando...');$('guardar').disabled=true;desenhar();
  function fim(t,erro){GRAVANDO=false;$('guardar').disabled=false;recado(t,erro);if(!erro){PERGUNTA=0;if(acao==='anotar'){$('texto').value='';escrever(false)}
    if(acao==='backup'&&R.adm)R.adm.linhas.forEach(function(x){if(x.backup){x.backup='';x.v='Em dia';x.olhar=false;x.onde=t}});
    if(acao==='planoB'&&R.adm)R.adm.linhas.forEach(function(x){if(typeof x.planoB==='boolean'){x.planoB=valor;x.v=valor?'LIGADO':'Desligado';x.onde='Gravado agora. O site muda em uns 5 minutos.'}});
    if(acao==='resolver'&&R.adm){R.adm.linhas=R.adm.linhas.filter(function(x){return x.tarefa!==valor})}
    LENDO.adm=false;lerUma('adm')}desenhar()}
  var g=google.script.run.withSuccessHandler(function(t){fim(t)}).withFailureHandler(function(e){fim(erroDe(e),true)});
  if(acao==='backup')g.painelBackup(valor);else if(acao==='planoB')g.painelPlanoB(valor);else g.painelTarefa(acao,valor)}
function mostrar(id){PERGUNTA=0;aberta=P.some(function(p){return p.id===id})?id:'';desenhar();window.scrollTo(0,0)}
function ir(id){mostrar(id);try{google.script.history.push({t:id},{},id)}catch(e){}}
var VEZ={};
function lerUma(id){
  if(LENDO[id])return;LENDO[id]=true;var vez=VEZ[id]=(VEZ[id]||0)+1;
  google.script.run.withSuccessHandler(function(r){if(vez!==VEZ[id])return;LENDO[id]=false;delete E[id];R[id]=r;desenhar()})
    .withFailureHandler(function(e){if(vez!==VEZ[id])return;LENDO[id]=false;E[id]=erroDe(e);desenhar()}).painelLer(id)}
function ler(){ultima=Date.now();P.forEach(function(p){lerUma(p.id)});desenhar()}
$('abrirNova').onclick=function(){recado('');escrever(true)};$('desistir').onclick=function(){escrever(false)};
$('guardar').onclick=function(){var t=$('texto').value.trim();if(t.length<3){recado('Escreva a tarefa antes de guardar.',true);$('texto').focus();return}gravar('anotar',t)};
$('voltar').onclick=function(){ir('')};$('atualizar').onclick=function(){recado('');ler()};
try{google.script.history.setChangeHandler(function(e){mostrar((e.state&&e.state.t)||'')})}catch(e){}
document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-ultima>300000)ler()});
ler();
</script></body></html>`;
