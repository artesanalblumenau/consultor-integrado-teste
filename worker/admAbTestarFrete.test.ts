import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { motivoDaFalha } from './frete.ts';

// Luciano 27/12: "uma rotina de teste para mim sempre dar uma verificada para ver se está calculando... e se aparecer algum problema, me dê o motivo".
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const gs = ler('administrativo/adm-ab.gs');
const BOA = { titulo: 'Artesanal Blumenau', rodapePC: 'x', statusFrete: 'ativo', freteServicos: 'PAC, SEDEX, Package Centralizado, Loggi Express, J&T Standard', fretePesos: { 60: '0,15', 100: '0,25', caixa: '0,47' } };
const op = (transportadora: string, servico: string, preco: number) => ({ transportadora, servico, preco, prazo: 3 });
const CINCO = [op('Loggi', 'Express', 18.45), op('Jadlog', 'Package Centralizado', 19.14), op('J&T', 'Standard', 20.26), op('Correios', 'PAC', 25.78), op('Correios', 'SEDEX', 29.72)];
type R = [number, unknown] | Error;
const indisponivel = (motivo: string): R => [503, { code: 'FRETE_INDISPONIVEL', error: 'Consulte o frete pelo WhatsApp.', motivo }];

function rodar(o: { planilha?: R | R[]; status?: R | R[]; frete?: R | ((u: string, n: number) => R); demora?: number } = {}) {
  let agora = 1e12, linhas: string[][] = [], n = 0; const avisos: string[] = [], pedidos: string[] = [], historico: string[][] = [];
  const fila = (x: R | R[] | undefined, padrao: R) => { const l = Array.isArray(x) && Array.isArray(x[0]) || (Array.isArray(x) && x[0] instanceof Error) ? (x as R[]) : [(x ?? padrao) as R]; return () => (l.length > 1 ? l.shift()! : l[0]); };
  const planilha = fila(o.planilha, [200, BOA]), status = fila(o.status, [200, { ativo: true, frascos: [1, 2, 3, 4] }]);
  const faixa = (l: number): any => { const f: any = new Proxy({}, { get: (_t, k) => (...a: any[]) => { if (k === 'setValues' && l === 2) linhas = a[0]; return f; } }); return f; };
  const aba: any = { getRange: faixa, clear() {}, getMaxColumns: () => 26, setFrozenRows() {}, getName: () => 'Teste do frete', setColumnWidth() {} };
  class D extends Date { static now() { return agora; } }
  const ctx: any = {
    Date: D, Utilities: { sleep: (ms: number) => { agora += ms; }, formatDate: () => 'hoje' },
    SpreadsheetApp: { getActive: () => ({ toast() {}, getSheetByName: () => aba, setActiveSheet() {} }), getUi: () => ({ alert: (t: string) => avisos.push(t) }) },
    UrlFetchApp: { fetch: (u: string) => {
      pedidos.push(u); let r: R;
      if (u.includes('script.google')) { agora += o.demora ?? 2000; r = planilha(); } else if (u.includes('/status')) r = status(); else r = typeof o.frete === 'function' ? o.frete(u, n++) : o.frete ?? [200, { opcoes: CINCO, estimado: true }];
      if (r instanceof Error) throw r;
      return { getResponseCode: () => (r as [number, unknown])[0], getContentText: () => (typeof (r as any)[1] === 'string' ? (r as any)[1] : JSON.stringify((r as any)[1])) };
    } },
  };
  vm.createContext(ctx); vm.runInContext(gs + '\nhistorico_ = function (a, b, c) { __h.push([a, b, c]); };', Object.assign(ctx, { __h: historico })); ctx.testarFrete();
  return { linhas, aviso: avisos[0], pedidos, historico, ctx, texto: linhas.map((l) => l.join(' | ')).join('\n') };
}

