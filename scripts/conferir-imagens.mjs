// So LE: confere no site oficial se a foto de cada perfume da planilha abre de verdade. Nao publica nada.
import { gzipSync } from 'node:zlib';
const S = 'https://catalogo.artesanalblumenau.workers.dev';
const U = 'https://script.google.com/macros/s/AKfycbwbLE6xVmi_JHqb_HMYpisXcCViAUtUbzJYmDrbbT8R4qWTImVhHqoTTYNkTAnekV1C/exec';
let rows;
for (let i = 0; i < 4 && !rows; i++) { try { rows = JSON.parse(await (await fetch(U, { signal: AbortSignal.timeout(40000) })).text()); } catch (e) { console.log('tentativa', i + 1, String(e).slice(0, 80)); } }
if (!rows) process.exit(1);
const html = await (await fetch(S + '/')).text();
const mapa = (n) => JSON.parse(html.match(new RegExp('const ' + n + ' = (\\{.*?\\});'))[1]);
const porCodigo = mapa('perfumeImageByCode'), porNome = mapa('unisexImageByName');
const enc = (p) => '/site/' + p.split('/').map(encodeURIComponent).join('/');
const lista = [...new Set([...Object.values(porCodigo), ...Object.values(porNome)])];
let ok = 0; const ruins = [];
for (let i = 0; i < lista.length; i += 10) await Promise.all(lista.slice(i, i + 10).map(async (p) => {
  const r = await fetch(S + enc(p)); const b = new Uint8Array(await r.arrayBuffer());
  const t = r.headers.get('content-type') || '';
  if (r.ok && t.startsWith('image/') && b.length > 1500) ok++; else ruins.push(p + ' ' + r.status + ' ' + t + ' ' + b.length);
}));
console.log('fotos no ar:', lista.length, 'abriram:', ok, 'com problema:', JSON.stringify(ruins));
const c = await fetch(S + enc(lista[0])); console.log('cache-control:', c.headers.get('cache-control'), 'etag:', !!c.headers.get('etag'));
const n = await fetch(S + '/site/imagens/femininos/NAO_EXISTE.webp'); console.log('arquivo que nao existe:', n.status, n.headers.get('content-type'));
console.log('titulos:', JSON.stringify(rows[0]), 'linhas:', rows.length);
const semMapa = rows.slice(1).filter((r) => r.some((x) => x) && !porCodigo[String(r[0]).trim().toUpperCase()]);
console.log('na planilha e fora do mapa:', JSON.stringify(semMapa.map((r) => r.slice(0, 4))));
const b = gzipSync(Buffer.from(JSON.stringify(rows))).toString('base64');
for (let i = 0; i < b.length; i += 1000) console.log('B64|' + b.slice(i, i + 1000));
