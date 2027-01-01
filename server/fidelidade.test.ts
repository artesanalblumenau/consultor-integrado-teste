import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Programa de fidelidade (Luciano, 10/12/2026). As contas ficam no script do Google
// (fidelidade/fidelidade-google.gs); aqui elas rodam fora do Google para provar as regras.
const codigo = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8');
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(codigo, ctx);
type Cliente = { saldo: number; brindesDisponiveis: number; progresso: number; faltam: number; proximoVencimento: { data: string; quantidade: number } | null };
const calcularNoVm = ctx.calcularFidelidade as (linhas: object[], hoje: string, inicio?: string) => { clientes: Record<string, Cliente>; avisos: string[]; historico: { numero: string; data: string; evento: string }[] };
// O resultado vem de outro "espaço" (vm): passa por JSON para comparar objetos normalmente.
const calcular = (linhas: object[], hoje: string, inicio?: string) =>
  JSON.parse(JSON.stringify(calcularNoVm(linhas, hoje, inicio))) as ReturnType<typeof calcularNoVm>;
const normalizar = ctx.normalizarWhatsapp as (v: unknown) => string | null;
const lerEnvio = ctx.lerEnvioDoExcel as (t: string) => { segredo: string; linhas: Record<string, string>[] };

let n = 3000;
const venda = (data: string, qtd: number, extra: Record<string, unknown> = {}) =>
  ({ linha: ++n, qtd, tipo: 'Perfume Unissex', ml: 60, whatsapp: '47 99999-1234', situacao: 'Pago', data, ...extra });
const brinde = (data: string, extra: Record<string, unknown> = {}) =>
  ({ linha: ++n, qtd: 1, tipo: 'Perfume Feminino', ml: 60, whatsapp: '47999991234', situacao: 'Brinde', data, ...extra });
const NUM = '47999991234';

test('fidelidade: WhatsApp escrito de vários jeitos vira o mesmo número (com DDD)', () => {
  for (const v of ['(47) 99999-1234', '47 9 9999-1234', '+55 47 99999-1234', '5547999991234', '47999991234', '4799991234']) {
    assert.equal(normalizar(v), NUM, v);
  }
  assert.equal(normalizar('(47) 3333-4444'), '4733334444', 'fixo com DDD vale');
  for (const v of ['99999-1234', '', null, '123', 'Bruno Garcia - 47 9251']) assert.equal(normalizar(v), null, String(v));
});

// Regra do Luciano (11/12, 00h39): "10 perfumes em um ano" — o ano conta da 1ª compra e não recomeça ao ganhar.
test('fidelidade: 10 perfumes pagos dentro do ano = 1 brinde; 60 ml e 100 ml somam a Qtd; o ano continua o mesmo', () => {
  const r = calcular([venda('2026-12-01', 4), venda('2026-12-02', 6, { ml: 100, tipo: 'Perfume Masculino' })], '2026-12-10');
  assert.deepEqual(r.clientes[NUM], { saldo: 0, brindesDisponiveis: 1, progresso: 0, faltam: 10, proximoVencimento: { data: '2027-12-01', quantidade: 0 } });
  const meio = calcular([venda('2026-12-01', 4)], '2026-12-10');
  assert.deepEqual(meio.clientes[NUM].proximoVencimento, { data: '2027-12-01', quantidade: 4 }, 'prazo = mesmo dia do ano seguinte');
});

test('fidelidade: só conta SITUAÇÃO "Pago", perfume, 60/100 ml (difusor, outro tamanho e venda em aberto não contam)', () => {
  const r = calcular([
    venda('2026-12-01', 3),
    venda('2026-12-01', 5, { situacao: '' }),
    venda('2026-12-01', 5, { situacao: 'Cancelado' }),
    venda('2026-12-01', 5, { tipo: 'Difusor Aromas Cinturinha', ml: 100 }),
    venda('2026-12-01', 5, { ml: 30 }),
    venda('2026-12-01', 2, { situacao: ' pago ' }),
  ], '2026-12-10');
  assert.equal(r.clientes[NUM].saldo, 5);
  assert.equal(r.clientes[NUM].faltam, 5);
});

