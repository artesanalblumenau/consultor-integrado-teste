import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Mensagem de boas-vindas da fidelidade (pedido do Luciano, 12/12/2026):
// ao salvar o Excel, cliente NOVO com compra "Pago" que conta para a fidelidade → aparece uma janelinha no Excel
// para abrir o WhatsApp com o texto pronto. Uma vez só por número (nem depois de zerar o ano).
// Quem já estava na planilha na 1ª vez fica como "Já era cliente" (não recebe).
const codigo = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8');
const excel = fs.readFileSync(new URL('../fidelidade/fidelidade-excel.bas', import.meta.url), 'utf8');
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(codigo, ctx);
const j = <T>(v: T): T => JSON.parse(JSON.stringify(v));
type Pendente = { numero: string; nome: string };
const pendentes = (linhas: object[], registrados: Record<string, string>, inicio = '') =>
  j((ctx.pendentesBoasVindas as (l: object[], r: Record<string, string>, i: string) => Pendente[])(linhas, registrados, inicio));
const mensagem = ctx.mensagemBoasVindas as (nome: string) => string;
const link = ctx.linkWhatsapp as (numero: string, texto: string) => string;
const resposta = ctx.respostaBoasVindas as (p: Pendente[]) => string;
const marcacao = (t: string) => j((ctx.lerMarcacaoBoasVindas as (t: string) => { numero: string; status: string } | null)(t));

let n = 5000;
const venda = (whatsapp: string, extra: Record<string, unknown> = {}) =>
  ({ linha: ++n, qtd: 1, tipo: 'Perfume Feminino', ml: 60, whatsapp, situacao: 'Pago', data: '2026-12-12', comprador: 'Maria Souza', ...extra });

test('boas-vindas: só quem tem compra que conta (Pago, perfume de 60 ou 100 ml)', () => {
  const linhas = [
    venda('47 99999-0001'),
    venda('47 99999-0002', { situacao: 'Aberto' }),
    venda('47 99999-0003', { situacao: 'Brinde' }),
    venda('47 99999-0004', { ml: 30 }),
    venda('47 99999-0005', { tipo: 'Difusor' }),
    venda('47 99999-0006', { ml: 100, comprador: 'João' }),
    venda('123'),
  ];
  assert.deepEqual(pendentes(linhas, {}), [
    { numero: '47999990001', nome: 'Maria Souza' },
    { numero: '47999990006', nome: 'João' },
  ]);
});

test('boas-vindas: uma vez só por número (enviada, "não mandar" ou já era cliente), mesmo com várias compras', () => {
  const linhas = [venda('47999990001'), venda('(47) 99999-0001'), venda('47999990002'), venda('47999990003'), venda('47999990004')];
  assert.deepEqual(pendentes(linhas, { '47999990002': 'Enviada', '47999990003': 'Não mandar', '47999990004': 'Já era cliente' }).map(p => p.numero), ['47999990001']);
});

test('boas-vindas: compra antes da data de início (Config B1) não conta', () => {
  assert.deepEqual(pendentes([venda('47999990001', { data: '2026-11-30' })], {}, '2026-12-01'), []);
});

