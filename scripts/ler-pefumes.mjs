// So LE a lista de perfumes (a mesma que o site publica) e escreve no registro, para conferir o cadastro.
import { gzipSync } from 'node:zlib';
const U = 'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';
let t;
for (let i = 0; i < 4 && !t; i++) {
  try { const r = await fetch(U, { signal: AbortSignal.timeout(40000) }); const x = await r.text(); JSON.parse(x); t = x; } catch (e) { console.log('tentativa', i + 1, String(e).slice(0, 100)); }
}
if (!t) process.exit(1);
console.log('linhas', JSON.parse(t).length);
const b = gzipSync(Buffer.from(t)).toString('base64');
for (let i = 0; i < b.length; i += 1000) console.log('B64|' + b.slice(i, i + 1000));
