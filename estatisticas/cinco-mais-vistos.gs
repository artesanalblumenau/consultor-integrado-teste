// ARTESANAL BLUMENAU
// TOP 5 + VISITAS + CATEGORIAS + DISPOSITIVOS + CARRINHOS

const ABA = 'cliques';
const ABA_VISITAS = 'VISITAS';
const ABA_RESUMO = 'RESUMO';
const ABA_CARRINHOS = 'CARRINHOS';
const DIAS_RANKING = 7;
const DIAS_GUARDAR = 30;
const FORMATO_DATA = 'dd/MM/yyyy HH:mm:ss';

// CHAVE DO CONSULTOR (14/12/2026)
// Aba CHAVE, célula B1: ATIVADO = o consultor conta; DESATIVADO = não conta.
// O catálogo oficial não manda "origem" e conta sempre, como antes.
const ABA_CHAVE = 'CHAVE';

function doGet(e) {
  const p = (e && e.parameter) || {};

  // Visita, carrinho e clique vindos do consultor só contam com a chave ATIVADO.
  if (p.origem === 'consultor' &&
      (p.acao === 'clique' || p.acao === 'evento' || p.acao === 'carrinho') &&
      !consultorAtivo_()) {
    return json_({ ok: true, contado: false });
  }

  if (p.acao === 'clique') return registrar_(p.codigo, p.nome);
  if (p.acao === 'top') return top_(parseInt(p.n, 10) || 5);

  if (p.acao === 'evento') {
    return registrarEvento_(p.tipo, p.categoria, p.dispositivo);
  }

  if (p.acao === 'carrinho') {
    return registrarCarrinho_(p.dados);
  }

  return json_({ ok: true });
}

// Lê a chave. Vazia, aba faltando ou erro = desligado (não suja os números).
function consultorAtivo_() {
  try {
    const a = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_CHAVE);
    if (!a) return false;
    const valor = a.getRange('B1').getValue();
    if (valor === true) return true;
    return String(valor || '').trim().toUpperCase() === 'ATIVADO';
  } catch (erro) {
    return false;
  }
}

// RODAR UMA VEZ (menu Executar): cria a aba CHAVE e o menu ATIVADO / DESATIVADO na B1.
// Pode rodar de novo sem medo: não muda o que já está escolhido.
function configurarChave() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(ABA_CHAVE);

  if (!a) {
    a = ss.insertSheet(ABA_CHAVE);
  }

  a.getRange('A1').setValue('Contar o consultor').setFontWeight('bold');

  const atual = String(a.getRange('B1').getValue() || '').trim().toUpperCase();
  a.getRange('B1').setValue(atual === 'ATIVADO' ? 'ATIVADO' : 'DESATIVADO');

  const regra = SpreadsheetApp.newDataValidation()
    .requireValueInList(['ATIVADO', 'DESATIVADO'])
    .setAllowInvalid(false)
    .build();
  a.getRange('B1').setDataValidation(regra);

  a.autoResizeColumn(1);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function aba_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(ABA);

  if (!a) {
    a = ss.insertSheet(ABA);
    a.appendRow(['data', 'codigo', 'nome']);
  }

  a.getRange('A:A').setNumberFormat(FORMATO_DATA);
  return a;
}

function registrar_(codigo, nome) {
  codigo = String(codigo || '').trim().toUpperCase();
  nome = String(nome || '').trim().slice(0, 150);

  if (!/^[A-Z0-9_-]{2,20}$/.test(codigo)) {
    return json_({ ok: false });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const a = aba_();

    a.insertRowAfter(1);
    a.getRange(2, 1, 1, 3).setValues([
      [new Date(), codigo, nome]
    ]);

    a.getRange('A:A').setNumberFormat(FORMATO_DATA);
    limparCliquesAntigos_(a);

  } finally {
    lock.releaseLock();
  }

  return json_({ ok: true });
}

function limparCliquesAntigos_(a) {
  const ult = a.getLastRow();

  if (ult <= 5000) return;

  const corte = Date.now() - DIAS_GUARDAR * 86400000;
  const datas = a.getRange(2, 1, ult - 1, 1).getValues();

  for (let i = datas.length - 1; i >= 0; i--) {
    const data = converterData_(datas[i][0]);

    if (data && data.getTime() < corte) {
      a.deleteRow(i + 2);
    }
  }
}

function visitasAba_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(ABA_VISITAS);

  if (!a) {
    a = ss.insertSheet(ABA_VISITAS);
  }

  a.getRange(1, 1, 1, 4).setValues([
    ['data', 'tipo', 'categoria', 'dispositivo']
  ]);

  a.getRange('E:E').clearContent();
  a.getRange('A:A').setNumberFormat(FORMATO_DATA);
  a.setFrozenRows(1);

  return a;
}

