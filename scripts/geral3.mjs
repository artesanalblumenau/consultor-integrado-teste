// AUDITORIA GERAL parte 3 (27/12): chat dentro do site (sem anotar) e janela do perfume.
import { chromium, webkit } from 'playwright';
const U='https://catalogo.artesanalblumenau.workers.dev', L=(...a)=>console.log('GI',...a), J=JSON.stringify;
const foto=async(p,n)=>{const b=await p.screenshot({type:'jpeg',quality:45,scale:'css'});const s=b.toString('base64');for(let i=0;i<s.length;i+=4000)console.log(`FOTO|${n}|${s.slice(i,i+4000)}`);};
for(const[n,m,ctx]of[['IPHONE',webkit,{viewport:{width:390,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:3}],['PC',chromium,{viewport:{width:1509,height:700}}]])try{
 const b=await m.launch(),c=await b.newContext(ctx),p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message.slice(0,150)));
 await c.route(/AKfycbx0EDx/,r=>/acao=top/.test(r.request().url())?r.continue():r.abort());
 await c.route(/\/api\/chat/,r=>r.continue({headers:{...r.request().headers(),'x-ab-session-id':'diagnostico-geral-'+n}}));
 await p.goto(U+'/',{waitUntil:'load'});await p.waitForTimeout(8000);
 await p.locator('#ab-consultor-launcher').click();await p.waitForTimeout(1200);await foto(p,n+'-menu');await p.getByText('Falar com Consultor').first().click();await p.waitForTimeout(7000);
 let f=p.frames().find(x=>/embed/.test(x.url()));if(!f)throw new Error('sem quadro do chat: '+p.frames().map(x=>x.url()).join(' '));L(n,'quadro do chat',f.url().slice(0,90));
 for(const q of ['quero perfume feminino doce','qual a fixação deles?','vocês aceitam débito?','quanto fica o frete para Itajaí?']){const cx=f.locator('textarea:visible, input[type=text]:visible').last();await cx.fill(q);await cx.press('Enter');const t0=Date.now();await p.waitForTimeout(1500);await f.waitForFunction(()=>!/digitando|pensando|analisando/i.test(document.body.innerText),null,{timeout:30000}).catch(()=>{});await p.waitForTimeout(2500);const t=await f.evaluate(()=>document.body.innerText.replace(/\n+/g,' ').slice(-520));L(n,'CHAT',q,'|',Math.round((Date.now()-t0)/1000)+'s','|',t);if(/doce/.test(q))await foto(p,n+'-chat');}
 L(n,'imagens do chat quebradas',J(await f.evaluate(()=>[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src.slice(-70)))),'total',await f.evaluate(()=>document.images.length),'lado',await f.evaluate(()=>document.documentElement.scrollWidth-innerWidth),J(er));
 await b.close();
 const b2=await m.launch(),p2=await(await b2.newContext(ctx)).newPage();await p2.route(/AKfycbx0EDx/,r=>/acao=top/.test(r.request().url())?r.continue():r.abort());
 for(const cod of []){await p2.goto(U+'/?perfume='+cod,{waitUntil:'load'});await p2.waitForTimeout(8000);await p2.locator('#perfumesListContainer .perfume-image-trigger').first().click();await p2.waitForTimeout(2500);L(n,'janela',cod,J(await p2.evaluate(()=>{const i=document.getElementById('perfumeImageModalImg'),r=i.getBoundingClientRect();return[i.naturalWidth,i.naturalHeight,Math.round(r.width),Math.round(r.height)];})));await foto(p2,n+'-janela-'+cod);}
 await b2.close();
}catch(e){L('PAROU',n,String(e).slice(0,400));}
