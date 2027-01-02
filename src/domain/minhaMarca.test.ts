import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

// Luciano 01/01/2027: "rodar alguma coisa por trás para identificar certinho" por que o Edge dele perde a marca ?contar=nao.
const html = fs.readFileSync(new URL('../../public/site/minha-marca.html', import.meta.url), 'utf8');
const js = html.slice(html.indexOf('<script id="ver-marca">') + 23, html.lastIndexOf('</script>'));

function abrir(ls: Record<string, string>, ck: Record<string, string>) {
  const el: any = { resposta: {}, voltar: { addEventListener: (_: string, f: () => void) => { el.clicar = f; } }, lista: { linhas: [] as any[], appendChild(t: any) { this.linhas.push(t.f.map((x: any) => x.textContent)); } } };
  const document: any = { getElementById: (i: string) => el[i], createElement: () => ({ f: [] as any[], appendChild(x: any) { this.f.push(x); } }) };
  Object.defineProperty(document, 'cookie', { get: () => Object.entries(ck).map(([k, v]) => k + '=' + v).join('; '), set: (t: string) => { const [k, v] = t.split(';')[0].split('='); if (/max-age=0(;|$)/.test(t)) delete ck[k]; else ck[k] = v; } });
  vm.runInNewContext(js, { document, location: { hostname: 'x', reload() {} }, localStorage: { removeItem: (k: string) => { delete ls[k]; }, getItem: (k: string) => ls[k] ?? null, setItem: (k: string, v: string) => { ls[k] = v; } } });
  return { botao: el.voltar, clicar: () => el.clicar(), texto: el.resposta.textContent as string, linhas: Object.fromEntries(el.lista.linhas) as Record<string, string> };
}

test('marcado (num lugar só já vale) = não conta; olhar não muda a marca', () => {
  const ls: Record<string, string> = {}, ck: Record<string, string> = { abNaoContar: '1' };
  assert.match(abrir(ls, ck).texto, /NÃO conta/);
  assert.equal(ls.abNaoContar, undefined); assert.equal(ck.abNaoContar, '1');
});

test('separa "só a marca sumiu" de "o navegador apagou tudo"', () => {
  const ls: Record<string, string> = {}, ck: Record<string, string> = {};
  assert.match(abrir(ls, ck).texto, /apaga tudo quando fecha/);
  const de2 = abrir(ls, ck);
  assert.match(de2.texto, /defeito é do site/);
  assert.equal(de2.linhas['Quantas vezes abriu esta página'], '2');
  assert.match(abrir({}, {}).texto, /não tem nada guardado/);
});

test('o botão "Voltar a contar" só aparece com a marca, e só ele tira', () => {
  const ls: Record<string, string> = { abNaoContar: '1' }, ck: Record<string, string> = { abNaoContar: '1' };
  const p = abrir(ls, ck); assert.equal(p.botao.hidden, false);
  p.clicar(); assert.deepEqual([ls.abNaoContar, ck.abNaoContar], [undefined, undefined]);
  assert.equal(abrir(ls, ck).botao.hidden, true);
});

test('não conta visita, não manda nada para fora e o Google não mostra', () => {
  assert.doesNotMatch(html, /fetch\(|script\.google|acao=|<img|src=/);
  assert.match(html, /noindex/);
});
