// Projeto solto "Vigia do Consultor" (Google Drive). Cópia guardada em 17/12/2026, colada pelo Luciano. Desde 28/12/2026 confere o www.artesanalblumenau.com.br.
/**
 * VIGIA DO CONSULTOR AB — plano B, independente do Claude (05/12/2026).
 *
 * Todo dia confere o Consultor AB como um cliente faria:
 *   1) o consultor está no ar?          2) a página do site abre?
 *   3) o catálogo carrega os perfumes?  4) o chat responde "quero perfume masculino doce" com cards?
 *   5) "quanto custa o ABM060?" traz o preço?
 *   6) cada planilha está mandando os dados para o site, e o frete está ligado? (27/12/2026: o frete saiu do site sem ninguém avisar)
 *   7) calcula um frete de verdade e olha a validade da chave do Melhor Envio (27/12/2026): avisa mais de 30 dias antes de vencer
 *   8) olha se o Google vai desligar a IA que o consultor usa (28/12/2026): avisa num e-mail separado, também mais de 30 dias antes
 *   9) confere se a última mudança gravada no GitHub entrou no site (28/12/2026: a Cloudflare perdeu a ligação com o GitHub)
 *  10) olha no Registro.br até quando o domínio está pago (28/12/2026): avisa mais de 30 dias antes; pagou, a data muda lá e o aviso para sozinho
 * Tudo certo → não faz nada. Algum problema → manda e-mail para você.
 *
 * COMO USAR (uma vez só):
 *   - Escolha "testarAgora" na lista de funções (ao lado de "Depuração") e clique em Executar.
 *     Autorize as permissões. Chega um e-mail com o resultado (mesmo se estiver tudo certo).
 *   - Depois, no ícone do relógio (Acionadores) → Adicionar acionador:
 *     função "vigiar", origem "Baseado no tempo", "Contador de dias", horário "7h às 8h".
 *
 * Não muda nada no site. Gasta 1 pergunta por dia da cota do Gemini.
 */

const SITE = 'https://www.artesanalblumenau.com.br';
// Endereço de reserva (da Cloudflare). Só é olhado quando o www não abre, para o e-mail dizer se o defeito é do endereço ou do site.
const SITE_RESERVA = 'https://catalogo.artesanalblumenau.workers.dev';
// E-mail que recebe os avisos. Vazio = o e-mail da conta Google que roda o script.
const EMAIL_AVISO = '';

// Domínio da loja: a data de vencimento vem do Registro.br, todo dia. Não precisa mudar nada aqui depois de pagar.
const DOMINIO = 'artesanalblumenau.com.br';

// Chave (token) do Melhor Envio: a data vem do site sozinha. Esta aqui é só a reserva, para quando o site não disser.
const CHAVE_DO_FRETE_VENCE = '2027-12-18';
// Dias antes de vencer em que ele manda o aviso; de 3 dias para baixo, todo dia.
const AVISAR_CHAVE_FALTANDO = [35, 30, 15, 7];

// Dia a partir do qual o Google PODE desligar cada IA (página "deprecations" do Google, conferida em 28/12/2026). IA sem data anunciada não entra.
// Só avisa da IA que o consultor está usando: trocou pelo menu 14 da ADM AB, o aviso para sozinho.
const IA_PODE_SAIR = { 'gemini-3.1-flash-lite': '2027-05-07' };

