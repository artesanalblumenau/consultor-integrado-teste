/**
 * PROGRAMA DE FIDELIDADE — Artesanal Blumenau (script da planilha Google "Fidelidade AB")
 *
 * O que faz:
 *  1. Recebe do Excel do Luciano (ao salvar) a lista das vendas com WhatsApp e SUBSTITUI a lista anterior
 *     (salvar 1 ou 6 vezes dá o mesmo resultado; nunca soma em dobro).
 *  2. Faz a conta por número de WhatsApp e escreve na aba "Saldos" (e avisa por e-mail quem chegou a 10).
 *  3. Responde ao site o saldo de UM número (a contagem e só o PRIMEIRO nome, desde 13/12: nada de sobrenome, telefone, valores ou o que comprou).
 *
 * Regras (combinadas com o Luciano em 10/12/2026):
 *  - Conta por número de WhatsApp (coluna AB do Excel). Um número = um cliente.
 *  - Só vendas com SITUAÇÃO "Pago"; só Perfume Masculino / Feminino / Unissex (coluna Tipo) de 60 ml ou 100 ml;
 *    soma a coluna Qtd.
 *  - A cada 10 perfumes, 1 perfume de 60 ml grátis.
 *  - A 1ª compra abre um ano (até o mesmo dia do ano seguinte). Dentro desse ano, cada 10 perfumes = 1 brinde
 *    (comprou 20 → 2). O que sobrar no fim do ano se perde (fica registrado na aba Histórico) e a próxima
 *    compra abre outro ano. Regra do Luciano (11/12, 00h39): "10 perfumes em um ano".
 *  - Brinde: o Luciano lança a entrega no Excel com SITUAÇÃO "Brinde" (não conta como compra).
 *    Prazo para retirar (25/12/2026): 30 dias corridos a partir da mensagem dos 10 perfumes. Vencido NÃO some: a aba
 *    "Brindes" avisa e o Luciano decide.
 *  - Opcional: aba "Config", célula B1 = data de início do programa (vendas antes dela não contam).
 *  - LIGA/DESLIGA no site: aba "Config", célula B2 = ATIVO ou DESATIVADO (começa DESATIVADO).
 *    DESATIVADO = o "Fidelidade" some do menu do site e a consulta não responde.
 *    ENCERRANDO (Luciano 01/01/2027) = ninguém novo entra; quem já participava continua até fechar 10 (ganha 1 brinde e a
 *    sobra morre) ou até acabar o ano dele, e continua consultando pelo link. As datas ficam na própria Config, linhas 6 em
 *    diante ("Último dia para entrar" e "Voltou em"). Voltou o programa: quem estava no meio segue; o resto começa do zero.
 *
 * PALAVRA SECRETA (opcional; decisão do Luciano em 10/12: por enquanto SEM). Em branco ('') = aceita qualquer envio.
 * Para ligar depois: escreva a mesma palavra aqui e no Excel. Sem ela, quem descobrir o endereço do script
 * consegue mandar uma lista falsa (a lista certa volta no próximo salvamento do Excel).
 */
var PALAVRA_SECRETA = '';

var PERFUMES_POR_BRINDE = 10;
var MESES_DE_VALIDADE = 12;
var DIAS_PARA_RETIRAR = 30; // corridos, a partir do dia da mensagem dos 10 perfumes (Luciano 25/12/2026)

// ---------------------------------------------------------------------------------------------
// Contas (sem nada do Google: dá para testar fora da planilha)
// ---------------------------------------------------------------------------------------------

/** Só os números, com DDD. Aceita "+55 (47) 9 9999-1234", "47999991234", "4799991234" (celular antigo sem o 9). */
function normalizarWhatsapp(valor) {
  var d = String(valor == null ? '' : valor).replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.indexOf('55') === 0) d = d.slice(2);
  if (d.length === 10 && /[6-9]/.test(d.charAt(2))) d = d.slice(0, 2) + '9' + d.slice(2);
  return d.length === 10 || d.length === 11 ? d : null;
}

