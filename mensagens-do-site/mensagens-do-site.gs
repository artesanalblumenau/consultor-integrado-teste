// Planilha "MENSAGENS DO SITE" (Google) — Extensões → Apps Script. Cópia guardada em 17/12/2026, colada pelo Luciano.
// Usada pelo site do consultor E pelo catálogo oficial: título da aba, letreiros PC/celular, rodapés e
// liga/desliga do consultor (linha "Consultor", coluna STATUS; lido pelo Worker em worker/consultorSheetSwitch.ts).
// Colunas: A campo | B mensagem | C tamanho | D status (ativo/desativado) | E tempo do letreiro (10 a 180 s).
// Caixa seletora no STATUS (Luciano 27/12/2026): ATIVO ou DESATIVADO em todas as linhas de liga e desliga da 1ª aba, colocada sozinha ao abrir
// a planilha (caixasDaPrimeiraAba_). Só ATIVO liga. 
// "Ver parecidos" (Luciano 01/01/2027): D = ATIVO ou DESATIVADO (o botão some dos perfumes). A linha é criada sozinha ao abrir, embaixo do Consultor.
// Página1 em qualquer lugar da fila de abas (Luciano 27/12/2026): abaDoSite_ acha pelo que está escrito, também para o site (doGet). Precisa de Nova versão.
// Frete (Luciano, 17/12/2026; lido pelo Worker em worker/freteConfig.ts):
//   "Frete"            D = ATIVO (cálculo do frete no carrinho para todos) ou DESATIVADO (só com ?frete=teste)
//   "Frete 1 frasco"   B = Peso 0,30 | A 9 | L 14 | C 18   (peso em kg; A altura, L largura, C comprimento, em cm)
//   "Frete 2 frascos"  B = Peso 0,60 | A 9 | L 14 | C 18
//   "Frete 3 frascos" ... até "Frete 10 frascos": é só inserir a linha; o cliente só vê as quantidades que têm linha
//   "Frete serviços"   B = PAC, SEDEX, Package Centralizado, J&T, Loggi   (vazio = Correios, Jadlog, J&T e Loggi, todas as modalidades)
//   Frete no carrinho (Luciano, 18/12/2026): o site soma o peso pelos frascos do carrinho:
//   "Frete peso 60 ml"   B = 0,15   (kg de 1 frasco de 60 ml cheio)
//   "Frete peso 100 ml"  B = 0,22   (kg de 1 frasco de 100 ml cheio)
//   "Frete peso caixa"   B = 0,08   (kg da caixa vazia com a proteção)
//   Velas (Luciano, 28/12/2026): "Frete peso vela 90 g", "Frete peso vela 140 g" e "Frete peso vela 180 g"  B = kg de 1 vela com a proteção.
//                                 Sem a linha, ou escrita errado, o site usa o peso medido em 28/12 (0,155 / 0,195 / 0,36).
//   Com os 3 pesos certos, o "Peso" das linhas "Frete N frascos" não é usado (ficam só as medidas e o seguro).
//   Caixas por faixa (Luciano, 18/12/2026), SÓ medidas (o peso vem das 3 linhas acima):
//   "Frete caixa até 3 frascos"   B = A 9 | L 14 | C 18   (1 a 3 frascos)
//   "Frete caixa até 10 frascos"  B = medidas da caixa grande (4 a 10 frascos). Enquanto estiver "A __ | L __ | C __",
//                                 com 4 ou mais frascos o site diz que o frete é combinado pelo WhatsApp.
//   Mudou a caixa? Troque as medidas. Outra caixa? Crie outra linha "Frete caixa até N frascos".
//   Com essas linhas, as antigas "Frete 1 frasco" / "Frete 2 frascos" não valem mais (pode apagar).
//   "Frete seguro" = só lembrete: o SEGURO É AUTOMÁTICO (o site declara o valor dos perfumes do carrinho).
// Menu "Frete AB" → "Preparar linhas do frete" cria as linhas do frete que faltarem (inclusive as 3 de peso). A coluna F avisa se algo está escrito errado.
// INFORMAÇÕES E WHATSAPP (Luciano, 24/12/2026): aba "Informações" (menu "Informações AB"); explicação no fim deste código.
// BANNERS (Luciano, 25/12/2026): aba "Banners" (menu "Banners AB"): os banners 1 a 10, cada um com Início e Fim; explicação no fim deste código.
// TEMAS POR DATA (Luciano, 19/12/2026; lido pela página, bloco "MOTOR DE TEMAS" do public/site/index.html):
//   Aba "Temas" (criada pelo menu "Temas AB" → "Preparar aba Temas"):
//   B1 = Controle: AUTOMÁTICO (segue as datas e a Situação de cada linha) / um tema (fica ligado agora) / DESLIGADO.
//   Uma linha por tema: Tema | Início | Fim | Situação (ATIVO/DESATIVADO) | Frase da faixa (computador) | Frase curta (celular) | Aviso.
//   Sem data = não liga. Dois temas na mesma data: vale o que começou mais perto de hoje (ex.: Black Friday dentro do Natal).
//   O doGet manda "temaControle" e "temas"; sem a aba Temas, não manda nada (o Natal segue as datas do site).
//   Prontos no site: Carnaval, Páscoa, Dia das Mães, Dia dos Namorados, Dia dos Pais, Oktoberfest, Halloween, Natal, Ano Novo e Tema livre (os outros ficam na lista para quando forem feitos).
//   Ano Novo (Luciano 24/12): Início num ano e Fim no outro (27/12/2026 a 04/01/2027); todo ano é só trocar as datas, o número do ano na tela muda sozinho.
//   Tema livre (Luciano 22/12): o tema que ele monta sozinho; a cor é a da B3. Medidas e passo a passo na aba "Medidas do Tema livre".
//   B3 = "Cor atual do site" (Luciano 22/12): vale sozinha, sem data, quando não tem tema no ar; Preto = o site de sempre.
//   A mesma cor serve para o Tema livre. O doGet manda "corDoSite" (e "temaLivreCor", nome antigo do mesmo valor).
//   Caixinhas dos enfeites (Luciano 19/12 14h45): na PRÓPRIA linha de cada tema, a partir da coluna I,
//   o nome do enfeite e, do lado, a caixinha (I nome, J caixinha, K nome, L caixinha...). Desmarcado = aquele enfeite
//   não aparece; enfeite fora da linha fica ligado. O doGet manda "temaEnfeites" ({ carnaval: { "mascote-rodape": false, ... } }).

function doGet() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const dados = abaDoSite_().getDataRange().getDisplayValues();

  let titulo = "";
  let statusTitulo = "desativado";

  // Letreiro PC
  let letreiro = "";
  let statusLetreiro = "desativado";
  let tempoLetreiro = 45;

  // Letreiro Mobile
  let letreiroMobile = "";
  let statusLetreiroMobile = "desativado";
  let tempoLetreiroMobile = 45;

  // Rodapés
  let rodapePC = "";
  let statusRodapePC = "desativado";
  let tamanhoRodapePC = null;

  let rodapeCelular = "";
  let statusRodapeCelular = "desativado";
  let tamanhoRodapeCelular = null;

  // Consultor (botão "Falar com Consultor")
  // Sem a linha "Consultor" na planilha, fica vazio = consultor LIGADO.
  let statusConsultor = "";

  // Botão "Ver parecidos" dos perfumes. Sem a linha = LIGADO.
  let statusParecidos = "";

  // Frete (sem a linha "Frete" = DESLIGADO)
  let statusFrete = "";
  let frete1Frasco = "";
  let frete2Frascos = "";
  let freteServicos = "";
  const freteCaixas = {};
  const fretePesos = {};
  const freteCaixasAte = {};

  // Temas por data (aba "Temas"; sem a aba = não manda nada)
  const temasDaAba = lerAbaTemas_();

  dados.forEach(linha => {
    const campo = String(linha[0] || "")
      .trim()
      .toLowerCase();

    const mensagem = String(linha[1] || "").trim();

    const tamanho = Number(
      String(linha[2] || "").replace(",", ".")
    );

    const status = String(linha[3] || "")
      .trim()
      .toLowerCase();

    const tempo = Number(
      String(linha[4] || "").replace(",", ".")
    );

    if (campo === "ver parecidos") statusParecidos = status === "desativado" ? "desativado" : "ativo";

    // Título da aba do navegador
    if (campo === "aba do navegador") {
      titulo = mensagem;
      statusTitulo = status === "ativo"
        ? "ativo"
        : "desativado";
    }

    // Letreiro do PC
    if (campo === "letreiro" || campo === "letreiro pc") {
      letreiro = mensagem;

      statusLetreiro = status === "ativo"
        ? "ativo"
        : "desativado";

      if (
        Number.isFinite(tempo) &&
        tempo >= 10 &&
        tempo <= 180
      ) {
        tempoLetreiro = tempo;
      }
    }

    // Letreiro do Mobile
    if (
      campo === "letreiro mobile" ||
      campo === "letreiro celular"
    ) {
      letreiroMobile = mensagem;

      statusLetreiroMobile = status === "ativo"
        ? "ativo"
        : "desativado";

      if (
        Number.isFinite(tempo) &&
        tempo >= 10 &&
        tempo <= 180
      ) {
        tempoLetreiroMobile = tempo;
      }
    }

    // Rodapé PC
    if (campo === "rodape pc") {
      rodapePC = mensagem;

      statusRodapePC = status === "ativo"
        ? "ativo"
        : "desativado";

      if (
        Number.isFinite(tamanho) &&
        tamanho >= 8 &&
        tamanho <= 32
      ) {
        tamanhoRodapePC = tamanho;
      }
    }

    // Rodapé Mobile
    if (
      campo === "rodape celular" ||
      campo === "rodape mobile"
    ) {
      rodapeCelular = mensagem;

      statusRodapeCelular = status === "ativo"
        ? "ativo"
        : "desativado";

      if (
        Number.isFinite(tamanho) &&
        tamanho >= 8 &&
        tamanho <= 32
      ) {
        tamanhoRodapeCelular = tamanho;
      }
    }

    // Consultor: ATIVO = ligado; DESATIVADO = some o botão e fica só o WhatsApp
    if (campo === "consultor") {
      statusConsultor = status === "ativo"
        ? "ativo"
        : "desativado";
    }

    // Frete
    const campoSemAcento = campo.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (campoSemAcento === "frete") {
      statusFrete = status === "ativo" ? "ativo" : "desativado";
    }
    if (campoSemAcento === "frete 1 frasco") frete1Frasco = mensagem;
    if (campoSemAcento === "frete 2 frascos") frete2Frascos = mensagem;
    if (campoSemAcento === "frete servicos") freteServicos = mensagem;
    const ate = caixaAte_(campoSemAcento);
    if (ate) freteCaixasAte[String(ate)] = mensagem;
    const pesoDe = qualPeso_(campoSemAcento);
    if (pesoDe) fretePesos[pesoDe] = mensagem;
    const qtd = numeroDeFrascos_(campoSemAcento);
    if (qtd) freteCaixas[String(qtd)] = mensagem;
  });

  const resposta = {
      titulo: titulo,
      statusTitulo: statusTitulo,

      // PC
      letreiro: letreiro,
      statusLetreiro: statusLetreiro,
      tempoLetreiro: tempoLetreiro,

      // Mobile
      letreiroMobile: letreiroMobile,
      statusLetreiroMobile: statusLetreiroMobile,
      tempoLetreiroMobile: tempoLetreiroMobile,

      // Rodapés
      rodapePC: rodapePC,
      statusRodapePC: statusRodapePC,
      tamanhoRodapePC: tamanhoRodapePC,

      rodapeCelular: rodapeCelular,
      statusRodapeCelular: statusRodapeCelular,
      tamanhoRodapeCelular: tamanhoRodapeCelular,

      // Consultor
      statusConsultor: statusConsultor,

      // Ver parecidos
      statusParecidos: statusParecidos,

      // Frete
      statusFrete: statusFrete,
      frete1Frasco: frete1Frasco,
      frete2Frascos: frete2Frascos,
      freteServicos: freteServicos,
      freteCaixas: freteCaixas,
      fretePesos: fretePesos,
      freteCaixasAte: freteCaixasAte
  };
  if (temasDaAba) {
    resposta.temaControle = temasDaAba.controle;
    resposta.temas = temasDaAba.temas;
    resposta.temaEnfeites = temasDaAba.enfeites;
    resposta.temaLivreCor = temasDaAba.corLivre;
    resposta.corDoSite = temasDaAba.corLivre;
  }

  // Textos das Informações e WhatsApp (aba "Informações"). Um erro nela nunca derruba o letreiro, o frete e os temas.
  try {
    const info = lerAbaInformacoes_();
    if (info) resposta.informacoes = { ativo: info.ativo, whatsapp: info.whatsapp, paginas: info.paginas, perguntas: info.perguntas, extras: info.extras, escondidas: info.escondidas };
  } catch (e) { /* o site usa os textos dele */ }

  // Datas dos banners temporários (aba "Banners"). Um erro nela também não derruba o resto: ficam os banners de sempre.
  try {
    const banners = lerAbaBanners_();
    if (banners) resposta.banners = banners.map(function (b) { const x = { lugar: b.lugar, inicio: b.inicio, fim: b.fim, situacao: b.situacao, fora: b.fora };
      if (b.segundos) x.segundos = b.segundos;
      if (b.posicao) x.posicao = b.posicao;
      return x;
    });
    const segundos = lerSegundosDosBanners_();
    if (segundos) resposta.bannerSegundos = segundos;
  } catch (e) { /* o site fica com os banners de sempre */ }

  return ContentService
    .createTextOutput(JSON.stringify(resposta))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------------- Frete: menu, linhas prontas e aviso (Luciano, 17/12/2026) ----------------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Frete AB")
    .addItem("Preparar linhas do frete", "prepararLinhasFrete")
    .addItem("Conferir linhas do frete", "conferirFrete")
    .addSeparator()
    .addItem("Colocar as caixas ATIVO / DESATIVADO", "colocarCaixasDoStatus")
    .addToUi();
  SpreadsheetApp.getUi()
    .createMenu("Temas AB")
    .addItem("Preparar aba Temas", "prepararAbaTemas")
    .addItem("Conferir aba Temas", "conferirTemas")
    .addToUi();
  SpreadsheetApp.getUi()
    .createMenu("Banners AB")
    .addItem("Preparar aba Banners", "prepararAbaBanners")
    .addItem("Conferir aba Banners", "conferirBanners")
    .addToUi();
  SpreadsheetApp.getUi()
    .createMenu("Informações AB")
    .addItem("Preparar aba Informações", "prepararAbaInformacoes")
    .addItem("Conferir aba Informações", "conferirInformacoes")
    .addToUi();
  try { linhaDosParecidos_(); } catch (e) { /* tenta de novo na próxima abertura */ }
  try { caixasDaPrimeiraAba_(); } catch (e) { /* os menus aparecem do mesmo jeito; pelo menu "Frete AB" o erro aparece */ }
  try { conferirBanners(); } catch (e) { /* só os avisos da aba Banners */ }
}

