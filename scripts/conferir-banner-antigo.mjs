// So leitura: que banner aparece no lugar 3 e 5 logo que a pagina abre (sem gravar nada no site).
import { chromium } from 'playwright';
const S='https://catalogo.artesanalblumenau.workers.dev/';
for (const f of ['3.webp','5.webp','5.png','temporario-tres.webp','temporario-cinco.webp','lista.json']) {
  const r=await fetch(S+'site/banners/'+f);const b=Buffer.from(await r.arrayBuffer());
  console.log('ARQ|'+[f,r.status,r.headers.get('content-type'),r.headers.get('cache-control'),r.headers.get('etag'),b.length,f==='lista.json'?b.toString().slice(0,700):''].join('|'));
}
const b=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch());
for (const [nome,vp] of [['computador',{width:1366,height:768}],['celular',{width:390,height:844}]]) for (const lugar of [3,5]) for (const vez of [1,2]) {
  const c=await b.newContext({viewport:vp});
  await c.route(/5-mais|exec\?.*origem=consultor/,r=>r.abort());
  await c.addInitScript((lugar)=>{const t0=performance.now();window.__v=[];let u='';const f=()=>{const s=[...document.querySelectorAll('.ab-banner-slide')];const i=s.findIndex(x=>(x.dataset.ordem||Number(x.dataset.slide)+1)==lugar);
    if(i>=0&&!window.__foi){const d=document.querySelectorAll('.ab-carousel-dots button')[i];if(d&&document.querySelector('.ab-banner-carousel').dataset.ready){d.click();window.__foi=1}}
    const im=i>=0&&s[i].querySelector('img');const v=im?(im.currentSrc||im.src).split('/').pop()+(im.classList.contains('is-loaded')&&im.naturalWidth?' VISIVEL':' vazio')+(s[i].classList.contains('is-active')?' na tela':''):'sem slide';if(v!==u){u=v;window.__v.push(Math.round(performance.now()-t0)+'ms '+v)}requestAnimationFrame(f)};requestAnimationFrame(f)},lugar);
  const p=await c.newPage();await p.goto(S+'?tema=off',{waitUntil:'commit'});await p.waitForTimeout(9000);
  if(vez===2){await p.reload({waitUntil:'commit'});await p.waitForTimeout(9000);}
  console.log('VER|'+nome+' lugar '+lugar+(vez===2?' (recarregada)':' (1a visita)')+'|'+(await p.evaluate(()=>window.__v)).join(' > '));
  await c.close();
}
await b.close();