function semAcento(texto) {
  return String(texto == null ? '' : texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Só "Perfume Masculino", "Perfume Feminino" ou "Perfume Unissex" (sem ligar para maiúscula, acento ou espaço sobrando). */
function ehPerfume(tipo) {
  var t = semAcento(tipo).replace(/\s+/g, ' ');
  return t === 'perfume masculino' || t === 'perfume feminino' || t === 'perfume unissex';
}

/**
 * "2026-12-05", "05/12/2026" ou "05/12/26" → número de dias (para comparar datas sem fuso horário).
 * O Google transforma sozinho "2026-12-05" em 05/12/2026 na aba Vendas (visto no teste de 10/12, 22h19).
 */
function diaDe(iso) {
  var texto = String(iso || '').trim();
  var br = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(texto); // dd/mm/aaaa ou dd/mm/aa (formato que o Luciano usa)
  if (br) texto = (br[3].length === 2 ? '20' + br[3] : br[3]) + '-' + ('0' + br[2]).slice(-2) + '-' + ('0' + br[1]).slice(-2);
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!m) return null;
  var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  var d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return Math.round(t / 86400000);
}

/** Mesmo dia, N meses depois (31/01 + 1 mês → 28 ou 29/02). Devolve número de dias. */
function somarMeses(dia, meses) {
  var d = new Date(dia * 86400000);
  var ano = d.getUTCFullYear();
  var mes = d.getUTCMonth() + meses;
  var alvoAno = ano + Math.floor(mes / 12);
  var alvoMes = ((mes % 12) + 12) % 12;
  var ultimoDia = new Date(Date.UTC(alvoAno, alvoMes + 1, 0)).getUTCDate();
  return Math.round(Date.UTC(alvoAno, alvoMes, Math.min(d.getUTCDate(), ultimoDia)) / 86400000);
}

function isoDe(dia) {
  return new Date(dia * 86400000).toISOString().slice(0, 10);
}

/**
 * linhas: [{ linha, qtd, tipo, ml, whatsapp, situacao, data }] (data em "AAAA-MM-DD")
 * hojeIso: "AAAA-MM-DD"; inicioIso: "AAAA-MM-DD" ou vazio.
 * encerramentos (opcional): [{ ultimo, volta }], "ultimo" = último dia em que alguém novo podia entrar; volta vazia = continua encerrado.
 * Devolve { clientes: { numero: { saldo, brindesDisponiveis, progresso, faltam, proximoVencimento } }, avisos: [] }
 */
function calcularFidelidade(linhas, hojeIso, inicioIso, encerramentos) {
  var fechamentos = (encerramentos || []).map(function (p) { return { ultimo: diaDe(p.ultimo), volta: diaDe(p.volta) }; })
    .filter(function (p) { return p.ultimo !== null && (p.volta === null || p.volta > p.ultimo + 1); })
    .sort(function (a, b) { return a.ultimo - b.ultimo; });
  var fechado = function (dia) {
    return fechamentos.some(function (p) { return dia > p.ultimo && (p.volta === null || dia < p.volta); });
  };
  var hoje = diaDe(hojeIso);
  var inicio = inicioIso ? diaDe(inicioIso) : null;
  var avisos = [];
  var eventos = {};

  (linhas || []).forEach(function (l) {
    var situacao = semAcento(l.situacao);
    if (situacao !== 'pago' && situacao !== 'brinde') return; // aberto, cancelado etc.: não conta
    var numero = normalizarWhatsapp(l.whatsapp);
    if (!numero) {
      avisos.push('Linha ' + l.linha + ': WhatsApp "' + l.whatsapp + '" incompleto (precisa do DDD).');
      return;
    }
    var dia = diaDe(l.data);
    if (dia === null) {
      avisos.push('Linha ' + l.linha + ': Data Venda vazia ou inválida.');
      return;
    }
    if (inicio !== null && dia < inicio) return;
    var qtd = Math.floor(Number(String(l.qtd == null || l.qtd === '' ? 1 : l.qtd).replace(',', '.')));
    if (!(qtd > 0)) qtd = 1;
    if (situacao === 'pago') {
      var ml = parseInt(String(l.ml).replace(/\D/g, ''), 10);
      if (!ehPerfume(l.tipo) || (ml !== 60 && ml !== 100)) return; // difusor, vela, outros tamanhos: não conta
    }
    (eventos[numero] = eventos[numero] || []).push({ dia: dia, qtd: qtd, brinde: situacao === 'brinde', linha: Number(l.linha) || 0 });
  });

  var clientes = {};
  var historico = [];
  var participacao = {}; // a "caixinha" de cada um (Luciano 01/01/2027)
  var ganhosPorNumero = {}; // quantos brindes o número já ganhou ao todo (inclui os retirados)
  Object.keys(eventos).forEach(function (numero) {
    // Ordem: data; no mesmo dia, compras antes do brinde; depois a ordem da planilha.
    var lista = eventos[numero].sort(function (a, b) {
      return a.dia - b.dia || Number(a.brinde) - Number(b.brinde) || a.linha - b.linha;
    });
    // Regra do Luciano (11/12, 00h39): a 1ª compra abre um ano (até o mesmo dia do ano seguinte, inclusive).
    // Cada 10 perfumes dentro do ano = 1 brinde; o ano NÃO recomeça ao ganhar. No dia seguinte ao fim do ano,
    // o que sobrou zera (fica registrado) e a próxima compra abre outro ano.
    var inicioCiclo = null;
    var contagem = 0;
    var brindes = 0;
    var contou = false; // alguma compra dele valeu para o programa
    var ignorou = false; // alguma compra ficou de fora porque o programa estava encerrado
    var passados = 0;
    // Chegou o encerramento e ele não estava no meio de uma contagem → terminou ali.
    var passarEncerramentos = function (diaAtual) {
      for (; passados < fechamentos.length && diaAtual > fechamentos[passados].ultimo; passados++) {
        if (contagem === 0) inicioCiclo = null;
      }
    };
    var fecharSeVenceu = function (diaAtual) {
      if (inicioCiclo === null) return;
      var prazo = somarMeses(inicioCiclo, MESES_DE_VALIDADE);
      if (diaAtual > prazo) {
        if (contagem > 0) historico.push({ numero: numero, data: isoDe(prazo + 1), evento: 'Zerou por prazo de 12 meses (tinha ' + contagem + ')' });
        inicioCiclo = null;
        contagem = 0;
      }
    };
    lista.forEach(function (e) {
      fecharSeVenceu(e.dia);
      passarEncerramentos(e.dia);
      if (e.brinde) {
        if (brindes >= e.qtd) {
          brindes -= e.qtd;
          historico.push({ numero: numero, data: isoDe(e.dia), evento: 'Brinde retirado' });
        } else {
          avisos.push('Linha ' + e.linha + ': brinde lançado para ' + numero + ' sem brinde disponível (tinha ' + brindes + ').');
          brindes = Math.max(0, brindes - e.qtd);
        }
        return;
      }
      var encerrado = fechado(e.dia);
      if (encerrado && inicioCiclo === null) { ignorou = true; return; } // não participa: programa encerrado para novos
      contou = true;
      if (inicioCiclo === null) inicioCiclo = e.dia;
      contagem += e.qtd;
      if (contagem >= PERFUMES_POR_BRINDE) {
        var ganhos = encerrado ? 1 : Math.floor(contagem / PERFUMES_POR_BRINDE); // encerrando: fechou 10, acabou
        brindes += ganhos;
        ganhosPorNumero[numero] = (ganhosPorNumero[numero] || 0) + ganhos;
        historico.push({ numero: numero, data: isoDe(e.dia), evento: 'Ganhou ' + (ganhos > 1 ? ganhos + ' brindes' : 'brinde') + ' (' + contagem + ' perfumes)' });
        if (encerrado) {
          var sobra = contagem - PERFUMES_POR_BRINDE;
          if (sobra > 0) historico.push({ numero: numero, data: isoDe(e.dia), evento: 'Programa encerrado: a sobra (' + sobra + ') não conta' });
          contagem = 0;
          inicioCiclo = null;
          return;
        }
        contagem = contagem % PERFUMES_POR_BRINDE; // a sobra continua valendo até o fim do mesmo ano
      }
    });
    fecharSeVenceu(hoje);
    passarEncerramentos(hoje);
    participacao[numero] = { participando: inicioCiclo !== null, contou: contou, foraDoPrograma: ignorou && !contou }; // fora = só comprou com o programa encerrado
    clientes[numero] = {
      saldo: contagem,
      brindesDisponiveis: brindes,
      progresso: contagem,
      faltam: PERFUMES_POR_BRINDE - contagem,
      // Até quando a contagem atual vale (o site mostra "você tem até dd/mm/aaaa para completar os 10").
      proximoVencimento: inicioCiclo !== null ? { data: isoDe(somarMeses(inicioCiclo, MESES_DE_VALIDADE)), quantidade: contagem } : null,
    };
  });
  return { clientes: clientes, avisos: avisos, historico: historico, ganhos: ganhosPorNumero, participacao: participacao, encerrado: fechado(hoje) };
}

/**
 * Nome do comprador (coluna AA do Excel) de cada número de WhatsApp, para o e-mail do brinde (pedido do Luciano, 11/12).
 * Vale o nome da compra mais recente que tem nome.
 */
function nomesPorNumero(linhas) {
  var nomes = {};
  var dias = {};
  (linhas || []).forEach(function (l) {
    var numero = normalizarWhatsapp(l.whatsapp);
    var nome = String(l.comprador == null ? '' : l.comprador).replace(/\s+/g, ' ').trim();
    if (!numero || !nome) return;
    var dia = diaDe(l.data);
    if (dia === null) dia = -1;
    if (!(numero in dias) || dia >= dias[numero]) { dias[numero] = dia; nomes[numero] = nome; }
  });
  return nomes;
}

/**
 * Só o PRIMEIRO nome, para a página da fidelidade ("Maria, você tem 3 de 10"; pedido do Luciano, 13/12).
 * Nunca sobrenome nem telefone. Se não parecer um nome (número, uma letra só, muito comprido), volta vazio.
 */
function primeiroNome(nome) {
  var p = String(nome == null ? '' : nome).trim().split(/[\s\-–—,.]+/)[0] || '';
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ]{2,20}$/.test(p)) return '';
  return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
}

