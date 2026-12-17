// Planilha "MENSAGENS DO SITE" (Google) — Extensões → Apps Script. Cópia guardada em 17/12/2026, colada pelo Luciano.
// Usada pelo site do consultor E pelo catálogo oficial: título da aba, letreiros PC/celular, rodapés e
// liga/desliga do consultor (linha "Consultor", coluna STATUS; lido pelo Worker em worker/consultorSheetSwitch.ts).
// Colunas: A campo | B mensagem | C tamanho | D status (ativo/desativado) | E tempo do letreiro (10 a 180 s).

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
      statusConsultor: statusConsultor
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
