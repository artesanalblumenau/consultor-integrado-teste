// So leitura: ordem dos banners no site oficial. O caso "3 na posicao 1" muda a resposta da planilha SO dentro deste navegador de teste.
import { chromium } from 'playwright';
const S='https://catalogo.artesanalblumenau.workers.dev/';
const h=await (await fetch(S)).text();console.log('ARQ|pagina nova: '+h.includes('abBannerOrdenar'));
const b=await chromium.launch({channel:'chrome'}).catch(()=>chromium.launch());
for (const [nome,vp] of [['computador',{width:1366,height:768}],['celular',{width:390,height:844}]]) for (const pos of [false,true]) {
  const c=await b.newContext({viewport:vp});
  await c.route(/exec\?.*origem=consultor/,r=>r.abort());
  await c.addInitScript((pos)=>{
    const j=Response.prototype.json;Response.prototype.json=async function(){const d=await j.call(this);if(d&&Array.isArray(d.banners)&&Array.isArray(d.temas)){window.__plan=d.banners.map(x=>x.lugar+':'+(x.posicao||'-')).join(' ');if(pos)d.banners.forEach(x=>{if(x.lugar===3)x.posicao=1;else delete x.posicao})}return d};
    const t0=performance.now();window.__v=[];let u='';const f=()=>{const a=document.querySelector('.ab-banner-slide.is-active img');const v=a&&a.classList.contains('is-loaded')&&a.naturalWidth?(a.currentSrc||a.src).split('/').pop().split('?')[0]:'(vazio)';if(v!==u){u=v;window.__v.push(((performance.now()-t0)/1000).toFixed(1)+'s '+v)}requestAnimationFrame(f)};requestAnimationFrame(f)},pos);
  const p=await c.newPage();p.on('pageerror',e=>console.log('VER|ERRO '+String(e).slice(0,200)));
  for (const vez of [1,2]) {
    if(vez===1) await p.goto(S,{waitUntil:'commit'}); else await p.reload({waitUntil:'commit'});
    await p.waitForTimeout(24000);
    console.log('VER|'+nome+(pos?' [3 na posicao 1]':' [como esta]')+' visita '+vez+'|'+await p.evaluate(()=>window.__v.join(' > ')+' || ordem '+[...document.querySelectorAll('.ab-banner-slide')].map(x=>x.dataset.ordem||+x.dataset.slide+1).join(' ')+' || planilha '+window.__plan));
  }
  await c.close();
}
await b.close();