function resumoAba_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(ABA_RESUMO);

  if (!a) {
    a = ss.insertSheet(ABA_RESUMO);
  }

  a.getRange('A1').setValue('RESUMO DE ACESSOS - ARTESANAL BLUMENAU');
  a.getRange('A2').setValue('Data inicial');
  a.getRange('C2').setValue('Data final');

  if (!a.getRange('B2').getValue()) {
    const inicio = new Date();
    inicio.setDate(inicio.getDate() - 29);
    a.getRange('B2').setValue(inicio);
  }

  if (!a.getRange('D2').getValue()) {
    a.getRange('D2').setValue(new Date());
  }

  a.getRange('A4:B4').setValues([
    ['INDICADOR', 'QUANTIDADE']
  ]);

  a.getRange('A5:A12').setValues([
    ['Visitas ao site'],
    ['Visitas pelo PC'],
    ['Visitas pelo Mobile'],
    ['Acessos ao Feminino'],
    ['Acessos ao Masculino'],
    ['Acessos ao Unissex'],
    ['Acessos aos Perfumes Árabes'],
    ['Carrinhos montados']
  ]);

  a.getRange('B5:B12').setFormulas([
    ['=COUNTIFS(VISITAS!B:B;"visita";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"visita";VISITAS!D:D;"PC";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"visita";VISITAS!D:D;"Mobile";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"categoria";VISITAS!C:C;"Feminino";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"categoria";VISITAS!C:C;"Masculino";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"categoria";VISITAS!C:C;"Unissex";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"categoria";VISITAS!C:C;"Perfumes Árabes";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)'],
    ['=COUNTIFS(VISITAS!B:B;"carrinho";VISITAS!A:A;">="&B2;VISITAS!A:A;"<"&D2+1)']
  ]);

  a.getRange('A13:B13').clearContent();

  a.getRange('B2').setNumberFormat('dd/MM/yyyy');
  a.getRange('D2').setNumberFormat('dd/MM/yyyy');
  a.getRange('B5:B12').setNumberFormat('0');
  a.setFrozenRows(4);
  a.autoResizeColumns(1, 4);

  return a;
}

function registrarEvento_(tipo, categoria, dispositivo) {
  tipo = String(tipo || '').trim().toLowerCase();
  categoria = String(categoria || '').trim().toLowerCase();
  dispositivo = String(dispositivo || '').trim().toLowerCase();

  const categorias = {
    feminino: 'Feminino',
    masculino: 'Masculino',
    unissex: 'Unissex',
    'perfumes arabes': 'Perfumes Árabes',
    'perfumes árabes': 'Perfumes Árabes',
    arabes: 'Perfumes Árabes',
    árabes: 'Perfumes Árabes'
  };

  if (tipo === 'visita' || tipo === 'carrinho' || tipo === 'item') {
    categoria = '';
  } else if (tipo === 'categoria' && categorias[categoria]) {
    categoria = categorias[categoria];
  } else {
    return json_({ ok: false, erro: 'Evento inválido' });
  }

  if (['pc', 'desktop', 'computador'].includes(dispositivo)) {
    dispositivo = 'PC';
  } else if (['mobile', 'celular', 'tablet'].includes(dispositivo)) {
    dispositivo = 'Mobile';
  } else {
    dispositivo = 'Não identificado';
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const a = visitasAba_();

    a.insertRowAfter(1);

    a.getRange(2, 1, 1, 4).setValues([[
      new Date(),
      tipo,
      categoria,
      dispositivo
    ]]);

    a.getRange('A:A').setNumberFormat(FORMATO_DATA);
    resumoAba_();

  } finally {
    lock.releaseLock();
  }

  return json_({ ok: true });
}

// REGISTRO DOS CARRINHOS
// UM REGISTRO POR ID, ATUALIZADO NO TOPO DA PLANILHA.

