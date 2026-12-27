// So leitura: Central de Informacoes no site oficial. O caso "extra 1 ativo" muda a resposta da planilha SO dentro deste navegador de teste.
import { chromium } from 'playwright';
const S='https://catalogo.artesanalblumenau.workers.dev/';
console.log('ARQ|pagina nova: '+(await (await fetch(S)).text()).includes('gradeDaCentral'));
const i=await fetch(S+'site/imagens/informacoes/icone-topico.webp');console.log('ARQ|desenho padrao: '+i.status+' '+i.headers.get('content-type'));
const b=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch());
for (const [nome,vp] of [['computador',{width:1366,height:768}],['celular',{width:390,height:740}]]) for (const teste of [false,true]) {
  const c=await b.newContext({viewport:vp});await c.route(/exec\?.*origem=consultor/,r=>r.abort());
  await c.addInitScript((teste)=>{const j=Response.prototype.json;Response.prototype.json=async function(){const d=await j.call(this);if(d&&d.informacoes){const f=d.informacoes;window.__i='ativo '+f.ativo+' extras '+(f.extras?f.extras.map(x=>x.n+':'+x.titulo).join(',')||'[nenhum ativo]':'CODIGO ANTIGO')+' escondidas '+(f.escondidas||[]).join(',')+' perguntas '+(f.perguntas||[]).length;if(teste){f.ativo=true;f.extras=[{n:1,titulo:'Teste',card:'Frase',abertura:'',texto:'Texto de teste',botao:'Chamar'}]}}return d}},teste);
  const p=await c.newPage();p.on('pageerror',e=>console.log('VER|ERRO '+String(e).slice(0,200)));
  await p.goto(S+'?tema=off#informacoes',{waitUntil:'domcontentloaded'});await p.waitForTimeout(9000);
  console.log('VER|'+nome+(teste?' [teste: extra 1 ativo]':' [como esta]')+'|'+await p.evaluate(()=>[...document.querySelectorAll('.ab-hub-card')].filter(x=>x.offsetParent).map(x=>x.querySelector('.ab-hub-titulo').textContent).join(' / ')+' || planilha: '+window.__i));
  const av=()=>p.evaluate(()=>{const a=document.querySelector('.ab-mais-assuntos');return a?(a.hidden?'escondido':'aparece'):'NAO EXISTE'});
  const antes=await av();await p.mouse.move(vp.width/2,vp.height/2);await p.mouse.wheel(0,300);await p.waitForTimeout(900);
  console.log('VER|'+nome+(teste?' com 1 extra':'')+' aviso ao abrir: '+antes+' / depois de rolar: '+await av());
  if(teste){await p.locator('.ab-hub-card').last().click();await p.waitForTimeout(1200);console.log('VER|'+nome+' aberto|'+await p.evaluate(()=>location.hash+' '+document.querySelector('.ab-info-title').textContent+' | '+document.querySelector('.ab-info-back-fim').innerText.trim()+' | '+document.querySelector('.ab-info-action').innerText.trim()));}
  await c.close();
}
await b.close();