test('menu 17: tudo certo → 9 linhas "Certo", com os preços, e o resumo "está funcionando"', () => {
  assert.match(gs, /addItem\('17\. Testar o frete', 'testarFrete'\)/);
  const r = rodar();
  assert.equal(r.linhas.length, 9); assert.ok(r.linhas.every((l) => l[1] === '✅ Certo'), r.texto);
  assert.match(r.aviso, /^✅ O frete está funcionando/); assert.match(r.texto, /J&T Standard R\$ 20,26/); assert.match(r.texto, /até 4 frasco/);
  assert.equal(r.historico[0][1], 'OK');
  assert.equal(r.pedidos.filter((u) => /\/api\/frete\?/.test(u)).length, 4, 'cabe no limite de 10 consultas');
});

test('menu 17: usa o mesmo endereço da planilha que o site usa e só lê', () => {
  const url = gs.match(/const MENSAGENS_URL = '([^']+)'/)![1];
  assert.ok(ler('wrangler.jsonc').includes(url));
  const meu = gs.slice(gs.indexOf('// ---------------------------------------------------------------- 17.'), gs.indexOf('// ---------------------------------------------------------------- 15.'));
  assert.doesNotMatch(meu, /gh_\(|openById|method:/);
});

test('menu 17: cada motivo que o site manda de verdade vira explicação e o que fazer', () => {
  const casos: [string, RegExp, RegExp][] = [
    [motivoDaFalha(new Error('Melhor Envio respondeu 401')), /recusou a chave: ela venceu/, /chave nova.*nunca mande a chave/],
    [motivoDaFalha(new Error('Melhor Envio respondeu 403')), /sem permissão de cotação/, /permissões/],
    [motivoDaFalha(new Error('Melhor Envio respondeu 422')), /não aceitou os dados do pacote/, /medidas e os pesos/],
    [motivoDaFalha(new Error('Melhor Envio respondeu 500')), /Melhor Envio está com problema agora/, /Não é a sua planilha/],
    [motivoDaFalha(new Error('The operation timed out: timeout')), /demorou mais de 8 segundos/, /Não é a sua planilha/],
    [motivoDaFalha(new Error('fetch failed')), /falha de conexão/, /Não é a sua planilha/],
    ['a planilha MENSAGENS DO SITE não respondeu', /não conseguiu ler a planilha/, /Google está lento/],
    ['chave não encontrada na Cloudflare (nome MELHOR_ENVIO_TOKEN_SANDBOX)', /não está na Cloudflare/, /passo a passo/],
  ];
  for (const t of casos.slice(6)) assert.ok(ler('worker/frete.ts').includes(t[0]), t[0]);
  for (const [motivo, diz, fazer] of casos) {
    const r = rodar({ frete: indisponivel(motivo) }), l = r.linhas.find((x) => /Brusque/.test(x[0]))!;
    assert.equal(l[1], '❌ Problema'); assert.match(l[2], diz); assert.match(l[3], fazer); assert.match(r.aviso, /^❌/);
  }
});

test('menu 17: o defeito de 27/12 (site lendo a aba errada) e o desligado de propósito são ditos de jeito diferente', () => {
  const errada = rodar({ planilha: [200, { titulo: '', rodapePC: '', rodapeCelular: '', statusFrete: 'desativado', fretePesos: BOA.fretePesos }], status: [200, { ativo: false, frascos: [1, 2] }] });
  assert.match(errada.texto, /❌ Problema \| Respondeu, mas sem os dados da aba Página1/);
  const desligado = rodar({ planilha: [200, { ...BOA, statusFrete: 'desativado' }], status: [200, { ativo: false, frascos: [1, 2, 3, 4] }] });
  assert.doesNotMatch(desligado.texto, /❌/); assert.match(desligado.aviso, /^⚠️/); assert.match(desligado.texto, /DESATIVADO: o cliente não vê/);
  assert.match(rodar({ status: [200, { ativo: false, frascos: [1, 2] }] }).texto, /❌ Problema \| A planilha está em ATIVO, mas o site diz/);
});

