// Texto da mensagem de boas-vindas à vista, na aba "Texto da mensagem" (Luciano 25/12/2026: "quero visualizar ele"; por enquanto fica igual).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const codigo = fs.readFileSync(new URL('../fidelidade/fidelidade-google.gs', import.meta.url), 'utf8');
const LINK = 'https://catalogo.artesanalblumenau.workers.dev/#informacoes-fidelidade';
// O texto como era antes de ir para a planilha, letra por letra.
const ANTES = (oi: string) => `${oi} Obrigado pela compra na Artesanal Blumenau!\n\nVocê já está participando do nosso programa de fidelidade: a cada 10 perfumes de 60 ou 100 ml comprados em um ano, você ganha um perfume de 60 ml de presente.\n\nPara ver quantos já tem, é só entrar aqui e digitar o seu WhatsApp:\n${LINK}`;

function abrir(abas: Record<string, Record<string, any>> = {}) {
  const mexeu: string[] = [];
  const folha = (nome: string): any => ({
    nome,
    getRange: (c: string) => {
      const f: any = new Proxy({}, { get: (_t, k) => k === 'getDisplayValue' || k === 'getValue' ? () => abas[nome][c] ?? ''
        : k === 'setValue' || k === 'setFormula' ? (v: any) => { abas[nome][c] = v; mexeu.push(nome + '!' + c); return f; } : () => f });
      return f;
    },
    setColumnWidth() {},
  });
  let ativa = 'Saldos';
  const planilha: any = {
    getSheetByName: (n: string) => (abas[n] ? folha(n) : null), getSheets: () => Object.keys(abas),
    insertSheet: (n: string) => { abas[n] = {}; ativa = n; return folha(n); },
    getActiveSheet: () => folha(ativa), setActiveSheet: (a: any) => { ativa = a.nome; },
  };
  const menus: string[] = [];
  const menu: any = { createMenu: (t: string) => { menus.push(t); return menu; }, addItem: (t: string, f: string) => { menus.push(t, f); return menu; }, addToUi() {} };
  const ctx: any = { SpreadsheetApp: { getActiveSpreadsheet: () => planilha, getUi: () => menu } };
  vm.createContext(ctx); vm.runInContext(codigo, ctx);
  return { ctx, abas, mexeu, menus, planilha, ativa: () => ativa };
}

test('texto da planilha: sem mudar nada, o cliente recebe exatamente o de antes', () => {
  const g = abrir({ Saldos: {} });
  g.ctx.onOpen();
  const texto = g.ctx.textoDaPlanilha_(g.planilha);
  assert.equal(g.ctx.mensagemBoasVindas('maria souza', texto), ANTES('Oi, Maria!'));
  assert.equal(g.ctx.mensagemBoasVindas('', texto), ANTES('Oi!'));
  assert.equal(g.ctx.mensagemBoasVindas('47 99999', texto), ANTES('Oi!'));
  assert.equal(g.ctx.mensagemBoasVindas('maria'), ANTES('Oi, Maria!'), 'sem a aba, igual');
});

test('texto da planilha: a aba nasce no fim, com texto, prévia e aviso, sem tirar ele da aba que estava olhando', () => {
  const g = abrir({ Saldos: {} });
  g.ctx.onOpen();
  assert.deepEqual(Object.keys(g.abas), ['Saldos', 'Texto da mensagem']);
  const a = g.abas['Texto da mensagem'];
  assert.match(a.B3, /^Oi, NOME![^]*LINK$/);
  assert.match(a.B4, /SUBSTITUTE\(B3;"NOME";"Maria"\)/);
  assert.match(a.B5, /falta a palavra LINK/);
  assert.equal(a.B7, a.B3);
  assert.equal(g.ativa(), 'Saldos');
  assert.deepEqual(g.menus, ['Fidelidade AB', 'Ver os textos das mensagens', 'verTextoDaMensagem']);
  g.ctx.verTextoDaMensagem();
  assert.equal(g.ativa(), 'Texto da mensagem');
});

test('texto da planilha: o texto que o Luciano escreveu nunca é trocado e é o que vai no link', () => {
  const g = abrir({ Saldos: {}, 'Texto da mensagem': { B3: 'Olá NOME, tudo bem? Veja: LINK', A9: 'Mensagem para quem completou 10 perfumes', B11: 'Meu outro texto' } });
  g.ctx.onOpen(); g.ctx.verTextoDaMensagem();
  assert.deepEqual(g.mexeu, []);
  const linha = g.ctx.respostaBoasVindas([{ numero: '47999991234', nome: 'João Silva' }], g.ctx.textoDaPlanilha_(g.planilha));
  assert.equal(decodeURIComponent(linha.split('?text=')[1]), `Olá João, tudo bem? Veja: ${LINK}`);
  assert.equal(linha.split('\n').length, 1, 'quebra de linha no texto não quebra a resposta ao Excel');
});

test('texto da planilha: vazio, comprido demais ou erro na planilha → o texto de sempre; emoji sai', () => {
  const g = abrir();
  for (const t of ['', '   ', null, 'x'.repeat(901)]) assert.equal(g.ctx.mensagemBoasVindas('Maria', t), ANTES('Oi, Maria!'));
  assert.equal(g.ctx.mensagemBoasVindas('Maria', 'Oi, NOME! 💛✨ LINK'), `Oi, Maria!  ${LINK}`);
  assert.equal(g.ctx.textoDaPlanilha_({ getSheetByName() { throw new Error('x'); } }), '');
  const doPost = codigo.split('function doPost(')[1].split('\n}\n')[0];
  assert.match(doPost, /try \{ prepararTexto_\(planilha\); \} catch/);
  assert.match(doPost, /respostaBoasVindas\(clientesNovos_\(planilha, envio\.linhas\), textoDaPlanilha_\(planilha\)\)/);
});

test('texto da planilha: o maior texto aceito ainda cabe no link que o Excel abre (2.048 letras) quando é texto comum', () => {
  const g = abrir(), t = ('Oi, NOME! ' + 'Você ganha perfumes de presente na nossa loja. '.repeat(18)).slice(0, 895) + ' LINK';
  assert.ok(t.length <= 900);
  assert.ok(g.ctx.linkWhatsapp('47999991234', g.ctx.mensagemBoasVindas('Maria', t)).length < 2048);
});
