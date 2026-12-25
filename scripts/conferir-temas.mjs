// Aba Temas da MENSAGENS DO SITE (so le).
const r = await fetch('https://script.google.com/macros/s/AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec', { redirect: 'follow' }); const j = await r.json();
console.log('CHAVES', Object.keys(j).join(','));
console.log('CONTROLE', JSON.stringify(j.temaControle), JSON.stringify(j.corDoSite));
for (const t of j.temas || []) console.log('TEMA', JSON.stringify(t));
console.log('ENFEITES', JSON.stringify(j.temaEnfeites || null));