/** Número no padrão único "(47) 99932-1202" (pedido do Luciano, 13/12). Sem DDD ou incompleto → vazio. */
function numeroPadrao(valor) {
  var n = normalizarWhatsapp(valor);
  return n ? formatarNumero_(n) : '';
}

/** Uma linha do e-mail: "Maria Souza — (47) 99999-1234 — 1 brinde de 60 ml para retirar" (sem nome: só o número). */
function linhaDoAviso(numero, nome, brindes) {
  return (nome ? nome + ' — ' : '') + formatarNumero_(numero) + ' — ' + brindes + (brindes > 1 ? ' brindes' : ' brinde') + ' de 60 ml para retirar';
}

/** Liga/desliga do site (aba Config, B2): "ATIVO" (ou "ATIVADO") liga; vazio, DESATIVADO ou qualquer outra coisa = desligado. */
function siteAtivo(valor) {
  var v = semAcento(valor);
  return v === 'ativo' || v === 'ativado';
}

/** Config B2 = ENCERRANDO: some do menu, mas quem já participava termina os 10 (Luciano 01/01/2027). */
function siteEncerrando(valor) {
  return semAcento(valor) === 'encerrando';
}

/** Sem palavra secreta configurada, aceita; com ela, só o envio com a mesma palavra. */
function palavraConfere(recebida) {
  return !PALAVRA_SECRETA || recebida === PALAVRA_SECRETA;
}

/**
 * Texto que o Excel manda: 1ª linha = palavra secreta; depois uma venda por linha, campos separados por TAB:
 * linha no Excel, Qtd, Tipo, Ml, WhatsApp, Situação, Data Venda, Comprador (o comprador fica só na planilha).
 */
function lerEnvioDoExcel(texto) {
  var partes = String(texto || '').replace(/\r/g, '').split('\n');
  var segredo = partes.shift();
  var linhas = partes.filter(function (p) { return p.trim() !== ''; }).map(function (p) {
    var c = p.split('\t');
    return { linha: c[0], qtd: c[1], tipo: c[2], ml: c[3], whatsapp: c[4], situacao: c[5], data: c[6], comprador: c[7] || '' };
  });
  return { segredo: segredo, linhas: linhas };
}

// ---------------------------------------------------------------------------------------------
// Mensagem de boas-vindas pelo WhatsApp (pedido do Luciano, 12/12/2026)
// Sem emoji no texto: o Excel estraga (o 💛 chegou como "?" no WhatsApp no teste de 12/12).
// Ao salvar o Excel: cliente NOVO com compra que conta para a fidelidade (Pago, perfume de 60/100 ml) →
// aparece uma janelinha no Excel; "Sim" abre o WhatsApp com o texto pronto (o Luciano só aperta enviar).
// Uma vez só por número, nem depois de zerar o ano. Fica anotado na aba "Mensagens".
// Liga/desliga: aba Config, B3 (ATIVO / DESATIVADO).
// ---------------------------------------------------------------------------------------------

/** Endereço da página da fidelidade (www desde 28/12/2026; o endereço antigo, catalogo...workers.dev, continua abrindo). */
var LINK_FIDELIDADE = 'https://www.artesanalblumenau.com.br/#informacoes-fidelidade';
var LINK_ANTIGO = 'https://catalogo.artesanalblumenau.workers.dev/#informacoes-fidelidade';

/**
 * Texto de sempre. O texto que vale fica na aba "Texto da mensagem", B3 (Luciano 25/12/2026: "quero visualizar ele").
 * NOME vira o primeiro nome do cliente e LINK vira o endereço da página. Célula vazia, comprida demais ou erro → este aqui.
 */
var TEXTO_BOAS_VINDAS = 'Oi, NOME! Obrigado pela compra na Artesanal Blumenau!\n\n' +
  'Você já está participando do nosso programa de fidelidade: a cada 10 perfumes de 60 ou 100 ml comprados em um ano, ' +
  'você ganha um perfume de 60 ml de presente.\n\n' +
  'Para ver quantos já tem, é só entrar aqui e digitar o seu WhatsApp:\nLINK';
var LIMITE_TEXTO = 900; // texto maior não cabe no link que o Excel abre

/** O texto pronto para um cliente. Sem nome de verdade (vazio, número, símbolo) → "Oi!" (13/12). Emoji sai: o Excel estraga. */
function mensagemBoasVindas(nome, texto) {
  return montarTexto_(nome, texto, TEXTO_BOAS_VINDAS);
}

function montarTexto_(nome, texto, original) {
  var t = String(texto || '').replace(/\r/g, '').replace(/[\uD800-\uDFFF\u2600-\u27BF\uFE0F\u200D]/g, '').trim();
  if (!t || t.length > LIMITE_TEXTO) t = original;
  var primeiro = primeiroNome(nome);
  t = primeiro ? t.split('NOME').join(primeiro) : t.replace(/,? *NOME/g, '');
  return t.split('LINK').join(LINK_FIDELIDADE);
}

function linkWhatsapp(numero, texto) {
  return 'https://wa.me/55' + numero + '?text=' + encodeURIComponent(texto);
}

/** Números com compra que conta para a fidelidade e que ainda não estão na aba Mensagens (na ordem da planilha). */
function pendentesBoasVindas(linhas, registrados, inicioIso) {
  registrados = registrados || {};
  var inicio = inicioIso ? diaDe(inicioIso) : null;
  var vistos = {};
  var lista = [];
  var nomes = nomesPorNumero(linhas);
  (linhas || []).forEach(function (l) {
    if (semAcento(l.situacao) !== 'pago' || !ehPerfume(l.tipo)) return;
    var ml = parseInt(String(l.ml).replace(/\D/g, ''), 10);
    if (ml !== 60 && ml !== 100) return;
    var numero = normalizarWhatsapp(l.whatsapp);
    var dia = diaDe(l.data);
    if (!numero || dia === null || (inicio !== null && dia < inicio)) return;
    if (vistos[numero] || registrados[numero]) return;
    vistos[numero] = true;
    lista.push({ numero: numero, nome: nomes[numero] || '' });
  });
  return lista;
}

/** Programa encerrado: quem não entrou (ou já terminou) não recebe "você já está participando". */
function recebeBoasVindas(conta, numero) {
  var c = conta.participacao[numero];
  return !!c && c.contou && (!conta.encerrado || c.participando);
}

/** Linhas que vão de volta para o Excel: BOASVINDAS, número, "Nome — (47) 99999-1234", link do WhatsApp. */
function respostaBoasVindas(pendentes, texto) {
  return (pendentes || []).map(function (p) {
    return ['BOASVINDAS', p.numero, (p.nome ? p.nome + ' — ' : '') + formatarNumero_(p.numero), linkWhatsapp(p.numero, mensagemBoasVindas(p.nome, texto))].join('\t');
  }).join('\n');
}

/**
 * Coluna "Fidelidade" do Excel (pedido do Luciano, 13/12): números que receberam a boas-vindas ("Enviada").
 * O Excel escreve "Sim" em todas as linhas desses números. "Não mandar" e "Já era cliente" ficam em branco.
 */
