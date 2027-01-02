// As visitas do Luciano não contam na 5 MAIS VISTOS (01/01/2027: "só cliente real"). Marca por navegador: ?contar=nao.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const aviso = fs.readFileSync(new URL('../../public/site/aviso-visitas.js', import.meta.url), 'utf8');
const bloco = (id: string) => html.split(`<script id="${id}">`)[1].split('</script>')[0];

/** Um navegador: guarda e cookie continuam de uma entrada para a outra. */
function navegador({ semLocal = false, semCookie = false } = {}) {
  const guarda: Record<string, string> = {}; const cookies: Record<string, string> = {}; const textos: string[] = [];
  const abrir = (endereco: string) => {
    const url = new URL(endereco); const enviados: URL[] = []; let clique: any; let final = endereco;
    const ctx: any = {
      URL, URLSearchParams, Date, Math, console, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, navigator: { userAgent: 'Mobile' },
      location: { href: url.href, search: url.search, hostname: url.hostname, pathname: url.pathname, hash: url.hash },
      history: { replaceState: (_a: unknown, _b: unknown, u: string) => { final = u; } },
      localStorage: {
        getItem: (k: string) => { if (semLocal) throw new Error('x'); return guarda[k] ?? null; },
        setItem: (k: string, v: string) => { if (semLocal) throw new Error('x'); guarda[k] = v; },
        removeItem: (k: string) => { if (semLocal) throw new Error('x'); delete guarda[k]; },
      },
      document: {
        get cookie() { return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; '); },
        set cookie(c: string) {
          if (semCookie) return; const [k, v] = c.split(';')[0].split('=');
          if (/max-age=0(;|$)/.test(c)) delete cookies[k]; else cookies[k] = v;
        },
        createElement: () => ({ style: {}, dataset: {}, setAttribute() {}, set textContent(t: string) { textos.push(t); } }),
        // O aviso fica em outro arquivo, baixado só quando o link é usado.
        body: { appendChild(e: any) { if (e.src === '/site/aviso-visitas.js') { ctx.document.currentScript = e; vm.runInContext(aviso, ctx); } } },
        getElementById: () => ({}), querySelector: () => null, querySelectorAll: () => [],
        addEventListener: (t: string, f: any) => { if (t === 'click') clique = f; },
      },
      fetch: async (u: string) => { enviados.push(new URL(u)); return { json: async () => ({}) }; },
    };
    ctx.window = ctx; vm.createContext(ctx);
    for (const id of ['ab-minhas-visitas', 'ab-top5-integration', 'ab-site-analytics']) vm.runInContext(bloco(id), ctx);
    ctx.abRegistrarEvento('categoria', 'Feminino'); ctx.abRegistrarCarrinho([{ code: 'ABM060', qty: 1 }]);
    clique?.({ target: { closest: () => ({ getAttribute: () => 'ABM060' }) } });
    return { final, tipos: enviados.map((u) => u.searchParams.get('tipo') ?? u.searchParams.get('acao')) };
  };
  return { abrir, textos, cookies };
}
const TUDO = ['visita', 'categoria', 'carrinho', 'clique'];
const SITE = 'https://www.artesanalblumenau.com.br/';

test('minhas visitas: cliente comum continua contando tudo e não ganha marca nem aviso', () => {
  const n = navegador();
  assert.deepEqual(n.abrir(SITE).tipos, TUDO);
  assert.deepEqual(n.abrir(SITE + '?perfume=ABM060&contar=talvez').tipos, TUDO);
  assert.deepEqual([n.textos, n.cookies], [[], {}]);
});

test('minhas visitas: abriu ?contar=nao uma vez → nem essa entrada nem as próximas contam, sozinho', () => {
  const n = navegador();
  const um = n.abrir(SITE + '?contar=nao&perfume=ABM060#informacoes');
  assert.deepEqual(um.tipos, []);
  assert.equal(um.final, '/?perfume=ABM060#informacoes', 'o link copiado depois não leva a marca para um cliente');
  assert.deepEqual(n.textos, ['Pronto! Este navegador não conta mais nas visitas.']);
  for (let i = 0; i < 3; i++) assert.deepEqual(n.abrir(SITE).tipos, []);
  assert.equal(n.textos.length, 1, 'o aviso só aparece ao usar o link');
});

// Mudou de propósito em 01/01/2027: o ?contar=sim desligava a marca sozinho, porque o Edge e o Chrome abrem escondido o
// endereço que sugerem enquanto a pessoa digita. Agora só o botão da página /site/minha-marca volta a contar.
test('minhas visitas: ?contar=sim NÃO desliga mais a marca; "não" com acento também vale', () => {
  const n = navegador();
  n.abrir(SITE + '?contar=não'); assert.deepEqual(n.abrir(SITE).tipos, []);
  const sim = n.abrir(SITE + '?contar=sim');
  assert.deepEqual([sim.tipos, sim.final], [[], '/']);
  assert.deepEqual(n.abrir(SITE).tipos, []);
  assert.equal(n.textos.length, 1);
  assert.equal(n.cookies.abNaoContar, '1');
});

test('minhas visitas: basta um dos dois lugares guardar; sem nenhum, o aviso diz a verdade', () => {
  for (const falta of [{ semLocal: true }, { semCookie: true }]) {
    const n = navegador(falta); n.abrir(SITE + '?contar=nao');
    const r = n.abrir(SITE).tipos; assert.ok(!r.includes('visita') && !r.includes('clique'), JSON.stringify(falta));
  }
  const n = navegador({ semLocal: true, semCookie: true }); n.abrir(SITE + '?contar=nao');
  assert.match(n.textos[0], /não deixou guardar/);
});

test('minhas visitas: todo registro na planilha passa pela pergunta, e a marca vem antes da contagem', () => {
  assert.equal((html.match(/window\.abNaoContar\?\.\(\)/g) ?? []).length, 3);
  assert.equal((html.match(/acao=(?!top)\w+&/g) ?? []).length, 3, 'registro novo: perguntar abNaoContar() antes e atualizar este número');
  assert.ok(html.indexOf('id="ab-minhas-visitas"') < html.indexOf('id="ab-top5-integration"'));
});
