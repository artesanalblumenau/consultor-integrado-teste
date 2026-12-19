// API do Catálogo AB — DENTRO da planilha PEFUMES (conta da Artesanal), Extensões → Apps Script (19/12/2026).
// Implantação "Catálogo AB" (App da Web, executar como artesanalblumenau@gmail.com, acesso: qualquer pessoa),
// endereço AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C (APPS_SCRIPT_URL no public/site/index.html,
// DEFAULT_APPS_SCRIPT_CATALOG_URL em src/domain/realCatalog.ts e CATALOGO_URL na Rotinas de Notas).
// Só LÊ a PEFUMES e entrega a lista ao site. Conferido 19/12: lista idêntica à do antigo.
// Antigo (reserva, desligar depois de umas semanas): projeto solto "Projeto sem título" na conta luc.bnu, AKfycbxBbWss8ATylnQ8...;
// a cópia solta "API do Catálogo AB" (AKfycbxLP30a..., conta da Artesanal, 17/12) pode ser apagada. Mesmo código nos três.

function doGet(e) {
  const planilha = SpreadsheetApp.openById(
    "1ju4dgAVoEcqjLhkr345CR-2NxXu1zD1RCzfRPxVGgmo"
  );

  const aba = planilha.getSheetById(43334183);
  const dados = aba.getDataRange().getDisplayValues();

  const resposta = JSON.stringify(dados);
  const callback = e && e.parameter && e.parameter.callback;

  if (callback && /^[a-zA-Z_$][\w.$]*$/.test(callback)) {
    return ContentService
      .createTextOutput(callback + "(" + resposta + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(resposta)
    .setMimeType(ContentService.MimeType.JSON);
}
