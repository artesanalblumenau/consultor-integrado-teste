import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Luciano 16/12 21h24: o que o "Log" mostrava agora vai para a aba Conversas do Caderno (Quem respondeu detalhado,
// Tempo, Mensagem nº). Os botões "Diag"/"Diagnóstico" e "Log" saem do chat (computador e celular): o cliente não vê
// nada técnico. "Nova conversa", WhatsApp e fechar continuam.
const app = fs.readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

test('chat sem os botões Diag/Diagnóstico e Log (computador e celular)', () => {
  assert.doesNotMatch(app, /onClick=\{handleToggleDiagnostics\}/, 'botão Diag/Diagnóstico');
  assert.doesNotMatch(app, /setDiagnosticsPanelOpen\(\(open\) => !open\)/, 'botão Log');
  assert.doesNotMatch(app, />Log \(\{diagnosticEntries\.length\}\)</);
  assert.doesNotMatch(app, />Diag \{diagnosticsEnabled/);
});

test('o resto da barra do chat continua: Nova conversa (celular e computador) e WhatsApp', () => {
  assert.ok((app.match(/aria-label="Iniciar nova conversa com o Consultor AB"/g) || []).length >= 1);
  assert.match(app, /wa\.me/);
});
