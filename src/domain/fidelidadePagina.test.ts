import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Programa de fidelidade (Luciano, 10/12/2026): opção "Fidelidade" no menu e página com a consulta pelo WhatsApp.
const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const script = html.split('<script id="ab-fidelidade-script">')[1]?.split('</script>')[0] ?? '';

function pagina(respostaApi?: { status: number; body: unknown }, ativa = true, inicio: string | null = null, encerrando = false) {
  const elementos: Record<string, { value?: string; innerHTML: string; textContent?: string; hidden?: boolean; focus(): void }> = {
    abFidelidadeNumero: { value: '', innerHTML: '', focus() {} },
    abFidelidadeResultado: { innerHTML: '', focus() {} },
    abFidelidadeInicio: { innerHTML: '', textContent: '', hidden: true, focus() {} },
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
      if (url === '/api/fidelidade/status') return { ok: true, json: async () => ({ ativa, ...(inicio ? { inicio } : {}), ...(encerrando ? { encerrando } : {}) }) };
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
  assert.match(html, /onclick="openInfoTopic\('fidelidade'\)" class="hidden sm:inline-flex[^"]*"><span>Fidelidade<\/span>/); // sem ícone no topo desde 17/12 (Luciano)
  // Mudado de propósito (Luciano 17/12): no celular a listinha das Informações virou a Central de Informações; a Fidelidade é um card dela, só no celular.
  assert.match(html, /\['fidelidade','icone-fidelidade\.webp','Fidelidade','[^']+',' ab-hub-so-celular" data-fidelidade-menu="'\]/);
  assert.match(html, /fidelidade:\{title:'Programa de fidelidade'/);
  assert.equal((html.match(/frascos\|fidelidade\)\$/g) ?? []).length, 2, 'o endereço #informacoes-fidelidade abre a página');
});

test('fidelidade: as regras combinadas aparecem na página', () => {
  const pag = semTags(html.split("fidelidade:{title:'Programa de fidelidade'")[1].split("duvidas:{title:")[0]);
  for (const regra of ['10 perfumes', '60 ml ou 100 ml', 'um número por cliente', 'WhatsApp',
    // Texto enxugado a pedido do Luciano (11/12, 10h51): sem repetir "por nossa conta"; o 60 ml continua no 1º item.
    'você ganha 1 perfume de 60 ml',
    'A taxa de entrega ou de envio fica por conta do cliente',
    'O brinde não vale como crédito ou desconto',
    // Regra mudada de propósito pelo Luciano (10/12, 23h52): 12 meses a partir da 1ª compra, depois zera.
    // Texto encurtado a pedido do Luciano (11/12, 00h10).
    'A partir da primeira compra, você tem 12 meses para juntar 10 perfumes',
    // Acréscimo pedido pelo Luciano (11/12, 11h21): dizer que zera depois do prazo.
    'Passou o prazo, a contagem zera e recomeça na próxima compra',
    'Valem apenas compras pagas']) assert.ok(pag.includes(regra), regra);
});

test('fidelidade: textos do resultado (7 de 10, brinde liberado, não encontrado)', () => {
  const { janela } = pagina();
  const sete = semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2027-12-01', quantidade: 4 } }));
  assert.match(sete, /Você tem 7 de 10 perfumes\./);
  // Mensagem única embaixo dos frascos (pedido do Luciano, 11/12 22h45; antes "Faltam 3 para ganhar..." em cima e o prazo embaixo).
  assert.match(sete, /Faltam 3 perfumes até 01\/12\/2027 para ganhar o seu brinde: um perfume de 60 ml\./);
  assert.doesNotMatch(sete, /Prazo:/, 'sem a segunda frase repetida');
  assert.match(semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 9, brindesDisponiveis: 0, progresso: 9, faltam: 1, proximoVencimento: { data: '2027-12-01', quantidade: 9 } })), /Falta 1 perfume até 01\/12\/2027 para ganhar o seu brinde/);
  assert.equal((janela.abTextoFidelidade({ encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3 }).match(/class="cheia"/g) ?? []).length, 7);
  const brinde = semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 12, brindesDisponiveis: 1, progresso: 2, faltam: 8, proximoVencimento: null }));
  assert.match(brinde, /Parabéns! Você tem 1 perfume de 60 ml por nossa conta/);
  assert.match(brinde, /já tem 2 de 10 para o próximo/);
  assert.match(semTags(janela.abTextoFidelidade({ encontrado: false })), /Ainda não encontramos compras neste número/);
});

