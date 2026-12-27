// AUDITORIA GERAL (27/12, pedido do Luciano). So leitura: nao conta visita/clique/carrinho, nao envia avaliacao nem pedido.
import { chromium, webkit, firefox } from 'playwright';
const U='https://catalogo.artesanalblumenau.workers.dev', L=(...a)=>console.log('GG',...a), J=JSON.stringify;
const casos=[['PC-chrome',chromium,{viewport:{width:1509,height:700}}],['PCgrande-chrome',chromium,{viewport:{width:1920,height:950}}],['ANDROID-chrome',chromium,{viewport:{width:390,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:3}],['IPHONE-safari',webkit,{viewport:{width:390,height:700},isMobile:true,hasTouch:true,deviceScaleFactor:3}],['PC-firefox',firefox,{viewport:{width:1366,height:680}}],['TABLET-safari',webkit,{viewport:{width:820,height:1100},hasTouch:true,deviceScaleFactor:2}],['CELpequeno',chromium,{viewport:{width:360,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:2}]];
const foto=async(p,n)=>{const b=await p.screenshot({type:'jpeg',quality:45,scale:'css'});const s=b.toString('base64');for(let i=0;i<s.length;i+=4000)console.log(`FOTO|${n}|${s.slice(i,i+4000)}`);};
for(const [nome,motor,ctx] of casos){
 const b=await motor.launch(); try{
 const c=await b.newContext(ctx),p=await c.newPage();const erros=[],falhas=new Set(),cons=new Set();
 p.on('pageerror',e=>erros.push(e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')cons.add(m.text().slice(0,160))});p.on('requestfailed',r=>{if(!/AKfycbx0EDx/.test(r.url()))falhas.add('FALHOU '+r.url().slice(0,130)+' '+r.failure()?.errorText)});p.on('response',r=>{if(r.status()>=400)falhas.add(r.status()+' '+r.url().slice(0,130))});
 await p.route(/AKfycbx0EDx/,r=>/acao=top/.test(r.request().url())?r.continue():r.abort());
 await p.addInitScript(()=>{window.__abriu=[];window.open=u=>{window.__abriu.push(String(u));return null;};});
 const t0=Date.now();await p.goto(U+'/',{waitUntil:'load'});const tl=Date.now()-t0;
 await p.waitForFunction(()=>document.querySelectorAll('#perfumesListContainer [data-cart-add]').length>5,null,{timeout:60000});const tc=Date.now()-t0;await p.waitForTimeout(7000);
 L(nome,'tempo ate abrir',tl,'ate os perfumes',tc,'| tema',await p.evaluate(()=>window.abTemas?.resultado?.()?.tema),'| frete',await p.evaluate(()=>window.abFreteLigado));
 if(/PC-chrome|IPHONE/.test(nome))await foto(p,nome+'-topo');
 // lista inteira
 for(let i=0;i<40;i++){const m=await p.evaluate(()=>{const w=document.getElementById('loadMorePerfumesWrap');if(!w||w.classList.contains('hidden'))return false;document.getElementById('loadMorePerfumesBtn').click();return true;});if(!m)break;await p.waitForTimeout(120);}
 const alt=await p.evaluate(()=>document.body.scrollHeight);for(let y=0;y<alt;y+=900){await p.evaluate(y=>window.scrollTo(0,y),y);await p.waitForTimeout(90);}await p.waitForTimeout(3000);
 const cards=await p.evaluate(()=>[...document.querySelectorAll('#perfumesListContainer > *')].map(c=>{const i=c.querySelector('img'),r=i?.getBoundingClientRect(),a=c.querySelector('[data-cart-add]');const corta=[...c.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline'&&e.clientWidth>0).map(e=>e.textContent.trim().slice(0,40));return{cod:(c.innerText.match(/AB[MFU]\d{3}|TESTE\s*\d+/)||[])[0],nome:a?.dataset.cartName,p60:a?.dataset.cartPrice60,p100:a?.dataset.cartPrice100,src:i?.currentSrc?.split('/imagens/')[1]||i?.src,nw:i?.naturalWidth,nh:i?.naturalHeight,dw:Math.round(r?.width||0),dh:Math.round(r?.height||0),corta,sai:c.getBoundingClientRect().right>innerWidth+1,txt:/undefined|null|NaN|\[object/.test(c.innerText)};}));
 L(nome,'cards',cards.length,'sem imagem',J(cards.filter(c=>!c.nw).map(c=>c.cod+' '+c.src)),'texto cortado',J(cards.filter(c=>c.corta.length).slice(0,8).map(c=>[c.cod,c.corta])),'saindo da tela',cards.filter(c=>c.sai).length,'undefined/NaN',J(cards.filter(c=>c.txt).map(c=>c.cod)),'rola de lado',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
 if(nome==='PC-chrome')console.log('CARDS|'+J(cards.map(c=>[c.cod,c.nome,c.p60,c.p100,c.src,c.nw,c.nh,c.dw,c.dh])));
 const imgs=await p.evaluate(()=>[...document.images].filter(i=>i.offsetParent&&(!i.complete||!i.naturalWidth)).map(i=>i.src.slice(-90)));L(nome,'imagens visiveis quebradas',J(imgs));
 // filtros e busca
 const cont=()=>p.evaluate(()=>(document.body.innerText.match(/(\d+)\s+fragr/i)||[])[1]??'?');
 const busca=await p.$('input[type=search]:visible, input[placeholder^="Buscar"]:visible');
 if(busca){const r=[];for(const q of ['angel','ABM060','abm060','lancome','LANCÔME','baunilha','sovage','zzzz','j\'adore','jadore','l\'interdit','linterdit','interdit','oud']){await busca.fill(q);await p.waitForTimeout(700);r.push(q+'='+await cont());}await busca.fill('');await p.waitForTimeout(700);L(nome,'busca',r.join(' | '),'| limpa',await cont());}else L(nome,'SEM CAMPO DE BUSCA VISIVEL');
 // carrinho
 const R=[];await p.evaluate(()=>scrollTo(0,0));
 const add=async(sel,ml)=>p.evaluate(([sel,ml])=>{const c=[...document.querySelectorAll('[data-cart-add]')].find(a=>a.dataset.cartCode.trim()===sel);if(!c)return'nao achei '+sel;const pn=c.closest('[data-order-panel]'),s=[...pn.querySelectorAll('button.size-choice')].find(x=>x.dataset.size===ml);if(!s)return'sem '+ml;s.click();c.click();return'ok';},[sel,ml]);
 for(let i=0;i<40;i++){const m=await p.evaluate(()=>{const w=document.getElementById('loadMorePerfumesWrap');if(!w||w.classList.contains('hidden'))return false;document.getElementById('loadMorePerfumesBtn').click();return true;});if(!m)break;await p.waitForTimeout(60);}
 const com100=cards.find(c=>c.p100&&/\d/.test(c.p100))?.cod;R.push('add60 '+await add('ABM060','60'),'add60 de novo '+await add('ABM060','60'),'add100 '+com100+' '+await add(com100,'100'),'emfalta '+await add('ABU015','60'),'teste '+await add('TESTE001','60'));
 await p.locator('#abCartOpen').click();await p.waitForTimeout(500);R.push('total '+await p.textContent('#abCartTotal'),'conta '+await p.textContent('#abCartCount'));
 await p.click('#abCartSend');R.push('sem escolher: '+await p.textContent('#abCartPreferenceError'),'abriu '+await p.evaluate(()=>__abriu.length));
 await p.selectOption('#abCartPayment','Pix');const ops=await p.$$eval('#abCartDelivery option',o=>o.map(x=>x.value));R.push('opcoes '+J(ops));
 await p.selectOption('#abCartDelivery',ops.find(o=>/^Motoboy/.test(o)));R.push('motoboy: '+(await p.innerText('#abCartFrete')).slice(0,80));
 await p.selectOption('#abCartDelivery',ops.find(o=>/^Retirada/.test(o)));R.push('retirada: '+(await p.innerText('#abCartFrete')).slice(0,80));
 await p.selectOption('#abCartDelivery',ops.find(o=>/^Correios/.test(o)));
 if(await p.$('[data-cf-abrir]')){await p.click('[data-cf-abrir]');await p.fill('#abCartCep','8908');await p.click('[data-cf-calcular]');await p.waitForTimeout(300);R.push('CEP curto: '+await p.textContent('.ab-cf-erro'));await p.fill('#abCartCep','89080001');await p.click('[data-cf-calcular]');await p.waitForSelector('.ab-cf-opcao,.ab-cf-erro',{timeout:20000});await p.waitForTimeout(400);R.push('frete: '+(await p.$$eval('.ab-cf-opcao',o=>o.map(x=>x.innerText.replace(/\n/g,' ')))).join(' / '));
  if(await p.$('.ab-cf-opcao')){await p.locator('.ab-cf-opcao').first().click();R.push('resumo: '+(await p.innerText('.ab-cf-resumo')).replace(/\n/g,' ').slice(0,200));}
  const s=await p.evaluate(()=>{const q=document.querySelector('.ab-cart-panel');return{rolaLado:q.scrollWidth-q.clientWidth,seta:getComputedStyle(document.getElementById('abVoltarTopo')).visibility,mascote:document.getElementById('ab-consultor-launcher')&&getComputedStyle(document.getElementById('ab-consultor-launcher')).visibility}});R.push(J(s));if(/IPHONE|PC-chrome/.test(nome))await foto(p,nome+'-carrinho');}
 else R.push('SEM BOTAO CALCULAR');
 await p.click('#abCartSend');await p.waitForTimeout(300);R.push('ZAP '+decodeURIComponent((await p.evaluate(()=>__abriu.at(-1)||location.href)).replace(/\+/g,' ')));
 for(let i=0;i<3;i++)await p.locator('[data-cart-change="1"]').first().click();R.push('6 frascos: '+(await p.innerText('#abCartFrete')).slice(0,110)+' total '+await p.textContent('#abCartTotal'));
 await p.reload();await p.waitForTimeout(3500);R.push('depois de recarregar conta '+await p.textContent('#abCartCount'));await p.locator('#abCartOpen').click();await p.click('#abCartClear');R.push('limpou '+await p.textContent('#abCartCount'));await p.keyboard.press('Escape');
 L(nome,'CARRINHO\n   GG> '+R.join('\n   GG> '));
 // informacoes
 for(const k of ['agendamento','comprar','entrega','duvidas','sobre-loja','frascos']){await p.evaluate(k=>window.openInfoTopic(k),k);await p.waitForTimeout(500);const r=await p.evaluate(()=>{const v=document.querySelector('.ab-info-title')?.closest('section,div');return{t:document.querySelector('.ab-info-title')?.textContent,lado:document.documentElement.scrollWidth-innerWidth,quebradas:[...document.images].filter(i=>i.offsetParent&&i.complete&&!i.naturalWidth).map(i=>i.src),n:v?.innerText.length};});if(r.lado>0||r.quebradas.length||!r.t)L(nome,'INFO PROBLEMA',k,J(r));}
 await p.evaluate(()=>window.closeInfoTopic());
 L(nome,'ERROS JS',J([...new Set(erros)]),'| FALHAS',J([...falhas].slice(0,12)),'| CONSOLE',J([...cons].slice(0,8)));
 }catch(e){L(nome,'PAROU',String(e).slice(0,400));} await b.close();
}
