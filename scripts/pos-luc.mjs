// So leitura (27/12): depois de apagar o projeto da luc.bnu, tudo continua lendo os perfumes?
import { chromium } from 'playwright';
const S='https://catalogo.artesanalblumenau.workers.dev';
const h=await (await fetch(S+'/?x='+Date.now())).text();
const novo=h.match(/https:\/\/script\.google\.com\/macros\/s\/AKfycbwbLE6x[^"']+/)[0];
const ler=async(n,u)=>{try{const t0=Date.now(),r=await fetch(u),t=await r.text();let j=null;try{j=JSON.parse(t)}catch{};console.log('L21',n,r.status,Array.isArray(j)?j.length-1+' linhas':'sem lista',Date.now()-t0+' ms')}catch(e){console.log('L21',n,'ERRO',e.message)}};
for(let i=0;i<3;i++) await ler('PEFUMES novo',novo);
await ler('antigo luc.bnu','https://script.google.com/macros/s/AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo/exec');
const c=await (await fetch(S+'/api/catalog')).json().catch(()=>null);const l=Array.isArray(c)?c:c?.products??c?.perfumes??c?.items;console.log('L21 servidor',l?.length,'perfumes');
console.log('L21 frete',JSON.stringify(await (await fetch(S+'/api/frete/status')).json()));
const r=await fetch(S+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-AB-Session-ID':'diagnostico-pos-luc',Origin:S,Referer:S+'/consultor-embed.html?ab-embed=1'},body:JSON.stringify({message:'quanto custa o ABM060?',history:[],profile:{}})});const j=await r.json();console.log('L21 chat',r.status,j.model,String(j.replyText).slice(0,150).replace(/\n/g,' '));
const b=await chromium.launch();
for(const [n,u] of [['oficial',S],['reserva','https://catalogo-reserva.artesanalblumenau.workers.dev']]){const p=await (await b.newContext()).newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.goto(u,{waitUntil:'load'});await p.waitForTimeout(9000);
console.log('L21 pagina',n,'| botoes Adicionar',await p.evaluate(()=>document.querySelectorAll('[data-cart-add]').length),'| texto:',await p.evaluate(()=>(document.body.innerText.match(/\d+\s+(fragr|perfum|resultado)[^\n]{0,40}/i)||['-'])[0]),'| tem ABM/ABF',await p.evaluate(()=>/AB[FMU]\d{3}/.test(document.body.innerText)),'| erros',er.length);}
await b.close();