// Pelo menu (Luciano 27/12: "não está aparecendo a caixa"): faz na hora e conta quantas linhas ficaram com a caixa. Erro aqui aparece na tela.
function colocarCaixasDoStatus() {
  const n = caixasDaPrimeiraAba_();
  SpreadsheetApp.flush();
  SpreadsheetApp.getUi().alert(n ? "Pronto: " + n + " linhas com a caixa ATIVO / DESATIVADO na coluna D." : "Não achei as linhas (Aba do navegador, Letreiro, Rodape...). Mande um print para o Claude.");
}

// Cria a linha "Ver parecidos" embaixo da linha "Consultor", já em ATIVO. Se ela existe, não mexe. Sem a linha Consultor, não cria (aba errada).
function linhaDosParecidos_() {
  const aba = abaDoSite_();
  const campos = aba.getDataRange().getDisplayValues().map(function (l) { return campoSemAcento_(l[0]); });
  const consultor = campos.indexOf("consultor");
  if (consultor < 0 || campos.indexOf("ver parecidos") >= 0) return;
  aba.insertRowAfter(consultor + 1);
  aba.getRange(consultor + 2, 1, 1, 4).setValues([["Ver parecidos", 'Botão "Ver parecidos" dos perfumes (DESATIVADO = some do site)', "", "ATIVO"]]);
}

// As linhas da 1ª aba que ligam e desligam (coluna D). As outras linhas do frete são medidas e pesos, sem status.
const LINHAS_COM_STATUS = ["aba do navegador", "letreiro", "letreiro pc", "letreiro mobile", "letreiro celular", "rodape pc", "rodape celular", "rodape mobile", "consultor", "ver parecidos", "frete"];
function caixasDaPrimeiraAba_() {
  const aba = abaDoSite_(), estranhas = [];
  let quantas = 0;
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).setAllowInvalid(false)
    .setHelpText("Escolha ATIVO ou DESATIVADO. Só ATIVO liga.").build();
  aba.getDataRange().getDisplayValues().forEach(function (linha, i) {
    if (LINHAS_COM_STATUS.indexOf(campoSemAcento_(linha[0])) < 0) return;
    const celula = aba.getRange(i + 1, 4), texto = String(linha[3] || ""), certo = campoSemAcento_(texto).toUpperCase();
    celula.setDataValidation(regra);
    quantas++;
    if (certo === "ATIVO" || certo === "DESATIVADO") { if (texto !== certo) celula.setValue(certo); }   // "ativo" vira "ATIVO"; o site entende igual
    else if (certo) estranhas.push(String(linha[0]).trim() + " (" + texto.trim() + ")");
  });
  if (estranhas.length) SpreadsheetApp.getActiveSpreadsheet().toast("Esta palavra não vale e está contando como DESATIVADO: " + estranhas.join(", ") + ". Escolha na caixinha da coluna D.", "STATUS", 20);
  return quantas;
}

// A aba do letreiro, rodapé, consultor e frete (Página1) é achada pelo que está ESCRITO nela, em qualquer lugar da fila de abas.
// Antes valia a primeira aba: em 27/12/2026 a Página1 foi para o 3º lugar e o frete, o rodapé e o título saíram do site.
// As linhas "Frete..." sozinhas não contam: o "Preparar linhas do frete" pode ter criado linhas dessas na aba errada.
const LINHAS_DA_ABA_DO_SITE = ["aba do navegador", "letreiro", "letreiro pc", "letreiro mobile", "letreiro celular", "rodape pc", "rodape celular", "rodape mobile", "consultor"];
function abaDoSite_() {
  const abas = SpreadsheetApp.getActiveSpreadsheet().getSheets();
  const outras = [ABA_TEMAS, ABA_MEDIDAS, ABA_INFO, ABA_BANNERS];
  let melhor = null, mais = 0;
  abas.forEach(function (aba) {
    if (outras.indexOf(aba.getName()) >= 0) return;
    const linhas = Math.min(aba.getLastRow(), 100);
    if (!linhas) return;
    const achadas = aba.getRange(1, 1, linhas, 1).getDisplayValues().filter(function (l) { return LINHAS_DA_ABA_DO_SITE.indexOf(campoSemAcento_(l[0])) >= 0; }).length;
    if (achadas > mais) { mais = achadas; melhor = aba; }
  });
  return melhor || abas[0];
}

// "frete 3 frascos" → 3 (de 1 a 10); outra coisa → 0.
function numeroDeFrascos_(campo) {
  const m = String(campo || "").match(/^frete (\d{1,2}) frascos?$/);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 10 ? n : 0;
}

