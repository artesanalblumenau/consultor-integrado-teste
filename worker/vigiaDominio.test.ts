// Luciano 28/12/2026: o Vigia avisa quando pagar o domínio; pagou, o Registro.br muda a data e o aviso para sozinho.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const VIGIA = fs.readFileSync(new URL('../rotinas/vigia-do-consultor.gs', import.meta.url), 'utf8');
function rodar(hoje: string, vence: string | null, funcao = 'vigiar') {
  const emails: string[][] = [], tudo: any = {
    status: 200, products: Array(195).fill({}), ativo: true, opcoes: [{}], vence: '2099-01-01', replyText: 'R$ 92', recommendations: [{ genderProfile: 'masculino' }],
    titulo: 'x', temas: [{}], banners: [{}], informacoes: {}, ok: true, respostas: [{}], avaliacoes: [{}], grupos: {}, codigos: [], success: true,
  };
  const ctx: any = {
    console: { log() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) }, MailApp: { sendEmail: (...a: string[]) => emails.push(a) },
    Utilities: { formatDate: (_d: unknown, _f: string, m: string) => (m === 'yyyy-MM-dd' ? hoje : 'hoje'), sleep() {} },
    UrlFetchApp: { fetch: (u: string) => {
      const corpo = u.includes('rdap.registro.br') ? (vence ? { events: [{ eventAction: 'registration', eventDate: '2021-08-04T18:19:52Z' }, { eventAction: 'expiration', eventDate: vence + 'T18:19:52Z' }] } : null)
        : u.includes('AKfycbwbLE6x') ? Array(199).fill([]) : tudo;
      return { getContentText: () => (corpo ? JSON.stringify(corpo) : '<html>fora</html>'), getResponseCode: () => 200 };
    } },
  };
  vm.createContext(ctx); vm.runInContext(VIGIA, ctx); ctx[funcao]();
  return emails;
}

test('Domínio: avisa faltando 35, 30, 15, 7 e todo dia a partir de 3; nos outros dias fica quieto', () => {
  assert.deepEqual(rodar('2026-12-28', '2027-08-04'), []);
  for (const [dia, n] of [['2027-06-30', 35], ['2027-07-05', 30], ['2027-07-20', 15], ['2027-07-28', 7], ['2027-08-02', 2], ['2027-08-03', 1]] as const) {
    const e = rodar(dia, '2027-08-04');
    assert.equal(e.length, 1, dia); assert.ok(e[0][1].includes(`PAGAR O DOMÍNIO DA LOJA: FALTAM ${n} DIA`), e[0][1]); assert.match(e[0][2], /Registro\.br até 04\/08\/2027/);
  }
  assert.deepEqual(rodar('2027-07-10', '2027-08-04'), []);
  assert.match(rodar('2027-08-04', '2027-08-04')[0][1], /VENCE HOJE/);
});

test('Domínio: pagou → a data muda e o aviso para; no ano seguinte volta a avisar', () => {
  assert.deepEqual(rodar('2027-08-02', '2028-08-04'), []);
  assert.match(rodar('2028-06-30', '2028-08-04')[0][1], /FALTAM 35 DIAS \(04\/08\/2028\)/);
});

test('Domínio: vencido = vermelho todo dia; Registro.br fora = não inventa', () => {
  const [e] = rodar('2027-08-06', '2027-08-04');
  assert.match(e[1], /^🔴 O DOMÍNIO DA LOJA VENCEU em 04\/08\/2027/); assert.match(e[2], /catalogo\.artesanalblumenau\.workers\.dev/);
  assert.deepEqual(rodar('2027-08-06', null), []);
});

test('Domínio: vem num e-mail só dele, e o exemplo manda os três (chave, IA e domínio)', () => {
  const e = rodar('2026-12-28', '2027-08-04', 'verExemploDoAviso');
  assert.equal(e.length, 3); assert.ok(e.every((x) => x[1].startsWith('EXEMPLO: ')));
  assert.match(e[0][1], /CHAVE DO FRETE/); assert.match(e[1][1], /IA DO CONSULTOR/); assert.match(e[2][1], /PAGAR O DOMÍNIO DA LOJA: FALTAM 35 DIAS \(04\/08\/2027\)/);
  assert.match(e[2][2], /Para pagar: entre no Registro\.br/); assert.doesNotMatch(e[2][2], /menu Administrativo AB, 14/);
});

test('Domínio: o e-mail do testarAgora traz a linha com a data do Registro.br', () => {
  const e = rodar('2026-12-28', '2027-08-04', 'testarAgora');
  assert.equal(e.length, 1); assert.match(e[0][2], /Domínio artesanalblumenau\.com\.br \(Registro\.br\): pago até 04\/08\/2027 \(faltam 219 dias\)/);
});