// Pedido do Luciano (13/12): com o primeiro nome, "Maria, você tem 7 de 10 perfumes."; sem nome, como antes.
test('fidelidade: primeiro nome no resultado ("Maria, você tem..."), protegido contra código', () => {
  const { janela } = pagina();
  const base = { encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2027-12-01', quantidade: 7 } };
  assert.match(semTags(janela.abTextoFidelidade({ ...base, nome: 'Maria' })), /Maria, você tem 7 de 10 perfumes\./);
  assert.match(semTags(janela.abTextoFidelidade(base)), /Você tem 7 de 10 perfumes\./, 'sem nome continua igual');
  const brinde = semTags(janela.abTextoFidelidade({ encontrado: true, saldo: 12, brindesDisponiveis: 1, progresso: 2, faltam: 8, proximoVencimento: null, nome: 'Maria' }));
  assert.match(brinde, /Parabéns, Maria! Você tem 1 perfume de 60 ml por nossa conta/);
  const perigo = janela.abTextoFidelidade({ ...base, nome: '<img src=x onerror=alert(1)>' });
  assert.doesNotMatch(perigo, /<img/);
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
  // Computador: botão do topo. Celular: card da Central (17/12), com a mesma marca data-fidelidade-menu, então também some com o programa desligado.
  assert.equal((html.match(/data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)"/g) ?? []).length, 1, 'o botão do topo (computador)');
  assert.match(html, /' ab-hub-so-celular" data-fidelidade-menu="'\]/, 'o card do celular');
  const ligada = pagina(undefined, true);
  for (let i = 0; i < 5; i++) await espera();
  assert.ok(ligada.classes.has('ab-fidelidade-on'));
  const desligada = pagina(undefined, false);
  for (let i = 0; i < 5; i++) await espera();
  assert.ok(!desligada.classes.has('ab-fidelidade-on'));
});

test('fidelidade: a data de início (aba Config, B1) aparece sozinha nas regras; sem data, a linha fica escondida', async () => {
  assert.match(html, /<li id="abFidelidadeInicio" hidden><\/li>/);
  const comData = pagina(undefined, true, '2027-01-01');
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(comData.elementos.abFidelidadeInicio.hidden, false);
  assert.equal(comData.elementos.abFidelidadeInicio.textContent, 'Programa válido para compras a partir de 01/01/2027.');
  const semData = pagina(undefined, true, null);
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(semData.elementos.abFidelidadeInicio.hidden, true);
});

test('fidelidade: o "Como funciona" aparece em tópicos com bolinha (no celular virava um bloco só — pedido do Luciano 11/12)', () => {
  assert.match(html, /<h3>Como funciona<\/h3><ul class="ab-fid-regras">/);
  assert.match(html, /\.ab-fidelidade \.ab-fid-regras li::before\{content:'';[^}]*border-radius:999px;background:#e5bd67\}/);
  assert.match(html, /\.ab-fidelidade \.ab-fid-regras li\[hidden\]\{display:none\}/, 'a linha da data de início continua escondida sem a B1');
});

// Pedido do Luciano (11/12, 22h): no lugar das bolinhas com "✓", frasquinhos de perfume com "AB" (cheio dourado = conta;
// só contorno = falta), em 2 fileiras de 5, como o cartão de fidelidade do ícone.
test('fidelidade: 10 frasquinhos com "AB" (cheios os que contam), em 2 fileiras de 5, sem o "✓"', () => {
  const { janela } = pagina();
  const html = janela.abTextoFidelidade({ encontrado: true, saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3 });
  assert.equal((html.match(/<svg viewBox="0 0 24 32"/g) ?? []).length, 10, '10 frascos');
  assert.equal((html.match(/>AB<\/text>/g) ?? []).length, 10, '"AB" em cada frasco');
  assert.equal((html.match(/class="cheia"/g) ?? []).length, 7, '7 cheios');
  // Desenho no formato do frasco da loja (11/12, 22h29): cheio = frasco todo dourado com "AB" preto, só nos que contam.
  assert.equal((html.match(/fill="#d4a23c"/g) ?? []).length, 7, 'frasco todo dourado só nos 7 que contam');
  assert.equal((html.match(/fill="#14110d">AB<\/text>/g) ?? []).length, 7, '"AB" preto nos 7 cheios');
  assert.ok(!html.includes('✓'), 'sem o tique antigo');
  assert.match(fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8'), /\.ab-fid-bolinhas\{display:grid;grid-template-columns:repeat\(5,2rem\)/);
});

// Luciano (13/12, 17h34): no PC a Fidelidade já tem botão próprio no topo; dentro de "Informações"
// ela aparecia repetida. No PC (a partir de 640 px, quando o botão de fora aparece) o item de dentro some;
// no celular o botão de fora fica escondido, então o item dentro de Informações continua.
test('fidelidade: no PC não repete dentro de Informações; no celular continua lá', () => {
  const html = fs.readFileSync('public/site/index.html', 'utf8');
  assert.match(html, /@media \(min-width:640px\)\{\[role="menuitem"\]\[data-fidelidade-menu\]\{display:none!important\}\}/);
  // O botão de fora aparece exatamente a partir de 640 px (sm do Tailwind): nunca fica sem nenhum dos dois.
  assert.match(html, /data-fidelidade-menu onclick="openInfoTopic\('fidelidade'\)" class="hidden sm:inline-flex/);
  // A regra só pega o item do menu, nunca o botão de fora.
  assert.doesNotMatch(html, /@media \(min-width:640px\)\{\[data-fidelidade-menu\]\{display:none/);
});

// Prazo para retirar (Luciano, 25/12/2026): 30 dias corridos da mensagem dos 10 perfumes; vencido não some.
test('fidelidade: brinde com prazo mostra até quando retirar; vencido manda falar com a loja; sem prazo, como antes', () => {
  const { janela } = pagina();
  const b = { encontrado: true, saldo: 0, brindesDisponiveis: 1, progresso: 0, faltam: 10, proximoVencimento: null };
  assert.match(semTags(janela.abTextoFidelidade({ ...b, prazoRetirada: '2099-01-24' })), /Você tem até 24\/01\/2099 para retirar\. Chame a gente no WhatsApp/);
  const vencido = semTags(janela.abTextoFidelidade({ ...b, prazoRetirada: '2020-01-24' }));
  assert.match(vencido, /Você tem 1 perfume de 60 ml por nossa conta.*O prazo para retirar foi até 24\/01\/2020\. Fale com a gente no WhatsApp\./);
  for (const prazoRetirada of [undefined, null, '<img src=x>']) {
    const h = janela.abTextoFidelidade({ ...b, prazoRetirada });
    assert.match(semTags(h), /Chame a gente no WhatsApp para combinar a retirada\./);
    assert.doesNotMatch(h, /<img/);
  }
  assert.match(html, /Você tem 30 dias corridos para retirar, a partir da mensagem que enviamos\./);
});

// Encerrar sem prejudicar quem já participa (Luciano, 01/01/2027; textos aprovados por ele na conversa).
test('fidelidade encerrando: quem participa vê o saldo e a tranquilidade; quem fechou 10 só o brinde; o resto, "encerrado"', () => {
  const { janela } = pagina();
  const base = { encontrado: true, encerrando: true, nome: 'Maria', saldo: 7, brindesDisponiveis: 0, progresso: 7, faltam: 3, proximoVencimento: { data: '2028-03-15', quantidade: 7 } };
  assert.equal(semTags(janela.abTextoFidelidade(base).replace(/<svg.*?<\/svg>/g, '')), 'Maria, você tem 7 de 10 perfumes. O programa de fidelidade foi encerrado para novos participantes, mas o seu continua valendo! Complete os 10 até 15/03/2028 e ganhe o seu perfume de 60 ml.');
  const fechou = janela.abTextoFidelidade({ ...base, brindesDisponiveis: 1, progresso: 0, faltam: 10, proximoVencimento: null, prazoRetirada: '2099-08-20' });
  assert.match(semTags(fechou), /Parabéns, Maria! Você tem 1 perfume de 60 ml por nossa conta\. Você tem até 20\/08\/2099 para retirar/);
  assert.doesNotMatch(fechou, /<svg/, 'sem os 10 frascos vazios de uma contagem que não existe');
  const fora = semTags(janela.abTextoFidelidade({ encontrado: false, encerrando: true }));
  assert.match(fora, /O programa de fidelidade está encerrado no momento\. Obrigado pelo carinho!/);
  assert.match(fora, /Se você já participava, confira se digitou o mesmo WhatsApp/);
});

test('fidelidade encerrando: sai do menu e a página aberta pelo link mostra o aviso', async () => {
  const p = pagina(undefined, false, null, true);
  for (let i = 0; i < 5; i++) await espera();
  assert.deepEqual([...p.classes], ['ab-fidelidade-encerrando']);
  assert.match(html, /\.ab-fidelidade \.ab-fid-encerrado\{display:none/);
  assert.match(html, /body\.ab-fidelidade-encerrando \.ab-fidelidade \.ab-fid-encerrado\{display:block\}/);
});