// Planilhas que o site lê (só leitura, os mesmos endereços que o site usa). "certo" recebe a resposta e diz se veio o que tinha de vir.
const G_ = 'https://script.google.com/macros/s/';
const PLANILHAS = [
  // Primeiro a PEFUMES: com ela fora o site segue com a lista guardada ("gerador"), então só daqui se percebe.
  { nome: 'PEFUMES', url: G_ + 'AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec', certo: function (d) { return Array.isArray(d) && d.length > 50; }, dica: 'O site está usando a lista guardada. Abra a PEFUMES e veja se os perfumes estão lá.' },
  { nome: 'MENSAGENS DO SITE', url: G_ + 'AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec', certo: function (d) { return !!(d.titulo || d.rodapePC || d.rodapeCelular || d.letreiro); }, dica: 'Veja se a aba Página1 existe e se as linhas dela estão lá.' },
  { nome: 'MENSAGENS DO SITE, aba Temas', url: 'mesma', certo: function (d) { return Array.isArray(d.temas) && d.temas.length > 0; }, dica: 'Veja se a aba se chama Temas.' },
  { nome: 'MENSAGENS DO SITE, aba Banners', url: 'mesma', certo: function (d) { return Array.isArray(d.banners) && d.banners.length > 0; }, dica: 'Veja se a aba se chama Banners.' },
  { nome: 'MENSAGENS DO SITE, aba Informações', url: 'mesma', certo: function (d) { return !!d.informacoes; }, dica: 'Veja se a aba se chama Informações.' },
  { nome: 'Fidelidade AB', url: G_ + 'AKfycbzBtBC_2w0pRiWlOy3Z8iy_mmgQLZbe76kyHSGngsIQi5OTyqO1-2FYHxCf6u_PtA8C/exec?status=1', certo: function (d) { return d.ok === true; }, dica: 'Veja se a aba Config existe.' },
  { nome: 'Caderno de Perguntas', url: G_ + 'AKfycbx0_C-qrkUdVDjby4BMXBsn1Ki6kkK79xA0i7t-GN1G2Q76X2QkqpeYA59PmQx3vZPhHA/exec', certo: function (d) { return Array.isArray(d.respostas) && d.respostas.length > 0; }, dica: 'Veja se a aba se chama Caderno e se há respostas APROVADO.' },
  { nome: 'Avaliacoes', url: G_ + 'AKfycbx9XMcPIjNgiPzL4Bz_YZN59z67Lq2JW6BHyS7nnkdeImvX1ft8mMH_yR1zTLHxdPkvjA/exec?acao=listar', certo: function (d) { return d.ok === true && Array.isArray(d.avaliacoes) && d.avaliacoes.length > 0; }, dica: 'Veja se a aba se chama Avaliacoes.' },
  { nome: 'Avaliacoes, aba Notas', url: G_ + 'AKfycbxstZpkwl7Wd1cWHPoKNDeK0Lj3EwNeh8sbN0z6U5HR6xKIO882cqRICfM0DPowzWJ_PQ/exec', certo: function (d) { return !!d.grupos; }, dica: 'Veja se a aba se chama Notas.' },
  { nome: '5 MAIS VISTOS', url: G_ + 'AKfycbx0EDxHbT0VENFpekARspByDpAChWlYzIIQAaZUPs6p7p6jNgHJ2nOz1JORrD98fpPzTg/exec?acao=top&n=5', certo: function (d) { return d.ok === true && Array.isArray(d.codigos); }, dica: 'Abra a planilha e veja se as abas estão lá.' },
  { nome: 'Enquete', url: G_ + 'AKfycby38E40MhKAQI4SgpACP-Az5z0Q9Op_kDZCLlR71KxAVbdhKxk2FHvJu0qOgbnPplKfBQ/exec?action=getPoll', certo: function (d) { return d.success === true; }, dica: 'Veja se as abas se chamam Enquete e Votos.' },
];

/** Rodado pelo acionador diário: só manda e-mail se houver problema ou aviso. */
function vigiar() {
  const resultado = conferirConsultor_();
  if (resultado.problemas.length > 0 || resultado.avisos.length > 0) {
    enviarEmail_(resultado);
  }
  resultado.ias.avisos.forEach(function (a) { enviarEmailDaIa_(a); });
  if (resultado.avisoDoDominio) enviarEmailDaIa_(resultado.avisoDoDominio);
  console.log(JSON.stringify(resultado));
}

/** Para testar na hora: sempre manda e-mail com o resultado. */
function testarAgora() {
  const resultado = conferirConsultor_();
  enviarEmail_(resultado);
  console.log(JSON.stringify(resultado));
}

