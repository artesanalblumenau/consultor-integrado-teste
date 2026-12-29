import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12: "tem uma IA que vai vencer, que a Google vai tirar fora... dá para vir me avisando um mês antes... para cada um vai vir um e-mail".
const VIGIA = fs.readFileSync(new URL('../rotinas/vigia-do-consultor.gs', import.meta.url), 'utf8');
const DUAS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
function rodar(hoje: string, ia: unknown, funcao = 'vigiar', vence = '2027-12-18') {
  const emails: any[][] = [];
  const ctx: any = {
    console: { log() {} }, Utilities: { formatDate: (_d: unknown, _f: string, m: string) => (m === 'yyyy-MM-dd' ? hoje : 'hoje'), sleep() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) },
    MailApp: { sendEmail: (...a: any[]) => emails.push(a) },
    UrlFetchApp: { fetch: (u: string) => {
      const corpo = u.includes('/api/ia') ? ia : u.includes('/api/frete?') ? { opcoes: [{}] } : u.includes('/frete/chave') ? { vence } : u.includes('/frete/') ? { ativo: true } : u.includes('/api/catalog') ? { products: Array(196).fill({}) }
        : u.includes('/api/chat') ? { replyText: 'R$ 92', recommendations: [{ code: 'ABM001', genderProfile: 'masculino' }] } : { consultantEnabled: true };
      return { getContentText: () => JSON.stringify(corpo), getResponseCode: () => 200 };
    } },
  };
  vm.createContext(ctx); vm.runInContext(VIGIA + '\nconferirPlanilhas_ = function () { return []; };', ctx); ctx[funcao]();
  return emails;
}
const usa = (principal: string, reserva: string, disponiveis: string[] | null = DUAS) => ({ principal, reserva, disponiveis });
const HOJE = usa('gemini-3.1-flash-lite', 'gemini-3.5-flash-lite');

test('IA com data para sair: avisa 35, 30, 15 e 7 dias antes e todo dia no fim; nos outros dias fica quieto', () => {
  for (const quieto of ['2026-12-28', '2027-04-01', '2027-04-03', '2027-05-01', '2027-05-08']) assert.deepEqual(rodar(quieto, HOJE), [], quieto);
  for (const dia of ['2027-04-02', '2027-04-07', '2027-04-22', '2027-04-30', '2027-05-04', '2027-05-05', '2027-05-06', '2027-05-07', '2027-05-14']) assert.equal(rodar(dia, HOJE).length, 1, dia);
  const [, assunto, texto, extra] = rodar('2027-04-02', HOJE)[0];
  assert.equal(assunto, '⚠️ IA DO CONSULTOR PODE SAIR EM 35 DIAS (07/05/2027) - Vigia do Consultor AB');
  assert.match(texto, /IA principal do consultor \(gemini-3\.1-flash-lite\) a partir de 07\/05\/2027[^]*menu 14/);
  assert.match(extra.htmlBody, /#c62828[^]*ATENÇÃO, LUCIANO/);
  assert.match(rodar('2027-05-07', HOJE)[0][1], /^🔴 O GOOGLE JÁ PODE DESLIGAR/);
});

test('trocou a IA pelo menu 14 → o aviso para; continua valendo se ela virou a reserva', () => {
  assert.deepEqual(rodar('2027-04-02', usa('gemini-3.5-flash-lite', 'gemini-3.8-flash', [...DUAS, 'gemini-3.8-flash'])), []);
  assert.match(rodar('2027-04-02', usa('gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'))[0][2], /IA reserva do consultor/);
});

test('IA que o Google tirou da lista avisa, mesmo sem data marcada; lista que não veio não assusta', () => {
  assert.match(rodar('2027-01-10', usa('gemini-3.5-flash-lite', 'gemini-3.8-flash'))[0][1], /^🔴 A IA DO CONSULTOR SAIU DO AR NO GOOGLE \(gemini-3\.8-flash\)/);
  for (const sem of [usa('gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', null), usa('gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', []), {}]) assert.deepEqual(rodar('2027-01-10', sem), []);
});

test('um e-mail para cada assunto: chave do frete num, IA no outro; o exemplo manda os três (com o domínio, 28/12)', () => {
  const dois = rodar('2027-04-02', HOJE, 'vigiar', '2027-05-07');
  assert.equal(dois.length, 2); assert.match(dois[0][1], /CHAVE DO FRETE VENCE EM 35 DIAS/); assert.match(dois[1][1], /IA DO CONSULTOR PODE SAIR EM 35 DIAS/);
  assert.deepEqual(rodar('2026-12-28', HOJE, 'verExemploDoAviso').map((e) => /^EXEMPLO: ⚠️ (CHAVE|IA|PAGAR O DOMÍNIO)/.exec(e[1])?.[1]), ['CHAVE', 'IA', 'PAGAR O DOMÍNIO']);
  assert.match(rodar('2026-12-28', HOJE, 'testarAgora')[0][2], /IAs do Google: principal gemini-3\.1-flash-lite \(o Google pode desligar a partir de 07\/05\/2027, faltam 130 dias\); reserva gemini-3\.5-flash-lite \(sem data para sair\)/);
});
