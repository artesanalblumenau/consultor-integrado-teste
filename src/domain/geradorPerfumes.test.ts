import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { lerReserva, montarReserva } from './listaReserva.ts';
import { createCatalogService } from '../../server/catalogService.ts';

// Luciano 27/12: "quando falta energia, tu tem um gerador... falta uma, tu tens a outra, já entra para o site não parar".
const raiz = new URL('../../', import.meta.url);
const html = fs.readFileSync(new URL('public/site/index.html', raiz), 'utf8');
const doGit = JSON.parse(fs.readFileSync(new URL('public/site/reserva/perfumes.json', raiz), 'utf8'));
const linhas: string[][] = doGit.linhas;
const comPreco = (preco: string) => linhas.map((l, i) => (i === 1 ? l.map((c, j) => (j === 9 ? preco : c)) : l));

/** A leitura de verdade da página, com o Google, o aparelho e a tela de mentira. */
function pagina(o: { google: () => Promise<unknown>; aparelho?: unknown; site?: unknown }) {
  const a = html.indexOf('/*ab-planilha-novas-tentativas:inicio*/'), b = html.indexOf('// Formata os preços recebidos da planilha.');
  const formata = html.slice(b, html.indexOf('// Atualiza contadores dos botões'));
  const nos: Record<string, any> = {}, guardado: Record<string, string> = o.aparelho ? { abPerfumesGuardados: JSON.stringify(o.aparelho) } : {};
  const no = (id: string) => (nos[id] ??= { id, hidden: true, value: '', classList: { toggle() {}, contains: () => false } });
  const relogios: Array<{ f: () => void; ms: number; vivo: boolean }> = [];
  const ctx: any = {
    console: { warn() {} }, Date, JSON, Map, Array, String, Promise, Number, Error,
    document: { getElementById: no },
    setTimeout: (f: () => void, ms: number) => { relogios.push({ f, ms, vivo: true }); return relogios.length; },
    clearTimeout: (n: number) => { if (relogios[n - 1]) relogios[n - 1].vivo = false; },
    fetch: async () => (o.site ? { ok: true, json: async () => o.site } : Promise.reject(new Error('sem rede'))),
    loadGoogleSheetRows: () => o.google(),
    normalizeHeader: (h: string) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''),
    PRECO_60ML: 'R$ 92,00', PRECO_100ML: 'R$ 150,00', desenhos: 0,
    shufflePerfumeList: (l: unknown[]) => l.slice().reverse(), atualizarOpcoesDePreco() {}, updateCounters() {},
    renderFilteredPerfumes() { ctx.desenhos++; },
  };
  ctx.window = ctx; ctx.localStorage = { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => { guardado[k] = v; } };
  vm.createContext(ctx);
  vm.runInContext(`var allPerfumes=[],perfumeRandomOrder=[],currentPerfumeSort='random',visiblePerfumeCount=12;
    function changePerfumeSort(m){currentPerfumeSort=m;visiblePerfumeCount=12;allPerfumes=perfumeRandomOrder.slice();renderFilteredPerfumes();}
    ${html.slice(a, b)}\n${formata}`, ctx);
  const correr = async (ms: number) => {
    for (const r of relogios.slice()) if (r.vivo && r.ms === ms) { r.vivo = false; r.f(); }
    for (let i = 0; i < 20; i++) await new Promise((k) => setImmediate(k));
  };
  return { ctx, nos, guardado, relogios, correr, aviso: () => nos.abListaGuardada && !nos.abListaGuardada.hidden };
}
const fora = () => Promise.reject(new Error('Google fora'));

test('gerador: planilha certa → lista da planilha, sem aviso, e fica guardada no aparelho', async () => {
  const p = pagina({ google: async () => linhas, site: doGit });
  p.ctx.fetchPerfumesFromSheet(); await p.correr(-1);
  assert.ok(p.ctx.allPerfumes.length > 150); assert.ok(!p.aviso());
  assert.equal(JSON.parse(p.guardado.abPerfumesGuardados).linhas.length, linhas.length);
  await p.correr(8000); assert.ok(!p.aviso(), 'a espera de 8 s foi cancelada');
});

