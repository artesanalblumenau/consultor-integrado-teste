// Projeto solto "Projeto sem título" (Apps Script), numa OUTRA conta Google do Luciano (não a conta da loja).
// É o script que entrega a lista de perfumes da planilha PEFUMES ao site (APPS_SCRIPT_URL no public/site/index.html)
// e ao catálogo oficial. Implantação "Sem título", Versão 2 de 21/10/2026 19:45, código AKfycbxBbWss8ATylnQ8...
// Cópia fiel guardada em 17/12/2026, colada pelo Luciano. NÃO mexer sem necessidade: é o coração do site.
// Ele lê a PEFUMES pelo ID; a conta onde ele mora precisa continuar com acesso à planilha.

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