function campoSemAcento_(v) {
  return String(v || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Mesma regra do site (worker/freteConfig.ts): "Peso 0,30 | A 9 | L 14 | C 18".
function caixaValida_(texto) {
  const t = campoSemAcento_(texto);
  function n(re) {
    const m = t.match(re);
    return m ? Number(m[1].replace(",", ".")) : NaN;
  }
  const peso = n(/peso\s*:?\s*(\d+(?:[.,]\d+)?)/);
  const a = n(/(?:^|[\s|;,])(?:a|altura)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  const l = n(/(?:^|[\s|;,])(?:l|largura)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  const c = n(/(?:^|[\s|;,])(?:c|comprimento)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  function ok(v, min, max) { return isFinite(v) && v >= min && v <= max; }
  return ok(peso, 0.01, 30) && ok(a, 1, 100) && ok(l, 1, 100) && ok(c, 1, 100);
}

// "frete caixa ate 3 frascos" → 3 (de 1 a 10); outra coisa → 0.
function caixaAte_(campo) {
  const m = String(campo || "").replace(/\s+/g, " ").match(/^frete caixa ate (\d{1,2}) frascos?$/);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 10 ? n : 0;
}

// Mesma regra do site (worker/freteConfig.ts, lerMedidas): "A 9 | L 14 | C 18".
function medidasValidas_(texto) {
  const t = campoSemAcento_(texto);
  function n(re) {
    const m = t.match(re);
    return m ? Number(m[1].replace(",", ".")) : NaN;
  }
  const a = n(/(?:^|[\s|;,])(?:a|altura)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  const l = n(/(?:^|[\s|;,])(?:l|largura)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  const c = n(/(?:^|[\s|;,])(?:c|comprimento)\s*:?\s*(\d+(?:[.,]\d+)?)/);
  function ok(v) { return isFinite(v) && v >= 1 && v <= 100; }
  return ok(a) && ok(l) && ok(c);
}

// "frete peso 60 ml" / "frete peso 60ml" → "60"; "frete peso 100 ml" → "100"; "frete peso caixa" → "caixa"; "frete peso vela 90 g" → "vela90"; outra coisa → "".
function qualPeso_(campo) {
  const m = String(campo || "").replace(/\s+/g, " ").match(/^frete peso (60|100) ?ml$|^frete peso (caixa)$/);
  const vela = String(campo || "").replace(/\s+/g, " ").match(/^frete peso velas? (90|140|180) ?g$/);
  return vela ? "vela" + vela[1] : m ? (m[1] || m[2]) : "";
}

// Mesma regra do site (worker/freteConfig.ts, lerPeso): um número de 0,01 a 30 (kg).
function pesoValido_(texto) {
  const t = String(texto || "");
  const m = t.match(/(\d+(?:[.,]\d+)?)/);
  const v = m ? Number(m[1].replace(",", ".")) : NaN;
  return !!m && !/-\s*\d/.test(t) && isFinite(v) && v >= 0.01 && v <= 30;
}

function prepararLinhasFrete() {
  const aba = abaDoSite_();
  const dados = aba.getDataRange().getDisplayValues();
  const existentes = dados.map(function (linha) { return campoSemAcento_(linha[0]); });
  const novas = [
    ["Frete", "Cálculo do frete no carrinho (Correios/transportadora)", "", "DESATIVADO"],
    ["Frete serviços", "PAC, SEDEX, Package Centralizado, J&T, Loggi", "", ""],
    ["Frete peso 60 ml", "0,15", "", ""],
    ["Frete peso 100 ml", "0,22", "", ""],
    ["Frete peso caixa", "0,08", "", ""],
    ["Frete caixa até 3 frascos", "A 9 | L 14 | C 18", "", ""],
    ["Frete caixa até 10 frascos", "A __ | L __ | C __", "", ""],
    ["Frete seguro", "AUTOMÁTICO: o site declara o valor dos perfumes do carrinho (não precisa preencher)", "", ""]
  ];
  novas.forEach(function (n) {
    if (existentes.indexOf(campoSemAcento_(n[0])) === -1) {
      aba.appendRow(n);
    }
  });
  linhasDasVelas_(aba);
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build();
  const todos = aba.getDataRange().getDisplayValues();
  todos.forEach(function (linha, i) {
    if (campoSemAcento_(linha[0]) === "frete") aba.getRange(i + 1, 4).setDataValidation(regra);
  });
  conferirFrete();
}

// Peso das velas, logo embaixo do "Frete peso caixa". Só cria a linha que falta; a que já existe fica como ele escreveu.
function linhasDasVelas_(aba) {
  let depois = 0;
  const tem = {};
  aba.getDataRange().getDisplayValues().forEach(function (linha, i) {
    const p = qualPeso_(campoSemAcento_(linha[0]));
    if (p) tem[p] = true;
    if (p === "caixa" || p.indexOf("vela") === 0) depois = i + 1;
  });
  [["90", "0,155"], ["140", "0,195"], ["180", "0,36"]].forEach(function (v) {
    if (tem["vela" + v[0]]) return;
    aba.insertRowAfter(depois);
    depois++;
    aba.getRange(depois, 1, 1, 2).setValues([["Frete peso vela " + v[0] + " g", v[1]]]);
  });
}

function conferirFrete() {
  const aba = abaDoSite_();
  const dados = aba.getDataRange().getDisplayValues();
  const temFaixas = dados.some(function (linha) { return caixaAte_(campoSemAcento_(linha[0])) > 0; });
  dados.forEach(function (linha, i) {
    const campo = campoSemAcento_(linha[0]);
    let aviso = null;
    if (caixaAte_(campo)) {
      aviso = medidasValidas_(linha[1])
        ? "OK (medidas em cm; o peso vem das linhas de peso)"
        : "Falta preencher as medidas assim: A 9 | L 14 | C 18 (cm). Enquanto isso, essa caixa não vale (frete pelo WhatsApp).";
    } else if (campo === "frete seguro") {
      aviso = "Seguro AUTOMÁTICO: o site já declara o valor dos perfumes do carrinho. Não precisa preencher nada.";
    } else if (numeroDeFrascos_(campo) && temFaixas) {
      aviso = "Linha antiga: não vale mais (agora valem as linhas Frete caixa até N frascos). Pode apagar.";
    } else if (numeroDeFrascos_(campo)) {
      aviso = caixaValida_(linha[1])
        ? "OK"
        : "Escreva assim: Peso 0,30 | A 9 | L 14 | C 18 (kg e cm). Enquanto estiver errado, " +
          (numeroDeFrascos_(campo) <= 2 ? "o site usa 9 x 14 x 18." : "essa quantidade não aparece para o cliente.");
    } else if (campo === "frete") {
      const s = String(linha[3] || "").trim().toLowerCase();
      aviso = s === "ativo" ? "Ligado: o cálculo do frete aparece no carrinho para todos" : "Desligado: o cálculo do frete só aparece no carrinho com o link de teste (?frete=teste)";
    } else if (qualPeso_(campo)) {
      aviso = pesoValido_(linha[1])
        ? (qualPeso_(campo).indexOf("vela") === 0 ? "OK (kg de 1 vela, com a proteção)" : "OK (kg)")
        : qualPeso_(campo).indexOf("vela") === 0
        ? "Escreva só o peso de 1 vela em kg, ex.: 0,155. Enquanto isso, o site usa o peso que você mediu em 28/12."
        : "Escreva só o peso em kg, ex.: 0,15. Enquanto faltar um dos 3 pesos, o site usa o Peso das linhas Frete N frascos.";
    } else if (campo === "frete servicos") {
      aviso = String(linha[1] || "").trim() ? "OK (separe por vírgula)" : "Vazio: aparecem Correios, Jadlog, J&T e Loggi (todas as modalidades)";
    }
    if (aviso !== null) aba.getRange(i + 1, 6).setValue(aviso);
  });
}

function onEdit(e) {
  if (!e || !e.range) return;
  if (e.range.getSheet().getName() === ABA_TEMAS) arrumarDatasDigitadas_(e.range);   // 08082027 vira 08/08/2027
  if (e.range.getSheet().getName() === ABA_TEMAS) { conferirTemas(); return; }
  if (e.range.getSheet().getName() === ABA_BANNERS) {
    arrumarDatasDigitadas_(e.range, { l1: PRIMEIRA_LINHA_BANNERS, l2: PRIMEIRA_LINHA_BANNERS + QUANTOS_BANNERS - 1, c1: 4 });
    conferirBanners();
    return;
  }
  if (e.range.getSheet().getName() === ABA_INFO) { conferirInformacoes(); return; }
  if (e.range.getSheet().getIndex() !== 1) return;
  const linha = e.range.getRow();
  const campo = campoSemAcento_(e.range.getSheet().getRange(linha, 1).getDisplayValue());
  if (campo.indexOf("frete") === 0) conferirFrete();
}

// Data digitada só com números na aba Temas (Luciano, 22/12/2026): 08082027 ou 080827 vira 08/08/2027.
// O Google guarda como número e tira o zero da frente; por isso os zeros são postos de volta aqui.
// O que não for uma data que existe volta null (a célula fica como está).
function dataSoNumeros_(v) {
  let t = String(v == null ? "" : v).trim();
  if (!/^\d{5,8}$/.test(t)) return null;
  t = t.length <= 6 ? ("0" + t).slice(-6) : ("0" + t).slice(-8);
  const d = +t.slice(0, 2), m = +t.slice(2, 4);
  const a = t.length === 6 ? 2000 + (+t.slice(4)) : +t.slice(4);
  if (a < 2020 || a > 2099) return null;
  const data = new Date(a, m - 1, d, 12);   // meio-dia: não troca de dia por causa do fuso
  return data.getMonth() === m - 1 && data.getDate() === d ? data : null;
}

// Só as colunas Início (B) e Fim (C), da primeira linha de tema para baixo (na aba Banners, "onde" diz quais).
function arrumarDatasDigitadas_(faixa, onde) {
  const aba = faixa.getSheet();
  const o = onde || { l1: PRIMEIRA_LINHA_TEMAS, l2: 1000, c1: 2 };
  const l1 = Math.max(faixa.getRow(), o.l1), l2 = Math.min(faixa.getRow() + faixa.getNumRows() - 1, l1 + 30, o.l2);
  const c1 = Math.max(faixa.getColumn(), o.c1), c2 = Math.min(faixa.getColumn() + faixa.getNumColumns() - 1, o.c1 + 1);
  for (let l = l1; l <= l2; l++) {
    for (let c = c1; c <= c2; c++) {
      const celula = aba.getRange(l, c);
      const data = dataSoNumeros_(celula.setNumberFormat("0").getDisplayValue());   // vê o número como foi digitado
      celula.setNumberFormat("dd/mm/yyyy");
      if (data) celula.setValue(data);
    }
  }
}

// ---------------- Temas por data (Luciano, 19/12/2026) ----------------
// A regra de decidir o tema do dia é a MESMA do site (bloco "MOTOR DE TEMAS" do public/site/index.html;
// o teste src/domain/temasPlanilha.test.ts confere que as duas dão o mesmo resultado).

const ABA_TEMAS = "Temas";
const TEMAS_DA_LISTA = ["Carnaval", "Páscoa", "Dia das Mães", "Dia dos Namorados", "Dia dos Pais",
  "Oktoberfest", "Halloween", "Black Friday", "Natal", "Tema livre", "Ano Novo"];
const TEMAS_PRONTOS_NO_SITE = ["carnaval", "pascoa", "dia-das-maes", "dia-dos-namorados", "dia-dos-pais", "oktoberfest", "halloween", "natal", "tema-livre", "ano-novo"];
// Tema livre (Luciano 22/12): o tema que ele monta sozinho. A cor atual do site fica na linha 3 da aba (A3 o nome, B3 a listinha).
const LINHA_COR_LIVRE = 3;
const TITULO_COR_LIVRE = "Cor atual do site";
const TITULO_COR_ANTIGO = "Cor do Tema livre";   // nome de 22/12 à tarde: "Preparar" troca pelo novo e volta a cor para Preto
const CORES_LIVRE = ["Preto", "Azul petróleo", "Azul marinho", "Vinho", "Vermelho", "Rosa", "Roxo", "Verde", "Marrom", "Laranja"];
const LINHA_TITULOS_TEMAS = 4;     // Tema | Início | Fim | Situação | Frase da faixa | Frase curta | Aviso
const PRIMEIRA_LINHA_TEMAS = 6;    // a linha 5 explica cada coluna
const COLUNA_TEXTO_FOTO = 8;       // H: texto escrito em cima da foto do tema ("Título | frase"; em branco = o do site)
const COLUNA_ENFEITES = 9;         // na linha de cada tema: I nome do enfeite, J caixinha, K nome, L caixinha...
const MAX_ENFEITES_POR_TEMA = 10;
// Enfeites de cada tema (o "id" é o nome que a página do site usa; não mudar).
const ENFEITES_DA_LISTA = [
  ["Carnaval", "Faixa roxa do topo", "faixa"],
  ["Carnaval", "Confete caindo", "confete"],
  ["Carnaval", "Máscara no canto dos cards", "mascara-cards"],
  ["Carnaval", "Máscara voando", "mascara-voando"],
  ["Carnaval", "Confete ao clicar em Adicionar", "confete-adicionar"],
  ["Carnaval", "Mascote correndo na linha do banner", "mascote-correndo"],
  ["Carnaval", "Mascote em pé no rodapé", "mascote-rodape"],
  ["Páscoa", "Faixa do topo", "faixa"],
  ["Páscoa", "Foto da Osterbaum (fundo)", "cenario"],
  ["Páscoa", "Ovos balançando na árvore", "ovos"],
  ["Páscoa", "Mascote correndo atrás do coelhinho", "perseguicao"],
  ["Páscoa", "Ovinho no canto dos cards", "ovinho-cards"],
  ["Páscoa", "Ovinhos ao clicar em Adicionar", "ovinhos-adicionar"],
  ["Páscoa", "Mascote no rodapé", "mascote-rodape"],
  ["Dia das Mães", "Faixa do topo", "faixa"],
  ["Dia das Mães", "Foto do balanço e fundo do site", "cenario"],
  ["Dia das Mães", "Pétalas caindo na foto", "petalas"],
  ["Dia das Mães", "Beija-flor na foto", "beijaflor"],
  ["Dia das Mães", "Rosinha nos cards", "rosa-cards"],
  ["Dia das Mães", "Pétalas no Adicionar", "petalas-adicionar"],
  ["Dia das Mães", "Presente no rodapé", "presente-rodape"],
  ["Dia dos Namorados", "Faixa do topo", "faixa"],
  ["Dia dos Namorados", "Coraçõezinhos caindo", "coracoes"],
  ["Dia dos Namorados", "Coração no canto dos cards", "coracao-cards"],
  ["Dia dos Namorados", "Coraçõezinhos ao clicar em Adicionar", "coracoes-adicionar"],
  ["Dia dos Namorados", "Cupido atrás do coração (flechada)", "cupido"],
  ["Dia dos Namorados", "Cupido no rodapé", "cupido-rodape"],
  ["Dia dos Namorados", "Coração no rodapé", "coracao-rodape"],
  ["Dia dos Pais", "Faixa do topo", "faixa"],
  ["Dia dos Pais", "Cenário: foto da pescaria e fundo do site", "cenario"],
  ["Dia dos Pais", "Linhas de pesca e boias", "boias"],
  ["Dia dos Pais", "O dia amanhecendo", "amanhecer"],
  ["Dia dos Pais", "Brilho do sol", "brilho"],
  ["Dia dos Pais", "Pássaros longe", "passaros"],
  ["Dia dos Pais", "Gravatinha nos cards", "gravata-cards"],
  ["Dia dos Pais", "Corações dourados ao clicar em Adicionar", "coracoes-adicionar"],
  ["Dia dos Pais", "Presente com gravata no rodapé", "presente-rodape"],
  ["Oktoberfest", "Faixa do topo", "faixa"],
  ["Oktoberfest", "Foto da Vila e fundo do site", "cenario"],
  ["Oktoberfest", "Mascote Fritz com a caneca", "fritz"],
  ["Oktoberfest", "Chapeuzinho nos cards", "chapeu-cards"],
  ["Oktoberfest", "Canequinhas ao clicar em Adicionar", "canecas-adicionar"],
  ["Oktoberfest", "Barris no rodapé", "barris-rodape"],
  ["Halloween", "Faixa do topo", "faixa"],
  ["Halloween", "Morceguinhos em volta da lua", "morcegos"],
  ["Halloween", "Abobrinha no canto dos cards", "abobora-cards"],
  ["Halloween", "Morceguinhos ao clicar em Adicionar", "morcegos-adicionar"],
  ["Halloween", "Ateliê da bruxa (foto de fundo)", "cenario"],
  ["Halloween", "Mascote bruxo jogando a poção", "bruxo"],
  ["Halloween", "Bruxa voando na vassoura", "bruxa"],
  ["Halloween", "Fantasminha", "fantasma"],
  ["Halloween", "Esqueleto espiando", "esqueleto"],
  ["Halloween", "Abóboras no rodapé", "abobora-rodape"],
  ["Natal", "Faixa do topo", "faixa"],
  ["Natal", "Luzes embaixo do menu", "luzes"],
  ["Natal", "Neve caindo", "neve"],
  ["Natal", "Laço no canto dos cards", "lacos"],
  ["Natal", "Trenó com renas passando", "treno"],
  ["Natal", "Papai Noel na chaminé e subindo", "papai-noel"],
  ["Natal", "Presentes no título e cenário do rodapé", "rodape"],
  ["Tema livre", "Faixa do topo", "faixa"],
  ["Tema livre", "Foto embaixo do banner e cor do site", "cenario"],
  ["Tema livre", "Foto se aproximando devagar", "movimento"],
  ["Tema livre", "Enfeite caindo na foto", "caindo"],
  ["Tema livre", "Enfeite no canto dos cards", "enfeite-cards"],
  ["Tema livre", "Enfeites ao clicar em Adicionar", "enfeite-adicionar"],
  ["Tema livre", "Figura no rodapé", "rodape"],
  ["Ano Novo", "Faixa do topo", "faixa"],
  ["Ano Novo", "Fotos (relógio e taças) e fundo do site", "cenario"],
  ["Ano Novo", "Contagem até a meia-noite", "contagem"],
  ["Ano Novo", "Fogos atrás das taças", "fogos"],
  ["Ano Novo", "Estrelinha nos cards", "estrela-cards"],
  ["Ano Novo", "Brilho ao clicar em Adicionar", "brilho-adicionar"]
];

function idDoEnfeite_(tema, nome) {
  const t = nomeCurtoTema_(tema), n = nomeCurtoTema_(nome);
  const achado = ENFEITES_DA_LISTA.filter(function (e) { return nomeCurtoTema_(e[0]) === t && nomeCurtoTema_(e[1]) === n; })[0];
  return achado ? achado[2] : "";
}

// Caixinha marcada = true. Aceita também SIM / ATIVO / X escritos à mão.
function caixinhaMarcada_(v) {
  if (v === true) return true;
  const t = campoSemAcento_(v);
  return t === "true" || t === "sim" || t === "ativo" || t === "x" || t === "verdadeiro";
}

function enfeitesDoTema_(tema) {
  const t = nomeCurtoTema_(tema);
  return ENFEITES_DA_LISTA.filter(function (e) { return nomeCurtoTema_(e[0]) === t; });
}

// Linha de cada tema, da coluna I em diante (nome, caixinha, nome, caixinha...) → { carnaval: { "mascote-rodape": true, ... } }
function lerEnfeites_(aba) {
  const enfeites = {};
  const ultima = aba.getLastRow();
  if (ultima < PRIMEIRA_LINHA_TEMAS) return enfeites;
  // Nunca ler além da última coluna que a aba tem (senão o Google dá "colunas fora dos limites" e o site fica sem a planilha).
  const largura = Math.min(COLUNA_ENFEITES - 1 + 2 * MAX_ENFEITES_POR_TEMA, aba.getMaxColumns());
  const valores = aba.getRange(PRIMEIRA_LINHA_TEMAS, 1, ultima - PRIMEIRA_LINHA_TEMAS + 1, largura).getValues();
  valores.forEach(function (l) {
    const tema = String(l[0] || "").trim();
    if (!tema) return;
    for (let k = 0; k < MAX_ENFEITES_POR_TEMA; k++) {
      const id = idDoEnfeite_(tema, l[COLUNA_ENFEITES - 1 + 2 * k]);
      if (!id) continue;
      const slug = nomeCurtoTema_(tema);
      (enfeites[slug] = enfeites[slug] || {})[id] = caixinhaMarcada_(l[COLUNA_ENFEITES + 2 * k]);
    }
  });
  return enfeites;
}

function nomeCurtoTema_(v) {
  return campoSemAcento_(v).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// "13/02/2027", "13/02" (todo ano) ou "2027-02-13" → { d, m, a } (a = 0 quando é todo ano); errado → null.
function lerDataTema_(v) {
  const t = String(v == null ? "" : v).trim();
  let r, d, m, a;
  if (!t) return null;
  if ((r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { a = +r[1]; m = +r[2]; d = +r[3]; }
  else if ((r = t.match(/^(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?$/))) {
    d = +r[1]; m = +r[2]; a = r[3] ? +r[3] : 0;
    if (a && a < 100) a += 2000;
  } else return null;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { d: d, m: m, a: a };
}

function numData_(a, m, d) { return a * 10000 + m * 100 + d; }

// Começo do período que vale para "hoje", ou null se hoje está fora (ou as datas não servem).
function comecoSeDentroTema_(tema, hoje) {
  const i = lerDataTema_(tema.inicio), f = lerDataTema_(tema.fim);
  if (!i || !f || (!i.a) !== (!f.a)) return null;
  const ano = hoje.getFullYear(), h = numData_(ano, hoje.getMonth() + 1, hoje.getDate());
  if (i.a) {
    const ni = numData_(i.a, i.m, i.d), nf = numData_(f.a, f.m, f.d);
    return ni <= nf && h >= ni && h <= nf ? ni : null;
  }
  const md = h % 10000, mi = i.m * 100 + i.d, mf = f.m * 100 + f.d;
  if (mi <= mf) return md >= mi && md <= mf ? numData_(ano, i.m, i.d) : null;
  if (md >= mi) return numData_(ano, i.m, i.d);
  if (md <= mf) return numData_(ano - 1, i.m, i.d);
  return null;
}

// Tema do dia: "carnaval", "natal"... ou "" (nenhum). Mesma regra do site.
function temaDeHoje_(controle, temas, hoje) {
  const c = nomeCurtoTema_(controle);
  if (c === "desligado" || c === "desativado") return "";
  if (c && c !== "automatico") return c;
  let melhor = "", melhorComeco = -1;
  (temas || []).forEach(function (t) {
    if (!t || campoSemAcento_(t.situacao) !== "ativo") return;
    const n = nomeCurtoTema_(t.tema), comeco = n ? comecoSeDentroTema_(t, hoje) : null;
    if (comeco !== null && comeco > melhorComeco) { melhor = n; melhorComeco = comeco; }
  });
  return melhor;
}

function textoDataCelula_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "dd/MM/yyyy");
  return String(v == null ? "" : v).trim();
}

// Lê a aba Temas → { controle, temas: [{ tema, inicio, fim, situacao, faixa, faixaCelular, linha }] }; sem a aba → null.
function lerAbaTemas_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_TEMAS);
  if (!aba) return null;
  const ultima = aba.getLastRow();
  const controle = String(aba.getRange(1, 2).getDisplayValue() || "").trim();
  const temas = [];
  if (ultima >= PRIMEIRA_LINHA_TEMAS) {
    const valores = aba.getRange(PRIMEIRA_LINHA_TEMAS, 1, ultima - PRIMEIRA_LINHA_TEMAS + 1, COLUNA_TEXTO_FOTO).getValues();
    valores.forEach(function (l, i) {
      const nome = String(l[0] || "").trim();
      if (!nome) return;
      temas.push({
        tema: nome,
        inicio: textoDataCelula_(l[1]),
        fim: textoDataCelula_(l[2]),
        situacao: String(l[3] || "").trim().toUpperCase(),
        faixa: String(l[4] || "").trim().slice(0, 140),
        faixaCelular: String(l[5] || "").trim().slice(0, 80),
        textoFoto: String(l[COLUNA_TEXTO_FOTO - 1] || "").trim().slice(0, 120),
        linha: PRIMEIRA_LINHA_TEMAS + i
      });
    });
  }
  const temCor = String(aba.getRange(LINHA_COR_LIVRE, 1).getDisplayValue()).trim() === TITULO_COR_LIVRE;
  const corLivre = temCor ? String(aba.getRange(LINHA_COR_LIVRE, 2).getDisplayValue() || "").trim() : "";
  return { controle: controle || "AUTOMÁTICO", temas: temas, enfeites: lerEnfeites_(aba), corLivre: corLivre };
}

function prepararAbaTemas() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA_TEMAS);
  if (!aba) aba = planilha.insertSheet(ABA_TEMAS, planilha.getSheets().length); // no fim: a 1ª aba continua sendo a do site

  // Controle (linha 1) e "hoje no site" (linha 2)
  if (!String(aba.getRange(1, 1).getDisplayValue()).trim()) {
    aba.getRange(1, 1, 2, 3).setValues([
      ["Controle dos temas", "AUTOMÁTICO", "AUTOMÁTICO = segue as datas e a Situação de cada linha  |  um tema = fica ligado agora, sem olhar as datas  |  DESLIGADO = nenhum tema"],
      ["Hoje no site", "", "O site confere sozinho. Para ver uma prévia sem os clientes verem: endereço do site + ?tema=carnaval (ou ?tema=natal)"]
    ]);
  }
  // Linha 3: a cor atual do site. Só escreve se a linha estiver vazia (ou com o nome antigo); a cor que ele escolheu não é mexida.
  const tituloCor = String(aba.getRange(LINHA_COR_LIVRE, 1).getDisplayValue()).trim();
  if (!tituloCor || tituloCor === TITULO_COR_ANTIGO) {
    aba.getRange(LINHA_COR_LIVRE, 2).clearDataValidations();
    aba.getRange(LINHA_COR_LIVRE, 1, 1, 3).setValues([[TITULO_COR_LIVRE, CORES_LIVRE[0],
      "Escolha e pronto, não precisa de data. Preto = o site de sempre. Com tema no ar (linha de cima), vale o tema; quando ele acaba, volta esta cor"]]);
  }
  if (String(aba.getRange(LINHA_COR_LIVRE, 1).getDisplayValue()).trim() === TITULO_COR_LIVRE) {
    aba.getRange(LINHA_COR_LIVRE, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(CORES_LIVRE, true).build());
  }
  const opcoesControle = ["AUTOMÁTICO", "DESLIGADO"].concat(TEMAS_DA_LISTA);
  aba.getRange(1, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(opcoesControle, true).build());

  // Títulos e explicação de cada coluna
  aba.getRange(LINHA_TITULOS_TEMAS, 1, 2, 7).setValues([
    ["Tema", "Início", "Fim", "Situação", "Frase da faixa (computador)", "Frase curta (celular)", "Aviso"],
    ["Nome do tema (não mudar)", "Dia em que liga (dd/mm/aaaa). Pode digitar sem barra: 08082027", "Último dia, inclusive (dd/mm/aaaa). Pode digitar sem barra",
      "ATIVO = liga nas datas | DESATIVADO = não liga", "Opcional: troca a frase da faixa do topo",
      "Opcional: frase curta para caber numa linha do celular", "O script confere e avisa aqui"]
  ]);

  // Coluna H (Luciano 22/12): o texto que fica em cima da foto. O que ele já escreveu nas linhas não é mexido.
  aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_TEXTO_FOTO, 2, 1).setValues([
    ["Texto em cima da foto (título | frase)"],
    ["Opcional. Ex.: Halloween Artesanal | Perfumes de arrepiar. Em branco = o texto padrão. Vale para Páscoa, Mães, Pais, Oktoberfest, Halloween, Ano Novo (depois da virada) e Tema livre"]
  ]);

  // Uma linha por tema (só cria o que falta; datas EM BRANCO, quem preenche é o Luciano)
  const existentes = lerAbaTemas_().temas.map(function (t) { return nomeCurtoTema_(t.tema); });
  TEMAS_DA_LISTA.forEach(function (nome) {
    if (existentes.indexOf(nomeCurtoTema_(nome)) !== -1) return;
    // O Natal já está no ar (03/11/2026 a 04/01/2027): entra com as datas de hoje para não sumir ao colar.
    const linha = nomeCurtoTema_(nome) === "natal"
      ? [nome, new Date(2026, 10, 3), new Date(2027, 0, 4), "ATIVO", "", ""]   // datas de verdade (não texto)
      : [nome, "", "", "ATIVO", "", ""];
    aba.getRange(Math.max(aba.getLastRow() + 1, PRIMEIRA_LINHA_TEMAS), 1, 1, 6).setValues([linha]);
  });

  prepararEnfeites_(aba);

  const n = Math.max(aba.getLastRow() - PRIMEIRA_LINHA_TEMAS + 1, 1);
  aba.getRange(PRIMEIRA_LINHA_TEMAS, 2, n, 2).setNumberFormat("dd/mm/yyyy")
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true)
      .setHelpText("Escreva a data assim: 13/02/2027 (ou só os números: 13022027)").build());
  aba.getRange(PRIMEIRA_LINHA_TEMAS, 4, n, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build());

  // Aparência: títulos normais (letra preta, sem fundo), explicação em cinza
  aba.getRange(1, 1, 3, 1).setFontWeight("bold");
  aba.getRange(LINHA_TITULOS_TEMAS, 1, 1, COLUNA_TEXTO_FOTO).setFontWeight("bold").setBackground(null).setFontColor("#000000");
  aba.getRange(LINHA_TITULOS_TEMAS + 1, 1, 1, COLUNA_TEXTO_FOTO).setFontStyle("italic").setFontColor("#777777").setWrap(true);
  aba.setColumnWidth(1, 150); aba.setColumnWidths(2, 2, 110); aba.setColumnWidth(4, 120);
  aba.setColumnWidths(5, 2, 300); aba.setColumnWidth(7, 340);
  aba.setColumnWidth(COLUNA_TEXTO_FOTO, 320);
  aba.setFrozenRows(LINHA_TITULOS_TEMAS + 1);
  prepararAbaMedidas_();
  conferirTemas();
}

// Aba "Medidas do Tema livre" (Luciano 22/12: "onde é que eu vou ter essas medidas?"): só para consultar.
// O site não lê esta aba; ela é reescrita inteira toda vez que se clica em "Preparar aba Temas".
// As medidas têm de ser as mesmas do site (src/domain/temaLivre.ts e bannerNames.ts; o teste temaLivre.test.ts confere).
const ABA_MEDIDAS = "Medidas do Tema livre";
const PASTA_LIVRE_NO_GITHUB = "https://github.com/artesanalblumenau/consultor-integrado-teste/upload/consultor-integrado-teste/public/site/imagens/temas/livre";
const PASTA_BANNERS_NO_GITHUB = "https://github.com/artesanalblumenau/consultor-integrado-teste/upload/consultor-integrado-teste/public/site/banners";
const MEDIDAS_LIVRE = [
  ["fundo", "2048 x 832", "Normal", "Foto embaixo do banner, no computador", "1536 x 1024 (o site corta em cima e embaixo)",
    "Crie uma foto realista na horizontal, 1536 x 1024, com o tema: ESCREVA AQUI. Deixe o assunto principal no meio da altura e do lado direito. O lado esquerdo fica mais vazio e escuro, porque vou escrever ali. Sem texto, sem letras e sem logotipo."],
  ["fundo-mobile", "1080 x 1000", "Normal", "A mesma foto, no celular", "1024 x 1024 (o site corta uma pontinha)",
    "Faça a mesma cena em formato quadrado, 1024 x 1024. Assunto principal no meio. A parte de baixo fica mais vazia e escura, porque vou escrever ali. Sem texto e sem letras."],
  ["enfeite", "300 x 300", "TRANSPARENTE", "Canto dos cards, caindo na foto e no Adicionar", "1024 x 1024 (o site diminui)",
    "Crie um único objeto pequeno e simples: ESCREVA AQUI. PNG com fundo transparente de verdade, sem sombra, sem texto, centralizado."],
  ["rodape", "600 x 600", "TRANSPARENTE", "Figura parada em cima do rodapé", "1024 x 1024 (o site diminui)",
    "Crie uma figura para ficar parada no canto da página: ESCREVA AQUI. PNG com fundo transparente de verdade, inteira, sem cortar, sem sombra no chão e sem texto."],
  ["livre", "2048 x 576", "Normal", "Banner só do tema, no computador (opcional; vai na pasta dos banners)", "", ""],
  ["livre-mobile", "1080 x 1200", "Normal", "O mesmo banner, no celular (opcional; vai na pasta dos banners)", "", ""]
];

function prepararAbaMedidas_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA_MEDIDAS);
  if (!aba) aba = planilha.insertSheet(ABA_MEDIDAS, planilha.getSheets().length); // no fim: a 1ª aba continua sendo a do site
  const vazio = ["", "", "", "", ""];
  const linhas = [
    ["MEDIDAS DAS IMAGENS DO TEMA LIVRE (largura x altura)"].concat(vazio),
    ["Nome da imagem", "Medida certa", "Fundo da imagem", "Onde aparece no site", "Se o GPT não fizer na medida, peça", "Pedido pronto para o GPT (copie e troque o ESCREVA AQUI)"]
  ].concat(MEDIDAS_LIVRE).concat([
    [""].concat(vazio),
    ["PASSO A PASSO"].concat(vazio),
    ["1. Faça as imagens e salve com o nome da primeira coluna. Pode ser PNG ou JPG. O que faltar simplesmente não aparece."].concat(vazio),
    ["2. Suba as 4 primeiras neste endereço (arraste as imagens e clique em Commit changes):"].concat(vazio),
    [PASTA_LIVRE_NO_GITHUB].concat(vazio),
    ["3. O banner do tema é opcional e vai neste outro endereço:"].concat(vazio),
    [PASTA_BANNERS_NO_GITHUB].concat(vazio),
    ["4. Na aba Temas: escolha a cor na célula B3 (Cor atual do site) e, na linha Tema livre, preencha as datas e o texto em cima da foto (coluna H: título | frase)."].concat(vazio),
    ["5. Espere uns minutos e confira numa aba nova: https://www.artesanalblumenau.com.br/?tema=livre (o cliente só vê nas datas)."].concat(vazio),
    ["Para trocar uma imagem, suba outra com o mesmo nome. Esta aba é só para consulta: o que você escrever aqui some quando clicar em Preparar aba Temas."].concat(vazio)
  ]);
  aba.getRange(1, 1, linhas.length, 6).setValues(linhas);
  aba.getRange(1, 1, 2, 6).setFontWeight("bold");
  aba.getRange(MEDIDAS_LIVRE.length + 4, 1).setFontWeight("bold");
  aba.getRange(2, 1, MEDIDAS_LIVRE.length + 1, 6).setWrap(true);
  [130, 120, 130, 260, 230, 520].forEach(function (largura, i) { aba.setColumnWidth(i + 1, largura); });
}

