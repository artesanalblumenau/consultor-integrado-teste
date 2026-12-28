// Motor de temas por data (Luciano 19/12/2026): a planilha MENSAGENS DO SITE, aba "Temas", decide o tema do dia
// (AUTOMÁTICO pelas datas / um tema à mão / DESLIGADO); prévia pelo link ?tema=carnaval / ?tema=off;
// planilha fora → última leitura guardada; sem nada → o Natal segue as datas dele e os outros não ligam.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');

function bloco(id: string): string {
  const abre = `<script id="${id}">`;
  const i = html.indexOf(abre);
  assert.ok(i > 0, `bloco ${id} não encontrado`);
  return html.slice(i + abre.length, html.indexOf('</script>', i));
}
const MOTOR = bloco('ab-temas-motor');

type Fetch = () => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

function rodarMotor(opcoes: { search?: string; fetch?: Fetch | null; guardado?: unknown } = {}) {
  const loja: Record<string, string> = {};
  if (opcoes.guardado !== undefined) loja.abTemasPlanilha = JSON.stringify(opcoes.guardado);
  const relogios: Array<() => void> = [];
  const janela: any = {
    location: { search: opcoes.search || '' },
    localStorage: {
      getItem: (k: string) => (k in loja ? loja[k] : null),
      setItem: (k: string, v: string) => { loja[k] = String(v); },
      removeItem: (k: string) => { delete loja[k]; },
    },
  };
  const ctx: any = {
    window: janela,
    URLSearchParams,
    JSON,
    Date,
    setTimeout: (fn: () => void) => { relogios.push(fn); return relogios.length; },
    clearTimeout: () => {},
    fetch: opcoes.fetch === undefined ? (() => new Promise(() => {})) : opcoes.fetch,
  };
  if (ctx.fetch === null) delete ctx.fetch;
  vm.runInNewContext(MOTOR, ctx);
  return { temas: janela.abTemas, loja, estourarRelogio: () => relogios.forEach((f) => f()) };
}

const esperar = () => new Promise((r) => setTimeout(r, 5));
const decidir = rodarMotor().temas.decidir;
const dia = (a: number, m: number, d: number) => new Date(a, m - 1, d, 12);

const LISTA = [
  { tema: 'Carnaval', inicio: '06/02/2027', fim: '17/02/2027', situacao: 'ATIVO', faixa: '', faixaCelular: '' },
  { tema: 'Páscoa', inicio: '', fim: '', situacao: 'ATIVO', faixa: '', faixaCelular: '' },
  { tema: 'Dia das Mães', inicio: '01/05/2027', fim: '09/05/2027', situacao: 'DESATIVADO', faixa: '', faixaCelular: '' },
  { tema: 'Black Friday', inicio: '22/11/2027', fim: '29/11/2027', situacao: 'ATIVO', faixa: 'Black Friday AB', faixaCelular: 'Black AB' },
  { tema: 'Natal', inicio: '03/11/2027', fim: '04/01/2028', situacao: 'ATIVO', faixa: '', faixaCelular: '' },
];
const auto = { temaControle: 'AUTOMÁTICO', temas: LISTA };

test('AUTOMÁTICO: liga o tema cujas datas incluem hoje (início e fim inclusive)', () => {
  assert.equal(decidir(auto, dia(2027, 2, 6), '').tema, 'carnaval');
  assert.equal(decidir(auto, dia(2027, 2, 17), '').tema, 'carnaval');
  assert.equal(decidir(auto, dia(2027, 2, 18), '').tema, '');
  assert.equal(decidir(auto, dia(2027, 2, 5), '').tema, '');
});

test('sem data não liga; DESATIVADO não liga mesmo nas datas', () => {
  assert.equal(decidir(auto, dia(2027, 4, 1), '').tema, '');    // Páscoa sem data
  assert.equal(decidir(auto, dia(2027, 5, 5), '').tema, '');    // Dia das Mães DESATIVADO
});

test('dois temas na mesma data: vale o que começou mais perto de hoje (Black Friday dentro do Natal)', () => {
  assert.equal(decidir(auto, dia(2027, 11, 10), '').tema, 'natal');
  const r = decidir(auto, dia(2027, 11, 25), '');
  assert.equal(r.tema, 'black-friday');
  assert.equal(r.frases.faixa, 'Black Friday AB');
  assert.equal(r.frases.faixaCelular, 'Black AB');
  assert.equal(decidir(auto, dia(2027, 12, 1), '').tema, 'natal');
  assert.equal(decidir(auto, dia(2028, 1, 4), '').tema, 'natal'); // virada do ano
});