/** Para ver como chegam os avisos: manda três e-mails de EXEMPLO: chave do frete, IA e domínio (Registro.br). Não quer dizer que estejam vencendo. */
function verExemploDoAviso() {
  const resultado = conferirConsultor_();
  resultado.problemas = [];
  resultado.avisos = [avisoDaChave_({ data: '18/12/2027', faltam: 35 })];
  enviarEmail_(resultado, 'EXEMPLO: ');
  enviarEmailDaIa_(avisoDaIa_({ nome: 'gemini-3.1-flash-lite', papel: 'principal', data: '07/05/2027', faltam: 35 }), 'EXEMPLO: ');
  enviarEmailDaIa_(avisoDoDominio_({ data: '04/08/2027', faltam: 35 }), 'EXEMPLO: ');
}

function conferirConsultor_() {
  const sessao = 'vigiagoogle' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  const r = {};
  r.health = pedir_('/api/health');
  r.site = pedir_('/');
  if (r.site.status !== 200) r.reserva = reservaAbre_();
  r.config = pedir_('/api/config');
  r.catalogo = pedir_('/api/catalog');
  r.frete = pedir_('/api/frete/status');
  r.planilhas = conferirPlanilhas_();
  r.cotacao = r.frete.body && r.frete.body.ativo === true ? calcularFrete_() : null;
  r.chave = validadeDaChave_();
  r.ias = conferirIasDoGoogle_();
  r.dominio = validadeDoDominio_();
  r.publicacao = conferirPublicacao_();
  const desligado = r.config.body && r.config.body.consultantEnabled === false;
  if (!desligado) {
    r.chat = perguntar_('quero perfume masculino doce', sessao);
    r.preco = perguntar_('quanto custa o ABM060?', sessao);
  }
  const avaliacao = avaliar_(r, desligado);
  const recs = (r.chat && r.chat.body && r.chat.body.recommendations) || [];
  return {
    quando: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'),
    problemas: avaliacao.problemas,
    avisos: avaliacao.avisos,
    ias: r.ias,
    avisoDoDominio: avisoDoDominio_(r.dominio),
    detalhes: {
      planilhasCertas: r.planilhas.filter(function (p) { return p.ok; }).length + ' de ' + r.planilhas.length,
      freteLigado: r.frete.body && r.frete.body.ativo === true ? 'sim' : 'NÃO',
      freteCalculado: !r.cotacao ? '-' : r.cotacao.opcoes ? 'sim, ' + r.cotacao.opcoes + ' opções' : 'NÃO',
      chaveDoFrete: r.chave.texto,
      iasDoGoogle: r.ias.texto,
      dominio: r.dominio.texto,
      publicacao: r.publicacao.texto,
      perfumesNoCatalogo: ((r.catalogo.body && r.catalogo.body.products) || []).length,
      modeloQueRespondeu: (r.chat && r.chat.body && r.chat.body.model) || '-',
      cardsMostrados: recs.map(function (p) {
        const genero = p.genderProfile === 'compartilhavel' ? 'unissex' : p.genderProfile;
        return (p.code || p.id) + ' (' + genero + ')';
      }).join(', ') || '-',
      tempoDoChatSegundos: r.chat ? Math.round(r.chat.ms / 100) / 10 : '-',
      respostaDoPreco: ((r.preco && r.preco.body && r.preco.body.replyText) || '-').slice(0, 160),
    },
  };
}