// Caixinhas dos enfeites na PRÓPRIA linha de cada tema (coluna I em diante: nome, caixinha, nome, caixinha...).
// Cria só o que falta, já MARCADO (nada some sozinho). Converte a tabela antiga (I Tema | J Enfeite | K Ligado, 19/12 14h31),
// guardando o que o Luciano já tinha desmarcado.
function prepararEnfeites_(aba) {
  const ultima = Math.max(aba.getLastRow(), PRIMEIRA_LINHA_TEMAS);
  const n = ultima - PRIMEIRA_LINHA_TEMAS + 1;
  const antigos = {};
  if (String(aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_ENFEITES).getDisplayValue()).trim() === "Tema" &&
      String(aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_ENFEITES + 1).getDisplayValue()).trim() === "Enfeite") {
    aba.getRange(PRIMEIRA_LINHA_TEMAS, COLUNA_ENFEITES, n, 3).getValues().forEach(function (l) {
      const id = idDoEnfeite_(l[0], l[1]);
      if (id) antigos[nomeCurtoTema_(l[0]) + "/" + id] = caixinhaMarcada_(l[2]);
    });
    const velho = aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_ENFEITES, ultima - LINHA_TITULOS_TEMAS + 1, 3);
    velho.clearDataValidations();
    velho.clearContent();
  }

  aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_ENFEITES, 2, 1).setValues([
    ["Enfeites do tema (nome e, do lado, a caixinha)"],
    ["Desmarcado = aquele enfeite não aparece no site"]
  ]);
  aba.getRange(LINHA_TITULOS_TEMAS, COLUNA_ENFEITES).setFontWeight("bold").setBackground(null).setFontColor("#000000");
  aba.getRange(LINHA_TITULOS_TEMAS + 1, COLUNA_ENFEITES).setFontStyle("italic").setFontColor("#777777");

  // A aba nova do Google tem só até a coluna Z: cria as colunas que faltam para os enfeites.
  const largura = COLUNA_ENFEITES - 1 + 2 * MAX_ENFEITES_POR_TEMA;
  if (aba.getMaxColumns() < largura) aba.insertColumnsAfter(aba.getMaxColumns(), largura - aba.getMaxColumns());
  const valores = aba.getRange(PRIMEIRA_LINHA_TEMAS, 1, n, largura).getValues();
  valores.forEach(function (l, i) {
    const tema = String(l[0] || "").trim();
    if (!tema) return;
    const linha = PRIMEIRA_LINHA_TEMAS + i;
    const lista = enfeitesDoTema_(tema);
    // O que já está na linha: guarda marcado/desmarcado de cada enfeite conhecido.
    const estado = {};
    let temAlgo = false;
    for (let k = 0; k < MAX_ENFEITES_POR_TEMA; k++) {
      const nome = String(l[COLUNA_ENFEITES - 1 + 2 * k] || "").trim();
      if (!nome) continue;
      temAlgo = true;
      const id = idDoEnfeite_(tema, nome);
      if (id) estado[id] = caixinhaMarcada_(l[COLUNA_ENFEITES + 2 * k]);
    }
    if (!lista.length && !temAlgo) return;
    // Reescreve a linha só com os enfeites da lista, na ordem (enfeite que saiu do site some da planilha).
    const area = aba.getRange(linha, COLUNA_ENFEITES, 1, 2 * MAX_ENFEITES_POR_TEMA);
    area.clearDataValidations();
    area.clearContent();
    lista.forEach(function (e, k) {
      const chave = nomeCurtoTema_(tema) + "/" + e[2];
      const marcado = e[2] in estado ? estado[e[2]] : (chave in antigos ? antigos[chave] : true);
      aba.getRange(linha, COLUNA_ENFEITES + 2 * k).setValue(e[1]);
      aba.getRange(linha, COLUNA_ENFEITES + 2 * k + 1).insertCheckboxes().setValue(marcado);
    });
  });
  for (let k = 0; k < MAX_ENFEITES_POR_TEMA; k++) {
    aba.setColumnWidth(COLUNA_ENFEITES + 2 * k, 190);
    aba.setColumnWidth(COLUNA_ENFEITES + 2 * k + 1, 34);
  }
}