function registrarCarrinho_(dadosTexto) {
  let dados;

  try {
    dados = JSON.parse(String(dadosTexto || ''));
  } catch (e) {
    return json_({ ok: false, erro: 'Dados inválidos' });
  }

  const id = String((dados && dados.id) || '').trim().slice(0, 80);

  if (!/^abcart_[a-z0-9_-]{5,75}$/i.test(id)) {
    return json_({ ok: false, erro: 'ID inválido' });
  }

  if (!Array.isArray(dados.itens) || dados.itens.length > 50) {
    return json_({ ok: false, erro: 'Carrinho inválido' });
  }

  const itens = dados.itens.map(function(item) {
    return {
      codigo: String(item.codigo || '').trim().toUpperCase().slice(0, 20),
      nome: String(item.nome || '').trim().slice(0, 150),
      tamanho: String(item.tamanho || '').trim().slice(0, 20),
      quantidade: Math.max(0, Math.min(999, Number(item.quantidade) || 0)),
      preco: Math.max(0, Number(item.preco) || 0)
    };
  });

  const produtos = itens.map(function(item) {
    return item.codigo + ' - ' + item.nome +
      (item.tamanho ? ' | ' + item.tamanho + ' ml' : '') +
      ' | Qtd: ' + item.quantidade +
      ' | R$ ' + item.preco.toFixed(2).replace('.', ',');
  }).join('\n');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let a = ss.getSheetByName(ABA_CARRINHOS);

    if (!a) {
      a = ss.insertSheet(ABA_CARRINHOS);
    }

    const cabecalho = [
      'DATA E HORA',
      'CARRINHO',
      'PRODUTOS',
      'ID INTERNO'
    ];

    if (a.getLastRow() === 0) {
      a.getRange(1, 1, 1, 4).setValues([cabecalho]);
    } else if (String(a.getRange(1, 4).getValue()) !== 'ID INTERNO') {
      a.clear();
      a.getRange(1, 1, 1, 4).setValues([cabecalho]);
    }

    const ultimaLinha = a.getLastRow();
    const registros = ultimaLinha > 1
      ? a.getRange(2, 1, ultimaLinha - 1, 4).getValues()
      : [];

    let linhaEncontrada = -1;
    let codigoCurto = '';
    let maiorNumero = 0;

    for (let i = 0; i < registros.length; i++) {
      const idExistente = String(registros[i][3] || '');
      const codigoExistente = String(registros[i][1] || '');
      const numero = parseInt(codigoExistente.replace('C', ''), 10);

      if (!isNaN(numero)) {
        maiorNumero = Math.max(maiorNumero, numero);
      }

      if (idExistente === id) {
        linhaEncontrada = i + 2;
        codigoCurto = codigoExistente;
      }
    }

    // Se já existe, remove a linha antiga e mantém o mesmo código.
    if (linhaEncontrada > 0) {
      a.deleteRow(linhaEncontrada);
    } else {
      maiorNumero++;
      codigoCurto = 'C' + String(maiorNumero).padStart(3, '0');
    }

    // O carrinho atualizado sempre volta para o topo.
    a.insertRowAfter(1);

    const agora = new Date();

    a.getRange(2, 1, 1, 4).setValues([[
      agora,
      codigoCurto,
      produtos,
      id
    ]]);

    // Cabeçalho.
    a.getRange('A1:C1')
      .setFontWeight('bold')
      .setFontSize(11)
      .setBackground('#d9ead3')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');

    // Formatação dos dados.
    a.getRange('A:A').setNumberFormat(FORMATO_DATA);
    a.getRange('A2:C' + a.getLastRow())
      .setVerticalAlignment('top');

    a.getRange('C2:C' + a.getLastRow())
      .setWrap(true)
      .setHorizontalAlignment('left');

    a.getRange('A2:B' + a.getLastRow())
      .setHorizontalAlignment('center');

    a.setFrozenRows(1);

    // Larguras das colunas.
    a.setColumnWidth(1, 160);
    a.setColumnWidth(2, 110);
    a.setColumnWidth(3, 650);

    // Altura da linha conforme a quantidade de perfumes.
    const altura = Math.min(Math.max(itens.length * 28 + 12, 42), 300);
    a.setRowHeight(2, altura);

    // Altura padrão das demais linhas.
    if (a.getLastRow() > 2) {
      a.setRowHeights(3, a.getLastRow() - 2, 42);
    }

    // Oculta o identificador técnico.
    a.hideColumns(4);

    // Atualiza o filtro para incluir todos os registros.
    const filtro = a.getFilter();

    if (filtro) {
      filtro.remove();
    }

    a.getRange(1, 1, Math.max(a.getLastRow(), 1), 3)
      .createFilter();

  } finally {
    lock.releaseLock();
  }

  return json_({ ok: true });
}

function converterData_(valor) {
  if (valor instanceof Date) return valor;

  const s = String(valor || '').trim();

  const m = s.match(
    /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/
  );

  if (m) {
    return new Date(
      Number(m[3]),
      Number(m[2]) - 1,
      Number(m[1]),
      Number(m[4]),
      Number(m[5]),
      Number(m[6])
    );
  }

  const data = new Date(s);
  return isNaN(data.getTime()) ? null : data;
}

function top_(n) {
  const a = aba_();
  const ult = a.getLastRow();
  const corte = Date.now() - DIAS_RANKING * 86400000;
  const cont = {};

  if (ult > 1) {
    const dados = a.getRange(2, 1, ult - 1, 2).getValues();

    dados.forEach(function(r) {
      const data = converterData_(r[0]);

      if (data && data.getTime() >= corte) {
        const codigo = String(r[1] || '').trim().toUpperCase();

        if (codigo) {
          cont[codigo] = (cont[codigo] || 0) + 1;
        }
      }
    });
  }

  const lista = Object.keys(cont)
    .sort(function(x, y) {
      return cont[y] - cont[x];
    })
    .slice(0, Math.min(Math.max(n, 1), 20));

  return json_({ ok: true, codigos: lista });
}
