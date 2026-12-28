import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { handleFreteChave, motivoDaFalha, vencimentoDaChave } from './frete.ts';

// Luciano 27/12: "não pode haver erros como esse do frete". O Vigia (e-mail diário) passa a conferir as planilhas e o frete.
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const VIGIA = ler('rotinas/vigia-do-consultor.gs');
const boas: Record<string, unknown> = {
  AKfycbwbLE6x: Array(199).fill(['ABM001']),
  AKfycbxSwAzl: { titulo: 'Artesanal Blumenau', rodapePC: 'x', temas: [{}], banners: [{}], informacoes: {} }, AKfycbzBtBC_: { ok: true }, 'AKfycbx0_C-q': { respostas: [{}] },
  AKfycbx9XMcP: { ok: true, avaliacoes: [{}] }, AKfycbxstZpk: { grupos: {} }, AKfycbx0EDxH: { ok: true, codigos: [] }, AKfycby38E40: { success: true, active: false },
};
function rodar(muda: Record<string, unknown> = {}, frete: unknown = { ativo: true }, falhasAntes = 0, o: { hoje?: string; vence?: string | null; cotacao?: unknown; funcao?: string } = {}) {
  const emails: string[][] = [], falhas: Record<string, number> = {};
  const chat = { replyText: 'R$ 92', model: 'gemini', recommendations: [{ code: 'ABM001', genderProfile: 'masculino' }] };
  const ctx: any = {
    console: { log() {} }, Utilities: { formatDate: (_d: unknown, _f: string, m: string) => (m === 'yyyy-MM-dd' ? o.hoje ?? '2026-12-28' : 'hoje'), sleep() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) },
    MailApp: { sendEmail: (...a: string[]) => emails.push(a) },
    UrlFetchApp: { fetch: (u: string) => {
      const id = u.match(/macros\/s\/(.{12})/)?.[1];
      let corpo: unknown = id ? { ...boas, ...muda }[id] : u.includes('/api/frete?') ? o.cotacao ?? { opcoes: [{}, {}, {}, {}, {}] } : u.includes('/frete/chave') ? { vence: o.vence ?? null } : u.includes('/frete/') ? frete : u.includes('/api/catalog') ? { products: Array(196).fill({}) } : u.includes('/api/chat') ? chat : { consultantEnabled: true };
      if (id && (falhas[id] = (falhas[id] || 0) + 1) <= falhasAntes) corpo = '<html>erro do Google';
      return { getContentText: () => (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)), getResponseCode: () => 200 };
    } },
  };
  vm.createContext(ctx); vm.runInContext(VIGIA, ctx); ctx[o.funcao ?? 'vigiar']();
  return emails;
}

test('Vigia: tudo certo → nenhum e-mail; Google falhou uma ou duas vezes e voltou → também não', () => {
  assert.deepEqual(rodar(), []);
  assert.deepEqual(rodar({}, { ativo: true }, 2), []);
});

test('Vigia: o defeito de 27/12 (site lendo a aba errada) vira e-mail, com frete e planilha', () => {
  const [e] = rodar({ AKfycbxSwAzl: { titulo: '', rodapePC: '', rodapeCelular: '', letreiro: '', statusFrete: 'desativado', temas: [{}], banners: [{}], informacoes: {} } }, { ativo: false });
  assert.match(e[1], /^🔴 PLANILHA COM PROBLEMA: MENSAGENS DO SITE e mais 1/); assert.match(e[2], /MENSAGENS DO SITE não está mandando[^]*Página1/); assert.match(e[2], /FRETE está desligado/);
});

test('Vigia: qualquer planilha sem dados avisa pelo nome', () => {
  for (const [id, nome] of [['AKfycbwbLE6x', /PEFUMES não está mandando[^]*lista guardada/], ['AKfycbzBtBC_', /Fidelidade/], ['AKfycbx0_C-q', /Caderno/], ['AKfycbx9XMcP', /Avaliacoes/], ['AKfycbxstZpk', /Notas/], ['AKfycbx0EDxH', /5 MAIS VISTOS/], ['AKfycby38E40', /Enquete/]] as const) {
    const e = rodar({ [id]: {} }); assert.equal(e.length, 1, id); assert.match(e[0][2], nome);
  }
  assert.match(rodar({ AKfycbxSwAzl: { titulo: 'x', banners: [{}], informacoes: {} } })[0][2], /aba Temas/);
});

