import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Programa de fidelidade (Luciano, 10/12/2026): opção "Fidelidade" no menu e página com a consulta pelo WhatsApp.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const script = html.split('<script id="ab-fidelidade-script">')[1]?.split('</script>')[0] ?? '';

function pagina(respostaApi?: { status: number; body: unknown }, ativa = true) {
  const elementos: Record<string, { value?: string; innerHTML: string; focus(): void }> = {
    abFidelidadeNumero: { value: '', innerHTML: '', focus() {} },
    abFidelidadeResultado: { innerHTML: '', focus() {} },
  };
  const botao = { disabled: false, textContent: 'Consultar' };
  const chamadas: string[] = [];
  const classes = new Set<string>();
  const janela: Record<string, unknown> = {};
  const ctx = {
    window: janela,
    document: {
      getElementById: (id: string) => elementos[id] ?? null,
      querySelector: () => botao,
      body: { classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) } },
    },
    fetch: async (url: string) => {
      if (url === '/api/fidelidade/status') return { ok: true, json: async () => ({ ativa }) };
      chamadas.push(url);
      return { ok: (respostaApi?.status ?? 200) < 400, json: async () => respostaApi?.body ?? {} };
    },
  };
  vm.runInNewContext(script, ctx);
  return { janela: janela as { abTextoFidelidade(s: unknown): string; abConsultarFidelidade(e?: unknown): boolean }, elementos, chamadas, classes };
}
const semTags = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const espera = () => new Promise((r) => setTimeout(r, 0));

test('fidelidade: "Fidelidade" aparece no menu de cima (computador) e no menu Informações (celular)', () => {
  assert.match(html, /onclick="openInfoTopic\('fidelidade'\)" class="hidden sm:inline-flex[^"]*"><i class="fa-solid fa-gift[^"]*"><\/i><span>Fidelidade<\/span>/);
  assert.match(html, /role="menuitem" data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)"><i class="fa-solid fa-gift"><\/i>Fidelidade<\/button>/);
  assert.match(html, /fidelidade:\{title:'Programa de fidelidade'/);
  assert.equal((html.match(/frascos\|fidelidade\)\$/g) ?? []).length, 2, 'o endereço #informacoes-fidelidade abre a página');
});

test('fidelidade: as regras combinadas aparecem na página', () => {
  const pag = semTags(html.split("fidelidade:{title:'Programa de fidelidade'")[1].split("duvidas:{title:")[0]);
  for (const regra of ['10 perfumes', '60 ml ou 100 ml', 'um número por cliente', '12 meses', 'WhatsApp',
    'taxa de entrega ou de envio e outras despesas ficam por conta do cliente',
    'O brinde é sempre um perfume de 60 ml e não vale como crédito ou desconto',
    'depois disso, ela deixa de contar']) assert.ok(pag.includes(regra), regra);
});

test('fidelidade: textos do resultado (7 de 10, brinde liberado, não encontrado)', () => {
  const { janela } = pagina();
  const sete = semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2027-12-01', quantidade: 4 } }));
  assert.match(sete, /Você tem 7 de 10 perfumes\. Faltam 3 para ganhar um perfume de 60 ml!/);
  assert.match(sete, /4 perfumes vencem em 01\/12\/2027/);
  assert.equal((janela.abTextoFidelidade({ encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3 }).match(/class="cheia"/g) ?? []).length, 7);
  const brinde = semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 12, brindesDisponiveis: 1, progresso: 2, faltam: 8, proximoVencimento: null }));
  assert.match(brinde, /Parabéns! Você tem 1 perfume de 60 ml por nossa conta/);
  assert.match(brinde, /já tem 2 de 10 para o próximo/);
  assert.match(semTags(janela.abTextoFidelidade({ encontrado: false })), /Ainda não encontramos compras neste número/);
});

test('fidelidade: número sem DDD → pede o DDD e não consulta', async () => {
  const p = pagina();
  p.elementos.abFidelidadeNumero.value = '99999-1234';
  p.janela.abConsultarFidelidade({ preventDefault() {} });
  await espera();
  assert.deepEqual(p.chamadas, []);
  assert.match(p.elementos.abFidelidadeResultado.innerHTML, /com DDD/);
});

test('fidelidade: consulta manda só os números e mostra o saldo; erro do servidor vira "tente de novo"', async () => {
  const ok = pagina({ status: 200, body: { encontrado: true, saldo: 3, brindesDisponiveis: 0, progresso: 3, faltam: 7, proximoVencimento: null } });
  ok.elementos.abFidelidadeNumero.value = '(47) 99999-1234';
  ok.janela.abConsultarFidelidade({ preventDefault() {} });
  for (let i = 0; i < 5; i++) await espera();
  assert.deepEqual(ok.chamadas, ['/api/fidelidade?numero=47999991234']);
  assert.match(semTags(ok.elementos.abFidelidadeResultado.innerHTML), /Você tem 3 de 10 perfumes/);

  const fora = pagina({ status: 503, body: { code: 'FIDELIDADE_INDISPONIVEL', error: 'Não conseguimos consultar agora. Tente de novo em alguns minutos.' } });
  fora.elementos.abFidelidadeNumero.value = '47999991234';
  fora.janela.abConsultarFidelidade({ preventDefault() {} });
  for (let i = 0; i < 5; i++) await espera();
  assert.match(fora.elementos.abFidelidadeResultado.innerHTML, /Tente de novo em alguns minutos/);
});

test('fidelidade (liga/desliga): o menu começa escondido e só aparece quando a planilha diz ATIVO', async () => {
  assert.match(html, /body:not\(\.ab-fidelidade-on\) \[data-fidelidade-menu\]\{display:none!important\}/);
  assert.equal((html.match(/data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)"/g) ?? []).length, 2, 'os dois botões (computador e celular)');
  const ligada = pagina(undefined, true);
  for (let i = 0; i < 5; i++) await espera();
  assert.ok(ligada.classes.has('ab-fidelidade-on'));
  const desligada = pagina(undefined, false);
  for (let i = 0; i < 5; i++) await espera();
  assert.ok(!desligada.classes.has('ab-fidelidade-on'));
});