function avaliar_(r, desligado) {
  const problemas = [];
  const avisos = [];
  if (r.health.status !== 200) problemas.push('O consultor não respondeu ao "está vivo?" (código ' + r.health.status + ').');
  if (r.site.status !== 200) problemas.push('A página do site não abriu (código ' + r.site.status + ').' + (r.reserva ? ' Mas o endereço de reserva está abrindo: mande ' + SITE_RESERVA + ' para os clientes e veja se o domínio venceu no Registro.br (manual, parte 12).' : ''));
  const total = ((r.catalogo.body && r.catalogo.body.products) || []).length;
  if (r.catalogo.status !== 200 || total === 0) problemas.push('O catálogo não carregou (código ' + r.catalogo.status + ', ' + total + ' perfumes).');
  else if (total < 100) avisos.push('O catálogo carregou só ' + total + ' perfumes (normalmente são mais de 190). Confira a planilha.');
  (r.planilhas || []).forEach(function (p) { if (!p.ok) problemas.push('A planilha ' + p.nome + ' não está mandando os dados para o site. ' + p.dica); });
  if (r.frete && !(r.frete.body && r.frete.body.ativo === true)) avisos.push('O FRETE está desligado no site (o cliente não consegue calcular). Se não foi você, veja a linha Frete na aba Página1 da MENSAGENS DO SITE.');
  if (r.cotacao && !r.cotacao.opcoes) {
    if (/\(401\)|\(403\)|chave não encontrada/.test(r.cotacao.motivo)) problemas.push('O FRETE parou de calcular: o Melhor Envio recusou a chave (venceu ou foi trocada). Gere uma nova e troque na Cloudflare; o passo a passo está no manual, "Trocar a chave do frete".');
    else avisos.push('O FRETE está ligado, mas não calculou em 3 tentativas: ' + r.cotacao.motivo + '. Use o menu 17 da ADM AB para ver se já voltou.');
  }
  const c = r.chave;
  if (c && c.faltam < 0) problemas.push('A chave do frete (Melhor Envio) VENCEU em ' + c.data + '. Gere uma nova e troque na Cloudflare; o passo a passo está no manual, "Trocar a chave do frete".');
  else if (c && (c.faltam <= 3 || AVISAR_CHAVE_FALTANDO.indexOf(c.faltam) >= 0)) avisos.push(avisoDaChave_(c));
  if (r.publicacao && r.publicacao.parada) problemas.push('O SITE PAROU DE ATUALIZAR: a última mudança (' + r.publicacao.quando + ') está no GitHub e não entrou no site. O site continua funcionando com a versão de antes, mas foto e mudança nova não aparecem. A Cloudflare pode ter perdido a ligação com o GitHub; o passo a passo está no manual, parte 11, "O site parou de atualizar".');
  if (desligado) {
    avisos.push('O consultor está DESLIGADO (pela planilha MENSAGENS DO SITE ou pela Cloudflare). Se não foi você, confira.');
    return { problemas: problemas, avisos: avisos };
  }
  const chat = r.chat;
  if (chat.status !== 200) {
    const code = (chat.body && chat.body.code) || '';
    if (code === 'DAILY_QUOTA_EXHAUSTED') problemas.push('A cota grátis do Google acabou: o consultor está respondendo só pelo plano C/Gemma.');
    else problemas.push('O chat falhou na pergunta de teste (código ' + chat.status + ' ' + code + ').');
  } else {
    const recs = (chat.body && chat.body.recommendations) || [];
    if (recs.length === 0) problemas.push('O chat respondeu "quero perfume masculino doce" mas sem cards de perfume.');
    if (recs.some(function (p) { return p.genderProfile === 'feminino'; })) problemas.push('O chat mostrou perfume feminino num pedido masculino.');
    if (chat.body && chat.body.model === 'backend-plano-c') avisos.push('O Google não respondeu a tempo; o plano C (sem IA) atendeu. Se repetir vários dias, vale olhar.');
  }
  const precoTexto = (r.preco && r.preco.body && r.preco.body.replyText) || '';
  if (!r.preco || r.preco.status !== 200 || precoTexto.indexOf('R$') === -1) problemas.push('A pergunta "quanto custa o ABM060?" não trouxe o preço.');
  return { problemas: problemas, avisos: avisos };
}

