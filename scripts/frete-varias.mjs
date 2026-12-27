// So leitura: pergunta 40 vezes se o frete esta ligado, com intervalos, e mede a planilha.
const S='https://catalogo.artesanalblumenau.workers.dev', M='https://script.google.com/macros/s/AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec';
const t=async(u)=>{const a=Date.now();try{const r=await fetch(u);const j=await r.json();return [Date.now()-a,j,r.headers.get('cf-ray')]}catch(e){return [Date.now()-a,String(e)]}};
for(let i=0;i<40;i++){const [ms,j,ray]=await t(S+'/api/frete/status');console.log('F',i,new Date().toISOString().slice(11,19),ms,JSON.stringify(j),ray);if(i%4===0){const [m,k]=await t(M);console.log('M',m,k?.statusFrete)}await new Promise(r=>setTimeout(r,9000));}
