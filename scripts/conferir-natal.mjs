const O='https://catalogo.artesanalblumenau.workers.dev/';
for (let i=0;i<8;i++){ const h=await (await fetch(O+'?t='+Date.now())).text(); const on=h.includes('<script id="ab-natal">'); console.log('tentativa',i+1,'tema de Natal ligado na pagina:',on); if(on) break; await new Promise(r=>setTimeout(r,30000)); }
