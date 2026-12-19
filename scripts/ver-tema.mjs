const R='https://catalogo-reserva.artesanalblumenau.workers.dev/';
const h=await (await fetch(R)).text();
const linhas=h.split('\n'); let n=0;
linhas.forEach((l,i)=>{ if(/natal|tema|christmas|neve|snow|06\/01|2027-01-06|janeiro/i.test(l) && n<60){ console.log(i+1, l.trim().slice(0,220)); n++; } });
