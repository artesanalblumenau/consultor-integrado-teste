import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Luciano 30/12/2026: Painel AB, o resumo das 9 planilhas numa página só dele. SÓ LÊ. Aqui o Google é DE MENTIRA;
// as respostas do site (MENSAGENS DO SITE e lista de banners) são cópia das de verdade de 30/12.
const ler = (c: string) => fs.readFileSync(new URL('../' + c, import.meta.url), 'utf8');
const adm = ler('administrativo/adm-ab.gs'), painel = ler('administrativo/painel.gs');
const AGORA = new Date('2026-12-30T17:00:00Z').getTime(), H = 3600e3, DIA = 24 * H;
const ha = (ms: number) => new Date(AGORA - ms);
type L = unknown[];
const tema = (t: string, inicio: string, fim: string, situacao = 'ATIVO') => ({ tema: t, inicio, fim, situacao });
const banner = (lugar: number, inicio = '', fim = '') => ({ lugar, inicio, fim, situacao: 'ATIVO', fora: 'Fica o de sempre' });
const MENSAGENS = () => ({
  statusConsultor: 'ativo', statusFrete: 'ativo', statusLetreiro: 'desativado', statusLetreiroMobile: 'desativado', temaControle: 'AUTOMÁTICO', corDoSite: 'Azul petróleo',
  temas: [tema('Carnaval', '05/02/2027', '10/02/2027', 'DESATIVADO'), tema('Black Friday', '', ''), tema('Natal', '03/11/2026', '26/12/2026'), tema('Ano Novo', '27/12/2026', '04/01/2027')],
  informacoes: { whatsapp: '' }, banners: [1, 2, 3, 4, 5].map((n) => banner(n)).concat([banner(6, '01/01/2027', '08/01/2027'), banner(7, '09/01/2027', '31/12/2099'), banner(8), banner(9), banner(10)]),
}) as any;
const novo = { pc: 'x', celular: 'x' };
const BANNERS = () => ({ normais: {}, datas: {}, temporarios: { 3: novo, 5: novo, 6: novo, 7: novo } }) as any;
const commit = (sha: string, message: string, ms: number) => ({ sha: sha.repeat(40), commit: { message, committer: { date: ha(ms).toISOString() } } });

function planilhas(): Record<string, Record<string, L[]>> {
  const perfume = (c: string, disp = '', vis = '', nov = '') => [c, 'Casa', 'Nome ' + c, 'Feminino', nov, disp, vis];
  return {
    PEFUMES: { Perfumes: [['Código', 'Casa da Fragrância', 'Inspiração', 'Gênero', 'Novidade', 'Disponibilidade', 'Visivel'], perfume('ABF001', '', '', 'Sim'), perfume('ABF002', 'Em Falta'), perfume('TESTE001', 'Em Testes'), perfume('ABF067', '', 'NÃO')] },
    'MENSAGENS DO SITE': { Página1: [['x']], Temas: [['x']], Banners: [['x']], Informações: [['x']] },
    'Caderno de Perguntas AB': {
      Conversas: [['Registro das conversas:', 'ATIVADO'], ['Data e hora'],
        [ha(H), 'aa', 'tem <b>vela</b> de lavanda?', 'r', '', 'Não soube (mandou ao WhatsApp)', false, ''], [ha(2 * H), 'aa', 'quero doce', 'r', '', 'IA (Gemini 3.1)', false, ''],
        [ha(DIA), 'bb', 'abre sábado?', 'r', '', 'Não soube (IA)', true, 'Mandada'], [ha(5 * DIA), 'cc', 'antiga', 'r', '', 'Não soube (IA)', false, '']],
      Caderno: [['Data', 'Pergunta', '', '', '', '', '', 'Status'], [1, 'a', '', '', '', '', '', 'NOVO'], [1, 'b', '', '', '', '', '', 'APROVADO'], [1, 'c', '', '', '', '', '', 'SUGESTÃO']],
    },
    '5 MAIS VISTOS': {
      VISITAS: [['data'], [ha(H), 'visita', '', 'Mobile'], [ha(H), 'categoria', 'Feminino', 'PC'], ['29/12/2026 10:00:00', 'visita', '', 'PC'], [ha(9 * DIA), 'visita', '', 'PC']],
      CARRINHOS: [['DATA E HORA'], [ha(H), 'C012', '2x', 'id', '89000-000', 'PAC', 203.4], [ha(3 * DIA), 'C011', '1x', 'id', '', '', '']],
      cliques: [['data'], [ha(H), 'ABU023', 'SANTAL 33'], [ha(2 * H), 'ABU023', 'SANTAL 33'], [ha(H), 'ABF009', 'SI'], [ha(8 * DIA), 'ABF009', 'SI']], CHAVE: [['Contar o consultor', 'ATIVADO']],
    },
    Avaliacoes: { Avaliacoes: [['Data'], [1, 'ABF001', 'x', 5, 'bom', 'Pendente'], [1, 'ABF001', 'x', 5, 'bom', 'Aprovado']], Notas: [['Data'], [1, 'Calone', 'ABM028', 'Mar', 'Aprovado']] },
    'Fidelidade AB': { Config: [['a', '31/12/2027'], ['b', 'DESATIVADO']], Saldos: [['WhatsApp']], Avisos: [['Avisos'], ['Nenhum aviso.']] },
    Enquete: { Enquete: [['ID'], ['E1', 'Qual?', 'a', 'b', '', '', '', 'DESATIVADA', 'NÃO', '']], Votos: [['DATA']] },
    VELAS: { Velas: [['Menu', 'DESATIVADO'], [''], [''], ['Código'], ['ABV001', 'Lavanda', '90 g', 'Lata', '40', 'ATIVADO', '']] },
    'ADM AB': { Início: [['']], Tarefas: [['']], Publicações: [['']] },
  };
}

