// So leitura (19/12): confere se cada planilha/script do Google responde e se o site oficial esta ok.
// Nao grava nada em nenhuma planilha (so pedidos de leitura).
const G = (id) => `https://script.google.com/macros/s/${id}/exec`;
const SITE = 'https://catalogo.artesanalblumenau.workers.dev';
async function pegar(url) {
  const t = Date.now();
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const txt = await r.text();
    let json = null; try { json = JSON.parse(txt.replace(/^[\w$.]+\(|\);?\s*$/g, '')); } catch {}
    return { status: r.status, ms: Date.now() - t, txt, json };
  } catch (e) { return { status: 0, ms: Date.now() - t, txt: String(e), json: null }; }
}
const linhas = [];
const ok = (nome, cond, det) => { linhas.push(`${cond ? 'OK ' : 'ERRO'} | ${nome} | ${det}`); };
const catAntigo = await pegar(G('AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo'));
ok('Catalogo antigo (luc.bnu) - o que o site usa', Array.isArray(catAntigo.json) && catAntigo.json.length > 150, `${catAntigo.status}, ${Array.isArray(catAntigo.json) ? catAntigo.json.length - 1 : '?'} linhas, ${catAntigo.ms} ms`);
const catNovo = await pegar(G('AKfycbxLP30aWijRGHfoGZeGmEknt-uw7FXkOlXb3vjFozCqY2I8Cu0bCdNPNTZmoLCQz6D-'));
ok('Catalogo novo (Artesanal)', Array.isArray(catNovo.json) && catNovo.json.length > 150, `${catNovo.status}, ${Array.isArray(catNovo.json) ? catNovo.json.length - 1 : '?'} linhas, ${catNovo.ms} ms`);
ok('Catalogo novo = antigo (mesma lista)', JSON.stringify(catNovo.json) === JSON.stringify(catAntigo.json), JSON.stringify(catNovo.json) === JSON.stringify(catAntigo.json) ? 'iguais' : 'DIFERENTES');
const msg = await pegar(G('AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM'));
const m = msg.json || {};
ok('MENSAGENS DO SITE', msg.status === 200 && m && 'statusConsultor' in m, `consultor=${m.statusConsultor || '(vazio=ligado)'}; frete=${m.statusFrete}; letreiro=${m.statusLetreiro}; pesos=${JSON.stringify(m.fretePesos)}; caixas=${JSON.stringify(m.freteCaixasAte)}; servicos=${m.freteServicos}`);
const notas = await pegar(G('AKfycbxstZpkwl7Wd1cWHPoKNDeK0Lj3EwNeh8sbN0z6U5HR6xKIO882cqRICfM0DPowzWJ_PQ'));
ok('Rotinas de Notas (notas de mar aprovadas)', notas.json && notas.json.grupos, `${notas.status}; mar=${notas.json?.grupos?.mar?.join(', ')}`);
const fid = await pegar(G('AKfycbzBtBC_2w0pRiWlOy3Z8iy_mmgQLZbe76kyHSGngsIQi5OTyqO1-2FYHxCf6u_PtA8C') + '?status=1');
ok('Fidelidade AB', fid.json && fid.json.ok, `${fid.status}; ativo=${fid.json?.ativo}; inicio=${fid.json?.inicio}`);
const cad = await pegar(G('AKfycbx0_C-qrkUdVDjby4BMXBsn1Ki6kkK79xA0i7t-GN1G2Q76X2QkqpeYA59PmQx3vZPhHA'));
ok('Caderno (respostas aprovadas)', cad.json && Array.isArray(cad.json.respostas), `${cad.status}; ${cad.json?.respostas?.length} respostas aprovadas`);
const top = await pegar(G('AKfycbx0EDxHbT0VENFpekARspByDpAChWlYzIIQAaZUPs6p7p6jNgHJ2nOz1JORrD98fpPzTg') + '?acao=top&n=5');
ok('5 MAIS VISTOS', top.json && top.json.ok, `${top.status}; top5=${top.json?.codigos?.join(', ')}`);
const enq = await pegar(G('AKfycby38E40MhKAQI4SgpACP-Az5z0Q9Op_kDZCLlR71KxAVbdhKxk2FHvJu0qOgbnPplKfBQ') + '?action=getPoll');
ok('Enquete', enq.json && enq.json.success, `${enq.status}; ativa=${enq.json?.active}${enq.json?.question ? ' — ' + enq.json.question : ''}`);
const av = await pegar(G('AKfycbx9XMcPIjNgiPzL4Bz_YZN59z67Lq2JW6BHyS7nnkdeImvX1ft8mMH_yR1zTLHxdPkvjA') + '?acao=listar');
ok('Avaliacoes', av.json && av.json.ok, `${av.status}; ${av.json?.avaliacoes?.length} aprovadas`);
const pag = await pegar(SITE + '/?conferir=' + Date.now());
ok('Site: pagina', pag.status === 200 && pag.txt.includes('Artesanal Blumenau'), `${pag.status}; endereco antigo na pagina: ${pag.txt.includes('consultor-integrado-teste') ? 'SIM' : 'nao'}`);
ok('Site: pagina usa o catalogo de DENTRO da PEFUMES', pag.txt.includes('AKfycbwbLE6xVmi_JHqb') && !pag.txt.includes('AKfycbxBbWss8ATylnQ8'), `novo na pagina: ${pag.txt.includes('AKfycbwbLE6xVmi_JHqb') ? 'SIM' : 'nao'}; luc.bnu na pagina: ${pag.txt.includes('AKfycbxBbWss8ATylnQ8') ? 'SIM' : 'nao'}`);
const h = await pegar(SITE + '/api/health'); ok('Site: /api/health', h.status === 200, `${h.status}`);
const cfg = await pegar(SITE + '/api/config'); ok('Site: consultor ligado', cfg.json?.consultantEnabled !== false, JSON.stringify(cfg.json).slice(0, 160));
const cat = await pegar(SITE + '/api/catalog?x=' + Date.now()); ok('Site: catalogo', (cat.json?.products || []).length > 150, `${(cat.json?.products || []).length} perfumes`);
const fr = await pegar(SITE + '/api/frete/status'); ok('Site: frete', fr.status === 200, JSON.stringify(fr.json));
const fs = await pegar(SITE + '/api/fidelidade/status'); ok('Site: fidelidade', fs.status === 200, JSON.stringify(fs.json));
console.log('\n===== RESULTADO =====\n' + linhas.join('\n'));