function respostaEnviadas(registrados) {
  return Object.keys(registrados || {}).filter(function (n) { return registrados[n] === 'Enviada'; })
    .map(function (n) { return 'ENVIADA\t' + n; }).join('\n');
}

/** O Excel avisa o que o Luciano escolheu: "#BOASVINDAS <TAB> número <TAB> Enviada | Não mandar". Não é venda. */
function lerMarcacaoBoasVindas(texto) {
  var partes = String(texto || '').replace(/\r/g, '').split('\n');
  var c = (partes[1] || '').split('\t');
  if (c[0] !== '#BOASVINDAS') return null;
  var numero = normalizarWhatsapp(c[1]);
  return numero ? { numero: numero, status: String(c[2] || '').trim() || 'Enviada' } : null;
}

// ---------------------------------------------------------------------------------------------
// Mensagem de quem completou 10 perfumes (pedido do Luciano, 25/12/2026)
// Igual à boas-vindas: janelinha no Excel, "Sim" abre o WhatsApp com o texto pronto. O prazo de 30 dias corridos conta
// do dia da mensagem e fica na aba "Brindes" (a página da fidelidade mostra a mesma data). Uma mensagem por brinde ganho.
// Liga/desliga: aba Config, B4 (ATIVO / DESATIVADO).
// ---------------------------------------------------------------------------------------------

/** O texto que vale fica na aba "Texto da mensagem", B11. NOME, PRESENTE e DATA são trocados sozinhos. */
var TEXTO_BRINDE = 'Oi, NOME! Parabéns, você completou 10 perfumes na Artesanal Blumenau e ganhou PRESENTE de presente!\n\n' +
  'Você tem ' + DIAS_PARA_RETIRAR + ' dias corridos, até o dia DATA, para retirar ou combinar a retirada. É só responder esta mensagem.';

function dataBr(iso) {
  return String(iso || '').split('-').reverse().join('/');
}

function mensagemBrinde(nome, quantos, prazoIso, texto) {
  return montarTexto_(nome, texto, TEXTO_BRINDE)
    .split('PRESENTE').join(quantos > 1 ? quantos + ' perfumes de 60 ml' : 'um perfume de 60 ml')
    .split('DATA').join(dataBr(prazoIso));
}

/**
 * Quem tem brinde para retirar e ainda não teve a mensagem dele. registros = linhas da aba Brindes
 * ([{ numero, status, prazo, ate }], ate = até qual brinde do cliente aquela mensagem vale: 1º, 2º...).
 */
function pendentesBrinde(conta, nomes, registros) {
  return Object.keys(conta.ganhos).filter(function (n) { return conta.clientes[n].brindesDisponiveis > 0; }).map(function (n) {
    var ja = conta.ganhos[n] - conta.clientes[n].brindesDisponiveis; // os retirados não precisam de mensagem
    registros.forEach(function (r) { if (r.numero === n) ja = Math.max(ja, r.ate); });
    return { numero: n, nome: nomes[n] || '', ate: conta.ganhos[n], quantos: conta.ganhos[n] - ja };
  }).filter(function (p) { return p.quantos > 0; });
}

/** Para o Excel: BRINDE, número, "Nome — (47) 99999-1234", link do WhatsApp, nº do brinde, prazo (AAAA-MM-DD). */
function respostaBrindes(pendentes, hojeIso, texto) {
  var prazo = isoDe(diaDe(hojeIso) + DIAS_PARA_RETIRAR);
  return pendentes.map(function (p) {
    return ['BRINDE', p.numero, (p.nome ? p.nome + ' — ' : '') + formatarNumero_(p.numero),
      linkWhatsapp(p.numero, mensagemBrinde(p.nome, p.quantos, prazo, texto)), p.ate, prazo].join('\t');
  }).join('\n');
}

/** O Excel avisa a escolha: "#BRINDE <TAB> número <TAB> Enviada | Não mandar <TAB> nº do brinde <TAB> prazo". */
function lerMarcacaoBrinde(texto) {
  var c = (String(texto || '').replace(/\r/g, '').split('\n')[1] || '').split('\t');
  var numero = normalizarWhatsapp(c[1]);
  if (c[0] !== '#BRINDE' || !numero) return null;
  var status = String(c[2] || '').trim() || 'Enviada';
  return { numero: numero, status: status, ate: Math.max(1, Math.floor(Number(c[3])) || 1),
    prazo: status === 'Enviada' && diaDe(c[4]) !== null ? String(c[4]).trim() : '' };
}

/** O prazo que a página mostra: o da mensagem mais antiga cujo brinde ainda não foi retirado. Sem mensagem → null. */
function prazoParaRetirar(numero, conta, registros) {
  var c = conta.clientes[numero];
  if (!c || !(c.brindesDisponiveis > 0)) return null;
  var retirados = conta.ganhos[numero] - c.brindesDisponiveis;
  var dias = registros.filter(function (r) { return r.numero === numero && r.ate > retirados && diaDe(r.prazo) !== null; })
    .sort(function (a, b) { return a.ate - b.ate; }).map(function (r) { return diaDe(r.prazo); });
  return dias.length ? isoDe(dias[0]) : null;
}

/** Coluna "Situação" da aba Brindes. Vencido não perde o brinde: é só o aviso para o Luciano decidir. */
function situacaoDoBrinde(r, conta, hojeIso) {
  var c = conta.clientes[r.numero];
  if (!c || !conta.ganhos[r.numero]) return '';
  if (r.ate <= conta.ganhos[r.numero] - c.brindesDisponiveis) return 'Retirado';
  var prazo = diaDe(r.prazo);
  return prazo !== null && diaDe(hojeIso) > prazo ? 'PRAZO VENCIDO (você decide)' : 'Falta retirar';
}

// ---------------------------------------------------------------------------------------------
// Parte do Google (planilha, e-mail, endereço da Web)
// ---------------------------------------------------------------------------------------------

// Pedido do Luciano (10/12, 22h): o nome do comprador na 1ª coluna; a linha do Excel vai para o fim (os Avisos usam).
var CABECALHO_VENDAS = ['Comprador', 'Qtd', 'Tipo', 'Ml', 'WhatsApp', 'Situação', 'Data Venda', 'Linha no Excel'];

function hojeIso_() {
  return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
}

function inicioIso_(planilha) {
  var aba = planilha.getSheetByName('Config');
  if (!aba) return '';
  var v = aba.getRange('B1').getValue();
  if (v instanceof Date) return Utilities.formatDate(v, 'America/Sao_Paulo', 'yyyy-MM-dd');
  return diaDe(String(v).trim()) === null ? '' : String(v).trim();
}

