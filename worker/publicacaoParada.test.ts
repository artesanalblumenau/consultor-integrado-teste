import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 28/12: a Cloudflare perdeu a ligação com o GitHub e o site parou de atualizar sem ninguém avisar. "Tem que blindar."
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const ADM = ler('administrativo/adm-ab.gs'), VIGIA = ler('rotinas/vigia-do-consultor.gs');
const NOVA = 'a'.repeat(40), VELHA = 'b'.repeat(40), AGORA = Date.parse('2026-12-28T17:00:00Z');
class D extends Date { constructor(x?: any) { super(x ?? AGORA); } static now() { return AGORA; } }

function adm(noAr: string | null, minutos: number, funcao: string) {
  const avisos: string[] = [], perguntas: string[] = [], gravou: string[] = [], historico: string[][] = [];
  const topo = { sha: NOVA, tree: { sha: 't' }, commit: { message: 'Imagem nova', committer: { date: new Date(AGORA - minutos * 60000).toISOString() } } };
  const ctx: any = {
    Date: D, Utilities: { formatDate: () => '28122026', sleep() {} }, __h: historico,
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'x' }) },
    SpreadsheetApp: { getActive: () => ({ toast() {} }), getUi: () => ({ ButtonSet: { YES_NO: 1 }, Button: { YES: 'sim' }, alert: (...a: string[]) => { if (a.length === 1) avisos.push(a[0]); else perguntas.push(a[1]); return 'nao'; } }) },
    UrlFetchApp: { fetch: (u: string, o: any = {}) => {
      if (o.method && !/^get$/i.test(o.method) && u.includes('api.github')) gravou.push(u);
      const corpo = u.includes('/site/versao.json') ? (noAr === null ? '<!DOCTYPE html>' : JSON.stringify({ versao: noAr })) : u.includes('api.github') ? JSON.stringify(topo) : u.includes('/api/chat') ? '{"replyText":"R$ 92,00"}' : 'Artesanal Blumenau';
      return { getResponseCode: () => 200, getContentText: () => corpo };
    } },
  };
  vm.createContext(ctx); vm.runInContext(ADM + '\nhistorico_ = function (a, b, c) { __h.push([a, b, c]); };', ctx);
  return { volta: ctx[funcao](), avisos, perguntas, gravou, historico };
}

