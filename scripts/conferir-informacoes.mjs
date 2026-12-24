// So leitura (24/12, tarefa 155): bloco das Informacoes no ar, planilha respondendo e chat com o numero certo.
const BASE = 'https://catalogo.artesanalblumenau.workers.dev';
const h = await (await fetch(BASE + '/?x=' + Date.now())).text();
console.log('bloco ab-informacoes:', h.includes('id="ab-informacoes"'), '| aviso do motor:', h.includes('"ab-planilha", { detail: dados }'));
const c = await (await fetch(BASE + '/consultor-embed.html?ab-embed=1&x=' + Date.now())).text();
console.log('chat com o ajuste do WhatsApp:', c.includes('ab-whatsapp-do-chat'));
const url = h.match(/URL_PLANILHA = "([^"]+)"/)[1];
const d = await (await fetch(url)).json();
console.log('planilha: letreiro', !!d.letreiro, '| frete', d.statusFrete, '| consultor', d.statusConsultor, '| temas', d.temas?.length, '| aba Informacoes:', d.informacoes ? JSON.stringify({ ativo: d.informacoes.ativo, whatsapp: d.informacoes.whatsapp ? 'trocado' : 'o de sempre', paginas: Object.keys(d.informacoes.paginas), perguntas: d.informacoes.perguntas.length }) : 'ainda nao (script antigo)');
const f = await (await fetch(BASE + '/api/frete/status')).json();
console.log('frete status:', JSON.stringify(f));