/** Cria a aba Config na 1ª vez (começa DESATIVADO) e devolve se a fidelidade está ligada no site. */
function config_(planilha, criar) {
  var aba = planilha.getSheetByName('Config');
  if (!aba && !criar) return false;
  if (!aba) aba = planilha.insertSheet('Config');
  if (criar) {
    if (aba.getRange('A1').getValue() === '') aba.getRange('A1').setValue('Data de início (opcional)');
    if (['', 'Fidelidade no site (ATIVO ou DESATIVADO)'].indexOf(aba.getRange('A2').getValue()) >= 0) aba.getRange('A2').setValue(ROTULO_B2);
    if (String(aba.getRange('B2').getValue()).trim() === '') aba.getRange('B2').setValue('DESATIVADO');
    if (aba.getRange('A3').getValue() === '') aba.getRange('A3').setValue('Mensagem de boas-vindas no Excel (ATIVO ou DESATIVADO)');
    if (String(aba.getRange('B3').getValue()).trim() === '') aba.getRange('B3').setValue('ATIVO');
    if (aba.getRange('A4').getValue() === '') aba.getRange('A4').setValue('Mensagem dos 10 perfumes no Excel (ATIVO ou DESATIVADO)');
    if (String(aba.getRange('B4').getValue()).trim() === '') aba.getRange('B4').setValue('ATIVO');
    caixaDeSelecao_(aba);
    anotarEncerramento_(aba);
  }
  return siteAtivo(aba.getRange('B2').getDisplayValue());
}

var ROTULO_B2 = 'Fidelidade no site (ATIVO, ENCERRANDO ou DESATIVADO)';

// ---------------------------------------------------------------- encerramento (Luciano 01/01/2027)
// Config, linha 6 em diante: uma linha por encerramento, escrita sozinha quando ele troca a B2. As datas podem ser
// mudadas à mão. As antigas têm de ficar: a conta é refeita do zero a cada salvamento e precisa saber quando fechou.
var LINHA_ENCERRAMENTOS = 8;
var MAXIMO_ENCERRAMENTOS = 20;

function lerEncerramentos_(aba) {
  var iso = function (v) {
    if (v instanceof Date) return Utilities.formatDate(v, 'America/Sao_Paulo', 'yyyy-MM-dd');
    var dia = diaDe(v);
    return dia === null ? '' : isoDe(dia);
  };
  return aba.getRange(LINHA_ENCERRAMENTOS, 1, MAXIMO_ENCERRAMENTOS, 2).getValues().map(function (l, i) {
    return { linha: LINHA_ENCERRAMENTOS + i, ultimo: iso(l[0]), volta: iso(l[1]), livre: String(l[0]).trim() === '' && String(l[1]).trim() === '' };
  });
}

/** O que a conta usa. Trocou a B2 e a data ainda não foi anotada → vale hoje. */
function encerramentos_(planilha) {
  var aba = planilha.getSheetByName('Config');
  if (!aba) return [];
  var b2 = aba.getRange('B2').getDisplayValue();
  var lista = lerEncerramentos_(aba).filter(function (p) { return p.ultimo; });
  var abertos = lista.filter(function (p) { return !p.volta; });
  if (siteEncerrando(b2) && !abertos.length) lista.push({ ultimo: hojeIso_(), volta: '' });
  if (siteAtivo(b2)) abertos.forEach(function (p) { p.volta = hojeIso_(); });
  return lista;
}

/** ENCERRANDO → anota o dia; ATIVO de novo → anota a volta (no mesmo dia foi engano: a linha some). DESATIVADO não muda nada. */
function anotarEncerramento_(aba) {
  var b2 = aba.getRange('B2').getDisplayValue();
  var hoje = hojeIso_();
  var linhas = lerEncerramentos_(aba);
  var abertos = linhas.filter(function (p) { return p.ultimo && !p.volta; });
  if (siteEncerrando(b2) && !abertos.length) {
    var vaga = linhas.filter(function (p) { return p.livre; })[0];
    if (!vaga) return;
    aba.getRange('A6').setValue('Encerramentos da fidelidade (preenchido sozinho; pode corrigir a data, não apague as antigas)');
    aba.getRange(LINHA_ENCERRAMENTOS - 1, 1, 1, 2).setValues([['Último dia para entrar', 'Voltou em (vazio = continua encerrado)']]).setFontWeight('bold');
    aba.getRange(vaga.linha, 1).setValue("'" + dataBr(hoje));
  } else if (siteAtivo(b2)) {
    abertos.forEach(function (p) {
      if (diaDe(p.ultimo) >= diaDe(hoje)) aba.getRange(p.linha, 1, 1, 2).setValues([['', '']]);
      else aba.getRange(p.linha, 2).setValue("'" + dataBr(hoje));
    });
  }
}

/** Roda sozinho quando ele troca a B2 da Config. */
function onEdit(e) {
  if (!e || !e.range || e.range.getSheet().getName() !== 'Config' || e.range.getRow() !== 2 || e.range.getColumn() !== 2) return;
  anotarEncerramento_(e.range.getSheet());
}

/** A conta com tudo o que está na planilha (data de início e encerramentos). */
function contaDaPlanilha_(planilha, linhas) {
  return calcularFidelidade(linhas, hojeIso_(), inicioIso_(planilha), encerramentos_(planilha));
}

/** B2 vira uma caixa de seleção (pedido do Luciano, 10/12 23h): é só clicar e escolher. ENCERRANDO só existe na B2. */
function caixaDeSelecao_(aba) {
  aba.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['ATIVO', 'ENCERRANDO', 'DESATIVADO'], true).setAllowInvalid(false).build());
  var regra = SpreadsheetApp.newDataValidation().requireValueInList(['ATIVO', 'DESATIVADO'], true).setAllowInvalid(false).build();
  aba.getRange('B3').setDataValidation(regra);
  aba.getRange('B4').setDataValidation(regra);
}

// ---------------------------------------------------------------- aba "Texto da mensagem" (Luciano 25/12/2026)
var ABA_TEXTO = 'Texto da mensagem';

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Fidelidade AB').addItem('Ver os textos das mensagens', 'verTextoDaMensagem').addToUi();
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  try { prepararTexto_(planilha); } catch (erro) { /* o menu cria depois */ }
  try { if (planilha.getSheetByName('Config')) config_(planilha, true); } catch (erro) { /* a caixa da B2 entra no próximo salvamento */ }
  try { // "PRAZO VENCIDO" aparece só de abrir a planilha, sem esperar o Excel
    if (planilha.getSheetByName('Brindes')) atualizarBrindes_(planilha, contaDaPlanilha_(planilha, lerVendasGuardadas_(planilha)));
  } catch (erro) { /* atualiza no próximo salvamento */ }
}

function verTextoDaMensagem() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  planilha.setActiveSheet(prepararTexto_(planilha));
}