/** O e-mail do domínio, separado dos outros. null = hoje não tem nada para avisar. */
function avisoDoDominio_(d) {
  if (!d.data) return null;
  const pagou = ' Se já pagou, não precisa fazer nada: quando o Registro.br mudar a data, este aviso para sozinho.';
  const rodape = 'Para pagar: entre no Registro.br e abra o domínio ' + DOMINIO + '. O passo a passo está no manual, parte 12.\nSite: ' + SITE;
  if (d.faltam < 0) return { rodape: rodape, assunto: '🔴 O DOMÍNIO DA LOJA VENCEU em ' + d.data, texto: 'O domínio ' + DOMINIO + ' venceu em ' + d.data + ' (data do Registro.br). Pague o quanto antes para não perder o endereço. Se o www parar, mande ' + SITE_RESERVA + ' para os clientes.' + pagou };
  if (d.faltam > 3 && AVISAR_CHAVE_FALTANDO.indexOf(d.faltam) < 0) return null;
  return { rodape: rodape, assunto: d.faltam ? '⚠️ PAGAR O DOMÍNIO DA LOJA: FALTAM ' + d.faltam + (d.faltam === 1 ? ' DIA' : ' DIAS') + ' (' + d.data + ')' : '⚠️ O DOMÍNIO DA LOJA VENCE HOJE',
    texto: 'O domínio ' + DOMINIO + ' precisa ser pago no Registro.br até ' + d.data + (d.faltam ? '. Faltam ' + d.faltam + ' dia(s).' : ': é HOJE.') + pagou };
}

function avisoDaChave_(c) {
  return 'A chave do frete (Melhor Envio) vence em ' + c.data + (c.faltam ? ', faltam ' + c.faltam + ' dia(s)' : ', é HOJE') + '. Gere uma nova e troque na Cloudflare antes disso; o passo a passo está no manual, "Trocar a chave do frete".';
}

/** O assunto já diz o que é (Luciano 27/12: "senão eu vou achar que é mais um e-mail comum"). O mais importante primeiro. */
function assunto_(resultado) {
  const todos = resultado.problemas.concat(resultado.avisos);
  if (!todos.length) return '✅ Vigia do Consultor AB: tudo certo';
  const nomes = [
    [/VENCEU em ([\d/]+)/, function (m) { return 'CHAVE DO FRETE VENCEU em ' + m[1]; }],
    [/vence em ([\d/]+), é HOJE/, function () { return 'CHAVE DO FRETE VENCE HOJE'; }],
    [/vence em ([\d/]+), faltam (\d+)/, function (m) { return 'CHAVE DO FRETE VENCE EM ' + m[2] + (m[2] === '1' ? ' DIA' : ' DIAS') + ' (' + m[1] + ')'; }],
    [/recusou a chave/, function () { return 'O FRETE PAROU: chave recusada'; }],
    [/página do site não abriu|está vivo/, function () { return 'O SITE NÃO ABRIU'; }],
    [/catálogo não carregou/, function () { return 'OS PERFUMES NÃO CARREGARAM'; }],
    [/SITE PAROU DE ATUALIZAR/, function () { return 'O SITE PAROU DE ATUALIZAR'; }],
    [/planilha (.+?) não está mandando/, function (m) { return 'PLANILHA COM PROBLEMA: ' + m[1]; }],
    [/FRETE está ligado, mas não calculou/, function () { return 'O FRETE NÃO CALCULOU'; }],
    [/FRETE está desligado/, function () { return 'O FRETE ESTÁ DESLIGADO'; }],
    [/consultor está DESLIGADO/, function () { return 'O CONSULTOR ESTÁ DESLIGADO'; }],
    [/cota grátis/, function () { return 'A COTA DO GOOGLE ACABOU'; }],
    [/chat|preço|plano C/, function () { return 'O CONSULTOR (chat) RESPONDEU ERRADO OU DEMOROU'; }],
    [/catálogo carregou só/, function () { return 'POUCOS PERFUMES NO SITE'; }],
  ];
  let nome = 'encontrou problema';
  for (let i = 0; i < nomes.length; i++) {
    const m = todos.map(function (t) { return t.match(nomes[i][0]); }).filter(Boolean)[0];
    if (m) { nome = nomes[i][1](m); break; }
  }
  return (resultado.problemas.length ? '🔴 ' : '⚠️ ') + nome + (todos.length > 1 ? ' e mais ' + (todos.length - 1) : '') + ' - Vigia do Consultor AB';
}