test('controle à mão: um tema fica ligado sem olhar datas; DESLIGADO desliga tudo', () => {
  assert.equal(decidir({ ...auto, temaControle: 'Carnaval' }, dia(2027, 7, 1), '').tema, 'carnaval');
  assert.equal(decidir({ ...auto, temaControle: 'Dia das Mães' }, dia(2027, 7, 1), '').tema, 'dia-das-maes');
  assert.equal(decidir({ ...auto, temaControle: 'DESLIGADO' }, dia(2027, 2, 10), '').tema, '');
  assert.equal(decidir({ ...auto, temaControle: '' }, dia(2027, 2, 10), '').tema, 'carnaval'); // vazio = automático
});

test('link de prévia manda mais que a planilha: ?tema=carnaval liga, ?tema=off desliga', () => {
  assert.equal(decidir(auto, dia(2027, 7, 1), 'carnaval').tema, 'carnaval');
  assert.equal(decidir(null, dia(2027, 7, 1), 'carnaval').tema, 'carnaval');
  assert.equal(decidir(auto, dia(2027, 2, 10), 'off').tema, '');
  assert.equal(decidir(auto, dia(2027, 2, 10), 'off').fonte, 'link');
});

test('planilha sem a aba Temas (ou sem leitura): tema = null, cada tema usa a própria regra', () => {
  assert.equal(decidir(null, dia(2027, 2, 10), '').tema, null);
  assert.equal(decidir({ titulo: 'x' }, dia(2027, 2, 10), '').tema, null);
});

test('datas: dd/mm/aaaa, aaaa-mm-dd e dd/mm (todo ano, inclusive virando o ano); data errada não liga', () => {
  const um = (inicio: string, fim: string) => ({ temaControle: 'AUTOMÁTICO', temas: [{ tema: 'Natal', inicio, fim, situacao: 'ATIVO' }] });
  assert.equal(decidir(um('2027-11-03', '2028-01-04'), dia(2027, 12, 24), '').tema, 'natal');
  assert.equal(decidir(um('03/11', '04/01'), dia(2030, 12, 24), '').tema, 'natal');
  assert.equal(decidir(um('03/11', '04/01'), dia(2031, 1, 2), '').tema, 'natal');
  assert.equal(decidir(um('03/11', '04/01'), dia(2031, 6, 2), '').tema, '');
  assert.equal(decidir(um('31/13/2027', '04/01/2028'), dia(2027, 12, 24), '').tema, '');
  assert.equal(decidir(um('04/01/2028', '03/11/2027'), dia(2027, 12, 24), '').tema, ''); // fim antes do início
  assert.equal(decidir(um('03/11/2027', '04/01'), dia(2027, 12, 24), '').tema, '');      // um com ano e outro sem
});

test('leitura da planilha: com a aba Temas decide por ela e guarda no aparelho', async () => {
  const dados = { titulo: '', temaControle: 'Carnaval', temas: LISTA };
  const m = rodarMotor({ fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(dados) }) });
  let rodou = false;
  m.temas.quandoDecidir(() => { rodou = true; });
  assert.equal(rodou, false, 'espera a planilha antes de decidir');
  await esperar();
  assert.equal(rodou, true);
  assert.equal(m.temas.ligado('carnaval'), true);
  assert.equal(m.temas.ligado('natal'), false);
  assert.equal(JSON.parse(m.loja.abTemasPlanilha).temaControle, 'Carnaval');
});

test('planilha fora do ar: usa a última leitura guardada; sem nada guardado → null (Natal pelas datas dele)', async () => {
  const falha = () => Promise.reject(new Error('fora'));
  const comGuardado = rodarMotor({ fetch: falha, guardado: { temaControle: 'Carnaval', temas: LISTA } });
  await esperar();
  assert.equal(comGuardado.temas.ligado('carnaval'), true);
  const semNada = rodarMotor({ fetch: falha });
  await esperar();
  assert.equal(semNada.temas.ligado('natal'), null);
  assert.equal(semNada.temas.ligado('carnaval'), null);
});