test('gerador: Google fora, cliente novo → perfumes da lista do site, com aviso; voltou → sai sozinho', async () => {
  let volta = false;
  const p = pagina({ google: () => (volta ? Promise.resolve(comPreco('99')) : fora()), site: doGit });
  p.ctx.fetchPerfumesFromSheet(); await p.correr(-1); await p.correr(1500); await p.correr(3000);
  const quantos = p.ctx.allPerfumes.length;
  assert.ok(quantos > 150); assert.equal(p.aviso(), true);
  assert.notEqual(p.nos['ab-mobile-catalog-status-text']?.textContent, 'Não foi possível carregar os produtos.');
  const ordem = p.ctx.allPerfumes.map((x: any) => x.codigo).join();
  p.ctx.visiblePerfumeCount = 48; volta = true;
  await p.correr(60000);
  assert.equal(p.aviso(), false); assert.equal(p.ctx.allPerfumes.length, quantos);
  assert.equal(p.ctx.allPerfumes.find((x: any) => x.codigo === linhas[1][0]).preco60ml.replace(/\s/g, ' '), 'R$ 99,00', 'entrou o preço da planilha');
  assert.equal(p.ctx.allPerfumes.map((x: any) => x.codigo).join(), ordem, 'nada troca de lugar'); assert.equal(p.ctx.visiblePerfumeCount, 48);
});

test('gerador: planilha lenta (mais de 8 s) → entra a guardada; a planilha chega igual → só o aviso some, sem redesenhar', async () => {
  let chegar: (l: unknown) => void = () => {};
  const p = pagina({ google: () => new Promise((k) => { chegar = k; }), site: doGit });
  p.ctx.fetchPerfumesFromSheet(); await p.correr(-1); assert.equal(p.ctx.allPerfumes.length, 0);
  await p.correr(8000); assert.ok(p.ctx.allPerfumes.length > 150); assert.equal(p.aviso(), true);
  const d = p.ctx.desenhos; chegar(linhas.concat([linhas[0].map(() => '')])); await p.correr(-1);
  assert.equal(p.aviso(), false); assert.equal(p.ctx.desenhos, d);
});

test('gerador: vale a lista mais nova entre a do aparelho e a do site; lista pela metade não vale', async () => {
  const roda = async (aparelho: unknown, site: unknown) => {
    const p = pagina({ google: fora, aparelho, site });
    p.ctx.fetchPerfumesFromSheet(); await p.correr(-1); await p.correr(1500); await p.correr(3000); return p;
  };
  const preco = (p: any) => p.ctx.allPerfumes.find((x: any) => x.codigo === linhas[1][0])?.preco60ml.replace(/\s/g, ' ');
  assert.equal(preco(await roda({ quando: '2099-01-01', linhas: comPreco('77') }, doGit)), 'R$ 77,00');
  assert.notEqual(preco(await roda({ quando: '2020-01-01', linhas: comPreco('77') }, doGit)), 'R$ 77,00');
  assert.equal(preco(await roda({ quando: '2020-01-01', linhas: comPreco('77') }, null)), 'R$ 77,00');
  const nada = await roda({ quando: '2099-01-01', linhas: linhas.slice(0, 9) }, null);
  assert.equal(nada.ctx.allPerfumes.length, 0); assert.equal(nada.nos['ab-mobile-catalog-status-text'].textContent, 'Não foi possível carregar os produtos.');
});

test('gerador: a lista do git é de verdade e a publicação só guarda lista inteira', () => {
  assert.ok(lerReserva(doGit)!.length > 150);
  assert.equal(montarReserva(linhas.slice(0, 20), new Date()), null); assert.equal(montarReserva({ erro: 1 }, new Date()), null);
  assert.equal(lerReserva({}), null); assert.equal(lerReserva(null), null);
  assert.match(fs.readFileSync(new URL('vite.config.ts', raiz), 'utf8'), /name: 'gerador-dos-perfumes'/);
  assert.match(html, /<p id="abListaGuardada"[^>]*hidden>/);
});

test('gerador no chat: planilha fora → responde com a lista guardada; voltou → usa a planilha', async () => {
  let volta = false, agora = 1_000_000, lidas = 0;
  const s = createCatalogService({ now: () => agora, sleep: async () => {}, fetchRows: async () => { lidas++; if (!volta) throw new Error('fora'); return comPreco('99'); }, loadReserve: async () => lerReserva(doGit) });
  assert.ok((await s.getSnapshot()).products.length > 150); const antes = lidas;
  await s.getSnapshot(); assert.equal(lidas, antes, 'pausa curta: não insiste a cada pergunta');
  volta = true; agora += 31_000;
  assert.ok(JSON.stringify((await s.getSnapshot()).products.find((x) => x.code === linhas[1][0])).includes('99'));
  const sem = createCatalogService({ sleep: async () => {}, fetchRows: async () => { throw new Error('fora'); }, loadReserve: async () => { throw new Error('sem arquivo'); } });
  await assert.rejects(sem.getSnapshot(), /CATALOG_UNAVAILABLE/);
});
