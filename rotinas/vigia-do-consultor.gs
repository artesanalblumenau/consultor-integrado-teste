// Projeto solto "Vigia do Consultor" (Google Drive). Cópia guardada em 17/12/2026, colada pelo Luciano. Na estreia trocar SITE pelo endereço oficial (item 35a).
/**
 * VIGIA DO CONSULTOR AB — plano B, independente do Claude (05/12/2026).
 *
 * Todo dia confere o Consultor AB como um cliente faria:
 *   1) o consultor está no ar?          2) a página do site abre?
 *   3) o catálogo carrega os perfumes?  4) o chat responde "quero perfume masculino doce" com cards?
 *   5) "quanto custa o ABM060?" traz o preço?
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

const SITE = 'https://consultor-integrado-teste.artesanalblumenau.workers.dev';
// E-mail que recebe os avisos. Vazio = o e-mail da conta Google que roda o script.
const EMAIL_AVISO = '';

/** Rodado pelo acionador diário: só manda e-mail se houver problema ou aviso. */
function vigiar() {
  const resultado = conferirConsultor_();
  if (resultado.problemas.length > 0 || resultado.avisos.length > 0) {
    enviarEmail_(resultado);
  }
  console.log(JSON.stringify(resultado));
}

/** Para testar na hora: sempre manda e-mail com o resultado. */
function testarAgora() {
  const resultado = conferirConsultor_();
  enviarEmail_(resultado);
  console.log(JSON.stringify(resultado));
}

function conferirConsultor_() {
  const sessao = 'vigiagoogle' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  const r = {};
  r.health = pedir_('/api/health');
  r.site = pedir_('/');
  r.config = pedir_('/api/config');
  r.catalogo = pedir_('/api/catalog');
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
    detalhes: {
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
  if (r.site.status !== 200) problemas.push('A página do site não abriu (código ' + r.site.status + ').');
  const total = ((r.catalogo.body && r.catalogo.body.products) || []).length;
  if (r.catalogo.status !== 200 || total === 0) problemas.push('O catálogo não carregou (código ' + r.catalogo.status + ', ' + total + ' perfumes).');
  else if (total < 100) avisos.push('O catálogo carregou só ' + total + ' perfumes (normalmente são mais de 190). Confira a planilha.');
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

function enviarEmail_(resultado) {
  const para = EMAIL_AVISO || Session.getEffectiveUser().getEmail();
  const ok = resultado.problemas.length === 0;
  const assunto = ok
    ? (resultado.avisos.length ? '⚠️ Vigia do Consultor AB: aviso' : '✅ Vigia do Consultor AB: tudo certo')
    : '❌ Vigia do Consultor AB: encontrou problema';
  const linhas = ['Conferência de ' + resultado.quando, ''];
  if (resultado.problemas.length) {
    linhas.push('PROBLEMAS:');
    resultado.problemas.forEach(function (p) { linhas.push('- ' + p); });
    linhas.push('');
    linhas.push('O que fazer:');
    linhas.push('- Abra o site e faça uma pergunta para ver se o problema continua.');
    linhas.push('- Se o consultor estiver errando com clientes: desligue pela planilha MENSAGENS DO SITE (linha Consultor, STATUS = DESATIVADO)');
    linhas.push('  ou volte uma versão na Cloudflare (Workers & Pages → consultor-integrado-teste → Implantações → Ver histórico → três pontinhos → Reverter).');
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
  linhas.push('- Perfumes no catálogo: ' + d.perfumesNoCatalogo);
  linhas.push('- Pergunta "quero perfume masculino doce": ' + d.cardsMostrados + ' (modelo: ' + d.modeloQueRespondeu + ', ' + d.tempoDoChatSegundos + ' s)');
  linhas.push('- Pergunta "quanto custa o ABM060?": ' + d.respostaDoPreco);
  linhas.push('');
  linhas.push('Site: ' + SITE);
  MailApp.sendEmail(para, assunto, linhas.join('\n'));
}