test('planilha demorando: depois de 2,5 s decide com o guardado', () => {
  const m = rodarMotor({ guardado: { temaControle: 'DESLIGADO', temas: LISTA } });
  assert.equal(m.temas.resultado(), null);
  m.estourarRelogio();
  assert.equal(m.temas.ligado('natal'), false);
  assert.match(MOTOR, /var ESPERA_MS = 2500;/);
});

test('planilha respondeu sem a aba Temas: esquece o guardado e volta a null', async () => {
  const m = rodarMotor({
    guardado: { temaControle: 'Carnaval', temas: LISTA },
    fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ titulo: 'x' }) }),
  });
  await esperar();
  assert.equal(m.temas.ligado('carnaval'), null);
  assert.equal(m.loja.abTemasPlanilha, undefined);
});

test('link ?tema=... decide na hora, sem esperar a planilha', () => {
  const m = rodarMotor({ search: '?tema=carnaval' });
  assert.equal(m.temas.ligado('carnaval'), true);
  const off = rodarMotor({ search: '?tema=off' });
  assert.equal(off.temas.ligado('natal'), false);
});

test('o motor lê o MESMO endereço da planilha MENSAGENS DO SITE (o do letreiro) e vem antes dos temas', () => {
  const url = html.match(/const MENSAGENS_SITE_URL = "([^"]+)"/)![1];
  assert.ok(MOTOR.includes(`var URL_PLANILHA = "${url}";`));
  const iMotor = html.indexOf('<script id="ab-temas-motor">');
  assert.ok(iMotor < html.indexOf('<script id="ab-natal">'));
  assert.ok(iMotor < html.indexOf('<script id="ab-carnaval">'));
});

/* ---------- O Natal obedece o motor (e continua igual sem a aba Temas) ---------- */
function rodarNatal(ligado: boolean | null, hoje: Date) {
  const NATAL = bloco('ab-natal');
  let mexeuNaPagina = false;
  const documento = new Proxy({}, { get() { mexeuNaPagina = true; throw new Error('montou'); } });
  class DataFalsa extends Date {
    constructor(...a: any[]) { if (a.length) super(...(a as [number])); else super(hoje.getTime()); }
  }
  const janela: any = {
    location: { search: '' },
    matchMedia: () => ({ matches: true }),
    abTemas: {
      quandoDecidir: (f: () => void) => f(),
      ligado: () => ligado,
      frases: () => ({ faixa: '', faixaCelular: '' }),
      escreverFaixa: () => {},
    },
  };
  try {
    vm.runInNewContext(NATAL, { window: janela, document: documento, URLSearchParams, Date: DataFalsa, Math, encodeURIComponent });
  } catch { /* montar() tocou na página: é o sinal de que ligou */ }
  return mexeuNaPagina;
}

test('Natal: motor diz false → não liga, nem na época', () => {
  assert.equal(rodarNatal(false, dia(2026, 12, 24)), false);
});

test('Natal: motor diz true → liga (até fora da época)', () => {
  assert.equal(rodarNatal(true, dia(2027, 7, 1)), true);
});

test('Natal: motor diz null (planilha sem a aba Temas) → valem as datas do bloco (03/11/2026 a 26/12/2026, Luciano 27/12)', () => {
  assert.equal(rodarNatal(null, dia(2026, 12, 24)), true);
  assert.equal(rodarNatal(null, dia(2026, 12, 26)), true);
  assert.equal(rodarNatal(null, dia(2026, 12, 27)), false, 'planilha lenta na 1ª visita não traz o Natal que já acabou');
  assert.equal(rodarNatal(null, dia(2027, 1, 4)), false);
});