test('menu 17: falha passageira não vira problema; Google lento, transportadora sumida e limite viram "Atenção"', () => {
  assert.match(rodar({ planilha: [new Error('x'), [200, BOA]] as R[], status: [[200, { ativo: false, frascos: [1, 2], tentarDeNovo: true }], [200, { ativo: true, frascos: [1, 2, 3, 4] }]] as R[], frete: (_u, n) => (n === 0 ? indisponivel('falha de conexão com o Melhor Envio') : [200, { opcoes: CINCO }]) }).aviso, /^✅/);
  assert.match(rodar({ demora: 12000 }).texto, /⚠️ Atenção \| Respondeu, mas demorou 12,0 s/);
  assert.match(rodar({ frete: [200, { opcoes: CINCO.slice(0, 4) }] }).texto, /Transportadoras \| ⚠️ Atenção \| Não apareceu em nenhum dos exemplos: SEDEX\./);
  const limite = rodar({ frete: [429, { code: 'MUITAS_CONSULTAS' }] }); assert.doesNotMatch(limite.texto, /❌/); assert.match(limite.texto, /Espere 10 minutos/);
  const so = rodar({ frete: (u) => (/88350001/.test(u) ? [200, { opcoes: CINCO.slice(1) }] : [200, { opcoes: CINCO }]) }); assert.match(so.aviso, /^✅/); assert.match(so.texto, /Não veio: Loggi Express \(pode não atender/);
});

test('menu 17: planilha ou site fora do ar, peso vazio e quantidade sem caixa', () => {
  assert.match(rodar({ planilha: new Error('fora') }).texto, /Não respondeu em 3 tentativas/);
  assert.match(rodar({ status: new Error('Address unavailable'), frete: new Error('Address unavailable') }).texto, /O site não respondeu \(Address unavailable\).*menu 5/);
  assert.match(rodar({ planilha: [200, { ...BOA, fretePesos: { 60: '0,15', 100: '', caixa: '0,47' } }] }).texto, /⚠️ Atenção \| Vazio ou errado: Frete peso 100 ml/);
  const r = rodar({ status: [200, { ativo: true, frascos: [1, 2] }] }); assert.match(r.texto, /Com 4 frascos o site manda para o WhatsApp/); assert.equal(r.pedidos.filter((u) => /\/api\/frete\?/.test(u)).length, 3);
});

test('menu 17: transportadora A MAIS é problema, com o nome dela; e cada pedido diz quantas vieram (Luciano 27/12: "são 5, se vier mais já vai ser errado")', () => {
  assert.match(rodar().texto, /Vieram 5 das 5 que você escolheu: Loggi Express/); assert.match(rodar().texto, /Todas as 5 que você escolheu apareceram, e nenhuma a mais/);
  const r = rodar({ frete: (_u, n) => [200, { opcoes: n === 1 ? [...CINCO, op('Loggi', 'Coleta', 40)] : CINCO }] });
  assert.match(r.aviso, /^❌/); assert.match(r.texto, /Brusque[^\n]*❌ Problema \| Vieram 5 das 5 que você escolheu e MAIS 1/);
  assert.match(r.texto, /Transportadoras a mais \| ❌ Problema \| [^\n]*Loggi Coleta\./); assert.doesNotMatch(r.texto, /nenhuma a mais/);
  // ele mudou a lista na planilha para 2: as outras 3 passam a ser "a mais"
  assert.match(rodar({ planilha: [200, { ...BOA, freteServicos: 'PAC, SEDEX' }] }).texto, /Vieram 2 das 2 que você escolheu e MAIS 3/);
  assert.match(rodar({ frete: [200, { opcoes: CINCO.slice(0, 4) }] }).texto, /Vieram 4 das 5/);
});

test('menu 17: os 4 exemplos são de cidades diferentes, de Santa Catarina, para onde ele manda (Luciano 27/12)', () => {
  const ceps = rodar().pedidos.map((u) => u.match(/cep=(\d{8})/)?.[1]).filter(Boolean) as string[];
  assert.equal(new Set(ceps).size, 4); assert.ok(ceps.every((c) => /^8[89]/.test(c)), ceps.join());
});