/** Cria a aba na 1ª vez, com os textos de sempre. Bloco que já existe → não mexe (nunca troca o texto do Luciano). */
function prepararTexto_(planilha) {
  var aba = planilha.getSheetByName(ABA_TEXTO);
  if (aba) {
    if (String(aba.getRange('A9').getDisplayValue()).trim() === '') blocoDoBrinde_(aba);
    ['B4', 'B12'].forEach(function (c) { // só o "Como a Maria recebe": aba criada antes de 28/12 mostrava o endereço antigo
      var f = aba.getRange(c).getFormula();
      if (typeof f === 'string' && f.indexOf(LINK_ANTIGO) >= 0) aba.getRange(c).setFormula(f.split(LINK_ANTIGO).join(LINK_FIDELIDADE));
    });
    return aba;
  }
  var ativa = planilha.getActiveSheet();
  aba = planilha.insertSheet(ABA_TEXTO, planilha.getSheets().length); // no fim, sem mudar a ordem das outras
  aba.getRange('A1').setValue('Mensagem de boas-vindas que o cliente recebe no WhatsApp').setFontWeight('bold').setFontSize(13);
  aba.getRange('A2').setValue('Quer mudar? Escreva na célula B3. NOME vira o nome do cliente e LINK vira o endereço da página: deixe os dois em letra maiúscula. Sem emoji. Vazia = vai o texto original.');
  aba.getRange('A3').setValue('Texto (pode mudar)');
  aba.getRange('B3').setValue(TEXTO_BOAS_VINDAS).setBackground('#fff8e1');
  aba.getRange('A4').setValue('Como a Maria recebe');
  aba.getRange('B4').setFormula('=IF(TRIM(B3)="";"Vazio: vai o texto original, da linha 7.";SUBSTITUTE(SUBSTITUTE(B3;"NOME";"Maria");"LINK";"' + LINK_FIDELIDADE + '"))');
  aba.getRange('A5').setValue('Está certo?');
  aba.getRange('B5').setFormula('=IF(TRIM(B3)="";"OK, vai o texto original.";IF(LEN(B3)>' + LIMITE_TEXTO + ';"ATENÇÃO: passou de ' + LIMITE_TEXTO + ' letras. Vai o texto original.";IF(ISERROR(FIND("LINK";B3));"ATENÇÃO: falta a palavra LINK. O cliente não recebe o endereço da página.";"OK")))');
  aba.getRange('A7').setValue('Texto original (para copiar, se precisar)');
  aba.getRange('B7').setValue(TEXTO_BOAS_VINDAS).setFontColor('#777777');
  aba.getRange('A3:A7').setFontWeight('bold');
  aba.getRange('A3:B7').setWrap(true).setVerticalAlignment('top');
  blocoDoBrinde_(aba);
  aba.setColumnWidth(1, 210);
  aba.setColumnWidth(2, 640);
  if (ativa) planilha.setActiveSheet(ativa); // criar a aba não tira ele da que estava olhando
  return aba;
}

/** Linhas 9 a 15 da mesma aba: a mensagem de quem completou 10 perfumes (Luciano 25/12/2026). */
function blocoDoBrinde_(aba) {
  var dia = '(TODAY()+' + DIAS_PARA_RETIRAR + ')';
  var data = 'RIGHT("0"&DAY' + dia + ';2)&"/"&RIGHT("0"&MONTH' + dia + ';2)&"/"&YEAR' + dia;
  aba.getRange('A9').setValue('Mensagem para quem completou 10 perfumes').setFontWeight('bold').setFontSize(13);
  aba.getRange('A10').setValue('Quer mudar? Escreva na célula B11. NOME vira o nome do cliente, PRESENTE vira "um perfume de 60 ml" e DATA vira o último dia para retirar (' + DIAS_PARA_RETIRAR + ' dias depois da mensagem). Deixe os três em letra maiúscula. Sem emoji. Vazia = vai o texto original.');
  aba.getRange('A11').setValue('Texto (pode mudar)');
  aba.getRange('B11').setValue(TEXTO_BRINDE).setBackground('#fff8e1');
  aba.getRange('A12').setValue('Como a Maria recebe (mandando hoje)');
  aba.getRange('B12').setFormula('=IF(TRIM(B11)="";"Vazio: vai o texto original, da linha 15.";SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(B11;"NOME";"Maria");"LINK";"' + LINK_FIDELIDADE + '");"PRESENTE";"um perfume de 60 ml");"DATA";' + data + '))');
  aba.getRange('A13').setValue('Está certo?');
  aba.getRange('B13').setFormula('=IF(TRIM(B11)="";"OK, vai o texto original.";IF(LEN(B11)>' + LIMITE_TEXTO + ';"ATENÇÃO: passou de ' + LIMITE_TEXTO + ' letras. Vai o texto original.";IF(ISERROR(FIND("DATA";B11));"ATENÇÃO: falta a palavra DATA. O cliente não fica sabendo até quando pode retirar.";"OK")))');
  aba.getRange('A15').setValue('Texto original (para copiar, se precisar)');
  aba.getRange('B15').setValue(TEXTO_BRINDE).setFontColor('#777777');
  aba.getRange('A11:A15').setFontWeight('bold');
  aba.getRange('A11:B15').setWrap(true).setVerticalAlignment('top');
}

/** O texto da B3 (ou de outra célula); sem a aba ou com erro → '' (vale o texto de sempre). */
function textoDaPlanilha_(planilha, celula) {
  try {
    var aba = planilha.getSheetByName(ABA_TEXTO);
    return aba ? String(aba.getRange(celula || 'B3').getDisplayValue()) : '';
  } catch (erro) { return ''; }
}

/** Para rodar 1 vez no editor (Executar → prepararConfig): cria a aba Config e a caixa de seleção sem precisar salvar o Excel. */
function prepararConfig() {
  config_(SpreadsheetApp.getActiveSpreadsheet(), true);
}

function aba_(planilha, nome) {
  return planilha.getSheetByName(nome) || planilha.insertSheet(nome);
}

function lerVendasGuardadas_(planilha) {
  var aba = planilha.getSheetByName('Vendas');
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, 8).getDisplayValues().map(function (r) {
    return { comprador: r[0], qtd: r[1], tipo: r[2], ml: r[3], whatsapp: r[4], situacao: r[5], data: r[6], linha: r[7] };
  });
}

function formatarNumero_(n) {
  return '(' + n.slice(0, 2) + ') ' + n.slice(2, n.length - 4) + '-' + n.slice(-4);
}