/* ---------- Caixinhas dos enfeites (Luciano 19/12 14h31) ---------- */
test('motor: enfeite desmarcado na planilha = false; sem linha = ligado; guardado no aparelho junto', async () => {
  const dados = { temaControle: 'Carnaval', temas: LISTA, temaEnfeites: { carnaval: { 'mascote-rodape': false, confete: true } } };
  const m = rodarMotor({ fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve(dados) }) });
  await esperar();
  assert.equal(m.temas.enfeite('carnaval', 'mascote-rodape'), false);
  assert.equal(m.temas.enfeite('carnaval', 'confete'), true);
  assert.equal(m.temas.enfeite('carnaval', 'mascara-voando'), true);
  assert.equal(m.temas.enfeite('natal', 'neve'), true);
  assert.equal(JSON.parse(m.loja.abTemasPlanilha).temaEnfeites.carnaval['mascote-rodape'], false);
  const semPlanilha = rodarMotor({ fetch: () => Promise.reject(new Error('fora')) });
  await esperar();
  assert.equal(semPlanilha.temas.enfeite('carnaval', 'mascote-rodape'), true);
});

test('Natal: cada caixinha desliga o seu enfeite (faixa, luzes, neve, laços, trenó, Papai Noel, rodapé)', () => {
  const NATAL = bloco('ab-natal');
  for (const [id, efeito] of [
    ['faixa', 'CONFIG.faixa = ""'], ['luzes', 'CONFIG.luzes = CONFIG.luzes && temEnfeite("luzes")'],
    ['neve', 'CONFIG.neve = CONFIG.neve && temEnfeite("neve")'], ['lacos', 'CONFIG.fitas = CONFIG.fitas && temEnfeite("lacos")'],
    ['treno', 'CONFIG.renas = CONFIG.renas && temEnfeite("treno")'],
    ['papai-noel', 'CONFIG.papaiNoel = CONFIG.papaiNoel && temEnfeite("papai-noel")'],
    ['rodape', 'CONFIG.decoracoes = CONFIG.decoracoes && temEnfeite("rodape")'],
  ]) assert.ok(NATAL.includes(efeito), `Natal sem a caixinha ${id}`);
  // As caixinhas são lidas ANTES de montar o CSS dos laços e das luzes.
  assert.ok(NATAL.indexOf('temEnfeite("lacos")') < NATAL.indexOf('if (CONFIG.fitas) {'));
  assert.ok(NATAL.indexOf('temEnfeite("luzes")') < NATAL.indexOf('if (CONFIG.luzes) {'));
  // Sem trenó e sem Papai Noel, nada é agendado; com só um, só ele passa.
  assert.match(NATAL, /if \(auto && \(CONFIG\.renas \|\| CONFIG\.papaiNoel\)\) agendar\(\);/);
  assert.match(NATAL, /var treno = CONFIG\.renas \? voarTreno : descerPapaiNoel;/);
});

test('1ª visita com a planilha demorando mais de 2,5 s: espera por ela, em vez de entrar o Natal que já acabou (auditoria 27/12: 2 de 12 visitas)', async () => {
  let responder: (v: unknown) => void = () => {};
  const m = rodarMotor({ fetch: () => new Promise((r) => { responder = r as (v: unknown) => void; }) });
  let decidiu = 0;
  m.temas.quandoDecidir(() => { decidiu++; });
  m.estourarRelogio();
  assert.equal(m.temas.resultado(), null, 'aos 2,5 s, sem nada guardado, ainda não decide');
  const h = new Date(), data = `${h.getDate()}/${h.getMonth() + 1}/${h.getFullYear()}`;
  responder({ ok: true, json: () => Promise.resolve({ temaControle: 'AUTOMÁTICO', temas: [{ tema: 'Ano Novo', inicio: data, fim: data, situacao: 'ATIVO' }, { tema: 'Natal', inicio: '03/11/2020', fim: '26/12/2020', situacao: 'ATIVO' }] }) });
  await esperar();
  assert.deepEqual([m.temas.ligado('ano-novo'), m.temas.ligado('natal'), decidiu], [true, false, 1]);
});

test('1ª visita e a planilha nunca responde: decide sem ela aos 8 s e solta os banners (não fica preso)', () => {
  const m = rodarMotor(); let decidiu = 0;
  m.temas.quandoDecidir(() => { decidiu++; });
  m.estourarRelogio(); assert.equal(decidiu, 0);
  m.estourarRelogio(); assert.equal(decidiu, 1); assert.equal(m.temas.ligado('natal'), null);
  assert.match(MOTOR, /ESPERA_PRIMEIRA_MS = 8000/);
  assert.match(MOTOR, /abPlanilhaFalhou = true; fechar\(null\); \}, ESPERA_PRIMEIRA_MS - ESPERA_MS/);
});
