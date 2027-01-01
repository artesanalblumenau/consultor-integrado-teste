// So leitura: a planilha Fidelidade AB continua respondendo depois do codigo novo (01/01/2027)?
const G = 'https://script.google.com/macros/s/AKfycbzBtBC_2w0pRiWlOy3Z8iy_mmgQLZbe76kyHSGngsIQi5OTyqO1-2FYHxCf6u_PtA8C/exec';
const U = 'https://www.artesanalblumenau.com.br';
const ver = async (n, u) => { const t = Date.now(); try { const r = await fetch(u); const x = await r.text(); console.log('RES', n, r.status, (Date.now() - t) + 'ms', x.slice(0, 200).replace(/\s+/g, ' ')); } catch (e) { console.log('RES', n, 'ERRO', e.message); } };
for (let i = 0; i < 3; i++) await ver('google status', G + '?status=1');
await ver('google numero inexistente', G + '?numero=11900000000');
await ver('site status', U + '/api/fidelidade/status');
await ver('site saude', U + '/api/health');
await ver('site versao', U + '/site/versao.json');
await ver('site frete', U + '/api/frete/status');
