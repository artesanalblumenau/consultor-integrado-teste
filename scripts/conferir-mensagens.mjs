// So leitura: o que a planilha MENSAGENS DO SITE esta mandando para o site agora.
import fs from 'node:fs';
const w = fs.readFileSync('wrangler.jsonc', 'utf8');
let u = (w.match(/"MENSAGENS_SITE_URL"\s*:\s*"([^"]+)"/) || [])[1] || 'https://script.google.com/macros/s/AKfycbxSwAzlF5YS0zfLNntjx6EX---z9xovsfvTCiQJdTM21rZ5uv6YdpS42aGFrKJ6YFvM/exec';
for (let i = 0; i < 3; i++) {
  try {
    const r = await fetch(u, { redirect: 'follow' }); const d = await r.json();
    const c = {}; for (const [k, v] of Object.entries(d)) c[k] = (v && typeof v === 'object') ? '[' + (Array.isArray(v) ? v.length : Object.keys(v).join(',')) + ']' : String(v).slice(0, 60);
    console.log('PLANILHA', JSON.stringify(c, null, 1));
  } catch (e) { console.log('erro', e.message); }
}
const s = 'https://catalogo.artesanalblumenau.workers.dev';
for (const p of ['/api/frete/status', '/api/frete?cep=01310100&f60=1&f100=0&valor=92']) { const r = await fetch(s + p); console.log(p, r.status, (await r.text()).slice(0, 700)); }
