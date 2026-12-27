// 27/12: perguntas que sairam ruins (sessao de diagnostico, nao anota) + 1 pergunta que ANOTA na aba Conversas, para o Luciano conferir o registro.
const S='https://catalogo.artesanalblumenau.workers.dev';
async function p(sessao,message,history=[]){const t0=Date.now();const r=await fetch(S+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','X-AB-Session-ID':sessao,Origin:S,Referer:S+'/consultor-embed.html?ab-embed=1','User-Agent':'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile Safari/537.36'},body:JSON.stringify({message,history,profile:{}})});const j=await r.json().catch(()=>({}));console.log('L22',r.status,'|',message,'|',j.model,'|',String(j.replyText).replace(/\n/g,' ').slice(0,420),'|',(j.recommendations??j.recommendedProducts??[]).map(x=>x.code??x.id).join(','),'|',Date.now()-t0,'ms');await new Promise(x=>setTimeout(x,5000));}
const d='diagnostico-reteste-2712-';
await p(d+1,'qual o perfume masculino mais doce que vocês têm?');
await p(d+2,'Vc sao registrado na avisa');
await p(d+3,'vocês são registrados na anvisa?');
await p(d+4,'Queria perfume docs');
await p(d+5,'quero perfume feminino forte que deixe rastro');
await p('conferencia-registro-2712','TESTE DO CLAUDE 27/12: qual a validade dos perfumes?');