test('Vigia: usa os mesmos endereços que o site usa', () => {
  const site = ler('public/site/index.html') + ler('wrangler.jsonc');
  const ids = [...new Set([...VIGIA.matchAll(/'(AKfycb[\w-]+)\/exec/g)].map((m) => m[1]))];
  assert.equal(ids.length, 8); for (const id of ids) assert.ok(site.includes(id), id);
});

// Luciano 27/12: "seria interessante eu receber aviso com pelo menos 30 dias antes" (a chave do Melhor Envio tem validade).
test('Vigia: chave do frete avisa mais de 30 dias antes, repete perto do fim e não enche a caixa', () => {
  const em = (hoje: string, vence: string | null = '2027-12-18') => rodar({}, { ativo: true }, 0, { hoje, vence });
  for (const quieto of ['2026-12-28', '2027-11-12', '2027-11-14', '2027-12-01']) assert.deepEqual(em(quieto), [], quieto);
  assert.match(em('2027-11-13')[0][2], /vence em 18\/12\/2027, faltam 35 dia/);
  for (const dia of ['2027-11-18', '2027-12-03', '2027-12-11', '2027-12-15', '2027-12-16', '2027-12-17', '2027-12-18']) assert.equal(em(dia).length, 1, dia);
  assert.match(em('2027-12-18')[0][2], /é HOJE/);
  assert.match(em('2027-12-19')[0][1], /^🔴 CHAVE DO FRETE VENCEU em 18\/12\/2027 - Vigia/); assert.match(em('2027-12-19')[0][2], /VENCEU em 18\/12\/2027/);
  // chave nova: a data do site manda, sem mexer no código; site sem a data → a reserva escrita no código
  assert.deepEqual(em('2027-12-18', '2028-12-10'), []); assert.equal(em('2027-11-13', null).length, 1);
});

test('Vigia: calcula um frete de verdade; chave recusada é problema, falha passageira do Melhor Envio é aviso, frete desligado não calcula', () => {
  const recusou = rodar({}, { ativo: true }, 0, { cotacao: { motivo: motivoDaFalha(new Error('Melhor Envio respondeu 401')) } })[0];
  assert.match(recusou[1], /^🔴 O FRETE PAROU: chave recusada/); assert.match(recusou[2], /recusou a chave[^]*Trocar a chave do frete/);
  const lento = rodar({}, { ativo: true }, 0, { cotacao: { motivo: motivoDaFalha(new Error('timeout')) } })[0];
  assert.match(lento[1], /^⚠️ O FRETE NÃO CALCULOU/); assert.match(lento[2], /não calculou em 3 tentativas: Melhor Envio demorou/);
  assert.doesNotMatch(rodar({}, { ativo: false }, 0, { cotacao: { motivo: 'x' } })[0][2], /não calculou/);
  const teste = rodar({}, { ativo: true }, 0, { funcao: 'testarAgora' })[0];
  assert.match(teste[1], /tudo certo/); assert.match(teste[2], /Frete calculado de verdade: sim, 5 opções\n- Chave do Melhor Envio: vale até 18\/12\/2027 \(faltam 355 dias\)/);
});

test('site: /api/frete/chave diz só o dia em que a chave vence, nunca a chave', async () => {
  const jwt = 'aaa.' + Buffer.from(JSON.stringify({ exp: Date.parse('2027-12-18T21:40:00-03:00') / 1000, sub: 'x' })).toString('base64url') + '.segredo';
  assert.equal(vencimentoDaChave(jwt), '2027-12-18');
  for (const ruim of [undefined, '', 'abc', 'a.b.c']) assert.equal(vencimentoDaChave(ruim), null);
  assert.equal(await handleFreteChave({ MELHOR_ENVIO_TOKEN: jwt }).text(), '{"vence":"2027-12-18"}');
  assert.match(ler('worker/index.ts'), /path === '\/api\/frete\/chave'/);
});

// Luciano 27/12: "senão eu vou achar que é mais um e-mail comum... o ideal seria no assunto... em vermelho, grifado".
test('Vigia: o assunto já diz o que é, e dentro vem em vermelho; tudo certo não grita', () => {
  const em = (hoje: string, frete: unknown = { ativo: true }) => rodar({}, frete, 0, { hoje, vence: '2027-12-18' })[0] as any;
  assert.equal(em('2027-11-13')[1], '⚠️ CHAVE DO FRETE VENCE EM 35 DIAS (18/12/2027) - Vigia do Consultor AB');
  assert.match(em('2027-12-17')[1], /VENCE EM 1 DIA \(/); assert.match(em('2027-12-18')[1], /VENCE HOJE/);
  assert.match(em('2027-11-13', { ativo: false })[1], /^⚠️ CHAVE DO FRETE VENCE EM 35 DIAS \(18\/12\/2027\) e mais 1/, 'a chave vem na frente');
  assert.match(em('2027-11-13')[3].htmlBody, /#c62828[^]*ATENÇÃO, LUCIANO[^]*vence em 18\/12\/2027, faltam 35 dia/);
  const certo = rodar({}, { ativo: true }, 0, { funcao: 'testarAgora' })[0] as any;
  assert.equal(certo[1], '✅ Vigia do Consultor AB: tudo certo'); assert.doesNotMatch(certo[3].htmlBody, /c62828/);
  const exemplo = rodar({}, { ativo: true }, 0, { funcao: 'verExemploDoAviso' })[0];
  assert.match(exemplo[1], /^EXEMPLO: ⚠️ CHAVE DO FRETE VENCE EM 35 DIAS/);
  for (const [id, assunto] of [['AKfycbx0_C-q', /PLANILHA COM PROBLEMA: Caderno/]] as const) assert.match(rodar({ [id]: {} })[0][1], assunto);
});
