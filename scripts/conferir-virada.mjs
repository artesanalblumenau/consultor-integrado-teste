// So leitura (18/12 virada): o endereco oficial virou o consultor? chaves vieram?
const O='https://catalogo.artesanalblumenau.workers.dev', R='https://catalogo-reserva.artesanalblumenau.workers.dev', T='https://consultor-integrado-teste.artesanalblumenau.workers.dev';
async function pag(u){ try{ const r=await fetch(u+'/'); const h=await r.text(); return {st:r.status, js:(h.match(/index-[A-Za-z0-9_-]+\.js/)||[''])[0], chat:/Falar com Consultor|ab-frete-script/.test(h), tam:h.length}; }catch(e){ return {erro:String(e)} } }
console.log('OFICIAL', JSON.stringify(await pag(O)));
console.log('RESERVA', JSON.stringify(await pag(R)));
console.log('TESTE', JSON.stringify(await pag(T)));
for (const p of ['/api/health','/api/consultor/status','/api/frete/status','/api/fidelidade/status']) { try{ const r=await fetch(O+p); console.log('OFICIAL', p, r.status, (await r.text()).slice(0,160)); }catch(e){ console.log(p,'erro',e.message) } }
const cat=await fetch(O+'/api/catalog'); const cj=await cat.json().catch(()=>({})); console.log('OFICIAL /api/catalog', cat.status, 'perfumes:', (cj.products||[]).length);
const f=await fetch(O+'/api/frete?cep=88054020&f60=0&f100=1&valor=120',{headers:{'x-espiao-token':process.env.ESPIAO_TOKEN||''}}); console.log('FRETE', f.status, (await f.text()).slice(0,300));
const sid='diagnostico-virada-'+Date.now();
const c=await fetch(O+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-AB-Session-ID':sid,Origin:O,Referer:O+'/consultor-embed.html?ab-embed=1','User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36'},body:JSON.stringify({message:'quero perfume doce masculino para usar a noite'})});
const ct=await c.text(); let cjs={}; try{cjs=JSON.parse(ct)}catch{}; console.log('CHAT', c.status, 'model:', cjs.model||cjs.modelUsed||'?', '| cards:', (cjs.products||cjs.recommendations||cjs.cards||[]).length, '|', ct.slice(0,200));
