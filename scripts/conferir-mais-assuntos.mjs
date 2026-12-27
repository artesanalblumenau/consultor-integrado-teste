// So leitura: aviso "Mais assuntos abaixo" no site oficial.
import { chromium } from 'playwright';
const U='https://catalogo.artesanalblumenau.workers.dev/';
let ok=false; for(let i=0;i<40&&!ok;i++){const h=await(await fetch(U+'?x='+Date.now())).text(); ok=h.includes("deSempre.getBoundingClientRect"); if(!ok) await new Promise(r=>setTimeout(r,8000));}
console.log('L19 pagina nova no ar:',ok);
const b=await chromium.launch();
for(const [n,w,h] of [['computador do Luciano',1509,613],['celular',390,800]]){
 const p=await b.newPage({viewport:{width:w,height:h}}); const e=[]; p.on('pageerror',x=>e.push(x.message));
 await p.goto(U+'#informacoes',{waitUntil:'load'}); await p.waitForTimeout(8000);
 let vezes=0; for(let y=0;y<1200;y+=20){await p.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);await p.waitForTimeout(40);if(await p.evaluate(()=>!document.querySelector('.ab-mais-assuntos').hidden))vezes++;}
 console.log('L19',n,'| cards',await p.evaluate(()=>[...document.querySelectorAll('.ab-hub-card')].filter(c=>c.offsetParent).length),'| aviso apareceu',vezes,'vezes | frete',await p.evaluate(()=>window.abFreteLigado),'| erros',e.length);
}
await b.close();