/** O Excel chama isto ao salvar. */
function doPost(e) {
  var conteudo = e && e.postData ? e.postData.contents : '';
  var envio = lerEnvioDoExcel(conteudo);
  if (!palavraConfere(envio.segredo)) {
    return ContentService.createTextOutput('ERRO: palavra secreta diferente');
  }
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var planilha = SpreadsheetApp.getActiveSpreadsheet();
    // Boas-vindas: o Excel só está avisando o que o Luciano escolheu na janelinha (não mexe nas vendas).
    var marcacao = lerMarcacaoBoasVindas(conteudo);
    if (marcacao) {
      anotarMensagem_(planilha, marcacao.numero, '', marcacao.status);
      return ContentService.createTextOutput('OK anotado');
    }
    var brinde = lerMarcacaoBrinde(conteudo);
    if (brinde) {
      anotarBrinde_(planilha, brinde);
      return ContentService.createTextOutput('OK anotado');
    }
    config_(planilha, true);
    try { prepararTexto_(planilha); } catch (erro) { /* a aba do texto nunca atrapalha a contagem */ }
    // 1. Substitui a lista inteira (nunca soma em dobro).
    var vendas = aba_(planilha, 'Vendas');
    vendas.clearContents();
    var valores = [CABECALHO_VENDAS].concat(envio.linhas.map(function (l) {
      return [l.comprador, l.qtd, l.tipo, l.ml, "'" + (numeroPadrao(l.whatsapp) || l.whatsapp), l.situacao, "'" + l.data, l.linha]; // número no padrão (13/12)
    }));
    vendas.getRange(1, 1, valores.length, 8).setValues(valores);
    // 2. Saldos e avisos.
    var conta = contaDaPlanilha_(planilha, envio.linhas);
    escreverSaldos_(planilha, conta);
    avisarQuemChegouA10_(conta, nomesPorNumero(envio.linhas));
    var extra = boasVindasLigada_(planilha) ? respostaBoasVindas(clientesNovos_(planilha, envio.linhas), textoDaPlanilha_(planilha)) : '';
    var marcadas = respostaEnviadas(registradosBoasVindas_(planilha) || {}); // coluna "Fidelidade" do Excel = "Sim"
    var premiados = '';
    try { // mensagem dos 10 perfumes: um erro aqui nunca atrapalha a contagem
      atualizarBrindes_(planilha, conta);
      if (mensagemLigada_(planilha, 'B4')) {
        premiados = respostaBrindes(pendentesBrinde(conta, nomesPorNumero(envio.linhas), registrosBrinde_(planilha)), hojeIso_(), textoDaPlanilha_(planilha, 'B11'));
      }
    } catch (erro) { premiados = ''; }
    var resto = [extra, premiados, marcadas].filter(function (s) { return s; }).join('\n');
    return ContentService.createTextOutput('OK ' + envio.linhas.length + ' vendas' + (resto ? '\n' + resto : ''));
  } finally {
    lock.releaseLock();
  }
}

function escreverSaldos_(planilha, conta) {
  var saldos = aba_(planilha, 'Saldos');
  saldos.clear();
  var linhas = [['WhatsApp', 'Perfumes na contagem', 'Brindes para retirar', 'Faltam para o próximo', 'Prazo para completar os 10', 'Participando']];
  Object.keys(conta.clientes).sort(function (a, b) { return conta.clientes[b].saldo - conta.clientes[a].saldo; }).forEach(function (n) {
    var c = conta.clientes[n];
    var caixinha = conta.participacao[n];
    if (c.brindesDisponiveis === 0 && (caixinha.foraDoPrograma || (conta.encerrado && !caixinha.participando))) return; // encerrado: só quem ainda está no meio ou tem brinde
    linhas.push([formatarNumero_(n), c.saldo, c.brindesDisponiveis, c.faltam,
      c.proximoVencimento ? 'até ' + c.proximoVencimento.data.split('-').reverse().join('/') : '',
      caixinha.participando ? (conta.encerrado ? 'Sim, até fechar 10' : 'Sim') : conta.encerrado ? 'Terminou (falta retirar o brinde)' : 'Volta na próxima compra']);
  });
  saldos.getRange(1, 1, linhas.length, 6).setValues(linhas);
  saldos.getRange(1, 1, 1, 6).setFontWeight('bold');
  for (var i = 1; i < linhas.length; i++) {
    if (linhas[i][2] > 0) saldos.getRange(i + 1, 1, 1, 6).setBackground('#fde68a');
  }
  // Histórico (pedido do Luciano): fica registrado quando zerou por prazo, quando ganhou e quando retirou.
  var hist = aba_(planilha, 'Histórico');
  hist.clear();
  var linhasHist = [['Data', 'WhatsApp', 'O que aconteceu']].concat((conta.historico || []).slice().sort(function (a, b) {
    return a.data < b.data ? 1 : a.data > b.data ? -1 : 0;
  }).map(function (h) { return ["'" + h.data.split('-').reverse().join('/'), formatarNumero_(h.numero), h.evento]; }));
  hist.getRange(1, 1, linhasHist.length, 3).setValues(linhasHist);
  hist.getRange(1, 1, 1, 3).setFontWeight('bold');
  var avisos = aba_(planilha, 'Avisos');
  avisos.clear();
  var av = [['Avisos da última atualização (' + hojeIso_().split('-').reverse().join('/') + ')']].concat(
    conta.avisos.length ? conta.avisos.map(function (a) { return [a]; }) : [['Nenhum aviso.']]);
  avisos.getRange(1, 1, av.length, 1).setValues(av);
}

/** E-mail para o Luciano só na PRIMEIRA vez que um número passa a ter brinde para retirar. */
function avisarQuemChegouA10_(conta, nomes) {
  nomes = nomes || {};
  var props = PropertiesService.getScriptProperties();
  var jaAvisados = JSON.parse(props.getProperty('AVISADOS') || '{}');
  var novos = [];
  var agora = {};
  Object.keys(conta.clientes).forEach(function (n) {
    var b = conta.clientes[n].brindesDisponiveis;
    if (b > 0) {
      agora[n] = b;
      if (!(jaAvisados[n] >= b)) novos.push(linhaDoAviso(n, nomes[n], b));
    }
  });
  props.setProperty('AVISADOS', JSON.stringify(agora));
  if (novos.length) {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Fidelidade AB: cliente atingiu 10 perfumes',
      'Clientes com brinde liberado:\n\n' + novos.join('\n') + '\n\nQuando entregar, lance no Excel com SITUAÇÃO "Brinde".');
  }
}

/** Config B3: ATIVO (ou vazio, na 1ª vez) = a janelinha aparece no Excel; DESATIVADO = não aparece. */
function boasVindasLigada_(planilha) {
  return mensagemLigada_(planilha, 'B3');
}

function mensagemLigada_(planilha, celula) {
  var aba = planilha.getSheetByName('Config');
  var v = aba ? String(aba.getRange(celula).getDisplayValue()).trim() : '';
  return v === '' || siteAtivo(v);
}

// ---------------------------------------------------------------- aba "Brindes" (Luciano 25/12/2026)
// Uma linha por mensagem dos 10 perfumes. "Retirar até" pode ser mudada à mão (dar mais prazo): o site mostra a data nova.
// Para o Excel perguntar de novo, é só apagar a linha.
var CABECALHO_BRINDES = ['WhatsApp', 'Comprador', 'Data da mensagem', 'O que aconteceu', 'Retirar até (pode mudar)', 'Brinde nº', 'Situação'];

function registrosBrinde_(planilha) {
  var aba = planilha.getSheetByName('Brindes');
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, 7).getDisplayValues().map(function (l, i) {
    return { linha: i + 2, numero: normalizarWhatsapp(l[0]), status: l[3], prazo: l[4], ate: Math.max(1, Math.floor(Number(l[5])) || 1) };
  }).filter(function (r) { return r.numero; });
}

function anotarBrinde_(planilha, m) {
  var aba = planilha.getSheetByName('Brindes');
  if (!aba) {
    aba = planilha.insertSheet('Brindes');
    aba.getRange(1, 1, 1, 7).setValues([CABECALHO_BRINDES]).setFontWeight('bold');
    [130, 180, 140, 120, 170, 80, 210].forEach(function (largura, i) { aba.setColumnWidth(i + 1, largura); });
  }
  if (registrosBrinde_(planilha).some(function (r) { return r.numero === m.numero && r.ate >= m.ate; })) return; // já anotado
  aba.getRange(aba.getLastRow() + 1, 1, 1, 7).setValues([[formatarNumero_(m.numero), nomesPorNumero(lerVendasGuardadas_(planilha))[m.numero] || '',
    Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), m.status, m.prazo ? "'" + dataBr(m.prazo) : '', m.ate, 'Falta retirar']]);
}

