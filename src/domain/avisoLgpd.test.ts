// Aviso de LGPD (Luciano 18/12/2026 23h16): uma frase a mais no aviso que já fica embaixo do campo de digitar do chat
// (sempre visível, celular e computador), junto do aviso de IA. Nada novo na tela da conversa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const chat = fs.readFileSync(new URL('../components/ChatWorkspace.tsx', import.meta.url), 'utf8');
const bloco = chat.slice(chat.indexOf('data-testid="ai-transparency-notice"'), chat.indexOf('</form>'));

test('aviso embaixo do chat: continua o aviso de IA e ganha a frase de LGPD', () => {
  assert.ok(bloco.length > 0, 'bloco ai-transparency-notice não encontrado');
  assert.match(bloco, /Este atendimento é realizado por inteligência artificial\./);
  assert.match(bloco, /As sugestões são orientativas e podem variar conforme a percepção de cada pessoa\./);
  assert.match(bloco, /As perguntas são guardadas, sem nome ou telefone, para melhorar o atendimento\./);
});

test('aviso de LGPD não vira mensagem na conversa (só no rodapé do chat)', () => {
  const fora = chat.replace(bloco, '');
  assert.doesNotMatch(fora, /As perguntas são guardadas, sem nome ou telefone/);
});