/** O mesmo texto, com o que ele precisa ver num quadro vermelho no alto. */
function emHtml_(resultado, texto) {
  const limpo = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  const todos = resultado.problemas.concat(resultado.avisos);
  const quadro = !todos.length ? '' : '<div style="border:3px solid #c62828;background:#fdecea;padding:14px 18px;margin:0 0 18px">' +
    '<p style="margin:0 0 8px;color:#c62828;font-size:20px;font-weight:bold">ATENÇÃO, LUCIANO</p>' +
    todos.map(function (t) { return '<p style="margin:8px 0;color:#c62828;font-size:16px;font-weight:bold">' + limpo(t) + '</p>'; }).join('') + '</div>';
  return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">' + quadro + limpo(texto).replace(/\n/g, '<br>') + '</div>';
}

/** Lê cada planilha como o site lê. Falhou → espera e tenta mais duas vezes, porque o Google às vezes demora. */
function conferirPlanilhas_() {
  const lidas = {};
  let anterior = '';
  return PLANILHAS.map(function (p) {
    const url = p.url === 'mesma' ? anterior : p.url;
    anterior = url;
    let ok = false;
    for (let i = 0; i < 3 && !ok; i++) {
      if (i || !lidas[url]) {
        if (i) Utilities.sleep(4000);
        lidas[url] = lerJson_(url);
      }
      try { ok = !!lidas[url] && p.certo(lidas[url]); } catch (e) { ok = false; }
    }
    return { nome: p.nome, ok: ok, dica: p.dica };
  });
}

/** Calcula um frete de verdade (1 frasco de 60 ml para Florianópolis), como o carrinho faz. 3 tentativas. */
function calcularFrete_() {
  let motivo = '';
  for (let i = 0; i < 3; i++) {
    if (i) Utilities.sleep(8000);
    const f = pedir_('/api/frete?cep=88054020&f60=1&f100=0&valor=92'), b = f.body || {};
    if (f.status === 200 && Array.isArray(b.opcoes) && b.opcoes.length) return { opcoes: b.opcoes.length, motivo: '' };
    motivo = b.motivo || b.error || 'o site respondeu ' + f.status;
  }
  return { opcoes: 0, motivo: String(motivo).replace(/[.\s]+$/, '') };
}

