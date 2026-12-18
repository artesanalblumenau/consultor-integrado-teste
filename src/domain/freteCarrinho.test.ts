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

// Resumo claro (Luciano 18/12 08h54: "R$ 242 parece que já conta o frete, está confuso"):
// Perfumes · Frete estimado (prévia) em negrito e grifado · Total estimado; o topo diz "sem frete".
const fonteResumo = html.match(/window\.abResumoFreteCarrinho=function\(r\)\{[\s\S]*?\n      \};/)?.[0] ?? '';
function resumo(r: Record<string, unknown>): string {
  const janela: Record<string, any> = {};
  vm.runInNewContext(fonteResumo, { window: janela, money: (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',') });
  return janela.abResumoFreteCarrinho(r);
}

test('carrinho: resumo mostra Perfumes, Frete estimado (prévia) em negrito e grifado e Total estimado = perfumes + frete', () => {
  assert.ok(fonteResumo, 'função abResumoFreteCarrinho não encontrada');
  const t = resumo({ produtos: 242, frete: 17.9 });
  assert.match(t, /Perfumes<\/span><span>R\$ 242,00/);
  assert.match(t, /<strong class="ab-cf-grifo">Frete estimado \(prévia\)<\/strong>/);
  assert.match(t, /<strong class="ab-cf-grifo">R\$ 17,90<\/strong>/);
  assert.match(t, /Total estimado<\/strong><strong[^>]*>R\$ 259,90/);
  assert.match(t, /pode mudar um pouco/);
});

test('carrinho: antes de escolher o frete, o resumo pede para escolher e não mostra total com frete', () => {
  const t = resumo({ produtos: 242, frete: null });
  assert.match(t, /Perfumes<\/span><span>R\$ 242,00/);
  assert.match(t, /escolha uma opção de frete acima/);
  assert.doesNotMatch(t, /R\$ 259/);
  assert.match(t, /Total estimado/);
});

test('carrinho: com o frete ligado e Correios escolhido, o topo diz "Total dos perfumes (sem frete)"; desligado continua "Total dos produtos"', () => {
  assert.match(html, /<span id="abCartTotalLabel" class="text-stone-300">Total dos produtos<\/span>/);
  assert.match(html, /'Total dos perfumes \(sem frete\)'/);
});

test('carrinho: no link de teste, o erro mostra também o "Motivo (só no teste)" (antes ficava no quadro da página Entrega)', () => {
  assert.match(html, /window\.abFreteTeste===true&&r\.b&&r\.b\.motivo/);
  assert.match(html, /Motivo \(só no teste\): /);
});

test('carrinho: manda o valor dos perfumes para o seguro automático (Luciano 18/12)', () => {
  assert.match(html, /'&f100='\+q\.f100\+'&valor='\+valorSeguro\.toFixed\(2\)/);
  assert.match(html, /const valorSeguro=cart\.reduce\(\(s,i\)=>s\+i\.price\*i\.qty,0\);/);
});

test('carrinho prazo (Luciano 18/12, opção A): com faixa mostra "4 a 7 dias úteis"; sem faixa continua "até N"', () => {
  const opcoes = [
    { transportadora: 'Correios', servico: 'PAC', preco: 25.61, prazo: 7, prazoMin: 4 },
    { transportadora: 'Correios', servico: 'SEDEX', preco: 28.52, prazo: 3, prazoMin: 1 },
    { transportadora: 'Loggi', servico: 'Express', preco: 19.65, prazo: 6 },
  ];
  const t = texto({ envio: 'Correios/transportadora (calcular frete)', aberto: true, opcoes, escolhido: null });
  assert.match(t, /Prazo estimado: 4 a 7 dias úteis/);
  assert.match(t, /Prazo estimado: 1 a 3 dias úteis/);
  assert.match(t, /Prazo estimado: até 6 dias úteis/);
});
