// Frete no CARRINHO (Luciano, 18/12/2026): na "Forma de envio/retirada" do carrinho —
//   Correios/transportadora → botão "Calcular frete" → CEP → opções; a escolhida vai na mensagem do WhatsApp;
//   Motoboy → aviso de que a taxa é combinada pelo WhatsApp; Retirada → sem frete.
// Sempre avisando que o valor é uma PRÉVIA. O site conta sozinho os frascos de 60 e de 100 ml.
// Só aparece com o Frete ligado (planilha ATIVO ou ?frete=teste); desligado, o carrinho fica igual a antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const fonteFrascos = html.match(/function textoFrascos\(q\)\{[^\n]*\}/)?.[0] ?? '';
const fonte = html.match(/window\.abTextoFreteCarrinho=function\(estado\)\{[\s\S]*?\n      \};/)?.[0] ?? '';

function texto(estado: Record<string, unknown>): string {
  const janela: Record<string, any> = {};
  const ctx = {
    window: janela,
    escapeHtml: (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    money: (n: number) => 'R$ ' + n.toFixed(2).replace('.', ','),
    ehTransportadora: (v: unknown) => String(v || '').indexOf('Correios') === 0,
  };
  vm.runInNewContext(fonteFrascos + '\n' + fonte, ctx);
  return janela.abTextoFreteCarrinho({ q: { f60: 2, f100: 1, total: 3 }, max: 10, aberto: false, cep: '', erro: '', opcoes: null, escolhido: null, calculando: false, ...estado });
}

test('carrinho: a área do frete existe e só aparece com o Frete ligado (desligado = carrinho igual a antes)', () => {
  assert.ok(fonte, 'função abTextoFreteCarrinho não encontrada');
  assert.ok(fonteFrascos, 'função textoFrascos não encontrada');
  assert.match(html, /<div id="abCartFrete" hidden><\/div>/);
  assert.match(html, /const freteLigado=\(\)=>window\.abFreteLigado===true;/);
  assert.match(html, /if\(!freteLigado\(\)\|\|!envioNode\.value\|\|!cart\.length\)\{ freteNode\.hidden=true;/);
  assert.match(html, /<option value="Correios\/transportadora \(consultar taxa\)">/, 'opção original continua com o frete desligado');
});

test('carrinho: Correios/transportadora → botão "Calcular frete" e aviso de prévia', () => {
  const t = texto({ envio: 'Correios/transportadora (calcular frete)' });
  assert.match(t, /data-cf-abrir/);
  assert.match(t, /Calcular frete/);
  assert.match(t, /prévia e pode mudar um pouco/);
});

test('carrinho: aberto → mostra os frascos contados (60 e 100), campo do CEP e, depois, as opções para escolher, com prévia', () => {
  const aberto = texto({ envio: 'Correios/transportadora (calcular frete)', aberto: true });
  assert.match(aberto, /3 frascos \(2 de 60 ml \+ 1 de 100 ml\)/);
  assert.match(aberto, /id="abCartCep"/);
  const opcoes = [{ transportadora: 'Correios', servico: 'PAC', preco: 21.4, prazo: 6 }, { transportadora: 'J&T Express', servico: '', preco: 19.9, prazo: 1 }];
  const t = texto({ envio: 'Correios/transportadora (calcular frete)', aberto: true, opcoes, escolhido: 0 });
  assert.match(t, /Correios · PAC/);
  assert.match(t, /R\$ 21,40/);
  assert.match(t, /até 6 dias úteis/);
  assert.match(t, /até 1 dia útil/);
  assert.match(t, /J&amp;T Express/);
  assert.match(t, /ab-cf-opcao ab-cf-on" data-cf-opcao="0"/);
  assert.match(t, /prévia e pode mudar um pouco/);
});

test('carrinho: Motoboy → taxa combinada pelo WhatsApp; Retirada → sem frete; nada escolhido → nada', () => {
  assert.match(texto({ envio: 'Motoboy (consultar taxa)' }), /taxa do motoboy .* combinada pelo WhatsApp/);
  assert.match(texto({ envio: 'Retirada no local (com agendamento)' }), /Retirada sem frete/);
  assert.equal(texto({ envio: '' }), '');
});

test('carrinho: mais frascos que a planilha tem linha → "combinado pelo WhatsApp", sem botão de calcular', () => {
  const t = texto({ envio: 'Correios/transportadora (calcular frete)', q: { f60: 8, f100: 4, total: 12 }, max: 10 });
  assert.match(t, /Para mais de 10 frascos, o frete é combinado pelo WhatsApp/);
  assert.doesNotMatch(t, /data-cf-abrir/);
});

test('carrinho: cálculo manda os frascos de 60 e de 100 ao servidor; o frete escolhido vai na mensagem do WhatsApp como prévia', () => {
  assert.match(html, /fetch\('\/api\/frete\?cep='\+cep\+'&f60='\+q\.f60\+'&f100='\+q\.f100/);
  assert.match(html, /'Frete escolhido: '\+o\.transportadora/);
  assert.match(html, /\(valor estimado, prévia\)/);
  assert.match(html, /`Envio\/retirada: \$\{deliveryNode\.value\}`,\n\s*\.\.\.linhasFreteMensagem\(\),/);
  assert.match(html, /window\.abFreteFrascos=frascos\.slice\(\);/);
});