/** A versão do GitHub é a que está no ar? Só reclama de mudança com mais de 1 hora. Sem conseguir ler um dos lados, não inventa problema. */
function conferirPublicacao_() {
  const noAr = String((pedir_('/site/versao.json?v=' + Date.now()).body || {}).versao || '');
  let topo = '', quando = 0;
  try {
    const t = UrlFetchApp.fetch('https://github.com/artesanalblumenau/consultor-integrado-teste/commits/consultor-integrado-teste.atom', { muteHttpExceptions: true }).getContentText();
    const primeira = t.slice(t.indexOf('<entry>'));
    topo = (primeira.match(/Commit\/([0-9a-f]{40})/) || [])[1] || '';
    quando = Date.parse((primeira.match(/<updated>([^<]+)</) || [])[1] || '') || 0;
  } catch (e) { /* GitHub não respondeu agora */ }
  if (!/^[0-9a-f]{40}$/.test(noAr) || !topo || !quando) return { parada: false, texto: 'não consegui conferir agora' };
  if (noAr === topo) return { parada: false, texto: 'em dia' };
  const dia = Utilities.formatDate(new Date(quando), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  return Date.now() - quando > 3600000 ? { parada: true, quando: dia, texto: 'PARADA desde ' + dia } : { parada: false, texto: 'entrando no ar agora' };
}

/** Quantos dias faltam para a chave do Melhor Envio vencer. */
function validadeDaChave_() {
  const b = pedir_('/api/frete/chave').body || {};
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(b.vence) ? b.vence : CHAVE_DO_FRETE_VENCE;
  const hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  const faltam = Math.round((Date.parse(dia) - Date.parse(hoje)) / 86400000), data = dia.split('-').reverse().join('/');
  return { data: data, faltam: faltam, texto: 'vale até ' + data + (faltam < 0 ? ' (VENCIDA)' : ' (faltam ' + faltam + ' dias)') };
}

/** Até quando o domínio está pago, pela consulta pública do Registro.br. Não respondeu → não inventa: tenta de novo amanhã. */
function validadeDoDominio_() {
  const eventos = lerJson_('https://rdap.registro.br/domain/' + DOMINIO).events;
  const fim = (Array.isArray(eventos) ? eventos : []).filter(function (e) { return e && e.eventAction === 'expiration'; })[0];
  const dia = String((fim && fim.eventDate) || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return { texto: 'o Registro.br não respondeu agora' };
  const hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  const faltam = Math.round((Date.parse(dia) - Date.parse(hoje)) / 86400000), data = dia.split('-').reverse().join('/');
  return { data: data, faltam: faltam, texto: 'pago até ' + data + (faltam < 0 ? ' (VENCIDO)' : ' (faltam ' + faltam + ' dias)') };
}

/** As duas IAs que o consultor usa (principal e reserva): o Google já marcou data para tirar? Ainda oferece? */
function conferirIasDoGoogle_() {
  const b = pedir_('/api/ia').body || {}, avisos = [], textos = [];
  const hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  const lista = Array.isArray(b.disponiveis) ? b.disponiveis : [];
  [['principal', b.principal], ['reserva', b.reserva]].forEach(function (x) {
    if (!x[1]) return;
    const ia = { nome: String(x[1]), papel: x[0] }, dia = IA_PODE_SAIR[ia.nome];
    if (dia) { ia.faltam = Math.round((Date.parse(dia) - Date.parse(hoje)) / 86400000); ia.data = dia.split('-').reverse().join('/'); }
    ia.saiu = lista.length > 0 && lista.indexOf(ia.nome) < 0;
    // depois da data, enquanto o Google não tira, lembra uma vez por semana
    if (ia.saiu || (dia && (ia.faltam < 0 ? ia.faltam % 7 === 0 : ia.faltam <= 3 || AVISAR_CHAVE_FALTANDO.indexOf(ia.faltam) >= 0))) avisos.push(avisoDaIa_(ia));
    textos.push(ia.papel + ' ' + ia.nome + (ia.saiu ? ' (o Google NÃO oferece mais)' : dia ? ' (o Google pode desligar a partir de ' + ia.data + (ia.faltam > 0 ? ', faltam ' + ia.faltam + ' dias' : '') + ')' : ' (sem data para sair)'));
  });
  return { avisos: avisos, texto: textos.join('; ') || 'não consegui ler agora' };
}

function avisoDaIa_(ia) {
  const fazer = ' Troque pela ADM AB, menu 14 (Trocar a IA do consultor): escolha uma mais nova, e ele testa antes de trocar.';
  const calma = ' Enquanto isso o consultor continua atendendo com a outra IA ou com as respostas prontas.';
  if (ia.saiu) return { assunto: '🔴 A IA DO CONSULTOR SAIU DO AR NO GOOGLE (' + ia.nome + ')', texto: 'O Google não oferece mais a IA ' + ia.papel + ' do consultor (' + ia.nome + ').' + fazer + calma };
  if (ia.faltam <= 0) return { assunto: '🔴 O GOOGLE JÁ PODE DESLIGAR A IA DO CONSULTOR (' + ia.nome + ')', texto: 'Desde ' + ia.data + ' o Google pode desligar a qualquer momento a IA ' + ia.papel + ' do consultor (' + ia.nome + ').' + fazer };
  return { assunto: '⚠️ IA DO CONSULTOR PODE SAIR EM ' + ia.faltam + (ia.faltam === 1 ? ' DIA' : ' DIAS') + ' (' + ia.data + ')',
    texto: 'O Google pode desligar a IA ' + ia.papel + ' do consultor (' + ia.nome + ') a partir de ' + ia.data + '. Faltam ' + ia.faltam + ' dia(s). É a data mais cedo; ele ainda pode adiar.' + fazer };
}

/** Um e-mail só para a IA (e outro só para o domínio, com o rodapé dele), separado do da chave do frete (Luciano 28/12: "para cada um vai vir um e-mail"). */
function enviarEmailDaIa_(aviso, antes) {
  const texto = aviso.rodape || 'Para trocar: planilha ADM AB, menu Administrativo AB, 14. O passo a passo está no manual.\nSite: ' + SITE;
  MailApp.sendEmail(EMAIL_AVISO || Session.getEffectiveUser().getEmail(), (antes || '') + aviso.assunto + ' - Vigia do Consultor AB', aviso.texto + '\n\n' + texto,
    { htmlBody: emHtml_({ problemas: [aviso.texto], avisos: [] }, texto) });
}

function lerJson_(url) {
  try { return JSON.parse(UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText()) || {}; } catch (e) { return {}; }
}

function reservaAbre_() {
  try { return UrlFetchApp.fetch(SITE_RESERVA + '/', { muteHttpExceptions: true }).getResponseCode() === 200; } catch (e) { return false; }
}

function pedir_(caminho) {
  return chamar_(caminho, { method: 'get', muteHttpExceptions: true });
}

function perguntar_(mensagem, sessao) {
  return chamar_('/api/chat', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'X-AB-Session-ID': sessao },
    payload: JSON.stringify({ message: mensagem, history: [], flow: 'idle', step: 'welcome', lastRecommendedIds: [] }),
    muteHttpExceptions: true,
  });
}