// Regra mudada de propósito pelo Luciano (10/12, 23h52): 12 meses a partir da 1ª compra para juntar 10.
test('fidelidade: o que passa de 10 continua até o fim do ano e só então se perde; brinde retirado sai do saldo', () => {
  // Exemplo do Luciano: tinha 9, comprou mais 5 → ganha 1; os 4 a mais se perdem quando o ano acaba.
  const dentro = calcular([venda('2026-12-11', 9), venda('2027-03-10', 5)], '2027-03-11');
  assert.equal(dentro.clientes[NUM].brindesDisponiveis, 1);
  assert.equal(dentro.clientes[NUM].progresso, 4, 'os 4 a mais ainda valem dentro do mesmo ano');
  const fim = calcular([venda('2026-12-11', 9), venda('2027-03-10', 5)], '2027-12-12');
  assert.equal(fim.clientes[NUM].progresso, 0, 'acabou o ano: o excedente se perde');
  assert.equal(fim.clientes[NUM].brindesDisponiveis, 1);
  assert.deepEqual(fim.historico.map((h: { evento: string }) => h.evento), ['Ganhou brinde (14 perfumes)', 'Zerou por prazo de 12 meses (tinha 4)']);
  const retirado = calcular([venda('2026-01-10', 9), venda('2026-03-10', 3), brinde('2026-04-01')], '2026-04-02');
  assert.equal(retirado.clientes[NUM].brindesDisponiveis, 0);
  assert.deepEqual(retirado.avisos, []);
  assert.deepEqual(retirado.historico.map((h: { evento: string }) => h.evento), ['Ganhou brinde (12 perfumes)', 'Brinde retirado']);
});

test('fidelidade: 12 meses a partir da 1ª compra (até o mesmo dia do ano seguinte); não completou → zera e fica registrado', () => {
  const linhas = [venda('2026-12-10', 5), venda('2027-06-01', 4)];
  assert.equal(calcular(linhas, '2027-12-10').clientes[NUM].progresso, 9, 'no último dia do prazo ainda conta');
  const zerou = calcular(linhas, '2027-12-11');
  assert.equal(zerou.clientes[NUM].progresso, 0, 'no dia seguinte zera tudo (inclusive a compra de junho)');
  assert.equal(zerou.clientes[NUM].proximoVencimento, null);
  assert.deepEqual(zerou.historico, [{ numero: NUM, data: '2027-12-11', evento: 'Zerou por prazo de 12 meses (tinha 9)' }]);
  // A próxima compra abre uma contagem nova, com prazo novo.
  const nova = calcular([...linhas, venda('2028-01-05', 2)], '2028-01-06');
  assert.equal(nova.clientes[NUM].progresso, 2);
  assert.deepEqual(nova.clientes[NUM].proximoVencimento, { data: '2029-01-05', quantidade: 2 });
});

test('fidelidade: 20 perfumes no mesmo ano = 2 brindes (exemplo do Luciano: tinha 8, comprou 12); o ano não recomeça ao ganhar', () => {
  const r = calcular([venda('2026-12-11', 8), venda('2027-12-10', 12)], '2027-12-11');
  assert.equal(r.clientes[NUM].brindesDisponiveis, 2);
  assert.equal(r.clientes[NUM].progresso, 0);
  // Ganhou em março; compra de junho soma no MESMO ano (até 11/12/2027), não abre prazo novo.
  const mesmoAno = calcular([venda('2026-12-11', 10), venda('2027-06-01', 3)], '2027-12-12');
  assert.equal(mesmoAno.clientes[NUM].progresso, 0, 'os 3 de junho zeram junto com o ano que começou em 11/12/2026');
  // Depois que o ano acaba, a próxima compra abre um ano novo.
  const novo = calcular([venda('2026-12-11', 10), venda('2028-01-05', 2)], '2028-01-06');
  assert.deepEqual(novo.clientes[NUM].proximoVencimento, { data: '2029-01-05', quantidade: 2 });
});

test('fidelidade: brinde fica guardado sem prazo até ser retirado (mesmo depois de 12 meses)', () => {
  const r = calcular([venda('2026-12-10', 10)], '2029-01-01');
  assert.equal(r.clientes[NUM].brindesDisponiveis, 1);
});

test('fidelidade: brinde lançado sem brinde disponível gera aviso (para o Luciano conferir)', () => {
  const r = calcular([venda('2026-12-01', 4), brinde('2026-12-05')], '2026-12-10');
  assert.equal(r.clientes[NUM].brindesDisponiveis, 0);
  assert.equal(r.avisos.length, 1);
  assert.match(r.avisos[0], /brinde lançado/);
});

test('fidelidade: números diferentes não se juntam; WhatsApp sem DDD e data inválida viram aviso', () => {
  const r = calcular([
    venda('2026-12-01', 6),
    venda('2026-12-01', 6, { whatsapp: '(47) 98888-0000' }),
    venda('2026-12-01', 6, { whatsapp: '98888-0000' }),
    venda('', 6),
  ], '2026-12-10');
  assert.equal(r.clientes[NUM].saldo, 6);
  assert.equal(r.clientes['47988880000'].saldo, 6);
  assert.equal(r.avisos.length, 2);
});

test('fidelidade: data de início — vendas antes dela não contam', () => {
  const r = calcular([venda('2026-11-30', 5), venda('2026-12-01', 3)], '2026-12-10', '2026-12-01');
  assert.equal(r.clientes[NUM].saldo, 3);
});