function conferirTemas() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_TEMAS);
  if (!aba) return;
  const lidos = lerAbaTemas_();
  const hoje = new Date();
  lidos.temas.forEach(function (t) {
    const i = lerDataTema_(t.inicio), f = lerDataTema_(t.fim);
    let aviso;
    if (TEMAS_PRONTOS_NO_SITE.indexOf(nomeCurtoTema_(t.tema)) === -1) {
      aviso = "Ainda não existe no site (prontos: Carnaval, Páscoa, Dia das Mães, Dia dos Namorados, Dia dos Pais, Oktoberfest, Halloween, Natal, Ano Novo e Tema livre). Pode deixar a linha.";
    } else if (!t.inicio || !t.fim) {
      aviso = "Sem data: não liga. Preencha Início e Fim (dd/mm/aaaa).";
    } else if (!i || !f || (!i.a) !== (!f.a) || (i.a && (i.a < 2020 || f.a < 2020))) {
      aviso = "Data escrita errada ou sem o ano: use 13/02/2027 ou só os números 13022027.";
    } else if (i.a && numData_(i.a, i.m, i.d) > numData_(f.a, f.m, f.d)) {
      aviso = "O Fim está antes do Início: confira as datas.";
    } else if (campoSemAcento_(t.situacao) !== "ativo") {
      aviso = "DESATIVADO: não liga, mesmo nas datas.";
    } else {
      aviso = "OK: liga de " + t.inicio + " até " + t.fim + (comecoSeDentroTema_(t, hoje) !== null ? " (dentro das datas hoje)" : "");
    }
    aba.getRange(t.linha, 7).setValue(aviso);
  });
  const deHoje = temaDeHoje_(lidos.controle, lidos.temas, hoje);
  let texto = "Nenhum tema";
  if (deHoje) {
    const achado = TEMAS_DA_LISTA.filter(function (n) { return nomeCurtoTema_(n) === deHoje; })[0] || deHoje;
    texto = TEMAS_PRONTOS_NO_SITE.indexOf(deHoje) === -1 ? achado + " (ainda não existe no site: fica sem tema)" : achado;
  }
  aba.getRange(2, 2).setValue(texto);
}

