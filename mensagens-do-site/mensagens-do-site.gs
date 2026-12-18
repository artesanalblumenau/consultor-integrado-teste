// Planilha "MENSAGENS DO SITE" (Google) — Extensões → Apps Script. Cópia guardada em 17/12/2026, colada pelo Luciano.
// Usada pelo site do consultor E pelo catálogo oficial: título da aba, letreiros PC/celular, rodapés e
// liga/desliga do consultor (linha "Consultor", coluna STATUS; lido pelo Worker em worker/consultorSheetSwitch.ts).
// Colunas: A campo | B mensagem | C tamanho | D status (ativo/desativado) | E tempo do letreiro (10 a 180 s).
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
//   Com os 3 pesos certos, o "Peso" das linhas "Frete N frascos" não é usado (ficam só as medidas e o seguro).
//   Caixas por faixa (Luciano, 18/12/2026), SÓ medidas (o peso vem das 3 linhas acima):
//   "Frete caixa até 3 frascos"   B = A 9 | L 14 | C 18   (1 a 3 frascos)
//   "Frete caixa até 10 frascos"  B = medidas da caixa grande (4 a 10 frascos). Enquanto estiver "A __ | L __ | C __",
//                                 com 4 ou mais frascos o site diz que o frete é combinado pelo WhatsApp.
//   Mudou a caixa? Troque as medidas. Outra caixa? Crie outra linha "Frete caixa até N frascos".
//   Com essas linhas, as antigas "Frete 1 frasco" / "Frete 2 frascos" não valem mais (pode apagar).
//   "Frete seguro" = só lembrete: o SEGURO É AUTOMÁTICO (o site declara o valor dos perfumes do carrinho).
// Menu "Frete AB" → "Preparar linhas do frete" cria as linhas do frete que faltarem (inclusive as 3 de peso). A coluna F avisa se algo está escrito errado.

function doGet() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  const dados = planilha.getDataRange().getDisplayValues();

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

  // Frete (sem a linha "Frete" = DESLIGADO)
  let statusFrete = "";
  let frete1Frasco = "";
  let frete2Frascos = "";
  let freteServicos = "";
  const freteCaixas = {};
  const fretePesos = {};
  const freteCaixasAte = {};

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

  return ContentService
    .createTextOutput(JSON.stringify({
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

      // Frete
      statusFrete: statusFrete,
      frete1Frasco: frete1Frasco,
      frete2Frascos: frete2Frascos,
      freteServicos: freteServicos,
      freteCaixas: freteCaixas,
      fretePesos: fretePesos,
      freteCaixasAte: freteCaixasAte
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

// ---------------- Frete: menu, linhas prontas e aviso (Luciano, 17/12/2026) ----------------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Frete AB")
    .addItem("Preparar linhas do frete", "prepararLinhasFrete")
    .addItem("Conferir linhas do frete", "conferirFrete")
    .addToUi();
}

function abaDoSite_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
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

// "frete peso 60 ml" / "frete peso 60ml" → "60"; "frete peso 100 ml" → "100"; "frete peso caixa" → "caixa"; outra coisa → "".
function qualPeso_(campo) {
  const m = String(campo || "").replace(/\s+/g, " ").match(/^frete peso (60|100) ?ml$|^frete peso (caixa)$/);
  return m ? (m[1] || m[2]) : "";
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
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(["ATIVO", "DESATIVADO"], true).build();
  const todos = aba.getDataRange().getDisplayValues();
  todos.forEach(function (linha, i) {
    if (campoSemAcento_(linha[0]) === "frete") aba.getRange(i + 1, 4).setDataValidation(regra);
  });
  conferirFrete();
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
        ? "OK (kg)"
        : "Escreva só o peso em kg, ex.: 0,15. Enquanto faltar um dos 3 pesos, o site usa o Peso das linhas Frete N frascos.";
    } else if (campo === "frete servicos") {
      aviso = String(linha[1] || "").trim() ? "OK (separe por vírgula)" : "Vazio: aparecem Correios, Jadlog, J&T e Loggi (todas as modalidades)";
    }
    if (aviso !== null) aba.getRange(i + 1, 6).setValue(aviso);
  });
}

function onEdit(e) {
  if (!e || !e.range || e.range.getSheet().getIndex() !== 1) return;
  const linha = e.range.getRow();
  const campo = campoSemAcento_(e.range.getSheet().getRange(linha, 1).getDisplayValue());
  if (campo.indexOf("frete") === 0) conferirFrete();
}