test('fidelidade: salvar várias vezes não soma em dobro (o envio substitui a lista inteira)', () => {
  const texto = 'segredo\n3001\t2\tPerfume Unissex\t60\t47999991234\tPago\t2026-12-01\n3002\t1\tDifusor\t100\t47999991234\tPago\t2026-12-01\n';
  const envio = lerEnvio(texto);
  assert.equal(envio.segredo, 'segredo');
  assert.equal(envio.linhas.length, 2);
  const umaVez = calcular(envio.linhas, '2026-12-10').clientes[NUM].saldo;
  const deNovo = calcular(lerEnvio(texto).linhas, '2026-12-10').clientes[NUM].saldo;
  assert.equal(umaVez, 2);
  assert.equal(deNovo, 2);
});

test('fidelidade: a resposta para o site não leva nome, valores nem o que a pessoa comprou', () => {
  const doGet = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8').split('function doGet(')[1].split('\n}\n')[0];
  assert.doesNotMatch(doGet, /tipo|comprador|valor|linhas:/i);
});

// Pedido do Luciano (13/12): a página mostra o primeiro nome. O Google manda só o PRIMEIRO nome (nunca sobrenome/telefone).
test('fidelidade: a consulta do site leva só o primeiro nome do comprador (o da compra mais recente)', () => {
  const primeiroNome = ctx.primeiroNome as (n: unknown) => string;
  assert.equal(primeiroNome('Bruno Garcia'), 'Bruno');
  assert.equal(primeiroNome('  maria SOUZA - 47 99999-1234'), 'Maria');
  assert.equal(primeiroNome('Grazi -Hemos H.P'), 'Grazi');
  assert.equal(primeiroNome('joão pedro'), 'João');
  assert.equal(primeiroNome('47 99999 1234'), '');
  assert.equal(primeiroNome(''), '');
  assert.equal(primeiroNome(null), '');
  assert.equal(primeiroNome('A'), '', 'uma letra só não é nome');
  const doGet = codigo.split('function doGet(')[1].split('\n}\n')[0];
  assert.match(doGet, /nome: primeiroNome\(/);
});

test('fidelidade: palavra secreta opcional — em branco aceita; ligada, só aceita a mesma palavra', () => {
  const ctx2: Record<string, unknown> = {};
  vm.createContext(ctx2);
  vm.runInContext(codigo, ctx2);
  const confere = () => vm.runInContext('[palavraConfere(""), palavraConfere("qualquer")]', ctx2) as boolean[];
  assert.deepEqual([...confere()], [true, true], 'sem palavra (decisão de 10/12)');
  vm.runInContext("PALAVRA_SECRETA = 'perfume123';", ctx2);
  assert.deepEqual([...confere()], [false, false]);
  assert.equal(vm.runInContext('palavraConfere("perfume123")', ctx2), true);
  // O envio do Excel sem palavra (1ª linha vazia) continua sendo lido certo.
  const envio = lerEnvio('\n3001\t2\tPerfume Unissex\t60\t47999991234\tPago\t2026-12-01');
  assert.equal(envio.segredo, '');
  assert.equal(envio.linhas.length, 1);
});

test('fidelidade: só conta os 3 tipos de perfume (Masculino, Feminino, Unissex); aromatizador e outros não', () => {
  const r = calcular([
    venda('2026-12-01', 1, { tipo: 'Perfume Masculino' }),
    venda('2026-12-01', 1, { tipo: 'perfume  feminino ' }),
    venda('2026-12-01', 1, { tipo: 'PERFUME UNISSEX' }),
    venda('2026-12-01', 5, { tipo: 'Difusor Aromas Cinturinha', ml: 100 }),
    venda('2026-12-01', 5, { tipo: 'Aromatizador', ml: 100 }),
    venda('2026-12-01', 5, { tipo: 'Perfume Capilar', ml: 60 }),
    venda('2026-12-01', 5, { tipo: 'Perfume', ml: 60 }),
  ], '2026-12-10');
  assert.equal(r.clientes[NUM].saldo, 3);
});

test('fidelidade: o nome do comprador chega à planilha Google, mas a resposta ao site continua sem nome', () => {
  const comNome = lerEnvio('\n3096\t1\tPerfume Unissex\t60\t4799321202\tPago\t2026-12-09\tBruno Garcia');
  assert.equal(comNome.linhas[0].comprador, 'Bruno Garcia');
  assert.equal(comNome.linhas[0].linha, '3096');
  const semNome = lerEnvio('\n3096\t1\tPerfume Unissex\t60\t4799321202\tPago\t2026-12-09');
  assert.equal(semNome.linhas[0].comprador, '', 'Excel com o código antigo (sem o nome) continua funcionando');
  const r = calcular(comNome.linhas, '2026-12-10');
  assert.doesNotMatch(JSON.stringify(r.clientes), /Bruno/);
  assert.match(codigo, /var CABECALHO_VENDAS = \['Comprador', 'Qtd', 'Tipo', 'Ml', 'WhatsApp', 'Situação', 'Data Venda', 'Linha no Excel'\];/);
});

test('fidelidade: data como o Google mostra na aba Vendas (05/12/2026) vale igual a 2026-12-05 — a consulta do site lê essa aba', () => {
  const diaDe = ctx.diaDe as (v: string) => number | null;
  assert.equal(diaDe('05/12/2026'), diaDe('2026-12-05'));
  assert.equal(diaDe('5/12/2026'), diaDe('2026-12-05'));
  assert.equal(diaDe('05/12/26'), diaDe('2026-12-05'), 'coluna formatada como dd/mm/aa (Luciano, 10/12 22h20)');
  assert.equal(diaDe('31/02/2026'), null, 'data que não existe');
  const comoNaAba = calcular([venda('05/12/2026', 1, { tipo: 'Perfume Masculino' })], '2026-12-10');
  const comoDoExcel = calcular([venda('2026-12-05', 1, { tipo: 'Perfume Masculino' })], '2026-12-10');
  assert.deepEqual(comoNaAba.clientes, comoDoExcel.clientes);
  assert.equal(comoNaAba.clientes[NUM].saldo, 1);
  assert.deepEqual(comoNaAba.avisos, []);
});

test('fidelidade (liga/desliga): só "ATIVO" na aba Config liga; o resto deixa desligado', () => {
  const siteAtivo = ctx.siteAtivo as (v: unknown) => boolean;
  for (const v of ['ATIVO', 'ativo', ' Ativo ', 'ATIVADO']) assert.equal(siteAtivo(v), true, v);
  for (const v of ['DESATIVADO', 'desativado', '', 'sim', 'ativado?', null]) assert.equal(siteAtivo(v), false, String(v));
  assert.match(codigo, /setValue\('DESATIVADO'\)/, 'a aba Config nasce DESATIVADO');
});

test('fidelidade (liga/desliga): a célula B2 vira caixa de seleção (ATIVO, ENCERRANDO e DESATIVADO)', () => {
  // Mudado de propósito (Luciano, 01/01/2027): a B2 ganhou ENCERRANDO; B3 e B4 continuam só com as duas.
  assert.match(codigo, /aba\.getRange\('B2'\)\.setDataValidation\([^;]*requireValueInList\(\['ATIVO', 'ENCERRANDO', 'DESATIVADO'\], true\)\.setAllowInvalid\(false\)/);
  assert.match(codigo, /requireValueInList\(\['ATIVO', 'DESATIVADO'\], true\)/);
  assert.match(codigo, /aba\.getRange\('B3'\)\.setDataValidation\(regra\)/);
  assert.match(codigo, /function prepararConfig\(\)/);
});

// Pedido do Luciano (11/12, 23h03): o e-mail "cliente atingiu 10 perfumes" mostra também o NOME do comprador
// (coluna AA do Excel), não só o WhatsApp. Vale o nome da compra mais recente daquele número.
test('fidelidade: e-mail do brinde traz o nome do comprador (o da compra mais recente) junto com o WhatsApp', () => {
  const nomesPorNumero = ctx.nomesPorNumero as (linhas: object[]) => Record<string, string>;
  const linhaDoAviso = ctx.linhaDoAviso as (numero: string, nome: string | undefined, brindes: number) => string;
  assert.equal(typeof nomesPorNumero, 'function');
  const nomes = JSON.parse(JSON.stringify(nomesPorNumero([
    venda('2026-12-01', 4, { comprador: 'Maria' }),
    venda('2026-12-05', 6, { comprador: 'Maria Souza' }),
    venda('2026-11-20', 1, { comprador: '' }),
    venda('2026-12-02', 1, { whatsapp: '(47) 98888-0000', comprador: '  João Pereira ' }),
  ])));
  assert.deepEqual(nomes, { [NUM]: 'Maria Souza', '47988880000': 'João Pereira' });
  assert.equal(linhaDoAviso(NUM, 'Maria Souza', 1), 'Maria Souza — (47) 99999-1234 — 1 brinde de 60 ml para retirar');
  assert.equal(linhaDoAviso(NUM, 'Maria Souza', 2), 'Maria Souza — (47) 99999-1234 — 2 brindes de 60 ml para retirar');
  assert.equal(linhaDoAviso(NUM, undefined, 1), '(47) 99999-1234 — 1 brinde de 60 ml para retirar', 'sem nome: só o número');
});