function chamar_(caminho, opcoes) {
  const inicio = Date.now();
  try {
    const resposta = UrlFetchApp.fetch(SITE + caminho, opcoes);
    let body = null;
    try { body = JSON.parse(resposta.getContentText()); } catch (e) { body = null; }
    return { status: resposta.getResponseCode(), body: body, ms: Date.now() - inicio };
  } catch (erro) {
    return { status: 0, body: null, ms: Date.now() - inicio, erro: String(erro) };
  }
}

function enviarEmail_(resultado, antes) {
  const para = EMAIL_AVISO || Session.getEffectiveUser().getEmail();
  const ok = resultado.problemas.length === 0;
  const assunto = (antes || '') + assunto_(resultado);
  const linhas = ['Conferência de ' + resultado.quando, ''];
  if (resultado.problemas.length) {
    linhas.push('PROBLEMAS:');
    resultado.problemas.forEach(function (p) { linhas.push('- ' + p); });
    linhas.push('');
    linhas.push('O que fazer:');
    linhas.push('- Abra o site e faça uma pergunta para ver se o problema continua.');
    linhas.push('- Se o consultor estiver errando com clientes: desligue pela planilha MENSAGENS DO SITE (linha Consultor, STATUS = DESATIVADO)');
    linhas.push('  ou volte uma versão na Cloudflare (Workers & Pages → catalogo → Implantações → Ver histórico → três pontinhos → Reverter).');
    linhas.push('- Chame o Claude numa conversa para investigar.');
    linhas.push('');
  }
  if (resultado.avisos.length) {
    linhas.push('AVISOS:');
    resultado.avisos.forEach(function (a) { linhas.push('- ' + a); });
    linhas.push('');
  }
  if (ok && !resultado.avisos.length) linhas.push('Tudo certo com o consultor.', '');
  const d = resultado.detalhes;
  linhas.push('Detalhes:');
  linhas.push('- Planilhas mandando os dados: ' + d.planilhasCertas);
  linhas.push('- Frete ligado: ' + d.freteLigado);
  linhas.push('- Frete calculado de verdade: ' + d.freteCalculado);
  linhas.push('- Chave do Melhor Envio: ' + d.chaveDoFrete);
  linhas.push('- IAs do Google: ' + d.iasDoGoogle);
  linhas.push('- Domínio ' + DOMINIO + ' (Registro.br): ' + d.dominio);
  linhas.push('- Última mudança no site: ' + d.publicacao);
  linhas.push('- Perfumes no catálogo: ' + d.perfumesNoCatalogo);
  linhas.push('- Pergunta "quero perfume masculino doce": ' + d.cardsMostrados + ' (modelo: ' + d.modeloQueRespondeu + ', ' + d.tempoDoChatSegundos + ' s)');
  linhas.push('- Pergunta "quanto custa o ABM060?": ' + d.respostaDoPreco);
  linhas.push('');
  linhas.push('Site: ' + SITE);
  const texto = linhas.join('\n');
  MailApp.sendEmail(para, assunto, texto, { htmlBody: emHtml_(resultado, texto) });
}