/** Refaz só a coluna "Situação" (vencido fica vermelho). */
function atualizarBrindes_(planilha, conta) {
  var aba = planilha.getSheetByName('Brindes');
  if (!aba) return;
  registrosBrinde_(planilha).forEach(function (r) {
    var s = situacaoDoBrinde(r, conta, hojeIso_());
    aba.getRange(r.linha, 7).setValue(s).setBackground(/^PRAZO VENCIDO/.test(s) ? '#f8b4b4' : s === 'Falta retirar' ? '#fde68a' : null);
  });
}

var CABECALHO_MENSAGENS = ['WhatsApp', 'Comprador', 'Data', 'O que aconteceu'];

/** Aba "Mensagens": um número por linha. Para mandar de novo para alguém, é só apagar a linha dele. */
function registradosBoasVindas_(planilha) {
  var aba = planilha.getSheetByName('Mensagens');
  if (!aba) return null;
  var r = {};
  if (aba.getLastRow() >= 2) {
    aba.getRange(2, 1, aba.getLastRow() - 1, 4).getDisplayValues().forEach(function (l) {
      var n = normalizarWhatsapp(l[0]);
      if (n) r[n] = l[3] || 'Enviada';
    });
  }
  return r;
}

function anotarMensagem_(planilha, numero, nome, status) {
  var aba = planilha.getSheetByName('Mensagens');
  if (!aba) {
    aba = planilha.insertSheet('Mensagens');
    aba.getRange(1, 1, 1, 4).setValues([CABECALHO_MENSAGENS]).setFontWeight('bold');
  }
  if (!nome) nome = nomesPorNumero(lerVendasGuardadas_(planilha))[numero] || '';
  var registrados = registradosBoasVindas_(planilha) || {};
  if (registrados[numero]) return; // já anotado: não repete
  aba.appendRow([formatarNumero_(numero), nome, Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), status]);
}

/**
 * Clientes novos para a janelinha do Excel. Na 1ª vez (a aba Mensagens ainda não existe), quem já está na planilha
 * é anotado como "Já era cliente" e não recebe (decisão padrão de 12/12; o Luciano pode apagar linhas para mandar).
 */
function clientesNovos_(planilha, linhas) {
  var inicio = inicioIso_(planilha);
  var registrados = registradosBoasVindas_(planilha);
  if (registrados === null) {
    var aba = planilha.insertSheet('Mensagens');
    var antigos = pendentesBoasVindas(linhas, {}, inicio);
    var agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    var valores = [CABECALHO_MENSAGENS].concat(antigos.map(function (p) { return [formatarNumero_(p.numero), p.nome, agora, 'Já era cliente']; }));
    aba.getRange(1, 1, valores.length, 4).setValues(valores);
    aba.getRange(1, 1, 1, 4).setFontWeight('bold');
    return [];
  }
  var conta = contaDaPlanilha_(planilha, linhas);
  return pendentesBoasVindas(linhas, registrados, inicio).filter(function (p) { return recebeBoasVindas(conta, p.numero); });
}

/** O site chama isto: ?status=1 → se está ligada; ?numero=47999991234 → só a contagem daquele número. */
function doGet(e) {
  var p = e && e.parameter ? e.parameter : {};
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var ativo = config_(planilha, false);
  var abaConfig = planilha.getSheetByName('Config');
  var encerrando = !!abaConfig && siteEncerrando(abaConfig.getRange('B2').getDisplayValue());
  var numero = normalizarWhatsapp(p.numero);
  var resposta;
  if (p.status) {
    resposta = { ok: true, ativo: ativo, inicio: inicioIso_(planilha) || null };
    if (encerrando) resposta.encerrando = true;
  } else if (!ativo && !encerrando) {
    resposta = { ok: false, erro: 'desativado' };
  } else if (!numero) {
    resposta = { ok: false, erro: 'numero-invalido' };
  } else {
    var vendas = lerVendasGuardadas_(planilha);
    var conta = contaDaPlanilha_(planilha, vendas);
    var c = conta.clientes[numero];
    var caixinha = conta.participacao[numero];
    if (c && c.brindesDisponiveis === 0 && (caixinha.foraDoPrograma || (encerrando && !caixinha.participando))) c = null; // não participa (ou já terminou)
    var prazoRetirada = null;
    try { prazoRetirada = prazoParaRetirar(numero, conta, registrosBrinde_(planilha)); } catch (erro) { /* sem a data, o resto responde igual */ }
    resposta = c
      ? { ok: true, encontrado: true, saldo: c.saldo, brindesDisponiveis: c.brindesDisponiveis, progresso: c.progresso, faltam: c.faltam, proximoVencimento: c.proximoVencimento,
          prazoRetirada: prazoRetirada, // só a data
          nome: primeiroNome(nomesPorNumero(vendas)[numero]) } // só o primeiro nome (13/12)
      : { ok: true, encontrado: false };
    if (encerrando) resposta.encerrando = true;
  }
  return ContentService.createTextOutput(JSON.stringify(resposta)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Para ver o e-mail do brinde de novo (Executar → testarEmailBrinde): manda para você a lista de TODOS que têm
 * brinde para retirar agora, com nome e WhatsApp, mesmo os que já foram avisados antes. Não mexe nas abas.
 */
function testarEmailBrinde() {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var linhas = lerVendasGuardadas_(planilha);
  var conta = contaDaPlanilha_(planilha, linhas);
  var nomes = nomesPorNumero(linhas);
  var lista = Object.keys(conta.clientes).filter(function (n) { return conta.clientes[n].brindesDisponiveis > 0; })
    .map(function (n) { return linhaDoAviso(n, nomes[n], conta.clientes[n].brindesDisponiveis); });
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Fidelidade AB (teste): clientes com brinde para retirar',
    (lista.length ? 'Clientes com brinde liberado:\n\n' + lista.join('\n') : 'Nenhum cliente com brinde para retirar agora.') +
    '\n\nQuando entregar, lance no Excel com SITUAÇÃO "Brinde".');
}

/** Para testar no editor do Google: Executar → testarComExemplo. Não mexe nas abas. */
function testarComExemplo() {
  var r = calcularFidelidade([
    { linha: 3001, qtd: 6, tipo: 'Perfume Unissex', ml: 60, whatsapp: '(47) 99999-1234', situacao: 'Pago', data: '2026-12-01' },
    { linha: 3002, qtd: 6, tipo: 'Perfume Feminino', ml: 100, whatsapp: '47 999991234', situacao: 'Pago', data: '2026-12-05' },
    { linha: 3003, qtd: 1, tipo: 'Perfume Feminino', ml: 60, whatsapp: '47999991234', situacao: 'Brinde', data: '2026-12-06' },
  ], hojeIso_(), '');
  Logger.log(JSON.stringify(r)); // esperado: ganhou 1 brinde com 12, retirou; contagem 2 até 01/12/2027
}
