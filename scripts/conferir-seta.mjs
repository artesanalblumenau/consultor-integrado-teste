// So leitura: setinha some com o carrinho aberto e a pagina nova esta no ar.
import { chromium } from 'playwright';
const U='https://catalogo.artesanalblumenau.workers.dev/';
let ok=false; for(let i=0;i<20&&!ok;i++){const h=await(await fetch(U+'?x='+Date.now())).text(); ok=h.includes('tentarDeNovo'); if(!ok) await new Promise(r=>setTimeout(r,10000));}
console.log('L18 pagina nova no ar:',ok);
const b=await chromium.launch();
for(const [n,w,h] of [['computador',1366,768],['celular',390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}}); const erros=[]; p.on('pageerror',e=>erros.push(e.message));
 await p.goto(U,{waitUntil:'load'}); await p.waitForTimeout(7000); await p.evaluate(()=>scrollTo(0,2500)); await p.waitForTimeout(1500);
 const v=()=>p.evaluate(()=>{const e=document.getElementById('abVoltarTopo');const c=getComputedStyle(e);return c.visibility+' '+c.display+' op'+c.opacity});
 const antes=await v(); await p.evaluate(()=>document.body.classList.add('ab-carrinho-aberto')); await p.waitForTimeout(600); const com=await v();
 await p.evaluate(()=>document.body.classList.remove('ab-carrinho-aberto')); await p.waitForTimeout(600);
 console.log('L18',n,'| antes',antes,'| carrinho aberto',com,'| fechado',await v(),'| frete',await p.evaluate(()=>window.abFreteLigado),'| cards',await p.evaluate(()=>document.querySelectorAll('[data-cart-add]').length),'| erros',erros.length);
}
await b.close();
