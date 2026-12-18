// So leitura (18/12): compara os enderecos de planilha (Apps Script) do catalogo oficial x consultor.
const sites = {
  oficial: 'https://catalogo.artesanalblumenau.workers.dev/',
  consultor: 'https://consultor-integrado-teste.artesanalblumenau.workers.dev/',
};
const ids = {};
for (const [nome, url] of Object.entries(sites)) {
  const html = await (await fetch(url)).text();
  const achados = [...new Set([...html.matchAll(/macros\/s\/([A-Za-z0-9_-]{20,})/g)].map(m => m[1]))];
  ids[nome] = achados;
  console.log(`\n== ${nome}: ${achados.length} enderecos de planilha na pagina`);
}
const todos = [...new Set([...ids.oficial, ...ids.consultor])];
for (const id of todos) console.log(`${id.slice(0,12)}...  oficial:${ids.oficial.includes(id)?'SIM':'nao'}  consultor:${ids.consultor.includes(id)?'SIM':'nao'}`);