// ---------------- Textos das Informações e número do WhatsApp (Luciano, 24/12/2026, tarefa 155) ----------------
// Aba "Informações": B1 liga/desliga os textos daqui no site; B2 e B3 = o WhatsApp dos pedidos, escrito DUAS vezes
// (só vale se as duas forem iguais: um número errado mandaria os pedidos para outra pessoa).
// Da linha 6 em diante: uma linha por página e uma linha "Pergunta" para cada dúvida frequente.
// Célula vazia = o site usa o texto dele. "-" = deixar sem nada. No texto: "# " subtítulo, "- " item da lista, *dourado*.
// Coluna G "Situação" (Luciano 27/12): DESATIVADO = a página (ou a pergunta) não aparece no site. Em branco = aparece, como sempre foi.
// "Tópico extra 1" a "Tópico extra 5": tópicos prontos no mesmo molde, criados DESATIVADOS. Só aparecem com ATIVO, título e texto;
// botão do WhatsApp só se a coluna F estiver escrita. A imagem vai pela ADM AB, menu 9 (sem ela, um desenho padrão).
// Quem monta a página é o bloco "ab-informacoes" do public/site/index.html (teste: src/domain/informacoesPlanilha.test.ts).

const ABA_INFO = "Informações";
const LINHA_TITULOS_INFO = 4;
const PRIMEIRA_LINHA_INFO = 6;
const PAGINAS_INFO = { "agendamento presencial": "agendamento", "como comprar": "comprar", "entrega e retirada": "entrega", "duvidas frequentes": "duvidas", "sobre loja": "sobre-loja" };
const TITULO_SITUACAO_INFO = "Situação", EXTRAS_INFO = 5;
const LIMITES_INFO = { titulo: 60, card: 160, abertura: 200, texto: 3000, botao: 40, perguntas: 25 };
// Os textos que estavam no site em 24/12/2026 (iguais, letra por letra; o teste confere).
const TEXTOS_INFO = [
  ["Agendamento presencial", "Agendamento presencial", "Experimente nossos perfumes com tranquilidade, em um horário combinado.", "Experimente nossos perfumes com tranquilidade, em um horário combinado.",
    "# Como funciona?\nNão temos uma loja física aberta ao público, mas você pode agendar um horário para experimentar nossos perfumes antes de comprar.\nO atendimento é realizado com horário combinado em Blumenau.", "Agendar pelo WhatsApp"],
  ["Como comprar", "Como comprar", "Veja o passo a passo para fazer seu pedido, pelo catálogo e WhatsApp.", "Faça seu pedido de forma simples pelo catálogo e WhatsApp.",
    "# Passo a passo\n- Escolha a fragrância no catálogo.\n- Selecione o tamanho desejado disponível no produto.\n- O WhatsApp será aberto para você confirmar seu pedido.\n- Combinaremos os detalhes do pedido e do pagamento pelo atendimento.\n# Formas de pagamento\nAceitamos *Pix, cartão de crédito e dinheiro.*", "Falar pelo WhatsApp"],
  ["Entrega e retirada", "Entrega e retirada", "Confira as opções para receber seu pedido ou combinar a retirada.", "Confira as opções para receber seu pedido ou combinar a retirada.",
    "# Opções disponíveis\n- *Retirada no local:* sem custo, com horário agendado.\n- *Entrega por motoboy:* com taxa de entrega.\n- *Envio para outras cidades:* por Correios ou transportadora, conforme o caso.\nO valor da entrega ou do frete é confirmado conforme o endereço e a opção escolhida.", "Consultar pelo WhatsApp"],
  ["Sobre loja", "Sobre loja", "Saiba como funciona nosso atendimento em Blumenau.", "",
    "Não temos loja física, mas atendemos presencialmente em Blumenau somente com horário marcado. Assim, você pode conhecer e experimentar nossos perfumes antes de comprar. Entre em contato pelo WhatsApp para agendar sua visita!", "Agendar pelo WhatsApp"],
  ["Dúvidas frequentes", "Dúvidas frequentes", "Respostas rápidas às dúvidas mais comuns sobre nossos perfumes e pedidos.", "Respostas rápidas às dúvidas mais comuns sobre nossos perfumes e pedidos.", "", ""]
];
const PERGUNTAS_INFO = [
  ["Qual a diferença entre contratipo e perfume original?", "Os contratipos são fragrâncias inspiradas em referências olfativas conhecidas, com identidade e apresentação próprias."],
  ["Qual é a fixação dos perfumes?", "A duração de um perfume, seja ele contratipo ou original, é uma experiência única para cada pessoa. O tipo de pele (mais ou menos oleosa), a temperatura corporal, a hidratação da pele e o ambiente em que a pessoa está afetam a fixação. Por isso, a performance do perfume pode ser diferente em cada um. A melhor forma de garantir uma maior fixação é hidratar bem a pele antes de aplicar o perfume.\nÉ importante lembrar que, assim como os originais, a fixação dos nossos contratipos varia. Temos perfumes que podem durar de 4 a 12 horas ou mais, dependendo não só da sua pele, mas também das notas e da composição de cada fragrância."],
  ["Quais são as formas de pagamento?", "Aceitamos Pix, cartão de crédito e dinheiro."],
  ["Vocês enviam para outras cidades?", "Sim. O envio pode ser feito por Correios ou transportadora, conforme o destino e a opção combinada."],
  ["Aviso sobre marcas e imagens de referência", "As imagens, fotografias e nomes de marcas exibidos em nosso catálogo são utilizados exclusivamente como referência visual e olfativa, com a finalidade de facilitar a identificação das fragrâncias que inspiram nossos produtos.\nA Artesanal Blumenau é uma marca independente e não possui qualquer vínculo, associação, parceria, autorização ou representação oficial das marcas mencionadas ou de seus respectivos fabricantes e titulares.\nNossos produtos são fragrâncias autorais inspiradas em referências do mercado, comercializadas sob a identidade da Artesanal Blumenau, não sendo produtos originais, licenciados ou fabricados pelas marcas citadas.\nTodas as marcas, nomes e imagens de terceiros pertencem aos seus respectivos titulares."]
];

// "(47) 99932-1202", "47 999321202" ou "+55 47 ..." → "5547999321202"; o que não for número de telefone do Brasil → "".
function whatsappLimpo_(v) {
  let n = String(v == null ? "" : v).replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  return /^55[1-9]\d(9\d{8}|[2-5]\d{7})$/.test(n) ? n : "";
}

// Lê a aba → { ativo, whatsapp, paginas, perguntas, linhas }; sem a aba → null. "linhas" é só para os avisos.
function lerAbaInformacoes_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_INFO);
  if (!aba) return null;
  const topo = aba.getRange(1, 2, 3, 1).getDisplayValues().map(function (l) { return String(l[0]).trim(); });
  const n1 = whatsappLimpo_(topo[1]), n2 = whatsappLimpo_(topo[2]);
  const r = { ativo: campoSemAcento_(topo[0]) === "ativo", whatsapp: n1 && n1 === n2 ? n1 : "", paginas: {}, perguntas: [], extras: [], escondidas: [], linhas: [], topo: topo };
  const comSituacao = temSituacaoInfo_(aba);
  const ultima = aba.getLastRow();
  if (ultima < PRIMEIRA_LINHA_INFO) return r;
  aba.getRange(PRIMEIRA_LINHA_INFO, 1, ultima - PRIMEIRA_LINHA_INFO + 1, 7).getDisplayValues().forEach(function (l, i) {
    const c = l.map(function (v) { return String(v == null ? "" : v).trim(); }), situacao = comSituacao ? campoSemAcento_(c[6]) : "", desligada = situacao === "desativado", tipo = campoSemAcento_(c[0]), linha = PRIMEIRA_LINHA_INFO + i;
    if (!c.slice(0, 6).join("")) return;
    const p = { titulo: c[1], card: c[2], abertura: c[3], texto: c[4], botao: c[5] };
    let aviso = avisoDoTextoInfo_(p);
    const extra = (tipo.match(/^topico extra ([1-5])$/) || [])[1];
    if (extra) {
      const falta = [p.titulo && p.titulo !== "-" ? "" : "o título (coluna B)", p.texto && p.texto !== "-" ? "" : "o texto (coluna E)"].filter(String).join(" e ");
      if (r.extras.some(function (x) { return x.n === Number(extra); })) aviso = "Tópico repetido: vale a primeira linha.";
      else if (situacao !== "ativo") aviso = "DESATIVADO: não aparece no site." + (falta ? "" : " Está pronto: mude para ATIVO quando quiser.");
      else if (falta) aviso = "Não aparece: falta " + falta + ".";
      else {
        const x = { n: Number(extra) };
        Object.keys(p).forEach(function (k) { x[k] = p[k].slice(0, LIMITES_INFO[k]); });
        r.extras.push(x);
        if (!aviso) aviso = "OK: NO AR, depois dos outros tópicos." + (p.card ? "" : " Falta a frase no card (coluna C).");
      }
    } else if (tipo === "pergunta") {
      if (desligada) aviso = "DESATIVADO: esta pergunta não aparece no site.";
      else if (!p.titulo || !p.texto) aviso = "Não aparece: falta a " + (p.titulo ? "resposta (coluna E)" : "pergunta (coluna B)") + ".";
      else if (r.perguntas.length >= LIMITES_INFO.perguntas) aviso = "Não aparece: o limite é " + LIMITES_INFO.perguntas + " perguntas.";
      else r.perguntas.push({ p: p.titulo.slice(0, 160), r: p.texto.slice(0, LIMITES_INFO.texto) });
    } else if (PAGINAS_INFO[tipo] && !r.paginas[PAGINAS_INFO[tipo]]) {
      Object.keys(p).forEach(function (k) { p[k] = p[k].slice(0, LIMITES_INFO[k]); });
      r.paginas[PAGINAS_INFO[tipo]] = p;
      if (desligada) { r.escondidas.push(PAGINAS_INFO[tipo]); aviso = "DESATIVADO: este tópico não aparece no site."; }
    } else {
      aviso = PAGINAS_INFO[tipo] ? "Página repetida: vale a primeira linha." : "Não conheço esta página. Na coluna A use o nome original, Tópico extra (1 a 5) ou a palavra Pergunta.";
    }
    r.linhas.push({ linha: linha, aviso: aviso || "OK" });
  });
  return r;
}

