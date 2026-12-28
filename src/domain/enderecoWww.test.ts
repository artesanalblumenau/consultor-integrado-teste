// Luciano 28/12/2026: o endereço da loja passa a ser www.artesanalblumenau.com.br em tudo; o antigo (workers.dev) fica ligado, de reserva.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const ler = (c: string) => fs.readFileSync(new URL('../../' + c, import.meta.url), 'utf8');
const WWW = 'https://www.artesanalblumenau.com.br';
const ANTIGO = 'catalogo.artesanalblumenau.workers.dev';

test('Prévia do link no WhatsApp usa o www, e a imagem existe', () => {
  const html = ler('public/site/index.html');
  assert.ok(html.includes(`<meta property="og:url" content="${WWW}/">`));
  assert.ok(html.includes(`<meta property="og:image" content="${WWW}/site/imagens/previa-link.jpg">`));
  assert.ok(fs.existsSync(new URL('../../public/site/imagens/previa-link.jpg', import.meta.url)));
  assert.ok(!html.includes(ANTIGO));
});

test('Chat e planilhas usam o www; o antigo só fica como reserva', () => {
  assert.ok(ler('src/domain/catalog.ts').includes(`'${WWW}/'`));
  for (const c of ['administrativo/adm-ab.gs', 'mensagens-do-site/mensagens-do-site.gs']) {
    assert.ok(ler(c).includes(WWW), c); assert.ok(!ler(c).includes(ANTIGO), c);
  }
  assert.match(ler('rotinas/vigia-do-consultor.gs'), /const SITE = 'https:\/\/www\.artesanalblumenau\.com\.br';/);
  assert.match(ler('fidelidade/fidelidade-google.gs'), /var LINK_FIDELIDADE = 'https:\/\/www\.artesanalblumenau\.com\.br\/#informacoes-fidelidade';/);
});

test('A publicação não desliga o endereço de reserva nem o www', () => {
  const w = ler('wrangler.jsonc');
  assert.ok(!/"workers_dev"\s*:\s*false/.test(w)); assert.ok(!/"routes?"\s*:/.test(w), 'os domínios ficam só no painel da Cloudflare');
});

test('Vigia: www fora e reserva abrindo → o e-mail diz qual endereço mandar; os dois fora → não manda para a reserva', () => {
  const rodar = (reserva: boolean) => {
    const emails: string[][] = [];
    const ctx: any = {
      console: { log() {} }, Utilities: { formatDate: () => '2026-12-28', sleep() {} }, Session: { getEffectiveUser: () => ({ getEmail: () => 'x' }) },
      MailApp: { sendEmail: (...a: string[]) => emails.push(a) },
      UrlFetchApp: { fetch: (u: string) => {
        if (u.includes('www.artesanal') || (!reserva && u.includes(ANTIGO))) throw new Error('DNS');
        return { getContentText: () => '{}', getResponseCode: () => 200 };
      } },
    };
    vm.createContext(ctx); vm.runInContext(ler('rotinas/vigia-do-consultor.gs'), ctx); ctx.vigiar();
    return emails[0];
  };
  const com = rodar(true), sem = rodar(false);
  assert.match(com[1], /O SITE NÃO ABRIU/); assert.match(com[2], /reserva está abrindo: mande https:\/\/catalogo\.artesanalblumenau\.workers\.dev/);
  assert.match(sem[2], /página do site não abriu/); assert.ok(!sem[2].includes(ANTIGO));
});

test('Fidelidade: a aba que já existe passa a mostrar o www em "Como a Maria recebe", sem tocar no texto dele', () => {
  const f: Record<string, string> = { B4: `=X("https://${ANTIGO}/#informacoes-fidelidade")`, B12: '=minha', B3: 'texto dele LINK' };
  const aba: any = { getRange: (c: string) => ({ getDisplayValue: () => 'ok', getFormula: () => f[c], setFormula: (v: string) => { f[c] = v; } }) };
  const ctx: any = {}; vm.createContext(ctx); vm.runInContext(ler('fidelidade/fidelidade-google.gs'), ctx);
  ctx.prepararTexto_({ getSheetByName: () => aba });
  assert.deepEqual(f, { B4: `=X("${WWW}/#informacoes-fidelidade")`, B12: '=minha', B3: 'texto dele LINK' });
});
