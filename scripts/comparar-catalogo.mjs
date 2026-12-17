// Compara o script do catálogo antigo (outra conta) com o novo "API do Catálogo AB" (conta da Artesanal). Só leitura.
const ANTIGO = 'https://script.google.com/macros/s/AKfycbxBbWss8ATylnQ8Ugnnk1ajCS1AoSy4Yle2LN9B0iqCOL1xWwck_kbz4chpt61RX_Yo/exec';
const NOVO = 'https://script.google.com/macros/s/AKfycbxLP30aWijRGHfoGZeGmEknt-uw7FXkOlXb3vjFozCqY2I8Cu0bCdNPNTZmoLCQz6D-/exec';

async function ler(nome, url, extra = '') {
  const t0 = Date.now();
  const r = await fetch(url + extra, { redirect: 'follow' });
  const texto = await r.text();
  console.log(`${nome}${extra ? ' ' + extra : ''}: HTTP ${r.status}, ${texto.length} caracteres, ${Date.now() - t0} ms, tipo ${r.headers.get('content-type')}`);
  return texto;
}

const a = await ler('ANTIGO', ANTIGO);
const n = await ler('NOVO  ', NOVO);
let ja, jn;
try { ja = JSON.parse(a); } catch { console.log('ANTIGO não é JSON:', a.slice(0, 300)); }
try { jn = JSON.parse(n); } catch { console.log('NOVO não é JSON:', n.slice(0, 300)); }
if (ja && jn) {
  console.log('Linhas: antigo', ja.length, '| novo', jn.length);
  console.log('Títulos novo:', JSON.stringify(jn[0]));
  console.log('IGUAIS (byte a byte):', a === n ? 'SIM' : 'NÃO');
  if (a !== n) {
    let dif = 0;
    for (let i = 0; i < Math.max(ja.length, jn.length); i++) {
      if (JSON.stringify(ja[i]) !== JSON.stringify(jn[i])) { dif++; if (dif <= 5) console.log('Diferente linha', i + 1, JSON.stringify(ja[i])?.slice(0, 150), '||', JSON.stringify(jn[i])?.slice(0, 150)); }
    }
    console.log('Linhas diferentes:', dif);
  }
}
// O site também usa o formato com callback (JSONP)
const ca = await ler('ANTIGO', ANTIGO, '?callback=teste');
const cn = await ler('NOVO  ', NOVO, '?callback=teste');
console.log('Callback começa certo: antigo', ca.startsWith('teste('), '| novo', cn.startsWith('teste('), '| iguais', ca === cn ? 'SIM' : 'NÃO');
