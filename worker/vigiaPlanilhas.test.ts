import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 27/12: "não pode haver erros como esse do frete". O Vigia (e-mail diário) passa a conferir as planilhas e o frete.
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const VIGIA = ler('rotinas/vigia-do-consultor.gs');
const boas: Record<string, unknown> = {
  AKfycbxSwAzl: { titulo: 'Artesanal Blumenau', rodapePC: 'x', temas: [{}], banners: [{}], informacoes: {} }, AKfycbzBtBC_: { ok: true }, 'AKfycbx0_C-q': { respostas: [{}] },
  AKfycbx9XMcP: { ok: true, avaliacoes: [{}] }, AKfycbxstZpk: { grupos: {} }, AKfycbx0EDxH: { ok: true, codigos: [] }, AKfycby38E40: { success: true, active: false },
};
function rodar(muda: Record<string, unknown> = {}, frete: unknown = { ativo: true }, falhasAntes = 0) {
  const emails: string[][] = [], falhas: Record<string, number> = {};
  const chat = { replyText: 'R$ 92', model: 'gemini', recommendations: [{ code: 'ABM001', genderProfile: 'masculino' }] };
  const ctx: any = {
    console: { log() {} }, Utilities: { formatDate: () => 'hoje', sleep() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) },
    MailApp: { sendEmail: (...a: string[]) => emails.push(a) },
    UrlFetchApp: { fetch: (u: string) => {
      const id = u.match(/macros\/s\/(.{12})/)?.[1];
      let corpo: unknown = id ? { ...boas, ...muda }[id] : u.includes('/frete/') ? frete : u.includes('/api/catalog') ? { products: Array(196).fill({}) } : u.includes('/api/chat') ? chat : { consultantEnabled: true };
      if (id && (falhas[id] = (falhas[id] || 0) + 1) <= falhasAntes) corpo = '<html>erro do Google';
      return { getContentText: () => (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)), getResponseCode: () => 200 };
    } },
  };
  vm.createContext(ctx); vm.runInContext(VIGIA, ctx); ctx.vigiar();
  return emails;
}

test('Vigia: tudo certo → nenhum e-mail; Google falhou uma ou duas vezes e voltou → também não', () => {
  assert.deepEqual(rodar(), []);
  assert.deepEqual(rodar({}, { ativo: true }, 2), []);
});

test('Vigia: o defeito de 27/12 (site lendo a aba errada) vira e-mail, com frete e planilha', () => {
  const [e] = rodar({ AKfycbxSwAzl: { titulo: '', rodapePC: '', rodapeCelular: '', letreiro: '', statusFrete: 'desativado', temas: [{}], banners: [{}], informacoes: {} } }, { ativo: false });
  assert.match(e[1], /encontrou problema/); assert.match(e[2], /MENSAGENS DO SITE não está mandando[^]*Página1/); assert.match(e[2], /FRETE está desligado/);
});

test('Vigia: qualquer planilha sem dados avisa pelo nome', () => {
  for (const [id, nome] of [['AKfycbzBtBC_', /Fidelidade/], ['AKfycbx0_C-q', /Caderno/], ['AKfycbx9XMcP', /Avaliacoes/], ['AKfycbxstZpk', /Notas/], ['AKfycbx0EDxH', /5 MAIS VISTOS/], ['AKfycby38E40', /Enquete/]] as const) {
    const e = rodar({ [id]: {} }); assert.equal(e.length, 1, id); assert.match(e[0][2], nome);
  }
  assert.match(rodar({ AKfycbxSwAzl: { titulo: 'x', banners: [{}], informacoes: {} } })[0][2], /aba Temas/);
});

test('Vigia: usa os mesmos endereços que o site usa', () => {
  const site = ler('public/site/index.html') + ler('wrangler.jsonc');
  const ids = [...new Set([...VIGIA.matchAll(/'(AKfycb[\w-]+)\/exec/g)].map((m) => m[1]))];
  assert.equal(ids.length, 7); for (const id of ids) assert.ok(site.includes(id), id);
});