function rodar(o: { dados?: any; msg?: any; banners?: any; site?: any; ativo?: string; commits?: any[]; props?: any; versao?: string; vence?: any; tarefas?: any[] } = {}) {
  const dados = o.dados ?? planilhas(), mudancas: string[] = [], cache: Record<string, string> = {}, linhasLidas: number[] = [];
  const proibido = (nome: string) => new Proxy({}, { get: (_t, k) => { throw new Error('PROIBIDO ' + nome + '.' + String(k)); } });
  const folha = (planilha: string, nome: string): any => {
    const l: L[] = dados[planilha][nome];
    const faixa = (li: number, c: number, n: number, m: number) => {
      const v = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_x, j) => l[li - 1 + i]?.[c - 1 + j] ?? ''));
      const t = (x: unknown) => (x instanceof Date ? x.toISOString() : String(x));
      return new Proxy({}, { get: (_t, k) => { const m2: any = { getValues: () => { linhasLidas.push(n); return v; }, getDisplayValues: () => v.map((x) => x.map(t)), getDisplayValue: () => t(v[0][0]), getValue: () => v[0][0], getRichTextValue: () => null };
        if (k in m2) return m2[k]; mudancas.push(planilha + '.' + nome + '.' + String(k)); return () => ({}); } });
    };
    return new Proxy({}, { get: (_t, k) => { const m: any = { getLastRow: () => l.length, getSheetId: () => 1000 + Object.keys(dados[planilha]).indexOf(nome), getName: () => nome, getDataRange: () => faixa(1, 1, l.length, Math.max(...l.map((x) => x.length))),
      getRange: (a: any, c: number, n = 1, m2 = 1) => (typeof a === 'string' ? faixa(Number(a.slice(1)), a.charCodeAt(0) - 64, 1, 1) : faixa(a, c, n, m2)) };
      if (k in m) return m[k]; mudancas.push(planilha + '.' + nome + '.' + String(k)); return () => ({}); } });
  };
  const planilha = (nome: string): any => { if (!dados[nome]) throw new Error('sem ' + nome); return { getId: () => 'id_' + nome.replace(/\W/g, ''), getSheetByName: (a: string) => (dados[nome][a] ? folha(nome, a) : null), getSheetById: () => folha(nome, 'Perfumes'), insertSheet: (a: string) => { mudancas.push('insertSheet ' + nome + ' ' + a); return folha(nome, a); } }; };
  const nomes = Object.keys(planilhas()), porId = (id: string) => nomes.find((n) => 'id_' + n.replace(/\W/g, '') === id);
  const it = (l: any[]) => ({ hasNext: () => l.length > 0, next: () => l.shift() });
  const commits = o.commits ?? [commit('a', 'BACKUP DE SEGURANCA OK - 29/12/2026', 5 * H), commit('b', 'Imagem', 6 * H)];
  const pedidos: string[] = [], metodos: string[] = [];
  const resposta = (c: number, corpo: unknown) => ({ getResponseCode: () => c, getContentText: () => (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) });
  class D extends Date { constructor(...a: any[]) { super(...((a.length ? a : [AGORA]) as [])); } static now() { return AGORA; } }
  const fmt = (d: Date, _f: string, p: string) => { const q = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
    return p.replace('yyyy', q.year).replace('MM', q.month).replace('dd', q.day).replace('HH', q.hour).replace('mm', q.minute); };
  const props: Record<string, string> = { GITHUB_TOKEN: 'segredo-do-github', ...o.props };
  const saida: any = { html: '', titulo: '', meta: [] };
  const html: any = { setTitle: (t: string) => { saida.titulo = t; return html; }, setFaviconUrl: () => html, addMetaTag: (...a: any[]) => { saida.meta.push(a); return html; } };
  const ctx: any = {
    Date: D, console,
    Session: { getActiveUser: () => ({ getEmail: () => o.ativo ?? 'loja@x.com' }), getEffectiveUser: () => ({ getEmail: () => 'loja@x.com' }) },
    Utilities: { formatDate: fmt, base64Decode: (t: string) => Buffer.from(t, 'base64'), newBlob: (b: Buffer) => ({ getDataAsString: () => b.toString('utf8') }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null, setProperty: (k: string) => mudancas.push('setProperty ' + k), deleteProperty: (k: string) => mudancas.push('deleteProperty ' + k) }) },
    CacheService: { getScriptCache: () => ({ put: (k: string, v: string) => { cache[k] = v; }, getAll: (l: string[]) => Object.fromEntries(l.filter((k) => cache[k]).map((k) => [k, cache[k]])) }) },
    ContentService: { createTextOutput: (t: string) => ({ texto: t }) }, HtmlService: { createHtmlOutput: (t: string) => { saida.html = t; return html; } },
    SpreadsheetApp: { getActive: () => planilha('ADM AB'), openById: (id: string) => planilha(id === ctx.__pef ? 'PEFUMES' : porId(id) ?? id) },
    DriveApp: { getFilesByName: (n: string) => it(dados[n] ? [{ getMimeType: () => 'application/vnd.google-apps.spreadsheet', isTrashed: () => false, getId: () => 'id_' + n.replace(/\W/g, '') }] : []),
      getFoldersByName: () => it([{ getFiles: () => it([{ getName: () => 'COPIA PEFUMES 2026-12-21 03h10' }, { getName: () => 'COPIA PEFUMES 2026-12-28 03h10' }, { getName: () => 'outro' }]) }]) },
    MailApp: proibido('MailApp'), ScriptApp: proibido('ScriptApp'), LockService: proibido('LockService'),
    UrlFetchApp: { fetch: (u: string, op: any = {}) => {
      pedidos.push(u); metodos.push(op.method ?? 'get');
      if (u.includes('script.google')) return resposta(o.msg === null ? 500 : 200, o.msg ?? MENSAGENS());
      if (u.includes('/api/frete/status')) return resposta(200, { ativo: o.site?.frete ?? true });
      if (u.includes('rdap.registro.br')) return resposta(200, o.vence?.dominio === null ? 'fora do ar' : { events: [{ eventAction: 'registration', eventDate: '2021-08-04T18:19:52Z' }, { eventAction: 'expiration', eventDate: (o.vence?.dominio ?? '2027-08-04') + 'T18:19:52Z' }] });
      if (u.includes('/api/frete/chave')) return resposta(200, { vence: o.vence?.frete ?? '2027-12-18' });
      if (u.endsWith('/api/ia')) return resposta(200, o.vence?.ia ?? { principal: 'gemini-3.1-flash-lite', reserva: 'gemini-3.5-flash-lite', disponiveis: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] });
      if (u.includes('lista.json')) return resposta(200, o.banners ?? BANNERS());
      if (u.includes('versao.json')) return resposta(200, { versao: o.versao ?? commits[0].sha });
      if (u.includes('/commits?')) return resposta(200, commits);
      if (u.includes('tarefas.json')) return resposta(200, { sha: 'x', content: Buffer.from(JSON.stringify({ tarefas: o.tarefas ?? [{ situacao: 'feito' }] })).toString('base64') });
      return resposta(o.site?.fora ? 500 : 200, 'Artesanal Blumenau');
    } },
  };
  vm.createContext(ctx); vm.runInContext(adm + '\n' + painel + '\nglobalThis.__pef = PEFUMES_ID; globalThis.__lista = PAINEL_PLANILHAS;', ctx);
  const limpo = (x: unknown) => JSON.parse(JSON.stringify(x));
  return { ctx, mudancas, metodos, pedidos, cache, saida, linhasLidas, painelLer: (id: string) => limpo(ctx.painelLer(id)), lista: limpo(ctx.__lista) as { id: string; nome: string }[] };
}
const v = (r: any, o: string) => r.linhas.find((l: any) => l.o === o)?.v;
const textos = (r: any) => r.avisos.map((a: any) => a.n + ' ' + a.texto);