// Antes de usar "Preparar aba Informações" com este código, a coluna G ainda é a do Aviso.
function temSituacaoInfo_(aba) { return String(aba.getRange(LINHA_TITULOS_INFO, 7).getDisplayValues()[0][0]).trim() === TITULO_SITUACAO_INFO; }

function avisoDoTextoInfo_(p) {
  const longo = Object.keys(p).filter(function (k) { return p[k].length > LIMITES_INFO[k] && k !== "titulo"; })[0];
  if (longo) return "Texto comprido demais: o site corta depois de " + LIMITES_INFO[longo] + " letras.";
  if (p.texto.split("\n").some(function (l) { return l.split("*").length % 2 === 0; })) return "Confira o asterisco: para ficar dourado, um no começo e outro no fim, na mesma linha.";
  return "";
}

function prepararAbaInformacoes() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA_INFO);
  const nova = !aba;
  if (nova) aba = planilha.insertSheet(ABA_INFO, planilha.getSheets().length); // no fim: a 1ª aba continua sendo a do site
  if (nova) {
    aba.getRange(1, 1, 200, 6).setNumberFormat("@"); // texto puro: "- item" e o telefone ficam como foram escritos
    aba.getRange(1, 1, 3, 3).setValues([
      ["Textos desta aba no site", "ATIVO", ""],
      ["WhatsApp dos pedidos", "", ""],
      ["Repita o WhatsApp", "", ""]
    ]);
  }
  aba.getRange(1, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build());
  // A coluna G era a do Aviso até 27/12: os avisos velhos saem antes de ela virar a Situação.
  if (!temSituacaoInfo_(aba) && aba.getLastRow() >= PRIMEIRA_LINHA_INFO) aba.getRange(PRIMEIRA_LINHA_INFO, 7, aba.getLastRow() - PRIMEIRA_LINHA_INFO + 1, 1).setValue("");
  aba.getRange(LINHA_TITULOS_INFO, 1, 2, 8).setValues([
    ["Página", "Título", "Frase no card", "Frase embaixo do título", "Texto", "Botão do WhatsApp", TITULO_SITUACAO_INFO, "Aviso"],
    ["Não mudar. Dúvida nova: escreva Pergunta numa linha nova", "Título da página, ou a pergunta", "Aparece na Central de Informações", "Aparece no alto da página",
      "Uma linha para cada parágrafo (Ctrl + Enter pula linha). # no começo = subtítulo. - no começo = item da lista. *assim* = dourado",
      "O que está escrito no botão. No tópico extra, em branco = sem botão", "ATIVO = aparece no site. DESATIVADO = não aparece", "O script confere e avisa aqui"]
  ]);
  const lida = lerAbaInformacoes_();
  const linhas = TEXTOS_INFO.filter(function (t) { return !lida.paginas[PAGINAS_INFO[campoSemAcento_(t[0])]]; });
  if (nova) PERGUNTAS_INFO.forEach(function (p) { linhas.push(["Pergunta", p[0], "", "", p[1], ""]); }); // só na 1ª vez: pergunta apagada por ele não volta
  const nomes = aba.getRange(PRIMEIRA_LINHA_INFO, 1, Math.max(aba.getLastRow() - PRIMEIRA_LINHA_INFO + 1, 1), 1).getDisplayValues().map(function (l) { return campoSemAcento_(l[0]); });
  for (let i = 1; i <= EXTRAS_INFO; i++) if (nomes.indexOf("topico extra " + i) < 0) linhas.push(["Tópico extra " + i, "", "", "", "", ""]);
  if (linhas.length) aba.getRange(Math.max(aba.getLastRow() + 1, PRIMEIRA_LINHA_INFO), 1, linhas.length, 6).setValues(linhas);

  const n = Math.max(aba.getLastRow() - PRIMEIRA_LINHA_INFO + 1, 1);
  // Situação: o que ele já escolheu fica; em branco vira ATIVO, e o tópico extra vira DESATIVADO.
  aba.getRange(PRIMEIRA_LINHA_INFO, 7, n, 1).setValues(aba.getRange(PRIMEIRA_LINHA_INFO, 1, n, 7).getDisplayValues().map(function (l) {
    if (!l.slice(0, 6).join("").trim()) return [""];
    return [String(l[6]).trim() || (/^topico extra/.test(campoSemAcento_(l[0])) ? "DESATIVADO" : "ATIVO")];
  }));
  aba.getRange(PRIMEIRA_LINHA_INFO, 7, n + 30, 1).setHorizontalAlignment("center")
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build());
  aba.getRange(1, 1, 3, 1).setFontWeight("bold");
  aba.getRange(LINHA_TITULOS_INFO, 1, 1, 8).setFontWeight("bold");
  aba.getRange(LINHA_TITULOS_INFO + 1, 1, 1, 8).setFontStyle("italic").setFontColor("#777777").setWrap(true);
  aba.getRange(PRIMEIRA_LINHA_INFO, 1, n, 8).setWrap(true).setVerticalAlignment("top");
  [170, 220, 240, 240, 560, 170, 120, 260].forEach(function (largura, i) { aba.setColumnWidth(i + 1, largura); });
  aba.setFrozenRows(LINHA_TITULOS_INFO + 1);
  conferirInformacoes();
}

function conferirInformacoes() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet(), aba = planilha.getSheetByName(ABA_INFO);
  if (!aba) return;
  const r = lerAbaInformacoes_(), n1 = whatsappLimpo_(r.topo[1]), n2 = whatsappLimpo_(r.topo[2]);
  let numero;
  if (!r.topo[1] && !r.topo[2]) numero = "Vazio: o site usa o número de sempre, (47) 99932-1202.";
  else if (!n1) numero = "NÃO VALE: escreva com DDD, ex.: (47) 99932-1202. O site continua com o número de sempre.";
  else if (n1 !== n2) numero = "NÃO VALE: os dois números não são iguais. O site continua com o número de sempre.";
  else numero = "OK: os pedidos vão para (" + n1.slice(2, 4) + ") " + n1.slice(4, -4) + "-" + n1.slice(-4) + ". Faça um pedido de teste.";
  aba.getRange(1, 3, 3, 1).setValues([
    [r.ativo ? "O site mostra os textos daqui. Para ver antes do cliente: DESATIVADO e o endereço do site com ?textos=previa no fim" : "DESATIVADO: o site mostra os textos antigos dele. Você vê os daqui com ?textos=previa no fim do endereço"],
    [numero],
    ["Escreva o mesmo número nas duas linhas. É a segurança contra número errado"]
  ]);
  r.linhas.forEach(function (l) { aba.getRange(l.linha, temSituacaoInfo_(aba) ? 8 : 7).setValue(l.aviso); });
}

// ---------------- Banners do site com data (Luciano, 25/12/2026, tarefa 159) ----------------
// Aba "Banners": uma linha para cada banner, de 1 a 10, todos com Início e Fim (Luciano 16h15: "todos, de 1 a 10").
// A imagem mandada pela ADM AB (menu 9, Banner) entra NO LUGAR do banner de sempre daquele número: do Início ao Fim ou, SEM DATA, sempre.
// (Luciano 16h50: "eu é que determino na planilha"; a janelinha não pergunta nada sobre datas.)
// Coluna "Fora das datas": "Fica o de sempre" (padrão: o banner de sempre volta sozinho) ou "Não aparece" (o número some do site).
// DESATIVADO, data errada ou planilha fora do ar = fica o banner de sempre.
// Os nomes (colunas B e C) são só para ele se localizar: não aparecem no site.
// Coluna I "Posição" (Luciano 26/12): a ordem no site. A linha não muda de lugar; os sem posição seguem na sequência do número.
// Só os 10. A lista cinza dos banners de data, que era cópia da aba Temas, saiu (Luciano 29/12: "vai me confundir"). Não recolocar.
// Quem troca é o site (public/site/index.html, abBannerTrocar e abBannerTirar; teste: src/domain/bannersTemporarios.test.ts).

const ABA_BANNERS = "Banners";
const LINHA_TITULOS_BANNERS = 3;
const PRIMEIRA_LINHA_BANNERS = 5;
const QUANTOS_BANNERS = 10;
const TITULO_SEGUNDOS = "Segundos de cada banner";   // F1; o número para todos fica na H1 e o aviso na I1 (Luciano 26/12)
const TITULO_SEGUNDOS_LINHA = "Segundos";   // coluna H: só daquele banner; em branco = o da H1. O Aviso passou da H para a I
const TITULO_POSICAO = "Posição";   // coluna I (Luciano 26/12): a ordem no site; em branco = a do número. O Aviso passou da I para a J
const SEGUNDOS_DE_SEMPRE = 6, SEGUNDOS_MINIMO = 3, SEGUNDOS_MAXIMO = 20;
const TITULO_FORA = "Fora das datas";
const FORA_DAS_DATAS = ["Fica o de sempre", "Não aparece"];
const BANNERS_DE_SEMPRE = ["Consultar o catálogo (barra de busca)", "Como comprar em 3 passos", "Perfume ABF103 (Oriental Floral)",
  "Fixação de perfume (4 a 12 horas)", "Perfume ABU034 (NOVO)", "", "", "", "", ""];   // os que estavam no site em 25/12/2026

// A 1ª versão da aba (25/12 às 16h) tinha só 5 linhas e não tinha a coluna "Fora das datas": "Preparar" converte.
function abaBannersNova_(aba) {
  return String(aba.getRange(LINHA_TITULOS_BANNERS, 7).getDisplayValue()).trim() === TITULO_FORA;
}

