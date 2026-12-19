const O='https://catalogo.artesanalblumenau.workers.dev/';
for (let i=0;i<8;i++){ const h=await (await fetch(O+'?t='+Date.now())).text(); const on=h.includes('id="ab-ano-rodape"'); console.log('tentativa',i+1,'ano automatico no ar:',on,'| natal:',h.includes('<script id="ab-natal">')); if(on) break; await new Promise(r=>setTimeout(r,30000)); }