test('painel: as 9 planilhas abrem e NADA é escrito, criado, apagado nem enviado', () => {
  const r = rodar();
  assert.equal(r.lista.length, 9);
  for (const p of r.lista) {
    const x = r.painelLer(p.id);
    assert.ok(x.resumo && x.linhas.length >= 3 && /^https:\/\/docs\.google\.com\/spreadsheets\/d\//.test(x.url), p.nome);
    for (const l of x.linhas) assert.ok(l.o && l.v && l.onde && !/undefined|NaN|null|Invalid/.test(JSON.stringify(l)), p.nome + JSON.stringify(l));
  }
  assert.deepEqual(r.mudancas, []);
  assert.ok(r.metodos.every((m) => m === 'get'));
  assert.doesNotMatch(painel, /setValue|setBackground|appendRow|insertRow|deleteRow|insertSheet|setProperty|deleteProperty|sendEmail|makeCopy|setTrashed|createFile|historico_\(|[^.]aba_\(/);
});

test('painel: só a conta da loja abre, mesmo com a implantação feita errada', () => {
  for (const quem of ['', 'outra@x.com']) {
    const r = rodar({ ativo: quem });
    assert.match(r.ctx.doGet().texto, /só abre com a conta Google da Artesanal/);
    assert.equal(r.saida.html, '');
    assert.throws(() => r.painelLer('cad'), /só abre com a conta/);
    assert.deepEqual(r.pedidos, []);
  }
  assert.match(painel, /Quem pode acessar: SOMENTE EU/);
});

test('painel: a chave do GitHub nunca vai para a página', () => {
  const r = rodar(); for (const p of r.lista) assert.doesNotMatch(JSON.stringify(r.painelLer(p.id)), /segredo-do-github/);
  r.ctx.doGet(); assert.doesNotMatch(r.saida.html, /segredo-do-github|GITHUB_TOKEN/);
});

test('painel: perfumes', () => {
  const x = rodar().painelLer('pef');
  assert.equal(x.resumo, '3 no site, 1 em falta, 1 em testes'); assert.equal(v(x, 'Escondidos'), '1'); assert.equal(v(x, 'Novidades'), '1'); assert.equal(x.olhar, false);
  assert.equal(rodar({ props: { PERFUMES_AVISO: '2' } }).painelLer('pef').olhar, true);
});

test('painel: MENSAGENS DO SITE de verdade de 30/12 → 5 banners no ar, Ano Novo até 04/01, próximo banner nº 6', () => {
  const x = rodar().painelLer('msg');
  assert.equal(x.resumo, 'Frete e consultor ligados, tema Ano Novo'); assert.equal(v(x, 'Tema de hoje'), 'Ano Novo, até 04/01'); assert.equal(v(x, 'Próximo tema'), 'Nenhum ativo');
  assert.equal(v(x, 'Banners no ar'), '5'); assert.equal(v(x, 'Próximo banner'), 'Nº 6, em 01/01'); assert.equal(v(x, 'Cor do site sem tema'), 'Azul petróleo');
  assert.equal(x.olhar, false);
  assert.match(x.linhas.find((l: any) => l.o === 'Banners no ar').link, /#gid=1002$/);
});

test('painel: frete ou consultor desligado, frete que não calcula e banner sem imagem pedem atenção', () => {
  assert.deepEqual(textos(rodar({ msg: { ...MENSAGENS(), statusFrete: 'desativado', statusConsultor: 'desativado' } }).painelLer('msg')), ['! o consultor (chat) está desligado', '! o frete está desligado']);
  assert.match(textos(rodar({ site: { frete: false } }).painelLer('msg'))[0], /o site não está calculando/);
  const b = BANNERS(); delete b.temporarios[6];
  assert.deepEqual(textos(rodar({ banners: b }).painelLer('msg')), ['! o banner 6 entra em 01/01 e está sem imagem']);
  assert.throws(() => rodar({ msg: null }).painelLer('msg'), /não respondeu agora/);
});

test('painel: perguntas que o consultor não soube somem quando vão para o Caderno ou depois de 3 dias', () => {
  const x = rodar().painelLer('cad');
  assert.equal(x.resumo, '2 perguntas hoje'); assert.equal(v(x, 'Não soube responder'), '1'); assert.equal(v(x, 'Respostas aprovadas'), '1');
  assert.deepEqual(textos(x), ['1 pergunta que o consultor não soube', '1 pergunta no Caderno esperando a sua resposta']);
  assert.ok(x.linhas.some((l: any) => l.o === '“tem <b>vela</b> de lavanda?”'));
});

test('painel: visitas, carrinhos e os mais vistos dos últimos 7 dias', () => {
  const x = rodar().painelLer('vis');
  assert.equal(x.resumo, '1 visita e 1 carrinho hoje'); assert.equal(v(x, 'Visitas em 7 dias'), '2'); assert.equal(v(x, 'Carrinhos em 7 dias'), '2');
  assert.equal(v(x, 'Último carrinho'), '30/12, R$ 203,40'); assert.equal(v(x, '1º mais visto'), 'SANTAL 33'); assert.equal(x.olhar, false);
});

test('painel: avaliações, fidelidade, enquete e velas', () => {
  const r = rodar();
  assert.deepEqual(textos(r.painelLer('ava')), ['1 avaliação para aprovar']);
  assert.equal(r.painelLer('fid').resumo, 'Desligada no site'); assert.equal(r.painelLer('fid').olhar, false);
  assert.equal(r.painelLer('enq').resumo, 'Nenhuma no ar');
  assert.equal(r.painelLer('vel').resumo, 'Menu desligado no site'); assert.equal(v(r.painelLer('vel'), 'Velas ativadas'), '1 de 1');
  const d = planilhas(); d['Fidelidade AB'].Brindes = [['WhatsApp'], ['(47)', 'Ana', '', '', '', 1, 'PRAZO VENCIDO (você decide)'], ['(47)', 'Bia', '', '', '', 1, 'Falta retirar']];
  d.Enquete.Enquete[1][7] = 'ATIVA'; d.Enquete.Votos.push([1, 'E1'], [1, 'E9']);
  const s = rodar({ dados: d });
  assert.deepEqual(textos(s.painelLer('fid')), ['1 brinde da fidelidade com o prazo vencido']); assert.equal(s.painelLer('enq').resumo, 'Qual? (1 voto)');
});

test('painel: segurança → em dia, falta backup, publicação parada, site fora', () => {
  const ok = rodar().painelLer('adm');
  assert.equal(ok.resumo, 'Site no ar e backup em dia'); assert.equal(v(ok, 'Cópia da planilha dos perfumes'), '28/12/2026'); assert.equal(v(ok, 'Tarefas faltando'), 'Nenhuma'); assert.equal(ok.olhar, false);
  const falta = rodar({ commits: [commit('c', 'Imagem pela ADM AB', H), commit('a', 'BACKUP DE SEGURANCA OK', 5 * H)] }).painelLer('adm');
  assert.deepEqual(textos(falta), ['! falta fazer o backup de segurança (menu 1)']); assert.equal(v(falta, 'Backup de segurança'), 'Falta (1 mudança)');
  // Botão "Fazer o backup" (Luciano 01/01/2027): só quando falta e a versão está mesmo no ar
  const bk = (x: any) => x.linhas.find((l: any) => l.o === 'Backup de segurança');
  assert.equal(bk(ok).backup, undefined);
  const pronto = rodar({ versao: commit('c', '', H).sha, commits: [commit('c', 'Imagem pela ADM AB', H), commit('a', 'BACKUP DE SEGURANCA OK', 5 * H)] }).painelLer('adm');
  assert.equal(bk(pronto).backup, commit('c', '', H).sha); assert.equal(bk(pronto).versao, 'Imagem pela ADM AB'); assert.equal(bk(pronto).link, '');
  assert.equal(bk(rodar({ versao: 'f'.repeat(40), commits: [commit('c', 'x', H)] }).painelLer('adm')).backup, undefined, 'publicação parada: sem botão');
  assert.match(textos(rodar({ versao: 'f'.repeat(40) }).painelLer('adm')).join(), /não entrou no site/);
  assert.match(textos(rodar({ site: { fora: true } }).painelLer('adm')).join(), /o site não abriu/);
});

test('painel: planilha que não abre avisa só nela, e planilha enorme não é lida inteira', () => {
  const d = planilhas(); delete d.VELAS; for (let i = 0; i < 9000; i++) d['5 MAIS VISTOS'].cliques.push([ha(20 * DIA), 'ABF009', 'SI']);
  // Mudou de propósito (Luciano 31/12: "o total, do início até a data de hoje"): SÓ a aba VISITAS é lida toda. As outras continuam com o limite.
  const r = rodar({ dados: d });
  assert.throws(() => r.painelLer('vel'), /Não achei a planilha VELAS/); assert.equal(r.painelLer('enq').id, 'enq');
  r.painelLer('vis'); assert.ok(Math.max(...r.linhasLidas) <= 4000);
});

test('painel: a página abre com a última leitura e o texto do cliente não vira código', () => {
  const r = rodar(); r.painelLer('cad'); r.ctx.doGet();
  assert.equal(r.saida.titulo, 'Painel AB'); assert.deepEqual(r.saida.meta[0][0], 'viewport');
  assert.ok(r.saida.html.includes('lavanda') && !r.saida.html.includes('<b>vela'));
  assert.doesNotMatch(painel.slice(painel.indexOf('const PAINEL_TELA')), /innerHTML|\\/);
  const js = r.saida.html.match(/<script>([\s\S]*)<\/script>/)[1]; new vm.Script(js);
});

test('painel: Segurança mostra o que vence, o mais perto primeiro (datas de verdade de 30/12)', () => {
  const x = rodar().painelLer('adm'), so = x.linhas.filter((l: any) => /vence$|^IA (principal|reserva)/.test(l.o)).map((l: any) => l.o + ': ' + l.v + ' | ' + l.onde);
  assert.deepEqual(so, ['IA principal pode sair: 07/05/2027 | Faltam 128 dias. gemini-3.1-flash-lite, menu 14', 'Domínio do site vence: 04/08/2027 | Faltam 217 dias. Pagar no Registro.br', 'Chave do frete vence: 18/12/2027 | Faltam 353 dias. Como trocar: manual, parte 12', 'IA reserva: Tudo certo | Sem data para sair. gemini-3.5-flash-lite, menu 14']);
  assert.deepEqual(textos(x), []);
  assert.equal(x.olhar, false);
});

test('painel: faltando 35 dias, vencido ou IA que saiu → "Precisa de você"; sem resposta não inventa data', () => {
  assert.deepEqual(textos(rodar({ vence: { dominio: '2027-02-04' } }).painelLer('adm')), []); // 36 dias
  assert.deepEqual(textos(rodar({ vence: { dominio: '2027-02-03' } }).painelLer('adm')), ['! domínio do site: faltam 35 dias']);
  assert.deepEqual(textos(rodar({ vence: { frete: '2026-12-31' } }).painelLer('adm')), ['! chave do frete (Melhor Envio): falta 1 dia']);
  assert.deepEqual(textos(rodar({ vence: { frete: '2026-12-30' } }).painelLer('adm')), ['! chave do frete (Melhor Envio): é hoje']);
  assert.deepEqual(textos(rodar({ vence: { frete: '2026-12-29' } }).painelLer('adm')), ['! chave do frete (Melhor Envio): venceu em 29/12/2026']);
  assert.deepEqual(textos(rodar({ vence: { ia: { principal: 'gemini-3.1-flash-lite', reserva: 'gemini-3.5-flash-lite', disponiveis: ['gemini-3.5-flash-lite'] } } }).painelLer('adm')), ['! a IA principal saiu do Google: troque no menu 14']);
  const x = rodar({ vence: { dominio: null, frete: '', ia: {} } }).painelLer('adm');
  for (const o of ['Domínio do site vence', 'Chave do frete vence', 'IA principal', 'IA reserva']) assert.equal(v(x, o), 'Não consegui ver agora');
  assert.deepEqual(textos(x), []);
});

test('painel: a lista de IAs com data para sair é a mesma do Vigia', () => {
  const pega = (t: string) => t.match(/IA_PODE_SAIR = (\{[^}]*\})/)?.[1];
  assert.ok(pega(painel)); assert.equal(pega(painel), pega(ler('rotinas/vigia-do-consultor.gs')));
});

test('painel: tarefa faltando aparece em "Precisa de você" e, dentro de Segurança, com o nome dela (Luciano 31/12)', () => {
  const tarefa = (n: number, situacao = 'falta') => ({ n, tarefa: 'Decidir o X da bolinha ' + n, quem: 'Luciano e Claude', situacao });
  const um = rodar({ tarefas: [tarefa(164, 'feito'), tarefa(165), tarefa(166, 'ideia')] }).painelLer('adm');
  assert.deepEqual(textos(um), ['1 tarefa na lista para resolver']); assert.equal(um.resumo, '1 tarefa na lista para resolver'); assert.equal(um.olhar, true);
  assert.equal(v(um, '“Decidir o X da bolinha 165”'), 'Falta'); assert.equal(v(um, 'Tarefas faltando'), '1');
  assert.ok(!um.linhas.some((l: any) => /164|166/.test(l.o)));
  const sete = rodar({ tarefas: Array.from({ length: 17 }, (_x, i) => tarefa(i + 1)) }).painelLer('adm');
  assert.deepEqual(textos(sete), ['17 tarefas na lista para resolver']); assert.equal(v(sete, 'E mais tarefas'), '2');
  assert.equal(sete.linhas.filter((l: any) => l.o.startsWith('“')).length, 15); assert.deepEqual(um.linhas.slice(0, 2).map((l: any) => l.tarefa ?? 0), [0, 165]);
});

// Luciano 31/12: "dentro de cada categoria um resumo para mim, que aí eu não preciso ficar abrindo planilha"
const onde = (r: any, o: string) => r.linhas.find((l: any) => l.o === o)?.onde;

test('painel resumos: visitas de hoje, 7 dias e total desde a primeira, com computador e celular separados', () => {
  const d = planilhas(); for (let i = 0; i < 9000; i++) d['5 MAIS VISTOS'].VISITAS.push([ha(40 * DIA), 'visita', '', i % 3 ? 'PC' : 'Mobile']);
  d['5 MAIS VISTOS'].VISITAS.push([ha(41 * DIA), 'visita', '', 'Não identificado']);
  const x = rodar({ dados: d }).painelLer('vis');
  assert.equal(v(x, 'Visitas hoje'), '1'); assert.equal(onde(x, 'Visitas hoje'), 'Computador 0 (0%), celular 1 (100%)');
  assert.equal(v(x, 'Visitas em 7 dias'), '2'); assert.equal(onde(x, 'Visitas em 7 dias'), 'Computador 1 (50%), celular 1 (50%)');
  assert.equal(v(x, 'Visitas no total'), '9.004'); assert.equal(onde(x, 'Visitas no total'), 'De 19/11/2026 até hoje. Computador 6.002 (67%), celular 3.001 (33%), sem identificar 1');
  assert.equal(x.mais, '2 visitas em 7 dias, 9.004 no total'); assert.equal(v(x, 'Mais procurado em 7 dias'), 'Feminino'); assert.equal(v(x, 'Carrinhos no total'), '2');
});

test('painel resumos: o carrinho mostra os perfumes e o frete', () => {
  const d = planilhas(); d['5 MAIS VISTOS'].CARRINHOS[1][2] = 'ABU023 - SANTAL 33 | 60 ml | Qtd: 2 | R$ 92,00\nABF009 - SI | 100 ml | Qtd: 1 | R$ 150,00';
  assert.equal(onde(rodar({ dados: d }).painelLer('vis'), 'Último carrinho'), 'C012: 2x SANTAL 33 60 ml, 1x SI 100 ml. PAC');
});

const fidelidade = (ligada: boolean | 'ENCERRANDO') => {
  const d = planilhas(), f = d['Fidelidade AB']; f.Config[1][1] = ligada === 'ENCERRANDO' ? ligada : ligada ? 'ATIVO' : 'DESATIVADO';
  f.Vendas = [['Comprador'], ['Ana Souza', 1, 'Perfume Feminino', 60, '(47) 99999-1111'], ['Bia Lima', 1, '', 60, '5547988882222'], ['Caio', 1, '', 60, '(47) 97777-3333']];
  f.Saldos = [['WhatsApp'], ['(47) 98888-2222', 8, 0, 2, 'até 10/11/2027'], ['(47) 99999-1111', 1, 1, 9, 'até 01/10/2027'], ['(47) 97777-3333', 0, 1, 10, ''], ['(47) 96666-4444', 3, 0, 7, '']];
  f.Brindes = [['WhatsApp'], ['(47) 99999-1111', 'Ana Souza', '', 'Enviada', '20/01/2027', 2, 'Falta retirar'], ['(47) 99999-1111', 'Ana Souza', '', 'Enviada', '05/06/2026', 1, 'Retirado'], ['(47) 97777-3333', 'Caio', '', 'Enviada', '01/12/2026', 1, 'PRAZO VENCIDO (você decide)']];
  return rodar({ dados: d }).painelLer('fid');
};
test('painel resumos: fidelidade ligada → quem completou 10 aparece pelo nome em "Precisa de você"', () => {
  const x = fidelidade(true);
  assert.deepEqual(textos(x), ['1 Ana Souza completou 10 perfumes: tem brinde para retirar', '1 brinde da fidelidade com o prazo vencido']);
  assert.equal(v(x, 'Completaram 10 perfumes'), '2'); assert.equal(v(x, 'Ana Souza'), '1 brinde'); assert.equal(onde(x, 'Ana Souza'), '(47) 99999-1111. Retirar até 20/01/2027');
  assert.equal(v(x, 'Bia Lima'), '8 de 10'); assert.equal(onde(x, 'Bia Lima'), '(47) 98888-2222. Prazo: até 10/11/2027'); assert.equal(onde(x, 'Brindes com prazo vencido'), 'Caio');
  assert.equal(v(x, '(47) 96666-4444'), '3 de 10', 'sem nome nas vendas: mostra o número'); assert.equal(x.mais, 'Brinde para retirar: Ana Souza, Caio');
});
test('painel: data escrita como texto não anda um dia, em nenhum fuso (GitHub reprovou em 01/01/2027)', () => {
  const antes = process.env.TZ;
  try {
    for (const fuso of ['UTC', 'America/Sao_Paulo', 'Asia/Tokyo', 'America/New_York']) {
      process.env.TZ = fuso;
      assert.equal(onde(fidelidade(true), 'Ana Souza'), '(47) 99999-1111. Retirar até 20/01/2027', fuso);
    }
  } finally { if (antes === undefined) delete process.env.TZ; else process.env.TZ = antes; }
});
test('painel resumos: fidelidade desligada não chama por brinde novo', () => {
  assert.deepEqual(textos(fidelidade(false)), ['1 brinde da fidelidade com o prazo vencido']); assert.equal(fidelidade(false).resumo, 'Desligada no site');
});

test('painel resumos: perfumes pelo nome, perguntas com a resposta, avaliação por extenso, votos por opção', () => {
  const d = planilhas(); d.Enquete.Enquete[1][7] = 'ATIVA'; d.Enquete.Votos.push([1, 'E1', 'b'], [1, 'E1', 'b'], [1, 'E1', 'a'], [1, 'E9', 'a']);
  const r = rodar({ dados: d }), pef = r.painelLer('pef'), cad = r.painelLer('cad'), ava = r.painelLer('ava'), enq = r.painelLer('enq');
  assert.equal(onde(pef, 'Em falta'), 'Nome ABF002'); assert.equal(onde(pef, 'Escondidos'), 'Nome ABF067'); assert.equal(onde(pef, 'No site'), '3 femininos, 0 masculinos, 0 unissex');
  assert.equal(onde(cad, 'Em 7 dias'), 'Quem respondeu: Não soube 3, IA 1'); assert.equal(v(cad, '“quero doce”'), '30/12'); assert.equal(onde(cad, '“quero doce”'), 'r');
  assert.equal(v(ava, 'x'), '5 estrelas'); assert.equal(onde(ava, 'x'), '“bom”'); assert.equal(v(ava, 'Média das aprovadas'), '5,0 de 5');
  assert.equal(v(enq, 'b'), '2 votos'); assert.equal(onde(enq, 'b'), '67% dos votos'); assert.equal(enq.mais, 'Na frente: b, 67%');
  assert.equal(r.painelLer('msg').mais, '5 banners no ar, próximo em 01/01'); assert.equal(onde(r.painelLer('msg'), 'Banners no ar'), 'Números 1, 2, 3, 4, 5');
  assert.equal(r.painelLer('adm').mais, 'Último backup: 30/12/2026 09:00');
});

test('painel resumos: planilhas vazias não quebram nem mostram conta errada', () => {
  const d = planilhas(); d['5 MAIS VISTOS'].VISITAS = [['data']]; d['5 MAIS VISTOS'].CARRINHOS = [['x']]; d['5 MAIS VISTOS'].cliques = [['x']]; d.Avaliacoes.Avaliacoes = [['x']];
  d['Caderno de Perguntas AB'].Conversas = [['x', 'ATIVADO'], ['x']]; d['Fidelidade AB'].Config[1][1] = 'ATIVO';
  const r = rodar({ dados: d }); for (const id of ['vis', 'ava', 'cad', 'fid']) { const x = r.painelLer(id); assert.doesNotMatch(JSON.stringify(x), /undefined|NaN|null|Invalid/); for (const l of x.linhas) assert.ok(l.o && l.v && l.onde, id + JSON.stringify(l)); }
  assert.deepEqual(r.mudancas, []);
});

test('painel resumos: fidelidade ENCERRANDO mostra quantos ainda participam e continua avisando quem completou 10 (Luciano 01/01/2027)', () => {
  const x = fidelidade('ENCERRANDO');
  assert.match(x.resumo, /^Encerrando: \d+ clientes? ainda participa/);
  assert.match(textos(x)[0], /Ana Souza completou 10 perfumes/);
});