test('boas-vindas: texto com o primeiro nome e o link da página da fidelidade', () => {
  const t = mensagem('maria souza');
  assert.match(t, /^Oi, Maria! Obrigado pela compra na Artesanal Blumenau/);
  assert.match(t, /a cada 10 perfumes de 60 ou 100 ml comprados em um ano, você ganha um perfume de 60 ml de presente/);
  assert.match(t, /https:\/\/consultor-integrado-teste\.artesanalblumenau\.workers\.dev\/#informacoes-fidelidade/);
  assert.match(mensagem(''), /^Oi! Obrigado pela compra/);
});

test('boas-vindas: link do WhatsApp com 55 + número e o texto pronto', () => {
  assert.equal(link('47999990001', 'Oi, Maria! 💛'), 'https://wa.me/5547999990001?text=' + encodeURIComponent('Oi, Maria! 💛'));
});

test('boas-vindas: resposta ao Excel começa com OK e traz uma linha por cliente novo', () => {
  const r = resposta([{ numero: '47999990001', nome: 'Maria Souza' }]);
  const linhas = r.split('\n');
  assert.equal(linhas.length, 1);
  const c = linhas[0].split('\t');
  assert.equal(c[0], 'BOASVINDAS');
  assert.equal(c[1], '47999990001');
  assert.equal(c[2], 'Maria Souza — (47) 99999-0001');
  assert.match(c[3], /^https:\/\/wa\.me\/5547999990001\?text=Oi%2C%20Maria!/);
  assert.equal(resposta([]), '');
});

test('boas-vindas: o Excel avisa o que fez (Sim = enviada; Cancelar = não mandar) sem virar venda', () => {
  assert.deepEqual(marcacao('\n#BOASVINDAS\t47999990001\tEnviada'), { numero: '47999990001', status: 'Enviada' });
  assert.deepEqual(marcacao('segredo\n#BOASVINDAS\t47 99999-0001\tNão mandar'), { numero: '47999990001', status: 'Não mandar' });
  assert.equal(marcacao('\n12\t1\tPerfume Feminino\t60\t47999990001\tPago\t2026-12-12\tMaria'), null);
  // doPost trata a marcação ANTES de apagar e regravar a aba Vendas (senão a lista de vendas sumiria).
  const doPost = codigo.split('function doPost(')[1].split('\n}\n')[0];
  assert.ok(doPost.indexOf('lerMarcacaoBoasVindas') > -1 && doPost.indexOf('lerMarcacaoBoasVindas') < doPost.indexOf('clearContents'));
});

test('boas-vindas: liga/desliga na aba Config (B3), começa ATIVO; na 1ª vez quem já está na planilha fica "Já era cliente"', () => {
  assert.match(codigo, /getRange\('B3'\)/);
  assert.match(codigo, /Já era cliente/);
  assert.match(codigo, /'Mensagens'/);
});

test('boas-vindas no Excel: janelinha Sim/Não/Cancelar, abre o link e avisa o Google', () => {
  assert.match(excel, /"BOASVINDAS"/);
  assert.match(excel, /vbYesNoCancel/);
  assert.match(excel, /FollowHyperlink/);
  assert.match(excel, /#BOASVINDAS/);
  // Não pode atrapalhar o que já existia: continua salvando e mandando as vendas do mesmo jeito.
  assert.match(excel, /Private Sub Workbook_AfterSave\(ByVal Success As Boolean\)\s+If Success Then EnviarFidelidade/);
  assert.match(excel, /Left\(http\.responseText, 2\) = "OK"/);
});

test('boas-vindas: sem emoji (o Excel estraga: o 💛 chegou como "�" no WhatsApp, 12/12 10h44)', () => {
  const t = mensagem('Jefferson');
  assert.match(t, /^Oi, Jefferson! Obrigado pela compra na Artesanal Blumenau!\n/);
  assert.ok(![...t].some(ch => ch.codePointAt(0)! > 0xffff), 'nenhum emoji');
});


// Coluna "Fidelidade" no Excel (pedido do Luciano, 13/12): quem recebeu a boas-vindas ("Enviada") fica com "Sim"
// em TODAS as linhas do mesmo número, inclusive nas compras lançadas depois. Em branco = não foi.
const enviadas = (r: Record<string, string>) => (ctx.respostaEnviadas as (r: Record<string, string>) => string)(r);

test('coluna Fidelidade: o Google devolve ao Excel os números que receberam a mensagem (só "Enviada")', () => {
  assert.equal(enviadas({ '47999990001': 'Enviada', '47999990002': 'Não mandar', '47999990003': 'Já era cliente', '47999990004': 'Enviada' }),
    'ENVIADA\t47999990001\nENVIADA\t47999990004');
  assert.equal(enviadas({}), '');
  // doPost manda essa lista junto com a resposta normal (que continua começando com "OK").
  const doPost = codigo.split('function doPost(')[1].split('\n}\n')[0];
  assert.match(doPost, /respostaEnviadas\(/);
  assert.match(doPost, /createTextOutput\('OK ' \+ envio\.linhas\.length \+ ' vendas'/);
});

test('coluna Fidelidade no Excel: acha a coluna pelo título, escreve "Sim" em todas as linhas do número, sem apagar nada', () => {
  assert.match(excel, /"ENVIADA"/);
  assert.match(excel, /"fidelidade"/i);
  assert.match(excel, /= "Sim"/);
  // Só escreve onde está em branco (nunca apaga nem troca o que o Luciano escreveu).
  assert.match(excel, /If Limpo\(ws\.Cells\(r, colFid\)\.Value\) = "" Then/);
  // Sem a coluna "Fidelidade" na linha 1, não escreve em lugar nenhum.
  assert.match(excel, /If colFid = 0 Then Exit Sub/);
  // Quem clicou Sim agora também entra (sem esperar o próximo salvamento).
  assert.match(excel, /enviados\(c\(1\)\) = True/);
  // O número do Excel é lido do mesmo jeito que o Google lê (com ou sem 55, com ou sem o 9).
  assert.match(excel, /Private Function NumeroWhatsapp\(/);
});

// Pedido do Luciano (13/12): sem nome de verdade na coluna Comprador (vazio ou o número no lugar), a mensagem
// sai "Oi! Obrigado..." — nunca "Oi, 47!".
test('boas-vindas: Comprador com número, vazio ou símbolo → "Oi!" (sem pegar o número como nome)', () => {
  for (const nome of ['47 99999-1234', '4799321202', '', '-', '?']) assert.match(mensagem(nome), /^Oi! Obrigado pela compra/, nome);
  assert.match(mensagem('maria souza - 47 99999-1234'), /^Oi, Maria! Obrigado/);
});

// Pedido do Luciano (13/12): número sempre no mesmo padrão "(47) 99932-1202", digitado de qualquer jeito.
const padrao = ctx.numeroPadrao as (v: unknown) => string;
test('número padrão: qualquer jeito de digitar vira "(47) 99932-1202" (com o 9, espaço e traço)', () => {
  for (const v of ['4799321202', '47 9932 1202', '47 99932 1202', '(47) 99932-1202', '+55 47 99932-1202', '5547999321202', '47999321202'])
    assert.equal(padrao(v), '(47) 99932-1202', v);
  assert.equal(padrao('47 3333 4444'), '(47) 3333-4444', 'telefone fixo fica com 8 números');
  assert.equal(padrao('99932-1202'), '', 'sem DDD: não inventa');
  assert.equal(padrao(''), '');
});

test('número padrão: a aba Vendas do Google guarda o número no padrão (o incompleto fica como veio)', () => {
  const doPost = codigo.split('function doPost(')[1].split('\n}\n')[0];
  assert.match(doPost, /"'" \+ \(numeroPadrao\(l\.whatsapp\) \|\| l\.whatsapp\)/);
});

test('número padrão no Excel: ao salvar, corrige a coluna AB para o padrão (só número válido; o resto fica)', () => {
  assert.match(excel, /Private Sub Workbook_BeforeSave\(ByVal SaveAsUI As Boolean, Cancel As Boolean\)\s+PadronizarWhatsapp/);
  assert.match(excel, /Private Function NumeroPadrao\(/);
  assert.match(excel, /"\(" & Left\(n, 2\) & "\) " & Mid\(n, 3, Len\(n\) - 6\) & "-" & Right\(n, 4\)/);
  // Só troca quando o número é válido e está diferente; grava como texto (apóstrofo) para o Excel não virar conta.
  assert.match(excel, /If p <> "" And Limpo\(ws\.Cells\(r, "AB"\)\.Value\) <> p Then ws\.Cells\(r, "AB"\)\.Value = "'" & p/);
});