test('a publicação grava qual versão está no ar', () => {
  const v = ler('vite.config.ts');
  assert.match(v, /'versao\.json'\), JSON\.stringify\(\{versao: process\.env\.WORKERS_CI_COMMIT_SHA/);
});

test('situação: em dia, publicando, parada ou não sei', () => {
  const s = (n: string | null, m: number) => adm(n, m, 'publicacaoEntrou').volta;
  assert.deepEqual([s(NOVA, 90), s(VELHA, 3), s(VELHA, 30), s(null, 30), s('', 30)], ['em-dia', 'publicando', 'parada', 'nao-sei', 'nao-sei']);
});

test('menu 1: nunca guarda como boa uma versão que não entrou no ar', () => {
  const parada = adm(VELHA, 90, 'fazerBackupSeguranca'); assert.match(parada.avisos[0], /backup NÃO foi feito[^]*parte 11/); assert.equal(parada.perguntas.length, 0); assert.equal(parada.gravou.length, 0);
  const cedo = adm(VELHA, 2, 'fazerBackupSeguranca'); assert.match(cedo.avisos[0], /ainda está entrando/); assert.equal(cedo.perguntas.length, 0);
  const boa = adm(NOVA, 90, 'fazerBackupSeguranca'); assert.equal(boa.perguntas.length, 1); assert.doesNotMatch(boa.perguntas[0], /não consegui conferir/);
  assert.match(adm(null, 90, 'fazerBackupSeguranca').perguntas[0], /não consegui conferir se esta é a versão/);
});

test('menu 5 avisa se parou; menu 19 não apaga nada enquanto estiver parado', () => {
  assert.match(adm(VELHA, 90, 'conferirSite').avisos[0], /^Atenção[^]*NÃO entrou no site/); assert.match(adm(NOVA, 90, 'conferirSite').avisos[0], /já está no ar/);
  const l = adm(VELHA, 90, 'limparCopias'); assert.match(l.avisos[0], /^Nada foi apagado/); assert.equal(l.gravou.length, 0);
});

test('menu 9: depois de enviar, a janelinha diz se a imagem entrou no site', () => {
  const ctx: any = {}; vm.createContext(ctx); vm.runInContext(ADM + '\nthis.T = TELA_ENVIAR;', ctx);
  const corpo = ctx.T.slice(ctx.T.indexOf('function acompanhar'), ctx.T.indexOf("$('cancelar').addEventListener"));
  const rodar = (respostas: string[], vezMuda = false) => {
    let i = 0, fila: (() => void)[] = []; const filhos: any[] = [], w: any = { vez: 1 };
    const run: any = { withFailureHandler: () => run, withSuccessHandler: (f: any) => { run.f = f; return run; }, publicacaoEntrou: () => { const r = respostas[Math.min(i++, respostas.length - 1)]; if (vezMuda) w.vez = 2; run.f(r); } };
    vm.runInNewContext(corpo + '\nacompanhar(1, "ABF043 - Idôle");', Object.assign(w, { google: { script: { run } }, document: { createElement: () => ({}) }, $: () => ({ appendChild: (d: any) => filhos.push(d) }), setTimeout: (f: () => void) => fila.push(f) }));
    let n = 0; while (fila.length && n++ < 100) fila.shift()!();
    return { d: filhos[0], perguntou: i };
  };
  assert.match(rodar(['publicando', 'em-dia']).d.textContent, /Idôle: já está no site!/);
  const p = rodar(['parada']); assert.equal(p.perguntou, 18); assert.equal(p.d.className, 'erro'); assert.match(p.d.textContent, /AINDA NÃO ENTROU/);
  assert.equal(rodar(['publicando'], true).perguntou, 1, 'começou outra imagem → para');
});

function vigia(noAr: string | null, minutos: number, atom = true) {
  const emails: string[][] = [];
  const quando = new Date(AGORA - minutos * 60000).toISOString();
  const ctx: any = {
    Date: D, console: { log() {} }, Utilities: { formatDate: (_d: unknown, _f: string, m: string) => (m === 'yyyy-MM-dd' ? '2026-12-28' : '28/12/2026 12:00'), sleep() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) }, MailApp: { sendEmail: (...a: string[]) => emails.push(a) },
    UrlFetchApp: { fetch: (u: string) => {
      const c: unknown = u.includes('versao.json') ? (noAr === null ? '<html>' : { versao: noAr }) : u.includes('.atom') ? (atom ? `<feed><updated>2020-01-01T00:00:00Z</updated><entry><id>tag:github.com,2008:Grit::Commit/${NOVA}</id><updated>${quando}</updated></entry><entry><id>Commit/${VELHA}</id></entry></feed>` : 'erro')
        : u.includes('macros') ? { titulo: 'x', temas: [{}], banners: [{}], informacoes: {}, ok: true, respostas: [{}], avaliacoes: [{}], grupos: {}, codigos: [], success: true } : u.includes('/api/frete?') ? { opcoes: [{}] } : u.includes('/frete/status') ? { ativo: true } : u.includes('/api/catalog') ? { products: Array(196).fill({}) } : u.includes('/api/chat') ? { replyText: 'R$ 92', model: 'g', recommendations: [{ code: 'ABM001', genderProfile: 'masculino' }] } : { consultantEnabled: true };
      return { getContentText: () => (typeof c === 'string' ? c : JSON.stringify(u.includes('AKfycbwbLE6x') ? Array(199).fill(['ABM001']) : c)), getResponseCode: () => 200 };
    } },
  };
  vm.createContext(ctx); vm.runInContext(VIGIA, ctx); ctx.vigiar(); return emails;
}

test('Vigia: site parado há mais de 1 hora vira e-mail; em dia, recente ou sem resposta não', () => {
  const [e] = vigia(VELHA, 120); assert.match(e[1], /^🔴 O SITE PAROU DE ATUALIZAR/); assert.match(e[2], /parte 11/);
  for (const r of [vigia(NOVA, 120), vigia(VELHA, 20), vigia(null, 120), vigia(VELHA, 120, false)]) assert.deepEqual(r, []);
});