// Os banners: [{ lugar, linha, deSempre, comData, inicio, fim, situacao, fora, celulas }]; sem a aba → null.
function lerAbaBanners_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_BANNERS);
  if (!aba) return null;
  const nova = abaBannersNova_(aba);
  const comSegundos = temSegundos_(aba), comPosicao = temPosicao_(aba);
  return aba.getRange(PRIMEIRA_LINHA_BANNERS, 1, QUANTOS_BANNERS, 9).getValues().map(function (l, i) {
    return {
      lugar: Number(l[0]), linha: PRIMEIRA_LINHA_BANNERS + i,
      deSempre: String(l[1] || "").trim(), comData: String(l[2] || "").trim(),
      inicio: textoDataCelula_(l[3]), fim: textoDataCelula_(l[4]),
      situacao: String(l[5] || "").trim().toUpperCase(),
      fora: nova && campoSemAcento_(l[6]) === "nao aparece" ? FORA_DAS_DATAS[1] : FORA_DAS_DATAS[0],
      segundos: comSegundos ? segundosValidos_(l[7]) : 0, segundosEscrito: comSegundos ? String(l[7] == null ? "" : l[7]).trim() : "",
      posicao: comPosicao ? posicaoValida_(l[8]) : 0, posicaoEscrita: comPosicao ? String(l[8] == null ? "" : l[8]).trim() : "", celulas: l
    };
  }).filter(function (b, i, todos) {
    return b.lugar >= 1 && b.lugar <= QUANTOS_BANNERS && todos.findIndex(function (x) { return x.lugar === b.lugar; }) === i;
  });
}

// Quantos segundos cada banner fica na tela (o mesmo para todos). Em branco ou fora de 3 a 20 → 0, e o site usa 6.
function lerSegundosDosBanners_() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_BANNERS);
  if (!aba || !temSegundos_(aba)) return 0;
  return segundosValidos_(textoDosSegundos_(aba));
}
function segundosValidos_(v) {
  const n = Number(String(v == null ? "" : v).trim().replace(",", "."));
  return n >= SEGUNDOS_MINIMO && n <= SEGUNDOS_MAXIMO ? n : 0;
}
// Antes de usar "Preparar aba Banners" com este código, a coluna H ainda é a do Aviso.
function temSegundos_(aba) { return String(aba.getRange(LINHA_TITULOS_BANNERS, 8).getDisplayValue()).trim() === TITULO_SEGUNDOS_LINHA; }
// Antes de usar "Preparar aba Banners" com este código, a coluna I ainda é a do Aviso.
function temPosicao_(aba) { return String(aba.getRange(LINHA_TITULOS_BANNERS, 9).getDisplayValue()).trim() === TITULO_POSICAO; }
function posicaoValida_(v) { const n = Number(String(v == null ? "" : v).trim()); return n >= 1 && n <= QUANTOS_BANNERS && n % 1 === 0 ? n : 0; }
function colunaDoAviso_(aba) { return temPosicao_(aba) ? 10 : temSegundos_(aba) ? 9 : 8; }
function textoDosSegundos_(aba) { return String(aba.getRange(1, 8).getDisplayValue()).trim(); }

// Cria a aba ou arruma a que existe. O que ele escreveu (nomes, datas, situação) nunca é trocado.
function prepararAbaBanners() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const antes = lerAbaBanners_() || [];
  let aba = planilha.getSheetByName(ABA_BANNERS);
  const segundos = lerSegundosDosBanners_() || SEGUNDOS_DE_SEMPRE;
  if (!aba) aba = planilha.insertSheet(ABA_BANNERS, planilha.getSheets().length);   // no fim: a 1ª aba continua sendo a do site
  tirarListaCinza_(aba);

  aba.getRange(1, 1, 4, 10).setValues([
    ["BANNERS DO SITE", "Todos podem ter Início e Fim. A imagem vai pela ADM AB, menu 9, Banner (o mesmo número da linha)", "", "", "", TITULO_SEGUNDOS, "", segundos, "", ""],
    ["", "Sem data = fica no ar sempre. Para ver antes dos clientes: endereço do site + /?banners=previa", "", "", "", "", "", "", "", ""],
    ["Banner", "Banner de sempre", "Banner novo", "Início", "Fim", "Situação", TITULO_FORA, TITULO_SEGUNDOS_LINHA, TITULO_POSICAO, "Aviso"],
    ["Número (não mudar)", "Nome só para você se localizar", "O que você mandou pelo menu 9. Nome só para você se localizar", "Primeiro dia. Pode digitar sem barra: 10012027",
      "Último dia, inclusive. Pode digitar sem barra", "DESATIVADO = o banner novo não aparece", "Fica o de sempre, ou o número some do site", "Só deste banner. Em branco = o número lá de cima", "1 = o primeiro do site. Em branco = segue a ordem do número", "O script confere e avisa aqui"]
  ]);
  const linhas = BANNERS_DE_SEMPRE.map(function (nome, i) {
    const a = antes.filter(function (b) { return b.lugar === i + 1; })[0];
    return a ? [i + 1].concat(a.celulas.slice(1, 5), [a.situacao || "ATIVO", a.fora, a.segundosEscrito ? a.celulas[7] : "", a.posicaoEscrita ? a.celulas[8] : "", ""]) : [i + 1, nome, "", "", "", "ATIVO", FORA_DAS_DATAS[0], "", "", ""];
  });
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 1, linhas.length, 10).setNumberFormat("General").setFontColor("#000000").setFontWeight("normal").setValues(linhas);

  aba.getRange(PRIMEIRA_LINHA_BANNERS, 4, QUANTOS_BANNERS, 2).setNumberFormat("dd/mm/yyyy")
    .setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true)
      .setHelpText("Escreva a data assim: 10/01/2027 (ou só os números: 10012027)").build());
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 6, QUANTOS_BANNERS, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build());
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 7, QUANTOS_BANNERS, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(FORA_DAS_DATAS, true).build());

  const regraSegundos = SpreadsheetApp.newDataValidation().requireNumberBetween(SEGUNDOS_MINIMO, SEGUNDOS_MAXIMO).setAllowInvalid(true)
    .setHelpText("Só o número, de " + SEGUNDOS_MINIMO + " a " + SEGUNDOS_MAXIMO + ".").build();
  aba.getRange(1, 8).setNumberFormat("General").setFontWeight("bold").setHorizontalAlignment("center").setDataValidation(regraSegundos);
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 8, QUANTOS_BANNERS, 1).setHorizontalAlignment("center").setDataValidation(regraSegundos);
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 9, QUANTOS_BANNERS, 1).setWrap(false).setHorizontalAlignment("center")
    .setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, QUANTOS_BANNERS).setAllowInvalid(true)
      .setHelpText("Só o número: 1 = o primeiro do site. Em branco = segue a ordem do número.").build());
  aba.getRange(1, 6).setFontWeight("bold");
  aba.getRange(1, 1).setFontWeight("bold");
  aba.getRange(LINHA_TITULOS_BANNERS, 1, 1, 10).setFontWeight("bold");
  aba.getRange(LINHA_TITULOS_BANNERS + 1, 1, 1, 10).setFontStyle("italic").setFontColor("#777777").setWrap(true);
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 1, QUANTOS_BANNERS, 1).setHorizontalAlignment("center");
  aba.getRange(PRIMEIRA_LINHA_BANNERS, 10, QUANTOS_BANNERS, 1).setWrap(true);
  [130, 220, 220, 105, 105, 115, 135, 100, 100, 420].forEach(function (largura, i) { aba.setColumnWidth(i + 1, largura); });
  aba.setFrozenRows(LINHA_TITULOS_BANNERS + 1);
  conferirBanners();
}

function avisoDoBanner_(b, hoje) {
  const i = lerDataTema_(b.inicio), f = lerDataTema_(b.fim), h = numData_(hoje.getFullYear(), hoje.getMonth() + 1, hoje.getDate());
  const some = b.fora === FORA_DAS_DATAS[1];
  if (!b.inicio && !b.fim) return b.comData || b.deSempre ? "Sem data: fica no ar sempre." : "Livre.";
  if (!b.inicio || !b.fim) return "Falta o " + (b.inicio ? "Fim" : "Início") + ". Enquanto isso, o banner novo não aparece.";
  if (!i || !f || (!i.a) !== (!f.a) || (i.a && (i.a < 2020 || f.a < 2020))) return "Data escrita errada ou sem o ano: use 10/01/2027 ou só os números 10012027.";
  if (i.a && numData_(i.a, i.m, i.d) > numData_(f.a, f.m, f.d)) return "O Fim está antes do Início: confira as datas.";
  if (b.situacao !== "ATIVO") return "DESATIVADO: o banner novo não aparece" + (b.deSempre ? ", fica o de sempre." : ".");
  const depois = some ? "o número " + b.lugar + " some do site" : b.deSempre ? "volta o de sempre" : "sai do site";
  if (comecoSeDentroTema_(b, hoje) !== null) return "Dentro das datas: NO AR até " + b.fim + ". Depois, " + depois + ". (A imagem já foi enviada? ADM AB, menu 9)";
  if (i.a && h > numData_(f.a, f.m, f.d)) return "Já acabou em " + b.fim + (some ? ". O número " + b.lugar + " não aparece no site." : b.deSempre ? ". Voltou o de sempre." : ". Saiu do site.");
  return "OK: entra em " + b.inicio + " e fica até " + b.fim + ". Depois, " + depois + "." + (some ? " Até lá, o número " + b.lugar + " não aparece." : "");
}

// Quem tem posição vai para aquele lugar; os outros andam uma casa. A conta é do site (abBannerOrdenar).
function avisoDaPosicao_(b, todos) {
  if (!b.posicaoEscrita) return "";
  if (!b.posicao) return " Posição: escreva de 1 a " + QUANTOS_BANNERS + "; enquanto isso segue a ordem do número.";
  const iguais = todos.filter(function (x) { return x.posicao === b.posicao && x.lugar !== b.lugar; }).map(function (x) { return x.lugar; });
  return iguais.length ? " ATENÇÃO: a posição " + b.posicao + " também está no banner " + iguais.join(" e ") + ". Aparece antes o de número menor."
    : " Posição " + b.posicao + " no site" + (b.posicao === 1 ? " (o primeiro)." : ".");
}

// Apaga a lista cinza "BANNERS DE DATA" que versões antigas escreviam embaixo dos 10. Sem esse título, não mexe em nada.
function tirarListaCinza_(aba) {
  const comeco = PRIMEIRA_LINHA_BANNERS, ultima = aba.getLastRow();
  if (ultima < comeco) return;
  const i = aba.getRange(comeco, 1, ultima - comeco + 1, 1).getDisplayValues().findIndex(function (l) { return String(l[0]).trim() === "BANNERS DE DATA"; });
  if (i < 0) return;
  const vazias = [];
  for (let n = comeco + i; n <= ultima; n++) vazias.push(["", "", "", "", "", "", "", "", "", ""]);
  aba.getRange(comeco + i, 1, vazias.length, 10).setValues(vazias).setNumberFormat("General").setFontColor("#000000").setFontWeight("normal");
}

function conferirBanners() {
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_BANNERS);
  if (!aba || !abaBannersNova_(aba)) return;
  const hoje = new Date(), coluna = colunaDoAviso_(aba);
  if (temSegundos_(aba)) {
    const s = lerSegundosDosBanners_();
    aba.getRange(1, coluna).setValue(s ? "OK: cada banner fica " + String(s).replace(".", ",") + " segundos. Para um só diferente, escreva na linha dele."
      : (textoDosSegundos_(aba) ? "Escreva só um número, de " + SEGUNDOS_MINIMO + " a " + SEGUNDOS_MAXIMO + ". Enquanto isso" : "Em branco") + ": o site usa " + SEGUNDOS_DE_SEMPRE + " segundos.");
  }
  const banners = lerAbaBanners_();
  banners.forEach(function (b) {
    const tempo = b.segundosEscrito && !b.segundos ? " Segundos: escreva de " + SEGUNDOS_MINIMO + " a " + SEGUNDOS_MAXIMO + "; enquanto isso vale o de cima." : "";
    aba.getRange(b.linha, coluna).setValue(avisoDoBanner_(b, hoje) + tempo + avisoDaPosicao_(b, banners));
  });
  tirarListaCinza_(aba);
}
